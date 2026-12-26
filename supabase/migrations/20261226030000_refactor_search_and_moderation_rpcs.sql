-- ============================================================================
-- Refactor Search & Moderation SQL RPCs for Maintainability
-- 1. Introduces shared internal search helper functions (_search_*) to
--    eliminate duplicated Farsi/compact-key matching, array normalization,
--    and work-level filter logic across search_editions, search_books, and
--    search_productions.
-- 2. Adds single-jsonb-parameter search RPCs:
--      - public.search_editions_json(p_filters jsonb)
--      - public.search_books_json(p_filters jsonb)
--      - public.search_productions_json(p_filters jsonb)
--    and converts legacy multi-parameter search_editions / search_books /
--    search_productions into thin backward-compatible wrappers.
-- 3. Decomposes approve_pending_submission into focused internal helpers
--    (_approve_new_edition_submission, _approve_edition_field_edit) while
--    preserving all security, locking, and audit invariants.
-- ============================================================================

-- ────────────────────────────────────────────────────────────────────────────
-- 1. Shared Internal Search Filter & Text Matching Helpers
-- ────────────────────────────────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION public._search_normalize_text_array(p_items text[])
RETURNS text[]
LANGUAGE sql
IMMUTABLE
SET search_path TO 'public'
AS $function$
  SELECT COALESCE(
    ARRAY(
      SELECT DISTINCT n
      FROM unnest(COALESCE(p_items, '{}'::text[])) AS x,
           LATERAL (SELECT COALESCE(public.normalize_farsi_text(x), '') AS n) s
      WHERE n <> ''
    ),
    '{}'::text[]
  );
$function$;

REVOKE ALL ON FUNCTION public._search_normalize_text_array(text[]) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public._search_normalize_text_array(text[]) TO service_role;

CREATE OR REPLACE FUNCTION public._search_normalize_publisher_keys(p_items text[])
RETURNS text[]
LANGUAGE sql
IMMUTABLE
SET search_path TO 'public'
AS $function$
  SELECT COALESCE(
    ARRAY(
      SELECT DISTINCT k
      FROM unnest(COALESCE(p_items, '{}'::text[])) AS x,
           LATERAL (SELECT COALESCE(public.normalize_publisher_key(x), '') AS k) s
      WHERE k <> ''
    ),
    '{}'::text[]
  );
$function$;

REVOKE ALL ON FUNCTION public._search_normalize_publisher_keys(text[]) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public._search_normalize_publisher_keys(text[]) TO service_role;

CREATE OR REPLACE FUNCTION public._search_jsonb_text_array(p_filters jsonb, p_key text)
RETURNS text[]
LANGUAGE sql
IMMUTABLE
SET search_path TO 'public'
AS $function$
  SELECT CASE
    WHEN p_filters IS NOT NULL
      AND p_filters ? p_key
      AND jsonb_typeof(p_filters -> p_key) = 'array'
    THEN COALESCE(
      (SELECT array_agg(val) FROM jsonb_array_elements_text(p_filters -> p_key) AS val),
      '{}'::text[]
    )
    ELSE '{}'::text[]
  END;
$function$;

