-- ============================================================================
-- Migration: 20261216000000_user_account_hub.sql
-- Expanded User Account Hub, Personal Library, Saved Searches, Profile Claims,
-- and Privacy-Preserving Contact Requests:
--   1. public.user_profiles (theater roles, bio, links, synced preferences,
--      and contact request opt-in settings)
--   2. public.user_library_entries (reading statuses + independent is_owned
--      "دارم" mark + personal notes)
--   3. public.user_reading_lists & public.user_reading_list_items
--   4. public.user_saved_searches
--   5. public.person_profile_claims (playwright/translator identity claims +
--      moderator review workflow)
--   6. public.person_contact_requests (privacy-preserving contact relay)
--   7. SECURITY DEFINER RPCs with strict auth.uid(), role, rate-limit, and
--      URL validation guards
-- ============================================================================

-- ────────────────────────────────────────────────────────────────────────────
-- 1. user_profiles
-- ────────────────────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS public.user_profiles (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  display_name text,
  theater_roles text[] NOT NULL DEFAULT '{}'::text[],
  city text,
  bio text,
  website_url text,
  social_url text,
  theme_preference text NOT NULL DEFAULT 'system'
    CHECK (theme_preference IN ('system', 'light', 'dark')),
  default_view_mode text NOT NULL DEFAULT 'editions'
    CHECK (default_view_mode IN ('editions', 'books', 'productions')),
  default_group_by_work boolean NOT NULL DEFAULT false,
  default_page_size integer NOT NULL DEFAULT 20
    CHECK (default_page_size IN (20, 50, 100)),
  accept_contact_requests boolean NOT NULL DEFAULT false,
  contact_guidance text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT user_profiles_website_url_check CHECK (
    website_url IS NULL OR btrim(website_url) ~ '^https?://'
  ),
  CONSTRAINT user_profiles_social_url_check CHECK (
    social_url IS NULL OR btrim(social_url) ~ '^https?://'
  ),
  CONSTRAINT user_profiles_bio_length_check CHECK (
    bio IS NULL OR char_length(bio) <= 1000
  ),
  CONSTRAINT user_profiles_guidance_length_check CHECK (
    contact_guidance IS NULL OR char_length(contact_guidance) <= 500
  )
);

ALTER TABLE public.user_profiles ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view own profile" ON public.user_profiles;
CREATE POLICY "Users can view own profile"
  ON public.user_profiles FOR SELECT TO authenticated
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can insert own profile" ON public.user_profiles;
CREATE POLICY "Users can insert own profile"
  ON public.user_profiles FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can update own profile" ON public.user_profiles;
CREATE POLICY "Users can update own profile"
  ON public.user_profiles FOR UPDATE TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can delete own profile" ON public.user_profiles;
CREATE POLICY "Users can delete own profile"
  ON public.user_profiles FOR DELETE TO authenticated
  USING (auth.uid() = user_id);

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.user_profiles TO authenticated, service_role;

-- ────────────────────────────────────────────────────────────────────────────
-- 2. user_library_entries (Personal Library: reading_status + is_owned)
-- ────────────────────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS public.user_library_entries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  edition_id uuid NOT NULL REFERENCES public.farsi_editions(id) ON DELETE CASCADE,
  reading_status text
    CHECK (reading_status IS NULL OR reading_status IN ('want_to_read', 'reading', 'read', 'dropped')),
  is_owned boolean NOT NULL DEFAULT false,
  personal_note text
    CHECK (personal_note IS NULL OR char_length(personal_note) <= 1000),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, edition_id)
);

CREATE INDEX IF NOT EXISTS idx_user_library_entries_user_updated
  ON public.user_library_entries (user_id, updated_at DESC);

CREATE INDEX IF NOT EXISTS idx_user_library_entries_edition
  ON public.user_library_entries (edition_id);

ALTER TABLE public.user_library_entries ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users manage own library entries" ON public.user_library_entries;
CREATE POLICY "Users manage own library entries"
  ON public.user_library_entries FOR ALL TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.user_library_entries TO authenticated, service_role;

