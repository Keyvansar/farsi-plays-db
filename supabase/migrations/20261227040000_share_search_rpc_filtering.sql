-- ============================================================================
-- Share Search RPC Filtering Logic Across search_editions_json,
-- search_books_json, and search_productions_json
--
-- Consolidates the duplicated JSONB filter parsing, normalization, LIKE-pattern
-- construction, pagination clamping, Phase 2 edition visibility checks,
-- cast/duration/age-group filtering, and scoped catalog/production text
-- matching into shared internal SQL helpers (`_search_*`).
--
-- Public RPC signatures and return schemas remain unchanged, and legacy
-- positional wrappers (`search_editions`, `search_books`, `search_productions`)
-- continue to delegate directly to their single-jsonb counterparts.
-- ============================================================================

-- ────────────────────────────────────────────────────────────────────────────
-- 1. Shared Internal Helpers (service_role / internal SECURITY DEFINER only)
-- ────────────────────────────────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION public._search_parse_term(p_raw_term text)
RETURNS TABLE (
  term text,
  search_key text,
  compact_key text,
  pub_key text,
  search_pattern text,
  key_pattern text,
  compact_key_pattern text,
  pub_key_pattern text
)
LANGUAGE sql
IMMUTABLE
SET search_path TO 'public'
AS $function$
  WITH norm AS (
    SELECT
      COALESCE(public.normalize_farsi_text(COALESCE(p_raw_term, '')), '') AS v_term,
      COALESCE(public.normalize_farsi_search_key(COALESCE(p_raw_term, '')), '') AS v_key,
      COALESCE(public.normalize_farsi_compact_key(COALESCE(p_raw_term, '')), '') AS v_compact_key,
      COALESCE(public.normalize_publisher_key(COALESCE(p_raw_term, '')), '') AS v_pub_key
  )
  SELECT
    v_term AS term,
    v_key AS search_key,
    v_compact_key AS compact_key,
    v_pub_key AS pub_key,
    '%' || public.escape_like_pattern(v_term) || '%' AS search_pattern,
    '%' || public.escape_like_pattern(v_key) || '%' AS key_pattern,
    '%' || public.escape_like_pattern(v_compact_key) || '%' AS compact_key_pattern,
    '%' || public.escape_like_pattern(v_pub_key) || '%' AS pub_key_pattern
  FROM norm;
$function$;

