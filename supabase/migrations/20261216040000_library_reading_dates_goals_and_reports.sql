-- ============================================================================
-- Migration: 20261216040000_library_reading_dates_goals_and_reports.sql
-- Personal Library Reading Dates, Annual Reading Goals, and Opt-In Public
-- Reading Reports:
--   1. Adds `started_at` and `finished_at` (date) columns + ordering CHECK
--      and index to `public.user_library_entries`.
--   2. Adds `auto_fill_reading_dates` (default true) and
--      `show_reading_stats_publicly` (default false) to `public.user_profiles`.
--   3. Creates `public.user_reading_goals` keyed by (user_id, solar_year) with
--      strict owner-only RLS policies.
--   4. Updates `get_account_overview`, `get_my_library`, and
--      `upsert_library_entry` to support reading dates, goals, and preferences.
--   5. Adds `upsert_reading_goal`, `delete_reading_goal`, and privacy-safe
--      `get_public_reading_profile` RPCs.
-- ============================================================================

-- ────────────────────────────────────────────────────────────────────────────
-- 1. Extend user_library_entries with canonical reading dates
-- ────────────────────────────────────────────────────────────────────────────

ALTER TABLE public.user_library_entries
  ADD COLUMN IF NOT EXISTS started_at date,
  ADD COLUMN IF NOT EXISTS finished_at date;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'user_library_entries_dates_order_check'
      AND conrelid = 'public.user_library_entries'::regclass
  ) THEN
    ALTER TABLE public.user_library_entries
      ADD CONSTRAINT user_library_entries_dates_order_check
      CHECK (started_at IS NULL OR finished_at IS NULL OR finished_at >= started_at);
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_user_library_entries_user_finished
  ON public.user_library_entries (user_id, finished_at DESC NULLS LAST);

-- ────────────────────────────────────────────────────────────────────────────
-- 2. Extend user_profiles with reading-date auto-fill & public stats opt-in
-- ────────────────────────────────────────────────────────────────────────────

ALTER TABLE public.user_profiles
  ADD COLUMN IF NOT EXISTS auto_fill_reading_dates boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS show_reading_stats_publicly boolean NOT NULL DEFAULT false;

-- ────────────────────────────────────────────────────────────────────────────
-- 3. Create user_reading_goals (per Solar Hijri year)
-- ────────────────────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS public.user_reading_goals (
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  solar_year integer NOT NULL CHECK (solar_year BETWEEN 1300 AND 1500),
  target_plays integer NOT NULL CHECK (target_plays BETWEEN 1 AND 1000),
  target_pages integer CHECK (target_pages IS NULL OR target_pages BETWEEN 1 AND 500000),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, solar_year)
);

CREATE INDEX IF NOT EXISTS idx_user_reading_goals_user_year
  ON public.user_reading_goals (user_id, solar_year DESC);

ALTER TABLE public.user_reading_goals ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users manage own reading goals" ON public.user_reading_goals;
CREATE POLICY "Users manage own reading goals"
  ON public.user_reading_goals FOR ALL TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.user_reading_goals TO authenticated, service_role;

-- ────────────────────────────────────────────────────────────────────────────
-- 4. Update get_account_overview to include new user_profiles fields
-- ────────────────────────────────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION public.get_account_overview()
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_user_id uuid;
  v_profile json;
  v_library_stats json;
  v_saved_searches_count bigint;
  v_contrib_stats json;
  v_claims json;
  v_pending_incoming_contacts bigint;
  v_outgoing_contacts_count bigint;