-- ────────────────────────────────────────────────────────────────────────────
-- 3. user_reading_lists & user_reading_list_items
-- ────────────────────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS public.user_reading_lists (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name text NOT NULL
    CHECK (btrim(name) <> '' AND char_length(name) <= 100),
  description text
    CHECK (description IS NULL OR char_length(description) <= 400),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_user_reading_lists_user
  ON public.user_reading_lists (user_id, created_at ASC);

ALTER TABLE public.user_reading_lists ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users manage own reading lists" ON public.user_reading_lists;
CREATE POLICY "Users manage own reading lists"
  ON public.user_reading_lists FOR ALL TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.user_reading_lists TO authenticated, service_role;

CREATE TABLE IF NOT EXISTS public.user_reading_list_items (
  list_id uuid NOT NULL REFERENCES public.user_reading_lists(id) ON DELETE CASCADE,
  edition_id uuid NOT NULL REFERENCES public.farsi_editions(id) ON DELETE CASCADE,
  added_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (list_id, edition_id)
);

CREATE INDEX IF NOT EXISTS idx_user_reading_list_items_edition
  ON public.user_reading_list_items (edition_id);

ALTER TABLE public.user_reading_list_items ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users manage own reading list items" ON public.user_reading_list_items;
CREATE POLICY "Users manage own reading list items"
  ON public.user_reading_list_items FOR ALL TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.user_reading_lists l
      WHERE l.id = list_id AND l.user_id = auth.uid()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.user_reading_lists l
      WHERE l.id = list_id AND l.user_id = auth.uid()
    )
  );

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.user_reading_list_items TO authenticated, service_role;

-- ────────────────────────────────────────────────────────────────────────────
-- 4. user_saved_searches
-- ────────────────────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS public.user_saved_searches (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name text NOT NULL
    CHECK (btrim(name) <> '' AND char_length(name) <= 120),
  view_mode text NOT NULL DEFAULT 'editions'
    CHECK (view_mode IN ('editions', 'books', 'productions')),
  query_string text NOT NULL DEFAULT '',
  filters_json jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_user_saved_searches_user
  ON public.user_saved_searches (user_id, created_at DESC);

ALTER TABLE public.user_saved_searches ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users manage own saved searches" ON public.user_saved_searches;
CREATE POLICY "Users manage own saved searches"
  ON public.user_saved_searches FOR ALL TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.user_saved_searches TO authenticated, service_role;

-- ────────────────────────────────────────────────────────────────────────────
-- 5. person_profile_claims (Playwright / Translator Claiming)
-- ────────────────────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS public.person_profile_claims (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  person_name text NOT NULL
    CHECK (btrim(person_name) <> '' AND char_length(person_name) <= 200),
  person_name_norm text NOT NULL,
  role text NOT NULL CHECK (role IN ('playwright', 'translator')),
  verification_note text
    CHECK (verification_note IS NULL OR char_length(verification_note) <= 1000),
  verification_url text
    CHECK (verification_url IS NULL OR btrim(verification_url) ~ '^https?://'),
  status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'approved', 'rejected')),
  review_notes text
    CHECK (review_notes IS NULL OR char_length(review_notes) <= 500),
  reviewed_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  reviewed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_person_claims_unique_approved_person
  ON public.person_profile_claims (person_name_norm, role)
  WHERE status = 'approved';

CREATE UNIQUE INDEX IF NOT EXISTS idx_person_claims_unique_user_active
  ON public.person_profile_claims (user_id, person_name_norm, role)
  WHERE status IN ('pending', 'approved');

CREATE INDEX IF NOT EXISTS idx_person_claims_status_created
  ON public.person_profile_claims (status, created_at DESC);

ALTER TABLE public.person_profile_claims ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users view own person claims" ON public.person_profile_claims;
CREATE POLICY "Users view own person claims"
  ON public.person_profile_claims FOR SELECT TO authenticated
  USING (
    auth.uid() = user_id
    OR public.get_user_role() IN ('moderator'::public.user_role_enum, 'admin'::public.user_role_enum)
  );

GRANT SELECT ON TABLE public.person_profile_claims TO authenticated, service_role;

