-- ============================================================================
-- Optimize Shared Search RPC Filtering (Eliminate Per-Row Opaque Function Overhead)
--
-- Root cause addressed:
--   PostgreSQL cannot inline `LANGUAGE sql` functions that carry `SET search_path`,
--   and calling nested non-inlinable row-level helpers (`_search_matches_catalog_text`
--   + `_search_matches_production_text`) inside a cross-table `OR` prevented GIN
--   trigram index usage and executed a nested `productions` query per edition row,
--   causing statement timeouts on unscoped catalog-wide searches.
--
-- Solution:
--   1. Optimize `_search_matches_text` & `_search_matches_text_array` so
--      `normalize_farsi_search_key` runs at most once per value (deriving the
--      compact key via `replace(v_sk, ' ', '')` instead of running all regexes twice)
--      with immediate short-circuiting on empty/matching inputs.
--   2. Introduce one shared set-returning helper:
--        public._search_filter_editions(p_mode text, p_filters jsonb, p_is_mod boolean)
--      that consolidates visibility, work, publisher, translator, year, page-count,
--      cast/duration/age-group, and scoped text filtering in ONE place while:
--        - Taking a zero-text-overhead fast path when `search_term = ''`.
--        - Pre-resolving text matches via index-friendly `UNION` CTEs (scanning
--          `works`, `books`, and `productions` ONCE and allowing PostgreSQL to use
--          all `pg_trgm` GIN expression indexes) before joining `farsi_editions` by PK.
--   3. Delegate `search_editions_json`, `search_books_json`, and
--      `search_productions_json` directly to `_search_filter_editions`.
-- ============================================================================

-- ────────────────────────────────────────────────────────────────────────────
-- 1. Single-Pass Optimized Text & Array Matching Helpers
-- ────────────────────────────────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION public._search_matches_text(
  p_value text,
  p_search_pattern text,
  p_key_pattern text,
  p_compact_key text,
  p_compact_key_pattern text
)
RETURNS boolean
LANGUAGE plpgsql
IMMUTABLE
SET search_path TO 'public'
AS $function$
DECLARE
  v_sk text;
BEGIN
  IF p_value IS NULL OR p_value = '' THEN
    RETURN false;
  END IF;

  IF p_value ILIKE p_search_pattern ESCAPE '\' THEN
    RETURN true;
  END IF;

  v_sk := public.normalize_farsi_search_key(p_value);
  IF v_sk IS NULL OR v_sk = '' THEN
    RETURN false;
  END IF;

  IF p_key_pattern <> '%%' AND v_sk ILIKE p_key_pattern ESCAPE '\' THEN
    RETURN true;
  END IF;

  IF char_length(p_compact_key) >= 3
     AND replace(v_sk, ' ', '') ILIKE p_compact_key_pattern ESCAPE '\' THEN
    RETURN true;
  END IF;

  RETURN false;
END;
$function$;

