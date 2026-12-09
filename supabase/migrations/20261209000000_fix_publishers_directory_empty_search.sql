-- ============================================================================
-- Migration: 20261209000000_fix_publishers_directory_empty_search.sql
-- 1. Fix `get_publishers_directory` when `search_query` is empty:
--    `normalize_farsi_text('')` returns NULL on the live DB, so `v_norm`
--    must be wrapped in `COALESCE(..., '')` and city comparison must also
--    handle NULL safely.
-- 2. Harden `get_publisher_editions` empty-input guard for NULL `v_norm`.
-- ============================================================================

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
  v_offset integer;
BEGIN
  v_is_mod := public.get_user_role() IN ('moderator'::public.user_role_enum, 'admin'::public.user_role_enum);
  v_norm := COALESCE(normalize_farsi_text(btrim(COALESCE(search_query, ''))), '');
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
      AND normalize_farsi_text(btrim(fe.publisher)) IS NOT NULL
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
    WHERE v_norm = ''
       OR g.pub_norm ILIKE '%' || v_norm || '%'
       OR COALESCE(normalize_farsi_text(g.city), '') ILIKE '%' || v_norm || '%'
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
  v_norm text;
BEGIN
  v_is_mod := public.get_user_role() IN ('moderator'::public.user_role_enum, 'admin'::public.user_role_enum);
  v_norm := COALESCE(normalize_farsi_text(btrim(COALESCE(p_publisher, ''))), '');

  IF v_norm IS NULL OR v_norm = '' THEN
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
    e.position_in_book::integer AS position_in_book,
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