-- ────────────────────────────────────────────────────────────────────────────
-- 6. person_contact_requests (Privacy-Preserving Contact Relay)
-- ────────────────────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS public.person_contact_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  requester_user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  target_user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  person_name text NOT NULL,
  person_name_norm text NOT NULL,
  person_role text NOT NULL CHECK (person_role IN ('playwright', 'translator')),
  edition_id uuid REFERENCES public.farsi_editions(id) ON DELETE SET NULL,
  subject_type text NOT NULL
    CHECK (subject_type IN ('contact_info', 'read_script', 'stage_rights', 'collaboration')),
  requester_name text NOT NULL
    CHECK (btrim(requester_name) <> '' AND char_length(requester_name) <= 150),
  requester_group text
    CHECK (requester_group IS NULL OR char_length(requester_group) <= 200),
  requester_contact text
    CHECK (requester_contact IS NULL OR char_length(requester_contact) <= 250),
  message text NOT NULL
    CHECK (char_length(btrim(message)) >= 10 AND char_length(message) <= 2000),
  status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'responded', 'declined')),
  response_message text
    CHECK (response_message IS NULL OR char_length(response_message) <= 2000),
  shared_contact text
    CHECK (shared_contact IS NULL OR char_length(shared_contact) <= 300),
  created_at timestamptz NOT NULL DEFAULT now(),
  responded_at timestamptz,
  CONSTRAINT person_contact_requests_no_self CHECK (requester_user_id <> target_user_id)
);

