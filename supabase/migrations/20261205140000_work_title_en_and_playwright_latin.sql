-- ══════════════════════════════════════════════════════════════════
-- Work Multilingual Identity & Normalization Upgrade:
--   1. Add works.title_en (English / commonly known title) and
--      works.playwright_latin (Latin-script playwright names) + indexes.
--   2. Enhance normalize_farsi_text() and triggers for whitespace & ZWNJ.
--   3. Update get_edition_full, search_editions, search_duplicates,
--      search_editions_for_linking, list_people_directory, and
--      approve_pending_submission for title_en & playwright_latin.
-- ══════════════════════════════════════════════════════════════════

ALTER TABLE public.works
  ADD COLUMN IF NOT EXISTS title_en text,
  ADD COLUMN IF NOT EXISTS playwright_latin text[] DEFAULT '{}'::text[];

CREATE INDEX IF NOT EXISTS idx_works_title_en
  ON public.works USING btree (title_en);

CREATE INDEX IF NOT EXISTS idx_works_playwright_latin
  ON public.works USING gin (playwright_latin);

-- ──────────────────────────────────────────────────────────────────
-- 1. Normalization helper & table triggers
-- ──────────────────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.normalize_farsi_text("input_text" "text") RETURNS "text"
    LANGUAGE "sql" IMMUTABLE
    SET "search_path" TO 'public'
    AS $$
  SELECT NULLIF(
    btrim(
      regexp_replace(
        regexp_replace(
          regexp_replace(
            translate(
              translate(
                translate(
                  translate(
                    COALESCE(input_text, ''),
                    'ي', 'ی'
                  ),
                  'ك', 'ک'
                ),
                'ة', 'ه'
              ),
              'ى', 'ی'
            ),
            chr(8204) || '{2,}', chr(8204), 'g'
          ),
          '(\s+' || chr(8204) || '|' || chr(8204) || '\s+)', ' ', 'g'
        ),
        ' {2,}', ' ', 'g'
      ),
      chr(8204) || E' \t\r\n'
    ),
    ''
  );
$$;

CREATE OR REPLACE FUNCTION public.trg_normalize_works() RETURNS "trigger"
    LANGUAGE "plpgsql"
    SET "search_path" TO 'public'
    AS $$
BEGIN
  IF NEW.original_title IS NOT NULL THEN
    NEW.original_title := NULLIF(btrim(regexp_replace(normalize_farsi_text(NEW.original_title), ' {2,}', ' ', 'g')), '');
  END IF;
  IF NEW.title_en IS NOT NULL THEN
    NEW.title_en := NULLIF(btrim(regexp_replace(NEW.title_en, ' {2,}', ' ', 'g')), '');
  END IF;
  IF NEW.playwright_fa IS NOT NULL THEN
    NEW.playwright_fa := COALESCE(
      (SELECT array_agg(v) FROM (
        SELECT normalize_farsi_text(x) AS v FROM unnest(NEW.playwright_fa) AS x
      ) s WHERE v IS NOT NULL AND v <> ''),
      '{}'::text[]
    );
  END IF;
  IF NEW.playwright_latin IS NOT NULL THEN
    NEW.playwright_latin := COALESCE(
      (SELECT array_agg(v) FROM (
        SELECT NULLIF(btrim(regexp_replace(x, ' {2,}', ' ', 'g')), '') AS v
        FROM unnest(NEW.playwright_latin) AS x
      ) s WHERE v IS NOT NULL),
      '{}'::text[]
    );
  END IF;
  IF NEW.alternative_titles IS NOT NULL THEN
    NEW.alternative_titles := COALESCE(
      (SELECT array_agg(v) FROM (
        SELECT normalize_farsi_text(x) AS v FROM unnest(NEW.alternative_titles) AS x
      ) s WHERE v IS NOT NULL AND v <> ''),
      '{}'::text[]
    );
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.trg_normalize_farsi_editions() RETURNS "trigger"
    LANGUAGE "plpgsql"
    SET "search_path" TO 'public'
    AS $$
