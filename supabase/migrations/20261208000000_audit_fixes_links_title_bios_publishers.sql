-- ============================================================================
-- Migration: 20261208000000_audit_fixes_links_title_bios_publishers.sql
-- 1. Add `title` column to `external_references`
-- 2. Update `approve_pending_submission` (preserve `original_year_calendar` &
--    `external_references.title`, whitelist `original_year_calendar`)
-- 3. Update `search_duplicates` (return `original_year`, `original_year_calendar`,
--    and `external_references.title`)
-- 4. Create `person_profiles` table + RLS for playwright/translator bios
-- 5. Create `publisher_profiles` table + RLS + `get_publishers_directory` &
--    `get_publisher_editions` RPCs
-- 6. Update `get_edition_by_id` & `search_editions` to return `title` in
--    `external_references` JSON
-- ============================================================================

-- 1. external_references.title
ALTER TABLE public.external_references
  ADD COLUMN IF NOT EXISTS title text;

-- 2. person_profiles (short biography & public info for playwrights/translators)
CREATE TABLE IF NOT EXISTS public.person_profiles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  person_name text NOT NULL,
  person_name_norm text NOT NULL,
  role text NOT NULL CHECK (role IN ('playwright', 'translator')),
  bio text,
  birth_year text,
  death_year text,
  nationality text,
  latin_name text,
  wikipedia_url text,
  website_url text,
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_by uuid REFERENCES auth.users(id),
  CONSTRAINT person_profiles_norm_role_unique UNIQUE (person_name_norm, role)
);

ALTER TABLE public.person_profiles ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public read person_profiles" ON public.person_profiles;
CREATE POLICY "Public read person_profiles" ON public.person_profiles
  FOR SELECT TO PUBLIC
  USING (true);

DROP POLICY IF EXISTS "Moderators insert person_profiles" ON public.person_profiles;
CREATE POLICY "Moderators insert person_profiles" ON public.person_profiles
  FOR INSERT TO authenticated
  WITH CHECK (
    public.get_user_role() IN ('moderator'::public.user_role_enum, 'admin'::public.user_role_enum)
  );

DROP POLICY IF EXISTS "Moderators update person_profiles" ON public.person_profiles;
CREATE POLICY "Moderators update person_profiles" ON public.person_profiles
  FOR UPDATE TO authenticated
  USING (
    public.get_user_role() IN ('moderator'::public.user_role_enum, 'admin'::public.user_role_enum)
  )
  WITH CHECK (
    public.get_user_role() IN ('moderator'::public.user_role_enum, 'admin'::public.user_role_enum)
  );

DROP POLICY IF EXISTS "Moderators delete person_profiles" ON public.person_profiles;
CREATE POLICY "Moderators delete person_profiles" ON public.person_profiles
  FOR DELETE TO authenticated
  USING (
    public.get_user_role() IN ('moderator'::public.user_role_enum, 'admin'::public.user_role_enum)
  );

-- 3. publisher_profiles
CREATE TABLE IF NOT EXISTS public.publisher_profiles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  publisher_name text NOT NULL,
  publisher_name_norm text NOT NULL UNIQUE,
  description text,
  city text,
  founded_year text,
  website_url text,
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_by uuid REFERENCES auth.users(id)
);

ALTER TABLE public.publisher_profiles ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public read publisher_profiles" ON public.publisher_profiles;
CREATE POLICY "Public read publisher_profiles" ON public.publisher_profiles
  FOR SELECT TO PUBLIC
  USING (true);

DROP POLICY IF EXISTS "Moderators insert publisher_profiles" ON public.publisher_profiles;
CREATE POLICY "Moderators insert publisher_profiles" ON public.publisher_profiles
  FOR INSERT TO authenticated
  WITH CHECK (
    public.get_user_role() IN ('moderator'::public.user_role_enum, 'admin'::public.user_role_enum)
  );

DROP POLICY IF EXISTS "Moderators update publisher_profiles" ON public.publisher_profiles;
CREATE POLICY "Moderators update publisher_profiles" ON public.publisher_profiles
  FOR UPDATE TO authenticated
  USING (
    public.get_user_role() IN ('moderator'::public.user_role_enum, 'admin'::public.user_role_enum)
  )
  WITH CHECK (
    public.get_user_role() IN ('moderator'::public.user_role_enum, 'admin'::public.user_role_enum)
  );

