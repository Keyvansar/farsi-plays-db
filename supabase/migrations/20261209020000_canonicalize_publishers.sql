-- ============================================================================
-- Migration: 20261209020000_canonicalize_publishers.sql
-- 1. Add `normalize_publisher_key(text)` and `canonicalize_publisher_name(text)`
-- 2. Deduplicate 2 split-publisher duplicate editions (`درباره ماندن`, `روزنه آبی`)
-- 3. Enforce canonical publisher names in `trg_normalize_farsi_editions`,
--    `trg_normalize_books`, and `trg_normalize_publisher_profiles`
-- 4. Backfill `books`, `farsi_editions`, `publisher_profiles`, and pending queue
-- 5. Update `get_publishers_directory`, `get_publisher_editions`,
--    `get_catalog_stats`, `search_editions`, `search_books`, and add
--    `search_publishers` autocomplete RPC
-- ============================================================================

-- 1. Helper: normalize_publisher_key(text)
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
    ELSE
      NULL;
  END CASE;

  RETURN NULLIF(v, '');
END;
$$;

GRANT EXECUTE ON FUNCTION public.normalize_publisher_key(text) TO anon, authenticated, service_role;

-- 2. Helper: canonicalize_publisher_name(text)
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
    WHEN 'بوتیمار' THEN RETURN 'انتشارات بوتیمار';
    WHEN 'به‌نگار' THEN RETURN 'انتشارات به‌نگار';
    WHEN 'ثالث' THEN RETURN 'نشر ثالث';
    WHEN 'دیبایه' THEN RETURN 'نشر دیبایه';
    WHEN 'سپیده' THEN RETURN 'انتشارات سپیده';
    WHEN 'سحر' THEN RETURN 'انتشارات سحر';
    WHEN 'سوره مهر' THEN RETURN 'انتشارات سوره مهر';
    WHEN 'فرخی' THEN RETURN 'انتشارات فرخی';
    WHEN 'فردوسی' THEN RETURN 'انتشارات فردوسی';
    WHEN 'فرهنگ جاوید' THEN RETURN 'نشر فرهنگ جاوید';
    WHEN 'کارگاه تئاتر تهران' THEN RETURN 'کارگاه تئاتر تهران';
    WHEN 'کتابخانه ابن‌سینا' THEN RETURN 'کتابخانه ابن‌سینا';
    WHEN 'ماهور' THEN RETURN 'انتشارات ماهور';
    WHEN 'مانوش' THEN RETURN 'نشر مانوش';
    WHEN 'مرکز' THEN RETURN 'نشر مرکز';
    WHEN 'مشکی' THEN RETURN 'نشر مشکی';
    WHEN 'مکتب تهران' THEN RETURN 'انتشارات مکتب تهران';
    WHEN 'ناهید' THEN RETURN 'انتشارات ناهید';
    WHEN 'هزاره سوم' THEN RETURN 'انتشارات هزاره سوم';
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

-- 3. Deduplicate 2 split-publisher duplicate editions before unifying publisher names
DO $$
DECLARE
  v_pair RECORD;