BEGIN
  NEW.title_fa := COALESCE(normalize_farsi_text(NEW.title_fa), btrim(NEW.title_fa));
  NEW.publisher := normalize_farsi_text(NEW.publisher);
  NEW.collection_title := normalize_farsi_text(NEW.collection_title);
  IF NEW.translator_fa IS NOT NULL THEN
    NEW.translator_fa := COALESCE(
      (SELECT array_agg(v) FROM (
        SELECT normalize_farsi_text(x) AS v FROM unnest(NEW.translator_fa) AS x
      ) s WHERE v IS NOT NULL AND v <> ''),
      '{}'::text[]
    );
  END IF;
  RETURN NEW;
END;
$$;

-- ──────────────────────────────────────────────────────────────────
-- 2. get_edition_full (add work_title_en & work_playwright_latin)
-- ──────────────────────────────────────────────────────────────────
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
  is_verified boolean,
  flag_count integer,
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
BEGIN
  IF get_user_role() NOT IN ('moderator'::user_role_enum, 'admin'::user_role_enum)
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
    e.original_year,
    e.page_count,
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
    w.id AS work_id,
    w.playwright_fa AS work_playwright_fa,
    COALESCE(w.playwright_latin, '{}'::text[]) AS work_playwright_latin,
    w.original_title AS work_original_title,
    w.title_en AS work_title_en,
    w.source_language AS work_source_language,
    w.alternative_titles AS work_alternative_titles,
    (SELECT COUNT(*) FROM farsi_editions fe2 WHERE fe2.work_id = w.id) AS work_edition_count,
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
        'ref_type', er.ref_type
      ))
      FROM external_references er
      WHERE er.farsi_edition_id = e.id
    ) AS external_references
  FROM farsi_editions e
  INNER JOIN works w ON w.id = e.work_id
  WHERE e.id = p_edition_id;
END;
$function$;

GRANT EXECUTE ON FUNCTION public.get_edition_full(uuid) TO anon, authenticated, service_role;

-- ──────────────────────────────────────────────────────────────────
-- 3. search_editions (return & search title_en, original_title, playwright_latin)
-- ──────────────────────────────────────────────────────────────────
DROP FUNCTION IF EXISTS public.search_editions(
  text, text, text[], text[], text, integer, integer, text, uuid[],
  integer, integer, boolean, boolean, boolean, boolean, integer, integer,
  integer, integer, integer, integer, integer, integer, boolean, integer, integer, text[]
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
  age_groups text[] DEFAULT '{}'::text[]
)
RETURNS TABLE (
  edition_id uuid,
  title_fa text,
  publisher text,
  publication_status text,
  publication_year_solar integer,
  publication_year_gregorian integer,
  original_year integer,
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
  is_verified boolean,
  flag_count integer,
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
        EXISTS (SELECT 1 FROM unnest(w.alternative_titles) AS alt WHERE alt ILIKE search_pattern)
      )) OR
      (search_scope = 'publisher' AND e.publisher ILIKE search_pattern) OR
      (search_scope = 'synopsis' AND e.synopsis ILIKE search_pattern) OR
      (search_scope = 'author' AND (
        EXISTS (SELECT 1 FROM unnest(w.playwright_fa) AS pw WHERE pw ILIKE search_pattern) OR
        EXISTS (SELECT 1 FROM unnest(COALESCE(w.playwright_latin, '{}'::text[])) AS pl WHERE pl ILIKE search_pattern)
      )) OR
      (search_scope = 'translator' AND EXISTS (
        SELECT 1 FROM unnest(e.translator_fa) AS tr WHERE tr ILIKE search_pattern
      )) OR
      (search_scope = 'all' AND (
        e.title_fa ILIKE search_pattern OR
        w.original_title ILIKE search_pattern OR
        w.title_en ILIKE search_pattern OR
        EXISTS (SELECT 1 FROM unnest(w.alternative_titles) AS alt WHERE alt ILIKE search_pattern) OR
        e.publisher ILIKE search_pattern OR
        e.synopsis ILIKE search_pattern OR
        e.collection_title ILIKE search_pattern OR
        EXISTS (SELECT 1 FROM unnest(w.playwright_fa) AS pw WHERE pw ILIKE search_pattern) OR
        EXISTS (SELECT 1 FROM unnest(COALESCE(w.playwright_latin, '{}'::text[])) AS pl WHERE pl ILIKE search_pattern) OR
        EXISTS (SELECT 1 FROM unnest(e.translator_fa) AS tr WHERE tr ILIKE search_pattern)
      ))
    )

    AND (array_length(playwrights, 1) IS NULL OR w.playwright_fa && playwrights OR COALESCE(w.playwright_latin, '{}'::text[]) && playwrights)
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
    SELECT fe.*, w.id AS w_id, w.playwright_fa AS w_playwright_fa,
           COALESCE(w.playwright_latin, '{}'::text[]) AS w_playwright_latin,
           w.original_title AS w_original_title, w.title_en AS w_title_en,
           w.source_language AS w_source_language, w.alternative_titles AS w_alternative_titles,
           (
             SELECT COUNT(*)
             FROM farsi_editions fe2
             WHERE fe2.work_id = w.id
               AND (NOT verified_only OR fe2.is_verified = true)
           ) AS w_edition_count
    FROM filtered_editions fe
    INNER JOIN works w ON w.id = fe.work_id
    ORDER BY fe.created_at DESC
    LIMIT page_size OFFSET offset_val
  )

  SELECT
    p.id AS edition_id,
    p.title_fa,
    p.publisher,
    p.publication_status,
    p.publication_year_solar,
    p.publication_year_gregorian,
    p.original_year,
    p.page_count,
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
    p.w_id AS work_id,
    p.w_playwright_fa,
    p.w_playwright_latin,
    p.w_original_title,
    p.w_title_en,
    p.w_source_language,
    p.w_alternative_titles,
    p.w_edition_count,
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
        'ref_type', er.ref_type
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
  integer, integer, integer, integer, integer, integer, boolean, integer, integer, text[]
) TO anon, authenticated, service_role;

