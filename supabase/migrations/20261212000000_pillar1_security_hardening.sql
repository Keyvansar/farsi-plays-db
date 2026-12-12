-- ============================================================================
-- Migration: 20261212000000_pillar1_security_hardening.sql
-- Pillar 1 Security, Auth, and Supabase RLS/RPC Hardening:
--   1.1 Protect submitter_email PII on farsi_editions & tighten anon grants
--   1.2 Restore & harden approve_pending_submission (FOR UPDATE lock, NULL
--       guards, admin-only hard DELETE + orphan cleanup, edit_history logging,
--       flag_count increment, ^https?:// link filter, EXCEPTION handler)
--   1.3 Gate unverified content in direct RLS policies on works, edition_tags,
--       external_references & restrict search_editions_for_linking to mods
--   1.4 Escape LIKE/ILIKE wildcards & clamp pagination bounds on public RPCs
--   1.6 Enforce ^https?:// URL scheme CHECK constraints on profile & link tables
--   1.7 Add server-side burst/abuse rate limiting on pending_submissions & flags
-- ============================================================================

-- ────────────────────────────────────────────────────────────────────────────
-- 1.1 Protect submitter_email PII & enforce least-privilege anon table grants
-- ────────────────────────────────────────────────────────────────────────────

-- Clear submitter_email from public catalog rows (retained in pending_submissions.payload
-- for moderators where needed, never exposed on public farsi_editions).
UPDATE public.farsi_editions
SET submitter_email = NULL
WHERE submitter_email IS NOT NULL;

-- Revoke broad table-level privileges from anon and grant column-scoped SELECT
-- on farsi_editions excluding submitter_email and submitter_name.
REVOKE ALL ON TABLE public.farsi_editions FROM anon;
GRANT SELECT (
  id,
  work_id,
  book_id,
  title_fa,
  translator_fa,
  publication_status,
  publisher,
  is_in_collection,
  collection_title,
  position_in_book,
  page_range,
  publication_year_solar,
  publication_year_gregorian,
  original_year,
  original_year_calendar,
  isbn,
  page_count,
  cast_men,
  cast_women,
  cast_nonspecific,
  cast_total,
  duration_minutes,
  cast_age_groups,
  synopsis,
  is_verified,
  flag_count,
  created_at,
  updated_at
) ON TABLE public.farsi_editions TO anon;

-- Restrict submitter_email column SELECT for authenticated users too (keeping
-- moderator INSERT/UPDATE/DELETE intact, gated by RLS).
REVOKE SELECT ON TABLE public.farsi_editions FROM authenticated;
GRANT SELECT (
  id,
  work_id,
  book_id,
  title_fa,
  translator_fa,
  publication_status,
  publisher,
  is_in_collection,
  collection_title,
  position_in_book,
  page_range,
  publication_year_solar,
  publication_year_gregorian,
  original_year,
  original_year_calendar,
  isbn,
  page_count,
  cast_men,
  cast_women,
  cast_nonspecific,
  cast_total,
  duration_minutes,
  cast_age_groups,
  synopsis,
  is_verified,
  flag_count,
  submitter_name,
  created_at,
  updated_at
) ON TABLE public.farsi_editions TO authenticated;

-- Tighten anon grants on all other public tables to strict least privilege
REVOKE ALL ON TABLE
  public.works,
  public.books,
  public.taxonomy,
  public.edition_tags,
  public.external_references,
  public.person_profiles,
  public.publisher_profiles
FROM anon;

GRANT SELECT ON TABLE
  public.works,
  public.books,
  public.taxonomy,
  public.edition_tags,
  public.external_references,
  public.person_profiles,
  public.publisher_profiles
TO anon;

REVOKE ALL ON TABLE
  public.edit_history,
  public.user_roles,
  public.contributor_stats
FROM anon;

REVOKE ALL ON TABLE
  public.pending_submissions,
  public.flags
FROM anon;

GRANT INSERT ON TABLE
  public.pending_submissions,
  public.flags
TO anon;

-- Tighten INSERT policies on pending_submissions & flags so callers cannot forge
-- another user's identity or pre-approve/pre-resolve rows.
DROP POLICY IF EXISTS "Anyone submit" ON public.pending_submissions;
CREATE POLICY "Anyone submit" ON public.pending_submissions
  FOR INSERT
  TO PUBLIC
  WITH CHECK (
    (submitted_by IS NULL OR submitted_by = auth.uid())
    AND status = 'pending'::public.submission_status_enum
    AND reviewed_by IS NULL
    AND reviewed_at IS NULL
  );

DROP POLICY IF EXISTS "Anyone flag" ON public.flags;
CREATE POLICY "Anyone flag" ON public.flags
  FOR INSERT
  TO PUBLIC
  WITH CHECK (
    (user_id IS NULL OR user_id = auth.uid())
    AND resolved_by IS NULL
    AND resolved_at IS NULL
  );

-- ────────────────────────────────────────────────────────────────────────────
-- 1.3 Gate unverified content in direct RLS policies
-- ────────────────────────────────────────────────────────────────────────────

DROP POLICY IF EXISTS "Public read works" ON public.works;
CREATE POLICY "Public read works" ON public.works
  FOR SELECT
  TO PUBLIC
  USING (
    public.get_user_role() IN ('moderator'::public.user_role_enum, 'admin'::public.user_role_enum)
    OR EXISTS (
      SELECT 1
      FROM public.farsi_editions fe
      WHERE fe.work_id = works.id
        AND fe.is_verified = true
    )
  );

DROP POLICY IF EXISTS "Public read edition_tags" ON public.edition_tags;
CREATE POLICY "Public read edition_tags" ON public.edition_tags
  FOR SELECT
  TO PUBLIC
  USING (
    public.get_user_role() IN ('moderator'::public.user_role_enum, 'admin'::public.user_role_enum)
    OR EXISTS (
      SELECT 1
      FROM public.farsi_editions fe
      WHERE fe.id = edition_tags.farsi_edition_id
        AND fe.is_verified = true
    )
  );

DROP POLICY IF EXISTS "Public read extref" ON public.external_references;
CREATE POLICY "Public read extref" ON public.external_references
  FOR SELECT
  TO PUBLIC
  USING (
    public.get_user_role() IN ('moderator'::public.user_role_enum, 'admin'::public.user_role_enum)
    OR EXISTS (
      SELECT 1
      FROM public.farsi_editions fe
      WHERE fe.id = external_references.farsi_edition_id
        AND fe.is_verified = true
    )
  );

-- ────────────────────────────────────────────────────────────────────────────
-- 1.6 Enforce ^https?:// URL scheme CHECK constraints on profile & link tables
-- ────────────────────────────────────────────────────────────────────────────

-- Clean any malformed pre-existing values before adding CHECK constraints
UPDATE public.person_profiles
SET wikipedia_url = CASE
      WHEN wikipedia_url IS NOT NULL AND btrim(wikipedia_url) ~ '^https?://' THEN btrim(wikipedia_url)
      ELSE NULL
    END,
    website_url = CASE
      WHEN website_url IS NOT NULL AND btrim(website_url) ~ '^https?://' THEN btrim(website_url)
      ELSE NULL
    END
WHERE (wikipedia_url IS NOT NULL AND wikipedia_url !~ '^https?://')
   OR (website_url IS NOT NULL AND website_url !~ '^https?://');

ALTER TABLE public.person_profiles
  DROP CONSTRAINT IF EXISTS person_profiles_wikipedia_url_http_check;
ALTER TABLE public.person_profiles
  ADD CONSTRAINT person_profiles_wikipedia_url_http_check
  CHECK (wikipedia_url IS NULL OR wikipedia_url ~ '^https?://');

ALTER TABLE public.person_profiles
  DROP CONSTRAINT IF EXISTS person_profiles_website_url_http_check;
ALTER TABLE public.person_profiles
  ADD CONSTRAINT person_profiles_website_url_http_check
  CHECK (website_url IS NULL OR website_url ~ '^https?://');

UPDATE public.publisher_profiles
SET website_url = CASE
      WHEN website_url IS NOT NULL AND btrim(website_url) ~ '^https?://' THEN btrim(website_url)
      ELSE NULL
    END
WHERE website_url IS NOT NULL AND website_url !~ '^https?://';

ALTER TABLE public.publisher_profiles
  DROP CONSTRAINT IF EXISTS publisher_profiles_website_url_http_check;
ALTER TABLE public.publisher_profiles
  ADD CONSTRAINT publisher_profiles_website_url_http_check
  CHECK (website_url IS NULL OR website_url ~ '^https?://');

UPDATE public.external_references
SET url = btrim(url)
WHERE url IS NOT NULL AND url <> btrim(url);

DELETE FROM public.external_references
WHERE url IS NULL OR url !~ '^https?://';

ALTER TABLE public.external_references
  DROP CONSTRAINT IF EXISTS external_references_url_http_check;
ALTER TABLE public.external_references
  ADD CONSTRAINT external_references_url_http_check
  CHECK (url ~ '^https?://');

-- ────────────────────────────────────────────────────────────────────────────
-- 1.4 Helper: escape LIKE / ILIKE wildcard characters (\, %, _)
-- ────────────────────────────────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION public.escape_like_pattern(p_input text)
RETURNS text
LANGUAGE sql
IMMUTABLE
STRICT
SET search_path TO 'public'
AS $$
  SELECT replace(replace(replace(p_input, '\', '\\'), '%', '\%'), '_', '\_');
$$;

GRANT EXECUTE ON FUNCTION public.escape_like_pattern(text) TO anon, authenticated, service_role;

-- ────────────────────────────────────────────────────────────────────────────
-- 1.3 + 1.4 Harden search_editions_for_linking (moderator/admin only + escaped ILIKE)
-- ────────────────────────────────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION public.search_editions_for_linking (
  search_term text
)
RETURNS TABLE (
  edition_id uuid,
  title_fa text,
  translator_fa text[],
  publisher text,
  publication_year_solar integer,
  work_id uuid,
  work_original_title text,
  work_title_en text,
  work_playwright_fa text[],
  work_playwright_latin text[],
  work_source_language text,
  work_alternative_titles text[]
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_term text;
  v_pattern text;
BEGIN
  IF public.get_user_role() NOT IN ('moderator'::public.user_role_enum, 'admin'::public.user_role_enum) THEN
    RETURN;
  END IF;

  v_term := COALESCE(public.normalize_farsi_text(search_term), '');
  IF v_term = '' THEN
    RETURN;
  END IF;

  v_pattern := '%' || public.escape_like_pattern(v_term) || '%';

  RETURN QUERY
  SELECT DISTINCT
    fe.id AS edition_id,
    fe.title_fa,
    fe.translator_fa,
    fe.publisher,
    fe.publication_year_solar,
    w.id AS work_id,
    w.original_title AS work_original_title,
    w.title_en AS work_title_en,
    w.playwright_fa AS work_playwright_fa,
    COALESCE(w.playwright_latin, '{}'::text[]) AS work_playwright_latin,
    w.source_language AS work_source_language,
    w.alternative_titles AS work_alternative_titles
  FROM public.farsi_editions fe
  INNER JOIN public.works w ON w.id = fe.work_id
  WHERE
    fe.title_fa ILIKE v_pattern ESCAPE '\'
    OR w.original_title ILIKE v_pattern ESCAPE '\'
    OR w.title_en ILIKE v_pattern ESCAPE '\'
    OR EXISTS (
      SELECT 1 FROM unnest(COALESCE(w.alternative_titles, '{}'::text[])) AS alt
      WHERE alt ILIKE v_pattern ESCAPE '\'
    )
    OR EXISTS (
      SELECT 1 FROM unnest(COALESCE(w.playwright_fa, '{}'::text[])) AS pw
      WHERE pw ILIKE v_pattern ESCAPE '\'
    )
    OR EXISTS (
      SELECT 1 FROM unnest(COALESCE(w.playwright_latin, '{}'::text[])) AS pl
      WHERE pl ILIKE v_pattern ESCAPE '\'
    )
    OR EXISTS (
      SELECT 1 FROM unnest(COALESCE(w.playwright_aliases, '{}'::text[])) AS pa
      WHERE pa ILIKE v_pattern ESCAPE '\'
    )
  ORDER BY fe.title_fa
  LIMIT 8;
END;
$function$;

REVOKE ALL ON FUNCTION public.search_editions_for_linking(text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.search_editions_for_linking(text) FROM anon;
GRANT EXECUTE ON FUNCTION public.search_editions_for_linking(text) TO authenticated, service_role;

-- ────────────────────────────────────────────────────────────────────────────
-- 1.2 Restore & harden approve_pending_submission (preserving collection support)
-- ────────────────────────────────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION public.approve_pending_submission (
  submission_id uuid
)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_submission       RECORD;
  v_payload          JSONB;
  v_action_type      TEXT;
  v_edition_id       UUID;
  v_work_id          UUID;
  v_existing_work_id UUID;
  v_field_name       TEXT;
  v_new_value_text   TEXT;
  v_old_value        TEXT;
  v_user_id          UUID;
  v_sql              TEXT;
  v_ref_record       RECORD;
  v_tag_label        TEXT;
  v_taxonomy_id      UUID;
  v_caller_role      user_role_enum;
  v_allowed_fields   TEXT[];
  v_cal_val          TEXT;
  v_col_res          JSON;
  v_old_json         JSONB;
  v_new_json         JSONB;
BEGIN
  v_user_id := auth.uid();
  IF v_user_id IS NULL THEN
    RETURN json_build_object('success', false, 'error', 'Authentication required');
  END IF;

  v_caller_role := public.get_user_role();
  IF v_caller_role NOT IN ('moderator'::public.user_role_enum, 'admin'::public.user_role_enum) THEN
    RETURN json_build_object('success', false, 'error', 'Insufficient permissions');
  END IF;

  -- Lock the submission row to prevent double-approval race conditions
  SELECT * INTO v_submission
  FROM public.pending_submissions
  WHERE id = submission_id AND status = 'pending'::public.submission_status_enum
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN json_build_object('success', false, 'error', 'Submission not found or already processed');
  END IF;

  v_payload := v_submission.payload;
  v_action_type := v_submission.action_type::TEXT;
  v_edition_id := v_submission.edition_id;
  v_field_name := v_submission.field_name;
  v_new_value_text := v_payload->>'new_value';

  -- SECURITY: Strict whitelist of editable columns
  v_allowed_fields := ARRAY[
    'title_fa', 'translator_fa', 'publication_status', 'publisher',
    'is_in_collection', 'collection_title', 'publication_year_solar',
    'publication_year_gregorian', 'original_year', 'original_year_calendar',
    'isbn', 'page_count',
    'cast_men', 'cast_women', 'cast_nonspecific', 'cast_total',
    'duration_minutes', 'cast_age_groups', 'synopsis', 'is_verified',
    'original_title', 'title_en', 'playwright_fa', 'playwright_latin',
    'source_language', 'alternative_titles'
  ];

  IF v_action_type = 'new_submission' THEN
    -- Handle collection book submission (auto-creates book + N independent play editions)
    IF COALESCE(v_payload->>'submission_kind', '') = 'collection' THEN
      v_col_res := public.create_collection_book(v_payload->'book', v_payload->'plays');
      IF NOT COALESCE((v_col_res->>'success')::boolean, false) THEN
        RETURN v_col_res;
      END IF;
      UPDATE public.pending_submissions
      SET status = 'approved'::public.submission_status_enum, reviewed_by = v_user_id, reviewed_at = NOW()
      WHERE id = submission_id;
      RETURN v_col_res;
    END IF;

    v_existing_work_id := NULLIF(v_payload->>'existing_work_id', '')::UUID;

    IF v_existing_work_id IS NOT NULL AND EXISTS (SELECT 1 FROM public.works WHERE id = v_existing_work_id) THEN
      v_work_id := v_existing_work_id;
    ELSE
      INSERT INTO public.works (original_title, title_en, source_language, playwright_fa, playwright_latin, alternative_titles)
      VALUES (
        v_payload->>'original_title',
        v_payload->>'title_en',
        COALESCE(v_payload->>'source_language', 'fa'),
        COALESCE((SELECT array_agg(x) FROM jsonb_array_elements_text(v_payload->'playwright_fa') AS x), '{}'::text[]),
        CASE
          WHEN v_payload ? 'playwright_latin' AND jsonb_typeof(v_payload->'playwright_latin') = 'array'
          THEN COALESCE((SELECT array_agg(x) FROM jsonb_array_elements_text(v_payload->'playwright_latin') AS x), '{}'::text[])
          ELSE NULL
        END,
        CASE
          WHEN v_payload ? 'alternative_titles' AND jsonb_typeof(v_payload->'alternative_titles') = 'array'
          THEN COALESCE((SELECT array_agg(x) FROM jsonb_array_elements_text(v_payload->'alternative_titles') AS x), '{}'::text[])
          ELSE '{}'::text[]
        END
      )
      RETURNING id INTO v_work_id;
    END IF;

    v_cal_val := NULLIF(btrim(COALESCE(v_payload->>'original_year_calendar', '')), '');
    IF v_cal_val IS NOT NULL AND v_cal_val NOT IN ('solar', 'gregorian') THEN
      v_cal_val := NULL;
    END IF;

    -- Do NOT copy submitter_email onto public farsi_editions (retained in pending_submissions.payload)
    INSERT INTO public.farsi_editions (
      work_id, title_fa, translator_fa, publication_status, publisher,
      is_in_collection, collection_title, publication_year_solar,
      publication_year_gregorian, original_year, original_year_calendar, isbn, page_count,
      cast_men, cast_women, cast_nonspecific, cast_total, duration_minutes, cast_age_groups,
      synopsis, submitter_name, submitter_email, is_verified
    ) VALUES (
      v_work_id,
      v_payload->>'title_fa',
      COALESCE((SELECT array_agg(x) FROM jsonb_array_elements_text(v_payload->'translator_fa') AS x), '{}'::text[]),
      COALESCE(NULLIF(btrim(v_payload->>'publication_status'), ''), 'published'),
      v_payload->>'publisher',
      COALESCE((v_payload->>'is_in_collection')::BOOLEAN, false),
      v_payload->>'collection_title',
      NULLIF(v_payload->>'publication_year_solar', '')::INTEGER,
      NULLIF(v_payload->>'publication_year_gregorian', '')::INTEGER,
      NULLIF(v_payload->>'original_year', '')::INTEGER,
      v_cal_val,
      v_payload->>'isbn',
      NULLIF(v_payload->>'page_count', '')::INTEGER,
      NULLIF(v_payload->>'cast_men', '')::INTEGER,
      NULLIF(v_payload->>'cast_women', '')::INTEGER,
      NULLIF(v_payload->>'cast_nonspecific', '')::INTEGER,
      NULLIF(v_payload->>'cast_total', '')::INTEGER,
      NULLIF(v_payload->>'duration_minutes', '')::INTEGER,
      CASE
        WHEN v_payload ? 'cast_age_groups' AND jsonb_typeof(v_payload->'cast_age_groups') = 'array'
        THEN COALESCE((SELECT array_agg(x) FROM jsonb_array_elements_text(v_payload->'cast_age_groups') AS x), '{}'::text[])
        ELSE '{}'::text[]
      END,
      v_payload->>'synopsis',
      v_payload->>'submitter_name',
      NULL,
      true
    ) RETURNING id INTO v_edition_id;

    IF v_payload ? 'external_references' AND jsonb_typeof(v_payload->'external_references') = 'array' THEN
      FOR v_ref_record IN SELECT * FROM jsonb_to_recordset(v_payload->'external_references') AS x(url text, ref_type text, title text) LOOP
        IF v_ref_record.url IS NOT NULL AND btrim(v_ref_record.url) ~ '^https?://' THEN
          INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
          VALUES (
            v_edition_id,
            btrim(v_ref_record.url),
            COALESCE(NULLIF(btrim(v_ref_record.ref_type), ''), 'other'),
            NULLIF(btrim(COALESCE(v_ref_record.title, '')), '')
          );
        END IF;
      END LOOP;
    END IF;

    IF v_payload ? 'tags' AND jsonb_typeof(v_payload->'tags') = 'array' THEN
      FOR v_tag_label IN SELECT jsonb_array_elements_text(v_payload->'tags') LOOP
        IF v_tag_label IS NOT NULL AND btrim(v_tag_label) != '' THEN
          SELECT id INTO v_taxonomy_id FROM public.taxonomy WHERE label_fa = btrim(v_tag_label) LIMIT 1;
          IF v_taxonomy_id IS NULL THEN
            INSERT INTO public.taxonomy (label_fa, category, is_approved)
            VALUES (btrim(v_tag_label), 'user_tag', false)
            RETURNING id INTO v_taxonomy_id;
          END IF;
          INSERT INTO public.edition_tags (farsi_edition_id, taxonomy_id)
          VALUES (v_edition_id, v_taxonomy_id)
          ON CONFLICT DO NOTHING;
        END IF;
      END LOOP;
    END IF;

  ELSIF v_action_type IN ('edit_suggestion', 'direct_edit') THEN
    IF v_edition_id IS NULL THEN
      RETURN json_build_object('success', false, 'error', 'Missing edition_id');
    END IF;

    IF NOT EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = v_edition_id) THEN
      RETURN json_build_object('success', false, 'error', 'Target edition not found');
    END IF;

    IF v_field_name = 'tags' THEN
      IF v_payload ? 'new_value' AND jsonb_typeof(v_payload->'new_value') = 'array' THEN
        SELECT COALESCE(jsonb_agg(t.label_fa ORDER BY t.label_fa), '[]'::jsonb)
        INTO v_old_json
        FROM public.edition_tags et
        INNER JOIN public.taxonomy t ON t.id = et.taxonomy_id
        WHERE et.farsi_edition_id = v_edition_id;

        DELETE FROM public.edition_tags WHERE farsi_edition_id = v_edition_id;
        FOR v_tag_label IN SELECT jsonb_array_elements_text(v_payload->'new_value') LOOP
          IF v_tag_label IS NOT NULL AND btrim(v_tag_label) != '' THEN
            SELECT id INTO v_taxonomy_id FROM public.taxonomy WHERE label_fa = btrim(v_tag_label) LIMIT 1;
            IF v_taxonomy_id IS NULL THEN
              INSERT INTO public.taxonomy (label_fa, category, is_approved)
              VALUES (btrim(v_tag_label), 'user_tag', false)
              RETURNING id INTO v_taxonomy_id;
            END IF;
            INSERT INTO public.edition_tags (farsi_edition_id, taxonomy_id)
            VALUES (v_edition_id, v_taxonomy_id)
            ON CONFLICT DO NOTHING;
          END IF;
        END LOOP;

        INSERT INTO public.edit_history (edition_id, field_name, old_value, new_value, changed_by, submission_id)
        VALUES (v_edition_id, 'tags', v_old_json, v_payload->'new_value', v_user_id, submission_id);
      END IF;

    ELSIF v_field_name = 'external_references' THEN
      IF v_payload ? 'new_value' AND jsonb_typeof(v_payload->'new_value') = 'array' THEN
        SELECT COALESCE(jsonb_agg(jsonb_build_object('url', er.url, 'ref_type', er.ref_type, 'title', er.title)), '[]'::jsonb)
        INTO v_old_json
        FROM public.external_references er
        WHERE er.farsi_edition_id = v_edition_id;

        DELETE FROM public.external_references WHERE farsi_edition_id = v_edition_id;
        FOR v_ref_record IN SELECT * FROM jsonb_to_recordset(v_payload->'new_value') AS x(url text, ref_type text, title text) LOOP
          IF v_ref_record.url IS NOT NULL AND btrim(v_ref_record.url) ~ '^https?://' THEN
            INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
            VALUES (
              v_edition_id,
              btrim(v_ref_record.url),
              COALESCE(NULLIF(btrim(v_ref_record.ref_type), ''), 'other'),
              NULLIF(btrim(COALESCE(v_ref_record.title, '')), '')
            );
          END IF;
        END LOOP;

        SELECT COALESCE(jsonb_agg(jsonb_build_object('url', er.url, 'ref_type', er.ref_type, 'title', er.title)), '[]'::jsonb)
        INTO v_new_json
        FROM public.external_references er
        WHERE er.farsi_edition_id = v_edition_id;

        INSERT INTO public.edit_history (edition_id, field_name, old_value, new_value, changed_by, submission_id)
        VALUES (v_edition_id, 'external_references', v_old_json, v_new_json, v_user_id, submission_id);
      END IF;

    ELSIF v_field_name IS NOT NULL AND v_field_name = ANY(v_allowed_fields) THEN
      IF v_field_name IN ('original_title', 'title_en', 'playwright_fa', 'playwright_latin', 'source_language', 'alternative_titles') THEN
        SELECT work_id INTO v_work_id FROM public.farsi_editions WHERE id = v_edition_id;
        IF v_work_id IS NULL THEN
          RETURN json_build_object('success', false, 'error', 'Parent work not found');
        END IF;

        v_sql := format('SELECT %I::TEXT FROM public.works WHERE id = $1', v_field_name);
        EXECUTE v_sql INTO v_old_value USING v_work_id;

        IF v_field_name IN ('playwright_fa', 'playwright_latin', 'alternative_titles') THEN
          IF jsonb_typeof(v_payload->'new_value') = 'array' THEN
            v_sql := format('UPDATE public.works SET %I = $1 WHERE id = $2', v_field_name);
            EXECUTE v_sql
              USING (
                SELECT COALESCE(array_agg(btrim(x)), '{}'::text[])
                FROM jsonb_array_elements_text(v_payload->'new_value') AS x
                WHERE btrim(x) <> ''
              ), v_work_id;
          ELSE
            v_sql := format(
              'UPDATE public.works SET %I = COALESCE((SELECT array_agg(btrim(val)) FROM unnest(regexp_split_to_array(COALESCE($1, ''''), ''[,،]'')) AS val WHERE btrim(val) <> ''''), ''{}''::TEXT[]) WHERE id = $2',
              v_field_name
            );
            EXECUTE v_sql USING v_new_value_text, v_work_id;
          END IF;
        ELSE
          v_sql := format('UPDATE public.works SET %I = NULLIF(btrim($1), '''') WHERE id = $2', v_field_name);
          EXECUTE v_sql USING v_new_value_text, v_work_id;
        END IF;

      ELSE
        v_sql := format('SELECT %I::TEXT FROM public.farsi_editions WHERE id = $1', v_field_name);
        EXECUTE v_sql INTO v_old_value USING v_edition_id;

        IF v_field_name IN ('publication_year_solar', 'publication_year_gregorian', 'original_year', 'page_count', 'cast_men', 'cast_women', 'cast_nonspecific', 'cast_total', 'duration_minutes') THEN
          v_sql := format('UPDATE public.farsi_editions SET %I = NULLIF($1, '''')::INTEGER WHERE id = $2', v_field_name);
          EXECUTE v_sql USING v_new_value_text, v_edition_id;

        ELSIF v_field_name = 'original_year_calendar' THEN
          v_cal_val := NULLIF(btrim(COALESCE(v_new_value_text, '')), '');
          IF v_cal_val IS NOT NULL AND v_cal_val NOT IN ('solar', 'gregorian') THEN
            RETURN json_build_object('success', false, 'error', 'Invalid calendar value');
          END IF;
          UPDATE public.farsi_editions SET original_year_calendar = v_cal_val WHERE id = v_edition_id;
          SELECT work_id INTO v_work_id FROM public.farsi_editions WHERE id = v_edition_id;
          IF v_work_id IS NOT NULL THEN
            UPDATE public.works SET written_year_calendar = v_cal_val WHERE id = v_work_id;
          END IF;

        ELSIF v_field_name IN ('is_in_collection', 'is_verified') THEN
          v_sql := format('UPDATE public.farsi_editions SET %I = ($1)::BOOLEAN WHERE id = $2', v_field_name);
          EXECUTE v_sql USING v_new_value_text, v_edition_id;

        ELSIF v_field_name = 'publication_status' THEN
          UPDATE public.farsi_editions SET publication_status = v_new_value_text WHERE id = v_edition_id;

        ELSIF v_field_name IN ('translator_fa', 'cast_age_groups') THEN
          IF jsonb_typeof(v_payload->'new_value') = 'array' THEN
            v_sql := format('UPDATE public.farsi_editions SET %I = $1 WHERE id = $2', v_field_name);
            EXECUTE v_sql
              USING (
                SELECT COALESCE(array_agg(btrim(x)), '{}'::text[])
                FROM jsonb_array_elements_text(v_payload->'new_value') AS x
                WHERE btrim(x) <> ''
              ), v_edition_id;
          ELSE
            v_sql := format(
              'UPDATE public.farsi_editions SET %I = COALESCE((SELECT array_agg(btrim(val)) FROM unnest(regexp_split_to_array(COALESCE($1, ''''), ''[,،]'')) AS val WHERE btrim(val) <> ''''), ''{}''::TEXT[]) WHERE id = $2',
              v_field_name
            );
            EXECUTE v_sql USING v_new_value_text, v_edition_id;
          END IF;

        ELSE
          v_sql := format('UPDATE public.farsi_editions SET %I = $1 WHERE id = $2', v_field_name);
          EXECUTE v_sql USING v_new_value_text, v_edition_id;
        END IF;
      END IF;

      INSERT INTO public.edit_history (edition_id, field_name, old_value, new_value, changed_by, submission_id)
      VALUES (v_edition_id, v_field_name, to_jsonb(v_old_value), COALESCE(v_payload->'new_value', to_jsonb(v_new_value_text)), v_user_id, submission_id);

    ELSE
      RETURN json_build_object('success', false, 'error', format('Unauthorized field: %s', COALESCE(v_field_name, 'NULL')));
    END IF;

  ELSIF v_action_type = 'delete_suggestion' THEN
    IF v_edition_id IS NULL THEN
      RETURN json_build_object('success', false, 'error', 'Missing edition_id');
    END IF;

    -- Admins hard-delete (and prune orphaned works); moderators soft-unverify
    IF v_caller_role = 'admin'::public.user_role_enum THEN
      DELETE FROM public.farsi_editions WHERE id = v_edition_id;
      DELETE FROM public.works WHERE id NOT IN (SELECT DISTINCT work_id FROM public.farsi_editions);
    ELSE
      UPDATE public.farsi_editions SET is_verified = false WHERE id = v_edition_id;
    END IF;

  ELSIF v_action_type = 'flag' THEN
    IF v_edition_id IS NULL THEN
      RETURN json_build_object('success', false, 'error', 'Missing edition_id');
    END IF;

    INSERT INTO public.flags (edition_id, user_id, flag_type, description, field_name, current_value)
    VALUES (
      v_edition_id,
      v_submission.submitted_by,
      COALESCE((v_payload->>'flag_type')::public.flag_type_enum, 'other'::public.flag_type_enum),
      v_payload->>'description',
      v_payload->>'field_name',
      v_payload->'current_value'
    );
    UPDATE public.farsi_editions SET flag_count = COALESCE(flag_count, 0) + 1 WHERE id = v_edition_id;
  END IF;

  UPDATE public.pending_submissions
  SET status = 'approved'::public.submission_status_enum, reviewed_by = v_user_id, reviewed_at = NOW()
  WHERE id = submission_id;

  RETURN json_build_object('success', true, 'action_type', v_action_type, 'edition_id', v_edition_id);
EXCEPTION
  WHEN OTHERS THEN
    RETURN json_build_object('success', false, 'error', SQLERRM);
END;
$function$;

REVOKE ALL ON FUNCTION public.approve_pending_submission(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.approve_pending_submission(uuid) FROM anon;
GRANT EXECUTE ON FUNCTION public.approve_pending_submission(uuid) TO authenticated, service_role;

-- ────────────────────────────────────────────────────────────────────────────
-- 1.4 Escape ILIKE wildcards & clamp pagination bounds across public search RPCs
-- ────────────────────────────────────────────────────────────────────────────

-- 1.4a search_editions
CREATE OR REPLACE FUNCTION public.search_editions (
  search_term text DEFAULT ''::text,
  search_scope text DEFAULT 'all'::text,
  playwrights text[] DEFAULT '{}'::text[],
  translators text[] DEFAULT '{}'::text[],
  source_type text DEFAULT 'all'::text,
  year_min integer DEFAULT NULL::integer,
  year_max integer DEFAULT NULL::integer,
  status text DEFAULT 'all'::text,
  tags uuid[] DEFAULT '{}'::uuid[],
  cast_min integer DEFAULT NULL::integer,
  cast_max integer DEFAULT NULL::integer,
  verified_only boolean DEFAULT false,
  has_synopsis boolean DEFAULT false,
  in_collection boolean DEFAULT false,
  has_links boolean DEFAULT false,
  page_number integer DEFAULT 1,
  page_size integer DEFAULT 20,
  cast_women_min integer DEFAULT NULL::integer,
  cast_women_max integer DEFAULT NULL::integer,
  cast_men_min integer DEFAULT NULL::integer,
  cast_men_max integer DEFAULT NULL::integer,
  cast_nonspecific_min integer DEFAULT NULL::integer,
  cast_nonspecific_max integer DEFAULT NULL::integer,
  monologue_only boolean DEFAULT false,
  duration_min integer DEFAULT NULL::integer,
  duration_max integer DEFAULT NULL::integer,
  age_groups text[] DEFAULT '{}'::text[],
  sort_by text DEFAULT 'newest'::text
)
RETURNS TABLE (
  edition_id uuid,
  title_fa text,
  publisher text,
  publication_status text,
  publication_year_solar integer,
  publication_year_gregorian integer,
  original_year integer,
  original_year_calendar text,
  page_count integer,
  page_range text,
  position_in_book smallint,
  isbn text,
  synopsis text,
  cast_men integer,
  cast_women integer,
  cast_nonspecific integer,
  cast_total integer,
  duration_minutes integer,
  cast_age_groups text[],
  is_in_collection boolean,
  collection_title text,
  translator_fa text[],
  is_verified boolean,
  flag_count integer,
  book_id uuid,
  book_title_fa text,
  book_total_page_count integer,
  book_is_collection boolean,
  book_play_count bigint,
  work_id uuid,
  work_playwright_fa text[],
  work_playwright_latin text[],
  work_original_title text,
  work_title_en text,
  work_source_language text,
  work_alternative_titles text[],
  work_edition_count bigint,
  edition_tags json,
  external_references json,
  total_count bigint
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_term TEXT;
  v_key TEXT;
  v_pub_key TEXT;
  v_scope TEXT;
  v_status TEXT;
  v_source_type TEXT;
  v_page INTEGER;
  v_size INTEGER;
  offset_val INTEGER;
  search_pattern TEXT;
  key_pattern TEXT;
  pub_key_pattern TEXT;
  v_playwrights TEXT[];
  v_translators TEXT[];
BEGIN
  IF COALESCE(verified_only, false) = false
     AND public.get_user_role() NOT IN ('moderator'::public.user_role_enum, 'admin'::public.user_role_enum)
  THEN
    verified_only := true;
  END IF;

  v_term := COALESCE(public.normalize_farsi_text(search_term), '');
  v_key := COALESCE(public.normalize_farsi_search_key(search_term), '');
  v_pub_key := COALESCE(public.normalize_publisher_key(search_term), '');
  v_scope := COALESCE(NULLIF(btrim(search_scope), ''), 'all');
  v_status := COALESCE(NULLIF(btrim(status), ''), 'all');
  v_source_type := COALESCE(NULLIF(btrim(source_type), ''), 'all');
  v_page := GREATEST(1, LEAST(COALESCE(page_number, 1), 10000));
  v_size := GREATEST(1, LEAST(COALESCE(page_size, 20), 100));
  offset_val := (v_page - 1) * v_size;
  search_pattern := '%' || public.escape_like_pattern(v_term) || '%';
  key_pattern := '%' || public.escape_like_pattern(v_key) || '%';
  pub_key_pattern := '%' || public.escape_like_pattern(v_pub_key) || '%';

  v_playwrights := COALESCE(
    ARRAY(
      SELECT DISTINCT n
      FROM unnest(COALESCE(playwrights, '{}'::text[])) AS x,
           LATERAL (SELECT COALESCE(public.normalize_farsi_text(x), '') AS n) s
      WHERE n <> ''
    ),
    '{}'::text[]
  );

  v_translators := COALESCE(
    ARRAY(
      SELECT DISTINCT n
      FROM unnest(COALESCE(translators, '{}'::text[])) AS x,
           LATERAL (SELECT COALESCE(public.normalize_farsi_text(x), '') AS n) s
      WHERE n <> ''
    ),
    '{}'::text[]
  );

  RETURN QUERY
  WITH filtered_editions AS (
    SELECT DISTINCT e.*
    FROM public.farsi_editions e
    INNER JOIN public.works w ON w.id = e.work_id
    LEFT JOIN public.books b ON b.id = e.book_id

    WHERE (NOT COALESCE(verified_only, false) OR e.is_verified = true)
    AND (NOT COALESCE(has_synopsis, false) OR (e.synopsis IS NOT NULL AND e.synopsis != ''))
    AND (NOT COALESCE(in_collection, false) OR e.is_in_collection = true)
    AND (v_status = 'all' OR e.publication_status = v_status)
    AND (year_min IS NULL OR e.publication_year_solar >= year_min)
    AND (year_max IS NULL OR e.publication_year_solar <= year_max)
    AND (cast_min IS NULL OR e.cast_total >= cast_min)
    AND (cast_max IS NULL OR e.cast_total <= cast_max)

    AND (cast_women_min IS NULL OR (COALESCE(e.cast_women, 0) >= cast_women_min AND (e.cast_women IS NOT NULL OR e.cast_total IS NOT NULL)))
    AND (cast_women_max IS NULL OR (COALESCE(e.cast_women, 0) <= cast_women_max AND (e.cast_women IS NOT NULL OR e.cast_total IS NOT NULL)))
    AND (cast_men_min IS NULL OR (COALESCE(e.cast_men, 0) >= cast_men_min AND (e.cast_men IS NOT NULL OR e.cast_total IS NOT NULL)))
    AND (cast_men_max IS NULL OR (COALESCE(e.cast_men, 0) <= cast_men_max AND (e.cast_men IS NOT NULL OR e.cast_total IS NOT NULL)))
    AND (cast_nonspecific_min IS NULL OR (COALESCE(e.cast_nonspecific, 0) >= cast_nonspecific_min AND (e.cast_nonspecific IS NOT NULL OR e.cast_total IS NOT NULL)))
    AND (cast_nonspecific_max IS NULL OR (COALESCE(e.cast_nonspecific, 0) <= cast_nonspecific_max AND (e.cast_nonspecific IS NOT NULL OR e.cast_total IS NOT NULL)))

    AND (NOT COALESCE(monologue_only, false) OR (
      e.cast_total = 1
      OR EXISTS (
        SELECT 1
        FROM public.edition_tags et_m
        INNER JOIN public.taxonomy t_m ON t_m.id = et_m.taxonomy_id
        WHERE et_m.farsi_edition_id = e.id
          AND (
            t_m.label_fa ILIKE '%مونولوگ%'
            OR t_m.label_fa ILIKE '%تک‌گویی%'
            OR t_m.label_fa ILIKE '%تک گویی%'
            OR t_m.label_fa ILIKE '%تک‌نفره%'
            OR t_m.label_fa ILIKE '%تک نفره%'
          )
      )
    ))

    AND (duration_min IS NULL OR e.duration_minutes >= duration_min)
    AND (duration_max IS NULL OR e.duration_minutes <= duration_max)
    AND (array_length(age_groups, 1) IS NULL OR COALESCE(e.cast_age_groups, '{}'::text[]) && age_groups)

    AND (v_source_type = 'all' OR
         (v_source_type = 'fa' AND w.source_language = 'fa') OR
         (v_source_type = 'translated' AND w.source_language != 'fa'))

    AND (
      v_term = '' OR
      (v_scope = 'title' AND (
        e.title_fa ILIKE search_pattern ESCAPE '\' OR
        COALESCE(public.normalize_farsi_search_key(e.title_fa), '') ILIKE key_pattern ESCAPE '\' OR
        w.original_title ILIKE search_pattern ESCAPE '\' OR
        COALESCE(public.normalize_farsi_search_key(w.original_title), '') ILIKE key_pattern ESCAPE '\' OR
        w.title_en ILIKE search_pattern ESCAPE '\' OR
        b.title_fa ILIKE search_pattern ESCAPE '\' OR
        COALESCE(public.normalize_farsi_search_key(b.title_fa), '') ILIKE key_pattern ESCAPE '\' OR
        EXISTS (
          SELECT 1 FROM unnest(w.alternative_titles) AS alt
          WHERE alt ILIKE search_pattern ESCAPE '\'
             OR COALESCE(public.normalize_farsi_search_key(alt), '') ILIKE key_pattern ESCAPE '\'
        )
      )) OR
      (v_scope = 'publisher' AND (
        e.publisher ILIKE search_pattern ESCAPE '\' OR
        b.publisher ILIKE search_pattern ESCAPE '\' OR
        COALESCE(public.normalize_farsi_search_key(e.publisher), '') ILIKE key_pattern ESCAPE '\' OR
        (v_pub_key <> '' AND (
          COALESCE(public.normalize_publisher_key(e.publisher), '') ILIKE pub_key_pattern ESCAPE '\' OR
          COALESCE(public.normalize_publisher_key(b.publisher), '') ILIKE pub_key_pattern ESCAPE '\'
        ))
      )) OR
      (v_scope = 'synopsis' AND (
        COALESCE(public.normalize_farsi_text(e.synopsis), '') ILIKE search_pattern ESCAPE '\' OR
        COALESCE(public.normalize_farsi_search_key(e.synopsis), '') ILIKE key_pattern ESCAPE '\'
      )) OR
      (v_scope = 'author' AND (
        EXISTS (
          SELECT 1 FROM unnest(w.playwright_fa) AS pw
          WHERE pw ILIKE search_pattern ESCAPE '\'
             OR COALESCE(public.normalize_farsi_search_key(pw), '') ILIKE key_pattern ESCAPE '\'
        ) OR
        EXISTS (SELECT 1 FROM unnest(COALESCE(w.playwright_latin, '{}'::text[])) AS pl WHERE pl ILIKE search_pattern ESCAPE '\') OR
        EXISTS (
          SELECT 1 FROM unnest(COALESCE(w.playwright_aliases, '{}'::text[])) AS pa
          WHERE pa ILIKE search_pattern ESCAPE '\'
             OR COALESCE(public.normalize_farsi_search_key(pa), '') ILIKE key_pattern ESCAPE '\'
        )
      )) OR
      (v_scope = 'translator' AND EXISTS (
        SELECT 1 FROM unnest(e.translator_fa) AS tr
        WHERE tr ILIKE search_pattern ESCAPE '\'
           OR COALESCE(public.normalize_farsi_search_key(tr), '') ILIKE key_pattern ESCAPE '\'
      )) OR
      (v_scope = 'all' AND (
        e.title_fa ILIKE search_pattern ESCAPE '\' OR
        COALESCE(public.normalize_farsi_search_key(e.title_fa), '') ILIKE key_pattern ESCAPE '\' OR
        w.original_title ILIKE search_pattern ESCAPE '\' OR
        COALESCE(public.normalize_farsi_search_key(w.original_title), '') ILIKE key_pattern ESCAPE '\' OR
        w.title_en ILIKE search_pattern ESCAPE '\' OR
        b.title_fa ILIKE search_pattern ESCAPE '\' OR
        COALESCE(public.normalize_farsi_search_key(b.title_fa), '') ILIKE key_pattern ESCAPE '\' OR
        EXISTS (
          SELECT 1 FROM unnest(w.alternative_titles) AS alt
          WHERE alt ILIKE search_pattern ESCAPE '\'
             OR COALESCE(public.normalize_farsi_search_key(alt), '') ILIKE key_pattern ESCAPE '\'
        ) OR
        e.publisher ILIKE search_pattern ESCAPE '\' OR
        COALESCE(public.normalize_farsi_search_key(e.publisher), '') ILIKE key_pattern ESCAPE '\' OR
        (v_pub_key <> '' AND COALESCE(public.normalize_publisher_key(e.publisher), '') ILIKE pub_key_pattern ESCAPE '\') OR
        COALESCE(public.normalize_farsi_text(e.synopsis), '') ILIKE search_pattern ESCAPE '\' OR
        COALESCE(public.normalize_farsi_search_key(e.synopsis), '') ILIKE key_pattern ESCAPE '\' OR
        e.collection_title ILIKE search_pattern ESCAPE '\' OR
        COALESCE(public.normalize_farsi_search_key(e.collection_title), '') ILIKE key_pattern ESCAPE '\' OR
        EXISTS (
          SELECT 1 FROM unnest(w.playwright_fa) AS pw
          WHERE pw ILIKE search_pattern ESCAPE '\'
             OR COALESCE(public.normalize_farsi_search_key(pw), '') ILIKE key_pattern ESCAPE '\'
        ) OR
        EXISTS (SELECT 1 FROM unnest(COALESCE(w.playwright_latin, '{}'::text[])) AS pl WHERE pl ILIKE search_pattern ESCAPE '\') OR
        EXISTS (
          SELECT 1 FROM unnest(COALESCE(w.playwright_aliases, '{}'::text[])) AS pa
          WHERE pa ILIKE search_pattern ESCAPE '\'
             OR COALESCE(public.normalize_farsi_search_key(pa), '') ILIKE key_pattern ESCAPE '\'
        ) OR
        EXISTS (
          SELECT 1 FROM unnest(e.translator_fa) AS tr
          WHERE tr ILIKE search_pattern ESCAPE '\'
             OR COALESCE(public.normalize_farsi_search_key(tr), '') ILIKE key_pattern ESCAPE '\'
        )
      ))
    )

    AND (array_length(v_playwrights, 1) IS NULL OR w.playwright_fa && v_playwrights OR COALESCE(w.playwright_latin, '{}'::text[]) && v_playwrights OR COALESCE(w.playwright_aliases, '{}'::text[]) && v_playwrights)
    AND (array_length(v_translators, 1) IS NULL OR e.translator_fa && v_translators)
    AND (
      array_length(tags, 1) IS NULL OR
      (
        SELECT COUNT(DISTINCT et.taxonomy_id)
        FROM public.edition_tags et
        WHERE et.farsi_edition_id = e.id
        AND et.taxonomy_id = ANY(tags)
      ) = array_length(tags, 1)
    )
    AND (NOT COALESCE(has_links, false) OR EXISTS (
      SELECT 1 FROM public.external_references er
      WHERE er.farsi_edition_id = e.id
    ))
  ),

  count_query AS (
    SELECT COUNT(*) AS cnt FROM filtered_editions
  ),

  paginated AS (
    SELECT
      fe.*,
      b.title_fa AS b_title_fa,
      b.total_page_count AS b_total_page_count,
      b.is_collection AS b_is_collection,
      w.id AS w_id,
      w.playwright_fa AS w_playwright_fa,
      COALESCE(w.playwright_latin, '{}'::text[]) AS w_playwright_latin,
      w.original_title AS w_original_title,
      w.title_en AS w_title_en,
      w.source_language AS w_source_language,
      w.alternative_titles AS w_alternative_titles,
      w.written_year AS w_written_year,
      w.written_year_calendar AS w_written_year_calendar
    FROM filtered_editions fe
    INNER JOIN public.works w ON w.id = fe.work_id
    LEFT JOIN public.books b ON b.id = fe.book_id
    ORDER BY
      CASE WHEN sort_by = 'newest' THEN fe.publication_year_solar END DESC NULLS LAST,
      CASE WHEN sort_by = 'oldest' THEN fe.publication_year_solar END ASC NULLS LAST,
      CASE WHEN sort_by = 'written_year_desc' THEN
        CASE
          WHEN COALESCE(fe.original_year, w.written_year) IS NULL THEN NULL
          WHEN COALESCE(fe.original_year_calendar, w.written_year_calendar) = 'solar'
            THEN COALESCE(fe.original_year, w.written_year) + 621
          ELSE COALESCE(fe.original_year, w.written_year)
        END
      END DESC NULLS LAST,
      CASE WHEN sort_by = 'written_year_asc' THEN
        CASE
          WHEN COALESCE(fe.original_year, w.written_year) IS NULL THEN NULL
          WHEN COALESCE(fe.original_year_calendar, w.written_year_calendar) = 'solar'
            THEN COALESCE(fe.original_year, w.written_year) + 621
          ELSE COALESCE(fe.original_year, w.written_year)
        END
      END ASC NULLS LAST,
      CASE WHEN sort_by = 'title_asc' THEN fe.title_fa END ASC,
      CASE WHEN sort_by = 'title_desc' THEN fe.title_fa END DESC,
      CASE WHEN sort_by = 'pages_desc' THEN COALESCE(fe.page_count, b.total_page_count) END DESC NULLS LAST,
      CASE WHEN sort_by = 'pages_asc' THEN COALESCE(fe.page_count, b.total_page_count) END ASC NULLS LAST,
      CASE WHEN sort_by = 'created_desc' THEN fe.created_at END DESC NULLS LAST,
      CASE WHEN sort_by = 'created_asc' THEN fe.created_at END ASC NULLS LAST,
      fe.title_fa ASC,
      fe.id ASC
    LIMIT v_size
    OFFSET offset_val
  )

  SELECT
    p.id AS edition_id,
    p.title_fa,
    p.publisher,
    p.publication_status,
    p.publication_year_solar,
    p.publication_year_gregorian,
    COALESCE(p.original_year, p.w_written_year) AS original_year,
    COALESCE(p.original_year_calendar, p.w_written_year_calendar) AS original_year_calendar,
    p.page_count,
    p.page_range,
    p.position_in_book,
    p.isbn,
    p.synopsis,
    p.cast_men,
    p.cast_women,
    p.cast_nonspecific,
    p.cast_total,
    p.duration_minutes,
    COALESCE(p.cast_age_groups, '{}'::text[]) AS cast_age_groups,
    p.is_in_collection,
    p.collection_title,
    p.translator_fa,
    p.is_verified,
    p.flag_count,
    p.book_id,
    p.b_title_fa AS book_title_fa,
    p.b_total_page_count AS book_total_page_count,
    p.b_is_collection AS book_is_collection,
    CASE
      WHEN p.book_id IS NOT NULL THEN (
        SELECT COUNT(*) FROM public.farsi_editions fe_b
        WHERE fe_b.book_id = p.book_id AND (NOT COALESCE(verified_only, false) OR fe_b.is_verified = true)
      )
      ELSE 0
    END AS book_play_count,
    p.w_id AS work_id,
    p.w_playwright_fa AS work_playwright_fa,
    p.w_playwright_latin AS work_playwright_latin,
    p.w_original_title AS work_original_title,
    p.w_title_en AS work_title_en,
    p.w_source_language AS work_source_language,
    p.w_alternative_titles AS work_alternative_titles,
    (
      SELECT COUNT(*) FROM public.farsi_editions fe2
      WHERE fe2.work_id = p.w_id AND (NOT COALESCE(verified_only, false) OR fe2.is_verified = true)
    ) AS work_edition_count,
    (
      SELECT json_agg(json_build_object(
        'taxonomy_id', et.taxonomy_id,
        'taxonomy', json_build_object('id', t.id, 'label_fa', t.label_fa)
      ))
      FROM public.edition_tags et
      INNER JOIN public.taxonomy t ON t.id = et.taxonomy_id
      WHERE et.farsi_edition_id = p.id
    ) AS edition_tags,
    (
      SELECT json_agg(json_build_object(
        'id', er.id,
        'url', er.url,
        'ref_type', er.ref_type,
        'title', er.title
      ))
      FROM public.external_references er
      WHERE er.farsi_edition_id = p.id
    ) AS external_references,
    (SELECT cnt FROM count_query) AS total_count
  FROM paginated p;
END;
$function$;

GRANT EXECUTE ON FUNCTION public.search_editions(
  text, text, text[], text[], text, integer, integer, text, uuid[],
  integer, integer, boolean, boolean, boolean, boolean, integer, integer,
  integer, integer, integer, integer, integer, integer, boolean, integer, integer, text[], text
) TO anon, authenticated, service_role;

-- 1.4b search_books
CREATE OR REPLACE FUNCTION public.search_books (
  search_term text DEFAULT ''::text,
  search_scope text DEFAULT 'all'::text,
  playwrights text[] DEFAULT '{}'::text[],
  translators text[] DEFAULT '{}'::text[],
  source_type text DEFAULT 'all'::text,
  year_min integer DEFAULT NULL::integer,
  year_max integer DEFAULT NULL::integer,
  status text DEFAULT 'all'::text,
  collection_only boolean DEFAULT false,
  verified_only boolean DEFAULT false,
  page_number integer DEFAULT 1,
  page_size integer DEFAULT 20,
  sort_by text DEFAULT 'newest'::text
)
RETURNS TABLE (
  book_id uuid,
  title_fa text,
  publisher text,
  isbn text,
  publication_year_solar integer,
  publication_year_gregorian integer,
  total_page_count integer,
  is_collection boolean,
  publication_status text,
  play_count bigint,
  playwrights_fa text[],
  translators_fa text[],
  plays json,
  total_count bigint
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_term TEXT;
  v_key TEXT;
  v_pub_key TEXT;
  v_scope TEXT;
  v_status TEXT;
  v_source_type TEXT;
  v_page INTEGER;
  v_size INTEGER;
  offset_val INTEGER;
  search_pattern TEXT;
  key_pattern TEXT;
  pub_key_pattern TEXT;
  v_playwrights TEXT[];
  v_translators TEXT[];
BEGIN
  IF COALESCE(verified_only, false) = false
     AND public.get_user_role() NOT IN ('moderator'::public.user_role_enum, 'admin'::public.user_role_enum)
  THEN
    verified_only := true;
  END IF;

  v_term := COALESCE(public.normalize_farsi_text(search_term), '');
  v_key := COALESCE(public.normalize_farsi_search_key(search_term), '');
  v_pub_key := COALESCE(public.normalize_publisher_key(search_term), '');
  v_scope := COALESCE(NULLIF(btrim(search_scope), ''), 'all');
  v_status := COALESCE(NULLIF(btrim(status), ''), 'all');
  v_source_type := COALESCE(NULLIF(btrim(source_type), ''), 'all');
  v_page := GREATEST(1, LEAST(COALESCE(page_number, 1), 10000));
  v_size := GREATEST(1, LEAST(COALESCE(page_size, 20), 100));
  offset_val := (v_page - 1) * v_size;
  search_pattern := '%' || public.escape_like_pattern(v_term) || '%';
  key_pattern := '%' || public.escape_like_pattern(v_key) || '%';
  pub_key_pattern := '%' || public.escape_like_pattern(v_pub_key) || '%';

  v_playwrights := COALESCE(
    ARRAY(
      SELECT DISTINCT n
      FROM unnest(COALESCE(playwrights, '{}'::text[])) AS x,
           LATERAL (SELECT COALESCE(public.normalize_farsi_text(x), '') AS n) s
      WHERE n <> ''
    ),
    '{}'::text[]
  );

  v_translators := COALESCE(
    ARRAY(
      SELECT DISTINCT n
      FROM unnest(COALESCE(translators, '{}'::text[])) AS x,
           LATERAL (SELECT COALESCE(public.normalize_farsi_text(x), '') AS n) s
      WHERE n <> ''
    ),
    '{}'::text[]
  );

  RETURN QUERY
  WITH matching_books AS (
    SELECT DISTINCT b.*
    FROM public.books b
    INNER JOIN public.farsi_editions e ON e.book_id = b.id
    INNER JOIN public.works w ON w.id = e.work_id
    WHERE (NOT COALESCE(verified_only, false) OR e.is_verified = true)
      AND (NOT COALESCE(collection_only, false) OR b.is_collection = true)
      AND (v_status = 'all' OR b.publication_status = v_status)
      AND (year_min IS NULL OR b.publication_year_solar >= year_min)
      AND (year_max IS NULL OR b.publication_year_solar <= year_max)
      AND (v_source_type = 'all' OR
           (v_source_type = 'fa' AND w.source_language = 'fa') OR
           (v_source_type = 'translated' AND w.source_language != 'fa'))
      AND (array_length(v_playwrights, 1) IS NULL OR w.playwright_fa && v_playwrights OR COALESCE(w.playwright_latin, '{}'::text[]) && v_playwrights OR COALESCE(w.playwright_aliases, '{}'::text[]) && v_playwrights)
      AND (array_length(v_translators, 1) IS NULL OR e.translator_fa && v_translators)
      AND (
        v_term = '' OR
        (v_scope = 'title' AND (
          b.title_fa ILIKE search_pattern ESCAPE '\' OR
          COALESCE(public.normalize_farsi_search_key(b.title_fa), '') ILIKE key_pattern ESCAPE '\' OR
          e.title_fa ILIKE search_pattern ESCAPE '\' OR
          COALESCE(public.normalize_farsi_search_key(e.title_fa), '') ILIKE key_pattern ESCAPE '\' OR
          w.original_title ILIKE search_pattern ESCAPE '\' OR
          COALESCE(public.normalize_farsi_search_key(w.original_title), '') ILIKE key_pattern ESCAPE '\' OR
          w.title_en ILIKE search_pattern ESCAPE '\'
        )) OR
        (v_scope = 'publisher' AND (
          b.publisher ILIKE search_pattern ESCAPE '\' OR
          COALESCE(public.normalize_farsi_search_key(b.publisher), '') ILIKE key_pattern ESCAPE '\' OR
          (v_pub_key <> '' AND COALESCE(public.normalize_publisher_key(b.publisher), '') ILIKE pub_key_pattern ESCAPE '\')
        )) OR
        (v_scope = 'author' AND (
          EXISTS (
            SELECT 1 FROM unnest(w.playwright_fa) AS pw
            WHERE pw ILIKE search_pattern ESCAPE '\'
               OR COALESCE(public.normalize_farsi_search_key(pw), '') ILIKE key_pattern ESCAPE '\'
          ) OR
          EXISTS (SELECT 1 FROM unnest(COALESCE(w.playwright_latin, '{}'::text[])) AS pl WHERE pl ILIKE search_pattern ESCAPE '\') OR
          EXISTS (
            SELECT 1 FROM unnest(COALESCE(w.playwright_aliases, '{}'::text[])) AS pa
            WHERE pa ILIKE search_pattern ESCAPE '\'
               OR COALESCE(public.normalize_farsi_search_key(pa), '') ILIKE key_pattern ESCAPE '\'
          )
        )) OR
        (v_scope = 'translator' AND EXISTS (
          SELECT 1 FROM unnest(e.translator_fa) AS tr
          WHERE tr ILIKE search_pattern ESCAPE '\'
             OR COALESCE(public.normalize_farsi_search_key(tr), '') ILIKE key_pattern ESCAPE '\'
        )) OR
        (v_scope = 'synopsis' AND (
          COALESCE(public.normalize_farsi_text(e.synopsis), '') ILIKE search_pattern ESCAPE '\' OR
          COALESCE(public.normalize_farsi_search_key(e.synopsis), '') ILIKE key_pattern ESCAPE '\'
        )) OR
        (v_scope = 'all' AND (
          b.title_fa ILIKE search_pattern ESCAPE '\' OR
          COALESCE(public.normalize_farsi_search_key(b.title_fa), '') ILIKE key_pattern ESCAPE '\' OR
          b.publisher ILIKE search_pattern ESCAPE '\' OR
          COALESCE(public.normalize_farsi_search_key(b.publisher), '') ILIKE key_pattern ESCAPE '\' OR
          (v_pub_key <> '' AND COALESCE(public.normalize_publisher_key(b.publisher), '') ILIKE pub_key_pattern ESCAPE '\') OR
          b.isbn ILIKE search_pattern ESCAPE '\' OR
          e.title_fa ILIKE search_pattern ESCAPE '\' OR
          COALESCE(public.normalize_farsi_search_key(e.title_fa), '') ILIKE key_pattern ESCAPE '\' OR
          w.original_title ILIKE search_pattern ESCAPE '\' OR
          COALESCE(public.normalize_farsi_search_key(w.original_title), '') ILIKE key_pattern ESCAPE '\' OR
          w.title_en ILIKE search_pattern ESCAPE '\' OR
          EXISTS (
            SELECT 1 FROM unnest(w.playwright_fa) AS pw
            WHERE pw ILIKE search_pattern ESCAPE '\'
               OR COALESCE(public.normalize_farsi_search_key(pw), '') ILIKE key_pattern ESCAPE '\'
          ) OR
          EXISTS (SELECT 1 FROM unnest(COALESCE(w.playwright_latin, '{}'::text[])) AS pl WHERE pl ILIKE search_pattern ESCAPE '\') OR
          EXISTS (
            SELECT 1 FROM unnest(COALESCE(w.playwright_aliases, '{}'::text[])) AS pa
            WHERE pa ILIKE search_pattern ESCAPE '\'
               OR COALESCE(public.normalize_farsi_search_key(pa), '') ILIKE key_pattern ESCAPE '\'
          ) OR
          EXISTS (
            SELECT 1 FROM unnest(e.translator_fa) AS tr
            WHERE tr ILIKE search_pattern ESCAPE '\'
               OR COALESCE(public.normalize_farsi_search_key(tr), '') ILIKE key_pattern ESCAPE '\'
          )
        ))
      )
  ),
  count_q AS (
    SELECT COUNT(*) AS cnt FROM matching_books
  ),
  paginated AS (
    SELECT mb.*
    FROM matching_books mb
    ORDER BY
      CASE WHEN sort_by = 'newest' THEN mb.publication_year_solar END DESC NULLS LAST,
      CASE WHEN sort_by = 'oldest' THEN mb.publication_year_solar END ASC NULLS LAST,
      CASE WHEN sort_by = 'written_year_desc' THEN (
        SELECT MAX(
          CASE
            WHEN COALESCE(fe_wy.original_year, w_wy.written_year) IS NULL THEN NULL
            WHEN COALESCE(fe_wy.original_year_calendar, w_wy.written_year_calendar) = 'solar'
              THEN COALESCE(fe_wy.original_year, w_wy.written_year) + 621
            ELSE COALESCE(fe_wy.original_year, w_wy.written_year)
          END
        )
        FROM public.farsi_editions fe_wy
        INNER JOIN public.works w_wy ON w_wy.id = fe_wy.work_id
        WHERE fe_wy.book_id = mb.id AND (NOT COALESCE(verified_only, false) OR fe_wy.is_verified = true)
      ) END DESC NULLS LAST,
      CASE WHEN sort_by = 'written_year_asc' THEN (
        SELECT MIN(
          CASE
            WHEN COALESCE(fe_wy.original_year, w_wy.written_year) IS NULL THEN NULL
            WHEN COALESCE(fe_wy.original_year_calendar, w_wy.written_year_calendar) = 'solar'
              THEN COALESCE(fe_wy.original_year, w_wy.written_year) + 621
            ELSE COALESCE(fe_wy.original_year, w_wy.written_year)
          END
        )
        FROM public.farsi_editions fe_wy
        INNER JOIN public.works w_wy ON w_wy.id = fe_wy.work_id
        WHERE fe_wy.book_id = mb.id AND (NOT COALESCE(verified_only, false) OR fe_wy.is_verified = true)
      ) END ASC NULLS LAST,
      CASE WHEN sort_by = 'title_asc' THEN mb.title_fa END ASC,
      CASE WHEN sort_by = 'title_desc' THEN mb.title_fa END DESC,
      CASE WHEN sort_by = 'pages_desc' THEN mb.total_page_count END DESC NULLS LAST,
      CASE WHEN sort_by = 'pages_asc' THEN mb.total_page_count END ASC NULLS LAST,
      CASE WHEN sort_by = 'created_desc' THEN mb.created_at END DESC NULLS LAST,
      CASE WHEN sort_by = 'created_asc' THEN mb.created_at END ASC NULLS LAST,
      mb.title_fa ASC,
      mb.id ASC
    LIMIT v_size
    OFFSET offset_val
  )
  SELECT
    p.id AS book_id,
    p.title_fa,
    p.publisher,
    p.isbn,
    p.publication_year_solar,
    p.publication_year_gregorian,
    p.total_page_count,
    p.is_collection,
    p.publication_status,
    (SELECT COUNT(*) FROM public.farsi_editions fe WHERE fe.book_id = p.id AND (NOT COALESCE(verified_only, false) OR fe.is_verified = true)) AS play_count,
    COALESCE(
      (
        SELECT array_agg(DISTINCT pw)
        FROM public.farsi_editions fe
        INNER JOIN public.works w ON w.id = fe.work_id
        CROSS JOIN LATERAL unnest(w.playwright_fa) AS pw
        WHERE fe.book_id = p.id AND (NOT COALESCE(verified_only, false) OR fe.is_verified = true)
      ),
      '{}'::text[]
    ) AS playwrights_fa,
    COALESCE(
      (
        SELECT array_agg(DISTINCT tr)
        FROM public.farsi_editions fe
        CROSS JOIN LATERAL unnest(fe.translator_fa) AS tr
        WHERE fe.book_id = p.id AND (NOT COALESCE(verified_only, false) OR fe.is_verified = true)
      ),
      '{}'::text[]
    ) AS translators_fa,
    COALESCE(
      (
        SELECT json_agg(
          json_build_object(
            'edition_id', fe.id,
            'work_id', fe.work_id,
            'title_fa', fe.title_fa,
            'original_title', w.original_title,
            'title_en', w.title_en,
            'source_language', w.source_language,
            'playwright_fa', w.playwright_fa,
            'translator_fa', fe.translator_fa,
            'page_count', fe.page_count,
            'page_range', fe.page_range,
            'position_in_book', fe.position_in_book,
            'cast_total', fe.cast_total,
            'tags', COALESCE((
              SELECT array_agg(t.label_fa ORDER BY t.label_fa)
              FROM public.edition_tags et
              INNER JOIN public.taxonomy t ON t.id = et.taxonomy_id
              WHERE et.farsi_edition_id = fe.id
            ), '{}'::text[]),
            'is_verified', fe.is_verified
          )
          ORDER BY fe.position_in_book NULLS LAST, fe.title_fa
        )
        FROM public.farsi_editions fe
        INNER JOIN public.works w ON w.id = fe.work_id
        WHERE fe.book_id = p.id AND (NOT COALESCE(verified_only, false) OR fe.is_verified = true)
      ),
      '[]'::json
    ) AS plays,
    (SELECT cnt FROM count_q) AS total_count
  FROM paginated p;
END;
$function$;

GRANT EXECUTE ON FUNCTION public.search_books(
  text, text, text[], text[], text, integer, integer, text, boolean, boolean, integer, integer, text
) TO anon, authenticated, service_role;

-- 1.4c get_publishers_directory
CREATE OR REPLACE FUNCTION public.get_publishers_directory (
  search_query text DEFAULT ''::text,
  sort_by text DEFAULT 'edition_count'::text,
  page_num integer DEFAULT 1,
  page_size integer DEFAULT 60
)
RETURNS TABLE (
  publisher_name text,
  edition_count bigint,
  book_count bigint,
  latest_year integer,
  description text,
  city text,
  founded_year text,
  website_url text,
  total_count bigint
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_is_mod boolean;
  v_norm text;
  v_pub_key text;
  v_norm_pattern text;
  v_pub_key_pattern text;
  v_size integer;
  v_offset integer;
BEGIN
  v_is_mod := public.get_user_role() IN ('moderator'::public.user_role_enum, 'admin'::public.user_role_enum);
  v_norm := COALESCE(public.normalize_farsi_text(search_query), '');
  v_pub_key := COALESCE(public.normalize_publisher_key(search_query), '');
  v_norm_pattern := '%' || public.escape_like_pattern(v_norm) || '%';
  v_pub_key_pattern := '%' || public.escape_like_pattern(v_pub_key) || '%';
  v_size := GREATEST(1, LEAST(COALESCE(page_size, 60), 200));
  v_offset := (GREATEST(1, LEAST(COALESCE(page_num, 1), 10000)) - 1) * v_size;

  RETURN QUERY
  WITH raw_editions AS (
    SELECT
      btrim(fe.publisher) AS pub_raw,
      public.normalize_publisher_key(fe.publisher) AS pub_key,
      fe.id AS edition_id,
      fe.book_id,
      fe.publication_year_solar
    FROM public.farsi_editions fe
    WHERE fe.publisher IS NOT NULL
      AND btrim(fe.publisher) <> ''
      AND public.normalize_publisher_key(fe.publisher) IS NOT NULL
      AND (v_is_mod OR fe.is_verified = true)
  ),
  grouped AS (
    SELECT
      re.pub_key,
      COALESCE(
        pp.publisher_name,
        (
          SELECT re2.pub_raw
          FROM raw_editions re2
          WHERE re2.pub_key = re.pub_key
          GROUP BY re2.pub_raw
          ORDER BY COUNT(*) DESC, re2.pub_raw ASC
          LIMIT 1
        )
      ) AS canonical_name,
      COUNT(DISTINCT re.edition_id) AS ed_cnt,
      COUNT(DISTINCT re.book_id) FILTER (WHERE re.book_id IS NOT NULL) AS bk_cnt,
      MAX(re.publication_year_solar) AS max_year,
      pp.description,
      pp.city,
      pp.founded_year,
      pp.website_url
    FROM raw_editions re
    LEFT JOIN public.publisher_profiles pp
      ON public.normalize_publisher_key(pp.publisher_name) = re.pub_key
    GROUP BY re.pub_key, pp.publisher_name, pp.description, pp.city, pp.founded_year, pp.website_url
  ),
  filtered AS (
    SELECT *
    FROM grouped g
    WHERE v_norm = ''
       OR COALESCE(public.normalize_farsi_text(g.canonical_name), '') ILIKE v_norm_pattern ESCAPE '\'
       OR (v_pub_key <> '' AND g.pub_key ILIKE v_pub_key_pattern ESCAPE '\')
       OR COALESCE(public.normalize_farsi_text(g.city), '') ILIKE v_norm_pattern ESCAPE '\'
  ),
  counted AS (
    SELECT COUNT(*) AS cnt FROM filtered
  )
  SELECT
    f.canonical_name AS publisher_name,
    f.ed_cnt AS edition_count,
    f.bk_cnt AS book_count,
    f.max_year AS latest_year,
    f.description,
    f.city,
    f.founded_year,
    f.website_url,
    (SELECT cnt FROM counted) AS total_count
  FROM filtered f
  ORDER BY
    CASE WHEN sort_by = 'edition_count' THEN f.ed_cnt END DESC NULLS LAST,
    CASE WHEN sort_by = 'book_count' THEN f.bk_cnt END DESC NULLS LAST,
    CASE WHEN sort_by = 'latest_year' THEN f.max_year END DESC NULLS LAST,
    CASE WHEN sort_by = 'name_asc' THEN f.pub_key END ASC,
    CASE WHEN sort_by = 'name_desc' THEN f.pub_key END DESC,
    f.ed_cnt DESC,
    f.pub_key ASC,
    f.canonical_name ASC
  LIMIT v_size
  OFFSET v_offset;
END;
$function$;

GRANT EXECUTE ON FUNCTION public.get_publishers_directory(text, text, integer, integer)
  TO anon, authenticated, service_role;

-- 1.4d get_publisher_editions
CREATE OR REPLACE FUNCTION public.get_publisher_editions (
  p_publisher text,
  p_limit integer DEFAULT 200
)
RETURNS TABLE (
  id uuid,
  work_id uuid,
  title_fa text,
  publisher text,
  publication_status text,
  publication_year_solar integer,
  publication_year_gregorian integer,
  original_year integer,
  original_year_calendar text,
  page_count integer,
  page_range text,
  position_in_book integer,
  isbn text,
  synopsis text,
  cast_men integer,
  cast_women integer,
  cast_nonspecific integer,
  cast_total integer,
  duration_minutes integer,
  cast_age_groups text[],
  is_in_collection boolean,
  collection_title text,
  translator_fa text[],
  is_verified boolean,
  flag_count integer,
  book_id uuid,
  book_title_fa text,
  book_total_page_count integer,
  book_is_collection boolean,
  book_play_count bigint,
  work_original_title text,
  work_title_en text,
  work_playwright_fa text[],
  work_playwright_latin text[],
  work_source_language text,
  work_alternative_titles text[],
  work_edition_count bigint,
  edition_tags json,
  external_references json,
  total_count bigint
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_is_mod boolean;
  v_key text;
  v_limit integer;
BEGIN
  v_is_mod := public.get_user_role() IN ('moderator'::public.user_role_enum, 'admin'::public.user_role_enum);
  v_key := COALESCE(public.normalize_publisher_key(p_publisher), '');
  v_limit := GREATEST(1, LEAST(COALESCE(p_limit, 200), 200));

  IF v_key = '' THEN
    RETURN;
  END IF;

  RETURN QUERY
  WITH matched AS (
    SELECT e.*
    FROM public.farsi_editions e
    WHERE e.publisher IS NOT NULL
      AND public.normalize_publisher_key(e.publisher) = v_key
      AND (v_is_mod OR e.is_verified = true)
  ),
  counted AS (
    SELECT COUNT(*) AS cnt FROM matched
  ),
  limited AS (
    SELECT m.*
    FROM matched m
    ORDER BY m.publication_year_solar DESC NULLS LAST, m.title_fa ASC, m.id ASC
    LIMIT v_limit
  )
  SELECT
    e.id,
    e.work_id,
    e.title_fa,
    e.publisher,
    e.publication_status,
    e.publication_year_solar,
    e.publication_year_gregorian,
    COALESCE(e.original_year, w.written_year) AS original_year,
    COALESCE(e.original_year_calendar, w.written_year_calendar) AS original_year_calendar,
    e.page_count,
    e.page_range,
    e.position_in_book::integer,
    e.isbn,
    e.synopsis,
    e.cast_men,
    e.cast_women,
    e.cast_nonspecific,
    e.cast_total,
    e.duration_minutes,
    COALESCE(e.cast_age_groups, '{}'::text[]) AS cast_age_groups,
    e.is_in_collection,
    e.collection_title,
    e.translator_fa,
    e.is_verified,
    e.flag_count,
    e.book_id,
    b.title_fa AS book_title_fa,
    b.total_page_count AS book_total_page_count,
    b.is_collection AS book_is_collection,
    CASE WHEN e.book_id IS NOT NULL THEN (
      SELECT COUNT(*) FROM public.farsi_editions fe3
      WHERE fe3.book_id = e.book_id AND (v_is_mod OR fe3.is_verified = true)
    ) ELSE 0::bigint END AS book_play_count,
    w.original_title AS work_original_title,
    w.title_en AS work_title_en,
    w.playwright_fa AS work_playwright_fa,
    COALESCE(w.playwright_latin, '{}'::text[]) AS work_playwright_latin,
    w.source_language AS work_source_language,
    w.alternative_titles AS work_alternative_titles,
    (
      SELECT COUNT(*) FROM public.farsi_editions fe2
      WHERE fe2.work_id = w.id AND (v_is_mod OR fe2.is_verified = true)
    ) AS work_edition_count,
    (
      SELECT json_agg(json_build_object(
        'taxonomy_id', et.taxonomy_id,
        'taxonomy', json_build_object('id', t.id, 'label_fa', t.label_fa)
      ))
      FROM public.edition_tags et
      INNER JOIN public.taxonomy t ON t.id = et.taxonomy_id
      WHERE et.farsi_edition_id = e.id
    ) AS edition_tags,
    (
      SELECT json_agg(json_build_object(
        'id', er.id,
        'url', er.url,
        'ref_type', er.ref_type,
        'title', er.title
      ))
      FROM public.external_references er
      WHERE er.farsi_edition_id = e.id
    ) AS external_references,
    (SELECT cnt FROM counted) AS total_count
  FROM limited e
  INNER JOIN public.works w ON w.id = e.work_id
  LEFT JOIN public.books b ON b.id = e.book_id;
END;
$function$;

GRANT EXECUTE ON FUNCTION public.get_publisher_editions(text, integer)
  TO anon, authenticated, service_role;

-- 1.4e list_people_directory
CREATE OR REPLACE FUNCTION public.list_people_directory (
  p_role text DEFAULT 'playwright'::text,
  p_search text DEFAULT ''::text,
  p_limit integer DEFAULT 200
)
RETURNS TABLE (
  person_name text,
  latin_names text[],
  work_count bigint,
  edition_count bigint
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_verified_only boolean;
  v_term text;
  v_key text;
  v_pattern text;
  v_key_pattern text;
BEGIN
  v_verified_only := public.get_user_role() NOT IN ('moderator'::public.user_role_enum, 'admin'::public.user_role_enum);
  v_term := COALESCE(public.normalize_farsi_text(p_search), '');
  v_key := COALESCE(public.normalize_farsi_search_key(p_search), '');
  v_pattern := '%' || public.escape_like_pattern(v_term) || '%';
  v_key_pattern := '%' || public.escape_like_pattern(v_key) || '%';

  IF p_role = 'translator' THEN
    RETURN QUERY
    SELECT
      btrim(tr) AS person_name,
      '{}'::text[] AS latin_names,
      COUNT(DISTINCT e.work_id) AS work_count,
      COUNT(DISTINCT e.id) AS edition_count
    FROM public.farsi_editions e
    CROSS JOIN LATERAL unnest(COALESCE(e.translator_fa, '{}'::text[])) AS tr
    WHERE btrim(tr) <> ''
      AND (NOT v_verified_only OR e.is_verified = true)
      AND (
        v_term = ''
        OR btrim(tr) ILIKE v_pattern ESCAPE '\'
        OR COALESCE(public.normalize_farsi_search_key(tr), '') ILIKE v_key_pattern ESCAPE '\'
      )
    GROUP BY btrim(tr)
    ORDER BY edition_count DESC, person_name ASC
    LIMIT GREATEST(1, LEAST(COALESCE(p_limit, 200), 500));
  ELSE
    RETURN QUERY
    SELECT
      btrim(pw.name) AS person_name,
      COALESCE(
        array_agg(DISTINCT btrim(pl.name)) FILTER (WHERE btrim(COALESCE(pl.name, '')) <> ''),
        '{}'::text[]
      ) AS latin_names,
      COUNT(DISTINCT w.id) AS work_count,
      COUNT(DISTINCT e.id) AS edition_count
    FROM public.works w
    INNER JOIN public.farsi_editions e ON e.work_id = w.id
    CROSS JOIN LATERAL unnest(COALESCE(w.playwright_fa, '{}'::text[])) WITH ORDINALITY AS pw(name, ord)
    LEFT JOIN LATERAL unnest(COALESCE(w.playwright_latin, '{}'::text[])) WITH ORDINALITY AS pl(name, ord)
      ON pl.ord = pw.ord OR array_length(w.playwright_fa, 1) = 1
    WHERE btrim(pw.name) <> ''
      AND (NOT v_verified_only OR e.is_verified = true)
      AND (
        v_term = ''
        OR btrim(pw.name) ILIKE v_pattern ESCAPE '\'
        OR COALESCE(public.normalize_farsi_search_key(pw.name), '') ILIKE v_key_pattern ESCAPE '\'
        OR EXISTS (
          SELECT 1
          FROM unnest(COALESCE(w.playwright_latin, '{}'::text[])) AS pl_s
          WHERE btrim(pl_s) ILIKE v_pattern ESCAPE '\'
        )
        OR EXISTS (
          SELECT 1
          FROM unnest(COALESCE(w.playwright_aliases, '{}'::text[])) AS pa_s
          WHERE btrim(pa_s) ILIKE v_pattern ESCAPE '\'
             OR COALESCE(public.normalize_farsi_search_key(pa_s), '') ILIKE v_key_pattern ESCAPE '\'
        )
      )
    GROUP BY btrim(pw.name)
    ORDER BY edition_count DESC, person_name ASC
    LIMIT GREATEST(1, LEAST(COALESCE(p_limit, 200), 500));
  END IF;
END;
$function$;

GRANT EXECUTE ON FUNCTION public.list_people_directory(text, text, integer) TO anon, authenticated, service_role;

-- 1.4f search_duplicates
CREATE OR REPLACE FUNCTION public.search_duplicates (
  title_query text
)
RETURNS TABLE (
  id uuid,
  title_fa text,
  publisher text,
  publication_status text,
  publication_year_solar integer,
  publication_year_gregorian integer,
  original_year integer,
  original_year_calendar text,
  page_count integer,
  isbn text,
  synopsis text,
  cast_men integer,
  cast_women integer,
  cast_nonspecific integer,
  cast_total integer,
  duration_minutes integer,
  cast_age_groups text[],
  is_in_collection boolean,
  collection_title text,
  translator_fa text[],
  work_id uuid,
  work_playwright_fa text[],
  work_playwright_latin text[],
  work_original_title text,
  work_title_en text,
  work_source_language text,
  work_alternative_titles text[],
  edition_tags json,
  external_references json,
  created_at timestamp with time zone
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_is_mod boolean;
  v_trimmed text;
  v_norm text;
  v_key text;
  v_norm_pattern text;
  v_key_pattern text;
  v_trimmed_pattern text;
BEGIN
  v_is_mod := public.get_user_role() IN ('moderator'::public.user_role_enum, 'admin'::public.user_role_enum);
  v_norm := COALESCE(public.normalize_farsi_text(title_query), '');
  v_key := COALESCE(public.normalize_farsi_search_key(title_query), '');
  v_trimmed := btrim(COALESCE(title_query, ''));

  IF v_norm = '' THEN
    RETURN;
  END IF;

  v_norm_pattern := '%' || public.escape_like_pattern(v_norm) || '%';
  v_key_pattern := '%' || public.escape_like_pattern(v_key) || '%';
  v_trimmed_pattern := '%' || public.escape_like_pattern(v_trimmed) || '%';

  RETURN QUERY
  SELECT
    fe.id,
    fe.title_fa,
    fe.publisher,
    fe.publication_status,
    fe.publication_year_solar,
    fe.publication_year_gregorian,
    COALESCE(fe.original_year, w.written_year) AS original_year,
    COALESCE(fe.original_year_calendar, w.written_year_calendar) AS original_year_calendar,
    fe.page_count,
    fe.isbn,
    fe.synopsis,
    fe.cast_men,
    fe.cast_women,
    fe.cast_nonspecific,
    fe.cast_total,
    fe.duration_minutes,
    COALESCE(fe.cast_age_groups, '{}'::text[]) AS cast_age_groups,
    fe.is_in_collection,
    fe.collection_title,
    fe.translator_fa,
    w.id AS work_id,
    w.playwright_fa AS work_playwright_fa,
    COALESCE(w.playwright_latin, '{}'::text[]) AS work_playwright_latin,
    w.original_title AS work_original_title,
    w.title_en AS work_title_en,
    w.source_language AS work_source_language,
    w.alternative_titles AS work_alternative_titles,
    (
      SELECT json_agg(json_build_object(
        'taxonomy_id', et.taxonomy_id,
        'taxonomy', json_build_object('id', t.id, 'label_fa', t.label_fa)
      ))
      FROM public.edition_tags et
      INNER JOIN public.taxonomy t ON t.id = et.taxonomy_id
      WHERE et.farsi_edition_id = fe.id
    ) AS edition_tags,
    (
      SELECT json_agg(json_build_object(
        'id', er.id,
        'url', er.url,
        'ref_type', er.ref_type,
        'title', er.title
      ))
      FROM public.external_references er
      WHERE er.farsi_edition_id = fe.id
    ) AS external_references,
    fe.created_at AS created_at
  FROM public.farsi_editions fe
  INNER JOIN public.works w ON w.id = fe.work_id
  WHERE (v_is_mod OR fe.is_verified = true)
    AND (
      COALESCE(public.normalize_farsi_text(fe.title_fa), '') ILIKE v_norm_pattern ESCAPE '\'
      OR (v_key <> '' AND COALESCE(public.normalize_farsi_search_key(fe.title_fa), '') ILIKE v_key_pattern ESCAPE '\')
      OR COALESCE(w.original_title, '') ILIKE v_norm_pattern ESCAPE '\'
      OR (v_key <> '' AND COALESCE(public.normalize_farsi_search_key(w.original_title), '') ILIKE v_key_pattern ESCAPE '\')
      OR COALESCE(w.title_en, '') ILIKE v_trimmed_pattern ESCAPE '\'
      OR EXISTS (
        SELECT 1 FROM unnest(COALESCE(w.alternative_titles, '{}'::text[])) AS alt
        WHERE COALESCE(public.normalize_farsi_text(alt), '') ILIKE v_norm_pattern ESCAPE '\'
           OR (v_key <> '' AND COALESCE(public.normalize_farsi_search_key(alt), '') ILIKE v_key_pattern ESCAPE '\')
           OR alt ILIKE v_trimmed_pattern ESCAPE '\'
      )
    )
  ORDER BY fe.created_at DESC
  LIMIT 3;
END;
$function$;

GRANT EXECUTE ON FUNCTION public.search_duplicates(text) TO anon, authenticated, service_role;

-- 1.4g search_playwrights
CREATE OR REPLACE FUNCTION public.search_playwrights(
  search_term text DEFAULT ''::text,
  limit_val integer DEFAULT 50
)
RETURNS TABLE(name text)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
  WITH q AS (
    SELECT
      COALESCE(public.normalize_farsi_text(search_term), '') AS term,
      '%' || public.escape_like_pattern(COALESCE(public.normalize_farsi_text(search_term), '')) || '%' AS pattern
  )
  SELECT DISTINCT pw AS name
  FROM public.works w
  CROSS JOIN LATERAL unnest(w.playwright_fa) AS pw
  CROSS JOIN q
  WHERE pw IS NOT NULL AND pw <> ''
    AND (
      public.get_user_role() IN ('moderator'::public.user_role_enum, 'admin'::public.user_role_enum)
      OR EXISTS (
        SELECT 1 FROM public.farsi_editions fe
        WHERE fe.work_id = w.id AND fe.is_verified = true
      )
    )
    AND (
      q.term = ''
      OR pw ILIKE q.pattern ESCAPE '\'
      OR EXISTS (
        SELECT 1 FROM unnest(COALESCE(w.playwright_latin, '{}'::text[])) AS pl
        WHERE pl ILIKE q.pattern ESCAPE '\'
      )
      OR EXISTS (
        SELECT 1 FROM unnest(COALESCE(w.playwright_aliases, '{}'::text[])) AS pa
        WHERE pa ILIKE q.pattern ESCAPE '\'
      )
    )
  ORDER BY pw
  LIMIT GREATEST(1, LEAST(COALESCE(limit_val, 50), 200));
$$;

GRANT EXECUTE ON FUNCTION public.search_playwrights(text, integer) TO anon, authenticated, service_role;

-- 1.4h search_translators
CREATE OR REPLACE FUNCTION public.search_translators (
  search_term text DEFAULT ''::text,
  limit_val integer DEFAULT 50
)
RETURNS TABLE (
  name text
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_is_mod boolean;
  v_term text;
  v_pattern text;
BEGIN
  v_is_mod := public.get_user_role() IN ('moderator'::public.user_role_enum, 'admin'::public.user_role_enum);
  v_term := COALESCE(public.normalize_farsi_text(search_term), '');
  v_pattern := '%' || public.escape_like_pattern(v_term) || '%';

  RETURN QUERY
  SELECT DISTINCT tr::TEXT AS name
  FROM public.farsi_editions fe, LATERAL unnest(fe.translator_fa) AS tr
  WHERE btrim(tr) <> ''
    AND (v_is_mod OR fe.is_verified = true)
    AND (
      v_term = '' OR
      tr ILIKE v_pattern ESCAPE '\'
    )
  ORDER BY tr
  LIMIT GREATEST(1, LEAST(COALESCE(limit_val, 50), 200));
END;
$function$;

GRANT EXECUTE ON FUNCTION public.search_translators(text, integer) TO anon, authenticated, service_role;

-- 1.4i search_tags
CREATE OR REPLACE FUNCTION public.search_tags (
  search_term text DEFAULT ''::text,
  limit_val integer DEFAULT 50
)
RETURNS TABLE (
  id uuid,
  label_fa text
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_term text;
  v_pattern text;
BEGIN
  v_term := COALESCE(public.normalize_farsi_text(search_term), '');
  v_pattern := '%' || public.escape_like_pattern(v_term) || '%';

  RETURN QUERY
  SELECT t.id, t.label_fa
  FROM public.taxonomy t
  WHERE (v_term = '' OR t.label_fa ILIKE v_pattern ESCAPE '\')
    AND t.is_approved = true
  ORDER BY t.label_fa
  LIMIT GREATEST(1, LEAST(COALESCE(limit_val, 50), 200));
END;
$function$;

GRANT EXECUTE ON FUNCTION public.search_tags(text, integer) TO anon, authenticated, service_role;

-- 1.4j search_publishers
CREATE OR REPLACE FUNCTION public.search_publishers (
  search_term text DEFAULT ''::text,
  limit_val integer DEFAULT 50
)
RETURNS TABLE (
  name text
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_is_mod boolean;
  v_term text;
  v_pub_key text;
  v_term_pattern text;
  v_pub_key_pattern text;
BEGIN
  v_is_mod := public.get_user_role() IN ('moderator'::public.user_role_enum, 'admin'::public.user_role_enum);
  v_term := COALESCE(public.normalize_farsi_text(search_term), '');
  v_pub_key := COALESCE(public.normalize_publisher_key(search_term), '');
  v_term_pattern := '%' || public.escape_like_pattern(v_term) || '%';
  v_pub_key_pattern := '%' || public.escape_like_pattern(v_pub_key) || '%';

  RETURN QUERY
  WITH raw_pubs AS (
    SELECT
      btrim(fe.publisher) AS pub_raw,
      public.normalize_publisher_key(fe.publisher) AS pub_key
    FROM public.farsi_editions fe
    WHERE fe.publisher IS NOT NULL
      AND btrim(fe.publisher) <> ''
      AND public.normalize_publisher_key(fe.publisher) IS NOT NULL
      AND (v_is_mod OR fe.is_verified = true)
  ),
  grouped AS (
    SELECT
      rp.pub_key,
      (
        SELECT rp2.pub_raw
        FROM raw_pubs rp2
        WHERE rp2.pub_key = rp.pub_key
        GROUP BY rp2.pub_raw
        ORDER BY COUNT(*) DESC, rp2.pub_raw ASC
        LIMIT 1
      ) AS canonical_name,
      COUNT(*) AS ed_cnt
    FROM raw_pubs rp
    GROUP BY rp.pub_key
  )
  SELECT g.canonical_name AS name
  FROM grouped g
  WHERE v_term = ''
     OR COALESCE(public.normalize_farsi_text(g.canonical_name), '') ILIKE v_term_pattern ESCAPE '\'
     OR (v_pub_key <> '' AND g.pub_key ILIKE v_pub_key_pattern ESCAPE '\')
  ORDER BY g.ed_cnt DESC, g.pub_key ASC
  LIMIT GREATEST(1, LEAST(COALESCE(limit_val, 50), 250));
END;
$function$;

GRANT EXECUTE ON FUNCTION public.search_publishers(text, integer) TO anon, authenticated, service_role;

-- ────────────────────────────────────────────────────────────────────────────
-- 1.7 Server-side burst & duplicate rate limiting on pending_submissions & flags
-- ────────────────────────────────────────────────────────────────────────────

CREATE INDEX IF NOT EXISTS idx_pending_submissions_submitted_at
  ON public.pending_submissions USING btree (submitted_at DESC);

CREATE INDEX IF NOT EXISTS idx_flags_created_at
  ON public.flags USING btree (created_at DESC);

CREATE OR REPLACE FUNCTION public.enforce_submission_rate_limit()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_recent_count integer;
  v_dup_exists boolean;
BEGIN
  -- Exempt moderators, admins, and internal service/migration roles
  IF current_user IN ('postgres', 'service_role')
     OR public.get_user_role() IN ('moderator'::public.user_role_enum, 'admin'::public.user_role_enum)
  THEN
    RETURN NEW;
  END IF;

  IF TG_TABLE_NAME = 'pending_submissions' THEN
    -- Cap JSONB payload size to 64 KB to prevent storage exhaustion
    IF pg_column_size(NEW.payload) > 65536 THEN
      RAISE EXCEPTION 'Submission payload exceeds maximum allowed size.'
        USING ERRCODE = 'P0001';
    END IF;

    IF NEW.submitted_by IS NOT NULL THEN
      SELECT COUNT(*) INTO v_recent_count
      FROM public.pending_submissions
      WHERE submitted_by = NEW.submitted_by
        AND submitted_at >= NOW() - INTERVAL '10 minutes';

      IF v_recent_count >= 30 THEN
        RAISE EXCEPTION 'Too many submissions. Please wait a few minutes before trying again.'
          USING ERRCODE = 'P0001';
      END IF;

      SELECT EXISTS (
        SELECT 1
        FROM public.pending_submissions
        WHERE submitted_by = NEW.submitted_by
          AND action_type = NEW.action_type
          AND edition_id IS NOT DISTINCT FROM NEW.edition_id
          AND field_name IS NOT DISTINCT FROM NEW.field_name
          AND payload = NEW.payload
          AND submitted_at >= NOW() - INTERVAL '60 seconds'
      ) INTO v_dup_exists;

      IF v_dup_exists THEN
        RAISE EXCEPTION 'Duplicate submission detected. Please wait before resubmitting.'
          USING ERRCODE = 'P0001';
      END IF;
    ELSE
      -- Anonymous guest burst protection (allows multi-field merge edits up to ~18 fields)
      SELECT COUNT(*) INTO v_recent_count
      FROM public.pending_submissions
      WHERE submitted_by IS NULL
        AND submitted_at >= NOW() - INTERVAL '5 minutes';

      IF v_recent_count >= 40 THEN
        RAISE EXCEPTION 'Too many guest submissions right now. Please wait a moment or sign in.'
          USING ERRCODE = 'P0001';
      END IF;

      SELECT EXISTS (
        SELECT 1
        FROM public.pending_submissions
        WHERE submitted_by IS NULL
          AND action_type = NEW.action_type
          AND edition_id IS NOT DISTINCT FROM NEW.edition_id
          AND field_name IS NOT DISTINCT FROM NEW.field_name
          AND payload = NEW.payload
          AND submitted_at >= NOW() - INTERVAL '60 seconds'
      ) INTO v_dup_exists;

      IF v_dup_exists THEN
        RAISE EXCEPTION 'Duplicate submission detected. Please wait before resubmitting.'
          USING ERRCODE = 'P0001';
      END IF;
    END IF;

  ELSIF TG_TABLE_NAME = 'flags' THEN
    IF NEW.user_id IS NOT NULL THEN
      SELECT COUNT(*) INTO v_recent_count
      FROM public.flags
      WHERE user_id = NEW.user_id
        AND created_at >= NOW() - INTERVAL '10 minutes';

      IF v_recent_count >= 15 THEN
        RAISE EXCEPTION 'Too many reports submitted. Please wait a few minutes before trying again.'
          USING ERRCODE = 'P0001';
      END IF;
    ELSE
      SELECT COUNT(*) INTO v_recent_count
      FROM public.flags
      WHERE user_id IS NULL
        AND created_at >= NOW() - INTERVAL '5 minutes';

      IF v_recent_count >= 20 THEN
        RAISE EXCEPTION 'Too many guest reports right now. Please wait a moment or sign in.'
          USING ERRCODE = 'P0001';
      END IF;

      SELECT EXISTS (
        SELECT 1
        FROM public.flags
        WHERE user_id IS NULL
          AND edition_id = NEW.edition_id
          AND flag_type IS NOT DISTINCT FROM NEW.flag_type
          AND description IS NOT DISTINCT FROM NEW.description
          AND created_at >= NOW() - INTERVAL '60 seconds'
      ) INTO v_dup_exists;

      IF v_dup_exists THEN
        RAISE EXCEPTION 'Duplicate report detected. Please wait before resubmitting.'
          USING ERRCODE = 'P0001';
      END IF;
    END IF;
  END IF;

  RETURN NEW;
END;
$function$;

DROP TRIGGER IF EXISTS trg_pending_submissions_rate_limit ON public.pending_submissions;
CREATE TRIGGER trg_pending_submissions_rate_limit
  BEFORE INSERT ON public.pending_submissions
  FOR EACH ROW
  EXECUTE FUNCTION public.enforce_submission_rate_limit();

DROP TRIGGER IF EXISTS trg_flags_rate_limit ON public.flags;
CREATE TRIGGER trg_flags_rate_limit
  BEFORE INSERT ON public.flags
  FOR EACH ROW
  EXECUTE FUNCTION public.enforce_submission_rate_limit();