BEGIN
  FOR v_pair IN
    SELECT * FROM (VALUES
      -- درباره ماندن (انتشارات فرهنگی هنری نوروز هنر, yr null) -> درباره‌ی ماندن (نوروز هنر, 1396, مونولیو)
      ('78ae0498-4b13-4308-b27e-f0aad84a47b2'::uuid, '6bc1b77d-cb64-452f-a863-0ce09c3ba5d4'::uuid, 'f9d1868c-f3ff-49c7-9f3d-5a4b08cae702'::uuid),
      -- روزنه آبی (انتشارات قطره, yr null) -> روزنه‌ی آبی (قطره, 1385)
      ('0bd41b21-949d-4a83-b88f-6944980e6879'::uuid, '344a88bf-d624-47ed-aeb1-5a2cdb45d5a1'::uuid, '205870c0-bf04-4c2a-af7c-4911eb809a5f'::uuid)
    ) AS t(dup_id, survivor_id, dup_work_id)
  LOOP
    IF EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = v_pair.dup_id)
       AND EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = v_pair.survivor_id)
    THEN
      INSERT INTO public.edition_tags (farsi_edition_id, taxonomy_id)
      SELECT v_pair.survivor_id, et.taxonomy_id
      FROM public.edition_tags et
      WHERE et.farsi_edition_id = v_pair.dup_id
      ON CONFLICT DO NOTHING;

      DELETE FROM public.edition_tags WHERE farsi_edition_id = v_pair.dup_id;

      UPDATE public.external_references
      SET farsi_edition_id = v_pair.survivor_id
      WHERE farsi_edition_id = v_pair.dup_id;

      UPDATE public.flags
      SET edition_id = v_pair.survivor_id
      WHERE edition_id = v_pair.dup_id;

      UPDATE public.edit_history
      SET edition_id = v_pair.survivor_id
      WHERE edition_id = v_pair.dup_id;

      UPDATE public.pending_submissions
      SET edition_id = v_pair.survivor_id
      WHERE edition_id = v_pair.dup_id;

      DELETE FROM public.farsi_editions WHERE id = v_pair.dup_id;

      DELETE FROM public.works w
      WHERE w.id = v_pair.dup_work_id
        AND NOT EXISTS (SELECT 1 FROM public.farsi_editions fe WHERE fe.work_id = w.id);
    END IF;
  END LOOP;

  -- Safety sweep for any orphan books
  DELETE FROM public.books b
  WHERE NOT EXISTS (SELECT 1 FROM public.farsi_editions fe WHERE fe.book_id = b.id);
END;
$$;

-- 4. Update normalization triggers to canonicalize publisher names automatically
CREATE OR REPLACE FUNCTION public.trg_normalize_farsi_editions() RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'public'
AS $$
BEGIN
  NEW.title_fa := COALESCE(public.normalize_farsi_text(NEW.title_fa), btrim(NEW.title_fa));
  NEW.publisher := public.canonicalize_publisher_name(NEW.publisher);
  NEW.collection_title := public.normalize_farsi_text(NEW.collection_title);
  IF NEW.translator_fa IS NOT NULL THEN
    NEW.translator_fa := COALESCE(
      (SELECT array_agg(v) FROM (
        SELECT public.normalize_farsi_text(x) AS v FROM unnest(NEW.translator_fa) AS x
      ) s WHERE v IS NOT NULL AND v <> ''),
      '{}'::text[]
    );
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.trg_normalize_books() RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'public'
AS $$
BEGIN
  NEW.title_fa := COALESCE(public.normalize_farsi_text(NEW.title_fa), btrim(NEW.title_fa));
  NEW.publisher := public.canonicalize_publisher_name(NEW.publisher);
  NEW.isbn := NULLIF(btrim(COALESCE(NEW.isbn, '')), '');
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.trg_normalize_publisher_profiles() RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'public'
AS $$
BEGIN
  NEW.publisher_name := COALESCE(
    public.canonicalize_publisher_name(NEW.publisher_name),
    public.normalize_farsi_text(NEW.publisher_name),
    btrim(NEW.publisher_name)
  );
  NEW.publisher_name_norm := COALESCE(public.normalize_farsi_text(NEW.publisher_name), '');
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_publisher_profiles_normalize ON public.publisher_profiles;
CREATE TRIGGER trg_publisher_profiles_normalize
  BEFORE INSERT OR UPDATE ON public.publisher_profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.trg_normalize_publisher_profiles();

-- 5. Backfill existing publisher names across books, farsi_editions, publisher_profiles & pending queue
UPDATE public.books
SET publisher = public.canonicalize_publisher_name(publisher)
WHERE publisher IS NOT NULL
  AND publisher IS DISTINCT FROM public.canonicalize_publisher_name(publisher);

UPDATE public.farsi_editions
SET publisher = public.canonicalize_publisher_name(publisher)
WHERE publisher IS NOT NULL
  AND publisher IS DISTINCT FROM public.canonicalize_publisher_name(publisher);