-- ──────────────────────────────────────────────────────────────────
-- 4. search_editions_for_linking & search_duplicates
-- ──────────────────────────────────────────────────────────────────
DROP FUNCTION IF EXISTS public.search_editions_for_linking(text);

CREATE FUNCTION public.search_editions_for_linking (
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
BEGIN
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
  FROM farsi_editions fe
  INNER JOIN works w ON w.id = fe.work_id
  WHERE
    fe.title_fa ILIKE '%' || search_term || '%'
    OR w.original_title ILIKE '%' || search_term || '%'
    OR w.title_en ILIKE '%' || search_term || '%'
    OR EXISTS (
      SELECT 1 FROM unnest(w.alternative_titles) AS alt
      WHERE alt ILIKE '%' || search_term || '%'
    )
    OR EXISTS (
      SELECT 1 FROM unnest(w.playwright_fa) AS pw
      WHERE pw ILIKE '%' || search_term || '%'
    )
    OR EXISTS (
      SELECT 1 FROM unnest(COALESCE(w.playwright_latin, '{}'::text[])) AS pl
      WHERE pl ILIKE '%' || search_term || '%'
    )
  ORDER BY fe.title_fa
  LIMIT 8;
END;
$function$;

REVOKE ALL ON FUNCTION public.search_editions_for_linking(text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.search_editions_for_linking(text) FROM anon;
GRANT EXECUTE ON FUNCTION public.search_editions_for_linking(text) TO authenticated, service_role;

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
  page_count integer,
  isbn text,
  synopsis text,
  cast_men integer,
  cast_women integer,
  cast_nonspecific integer,
  cast_total integer,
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
BEGIN
  RETURN QUERY
  SELECT
    fe.id,
    fe.title_fa,
    fe.publisher,
    fe.publication_status,
    fe.publication_year_solar,
    fe.publication_year_gregorian,
    fe.original_year,
    fe.page_count,
    fe.isbn,
    fe.synopsis,
    fe.cast_men,
    fe.cast_women,
    fe.cast_nonspecific,
    fe.cast_total,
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
        'ref_type', er.ref_type
      ))
      FROM external_references er
      WHERE er.farsi_edition_id = fe.id
    ) AS external_references,
    fe.created_at AS created_at
  FROM farsi_editions fe
  INNER JOIN works w ON w.id = fe.work_id
  WHERE
    normalize_farsi_text(fe.title_fa) ILIKE '%' || normalize_farsi_text(title_query) || '%'
    OR w.original_title ILIKE '%' || title_query || '%'
    OR w.title_en ILIKE '%' || title_query || '%'
    OR EXISTS (
      SELECT 1 FROM unnest(w.alternative_titles) AS alt
      WHERE normalize_farsi_text(alt) ILIKE '%' || normalize_farsi_text(title_query) || '%'
    )
  ORDER BY fe.created_at DESC
  LIMIT 3;