REVOKE ALL ON FUNCTION public._search_matches_text(text, text, text, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public._search_matches_text(text, text, text, text, text) TO service_role;

CREATE OR REPLACE FUNCTION public._search_matches_text_array(
  p_values text[],
  p_search_pattern text,
  p_key_pattern text,
  p_compact_key text,
  p_compact_key_pattern text
)
RETURNS boolean
LANGUAGE plpgsql
IMMUTABLE
SET search_path TO 'public'
AS $function$
DECLARE
  v_elem text;
  v_sk   text;
  v_use_key boolean;
  v_use_compact boolean;
BEGIN
  IF p_values IS NULL OR cardinality(p_values) = 0 THEN
    RETURN false;
  END IF;

  v_use_key := p_key_pattern <> '%%';
  v_use_compact := char_length(p_compact_key) >= 3;

  FOREACH v_elem IN ARRAY p_values LOOP
    IF v_elem IS NULL OR v_elem = '' THEN
      CONTINUE;
    END IF;
    IF v_elem ILIKE p_search_pattern ESCAPE '\' THEN
      RETURN true;
    END IF;
    v_sk := public.normalize_farsi_search_key(v_elem);
    IF v_sk IS NULL OR v_sk = '' THEN
      CONTINUE;
    END IF;
    IF v_use_key AND v_sk ILIKE p_key_pattern ESCAPE '\' THEN
      RETURN true;
    END IF;
    IF v_use_compact AND replace(v_sk, ' ', '') ILIKE p_compact_key_pattern ESCAPE '\' THEN
      RETURN true;
    END IF;
  END LOOP;

  RETURN false;
END;
$function$;

REVOKE ALL ON FUNCTION public._search_matches_text_array(text[], text, text, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public._search_matches_text_array(text[], text, text, text, text) TO service_role;

-- ────────────────────────────────────────────────────────────────────────────
-- 1b. Pure IMMUTABLE Array-Key Normalizers & Missing Trigram GIN Indexes
--     Granted to anon/authenticated/service_role (just like normalize_farsi_search_key)
--     so PostgreSQL 15 expression-index maintenance during contributor INSERT/UPDATE
--     never fails function EXECUTE checks.
-- ────────────────────────────────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION public.normalize_farsi_array_search_key(p_values text[])
RETURNS text
LANGUAGE plpgsql
IMMUTABLE
SET search_path TO 'public'
AS $function$
DECLARE
  v_elem text;
  v_sk   text;
  v_out  text := '';
BEGIN
  IF p_values IS NULL OR cardinality(p_values) = 0 THEN
    RETURN NULL;
  END IF;
  FOREACH v_elem IN ARRAY p_values LOOP
    v_sk := public.normalize_farsi_search_key(v_elem);
    IF v_sk IS NOT NULL AND v_sk <> '' THEN
      IF v_out <> '' THEN
        v_out := v_out || ' | ';
      END IF;
      v_out := v_out || v_sk;
    END IF;
  END LOOP;
  RETURN NULLIF(v_out, '');
END;
$function$;

GRANT EXECUTE ON FUNCTION public.normalize_farsi_array_search_key(text[]) TO anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.normalize_farsi_array_compact_key(p_values text[])
RETURNS text
LANGUAGE plpgsql
IMMUTABLE
SET search_path TO 'public'
AS $function$
DECLARE
  v_elem text;
  v_ck   text;
  v_out  text := '';
BEGIN
  IF p_values IS NULL OR cardinality(p_values) = 0 THEN
    RETURN NULL;
  END IF;
  FOREACH v_elem IN ARRAY p_values LOOP
    v_ck := public.normalize_farsi_compact_key(v_elem);
    IF v_ck IS NOT NULL AND v_ck <> '' THEN
      IF v_out <> '' THEN
        v_out := v_out || ' | ';
      END IF;
      v_out := v_out || v_ck;
    END IF;
  END LOOP;
  RETURN NULLIF(v_out, '');
END;
$function$;

GRANT EXECUTE ON FUNCTION public.normalize_farsi_array_compact_key(text[]) TO anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.normalize_latin_array_key(p_values text[])
RETURNS text
LANGUAGE plpgsql
IMMUTABLE
SET search_path TO 'public'
AS $function$
DECLARE
  v_elem text;
  v_val  text;
  v_out  text := '';
BEGIN
  IF p_values IS NULL OR cardinality(p_values) = 0 THEN
    RETURN NULL;
  END IF;
  FOREACH v_elem IN ARRAY p_values LOOP
    v_val := btrim(COALESCE(v_elem, ''));
    IF v_val <> '' THEN
      IF v_out <> '' THEN
        v_out := v_out || ' | ';
      END IF;
      v_out := v_out || lower(v_val);
    END IF;
  END LOOP;
  RETURN NULLIF(v_out, '');
END;
$function$;

GRANT EXECUTE ON FUNCTION public.normalize_latin_array_key(text[]) TO anon, authenticated, service_role;

-- Trigram GIN indexes covering remaining unscoped (`search_scope = 'all'`) fields
CREATE INDEX IF NOT EXISTS idx_books_publisher_compact_key_trgm
  ON public.books
  USING gin (public.normalize_farsi_compact_key(publisher) public.gin_trgm_ops)
  WHERE publisher IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_books_isbn_trgm
  ON public.books
  USING gin (isbn public.gin_trgm_ops)
  WHERE isbn IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_farsi_editions_collection_title_compact_key_trgm
  ON public.farsi_editions
  USING gin (public.normalize_farsi_compact_key(collection_title) public.gin_trgm_ops)
  WHERE collection_title IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_farsi_editions_synopsis_search_key_trgm
  ON public.farsi_editions
  USING gin (public.normalize_farsi_search_key(synopsis) public.gin_trgm_ops)
  WHERE synopsis IS NOT NULL AND synopsis <> '';

CREATE INDEX IF NOT EXISTS idx_farsi_editions_synopsis_compact_key_trgm
  ON public.farsi_editions
  USING gin (public.normalize_farsi_compact_key(synopsis) public.gin_trgm_ops)
  WHERE synopsis IS NOT NULL AND synopsis <> '';

CREATE INDEX IF NOT EXISTS idx_farsi_editions_translator_fa_search_key_trgm
  ON public.farsi_editions
  USING gin (public.normalize_farsi_array_search_key(translator_fa) public.gin_trgm_ops)
  WHERE cardinality(translator_fa) > 0;

CREATE INDEX IF NOT EXISTS idx_farsi_editions_translator_fa_compact_key_trgm
  ON public.farsi_editions
  USING gin (public.normalize_farsi_array_compact_key(translator_fa) public.gin_trgm_ops)
  WHERE cardinality(translator_fa) > 0;

CREATE INDEX IF NOT EXISTS idx_farsi_editions_translator_latin_trgm
  ON public.farsi_editions
  USING gin (public.normalize_latin_array_key(translator_latin) public.gin_trgm_ops)
  WHERE cardinality(translator_latin) > 0;

CREATE INDEX IF NOT EXISTS idx_works_playwright_fa_search_key_trgm
  ON public.works
  USING gin (public.normalize_farsi_array_search_key(playwright_fa) public.gin_trgm_ops)
  WHERE cardinality(playwright_fa) > 0;

CREATE INDEX IF NOT EXISTS idx_works_playwright_fa_compact_key_trgm
  ON public.works
  USING gin (public.normalize_farsi_array_compact_key(playwright_fa) public.gin_trgm_ops)
  WHERE cardinality(playwright_fa) > 0;

CREATE INDEX IF NOT EXISTS idx_works_playwright_latin_trgm
  ON public.works
  USING gin (public.normalize_latin_array_key(playwright_latin) public.gin_trgm_ops)
  WHERE cardinality(playwright_latin) > 0;

CREATE INDEX IF NOT EXISTS idx_works_playwright_aliases_search_key_trgm
  ON public.works
  USING gin (public.normalize_farsi_array_search_key(playwright_aliases) public.gin_trgm_ops)
  WHERE cardinality(playwright_aliases) > 0;

CREATE INDEX IF NOT EXISTS idx_works_playwright_aliases_compact_key_trgm
  ON public.works
  USING gin (public.normalize_farsi_array_compact_key(playwright_aliases) public.gin_trgm_ops)
  WHERE cardinality(playwright_aliases) > 0;

CREATE INDEX IF NOT EXISTS idx_works_alternative_titles_search_key_trgm
  ON public.works
  USING gin (public.normalize_farsi_array_search_key(alternative_titles) public.gin_trgm_ops)
  WHERE cardinality(alternative_titles) > 0;

CREATE INDEX IF NOT EXISTS idx_works_alternative_titles_compact_key_trgm
  ON public.works
  USING gin (public.normalize_farsi_array_compact_key(alternative_titles) public.gin_trgm_ops)
  WHERE cardinality(alternative_titles) > 0;

-- ────────────────────────────────────────────────────────────────────────────
-- 2. Shared Set-Returning Edition Filter Helper (Index-Friendly, Zero Row-Wrapper Overhead)
-- ────────────────────────────────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION public._search_filter_editions(
  p_mode text,
  p_filters jsonb DEFAULT '{}'::jsonb,
  p_is_mod boolean DEFAULT false
)
RETURNS TABLE (
  edition_id uuid,
  work_id uuid,
  book_id uuid
)
LANGUAGE plpgsql
STABLE
SET search_path TO 'public'
AS $function$
DECLARE
  v_f                      jsonb := COALESCE(p_filters, '{}'::jsonb);
  v_cf                     record;
  v_city_t                 record;
  v_dir_t                  record;
  v_fest_t                 record;
  v_mode                   text := COALESCE(NULLIF(btrim(p_mode), ''), 'editions');
  v_scope                  text;
  v_verified_only          boolean;
  v_collection_only        boolean;
  v_has_synopsis           boolean;
  v_in_collection          boolean;
  v_has_links              boolean;
  v_multiple_editions_only boolean;
  v_has_productions        boolean;
  v_cast_women_min         integer;
  v_cast_women_max         integer;
  v_cast_men_min           integer;
  v_cast_men_max           integer;
  v_cast_nonspecific_min   integer;
  v_cast_nonspecific_max   integer;
  v_tags                   uuid[];
  v_use_key                boolean;
  v_use_compact            boolean;
  v_use_pub_key            boolean;
  v_has_playwrights        boolean;
  v_has_translators        boolean;
  v_has_publishers         boolean;
  v_has_publisher_keys     boolean;
  v_has_age_groups         boolean;
  v_has_tags               boolean;
BEGIN
  IF v_mode NOT IN ('editions', 'books', 'productions') THEN
    RAISE EXCEPTION 'Invalid search filter mode: %', v_mode;
  END IF;

  SELECT * INTO v_cf FROM public._search_parse_common_filters(v_f);

  v_scope := CASE WHEN v_mode = 'productions' THEN 'all' ELSE v_cf.scope END;
  v_verified_only := v_cf.verified_only;
  IF v_mode = 'books' AND v_verified_only = false AND NOT COALESCE(p_is_mod, false) THEN
    v_verified_only := true;
  END IF;

  v_collection_only := COALESCE((v_f->>'collection_only')::boolean, false);
  v_has_synopsis := COALESCE((v_f->>'has_synopsis')::boolean, false);
  v_in_collection := COALESCE((v_f->>'in_collection')::boolean, false);
  v_has_links := COALESCE((v_f->>'has_links')::boolean, false);
  v_multiple_editions_only := COALESCE((v_f->>'multiple_editions_only')::boolean, false);
  v_has_productions := COALESCE((v_f->>'has_productions')::boolean, false);

  v_cast_women_min := NULLIF(v_f->>'cast_women_min', '')::integer;
  v_cast_women_max := NULLIF(v_f->>'cast_women_max', '')::integer;
  v_cast_men_min := NULLIF(v_f->>'cast_men_min', '')::integer;
  v_cast_men_max := NULLIF(v_f->>'cast_men_max', '')::integer;
  v_cast_nonspecific_min := NULLIF(v_f->>'cast_nonspecific_min', '')::integer;
  v_cast_nonspecific_max := NULLIF(v_f->>'cast_nonspecific_max', '')::integer;
  v_tags := public._search_jsonb_uuid_array(v_f, 'tags');

  IF v_mode = 'productions' THEN
    SELECT * INTO v_city_t FROM public._search_parse_term(COALESCE(v_f->>'city_filter', ''));
    SELECT * INTO v_dir_t FROM public._search_parse_term(COALESCE(v_f->>'director_filter', ''));
    SELECT * INTO v_fest_t FROM public._search_parse_term(COALESCE(v_f->>'festival_filter', ''));
  ELSE
    SELECT * INTO v_city_t FROM public._search_parse_term('');
    SELECT * INTO v_dir_t FROM public._search_parse_term('');
    SELECT * INTO v_fest_t FROM public._search_parse_term('');
  END IF;

  v_use_key := v_cf.search_key <> '';
  v_use_compact := char_length(v_cf.compact_key) >= 3;
  v_use_pub_key := v_cf.pub_key <> '';
  v_has_playwrights := array_length(v_cf.playwrights, 1) IS NOT NULL;
  v_has_translators := array_length(v_cf.translators, 1) IS NOT NULL;
  v_has_publishers := array_length(v_cf.publishers, 1) IS NOT NULL;
  v_has_publisher_keys := array_length(v_cf.publisher_keys, 1) IS NOT NULL;
  v_has_age_groups := array_length(v_cf.age_groups, 1) IS NOT NULL;
  v_has_tags := array_length(v_tags, 1) IS NOT NULL;

  -- Fast Path A: No search term (skip all text-matching CTEs & trigram/regex work)
  IF v_cf.term = '' THEN
    RETURN QUERY
    SELECT
      e.id AS edition_id,
      e.work_id,
      e.book_id
    FROM public.farsi_editions e
    INNER JOIN public.works w ON w.id = e.work_id
    LEFT JOIN public.books b ON b.id = e.book_id
    WHERE
      -- Mode-specific structural gate & visibility
      (
        (v_mode = 'books' AND b.id IS NOT NULL AND (NOT v_verified_only OR e.is_verified = true))
        OR (
          v_mode <> 'books'
          AND (v_mode <> 'productions' OR e.publication_status = 'staged_unpublished')
          AND (
            (NOT v_verified_only AND p_is_mod)
            OR e.is_verified = true
            OR (
              NOT v_verified_only
              AND (e.publication_status = 'staged_unpublished' OR e.publication_status = 'unproduced')
              AND e.submitted_by IS NOT NULL
              AND COALESCE(e.is_auto_hidden, false) = false
            )
          )
        )
      )
      -- Shared work-level filters (inline for planner selectivity)
      AND (v_cf.written_year_min_ce IS NULL OR COALESCE(e.original_year_ce, w.written_year_ce) >= v_cf.written_year_min_ce)
      AND (v_cf.written_year_max_ce IS NULL OR COALESCE(e.original_year_ce, w.written_year_ce) <= v_cf.written_year_max_ce)
      AND (
        v_cf.source_type = 'all'
        OR (v_cf.source_type = 'fa' AND w.source_language = 'fa')
        OR (v_cf.source_type = 'translated' AND w.source_language <> 'fa')
      )
      AND (v_cf.source_language = 'all' OR lower(COALESCE(w.source_language, '')) = v_cf.source_language)
      AND (NOT v_cf.relay_translation_only OR e.translated_from_language IS NOT NULL)
      AND (v_cf.translated_from_language = 'all' OR lower(COALESCE(e.translated_from_language, '')) = v_cf.translated_from_language)
      AND (
        NOT v_has_playwrights
        OR COALESCE(w.playwright_fa, '{}'::text[]) && v_cf.playwrights
        OR COALESCE(w.playwright_latin, '{}'::text[]) && v_cf.playwrights
        OR COALESCE(w.playwright_aliases, '{}'::text[]) && v_cf.playwrights
      )
      -- Shared publisher & translator filters (editions & books)
      AND (
        v_mode = 'productions'
        OR NOT v_has_publishers
        OR COALESCE(public.normalize_farsi_text(e.publisher), '') = ANY(v_cf.publishers)
        OR COALESCE(public.normalize_farsi_text(b.publisher), '') = ANY(v_cf.publishers)
        OR (
          v_has_publisher_keys
          AND (
            COALESCE(public.normalize_publisher_key(e.publisher), '') = ANY(v_cf.publisher_keys)
            OR COALESCE(public.normalize_publisher_key(b.publisher), '') = ANY(v_cf.publisher_keys)
          )
        )
      )
      AND (
        v_mode = 'productions'
        OR NOT v_has_translators
        OR e.translator_fa && v_cf.translators
        OR COALESCE(e.translator_latin, '{}'::text[]) && v_cf.translators
      )
      -- Shared cast / duration / age-group filters (editions & productions)
      AND (
        v_mode = 'books'
        OR (
          (v_cf.cast_min IS NULL OR e.cast_total >= v_cf.cast_min)
          AND (v_cf.cast_max IS NULL OR e.cast_total <= v_cf.cast_max)
          AND (v_cf.duration_min IS NULL OR e.duration_minutes >= v_cf.duration_min)
          AND (v_cf.duration_max IS NULL OR e.duration_minutes <= v_cf.duration_max)
          AND (NOT v_has_age_groups OR COALESCE(e.cast_age_groups, '{}'::text[]) && v_cf.age_groups)
        )
      )
      -- Books-mode specific filters
      AND (
        v_mode <> 'books'
        OR (
          (NOT v_collection_only OR b.is_collection = true)
          AND (v_cf.status = 'all' OR b.publication_status = v_cf.status)
          AND (v_cf.year_min IS NULL OR b.publication_year_solar >= v_cf.year_min)
          AND (v_cf.year_max IS NULL OR b.publication_year_solar <= v_cf.year_max)
          AND (v_cf.page_count_min IS NULL OR b.total_page_count >= v_cf.page_count_min)
          AND (v_cf.page_count_max IS NULL OR b.total_page_count <= v_cf.page_count_max)
        )
      )
      -- Editions-mode specific filters
      AND (
        v_mode <> 'editions'
        OR (
          (NOT v_has_synopsis OR (e.synopsis IS NOT NULL AND e.synopsis <> ''))
          AND (NOT v_in_collection OR e.is_in_collection = true)
          AND (
            v_cf.status = 'all'
            OR (v_cf.status = 'published_only' AND COALESCE(e.publication_status, 'published') NOT IN ('staged_unpublished', 'unproduced'))
            OR (v_cf.status = 'unpublished_only' AND e.publication_status IN ('staged_unpublished', 'unproduced'))
            OR e.publication_status = v_cf.status
          )
          AND (
            v_cf.year_min IS NULL
            OR e.publication_year_solar >= v_cf.year_min
            OR (
              e.publication_status = 'staged_unpublished'
              AND EXISTS (
                SELECT 1 FROM public.productions pr_y
                WHERE pr_y.farsi_edition_id = e.id
                  AND (p_is_mod OR COALESCE(pr_y.is_auto_hidden, false) = false)
                  AND pr_y.year_solar >= v_cf.year_min
              )
            )
          )
          AND (
            v_cf.year_max IS NULL
            OR e.publication_year_solar <= v_cf.year_max
            OR (
              e.publication_status = 'staged_unpublished'
              AND EXISTS (
                SELECT 1 FROM public.productions pr_y
                WHERE pr_y.farsi_edition_id = e.id
                  AND (p_is_mod OR COALESCE(pr_y.is_auto_hidden, false) = false)
                  AND pr_y.year_solar <= v_cf.year_max
              )
            )
          )
          AND (
            v_cf.page_count_min IS NULL
            OR COALESCE(e.page_count, CASE WHEN NOT COALESCE(b.is_collection, false) THEN b.total_page_count ELSE NULL END) >= v_cf.page_count_min
          )
          AND (
            v_cf.page_count_max IS NULL
            OR COALESCE(e.page_count, CASE WHEN NOT COALESCE(b.is_collection, false) THEN b.total_page_count ELSE NULL END) <= v_cf.page_count_max
          )
          AND (v_cast_women_min IS NULL OR (COALESCE(e.cast_women, 0) >= v_cast_women_min AND (e.cast_women IS NOT NULL OR e.cast_total IS NOT NULL)))
          AND (v_cast_women_max IS NULL OR (COALESCE(e.cast_women, 0) <= v_cast_women_max AND (e.cast_women IS NOT NULL OR e.cast_total IS NOT NULL)))
          AND (v_cast_men_min IS NULL OR (COALESCE(e.cast_men, 0) >= v_cast_men_min AND (e.cast_men IS NOT NULL OR e.cast_total IS NOT NULL)))
          AND (v_cast_men_max IS NULL OR (COALESCE(e.cast_men, 0) <= v_cast_men_max AND (e.cast_men IS NOT NULL OR e.cast_total IS NOT NULL)))
          AND (v_cast_nonspecific_min IS NULL OR (COALESCE(e.cast_nonspecific, 0) >= v_cast_nonspecific_min AND (e.cast_nonspecific IS NOT NULL OR e.cast_total IS NOT NULL)))
          AND (v_cast_nonspecific_max IS NULL OR (COALESCE(e.cast_nonspecific, 0) <= v_cast_nonspecific_max AND (e.cast_nonspecific IS NOT NULL OR e.cast_total IS NOT NULL)))
          AND (NOT v_cf.monologue_only OR (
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
          AND (
            NOT v_has_tags
            OR (
              SELECT COUNT(DISTINCT et.taxonomy_id)
              FROM public.edition_tags et
              WHERE et.farsi_edition_id = e.id
                AND et.taxonomy_id = ANY(v_tags)
            ) = array_length(v_tags, 1)
          )
          AND (NOT v_has_links OR EXISTS (
            SELECT 1 FROM public.external_references er WHERE er.farsi_edition_id = e.id
          ))
          AND (
            NOT v_multiple_editions_only
            OR (
              SELECT COUNT(*) FROM public.farsi_editions fe_m
              WHERE fe_m.work_id = e.work_id
                AND (
                  (NOT v_verified_only AND p_is_mod)
                  OR fe_m.is_verified = true
                  OR (
                    NOT v_verified_only
                    AND (fe_m.publication_status = 'staged_unpublished' OR fe_m.publication_status = 'unproduced')
                    AND fe_m.submitted_by IS NOT NULL
                    AND COALESCE(fe_m.is_auto_hidden, false) = false
                  )
                )
            ) > 1
          )
          AND (
            NOT v_has_productions
            OR EXISTS (
              SELECT 1
              FROM public.productions pr_h
              WHERE (pr_h.farsi_edition_id = e.id OR pr_h.work_id = e.work_id)
                AND (p_is_mod OR COALESCE(pr_h.is_auto_hidden, false) = false)
            )
          )
        )
      )
      -- Productions-mode specific filters
      AND (
        v_mode <> 'productions'
        OR (
          (NOT v_cf.monologue_only OR e.cast_total = 1)
          AND (
            v_cf.year_min IS NULL OR EXISTS (
              SELECT 1 FROM public.productions pr
              WHERE pr.farsi_edition_id = e.id
                AND (p_is_mod OR COALESCE(pr.is_auto_hidden, false) = false)
                AND pr.year_solar >= v_cf.year_min
            )
          )
          AND (
            v_cf.year_max IS NULL OR EXISTS (
              SELECT 1 FROM public.productions pr
              WHERE pr.farsi_edition_id = e.id
                AND (p_is_mod OR COALESCE(pr.is_auto_hidden, false) = false)
                AND pr.year_solar <= v_cf.year_max
            )
          )
          AND (
            v_city_t.term = '' OR EXISTS (
              SELECT 1 FROM public.productions pr
              WHERE pr.farsi_edition_id = e.id
                AND (p_is_mod OR COALESCE(pr.is_auto_hidden, false) = false)
                AND pr.city IS NOT NULL
                AND (
                  (v_city_t.search_key <> '' AND public.normalize_farsi_search_key(pr.city) ILIKE v_city_t.key_pattern)
                  OR (char_length(v_city_t.compact_key) >= 3 AND public.normalize_farsi_compact_key(pr.city) ILIKE v_city_t.compact_key_pattern)
                )
            )
          )
          AND (
            v_dir_t.term = '' OR EXISTS (
              SELECT 1 FROM public.productions pr, LATERAL unnest(pr.director_fa) AS d
              WHERE pr.farsi_edition_id = e.id
                AND (p_is_mod OR COALESCE(pr.is_auto_hidden, false) = false)
                AND (
                  (v_dir_t.search_key <> '' AND public.normalize_farsi_search_key(d) ILIKE v_dir_t.key_pattern)
                  OR (char_length(v_dir_t.compact_key) >= 3 AND public.normalize_farsi_compact_key(d) ILIKE v_dir_t.compact_key_pattern)
                )
            )
          )
          AND (
            v_fest_t.term = '' OR EXISTS (
              SELECT 1 FROM public.productions pr
              WHERE pr.farsi_edition_id = e.id
                AND (p_is_mod OR COALESCE(pr.is_auto_hidden, false) = false)
                AND pr.festival IS NOT NULL
                AND (
                  (v_fest_t.search_key <> '' AND public.normalize_farsi_search_key(pr.festival) ILIKE v_fest_t.key_pattern)
                  OR (char_length(v_fest_t.compact_key) >= 3 AND public.normalize_farsi_compact_key(pr.festival) ILIKE v_fest_t.compact_key_pattern)
                )
            )
          )
        )
      );
    RETURN;
  END IF;

  -- Fast Path B: Non-empty search term
  -- Every UNION branch matches a dedicated pg_trgm GIN index predicate directly
  -- (exact partial-index WHERE conditions, no unindexed OR branches, default `\` LIKE escape),
  -- then joins `farsi_editions` by primary key before applying remaining filters.
  RETURN QUERY
  WITH
  matched_works AS (
    -- Indexed original_title search_key
    SELECT w.id
    FROM public.works w
    WHERE v_scope IN ('all', 'title')
      AND v_use_key
      AND w.original_title IS NOT NULL
      AND public.normalize_farsi_search_key(w.original_title) ILIKE v_cf.key_pattern
    UNION
    -- Indexed original_title compact_key
    SELECT w.id
    FROM public.works w
    WHERE v_scope IN ('all', 'title')
      AND v_use_compact
      AND w.original_title IS NOT NULL
      AND public.normalize_farsi_compact_key(w.original_title) ILIKE v_cf.compact_key_pattern
    UNION
    -- Fallback when search_key is empty (punctuation-only term)
    SELECT w.id
    FROM public.works w
    WHERE v_scope IN ('all', 'title')
      AND NOT v_use_key
      AND w.original_title IS NOT NULL
      AND w.original_title ILIKE v_cf.search_pattern
    UNION
    -- Indexed title_en
    SELECT w.id
    FROM public.works w
    WHERE v_scope IN ('all', 'title')
      AND w.title_en IS NOT NULL
      AND w.title_en ILIKE v_cf.search_pattern
    UNION
    -- Indexed alternative_titles search_key (editions mode, re-verified per-element)
    SELECT w.id
    FROM public.works w
    WHERE v_mode = 'editions'
      AND v_scope IN ('all', 'title')
      AND v_use_key
      AND cardinality(w.alternative_titles) > 0
      AND public.normalize_farsi_array_search_key(w.alternative_titles) ILIKE v_cf.key_pattern
      AND public._search_matches_text_array(w.alternative_titles, v_cf.search_pattern, v_cf.key_pattern, v_cf.compact_key, v_cf.compact_key_pattern)
    UNION
    -- Indexed alternative_titles compact_key
    SELECT w.id
    FROM public.works w
    WHERE v_mode = 'editions'
      AND v_scope IN ('all', 'title')
      AND v_use_compact
      AND cardinality(w.alternative_titles) > 0
      AND public.normalize_farsi_array_compact_key(w.alternative_titles) ILIKE v_cf.compact_key_pattern
      AND public._search_matches_text_array(w.alternative_titles, v_cf.search_pattern, v_cf.key_pattern, v_cf.compact_key, v_cf.compact_key_pattern)
    UNION
    -- Fallback alternative_titles when search_key is empty
    SELECT w.id
    FROM public.works w
    WHERE v_mode = 'editions'
      AND v_scope IN ('all', 'title')
      AND NOT v_use_key
      AND cardinality(w.alternative_titles) > 0
      AND public._search_matches_text_array(w.alternative_titles, v_cf.search_pattern, v_cf.key_pattern, v_cf.compact_key, v_cf.compact_key_pattern)
    UNION
    -- Indexed playwright_fa search_key
    SELECT w.id
    FROM public.works w
    WHERE v_scope IN ('all', 'author')
      AND v_use_key
      AND cardinality(w.playwright_fa) > 0
      AND public.normalize_farsi_array_search_key(w.playwright_fa) ILIKE v_cf.key_pattern
      AND public._search_matches_text_array(w.playwright_fa, v_cf.search_pattern, v_cf.key_pattern, v_cf.compact_key, v_cf.compact_key_pattern)
    UNION
    -- Indexed playwright_fa compact_key
    SELECT w.id
    FROM public.works w
    WHERE v_scope IN ('all', 'author')
      AND v_use_compact
      AND cardinality(w.playwright_fa) > 0
      AND public.normalize_farsi_array_compact_key(w.playwright_fa) ILIKE v_cf.compact_key_pattern
      AND public._search_matches_text_array(w.playwright_fa, v_cf.search_pattern, v_cf.key_pattern, v_cf.compact_key, v_cf.compact_key_pattern)
    UNION
    -- Fallback playwright_fa when search_key is empty
    SELECT w.id
    FROM public.works w
    WHERE v_scope IN ('all', 'author')
      AND NOT v_use_key
      AND cardinality(w.playwright_fa) > 0
      AND public._search_matches_text_array(w.playwright_fa, v_cf.search_pattern, v_cf.key_pattern, v_cf.compact_key, v_cf.compact_key_pattern)
    UNION
    -- Indexed playwright_latin
    SELECT w.id
    FROM public.works w
    WHERE v_scope IN ('all', 'author')
      AND cardinality(w.playwright_latin) > 0
      AND public.normalize_latin_array_key(w.playwright_latin) ILIKE v_cf.search_pattern
      AND EXISTS (SELECT 1 FROM unnest(w.playwright_latin) AS pl WHERE pl ILIKE v_cf.search_pattern)
    UNION
    -- Indexed playwright_aliases search_key
    SELECT w.id
    FROM public.works w
    WHERE v_scope IN ('all', 'author')
      AND v_use_key
      AND cardinality(w.playwright_aliases) > 0
      AND public.normalize_farsi_array_search_key(w.playwright_aliases) ILIKE v_cf.key_pattern
      AND public._search_matches_text_array(w.playwright_aliases, v_cf.search_pattern, v_cf.key_pattern, v_cf.compact_key, v_cf.compact_key_pattern)
    UNION
    -- Indexed playwright_aliases compact_key
    SELECT w.id
    FROM public.works w
    WHERE v_scope IN ('all', 'author')
      AND v_use_compact
      AND cardinality(w.playwright_aliases) > 0
      AND public.normalize_farsi_array_compact_key(w.playwright_aliases) ILIKE v_cf.compact_key_pattern
      AND public._search_matches_text_array(w.playwright_aliases, v_cf.search_pattern, v_cf.key_pattern, v_cf.compact_key, v_cf.compact_key_pattern)
    UNION
    -- Fallback playwright_aliases when search_key is empty
    SELECT w.id
    FROM public.works w
    WHERE v_scope IN ('all', 'author')
      AND NOT v_use_key
      AND cardinality(w.playwright_aliases) > 0
      AND public._search_matches_text_array(w.playwright_aliases, v_cf.search_pattern, v_cf.key_pattern, v_cf.compact_key, v_cf.compact_key_pattern)
  ),
  matched_books AS (
    -- Indexed books.title_fa search_key
    SELECT b.id
    FROM public.books b
    WHERE v_mode IN ('editions', 'books')
      AND v_scope IN ('all', 'title')
      AND v_use_key
      AND public.normalize_farsi_search_key(b.title_fa) ILIKE v_cf.key_pattern
    UNION
    -- Indexed books.title_fa compact_key
    SELECT b.id
    FROM public.books b
    WHERE v_mode IN ('editions', 'books')
      AND v_scope IN ('all', 'title')
      AND v_use_compact
      AND public.normalize_farsi_compact_key(b.title_fa) ILIKE v_cf.compact_key_pattern
    UNION
    -- Fallback books.title_fa when search_key is empty
    SELECT b.id
    FROM public.books b
    WHERE v_mode IN ('editions', 'books')
      AND v_scope IN ('all', 'title')
      AND NOT v_use_key
      AND b.title_fa ILIKE v_cf.search_pattern
    UNION
    -- Indexed books.publisher search_key
    SELECT b.id
    FROM public.books b
    WHERE (
        (v_mode = 'editions' AND v_scope = 'publisher')
        OR (v_mode = 'books' AND v_scope IN ('all', 'publisher'))
      )
      AND v_use_key
      AND b.publisher IS NOT NULL
      AND public.normalize_farsi_search_key(b.publisher) ILIKE v_cf.key_pattern
    UNION
    -- Indexed books.publisher compact_key
    SELECT b.id
    FROM public.books b
    WHERE (
        (v_mode = 'editions' AND v_scope = 'publisher')
        OR (v_mode = 'books' AND v_scope IN ('all', 'publisher'))
      )
      AND v_use_compact
      AND b.publisher IS NOT NULL
      AND public.normalize_farsi_compact_key(b.publisher) ILIKE v_cf.compact_key_pattern
    UNION
    -- Indexed books.publisher publisher_key
    SELECT b.id
    FROM public.books b
    WHERE (
        (v_mode = 'editions' AND v_scope = 'publisher')
        OR (v_mode = 'books' AND v_scope IN ('all', 'publisher'))
      )
      AND v_use_pub_key
      AND b.publisher IS NOT NULL
      AND public.normalize_publisher_key(b.publisher) ILIKE v_cf.pub_key_pattern
    UNION
    -- Fallback books.publisher when search_key is empty
    SELECT b.id
    FROM public.books b
    WHERE (
        (v_mode = 'editions' AND v_scope = 'publisher')
        OR (v_mode = 'books' AND v_scope IN ('all', 'publisher'))
      )
      AND NOT v_use_key
      AND b.publisher IS NOT NULL
      AND b.publisher ILIKE v_cf.search_pattern
    UNION
    -- Indexed books.isbn
    SELECT b.id
    FROM public.books b
    WHERE v_mode = 'books'
      AND v_scope = 'all'
      AND b.isbn IS NOT NULL
      AND b.isbn ILIKE v_cf.search_pattern
  ),
  matched_prod_editions AS (
    -- Indexed productions.venue
    SELECT pr.farsi_edition_id AS id
    FROM public.productions pr
    WHERE pr.farsi_edition_id IS NOT NULL
      AND (p_is_mod OR COALESCE(pr.is_auto_hidden, false) = false)
      AND ((v_mode = 'editions' AND v_scope = 'all') OR v_mode = 'productions')
      AND v_use_key
      AND pr.venue IS NOT NULL
      AND public.normalize_farsi_search_key(pr.venue) ILIKE v_cf.key_pattern
    UNION
    -- Indexed productions.city
    SELECT pr.farsi_edition_id AS id
    FROM public.productions pr
    WHERE pr.farsi_edition_id IS NOT NULL
      AND (p_is_mod OR COALESCE(pr.is_auto_hidden, false) = false)
      AND ((v_mode = 'editions' AND v_scope = 'all') OR v_mode = 'productions')
      AND v_use_key
      AND pr.city IS NOT NULL
      AND public.normalize_farsi_search_key(pr.city) ILIKE v_cf.key_pattern
    UNION
    -- Indexed productions.festival
    SELECT pr.farsi_edition_id AS id
    FROM public.productions pr
    WHERE pr.farsi_edition_id IS NOT NULL
      AND (p_is_mod OR COALESCE(pr.is_auto_hidden, false) = false)
      AND ((v_mode = 'editions' AND v_scope = 'all') OR v_mode = 'productions')
      AND v_use_key
      AND pr.festival IS NOT NULL
      AND public.normalize_farsi_search_key(pr.festival) ILIKE v_cf.key_pattern
    UNION
    -- Indexed productions.theater_group (productions mode)
    SELECT pr.farsi_edition_id AS id
    FROM public.productions pr
    WHERE pr.farsi_edition_id IS NOT NULL
      AND (p_is_mod OR COALESCE(pr.is_auto_hidden, false) = false)
      AND v_mode = 'productions'
      AND v_use_key
      AND pr.theater_group IS NOT NULL
      AND public.normalize_farsi_search_key(pr.theater_group) ILIKE v_cf.key_pattern
    UNION
    -- Remaining productions fields (compact keys, director_fa, cast_fa, crew)
    SELECT pr.farsi_edition_id AS id
    FROM public.productions pr
    WHERE pr.farsi_edition_id IS NOT NULL
      AND (p_is_mod OR COALESCE(pr.is_auto_hidden, false) = false)
      AND ((v_mode = 'editions' AND v_scope = 'all') OR v_mode = 'productions')
      AND (
        (v_use_compact AND pr.venue IS NOT NULL AND public.normalize_farsi_compact_key(pr.venue) ILIKE v_cf.compact_key_pattern)
        OR (NOT v_use_key AND pr.venue IS NOT NULL AND pr.venue ILIKE v_cf.search_pattern)
        OR (v_use_compact AND pr.city IS NOT NULL AND public.normalize_farsi_compact_key(pr.city) ILIKE v_cf.compact_key_pattern)
        OR (NOT v_use_key AND pr.city IS NOT NULL AND pr.city ILIKE v_cf.search_pattern)
        OR (v_use_compact AND pr.festival IS NOT NULL AND public.normalize_farsi_compact_key(pr.festival) ILIKE v_cf.compact_key_pattern)
        OR (NOT v_use_key AND pr.festival IS NOT NULL AND pr.festival ILIKE v_cf.search_pattern)
        OR (
          v_mode = 'productions' AND pr.theater_group IS NOT NULL AND (
            (v_use_compact AND public.normalize_farsi_compact_key(pr.theater_group) ILIKE v_cf.compact_key_pattern)
            OR (NOT v_use_key AND pr.theater_group ILIKE v_cf.search_pattern)
          )
        )
        OR (cardinality(pr.director_fa) > 0 AND public._search_matches_text_array(pr.director_fa, v_cf.search_pattern, v_cf.key_pattern, v_cf.compact_key, v_cf.compact_key_pattern))
        OR (cardinality(pr.cast_fa) > 0 AND public._search_matches_text_array(pr.cast_fa, v_cf.search_pattern, v_cf.key_pattern, v_cf.compact_key, v_cf.compact_key_pattern))
        OR (
          pr.crew IS NOT NULL
          AND jsonb_typeof(pr.crew) = 'array'
          AND jsonb_array_length(pr.crew) > 0
          AND EXISTS (
            SELECT 1
            FROM jsonb_array_elements(pr.crew) AS cr
            WHERE public._search_matches_text(cr->>'name', v_cf.search_pattern, v_cf.key_pattern, v_cf.compact_key, v_cf.compact_key_pattern)
               OR (v_mode = 'productions' AND COALESCE(cr->>'role', '') ILIKE v_cf.search_pattern)
          )
        )
      )
  ),
  matched_edition_ids AS (
    -- Indexed farsi_editions.title_fa search_key
    SELECT e.id
    FROM public.farsi_editions e
    WHERE v_scope IN ('all', 'title')
      AND v_use_key
      AND public.normalize_farsi_search_key(e.title_fa) ILIKE v_cf.key_pattern
    UNION
    -- Indexed farsi_editions.title_fa compact_key
    SELECT e.id
    FROM public.farsi_editions e
    WHERE v_scope IN ('all', 'title')
      AND v_use_compact
      AND public.normalize_farsi_compact_key(e.title_fa) ILIKE v_cf.compact_key_pattern
    UNION
    -- Fallback farsi_editions.title_fa when search_key is empty
    SELECT e.id
    FROM public.farsi_editions e
    WHERE v_scope IN ('all', 'title')
      AND NOT v_use_key
      AND e.title_fa ILIKE v_cf.search_pattern
    UNION
    -- Indexed farsi_editions.publisher search_key
    SELECT e.id
    FROM public.farsi_editions e
    WHERE v_mode = 'editions'
      AND v_scope IN ('all', 'publisher')
      AND v_use_key
      AND e.publisher IS NOT NULL
      AND public.normalize_farsi_search_key(e.publisher) ILIKE v_cf.key_pattern
    UNION
    -- Indexed farsi_editions.publisher compact_key
    SELECT e.id
    FROM public.farsi_editions e
    WHERE v_mode = 'editions'
      AND v_scope IN ('all', 'publisher')
      AND v_use_compact
      AND e.publisher IS NOT NULL
      AND public.normalize_farsi_compact_key(e.publisher) ILIKE v_cf.compact_key_pattern
    UNION
    -- Indexed farsi_editions.publisher publisher_key
    SELECT e.id
    FROM public.farsi_editions e
    WHERE v_mode = 'editions'
      AND v_scope IN ('all', 'publisher')
      AND v_use_pub_key
      AND e.publisher IS NOT NULL
      AND public.normalize_publisher_key(e.publisher) ILIKE v_cf.pub_key_pattern
    UNION
    -- Fallback farsi_editions.publisher when search_key is empty
    SELECT e.id
    FROM public.farsi_editions e
    WHERE v_mode = 'editions'
      AND v_scope IN ('all', 'publisher')
      AND NOT v_use_key
      AND e.publisher IS NOT NULL
      AND e.publisher ILIKE v_cf.search_pattern
    UNION
    -- Indexed farsi_editions.collection_title search_key
    SELECT e.id
    FROM public.farsi_editions e
    WHERE v_mode = 'editions'
      AND v_scope = 'all'
      AND v_use_key
      AND e.collection_title IS NOT NULL
      AND public.normalize_farsi_search_key(e.collection_title) ILIKE v_cf.key_pattern
    UNION
    -- Indexed farsi_editions.collection_title compact_key
    SELECT e.id
    FROM public.farsi_editions e
    WHERE v_mode = 'editions'
      AND v_scope = 'all'
      AND v_use_compact
      AND e.collection_title IS NOT NULL
      AND public.normalize_farsi_compact_key(e.collection_title) ILIKE v_cf.compact_key_pattern
    UNION
    -- Fallback farsi_editions.collection_title when search_key is empty
    SELECT e.id
    FROM public.farsi_editions e
    WHERE v_mode = 'editions'
      AND v_scope = 'all'
      AND NOT v_use_key
      AND e.collection_title IS NOT NULL
      AND e.collection_title ILIKE v_cf.search_pattern
    UNION
    -- Indexed farsi_editions.translator_fa search_key
    SELECT e.id
    FROM public.farsi_editions e
    WHERE v_scope IN ('all', 'translator')
      AND v_use_key
      AND (v_mode <> 'productions' OR e.publication_status = 'staged_unpublished')
      AND (v_mode <> 'books' OR e.book_id IS NOT NULL)
      AND cardinality(e.translator_fa) > 0
      AND public.normalize_farsi_array_search_key(e.translator_fa) ILIKE v_cf.key_pattern
      AND public._search_matches_text_array(e.translator_fa, v_cf.search_pattern, v_cf.key_pattern, v_cf.compact_key, v_cf.compact_key_pattern)
    UNION
    -- Indexed farsi_editions.translator_fa compact_key
    SELECT e.id
    FROM public.farsi_editions e
    WHERE v_scope IN ('all', 'translator')
      AND v_use_compact
      AND (v_mode <> 'productions' OR e.publication_status = 'staged_unpublished')
      AND (v_mode <> 'books' OR e.book_id IS NOT NULL)
      AND cardinality(e.translator_fa) > 0
      AND public.normalize_farsi_array_compact_key(e.translator_fa) ILIKE v_cf.compact_key_pattern
      AND public._search_matches_text_array(e.translator_fa, v_cf.search_pattern, v_cf.key_pattern, v_cf.compact_key, v_cf.compact_key_pattern)
    UNION
    -- Fallback farsi_editions.translator_fa when search_key is empty
    SELECT e.id
    FROM public.farsi_editions e
    WHERE v_scope IN ('all', 'translator')
      AND NOT v_use_key
      AND (v_mode <> 'productions' OR e.publication_status = 'staged_unpublished')
      AND (v_mode <> 'books' OR e.book_id IS NOT NULL)
      AND cardinality(e.translator_fa) > 0
      AND public._search_matches_text_array(e.translator_fa, v_cf.search_pattern, v_cf.key_pattern, v_cf.compact_key, v_cf.compact_key_pattern)
    UNION
    -- Indexed farsi_editions.translator_latin
    SELECT e.id
    FROM public.farsi_editions e
    WHERE v_scope IN ('all', 'translator')
      AND (v_mode <> 'productions' OR e.publication_status = 'staged_unpublished')
      AND (v_mode <> 'books' OR e.book_id IS NOT NULL)
      AND cardinality(e.translator_latin) > 0
      AND public.normalize_latin_array_key(e.translator_latin) ILIKE v_cf.search_pattern
      AND EXISTS (SELECT 1 FROM unnest(e.translator_latin) AS tl WHERE tl ILIKE v_cf.search_pattern)
    UNION
    -- Indexed farsi_editions.synopsis search_key
    SELECT e.id
    FROM public.farsi_editions e
    WHERE (
        (v_mode = 'editions' AND v_scope IN ('all', 'synopsis'))
        OR (v_mode = 'books' AND v_scope = 'synopsis')
      )
      AND v_use_key
      AND e.synopsis IS NOT NULL
      AND e.synopsis <> ''
      AND public.normalize_farsi_search_key(e.synopsis) ILIKE v_cf.key_pattern
    UNION
    -- Indexed farsi_editions.synopsis compact_key
    SELECT e.id
    FROM public.farsi_editions e
    WHERE (
        (v_mode = 'editions' AND v_scope IN ('all', 'synopsis'))
        OR (v_mode = 'books' AND v_scope = 'synopsis')
      )
      AND v_use_compact
      AND e.synopsis IS NOT NULL
      AND e.synopsis <> ''
      AND public.normalize_farsi_compact_key(e.synopsis) ILIKE v_cf.compact_key_pattern
    UNION
    -- Fallback farsi_editions.synopsis when search_key is empty
    SELECT e.id
    FROM public.farsi_editions e
    WHERE (
        (v_mode = 'editions' AND v_scope IN ('all', 'synopsis'))
        OR (v_mode = 'books' AND v_scope = 'synopsis')
      )
      AND NOT v_use_key
      AND e.synopsis IS NOT NULL
      AND e.synopsis <> ''
      AND public._search_matches_text(e.synopsis, v_cf.search_pattern, v_cf.key_pattern, v_cf.compact_key, v_cf.compact_key_pattern)
    UNION
    -- Editions linked to matched works
    SELECT e.id
    FROM public.farsi_editions e
    INNER JOIN matched_works mw ON mw.id = e.work_id
    UNION
    -- Editions linked to matched books
    SELECT e.id
    FROM public.farsi_editions e
    INNER JOIN matched_books mb ON mb.id = e.book_id
    UNION
    -- Editions linked to matched productions
    SELECT mp.id
    FROM matched_prod_editions mp
  )
  SELECT
    e.id AS edition_id,
    e.work_id,
    e.book_id
  FROM matched_edition_ids me
  INNER JOIN public.farsi_editions e ON e.id = me.id
  INNER JOIN public.works w ON w.id = e.work_id
  LEFT JOIN public.books b ON b.id = e.book_id
  WHERE
    -- Mode-specific structural gate & visibility
    (
      (v_mode = 'books' AND b.id IS NOT NULL AND (NOT v_verified_only OR e.is_verified = true))
      OR (
        v_mode <> 'books'
        AND (v_mode <> 'productions' OR e.publication_status = 'staged_unpublished')
        AND (
          (NOT v_verified_only AND p_is_mod)
          OR e.is_verified = true
          OR (
            NOT v_verified_only
            AND (e.publication_status = 'staged_unpublished' OR e.publication_status = 'unproduced')
            AND e.submitted_by IS NOT NULL
            AND COALESCE(e.is_auto_hidden, false) = false
          )
        )
      )
    )
    -- Shared work-level filters
    AND (v_cf.written_year_min_ce IS NULL OR COALESCE(e.original_year_ce, w.written_year_ce) >= v_cf.written_year_min_ce)
    AND (v_cf.written_year_max_ce IS NULL OR COALESCE(e.original_year_ce, w.written_year_ce) <= v_cf.written_year_max_ce)
    AND (
      v_cf.source_type = 'all'
      OR (v_cf.source_type = 'fa' AND w.source_language = 'fa')
      OR (v_cf.source_type = 'translated' AND w.source_language <> 'fa')
    )
    AND (v_cf.source_language = 'all' OR lower(COALESCE(w.source_language, '')) = v_cf.source_language)
    AND (NOT v_cf.relay_translation_only OR e.translated_from_language IS NOT NULL)
    AND (v_cf.translated_from_language = 'all' OR lower(COALESCE(e.translated_from_language, '')) = v_cf.translated_from_language)
    AND (
      NOT v_has_playwrights
      OR COALESCE(w.playwright_fa, '{}'::text[]) && v_cf.playwrights
      OR COALESCE(w.playwright_latin, '{}'::text[]) && v_cf.playwrights
      OR COALESCE(w.playwright_aliases, '{}'::text[]) && v_cf.playwrights
    )
    -- Shared publisher & translator filters (editions & books)
    AND (
      v_mode = 'productions'
      OR NOT v_has_publishers
      OR COALESCE(public.normalize_farsi_text(e.publisher), '') = ANY(v_cf.publishers)
      OR COALESCE(public.normalize_farsi_text(b.publisher), '') = ANY(v_cf.publishers)
      OR (
        v_has_publisher_keys
        AND (
          COALESCE(public.normalize_publisher_key(e.publisher), '') = ANY(v_cf.publisher_keys)
          OR COALESCE(public.normalize_publisher_key(b.publisher), '') = ANY(v_cf.publisher_keys)
        )
      )
    )
    AND (
      v_mode = 'productions'
      OR NOT v_has_translators
      OR e.translator_fa && v_cf.translators
      OR COALESCE(e.translator_latin, '{}'::text[]) && v_cf.translators
    )
    -- Shared cast / duration / age-group filters (editions & productions)
    AND (
      v_mode = 'books'
      OR (
        (v_cf.cast_min IS NULL OR e.cast_total >= v_cf.cast_min)
        AND (v_cf.cast_max IS NULL OR e.cast_total <= v_cf.cast_max)
        AND (v_cf.duration_min IS NULL OR e.duration_minutes >= v_cf.duration_min)
        AND (v_cf.duration_max IS NULL OR e.duration_minutes <= v_cf.duration_max)
        AND (NOT v_has_age_groups OR COALESCE(e.cast_age_groups, '{}'::text[]) && v_cf.age_groups)
      )
    )
    -- Books-mode specific filters
    AND (
      v_mode <> 'books'
      OR (
        (NOT v_collection_only OR b.is_collection = true)
        AND (v_cf.status = 'all' OR b.publication_status = v_cf.status)
        AND (v_cf.year_min IS NULL OR b.publication_year_solar >= v_cf.year_min)
        AND (v_cf.year_max IS NULL OR b.publication_year_solar <= v_cf.year_max)
        AND (v_cf.page_count_min IS NULL OR b.total_page_count >= v_cf.page_count_min)
        AND (v_cf.page_count_max IS NULL OR b.total_page_count <= v_cf.page_count_max)
      )
    )
    -- Editions-mode specific filters
    AND (
      v_mode <> 'editions'
      OR (
        (NOT v_has_synopsis OR (e.synopsis IS NOT NULL AND e.synopsis <> ''))
        AND (NOT v_in_collection OR e.is_in_collection = true)
        AND (
          v_cf.status = 'all'
          OR (v_cf.status = 'published_only' AND COALESCE(e.publication_status, 'published') NOT IN ('staged_unpublished', 'unproduced'))
          OR (v_cf.status = 'unpublished_only' AND e.publication_status IN ('staged_unpublished', 'unproduced'))
          OR e.publication_status = v_cf.status
        )
        AND (
          v_cf.year_min IS NULL
          OR e.publication_year_solar >= v_cf.year_min
          OR (
            e.publication_status = 'staged_unpublished'
            AND EXISTS (
              SELECT 1 FROM public.productions pr_y
              WHERE pr_y.farsi_edition_id = e.id
                AND (p_is_mod OR COALESCE(pr_y.is_auto_hidden, false) = false)
                AND pr_y.year_solar >= v_cf.year_min
            )
          )
        )
        AND (
          v_cf.year_max IS NULL
          OR e.publication_year_solar <= v_cf.year_max
          OR (
            e.publication_status = 'staged_unpublished'
            AND EXISTS (
              SELECT 1 FROM public.productions pr_y
              WHERE pr_y.farsi_edition_id = e.id
                AND (p_is_mod OR COALESCE(pr_y.is_auto_hidden, false) = false)
                AND pr_y.year_solar <= v_cf.year_max
            )
          )
        )
        AND (
          v_cf.page_count_min IS NULL
          OR COALESCE(e.page_count, CASE WHEN NOT COALESCE(b.is_collection, false) THEN b.total_page_count ELSE NULL END) >= v_cf.page_count_min
        )
        AND (
          v_cf.page_count_max IS NULL
          OR COALESCE(e.page_count, CASE WHEN NOT COALESCE(b.is_collection, false) THEN b.total_page_count ELSE NULL END) <= v_cf.page_count_max
        )
        AND (v_cast_women_min IS NULL OR (COALESCE(e.cast_women, 0) >= v_cast_women_min AND (e.cast_women IS NOT NULL OR e.cast_total IS NOT NULL)))
        AND (v_cast_women_max IS NULL OR (COALESCE(e.cast_women, 0) <= v_cast_women_max AND (e.cast_women IS NOT NULL OR e.cast_total IS NOT NULL)))
        AND (v_cast_men_min IS NULL OR (COALESCE(e.cast_men, 0) >= v_cast_men_min AND (e.cast_men IS NOT NULL OR e.cast_total IS NOT NULL)))
        AND (v_cast_men_max IS NULL OR (COALESCE(e.cast_men, 0) <= v_cast_men_max AND (e.cast_men IS NOT NULL OR e.cast_total IS NOT NULL)))
        AND (v_cast_nonspecific_min IS NULL OR (COALESCE(e.cast_nonspecific, 0) >= v_cast_nonspecific_min AND (e.cast_nonspecific IS NOT NULL OR e.cast_total IS NOT NULL)))
        AND (v_cast_nonspecific_max IS NULL OR (COALESCE(e.cast_nonspecific, 0) <= v_cast_nonspecific_max AND (e.cast_nonspecific IS NOT NULL OR e.cast_total IS NOT NULL)))
        AND (NOT v_cf.monologue_only OR (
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
        AND (
          NOT v_has_tags
          OR (
            SELECT COUNT(DISTINCT et.taxonomy_id)
            FROM public.edition_tags et
            WHERE et.farsi_edition_id = e.id
              AND et.taxonomy_id = ANY(v_tags)
          ) = array_length(v_tags, 1)
        )
        AND (NOT v_has_links OR EXISTS (
          SELECT 1 FROM public.external_references er WHERE er.farsi_edition_id = e.id
        ))
        AND (
          NOT v_multiple_editions_only
          OR (
            SELECT COUNT(*) FROM public.farsi_editions fe_m
            WHERE fe_m.work_id = e.work_id
              AND (
                (NOT v_verified_only AND p_is_mod)
                OR fe_m.is_verified = true
                OR (
                  NOT v_verified_only
                  AND (fe_m.publication_status = 'staged_unpublished' OR fe_m.publication_status = 'unproduced')
                  AND fe_m.submitted_by IS NOT NULL
                  AND COALESCE(fe_m.is_auto_hidden, false) = false
                )
              )
          ) > 1
        )
        AND (
          NOT v_has_productions
          OR EXISTS (
            SELECT 1
            FROM public.productions pr_h
            WHERE (pr_h.farsi_edition_id = e.id OR pr_h.work_id = e.work_id)
              AND (p_is_mod OR COALESCE(pr_h.is_auto_hidden, false) = false)
          )
        )
      )
    )
    -- Productions-mode specific filters
    AND (
      v_mode <> 'productions'
      OR (
        (NOT v_cf.monologue_only OR e.cast_total = 1)
        AND (
          v_cf.year_min IS NULL OR EXISTS (
            SELECT 1 FROM public.productions pr
            WHERE pr.farsi_edition_id = e.id
              AND (p_is_mod OR COALESCE(pr.is_auto_hidden, false) = false)
              AND pr.year_solar >= v_cf.year_min
          )
        )
        AND (
          v_cf.year_max IS NULL OR EXISTS (
            SELECT 1 FROM public.productions pr
            WHERE pr.farsi_edition_id = e.id
              AND (p_is_mod OR COALESCE(pr.is_auto_hidden, false) = false)
              AND pr.year_solar <= v_cf.year_max
          )
        )
        AND (
          v_city_t.term = '' OR EXISTS (
            SELECT 1 FROM public.productions pr
            WHERE pr.farsi_edition_id = e.id
              AND (p_is_mod OR COALESCE(pr.is_auto_hidden, false) = false)
              AND pr.city IS NOT NULL
              AND (
                (v_city_t.search_key <> '' AND public.normalize_farsi_search_key(pr.city) ILIKE v_city_t.key_pattern)
                OR (char_length(v_city_t.compact_key) >= 3 AND public.normalize_farsi_compact_key(pr.city) ILIKE v_city_t.compact_key_pattern)
              )
          )
        )
        AND (
          v_dir_t.term = '' OR EXISTS (
            SELECT 1 FROM public.productions pr, LATERAL unnest(pr.director_fa) AS d
            WHERE pr.farsi_edition_id = e.id
              AND (p_is_mod OR COALESCE(pr.is_auto_hidden, false) = false)
              AND (
                (v_dir_t.search_key <> '' AND public.normalize_farsi_search_key(d) ILIKE v_dir_t.key_pattern)
                OR (char_length(v_dir_t.compact_key) >= 3 AND public.normalize_farsi_compact_key(d) ILIKE v_dir_t.compact_key_pattern)
              )
          )
        )
        AND (
          v_fest_t.term = '' OR EXISTS (
            SELECT 1 FROM public.productions pr
            WHERE pr.farsi_edition_id = e.id
              AND (p_is_mod OR COALESCE(pr.is_auto_hidden, false) = false)
              AND pr.festival IS NOT NULL
              AND (
                (v_fest_t.search_key <> '' AND public.normalize_farsi_search_key(pr.festival) ILIKE v_fest_t.key_pattern)
                OR (char_length(v_fest_t.compact_key) >= 3 AND public.normalize_farsi_compact_key(pr.festival) ILIKE v_fest_t.compact_key_pattern)
              )
          )
        )
      )
    );
END;
$function$;

REVOKE ALL ON FUNCTION public._search_filter_editions(text, jsonb, boolean) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public._search_filter_editions(text, jsonb, boolean) TO service_role;

-- ────────────────────────────────────────────────────────────────────────────
-- 3. Slim search_editions_json (delegates filtering to _search_filter_editions)
-- ────────────────────────────────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION public.search_editions_json(
  p_filters jsonb DEFAULT '{}'::jsonb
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
  translator_latin text[],
  translated_from_language text,
  is_verified boolean,
  is_auto_hidden boolean,
  flag_count integer,
  script_sample_path text,
  script_sample_page_count integer,
  script_sample_note text,
  allow_contact_requests boolean,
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
  matched_edition_count bigint,
  edition_tags json,
  external_references json,
  productions json,
  total_count bigint
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_f             jsonb := COALESCE(p_filters, '{}'::jsonb);
  v_cf            record;
  v_is_mod        boolean;
  v_group_by_work boolean;
BEGIN
  v_is_mod := public.get_user_role() IN ('moderator'::public.user_role_enum, 'admin'::public.user_role_enum);
  SELECT * INTO v_cf FROM public._search_parse_common_filters(v_f);
  v_group_by_work := COALESCE((v_f->>'group_by_work')::boolean, false);

  RETURN QUERY
  WITH filtered_editions AS (
    SELECT
      e.*,
      CASE
        WHEN e.publication_year_solar IS NULL THEN (
          SELECT pr.year_solar
          FROM public.productions pr
          WHERE pr.farsi_edition_id = e.id
            AND (v_is_mod OR COALESCE(pr.is_auto_hidden, false) = false)
          ORDER BY pr.is_premiere DESC, pr.year_solar ASC NULLS LAST, pr.created_at ASC
          LIMIT 1
        )
        ELSE NULL
      END AS premiere_year_solar
    FROM public._search_filter_editions('editions', v_f, v_is_mod) mf
    INNER JOIN public.farsi_editions e ON e.id = mf.edition_id
  ),

  edition_popularity AS (
    SELECT
      fe.id AS ed_id,
      (COALESCE(lib.lib_count, 0) * 3) + COALESCE(epm.view_count, 0) AS popularity_score,
      (
        (CASE WHEN fe.synopsis IS NOT NULL AND btrim(fe.synopsis) <> '' THEN 3 ELSE 0 END)
        + (CASE WHEN fe.publisher IS NOT NULL AND btrim(fe.publisher) <> '' THEN 2 ELSE 0 END)
        + (CASE WHEN COALESCE(array_length(fe.translator_fa, 1), 0) > 0 THEN 2 ELSE 0 END)
        + (CASE WHEN fe.page_count IS NOT NULL THEN 1 ELSE 0 END)
        + (CASE WHEN fe.cast_total IS NOT NULL THEN 1 ELSE 0 END)
        + (CASE WHEN fe.isbn IS NOT NULL AND btrim(fe.isbn) <> '' THEN 1 ELSE 0 END)
      ) AS completeness_score
    FROM filtered_editions fe
    LEFT JOIN public.edition_popularity_metrics epm ON epm.edition_id = fe.id
    LEFT JOIN (
      SELECT ule.edition_id, COUNT(*)::bigint AS lib_count
      FROM public.user_library_entries ule
      GROUP BY ule.edition_id
    ) lib ON lib.edition_id = fe.id
  ),

  grouped_or_flat AS (
    SELECT
      fe.*,
      COUNT(*) OVER (PARTITION BY fe.work_id) AS matched_ed_cnt,
      ROW_NUMBER() OVER (
        PARTITION BY fe.work_id
        ORDER BY
          fe.is_verified DESC,
          (CASE WHEN COALESCE(ep.popularity_score, 0) >= 5 THEN ep.popularity_score ELSE 0 END) DESC,
          COALESCE(fe.publication_year_solar, fe.premiere_year_solar) ASC NULLS LAST,
          COALESCE(ep.completeness_score, 0) DESC,
          (CASE WHEN COALESCE(fe.publication_status, 'published') NOT IN ('staged_unpublished', 'unproduced') THEN 1 ELSE 0 END) DESC,
          fe.created_at ASC,
          fe.id ASC
      ) AS work_rn
    FROM filtered_editions fe
    LEFT JOIN edition_popularity ep ON ep.ed_id = fe.id
  ),

  display_rows AS (
    SELECT *
    FROM grouped_or_flat
    WHERE NOT v_group_by_work OR work_rn = 1
  ),

  count_query AS (
    SELECT COUNT(*) AS cnt FROM display_rows
  ),

  paginated AS (
    SELECT
      dr.*,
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
      w.written_year_calendar AS w_written_year_calendar,
      w.written_year_ce AS w_written_year_ce
    FROM display_rows dr
    INNER JOIN public.works w ON w.id = dr.work_id
    LEFT JOIN public.books b ON b.id = dr.book_id
    ORDER BY
      CASE WHEN v_cf.sort_by = 'newest' THEN COALESCE(dr.publication_year_solar, dr.premiere_year_solar) END DESC NULLS LAST,
      CASE WHEN v_cf.sort_by = 'oldest' THEN COALESCE(dr.publication_year_solar, dr.premiere_year_solar) END ASC NULLS LAST,
      CASE WHEN v_cf.sort_by = 'written_year_desc' THEN COALESCE(dr.original_year_ce, w.written_year_ce) END DESC NULLS LAST,
      CASE WHEN v_cf.sort_by = 'written_year_asc' THEN COALESCE(dr.original_year_ce, w.written_year_ce) END ASC NULLS LAST,
      CASE WHEN v_cf.sort_by = 'title_asc' THEN dr.title_fa END ASC,
      CASE WHEN v_cf.sort_by = 'title_desc' THEN dr.title_fa END DESC,
      CASE WHEN v_cf.sort_by = 'pages_desc' THEN COALESCE(dr.page_count, b.total_page_count) END DESC NULLS LAST,
      CASE WHEN v_cf.sort_by = 'pages_asc' THEN COALESCE(dr.page_count, b.total_page_count) END ASC NULLS LAST,
      CASE WHEN v_cf.sort_by = 'created_desc' THEN dr.created_at END DESC NULLS LAST,
      CASE WHEN v_cf.sort_by = 'created_asc' THEN dr.created_at END ASC NULLS LAST,
      dr.title_fa ASC,
      dr.id ASC
    LIMIT v_cf.page_size
    OFFSET v_cf.offset_val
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
    COALESCE(p.translator_latin, '{}'::text[]) AS translator_latin,
    p.translated_from_language,
    p.is_verified,
    COALESCE(p.is_auto_hidden, false) AS is_auto_hidden,
    p.flag_count,
    p.script_sample_path,
    p.script_sample_page_count,
    p.script_sample_note,
    COALESCE(p.allow_contact_requests, true) AS allow_contact_requests,
    p.book_id,
    p.b_title_fa AS book_title_fa,
    p.b_total_page_count AS book_total_page_count,
    p.b_is_collection AS book_is_collection,
    CASE
      WHEN p.book_id IS NOT NULL THEN (
        SELECT COUNT(*) FROM public.farsi_editions fe_b
        WHERE fe_b.book_id = p.book_id
          AND ((NOT v_cf.verified_only AND v_is_mod) OR fe_b.is_verified = true)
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
      WHERE fe2.work_id = p.w_id
        AND (
          (NOT v_cf.verified_only AND v_is_mod)
          OR fe2.is_verified = true
          OR (
            NOT v_cf.verified_only
            AND (fe2.publication_status = 'staged_unpublished' OR fe2.publication_status = 'unproduced')
            AND fe2.submitted_by IS NOT NULL
            AND COALESCE(fe2.is_auto_hidden, false) = false
          )
        )
    ) AS work_edition_count,
    p.matched_ed_cnt AS matched_edition_count,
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
    COALESCE(
      (
        SELECT json_agg(
          json_build_object(
            'id', pr.id,
            'work_id', pr.work_id,
            'farsi_edition_id', pr.farsi_edition_id,
            'director_fa', pr.director_fa,
            'cast_fa', COALESCE(pr.cast_fa, '{}'::text[]),
            'crew', COALESCE(pr.crew, '[]'::jsonb),
            'venue', pr.venue,
            'city', pr.city,
            'year_solar', pr.year_solar,
            'year_gregorian', pr.year_gregorian,
            'theater_group', pr.theater_group,
            'festival', pr.festival,
            'source_url', pr.source_url,
            'notes', pr.notes,
            'is_premiere', pr.is_premiere,
            'is_verified', pr.is_verified,
            'created_at', pr.created_at
          )
          ORDER BY pr.is_premiere DESC, pr.year_solar ASC NULLS LAST, pr.created_at ASC
        )
        FROM public.productions pr
        WHERE pr.farsi_edition_id = p.id
          AND (v_is_mod OR COALESCE(pr.is_auto_hidden, false) = false)
      ),
      '[]'::json
    ) AS productions,
    (SELECT cnt FROM count_query) AS total_count
  FROM paginated p;
END;
$function$;

REVOKE ALL ON FUNCTION public.search_editions_json(jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.search_editions_json(jsonb) TO anon, authenticated, service_role;

-- ────────────────────────────────────────────────────────────────────────────
-- 4. Slim search_books_json (delegates filtering to _search_filter_editions)
-- ────────────────────────────────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION public.search_books_json(
  p_filters jsonb DEFAULT '{}'::jsonb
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
  v_f             jsonb := COALESCE(p_filters, '{}'::jsonb);
  v_cf            record;
  v_is_mod        boolean;
  v_verified_only boolean;
BEGIN
  v_is_mod := public.get_user_role() IN ('moderator'::public.user_role_enum, 'admin'::public.user_role_enum);
  SELECT * INTO v_cf FROM public._search_parse_common_filters(v_f);

  v_verified_only := v_cf.verified_only;
  IF v_verified_only = false AND NOT v_is_mod THEN
    v_verified_only := true;
  END IF;

  RETURN QUERY
  WITH matching_books AS (
    SELECT DISTINCT b.*
    FROM public._search_filter_editions('books', v_f, v_is_mod) mf
    INNER JOIN public.books b ON b.id = mf.book_id
  ),
  book_written_years AS (
    SELECT
      fe_wy.book_id,
      MAX(COALESCE(fe_wy.original_year_ce, w_wy.written_year_ce)) AS max_written_year,
      MIN(COALESCE(fe_wy.original_year_ce, w_wy.written_year_ce)) AS min_written_year
    FROM public.farsi_editions fe_wy
    INNER JOIN public.works w_wy ON w_wy.id = fe_wy.work_id
    WHERE v_cf.sort_by IN ('written_year_desc', 'written_year_asc')
      AND fe_wy.book_id IN (SELECT id FROM matching_books)
      AND (NOT v_verified_only OR fe_wy.is_verified = true)
    GROUP BY fe_wy.book_id
  ),
  count_q AS (
    SELECT COUNT(*) AS cnt FROM matching_books
  ),
  paginated AS (
    SELECT mb.*
    FROM matching_books mb
    LEFT JOIN book_written_years bwy ON bwy.book_id = mb.id
    ORDER BY
      CASE WHEN v_cf.sort_by = 'newest' THEN mb.publication_year_solar END DESC NULLS LAST,
      CASE WHEN v_cf.sort_by = 'oldest' THEN mb.publication_year_solar END ASC NULLS LAST,
      CASE WHEN v_cf.sort_by = 'written_year_desc' THEN bwy.max_written_year END DESC NULLS LAST,
      CASE WHEN v_cf.sort_by = 'written_year_asc' THEN bwy.min_written_year END ASC NULLS LAST,
      CASE WHEN v_cf.sort_by = 'title_asc' THEN mb.title_fa END ASC,
      CASE WHEN v_cf.sort_by = 'title_desc' THEN mb.title_fa END DESC,
      CASE WHEN v_cf.sort_by = 'pages_desc' THEN mb.total_page_count END DESC NULLS LAST,
      CASE WHEN v_cf.sort_by = 'pages_asc' THEN mb.total_page_count END ASC NULLS LAST,
      CASE WHEN v_cf.sort_by = 'created_desc' THEN mb.created_at END DESC NULLS LAST,
      CASE WHEN v_cf.sort_by = 'created_asc' THEN mb.created_at END ASC NULLS LAST,
      mb.title_fa ASC,
      mb.id ASC
    LIMIT v_cf.page_size
    OFFSET v_cf.offset_val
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
    (SELECT COUNT(*) FROM public.farsi_editions fe WHERE fe.book_id = p.id AND (NOT v_verified_only OR fe.is_verified = true)) AS play_count,
    COALESCE(
      (
        SELECT array_agg(DISTINCT pw)
        FROM public.farsi_editions fe
        INNER JOIN public.works w ON w.id = fe.work_id
        CROSS JOIN LATERAL unnest(w.playwright_fa) AS pw
        WHERE fe.book_id = p.id AND (NOT v_verified_only OR fe.is_verified = true)
      ),
      '{}'::text[]
    ) AS playwrights_fa,
    COALESCE(
      (
        SELECT array_agg(DISTINCT tr)
        FROM public.farsi_editions fe
        CROSS JOIN LATERAL unnest(fe.translator_fa) AS tr
        WHERE fe.book_id = p.id AND (NOT v_verified_only OR fe.is_verified = true)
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
        WHERE fe.book_id = p.id AND (NOT v_verified_only OR fe.is_verified = true)
      ),
      '[]'::json
    ) AS plays,
    (SELECT cnt FROM count_q) AS total_count
  FROM paginated p;
END;
$function$;

REVOKE ALL ON FUNCTION public.search_books_json(jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.search_books_json(jsonb) TO anon, authenticated, service_role;

-- ────────────────────────────────────────────────────────────────────────────
-- 5. Slim search_productions_json (delegates filtering to _search_filter_editions)
-- ────────────────────────────────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION public.search_productions_json(
  p_filters jsonb DEFAULT '{}'::jsonb
)
RETURNS TABLE (
  edition_id uuid,
  work_id uuid,
  title_fa text,
  original_title text,
  title_en text,
  source_language text,
  playwright_fa text[],
  playwright_latin text[],
  translator_fa text[],
  translator_latin text[],
  translated_from_language text,
  publication_status text,
  original_year integer,
  original_year_calendar text,
  synopsis text,
  cast_men integer,
  cast_women integer,
  cast_nonspecific integer,
  cast_total integer,
  duration_minutes integer,
  cast_age_groups text[],
  is_verified boolean,
  is_auto_hidden boolean,
  flag_count integer,
  can_edit_play boolean,
  premiere_year_solar integer,
  production_count bigint,
  productions json,
  edition_tags json,
  total_count bigint
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_f               jsonb := COALESCE(p_filters, '{}'::jsonb);
  v_cf              record;
  v_is_mod          boolean;
  v_user_id         uuid;
  v_email_confirmed boolean;
BEGIN
  v_is_mod := public.get_user_role() IN ('moderator'::public.user_role_enum, 'admin'::public.user_role_enum);
  v_user_id := auth.uid();
  v_email_confirmed := CASE WHEN v_user_id IS NOT NULL THEN public.is_email_confirmed() ELSE false END;

  SELECT * INTO v_cf FROM public._search_parse_common_filters(v_f);

  RETURN QUERY
  WITH matching_staged AS (
    SELECT
      e.*,
      w.original_title AS w_original_title,
      w.title_en AS w_title_en,
      w.source_language AS w_source_language,
      w.playwright_fa AS w_playwright_fa,
      COALESCE(w.playwright_latin, '{}'::text[]) AS w_playwright_latin,
      w.written_year AS w_written_year,
      w.written_year_calendar AS w_written_year_calendar,
      w.written_year_ce AS w_written_year_ce,
      (
        SELECT pr.year_solar
        FROM public.productions pr
        WHERE pr.farsi_edition_id = e.id
          AND (v_is_mod OR COALESCE(pr.is_auto_hidden, false) = false)
        ORDER BY pr.is_premiere DESC, pr.year_solar ASC NULLS LAST, pr.created_at ASC
        LIMIT 1
      ) AS prem_year_solar
    FROM public._search_filter_editions('productions', v_f, v_is_mod) mf
    INNER JOIN public.farsi_editions e ON e.id = mf.edition_id
    INNER JOIN public.works w ON w.id = mf.work_id
  ),
  count_q AS (
    SELECT COUNT(*) AS cnt FROM matching_staged
  ),
  paginated AS (
    SELECT ms.*
    FROM matching_staged ms
    ORDER BY
      CASE WHEN v_cf.sort_by = 'newest' THEN ms.prem_year_solar END DESC NULLS LAST,
      CASE WHEN v_cf.sort_by = 'oldest' THEN ms.prem_year_solar END ASC NULLS LAST,
      CASE WHEN v_cf.sort_by = 'written_year_desc' THEN COALESCE(ms.original_year_ce, ms.w_written_year_ce) END DESC NULLS LAST,
      CASE WHEN v_cf.sort_by = 'written_year_asc' THEN COALESCE(ms.original_year_ce, ms.w_written_year_ce) END ASC NULLS LAST,
      CASE WHEN v_cf.sort_by = 'title_asc' THEN ms.title_fa END ASC,
      CASE WHEN v_cf.sort_by = 'title_desc' THEN ms.title_fa END DESC,
      CASE WHEN v_cf.sort_by = 'created_desc' THEN ms.created_at END DESC NULLS LAST,
      CASE WHEN v_cf.sort_by = 'created_asc' THEN ms.created_at END ASC NULLS LAST,
      ms.created_at DESC,
      ms.id ASC
    LIMIT v_cf.page_size
    OFFSET v_cf.offset_val
  )
  SELECT
    p.id AS edition_id,
    p.work_id,
    p.title_fa,
    p.w_original_title AS original_title,
    p.w_title_en AS title_en,
    p.w_source_language AS source_language,
    p.w_playwright_fa AS playwright_fa,
    p.w_playwright_latin AS playwright_latin,
    p.translator_fa,
    COALESCE(p.translator_latin, '{}'::text[]) AS translator_latin,
    p.translated_from_language,
    p.publication_status,
    COALESCE(p.original_year, p.w_written_year) AS original_year,
    COALESCE(p.original_year_calendar, p.w_written_year_calendar) AS original_year_calendar,
    p.synopsis,
    p.cast_men,
    p.cast_women,
    p.cast_nonspecific,
    p.cast_total,
    p.duration_minutes,
    COALESCE(p.cast_age_groups, '{}'::text[]) AS cast_age_groups,
    p.is_verified,
    COALESCE(p.is_auto_hidden, false) AS is_auto_hidden,
    COALESCE(p.flag_count, 0) AS flag_count,
    (
      v_is_mod
      OR (
        v_user_id IS NOT NULL
        AND v_email_confirmed
        AND p.submitted_by = v_user_id
        AND p.is_verified = false
        AND COALESCE(p.is_auto_hidden, false) = false
      )
    ) AS can_edit_play,
    p.prem_year_solar AS premiere_year_solar,
    (
      SELECT COUNT(*)
      FROM public.productions pr
      WHERE pr.farsi_edition_id = p.id
        AND (v_is_mod OR COALESCE(pr.is_auto_hidden, false) = false)
    ) AS production_count,
    COALESCE(
      (
        SELECT json_agg(
          json_build_object(
            'id', pr.id,
            'work_id', pr.work_id,
            'farsi_edition_id', pr.farsi_edition_id,
            'director_fa', pr.director_fa,
            'cast_fa', COALESCE(pr.cast_fa, '{}'::text[]),
            'crew', COALESCE(pr.crew, '[]'::jsonb),
            'venue', pr.venue,
            'city', pr.city,
            'year_solar', pr.year_solar,
            'year_gregorian', pr.year_gregorian,
            'theater_group', pr.theater_group,
            'festival', pr.festival,
            'source_url', pr.source_url,
            'notes', pr.notes,
            'is_premiere', pr.is_premiere,
            'is_verified', pr.is_verified,
            'can_edit', (
              v_is_mod
              OR (
                v_user_id IS NOT NULL
                AND v_email_confirmed
                AND pr.submitted_by = v_user_id
                AND pr.is_verified = false
                AND COALESCE(pr.is_auto_hidden, false) = false
              )
            ),
            'created_at', pr.created_at
          )
          ORDER BY pr.is_premiere DESC, pr.year_solar ASC NULLS LAST, pr.created_at ASC
        )
        FROM public.productions pr
        WHERE pr.farsi_edition_id = p.id
          AND (v_is_mod OR COALESCE(pr.is_auto_hidden, false) = false)
      ),
      '[]'::json
    ) AS productions,
    COALESCE(
      (
        SELECT json_agg(json_build_object(
          'taxonomy_id', et.taxonomy_id,
          'taxonomy', json_build_object('id', t.id, 'label_fa', t.label_fa)
        ))
        FROM public.edition_tags et
        INNER JOIN public.taxonomy t ON t.id = et.taxonomy_id
        WHERE et.farsi_edition_id = p.id
      ),
      '[]'::json
    ) AS edition_tags,
    (SELECT cnt FROM count_q) AS total_count
  FROM paginated p;
END;
$function$;

REVOKE ALL ON FUNCTION public.search_productions_json(jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.search_productions_json(jsonb) TO anon, authenticated, service_role;