CREATE INDEX IF NOT EXISTS idx_person_contact_requests_target
  ON public.person_contact_requests (target_user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_person_contact_requests_requester
  ON public.person_contact_requests (requester_user_id, created_at DESC);

ALTER TABLE public.person_contact_requests ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Participants view own contact requests" ON public.person_contact_requests;
CREATE POLICY "Participants view own contact requests"
  ON public.person_contact_requests FOR SELECT TO authenticated
  USING (auth.uid() = requester_user_id OR auth.uid() = target_user_id);

GRANT SELECT ON TABLE public.person_contact_requests TO authenticated, service_role;

-- ────────────────────────────────────────────────────────────────────────────
-- 7. RPC: get_account_overview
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
      accept_contact_requests, contact_guidance, updated_at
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
-- 8. RPC: get_my_library & upsert_library_entry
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
BEGIN
  v_user_id := auth.uid();
  IF v_user_id IS NULL THEN
    RETURN json_build_object('success', false, 'error', 'Authentication required');
  END IF;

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

  SELECT COALESCE(json_agg(row_data ORDER BY row_data.updated_at DESC), '[]'::json) INTO v_entries
  FROM (
    SELECT
      le.id,
      le.edition_id,
      le.reading_status,
      le.is_owned,
      le.personal_note,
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
    'entries', v_entries
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.get_my_library() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.get_my_library() FROM anon;
GRANT EXECUTE ON FUNCTION public.get_my_library() TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.upsert_library_entry(
  p_edition_id uuid,
  p_reading_status text DEFAULT NULL,
  p_is_owned boolean DEFAULT false,
  p_personal_note text DEFAULT NULL,
  p_list_ids uuid[] DEFAULT NULL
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

  -- If completely empty (no status, not owned, no note, no lists), remove entry cleanly
  IF v_status IS NULL AND v_owned = false AND v_note IS NULL AND cardinality(v_valid_list_ids) = 0 THEN
    DELETE FROM public.user_library_entries
    WHERE user_id = v_user_id AND edition_id = p_edition_id;

    RETURN json_build_object('success', true, 'removed', true, 'edition_id', p_edition_id);
  END IF;

  INSERT INTO public.user_library_entries (
    user_id, edition_id, reading_status, is_owned, personal_note, updated_at
  )
  VALUES (
    v_user_id, p_edition_id, v_status, v_owned, v_note, now()
  )
  ON CONFLICT (user_id, edition_id)
  DO UPDATE SET
    reading_status = EXCLUDED.reading_status,
    is_owned = EXCLUDED.is_owned,
    personal_note = EXCLUDED.personal_note,
    updated_at = now();

  RETURN json_build_object(
    'success', true,
    'removed', false,
    'edition_id', p_edition_id,
    'reading_status', v_status,
    'is_owned', v_owned,
    'list_ids', v_valid_list_ids
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.upsert_library_entry(uuid, text, boolean, text, uuid[]) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.upsert_library_entry(uuid, text, boolean, text, uuid[]) FROM anon;
GRANT EXECUTE ON FUNCTION public.upsert_library_entry(uuid, text, boolean, text, uuid[]) TO authenticated, service_role;

-- ────────────────────────────────────────────────────────────────────────────
-- 9. RPC: get_my_edit_history
-- ────────────────────────────────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION public.get_my_edit_history(
  p_limit integer DEFAULT 40,
  p_offset integer DEFAULT 0
)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_user_id uuid;
  v_limit integer;
  v_offset integer;
  v_items json;
  v_total bigint;
BEGIN
  v_user_id := auth.uid();
  IF v_user_id IS NULL THEN
    RETURN json_build_object('success', false, 'error', 'Authentication required');
  END IF;

  v_limit := GREATEST(1, LEAST(COALESCE(p_limit, 40), 100));
  v_offset := GREATEST(0, COALESCE(p_offset, 0));

  SELECT COUNT(*) INTO v_total
  FROM public.edit_history
  WHERE changed_by = v_user_id;

  SELECT COALESCE(json_agg(h), '[]'::json) INTO v_items
  FROM (
    SELECT
      eh.id,
      eh.edition_id,
      fe.title_fa AS edition_title,
      eh.field_name,
      eh.old_value,
      eh.new_value,
      eh.changed_at
    FROM public.edit_history eh
    LEFT JOIN public.farsi_editions fe ON fe.id = eh.edition_id
    WHERE eh.changed_by = v_user_id
    ORDER BY eh.changed_at DESC
    LIMIT v_limit
    OFFSET v_offset
  ) h;

  RETURN json_build_object(
    'success', true,
    'total', COALESCE(v_total, 0),
    'items', v_items
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.get_my_edit_history(integer, integer) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.get_my_edit_history(integer, integer) FROM anon;
GRANT EXECUTE ON FUNCTION public.get_my_edit_history(integer, integer) TO authenticated, service_role;

-- ────────────────────────────────────────────────────────────────────────────
-- 10. RPCs: Person Profile Claims (submit / moderation list / review)
-- ────────────────────────────────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION public.submit_person_claim(
  p_person_name text,
  p_role text,
  p_verification_note text DEFAULT NULL,
  p_verification_url text DEFAULT NULL
)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_user_id uuid;
  v_clean_name text;
  v_norm text;
  v_role text;
  v_note text;
  v_url text;
  v_recent_count integer;
  v_claim_id uuid;
BEGIN
  v_user_id := auth.uid();
  IF v_user_id IS NULL THEN
    RETURN json_build_object('success', false, 'error', 'برای ثبت درخواست اتصال باید وارد حساب کاربری شوید.');
  END IF;

  IF NOT public.is_email_confirmed() THEN
    RETURN json_build_object('success', false, 'error', 'برای ثبت درخواست اتصال ابتدا ایمیل خود را تأیید کنید.');
  END IF;

  v_clean_name := NULLIF(btrim(COALESCE(public.normalize_farsi_text(p_person_name), '')), '');
  IF v_clean_name IS NULL OR char_length(v_clean_name) < 2 THEN
    RETURN json_build_object('success', false, 'error', 'لطفاً نام معتبر نویسنده یا مترجم را انتخاب کنید.');
  END IF;
  v_norm := public.normalize_farsi_text(v_clean_name);

  v_role := lower(btrim(COALESCE(p_role, '')));
  IF v_role NOT IN ('playwright', 'translator') THEN
    RETURN json_build_object('success', false, 'error', 'نقش باید نمایشنامه‌نویس یا مترجم باشد.');
  END IF;

  v_note := NULLIF(btrim(COALESCE(p_verification_note, '')), '');
  IF v_note IS NULL OR char_length(v_note) < 5 THEN
    RETURN json_build_object('success', false, 'error', 'لطفاً توضیح کوتاهی برای احراز هویت وارد کنید.');
  END IF;

  v_url := NULLIF(btrim(COALESCE(p_verification_url, '')), '');
  IF v_url IS NOT NULL AND NOT (v_url ~ '^https?://') THEN
    RETURN json_build_object('success', false, 'error', 'لینک مرجع باید با http:// یا https:// شروع شود.');
  END IF;

  -- Rate limit: max 5 claims per 24 hours per user
  SELECT COUNT(*) INTO v_recent_count
  FROM public.person_profile_claims
  WHERE user_id = v_user_id
    AND created_at > now() - INTERVAL '24 hours';
  IF v_recent_count >= 5 THEN
    RETURN json_build_object('success', false, 'error', 'تعداد درخواست‌های شما در ۲۴ ساعت گذشته به سقف مجاز رسیده است.');
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.person_profile_claims
    WHERE person_name_norm = v_norm AND role = v_role AND status = 'approved'
  ) THEN
    RETURN json_build_object('success', false, 'error', 'این صفحه پیش‌تر به یک حساب کاربری تأییدشده متصل شده است.');
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.person_profile_claims
    WHERE user_id = v_user_id AND person_name_norm = v_norm AND role = v_role AND status = 'pending'
  ) THEN
    RETURN json_build_object('success', false, 'error', 'درخواست اتصال شما برای این صفحه هم‌اکنون در انتظار بررسی است.');
  END IF;

  INSERT INTO public.person_profile_claims (
    user_id, person_name, person_name_norm, role, verification_note, verification_url
  )
  VALUES (
    v_user_id, v_clean_name, v_norm, v_role, v_note, v_url
  )
  RETURNING id INTO v_claim_id;

  RETURN json_build_object('success', true, 'claim_id', v_claim_id);
END;
$function$;

REVOKE ALL ON FUNCTION public.submit_person_claim(text, text, text, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.submit_person_claim(text, text, text, text) FROM anon;
GRANT EXECUTE ON FUNCTION public.submit_person_claim(text, text, text, text) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.get_person_claims_for_moderation()
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_role user_role_enum;
  v_claims json;
BEGIN
  v_role := public.get_user_role();
  IF v_role NOT IN ('moderator'::public.user_role_enum, 'admin'::public.user_role_enum) THEN
    RETURN json_build_object('success', false, 'error', 'Insufficient permissions');
  END IF;

  SELECT COALESCE(json_agg(c ORDER BY c.created_at DESC), '[]'::json) INTO v_claims
  FROM (
    SELECT
      pc.id,
      pc.user_id,
      pc.person_name,
      pc.person_name_norm,
      pc.role,
      pc.verification_note,
      pc.verification_url,
      pc.status,
      pc.review_notes,
      pc.created_at,
      COALESCE(up.display_name, u.raw_user_meta_data->>'display_name', '') AS user_display_name,
      u.email AS user_email
    FROM public.person_profile_claims pc
    LEFT JOIN public.user_profiles up ON up.user_id = pc.user_id
    LEFT JOIN auth.users u ON u.id = pc.user_id
    WHERE pc.status = 'pending'
  ) c;

  RETURN json_build_object('success', true, 'claims', v_claims);
END;
$function$;

REVOKE ALL ON FUNCTION public.get_person_claims_for_moderation() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.get_person_claims_for_moderation() FROM anon;
GRANT EXECUTE ON FUNCTION public.get_person_claims_for_moderation() TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.review_person_claim(
  p_claim_id uuid,
  p_decision text,
  p_review_notes text DEFAULT NULL
)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_caller_id uuid;
  v_caller_role user_role_enum;
  v_claim public.person_profile_claims%ROWTYPE;
  v_decision text;
BEGIN
  v_caller_id := auth.uid();
  v_caller_role := public.get_user_role();
  IF v_caller_id IS NULL OR v_caller_role NOT IN ('moderator'::public.user_role_enum, 'admin'::public.user_role_enum) THEN
    RETURN json_build_object('success', false, 'error', 'Insufficient permissions');
  END IF;

  v_decision := lower(btrim(COALESCE(p_decision, '')));
  IF v_decision NOT IN ('approved', 'rejected') THEN
    RETURN json_build_object('success', false, 'error', 'تصمیم بررسی نامعتبر است.');
  END IF;

  SELECT * INTO v_claim
  FROM public.person_profile_claims
  WHERE id = p_claim_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN json_build_object('success', false, 'error', 'درخواست مورد نظر یافت نشد.');
  END IF;

  IF v_claim.status <> 'pending' THEN
    RETURN json_build_object('success', false, 'error', 'این درخواست قبلاً بررسی شده است.');
  END IF;

  IF v_decision = 'approved' AND EXISTS (
    SELECT 1 FROM public.person_profile_claims
    WHERE person_name_norm = v_claim.person_name_norm
      AND role = v_claim.role
      AND status = 'approved'
      AND id <> v_claim.id
  ) THEN
    RETURN json_build_object('success', false, 'error', 'این صفحه قبلاً به کاربر دیگری متصل شده است.');
  END IF;

  UPDATE public.person_profile_claims
  SET
    status = v_decision,
    review_notes = NULLIF(btrim(COALESCE(p_review_notes, '')), ''),
    reviewed_by = v_caller_id,
    reviewed_at = now(),
    updated_at = now()
  WHERE id = p_claim_id;

  -- If approved, ensure user_profiles row exists so contact settings can be managed immediately
  IF v_decision = 'approved' THEN
    INSERT INTO public.user_profiles (user_id, accept_contact_requests)
    VALUES (v_claim.user_id, true)
    ON CONFLICT (user_id) DO NOTHING;
  END IF;

  RETURN json_build_object('success', true, 'claim_id', p_claim_id, 'status', v_decision);
END;
$function$;

REVOKE ALL ON FUNCTION public.review_person_claim(uuid, text, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.review_person_claim(uuid, text, text) FROM anon;
GRANT EXECUTE ON FUNCTION public.review_person_claim(uuid, text, text) TO authenticated, service_role;

-- ────────────────────────────────────────────────────────────────────────────
-- 11. RPCs: Privacy-Preserving Contact Requests
-- ────────────────────────────────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION public.get_person_contact_status(
  p_person_name text,
  p_role text
)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_norm text;
  v_role text;
  v_claim record;
BEGIN
  v_norm := public.normalize_farsi_text(COALESCE(p_person_name, ''));
  v_role := lower(btrim(COALESCE(p_role, '')));

  IF v_norm IS NULL OR v_norm = '' OR v_role NOT IN ('playwright', 'translator') THEN
    RETURN json_build_object('is_claimed', false, 'accepts_contact', false, 'contact_guidance', null, 'is_self', false);
  END IF;

  SELECT
    pc.user_id,
    COALESCE(up.accept_contact_requests, false) AS accepts_contact,
    up.contact_guidance
  INTO v_claim
  FROM public.person_profile_claims pc
  LEFT JOIN public.user_profiles up ON up.user_id = pc.user_id
  WHERE pc.person_name_norm = v_norm
    AND pc.role = v_role
    AND pc.status = 'approved'
  LIMIT 1;

  IF NOT FOUND THEN
    RETURN json_build_object('is_claimed', false, 'accepts_contact', false, 'contact_guidance', null, 'is_self', false);
  END IF;

  RETURN json_build_object(
    'is_claimed', true,
    'accepts_contact', v_claim.accepts_contact,
    'contact_guidance', CASE WHEN v_claim.accepts_contact THEN v_claim.contact_guidance ELSE NULL END,
    'is_self', (auth.uid() IS NOT NULL AND auth.uid() = v_claim.user_id)
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.get_person_contact_status(text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_person_contact_status(text, text) TO anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.submit_person_contact_request(
  p_person_name text,
  p_person_role text,
  p_subject_type text,
  p_message text,
  p_requester_name text,
  p_requester_group text DEFAULT NULL,
  p_requester_contact text DEFAULT NULL,
  p_edition_id uuid DEFAULT NULL
)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_user_id uuid;
  v_norm text;
  v_role text;
  v_subject text;
  v_msg text;
  v_req_name text;
  v_target record;
  v_recent_count integer;
  v_request_id uuid;
BEGIN
  v_user_id := auth.uid();
  IF v_user_id IS NULL THEN
    RETURN json_build_object('success', false, 'error', 'برای ارسال درخواست تماس باید وارد حساب کاربری شوید.');
  END IF;

  IF NOT public.is_email_confirmed() THEN
    RETURN json_build_object('success', false, 'error', 'برای ارسال درخواست تماس ابتدا ایمیل خود را تأیید کنید.');
  END IF;

  v_norm := public.normalize_farsi_text(COALESCE(p_person_name, ''));
  v_role := lower(btrim(COALESCE(p_person_role, '')));
  v_subject := lower(btrim(COALESCE(p_subject_type, '')));
  v_msg := btrim(COALESCE(p_message, ''));
  v_req_name := btrim(COALESCE(public.normalize_farsi_text(p_requester_name), ''));

  IF v_role NOT IN ('playwright', 'translator') THEN
    RETURN json_build_object('success', false, 'error', 'نقش مخاطب نامعتبر است.');
  END IF;

  IF v_subject NOT IN ('contact_info', 'read_script', 'stage_rights', 'collaboration') THEN
    RETURN json_build_object('success', false, 'error', 'موضوع درخواست نامعتبر است.');
  END IF;

  IF char_length(v_req_name) < 2 THEN
    RETURN json_build_object('success', false, 'error', 'لطفاً نام خود را وارد کنید.');
  END IF;

  IF char_length(v_msg) < 10 OR char_length(v_msg) > 2000 THEN
    RETURN json_build_object('success', false, 'error', 'متن پیام باید بین ۱۰ تا ۲۰۰۰ کاراکتر باشد.');
  END IF;

  SELECT
    pc.user_id,
    pc.person_name,
    COALESCE(up.accept_contact_requests, false) AS accepts_contact
  INTO v_target
  FROM public.person_profile_claims pc
  LEFT JOIN public.user_profiles up ON up.user_id = pc.user_id
  WHERE pc.person_name_norm = v_norm
    AND pc.role = v_role
    AND pc.status = 'approved'
  LIMIT 1;

  IF NOT FOUND OR NOT v_target.accepts_contact THEN
    RETURN json_build_object('success', false, 'error', 'امکان ارسال درخواست تماس برای این صفحه فعال نیست.');
  END IF;

  IF v_target.user_id = v_user_id THEN
    RETURN json_build_object('success', false, 'error', 'نمی‌توانید به حساب کاربری خودتان درخواست تماس ارسال کنید.');
  END IF;

  -- Rate limit: max 5 contact requests per 24 hours per user
  SELECT COUNT(*) INTO v_recent_count
  FROM public.person_contact_requests
  WHERE requester_user_id = v_user_id
    AND created_at > now() - INTERVAL '24 hours';
  IF v_recent_count >= 5 THEN
    RETURN json_build_object('success', false, 'error', 'سقف ارسال درخواست تماس در ۲۴ ساعت گذشته تکمیل شده است.');
  END IF;

  -- Prevent duplicate pending request to the same person
  IF EXISTS (
    SELECT 1 FROM public.person_contact_requests
    WHERE requester_user_id = v_user_id
      AND target_user_id = v_target.user_id
      AND status = 'pending'
  ) THEN
    RETURN json_build_object('success', false, 'error', 'شما هم‌اکنون یک درخواست در انتظار پاسخ برای این شخص دارید.');
  END IF;

  INSERT INTO public.person_contact_requests (
    requester_user_id, target_user_id, person_name, person_name_norm, person_role,
    edition_id, subject_type, requester_name, requester_group, requester_contact, message
  )
  VALUES (
    v_user_id,
    v_target.user_id,
    v_target.person_name,
    v_norm,
    v_role,
    p_edition_id,
    v_subject,
    v_req_name,
    NULLIF(btrim(COALESCE(p_requester_group, '')), ''),
    NULLIF(btrim(COALESCE(p_requester_contact, '')), ''),
    v_msg
  )
  RETURNING id INTO v_request_id;

  RETURN json_build_object('success', true, 'request_id', v_request_id);
END;
$function$;

REVOKE ALL ON FUNCTION public.submit_person_contact_request(text, text, text, text, text, text, text, uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.submit_person_contact_request(text, text, text, text, text, text, text, uuid) FROM anon;
GRANT EXECUTE ON FUNCTION public.submit_person_contact_request(text, text, text, text, text, text, text, uuid) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.get_my_contact_requests()
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_user_id uuid;
  v_incoming json;
  v_outgoing json;
BEGIN
  v_user_id := auth.uid();
  IF v_user_id IS NULL THEN
    RETURN json_build_object('success', false, 'error', 'Authentication required');
  END IF;

  SELECT COALESCE(json_agg(r ORDER BY r.created_at DESC), '[]'::json) INTO v_incoming
  FROM (
    SELECT
      cr.id, cr.person_name, cr.person_role, cr.edition_id,
      fe.title_fa AS edition_title,
      cr.subject_type, cr.requester_name, cr.requester_group, cr.requester_contact,
      cr.message, cr.status, cr.response_message, cr.shared_contact,
      cr.created_at, cr.responded_at
    FROM public.person_contact_requests cr
    LEFT JOIN public.farsi_editions fe ON fe.id = cr.edition_id
    WHERE cr.target_user_id = v_user_id
  ) r;

  SELECT COALESCE(json_agg(r ORDER BY r.created_at DESC), '[]'::json) INTO v_outgoing
  FROM (
    SELECT
      cr.id, cr.person_name, cr.person_role, cr.edition_id,
      fe.title_fa AS edition_title,
      cr.subject_type, cr.requester_name, cr.requester_group, cr.requester_contact,
      cr.message, cr.status, cr.response_message, cr.shared_contact,
      cr.created_at, cr.responded_at
    FROM public.person_contact_requests cr
    LEFT JOIN public.farsi_editions fe ON fe.id = cr.edition_id
    WHERE cr.requester_user_id = v_user_id
  ) r;

  RETURN json_build_object(
    'success', true,
    'incoming', v_incoming,
    'outgoing', v_outgoing
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.get_my_contact_requests() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.get_my_contact_requests() FROM anon;
GRANT EXECUTE ON FUNCTION public.get_my_contact_requests() TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.respond_person_contact_request(
  p_request_id uuid,
  p_status text,
  p_response_message text DEFAULT NULL,
  p_shared_contact text DEFAULT NULL
)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_user_id uuid;
  v_status text;
  v_req public.person_contact_requests%ROWTYPE;
BEGIN
  v_user_id := auth.uid();
  IF v_user_id IS NULL THEN
    RETURN json_build_object('success', false, 'error', 'Authentication required');
  END IF;

  v_status := lower(btrim(COALESCE(p_status, '')));
  IF v_status NOT IN ('responded', 'declined') THEN
    RETURN json_build_object('success', false, 'error', 'وضعیت پاسخ نامعتبر است.');
  END IF;

  SELECT * INTO v_req
  FROM public.person_contact_requests
  WHERE id = p_request_id
  FOR UPDATE;

  IF NOT FOUND OR v_req.target_user_id <> v_user_id THEN
    RETURN json_build_object('success', false, 'error', 'درخواست مورد نظر یافت نشد.');
  END IF;

  UPDATE public.person_contact_requests
  SET
    status = v_status,
    response_message = NULLIF(btrim(COALESCE(p_response_message, '')), ''),
    shared_contact = CASE
      WHEN v_status = 'responded' THEN NULLIF(btrim(COALESCE(p_shared_contact, '')), '')
      ELSE NULL
    END,
    responded_at = now()
  WHERE id = p_request_id;

  RETURN json_build_object('success', true, 'request_id', p_request_id, 'status', v_status);
END;
$function$;

REVOKE ALL ON FUNCTION public.respond_person_contact_request(uuid, text, text, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.respond_person_contact_request(uuid, text, text, text) FROM anon;
GRANT EXECUTE ON FUNCTION public.respond_person_contact_request(uuid, text, text, text) TO authenticated, service_role;
