-- ============================================================================
-- Migration: 20261214020000_seed_publishers_and_import_bidgol_mahi_elmi.sql
-- 1. Extend normalize_publisher_key & canonicalize_publisher_name to cover all
--    20 major Iranian drama publishers cleanly (adding هنوز، نگاه، مروارید،
--    سروش، ققنوس، اختران، فرهنگ نشر نو).
-- 2. Update get_publishers_directory to FULL OUTER JOIN aggregated editions
--    with public.publisher_profiles so all 20 profiled publishers appear in
--    /publishers (even before their editions are imported).
-- 3. Seed verified publisher_profiles for all 20 major drama publishers
--    (non-destructive: preserves any existing moderator-edited fields).
-- 4. Idempotently import 79 verified play editions (69 books) across 3 major
--    previously unimported publishers:
--    - نشر بیدگل (40 single plays)
--    - نشر ماهی (12 single plays)
--    - انتشارات علمی و فرهنگی (12 single plays + 5 collection books / 15 plays)
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Update normalize_publisher_key(text) & canonicalize_publisher_name(text)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.normalize_publisher_key(p_text text)
RETURNS text
LANGUAGE plpgsql
IMMUTABLE
SET search_path TO 'public'
AS $$
DECLARE
  v text;
BEGIN
  v := public.normalize_farsi_text(p_text);
  IF v IS NULL THEN
    RETURN NULL;
  END IF;

  -- Normalize orthographic variants (ۀ / هٔ -> ه, ؤ -> و)
  v := replace(replace(replace(v, 'ۀ', 'ه'), 'هٔ', 'ه'), 'ؤ', 'و');

  -- Strip leading verbose / generic publishing prefixes while preserving institutional names
  v := regexp_replace(v, '^(شرکت|سازمان|بنگاه|مرکز|دفتر)\s+(چاپ\s+و\s+)?(انتشارات|نشر)\s+', '');
  v := regexp_replace(v, '^(انتشارات|نشر)\s+(فرهنگی(\s+و)?\s+هنری\s+)?', '');
  v := regexp_replace(
    v,
    '^موسسه(' || chr(8204) || '?ی|\s+ی)?\s+(فرهنگی(\s+و)?\s+هنری\s+)?(انتشارات\s+|نشر\s+)?',
    ''
  );
  v := regexp_replace(v, '^(انتشارات|نشر)\s+', '');

  v := btrim(v, chr(8204) || E' \t\r\n');
  IF v = '' THEN
    RETURN NULL;
  END IF;

  -- Known historical aliases, typos & co-publication normalizations
  CASE v
    WHEN 'روشنگران', 'روشنگران و مطالعات زبان', 'روشنگران و مطالعات زنان' THEN
      v := 'روشنگران و مطالعات زنان';
    WHEN 'سازمان نشر هنر شیراز', 'جشن هنر شیراز', 'سازمان جشن هنر شیراز' THEN
      v := 'سازمان جشن هنر شیراز';
    WHEN 'علمی فرهنگی', 'علمی و فرهنگی' THEN
      v := 'علمی و فرهنگی';
    WHEN 'اندیشه سازان', 'اندیشه‌سازان' THEN
      v := 'اندیشه‌سازان';
    WHEN 'فرزان', 'فرزان روز' THEN
      v := 'فرزان روز';
    WHEN 'هنوز/قطره', 'هنوز / قطره', 'هنوز و قطره', 'هنوز و نشر قطره' THEN
      v := 'هنوز و قطره';
    WHEN 'افکار و انتشارات تجربه', 'افکار و نشر تجربه', 'افکار و تجربه' THEN
      v := 'افکار و تجربه';
    WHEN 'کتاب‌خانه ابن سینا', 'کتابخانه ابن سینا', 'کتاب‌خانه ابن‌سینا', 'کتابخانه ابن‌سینا' THEN
      v := 'کتابخانه ابن‌سینا';
    WHEN 'سورهٔ مهر', 'سوره مهر' THEN
      v := 'سوره مهر';
    WHEN 'نو', 'فرهنگ نشر نو' THEN
      v := 'فرهنگ نشر نو';
    ELSE
      NULL;
  END CASE;

  RETURN NULLIF(v, '');
END;
$$;

GRANT EXECUTE ON FUNCTION public.normalize_publisher_key(text) TO anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.canonicalize_publisher_name(p_text text)
RETURNS text
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_clean text;
  v_key text;
  v_existing text;
BEGIN
  v_clean := public.normalize_farsi_text(p_text);
  IF v_clean IS NULL THEN
    RETURN NULL;
  END IF;

  v_key := public.normalize_publisher_key(v_clean);
  IF v_key IS NULL THEN
    RETURN NULL;
  END IF;

  -- Deterministic canonical titles for all catalog publishers (official bibliographic standard)
  CASE v_key
    WHEN 'نی' THEN RETURN 'نشر نی';
    WHEN 'بیدگل' THEN RETURN 'نشر بیدگل';
    WHEN 'قطره' THEN RETURN 'نشر قطره';
    WHEN 'نیلا' THEN RETURN 'انتشارات نیلا';
    WHEN 'افراز' THEN RETURN 'انتشارات افراز';
    WHEN 'نمایش' THEN RETURN 'انتشارات نمایش';
    WHEN 'نوروز هنر' THEN RETURN 'نشر نوروز هنر';
    WHEN 'چشمه' THEN RETURN 'نشر چشمه';
    WHEN 'امیرکبیر' THEN RETURN 'انتشارات امیرکبیر';
    WHEN 'هرمس' THEN RETURN 'نشر هرمس';
    WHEN 'تجربه' THEN RETURN 'انتشارات تجربه';
    WHEN 'دیگر' THEN RETURN 'نشر دیگر';
    WHEN 'مینا' THEN RETURN 'انتشارات مینا';
    WHEN 'روشنگران و مطالعات زنان' THEN RETURN 'انتشارات روشنگران و مطالعات زنان';
    WHEN 'نیل' THEN RETURN 'انتشارات نیل';
    WHEN 'افکار و تجربه' THEN RETURN 'نشر افکار و انتشارات تجربه';
    WHEN 'امید' THEN RETURN 'انتشارات امید';
    WHEN 'خوارزمی' THEN RETURN 'انتشارات خوارزمی';
    WHEN 'زوار' THEN RETURN 'انتشارات زوار';
    WHEN 'سازمان جشن هنر شیراز' THEN RETURN 'سازمان جشن هنر شیراز';
    WHEN 'سیامک' THEN RETURN 'انتشارات سیامک';
    WHEN 'علمی و فرهنگی' THEN RETURN 'انتشارات علمی و فرهنگی';
    WHEN 'فردا' THEN RETURN 'انتشارات فردا';
    WHEN 'فرزان روز' THEN RETURN 'نشر فرزان روز';
    WHEN 'ماهی' THEN RETURN 'نشر ماهی';
    WHEN 'آگاه' THEN RETURN 'انتشارات آگاه';
    WHEN 'اشرافی' THEN RETURN 'انتشارات اشرافی';
    WHEN 'اندیشه' THEN RETURN 'انتشارات اندیشه';
    WHEN 'اندیشه‌سازان' THEN RETURN 'انتشارات اندیشه‌سازان';
    WHEN 'اختران' THEN RETURN 'نشر اختران';
    WHEN 'بوتیمار' THEN RETURN 'انتشارات بوتیمار';
    WHEN 'به‌نگار' THEN RETURN 'انتشارات به‌نگار';
    WHEN 'ثالث' THEN RETURN 'نشر ثالث';
    WHEN 'دیبایه' THEN RETURN 'نشر دیبایه';
    WHEN 'سپیده' THEN RETURN 'انتشارات سپیده';
    WHEN 'سحر' THEN RETURN 'انتشارات سحر';
    WHEN 'سروش' THEN RETURN 'انتشارات سروش';
    WHEN 'سوره مهر' THEN RETURN 'انتشارات سوره مهر';
    WHEN 'فرخی' THEN RETURN 'انتشارات فرخی';
    WHEN 'فردوسی' THEN RETURN 'انتشارات فردوسی';
    WHEN 'فرهنگ جاوید' THEN RETURN 'نشر فرهنگ جاوید';
    WHEN 'فرهنگ نشر نو' THEN RETURN 'فرهنگ نشر نو';
    WHEN 'ققنوس' THEN RETURN 'انتشارات ققنوس';
    WHEN 'کارگاه تئاتر تهران' THEN RETURN 'کارگاه تئاتر تهران';
    WHEN 'کتابخانه ابن‌سینا' THEN RETURN 'کتابخانه ابن‌سینا';
    WHEN 'ماهور' THEN RETURN 'انتشارات ماهور';
    WHEN 'مانوش' THEN RETURN 'نشر مانوش';
    WHEN 'مرکز' THEN RETURN 'نشر مرکز';
    WHEN 'مروارید' THEN RETURN 'انتشارات مروارید';
    WHEN 'مشکی' THEN RETURN 'نشر مشکی';
    WHEN 'مکتب تهران' THEN RETURN 'انتشارات مکتب تهران';
    WHEN 'ناهید' THEN RETURN 'انتشارات ناهید';
    WHEN 'نگاه' THEN RETURN 'انتشارات نگاه';
    WHEN 'هزاره سوم' THEN RETURN 'انتشارات هزاره سوم';
    WHEN 'هنوز' THEN RETURN 'نشر هنوز';
    WHEN 'هنوز و قطره' THEN RETURN 'نشر هنوز و نشر قطره';
    ELSE NULL;
  END CASE;

  -- Dynamic lookup against publisher_profiles for future publishers
  SELECT pp.publisher_name INTO v_existing
  FROM public.publisher_profiles pp
  WHERE public.normalize_publisher_key(pp.publisher_name) = v_key
  LIMIT 1;

  IF v_existing IS NOT NULL THEN
    RETURN v_existing;
  END IF;

  -- Dynamic lookup against existing verified editions for future publishers
  SELECT fe.publisher INTO v_existing
  FROM public.farsi_editions fe
  WHERE fe.publisher IS NOT NULL
    AND fe.is_verified = true
    AND public.normalize_publisher_key(fe.publisher) = v_key
  GROUP BY fe.publisher
  ORDER BY COUNT(*) DESC, fe.publisher ASC
  LIMIT 1;

  IF v_existing IS NOT NULL THEN
    RETURN v_existing;
  END IF;

  -- Fallback standard for brand-new unseen publishers
  IF v_clean ~ '^(مؤسسه|موسسه|شرکت|بنگاه|دفتر)\s+'
     OR v_clean ~ '^(انتشارات|نشر)\s+(مؤسسه|موسسه|فرهنگی(\s+و)?\s+هنری)\s+'
     OR v_clean ~ '^سازمان\s+(انتشارات|نشر)\s+'
  THEN
    RETURN 'نشر ' || v_key;
  END IF;

  IF v_clean ~ '^(نشر|انتشارات|سازمان|کارگاه|کتابخانه|کتاب‌خانه|دانشگاه|فرهنگستان|انجمن|کانون|بنیاد|حوزه)\s+' THEN
    RETURN v_clean;
  END IF;

  RETURN 'نشر ' || v_key;