UPDATE public.publisher_profiles
SET
  publisher_name = public.canonicalize_publisher_name(publisher_name),
  publisher_name_norm = public.normalize_farsi_text(public.canonicalize_publisher_name(publisher_name))
WHERE public.canonicalize_publisher_name(publisher_name) IS NOT NULL
  AND publisher_name IS DISTINCT FROM public.canonicalize_publisher_name(publisher_name);

UPDATE public.pending_submissions
SET payload = jsonb_set(
  payload,
  '{publisher}',
  to_jsonb(public.canonicalize_publisher_name(payload->>'publisher'))
)
WHERE status = 'pending'
  AND payload ? 'publisher'
  AND NULLIF(btrim(COALESCE(payload->>'publisher', '')), '') IS NOT NULL
  AND public.canonicalize_publisher_name(payload->>'publisher') IS DISTINCT FROM (payload->>'publisher');

UPDATE public.pending_submissions
SET payload = jsonb_set(
  payload,
  '{new_value}',
  to_jsonb(public.canonicalize_publisher_name(payload->>'new_value'))
)
WHERE status = 'pending'
  AND field_name = 'publisher'
  AND payload ? 'new_value'
  AND NULLIF(btrim(COALESCE(payload->>'new_value', '')), '') IS NOT NULL
  AND public.canonicalize_publisher_name(payload->>'new_value') IS DISTINCT FROM (payload->>'new_value');

-- 6. Update get_publishers_directory (group by normalize_publisher_key, sort A-Z by core key)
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
  v_pub_key text;
  v_offset integer;
