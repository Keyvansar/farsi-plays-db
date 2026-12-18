-- Admin console migration:
-- 1. public.admin_audit_log for privileged admin actions (e.g. role changes).
-- 2. Strict admin-only SECURITY DEFINER RPCs:
--      - public.admin_list_users
--      - public.admin_set_user_role
--      - public.admin_get_data_quality_summary
--      - public.admin_list_audit_log
--
-- Security invariants:
--   - All RPCs require auth.uid() IS NOT NULL AND public.get_user_role() = 'admin'.
--   - public.admin_audit_log has RLS enabled with no direct client write grants.
--   - Self-demotion and removing the last remaining admin are blocked atomically.
--   - Search patterns escape LIKE wildcards (\, %, _).

CREATE TABLE IF NOT EXISTS public.admin_audit_log (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id    uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  action      text NOT NULL,
  target_type text NOT NULL,
  target_id   text,
  reason      text,
  details     jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at  timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_admin_audit_log_created_at
  ON public.admin_audit_log (created_at DESC);

CREATE INDEX IF NOT EXISTS idx_admin_audit_log_actor_id
  ON public.admin_audit_log (actor_id);

ALTER TABLE public.admin_audit_log ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.admin_audit_log FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.admin_audit_log TO service_role;
GRANT INSERT, SELECT ON TABLE public.admin_audit_log TO service_role;

DROP POLICY IF EXISTS "Admins can read admin_audit_log" ON public.admin_audit_log;
CREATE POLICY "Admins can read admin_audit_log"
  ON public.admin_audit_log
  FOR SELECT
  TO authenticated
  USING (public.get_user_role() = 'admin'::public.user_role_enum);

-- Helper: escape LIKE/ILIKE wildcard characters safely
CREATE OR REPLACE FUNCTION public._admin_escape_like(p_input text)
RETURNS text
LANGUAGE sql
IMMUTABLE
AS $function$
  SELECT replace(replace(replace(COALESCE(p_input, ''), E'\\', E'\\\\'), '%', E'\\%'), '_', E'\\_');
$function$;

REVOKE ALL ON FUNCTION public._admin_escape_like(text) FROM PUBLIC, anon, authenticated;

-- 1. List users with role, profile info, and contribution counts (admin only)
CREATE OR REPLACE FUNCTION public.admin_list_users(
  p_search text DEFAULT NULL,
  p_role   text DEFAULT NULL,
  p_limit  integer DEFAULT 100,
  p_offset integer DEFAULT 0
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
      COALESCE(up.city, '') AS city,
      COALESCE(sub_counts.submissions_total, 0) AS submissions_total,
      COALESCE(sub_counts.submissions_pending, 0) AS submissions_pending,
      COALESCE(edit_counts.edits_total, 0) AS edits_total,
      COALESCE(claim_counts.approved_claims, 0) AS approved_claims
    FROM auth.users u
    LEFT JOIN public.user_roles ur ON ur.user_id = u.id
    LEFT JOIN public.user_profiles up ON up.user_id = u.id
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
    WHERE (v_role IS NULL OR v_role = 'all' OR role = v_role)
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
        SELECT jsonb_agg(row_to_json(paged) ORDER BY
          CASE paged.role
            WHEN 'admin' THEN 1
            WHEN 'moderator' THEN 2
            ELSE 3
          END,
          paged.created_at DESC
        )
        FROM (
          SELECT *
          FROM filtered
          ORDER BY
            CASE role
              WHEN 'admin' THEN 1
              WHEN 'moderator' THEN 2
              ELSE 3
            END,
            created_at DESC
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
    'contributor', COUNT(*) FILTER (WHERE COALESCE(ur.role::text, 'contributor') NOT IN ('admin', 'moderator'))
  )
  INTO v_counts
  FROM auth.users u
  LEFT JOIN public.user_roles ur ON ur.user_id = u.id;

  RETURN jsonb_build_object(
    'success', true,
    'total', v_total,
    'counts', v_counts,
    'users', v_users
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.admin_list_users(text, text, integer, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_list_users(text, text, integer, integer) TO authenticated, service_role;

-- 2. Change a user's role with safety guards and audit logging (admin only)
CREATE OR REPLACE FUNCTION public.admin_set_user_role(
  p_target_user_id uuid,
  p_new_role       public.user_role_enum,
  p_reason         text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_caller_id    uuid := auth.uid();
  v_old_role     public.user_role_enum;
  v_target_email text;
  v_admin_count  bigint;
  v_reason       text := NULLIF(btrim(COALESCE(p_reason, '')), '');
BEGIN
  IF v_caller_id IS NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'Authentication required');
  END IF;

  IF public.get_user_role() <> 'admin'::public.user_role_enum THEN
    RETURN jsonb_build_object('success', false, 'error', 'Admin privileges required');
  END IF;

  IF p_target_user_id IS NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'Target user is required');
  END IF;

  IF p_new_role NOT IN (
    'contributor'::public.user_role_enum,
    'moderator'::public.user_role_enum,
    'admin'::public.user_role_enum
  ) THEN
    RETURN jsonb_build_object('success', false, 'error', 'Invalid target role');
  END IF;

  SELECT email::text INTO v_target_email
  FROM auth.users
  WHERE id = p_target_user_id;

  IF v_target_email IS NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'User not found');
  END IF;

  SELECT role INTO v_old_role
  FROM public.user_roles
  WHERE user_id = p_target_user_id;

  v_old_role := COALESCE(v_old_role, 'contributor'::public.user_role_enum);

  IF v_caller_id = p_target_user_id AND p_new_role <> 'admin'::public.user_role_enum THEN
    RETURN jsonb_build_object(
      'success', false,
      'error', 'نمی‌توانید نقش مدیریت خودتان را کاهش دهید.'
    );
  END IF;

  IF v_old_role = 'admin'::public.user_role_enum
     AND p_new_role <> 'admin'::public.user_role_enum THEN
    SELECT COUNT(*) INTO v_admin_count
    FROM public.user_roles
    WHERE role = 'admin'::public.user_role_enum;

    IF v_admin_count <= 1 THEN
      RETURN jsonb_build_object(
        'success', false,
        'error', 'حداقل یک مدیر فعال باید در سیستم باقی بماند.'
      );
    END IF;
  END IF;

  IF v_old_role = p_new_role THEN
    RETURN jsonb_build_object(
      'success', true,
      'changed', false,
      'old_role', v_old_role::text,
      'new_role', p_new_role::text
    );
  END IF;

  INSERT INTO public.user_roles (user_id, role, granted_by, granted_at)
  VALUES (p_target_user_id, p_new_role, v_caller_id, now())
  ON CONFLICT (user_id) DO UPDATE
    SET role = EXCLUDED.role,
        granted_by = EXCLUDED.granted_by,
        granted_at = EXCLUDED.granted_at;

  INSERT INTO public.admin_audit_log (
    actor_id,
    action,
    target_type,
    target_id,
    reason,
    details
  )
  VALUES (
    v_caller_id,
    'role_changed',
    'user',
    p_target_user_id::text,
    v_reason,
    jsonb_build_object(
      'target_email', v_target_email,
      'old_role', v_old_role::text,
      'new_role', p_new_role::text
    )
  );

  RETURN jsonb_build_object(
    'success', true,
    'changed', true,
    'old_role', v_old_role::text,
    'new_role', p_new_role::text
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.admin_set_user_role(uuid, public.user_role_enum, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_set_user_role(uuid, public.user_role_enum, text) TO authenticated, service_role;

-- 3. Catalog health, queue aging, data quality gaps, and duplicate candidates (admin only)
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

-- 4. Unified chronological audit log across admin, moderation, claims, flags, and edits (admin only)
CREATE OR REPLACE FUNCTION public.admin_list_audit_log(
  p_source text DEFAULT 'all',
  p_search text DEFAULT NULL,
  p_limit  integer DEFAULT 80,
  p_offset integer DEFAULT 0
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_caller_id uuid := auth.uid();
  v_limit     integer := LEAST(GREATEST(COALESCE(p_limit, 80), 1), 200);
  v_offset    integer := GREATEST(COALESCE(p_offset, 0), 0);
  v_source    text := COALESCE(NULLIF(btrim(COALESCE(p_source, '')), ''), 'all');
  v_search    text := NULLIF(btrim(COALESCE(p_search, '')), '');
  v_pattern   text;
  v_entries   jsonb := '[]'::jsonb;
  v_total     bigint := 0;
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

  WITH raw_events AS (
    SELECT
      ('admin-' || a.id::text) AS event_id,
      'admin'::text AS source,
      a.action AS action_code,
      a.actor_id,
      a.target_type,
      a.target_id,
      COALESCE(a.details->>'target_email', a.target_id, '—') AS target_label,
      NULL::text AS target_href,
      a.reason AS notes,
      a.details AS details,
      a.created_at AS event_at
    FROM public.admin_audit_log a

    UNION ALL

    SELECT
      ('sub-' || ps.id::text) AS event_id,
      'submission'::text AS source,
      (ps.status::text || ':' || ps.action_type::text) AS action_code,
      ps.reviewed_by AS actor_id,
      'submission'::text AS target_type,
      ps.edition_id::text AS target_id,
      COALESCE(
        NULLIF(btrim(ps.payload->>'title_fa'), ''),
        NULLIF(btrim(ps.payload->'play'->>'title_fa'), ''),
        NULLIF(btrim(ps.payload->'book'->>'title_fa'), ''),
        NULLIF(btrim(ps.payload->>'book_title'), ''),
        NULLIF(btrim(ps.payload->>'person_name'), ''),
        ps.field_name,
        'درخواست'
      ) AS target_label,
      CASE
        WHEN ps.edition_id IS NOT NULL THEN '/play/' || ps.edition_id::text
        ELSE NULL
      END AS target_href,
      ps.review_notes AS notes,
      jsonb_build_object(
        'status', ps.status::text,
        'action_type', ps.action_type::text,
        'field_name', ps.field_name
      ) AS details,
      ps.reviewed_at AS event_at
    FROM public.pending_submissions ps
    WHERE ps.reviewed_at IS NOT NULL

    UNION ALL

    SELECT
      ('claim-' || pc.id::text) AS event_id,
      'claim'::text AS source,
      ('claim_' || pc.status::text) AS action_code,
      pc.reviewed_by AS actor_id,
      'person_claim'::text AS target_type,
      pc.id::text AS target_id,
      pc.person_name AS target_label,
      '/person/' || pc.person_name AS target_href,
      pc.review_notes AS notes,
      jsonb_build_object(
        'status', pc.status::text,
        'role', pc.role::text
      ) AS details,
      pc.reviewed_at AS event_at
    FROM public.person_profile_claims pc
    WHERE pc.reviewed_at IS NOT NULL

    UNION ALL

    SELECT
      ('flag-' || f.id::text) AS event_id,
      'flag'::text AS source,
      ('flag_' || f.status::text) AS action_code,
      f.resolved_by AS actor_id,
      'flag'::text AS target_type,
      f.edition_id::text AS target_id,
      COALESCE(e.title_fa, 'اثر') AS target_label,
      '/play/' || f.edition_id::text AS target_href,
      f.description AS notes,
      jsonb_build_object(
        'status', f.status::text,
        'flag_type', f.flag_type::text
      ) AS details,
      f.resolved_at AS event_at
    FROM public.flags f
    LEFT JOIN public.farsi_editions e ON e.id = f.edition_id
    WHERE f.resolved_at IS NOT NULL

    UNION ALL

    SELECT
      ('edit-' || eh.id::text) AS event_id,
      'edit'::text AS source,
      'field_edited'::text AS action_code,
      eh.changed_by AS actor_id,
      'edition'::text AS target_type,
      eh.edition_id::text AS target_id,
      COALESCE(e.title_fa, 'اثر') AS target_label,
      '/play/' || eh.edition_id::text AS target_href,
      eh.field_name AS notes,
      jsonb_build_object(
        'field_name', eh.field_name,
        'old_value', eh.old_value,
        'new_value', eh.new_value
      ) AS details,
      eh.changed_at AS event_at
    FROM public.edit_history eh
    LEFT JOIN public.farsi_editions e ON e.id = eh.edition_id
    WHERE eh.changed_at IS NOT NULL
  ),
  enriched AS (
    SELECT
      ev.event_id,
      ev.source,
      ev.action_code,
      ev.actor_id,
      COALESCE(
        NULLIF(btrim(up.display_name), ''),
        NULLIF(btrim(u.raw_user_meta_data->>'display_name'), ''),
        split_part(COALESCE(u.email::text, ''), '@', 1),
        'سیستم'
      ) AS actor_name,
      COALESCE(u.email::text, '') AS actor_email,
      ev.target_type,
      ev.target_id,
      ev.target_label,
      ev.target_href,
      ev.notes,
      ev.details,
      ev.event_at
    FROM raw_events ev
    LEFT JOIN auth.users u ON u.id = ev.actor_id
    LEFT JOIN public.user_profiles up ON up.user_id = ev.actor_id
    WHERE (v_source = 'all' OR ev.source = v_source)
  ),
  filtered AS (
    SELECT *
    FROM enriched
    WHERE v_pattern IS NULL
      OR actor_name ILIKE v_pattern ESCAPE E'\\'
      OR actor_email ILIKE v_pattern ESCAPE E'\\'
      OR target_label ILIKE v_pattern ESCAPE E'\\'
      OR COALESCE(notes, '') ILIKE v_pattern ESCAPE E'\\'
      OR action_code ILIKE v_pattern ESCAPE E'\\'
  )
  SELECT
    (SELECT COUNT(*) FROM filtered),
    COALESCE(
      (
        SELECT jsonb_agg(row_to_json(paged) ORDER BY paged.event_at DESC)
        FROM (
          SELECT *
          FROM filtered
          ORDER BY event_at DESC
          LIMIT v_limit
          OFFSET v_offset
        ) paged
      ),
      '[]'::jsonb
    )
  INTO v_total, v_entries;

  RETURN jsonb_build_object(
    'success', true,
    'total', v_total,
    'entries', v_entries
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.admin_list_audit_log(text, text, integer, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_list_audit_log(text, text, integer, integer) TO authenticated, service_role;
