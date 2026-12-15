-- ═══════════════════════════════════════════════════════════════════════════
-- Add writing-year (زمان نگارش) statistics to public.get_catalog_stats():
-- - `by_written_period`: distinct visible works grouped into historical eras
--   on a unified Gregorian timeline (Solar years converted via +621).
-- - `by_written_decade_solar`: distinct visible works with Solar Hijri
--   writing years grouped by decade (1200–1499 ه‍.ش).
-- - `written_year_summary`: total works, works with a recorded written year,
--   and earliest/latest Gregorian-equivalent writing year.
-- Also aligns visibility gating with Phase 2 (verified OR non-hidden
-- staged_unpublished) and includes min_year/max_year on by_decade for
-- click-through search links while preserving all existing JSON keys.
-- ═══════════════════════════════════════════════════════════════════════════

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
        THEN public.normalize_publisher_key(e.publisher)
        ELSE NULL
      END AS pub_norm,
      e.publication_year_solar,
      e.translator_fa,
      w.source_language,
      w.playwright_fa,
      COALESCE(e.original_year, w.written_year) AS eff_written_year,
      COALESCE(
        e.original_year_calendar,
        w.written_year_calendar,
        CASE
          WHEN COALESCE(e.original_year, w.written_year) < 0 THEN 'gregorian'
          WHEN w.source_language = 'fa' AND COALESCE(e.original_year, w.written_year) BETWEEN 1000 AND 1550 THEN 'solar'
          ELSE 'gregorian'
        END
      ) AS eff_written_calendar
    FROM public.farsi_editions e
    INNER JOIN public.works w ON w.id = e.work_id
    WHERE v_is_mod
       OR e.is_verified = true
       OR (e.publication_status = 'staged_unpublished' AND e.is_auto_hidden = false)
  ),
  visible_works_written AS (
    SELECT DISTINCT ON (ve.work_id)
      ve.work_id,
      ve.eff_written_year AS written_year,
      ve.eff_written_calendar AS written_calendar,
      CASE
        WHEN ve.eff_written_year IS NULL THEN NULL
        WHEN ve.eff_written_calendar = 'solar' THEN ve.eff_written_year + 621
        ELSE ve.eff_written_year
      END AS written_year_greg
    FROM visible_editions ve
    ORDER BY ve.work_id, (ve.eff_written_year IS NULL) ASC, ve.id ASC
  ),
  totals AS (
    SELECT
      COUNT(*)::bigint AS editions,
      COUNT(DISTINCT work_id)::bigint AS works,
      COUNT(DISTINCT book_id) FILTER (WHERE book_id IS NOT NULL)::bigint AS books,
      (SELECT COUNT(DISTINCT public.normalize_farsi_text(pw)) FROM visible_editions ve CROSS JOIN LATERAL unnest(ve.playwright_fa) AS pw WHERE btrim(pw) <> '')::bigint AS playwrights,
      (SELECT COUNT(DISTINCT public.normalize_farsi_text(tr)) FROM visible_editions ve CROSS JOIN LATERAL unnest(ve.translator_fa) AS tr WHERE btrim(tr) <> '')::bigint AS translators,
      COUNT(DISTINCT pub_norm) FILTER (WHERE pub_norm IS NOT NULL)::bigint AS publishers
    FROM visible_editions
  ),
  written_summary AS (
    SELECT
      COUNT(*) FILTER (WHERE written_year_greg IS NOT NULL)::bigint AS works_with_year,
      COUNT(*)::bigint AS total_works,
      MIN(written_year_greg)::integer AS earliest_year_greg,
      MAX(written_year_greg)::integer AS latest_year_greg
    FROM visible_works_written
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
  by_written_period AS (
    SELECT
      period_key AS key,
      period_label AS label,
      min_year,
      max_year,
      COUNT(*)::bigint AS count,
      sort_order
    FROM (
      SELECT
        CASE
          WHEN written_year_greg <= 0 THEN 'bce'
          WHEN written_year_greg BETWEEN 1 AND 1499 THEN 'c1_15'
          WHEN written_year_greg BETWEEN 1500 AND 1699 THEN 'c16_17'
          WHEN written_year_greg BETWEEN 1700 AND 1799 THEN 'c18'
          WHEN written_year_greg BETWEEN 1800 AND 1899 THEN 'c19'
          WHEN written_year_greg BETWEEN 1900 AND 1949 THEN 'c20_1'
          WHEN written_year_greg BETWEEN 1950 AND 1999 THEN 'c20_2'
          ELSE 'c21'
        END AS period_key,
        CASE
          WHEN written_year_greg <= 0 THEN 'پیش از میلاد (دوران باستان)'
          WHEN written_year_greg BETWEEN 1 AND 1499 THEN 'سده‌های ۱ تا ۱۵ میلادی'
          WHEN written_year_greg BETWEEN 1500 AND 1699 THEN 'سده‌های ۱۶ و ۱۷ میلادی'
          WHEN written_year_greg BETWEEN 1700 AND 1799 THEN 'سدهٔ ۱۸ میلادی'
          WHEN written_year_greg BETWEEN 1800 AND 1899 THEN 'سدهٔ ۱۹ میلادی'
          WHEN written_year_greg BETWEEN 1900 AND 1949 THEN '۱۹۰۰ تا ۱۹۴۹ میلادی'
          WHEN written_year_greg BETWEEN 1950 AND 1999 THEN '۱۹۵۰ تا ۱۹۹۹ میلادی'
          ELSE '۲۰۰۰ میلادی به بعد'
        END AS period_label,
        CASE
          WHEN written_year_greg <= 0 THEN NULL::integer
          WHEN written_year_greg BETWEEN 1 AND 1499 THEN 1
          WHEN written_year_greg BETWEEN 1500 AND 1699 THEN 1500
          WHEN written_year_greg BETWEEN 1700 AND 1799 THEN 1700
          WHEN written_year_greg BETWEEN 1800 AND 1899 THEN 1800
          WHEN written_year_greg BETWEEN 1900 AND 1949 THEN 1900
          WHEN written_year_greg BETWEEN 1950 AND 1999 THEN 1950
          ELSE 2000
        END AS min_year,
        CASE
          WHEN written_year_greg <= 0 THEN 0
          WHEN written_year_greg BETWEEN 1 AND 1499 THEN 1499
          WHEN written_year_greg BETWEEN 1500 AND 1699 THEN 1699
          WHEN written_year_greg BETWEEN 1700 AND 1799 THEN 1799
          WHEN written_year_greg BETWEEN 1800 AND 1899 THEN 1899
          WHEN written_year_greg BETWEEN 1900 AND 1949 THEN 1949
          WHEN written_year_greg BETWEEN 1950 AND 1999 THEN 1999
          ELSE NULL::integer
        END AS max_year,
        CASE
          WHEN written_year_greg <= 0 THEN 1
          WHEN written_year_greg BETWEEN 1 AND 1499 THEN 2
          WHEN written_year_greg BETWEEN 1500 AND 1699 THEN 3
          WHEN written_year_greg BETWEEN 1700 AND 1799 THEN 4
          WHEN written_year_greg BETWEEN 1800 AND 1899 THEN 5
          WHEN written_year_greg BETWEEN 1900 AND 1949 THEN 6
          WHEN written_year_greg BETWEEN 1950 AND 1999 THEN 7
          ELSE 8
        END AS sort_order
      FROM visible_works_written
      WHERE written_year_greg IS NOT NULL
    ) bucketed
    GROUP BY period_key, period_label, min_year, max_year, sort_order
    ORDER BY sort_order ASC
  ),
  by_written_dec_solar AS (
    SELECT
      (FLOOR(written_year / 10.0) * 10)::int AS dec_num,
      COUNT(*)::bigint AS count
    FROM visible_works_written
    WHERE written_calendar = 'solar'
      AND written_year BETWEEN 1200 AND 1499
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
    'by_decade', COALESCE((
      SELECT json_agg(
        json_build_object(
          'label', 'دههٔ ' || dec_num::text,
          'count', count,
          'min_year', dec_num,
          'max_year', dec_num + 9
        )
        ORDER BY dec_num ASC
      )
      FROM by_dec
    ), '[]'::json),
    'by_written_period', COALESCE((
      SELECT json_agg(
        json_build_object(
          'key', key,
          'label', label,
          'count', count,
          'min_year', min_year,
          'max_year', max_year
        )
        ORDER BY sort_order ASC
      )
      FROM by_written_period
    ), '[]'::json),
    'by_written_decade_solar', COALESCE((
      SELECT json_agg(
        json_build_object(
          'label', 'دههٔ ' || dec_num::text,
          'count', count,
          'min_year', dec_num,
          'max_year', dec_num + 9
        )
        ORDER BY dec_num ASC
      )
      FROM by_written_dec_solar
    ), '[]'::json),
    'written_year_summary', (SELECT row_to_json(written_summary) FROM written_summary),
    'top_publishers', COALESCE((SELECT json_agg(row_to_json(top_pub)) FROM top_pub), '[]'::json),
    'top_playwrights', COALESCE((SELECT json_agg(row_to_json(top_pw)) FROM top_pw), '[]'::json),
    'top_translators', COALESCE((SELECT json_agg(row_to_json(top_tr)) FROM top_tr), '[]'::json)
  ) INTO v_result;

  RETURN v_result;
END;
$function$;

GRANT EXECUTE ON FUNCTION public.get_catalog_stats() TO anon, authenticated, service_role;