END;
$$;

GRANT EXECUTE ON FUNCTION public.canonicalize_publisher_name(text) TO anon, authenticated, service_role;

-- Backfill any pre-existing records affected by the 7 newly added canonical names
UPDATE public.books
SET publisher = public.canonicalize_publisher_name(publisher)
WHERE publisher IS NOT NULL
  AND publisher IS DISTINCT FROM public.canonicalize_publisher_name(publisher);

UPDATE public.farsi_editions
SET publisher = public.canonicalize_publisher_name(publisher)
WHERE publisher IS NOT NULL
  AND publisher IS DISTINCT FROM public.canonicalize_publisher_name(publisher);

UPDATE public.publisher_profiles pp
SET
  publisher_name = public.canonicalize_publisher_name(pp.publisher_name),
  publisher_name_norm = public.normalize_farsi_text(public.canonicalize_publisher_name(pp.publisher_name))
WHERE public.canonicalize_publisher_name(pp.publisher_name) IS NOT NULL
  AND pp.publisher_name IS DISTINCT FROM public.canonicalize_publisher_name(pp.publisher_name)
  AND NOT EXISTS (
    SELECT 1 FROM public.publisher_profiles existing
    WHERE existing.publisher_name_norm = public.normalize_farsi_text(public.canonicalize_publisher_name(pp.publisher_name))
      AND existing.id <> pp.id
  );

-- ----------------------------------------------------------------------------
-- 2. Update get_publishers_directory to include profiled publishers with 0 editions
-- ----------------------------------------------------------------------------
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
  v_is_mod          boolean;
  v_norm            text;
  v_key             text;
  v_compact_key     text;
  v_pub_key         text;
  v_norm_pattern    text;
  v_key_pattern     text;
  v_compact_pattern text;
  v_pub_key_pattern text;
  v_size            integer;
  v_offset          integer;