BEGIN
  v_user_id := auth.uid();
  IF v_user_id IS NULL THEN
    RETURN json_build_object('success', false, 'error', 'Authentication required');
  END IF;

  SELECT row_to_json(p) INTO v_profile
  FROM (
    SELECT
      user_id, display_name, theater_roles, city, bio,
      website_url, social_url, theme_preference, default_view_mode,
      default_group_by_work, default_page_size,
      accept_contact_requests, contact_guidance,
      auto_fill_reading_dates, show_reading_stats_publicly,
      updated_at
    FROM public.user_profiles
    WHERE user_id = v_user_id
  ) p;

  SELECT json_build_object(
    'total', COUNT(*),
    'owned', COUNT(*) FILTER (WHERE is_owned = true),
    'want_to_read', COUNT(*) FILTER (WHERE reading_status = 'want_to_read'),
    'reading', COUNT(*) FILTER (WHERE reading_status = 'reading'),
    'read', COUNT(*) FILTER (WHERE reading_status = 'read'),
    'dropped', COUNT(*) FILTER (WHERE reading_status = 'dropped'),
    'lists_count', (SELECT COUNT(*) FROM public.user_reading_lists WHERE user_id = v_user_id)
  ) INTO v_library_stats
  FROM public.user_library_entries
  WHERE user_id = v_user_id;

  SELECT COUNT(*) INTO v_saved_searches_count
  FROM public.user_saved_searches
  WHERE user_id = v_user_id;

  SELECT json_build_object(
    'submissions_total', (SELECT COUNT(*) FROM public.pending_submissions WHERE submitted_by = v_user_id),
    'submissions_approved', (SELECT COUNT(*) FROM public.pending_submissions WHERE submitted_by = v_user_id AND status = 'approved'),
    'submissions_pending', (SELECT COUNT(*) FROM public.pending_submissions WHERE submitted_by = v_user_id AND status = 'pending'),
    'submissions_rejected', (SELECT COUNT(*) FROM public.pending_submissions WHERE submitted_by = v_user_id AND status = 'rejected'),
    'staged_plays', (SELECT COUNT(*) FROM public.farsi_editions WHERE submitted_by = v_user_id AND publication_status = 'staged_unpublished'),
    'direct_edits', (SELECT COUNT(*) FROM public.edit_history WHERE changed_by = v_user_id)
  ) INTO v_contrib_stats;

  SELECT COALESCE(json_agg(c ORDER BY c.created_at DESC), '[]'::json) INTO v_claims
  FROM (
    SELECT id, person_name, person_name_norm, role, verification_note, verification_url,
           status, review_notes, reviewed_at, created_at
    FROM public.person_profile_claims
    WHERE user_id = v_user_id
  ) c;

  SELECT COUNT(*) INTO v_pending_incoming_contacts
  FROM public.person_contact_requests
  WHERE target_user_id = v_user_id AND status = 'pending';

  SELECT COUNT(*) INTO v_outgoing_contacts_count
  FROM public.person_contact_requests
  WHERE requester_user_id = v_user_id;

  RETURN json_build_object(
    'success', true,
    'profile', v_profile,
    'library', v_library_stats,
    'saved_searches_count', COALESCE(v_saved_searches_count, 0),
    'contributions', v_contrib_stats,
    'claims', v_claims,
    'contacts', json_build_object(
      'pending_incoming', COALESCE(v_pending_incoming_contacts, 0),
      'outgoing_total', COALESCE(v_outgoing_contacts_count, 0)
    )
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.get_account_overview() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.get_account_overview() FROM anon;
GRANT EXECUTE ON FUNCTION public.get_account_overview() TO authenticated, service_role;

-- ────────────────────────────────────────────────────────────────────────────
-- 5. Update get_my_library to return reading dates, goals, and preferences
-- ────────────────────────────────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION public.get_my_library()
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_user_id uuid;
  v_entries json;
  v_lists json;
  v_goals json;
  v_auto_fill boolean := true;
  v_show_public boolean := false;
BEGIN
  v_user_id := auth.uid();
  IF v_user_id IS NULL THEN
    RETURN json_build_object('success', false, 'error', 'Authentication required');
  END IF;

  SELECT
    COALESCE(up.auto_fill_reading_dates, true),
    COALESCE(up.show_reading_stats_publicly, false)
  INTO v_auto_fill, v_show_public
  FROM public.user_profiles up
  WHERE up.user_id = v_user_id;

  SELECT COALESCE(json_agg(l ORDER BY l.created_at ASC), '[]'::json) INTO v_lists
  FROM (
    SELECT
      rl.id,
      rl.name,
      rl.description,
      rl.created_at,
      rl.updated_at,
      (SELECT COUNT(*) FROM public.user_reading_list_items rli WHERE rli.list_id = rl.id) AS item_count
    FROM public.user_reading_lists rl
    WHERE rl.user_id = v_user_id
  ) l;

  SELECT COALESCE(json_agg(g ORDER BY g.solar_year DESC), '[]'::json) INTO v_goals
  FROM (
    SELECT
      rg.solar_year,
      rg.target_plays,
      rg.target_pages,
      rg.updated_at
    FROM public.user_reading_goals rg
    WHERE rg.user_id = v_user_id
  ) g;

  SELECT COALESCE(json_agg(row_data ORDER BY row_data.updated_at DESC), '[]'::json) INTO v_entries
  FROM (
    SELECT
      le.id,
      le.edition_id,
      le.reading_status,
      le.is_owned,
      le.personal_note,
      le.started_at,
      le.finished_at,
      le.created_at,
      le.updated_at,
      fe.title_fa,
      fe.publisher,
      fe.publication_year_solar,
      fe.publication_year_gregorian,
      fe.publication_status,
      fe.translator_fa,
      fe.page_count,
      fe.cast_total,
      fe.duration_minutes,
      w.playwright_fa,
      w.original_title,
      w.source_language,
      COALESCE(
        (
          SELECT array_agg(rli.list_id)
          FROM public.user_reading_list_items rli
          INNER JOIN public.user_reading_lists rl ON rl.id = rli.list_id
          WHERE rli.edition_id = le.edition_id AND rl.user_id = v_user_id
        ),
        '{}'::uuid[]
      ) AS list_ids
    FROM public.user_library_entries le
    INNER JOIN public.farsi_editions fe ON fe.id = le.edition_id
    LEFT JOIN public.works w ON w.id = fe.work_id
    WHERE le.user_id = v_user_id
  ) row_data;

  RETURN json_build_object(
    'success', true,
    'lists', v_lists,
    'entries', v_entries,
    'goals', v_goals,
    'preferences', json_build_object(
      'auto_fill_reading_dates', COALESCE(v_auto_fill, true),
      'show_reading_stats_publicly', COALESCE(v_show_public, false)
    )
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.get_my_library() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.get_my_library() FROM anon;
GRANT EXECUTE ON FUNCTION public.get_my_library() TO authenticated, service_role;

-- ────────────────────────────────────────────────────────────────────────────
-- 6. Update upsert_library_entry with optional reading dates
-- ────────────────────────────────────────────────────────────────────────────

DROP FUNCTION IF EXISTS public.upsert_library_entry(uuid, text, boolean, text, uuid[]);

CREATE OR REPLACE FUNCTION public.upsert_library_entry(
  p_edition_id uuid,
  p_reading_status text DEFAULT NULL,
  p_is_owned boolean DEFAULT false,
  p_personal_note text DEFAULT NULL,
  p_list_ids uuid[] DEFAULT NULL,
  p_started_at date DEFAULT NULL,
  p_finished_at date DEFAULT NULL,
  p_update_dates boolean DEFAULT false
)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_user_id uuid;
  v_status text;
  v_note text;
  v_owned boolean;
  v_valid_list_ids uuid[];
  v_list_id uuid;
  v_existing_started date;
  v_existing_finished date;
  v_started_at date;
  v_finished_at date;
BEGIN
  v_user_id := auth.uid();
  IF v_user_id IS NULL THEN
    RETURN json_build_object('success', false, 'error', 'Authentication required');
  END IF;

  IF NOT EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = p_edition_id) THEN
    RETURN json_build_object('success', false, 'error', 'نمایشنامه مورد نظر یافت نشد.');
  END IF;

  v_status := NULLIF(btrim(COALESCE(p_reading_status, '')), '');
  IF v_status IS NOT NULL AND v_status NOT IN ('want_to_read', 'reading', 'read', 'dropped') THEN
    RETURN json_build_object('success', false, 'error', 'وضعیت خوانش نامعتبر است.');
  END IF;

  v_owned := COALESCE(p_is_owned, false);
  v_note := NULLIF(btrim(COALESCE(p_personal_note, '')), '');
  IF v_note IS NOT NULL AND char_length(v_note) > 1000 THEN
    RETURN json_build_object('success', false, 'error', 'یادداشت شخصی حداکثر ۱۰۰۰ کاراکتر می‌تواند باشد.');
  END IF;

  SELECT le.started_at, le.finished_at
  INTO v_existing_started, v_existing_finished
  FROM public.user_library_entries le
  WHERE le.user_id = v_user_id AND le.edition_id = p_edition_id;

  IF COALESCE(p_update_dates, false) THEN
    v_started_at := p_started_at;
    v_finished_at := p_finished_at;
  ELSE
    v_started_at := v_existing_started;
    v_finished_at := v_existing_finished;
  END IF;

  IF v_started_at IS NOT NULL AND v_finished_at IS NOT NULL AND v_finished_at < v_started_at THEN
    RETURN json_build_object(
      'success', false,
      'error', 'تاریخ پایان مطالعه نمی‌تواند پیش از تاریخ شروع باشد.'
    );
  END IF;

  -- Sync custom reading list memberships if caller provided p_list_ids
  IF p_list_ids IS NOT NULL THEN
    SELECT COALESCE(array_agg(l.id), '{}'::uuid[]) INTO v_valid_list_ids
    FROM public.user_reading_lists l
    WHERE l.user_id = v_user_id AND l.id = ANY(p_list_ids);

    DELETE FROM public.user_reading_list_items rli
    USING public.user_reading_lists rl
    WHERE rli.list_id = rl.id
      AND rl.user_id = v_user_id
      AND rli.edition_id = p_edition_id
      AND NOT (rli.list_id = ANY(v_valid_list_ids));

    FOREACH v_list_id IN ARRAY v_valid_list_ids LOOP
      INSERT INTO public.user_reading_list_items (list_id, edition_id)
      VALUES (v_list_id, p_edition_id)
      ON CONFLICT DO NOTHING;
    END LOOP;
  ELSE
    SELECT COALESCE(array_agg(rli.list_id), '{}'::uuid[]) INTO v_valid_list_ids
    FROM public.user_reading_list_items rli
    INNER JOIN public.user_reading_lists rl ON rl.id = rli.list_id
    WHERE rl.user_id = v_user_id AND rli.edition_id = p_edition_id;
  END IF;

  -- If completely empty (no status, not owned, no note, no lists, no dates), remove entry cleanly
  IF v_status IS NULL
     AND v_owned = false
     AND v_note IS NULL
     AND cardinality(v_valid_list_ids) = 0
     AND v_started_at IS NULL
     AND v_finished_at IS NULL THEN
    DELETE FROM public.user_library_entries
    WHERE user_id = v_user_id AND edition_id = p_edition_id;

    RETURN json_build_object('success', true, 'removed', true, 'edition_id', p_edition_id);
  END IF;

  INSERT INTO public.user_library_entries (
    user_id, edition_id, reading_status, is_owned, personal_note,
    started_at, finished_at, updated_at
  )
  VALUES (
    v_user_id, p_edition_id, v_status, v_owned, v_note,
    v_started_at, v_finished_at, now()
  )
  ON CONFLICT (user_id, edition_id)
  DO UPDATE SET
    reading_status = EXCLUDED.reading_status,
    is_owned = EXCLUDED.is_owned,
    personal_note = EXCLUDED.personal_note,
    started_at = EXCLUDED.started_at,
    finished_at = EXCLUDED.finished_at,
    updated_at = now();

  RETURN json_build_object(
    'success', true,
    'removed', false,
    'edition_id', p_edition_id,
    'reading_status', v_status,
    'is_owned', v_owned,
    'started_at', v_started_at,
    'finished_at', v_finished_at,
    'list_ids', v_valid_list_ids
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.upsert_library_entry(uuid, text, boolean, text, uuid[], date, date, boolean) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.upsert_library_entry(uuid, text, boolean, text, uuid[], date, date, boolean) FROM anon;
GRANT EXECUTE ON FUNCTION public.upsert_library_entry(uuid, text, boolean, text, uuid[], date, date, boolean) TO authenticated, service_role;

-- ────────────────────────────────────────────────────────────────────────────
-- 7. RPCs: upsert_reading_goal & delete_reading_goal
-- ────────────────────────────────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION public.upsert_reading_goal(
  p_solar_year integer,
  p_target_plays integer,
  p_target_pages integer DEFAULT NULL
)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_user_id uuid;
BEGIN
  v_user_id := auth.uid();
  IF v_user_id IS NULL THEN
    RETURN json_build_object('success', false, 'error', 'Authentication required');
  END IF;

  IF p_solar_year IS NULL OR p_solar_year < 1300 OR p_solar_year > 1500 THEN
    RETURN json_build_object('success', false, 'error', 'سال شمسی نامعتبر است.');
  END IF;

  IF p_target_plays IS NULL OR p_target_plays < 1 OR p_target_plays > 1000 THEN
    RETURN json_build_object('success', false, 'error', 'هدف تعداد نمایشنامه باید بین ۱ تا ۱۰۰۰ باشد.');
  END IF;

  IF p_target_pages IS NOT NULL AND (p_target_pages < 1 OR p_target_pages > 500000) THEN
    RETURN json_build_object('success', false, 'error', 'هدف تعداد صفحات نامعتبر است.');
  END IF;

  INSERT INTO public.user_reading_goals (
    user_id, solar_year, target_plays, target_pages, updated_at
  )
  VALUES (
    v_user_id, p_solar_year, p_target_plays, p_target_pages, now()
  )
  ON CONFLICT (user_id, solar_year)
  DO UPDATE SET
    target_plays = EXCLUDED.target_plays,
    target_pages = EXCLUDED.target_pages,
    updated_at = now();

  RETURN json_build_object(
    'success', true,
    'solar_year', p_solar_year,
    'target_plays', p_target_plays,
    'target_pages', p_target_pages
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.upsert_reading_goal(integer, integer, integer) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.upsert_reading_goal(integer, integer, integer) FROM anon;
GRANT EXECUTE ON FUNCTION public.upsert_reading_goal(integer, integer, integer) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.delete_reading_goal(
  p_solar_year integer
)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_user_id uuid;
BEGIN
  v_user_id := auth.uid();
  IF v_user_id IS NULL THEN
    RETURN json_build_object('success', false, 'error', 'Authentication required');
  END IF;

  DELETE FROM public.user_reading_goals
  WHERE user_id = v_user_id AND solar_year = p_solar_year;

  RETURN json_build_object('success', true, 'solar_year', p_solar_year);
END;
$function$;

REVOKE ALL ON FUNCTION public.delete_reading_goal(integer) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.delete_reading_goal(integer) FROM anon;
GRANT EXECUTE ON FUNCTION public.delete_reading_goal(integer) TO authenticated, service_role;

-- ────────────────────────────────────────────────────────────────────────────
-- 8. RPC: get_public_reading_profile (strictly opt-in, privacy-preserving)
-- ────────────────────────────────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION public.get_public_reading_profile(
  p_user_id uuid DEFAULT NULL,
  p_person_name text DEFAULT NULL
)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_target_user_id uuid;
  v_norm text;
  v_profile record;
  v_is_self boolean := false;
  v_entries json;
  v_goals json;
  v_claimed_persons json;
BEGIN
  IF p_user_id IS NOT NULL THEN
    v_target_user_id := p_user_id;
  ELSIF NULLIF(btrim(COALESCE(p_person_name, '')), '') IS NOT NULL THEN
    v_norm := public.normalize_farsi_text(p_person_name);
    SELECT pc.user_id INTO v_target_user_id
    FROM public.person_profile_claims pc
    WHERE pc.person_name_norm = v_norm
      AND pc.status = 'approved'
    ORDER BY pc.reviewed_at DESC NULLS LAST, pc.created_at DESC
    LIMIT 1;
  END IF;

  IF v_target_user_id IS NULL THEN
    RETURN json_build_object('success', true, 'is_public', false, 'found', false);
  END IF;

  v_is_self := (auth.uid() IS NOT NULL AND auth.uid() = v_target_user_id);

  SELECT
    up.user_id,
    up.display_name,
    up.city,
    up.theater_roles,
    up.bio,
    COALESCE(up.show_reading_stats_publicly, false) AS show_reading_stats_publicly
  INTO v_profile
  FROM public.user_profiles up
  WHERE up.user_id = v_target_user_id;

  IF NOT FOUND OR v_profile.show_reading_stats_publicly IS NOT TRUE THEN
    RETURN json_build_object(
      'success', true,
      'is_public', false,
      'found', FOUND,
      'is_self', v_is_self
    );
  END IF;

  SELECT COALESCE(json_agg(cp ORDER BY cp.created_at DESC), '[]'::json) INTO v_claimed_persons
  FROM (
    SELECT pc.person_name, pc.role, pc.created_at
    FROM public.person_profile_claims pc
    WHERE pc.user_id = v_target_user_id
      AND pc.status = 'approved'
  ) cp;

  SELECT COALESCE(json_agg(g ORDER BY g.solar_year DESC), '[]'::json) INTO v_goals
  FROM (
    SELECT rg.solar_year, rg.target_plays, rg.target_pages
    FROM public.user_reading_goals rg
    WHERE rg.user_id = v_target_user_id
  ) g;

  -- Strictly exclude personal_note, is_owned, dropped, want_to_read, list_ids, and unverified editions
  SELECT COALESCE(json_agg(row_data ORDER BY row_data.finished_at DESC NULLS LAST, row_data.updated_at DESC), '[]'::json)
  INTO v_entries
  FROM (
    SELECT
      le.edition_id,
      le.reading_status,
      le.started_at,
      le.finished_at,
      le.updated_at,
      fe.title_fa,
      fe.publisher,
      fe.publication_year_solar,
      fe.translator_fa,
      fe.page_count,
      w.playwright_fa,
      w.source_language
    FROM public.user_library_entries le
    INNER JOIN public.farsi_editions fe ON fe.id = le.edition_id
    LEFT JOIN public.works w ON w.id = fe.work_id
    WHERE le.user_id = v_target_user_id
      AND le.reading_status IN ('read', 'reading')
      AND public.is_edition_publicly_visible(fe.id)
  ) row_data;

  RETURN json_build_object(
    'success', true,
    'is_public', true,
    'found', true,
    'is_self', v_is_self,
    'reader', json_build_object(
      'user_id', v_profile.user_id,
      'display_name', COALESCE(NULLIF(btrim(COALESCE(v_profile.display_name, '')), ''), 'عضو سامانه'),
      'city', v_profile.city,
      'theater_roles', COALESCE(v_profile.theater_roles, '{}'::text[]),
      'bio', v_profile.bio,
      'claimed_persons', v_claimed_persons
    ),
    'goals', v_goals,
    'entries', v_entries
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.get_public_reading_profile(uuid, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_public_reading_profile(uuid, text) TO anon, authenticated, service_role;