DROP POLICY IF EXISTS "Moderators delete publisher_profiles" ON public.publisher_profiles;
CREATE POLICY "Moderators delete publisher_profiles" ON public.publisher_profiles
  FOR DELETE TO authenticated
  USING (
    public.get_user_role() IN ('moderator'::public.user_role_enum, 'admin'::public.user_role_enum)
  );

-- 4. get_publishers_directory RPC
DROP FUNCTION IF EXISTS public.get_publishers_directory(text, text, integer, integer);

CREATE FUNCTION public.get_publishers_directory (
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
  v_offset integer;
BEGIN
  v_is_mod := public.get_user_role() IN ('moderator'::public.user_role_enum, 'admin'::public.user_role_enum);
  v_norm := normalize_farsi_text(btrim(COALESCE(search_query, '')));
  v_offset := GREATEST(0, (COALESCE(page_num, 1) - 1) * COALESCE(page_size, 60));

  RETURN QUERY
  WITH raw_editions AS (
    SELECT
      btrim(fe.publisher) AS pub_raw,
      normalize_farsi_text(btrim(fe.publisher)) AS pub_norm,
      fe.id AS edition_id,
      fe.book_id,
      fe.publication_year_solar
    FROM farsi_editions fe
    WHERE fe.publisher IS NOT NULL
      AND btrim(fe.publisher) <> ''
      AND (v_is_mod OR fe.is_verified = true)
  ),
  grouped AS (
    SELECT
      re.pub_norm,
      COALESCE(
        pp.publisher_name,
        (SELECT re2.pub_raw FROM raw_editions re2 WHERE re2.pub_norm = re.pub_norm GROUP BY re2.pub_raw ORDER BY COUNT(*) DESC, re2.pub_raw ASC LIMIT 1)
      ) AS canonical_name,
      COUNT(DISTINCT re.edition_id) AS ed_cnt,
      COUNT(DISTINCT re.book_id) FILTER (WHERE re.book_id IS NOT NULL) AS bk_cnt,
      MAX(re.publication_year_solar) AS max_year,
      pp.description,
      pp.city,
      pp.founded_year,
      pp.website_url
    FROM raw_editions re
    LEFT JOIN publisher_profiles pp ON pp.publisher_name_norm = re.pub_norm
    GROUP BY re.pub_norm, pp.publisher_name, pp.description, pp.city, pp.founded_year, pp.website_url
  ),
  filtered AS (
    SELECT *
    FROM grouped g
    WHERE v_norm = '' OR g.pub_norm ILIKE '%' || v_norm || '%' OR normalize_farsi_text(COALESCE(g.city, '')) ILIKE '%' || v_norm || '%'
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
    CASE WHEN sort_by = 'name_asc' THEN f.canonical_name END ASC,
    CASE WHEN sort_by = 'name_desc' THEN f.canonical_name END DESC,
    f.ed_cnt DESC,
    f.canonical_name ASC
  LIMIT COALESCE(page_size, 60)
  OFFSET v_offset;
END;
$function$;

GRANT EXECUTE ON FUNCTION public.get_publishers_directory(text, text, integer, integer)
  TO anon, authenticated, service_role;

-- 5. get_publisher_editions RPC (exact normalized publisher match)
DROP FUNCTION IF EXISTS public.get_publisher_editions(text, integer);

CREATE FUNCTION public.get_publisher_editions (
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
  v_norm text;
BEGIN
  v_is_mod := public.get_user_role() IN ('moderator'::public.user_role_enum, 'admin'::public.user_role_enum);
  v_norm := normalize_farsi_text(btrim(COALESCE(p_publisher, '')));

  IF v_norm = '' THEN
    RETURN;
  END IF;

  RETURN QUERY
  WITH matched AS (
    SELECT e.*
    FROM farsi_editions e
    WHERE e.publisher IS NOT NULL
      AND normalize_farsi_text(btrim(e.publisher)) = v_norm
      AND (v_is_mod OR e.is_verified = true)
  ),
  counted AS (
    SELECT COUNT(*) AS cnt FROM matched
  ),
  limited AS (
    SELECT m.*
    FROM matched m
    ORDER BY m.publication_year_solar DESC NULLS LAST, m.title_fa ASC, m.id ASC
    LIMIT COALESCE(p_limit, 200)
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
    e.position_in_book,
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
      SELECT COUNT(*) FROM farsi_editions fe3
      WHERE fe3.book_id = e.book_id AND (v_is_mod OR fe3.is_verified = true)
    ) ELSE 0::bigint END AS book_play_count,
    w.original_title AS work_original_title,
    w.title_en AS work_title_en,
    w.playwright_fa AS work_playwright_fa,
    COALESCE(w.playwright_latin, '{}'::text[]) AS work_playwright_latin,
    w.source_language AS work_source_language,
    w.alternative_titles AS work_alternative_titles,
    (
      SELECT COUNT(*) FROM farsi_editions fe2
      WHERE fe2.work_id = w.id AND (v_is_mod OR fe2.is_verified = true)
    ) AS work_edition_count,
    (
      SELECT json_agg(json_build_object(
        'taxonomy_id', et.taxonomy_id,
        'taxonomy', json_build_object('id', t.id, 'label_fa', t.label_fa)
      ))
      FROM edition_tags et
      INNER JOIN taxonomy t ON t.id = et.taxonomy_id
      WHERE et.farsi_edition_id = e.id
    ) AS edition_tags,
    (
      SELECT json_agg(json_build_object(
        'id', er.id,
        'url', er.url,
        'ref_type', er.ref_type,
        'title', er.title
      ))
      FROM external_references er
      WHERE er.farsi_edition_id = e.id
    ) AS external_references,
    (SELECT cnt FROM counted) AS total_count
  FROM limited e
  INNER JOIN works w ON w.id = e.work_id
  LEFT JOIN books b ON b.id = e.book_id;
END;
$function$;

GRANT EXECUTE ON FUNCTION public.get_publisher_editions(text, integer)
  TO anon, authenticated, service_role;

-- 6. Update approve_pending_submission (preserve original_year_calendar & external_references.title)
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
BEGIN
  v_user_id := auth.uid();
  IF v_user_id IS NULL THEN
    RETURN json_build_object('success', false, 'error', 'Authentication required');
  END IF;

  v_caller_role := get_user_role();
  IF v_caller_role NOT IN ('moderator', 'admin') THEN
    RETURN json_build_object('success', false, 'error', 'Insufficient permissions');
  END IF;

  SELECT * INTO v_submission FROM pending_submissions WHERE id = submission_id AND status = 'pending';
  IF NOT FOUND THEN
    RETURN json_build_object('success', false, 'error', 'Submission not found or already processed');
  END IF;

  v_payload := v_submission.payload;
  v_action_type := v_submission.action_type::TEXT;
  v_edition_id := v_submission.edition_id;
  v_field_name := v_submission.field_name;
  v_new_value_text := v_payload->>'new_value';

  -- SECURITY: Whitelist of allowed fields for edits
  v_allowed_fields := ARRAY[
    'title_fa', 'translator_fa', 'publication_status', 'publisher',
    'is_in_collection', 'collection_title', 'publication_year_solar',
    'publication_year_gregorian', 'original_year', 'original_year_calendar',
    'isbn', 'page_count',
    'cast_men', 'cast_women', 'cast_nonspecific', 'cast_total',
    'duration_minutes', 'cast_age_groups', 'synopsis',
    'original_title', 'title_en', 'playwright_fa', 'playwright_latin',
    'source_language', 'alternative_titles'
  ];

  IF v_action_type = 'new_submission' THEN
    v_existing_work_id := NULLIF(v_payload->>'existing_work_id', '')::UUID;

    IF v_existing_work_id IS NOT NULL AND EXISTS (SELECT 1 FROM works WHERE id = v_existing_work_id) THEN
      v_work_id := v_existing_work_id;
    ELSE
      INSERT INTO works (original_title, title_en, source_language, playwright_fa, playwright_latin, alternative_titles)
      VALUES (
        v_payload->>'original_title',
        v_payload->>'title_en',
        COALESCE(v_payload->>'source_language', 'fa'),
        COALESCE((SELECT array_agg(x) FROM jsonb_array_elements_text(v_payload->'playwright_fa') AS x), '{}'),
        CASE
          WHEN v_payload ? 'playwright_latin' AND jsonb_typeof(v_payload->'playwright_latin') = 'array'
          THEN COALESCE((SELECT array_agg(x) FROM jsonb_array_elements_text(v_payload->'playwright_latin') AS x), '{}')
          ELSE '{}'::TEXT[]
        END,
        CASE
          WHEN v_payload ? 'alternative_titles' AND jsonb_typeof(v_payload->'alternative_titles') = 'array'
          THEN COALESCE((SELECT array_agg(x) FROM jsonb_array_elements_text(v_payload->'alternative_titles') AS x), '{}')
          ELSE '{}'::TEXT[]
        END
      )
      RETURNING id INTO v_work_id;
    END IF;

    v_cal_val := NULLIF(btrim(COALESCE(v_payload->>'original_year_calendar', '')), '');
    IF v_cal_val IS NOT NULL AND v_cal_val NOT IN ('solar', 'gregorian') THEN
      v_cal_val := NULL;
    END IF;

    INSERT INTO farsi_editions (
      work_id, title_fa, translator_fa, publication_status, publisher,
      is_in_collection, collection_title, publication_year_solar, publication_year_gregorian,
      original_year, original_year_calendar, isbn, page_count, cast_men, cast_women,
      cast_nonspecific, cast_total, duration_minutes, cast_age_groups, synopsis,
      is_verified, submitter_name, submitter_email
    )
    VALUES (
      v_work_id,
      v_payload->>'title_fa',
      COALESCE((SELECT array_agg(x) FROM jsonb_array_elements_text(v_payload->'translator_fa') AS x), '{}'),
      COALESCE(v_payload->>'publication_status', 'published'),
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
        THEN COALESCE((SELECT array_agg(x) FROM jsonb_array_elements_text(v_payload->'cast_age_groups') AS x), '{}')
        ELSE '{}'::TEXT[]
      END,
      v_payload->>'synopsis',
      true,
      v_payload->>'submitter_name',
      v_payload->>'submitter_email'
    )
    RETURNING id INTO v_edition_id;

    IF v_payload ? 'external_references' AND jsonb_typeof(v_payload->'external_references') = 'array' THEN
      FOR v_ref_record IN SELECT * FROM jsonb_to_recordset(v_payload->'external_references') AS x(url text, ref_type text, title text) LOOP
        IF v_ref_record.url IS NOT NULL AND v_ref_record.url != '' AND v_ref_record.url ~ '^https?://' THEN
          INSERT INTO external_references (farsi_edition_id, url, ref_type, title)
          VALUES (
            v_edition_id,
            v_ref_record.url,
            COALESCE(v_ref_record.ref_type, 'other'),
            NULLIF(btrim(COALESCE(v_ref_record.title, '')), '')
          );
        END IF;
      END LOOP;
    END IF;

    IF v_payload ? 'tags' AND jsonb_typeof(v_payload->'tags') = 'array' THEN
      FOR v_tag_label IN SELECT jsonb_array_elements_text(v_payload->'tags') LOOP
        IF v_tag_label IS NOT NULL AND v_tag_label != '' THEN
          SELECT id INTO v_taxonomy_id FROM taxonomy WHERE label_fa = v_tag_label LIMIT 1;
          IF v_taxonomy_id IS NULL THEN
            INSERT INTO taxonomy (label_fa, category, is_approved)
            VALUES (v_tag_label, 'user_tag', false)
            RETURNING id INTO v_taxonomy_id;
          END IF;
          INSERT INTO edition_tags (farsi_edition_id, taxonomy_id)
          VALUES (v_edition_id, v_taxonomy_id)
          ON CONFLICT DO NOTHING;
        END IF;
      END LOOP;
    END IF;

  ELSIF v_action_type IN ('direct_edit', 'edit_suggestion') THEN

    IF v_field_name IS NULL OR NOT (v_field_name = ANY(v_allowed_fields)) THEN
      RETURN json_build_object('success', false, 'error', 'Invalid or unauthorized field name');
    END IF;

    IF v_edition_id IS NULL THEN
      RETURN json_build_object('success', false, 'error', 'Missing edition_id');
    END IF;

    IF v_field_name IN ('original_title', 'title_en', 'playwright_fa', 'playwright_latin', 'source_language', 'alternative_titles') THEN
      SELECT work_id INTO v_work_id FROM farsi_editions WHERE id = v_edition_id;
      IF v_work_id IS NULL THEN
        RETURN json_build_object('success', false, 'error', 'Parent work not found');
      END IF;

      v_sql := format('SELECT %I::TEXT FROM works WHERE id = $1', v_field_name);
      EXECUTE v_sql INTO v_old_value USING v_work_id;

      IF v_field_name IN ('playwright_fa', 'playwright_latin', 'alternative_titles') THEN
        v_sql := format(
          'UPDATE works SET %I = COALESCE((SELECT array_agg(btrim(val)) FROM unnest(regexp_split_to_array(COALESCE($1, ''''), ''[,،]'')) AS val WHERE btrim(val) <> ''''), ''{}''::TEXT[]) WHERE id = $2',
          v_field_name
        );
        EXECUTE v_sql USING v_new_value_text, v_work_id;
      ELSE
        v_sql := format('UPDATE works SET %I = NULLIF(btrim($1), '''') WHERE id = $2', v_field_name);
        EXECUTE v_sql USING v_new_value_text, v_work_id;
      END IF;
    ELSE
      v_sql := format('SELECT %I::TEXT FROM farsi_editions WHERE id = $1', v_field_name);
      EXECUTE v_sql INTO v_old_value USING v_edition_id;

      CASE v_field_name
        WHEN 'page_count', 'cast_men', 'cast_women', 'cast_nonspecific', 'cast_total', 'duration_minutes', 'publication_year_solar', 'publication_year_gregorian', 'original_year' THEN
          v_sql := format('UPDATE farsi_editions SET %I = $1::INTEGER WHERE id = $2', v_field_name);
          EXECUTE v_sql USING NULLIF(v_new_value_text, '')::INTEGER, v_edition_id;
        WHEN 'original_year_calendar' THEN
          v_cal_val := NULLIF(btrim(COALESCE(v_new_value_text, '')), '');
          IF v_cal_val IS NOT NULL AND v_cal_val NOT IN ('solar', 'gregorian') THEN
            RETURN json_build_object('success', false, 'error', 'Invalid calendar value');
          END IF;
          UPDATE farsi_editions SET original_year_calendar = v_cal_val WHERE id = v_edition_id;
        WHEN 'is_in_collection', 'is_verified' THEN
          v_sql := format('UPDATE farsi_editions SET %I = $1::BOOLEAN WHERE id = $2', v_field_name);
          EXECUTE v_sql USING (v_new_value_text)::BOOLEAN, v_edition_id;
        WHEN 'translator_fa', 'cast_age_groups' THEN
          v_sql := format(
            'UPDATE farsi_editions SET %I = COALESCE((SELECT array_agg(btrim(val)) FROM unnest(regexp_split_to_array(COALESCE($1, ''''), ''[,،]'')) AS val WHERE btrim(val) <> ''''), ''{}''::TEXT[]) WHERE id = $2',
            v_field_name
          );
          EXECUTE v_sql USING v_new_value_text, v_edition_id;
        ELSE
          v_sql := format('UPDATE farsi_editions SET %I = $1 WHERE id = $2', v_field_name);
          EXECUTE v_sql USING v_new_value_text, v_edition_id;
      END CASE;
    END IF;

    INSERT INTO edit_history (edition_id, field_name, old_value, new_value, changed_by, submission_id)
    VALUES (v_edition_id, v_field_name, to_jsonb(v_old_value), to_jsonb(v_new_value_text), v_user_id, submission_id);

  ELSIF v_action_type = 'delete_suggestion' THEN
    IF v_edition_id IS NULL THEN RETURN json_build_object('success', false, 'error', 'Missing edition_id'); END IF;
    IF v_caller_role = 'admin' THEN
      DELETE FROM farsi_editions WHERE id = v_edition_id;
      DELETE FROM works WHERE id NOT IN (SELECT DISTINCT work_id FROM farsi_editions);
    ELSE
      UPDATE farsi_editions SET is_verified = false WHERE id = v_edition_id;
    END IF;

  ELSIF v_action_type = 'flag' THEN
    IF v_edition_id IS NULL THEN RETURN json_build_object('success', false, 'error', 'Missing edition_id'); END IF;
    INSERT INTO flags (edition_id, user_id, flag_type, description, field_name, current_value)
    VALUES (v_edition_id, v_submission.submitted_by, COALESCE((v_payload->>'flag_type')::flag_type_enum, 'other'), v_payload->>'description', v_payload->>'field_name', v_payload->'current_value');
    UPDATE farsi_editions SET flag_count = flag_count + 1 WHERE id = v_edition_id;
  END IF;

  UPDATE pending_submissions SET status = 'approved', reviewed_by = v_user_id, reviewed_at = now() WHERE id = submission_id;
  RETURN json_build_object('success', true, 'action_type', v_action_type);
EXCEPTION
  WHEN OTHERS THEN RETURN json_build_object('success', false, 'error', SQLERRM);
END;
$function$;

REVOKE ALL ON FUNCTION public.approve_pending_submission(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.approve_pending_submission(uuid) FROM anon;
GRANT  EXECUTE ON FUNCTION public.approve_pending_submission(uuid) TO authenticated, service_role;

-- 7. Update search_duplicates (return original_year, original_year_calendar, external_references.title)
DROP FUNCTION IF EXISTS public.search_duplicates(text);

CREATE FUNCTION public.search_duplicates (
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
BEGIN
  v_is_mod := public.get_user_role() IN ('moderator'::public.user_role_enum, 'admin'::public.user_role_enum);
  v_trimmed := btrim(COALESCE(title_query, ''));
  v_norm := normalize_farsi_text(v_trimmed);

  IF v_trimmed = '' THEN
    RETURN;
  END IF;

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
      FROM edition_tags et
      INNER JOIN taxonomy t ON t.id = et.taxonomy_id
      WHERE et.farsi_edition_id = fe.id
    ) AS edition_tags,
    (
      SELECT json_agg(json_build_object(
        'id', er.id,
        'url', er.url,
        'ref_type', er.ref_type,
        'title', er.title
      ))
      FROM external_references er
      WHERE er.farsi_edition_id = fe.id
    ) AS external_references,
    fe.created_at AS created_at
  FROM farsi_editions fe
  INNER JOIN works w ON w.id = fe.work_id
  WHERE (v_is_mod OR fe.is_verified = true)
    AND (
      normalize_farsi_text(fe.title_fa) ILIKE '%' || v_norm || '%'
      OR COALESCE(w.original_title, '') ILIKE '%' || v_trimmed || '%'
      OR COALESCE(w.title_en, '') ILIKE '%' || v_trimmed || '%'
      OR EXISTS (
        SELECT 1 FROM unnest(COALESCE(w.alternative_titles, '{}'::text[])) AS alt
        WHERE normalize_farsi_text(alt) ILIKE '%' || v_norm || '%'
           OR alt ILIKE '%' || v_trimmed || '%'
      )
    )
  ORDER BY fe.created_at DESC
  LIMIT 3;
END;
$function$;

GRANT EXECUTE ON FUNCTION public.search_duplicates(text) TO anon, authenticated, service_role;

-- 8. Update get_edition_by_id & search_editions to include external_references.title

DROP FUNCTION IF EXISTS public.get_edition_full(uuid);

CREATE FUNCTION public.get_edition_full (
  p_edition_id uuid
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
  external_references json
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_is_mod boolean;
BEGIN
  v_is_mod := get_user_role() IN ('moderator'::user_role_enum, 'admin'::user_role_enum);

  IF NOT v_is_mod
     AND NOT EXISTS (
       SELECT 1 FROM farsi_editions fe
       WHERE fe.id = p_edition_id AND fe.is_verified = true
     )
  THEN
    RETURN;
  END IF;

  RETURN QUERY
  SELECT
    e.id AS edition_id,
    e.title_fa,
    e.publisher,
    e.publication_status,
    e.publication_year_solar,
    e.publication_year_gregorian,
    COALESCE(e.original_year, w.written_year) AS original_year,
    COALESCE(e.original_year_calendar, w.written_year_calendar) AS original_year_calendar,
    e.page_count,
    e.page_range,
    e.position_in_book,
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
    b.id AS book_id,
    b.title_fa AS book_title_fa,
    b.total_page_count AS book_total_page_count,
    b.is_collection AS book_is_collection,
    CASE
      WHEN b.id IS NOT NULL THEN (
        SELECT COUNT(*) FROM farsi_editions fe_b
        WHERE fe_b.book_id = b.id AND (v_is_mod OR fe_b.is_verified = true)
      )
      ELSE 0
    END AS book_play_count,
    w.id AS work_id,
    w.playwright_fa AS work_playwright_fa,
    COALESCE(w.playwright_latin, '{}'::text[]) AS work_playwright_latin,
    w.original_title AS work_original_title,
    w.title_en AS work_title_en,
    w.source_language AS work_source_language,
    w.alternative_titles AS work_alternative_titles,
    (
      SELECT COUNT(*) FROM farsi_editions fe2
      WHERE fe2.work_id = w.id AND (v_is_mod OR fe2.is_verified = true)
    ) AS work_edition_count,
    (
      SELECT json_agg(json_build_object(
        'taxonomy_id', et.taxonomy_id,
        'taxonomy', json_build_object('id', t.id, 'label_fa', t.label_fa)
      ))
      FROM edition_tags et
      INNER JOIN taxonomy t ON t.id = et.taxonomy_id
      WHERE et.farsi_edition_id = e.id
    ) AS edition_tags,
    (
      SELECT json_agg(json_build_object(
        'id', er.id,
        'url', er.url,
        'ref_type', er.ref_type,
        'title', er.title
      ))
      FROM external_references er
      WHERE er.farsi_edition_id = e.id
    ) AS external_references
  FROM farsi_editions e
  INNER JOIN works w ON w.id = e.work_id
  LEFT JOIN books b ON b.id = e.book_id
  WHERE e.id = p_edition_id;
END;
$function$;

GRANT EXECUTE ON FUNCTION public.get_edition_full(uuid) TO anon, authenticated, service_role;

DROP FUNCTION IF EXISTS public.search_editions(
  text, text, text[], text[], text, integer, integer, text, uuid[],
  integer, integer, boolean, boolean, boolean, boolean, integer, integer,
  integer, integer, integer, integer, integer, integer, boolean, integer, integer, text[], text
);

CREATE FUNCTION public.search_editions (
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
  offset_val INTEGER;
  search_pattern TEXT;
BEGIN
  IF verified_only = false
     AND get_user_role() NOT IN ('moderator'::user_role_enum, 'admin'::user_role_enum)
  THEN
    verified_only := true;
  END IF;

  offset_val := (page_number - 1) * page_size;
  search_pattern := '%' || search_term || '%';

  RETURN QUERY
  WITH filtered_editions AS (
    SELECT DISTINCT e.*
    FROM farsi_editions e
    INNER JOIN works w ON w.id = e.work_id
    LEFT JOIN books b ON b.id = e.book_id

    WHERE (NOT verified_only OR e.is_verified = true)
    AND (NOT has_synopsis OR (e.synopsis IS NOT NULL AND e.synopsis != ''))
    AND (NOT in_collection OR e.is_in_collection = true)
    AND (status = 'all' OR e.publication_status = status)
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

    AND (NOT monologue_only OR (
      e.cast_total = 1
      OR EXISTS (
        SELECT 1
        FROM edition_tags et_m
        INNER JOIN taxonomy t_m ON t_m.id = et_m.taxonomy_id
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

    AND (source_type = 'all' OR
         (source_type = 'fa' AND w.source_language = 'fa') OR
         (source_type = 'translated' AND w.source_language != 'fa'))

    AND (
      search_term = '' OR
      (search_scope = 'title' AND (
        e.title_fa ILIKE search_pattern OR
        w.original_title ILIKE search_pattern OR
        w.title_en ILIKE search_pattern OR
        b.title_fa ILIKE search_pattern OR
        EXISTS (SELECT 1 FROM unnest(w.alternative_titles) AS alt WHERE alt ILIKE search_pattern)
      )) OR
      (search_scope = 'publisher' AND (e.publisher ILIKE search_pattern OR b.publisher ILIKE search_pattern)) OR
      (search_scope = 'synopsis' AND e.synopsis ILIKE search_pattern) OR
      (search_scope = 'author' AND (
        EXISTS (SELECT 1 FROM unnest(w.playwright_fa) AS pw WHERE pw ILIKE search_pattern) OR
        EXISTS (SELECT 1 FROM unnest(COALESCE(w.playwright_latin, '{}'::text[])) AS pl WHERE pl ILIKE search_pattern) OR
        EXISTS (SELECT 1 FROM unnest(COALESCE(w.playwright_aliases, '{}'::text[])) AS pa WHERE pa ILIKE search_pattern)
      )) OR
      (search_scope = 'translator' AND EXISTS (
        SELECT 1 FROM unnest(e.translator_fa) AS tr WHERE tr ILIKE search_pattern
      )) OR
      (search_scope = 'all' AND (
        e.title_fa ILIKE search_pattern OR
        w.original_title ILIKE search_pattern OR
        w.title_en ILIKE search_pattern OR
        b.title_fa ILIKE search_pattern OR
        EXISTS (SELECT 1 FROM unnest(w.alternative_titles) AS alt WHERE alt ILIKE search_pattern) OR
        e.publisher ILIKE search_pattern OR
        e.synopsis ILIKE search_pattern OR
        e.collection_title ILIKE search_pattern OR
        EXISTS (SELECT 1 FROM unnest(w.playwright_fa) AS pw WHERE pw ILIKE search_pattern) OR
        EXISTS (SELECT 1 FROM unnest(COALESCE(w.playwright_latin, '{}'::text[])) AS pl WHERE pl ILIKE search_pattern) OR
        EXISTS (SELECT 1 FROM unnest(COALESCE(w.playwright_aliases, '{}'::text[])) AS pa WHERE pa ILIKE search_pattern) OR
        EXISTS (SELECT 1 FROM unnest(e.translator_fa) AS tr WHERE tr ILIKE search_pattern)
      ))
    )

    AND (array_length(playwrights, 1) IS NULL OR w.playwright_fa && playwrights OR COALESCE(w.playwright_latin, '{}'::text[]) && playwrights OR COALESCE(w.playwright_aliases, '{}'::text[]) && playwrights)
    AND (array_length(translators, 1) IS NULL OR e.translator_fa && translators)
    AND (
      array_length(tags, 1) IS NULL OR
      (
        SELECT COUNT(DISTINCT et.taxonomy_id)
        FROM edition_tags et
        WHERE et.farsi_edition_id = e.id
        AND et.taxonomy_id = ANY(tags)
      ) = array_length(tags, 1)
    )
    AND (NOT has_links OR EXISTS (
      SELECT 1 FROM external_references er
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
    INNER JOIN works w ON w.id = fe.work_id
    LEFT JOIN books b ON b.id = fe.book_id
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
    LIMIT page_size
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
        SELECT COUNT(*) FROM farsi_editions fe_b
        WHERE fe_b.book_id = p.book_id AND (NOT verified_only OR fe_b.is_verified = true)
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
      SELECT COUNT(*) FROM farsi_editions fe2
      WHERE fe2.work_id = p.w_id AND (NOT verified_only OR fe2.is_verified = true)
    ) AS work_edition_count,
    (
      SELECT json_agg(json_build_object(
        'taxonomy_id', et.taxonomy_id,
        'taxonomy', json_build_object('id', t.id, 'label_fa', t.label_fa)
      ))
      FROM edition_tags et
      INNER JOIN taxonomy t ON t.id = et.taxonomy_id
      WHERE et.farsi_edition_id = p.id
    ) AS edition_tags,
    (
      SELECT json_agg(json_build_object(
        'id', er.id,
        'url', er.url,
        'ref_type', er.ref_type,
        'title', er.title
      ))
      FROM external_references er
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

