-- ============================================================================
-- Migration: 20270101010000_admin_signup_visibility_and_notifications.sql
-- Purpose:
--   1. Notify active admins in realtime whenever a new account is created in
--      auth.users (event_type = 'new_user_signup', deep-linking to
--      /admin?tab=users&sort=newest), wrapped in an exception guard so signup
--      can never be blocked by a notification failure.
--   2. Upgrade public.admin_list_users() with:
--        - True server-side sorting across all pages (p_sort: 'default',
--          'newest', 'last_sign_in', 'activity')
--        - Email verification metadata per user (email_confirmed_at,
--          is_email_confirmed, invited_at)
--        - 'unverified' filter option in p_role
--        - Sign-up summary counters (unverified, recent_7d, recent_24h)
--   3. Extend public.admin_get_data_quality_summary().totals with
--      users_last_7d and users_unverified so the admin header and sidebar tab
--      surface recent sign-ups immediately.
-- ============================================================================

-- ────────────────────────────────────────────────────────────────────────────
-- 1. Trigger: notify active admins on new user sign-up
-- ────────────────────────────────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION public._trg_notify_new_user_signup()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_display_name text;
  v_email text;
  v_is_invited boolean;
  v_is_confirmed boolean;
  v_title text;
  v_body text;
BEGIN
  v_email := COALESCE(NULLIF(btrim(NEW.email::text), ''), '');
  v_display_name := COALESCE(
    NULLIF(btrim(NEW.raw_user_meta_data->>'display_name'), ''),
    NULLIF(split_part(v_email, '@', 1), ''),
    'کاربر جدید'
  );
  v_is_invited := (NEW.invited_at IS NOT NULL);
  v_is_confirmed := (NEW.email_confirmed_at IS NOT NULL);

  v_title := CASE
    WHEN v_is_invited THEN 'دعوت کاربر جدید: '
    ELSE 'عضویت کاربر جدید: '
  END || left(v_display_name, 120);

  v_body := left(
    CASE
      WHEN v_email <> '' THEN v_email || ' · '
      ELSE ''
    END || CASE
      WHEN v_is_confirmed THEN 'ایمیل تأییدشده'
      ELSE 'در انتظار تأیید ایمیل'
    END,
    220
  );

  BEGIN
    PERFORM public._notify_active_admins(
      NEW.id,
      'new_user_signup',
      v_title,
      v_body,
      '/admin?tab=users&sort=newest',
      'user',
      NEW.id,
      jsonb_build_object(
        'email', v_email,
        'is_email_confirmed', v_is_confirmed,
        'is_invited', v_is_invited
      ),
      'new_user_signup:' || NEW.id::text
    );
  EXCEPTION
    WHEN OTHERS THEN
      -- Never block user registration if admin notification delivery fails
      RAISE WARNING 'new_user_signup admin notification skipped for %: %', NEW.id, SQLERRM;
  END;

  RETURN NEW;
END;
$function$;

REVOKE ALL ON FUNCTION public._trg_notify_new_user_signup() FROM PUBLIC;
REVOKE ALL ON FUNCTION public._trg_notify_new_user_signup() FROM anon, authenticated;
GRANT EXECUTE ON FUNCTION public._trg_notify_new_user_signup() TO service_role;

DROP TRIGGER IF EXISTS trg_auth_users_notify_admin_signup ON auth.users;
CREATE TRIGGER trg_auth_users_notify_admin_signup
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public._trg_notify_new_user_signup();

-- ────────────────────────────────────────────────────────────────────────────
-- 2. Upgrade admin_list_users() with server-side sort, email confirmation &
--    recent sign-up counts
-- ────────────────────────────────────────────────────────────────────────────

DROP FUNCTION IF EXISTS public.admin_list_users(text, text, integer, integer);