REVOKE ALL ON FUNCTION public._search_parse_term(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public._search_parse_term(text) TO service_role;

CREATE OR REPLACE FUNCTION public._search_parse_common_filters(
  p_filters jsonb DEFAULT '{}'::jsonb
)
RETURNS TABLE (
  term text,
  search_key text,
  compact_key text,
  pub_key text,
  search_pattern text,
  key_pattern text,
  compact_key_pattern text,
  pub_key_pattern text,
  scope text,
  status text,
  source_type text,
  source_language text,
  translated_from_language text,
  sort_by text,
  verified_only boolean,
  monologue_only boolean,
  relay_translation_only boolean,
  year_min integer,
  year_max integer,
  page_count_min integer,
  page_count_max integer,
  cast_min integer,
  cast_max integer,
  duration_min integer,
  duration_max integer,
  age_groups text[],
  page_number integer,
  page_size integer,
  offset_val integer,
  written_year_min_ce integer,
  written_year_max_ce integer,
  playwrights text[],
  translators text[],
  publishers text[],
  publisher_keys text[]
)
LANGUAGE plpgsql
IMMUTABLE
SET search_path TO 'public'
AS $function$
DECLARE
  v_f              jsonb := COALESCE(p_filters, '{}'::jsonb);
  v_t              record;
  v_wy_cal         text;
  v_publishers_raw text[];
  v_page           integer;
  v_size           integer;
BEGIN
  SELECT * INTO v_t FROM public._search_parse_term(COALESCE(v_f->>'search_term', ''));

  v_page := GREATEST(1, LEAST(COALESCE(NULLIF(v_f->>'page_number', '')::integer, 1), 10000));
  v_size := GREATEST(1, LEAST(COALESCE(NULLIF(v_f->>'page_size', '')::integer, 20), 100));
  v_wy_cal := CASE WHEN lower(btrim(COALESCE(v_f->>'written_year_calendar', ''))) = 'solar' THEN 'solar' ELSE 'gregorian' END;
  v_publishers_raw := public._search_jsonb_text_array(v_f, 'publishers');

  RETURN QUERY
  SELECT
    v_t.term,
    v_t.search_key,
    v_t.compact_key,
    v_t.pub_key,
    v_t.search_pattern,
    v_t.key_pattern,
    v_t.compact_key_pattern,
    v_t.pub_key_pattern,
    COALESCE(NULLIF(btrim(COALESCE(v_f->>'search_scope', '')), ''), 'all'),
    COALESCE(NULLIF(btrim(COALESCE(v_f->>'status', '')), ''), 'all'),
    COALESCE(NULLIF(btrim(COALESCE(v_f->>'source_type', '')), ''), 'all'),
    lower(COALESCE(NULLIF(btrim(COALESCE(v_f->>'source_language_filter', v_f->>'source_language', '')), ''), 'all')),
    lower(COALESCE(NULLIF(btrim(COALESCE(v_f->>'translated_from_language_filter', '')), ''), 'all')),
    COALESCE(NULLIF(btrim(COALESCE(v_f->>'sort_by', '')), ''), 'newest'),
    COALESCE((v_f->>'verified_only')::boolean, false),
    COALESCE((v_f->>'monologue_only')::boolean, false),
    COALESCE((v_f->>'relay_translation_only')::boolean, false),
    NULLIF(v_f->>'year_min', '')::integer,
    NULLIF(v_f->>'year_max', '')::integer,
    NULLIF(v_f->>'page_count_min', '')::integer,
    NULLIF(v_f->>'page_count_max', '')::integer,
    NULLIF(v_f->>'cast_min', '')::integer,
    NULLIF(v_f->>'cast_max', '')::integer,
    NULLIF(v_f->>'duration_min', '')::integer,
    NULLIF(v_f->>'duration_max', '')::integer,
    public._search_jsonb_text_array(v_f, 'age_groups'),
    v_page,
    v_size,
    (v_page - 1) * v_size,
    public.to_canonical_year_ce(NULLIF(v_f->>'written_year_min', '')::integer, v_wy_cal, NULL),
    public.to_canonical_year_ce(NULLIF(v_f->>'written_year_max', '')::integer, v_wy_cal, NULL),
    public._search_normalize_text_array(public._search_jsonb_text_array(v_f, 'playwrights')),
    public._search_normalize_text_array(public._search_jsonb_text_array(v_f, 'translators')),
    public._search_normalize_text_array(v_publishers_raw),
    public._search_normalize_publisher_keys(v_publishers_raw);
END;
$function$;

REVOKE ALL ON FUNCTION public._search_parse_common_filters(jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public._search_parse_common_filters(jsonb) TO service_role;

CREATE OR REPLACE FUNCTION public._search_is_edition_visible(
  p_is_mod boolean,
  p_verified_only boolean,
  p_is_verified boolean,
  p_publication_status text,
  p_submitted_by uuid,
  p_is_auto_hidden boolean
)
RETURNS boolean
LANGUAGE sql
IMMUTABLE
SET search_path TO 'public'
AS $function$
  SELECT
    (NOT COALESCE(p_verified_only, false) AND COALESCE(p_is_mod, false))
    OR COALESCE(p_is_verified, false) = true
    OR (
      NOT COALESCE(p_verified_only, false)
      AND (p_publication_status = 'staged_unpublished' OR p_publication_status = 'unproduced')
      AND p_submitted_by IS NOT NULL
      AND COALESCE(p_is_auto_hidden, false) = false
    );
$function$;

REVOKE ALL ON FUNCTION public._search_is_edition_visible(boolean, boolean, boolean, text, uuid, boolean) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public._search_is_edition_visible(boolean, boolean, boolean, text, uuid, boolean) TO service_role;

CREATE OR REPLACE FUNCTION public._search_matches_cast_duration(
  p_cast_total integer,
  p_duration_minutes integer,
  p_cast_age_groups text[],
  p_cast_min integer,
  p_cast_max integer,
  p_duration_min integer,
  p_duration_max integer,
  p_age_groups text[]
)
RETURNS boolean
LANGUAGE sql
IMMUTABLE
SET search_path TO 'public'
AS $function$
  SELECT
    (p_cast_min IS NULL OR p_cast_total >= p_cast_min)
    AND (p_cast_max IS NULL OR p_cast_total <= p_cast_max)
    AND (p_duration_min IS NULL OR p_duration_minutes >= p_duration_min)
    AND (p_duration_max IS NULL OR p_duration_minutes <= p_duration_max)
    AND (
      array_length(p_age_groups, 1) IS NULL
      OR COALESCE(p_cast_age_groups, '{}'::text[]) && p_age_groups
    );
$function$;

REVOKE ALL ON FUNCTION public._search_matches_cast_duration(
  integer, integer, text[], integer, integer, integer, integer, text[]
) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public._search_matches_cast_duration(
  integer, integer, text[], integer, integer, integer, integer, text[]
) TO service_role;

CREATE OR REPLACE FUNCTION public._search_matches_catalog_text(
  p_term text,
  p_scope text,
  p_search_pattern text,
  p_key_pattern text,
  p_compact_key text,
  p_compact_key_pattern text,
  p_pub_key text,
  p_pub_key_pattern text,
  p_edition_title_fa text,
  p_work_original_title text,
  p_work_title_en text,
  p_book_title_fa text,
  p_work_alternative_titles text[],
  p_edition_publisher text,
  p_book_publisher text,
  p_playwright_fa text[],
  p_playwright_latin text[],
  p_playwright_aliases text[],
  p_translator_fa text[],
  p_translator_latin text[],
  p_edition_synopsis text,
  p_edition_collection_title text,
  p_book_isbn text,
  p_include_synopsis_in_all boolean,
  p_include_book_publisher_in_all boolean
)
RETURNS boolean
LANGUAGE sql
IMMUTABLE
SET search_path TO 'public'
AS $function$
  SELECT
    p_term = ''
    OR (p_scope = 'title' AND (
      public._search_matches_text(p_edition_title_fa, p_search_pattern, p_key_pattern, p_compact_key, p_compact_key_pattern)
      OR public._search_matches_text(p_work_original_title, p_search_pattern, p_key_pattern, p_compact_key, p_compact_key_pattern)
      OR (p_work_title_en IS NOT NULL AND p_work_title_en ILIKE p_search_pattern ESCAPE '\')
      OR public._search_matches_text(p_book_title_fa, p_search_pattern, p_key_pattern, p_compact_key, p_compact_key_pattern)
      OR public._search_matches_text_array(p_work_alternative_titles, p_search_pattern, p_key_pattern, p_compact_key, p_compact_key_pattern)
    ))
    OR (p_scope = 'publisher' AND (
      public._search_matches_text(p_edition_publisher, p_search_pattern, p_key_pattern, p_compact_key, p_compact_key_pattern)
      OR public._search_matches_text(p_book_publisher, p_search_pattern, p_key_pattern, p_compact_key, p_compact_key_pattern)
      OR (
        p_pub_key <> '' AND (
          (p_edition_publisher IS NOT NULL AND COALESCE(public.normalize_publisher_key(p_edition_publisher), '') ILIKE p_pub_key_pattern ESCAPE '\')
          OR (p_book_publisher IS NOT NULL AND COALESCE(public.normalize_publisher_key(p_book_publisher), '') ILIKE p_pub_key_pattern ESCAPE '\')
        )
      )
    ))
    OR (p_scope = 'synopsis' AND (
      p_edition_synopsis IS NOT NULL
      AND public._search_matches_text(COALESCE(public.normalize_farsi_text(p_edition_synopsis), ''), p_search_pattern, p_key_pattern, p_compact_key, p_compact_key_pattern)
    ))
    OR (p_scope = 'author' AND (
      public._search_matches_text_array(p_playwright_fa, p_search_pattern, p_key_pattern, p_compact_key, p_compact_key_pattern)
      OR EXISTS (SELECT 1 FROM unnest(COALESCE(p_playwright_latin, '{}'::text[])) AS pl WHERE pl ILIKE p_search_pattern ESCAPE '\')
      OR public._search_matches_text_array(p_playwright_aliases, p_search_pattern, p_key_pattern, p_compact_key, p_compact_key_pattern)
    ))
    OR (p_scope = 'translator' AND (
      public._search_matches_text_array(p_translator_fa, p_search_pattern, p_key_pattern, p_compact_key, p_compact_key_pattern)
      OR EXISTS (SELECT 1 FROM unnest(COALESCE(p_translator_latin, '{}'::text[])) AS tl WHERE tl ILIKE p_search_pattern ESCAPE '\')
    ))
    OR (p_scope = 'all' AND (
      public._search_matches_text(p_edition_title_fa, p_search_pattern, p_key_pattern, p_compact_key, p_compact_key_pattern)
      OR public._search_matches_text(p_work_original_title, p_search_pattern, p_key_pattern, p_compact_key, p_compact_key_pattern)
      OR (p_work_title_en IS NOT NULL AND p_work_title_en ILIKE p_search_pattern ESCAPE '\')
      OR public._search_matches_text(p_book_title_fa, p_search_pattern, p_key_pattern, p_compact_key, p_compact_key_pattern)
      OR public._search_matches_text_array(p_work_alternative_titles, p_search_pattern, p_key_pattern, p_compact_key, p_compact_key_pattern)
      OR public._search_matches_text(p_edition_publisher, p_search_pattern, p_key_pattern, p_compact_key, p_compact_key_pattern)
      OR (
        p_pub_key <> ''
        AND p_edition_publisher IS NOT NULL
        AND COALESCE(public.normalize_publisher_key(p_edition_publisher), '') ILIKE p_pub_key_pattern ESCAPE '\'
      )
      OR (
        p_include_book_publisher_in_all AND (
          public._search_matches_text(p_book_publisher, p_search_pattern, p_key_pattern, p_compact_key, p_compact_key_pattern)
          OR (
            p_pub_key <> ''
            AND p_book_publisher IS NOT NULL
            AND COALESCE(public.normalize_publisher_key(p_book_publisher), '') ILIKE p_pub_key_pattern ESCAPE '\'
          )
        )
      )
      OR (
        p_include_synopsis_in_all
        AND p_edition_synopsis IS NOT NULL
        AND public._search_matches_text(COALESCE(public.normalize_farsi_text(p_edition_synopsis), ''), p_search_pattern, p_key_pattern, p_compact_key, p_compact_key_pattern)
      )
      OR public._search_matches_text(p_edition_collection_title, p_search_pattern, p_key_pattern, p_compact_key, p_compact_key_pattern)
      OR (p_book_isbn IS NOT NULL AND p_book_isbn ILIKE p_search_pattern ESCAPE '\')
      OR public._search_matches_text_array(p_playwright_fa, p_search_pattern, p_key_pattern, p_compact_key, p_compact_key_pattern)
      OR EXISTS (SELECT 1 FROM unnest(COALESCE(p_playwright_latin, '{}'::text[])) AS pl WHERE pl ILIKE p_search_pattern ESCAPE '\')
      OR public._search_matches_text_array(p_playwright_aliases, p_search_pattern, p_key_pattern, p_compact_key, p_compact_key_pattern)
      OR public._search_matches_text_array(p_translator_fa, p_search_pattern, p_key_pattern, p_compact_key, p_compact_key_pattern)
      OR EXISTS (SELECT 1 FROM unnest(COALESCE(p_translator_latin, '{}'::text[])) AS tl WHERE tl ILIKE p_search_pattern ESCAPE '\')
    ));
$function$;

REVOKE ALL ON FUNCTION public._search_matches_catalog_text(
  text, text, text, text, text, text, text, text,
  text, text, text, text, text[], text, text,
  text[], text[], text[], text[], text[],
  text, text, text, boolean, boolean
) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public._search_matches_catalog_text(
  text, text, text, text, text, text, text, text,
  text, text, text, text, text[], text, text,
  text[], text[], text[], text[], text[],
  text, text, text, boolean, boolean
) TO service_role;

CREATE OR REPLACE FUNCTION public._search_matches_production_text(
  p_edition_id uuid,
  p_is_mod boolean,
  p_search_pattern text,
  p_key_pattern text,
  p_compact_key text,
  p_compact_key_pattern text,
  p_include_extended_fields boolean DEFAULT false
)
RETURNS boolean
LANGUAGE sql
STABLE
SET search_path TO 'public'
AS $function$
  SELECT EXISTS (
    SELECT 1
    FROM public.productions pr
    WHERE pr.farsi_edition_id = p_edition_id
      AND (p_is_mod OR COALESCE(pr.is_auto_hidden, false) = false)
      AND (
        public._search_matches_text(pr.venue, p_search_pattern, p_key_pattern, p_compact_key, p_compact_key_pattern)
        OR public._search_matches_text(pr.city, p_search_pattern, p_key_pattern, p_compact_key, p_compact_key_pattern)
        OR public._search_matches_text(pr.festival, p_search_pattern, p_key_pattern, p_compact_key, p_compact_key_pattern)
        OR (
          p_include_extended_fields
          AND public._search_matches_text(pr.theater_group, p_search_pattern, p_key_pattern, p_compact_key, p_compact_key_pattern)
        )
        OR public._search_matches_text_array(pr.director_fa, p_search_pattern, p_key_pattern, p_compact_key, p_compact_key_pattern)
        OR public._search_matches_text_array(pr.cast_fa, p_search_pattern, p_key_pattern, p_compact_key, p_compact_key_pattern)
        OR EXISTS (
          SELECT 1
          FROM jsonb_array_elements(COALESCE(pr.crew, '[]'::jsonb)) AS cr
          WHERE public._search_matches_text(cr->>'name', p_search_pattern, p_key_pattern, p_compact_key, p_compact_key_pattern)
             OR (p_include_extended_fields AND COALESCE(cr->>'role', '') ILIKE p_search_pattern ESCAPE '\')
        )
      )
  );
$function$;

REVOKE ALL ON FUNCTION public._search_matches_production_text(
  uuid, boolean, text, text, text, text, boolean
) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public._search_matches_production_text(
  uuid, boolean, text, text, text, text, boolean
) TO service_role;

-- ────────────────────────────────────────────────────────────────────────────
-- 2. Refactored search_editions_json (using shared helpers)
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
  v_f                      jsonb := COALESCE(p_filters, '{}'::jsonb);
  v_cf                     record;
  v_is_mod                 boolean;
  v_group_by_work          boolean;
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
BEGIN
  v_is_mod := public.get_user_role() IN ('moderator'::public.user_role_enum, 'admin'::public.user_role_enum);
  SELECT * INTO v_cf FROM public._search_parse_common_filters(v_f);

  v_group_by_work := COALESCE((v_f->>'group_by_work')::boolean, false);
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

  RETURN QUERY
  WITH filtered_editions AS (
    SELECT DISTINCT
      e.*,
      (
        SELECT pr.year_solar
        FROM public.productions pr
        WHERE pr.farsi_edition_id = e.id
          AND (v_is_mod OR COALESCE(pr.is_auto_hidden, false) = false)
        ORDER BY pr.is_premiere DESC, pr.year_solar ASC NULLS LAST, pr.created_at ASC
        LIMIT 1
      ) AS premiere_year_solar
    FROM public.farsi_editions e
    INNER JOIN public.works w ON w.id = e.work_id
    LEFT JOIN public.books b ON b.id = e.book_id
    WHERE public._search_is_edition_visible(
      v_is_mod, v_cf.verified_only, e.is_verified,
      e.publication_status, e.submitted_by, e.is_auto_hidden
    )
    AND public._search_matches_work_filters(
      w.source_language, w.playwright_fa, w.playwright_latin, w.playwright_aliases,
      e.translated_from_language, w.written_year_ce, e.original_year_ce,
      v_cf.source_type, v_cf.source_language, v_cf.relay_translation_only,
      v_cf.translated_from_language, v_cf.playwrights, v_cf.written_year_min_ce, v_cf.written_year_max_ce
    )
    AND public._search_matches_publisher_filters(e.publisher, b.publisher, v_cf.publishers, v_cf.publisher_keys)
    AND (array_length(v_cf.translators, 1) IS NULL OR e.translator_fa && v_cf.translators OR COALESCE(e.translator_latin, '{}'::text[]) && v_cf.translators)
    AND (NOT v_has_synopsis OR (e.synopsis IS NOT NULL AND e.synopsis <> ''))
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
            AND (v_is_mod OR COALESCE(pr_y.is_auto_hidden, false) = false)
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
            AND (v_is_mod OR COALESCE(pr_y.is_auto_hidden, false) = false)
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
    AND public._search_matches_cast_duration(
      e.cast_total, e.duration_minutes, e.cast_age_groups,
      v_cf.cast_min, v_cf.cast_max, v_cf.duration_min, v_cf.duration_max, v_cf.age_groups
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
      public._search_matches_catalog_text(
        v_cf.term, v_cf.scope, v_cf.search_pattern, v_cf.key_pattern,
        v_cf.compact_key, v_cf.compact_key_pattern, v_cf.pub_key, v_cf.pub_key_pattern,
        e.title_fa, w.original_title, w.title_en, b.title_fa, w.alternative_titles,
        e.publisher, b.publisher,
        w.playwright_fa, w.playwright_latin, w.playwright_aliases,
        e.translator_fa, e.translator_latin,
        e.synopsis, e.collection_title, NULL,
        true, false
      )
      OR (
        v_cf.term <> ''
        AND v_cf.scope = 'all'
        AND public._search_matches_production_text(
          e.id, v_is_mod, v_cf.search_pattern, v_cf.key_pattern,
          v_cf.compact_key, v_cf.compact_key_pattern, false
        )
      )
    )
    AND (
      array_length(v_tags, 1) IS NULL OR
      (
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
          AND public._search_is_edition_visible(
            v_is_mod, v_cf.verified_only, fe_m.is_verified,
            fe_m.publication_status, fe_m.submitted_by, fe_m.is_auto_hidden
          )
      ) > 1
    )
    AND (
      NOT v_has_productions
      OR EXISTS (
        SELECT 1
        FROM public.productions pr_h
        WHERE (pr_h.farsi_edition_id = e.id OR pr_h.work_id = e.work_id)
          AND (v_is_mod OR COALESCE(pr_h.is_auto_hidden, false) = false)
      )
    )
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
        AND public._search_is_edition_visible(
          v_is_mod, v_cf.verified_only, fe2.is_verified,
          fe2.publication_status, fe2.submitted_by, fe2.is_auto_hidden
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
-- 3. Refactored search_books_json (using shared helpers)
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
  v_f               jsonb := COALESCE(p_filters, '{}'::jsonb);
  v_cf              record;
  v_verified_only   boolean;
  v_collection_only boolean;
BEGIN
  SELECT * INTO v_cf FROM public._search_parse_common_filters(v_f);

  v_verified_only := v_cf.verified_only;
  IF v_verified_only = false
     AND public.get_user_role() NOT IN ('moderator'::public.user_role_enum, 'admin'::public.user_role_enum)
  THEN
    v_verified_only := true;
  END IF;

  v_collection_only := COALESCE((v_f->>'collection_only')::boolean, false);

  RETURN QUERY
  WITH matching_books AS (
    SELECT DISTINCT b.*
    FROM public.books b
    INNER JOIN public.farsi_editions e ON e.book_id = b.id
    INNER JOIN public.works w ON w.id = e.work_id
    WHERE (NOT v_verified_only OR e.is_verified = true)
      AND (NOT v_collection_only OR b.is_collection = true)
      AND (v_cf.status = 'all' OR b.publication_status = v_cf.status)
      AND (v_cf.year_min IS NULL OR b.publication_year_solar >= v_cf.year_min)
      AND (v_cf.year_max IS NULL OR b.publication_year_solar <= v_cf.year_max)
      AND (v_cf.page_count_min IS NULL OR b.total_page_count >= v_cf.page_count_min)
      AND (v_cf.page_count_max IS NULL OR b.total_page_count <= v_cf.page_count_max)
      AND public._search_matches_work_filters(
        w.source_language, w.playwright_fa, w.playwright_latin, w.playwright_aliases,
        e.translated_from_language, w.written_year_ce, e.original_year_ce,
        v_cf.source_type, v_cf.source_language, v_cf.relay_translation_only,
        v_cf.translated_from_language, v_cf.playwrights, v_cf.written_year_min_ce, v_cf.written_year_max_ce
      )
      AND public._search_matches_publisher_filters(e.publisher, b.publisher, v_cf.publishers, v_cf.publisher_keys)
      AND (array_length(v_cf.translators, 1) IS NULL OR e.translator_fa && v_cf.translators OR COALESCE(e.translator_latin, '{}'::text[]) && v_cf.translators)
      AND public._search_matches_catalog_text(
        v_cf.term, v_cf.scope, v_cf.search_pattern, v_cf.key_pattern,
        v_cf.compact_key, v_cf.compact_key_pattern, v_cf.pub_key, v_cf.pub_key_pattern,
        e.title_fa, w.original_title, w.title_en, b.title_fa, NULL,
        NULL, b.publisher,
        w.playwright_fa, w.playwright_latin, w.playwright_aliases,
        e.translator_fa, e.translator_latin,
        e.synopsis, NULL, b.isbn,
        false, true
      )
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
-- 4. Refactored search_productions_json (using shared helpers)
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
  v_city_t          record;
  v_dir_t           record;
  v_fest_t          record;
  v_is_mod          boolean;
  v_user_id         uuid;
  v_email_confirmed boolean;
BEGIN
  v_is_mod := public.get_user_role() IN ('moderator'::public.user_role_enum, 'admin'::public.user_role_enum);
  v_user_id := auth.uid();
  v_email_confirmed := CASE WHEN v_user_id IS NOT NULL THEN public.is_email_confirmed() ELSE false END;

  SELECT * INTO v_cf FROM public._search_parse_common_filters(v_f);
  SELECT * INTO v_city_t FROM public._search_parse_term(COALESCE(v_f->>'city_filter', ''));
  SELECT * INTO v_dir_t FROM public._search_parse_term(COALESCE(v_f->>'director_filter', ''));
  SELECT * INTO v_fest_t FROM public._search_parse_term(COALESCE(v_f->>'festival_filter', ''));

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
    FROM public.farsi_editions e
    INNER JOIN public.works w ON w.id = e.work_id
    WHERE e.publication_status = 'staged_unpublished'
      AND public._search_is_edition_visible(
        v_is_mod, v_cf.verified_only, e.is_verified,
        e.publication_status, e.submitted_by, e.is_auto_hidden
      )
      AND public._search_matches_work_filters(
        w.source_language, w.playwright_fa, w.playwright_latin, w.playwright_aliases,
        e.translated_from_language, w.written_year_ce, e.original_year_ce,
        v_cf.source_type, v_cf.source_language, v_cf.relay_translation_only,
        v_cf.translated_from_language, v_cf.playwrights, v_cf.written_year_min_ce, v_cf.written_year_max_ce
      )
      AND public._search_matches_cast_duration(
        e.cast_total, e.duration_minutes, e.cast_age_groups,
        v_cf.cast_min, v_cf.cast_max, v_cf.duration_min, v_cf.duration_max, v_cf.age_groups
      )
      AND (NOT v_cf.monologue_only OR e.cast_total = 1)
      AND (
        v_cf.year_min IS NULL OR EXISTS (
          SELECT 1 FROM public.productions pr
          WHERE pr.farsi_edition_id = e.id
            AND (v_is_mod OR COALESCE(pr.is_auto_hidden, false) = false)
            AND pr.year_solar >= v_cf.year_min
        )
      )
      AND (
        v_cf.year_max IS NULL OR EXISTS (
          SELECT 1 FROM public.productions pr
          WHERE pr.farsi_edition_id = e.id
            AND (v_is_mod OR COALESCE(pr.is_auto_hidden, false) = false)
            AND pr.year_solar <= v_cf.year_max
        )
      )
      AND (
        v_city_t.term = '' OR EXISTS (
          SELECT 1 FROM public.productions pr
          WHERE pr.farsi_edition_id = e.id
            AND (v_is_mod OR COALESCE(pr.is_auto_hidden, false) = false)
            AND (
              COALESCE(public.normalize_farsi_search_key(pr.city), '') ILIKE v_city_t.key_pattern ESCAPE '\'
              OR (char_length(v_city_t.compact_key) >= 3 AND COALESCE(public.normalize_farsi_compact_key(pr.city), '') ILIKE v_city_t.compact_key_pattern ESCAPE '\')
            )
        )
      )
      AND (
        v_dir_t.term = '' OR EXISTS (
          SELECT 1 FROM public.productions pr, LATERAL unnest(pr.director_fa) AS d
          WHERE pr.farsi_edition_id = e.id
            AND (v_is_mod OR COALESCE(pr.is_auto_hidden, false) = false)
            AND (
              COALESCE(public.normalize_farsi_search_key(d), '') ILIKE v_dir_t.key_pattern ESCAPE '\'
              OR (char_length(v_dir_t.compact_key) >= 3 AND COALESCE(public.normalize_farsi_compact_key(d), '') ILIKE v_dir_t.compact_key_pattern ESCAPE '\')
            )
        )
      )
      AND (
        v_fest_t.term = '' OR EXISTS (
          SELECT 1 FROM public.productions pr
          WHERE pr.farsi_edition_id = e.id
            AND (v_is_mod OR COALESCE(pr.is_auto_hidden, false) = false)
            AND (
              COALESCE(public.normalize_farsi_search_key(pr.festival), '') ILIKE v_fest_t.key_pattern ESCAPE '\'
              OR (char_length(v_fest_t.compact_key) >= 3 AND COALESCE(public.normalize_farsi_compact_key(pr.festival), '') ILIKE v_fest_t.compact_key_pattern ESCAPE '\')
            )
        )
      )
      AND (
        v_cf.term = ''
        OR public._search_matches_catalog_text(
          v_cf.term, 'all', v_cf.search_pattern, v_cf.key_pattern,
          v_cf.compact_key, v_cf.compact_key_pattern, v_cf.pub_key, v_cf.pub_key_pattern,
          e.title_fa, w.original_title, w.title_en, NULL, NULL,
          NULL, NULL,
          w.playwright_fa, w.playwright_latin, w.playwright_aliases,
          e.translator_fa, e.translator_latin,
          NULL, NULL, NULL,
          false, false
        )
        OR public._search_matches_production_text(
          e.id, v_is_mod, v_cf.search_pattern, v_cf.key_pattern,
          v_cf.compact_key, v_cf.compact_key_pattern, true
        )
      )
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