BEGIN
  v_is_mod := public.get_user_role() IN ('moderator'::public.user_role_enum, 'admin'::public.user_role_enum);
  v_norm := COALESCE(public.normalize_farsi_text(search_query), '');
  v_key := COALESCE(public.normalize_farsi_search_key(search_query), '');
  v_compact_key := COALESCE(public.normalize_farsi_compact_key(search_query), '');
  v_pub_key := COALESCE(public.normalize_publisher_key(search_query), '');
  v_norm_pattern := '%' || public.escape_like_pattern(v_norm) || '%';
  v_key_pattern := '%' || public.escape_like_pattern(v_key) || '%';
  v_compact_pattern := '%' || public.escape_like_pattern(v_compact_key) || '%';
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
  edition_agg AS (
    SELECT
      re.pub_key,
      (
        SELECT re2.pub_raw
        FROM raw_editions re2
        WHERE re2.pub_key = re.pub_key
        GROUP BY re2.pub_raw
        ORDER BY COUNT(*) DESC, re2.pub_raw ASC
        LIMIT 1
      ) AS top_raw_name,
      COUNT(DISTINCT re.edition_id) AS ed_cnt,
      COUNT(DISTINCT re.book_id) FILTER (WHERE re.book_id IS NOT NULL) AS bk_cnt,
      MAX(re.publication_year_solar) AS max_year
    FROM raw_editions re
    GROUP BY re.pub_key
  ),
  profile_rows AS (
    SELECT DISTINCT ON (public.normalize_publisher_key(pp.publisher_name))
      public.normalize_publisher_key(pp.publisher_name) AS pub_key,
      pp.publisher_name,
      pp.description,
      pp.city,
      pp.founded_year,
      pp.website_url
    FROM public.publisher_profiles pp
    WHERE public.normalize_publisher_key(pp.publisher_name) IS NOT NULL
    ORDER BY public.normalize_publisher_key(pp.publisher_name), pp.updated_at DESC
  ),
  grouped AS (
    SELECT
      COALESCE(ea.pub_key, pr.pub_key) AS pub_key,
      COALESCE(pr.publisher_name, ea.top_raw_name) AS canonical_name,
      COALESCE(ea.ed_cnt, 0::bigint) AS ed_cnt,
      COALESCE(ea.bk_cnt, 0::bigint) AS bk_cnt,
      ea.max_year AS max_year,
      pr.description,
      pr.city,
      pr.founded_year,
      pr.website_url
    FROM edition_agg ea
    FULL OUTER JOIN profile_rows pr
      ON pr.pub_key = ea.pub_key
  ),
  filtered AS (
    SELECT
      g.*,
      CASE
        WHEN v_norm = '' THEN 2
        WHEN COALESCE(public.normalize_farsi_text(g.canonical_name), '') ILIKE v_norm_pattern ESCAPE '\'
          OR COALESCE(public.normalize_farsi_search_key(g.canonical_name), '') ILIKE v_key_pattern ESCAPE '\'
          OR (char_length(v_compact_key) >= 3 AND COALESCE(public.normalize_farsi_compact_key(g.canonical_name), '') ILIKE v_compact_pattern ESCAPE '\')
          OR (v_pub_key <> '' AND g.pub_key ILIKE v_pub_key_pattern ESCAPE '\')
          OR COALESCE(public.normalize_farsi_text(g.city), '') ILIKE v_norm_pattern ESCAPE '\'
        THEN 2
        WHEN char_length(v_compact_key) >= 3 AND (
          public.similarity(COALESCE(public.normalize_farsi_compact_key(g.canonical_name), ''), v_compact_key) >= 0.30
          OR (v_pub_key <> '' AND public.similarity(g.pub_key, v_pub_key) >= 0.30)
        )
        THEN 1
        ELSE 0
      END AS match_rank
    FROM grouped g
  ),
  visible_filtered AS (
    SELECT * FROM filtered WHERE match_rank > 0
  ),
  counted AS (
    SELECT COUNT(*) AS cnt FROM visible_filtered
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
  FROM visible_filtered f
  ORDER BY
    f.match_rank DESC,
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

-- ----------------------------------------------------------------------------
-- 3. Seed verified profiles for the 20 major Iranian drama publishers
-- ----------------------------------------------------------------------------
INSERT INTO public.publisher_profiles (
  publisher_name,
  publisher_name_norm,
  description,
  city,
  founded_year,
  website_url
)
SELECT
  p.publisher_name,
  public.normalize_farsi_text(p.publisher_name),
  p.description,
  p.city,
  p.founded_year,
  p.website_url
FROM (
  VALUES
    (
      'انتشارات نیلا',
      'از ناشران تخصصی و پیشگام در انتشار نمایشنامه‌های تألیفی و ترجمه، تئاتر و سینما در ایران؛ ناشر آثار نمایشنامه‌نویسان برجسته معاصر ایران و جهان.',
      'تهران',
      '۱۳۷۶',
      'https://nilabook.com'
    ),
    (
      'نشر بیدگل',
      'ناشر فعال در حوزه ادبیات نمایشی، علوم انسانی و تئاتر معاصر؛ ناشر مجموعه‌های مهمی از نمایشنامه‌های ایبسن، بکت، مک‌دونا، آرتور میلر، اوریپید و نمایشنامه‌نویسان ایرانی.',
      'تهران',
      '۱۳۸۶',
      'https://bidgol.ir'
    ),
    (
      'نشر قطره',
      'از ناشران پرکار و باسابقه ادبیات نمایشی در ایران؛ دارای کارنامه‌ای گسترده در انتشار نمایشنامه‌های کلاسیک و مدرن جهان و آثار نمایشنامه‌نویسان ایرانی.',
      'تهران',
      '۱۳۶۷',
      'https://nashreghatreh.com'
    ),
    (
      'انتشارات نمایش',
      'واحد انتشاراتی تخصصی وابسته به انجمن هنرهای نمایشی ایران؛ از مهم‌ترین مراکز چاپ نمایشنامه‌های ایرانی، متون پژوهشی و تاریخ تئاتر ایران.',
      'تهران',
      '۱۳۶۵',
      NULL
    ),
    (
      'انتشارات افراز',
      'ناشر تخصصی در حوزه هنرهای نمایشی، نمایشنامه‌نویسی، سینما و نقد تئاتر با فهرست گسترده‌ای از متون نمایشی تألیفی و ترجمه.',
      'تهران',
      '۱۳۸۰',
      'https://afrazbook.com'
    ),
    (
      'نشر چشمه',
      'از ناشران شاخص ادبیات معاصر ایران؛ ناشر نمایشنامه‌های مهم تألیفی و ترجمه در مجموعه «تئاتر چشمه» و آثار نمایشنامه‌نویسان معاصر.',
      'تهران',
      '۱۳۶۳',
      'https://cheshmeh.ir'
    ),
    (
      'نشر مرکز',
      'ناشر معتبر در حوزه ادبیات، فلسفه، تاریخ و هنر؛ منتشرکننده گزیده‌ای از نمایشنامه‌های کلاسیک و مدرن و پژوهش‌های مرتبط با تئاتر.',
      'تهران',
      '۱۳۶۴',
      'https://nashremarkaz.com'
    ),
    (
      'انتشارات روشنگران و مطالعات زنان',
      'ناشر باسابقه ادبیات، نمایشنامه و مطالعات فرهنگی؛ ناشر بسیاری از آثار بهرام بیضایی و شماری از نمایشنامه‌های مهم ایران و جهان.',
      'تهران',
      '۱۳۶۳',
      'https://roshangaran-pub.ir'
    ),
    (
      'نشر هنوز',
      'ناشر مستقل در حوزه ادبیات و هنرهای نمایشی با تمرکز بر نمایشنامه‌های معاصر ایران و ترجمه‌های تازه از درام مدرن جهان.',
      'تهران',
      '۱۳۹۴',
      'https://hanoozbook.ir'
    ),
    (
      'انتشارات خوارزمی',
      'از ناشران کلاسیک و تأثیرگذار ایران؛ ناشر ترجمه‌های ماندگار نمایشنامه‌های کلاسیک جهان از جمله آثار شکسپیر، مولیر، ایبسن و چخوف.',
      'تهران',
      '۱۳۴۷',
      'https://kharazmipub.ir'
    ),
    (
      'انتشارات علمی و فرهنگی',
      'از قدیمی‌ترین مؤسسات نشر ایران (میراث‌دار بنگاه ترجمه و نشر کتاب)؛ ناشر ترجمه‌های مرجع نمایشنامه‌های یونان باستان، شکسپیر، شیلر، مولیر و ایبسن.',
      'تهران',
      '۱۳۳۲',
      'https://elmifarhangi.ir'
    ),
    (
      'نشر ماهی',
      'ناشر شناخته‌شده ادبیات، فلسفه و هنر؛ منتشرکننده مجموعه‌ای دقیق و ویراسته از نمایشنامه‌های مدرن و کلاسیک جهان از جمله آثار کامو، استاپارد، دورفمن و هاندکه.',
      'تهران',
      '۱۳۸۰',
      'https://nashremahi.com'
    ),
    (
      'انتشارات سوره مهر',
      'مؤسسه انتشاراتی حوزه هنری؛ ناشر ده‌ها نمایشنامه ایرانی، مجموعه نمایشنامه‌های برگزیده جشنواره‌ها و آثار پژوهشی تئاتر.',
      'تهران',
      '۱۳۷۸',
      'https://sooremehr.ir'
    ),
    (
      'انتشارات نگاه',
      'از ناشران باسابقه ادبیات کلاسیک و معاصر ایران و جهان؛ منتشرکننده شماری از نمایشنامه‌های مطرح ایرانی و ترجمه‌های ادبی.',
      'تهران',
      '۱۳۵۲',
      'https://negahpub.com'
    ),
    (
      'انتشارات مروارید',
      'از ناشران قدیمی ادبیات، شعر و هنر در ایران؛ ناشر آثار نمایشنامه‌نویسان برجسته ایرانی و ترجمه‌های کلاسیک تئاتر.',
      'تهران',
      '۱۳۴۰',
      'https://morvarid-pub.com'
    ),
    (
      'انتشارات سروش',
      'مؤسسه انتشاراتی صدا و سیما؛ ناشر شماری از نمایشنامه‌های کلاسیک، آثار رادیویی و متون آموزشی هنرهای نمایشی.',
      'تهران',
      '۱۳۴۶',
      'https://soroushpub.com'
    ),
    (
      'انتشارات ققنوس',
      'ناشر باسابقه در حوزه ادبیات، تاریخ، فلسفه و هنر؛ منتشرکننده گزیده‌ای از نمایشنامه‌های شاخص جهان و کتاب‌های نظریه تئاتر.',
      'تهران',
      '۱۳۵۶',
      'https://qoqnoos.ir'
    ),
    (
      'نشر ثالث',
      'ناشر پرکار در حوزه ادبیات داستانی، شعر و ادبیات نمایشی؛ منتشرکننده نمایشنامه‌های ترجمه و تألیفی معاصر.',
      'تهران',
      '۱۳۷۵',
      'https://salesspublication.com'
    ),
    (
      'نشر اختران',
      'ناشر فعال در حوزه علوم انسانی، فلسفه، سینما و ادبیات نمایشی؛ منتشرکننده نمایشنامه‌ها و متون نظری تئاتر.',
      'تهران',
      '۱۳۷۹',
      'https://akhtaranbook.ir'
    ),
    (
      'فرهنگ نشر نو',
      'از ناشران معتبر ادبیات، فرهنگ و علوم انسانی در ایران؛ ناشر ترجمه‌های ویراسته از نمایشنامه‌های مهم ادبیات جهان.',
      'تهران',
      '۱۳۶۰',
      'https://nashrenow.com'
    )
) AS p(publisher_name, description, city, founded_year, website_url)
ON CONFLICT (publisher_name_norm) DO UPDATE SET
  description  = COALESCE(NULLIF(btrim(public.publisher_profiles.description), ''), EXCLUDED.description),
  city         = COALESCE(NULLIF(btrim(public.publisher_profiles.city), ''), EXCLUDED.city),
  founded_year = COALESCE(NULLIF(btrim(public.publisher_profiles.founded_year), ''), EXCLUDED.founded_year),
  website_url  = COALESCE(NULLIF(btrim(public.publisher_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at   = now();

-- ----------------------------------------------------------------------------
-- 4. Idempotent import of 79 verified plays across 3 major publishers:
--    نشر بیدگل (40), نشر ماهی (12), انتشارات علمی و فرهنگی (27)
-- ----------------------------------------------------------------------------
DO $import_publishers$
DECLARE
  v_rec         RECORD;
  v_play        RECORD;
  v_pub_canon   text;
  v_authors     text[];
  v_latin       text[];
  v_translators text[];
  v_work_id     uuid;
  v_book_id     uuid;
  v_pos         smallint;
  v_cal         text;
BEGIN
  FOR v_rec IN
    SELECT * FROM jsonb_to_recordset($pubcatalog$[
      {"publisher":"نشر بیدگل","book_title":"در انتظار گودو","is_collection":false,"isbn":"978-600-5193-00-8","year":1399,"pages":188,"plays":[{"title_fa":"در انتظار گودو","playwright_fa":["ساموئل بکت"],"playwright_latin":["Samuel Beckett"],"translator_fa":["علی‌اکبر علیزاد"],"source_language":"fr","original_title":"En attendant Godot","title_en":"Waiting for Godot","written_year":1949,"written_year_calendar":"gregorian"}]},
      {"publisher":"نشر بیدگل","book_title":"دست آخر","is_collection":false,"isbn":"978-622-6863-33-9","year":1399,"pages":83,"plays":[{"title_fa":"دست آخر","playwright_fa":["ساموئل بکت"],"playwright_latin":["Samuel Beckett"],"translator_fa":["علی‌اکبر علیزاد"],"source_language":"fr","original_title":"Fin de partie","title_en":"Endgame","written_year":1957,"written_year_calendar":"gregorian"}]},
      {"publisher":"نشر بیدگل","book_title":"جن‌زدگان","is_collection":false,"isbn":"978-600-7806-36-1","year":1400,"pages":137,"plays":[{"title_fa":"جن‌زدگان","playwright_fa":["هنریک ایبسن"],"playwright_latin":["Henrik Ibsen"],"translator_fa":["بهزاد قادری"],"source_language":"no","original_title":"Gengangere","title_en":"Ghosts","written_year":1881,"written_year_calendar":"gregorian"}]},
      {"publisher":"نشر بیدگل","book_title":"عروسک‌خانه","is_collection":false,"isbn":"978-600-7806-82-1","year":null,"pages":144,"plays":[{"title_fa":"عروسک‌خانه","playwright_fa":["هنریک ایبسن"],"playwright_latin":["Henrik Ibsen"],"translator_fa":["بهزاد قادری"],"source_language":"no","original_title":"Et dukkehjem","title_en":"A Doll's House","written_year":1879,"written_year_calendar":"gregorian"}]},
      {"publisher":"نشر بیدگل","book_title":"دشمن مردم","is_collection":false,"isbn":"978-600-7806-56-2","year":null,"pages":182,"plays":[{"title_fa":"دشمن مردم","playwright_fa":["هنریک ایبسن"],"playwright_latin":["Henrik Ibsen"],"translator_fa":["بهزاد قادری"],"source_language":"no","original_title":"En folkefiende","title_en":"An Enemy of the People","written_year":1882,"written_year_calendar":"gregorian"}]},
      {"publisher":"نشر بیدگل","book_title":"پر گنت","is_collection":false,"isbn":"978-622-6863-18-6","year":1400,"pages":321,"plays":[{"title_fa":"پر گنت","playwright_fa":["هنریک ایبسن"],"playwright_latin":["Henrik Ibsen"],"translator_fa":["بهزاد قادری"],"source_language":"no","original_title":"Peer Gynt","title_en":"Peer Gynt","written_year":1867,"written_year_calendar":"gregorian"}]},
      {"publisher":"نشر بیدگل","book_title":"روسمرسهولم","is_collection":false,"isbn":"978-600-7806-23-4","year":null,"pages":138,"plays":[{"title_fa":"روسمرسهولم","playwright_fa":["هنریک ایبسن"],"playwright_latin":["Henrik Ibsen"],"translator_fa":["بهزاد قادری"],"source_language":"no","original_title":"Rosmersholm","title_en":"Rosmersholm","written_year":1886,"written_year_calendar":"gregorian"}]},
      {"publisher":"نشر بیدگل","book_title":"ارکان جامعه","is_collection":false,"isbn":"978-622-313-161-5","year":null,"pages":null,"plays":[{"title_fa":"ارکان جامعه","playwright_fa":["هنریک ایبسن"],"playwright_latin":["Henrik Ibsen"],"translator_fa":["بهزاد قادری"],"source_language":"no","original_title":"Samfundets støtter","title_en":"Pillars of Society","written_year":1877,"written_year_calendar":"gregorian"}]},
      {"publisher":"نشر بیدگل","book_title":"هدا گابلر","is_collection":false,"isbn":"978-622-6401-17-3","year":1398,"pages":295,"plays":[{"title_fa":"هدا گابلر","playwright_fa":["هنریک ایبسن"],"playwright_latin":["Henrik Ibsen"],"translator_fa":["بهزاد قادری"],"source_language":"no","original_title":"Hedda Gabler","title_en":"Hedda Gabler","written_year":1890,"written_year_calendar":"gregorian"}]},
      {"publisher":"نشر بیدگل","book_title":"مرغابی وحشی","is_collection":false,"isbn":"978-600-7806-17-3","year":1394,"pages":222,"plays":[{"title_fa":"مرغابی وحشی","playwright_fa":["هنریک ایبسن"],"playwright_latin":["Henrik Ibsen"],"translator_fa":["بهزاد قادری","یدالله آقاعباسی"],"source_language":"no","original_title":"Vildanden","title_en":"The Wild Duck","written_year":1884,"written_year_calendar":"gregorian"}]},
      {"publisher":"نشر بیدگل","book_title":"بانوی دریایی","is_collection":false,"isbn":"978-622-7554-92-2","year":1402,"pages":378,"plays":[{"title_fa":"بانوی دریایی","playwright_fa":["هنریک ایبسن"],"playwright_latin":["Henrik Ibsen"],"translator_fa":["بهزاد قادری"],"source_language":"no","original_title":"Fruen fra havet","title_en":"The Lady from the Sea","written_year":1888,"written_year_calendar":"gregorian"}]},
      {"publisher":"نشر بیدگل","book_title":"وقتی ما مردگان سر برداریم","is_collection":false,"isbn":"978-600-7806-22-7","year":1397,"pages":114,"plays":[{"title_fa":"وقتی ما مردگان سر برداریم","playwright_fa":["هنریک ایبسن"],"playwright_latin":["Henrik Ibsen"],"translator_fa":["بهزاد قادری"],"source_language":"no","original_title":"Når vi døde vågner","title_en":"When We Dead Awaken","written_year":1899,"written_year_calendar":"gregorian"}]},
      {"publisher":"نشر بیدگل","book_title":"مراسم قطع دست در اسپوکن","is_collection":false,"isbn":"978-600-5193-80-0","year":null,"pages":112,"plays":[{"title_fa":"مراسم قطع دست در اسپوکن","playwright_fa":["مارتین مک‌دونا"],"playwright_latin":["Martin McDonagh"],"translator_fa":["بهرنگ رجبی"],"source_language":"en","original_title":"A Behanding in Spokane","title_en":"A Behanding in Spokane","written_year":2010,"written_year_calendar":"gregorian"}]},
      {"publisher":"نشر بیدگل","book_title":"جمجمه‌ای در کانه‌مارا","is_collection":false,"isbn":"978-600-5193-98-5","year":1394,"pages":102,"plays":[{"title_fa":"جمجمه‌ای در کانه‌مارا","playwright_fa":["مارتین مک‌دونا"],"playwright_latin":["Martin McDonagh"],"translator_fa":["بهرنگ رجبی"],"source_language":"en","original_title":"A Skull in Connemara","title_en":"A Skull in Connemara","written_year":1997,"written_year_calendar":"gregorian"}]},
      {"publisher":"نشر بیدگل","book_title":"غرب غم‌زده","is_collection":false,"isbn":"978-600-7806-50-0","year":null,"pages":null,"plays":[{"title_fa":"غرب غم‌زده","playwright_fa":["مارتین مک‌دونا"],"playwright_latin":["Martin McDonagh"],"translator_fa":["بهرنگ رجبی"],"source_language":"en","original_title":"The Lonesome West","title_en":"The Lonesome West","written_year":1997,"written_year_calendar":"gregorian"}]},
      {"publisher":"نشر بیدگل","book_title":"مأمورهای اعدام","is_collection":false,"isbn":"978-600-7806-16-6","year":1398,"pages":170,"plays":[{"title_fa":"مأمورهای اعدام","playwright_fa":["مارتین مک‌دونا"],"playwright_latin":["Martin McDonagh"],"translator_fa":["بهرنگ رجبی"],"source_language":"en","original_title":"Hangmen","title_en":"Hangmen","written_year":2015,"written_year_calendar":"gregorian"}]},
      {"publisher":"نشر بیدگل","book_title":"یک ماجرای خیلی خیلی خیلی سیاه","is_collection":false,"isbn":"978-622-6401-01-2","year":1398,"pages":96,"plays":[{"title_fa":"یک ماجرای خیلی خیلی خیلی سیاه","playwright_fa":["مارتین مک‌دونا"],"playwright_latin":["Martin McDonagh"],"translator_fa":["بهرنگ رجبی"],"source_language":"en","original_title":"A Very Very Very Dark Matter","title_en":"A Very Very Very Dark Matter","written_year":2018,"written_year_calendar":"gregorian"}]},
      {"publisher":"نشر بیدگل","book_title":"مرگ فروشنده","is_collection":false,"isbn":"978-622-6401-93-7","year":null,"pages":164,"plays":[{"title_fa":"مرگ فروشنده","playwright_fa":["آرتور میلر"],"playwright_latin":["Arthur Miller"],"translator_fa":["حسن ملکی"],"source_language":"en","original_title":"Death of a Salesman","title_en":"Death of a Salesman","written_year":1949,"written_year_calendar":"gregorian"}]},
      {"publisher":"نشر بیدگل","book_title":"قیمت","is_collection":false,"isbn":"978-622-313-168-4","year":null,"pages":140,"plays":[{"title_fa":"قیمت","playwright_fa":["آرتور میلر"],"playwright_latin":["Arthur Miller"],"translator_fa":["حسن ملکی"],"source_language":"en","original_title":"The Price","title_en":"The Price","written_year":1968,"written_year_calendar":"gregorian"}]},
      {"publisher":"نشر بیدگل","book_title":"چشم‌اندازی از پل","is_collection":false,"isbn":"978-622-7554-01-4","year":null,"pages":115,"plays":[{"title_fa":"چشم‌اندازی از پل","playwright_fa":["آرتور میلر"],"playwright_latin":["Arthur Miller"],"translator_fa":["حسن ملکی"],"source_language":"en","original_title":"A View from the Bridge","title_en":"A View from the Bridge","written_year":1955,"written_year_calendar":"gregorian"}]},
      {"publisher":"نشر بیدگل","book_title":"بوته آزمایش","is_collection":false,"isbn":"978-622-313-137-7","year":1403,"pages":186,"plays":[{"title_fa":"بوته آزمایش","playwright_fa":["آرتور میلر"],"playwright_latin":["Arthur Miller"],"translator_fa":["حسن ملکی"],"source_language":"en","original_title":"The Crucible","title_en":"The Crucible","written_year":1953,"written_year_calendar":"gregorian"}]},
      {"publisher":"نشر بیدگل","book_title":"اولئانا","is_collection":false,"isbn":"978-600-5193-01-5","year":null,"pages":140,"plays":[{"title_fa":"اولئانا","playwright_fa":["دیوید ممت"],"playwright_latin":["David Mamet"],"translator_fa":["علی‌اکبر علیزاد"],"source_language":"en","original_title":"Oleanna","title_en":"Oleanna","written_year":1992,"written_year_calendar":"gregorian"}]},
      {"publisher":"نشر بیدگل","book_title":"خدای دوزخ","is_collection":false,"isbn":"978-600-5193-61-9","year":1398,"pages":92,"plays":[{"title_fa":"خدای دوزخ","playwright_fa":["سام شپارد"],"playwright_latin":["Sam Shepard"],"translator_fa":["وازریک درساهاکیان"],"source_language":"en","original_title":"The God of Hell","title_en":"The God of Hell","written_year":2004,"written_year_calendar":"gregorian"}]},
      {"publisher":"نشر بیدگل","book_title":"اتاق ورونیکا","is_collection":false,"isbn":"978-600-5193-62-6","year":null,"pages":null,"plays":[{"title_fa":"اتاق ورونیکا","playwright_fa":["آیرا لوین"],"playwright_latin":["Ira Levin"],"translator_fa":["شهرام زرگر"],"source_language":"en","original_title":"Veronica's Room","title_en":"Veronica's Room","written_year":1973,"written_year_calendar":"gregorian"}]},
      {"publisher":"نشر بیدگل","book_title":"بیرون از مولینگار","is_collection":false,"isbn":"978-600-7806-01-2","year":1394,"pages":107,"plays":[{"title_fa":"بیرون از مولینگار","playwright_fa":["جان پاتریک شنلی"],"playwright_latin":["John Patrick Shanley"],"translator_fa":["حمید احیا"],"source_language":"en","original_title":"Outside Mullingar","title_en":"Outside Mullingar","written_year":2014,"written_year_calendar":"gregorian"}]},
      {"publisher":"نشر بیدگل","book_title":"چرخ","is_collection":false,"isbn":"978-600-7806-69-2","year":null,"pages":160,"plays":[{"title_fa":"چرخ","playwright_fa":["زینی هریس"],"playwright_latin":["Zinnie Harris"],"translator_fa":["محمد منعم"],"source_language":"en","original_title":"The Wheel","title_en":"The Wheel","written_year":2011,"written_year_calendar":"gregorian"}]},
      {"publisher":"نشر بیدگل","book_title":"عمو سام من","is_collection":false,"isbn":null,"year":null,"pages":130,"plays":[{"title_fa":"عمو سام من","playwright_fa":["لن جنکین"],"playwright_latin":["Len Jenkin"],"translator_fa":["علی حاج ملاعلی"],"source_language":"en","original_title":"My Uncle Sam","title_en":"My Uncle Sam","written_year":1983,"written_year_calendar":"gregorian"}]},
      {"publisher":"نشر بیدگل","book_title":"سایکوسیس ۴:۴۸","is_collection":false,"isbn":"978-600-7806-55-5","year":null,"pages":121,"plays":[{"title_fa":"سایکوسیس ۴:۴۸","playwright_fa":["سارا کین"],"playwright_latin":["Sarah Kane"],"translator_fa":["عرفان خلاقی"],"source_language":"en","original_title":"4.48 Psychosis","title_en":"4.48 Psychosis","written_year":1999,"written_year_calendar":"gregorian"}]},
      {"publisher":"نشر بیدگل","book_title":"ویتسک","is_collection":false,"isbn":"978-622-313-222-3","year":null,"pages":124,"plays":[{"title_fa":"ویتسک","playwright_fa":["گئورگ بوشنر"],"playwright_latin":["Georg Büchner"],"translator_fa":["محمود حدادی"],"source_language":"de","original_title":"Woyzeck","title_en":"Woyzeck","written_year":1837,"written_year_calendar":"gregorian"}]},
      {"publisher":"نشر بیدگل","book_title":"الکترا","is_collection":false,"isbn":"978-600-7806-20-3","year":null,"pages":76,"plays":[{"title_fa":"الکترا","playwright_fa":["اوریپید"],"playwright_latin":["Euripides"],"translator_fa":["غلامرضا شهبازی"],"source_language":"el","original_title":"Ἠλέκτρα","title_en":"Electra","written_year":-420,"written_year_calendar":"gregorian"}]},
      {"publisher":"نشر بیدگل","book_title":"مده‌آ","is_collection":false,"isbn":"978-600-7806-77-7","year":null,"pages":76,"plays":[{"title_fa":"مده‌آ","playwright_fa":["اوریپید"],"playwright_latin":["Euripides"],"translator_fa":["غلامرضا شهبازی"],"source_language":"el","original_title":"Μήδεια","title_en":"Medea","written_year":-431,"written_year_calendar":"gregorian"}]},
      {"publisher":"نشر بیدگل","book_title":"زنان تروا","is_collection":false,"isbn":"978-600-7806-62-3","year":1398,"pages":76,"plays":[{"title_fa":"زنان تروا","playwright_fa":["اوریپید"],"playwright_latin":["Euripides"],"translator_fa":["غلامرضا شهبازی"],"source_language":"el","original_title":"Τρῳάδες","title_en":"The Trojan Women","written_year":-415,"written_year_calendar":"gregorian"}]},
      {"publisher":"نشر بیدگل","book_title":"هکوب","is_collection":false,"isbn":"978-622-313-132-5","year":null,"pages":84,"plays":[{"title_fa":"هکوب","playwright_fa":["اوریپید"],"playwright_latin":["Euripides"],"translator_fa":["غلامرضا شهبازی"],"source_language":"el","original_title":"Ἑκάβη","title_en":"Hecuba","written_year":-424,"written_year_calendar":"gregorian"}]},
      {"publisher":"نشر بیدگل","book_title":"اورستس","is_collection":false,"isbn":"978-622-7554-30-4","year":1399,"pages":146,"plays":[{"title_fa":"اورستس","playwright_fa":["اوریپید"],"playwright_latin":["Euripides"],"translator_fa":["غلامرضا شهبازی"],"source_language":"el","original_title":"Ὀρέστης","title_en":"Orestes","written_year":-408,"written_year_calendar":"gregorian"}]},
      {"publisher":"نشر بیدگل","book_title":"زنان فنیقی","is_collection":false,"isbn":"978-622-6863-10-0","year":1400,"pages":100,"plays":[{"title_fa":"زنان فنیقی","playwright_fa":["اوریپید"],"playwright_latin":["Euripides"],"translator_fa":["غلامرضا شهبازی"],"source_language":"el","original_title":"Φοίνισσαι","title_en":"The Phoenician Women","written_year":-410,"written_year_calendar":"gregorian"}]},
      {"publisher":"نشر بیدگل","book_title":"زنان باخوس‌پرست","is_collection":false,"isbn":"978-622-313-198-1","year":null,"pages":87,"plays":[{"title_fa":"زنان باخوس‌پرست","playwright_fa":["اوریپید"],"playwright_latin":["Euripides"],"translator_fa":["غلامرضا شهبازی"],"source_language":"el","original_title":"Βάκχαι","title_en":"The Bacchae","written_year":-405,"written_year_calendar":"gregorian"}]},
      {"publisher":"نشر بیدگل","book_title":"آندروماک","is_collection":false,"isbn":"978-622-313-182-0","year":null,"pages":null,"plays":[{"title_fa":"آندروماک","playwright_fa":["اوریپید"],"playwright_latin":["Euripides"],"translator_fa":["غلامرضا شهبازی"],"source_language":"el","original_title":"Ἀνδρομάχη","title_en":"Andromache","written_year":-425,"written_year_calendar":"gregorian"}]},
      {"publisher":"نشر بیدگل","book_title":"فعل (شطحیاتی در دستور)","is_collection":false,"isbn":"978-600-7806-67-8","year":1396,"pages":110,"plays":[{"title_fa":"فعل (شطحیاتی در دستور)","playwright_fa":["محمد رضایی‌راد"],"playwright_latin":["Mohammad Rezaei-Rad"],"translator_fa":[],"source_language":"fa","original_title":null,"title_en":null,"written_year":1396,"written_year_calendar":"solar"}]},
      {"publisher":"نشر بیدگل","book_title":"بر اساس دوشس ملفی","is_collection":false,"isbn":"978-600-7806-43-2","year":null,"pages":120,"plays":[{"title_fa":"بر اساس دوشس ملفی","playwright_fa":["محمد رضایی‌راد","نغمه ثمینی"],"playwright_latin":["Mohammad Rezaei-Rad","Naghmeh Samini"],"translator_fa":[],"source_language":"fa","original_title":null,"title_en":null,"written_year":null,"written_year_calendar":null}]},
      {"publisher":"نشر بیدگل","book_title":"به گزارش زنان تروا","is_collection":false,"isbn":"978-622-313-093-9","year":null,"pages":128,"plays":[{"title_fa":"به گزارش زنان تروا","playwright_fa":["محمد رضایی‌راد","نغمه ثمینی"],"playwright_latin":["Mohammad Rezaei-Rad","Naghmeh Samini"],"translator_fa":[],"source_language":"fa","original_title":null,"title_en":null,"written_year":null,"written_year_calendar":null}]},

      {"publisher":"نشر ماهی","book_title":"سوءتفاهم","is_collection":false,"isbn":"978-964-9971-81-0","year":1390,"pages":96,"plays":[{"title_fa":"سوءتفاهم","playwright_fa":["آلبر کامو"],"playwright_latin":["Albert Camus"],"translator_fa":["خشایار دیهیمی"],"source_language":"fr","original_title":"Le Malentendu","title_en":"The Misunderstanding","written_year":1944,"written_year_calendar":"gregorian"}]},
      {"publisher":"نشر ماهی","book_title":"صالحان","is_collection":false,"isbn":"978-964-209-128-7","year":1391,"pages":112,"plays":[{"title_fa":"صالحان","playwright_fa":["آلبر کامو"],"playwright_latin":["Albert Camus"],"translator_fa":["خشایار دیهیمی"],"source_language":"fr","original_title":"Les Justes","title_en":"The Just Assassins","written_year":1949,"written_year_calendar":"gregorian"}]},
      {"publisher":"نشر ماهی","book_title":"تسخیرشدگان","is_collection":false,"isbn":"978-964-209-166-9","year":1393,"pages":232,"plays":[{"title_fa":"تسخیرشدگان","playwright_fa":["آلبر کامو"],"playwright_latin":["Albert Camus"],"translator_fa":["خشایار دیهیمی"],"source_language":"fr","original_title":"Les Possédés","title_en":"The Possessed","written_year":1959,"written_year_calendar":"gregorian"}]},
      {"publisher":"نشر ماهی","book_title":"سفر (ساحل آرمان‌شهر، کتاب اول)","is_collection":false,"isbn":"978-964-209-201-7","year":null,"pages":136,"plays":[{"title_fa":"سفر (ساحل آرمان‌شهر، کتاب اول)","playwright_fa":["تام استاپارد"],"playwright_latin":["Tom Stoppard"],"translator_fa":["نازنین دیهیمی","مهدی نوری"],"source_language":"en","original_title":"Voyage","title_en":"Voyage","written_year":2002,"written_year_calendar":"gregorian"}]},
      {"publisher":"نشر ماهی","book_title":"کشتی‌شکستگان (ساحل آرمان‌شهر، کتاب دوم)","is_collection":false,"isbn":"978-964-209-203-1","year":null,"pages":124,"plays":[{"title_fa":"کشتی‌شکستگان (ساحل آرمان‌شهر، کتاب دوم)","playwright_fa":["تام استاپارد"],"playwright_latin":["Tom Stoppard"],"translator_fa":["نازنین دیهیمی","مهدی نوری"],"source_language":"en","original_title":"Shipwreck","title_en":"Shipwreck","written_year":2002,"written_year_calendar":"gregorian"}]},
      {"publisher":"نشر ماهی","book_title":"نجات (ساحل آرمان‌شهر، کتاب سوم)","is_collection":false,"isbn":"978-964-209-206-2","year":null,"pages":144,"plays":[{"title_fa":"نجات (ساحل آرمان‌شهر، کتاب سوم)","playwright_fa":["تام استاپارد"],"playwright_latin":["Tom Stoppard"],"translator_fa":["نازنین دیهیمی","مهدی نوری"],"source_language":"en","original_title":"Salvage","title_en":"Salvage","written_year":2002,"written_year_calendar":"gregorian"}]},
      {"publisher":"نشر ماهی","book_title":"مرگ و دختر جوان","is_collection":false,"isbn":"978-964-9971-35-3","year":1394,"pages":80,"plays":[{"title_fa":"مرگ و دختر جوان","playwright_fa":["آریل دورفمن"],"playwright_latin":["Ariel Dorfman"],"translator_fa":["حشمت‌الله کامرانی"],"source_language":"es","original_title":"La muerte y la doncella","title_en":"Death and the Maiden","written_year":1990,"written_year_calendar":"gregorian"}]},
      {"publisher":"نشر ماهی","book_title":"چیمریکا","is_collection":false,"isbn":"978-964-209-231-4","year":1394,"pages":196,"plays":[{"title_fa":"چیمریکا","playwright_fa":["لوسی کرک‌وود"],"playwright_latin":["Lucy Kirkwood"],"translator_fa":["نازنین دیهیمی","مهدی نوری"],"source_language":"en","original_title":"Chimerica","title_en":"Chimerica","written_year":2013,"written_year_calendar":"gregorian"}]},
      {"publisher":"نشر ماهی","book_title":"دکابریست‌ها","is_collection":false,"isbn":"978-964-209-263-5","year":1396,"pages":108,"plays":[{"title_fa":"دکابریست‌ها","playwright_fa":["لئانید زورین"],"playwright_latin":["Leonid Zorin"],"translator_fa":["آبتین گلکار"],"source_language":"ru","original_title":"Декабристы","title_en":"The Decembrists","written_year":1967,"written_year_calendar":"gregorian"}]},
      {"publisher":"نشر ماهی","book_title":"آقای نویسنده و همکارش","is_collection":false,"isbn":"978-964-209-276-5","year":null,"pages":136,"plays":[{"title_fa":"آقای نویسنده و همکارش","playwright_fa":["جان هاج"],"playwright_latin":["John Hodge"],"translator_fa":["نازنین دیهیمی","مهدی نوری"],"source_language":"en","original_title":"Collaborators","title_en":"Collaborators","written_year":2011,"written_year_calendar":"gregorian"}]},
      {"publisher":"نشر ماهی","book_title":"کاسپار","is_collection":false,"isbn":"978-964-209-302-1","year":1397,"pages":100,"plays":[{"title_fa":"کاسپار","playwright_fa":["پتر هاندکه"],"playwright_latin":["Peter Handke"],"translator_fa":["علی‌اصغر حداد"],"source_language":"de","original_title":"Kaspar","title_en":"Kaspar","written_year":1967,"written_year_calendar":"gregorian"}]},
      {"publisher":"نشر ماهی","book_title":"شکونتلا","is_collection":false,"isbn":"978-964-209-325-0","year":1399,"pages":288,"plays":[{"title_fa":"شکونتلا","playwright_fa":["کالیداسه"],"playwright_latin":["Kālidāsa"],"translator_fa":["علیرضا اسماعیل‌پور"],"source_language":"sa","original_title":"Abhijñānaśākuntalam","title_en":"Shakuntala","written_year":null,"written_year_calendar":null}]},

      {"publisher":"انتشارات علمی و فرهنگی","book_title":"هملت","is_collection":false,"isbn":"978-964-445-083-9","year":null,"pages":222,"plays":[{"title_fa":"هملت","playwright_fa":["ویلیام شکسپیر"],"playwright_latin":["William Shakespeare"],"translator_fa":["مسعود فرزاد"],"source_language":"en","original_title":"Hamlet","title_en":"Hamlet","written_year":1600,"written_year_calendar":"gregorian"}]},
      {"publisher":"انتشارات علمی و فرهنگی","book_title":"رویا در شب نیمه تابستان","is_collection":false,"isbn":"978-600-121-718-0","year":null,"pages":144,"plays":[{"title_fa":"رویا در شب نیمه تابستان","playwright_fa":["ویلیام شکسپیر"],"playwright_latin":["William Shakespeare"],"translator_fa":["مسعود فرزاد"],"source_language":"en","original_title":"A Midsummer Night's Dream","title_en":"A Midsummer Night's Dream","written_year":1595,"written_year_calendar":"gregorian"}]},
      {"publisher":"انتشارات علمی و فرهنگی","book_title":"تراژدی مکبث","is_collection":false,"isbn":"978-964-445-017-4","year":null,"pages":null,"plays":[{"title_fa":"تراژدی مکبث","playwright_fa":["ویلیام شکسپیر"],"playwright_latin":["William Shakespeare"],"translator_fa":["فرنگیس شادمان"],"source_language":"en","original_title":"Macbeth","title_en":"Macbeth","written_year":1606,"written_year_calendar":"gregorian"}]},
      {"publisher":"انتشارات علمی و فرهنگی","book_title":"تراژدی قیصر","is_collection":false,"isbn":"978-964-445-973-3","year":null,"pages":null,"plays":[{"title_fa":"تراژدی قیصر","playwright_fa":["ویلیام شکسپیر"],"playwright_latin":["William Shakespeare"],"translator_fa":["فرنگیس شادمان"],"source_language":"en","original_title":"Julius Caesar","title_en":"Julius Caesar","written_year":1599,"written_year_calendar":"gregorian"}]},
      {"publisher":"انتشارات علمی و فرهنگی","book_title":"شاه لیر","is_collection":false,"isbn":"978-964-445-251-2","year":null,"pages":null,"plays":[{"title_fa":"شاه لیر","playwright_fa":["ویلیام شکسپیر"],"playwright_latin":["William Shakespeare"],"translator_fa":["جواد پیمان"],"source_language":"en","original_title":"King Lear","title_en":"King Lear","written_year":1605,"written_year_calendar":"gregorian"}]},
      {"publisher":"انتشارات علمی و فرهنگی","book_title":"تاجر ونیزی","is_collection":false,"isbn":"978-964-445-159-1","year":null,"pages":null,"plays":[{"title_fa":"تاجر ونیزی","playwright_fa":["ویلیام شکسپیر"],"playwright_latin":["William Shakespeare"],"translator_fa":["علاءالدین پازارگادی"],"source_language":"en","original_title":"The Merchant of Venice","title_en":"The Merchant of Venice","written_year":1596,"written_year_calendar":"gregorian"}]},
      {"publisher":"انتشارات علمی و فرهنگی","book_title":"رومئو و ژولیت","is_collection":false,"isbn":"978-964-445-730-2","year":null,"pages":null,"plays":[{"title_fa":"رومئو و ژولیت","playwright_fa":["ویلیام شکسپیر"],"playwright_latin":["William Shakespeare"],"translator_fa":["علاءالدین پازارگادی"],"source_language":"en","original_title":"Romeo and Juliet","title_en":"Romeo and Juliet","written_year":1595,"written_year_calendar":"gregorian"}]},
      {"publisher":"انتشارات علمی و فرهنگی","book_title":"آنتونی و کلئوپاترا","is_collection":false,"isbn":"978-964-445-258-1","year":null,"pages":null,"plays":[{"title_fa":"آنتونی و کلئوپاترا","playwright_fa":["ویلیام شکسپیر"],"playwright_latin":["William Shakespeare"],"translator_fa":["علاءالدین پازارگادی"],"source_language":"en","original_title":"Antony and Cleopatra","title_en":"Antony and Cleopatra","written_year":1607,"written_year_calendar":"gregorian"}]},
      {"publisher":"انتشارات علمی و فرهنگی","book_title":"خسیس","is_collection":false,"isbn":"978-964-445-185-0","year":null,"pages":188,"plays":[{"title_fa":"خسیس","playwright_fa":["مولیر"],"playwright_latin":["Molière"],"translator_fa":["محمدعلی جمال‌زاده"],"source_language":"fr","original_title":"L'Avare","title_en":"The Miser","written_year":1668,"written_year_calendar":"gregorian"}]},
      {"publisher":"انتشارات علمی و فرهنگی","book_title":"دون کارلوس","is_collection":false,"isbn":"978-964-445-279-6","year":null,"pages":null,"plays":[{"title_fa":"دون کارلوس","playwright_fa":["فریدریش شیلر"],"playwright_latin":["Friedrich Schiller"],"translator_fa":["محمدعلی جمال‌زاده"],"source_language":"de","original_title":"Don Karlos","title_en":"Don Carlos","written_year":1787,"written_year_calendar":"gregorian"}]},
      {"publisher":"انتشارات علمی و فرهنگی","book_title":"ویلهلم تل","is_collection":false,"isbn":"978-964-445-482-0","year":1382,"pages":null,"plays":[{"title_fa":"ویلهلم تل","playwright_fa":["فریدریش شیلر"],"playwright_latin":["Friedrich Schiller"],"translator_fa":["محمدعلی جمال‌زاده"],"source_language":"de","original_title":"Wilhelm Tell","title_en":"William Tell","written_year":1804,"written_year_calendar":"gregorian"}]},
      {"publisher":"انتشارات علمی و فرهنگی","book_title":"هدا گابلر","is_collection":false,"isbn":"978-600-121-536-0","year":1401,"pages":null,"plays":[{"title_fa":"هدا گابلر","playwright_fa":["هنریک ایبسن"],"playwright_latin":["Henrik Ibsen"],"translator_fa":["مینو مشیری"],"source_language":"no","original_title":"Hedda Gabler","title_en":"Hedda Gabler","written_year":1890,"written_year_calendar":"gregorian"}]},
      {"publisher":"انتشارات علمی و فرهنگی","book_title":"سه نمایشنامه","is_collection":true,"isbn":"978-964-445-570-4","year":null,"pages":188,"plays":[
        {"title_fa":"اودیپوس شاه","playwright_fa":["سوفوکل"],"playwright_latin":["Sophocles"],"translator_fa":["محمد سعیدی"],"source_language":"el","original_title":"Οἰδίπους Τύραννος","title_en":"Oedipus Rex","written_year":-429,"written_year_calendar":"gregorian"},
        {"title_fa":"اودیپوس در کولونوس","playwright_fa":["سوفوکل"],"playwright_latin":["Sophocles"],"translator_fa":["محمد سعیدی"],"source_language":"el","original_title":"Οἰδίπους ἐπὶ Κολωνῷ","title_en":"Oedipus at Colonus","written_year":-401,"written_year_calendar":"gregorian"},
        {"title_fa":"آنتی‌گون","playwright_fa":["سوفوکل"],"playwright_latin":["Sophocles"],"translator_fa":["محمد سعیدی"],"source_language":"el","original_title":"Ἀντιγόνη","title_en":"Antigone","written_year":-441,"written_year_calendar":"gregorian"}
      ]},
      {"publisher":"انتشارات علمی و فرهنگی","book_title":"الکترا، فیلوکتتس، زنان تراخیس و آژاکس","is_collection":true,"isbn":"978-622-277-090-7","year":null,"pages":276,"plays":[
        {"title_fa":"الکترا","playwright_fa":["سوفوکل"],"playwright_latin":["Sophocles"],"translator_fa":["محمد سعیدی"],"source_language":"el","original_title":"Ἠλέκτρα","title_en":"Electra","written_year":null,"written_year_calendar":null},
        {"title_fa":"فیلوکتتس","playwright_fa":["سوفوکل"],"playwright_latin":["Sophocles"],"translator_fa":["محمد سعیدی"],"source_language":"el","original_title":"Φιλοκτήτης","title_en":"Philoctetes","written_year":-409,"written_year_calendar":"gregorian"},
        {"title_fa":"زنان تراخیس","playwright_fa":["سوفوکل"],"playwright_latin":["Sophocles"],"translator_fa":["محمد سعیدی"],"source_language":"el","original_title":"Τραχίνιαι","title_en":"Women of Trachis","written_year":null,"written_year_calendar":null},
        {"title_fa":"آژاکس","playwright_fa":["سوفوکل"],"playwright_latin":["Sophocles"],"translator_fa":["محمد سعیدی"],"source_language":"el","original_title":"Αἴας","title_en":"Ajax","written_year":null,"written_year_calendar":null}
      ]},
      {"publisher":"انتشارات علمی و فرهنگی","book_title":"هلن و سه نمایشنامه دیگر","is_collection":true,"isbn":"978-600-121-534-6","year":null,"pages":221,"plays":[
        {"title_fa":"هلن","playwright_fa":["اوریپید"],"playwright_latin":["Euripides"],"translator_fa":["محمد سعیدی"],"source_language":"el","original_title":"Ἑλένη","title_en":"Helen","written_year":-412,"written_year_calendar":"gregorian"},
        {"title_fa":"هیپولیت","playwright_fa":["اوریپید"],"playwright_latin":["Euripides"],"translator_fa":["محمد سعیدی"],"source_language":"el","original_title":"Ἱππόλυτος","title_en":"Hippolytus","written_year":-428,"written_year_calendar":"gregorian"},
        {"title_fa":"آلسست","playwright_fa":["اوریپید"],"playwright_latin":["Euripides"],"translator_fa":["محمد سعیدی"],"source_language":"el","original_title":"Ἄλκηστις","title_en":"Alcestis","written_year":-438,"written_year_calendar":"gregorian"},
        {"title_fa":"ایون","playwright_fa":["اوریپید"],"playwright_latin":["Euripides"],"translator_fa":["محمد سعیدی"],"source_language":"el","original_title":"Ἴων","title_en":"Ion","written_year":null,"written_year_calendar":null}
      ]},
      {"publisher":"انتشارات علمی و فرهنگی","book_title":"دو نمایشنامه: راهزنان و توطئه فیسکو","is_collection":true,"isbn":"978-600-121-738-8","year":null,"pages":null,"plays":[
        {"title_fa":"راهزنان","playwright_fa":["فریدریش شیلر"],"playwright_latin":["Friedrich Schiller"],"translator_fa":["ابوالحسن میکده"],"source_language":"de","original_title":"Die Räuber","title_en":"The Robbers","written_year":1781,"written_year_calendar":"gregorian"},
        {"title_fa":"توطئه فیسکو","playwright_fa":["فریدریش شیلر"],"playwright_latin":["Friedrich Schiller"],"translator_fa":["ابوالحسن میکده"],"source_language":"de","original_title":"Die Verschwörung des Fiesco zu Genua","title_en":"Fiesco","written_year":1783,"written_year_calendar":"gregorian"}
      ]},
      {"publisher":"انتشارات علمی و فرهنگی","book_title":"خانه عروسک و اشباح","is_collection":true,"isbn":"978-600-121-628-2","year":1394,"pages":null,"plays":[
        {"title_fa":"خانه عروسک","playwright_fa":["هنریک ایبسن"],"playwright_latin":["Henrik Ibsen"],"translator_fa":["مهدی فروغ"],"source_language":"no","original_title":"Et dukkehjem","title_en":"A Doll's House","written_year":1879,"written_year_calendar":"gregorian"},
        {"title_fa":"اشباح","playwright_fa":["هنریک ایبسن"],"playwright_latin":["Henrik Ibsen"],"translator_fa":["مهدی فروغ"],"source_language":"no","original_title":"Gengangere","title_en":"Ghosts","written_year":1881,"written_year_calendar":"gregorian"}
      ]}
    ]$pubcatalog$::jsonb) AS x(
      publisher text,
      book_title text,
      is_collection boolean,
      isbn text,
      year integer,
      pages integer,
      plays jsonb
    )
  LOOP
    v_pub_canon := public.canonicalize_publisher_name(v_rec.publisher);
    v_book_id := NULL;
    v_pos := 0;

    FOR v_play IN
      SELECT * FROM jsonb_to_recordset(v_rec.plays) AS p(
        title_fa text,
        playwright_fa jsonb,
        playwright_latin jsonb,
        translator_fa jsonb,
        source_language text,
        original_title text,
        title_en text,
        written_year integer,
        written_year_calendar text
      )
    LOOP
      v_pos := v_pos + 1;

      SELECT COALESCE(array_agg(public.normalize_farsi_text(v)), ARRAY[]::text[])
        INTO v_authors
      FROM jsonb_array_elements_text(v_play.playwright_fa) AS v;

      SELECT COALESCE(array_agg(v), ARRAY[]::text[])
        INTO v_latin
      FROM jsonb_array_elements_text(v_play.playwright_latin) AS v;

      SELECT COALESCE(array_agg(public.normalize_farsi_text(v)), ARRAY[]::text[])
        INTO v_translators
      FROM jsonb_array_elements_text(v_play.translator_fa) AS v;

      IF NOT EXISTS (
        SELECT 1
        FROM public.farsi_editions fe
        WHERE public.normalize_publisher_key(fe.publisher) = public.normalize_publisher_key(v_pub_canon)
          AND public.normalize_farsi_search_key(fe.title_fa) = public.normalize_farsi_search_key(v_play.title_fa)
          AND COALESCE(array_to_string(fe.translator_fa, ','), '') = COALESCE(array_to_string(v_translators, ','), '')
      ) THEN
        -- Reuse existing work if same playwright + matching title_en or original_title
        v_work_id := NULL;
        IF v_play.title_en IS NOT NULL OR v_play.original_title IS NOT NULL THEN
          SELECT w.id INTO v_work_id
          FROM public.works w
          WHERE w.playwright_fa = v_authors
            AND (
              (v_play.title_en IS NOT NULL AND w.title_en IS NOT NULL AND lower(w.title_en) = lower(v_play.title_en))
              OR (v_play.original_title IS NOT NULL AND w.original_title IS NOT NULL AND lower(w.original_title) = lower(v_play.original_title))
            )
          LIMIT 1;
        END IF;

        v_cal := CASE
          WHEN v_play.written_year IS NULL THEN NULL
          ELSE COALESCE(v_play.written_year_calendar, 'gregorian')
        END;

        IF v_work_id IS NULL THEN
          INSERT INTO public.works (
            source_language,
            playwright_fa,
            playwright_latin,
            original_title,
            title_en,
            written_year,
            written_year_calendar
          ) VALUES (
            v_play.source_language,
            v_authors,
            v_latin,
            v_play.original_title,
            v_play.title_en,
            v_play.written_year,
            v_cal
          )
          RETURNING id INTO v_work_id;
        ELSE
          UPDATE public.works
          SET
            original_title        = COALESCE(original_title, v_play.original_title),
            title_en              = COALESCE(title_en, v_play.title_en),
            playwright_latin      = CASE
                                      WHEN playwright_latin IS NULL OR array_length(playwright_latin, 1) IS NULL THEN v_latin
                                      ELSE playwright_latin
                                    END,
            written_year          = COALESCE(written_year, v_play.written_year),
            written_year_calendar = CASE
                                      WHEN written_year IS NULL AND v_play.written_year IS NOT NULL THEN v_cal
                                      ELSE written_year_calendar
                                    END
          WHERE id = v_work_id;
        END IF;

        -- Reuse or create parent book record
        IF v_book_id IS NULL THEN
          SELECT b.id INTO v_book_id
          FROM public.books b
          WHERE public.normalize_publisher_key(b.publisher) = public.normalize_publisher_key(v_pub_canon)
            AND (
              (v_rec.isbn IS NOT NULL AND b.isbn = v_rec.isbn)
              OR (
                v_rec.isbn IS NULL
                AND public.normalize_farsi_search_key(b.title_fa) = public.normalize_farsi_search_key(v_rec.book_title)
              )
            )
          LIMIT 1;

          IF v_book_id IS NULL THEN
            INSERT INTO public.books (
              title_fa,
              publisher,
              isbn,
              publication_year_solar,
              total_page_count,
              is_collection,
              publication_status,
              format
            ) VALUES (
              v_rec.book_title,
              v_pub_canon,
              v_rec.isbn,
              v_rec.year,
              v_rec.pages,
              v_rec.is_collection,
              'published',
              'print'
            )
            RETURNING id INTO v_book_id;
          END IF;
        END IF;

        INSERT INTO public.farsi_editions (
          work_id,
          book_id,
          title_fa,
          translator_fa,
          publication_status,
          publisher,
          is_in_collection,
          collection_title,
          position_in_book,
          publication_year_solar,
          original_year,
          original_year_calendar,
          isbn,
          page_count,
          is_verified
        ) VALUES (
          v_work_id,
          v_book_id,
          v_play.title_fa,
          v_translators,
          'published',
          v_pub_canon,
          v_rec.is_collection,
          CASE WHEN v_rec.is_collection THEN v_rec.book_title ELSE NULL END,
          CASE WHEN v_rec.is_collection THEN v_pos ELSE NULL END,
          v_rec.year,
          v_play.written_year,
          v_cal,
          v_rec.isbn,
          CASE WHEN v_rec.is_collection THEN NULL ELSE v_rec.pages END,
          true
        );
      END IF;
    END LOOP;
  END LOOP;
END;
$import_publishers$;