END;
$function$;

REVOKE ALL ON FUNCTION public.search_duplicates(text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.search_duplicates(text) FROM anon;
GRANT EXECUTE ON FUNCTION public.search_duplicates(text) TO authenticated, service_role;

-- ──────────────────────────────────────────────────────────────────
-- 5. list_people_directory (return latin_names & search playwright_latin)
-- ──────────────────────────────────────────────────────────────────
DROP FUNCTION IF EXISTS public.list_people_directory(text, text, integer);

CREATE FUNCTION public.list_people_directory (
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
  v_pattern text;
BEGIN
  v_verified_only := get_user_role() NOT IN ('moderator'::user_role_enum, 'admin'::user_role_enum);
  v_pattern := '%' || btrim(COALESCE(p_search, '')) || '%';

  IF p_role = 'translator' THEN
    RETURN QUERY
    SELECT
      btrim(tr) AS person_name,
      '{}'::text[] AS latin_names,
      COUNT(DISTINCT e.work_id) AS work_count,
      COUNT(DISTINCT e.id) AS edition_count
    FROM farsi_editions e
    CROSS JOIN LATERAL unnest(COALESCE(e.translator_fa, '{}'::text[])) AS tr
    WHERE btrim(tr) <> ''
      AND (NOT v_verified_only OR e.is_verified = true)
      AND (btrim(COALESCE(p_search, '')) = '' OR btrim(tr) ILIKE v_pattern)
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
    FROM works w
    INNER JOIN farsi_editions e ON e.work_id = w.id
    CROSS JOIN LATERAL unnest(COALESCE(w.playwright_fa, '{}'::text[])) WITH ORDINALITY AS pw(name, ord)
    LEFT JOIN LATERAL unnest(COALESCE(w.playwright_latin, '{}'::text[])) WITH ORDINALITY AS pl(name, ord)
      ON pl.ord = pw.ord OR array_length(w.playwright_fa, 1) = 1
    WHERE btrim(pw.name) <> ''
      AND (NOT v_verified_only OR e.is_verified = true)
      AND (
        btrim(COALESCE(p_search, '')) = ''
        OR btrim(pw.name) ILIKE v_pattern
        OR EXISTS (
          SELECT 1
          FROM unnest(COALESCE(w.playwright_latin, '{}'::text[])) AS pl_s
          WHERE btrim(pl_s) ILIKE v_pattern
        )
      )
    GROUP BY btrim(pw.name)
    ORDER BY edition_count DESC, person_name ASC
    LIMIT GREATEST(1, LEAST(COALESCE(p_limit, 200), 500));
  END IF;
END;
$function$;

GRANT EXECUTE ON FUNCTION public.list_people_directory(text, text, integer) TO anon, authenticated, service_role;

-- ──────────────────────────────────────────────────────────────────
-- 6. approve_pending_submission (add title_en & playwright_latin + works edits)
-- ──────────────────────────────────────────────────────────────────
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

  -- 🔒 SECURITY: Whitelist of allowed fields for edits
  v_allowed_fields := ARRAY[
    'title_fa', 'translator_fa', 'publication_status', 'publisher',
    'is_in_collection', 'collection_title', 'publication_year_solar',
    'publication_year_gregorian', 'original_year', 'isbn', 'page_count',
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

    INSERT INTO farsi_editions (
      work_id, title_fa, translator_fa, publication_status, publisher,
      is_in_collection, collection_title, publication_year_solar, publication_year_gregorian,
      original_year, isbn, page_count, cast_men, cast_women, cast_nonspecific, cast_total,
      duration_minutes, cast_age_groups, synopsis, is_verified, submitter_name, submitter_email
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
      FOR v_ref_record IN SELECT * FROM jsonb_to_recordset(v_payload->'external_references') AS x(url text, ref_type text) LOOP
        IF v_ref_record.url IS NOT NULL AND v_ref_record.url != '' AND v_ref_record.url ~ '^https?://' THEN
          INSERT INTO external_references (farsi_edition_id, url, ref_type)
          VALUES (v_edition_id, v_ref_record.url, COALESCE(v_ref_record.ref_type, 'other'));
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