REVOKE ALL ON FUNCTION public._search_jsonb_text_array(jsonb, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public._search_jsonb_text_array(jsonb, text) TO service_role;

CREATE OR REPLACE FUNCTION public._search_jsonb_uuid_array(p_filters jsonb, p_key text)
RETURNS uuid[]
LANGUAGE sql
IMMUTABLE
SET search_path TO 'public'
AS $function$
  SELECT CASE
    WHEN p_filters IS NOT NULL
      AND p_filters ? p_key
      AND jsonb_typeof(p_filters -> p_key) = 'array'
    THEN COALESCE(
      (
        SELECT array_agg(val::uuid)
        FROM jsonb_array_elements_text(p_filters -> p_key) AS val
        WHERE btrim(COALESCE(val, '')) <> ''
      ),
      '{}'::uuid[]
    )
    ELSE '{}'::uuid[]
  END;
$function$;

REVOKE ALL ON FUNCTION public._search_jsonb_uuid_array(jsonb, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public._search_jsonb_uuid_array(jsonb, text) TO service_role;

CREATE OR REPLACE FUNCTION public._search_matches_text(
  p_value text,
  p_search_pattern text,
  p_key_pattern text,
  p_compact_key text,
  p_compact_key_pattern text
)
RETURNS boolean
LANGUAGE sql
IMMUTABLE
SET search_path TO 'public'
AS $function$
  SELECT p_value IS NOT NULL AND (
    p_value ILIKE p_search_pattern ESCAPE '\'
    OR COALESCE(public.normalize_farsi_search_key(p_value), '') ILIKE p_key_pattern ESCAPE '\'
    OR (
      char_length(p_compact_key) >= 3
      AND COALESCE(public.normalize_farsi_compact_key(p_value), '') ILIKE p_compact_key_pattern ESCAPE '\'
    )
  );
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
LANGUAGE sql
IMMUTABLE
SET search_path TO 'public'
AS $function$
  SELECT EXISTS (
    SELECT 1
    FROM unnest(COALESCE(p_values, '{}'::text[])) AS elem
    WHERE public._search_matches_text(
      elem,
      p_search_pattern,
      p_key_pattern,
      p_compact_key,
      p_compact_key_pattern
    )
  );
$function$;

REVOKE ALL ON FUNCTION public._search_matches_text_array(text[], text, text, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public._search_matches_text_array(text[], text, text, text, text) TO service_role;

CREATE OR REPLACE FUNCTION public._search_matches_work_filters(
  p_work_source_language text,
  p_playwright_fa text[],
  p_playwright_latin text[],
  p_playwright_aliases text[],
  p_edition_translated_from text,
  p_work_written_year_ce integer,
  p_edition_original_year_ce integer,
  p_source_type text,
  p_filter_source_language text,
  p_relay_translation_only boolean,
  p_filter_translated_from text,
  p_filter_playwrights text[],
  p_wy_min_ce integer,
  p_wy_max_ce integer
)
RETURNS boolean
LANGUAGE sql
IMMUTABLE
SET search_path TO 'public'
AS $function$
  SELECT
    (
      p_wy_min_ce IS NULL
      OR COALESCE(p_edition_original_year_ce, p_work_written_year_ce) >= p_wy_min_ce
    )
    AND (
      p_wy_max_ce IS NULL
      OR COALESCE(p_edition_original_year_ce, p_work_written_year_ce) <= p_wy_max_ce
    )
    AND (
      p_source_type = 'all'
      OR (p_source_type = 'fa' AND p_work_source_language = 'fa')
      OR (p_source_type = 'translated' AND p_work_source_language <> 'fa')
    )
    AND (
      p_filter_source_language = 'all'
      OR lower(COALESCE(p_work_source_language, '')) = p_filter_source_language
    )
    AND (
      NOT COALESCE(p_relay_translation_only, false)
      OR p_edition_translated_from IS NOT NULL
    )
    AND (
      p_filter_translated_from = 'all'
      OR lower(COALESCE(p_edition_translated_from, '')) = p_filter_translated_from
    )
    AND (
      array_length(p_filter_playwrights, 1) IS NULL
      OR COALESCE(p_playwright_fa, '{}'::text[]) && p_filter_playwrights
      OR COALESCE(p_playwright_latin, '{}'::text[]) && p_filter_playwrights
      OR COALESCE(p_playwright_aliases, '{}'::text[]) && p_filter_playwrights
    );
$function$;

REVOKE ALL ON FUNCTION public._search_matches_work_filters(
  text, text[], text[], text[], text, integer, integer,
  text, text, boolean, text, text[], integer, integer
) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public._search_matches_work_filters(
  text, text[], text[], text[], text, integer, integer,
  text, text, boolean, text, text[], integer, integer
) TO service_role;

CREATE OR REPLACE FUNCTION public._search_matches_publisher_filters(
  p_edition_publisher text,
  p_book_publisher text,
  p_publishers text[],
  p_publisher_keys text[]
)
RETURNS boolean
LANGUAGE sql
IMMUTABLE
SET search_path TO 'public'
AS $function$
  SELECT
    array_length(p_publishers, 1) IS NULL
    OR COALESCE(public.normalize_farsi_text(p_edition_publisher), '') = ANY(p_publishers)
    OR COALESCE(public.normalize_farsi_text(p_book_publisher), '') = ANY(p_publishers)
    OR (
      array_length(p_publisher_keys, 1) IS NOT NULL
      AND (
        COALESCE(public.normalize_publisher_key(p_edition_publisher), '') = ANY(p_publisher_keys)
        OR COALESCE(public.normalize_publisher_key(p_book_publisher), '') = ANY(p_publisher_keys)
      )
    );
$function$;

REVOKE ALL ON FUNCTION public._search_matches_publisher_filters(text, text, text[], text[]) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public._search_matches_publisher_filters(text, text, text[], text[]) TO service_role;

-- ────────────────────────────────────────────────────────────────────────────
-- 2. Single-JSONB Search RPCs: search_editions_json, search_books_json,
--    search_productions_json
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
  v_f                        jsonb := COALESCE(p_filters, '{}'::jsonb);
  v_is_mod                   boolean;
  v_raw_term                 text;
  v_term                     text;
  v_key                      text;
  v_compact_key              text;
  v_pub_key                  text;
  v_scope                    text;
  v_status                   text;
  v_source_type              text;
  v_source_language          text;
  v_translated_from_language text;
  v_sort_by                  text;
  v_group_by_work            boolean;
  v_verified_only            boolean;
  v_has_synopsis             boolean;
  v_in_collection            boolean;
  v_has_links                boolean;
  v_monologue_only           boolean;
  v_multiple_editions_only   boolean;
  v_has_productions          boolean;
  v_relay_translation_only   boolean;
  v_year_min                 integer;
  v_year_max                 integer;
  v_page_count_min           integer;
  v_page_count_max           integer;
  v_cast_min                 integer;
  v_cast_max                 integer;
  v_cast_women_min           integer;
  v_cast_women_max           integer;
  v_cast_men_min             integer;
  v_cast_men_max             integer;
  v_cast_nonspecific_min     integer;
  v_cast_nonspecific_max     integer;
  v_duration_min             integer;
  v_duration_max             integer;
  v_age_groups               text[];
  v_tags                     uuid[];
  v_page                     integer;
  v_size                     integer;
  offset_val                 integer;
  search_pattern             text;
  key_pattern                text;
  compact_key_pattern        text;
  pub_key_pattern            text;
  v_playwrights              text[];
  v_translators              text[];
  v_publishers_raw           text[];
  v_publishers               text[];
  v_publisher_keys           text[];
  v_wy_cal                   text;
  v_wy_min_greg              integer;
  v_wy_max_greg              integer;
BEGIN
  v_is_mod := public.get_user_role() IN ('moderator'::public.user_role_enum, 'admin'::public.user_role_enum);

  v_raw_term := COALESCE(v_f->>'search_term', '');
  v_term := COALESCE(public.normalize_farsi_text(v_raw_term), '');
  v_key := COALESCE(public.normalize_farsi_search_key(v_raw_term), '');
  v_compact_key := COALESCE(public.normalize_farsi_compact_key(v_raw_term), '');
  v_pub_key := COALESCE(public.normalize_publisher_key(v_raw_term), '');

  v_scope := COALESCE(NULLIF(btrim(COALESCE(v_f->>'search_scope', '')), ''), 'all');
  v_status := COALESCE(NULLIF(btrim(COALESCE(v_f->>'status', '')), ''), 'all');
  v_source_type := COALESCE(NULLIF(btrim(COALESCE(v_f->>'source_type', '')), ''), 'all');
  v_source_language := lower(COALESCE(NULLIF(btrim(COALESCE(v_f->>'source_language', '')), ''), 'all'));
  v_translated_from_language := lower(COALESCE(NULLIF(btrim(COALESCE(v_f->>'translated_from_language_filter', '')), ''), 'all'));
  v_sort_by := COALESCE(NULLIF(btrim(COALESCE(v_f->>'sort_by', '')), ''), 'newest');

  v_group_by_work := COALESCE((v_f->>'group_by_work')::boolean, false);
  v_verified_only := COALESCE((v_f->>'verified_only')::boolean, false);
  v_has_synopsis := COALESCE((v_f->>'has_synopsis')::boolean, false);
  v_in_collection := COALESCE((v_f->>'in_collection')::boolean, false);
  v_has_links := COALESCE((v_f->>'has_links')::boolean, false);
  v_monologue_only := COALESCE((v_f->>'monologue_only')::boolean, false);
  v_multiple_editions_only := COALESCE((v_f->>'multiple_editions_only')::boolean, false);
  v_has_productions := COALESCE((v_f->>'has_productions')::boolean, false);
  v_relay_translation_only := COALESCE((v_f->>'relay_translation_only')::boolean, false);

  v_year_min := NULLIF(v_f->>'year_min', '')::integer;
  v_year_max := NULLIF(v_f->>'year_max', '')::integer;
  v_page_count_min := NULLIF(v_f->>'page_count_min', '')::integer;
  v_page_count_max := NULLIF(v_f->>'page_count_max', '')::integer;
  v_cast_min := NULLIF(v_f->>'cast_min', '')::integer;
  v_cast_max := NULLIF(v_f->>'cast_max', '')::integer;
  v_cast_women_min := NULLIF(v_f->>'cast_women_min', '')::integer;
  v_cast_women_max := NULLIF(v_f->>'cast_women_max', '')::integer;
  v_cast_men_min := NULLIF(v_f->>'cast_men_min', '')::integer;
  v_cast_men_max := NULLIF(v_f->>'cast_men_max', '')::integer;
  v_cast_nonspecific_min := NULLIF(v_f->>'cast_nonspecific_min', '')::integer;
  v_cast_nonspecific_max := NULLIF(v_f->>'cast_nonspecific_max', '')::integer;
  v_duration_min := NULLIF(v_f->>'duration_min', '')::integer;
  v_duration_max := NULLIF(v_f->>'duration_max', '')::integer;

  v_age_groups := public._search_jsonb_text_array(v_f, 'age_groups');
  v_tags := public._search_jsonb_uuid_array(v_f, 'tags');

  v_page := GREATEST(1, LEAST(COALESCE(NULLIF(v_f->>'page_number', '')::integer, 1), 10000));
  v_size := GREATEST(1, LEAST(COALESCE(NULLIF(v_f->>'page_size', '')::integer, 20), 100));
  offset_val := (v_page - 1) * v_size;

  search_pattern := '%' || public.escape_like_pattern(v_term) || '%';
  key_pattern := '%' || public.escape_like_pattern(v_key) || '%';
  compact_key_pattern := '%' || public.escape_like_pattern(v_compact_key) || '%';
  pub_key_pattern := '%' || public.escape_like_pattern(v_pub_key) || '%';

  v_wy_cal := CASE WHEN lower(btrim(COALESCE(v_f->>'written_year_calendar', ''))) = 'solar' THEN 'solar' ELSE 'gregorian' END;
  v_wy_min_greg := public.to_canonical_year_ce(NULLIF(v_f->>'written_year_min', '')::integer, v_wy_cal, NULL);
  v_wy_max_greg := public.to_canonical_year_ce(NULLIF(v_f->>'written_year_max', '')::integer, v_wy_cal, NULL);

  v_playwrights := public._search_normalize_text_array(public._search_jsonb_text_array(v_f, 'playwrights'));
  v_translators := public._search_normalize_text_array(public._search_jsonb_text_array(v_f, 'translators'));
  v_publishers_raw := public._search_jsonb_text_array(v_f, 'publishers');
  v_publishers := public._search_normalize_text_array(v_publishers_raw);
  v_publisher_keys := public._search_normalize_publisher_keys(v_publishers_raw);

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
    WHERE (
      (NOT v_verified_only AND v_is_mod)
      OR e.is_verified = true
      OR (
        NOT v_verified_only
        AND (e.publication_status = 'staged_unpublished' OR e.publication_status = 'unproduced')
        AND e.submitted_by IS NOT NULL
        AND COALESCE(e.is_auto_hidden, false) = false
      )
    )
    AND public._search_matches_work_filters(
      w.source_language, w.playwright_fa, w.playwright_latin, w.playwright_aliases,
      e.translated_from_language, w.written_year_ce, e.original_year_ce,
      v_source_type, v_source_language, v_relay_translation_only,
      v_translated_from_language, v_playwrights, v_wy_min_greg, v_wy_max_greg
    )
    AND public._search_matches_publisher_filters(e.publisher, b.publisher, v_publishers, v_publisher_keys)
    AND (array_length(v_translators, 1) IS NULL OR e.translator_fa && v_translators OR COALESCE(e.translator_latin, '{}'::text[]) && v_translators)
    AND (NOT v_has_synopsis OR (e.synopsis IS NOT NULL AND e.synopsis <> ''))
    AND (NOT v_in_collection OR e.is_in_collection = true)
    AND (
      v_status = 'all'
      OR (v_status = 'published_only' AND COALESCE(e.publication_status, 'published') NOT IN ('staged_unpublished', 'unproduced'))
      OR e.publication_status = v_status
    )
    AND (
      v_year_min IS NULL
      OR e.publication_year_solar >= v_year_min
      OR (
        e.publication_status = 'staged_unpublished'
        AND EXISTS (
          SELECT 1 FROM public.productions pr_y
          WHERE pr_y.farsi_edition_id = e.id
            AND (v_is_mod OR COALESCE(pr_y.is_auto_hidden, false) = false)
            AND pr_y.year_solar >= v_year_min
        )
      )
    )
    AND (
      v_year_max IS NULL
      OR e.publication_year_solar <= v_year_max
      OR (
        e.publication_status = 'staged_unpublished'
        AND EXISTS (
          SELECT 1 FROM public.productions pr_y
          WHERE pr_y.farsi_edition_id = e.id
            AND (v_is_mod OR COALESCE(pr_y.is_auto_hidden, false) = false)
            AND pr_y.year_solar <= v_year_max
        )
      )
    )
    AND (
      v_page_count_min IS NULL
      OR COALESCE(e.page_count, CASE WHEN NOT COALESCE(b.is_collection, false) THEN b.total_page_count ELSE NULL END) >= v_page_count_min
    )
    AND (
      v_page_count_max IS NULL
      OR COALESCE(e.page_count, CASE WHEN NOT COALESCE(b.is_collection, false) THEN b.total_page_count ELSE NULL END) <= v_page_count_max
    )
    AND (v_cast_min IS NULL OR e.cast_total >= v_cast_min)
    AND (v_cast_max IS NULL OR e.cast_total <= v_cast_max)
    AND (v_cast_women_min IS NULL OR (COALESCE(e.cast_women, 0) >= v_cast_women_min AND (e.cast_women IS NOT NULL OR e.cast_total IS NOT NULL)))
    AND (v_cast_women_max IS NULL OR (COALESCE(e.cast_women, 0) <= v_cast_women_max AND (e.cast_women IS NOT NULL OR e.cast_total IS NOT NULL)))
    AND (v_cast_men_min IS NULL OR (COALESCE(e.cast_men, 0) >= v_cast_men_min AND (e.cast_men IS NOT NULL OR e.cast_total IS NOT NULL)))
    AND (v_cast_men_max IS NULL OR (COALESCE(e.cast_men, 0) <= v_cast_men_max AND (e.cast_men IS NOT NULL OR e.cast_total IS NOT NULL)))
    AND (v_cast_nonspecific_min IS NULL OR (COALESCE(e.cast_nonspecific, 0) >= v_cast_nonspecific_min AND (e.cast_nonspecific IS NOT NULL OR e.cast_total IS NOT NULL)))
    AND (v_cast_nonspecific_max IS NULL OR (COALESCE(e.cast_nonspecific, 0) <= v_cast_nonspecific_max AND (e.cast_nonspecific IS NOT NULL OR e.cast_total IS NOT NULL)))
    AND (NOT v_monologue_only OR (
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
    AND (v_duration_min IS NULL OR e.duration_minutes >= v_duration_min)
    AND (v_duration_max IS NULL OR e.duration_minutes <= v_duration_max)
    AND (array_length(v_age_groups, 1) IS NULL OR COALESCE(e.cast_age_groups, '{}'::text[]) && v_age_groups)
    AND (
      v_term = '' OR
      (v_scope = 'title' AND (
        public._search_matches_text(e.title_fa, search_pattern, key_pattern, v_compact_key, compact_key_pattern)
        OR public._search_matches_text(w.original_title, search_pattern, key_pattern, v_compact_key, compact_key_pattern)
        OR w.title_en ILIKE search_pattern ESCAPE '\'
        OR public._search_matches_text(b.title_fa, search_pattern, key_pattern, v_compact_key, compact_key_pattern)
        OR public._search_matches_text_array(w.alternative_titles, search_pattern, key_pattern, v_compact_key, compact_key_pattern)
      )) OR
      (v_scope = 'publisher' AND (
        public._search_matches_text(e.publisher, search_pattern, key_pattern, v_compact_key, compact_key_pattern)
        OR public._search_matches_text(b.publisher, search_pattern, key_pattern, v_compact_key, compact_key_pattern)
        OR (v_pub_key <> '' AND (
          COALESCE(public.normalize_publisher_key(e.publisher), '') ILIKE pub_key_pattern ESCAPE '\'
          OR COALESCE(public.normalize_publisher_key(b.publisher), '') ILIKE pub_key_pattern ESCAPE '\'
        ))
      )) OR
      (v_scope = 'synopsis' AND public._search_matches_text(COALESCE(public.normalize_farsi_text(e.synopsis), ''), search_pattern, key_pattern, v_compact_key, compact_key_pattern)) OR
      (v_scope = 'author' AND (
        public._search_matches_text_array(w.playwright_fa, search_pattern, key_pattern, v_compact_key, compact_key_pattern)
        OR EXISTS (SELECT 1 FROM unnest(COALESCE(w.playwright_latin, '{}'::text[])) AS pl WHERE pl ILIKE search_pattern ESCAPE '\')
        OR public._search_matches_text_array(w.playwright_aliases, search_pattern, key_pattern, v_compact_key, compact_key_pattern)
      )) OR
      (v_scope = 'translator' AND (
        public._search_matches_text_array(e.translator_fa, search_pattern, key_pattern, v_compact_key, compact_key_pattern)
        OR EXISTS (SELECT 1 FROM unnest(COALESCE(e.translator_latin, '{}'::text[])) AS tl WHERE tl ILIKE search_pattern ESCAPE '\')
      )) OR
      (v_scope = 'all' AND (
        public._search_matches_text(e.title_fa, search_pattern, key_pattern, v_compact_key, compact_key_pattern)
        OR public._search_matches_text(w.original_title, search_pattern, key_pattern, v_compact_key, compact_key_pattern)
        OR w.title_en ILIKE search_pattern ESCAPE '\'
        OR public._search_matches_text(b.title_fa, search_pattern, key_pattern, v_compact_key, compact_key_pattern)
        OR public._search_matches_text_array(w.alternative_titles, search_pattern, key_pattern, v_compact_key, compact_key_pattern)
        OR public._search_matches_text(e.publisher, search_pattern, key_pattern, v_compact_key, compact_key_pattern)
        OR (v_pub_key <> '' AND COALESCE(public.normalize_publisher_key(e.publisher), '') ILIKE pub_key_pattern ESCAPE '\')
        OR public._search_matches_text(COALESCE(public.normalize_farsi_text(e.synopsis), ''), search_pattern, key_pattern, v_compact_key, compact_key_pattern)
        OR public._search_matches_text(e.collection_title, search_pattern, key_pattern, v_compact_key, compact_key_pattern)
        OR public._search_matches_text_array(w.playwright_fa, search_pattern, key_pattern, v_compact_key, compact_key_pattern)
        OR EXISTS (SELECT 1 FROM unnest(COALESCE(w.playwright_latin, '{}'::text[])) AS pl WHERE pl ILIKE search_pattern ESCAPE '\')
        OR public._search_matches_text_array(w.playwright_aliases, search_pattern, key_pattern, v_compact_key, compact_key_pattern)
        OR public._search_matches_text_array(e.translator_fa, search_pattern, key_pattern, v_compact_key, compact_key_pattern)
        OR EXISTS (SELECT 1 FROM unnest(COALESCE(e.translator_latin, '{}'::text[])) AS tl WHERE tl ILIKE search_pattern ESCAPE '\')
        OR EXISTS (
          SELECT 1 FROM public.productions pr_s
          WHERE pr_s.farsi_edition_id = e.id
            AND (v_is_mod OR COALESCE(pr_s.is_auto_hidden, false) = false)
            AND (
              public._search_matches_text(pr_s.venue, search_pattern, key_pattern, v_compact_key, compact_key_pattern)
              OR public._search_matches_text(pr_s.city, search_pattern, key_pattern, v_compact_key, compact_key_pattern)
              OR public._search_matches_text(pr_s.festival, search_pattern, key_pattern, v_compact_key, compact_key_pattern)
              OR public._search_matches_text_array(pr_s.director_fa, search_pattern, key_pattern, v_compact_key, compact_key_pattern)
              OR public._search_matches_text_array(pr_s.cast_fa, search_pattern, key_pattern, v_compact_key, compact_key_pattern)
              OR EXISTS (
                SELECT 1 FROM jsonb_array_elements(COALESCE(pr_s.crew, '[]'::jsonb)) AS cr
                WHERE public._search_matches_text(cr->>'name', search_pattern, key_pattern, v_compact_key, compact_key_pattern)
              )
            )
        )
      ))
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
          AND (
            (NOT v_verified_only AND v_is_mod)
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
      CASE WHEN v_sort_by = 'newest' THEN COALESCE(dr.publication_year_solar, dr.premiere_year_solar) END DESC NULLS LAST,
      CASE WHEN v_sort_by = 'oldest' THEN COALESCE(dr.publication_year_solar, dr.premiere_year_solar) END ASC NULLS LAST,
      CASE WHEN v_sort_by = 'written_year_desc' THEN COALESCE(dr.original_year_ce, w.written_year_ce) END DESC NULLS LAST,
      CASE WHEN v_sort_by = 'written_year_asc' THEN COALESCE(dr.original_year_ce, w.written_year_ce) END ASC NULLS LAST,
      CASE WHEN v_sort_by = 'title_asc' THEN dr.title_fa END ASC,
      CASE WHEN v_sort_by = 'title_desc' THEN dr.title_fa END DESC,
      CASE WHEN v_sort_by = 'pages_desc' THEN COALESCE(dr.page_count, b.total_page_count) END DESC NULLS LAST,
      CASE WHEN v_sort_by = 'pages_asc' THEN COALESCE(dr.page_count, b.total_page_count) END ASC NULLS LAST,
      CASE WHEN v_sort_by = 'created_desc' THEN dr.created_at END DESC NULLS LAST,
      CASE WHEN v_sort_by = 'created_asc' THEN dr.created_at END ASC NULLS LAST,
      dr.title_fa ASC,
      dr.id ASC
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
          AND ((NOT v_verified_only AND v_is_mod) OR fe_b.is_verified = true)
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
          (NOT v_verified_only AND v_is_mod)
          OR fe2.is_verified = true
          OR (
            NOT v_verified_only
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

-- Thin backward-compatible wrapper for legacy 40-parameter search_editions callers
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
  sort_by text DEFAULT 'newest'::text,
  group_by_work boolean DEFAULT false,
  written_year_min integer DEFAULT NULL::integer,
  written_year_max integer DEFAULT NULL::integer,
  written_year_calendar text DEFAULT 'gregorian'::text,
  publishers text[] DEFAULT '{}'::text[],
  source_language text DEFAULT 'all'::text,
  page_count_min integer DEFAULT NULL::integer,
  page_count_max integer DEFAULT NULL::integer,
  multiple_editions_only boolean DEFAULT false,
  has_productions boolean DEFAULT false,
  relay_translation_only boolean DEFAULT false,
  translated_from_language_filter text DEFAULT 'all'::text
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
BEGIN
  RETURN QUERY
  SELECT *
  FROM public.search_editions_json(
    jsonb_build_object(
      'search_term', search_term,
      'search_scope', search_scope,
      'playwrights', COALESCE(to_jsonb(playwrights), '[]'::jsonb),
      'translators', COALESCE(to_jsonb(translators), '[]'::jsonb),
      'source_type', source_type,
      'year_min', year_min,
      'year_max', year_max,
      'status', status,
      'tags', COALESCE(to_jsonb(tags), '[]'::jsonb),
      'cast_min', cast_min,
      'cast_max', cast_max,
      'verified_only', verified_only,
      'has_synopsis', has_synopsis,
      'in_collection', in_collection,
      'has_links', has_links,
      'page_number', page_number,
      'page_size', page_size,
      'cast_women_min', cast_women_min,
      'cast_women_max', cast_women_max,
      'cast_men_min', cast_men_min
    ) || jsonb_build_object(
      'cast_men_max', cast_men_max,
      'cast_nonspecific_min', cast_nonspecific_min,
      'cast_nonspecific_max', cast_nonspecific_max,
      'monologue_only', monologue_only,
      'duration_min', duration_min,
      'duration_max', duration_max,
      'age_groups', COALESCE(to_jsonb(age_groups), '[]'::jsonb),
      'sort_by', sort_by,
      'group_by_work', group_by_work,
      'written_year_min', written_year_min,
      'written_year_max', written_year_max,
      'written_year_calendar', written_year_calendar,
      'publishers', COALESCE(to_jsonb(publishers), '[]'::jsonb),
      'source_language', source_language,
      'page_count_min', page_count_min,
      'page_count_max', page_count_max,
      'multiple_editions_only', multiple_editions_only,
      'has_productions', has_productions,
      'relay_translation_only', relay_translation_only,
      'translated_from_language_filter', translated_from_language_filter
    )
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.search_editions(
  text, text, text[], text[], text, integer, integer, text, uuid[],
  integer, integer, boolean, boolean, boolean, boolean, integer, integer,
  integer, integer, integer, integer, integer, integer, boolean, integer, integer, text[], text, boolean,
  integer, integer, text, text[], text, integer, integer, boolean, boolean, boolean, text
) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.search_editions(
  text, text, text[], text[], text, integer, integer, text, uuid[],
  integer, integer, boolean, boolean, boolean, boolean, integer, integer,
  integer, integer, integer, integer, integer, integer, boolean, integer, integer, text[], text, boolean,
  integer, integer, text, text[], text, integer, integer, boolean, boolean, boolean, text
) TO anon, authenticated, service_role;

-- ────────────────────────────────────────────────────────────────────────────
-- 3. search_books_json + Backward-Compatible search_books Wrapper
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
  v_f                        jsonb := COALESCE(p_filters, '{}'::jsonb);
  v_verified_only            boolean;
  v_collection_only          boolean;
  v_relay_translation_only   boolean;
  v_raw_term                 text;
  v_term                     text;
  v_key                      text;
  v_compact_key              text;
  v_pub_key                  text;
  v_scope                    text;
  v_status                   text;
  v_source_type              text;
  v_source_language          text;
  v_translated_from_language text;
  v_sort_by                  text;
  v_year_min                 integer;
  v_year_max                 integer;
  v_page_count_min           integer;
  v_page_count_max           integer;
  v_page                     integer;
  v_size                     integer;
  offset_val                 integer;
  search_pattern             text;
  key_pattern                text;
  compact_key_pattern        text;
  pub_key_pattern            text;
  v_playwrights              text[];
  v_translators              text[];
  v_publishers_raw           text[];
  v_publishers               text[];
  v_publisher_keys           text[];
  v_wy_cal                   text;
  v_wy_min_greg              integer;
  v_wy_max_greg              integer;
BEGIN
  v_verified_only := COALESCE((v_f->>'verified_only')::boolean, false);
  IF v_verified_only = false
     AND public.get_user_role() NOT IN ('moderator'::public.user_role_enum, 'admin'::public.user_role_enum)
  THEN
    v_verified_only := true;
  END IF;

  v_collection_only := COALESCE((v_f->>'collection_only')::boolean, false);
  v_relay_translation_only := COALESCE((v_f->>'relay_translation_only')::boolean, false);

  v_raw_term := COALESCE(v_f->>'search_term', '');
  v_term := COALESCE(public.normalize_farsi_text(v_raw_term), '');
  v_key := COALESCE(public.normalize_farsi_search_key(v_raw_term), '');
  v_compact_key := COALESCE(public.normalize_farsi_compact_key(v_raw_term), '');
  v_pub_key := COALESCE(public.normalize_publisher_key(v_raw_term), '');
  v_scope := COALESCE(NULLIF(btrim(COALESCE(v_f->>'search_scope', '')), ''), 'all');
  v_status := COALESCE(NULLIF(btrim(COALESCE(v_f->>'status', '')), ''), 'all');
  v_source_type := COALESCE(NULLIF(btrim(COALESCE(v_f->>'source_type', '')), ''), 'all');
  v_source_language := lower(COALESCE(NULLIF(btrim(COALESCE(v_f->>'source_language', '')), ''), 'all'));
  v_translated_from_language := lower(COALESCE(NULLIF(btrim(COALESCE(v_f->>'translated_from_language_filter', '')), ''), 'all'));
  v_sort_by := COALESCE(NULLIF(btrim(COALESCE(v_f->>'sort_by', '')), ''), 'newest');

  v_year_min := NULLIF(v_f->>'year_min', '')::integer;
  v_year_max := NULLIF(v_f->>'year_max', '')::integer;
  v_page_count_min := NULLIF(v_f->>'page_count_min', '')::integer;
  v_page_count_max := NULLIF(v_f->>'page_count_max', '')::integer;

  v_page := GREATEST(1, LEAST(COALESCE(NULLIF(v_f->>'page_number', '')::integer, 1), 10000));
  v_size := GREATEST(1, LEAST(COALESCE(NULLIF(v_f->>'page_size', '')::integer, 20), 100));
  offset_val := (v_page - 1) * v_size;

  search_pattern := '%' || public.escape_like_pattern(v_term) || '%';
  key_pattern := '%' || public.escape_like_pattern(v_key) || '%';
  compact_key_pattern := '%' || public.escape_like_pattern(v_compact_key) || '%';
  pub_key_pattern := '%' || public.escape_like_pattern(v_pub_key) || '%';

  v_wy_cal := CASE WHEN lower(btrim(COALESCE(v_f->>'written_year_calendar', ''))) = 'solar' THEN 'solar' ELSE 'gregorian' END;
  v_wy_min_greg := public.to_canonical_year_ce(NULLIF(v_f->>'written_year_min', '')::integer, v_wy_cal, NULL);
  v_wy_max_greg := public.to_canonical_year_ce(NULLIF(v_f->>'written_year_max', '')::integer, v_wy_cal, NULL);

  v_playwrights := public._search_normalize_text_array(public._search_jsonb_text_array(v_f, 'playwrights'));
  v_translators := public._search_normalize_text_array(public._search_jsonb_text_array(v_f, 'translators'));
  v_publishers_raw := public._search_jsonb_text_array(v_f, 'publishers');
  v_publishers := public._search_normalize_text_array(v_publishers_raw);
  v_publisher_keys := public._search_normalize_publisher_keys(v_publishers_raw);

  RETURN QUERY
  WITH matching_books AS (
    SELECT DISTINCT b.*
    FROM public.books b
    INNER JOIN public.farsi_editions e ON e.book_id = b.id
    INNER JOIN public.works w ON w.id = e.work_id
    WHERE (NOT v_verified_only OR e.is_verified = true)
      AND (NOT v_collection_only OR b.is_collection = true)
      AND (v_status = 'all' OR b.publication_status = v_status)
      AND (v_year_min IS NULL OR b.publication_year_solar >= v_year_min)
      AND (v_year_max IS NULL OR b.publication_year_solar <= v_year_max)
      AND (v_page_count_min IS NULL OR b.total_page_count >= v_page_count_min)
      AND (v_page_count_max IS NULL OR b.total_page_count <= v_page_count_max)
      AND public._search_matches_work_filters(
        w.source_language, w.playwright_fa, w.playwright_latin, w.playwright_aliases,
        e.translated_from_language, w.written_year_ce, e.original_year_ce,
        v_source_type, v_source_language, v_relay_translation_only,
        v_translated_from_language, v_playwrights, v_wy_min_greg, v_wy_max_greg
      )
      AND public._search_matches_publisher_filters(e.publisher, b.publisher, v_publishers, v_publisher_keys)
      AND (array_length(v_translators, 1) IS NULL OR e.translator_fa && v_translators OR COALESCE(e.translator_latin, '{}'::text[]) && v_translators)
      AND (
        v_term = '' OR
        (v_scope = 'title' AND (
          public._search_matches_text(b.title_fa, search_pattern, key_pattern, v_compact_key, compact_key_pattern)
          OR public._search_matches_text(e.title_fa, search_pattern, key_pattern, v_compact_key, compact_key_pattern)
          OR public._search_matches_text(w.original_title, search_pattern, key_pattern, v_compact_key, compact_key_pattern)
          OR w.title_en ILIKE search_pattern ESCAPE '\'
        )) OR
        (v_scope = 'publisher' AND (
          public._search_matches_text(b.publisher, search_pattern, key_pattern, v_compact_key, compact_key_pattern)
          OR (v_pub_key <> '' AND COALESCE(public.normalize_publisher_key(b.publisher), '') ILIKE pub_key_pattern ESCAPE '\')
        )) OR
        (v_scope = 'author' AND (
          public._search_matches_text_array(w.playwright_fa, search_pattern, key_pattern, v_compact_key, compact_key_pattern)
          OR EXISTS (SELECT 1 FROM unnest(COALESCE(w.playwright_latin, '{}'::text[])) AS pl WHERE pl ILIKE search_pattern ESCAPE '\')
          OR public._search_matches_text_array(w.playwright_aliases, search_pattern, key_pattern, v_compact_key, compact_key_pattern)
        )) OR
        (v_scope = 'translator' AND (
          public._search_matches_text_array(e.translator_fa, search_pattern, key_pattern, v_compact_key, compact_key_pattern)
          OR EXISTS (SELECT 1 FROM unnest(COALESCE(e.translator_latin, '{}'::text[])) AS tl WHERE tl ILIKE search_pattern ESCAPE '\')
        )) OR
        (v_scope = 'synopsis' AND public._search_matches_text(COALESCE(public.normalize_farsi_text(e.synopsis), ''), search_pattern, key_pattern, v_compact_key, compact_key_pattern)) OR
        (v_scope = 'all' AND (
          public._search_matches_text(b.title_fa, search_pattern, key_pattern, v_compact_key, compact_key_pattern)
          OR public._search_matches_text(b.publisher, search_pattern, key_pattern, v_compact_key, compact_key_pattern)
          OR (v_pub_key <> '' AND COALESCE(public.normalize_publisher_key(b.publisher), '') ILIKE pub_key_pattern ESCAPE '\')
          OR b.isbn ILIKE search_pattern ESCAPE '\'
          OR public._search_matches_text(e.title_fa, search_pattern, key_pattern, v_compact_key, compact_key_pattern)
          OR public._search_matches_text(w.original_title, search_pattern, key_pattern, v_compact_key, compact_key_pattern)
          OR w.title_en ILIKE search_pattern ESCAPE '\'
          OR public._search_matches_text_array(w.playwright_fa, search_pattern, key_pattern, v_compact_key, compact_key_pattern)
          OR EXISTS (SELECT 1 FROM unnest(COALESCE(w.playwright_latin, '{}'::text[])) AS pl WHERE pl ILIKE search_pattern ESCAPE '\')
          OR public._search_matches_text_array(w.playwright_aliases, search_pattern, key_pattern, v_compact_key, compact_key_pattern)
          OR public._search_matches_text_array(e.translator_fa, search_pattern, key_pattern, v_compact_key, compact_key_pattern)
          OR EXISTS (SELECT 1 FROM unnest(COALESCE(e.translator_latin, '{}'::text[])) AS tl WHERE tl ILIKE search_pattern ESCAPE '\')
        ))
      )
  ),
  book_written_years AS (
    SELECT
      fe_wy.book_id,
      MAX(COALESCE(fe_wy.original_year_ce, w_wy.written_year_ce)) AS max_written_year,
      MIN(COALESCE(fe_wy.original_year_ce, w_wy.written_year_ce)) AS min_written_year
    FROM public.farsi_editions fe_wy
    INNER JOIN public.works w_wy ON w_wy.id = fe_wy.work_id
    WHERE v_sort_by IN ('written_year_desc', 'written_year_asc')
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
      CASE WHEN v_sort_by = 'newest' THEN mb.publication_year_solar END DESC NULLS LAST,
      CASE WHEN v_sort_by = 'oldest' THEN mb.publication_year_solar END ASC NULLS LAST,
      CASE WHEN v_sort_by = 'written_year_desc' THEN bwy.max_written_year END DESC NULLS LAST,
      CASE WHEN v_sort_by = 'written_year_asc' THEN bwy.min_written_year END ASC NULLS LAST,
      CASE WHEN v_sort_by = 'title_asc' THEN mb.title_fa END ASC,
      CASE WHEN v_sort_by = 'title_desc' THEN mb.title_fa END DESC,
      CASE WHEN v_sort_by = 'pages_desc' THEN mb.total_page_count END DESC NULLS LAST,
      CASE WHEN v_sort_by = 'pages_asc' THEN mb.total_page_count END ASC NULLS LAST,
      CASE WHEN v_sort_by = 'created_desc' THEN mb.created_at END DESC NULLS LAST,
      CASE WHEN v_sort_by = 'created_asc' THEN mb.created_at END ASC NULLS LAST,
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
  sort_by text DEFAULT 'newest'::text,
  written_year_min integer DEFAULT NULL::integer,
  written_year_max integer DEFAULT NULL::integer,
  written_year_calendar text DEFAULT 'gregorian'::text,
  publishers text[] DEFAULT '{}'::text[],
  source_language text DEFAULT 'all'::text,
  page_count_min integer DEFAULT NULL::integer,
  page_count_max integer DEFAULT NULL::integer,
  relay_translation_only boolean DEFAULT false,
  translated_from_language_filter text DEFAULT 'all'::text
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
BEGIN
  RETURN QUERY
  SELECT *
  FROM public.search_books_json(
    jsonb_build_object(
      'search_term', search_term,
      'search_scope', search_scope,
      'playwrights', COALESCE(to_jsonb(playwrights), '[]'::jsonb),
      'translators', COALESCE(to_jsonb(translators), '[]'::jsonb),
      'source_type', source_type,
      'year_min', year_min,
      'year_max', year_max,
      'status', status,
      'collection_only', collection_only,
      'verified_only', verified_only,
      'page_number', page_number,
      'page_size', page_size,
      'sort_by', sort_by,
      'written_year_min', written_year_min,
      'written_year_max', written_year_max,
      'written_year_calendar', written_year_calendar,
      'publishers', COALESCE(to_jsonb(publishers), '[]'::jsonb),
      'source_language', source_language,
      'page_count_min', page_count_min,
      'page_count_max', page_count_max,
      'relay_translation_only', relay_translation_only,
      'translated_from_language_filter', translated_from_language_filter
    )
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.search_books(
  text, text, text[], text[], text, integer, integer, text, boolean, boolean,
  integer, integer, text, integer, integer, text, text[], text, integer, integer,
  boolean, text
) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.search_books(
  text, text, text[], text[], text, integer, integer, text, boolean, boolean,
  integer, integer, text, integer, integer, text, text[], text, integer, integer,
  boolean, text
) TO anon, authenticated, service_role;

-- ────────────────────────────────────────────────────────────────────────────
-- 4. search_productions_json + Backward-Compatible search_productions Wrapper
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
  v_f                        jsonb := COALESCE(p_filters, '{}'::jsonb);
  v_is_mod                   boolean;
  v_user_id                  uuid;
  v_email_confirmed          boolean;
  v_raw_term                 text;
  v_term                     text;
  v_key                      text;
  v_compact_key              text;
  v_raw_city                 text;
  v_city                     text;
  v_city_key                 text;
  v_city_compact             text;
  v_raw_director             text;
  v_director                 text;
  v_director_key             text;
  v_director_compact         text;
  v_raw_festival             text;
  v_festival                 text;
  v_festival_key             text;
  v_festival_compact         text;
  v_source_type              text;
  v_source_language          text;
  v_translated_from_language text;
  v_sort_by                  text;
  v_verified_only            boolean;
  v_monologue_only           boolean;
  v_relay_translation_only   boolean;
  v_year_min                 integer;
  v_year_max                 integer;
  v_cast_min                 integer;
  v_cast_max                 integer;
  v_duration_min             integer;
  v_duration_max             integer;
  v_age_groups               text[];
  v_page                     integer;
  v_size                     integer;
  offset_val                 integer;
  search_pattern             text;
  key_pattern                text;
  compact_key_pattern        text;
  city_pattern               text;
  city_compact_pattern       text;
  dir_pattern                text;
  dir_compact_pattern        text;
  fest_pattern               text;
  fest_compact_pattern       text;
  v_playwrights              text[];
  v_wy_cal                   text;
  v_wy_min_greg              integer;
  v_wy_max_greg              integer;
BEGIN
  v_is_mod := public.get_user_role() IN ('moderator'::public.user_role_enum, 'admin'::public.user_role_enum);
  v_user_id := auth.uid();
  v_email_confirmed := CASE WHEN v_user_id IS NOT NULL THEN public.is_email_confirmed() ELSE false END;

  v_raw_term := COALESCE(v_f->>'search_term', '');
  v_term := COALESCE(public.normalize_farsi_text(v_raw_term), '');
  v_key := COALESCE(public.normalize_farsi_search_key(v_raw_term), '');
  v_compact_key := COALESCE(public.normalize_farsi_compact_key(v_raw_term), '');

  v_raw_city := COALESCE(v_f->>'city_filter', '');
  v_city := COALESCE(public.normalize_farsi_text(v_raw_city), '');
  v_city_key := COALESCE(public.normalize_farsi_search_key(v_raw_city), '');
  v_city_compact := COALESCE(public.normalize_farsi_compact_key(v_raw_city), '');

  v_raw_director := COALESCE(v_f->>'director_filter', '');
  v_director := COALESCE(public.normalize_farsi_text(v_raw_director), '');
  v_director_key := COALESCE(public.normalize_farsi_search_key(v_raw_director), '');
  v_director_compact := COALESCE(public.normalize_farsi_compact_key(v_raw_director), '');

  v_raw_festival := COALESCE(v_f->>'festival_filter', '');
  v_festival := COALESCE(public.normalize_farsi_text(v_raw_festival), '');
  v_festival_key := COALESCE(public.normalize_farsi_search_key(v_raw_festival), '');
  v_festival_compact := COALESCE(public.normalize_farsi_compact_key(v_raw_festival), '');

  v_source_type := COALESCE(NULLIF(btrim(COALESCE(v_f->>'source_type', '')), ''), 'all');
  v_source_language := lower(COALESCE(NULLIF(btrim(COALESCE(v_f->>'source_language_filter', v_f->>'source_language', '')), ''), 'all'));
  v_translated_from_language := lower(COALESCE(NULLIF(btrim(COALESCE(v_f->>'translated_from_language_filter', '')), ''), 'all'));
  v_sort_by := COALESCE(NULLIF(btrim(COALESCE(v_f->>'sort_by', '')), ''), 'newest');

  v_verified_only := COALESCE((v_f->>'verified_only')::boolean, false);
  v_monologue_only := COALESCE((v_f->>'monologue_only')::boolean, false);
  v_relay_translation_only := COALESCE((v_f->>'relay_translation_only')::boolean, false);

  v_year_min := NULLIF(v_f->>'year_min', '')::integer;
  v_year_max := NULLIF(v_f->>'year_max', '')::integer;
  v_cast_min := NULLIF(v_f->>'cast_min', '')::integer;
  v_cast_max := NULLIF(v_f->>'cast_max', '')::integer;
  v_duration_min := NULLIF(v_f->>'duration_min', '')::integer;
  v_duration_max := NULLIF(v_f->>'duration_max', '')::integer;
  v_age_groups := public._search_jsonb_text_array(v_f, 'age_groups');

  v_page := GREATEST(1, LEAST(COALESCE(NULLIF(v_f->>'page_number', '')::integer, 1), 10000));
  v_size := GREATEST(1, LEAST(COALESCE(NULLIF(v_f->>'page_size', '')::integer, 20), 100));
  offset_val := (v_page - 1) * v_size;

  search_pattern := '%' || public.escape_like_pattern(v_term) || '%';
  key_pattern := '%' || public.escape_like_pattern(v_key) || '%';
  compact_key_pattern := '%' || public.escape_like_pattern(v_compact_key) || '%';
  city_pattern := '%' || public.escape_like_pattern(v_city_key) || '%';
  city_compact_pattern := '%' || public.escape_like_pattern(v_city_compact) || '%';
  dir_pattern := '%' || public.escape_like_pattern(v_director_key) || '%';
  dir_compact_pattern := '%' || public.escape_like_pattern(v_director_compact) || '%';
  fest_pattern := '%' || public.escape_like_pattern(v_festival_key) || '%';
  fest_compact_pattern := '%' || public.escape_like_pattern(v_festival_compact) || '%';

  v_wy_cal := CASE WHEN lower(btrim(COALESCE(v_f->>'written_year_calendar', ''))) = 'solar' THEN 'solar' ELSE 'gregorian' END;
  v_wy_min_greg := public.to_canonical_year_ce(NULLIF(v_f->>'written_year_min', '')::integer, v_wy_cal, NULL);
  v_wy_max_greg := public.to_canonical_year_ce(NULLIF(v_f->>'written_year_max', '')::integer, v_wy_cal, NULL);

  v_playwrights := public._search_normalize_text_array(public._search_jsonb_text_array(v_f, 'playwrights'));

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
      AND (
        (NOT v_verified_only AND v_is_mod)
        OR e.is_verified = true
        OR (
          NOT v_verified_only
          AND e.submitted_by IS NOT NULL
          AND COALESCE(e.is_auto_hidden, false) = false
        )
      )
      AND public._search_matches_work_filters(
        w.source_language, w.playwright_fa, w.playwright_latin, w.playwright_aliases,
        e.translated_from_language, w.written_year_ce, e.original_year_ce,
        v_source_type, v_source_language, v_relay_translation_only,
        v_translated_from_language, v_playwrights, v_wy_min_greg, v_wy_max_greg
      )
      AND (v_cast_min IS NULL OR e.cast_total >= v_cast_min)
      AND (v_cast_max IS NULL OR e.cast_total <= v_cast_max)
      AND (NOT v_monologue_only OR e.cast_total = 1)
      AND (v_duration_min IS NULL OR e.duration_minutes >= v_duration_min)
      AND (v_duration_max IS NULL OR e.duration_minutes <= v_duration_max)
      AND (array_length(v_age_groups, 1) IS NULL OR COALESCE(e.cast_age_groups, '{}'::text[]) && v_age_groups)
      AND (
        v_year_min IS NULL OR EXISTS (
          SELECT 1 FROM public.productions pr
          WHERE pr.farsi_edition_id = e.id
            AND (v_is_mod OR COALESCE(pr.is_auto_hidden, false) = false)
            AND pr.year_solar >= v_year_min
        )
      )
      AND (
        v_year_max IS NULL OR EXISTS (
          SELECT 1 FROM public.productions pr
          WHERE pr.farsi_edition_id = e.id
            AND (v_is_mod OR COALESCE(pr.is_auto_hidden, false) = false)
            AND pr.year_solar <= v_year_max
        )
      )
      AND (
        v_city = '' OR EXISTS (
          SELECT 1 FROM public.productions pr
          WHERE pr.farsi_edition_id = e.id
            AND (v_is_mod OR COALESCE(pr.is_auto_hidden, false) = false)
            AND (
              COALESCE(public.normalize_farsi_search_key(pr.city), '') ILIKE city_pattern ESCAPE '\'
              OR (char_length(v_city_compact) >= 3 AND COALESCE(public.normalize_farsi_compact_key(pr.city), '') ILIKE city_compact_pattern ESCAPE '\')
            )
        )
      )
      AND (
        v_director = '' OR EXISTS (
          SELECT 1 FROM public.productions pr, LATERAL unnest(pr.director_fa) AS d
          WHERE pr.farsi_edition_id = e.id
            AND (v_is_mod OR COALESCE(pr.is_auto_hidden, false) = false)
            AND (
              COALESCE(public.normalize_farsi_search_key(d), '') ILIKE dir_pattern ESCAPE '\'
              OR (char_length(v_director_compact) >= 3 AND COALESCE(public.normalize_farsi_compact_key(d), '') ILIKE dir_compact_pattern ESCAPE '\')
            )
        )
      )
      AND (
        v_festival = '' OR EXISTS (
          SELECT 1 FROM public.productions pr
          WHERE pr.farsi_edition_id = e.id
            AND (v_is_mod OR COALESCE(pr.is_auto_hidden, false) = false)
            AND (
              COALESCE(public.normalize_farsi_search_key(pr.festival), '') ILIKE fest_pattern ESCAPE '\'
              OR (char_length(v_festival_compact) >= 3 AND COALESCE(public.normalize_farsi_compact_key(pr.festival), '') ILIKE fest_compact_pattern ESCAPE '\')
            )
        )
      )
      AND (
        v_term = ''
        OR public._search_matches_text(e.title_fa, search_pattern, key_pattern, v_compact_key, compact_key_pattern)
        OR public._search_matches_text(w.original_title, search_pattern, key_pattern, v_compact_key, compact_key_pattern)
        OR w.title_en ILIKE search_pattern ESCAPE '\'
        OR public._search_matches_text_array(w.playwright_fa, search_pattern, key_pattern, v_compact_key, compact_key_pattern)
        OR EXISTS (SELECT 1 FROM unnest(COALESCE(w.playwright_latin, '{}'::text[])) AS pl WHERE pl ILIKE search_pattern ESCAPE '\')
        OR public._search_matches_text_array(w.playwright_aliases, search_pattern, key_pattern, v_compact_key, compact_key_pattern)
        OR public._search_matches_text_array(e.translator_fa, search_pattern, key_pattern, v_compact_key, compact_key_pattern)
        OR EXISTS (SELECT 1 FROM unnest(COALESCE(e.translator_latin, '{}'::text[])) AS tl WHERE tl ILIKE search_pattern ESCAPE '\')
        OR EXISTS (
          SELECT 1 FROM public.productions pr
          WHERE pr.farsi_edition_id = e.id
            AND (v_is_mod OR COALESCE(pr.is_auto_hidden, false) = false)
            AND (
              public._search_matches_text(pr.venue, search_pattern, key_pattern, v_compact_key, compact_key_pattern)
              OR public._search_matches_text(pr.city, search_pattern, key_pattern, v_compact_key, compact_key_pattern)
              OR public._search_matches_text(pr.festival, search_pattern, key_pattern, v_compact_key, compact_key_pattern)
              OR public._search_matches_text(pr.theater_group, search_pattern, key_pattern, v_compact_key, compact_key_pattern)
              OR public._search_matches_text_array(pr.director_fa, search_pattern, key_pattern, v_compact_key, compact_key_pattern)
              OR public._search_matches_text_array(pr.cast_fa, search_pattern, key_pattern, v_compact_key, compact_key_pattern)
              OR EXISTS (
                SELECT 1 FROM jsonb_array_elements(COALESCE(pr.crew, '[]'::jsonb)) AS cr
                WHERE public._search_matches_text(cr->>'name', search_pattern, key_pattern, v_compact_key, compact_key_pattern)
                   OR COALESCE(cr->>'role', '') ILIKE search_pattern ESCAPE '\'
              )
            )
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
      CASE WHEN v_sort_by = 'newest' THEN ms.prem_year_solar END DESC NULLS LAST,
      CASE WHEN v_sort_by = 'oldest' THEN ms.prem_year_solar END ASC NULLS LAST,
      CASE WHEN v_sort_by = 'written_year_desc' THEN COALESCE(ms.original_year_ce, ms.w_written_year_ce) END DESC NULLS LAST,
      CASE WHEN v_sort_by = 'written_year_asc' THEN COALESCE(ms.original_year_ce, ms.w_written_year_ce) END ASC NULLS LAST,
      CASE WHEN v_sort_by = 'title_asc' THEN ms.title_fa END ASC,
      CASE WHEN v_sort_by = 'title_desc' THEN ms.title_fa END DESC,
      CASE WHEN v_sort_by = 'created_desc' THEN ms.created_at END DESC NULLS LAST,
      CASE WHEN v_sort_by = 'created_asc' THEN ms.created_at END ASC NULLS LAST,
      ms.created_at DESC,
      ms.id ASC
    LIMIT v_size
    OFFSET offset_val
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

CREATE OR REPLACE FUNCTION public.search_productions (
  search_term text DEFAULT ''::text,
  city_filter text DEFAULT ''::text,
  director_filter text DEFAULT ''::text,
  festival_filter text DEFAULT ''::text,
  playwrights text[] DEFAULT '{}'::text[],
  source_type text DEFAULT 'all'::text,
  year_min integer DEFAULT NULL::integer,
  year_max integer DEFAULT NULL::integer,
  cast_min integer DEFAULT NULL::integer,
  cast_max integer DEFAULT NULL::integer,
  monologue_only boolean DEFAULT false,
  duration_min integer DEFAULT NULL::integer,
  duration_max integer DEFAULT NULL::integer,
  age_groups text[] DEFAULT '{}'::text[],
  verified_only boolean DEFAULT false,
  page_number integer DEFAULT 1,
  page_size integer DEFAULT 20,
  sort_by text DEFAULT 'newest'::text,
  written_year_min integer DEFAULT NULL::integer,
  written_year_max integer DEFAULT NULL::integer,
  written_year_calendar text DEFAULT 'gregorian'::text,
  source_language_filter text DEFAULT 'all'::text,
  relay_translation_only boolean DEFAULT false,
  translated_from_language_filter text DEFAULT 'all'::text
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
BEGIN
  RETURN QUERY
  SELECT *
  FROM public.search_productions_json(
    jsonb_build_object(
      'search_term', search_term,
      'city_filter', city_filter,
      'director_filter', director_filter,
      'festival_filter', festival_filter,
      'playwrights', COALESCE(to_jsonb(playwrights), '[]'::jsonb),
      'source_type', source_type,
      'year_min', year_min,
      'year_max', year_max,
      'cast_min', cast_min,
      'cast_max', cast_max,
      'monologue_only', monologue_only,
      'duration_min', duration_min,
      'duration_max', duration_max,
      'age_groups', COALESCE(to_jsonb(age_groups), '[]'::jsonb),
      'verified_only', verified_only,
      'page_number', page_number,
      'page_size', page_size,
      'sort_by', sort_by,
      'written_year_min', written_year_min,
      'written_year_max', written_year_max,
      'written_year_calendar', written_year_calendar,
      'source_language_filter', source_language_filter,
      'relay_translation_only', relay_translation_only,
      'translated_from_language_filter', translated_from_language_filter
    )
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.search_productions(
  text, text, text, text, text[], text, integer, integer, integer, integer,
  boolean, integer, integer, text[], boolean, integer, integer, text,
  integer, integer, text, text, boolean, text
) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.search_productions(
  text, text, text, text, text[], text, integer, integer, integer, integer,
  boolean, integer, integer, text[], boolean, integer, integer, text,
  integer, integer, text, text, boolean, text
) TO anon, authenticated, service_role;

-- ────────────────────────────────────────────────────────────────────────────
-- 5. Decompose approve_pending_submission into Focused Internal Helpers
-- ────────────────────────────────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION public._approve_new_edition_submission(
  p_payload jsonb
)
RETURNS uuid
LANGUAGE plpgsql
SET search_path TO 'public'
AS $function$
DECLARE
  v_existing_work_id UUID;
  v_work_id          UUID;
  v_edition_id       UUID;
  v_cal_val          TEXT;
  v_cast_men         INTEGER;
  v_cast_women       INTEGER;
  v_cast_nonsp       INTEGER;
  v_cast_total       INTEGER;
  v_translator_latin TEXT[];
  v_translated_from  TEXT;
  v_ref_record       RECORD;
  v_tag_label        TEXT;
  v_taxonomy_id      UUID;
BEGIN
  v_existing_work_id := NULLIF(p_payload->>'existing_work_id', '')::UUID;

  IF v_existing_work_id IS NOT NULL AND EXISTS (SELECT 1 FROM public.works WHERE id = v_existing_work_id) THEN
    v_work_id := v_existing_work_id;
  ELSE
    INSERT INTO public.works (original_title, title_en, source_language, playwright_fa, playwright_latin, alternative_titles)
    VALUES (
      p_payload->>'original_title',
      p_payload->>'title_en',
      COALESCE(p_payload->>'source_language', 'fa'),
      COALESCE((SELECT array_agg(x) FROM jsonb_array_elements_text(p_payload->'playwright_fa') AS x), '{}'::text[]),
      CASE
        WHEN p_payload ? 'playwright_latin' AND jsonb_typeof(p_payload->'playwright_latin') = 'array'
        THEN COALESCE((SELECT array_agg(x) FROM jsonb_array_elements_text(p_payload->'playwright_latin') AS x), '{}'::text[])
        ELSE NULL
      END,
      CASE
        WHEN p_payload ? 'alternative_titles' AND jsonb_typeof(p_payload->'alternative_titles') = 'array'
        THEN COALESCE((SELECT array_agg(x) FROM jsonb_array_elements_text(p_payload->'alternative_titles') AS x), '{}'::text[])
        ELSE '{}'::text[]
      END
    )
    RETURNING id INTO v_work_id;
  END IF;

  v_cal_val := NULLIF(btrim(COALESCE(p_payload->>'original_year_calendar', '')), '');
  IF v_cal_val IS NOT NULL AND v_cal_val NOT IN ('solar', 'gregorian') THEN
    v_cal_val := NULL;
  END IF;

  v_cast_men := NULLIF(p_payload->>'cast_men', '')::INTEGER;
  v_cast_women := NULLIF(p_payload->>'cast_women', '')::INTEGER;
  v_cast_nonsp := NULLIF(p_payload->>'cast_nonspecific', '')::INTEGER;
  v_cast_total := COALESCE(
    NULLIF(p_payload->>'cast_total', '')::INTEGER,
    CASE
      WHEN v_cast_men IS NOT NULL OR v_cast_women IS NOT NULL OR v_cast_nonsp IS NOT NULL
      THEN COALESCE(v_cast_men, 0) + COALESCE(v_cast_women, 0) + COALESCE(v_cast_nonsp, 0)
      ELSE NULL
    END
  );

  IF p_payload ? 'translator_latin' AND jsonb_typeof(p_payload->'translator_latin') = 'array' THEN
    v_translator_latin := COALESCE(
      (SELECT array_agg(btrim(x)) FROM jsonb_array_elements_text(p_payload->'translator_latin') AS x WHERE btrim(x) <> ''),
      '{}'::text[]
    );
  ELSE
    v_translator_latin := '{}'::text[];
  END IF;

  v_translated_from := NULLIF(lower(btrim(COALESCE(p_payload->>'translated_from_language', ''))), '');
  IF v_translated_from = 'fa' THEN
    v_translated_from := NULL;
  END IF;

  INSERT INTO public.farsi_editions (
    work_id, title_fa, translator_fa, translator_latin, translated_from_language, publication_status, publisher,
    is_in_collection, collection_title, publication_year_solar,
    publication_year_gregorian, original_year, original_year_calendar, isbn, page_count,
    cast_men, cast_women, cast_nonspecific, cast_total, duration_minutes, cast_age_groups,
    synopsis, submitter_name, submitter_email, is_verified
  ) VALUES (
    v_work_id,
    p_payload->>'title_fa',
    COALESCE((SELECT array_agg(x) FROM jsonb_array_elements_text(p_payload->'translator_fa') AS x), '{}'::text[]),
    v_translator_latin,
    v_translated_from,
    COALESCE(NULLIF(btrim(p_payload->>'publication_status'), ''), 'published'),
    p_payload->>'publisher',
    COALESCE((p_payload->>'is_in_collection')::BOOLEAN, false),
    p_payload->>'collection_title',
    NULLIF(p_payload->>'publication_year_solar', '')::INTEGER,
    NULLIF(p_payload->>'publication_year_gregorian', '')::INTEGER,
    NULLIF(p_payload->>'original_year', '')::INTEGER,
    v_cal_val,
    p_payload->>'isbn',
    NULLIF(p_payload->>'page_count', '')::INTEGER,
    v_cast_men,
    v_cast_women,
    v_cast_nonsp,
    v_cast_total,
    NULLIF(p_payload->>'duration_minutes', '')::INTEGER,
    CASE
      WHEN p_payload ? 'cast_age_groups' AND jsonb_typeof(p_payload->'cast_age_groups') = 'array'
      THEN COALESCE((SELECT array_agg(x) FROM jsonb_array_elements_text(p_payload->'cast_age_groups') AS x), '{}'::text[])
      ELSE '{}'::text[]
    END,
    p_payload->>'synopsis',
    p_payload->>'submitter_name',
    NULL,
    true
  ) RETURNING id INTO v_edition_id;

  IF p_payload ? 'external_references' AND jsonb_typeof(p_payload->'external_references') = 'array' THEN
    FOR v_ref_record IN SELECT * FROM jsonb_to_recordset(p_payload->'external_references') AS x(url text, ref_type text, title text) LOOP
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

  IF p_payload ? 'tags' AND jsonb_typeof(p_payload->'tags') = 'array' THEN
    FOR v_tag_label IN SELECT jsonb_array_elements_text(p_payload->'tags') LOOP
      IF v_tag_label IS NOT NULL AND btrim(v_tag_label) <> '' THEN
        SELECT id INTO v_taxonomy_id FROM public.taxonomy WHERE label_fa = btrim(v_tag_label) LIMIT 1;
        IF v_taxonomy_id IS NULL THEN
          INSERT INTO public.taxonomy (label_fa, category, is_approved)
          VALUES (btrim(v_tag_label), 'user_tag', true)
          RETURNING id INTO v_taxonomy_id;
        ELSE
          UPDATE public.taxonomy SET is_approved = true WHERE id = v_taxonomy_id AND is_approved = false;
        END IF;
        INSERT INTO public.edition_tags (farsi_edition_id, taxonomy_id)
        VALUES (v_edition_id, v_taxonomy_id)
        ON CONFLICT DO NOTHING;
      END IF;
    END LOOP;
  END IF;

  RETURN v_edition_id;
END;
$function$;

REVOKE ALL ON FUNCTION public._approve_new_edition_submission(jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public._approve_new_edition_submission(jsonb) TO service_role;

CREATE OR REPLACE FUNCTION public._approve_edition_field_edit(
  p_submission_id uuid,
  p_edition_id uuid,
  p_field_name text,
  p_payload jsonb,
  p_user_id uuid
)
RETURNS json
LANGUAGE plpgsql
SET search_path TO 'public'
AS $function$
DECLARE
  v_allowed_fields  TEXT[] := ARRAY[
    'title_fa', 'translator_fa', 'translator_latin', 'translated_from_language', 'publication_status', 'publisher',
    'is_in_collection', 'collection_title', 'publication_year_solar',
    'publication_year_gregorian', 'original_year', 'original_year_calendar',
    'isbn', 'page_count',
    'cast_men', 'cast_women', 'cast_nonspecific', 'cast_total',
    'duration_minutes', 'cast_age_groups', 'synopsis', 'is_verified',
    'original_title', 'title_en', 'playwright_fa', 'playwright_latin',
    'source_language', 'alternative_titles'
  ];
  v_field_name      TEXT := p_field_name;
  v_new_value_text  TEXT := p_payload->>'new_value';
  v_old_value       TEXT;
  v_work_id         UUID;
  v_sql             TEXT;
  v_ref_record      RECORD;
  v_tag_label       TEXT;
  v_taxonomy_id     UUID;
  v_old_json        JSONB;
  v_new_json        JSONB;
  v_orig_year       INTEGER;
  v_cal_val         TEXT;
  v_old_cal         TEXT;
  v_new_cal         TEXT;
  v_translated_from TEXT;
BEGIN
  IF p_edition_id IS NULL THEN
    RETURN json_build_object('success', false, 'error', 'Missing edition_id');
  END IF;

  IF NOT EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = p_edition_id) THEN
    RETURN json_build_object('success', false, 'error', 'Target edition not found');
  END IF;

  IF v_field_name = 'tags' THEN
    IF p_payload ? 'new_value' AND jsonb_typeof(p_payload->'new_value') = 'array' THEN
      SELECT COALESCE(jsonb_agg(t.label_fa ORDER BY t.label_fa), '[]'::jsonb)
      INTO v_old_json
      FROM public.edition_tags et
      INNER JOIN public.taxonomy t ON t.id = et.taxonomy_id
      WHERE et.farsi_edition_id = p_edition_id;

      DELETE FROM public.edition_tags WHERE farsi_edition_id = p_edition_id;
      FOR v_tag_label IN SELECT jsonb_array_elements_text(p_payload->'new_value') LOOP
        IF v_tag_label IS NOT NULL AND btrim(v_tag_label) <> '' THEN
          SELECT id INTO v_taxonomy_id FROM public.taxonomy WHERE label_fa = btrim(v_tag_label) LIMIT 1;
          IF v_taxonomy_id IS NULL THEN
            INSERT INTO public.taxonomy (label_fa, category, is_approved)
            VALUES (btrim(v_tag_label), 'user_tag', true)
            RETURNING id INTO v_taxonomy_id;
          ELSE
            UPDATE public.taxonomy SET is_approved = true WHERE id = v_taxonomy_id AND is_approved = false;
          END IF;
          INSERT INTO public.edition_tags (farsi_edition_id, taxonomy_id)
          VALUES (p_edition_id, v_taxonomy_id)
          ON CONFLICT DO NOTHING;
        END IF;
      END LOOP;

      INSERT INTO public.edit_history (edition_id, field_name, old_value, new_value, changed_by, submission_id)
      VALUES (p_edition_id, 'tags', v_old_json, p_payload->'new_value', p_user_id, p_submission_id);
    END IF;
    RETURN json_build_object('success', true);
  END IF;

  IF v_field_name = 'external_references' THEN
    IF p_payload ? 'new_value' AND jsonb_typeof(p_payload->'new_value') = 'array' THEN
      SELECT COALESCE(jsonb_agg(jsonb_build_object('url', er.url, 'ref_type', er.ref_type, 'title', er.title)), '[]'::jsonb)
      INTO v_old_json
      FROM public.external_references er
      WHERE er.farsi_edition_id = p_edition_id;

      DELETE FROM public.external_references WHERE farsi_edition_id = p_edition_id;
      FOR v_ref_record IN SELECT * FROM jsonb_to_recordset(p_payload->'new_value') AS x(url text, ref_type text, title text) LOOP
        IF v_ref_record.url IS NOT NULL AND btrim(v_ref_record.url) ~ '^https?://' THEN
          INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
          VALUES (
            p_edition_id,
            btrim(v_ref_record.url),
            COALESCE(NULLIF(btrim(v_ref_record.ref_type), ''), 'other'),
            NULLIF(btrim(COALESCE(v_ref_record.title, '')), '')
          );
        END IF;
      END LOOP;

      SELECT COALESCE(jsonb_agg(jsonb_build_object('url', er.url, 'ref_type', er.ref_type, 'title', er.title)), '[]'::jsonb)
      INTO v_new_json
      FROM public.external_references er
      WHERE er.farsi_edition_id = p_edition_id;

      INSERT INTO public.edit_history (edition_id, field_name, old_value, new_value, changed_by, submission_id)
      VALUES (p_edition_id, 'external_references', v_old_json, v_new_json, p_user_id, p_submission_id);
    END IF;
    RETURN json_build_object('success', true);
  END IF;

  IF v_field_name IS NULL OR NOT (v_field_name = ANY(v_allowed_fields)) THEN
    RETURN json_build_object('success', false, 'error', format('Unauthorized field: %s', COALESCE(v_field_name, 'NULL')));
  END IF;

  IF v_field_name IN ('original_title', 'title_en', 'playwright_fa', 'playwright_latin', 'source_language', 'alternative_titles') THEN
    SELECT work_id INTO v_work_id FROM public.farsi_editions WHERE id = p_edition_id;
    IF v_work_id IS NULL THEN
      RETURN json_build_object('success', false, 'error', 'Parent work not found');
    END IF;

    v_sql := format('SELECT %I::TEXT FROM public.works WHERE id = $1', v_field_name);
    EXECUTE v_sql INTO v_old_value USING v_work_id;

    IF v_field_name IN ('playwright_fa', 'playwright_latin', 'alternative_titles') THEN
      IF jsonb_typeof(p_payload->'new_value') = 'array' THEN
        v_sql := format('UPDATE public.works SET %I = $1 WHERE id = $2', v_field_name);
        EXECUTE v_sql
          USING (
            SELECT COALESCE(array_agg(btrim(x)), '{}'::text[])
            FROM jsonb_array_elements_text(p_payload->'new_value') AS x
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
    EXECUTE v_sql INTO v_old_value USING p_edition_id;

    IF v_field_name = 'original_year' THEN
      v_orig_year := NULLIF(v_new_value_text, '')::INTEGER;
      v_cal_val := NULLIF(btrim(COALESCE(p_payload->>'original_year_calendar', '')), '');
      IF v_cal_val IS NOT NULL AND v_cal_val NOT IN ('solar', 'gregorian') THEN
        RETURN json_build_object('success', false, 'error', 'Invalid calendar value');
      END IF;

      SELECT original_year_calendar INTO v_old_cal FROM public.farsi_editions WHERE id = p_edition_id;

      IF v_orig_year IS NULL THEN
        UPDATE public.farsi_editions SET original_year = NULL, original_year_calendar = NULL WHERE id = p_edition_id;
      ELSIF v_orig_year < 0 THEN
        UPDATE public.farsi_editions SET original_year = v_orig_year, original_year_calendar = 'gregorian' WHERE id = p_edition_id;
      ELSIF v_cal_val IS NOT NULL THEN
        UPDATE public.farsi_editions SET original_year = v_orig_year, original_year_calendar = v_cal_val WHERE id = p_edition_id;
      ELSE
        UPDATE public.farsi_editions SET original_year = v_orig_year WHERE id = p_edition_id;
      END IF;

      SELECT original_year_calendar INTO v_new_cal FROM public.farsi_editions WHERE id = p_edition_id;
      IF v_new_cal IS DISTINCT FROM v_old_cal THEN
        INSERT INTO public.edit_history (edition_id, field_name, old_value, new_value, changed_by, submission_id)
        VALUES (p_edition_id, 'original_year_calendar', to_jsonb(v_old_cal), to_jsonb(v_new_cal), p_user_id, p_submission_id);
      END IF;

    ELSIF v_field_name IN ('publication_year_solar', 'publication_year_gregorian', 'page_count', 'cast_men', 'cast_women', 'cast_nonspecific', 'cast_total', 'duration_minutes') THEN
      v_sql := format('UPDATE public.farsi_editions SET %I = NULLIF($1, '''')::INTEGER WHERE id = $2', v_field_name);
      EXECUTE v_sql USING v_new_value_text, p_edition_id;

    ELSIF v_field_name = 'original_year_calendar' THEN
      v_cal_val := NULLIF(btrim(COALESCE(v_new_value_text, '')), '');
      IF v_cal_val IS NOT NULL AND v_cal_val NOT IN ('solar', 'gregorian') THEN
        RETURN json_build_object('success', false, 'error', 'Invalid calendar value');
      END IF;
      UPDATE public.farsi_editions SET original_year_calendar = v_cal_val WHERE id = p_edition_id;
      SELECT work_id INTO v_work_id FROM public.farsi_editions WHERE id = p_edition_id;
      IF v_work_id IS NOT NULL THEN
        UPDATE public.works SET written_year_calendar = v_cal_val WHERE id = v_work_id;
      END IF;

    ELSIF v_field_name IN ('is_in_collection', 'is_verified') THEN
      v_sql := format('UPDATE public.farsi_editions SET %I = ($1)::BOOLEAN WHERE id = $2', v_field_name);
      EXECUTE v_sql USING v_new_value_text, p_edition_id;

    ELSIF v_field_name = 'translated_from_language' THEN
      v_translated_from := NULLIF(lower(btrim(COALESCE(v_new_value_text, ''))), '');
      IF v_translated_from = 'fa' THEN
        v_translated_from := NULL;
      END IF;
      UPDATE public.farsi_editions SET translated_from_language = v_translated_from WHERE id = p_edition_id;

    ELSIF v_field_name = 'publication_status' THEN
      UPDATE public.farsi_editions SET publication_status = v_new_value_text WHERE id = p_edition_id;

    ELSIF v_field_name IN ('translator_fa', 'translator_latin', 'cast_age_groups') THEN
      IF jsonb_typeof(p_payload->'new_value') = 'array' THEN
        v_sql := format('UPDATE public.farsi_editions SET %I = $1 WHERE id = $2', v_field_name);
        EXECUTE v_sql
          USING (
            SELECT COALESCE(array_agg(btrim(x)), '{}'::text[])
            FROM jsonb_array_elements_text(p_payload->'new_value') AS x
            WHERE btrim(x) <> ''
          ), p_edition_id;
      ELSE
        v_sql := format(
          'UPDATE public.farsi_editions SET %I = COALESCE((SELECT array_agg(btrim(val)) FROM unnest(regexp_split_to_array(COALESCE($1, ''''), ''[,،]'')) AS val WHERE btrim(val) <> ''''), ''{}''::TEXT[]) WHERE id = $2',
          v_field_name
        );
        EXECUTE v_sql USING v_new_value_text, p_edition_id;
      END IF;

    ELSE
      v_sql := format('UPDATE public.farsi_editions SET %I = $1 WHERE id = $2', v_field_name);
      EXECUTE v_sql USING v_new_value_text, p_edition_id;
    END IF;
  END IF;

  INSERT INTO public.edit_history (edition_id, field_name, old_value, new_value, changed_by, submission_id)
  VALUES (p_edition_id, v_field_name, to_jsonb(v_old_value), COALESCE(p_payload->'new_value', to_jsonb(v_new_value_text)), p_user_id, p_submission_id);

  RETURN json_build_object('success', true);
END;
$function$;

REVOKE ALL ON FUNCTION public._approve_edition_field_edit(uuid, uuid, text, jsonb, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public._approve_edition_field_edit(uuid, uuid, text, jsonb, uuid) TO service_role;

CREATE OR REPLACE FUNCTION public.approve_pending_submission (
  submission_id uuid
)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_submission          RECORD;
  v_payload             JSONB;
  v_action_type         TEXT;
  v_edition_id          UUID;
  v_book_id             UUID;
  v_field_name          TEXT;
  v_new_value_text      TEXT;
  v_user_id             UUID;
  v_caller_role         public.user_role_enum;
  v_allowed_book_fields TEXT[] := ARRAY[
    'title_fa', 'publisher', 'publication_year_solar', 'publication_year_gregorian',
    'isbn', 'total_page_count', 'publication_status'
  ];
  v_sub_res             JSON;
  v_proposed            JSONB;
  v_person_aliases      TEXT[];
BEGIN
  v_user_id := auth.uid();
  IF v_user_id IS NULL THEN
    RETURN json_build_object('success', false, 'error', 'Authentication required');
  END IF;

  v_caller_role := public.get_user_role();
  IF v_caller_role NOT IN ('moderator'::public.user_role_enum, 'admin'::public.user_role_enum) THEN
    RETURN json_build_object('success', false, 'error', 'Insufficient permissions');
  END IF;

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

  IF v_action_type = 'new_submission' THEN
    IF COALESCE(v_payload->>'submission_kind', '') = 'collection' THEN
      v_sub_res := public.create_collection_book(v_payload->'book', v_payload->'plays');
      IF NOT COALESCE((v_sub_res->>'success')::boolean, false) THEN
        RETURN v_sub_res;
      END IF;
      UPDATE public.pending_submissions
      SET status = 'approved'::public.submission_status_enum, reviewed_by = v_user_id, reviewed_at = NOW()
      WHERE id = submission_id;
      RETURN v_sub_res;
    END IF;

    IF COALESCE(v_payload->>'submission_kind', '') = 'staged_play' THEN
      v_sub_res := public.create_staged_play(v_payload->'play', v_payload->'productions');
      IF NOT COALESCE((v_sub_res->>'success')::boolean, false) THEN
        RETURN v_sub_res;
      END IF;
      UPDATE public.pending_submissions
      SET status = 'approved'::public.submission_status_enum, reviewed_by = v_user_id, reviewed_at = NOW()
      WHERE id = submission_id;
      RETURN v_sub_res;
    END IF;

    IF COALESCE(v_payload->>'submission_kind', '') = 'unproduced_play' THEN
      v_sub_res := public.create_unproduced_play(v_payload->'play');
      IF NOT COALESCE((v_sub_res->>'success')::boolean, false) THEN
        RETURN v_sub_res;
      END IF;
      UPDATE public.pending_submissions
      SET status = 'approved'::public.submission_status_enum, reviewed_by = v_user_id, reviewed_at = NOW()
      WHERE id = submission_id;
      RETURN v_sub_res;
    END IF;

    v_edition_id := public._approve_new_edition_submission(v_payload);

  ELSIF v_action_type IN ('edit_suggestion', 'direct_edit') THEN
    IF COALESCE(v_payload->>'submission_kind', '') = 'person_profile_edit' THEN
      v_proposed := COALESCE(v_payload->'proposed', '{}'::jsonb);
      IF v_proposed ? 'aliases' AND jsonb_typeof(v_proposed->'aliases') = 'array' THEN
        SELECT COALESCE(array_agg(btrim(x)), '{}'::text[])
        INTO v_person_aliases
        FROM jsonb_array_elements_text(v_proposed->'aliases') AS x
        WHERE btrim(x) <> '';
      ELSE
        v_person_aliases := NULL;
      END IF;

      v_sub_res := public.upsert_person_profile_unified(
        v_payload->>'person_name',
        v_proposed->>'bio',
        v_proposed->>'birth_year',
        v_proposed->>'death_year',
        v_proposed->>'nationality',
        v_proposed->>'latin_name',
        v_proposed->>'wikipedia_url',
        v_proposed->>'website_url',
        v_person_aliases,
        v_proposed->>'awards',
        CASE
          WHEN v_proposed ? 'social_links' AND jsonb_typeof(v_proposed->'social_links') = 'array'
          THEN v_proposed->'social_links'
          ELSE NULL
        END
      );
      IF NOT COALESCE((v_sub_res->>'success')::boolean, false) THEN
        RETURN v_sub_res;
      END IF;

      UPDATE public.pending_submissions
      SET status = 'approved'::public.submission_status_enum, reviewed_by = v_user_id, reviewed_at = NOW()
      WHERE id = submission_id;

      RETURN json_build_object(
        'success', true,
        'action_type', v_action_type,
        'person_name', v_payload->>'person_name'
      );
    END IF;

    IF COALESCE(v_payload->>'submission_kind', '') = 'book_edit' THEN
      v_book_id := NULLIF(btrim(COALESCE(v_payload->>'book_id', '')), '')::UUID;
      IF v_book_id IS NULL THEN
        RETURN json_build_object('success', false, 'error', 'Missing book_id');
      END IF;

      IF v_field_name IS NULL OR NOT (v_field_name = ANY(v_allowed_book_fields)) THEN
        RETURN json_build_object('success', false, 'error', format('Unauthorized book field: %s', COALESCE(v_field_name, 'NULL')));
      END IF;

      IF v_field_name = 'publication_status' AND btrim(COALESCE(v_new_value_text, '')) IN ('staged_unpublished', 'unproduced') THEN
        RETURN json_build_object('success', false, 'error', 'Invalid publication_status for book');
      END IF;

      v_sub_res := public.update_book_details(
        v_book_id,
        jsonb_build_object(v_field_name, v_payload->'new_value'),
        true
      );
      IF NOT COALESCE((v_sub_res->>'success')::boolean, false) THEN
        RETURN v_sub_res;
      END IF;

      IF v_edition_id IS NULL THEN
        SELECT id INTO v_edition_id
        FROM public.farsi_editions
        WHERE book_id = v_book_id
        ORDER BY position_in_book NULLS LAST, created_at ASC
        LIMIT 1;
      END IF;

      IF v_edition_id IS NOT NULL THEN
        INSERT INTO public.edit_history (edition_id, field_name, old_value, new_value, changed_by, submission_id)
        VALUES (
          v_edition_id,
          'book.' || v_field_name,
          v_payload->'current_value',
          COALESCE(v_payload->'new_value', to_jsonb(v_new_value_text)),
          v_user_id,
          submission_id
        );
      END IF;

      UPDATE public.pending_submissions
      SET status = 'approved'::public.submission_status_enum, reviewed_by = v_user_id, reviewed_at = NOW()
      WHERE id = submission_id;

      RETURN json_build_object('success', true, 'action_type', v_action_type, 'book_id', v_book_id, 'edition_id', v_edition_id);
    END IF;

    v_sub_res := public._approve_edition_field_edit(submission_id, v_edition_id, v_field_name, v_payload, v_user_id);
    IF NOT COALESCE((v_sub_res->>'success')::boolean, false) THEN
      RETURN v_sub_res;
    END IF;

  ELSIF v_action_type = 'delete_suggestion' THEN
    IF v_edition_id IS NULL THEN
      RETURN json_build_object('success', false, 'error', 'Missing edition_id');
    END IF;

    IF v_caller_role = 'admin'::public.user_role_enum THEN
      DELETE FROM public.farsi_editions WHERE id = v_edition_id;
      DELETE FROM public.works WHERE id NOT IN (SELECT DISTINCT work_id FROM public.farsi_editions);
    ELSE
      UPDATE public.farsi_editions
      SET is_verified = false,
          is_auto_hidden = CASE
            WHEN publication_status IN ('staged_unpublished', 'unproduced') THEN true
            ELSE is_auto_hidden
          END,
          auto_hidden_at = CASE
            WHEN publication_status IN ('staged_unpublished', 'unproduced') THEN COALESCE(auto_hidden_at, NOW())
            ELSE auto_hidden_at
          END
      WHERE id = v_edition_id;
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
