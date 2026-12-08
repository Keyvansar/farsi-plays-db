-- ============================================================================
-- Migration: 20261208020000_fix_stats_and_publisher_editions_rpcs.sql
-- 1. Fix `get_catalog_stats()` Postgres 42803 error (ungrouped column in
--    correlated subquery on `top_pub` CTE)
-- 2. Fix `get_publisher_editions()` Postgres 42804 error (cast `position_in_book`
--    smallint -> integer to match RETURNS TABLE)
-- ============================================================================

-- 1. Fix get_catalog_stats()
CREATE OR REPLACE FUNCTION public.get_catalog_stats()
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_is_mod boolean;
  v_result json;
BEGIN
  v_is_mod := public.get_user_role() IN ('moderator'::public.user_role_enum, 'admin'::public.user_role_enum);

  WITH visible_editions AS (
    SELECT
      e.id,
      e.work_id,
      e.book_id,
      NULLIF(btrim(e.publisher), '') AS publisher,
      CASE
        WHEN NULLIF(btrim(e.publisher), '') IS NOT NULL
        THEN normalize_farsi_text(btrim(e.publisher))
        ELSE NULL
      END AS pub_norm,
      e.publication_year_solar,
      e.translator_fa,
      w.source_language,
      w.playwright_fa
    FROM farsi_editions e
    INNER JOIN works w ON w.id = e.work_id
    WHERE v_is_mod OR e.is_verified = true
  ),
  totals AS (
    SELECT
      COUNT(*)::bigint AS editions,
      COUNT(DISTINCT work_id)::bigint AS works,
      COUNT(DISTINCT book_id) FILTER (WHERE book_id IS NOT NULL)::bigint AS books,
      (SELECT COUNT(DISTINCT normalize_farsi_text(pw)) FROM visible_editions ve CROSS JOIN LATERAL unnest(ve.playwright_fa) AS pw WHERE btrim(pw) <> '')::bigint AS playwrights,
      (SELECT COUNT(DISTINCT normalize_farsi_text(tr)) FROM visible_editions ve CROSS JOIN LATERAL unnest(ve.translator_fa) AS tr WHERE btrim(tr) <> '')::bigint AS translators,
      COUNT(DISTINCT pub_norm) FILTER (WHERE pub_norm IS NOT NULL)::bigint AS publishers
    FROM visible_editions
  ),
  by_lang AS (
    SELECT source_language AS label, COUNT(*)::bigint AS count
    FROM visible_editions
    WHERE source_language IS NOT NULL AND btrim(source_language) <> ''
    GROUP BY source_language
    ORDER BY count DESC, label ASC
    LIMIT 10
  ),
  by_dec AS (
    SELECT
      (FLOOR(publication_year_solar / 10.0) * 10)::int AS dec_num,
      COUNT(*)::bigint AS count
    FROM visible_editions
    WHERE publication_year_solar BETWEEN 1300 AND 1499
    GROUP BY dec_num
    ORDER BY dec_num ASC
  ),
  top_pub AS (
    SELECT
      (
        SELECT ve2.publisher
        FROM visible_editions ve2
        WHERE ve2.pub_norm = ve.pub_norm
        GROUP BY ve2.publisher
        ORDER BY COUNT(*) DESC, ve2.publisher ASC
        LIMIT 1
      ) AS label,
      COUNT(*)::bigint AS count
    FROM visible_editions ve
    WHERE ve.pub_norm IS NOT NULL
    GROUP BY ve.pub_norm
    ORDER BY count DESC, label ASC
    LIMIT 10
  ),
  top_pw AS (
    SELECT btrim(pw) AS label, COUNT(*)::bigint AS count
    FROM visible_editions ve
    CROSS JOIN LATERAL unnest(ve.playwright_fa) AS pw
    WHERE btrim(pw) <> ''
    GROUP BY btrim(pw)
    ORDER BY count DESC, label ASC
    LIMIT 10
  ),
  top_tr AS (
    SELECT btrim(tr) AS label, COUNT(*)::bigint AS count
    FROM visible_editions ve
    CROSS JOIN LATERAL unnest(ve.translator_fa) AS tr
    WHERE btrim(tr) <> ''
    GROUP BY btrim(tr)
    ORDER BY count DESC, label ASC
    LIMIT 10
  )
  SELECT json_build_object(
    'totals', (SELECT row_to_json(totals) FROM totals),
    'by_language', COALESCE((SELECT json_agg(row_to_json(by_lang)) FROM by_lang), '[]'::json),
    'by_decade', COALESCE((SELECT json_agg(json_build_object('label', 'دههٔ ' || dec_num::text, 'count', count)) FROM by_dec), '[]'::json),
    'top_publishers', COALESCE((SELECT json_agg(row_to_json(top_pub)) FROM top_pub), '[]'::json),
    'top_playwrights', COALESCE((SELECT json_agg(row_to_json(top_pw)) FROM top_pw), '[]'::json),
    'top_translators', COALESCE((SELECT json_agg(row_to_json(top_tr)) FROM top_tr), '[]'::json)
  ) INTO v_result;

  RETURN v_result;
END;
$function$;

GRANT EXECUTE ON FUNCTION public.get_catalog_stats() TO anon, authenticated, service_role;

-- 2. Fix get_publisher_editions() smallint -> integer cast on position_in_book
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
