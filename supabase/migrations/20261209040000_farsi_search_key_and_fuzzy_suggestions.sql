-- ============================================================================
-- Migration: 20261209040000_farsi_search_key_and_fuzzy_suggestions.sql
-- Layer 1: `normalize_farsi_search_key(text)` for orthographic-tolerant exact
--          search (خانه‌ی / خانهٔ / خانۀ / خانه ی / خانه, diacritics, ZWNJ, آ/ا)
-- Layer 2: `pg_trgm` GIN indexes + `suggest_search_terms(...)` RPC for
--          "Did you mean?" fuzzy suggestions on zero-result typo queries.
-- ============================================================================

-- 1. Layer-1 search-key helper (IMMUTABLE, safe for expression indexes)
CREATE OR REPLACE FUNCTION public.normalize_farsi_search_key(input_text text)
RETURNS text
LANGUAGE plpgsql
IMMUTABLE
SET search_path TO 'public'
AS $$
DECLARE
  v text;
BEGIN
  v := public.normalize_farsi_text(input_text);
  IF v IS NULL THEN
    RETURN NULL;
  END IF;

  -- Strip Arabic/Persian diacritics (fatha, kasra, damma, shadda, sukun, hamza above/below, tatweel)
  v := regexp_replace(v, E'[\u064B-\u065F\u0670\u0640]', '', 'g');

  -- Unify orthographic variants: ۀ -> ه, آ/أ/إ/ٱ -> ا, ؤ -> و, ئ -> ی
  v := translate(v, 'ۀآأإٱؤئ', 'هااااوی');

  -- Unify trailing ezafe after silent ه: خانه‌ی / خانه ی -> خانه
  v := regexp_replace(v, 'ه' || chr(8204) || 'ی(?=$|[\s،؛.()«»:\-\/؟!])', 'ه', 'g');
  v := regexp_replace(v, 'ه ی(?=$|[\s،؛.()«»:\-\/؟!])', 'ه', 'g');

  -- Remove ZWNJ so گفت‌وگو / گفتوگو and چرم‌شیر / چرمشیر match seamlessly
  v := replace(v, chr(8204), '');

  -- Normalize Latin case & collapse whitespace
  v := btrim(regexp_replace(lower(v), '\s+', ' ', 'g'));

  RETURN NULLIF(v, '');
END;
$$;

GRANT EXECUTE ON FUNCTION public.normalize_farsi_search_key(text) TO anon, authenticated, service_role;

-- 2. Trigram GIN indexes on normalized search keys for fast fuzzy lookup
CREATE INDEX IF NOT EXISTS idx_farsi_editions_title_search_key_trgm
  ON public.farsi_editions
  USING gin (public.normalize_farsi_search_key(title_fa) public.gin_trgm_ops);

CREATE INDEX IF NOT EXISTS idx_books_title_search_key_trgm
  ON public.books
  USING gin (public.normalize_farsi_search_key(title_fa) public.gin_trgm_ops);

CREATE INDEX IF NOT EXISTS idx_farsi_editions_publisher_search_key_trgm
  ON public.farsi_editions
  USING gin (public.normalize_farsi_search_key(publisher) public.gin_trgm_ops);