BEGIN
  v_is_mod := public.get_user_role() IN ('moderator'::public.user_role_enum, 'admin'::public.user_role_enum);
  v_norm := COALESCE(public.normalize_farsi_text(search_query), '');
  v_pub_key := COALESCE(public.normalize_publisher_key(search_query), '');
  v_offset := GREATEST(0, (COALESCE(page_num, 1) - 1) * COALESCE(page_size, 60));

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
  grouped AS (
    SELECT
      re.pub_key,
      COALESCE(
        pp.publisher_name,
        (
          SELECT re2.pub_raw
          FROM raw_editions re2
          WHERE re2.pub_key = re.pub_key
          GROUP BY re2.pub_raw
          ORDER BY COUNT(*) DESC, re2.pub_raw ASC
          LIMIT 1
        )
      ) AS canonical_name,
      COUNT(DISTINCT re.edition_id) AS ed_cnt,
      COUNT(DISTINCT re.book_id) FILTER (WHERE re.book_id IS NOT NULL) AS bk_cnt,
      MAX(re.publication_year_solar) AS max_year,
      pp.description,
      pp.city,
      pp.founded_year,
      pp.website_url
    FROM raw_editions re
    LEFT JOIN public.publisher_profiles pp
      ON public.normalize_publisher_key(pp.publisher_name) = re.pub_key
    GROUP BY re.pub_key, pp.publisher_name, pp.description, pp.city, pp.founded_year, pp.website_url
  ),
  filtered AS (
    SELECT *
    FROM grouped g
    WHERE v_norm = ''
       OR COALESCE(public.normalize_farsi_text(g.canonical_name), '') ILIKE '%' || v_norm || '%'
       OR (v_pub_key <> '' AND g.pub_key ILIKE '%' || v_pub_key || '%')
       OR COALESCE(public.normalize_farsi_text(g.city), '') ILIKE '%' || v_norm || '%'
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
    CASE WHEN sort_by = 'name_asc' THEN f.pub_key END ASC,
    CASE WHEN sort_by = 'name_desc' THEN f.pub_key END DESC,
    f.ed_cnt DESC,
    f.pub_key ASC,
    f.canonical_name ASC
  LIMIT COALESCE(page_size, 60)
  OFFSET v_offset;
END;
$function$;

GRANT EXECUTE ON FUNCTION public.get_publishers_directory(text, text, integer, integer)
  TO anon, authenticated, service_role;

-- 7. Update get_publisher_editions (resolve canonical & alias URLs via normalize_publisher_key)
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
  v_key text;
BEGIN
  v_is_mod := public.get_user_role() IN ('moderator'::public.user_role_enum, 'admin'::public.user_role_enum);
  v_key := COALESCE(public.normalize_publisher_key(p_publisher), '');

  IF v_key = '' THEN
    RETURN;
  END IF;

  RETURN QUERY
  WITH matched AS (
    SELECT e.*
    FROM public.farsi_editions e
    WHERE e.publisher IS NOT NULL
      AND public.normalize_publisher_key(e.publisher) = v_key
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
    e.position_in_book::integer,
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
      SELECT COUNT(*) FROM public.farsi_editions fe3
      WHERE fe3.book_id = e.book_id AND (v_is_mod OR fe3.is_verified = true)
    ) ELSE 0::bigint END AS book_play_count,
    w.original_title AS work_original_title,
    w.title_en AS work_title_en,
    w.playwright_fa AS work_playwright_fa,
    COALESCE(w.playwright_latin, '{}'::text[]) AS work_playwright_latin,
    w.source_language AS work_source_language,
    w.alternative_titles AS work_alternative_titles,
    (
      SELECT COUNT(*) FROM public.farsi_editions fe2
      WHERE fe2.work_id = w.id AND (v_is_mod OR fe2.is_verified = true)
    ) AS work_edition_count,
    (
      SELECT json_agg(json_build_object(
        'taxonomy_id', et.taxonomy_id,
        'taxonomy', json_build_object('id', t.id, 'label_fa', t.label_fa)
      ))
      FROM public.edition_tags et
      INNER JOIN public.taxonomy t ON t.id = et.taxonomy_id
      WHERE et.farsi_edition_id = e.id
    ) AS edition_tags,
    (
      SELECT json_agg(json_build_object(
        'id', er.id,
        'url', er.url,
        'ref_type', er.ref_type,
        'title', er.title
      ))
      FROM public.external_references er
      WHERE er.farsi_edition_id = e.id
    ) AS external_references,
    (SELECT cnt FROM counted) AS total_count
  FROM limited e
  INNER JOIN public.works w ON w.id = e.work_id
  LEFT JOIN public.books b ON b.id = e.book_id;
END;
$function$;

GRANT EXECUTE ON FUNCTION public.get_publisher_editions(text, integer)
  TO anon, authenticated, service_role;

-- 8. Update get_catalog_stats() to group publishers by normalize_publisher_key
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
      w.playwright_fa
    FROM public.farsi_editions e
    INNER JOIN public.works w ON w.id = e.work_id
    WHERE v_is_mod OR e.is_verified = true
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

-- 9. New autocomplete RPC: search_publishers
CREATE OR REPLACE FUNCTION public.search_publishers (
  search_term text DEFAULT ''::text,
  limit_val integer DEFAULT 50
)
RETURNS TABLE (
  name text
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_is_mod boolean;
  v_term text;
  v_pub_key text;
BEGIN
  v_is_mod := public.get_user_role() IN ('moderator'::public.user_role_enum, 'admin'::public.user_role_enum);
  v_term := COALESCE(public.normalize_farsi_text(search_term), '');
  v_pub_key := COALESCE(public.normalize_publisher_key(search_term), '');

  RETURN QUERY
  WITH grouped AS (
    SELECT
      public.normalize_publisher_key(fe.publisher) AS pub_key,
      (
        SELECT fe2.publisher
        FROM public.farsi_editions fe2
        WHERE fe2.publisher IS NOT NULL
          AND public.normalize_publisher_key(fe2.publisher) = public.normalize_publisher_key(fe.publisher)
          AND (v_is_mod OR fe2.is_verified = true)
        GROUP BY fe2.publisher
        ORDER BY COUNT(*) DESC, fe2.publisher ASC
        LIMIT 1
      ) AS canonical_name,
      COUNT(*) AS ed_cnt
    FROM public.farsi_editions fe
    WHERE fe.publisher IS NOT NULL
      AND btrim(fe.publisher) <> ''
      AND public.normalize_publisher_key(fe.publisher) IS NOT NULL
      AND (v_is_mod OR fe.is_verified = true)
    GROUP BY public.normalize_publisher_key(fe.publisher)
  )
  SELECT g.canonical_name AS name
  FROM grouped g
  WHERE v_term = ''
     OR COALESCE(public.normalize_farsi_text(g.canonical_name), '') ILIKE '%' || v_term || '%'
     OR (v_pub_key <> '' AND g.pub_key ILIKE '%' || v_pub_key || '%')
  ORDER BY g.ed_cnt DESC, g.pub_key ASC
  LIMIT GREATEST(1, LEAST(COALESCE(limit_val, 50), 250));
END;
$function$;

GRANT EXECUTE ON FUNCTION public.search_publishers(text, integer) TO anon, authenticated, service_role;

-- 10. Update search_editions & search_books to match publisher aliases via normalize_publisher_key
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
  v_pub_key TEXT;
  v_scope TEXT;
  v_status TEXT;
  v_source_type TEXT;
  v_page INTEGER;
  v_size INTEGER;
  offset_val INTEGER;
  search_pattern TEXT;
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
  v_pub_key := COALESCE(public.normalize_publisher_key(search_term), '');
  v_scope := COALESCE(NULLIF(btrim(search_scope), ''), 'all');
  v_status := COALESCE(NULLIF(btrim(status), ''), 'all');
  v_source_type := COALESCE(NULLIF(btrim(source_type), ''), 'all');
  v_page := GREATEST(1, COALESCE(page_number, 1));
  v_size := GREATEST(1, COALESCE(page_size, 20));
  offset_val := (v_page - 1) * v_size;
  search_pattern := '%' || v_term || '%';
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
        w.original_title ILIKE search_pattern OR
        w.title_en ILIKE search_pattern OR
        b.title_fa ILIKE search_pattern OR
        EXISTS (SELECT 1 FROM unnest(w.alternative_titles) AS alt WHERE alt ILIKE search_pattern)
      )) OR
      (v_scope = 'publisher' AND (
        e.publisher ILIKE search_pattern OR
        b.publisher ILIKE search_pattern OR
        (v_pub_key <> '' AND (
          COALESCE(public.normalize_publisher_key(e.publisher), '') ILIKE pub_key_pattern OR
          COALESCE(public.normalize_publisher_key(b.publisher), '') ILIKE pub_key_pattern
        ))
      )) OR
      (v_scope = 'synopsis' AND COALESCE(public.normalize_farsi_text(e.synopsis), '') ILIKE search_pattern) OR
      (v_scope = 'author' AND (
        EXISTS (SELECT 1 FROM unnest(w.playwright_fa) AS pw WHERE pw ILIKE search_pattern) OR
        EXISTS (SELECT 1 FROM unnest(COALESCE(w.playwright_latin, '{}'::text[])) AS pl WHERE pl ILIKE search_pattern) OR
        EXISTS (SELECT 1 FROM unnest(COALESCE(w.playwright_aliases, '{}'::text[])) AS pa WHERE pa ILIKE search_pattern)
      )) OR
      (v_scope = 'translator' AND EXISTS (
        SELECT 1 FROM unnest(e.translator_fa) AS tr WHERE tr ILIKE search_pattern
      )) OR
      (v_scope = 'all' AND (
        e.title_fa ILIKE search_pattern OR
        w.original_title ILIKE search_pattern OR
        w.title_en ILIKE search_pattern OR
        b.title_fa ILIKE search_pattern OR
        EXISTS (SELECT 1 FROM unnest(w.alternative_titles) AS alt WHERE alt ILIKE search_pattern) OR
        e.publisher ILIKE search_pattern OR
        (v_pub_key <> '' AND COALESCE(public.normalize_publisher_key(e.publisher), '') ILIKE pub_key_pattern) OR
        COALESCE(public.normalize_farsi_text(e.synopsis), '') ILIKE search_pattern OR
        e.collection_title ILIKE search_pattern OR
        EXISTS (SELECT 1 FROM unnest(w.playwright_fa) AS pw WHERE pw ILIKE search_pattern) OR
        EXISTS (SELECT 1 FROM unnest(COALESCE(w.playwright_latin, '{}'::text[])) AS pl WHERE pl ILIKE search_pattern) OR
        EXISTS (SELECT 1 FROM unnest(COALESCE(w.playwright_aliases, '{}'::text[])) AS pa WHERE pa ILIKE search_pattern) OR
        EXISTS (SELECT 1 FROM unnest(e.translator_fa) AS tr WHERE tr ILIKE search_pattern)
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
  v_pub_key TEXT;
  v_scope TEXT;
  v_status TEXT;
  v_source_type TEXT;
  v_page INTEGER;
  v_size INTEGER;
  offset_val INTEGER;
  search_pattern TEXT;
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
  v_pub_key := COALESCE(public.normalize_publisher_key(search_term), '');
  v_scope := COALESCE(NULLIF(btrim(search_scope), ''), 'all');
  v_status := COALESCE(NULLIF(btrim(status), ''), 'all');
  v_source_type := COALESCE(NULLIF(btrim(source_type), ''), 'all');
  v_page := GREATEST(1, COALESCE(page_number, 1));
  v_size := GREATEST(1, COALESCE(page_size, 20));
  offset_val := (v_page - 1) * v_size;
  search_pattern := '%' || v_term || '%';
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
          e.title_fa ILIKE search_pattern OR
          w.original_title ILIKE search_pattern OR
          w.title_en ILIKE search_pattern
        )) OR
        (v_scope = 'publisher' AND (
          b.publisher ILIKE search_pattern OR
          (v_pub_key <> '' AND COALESCE(public.normalize_publisher_key(b.publisher), '') ILIKE pub_key_pattern)
        )) OR
        (v_scope = 'author' AND (
          EXISTS (SELECT 1 FROM unnest(w.playwright_fa) AS pw WHERE pw ILIKE search_pattern) OR
          EXISTS (SELECT 1 FROM unnest(COALESCE(w.playwright_latin, '{}'::text[])) AS pl WHERE pl ILIKE search_pattern) OR
          EXISTS (SELECT 1 FROM unnest(COALESCE(w.playwright_aliases, '{}'::text[])) AS pa WHERE pa ILIKE search_pattern)
        )) OR
        (v_scope = 'translator' AND EXISTS (
          SELECT 1 FROM unnest(e.translator_fa) AS tr WHERE tr ILIKE search_pattern
        )) OR
        (v_scope = 'synopsis' AND COALESCE(public.normalize_farsi_text(e.synopsis), '') ILIKE search_pattern) OR
        (v_scope = 'all' AND (
          b.title_fa ILIKE search_pattern OR
          b.publisher ILIKE search_pattern OR
          (v_pub_key <> '' AND COALESCE(public.normalize_publisher_key(b.publisher), '') ILIKE pub_key_pattern) OR
          b.isbn ILIKE search_pattern OR
          e.title_fa ILIKE search_pattern OR
          w.original_title ILIKE search_pattern OR
          w.title_en ILIKE search_pattern OR
          EXISTS (SELECT 1 FROM unnest(w.playwright_fa) AS pw WHERE pw ILIKE search_pattern) OR
          EXISTS (SELECT 1 FROM unnest(COALESCE(w.playwright_latin, '{}'::text[])) AS pl WHERE pl ILIKE search_pattern) OR
          EXISTS (SELECT 1 FROM unnest(COALESCE(w.playwright_aliases, '{}'::text[])) AS pa WHERE pa ILIKE search_pattern) OR
          EXISTS (SELECT 1 FROM unnest(e.translator_fa) AS tr WHERE tr ILIKE search_pattern)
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