CREATE OR REPLACE FUNCTION public.admin_list_users(
  p_search text DEFAULT NULL,
  p_role   text DEFAULT NULL,
  p_limit  integer DEFAULT 100,
  p_offset integer DEFAULT 0,
  p_sort   text DEFAULT 'default'
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_caller_id uuid := auth.uid();
  v_limit     integer := LEAST(GREATEST(COALESCE(p_limit, 100), 1), 250);
  v_offset    integer := GREATEST(COALESCE(p_offset, 0), 0);
  v_role      text := NULLIF(btrim(COALESCE(p_role, '')), '');
  v_search    text := NULLIF(btrim(COALESCE(p_search, '')), '');
  v_sort      text := CASE lower(btrim(COALESCE(p_sort, 'default')))
    WHEN 'newest' THEN 'newest'
    WHEN 'last_sign_in' THEN 'last_sign_in'
    WHEN 'activity' THEN 'activity'
    ELSE 'default'
  END;
  v_pattern   text;
  v_total     bigint := 0;
  v_users     jsonb := '[]'::jsonb;
  v_counts    jsonb := '{}'::jsonb;
BEGIN
  IF v_caller_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  IF public.get_user_role() <> 'admin'::public.user_role_enum THEN
    RAISE EXCEPTION 'Admin privileges required';
  END IF;

  IF v_search IS NOT NULL THEN
    v_pattern := '%' || public._admin_escape_like(v_search) || '%';
  END IF;

  WITH base_users AS (
    SELECT
      u.id AS user_id,
      u.email::text AS email,
      COALESCE(
        NULLIF(btrim(up.display_name), ''),
        NULLIF(btrim(u.raw_user_meta_data->>'display_name'), ''),
        split_part(COALESCE(u.email::text, ''), '@', 1)
      ) AS display_name,
      COALESCE(ur.role::text, 'contributor') AS role,
      ur.granted_at AS role_granted_at,
      u.created_at,
      u.last_sign_in_at,
      u.email_confirmed_at,
      (u.email_confirmed_at IS NOT NULL) AS is_email_confirmed,
      u.invited_at,
      COALESCE(up.city, '') AS city,
      COALESCE(sub_counts.submissions_total, 0) AS submissions_total,
      COALESCE(sub_counts.submissions_pending, 0) AS submissions_pending,
      COALESCE(edit_counts.edits_total, 0) AS edits_total,
      COALESCE(claim_counts.approved_claims, 0) AS approved_claims,
      (us.user_id IS NOT NULL AND (us.expires_at IS NULL OR us.expires_at > now())) AS is_suspended,
      CASE
        WHEN us.user_id IS NOT NULL AND (us.expires_at IS NULL OR us.expires_at > now())
        THEN us.suspended_at ELSE NULL
      END AS suspended_at,
      CASE
        WHEN us.user_id IS NOT NULL AND (us.expires_at IS NULL OR us.expires_at > now())
        THEN us.reason ELSE NULL
      END AS suspended_reason,
      CASE
        WHEN us.user_id IS NOT NULL AND (us.expires_at IS NULL OR us.expires_at > now())
        THEN us.expires_at ELSE NULL
      END AS suspended_expires_at
    FROM auth.users u
    LEFT JOIN public.user_roles ur ON ur.user_id = u.id
    LEFT JOIN public.user_profiles up ON up.user_id = u.id
    LEFT JOIN public.user_suspensions us ON us.user_id = u.id
    LEFT JOIN (
      SELECT
        submitted_by,
        COUNT(*) AS submissions_total,
        COUNT(*) FILTER (WHERE status = 'pending'::public.submission_status_enum) AS submissions_pending
      FROM public.pending_submissions
      WHERE submitted_by IS NOT NULL
      GROUP BY submitted_by
    ) sub_counts ON sub_counts.submitted_by = u.id
    LEFT JOIN (
      SELECT changed_by, COUNT(*) AS edits_total
      FROM public.edit_history
      WHERE changed_by IS NOT NULL
      GROUP BY changed_by
    ) edit_counts ON edit_counts.changed_by = u.id
    LEFT JOIN (
      SELECT user_id, COUNT(*) AS approved_claims
      FROM public.person_profile_claims
      WHERE status = 'approved'
      GROUP BY user_id
    ) claim_counts ON claim_counts.user_id = u.id
  ),
  filtered AS (
    SELECT *
    FROM base_users
    WHERE (
      v_role IS NULL
      OR v_role = 'all'
      OR (v_role = 'suspended' AND is_suspended = true)
      OR (v_role = 'unverified' AND is_email_confirmed = false)
      OR (v_role NOT IN ('suspended', 'unverified') AND role = v_role)
    )
      AND (
        v_pattern IS NULL
        OR display_name ILIKE v_pattern ESCAPE E'\\'
        OR email ILIKE v_pattern ESCAPE E'\\'
        OR city ILIKE v_pattern ESCAPE E'\\'
      )
  )
  SELECT
    (SELECT COUNT(*) FROM filtered),
    COALESCE(
      (
        SELECT jsonb_agg(
          row_to_json(paged)
          ORDER BY
            CASE WHEN v_sort = 'default' THEN
              CASE paged.role
                WHEN 'admin' THEN 1
                WHEN 'moderator' THEN 2
                ELSE 3
              END
            ELSE 0 END ASC,
            CASE WHEN v_sort = 'activity' THEN (paged.submissions_total + paged.edits_total) ELSE 0 END DESC,
            CASE WHEN v_sort = 'last_sign_in' THEN paged.last_sign_in_at ELSE NULL END DESC NULLS LAST,
            paged.created_at DESC,
            paged.user_id DESC
        )
        FROM (
          SELECT *
          FROM filtered
          ORDER BY
            CASE WHEN v_sort = 'default' THEN
              CASE role
                WHEN 'admin' THEN 1
                WHEN 'moderator' THEN 2
                ELSE 3
              END
            ELSE 0 END ASC,
            CASE WHEN v_sort = 'activity' THEN (submissions_total + edits_total) ELSE 0 END DESC,
            CASE WHEN v_sort = 'last_sign_in' THEN last_sign_in_at ELSE NULL END DESC NULLS LAST,
            created_at DESC,
            user_id DESC
          LIMIT v_limit
          OFFSET v_offset
        ) paged
      ),
      '[]'::jsonb
    )
  INTO v_total, v_users;

  SELECT jsonb_build_object(
    'total', COUNT(*),
    'admin', COUNT(*) FILTER (WHERE COALESCE(ur.role::text, 'contributor') = 'admin'),
    'moderator', COUNT(*) FILTER (WHERE COALESCE(ur.role::text, 'contributor') = 'moderator'),
    'contributor', COUNT(*) FILTER (WHERE COALESCE(ur.role::text, 'contributor') NOT IN ('admin', 'moderator')),
    'suspended', COUNT(*) FILTER (WHERE us.user_id IS NOT NULL AND (us.expires_at IS NULL OR us.expires_at > now())),
    'unverified', COUNT(*) FILTER (WHERE u.email_confirmed_at IS NULL),
    'recent_7d', COUNT(*) FILTER (WHERE u.created_at >= now() - interval '7 days'),
    'recent_24h', COUNT(*) FILTER (WHERE u.created_at >= now() - interval '24 hours')
  )
  INTO v_counts
  FROM auth.users u
  LEFT JOIN public.user_roles ur ON ur.user_id = u.id
  LEFT JOIN public.user_suspensions us ON us.user_id = u.id;

  RETURN jsonb_build_object(
    'success', true,
    'total', v_total,
    'counts', v_counts,
    'users', v_users
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.admin_list_users(text, text, integer, integer, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_list_users(text, text, integer, integer, text) TO authenticated, service_role;

-- ────────────────────────────────────────────────────────────────────────────
-- 3. Extend admin_get_data_quality_summary() with recent & unverified user totals
-- ────────────────────────────────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION public.admin_get_data_quality_summary()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_caller_id     uuid := auth.uid();
  v_totals        jsonb;
  v_queue         jsonb;
  v_gaps          jsonb;
  v_duplicates    jsonb;
  v_sample_issues jsonb;
BEGIN
  IF v_caller_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  IF public.get_user_role() <> 'admin'::public.user_role_enum THEN
    RAISE EXCEPTION 'Admin privileges required';
  END IF;

  SELECT jsonb_build_object(
    'works', (SELECT COUNT(*) FROM public.works),
    'editions', (SELECT COUNT(*) FROM public.farsi_editions),
    'books', (SELECT COUNT(*) FROM public.books),
    'productions', (SELECT COUNT(*) FROM public.productions),
    'users', (SELECT COUNT(*) FROM auth.users),
    'users_last_7d', (SELECT COUNT(*) FROM auth.users WHERE created_at >= now() - interval '7 days'),
    'users_unverified', (SELECT COUNT(*) FROM auth.users WHERE email_confirmed_at IS NULL),
    'moderators', (SELECT COUNT(*) FROM public.user_roles WHERE role = 'moderator'::public.user_role_enum),
    'admins', (SELECT COUNT(*) FROM public.user_roles WHERE role = 'admin'::public.user_role_enum)
  ) INTO v_totals;

  SELECT jsonb_build_object(
    'pending_submissions', (
      SELECT COUNT(*) FROM public.pending_submissions
      WHERE status = 'pending'::public.submission_status_enum
    ),
    'oldest_pending_at', (
      SELECT MIN(submitted_at) FROM public.pending_submissions
      WHERE status = 'pending'::public.submission_status_enum
    ),
    'pending_older_than_7d', (
      SELECT COUNT(*) FROM public.pending_submissions
      WHERE status = 'pending'::public.submission_status_enum
        AND submitted_at < now() - interval '7 days'
    ),
    'open_flags', (
      SELECT COUNT(*) FROM public.flags
      WHERE status = 'open'::public.flag_status_enum
    ),
    'auto_hidden_editions', (
      SELECT COUNT(*) FROM public.farsi_editions
      WHERE is_auto_hidden = true
    ),
    'pending_claims', (
      SELECT COUNT(*) FROM public.person_profile_claims
      WHERE status = 'pending'
    )
  ) INTO v_queue;

  SELECT jsonb_build_object(
    'editions_missing_pub_year', (
      SELECT COUNT(*) FROM public.farsi_editions
      WHERE publication_status = 'published'
        AND publication_year_solar IS NULL
        AND publication_year_gregorian IS NULL
    ),
    'editions_missing_publisher', (
      SELECT COUNT(*) FROM public.farsi_editions
      WHERE publication_status = 'published'
        AND NULLIF(btrim(COALESCE(publisher, '')), '') IS NULL
    ),
    'editions_missing_page_count', (
      SELECT COUNT(*) FROM public.farsi_editions
      WHERE publication_status = 'published'
        AND page_count IS NULL
    ),
    'editions_missing_synopsis', (
      SELECT COUNT(*) FROM public.farsi_editions
      WHERE NULLIF(btrim(COALESCE(synopsis, '')), '') IS NULL
    ),
    'editions_unverified', (
      SELECT COUNT(*) FROM public.farsi_editions
      WHERE is_verified = false
    ),
    'works_missing_original_title', (
      SELECT COUNT(*) FROM public.works
      WHERE COALESCE(source_language, 'fa') <> 'fa'
        AND NULLIF(btrim(COALESCE(original_title, '')), '') IS NULL
    ),
    'books_missing_isbn', (
      SELECT COUNT(*) FROM public.books
      WHERE publication_status = 'published'
        AND NULLIF(btrim(COALESCE(isbn, '')), '') IS NULL
    ),
    'books_suspicious_isbn', (
      SELECT COUNT(*) FROM public.books
      WHERE NULLIF(btrim(COALESCE(isbn, '')), '') IS NOT NULL
        AND (
          regexp_replace(isbn, '[^0-9Xx]', '', 'g') !~ '^(97[89][0-9]{10}|[0-9]{9}[0-9Xx])$'
        )
    ),
    'books_missing_publisher', (
      SELECT COUNT(*) FROM public.books
      WHERE publication_status = 'published'
        AND NULLIF(btrim(COALESCE(publisher, '')), '') IS NULL
    )
  ) INTO v_gaps;

  -- Duplicate candidates: duplicate book ISBNs + duplicate normalized play title/playwright pairs
  WITH book_isbn_dups AS (
    SELECT
      'book_isbn'::text AS kind,
      regexp_replace(upper(b.isbn), '[^0-9X]', '', 'g') AS match_key,
      MIN(b.title_fa) AS label,
      COUNT(*)::int AS item_count,
      jsonb_agg(
        jsonb_build_object(
          'id', b.id,
          'title', b.title_fa,
          'subtitle', COALESCE(b.publisher, 'بدون ناشر'),
          'href', '/book/' || b.id::text
        )
        ORDER BY b.created_at ASC
      ) AS items
    FROM public.books b
    WHERE NULLIF(btrim(COALESCE(b.isbn, '')), '') IS NOT NULL
      AND length(regexp_replace(upper(b.isbn), '[^0-9X]', '', 'g')) >= 10
    GROUP BY regexp_replace(upper(b.isbn), '[^0-9X]', '', 'g')
    HAVING COUNT(*) > 1
    LIMIT 15
  ),
  edition_title_dups AS (
    SELECT
      'edition_title'::text AS kind,
      public.normalize_farsi_search_key(e.title_fa) || '|' ||
        COALESCE(public.normalize_farsi_search_key(array_to_string(w.playwright_fa, ',')), '') AS match_key,
      MIN(e.title_fa) AS label,
      COUNT(*)::int AS item_count,
      jsonb_agg(
        jsonb_build_object(
          'id', e.id,
          'title', e.title_fa,
          'subtitle', concat_ws(' · ', NULLIF(btrim(COALESCE(e.publisher, '')), ''), e.publication_year_solar::text),
          'href', '/play/' || e.id::text
        )
        ORDER BY e.created_at ASC
      ) AS items
    FROM public.farsi_editions e
    JOIN public.works w ON w.id = e.work_id
    WHERE NULLIF(btrim(COALESCE(e.title_fa, '')), '') IS NOT NULL
    GROUP BY
      public.normalize_farsi_search_key(e.title_fa),
      public.normalize_farsi_search_key(array_to_string(w.playwright_fa, ','))
    HAVING COUNT(*) > 1
    ORDER BY COUNT(*) DESC
    LIMIT 15
  ),
  combined_dups AS (
    SELECT * FROM book_isbn_dups
    UNION ALL
    SELECT * FROM edition_title_dups
  )
  SELECT COALESCE(jsonb_agg(row_to_json(combined_dups)), '[]'::jsonb)
  INTO v_duplicates
  FROM combined_dups;

  -- Sample actionable records across key gaps
  WITH suspicious_books AS (
    SELECT
      'suspicious_isbn'::text AS issue_type,
      b.id::text AS record_id,
      b.title_fa AS title,
      COALESCE(b.isbn, '') AS detail,
      '/book/' || b.id::text AS href
    FROM public.books b
    WHERE NULLIF(btrim(COALESCE(b.isbn, '')), '') IS NOT NULL
      AND regexp_replace(b.isbn, '[^0-9Xx]', '', 'g') !~ '^(97[89][0-9]{10}|[0-9]{9}[0-9Xx])$'
    ORDER BY b.updated_at DESC
    LIMIT 8
  ),
  missing_year_editions AS (
    SELECT
      'missing_pub_year'::text AS issue_type,
      e.id::text AS record_id,
      e.title_fa AS title,
      COALESCE(NULLIF(btrim(e.publisher), ''), 'بدون ناشر') AS detail,
      '/play/' || e.id::text AS href
    FROM public.farsi_editions e
    WHERE e.publication_status = 'published'
      AND e.publication_year_solar IS NULL
      AND e.publication_year_gregorian IS NULL
    ORDER BY e.updated_at DESC
    LIMIT 8
  ),
  missing_original_works AS (
    SELECT
      'missing_original_title'::text AS issue_type,
      e.id::text AS record_id,
      e.title_fa AS title,
      COALESCE(w.source_language, '') AS detail,
      '/play/' || e.id::text AS href
    FROM public.farsi_editions e
    JOIN public.works w ON w.id = e.work_id
    WHERE COALESCE(w.source_language, 'fa') <> 'fa'
      AND NULLIF(btrim(COALESCE(w.original_title, '')), '') IS NULL
    ORDER BY e.updated_at DESC
    LIMIT 8
  ),
  missing_publisher_books AS (
    SELECT
      'missing_book_publisher'::text AS issue_type,
      b.id::text AS record_id,
      b.title_fa AS title,
      COALESCE(b.publication_year_solar::text, 'بدون سال') AS detail,
      '/book/' || b.id::text AS href
    FROM public.books b
    WHERE b.publication_status = 'published'
      AND NULLIF(btrim(COALESCE(b.publisher, '')), '') IS NULL
    ORDER BY b.updated_at DESC
    LIMIT 8
  ),
  all_samples AS (
    SELECT * FROM suspicious_books
    UNION ALL
    SELECT * FROM missing_year_editions
    UNION ALL
    SELECT * FROM missing_original_works
    UNION ALL
    SELECT * FROM missing_publisher_books
  )
  SELECT COALESCE(jsonb_agg(row_to_json(all_samples)), '[]'::jsonb)
  INTO v_sample_issues
  FROM all_samples;

  RETURN jsonb_build_object(
    'success', true,
    'totals', v_totals,
    'queue', v_queue,
    'gaps', v_gaps,
    'duplicates', v_duplicates,
    'sample_issues', v_sample_issues
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.admin_get_data_quality_summary() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_get_data_quality_summary() TO authenticated, service_role;