-- 3. Layer-2 Fuzzy Suggestion RPC ("آیا منظورتان ... است؟")
CREATE OR REPLACE FUNCTION public.suggest_search_terms (
  search_term text,
  search_scope text DEFAULT 'all'::text,
  max_results integer DEFAULT 5
)
RETURNS TABLE (
  suggestion text,
  category text,
  score real
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_is_mod boolean;
  v_key text;
  v_scope text;
  v_limit integer;
BEGIN
  v_key := COALESCE(public.normalize_farsi_search_key(search_term), '');
  IF char_length(v_key) < 2 THEN
    RETURN;
  END IF;

  v_is_mod := public.get_user_role() IN ('moderator'::public.user_role_enum, 'admin'::public.user_role_enum);
  v_scope := COALESCE(NULLIF(btrim(search_scope), ''), 'all');
  v_limit := GREATEST(1, LEAST(COALESCE(max_results, 5), 10));

  RETURN QUERY
  WITH candidates AS (
    -- Play titles
    SELECT DISTINCT
      fe.title_fa AS label,
      'title'::text AS cat,
      public.normalize_farsi_search_key(fe.title_fa) AS k
    FROM public.farsi_editions fe
    WHERE v_scope IN ('all', 'title')
      AND (v_is_mod OR fe.is_verified = true)
      AND fe.title_fa IS NOT NULL

    UNION ALL

    -- Book / collection titles
    SELECT DISTINCT
      b.title_fa AS label,
      'title'::text AS cat,
      public.normalize_farsi_search_key(b.title_fa) AS k
    FROM public.books b
    INNER JOIN public.farsi_editions fe ON fe.book_id = b.id
    WHERE v_scope IN ('all', 'title')
      AND (v_is_mod OR fe.is_verified = true)
      AND b.title_fa IS NOT NULL

    UNION ALL

    -- Playwrights
    SELECT DISTINCT
      pw AS label,
      'author'::text AS cat,
      public.normalize_farsi_search_key(pw) AS k
    FROM public.works w
    CROSS JOIN LATERAL unnest(COALESCE(w.playwright_fa, '{}'::text[])) AS pw
    WHERE v_scope IN ('all', 'author')
      AND btrim(pw) <> ''
      AND (
        v_is_mod
        OR EXISTS (
          SELECT 1 FROM public.farsi_editions fe
          WHERE fe.work_id = w.id AND fe.is_verified = true
        )
      )

    UNION ALL

    -- Translators
    SELECT DISTINCT
      tr AS label,
      'translator'::text AS cat,
      public.normalize_farsi_search_key(tr) AS k
    FROM public.farsi_editions fe
    CROSS JOIN LATERAL unnest(COALESCE(fe.translator_fa, '{}'::text[])) AS tr
    WHERE v_scope IN ('all', 'translator')
      AND btrim(tr) <> ''
      AND (v_is_mod OR fe.is_verified = true)

    UNION ALL

    -- Publishers
    SELECT DISTINCT
      fe.publisher AS label,
      'publisher'::text AS cat,
      public.normalize_farsi_search_key(fe.publisher) AS k
    FROM public.farsi_editions fe
    WHERE v_scope IN ('all', 'publisher')
      AND fe.publisher IS NOT NULL
      AND btrim(fe.publisher) <> ''
      AND (v_is_mod OR fe.is_verified = true)
  ),
  scored AS (
    SELECT
      c.label,
      c.cat,
      c.k,
      GREATEST(
        public.similarity(c.k, v_key),
        public.word_similarity(v_key, c.k) * 0.95
      )::real AS sim_score
    FROM candidates c
    WHERE c.k IS NOT NULL
      AND c.k <> v_key
      AND (
        public.similarity(c.k, v_key) >= 0.30
        OR public.word_similarity(v_key, c.k) >= 0.45
      )
  ),
  deduped AS (
    SELECT DISTINCT ON (s.k)
      s.label AS suggestion,
      s.cat AS category,
      s.sim_score AS score
    FROM scored s
    ORDER BY s.k, s.sim_score DESC, char_length(s.label) ASC
  )
  SELECT d.suggestion, d.category, d.score
  FROM deduped d
  ORDER BY d.score DESC, char_length(d.suggestion) ASC, d.suggestion ASC
  LIMIT v_limit;
END;
$function$;

GRANT EXECUTE ON FUNCTION public.suggest_search_terms(text, text, integer) TO anon, authenticated, service_role;

-- 4. Upgrade search_editions to use normalize_farsi_search_key in Layer 1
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
  v_page := GREATEST(1, COALESCE(page_number, 1));
  v_size := GREATEST(1, COALESCE(page_size, 20));
  offset_val := (v_page - 1) * v_size;
  search_pattern := '%' || v_term || '%';
  key_pattern := '%' || v_key || '%';
  pub_key_pattern := '%' || v_pub_key || '%';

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
        e.title_fa ILIKE search_pattern OR
        COALESCE(public.normalize_farsi_search_key(e.title_fa), '') ILIKE key_pattern OR
        w.original_title ILIKE search_pattern OR
        COALESCE(public.normalize_farsi_search_key(w.original_title), '') ILIKE key_pattern OR
        w.title_en ILIKE search_pattern OR
        b.title_fa ILIKE search_pattern OR
        COALESCE(public.normalize_farsi_search_key(b.title_fa), '') ILIKE key_pattern OR
        EXISTS (
          SELECT 1 FROM unnest(w.alternative_titles) AS alt
          WHERE alt ILIKE search_pattern
             OR COALESCE(public.normalize_farsi_search_key(alt), '') ILIKE key_pattern
        )
      )) OR
      (v_scope = 'publisher' AND (
        e.publisher ILIKE search_pattern OR
        b.publisher ILIKE search_pattern OR
        COALESCE(public.normalize_farsi_search_key(e.publisher), '') ILIKE key_pattern OR
        (v_pub_key <> '' AND (
          COALESCE(public.normalize_publisher_key(e.publisher), '') ILIKE pub_key_pattern OR
          COALESCE(public.normalize_publisher_key(b.publisher), '') ILIKE pub_key_pattern
        ))
      )) OR
      (v_scope = 'synopsis' AND (
        COALESCE(public.normalize_farsi_text(e.synopsis), '') ILIKE search_pattern OR
        COALESCE(public.normalize_farsi_search_key(e.synopsis), '') ILIKE key_pattern
      )) OR
      (v_scope = 'author' AND (
        EXISTS (
          SELECT 1 FROM unnest(w.playwright_fa) AS pw
          WHERE pw ILIKE search_pattern
             OR COALESCE(public.normalize_farsi_search_key(pw), '') ILIKE key_pattern
        ) OR
        EXISTS (SELECT 1 FROM unnest(COALESCE(w.playwright_latin, '{}'::text[])) AS pl WHERE pl ILIKE search_pattern) OR
        EXISTS (
          SELECT 1 FROM unnest(COALESCE(w.playwright_aliases, '{}'::text[])) AS pa
          WHERE pa ILIKE search_pattern
             OR COALESCE(public.normalize_farsi_search_key(pa), '') ILIKE key_pattern
        )
      )) OR
      (v_scope = 'translator' AND EXISTS (
        SELECT 1 FROM unnest(e.translator_fa) AS tr
        WHERE tr ILIKE search_pattern
           OR COALESCE(public.normalize_farsi_search_key(tr), '') ILIKE key_pattern
      )) OR
      (v_scope = 'all' AND (
        e.title_fa ILIKE search_pattern OR
        COALESCE(public.normalize_farsi_search_key(e.title_fa), '') ILIKE key_pattern OR
        w.original_title ILIKE search_pattern OR
        COALESCE(public.normalize_farsi_search_key(w.original_title), '') ILIKE key_pattern OR
        w.title_en ILIKE search_pattern OR
        b.title_fa ILIKE search_pattern OR
        COALESCE(public.normalize_farsi_search_key(b.title_fa), '') ILIKE key_pattern OR
        EXISTS (
          SELECT 1 FROM unnest(w.alternative_titles) AS alt
          WHERE alt ILIKE search_pattern
             OR COALESCE(public.normalize_farsi_search_key(alt), '') ILIKE key_pattern
        ) OR
        e.publisher ILIKE search_pattern OR
        COALESCE(public.normalize_farsi_search_key(e.publisher), '') ILIKE key_pattern OR
        (v_pub_key <> '' AND COALESCE(public.normalize_publisher_key(e.publisher), '') ILIKE pub_key_pattern) OR
        COALESCE(public.normalize_farsi_text(e.synopsis), '') ILIKE search_pattern OR
        COALESCE(public.normalize_farsi_search_key(e.synopsis), '') ILIKE key_pattern OR
        e.collection_title ILIKE search_pattern OR
        COALESCE(public.normalize_farsi_search_key(e.collection_title), '') ILIKE key_pattern OR
        EXISTS (
          SELECT 1 FROM unnest(w.playwright_fa) AS pw
          WHERE pw ILIKE search_pattern
             OR COALESCE(public.normalize_farsi_search_key(pw), '') ILIKE key_pattern
        ) OR
        EXISTS (SELECT 1 FROM unnest(COALESCE(w.playwright_latin, '{}'::text[])) AS pl WHERE pl ILIKE search_pattern) OR
        EXISTS (
          SELECT 1 FROM unnest(COALESCE(w.playwright_aliases, '{}'::text[])) AS pa
          WHERE pa ILIKE search_pattern
             OR COALESCE(public.normalize_farsi_search_key(pa), '') ILIKE key_pattern
        ) OR
        EXISTS (
          SELECT 1 FROM unnest(e.translator_fa) AS tr
          WHERE tr ILIKE search_pattern
             OR COALESCE(public.normalize_farsi_search_key(tr), '') ILIKE key_pattern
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

-- 5. Upgrade search_books to use normalize_farsi_search_key in Layer 1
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
  v_page := GREATEST(1, COALESCE(page_number, 1));
  v_size := GREATEST(1, COALESCE(page_size, 20));
  offset_val := (v_page - 1) * v_size;
  search_pattern := '%' || v_term || '%';
  key_pattern := '%' || v_key || '%';
  pub_key_pattern := '%' || v_pub_key || '%';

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
          b.title_fa ILIKE search_pattern OR
          COALESCE(public.normalize_farsi_search_key(b.title_fa), '') ILIKE key_pattern OR
          e.title_fa ILIKE search_pattern OR
          COALESCE(public.normalize_farsi_search_key(e.title_fa), '') ILIKE key_pattern OR
          w.original_title ILIKE search_pattern OR
          COALESCE(public.normalize_farsi_search_key(w.original_title), '') ILIKE key_pattern OR
          w.title_en ILIKE search_pattern
        )) OR
        (v_scope = 'publisher' AND (
          b.publisher ILIKE search_pattern OR
          COALESCE(public.normalize_farsi_search_key(b.publisher), '') ILIKE key_pattern OR
          (v_pub_key <> '' AND COALESCE(public.normalize_publisher_key(b.publisher), '') ILIKE pub_key_pattern)
        )) OR
        (v_scope = 'author' AND (
          EXISTS (
            SELECT 1 FROM unnest(w.playwright_fa) AS pw
            WHERE pw ILIKE search_pattern
               OR COALESCE(public.normalize_farsi_search_key(pw), '') ILIKE key_pattern
          ) OR
          EXISTS (SELECT 1 FROM unnest(COALESCE(w.playwright_latin, '{}'::text[])) AS pl WHERE pl ILIKE search_pattern) OR
          EXISTS (
            SELECT 1 FROM unnest(COALESCE(w.playwright_aliases, '{}'::text[])) AS pa
            WHERE pa ILIKE search_pattern
               OR COALESCE(public.normalize_farsi_search_key(pa), '') ILIKE key_pattern
          )
        )) OR
        (v_scope = 'translator' AND EXISTS (
          SELECT 1 FROM unnest(e.translator_fa) AS tr
          WHERE tr ILIKE search_pattern
             OR COALESCE(public.normalize_farsi_search_key(tr), '') ILIKE key_pattern
        )) OR
        (v_scope = 'synopsis' AND (
          COALESCE(public.normalize_farsi_text(e.synopsis), '') ILIKE search_pattern OR
          COALESCE(public.normalize_farsi_search_key(e.synopsis), '') ILIKE key_pattern
        )) OR
        (v_scope = 'all' AND (
          b.title_fa ILIKE search_pattern OR
          COALESCE(public.normalize_farsi_search_key(b.title_fa), '') ILIKE key_pattern OR
          b.publisher ILIKE search_pattern OR
          COALESCE(public.normalize_farsi_search_key(b.publisher), '') ILIKE key_pattern OR
          (v_pub_key <> '' AND COALESCE(public.normalize_publisher_key(b.publisher), '') ILIKE pub_key_pattern) OR
          b.isbn ILIKE search_pattern OR
          e.title_fa ILIKE search_pattern OR
          COALESCE(public.normalize_farsi_search_key(e.title_fa), '') ILIKE key_pattern OR
          w.original_title ILIKE search_pattern OR
          COALESCE(public.normalize_farsi_search_key(w.original_title), '') ILIKE key_pattern OR
          w.title_en ILIKE search_pattern OR
          EXISTS (
            SELECT 1 FROM unnest(w.playwright_fa) AS pw
            WHERE pw ILIKE search_pattern
               OR COALESCE(public.normalize_farsi_search_key(pw), '') ILIKE key_pattern
          ) OR
          EXISTS (SELECT 1 FROM unnest(COALESCE(w.playwright_latin, '{}'::text[])) AS pl WHERE pl ILIKE search_pattern) OR
          EXISTS (
            SELECT 1 FROM unnest(COALESCE(w.playwright_aliases, '{}'::text[])) AS pa
            WHERE pa ILIKE search_pattern
               OR COALESCE(public.normalize_farsi_search_key(pa), '') ILIKE key_pattern
          ) OR
          EXISTS (
            SELECT 1 FROM unnest(e.translator_fa) AS tr
            WHERE tr ILIKE search_pattern
               OR COALESCE(public.normalize_farsi_search_key(tr), '') ILIKE key_pattern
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

-- 6. Upgrade list_people_directory & search_duplicates with normalize_farsi_search_key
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
  v_pattern := '%' || v_term || '%';
  v_key_pattern := '%' || v_key || '%';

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
        OR btrim(tr) ILIKE v_pattern
        OR COALESCE(public.normalize_farsi_search_key(tr), '') ILIKE v_key_pattern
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
        OR btrim(pw.name) ILIKE v_pattern
        OR COALESCE(public.normalize_farsi_search_key(pw.name), '') ILIKE v_key_pattern
        OR EXISTS (
          SELECT 1
          FROM unnest(COALESCE(w.playwright_latin, '{}'::text[])) AS pl_s
          WHERE btrim(pl_s) ILIKE v_pattern
        )
        OR EXISTS (
          SELECT 1
          FROM unnest(COALESCE(w.playwright_aliases, '{}'::text[])) AS pa_s
          WHERE btrim(pa_s) ILIKE v_pattern
             OR COALESCE(public.normalize_farsi_search_key(pa_s), '') ILIKE v_key_pattern
        )
      )
    GROUP BY btrim(pw.name)
    ORDER BY edition_count DESC, person_name ASC
    LIMIT GREATEST(1, LEAST(COALESCE(p_limit, 200), 500));
  END IF;
END;
$function$;

GRANT EXECUTE ON FUNCTION public.list_people_directory(text, text, integer) TO anon, authenticated, service_role;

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
BEGIN
  v_is_mod := public.get_user_role() IN ('moderator'::public.user_role_enum, 'admin'::public.user_role_enum);
  v_norm := COALESCE(public.normalize_farsi_text(title_query), '');
  v_key := COALESCE(public.normalize_farsi_search_key(title_query), '');
  v_trimmed := btrim(COALESCE(title_query, ''));

  IF v_norm = '' THEN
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
      COALESCE(public.normalize_farsi_text(fe.title_fa), '') ILIKE '%' || v_norm || '%'
      OR (v_key <> '' AND COALESCE(public.normalize_farsi_search_key(fe.title_fa), '') ILIKE '%' || v_key || '%')
      OR COALESCE(w.original_title, '') ILIKE '%' || v_norm || '%'
      OR (v_key <> '' AND COALESCE(public.normalize_farsi_search_key(w.original_title), '') ILIKE '%' || v_key || '%')
      OR COALESCE(w.title_en, '') ILIKE '%' || v_trimmed || '%'
      OR EXISTS (
        SELECT 1 FROM unnest(COALESCE(w.alternative_titles, '{}'::text[])) AS alt
        WHERE COALESCE(public.normalize_farsi_text(alt), '') ILIKE '%' || v_norm || '%'
           OR (v_key <> '' AND COALESCE(public.normalize_farsi_search_key(alt), '') ILIKE '%' || v_key || '%')
           OR alt ILIKE '%' || v_trimmed || '%'
      )
    )
  ORDER BY fe.created_at DESC
  LIMIT 3;
END;
$function$;

GRANT EXECUTE ON FUNCTION public.search_duplicates(text) TO anon, authenticated, service_role;
