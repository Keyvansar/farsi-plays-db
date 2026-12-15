-- ════════════════════════════════════════════════════════════════════════════
-- Migration #42: Collection Catalog Audit & Space-Tolerant Fuzzy Search
--
-- Section A — Catalog & Collection Fixes:
--   1. Add immutable `normalize_farsi_compact_key(text)` (space-stripped search key)
--      plus 4 compact-key pg_trgm GIN indexes.
--   2. Delete 3 pure non-play books (biographies / monographs).
--   3. Merge 3 unsplit duplicate books into their existing/canonical books.
--   4. Strip stray series prefixes (`مدرن آلمانی _ `), fix #41 `خلواره` (`Embers`),
--      and repair Euripides & Ta'ziyeh playwrights/languages.
--   5. Reverse 4 single plays mistakenly flagged as collections.
--   6. Flag genuine unsplit anthologies with `is_collection = true`.
--   7. Idempotently split 80 verified multi-play collections into individual
--      farsi_editions, reusing existing canonical works and cleaning orphan works.
--
-- Section B — Space-Tolerant & Fuzzy Search Across All RPCs:
--   - `lookup_person_latin_name`: compact-key fallback (e.g. امیر رضا کوهستانی)
--   - `suggest_search_terms`: compact-key similarity, staged plays, & directors
--   - `search_editions`, `search_books`, `search_productions`: compact-key matching
--   - `list_people_directory`, `get_publishers_directory`, `search_duplicates`:
--     compact-key + pg_trgm fuzzy matching
--   - `search_playwrights`, `search_translators`, `search_publishers`, `search_tags`:
--     search-key + compact-key + pg_trgm fuzzy fallback & higher person limit (1000)
-- ════════════════════════════════════════════════════════════════════════════

-- ────────────────────────────────────────────────────────────────────────────
-- 0. Space-Tolerant Compact Farsi Search Key Helper & Trigram Indexes
-- ────────────────────────────────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION public.normalize_farsi_compact_key(input_text text)
RETURNS text
LANGUAGE plpgsql
IMMUTABLE
SET search_path TO 'public'
AS $$
BEGIN
  RETURN NULLIF(replace(COALESCE(public.normalize_farsi_search_key(input_text), ''), ' ', ''), '');
END;
$$;

GRANT EXECUTE ON FUNCTION public.normalize_farsi_compact_key(text) TO anon, authenticated, service_role;

CREATE INDEX IF NOT EXISTS idx_farsi_editions_title_compact_key_trgm
  ON public.farsi_editions
  USING gin (public.normalize_farsi_compact_key(title_fa) public.gin_trgm_ops);

CREATE INDEX IF NOT EXISTS idx_books_title_compact_key_trgm
  ON public.books
  USING gin (public.normalize_farsi_compact_key(title_fa) public.gin_trgm_ops);

CREATE INDEX IF NOT EXISTS idx_farsi_editions_publisher_compact_key_trgm
  ON public.farsi_editions
  USING gin (public.normalize_farsi_compact_key(publisher) public.gin_trgm_ops)
  WHERE publisher IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_works_original_title_compact_key_trgm
  ON public.works
  USING gin (public.normalize_farsi_compact_key(original_title) public.gin_trgm_ops)
  WHERE original_title IS NOT NULL;

-- ────────────────────────────────────────────────────────────────────────────
-- SECTION A: CATALOG & COLLECTION REPAIRS (IDEMPOTENT)
-- ────────────────────────────────────────────────────────────────────────────

-- A.1–A.5: Non-play deletions, duplicate merges, metadata fixes, false-collection
-- reversals, and unsplit anthology flags
DO $cleanup$
DECLARE
  v_dup_book_id   uuid;
  v_dup_ed_id     uuid;
  v_dup_work_id   uuid;
  v_keep_book_id  uuid;
  v_keep_ed_id    uuid;
  v_dup_pages     integer;
BEGIN
  -- ── A.1 Delete pure non-play books (biography / literary monograph) ──
  DELETE FROM public.farsi_editions
  WHERE book_id IN (
    SELECT id FROM public.books
    WHERE id::text LIKE '62f6af8e-%'  -- معرفی و شناخت علی اکبر دهخدا
       OR id::text LIKE '2ff3a52b-%'  -- هیچ کس کامل نیست (جلد سخت)
       OR id::text LIKE '859f243a-%'  -- هیچ کس کامل نیست (جلد نرم)
  );

  DELETE FROM public.books
  WHERE id::text LIKE '62f6af8e-%'
     OR id::text LIKE '2ff3a52b-%'
     OR id::text LIKE '859f243a-%';

  DELETE FROM public.works w
  WHERE (
      w.id::text LIKE '91204dc1-%'
      OR w.id::text LIKE 'b604c164-%'
      OR w.id::text LIKE '30c87679-%'
    )
    AND NOT EXISTS (SELECT 1 FROM public.farsi_editions fe WHERE fe.work_id = w.id)
    AND NOT EXISTS (SELECT 1 FROM public.productions pr WHERE pr.work_id = w.id);

  -- ── A.2a Merge duplicate `1fee74bd` into already-split `2794c419` (دعواهای کیوتزا و نوکر دو ارباب) ──
  SELECT id, total_page_count INTO v_dup_book_id, v_dup_pages
  FROM public.books WHERE id::text LIKE '1fee74bd-%' LIMIT 1;
  SELECT id INTO v_keep_book_id
  FROM public.books WHERE id::text LIKE '2794c419-%' LIMIT 1;

  IF v_dup_book_id IS NOT NULL AND v_keep_book_id IS NOT NULL THEN
    SELECT id, work_id INTO v_dup_ed_id, v_dup_work_id
    FROM public.farsi_editions WHERE book_id = v_dup_book_id LIMIT 1;
    SELECT id INTO v_keep_ed_id
    FROM public.farsi_editions WHERE book_id = v_keep_book_id ORDER BY position_in_book NULLS LAST, title_fa LIMIT 1;

    UPDATE public.books
    SET total_page_count = COALESCE(total_page_count, v_dup_pages, 222),
        is_collection = true
    WHERE id = v_keep_book_id;

    IF v_dup_ed_id IS NOT NULL AND v_keep_ed_id IS NOT NULL THEN
      UPDATE public.external_references er
      SET farsi_edition_id = v_keep_ed_id
      WHERE er.farsi_edition_id = v_dup_ed_id
        AND NOT EXISTS (
          SELECT 1 FROM public.external_references er2
          WHERE er2.farsi_edition_id = v_keep_ed_id AND er2.url = er.url
        );

      INSERT INTO public.edition_tags (farsi_edition_id, taxonomy_id)
      SELECT v_keep_ed_id, et.taxonomy_id
      FROM public.edition_tags et
      WHERE et.farsi_edition_id = v_dup_ed_id
      ON CONFLICT DO NOTHING;
    END IF;

    DELETE FROM public.farsi_editions WHERE book_id = v_dup_book_id;
    DELETE FROM public.books WHERE id = v_dup_book_id;
    IF v_dup_work_id IS NOT NULL THEN
      DELETE FROM public.works w
      WHERE w.id = v_dup_work_id
        AND NOT EXISTS (SELECT 1 FROM public.farsi_editions fe WHERE fe.work_id = w.id)
        AND NOT EXISTS (SELECT 1 FROM public.productions pr WHERE pr.work_id = w.id);
    END IF;
  END IF;

  -- ── A.2b Merge duplicate `9b184927` into already-split `992cf67f` (حکام قدیم، حکام جدید) ──
  v_dup_book_id := NULL; v_keep_book_id := NULL; v_dup_ed_id := NULL; v_keep_ed_id := NULL; v_dup_work_id := NULL;
  SELECT id, total_page_count INTO v_dup_book_id, v_dup_pages
  FROM public.books WHERE id::text LIKE '9b184927-%' LIMIT 1;
  SELECT id INTO v_keep_book_id
  FROM public.books WHERE id::text LIKE '992cf67f-%' LIMIT 1;

  IF v_dup_book_id IS NOT NULL AND v_keep_book_id IS NOT NULL THEN
    SELECT id, work_id INTO v_dup_ed_id, v_dup_work_id
    FROM public.farsi_editions WHERE book_id = v_dup_book_id LIMIT 1;
    SELECT id INTO v_keep_ed_id
    FROM public.farsi_editions
    WHERE book_id = v_keep_book_id
    ORDER BY (id::text LIKE '3aed2ec0-%') DESC, position_in_book NULLS LAST, title_fa
    LIMIT 1;

    UPDATE public.books
    SET total_page_count = COALESCE(total_page_count, v_dup_pages),
        is_collection = true
    WHERE id = v_keep_book_id;

    UPDATE public.works w
    SET playwright_latin = ARRAY['Moayyed-ol-Mamalek Fekri Ershad']::text[]
    WHERE w.id IN (SELECT fe.work_id FROM public.farsi_editions fe WHERE fe.book_id = v_keep_book_id)
      AND COALESCE(array_length(w.playwright_latin, 1), 0) = 0;

    IF v_dup_ed_id IS NOT NULL AND v_keep_ed_id IS NOT NULL THEN
      UPDATE public.external_references er
      SET farsi_edition_id = v_keep_ed_id
      WHERE er.farsi_edition_id = v_dup_ed_id
        AND NOT EXISTS (
          SELECT 1 FROM public.external_references er2
          WHERE er2.farsi_edition_id = v_keep_ed_id AND er2.url = er.url
        );

      INSERT INTO public.edition_tags (farsi_edition_id, taxonomy_id)
      SELECT v_keep_ed_id, et.taxonomy_id
      FROM public.edition_tags et
      WHERE et.farsi_edition_id = v_dup_ed_id
      ON CONFLICT DO NOTHING;
    END IF;

    DELETE FROM public.farsi_editions WHERE book_id = v_dup_book_id;
    DELETE FROM public.books WHERE id = v_dup_book_id;
    IF v_dup_work_id IS NOT NULL THEN
      DELETE FROM public.works w
      WHERE w.id = v_dup_work_id
        AND NOT EXISTS (SELECT 1 FROM public.farsi_editions fe WHERE fe.work_id = w.id)
        AND NOT EXISTS (SELECT 1 FROM public.productions pr WHERE pr.work_id = w.id);
    END IF;
  END IF;

  -- ── A.2c Merge duplicate `ced137e8` (اپرت‌ها) into `3e0e4951` (اپرت ها) before splitting ──
  v_dup_book_id := NULL; v_keep_book_id := NULL; v_dup_ed_id := NULL; v_keep_ed_id := NULL; v_dup_work_id := NULL;
  SELECT id, total_page_count INTO v_dup_book_id, v_dup_pages
  FROM public.books WHERE id::text LIKE 'ced137e8-%' LIMIT 1;
  SELECT id INTO v_keep_book_id
  FROM public.books WHERE id::text LIKE '3e0e4951-%' LIMIT 1;

  IF v_dup_book_id IS NOT NULL AND v_keep_book_id IS NOT NULL THEN
    SELECT id, work_id INTO v_dup_ed_id, v_dup_work_id
    FROM public.farsi_editions WHERE book_id = v_dup_book_id LIMIT 1;
    SELECT id INTO v_keep_ed_id
    FROM public.farsi_editions WHERE book_id = v_keep_book_id ORDER BY position_in_book NULLS LAST, title_fa LIMIT 1;

    UPDATE public.books
    SET title_fa = 'اپرت‌ها',
        total_page_count = COALESCE(total_page_count, v_dup_pages),
        is_collection = true
    WHERE id = v_keep_book_id;

    IF v_dup_ed_id IS NOT NULL AND v_keep_ed_id IS NOT NULL THEN
      UPDATE public.external_references er
      SET farsi_edition_id = v_keep_ed_id
      WHERE er.farsi_edition_id = v_dup_ed_id
        AND NOT EXISTS (
          SELECT 1 FROM public.external_references er2
          WHERE er2.farsi_edition_id = v_keep_ed_id AND er2.url = er.url
        );

      INSERT INTO public.edition_tags (farsi_edition_id, taxonomy_id)
      SELECT v_keep_ed_id, et.taxonomy_id
      FROM public.edition_tags et
      WHERE et.farsi_edition_id = v_dup_ed_id
      ON CONFLICT DO NOTHING;
    END IF;

    DELETE FROM public.farsi_editions WHERE book_id = v_dup_book_id;
    DELETE FROM public.books WHERE id = v_dup_book_id;
    IF v_dup_work_id IS NOT NULL THEN
      DELETE FROM public.works w
      WHERE w.id = v_dup_work_id
        AND NOT EXISTS (SELECT 1 FROM public.farsi_editions fe WHERE fe.work_id = w.id)
        AND NOT EXISTS (SELECT 1 FROM public.productions pr WHERE pr.work_id = w.id);
    END IF;
  END IF;

  -- ── A.3 Targeted metadata, series-prefix, & #41 corrections ──
  -- Strip stray 'مدرن آلمانی _ ' prefix on book and edition titles
  UPDATE public.books
  SET title_fa = btrim(regexp_replace(title_fa, '^مدرن\s+آلمانی\s*[_–-]\s*', ''))
  WHERE title_fa ~ '^مدرن\s+آلمانی\s*[_–-]';

  UPDATE public.farsi_editions
  SET title_fa = btrim(regexp_replace(title_fa, '^مدرن\s+آلمانی\s*[_–-]\s*', ''))
  WHERE title_fa ~ '^مدرن\s+آلمانی\s*[_–-]';

  -- Fix #41 error on `خلواره` (Samuel Beckett): Embers, not Quad
  UPDATE public.works
  SET original_title = 'Embers',
      title_en = 'Embers'
  WHERE id = '8ae89b8e-d1fe-4dca-a683-89a0dba76814';

  -- Fix Euripides (`دو نمایش نامه از اوریپید`) & mark unsplit collection
  UPDATE public.works
  SET playwright_fa = ARRAY['اوریپید']::text[],
      playwright_latin = ARRAY['Euripides']::text[],
      source_language = 'el'
  WHERE id::text LIKE 'e2b78f19-%';

  -- Fix Ta'ziyeh collection (`تئاتر ایرانی (سه مجلس تعزیه)`)
  UPDATE public.works
  SET playwright_fa = ARRAY['فرخ غفاری', 'مایل بکتاش']::text[],
      source_language = 'fa'
  WHERE id::text LIKE 'a127d92e-%';

  -- ── A.4 Reverse 4 single plays mistakenly flagged as collections ──
  -- 1. مجموعه آثار ژان راسین/1 -> فِدر
  UPDATE public.books
  SET title_fa = 'فِدر', is_collection = false
  WHERE id::text LIKE 'e365697f-%';
  UPDATE public.farsi_editions
  SET is_in_collection = false, collection_title = NULL
  WHERE book_id IN (SELECT id FROM public.books WHERE id::text LIKE 'e365697f-%');

  -- 2. آی بی‌کلاه، آی باکلاه
  UPDATE public.books
  SET is_collection = false
  WHERE id::text LIKE 'c6e79da8-%';
  UPDATE public.farsi_editions
  SET title_fa = 'آی بی‌کلاه، آی باکلاه', is_in_collection = false, collection_title = NULL
  WHERE book_id IN (SELECT id FROM public.books WHERE id::text LIKE 'c6e79da8-%');

  -- 3. تارتوف
  UPDATE public.books
  SET is_collection = false
  WHERE id::text LIKE '7d63975a-%';
  UPDATE public.farsi_editions
  SET is_in_collection = false, collection_title = NULL
  WHERE book_id IN (SELECT id FROM public.books WHERE id::text LIKE '7d63975a-%');

  -- 4. شب بیست‌ویکم، قصص‌القصر و آن‌ها مأمور اعدام خود هستند (single play)
  UPDATE public.books
  SET is_collection = false
  WHERE id::text LIKE 'd7fd8d08-%';
  UPDATE public.farsi_editions
  SET is_in_collection = false, collection_title = NULL
  WHERE book_id IN (SELECT id FROM public.books WHERE id::text LIKE 'd7fd8d08-%');

  -- ── A.5 Flag genuine unsplit anthologies as `is_collection = true` ──
  UPDATE public.books b
  SET is_collection = true
  WHERE b.id::text LIKE '15467d7e-%'  -- از یک تا ده دقیقه نمایش
     OR b.id::text LIKE '36d9f366-%'  -- تمام نخ (۱۶ قطعه)
     OR b.id::text LIKE '953a088a-%'  -- آخرین یانکی (مجموعه آثار نویسندگان معاصر)
     OR b.id::text LIKE 'a7a39e46-%'  -- شمه‌ای از زیبایی (جمعی از نویسندگان)
     OR b.id::text LIKE '01a6bf5e-%'  -- صدای انسانی و تئاتر جیبی
     OR b.id::text LIKE '11ec025f-%'  -- تک‌گویی‌ها (۹ تک‌گویی آلن بنت)
     OR b.id::text LIKE 'a6cf7b0f-%'  -- نمایش نامه های تاریخی (رضا کمال شهرزاد)
     OR b.id::text LIKE '70d17cb3-%'  -- دو نمایش نامه از اوریپید
     OR b.id::text LIKE '6b6eb287-%'; -- تئاتر ایرانی (سه مجلس تعزیه)

  UPDATE public.farsi_editions fe
  SET is_in_collection = true,
      collection_title = COALESCE(NULLIF(btrim(fe.collection_title), ''), b.title_fa)
  FROM public.books b
  WHERE fe.book_id = b.id
    AND (
      b.id::text LIKE '15467d7e-%'
      OR b.id::text LIKE '36d9f366-%'
      OR b.id::text LIKE '953a088a-%'
      OR b.id::text LIKE 'a7a39e46-%'
      OR b.id::text LIKE '01a6bf5e-%'
      OR b.id::text LIKE '11ec025f-%'
      OR b.id::text LIKE 'a6cf7b0f-%'
      OR b.id::text LIKE '70d17cb3-%'
      OR b.id::text LIKE '6b6eb287-%'
    );
END $cleanup$;

-- ── A.6 Split 80 verified multi-play collections into individual play editions ──
DO $split$
DECLARE
  v_specs jsonb := $json$[
    {
      "book": "8475b62c",
      "plays": [
        {"title": "سوتوبا کوماچی", "orig": "卒塔婆小町", "en": "Sotoba Komachi"},
        {"title": "یوروبوشی", "orig": "弱法師", "en": "Yoroboshi"},
        {"title": "کانتان", "orig": "邯鄲", "en": "Kantan"},
        {"title": "هانجو", "orig": "班女", "en": "Hanjo"},
        {"title": "طبل ابریشمی", "orig": "綾の鼓", "en": "The Damask Drum"}
      ]
    },
    {
      "book": "738df323",
      "plays": [
        {"title": "کالیگولا", "orig": "Caligula", "en": "Caligula"},
        {"title": "سوءتفاهم", "orig": "Le Malentendu", "en": "The Misunderstanding"},
        {"title": "حکومت نظامی", "orig": "L'État de siège", "en": "The State of Siege"},
        {"title": "دادگران", "orig": "Les Justes", "en": "The Just Assassins"},
        {"title": "تسخیرشدگان", "orig": "Les Possédés", "en": "The Possessed"},
        {"title": "مرثیه‌ای برای یک راهبه", "orig": "Requiem pour une nonne", "en": "Requiem for a Nun"}
      ]
    },
    {
      "book": "b8c680ed",
      "plays": [
        {"title": "دون پرلیم‌پلین و عشق او به بلیسا در باغش", "orig": "Amor de don Perlimplín con Belisa en su jardín", "en": "The Love of Don Perlimplín and Belisa in the Garden"},
        {"title": "افسون شوم شاپرک", "orig": "El maleficio de la mariposa", "en": "The Butterfly's Evil Spell"},
        {"title": "نمایش کوتاه دون کریستوبال", "orig": "Retablillo de don Cristóbal", "en": "In the Frame of Don Cristóbal"},
        {"title": "خانم کفشدوزک شگفت‌انگیز", "orig": "La zapatera prodigiosa", "en": "The Shoemaker's Prodigious Wife"},
        {"title": "دون کریستوبال و دوشیزه روزیتا", "orig": "Tragicomedia de don Cristóbal y la señá Rosita", "en": "The Billy-Club Puppets"}
      ]
    },
    {
      "book": "c6a48aca",
      "plays": [
        {"title": "آهو"},
        {"title": "سلندر"},
        {"title": "طلحک و دیگران"}
      ]
    },
    {
      "book": "0814de7c",
      "plays": [
        {"title": "اژدهاک"},
        {"title": "آرش"},
        {"title": "کارنامه‌ی بندار بیدخش"}
      ]
    },
    {
      "book": "26207b44",
      "plays": [
        {"title": "عروسک‌ها"},
        {"title": "غروب در دیاری غریب"},
        {"title": "قصه‌ی ماه پنهان"}
      ]
    },
    {
      "book": "2a918671",
      "plays": [
        {"title": "شام طولانی کریسمس", "orig": "The Long Christmas Dinner", "en": "The Long Christmas Dinner"},
        {"title": "واگن لوکس هیاواتا", "orig": "Pullman Car Hiawatha", "en": "Pullman Car Hiawatha"},
        {"title": "عشق و راه‌های درمان آن", "orig": "Love and How to Cure It", "en": "Love and How to Cure It"},
        {"title": "چنین چیزهایی تنها در کتاب‌ها اتفاق می‌افتند", "orig": "Such Things Only Happen in Books", "en": "Such Things Only Happen in Books"}
      ]
    },
    {
      "book": "deef5d93",
      "plays": [
        {"title": "ضیافت"},
        {"title": "میراث"}
      ]
    },
    {
      "book": "aa1016f9",
      "plays": [
        {"title": "اژدهاک"},
        {"title": "آرش"},
        {"title": "کارنامه‌ی بندار بیدخش"},
        {"title": "عروسک‌ها"},
        {"title": "غروب در دیاری غریب"},
        {"title": "قصه‌ی ماه پنهان"},
        {"title": "پهلوان اکبر می‌میرد"},
        {"title": "هشتمین سفر سندباد"},
        {"title": "دنیای مطبوعاتی آقای اسراری"},
        {"title": "سلطان مار"}
      ]
    },
    {
      "book": "1bba23a9",
      "plays": [
        {"title": "ضیافت"},
        {"title": "میراث"},
        {"title": "چهارصندوق"},
        {"title": "ساحل نجات"},
        {"title": "دیوان بلخ"},
        {"title": "در حضور باد"},
        {"title": "گمشدگان"},
        {"title": "راه توفانی فرمان پسر فرمان از میان تاریکی"}
      ]
    },
    {
      "book": "f3416a20",
      "plays": [
        {"title": "صعود به طبقه‌ی همکف"},
        {"title": "قرعه"},
        {"title": "کامیکازه"}
      ]
    },
    {
      "book": "c2b68492",
      "plays": [
        {"title": "رویای امریکایی", "orig": "The American Dream", "en": "The American Dream"},
        {"title": "داستان باغ وحش", "orig": "The Zoo Story", "en": "The Zoo Story"}
      ]
    },
    {
      "book": "207a93fc",
      "plays": [
        {"title": "قصه‌های درگوشی"},
        {"title": "رقص روی لیوان‌ها"}
      ]
    },
    {
      "book": "87db7bac",
      "plays": [
        {"title": "دانشمند ووتسانگ", "pw": ["برتولت برشت"], "pw_lat": ["Bertolt Brecht"], "lang": "de", "tr": ["رضا کرم‌رضایی"], "tr_lat": ["Reza Karam-Rezai"]},
        {"title": "یک اشتباه از زیرک‌ترین آدم هم سر می‌زند", "orig": "На всякого мудреца довольно простоты", "en": "Enough Stupidity in Every Wise Man", "pw": ["الکساندر آستروفسکی"], "pw_lat": ["Alexander Ostrovsky"], "lang": "ru", "tr": ["رضا کرم‌رضایی"], "tr_lat": ["Reza Karam-Rezai"]},
        {"title": "بیگانه در دیار بیگانه", "pw": ["زنکه‌کورن"], "lang": "de", "tr": ["رضا کرم‌رضایی"], "tr_lat": ["Reza Karam-Rezai"]},
        {"title": "تأخیر", "orig": "Die Verspätung", "pw": ["ولفگانگ هیلدسهایمر"], "pw_lat": ["Wolfgang Hildesheimer"], "lang": "de", "tr": ["رضا کرم‌رضایی"], "tr_lat": ["Reza Karam-Rezai"]},
        {"title": "تابستان", "orig": "L'Été", "en": "Summer", "pw": ["رومن واینگارتن"], "pw_lat": ["Romain Weingarten"], "lang": "fr", "tr": ["رضا کرم‌رضایی"], "tr_lat": ["Reza Karam-Rezai"]},
        {"title": "بیدرمان و آتش‌افروزان", "orig": "Biedermann und die Brandstifter", "en": "The Fire Raisers", "pw": ["ماکس فریش"], "pw_lat": ["Max Frisch"], "lang": "de", "tr": ["رضا کرم‌رضایی"], "tr_lat": ["Reza Karam-Rezai"]},
        {"title": "کار خانگی", "orig": "Heimarbeit", "pw": ["فرانتس کساور کروتس"], "pw_lat": ["Franz Xaver Kroetz"], "lang": "de", "tr": ["رضا کرم‌رضایی"], "tr_lat": ["Reza Karam-Rezai"]},
        {"title": "آزادی در قفس", "pw": ["رضا کرم‌رضایی"], "pw_lat": ["Reza Karam-Rezai"], "lang": "fa", "tr": []},
        {"title": "آب باران", "pw": ["رضا کرم‌رضایی"], "pw_lat": ["Reza Karam-Rezai"], "lang": "fa", "tr": []},
        {"title": "توراندخت", "pw": ["رضا کرم‌رضایی"], "pw_lat": ["Reza Karam-Rezai"], "lang": "fa", "tr": []}
      ]
    },
    {
      "book": "d4e0e7b4",
      "plays": [
        {"title": "آسید کاظم"},
        {"title": "تیغ و ترنا"}
      ]
    },
    {
      "book": "c7805f8d",
      "plays": [
        {"title": "تهرن"},
        {"title": "خونیان و خوزیان"}
      ]
    },
    {
      "book": "490d4577",
      "plays": [
        {"title": "سید دلبر"},
        {"title": "چلچراغ"},
        {"title": "سرمه"},
        {"title": "دیوان تئاترال"}
      ]
    },
    {
      "book": "b508992d",
      "plays": [
        {"title": "کافه مک‌ادم"},
        {"title": "آخرین بازی"}
      ]
    },
    {
      "book": "fae61ab2",
      "plays": [
        {"title": "گل یاس"},
        {"title": "عکس خانوادگی"}
      ]
    },
    {
      "book": "d18676af",
      "plays": [
        {"title": "شال", "orig": "The Shawl", "en": "The Shawl"},
        {"title": "انواع مرغابی", "orig": "The Duck Variations", "en": "The Duck Variations"},
        {"title": "سنجاب‌ها", "orig": "Squirrels", "en": "Squirrels"},
        {"title": "پیوند دوباره", "orig": "Reunion", "en": "Reunion"}
      ]
    },
    {
      "book": "7edb3f3a",
      "plays": [
        {"title": "جسدهای پستی", "orig": "I cadaveri si spediscono e le donne si spogliano"},
        {"title": "مرد برهنه و مرد فراک‌پوش", "orig": "L'uomo nudo e l'uomo in frak", "en": "One Was Nude and One Wore Tails"},
        {"title": "مارکولفا خدمتکار خوشبخت", "orig": "La Marcolfa"}
      ]
    },
    {
      "book": "d143a1d6",
      "plays": [
        {"title": "آخرین گودو", "orig": "Le Dernier Godot", "en": "The Last Godot", "m": 2},
        {"title": "صدایی از پسِ روشنایی", "n": 3},
        {"title": "زیزفونِ دوّم از سمتِ چپ", "w": 2, "m": 2}
      ]
    },
    {
      "book": "6b4051f4",
      "plays": [
        {"title": "این‌جا همه می‌بخشند", "w": 1, "m": 1},
        {"title": "می‌دونی چی خنده‌داره؟", "w": 2},
        {"title": "تقسیم (دیویژن)", "m": 2},
        {"title": "یک دنیا معذرت", "w": 1, "m": 1}
      ]
    },
    {
      "book": "63975c12",
      "plays": [
        {"title": "باغبان مرگ", "w": 1, "m": 1},
        {"title": "نامه‌هایی به تِب", "w": 1, "m": 1},
        {"title": "جاده‌ی طولانیِ مارپیچ", "w": 1, "m": 1},
        {"title": "پدرِ عزیزم"}
      ]
    },
    {
      "book": "5469636c",
      "plays": [
        {"title": "تیستو"},
        {"title": "تن‌تن و راز قصر مونداس"}
      ]
    },
    {
      "book": "ea654ba8",
      "plays": [
        {"title": "جهان انزوا", "pw": ["دونالد مارگولیز"], "pw_lat": ["Donald Margulies"], "lang": "en", "m": 1},
        {"title": "واپسین سه‌شنبه", "pw": ["نائومی والاس"], "pw_lat": ["Naomi Wallace"], "lang": "en", "w": 4, "m": 2}
      ]
    },
    {
      "book": "d2556f1d",
      "plays": [
        {"title": "چشم‌های بسته از خواب", "w": 2, "m": 1},
        {"title": "عبدل میمون، لات پاکوتاه"}
      ]
    },
    {
      "book": "1425844e",
      "plays": [
        {"title": "حقایقی درباره‌ی یک ماهی مرده", "m": 1},
        {"title": "آسمان روزهای برفی", "w": 1, "m": 1}
      ]
    },
    {
      "book": "6de42e22",
      "plays": [
        {"title": "خروس", "w": 2, "m": 2},
        {"title": "اتاق گریم", "w": 2}
      ]
    },
    {
      "book": "6bfe4bff",
      "plays": [
        {"title": "خیانت", "orig": "Betrayal", "en": "Betrayal", "w": 1, "m": 3},
        {"title": "زبان پشت کوهی", "orig": "Mountain Language", "en": "Mountain Language", "w": 2, "m": 6},
        {"title": "خاکستر به خاکستر", "orig": "Ashes to Ashes", "en": "Ashes to Ashes", "w": 1, "m": 1}
      ]
    },
    {
      "book": "c6583ce0",
      "plays": [
        {"title": "داستان دور و دراز و فراموش نشدنی و سراسر پندواندرز سفر سلطان ابن سلطان و خاقان ابن خاقان به دیار فرنگ به روایت مرد مشکوک"},
        {"title": "آرامش در حضور دیگران"}
      ]
    },
    {
      "book": "a721ff27",
      "plays": [
        {"title": "گواهینامه", "orig": "La patente", "en": "The License"},
        {"title": "دم در خروجی", "orig": "All'uscita", "en": "At the Exit", "w": 3, "m": 4}
      ]
    },
    {
      "book": "d6f2742d",
      "plays": [
        {"title": "برف در چله تابستان", "orig": "竇娥冤", "en": "The Injustice to Dou E"},
        {"title": "یک روز خاطره‌انگیز برای آقای «وو»ی دانشمند"}
      ]
    },
    {
      "book": "810c1a89",
      "plays": [
        {"title": "قوی‌تر", "orig": "Den starkare", "en": "The Stronger", "pw": ["آگوست استریندبرگ"], "pw_lat": ["August Strindberg"], "lang": "sv"},
        {"title": "پیش از صبحانه", "orig": "Before Breakfast", "en": "Before Breakfast", "pw": ["یوجین اونیل"], "pw_lat": ["Eugene O'Neill"], "lang": "en"},
        {"title": "مونولوگ", "orig": "Monologue", "en": "Monologue", "pw": ["هارولد پینتر"], "pw_lat": ["Harold Pinter"], "lang": "en"}
      ]
    },
    {
      "book": "8d271ce1",
      "plays": [
        {"title": "پایانِ آغاز", "orig": "The End of the Beginning", "en": "The End of the Beginning", "pw": ["شون اوکیسی"], "pw_lat": ["Seán O'Casey"], "lang": "en"},
        {"title": "ناگفته", "orig": "Something Unspoken", "en": "Something Unspoken", "pw": ["تنسی ویلیامز"], "pw_lat": ["Tennessee Williams"], "lang": "en"},
        {"title": "امپراتریس بلشویک", "orig": "Annajanska, the Bolshevik Empress", "en": "Annajanska, the Bolshevik Empress", "pw": ["جورج برنارد شاو"], "pw_lat": ["George Bernard Shaw"], "lang": "en"}
      ]
    },
    {
      "book": "30d7c6f0",
      "plays": [
        {"title": "سر به ازای سرنیزه", "m": 2},
        {"title": "در فراق فرهاد", "w": 1, "m": 1},
        {"title": "پیش از حضور یلدا", "w": 1, "m": 1},
        {"title": "سی اسفند سال کبیسه", "m": 6}
      ]
    },
    {
      "book": "b4fd5ff2",
      "plays": [
        {"title": "شاهزاده‌ی اندوه", "m": 1},
        {"title": "افیلیا", "w": 2, "m": 3},
        {"title": "مردی نشسته است بر یک چهارپایه", "m": 1}
      ]
    },
    {
      "book": "91e709b3",
      "plays": [
        {"title": "شیکاگو", "orig": "Chicago", "en": "Chicago", "w": 3, "m": 3},
        {"title": "باغِ سنگی", "orig": "The Rock Garden", "en": "The Rock Garden", "w": 1, "m": 2},
        {"title": "باشگاه اچ-۴", "orig": "4-H Club", "en": "4-H Club", "m": 3},
        {"title": "کابوی‌ها", "orig": "Cowboys", "en": "Cowboys", "m": 4}
      ]
    },
    {
      "book": "ddfb3a13",
      "plays": [
        {"title": "عشق/ وحشی", "orig": "Savage/Love", "en": "Savage/Love", "n": 1},
        {"title": "نفرینِ قحطی‌زدگان", "orig": "Curse of the Starving Class", "en": "Curse of the Starving Class", "w": 2, "m": 6}
      ]
    },
    {
      "book": "cc21fa78",
      "plays": [
        {"title": "کاتالیزور"},
        {"title": "چنانت دوست می‌دارم", "w": 2, "m": 2}
      ]
    },
    {
      "book": "67f417f2",
      "plays": [
        {"title": "کوتوله‌ها", "orig": "The Dwarfs", "en": "The Dwarfs", "m": 3},
        {"title": "سکوت", "orig": "Silence", "en": "Silence", "w": 1, "m": 2},
        {"title": "تک‌گویی", "orig": "Monologue", "en": "Monologue", "m": 1},
        {"title": "زیرزمین", "orig": "The Basement", "en": "The Basement", "w": 1, "m": 2},
        {"title": "مهمانی عصرانه", "orig": "Tea Party", "en": "Tea Party", "w": 3, "m": 7}
      ]
    },
    {
      "book": "d0574813",
      "plays": [
        {"title": "گردش تابستانی", "m": 4},
        {"title": "هوای پاک", "m": 8}
      ]
    },
    {
      "book": "af884f60",
      "plays": [
        {"title": "لباسی برای میهمانی"},
        {"title": "نهر فیروزآباد"}
      ]
    },
    {
      "book": "3334d543",
      "plays": [
        {"title": "دست من", "orig": "My Arm", "en": "My Arm"},
        {"title": "درخت بلوط", "orig": "An Oak Tree", "en": "An Oak Tree"},
        {"title": "انگلستان", "orig": "ENGLAND", "en": "ENGLAND"},
        {"title": "مؤلف", "orig": "The Author", "en": "The Author"}
      ]
    },
    {
      "book": "4a04b84a",
      "plays": [
        {"title": "شب آوازهایش را می‌خواند", "orig": "Natta syng sine songar", "en": "Nightsongs", "w": 2, "m": 3},
        {"title": "فرزند", "orig": "Barnet", "en": "The Child", "w": 1, "m": 3}
      ]
    },
    {
      "book": "6f0d8ced",
      "plays": [
        {"title": "بچه", "w": 3, "m": 3},
        {"title": "یک روز تابستانی", "orig": "Ein sommars dag", "en": "A Summer's Day", "w": 3, "m": 3}
      ]
    },
    {
      "book": "ee8bbe75",
      "plays": [
        {"title": "نوازنده", "orig": "Gitaristen", "en": "The Guitar Man", "m": 1},
        {"title": "عصر", "orig": "Ettermiddag", "en": "Afternoon", "w": 3, "m": 3}
      ]
    },
    {
      "book": "e5c64ae5",
      "plays": [
        {"title": "اسم", "orig": "Namnet", "en": "The Name"},
        {"title": "دیدار", "orig": "Besøk", "en": "Visits"}
      ]
    },
    {
      "book": "0b1a24b9",
      "plays": [
        {"title": "زیبا", "orig": "Vakkert", "en": "Beautiful", "w": 3, "m": 3},
        {"title": "رویای پاییزی", "orig": "Draum om hausten", "en": "Dream of Autumn", "w": 2, "m": 3}
      ]
    },
    {
      "book": "5907a3d2",
      "plays": [
        {"title": "دخترک روی مبل", "orig": "Jenta i sofaen", "en": "The Girl on the Sofa", "w": 5, "m": 4},
        {"title": "زمستان", "orig": "Vinter", "en": "Winter", "w": 1, "m": 1}
      ]
    },
    {
      "book": "3a7ac85e",
      "plays": [
        {"title": "سگ‌های مرده", "orig": "Døde hundar", "en": "Dead Dogs", "w": 2, "m": 3},
        {"title": "صورت‌های مرگ", "orig": "Dødsvariasjonar", "en": "Death Variations", "w": 3, "m": 3}
      ]
    },
    {
      "book": "174f4dff",
      "plays": [
        {"title": "بنفش", "orig": "Lilla", "en": "Purple", "w": 1, "m": 4},
        {"title": "ساکالا", "w": 5, "m": 4},
        {"title": "آزادی", "w": 2, "m": 1}
      ]
    },
    {
      "book": "6f4af003",
      "plays": [
        {"title": "سایه‌ها", "orig": "Skuggar", "en": "Shadows", "w": 3, "m": 3},
        {"title": "بیدارخواب", "orig": "Svevn", "en": "Sleep", "w": 4, "m": 6},
        {"title": "آن‌جا", "orig": "Der", "w": 1, "m": 1}
      ]
    },
    {
      "book": "c521374c",
      "plays": [
        {"title": "و هرگز جدا نمی‌شویم", "orig": "Og aldri skal vi skiljast", "en": "And We'll Never Be Parted", "w": 2, "m": 1},
        {"title": "من نسیم‌ام", "orig": "Eg er vinden", "en": "I Am the Wind", "n": 2},
        {"title": "کسی می‌آید", "orig": "Nokon kjem til å komme", "en": "Someone Is Going to Come", "w": 1, "m": 2}
      ]
    },
    {
      "book": "f439e51d",
      "plays": [
        {"title": "مخمصه", "orig": "Il giuoco delle parti", "en": "The Rules of the Game", "w": 2, "m": 2},
        {"title": "حق با شماست (اگر چنین می‌پندارید)", "orig": "Così è (se vi pare)", "en": "Right You Are (If You Think You Are)"}
      ]
    },
    {
      "book": "16db0c66",
      "plays": [
        {"title": "مرغ سحر"},
        {"title": "آغاز فصلی سرد"},
        {"title": "در سوگ کاظم اشتری"}
      ]
    },
    {
      "book": "b5b7b614",
      "plays": [
        {"title": "می‌خواستم اسب باشم", "w": 4},
        {"title": "نجواهای شبانه", "w": 3}
      ]
    },
    {
      "book": "614e3205",
      "plays": [
        {"title": "باهات ازدواج کردم که خوشحال شم", "orig": "Ti ho sposato per allegria", "en": "I Married You for Fun", "w": 4, "m": 1},
        {"title": "غاز", "w": 1, "m": 1}
      ]
    },
    {
      "book": "2f7388e4",
      "plays": [
        {"title": "توت‌فرنگی و خامه", "orig": "Fragola e panna", "w": 4, "m": 1},
        {"title": "آگهی", "orig": "L'inserzione", "en": "The Advertisement"}
      ]
    },
    {
      "book": "fba541ac",
      "plays": [
        {"title": "نمایشی برای تو", "w": 3, "m": 10},
        {"title": "ساعت بمباران"}
      ]
    },
    {
      "book": "3f406c8f",
      "plays": [
        {"title": "هتل ایران", "w": 3, "m": 3},
        {"title": "حسن و دیو راه باریک پشت کوه", "w": 1, "m": 10}
      ]
    },
    {
      "book": "594d5124",
      "plays": [
        {"title": "هدیه‌ی جشن سالگرد"},
        {"title": "درستکارترین قاتل دنیا"}
      ]
    },
    {
      "book": "bc0222d2",
      "plays": [
        {"title": "هر بیست دقیقه", "orig": "Every Twenty Minutes", "en": "Every Twenty Minutes", "w": 1, "m": 1},
        {"title": "قدردانی از زندگان"}
      ]
    },
    {
      "book": "cafcf71e",
      "plays": [
        {"title": "همین امشب"},
        {"title": "خواب آهسته مرگ"}
      ]
    },
    {
      "book": "3f2eadd4",
      "plays": [
        {"title": "حیات‌النفوس"},
        {"title": "داستان‌های میان‌رودان"}
      ]
    },
    {
      "book": "38ddfa52",
      "plays": [
        {"title": "می‌روم در بیمارستان پارس بمیرم"},
        {"title": "مولویه"}
      ]
    },
    {
      "book": "c931ae19",
      "plays": [
        {"title": "نگهبان‌های ویرانه‌ها"},
        {"title": "تخم‌مرغ فابرژه"}
      ]
    },
    {
      "book": "9235ca36",
      "plays": [
        {"title": "موقتی‌ها", "orig": "Die Befristeten", "en": "The Numbered", "pw": ["الیاس کانتی"], "pw_lat": ["Elias Canetti"], "lang": "de"},
        {"title": "ایمان، عشق، امید", "orig": "Glaube Liebe Hoffnung", "en": "Faith, Hope and Charity", "pw": ["اودون فون هوروات"], "pw_lat": ["Ödön von Horváth"], "lang": "de"}
      ]
    },
    {
      "book": "0023b97f",
      "plays": [
        {"title": "رسم زن‌داری"},
        {"title": "بیمار قلابی", "orig": "La finta ammalata"}
      ]
    },
    {
      "book": "cc374dc5",
      "plays": [
        {"title": "زمان و مکان", "orig": "Die Zeit und das Zimmer", "en": "Time and the Room"},
        {"title": "هفت در", "orig": "Sieben Türen", "en": "Seven Doors"}
      ]
    },
    {
      "book": "ecd35f0d",
      "plays": [
        {"title": "شب‌به‌خیر جناب کنت"},
        {"title": "کاکتوس"}
      ]
    },
    {
      "book": "f6fb7214",
      "plays": [
        {"title": "غروب روزهای آخر پاییز", "orig": "Abendstunde im Spätherbst", "en": "One Autumn Evening"},
        {"title": "پنچری", "orig": "Die Panne", "en": "Traps"}
      ]
    },
    {
      "book": "2786b856",
      "plays": [
        {"title": "زنان در جنگ", "orig": "Women at War", "en": "Women at War", "pw": ["ادوارد پرسی"], "pw_lat": ["Edward Percy"], "lang": "en"},
        {"title": "این قفس شکستنی است", "pw": ["جان مورتیمر"], "pw_lat": ["John Mortimer"], "lang": "en"}
      ]
    },
    {
      "book": "54f9bf2d",
      "plays": [
        {"title": "دوساکس، رمان", "orig": "De Saxe, roman"},
        {"title": "یتیم‌ها", "orig": "Les Orphelins"}
      ]
    },
    {
      "book": "293bdf7e",
      "plays": [
        {"title": "هتلی‌ها"},
        {"title": "عامدانه، عاشقانه، قاتلانه"}
      ]
    },
    {
      "book": "b380d4ef",
      "plays": [
        {"title": "برخورد نزدیک از نوع آخر"},
        {"title": "سرخ سوزان"}
      ]
    },
    {
      "book": "49011924",
      "plays": [
        {"title": "عروسی داریم و عروسی"},
        {"title": "تازیانه‌ی بهرام"},
        {"title": "آخرین رؤیای رستم"},
        {"title": "مروارید"}
      ]
    },
    {
      "book": "c552acce",
      "plays": [
        {"title": "دخترک شب طولانی"},
        {"title": "راحیل"}
      ]
    },
    {
      "book": "ef1c145d",
      "plays": [
        {"title": "دو زن و دو مرد در آکواریم"},
        {"title": "شعبده و طلسم"}
      ]
    },
    {
      "book": "1ea09c7d",
      "plays": [
        {"title": "اطلسی‌های لگدمال‌شده", "orig": "The Case of the Crushed Petunias", "en": "The Case of the Crushed Petunias", "pw": ["تنسی ویلیامز"], "pw_lat": ["Tennessee Williams"], "lang": "en"},
        {"title": "پیروزی تخم‌مرغ", "orig": "The Triumph of the Egg", "en": "The Triumph of the Egg", "pw": ["شروود اندرسن"], "pw_lat": ["Sherwood Anderson"], "lang": "en"}
      ]
    },
    {
      "book": "d1b0cb48",
      "plays": [
        {"title": "هملت داگ", "orig": "Dogg's Hamlet", "en": "Dogg's Hamlet"},
        {"title": "مکبث کاهوت", "orig": "Cahoot's Macbeth", "en": "Cahoot's Macbeth"}
      ]
    },
    {
      "book": "4a9d5ac4",
      "plays": [
        {"title": "ارکستر", "orig": "L'Orchestre", "en": "The Orchestra", "pw": ["ژان آنوی"], "pw_lat": ["Jean Anouilh"], "lang": "fr"},
        {"title": "رویین‌تن", "pw": ["هارولد بریگهاوس"], "pw_lat": ["Harold Brighouse"], "lang": "en"}
      ]
    },
    {
      "book": "cd52ee5f",
      "plays": [
        {"title": "مرد و شلوارش"},
        {"title": "مرد عوضی و زن"}
      ]
    },
    {
      "book": "ed51f13f",
      "plays": [
        {"title": "سوگ چهارشنبه"},
        {"title": "هندسه‌ی تنهایی"}
      ]
    },
    {
      "book": "3e0e4951",
      "plays": [
        {"title": "رستاخیز سلاطین ایران در خرابه‌های مداین"},
        {"title": "حلوا و الفقراء"},
        {"title": "بچه گدا و دکتر نیکوکار"}
      ]
    },
    {
      "book": "88037564",
      "plays": [
        {"title": "دیکته"},
        {"title": "زاویه"}
      ]
    },
    {
      "book": "211c5d2d",
      "plays": [
        {"title": "شوالیه خسیس", "orig": "Скупой рыцарь", "en": "The Miserly Knight"},
        {"title": "موتسارت و سالی‌یری", "orig": "Моцарт и Сальери", "en": "Mozart and Salieri"},
        {"title": "مهمان سنگی", "orig": "Каменный гость", "en": "The Stone Guest"},
        {"title": "ضیافت در زمان طاعون", "orig": "Пир во время чумы", "en": "A Feast in Time of Plague"}
      ]
    },
    {
      "book": "707a2c78",
      "plays": [
        {"title": "تیاتر کمدی", "orig": "Il teatro comico", "en": "The Comic Theatre"},
        {"title": "عروس ایرانی", "orig": "La sposa persiana", "en": "The Persian Bride"}
      ]
    },
    {
      "book": "7ff791c9",
      "plays": [
        {"title": "جشن", "orig": "Celebration", "en": "Celebration"},
        {"title": "مدرسه‌ی شبانه", "orig": "Night School", "en": "Night School"}
      ]
    },
    {
      "book": "ef425b92",
      "plays": [
        {"title": "درس", "orig": "La Leçon", "en": "The Lesson"},
        {"title": "آوازخوان طاس", "orig": "La Cantatrice chauve", "en": "The Bald Soprano"}
      ]
    },
    {
      "book": "0984af7f",
      "plays": [
        {"title": "ترانه‌ای در تاریکان", "orig": "A Song at Twilight", "en": "A Song at Twilight"},
        {"title": "سایه‌های شبانگاه", "orig": "Shadows of the Evening", "en": "Shadows of the Evening"},
        {"title": "به باغ قدم بگذار، ماد", "orig": "Come into the Garden, Maud", "en": "Come into the Garden, Maud"}
      ]
    },
    {
      "book": "3923e5a8",
      "plays": [
        {"title": "مسخ", "orig": "Metamorphosis", "en": "Metamorphosis", "pw": ["دیوید فار", "گیسلی اورن گاردارسن"], "pw_lat": ["David Farr", "Gísli Örn Garðarsson"], "lang": "en"},
        {"title": "تبعیدگاه محکومان", "orig": "In the Penal Colony", "en": "In the Penal Colony", "pw": ["استیون برکوف"], "pw_lat": ["Steven Berkoff"], "lang": "en"}
      ]
    }
  ]$json$::jsonb;

  v_spec           jsonb;
  v_play           jsonb;
  v_book           RECORD;
  v_ed1            RECORD;
  v_orig_work      RECORD;
  v_ed_count       integer;
  v_pos            integer;
  v_title          text;
  v_orig_title     text;
  v_title_en       text;
  v_pw_fa          text[];
  v_pw_lat         text[];
  v_lang           text;
  v_tr_fa          text[];
  v_tr_lat         text[];
  v_w              integer;
  v_m              integer;
  v_n              integer;
  v_tot            integer;
  v_pw_compact     text;
  v_title_compact  text;
  v_target_work_id uuid;
BEGIN
  FOR v_spec IN SELECT jsonb_array_elements(v_specs) LOOP
    SELECT * INTO v_book
    FROM public.books
    WHERE id::text LIKE (v_spec->>'book') || '-%'
    LIMIT 1;

    IF NOT FOUND THEN
      CONTINUE;
    END IF;

    SELECT COUNT(*) INTO v_ed_count
    FROM public.farsi_editions
    WHERE book_id = v_book.id;

    -- Idempotency guard: only split books currently holding a single edition
    IF v_ed_count <> 1 THEN
      CONTINUE;
    END IF;

    SELECT * INTO v_ed1
    FROM public.farsi_editions
    WHERE book_id = v_book.id
    LIMIT 1;

    SELECT * INTO v_orig_work
    FROM public.works
    WHERE id = v_ed1.work_id;

    -- Promote book to collection & preserve total_page_count
    UPDATE public.books
    SET is_collection = true,
        total_page_count = COALESCE(total_page_count, v_ed1.page_count)
    WHERE id = v_book.id;

    v_pos := 0;
    FOR v_play IN SELECT jsonb_array_elements(v_spec->'plays') LOOP
      v_pos := v_pos + 1;
      v_title := btrim(v_play->>'title');
      v_orig_title := NULLIF(btrim(COALESCE(v_play->>'orig', '')), '');
      v_title_en := NULLIF(btrim(COALESCE(v_play->>'en', '')), '');

      IF v_play ? 'pw' THEN
        SELECT COALESCE(array_agg(x), '{}'::text[]) INTO v_pw_fa
        FROM jsonb_array_elements_text(v_play->'pw') AS x;
      ELSE
        v_pw_fa := COALESCE(v_orig_work.playwright_fa, '{}'::text[]);
      END IF;

      IF v_play ? 'pw_lat' THEN
        SELECT COALESCE(array_agg(x), '{}'::text[]) INTO v_pw_lat
        FROM jsonb_array_elements_text(v_play->'pw_lat') AS x;
      ELSIF NOT (v_play ? 'pw') THEN
        v_pw_lat := COALESCE(v_orig_work.playwright_latin, '{}'::text[]);
      ELSE
        v_pw_lat := '{}'::text[];
      END IF;

      v_lang := COALESCE(NULLIF(btrim(COALESCE(v_play->>'lang', '')), ''), v_orig_work.source_language, 'fa');

      IF v_play ? 'tr' THEN
        SELECT COALESCE(array_agg(x), '{}'::text[]) INTO v_tr_fa
        FROM jsonb_array_elements_text(v_play->'tr') AS x;
      ELSE
        v_tr_fa := COALESCE(v_ed1.translator_fa, '{}'::text[]);
      END IF;

      IF v_play ? 'tr_lat' THEN
        SELECT COALESCE(array_agg(x), '{}'::text[]) INTO v_tr_lat
        FROM jsonb_array_elements_text(v_play->'tr_lat') AS x;
      ELSIF NOT (v_play ? 'tr') THEN
        v_tr_lat := COALESCE(v_ed1.translator_latin, '{}'::text[]);
      ELSE
        v_tr_lat := '{}'::text[];
      END IF;

      v_w := CASE WHEN v_play ? 'w' THEN (v_play->>'w')::integer ELSE NULL END;
      v_m := CASE WHEN v_play ? 'm' THEN (v_play->>'m')::integer ELSE NULL END;
      v_n := CASE WHEN v_play ? 'n' THEN (v_play->>'n')::integer ELSE NULL END;
      v_tot := CASE
        WHEN v_w IS NOT NULL OR v_m IS NOT NULL OR v_n IS NOT NULL
        THEN COALESCE(v_w, 0) + COALESCE(v_m, 0) + COALESCE(v_n, 0)
        ELSE NULL
      END;

      -- Try to reuse an existing canonical work (never the collection placeholder work)
      v_pw_compact := CASE
        WHEN COALESCE(array_length(v_pw_fa, 1), 0) > 0
        THEN public.normalize_farsi_compact_key(v_pw_fa[1])
        ELSE NULL
      END;
      v_title_compact := public.normalize_farsi_compact_key(v_title);
      v_target_work_id := NULL;

      IF v_pw_compact IS NOT NULL THEN
        SELECT w.id INTO v_target_work_id
        FROM public.works w
        WHERE w.id <> v_orig_work.id
          AND EXISTS (
            SELECT 1 FROM unnest(COALESCE(w.playwright_fa, '{}'::text[])) AS pw_item
            WHERE public.normalize_farsi_compact_key(pw_item) = v_pw_compact
          )
          AND (
            (v_orig_title IS NOT NULL AND lower(btrim(COALESCE(w.original_title, ''))) = lower(v_orig_title))
            OR (v_title_en IS NOT NULL AND lower(btrim(COALESCE(w.title_en, ''))) = lower(v_title_en))
            OR EXISTS (
              SELECT 1 FROM public.farsi_editions fe_m
              WHERE fe_m.work_id = w.id
                AND public.normalize_farsi_compact_key(fe_m.title_fa) = v_title_compact
            )
          )
        ORDER BY (lower(btrim(COALESCE(w.original_title, ''))) = lower(COALESCE(v_orig_title, ''))) DESC, w.created_at ASC
        LIMIT 1;
      END IF;

      IF v_target_work_id IS NULL THEN
        INSERT INTO public.works (
          original_title, title_en, source_language, playwright_fa, playwright_latin
        ) VALUES (
          v_orig_title, v_title_en, v_lang, v_pw_fa, v_pw_lat
        )
        RETURNING id INTO v_target_work_id;
      ELSE
        -- Fill missing original_title / title_en on matched canonical work if absent
        UPDATE public.works
        SET original_title = COALESCE(NULLIF(btrim(original_title), ''), v_orig_title),
            title_en = COALESCE(NULLIF(btrim(title_en), ''), v_title_en)
        WHERE id = v_target_work_id
          AND (
            (v_orig_title IS NOT NULL AND NULLIF(btrim(COALESCE(original_title, '')), '') IS NULL)
            OR (v_title_en IS NOT NULL AND NULLIF(btrim(COALESCE(title_en, '')), '') IS NULL)
          );
      END IF;

      IF v_pos = 1 THEN
        UPDATE public.farsi_editions
        SET work_id = v_target_work_id,
            title_fa = v_title,
            translator_fa = v_tr_fa,
            translator_latin = v_tr_lat,
            is_in_collection = true,
            collection_title = v_book.title_fa,
            position_in_book = 1,
            page_count = NULL,
            cast_women = COALESCE(v_w, cast_women),
            cast_men = COALESCE(v_m, cast_men),
            cast_nonspecific = COALESCE(v_n, cast_nonspecific),
            cast_total = COALESCE(v_tot, cast_total)
        WHERE id = v_ed1.id;
      ELSE
        INSERT INTO public.farsi_editions (
          work_id,
          book_id,
          title_fa,
          translator_fa,
          translator_latin,
          publication_status,
          publisher,
          is_in_collection,
          collection_title,
          publication_year_solar,
          publication_year_gregorian,
          isbn,
          page_count,
          position_in_book,
          cast_women,
          cast_men,
          cast_nonspecific,
          cast_total,
          is_verified,
          submitted_by,
          is_auto_hidden
        ) VALUES (
          v_target_work_id,
          v_book.id,
          v_title,
          v_tr_fa,
          v_tr_lat,
          v_ed1.publication_status,
          v_ed1.publisher,
          true,
          v_book.title_fa,
          v_ed1.publication_year_solar,
          v_ed1.publication_year_gregorian,
          v_ed1.isbn,
          NULL,
          v_pos::smallint,
          v_w,
          v_m,
          v_n,
          v_tot,
          v_ed1.is_verified,
          v_ed1.submitted_by,
          COALESCE(v_ed1.is_auto_hidden, false)
        );
      END IF;
    END LOOP;

    -- Clean up the now-orphaned placeholder collection work
    DELETE FROM public.works w
    WHERE w.id = v_orig_work.id
      AND NOT EXISTS (SELECT 1 FROM public.farsi_editions fe WHERE fe.work_id = w.id)
      AND NOT EXISTS (SELECT 1 FROM public.productions pr WHERE pr.work_id = w.id);
  END LOOP;
END $split$;

-- ────────────────────────────────────────────────────────────────────────────
-- SECTION B: SPACE-TOLERANT & FUZZY SEARCH ACROSS ALL RPCs
-- ────────────────────────────────────────────────────────────────────────────

-- B.1 lookup_person_latin_name: space-tolerant compact-key fallback
CREATE OR REPLACE FUNCTION public.lookup_person_latin_name(
  p_name text,
  p_role text DEFAULT 'playwright'::text
)
RETURNS text
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_norm        text;
  v_key         text;
  v_compact_key text;
  v_role        text;
  v_result      text;
BEGIN
  v_norm := NULLIF(COALESCE(public.normalize_farsi_text(p_name), ''), '');
  IF v_norm IS NULL THEN
    RETURN NULL;
  END IF;

  v_key := NULLIF(COALESCE(public.normalize_farsi_search_key(p_name), ''), '');
  v_compact_key := NULLIF(COALESCE(public.normalize_farsi_compact_key(p_name), ''), '');
  v_role := CASE WHEN p_role = 'translator' THEN 'translator' ELSE 'playwright' END;

  -- 1. Check curated person_profiles first (prefer exact match, then search_key, then compact_key)
  SELECT NULLIF(btrim(regexp_replace(pp.latin_name, ' {2,}', ' ', 'g')), '')
  INTO v_result
  FROM public.person_profiles pp
  WHERE NULLIF(btrim(COALESCE(pp.latin_name, '')), '') IS NOT NULL
    AND (
      pp.person_name_norm = v_norm
      OR (v_key IS NOT NULL AND public.normalize_farsi_search_key(pp.person_name) = v_key)
      OR (v_compact_key IS NOT NULL AND public.normalize_farsi_compact_key(pp.person_name) = v_compact_key)
    )
  ORDER BY
    (pp.role = v_role) DESC,
    (pp.person_name_norm = v_norm) DESC,
    (v_key IS NOT NULL AND public.normalize_farsi_search_key(pp.person_name) = v_key) DESC,
    pp.updated_at DESC
  LIMIT 1;

  IF v_result IS NOT NULL THEN
    RETURN v_result;
  END IF;

  -- 2. Check existing works (playwright_fa + playwright_aliases -> playwright_latin)
  SELECT cand.latin_val
  INTO v_result
  FROM (
    SELECT
      NULLIF(btrim(regexp_replace(pl.name, ' {2,}', ' ', 'g')), '') AS latin_val,
      MAX(CASE WHEN public.normalize_farsi_text(pw.name) = v_norm THEN 2
               WHEN v_key IS NOT NULL AND public.normalize_farsi_search_key(pw.name) = v_key THEN 1
               ELSE 0 END) AS match_tier,
      COUNT(*) AS freq
    FROM public.works w
    CROSS JOIN LATERAL unnest(COALESCE(w.playwright_fa, '{}'::text[])) WITH ORDINALITY AS pw(name, ord)
    INNER JOIN LATERAL unnest(COALESCE(w.playwright_latin, '{}'::text[])) WITH ORDINALITY AS pl(name, ord)
      ON pl.ord = pw.ord OR array_length(w.playwright_fa, 1) = 1
    WHERE NULLIF(btrim(COALESCE(pl.name, '')), '') IS NOT NULL
      AND (
        public.normalize_farsi_text(pw.name) = v_norm
        OR (v_key IS NOT NULL AND public.normalize_farsi_search_key(pw.name) = v_key)
        OR (v_compact_key IS NOT NULL AND public.normalize_farsi_compact_key(pw.name) = v_compact_key)
        OR (
          array_length(w.playwright_fa, 1) = 1
          AND EXISTS (
            SELECT 1
            FROM unnest(COALESCE(w.playwright_aliases, '{}'::text[])) AS pa
            WHERE public.normalize_farsi_text(pa) = v_norm
               OR (v_key IS NOT NULL AND public.normalize_farsi_search_key(pa) = v_key)
               OR (v_compact_key IS NOT NULL AND public.normalize_farsi_compact_key(pa) = v_compact_key)
          )
        )
      )
    GROUP BY 1
    ORDER BY match_tier DESC, freq DESC, latin_val ASC
    LIMIT 1
  ) cand;

  IF v_result IS NOT NULL THEN
    RETURN v_result;
  END IF;

  -- 3. Check existing farsi_editions (translator_fa -> translator_latin)
  SELECT cand.latin_val
  INTO v_result
  FROM (
    SELECT
      NULLIF(btrim(regexp_replace(tl.name, ' {2,}', ' ', 'g')), '') AS latin_val,
      MAX(CASE WHEN public.normalize_farsi_text(tr.name) = v_norm THEN 2
               WHEN v_key IS NOT NULL AND public.normalize_farsi_search_key(tr.name) = v_key THEN 1
               ELSE 0 END) AS match_tier,
      COUNT(*) AS freq
    FROM public.farsi_editions fe
    CROSS JOIN LATERAL unnest(COALESCE(fe.translator_fa, '{}'::text[])) WITH ORDINALITY AS tr(name, ord)
    INNER JOIN LATERAL unnest(COALESCE(fe.translator_latin, '{}'::text[])) WITH ORDINALITY AS tl(name, ord)
      ON tl.ord = tr.ord OR array_length(fe.translator_fa, 1) = 1
    WHERE NULLIF(btrim(COALESCE(tl.name, '')), '') IS NOT NULL
      AND (
        public.normalize_farsi_text(tr.name) = v_norm
        OR (v_key IS NOT NULL AND public.normalize_farsi_search_key(tr.name) = v_key)
        OR (v_compact_key IS NOT NULL AND public.normalize_farsi_compact_key(tr.name) = v_compact_key)
      )
    GROUP BY 1
    ORDER BY match_tier DESC, freq DESC, latin_val ASC
    LIMIT 1
  ) cand;

  RETURN v_result;
END;
$function$;

REVOKE ALL ON FUNCTION public.lookup_person_latin_name(text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.lookup_person_latin_name(text, text) TO authenticated, service_role;

-- B.2 suggest_search_terms: compact-key fuzzy similarity, visible staged plays, & directors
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
  v_is_mod      boolean;
  v_key         text;
  v_compact_key text;
  v_scope       text;
  v_limit       integer;
BEGIN
  v_key := COALESCE(public.normalize_farsi_search_key(search_term), '');
  v_compact_key := COALESCE(public.normalize_farsi_compact_key(search_term), '');
  IF char_length(v_key) < 2 AND char_length(v_compact_key) < 2 THEN
    RETURN;
  END IF;

  v_is_mod := public.get_user_role() IN ('moderator'::public.user_role_enum, 'admin'::public.user_role_enum);
  v_scope := COALESCE(NULLIF(btrim(search_scope), ''), 'all');
  v_limit := GREATEST(1, LEAST(COALESCE(max_results, 5), 10));

  RETURN QUERY
  WITH candidates AS (
    -- Play titles (published + visible staged unpublished)
    SELECT DISTINCT
      fe.title_fa AS label,
      'title'::text AS cat,
      public.normalize_farsi_search_key(fe.title_fa) AS k,
      public.normalize_farsi_compact_key(fe.title_fa) AS compact_k
    FROM public.farsi_editions fe
    WHERE v_scope IN ('all', 'title')
      AND (
        v_is_mod
        OR fe.is_verified = true
        OR (
          fe.publication_status = 'staged_unpublished'
          AND fe.submitted_by IS NOT NULL
          AND COALESCE(fe.is_auto_hidden, false) = false
        )
      )
      AND fe.title_fa IS NOT NULL

    UNION ALL

    -- Book / collection titles
    SELECT DISTINCT
      b.title_fa AS label,
      'title'::text AS cat,
      public.normalize_farsi_search_key(b.title_fa) AS k,
      public.normalize_farsi_compact_key(b.title_fa) AS compact_k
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
      public.normalize_farsi_search_key(pw) AS k,
      public.normalize_farsi_compact_key(pw) AS compact_k
    FROM public.works w
    CROSS JOIN LATERAL unnest(COALESCE(w.playwright_fa, '{}'::text[])) AS pw
    WHERE v_scope IN ('all', 'author')
      AND btrim(pw) <> ''
      AND (
        v_is_mod
        OR EXISTS (
          SELECT 1 FROM public.farsi_editions fe
          WHERE fe.work_id = w.id
            AND (
              fe.is_verified = true
              OR (
                fe.publication_status = 'staged_unpublished'
                AND fe.submitted_by IS NOT NULL
                AND COALESCE(fe.is_auto_hidden, false) = false
              )
            )
        )
      )

    UNION ALL

    -- Translators
    SELECT DISTINCT
      tr AS label,
      'translator'::text AS cat,
      public.normalize_farsi_search_key(tr) AS k,
      public.normalize_farsi_compact_key(tr) AS compact_k
    FROM public.farsi_editions fe
    CROSS JOIN LATERAL unnest(COALESCE(fe.translator_fa, '{}'::text[])) AS tr
    WHERE v_scope IN ('all', 'translator')
      AND btrim(tr) <> ''
      AND (
        v_is_mod
        OR fe.is_verified = true
        OR (
          fe.publication_status = 'staged_unpublished'
          AND fe.submitted_by IS NOT NULL
          AND COALESCE(fe.is_auto_hidden, false) = false
        )
      )

    UNION ALL

    -- Publishers
    SELECT DISTINCT
      fe.publisher AS label,
      'publisher'::text AS cat,
      public.normalize_farsi_search_key(fe.publisher) AS k,
      public.normalize_farsi_compact_key(fe.publisher) AS compact_k
    FROM public.farsi_editions fe
    WHERE v_scope IN ('all', 'publisher')
      AND fe.publisher IS NOT NULL
      AND btrim(fe.publisher) <> ''
      AND (v_is_mod OR fe.is_verified = true)

    UNION ALL

    -- Stage production directors
    SELECT DISTINCT
      d AS label,
      'director'::text AS cat,
      public.normalize_farsi_search_key(d) AS k,
      public.normalize_farsi_compact_key(d) AS compact_k
    FROM public.productions pr
    INNER JOIN public.farsi_editions fe ON fe.id = pr.farsi_edition_id
    CROSS JOIN LATERAL unnest(COALESCE(pr.director_fa, '{}'::text[])) AS d
    WHERE v_scope IN ('all', 'author', 'director')
      AND btrim(d) <> ''
      AND (v_is_mod OR COALESCE(pr.is_auto_hidden, false) = false)
      AND (
        v_is_mod
        OR fe.is_verified = true
        OR (
          fe.publication_status = 'staged_unpublished'
          AND fe.submitted_by IS NOT NULL
          AND COALESCE(fe.is_auto_hidden, false) = false
        )
      )
  ),
  scored AS (
    SELECT
      c.label,
      c.cat,
      c.k,
      c.compact_k,
      GREATEST(
        public.similarity(c.k, v_key),
        public.word_similarity(v_key, c.k) * 0.95,
        CASE
          WHEN char_length(v_compact_key) >= 3 AND c.compact_k IS NOT NULL
          THEN public.similarity(c.compact_k, v_compact_key)
          ELSE 0::real
        END
      )::real AS sim_score
    FROM candidates c
    WHERE c.k IS NOT NULL
      AND c.compact_k IS NOT NULL
      AND c.k <> v_key
      AND (
        public.similarity(c.k, v_key) >= 0.30
        OR public.word_similarity(v_key, c.k) >= 0.45
        OR (
          char_length(v_compact_key) >= 3
          AND public.similarity(c.compact_k, v_compact_key) >= 0.30
        )
      )
  ),
  deduped AS (
    SELECT DISTINCT ON (s.compact_k)
      s.label AS suggestion,
      s.cat AS category,
      s.sim_score AS score
    FROM scored s
    ORDER BY s.compact_k, s.sim_score DESC, char_length(s.label) ASC
  )
  SELECT d.suggestion, d.category, d.score
  FROM deduped d
  ORDER BY d.score DESC, char_length(d.suggestion) ASC, d.suggestion ASC
  LIMIT v_limit;
END;
$function$;

GRANT EXECUTE ON FUNCTION public.suggest_search_terms(text, text, integer) TO anon, authenticated, service_role;

-- B.3 search_productions: add compact-key space-tolerant search across all fields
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
  sort_by text DEFAULT 'newest'::text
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
  v_is_mod             boolean;
  v_term               text;
  v_key                text;
  v_compact_key        text;
  v_city               text;
  v_city_key           text;
  v_city_compact       text;
  v_director           text;
  v_director_key       text;
  v_director_compact   text;
  v_festival           text;
  v_festival_key       text;
  v_festival_compact   text;
  v_source_type        text;
  v_page               integer;
  v_size               integer;
  offset_val           integer;
  search_pattern       text;
  key_pattern          text;
  compact_key_pattern  text;
  city_pattern         text;
  city_compact_pattern text;
  dir_pattern          text;
  dir_compact_pattern  text;
  fest_pattern         text;
  fest_compact_pattern text;
  v_playwrights        text[];
BEGIN
  v_is_mod := public.get_user_role() IN ('moderator'::public.user_role_enum, 'admin'::public.user_role_enum);
  v_term := COALESCE(public.normalize_farsi_text(search_term), '');
  v_key := COALESCE(public.normalize_farsi_search_key(search_term), '');
  v_compact_key := COALESCE(public.normalize_farsi_compact_key(search_term), '');
  v_city := COALESCE(public.normalize_farsi_text(city_filter), '');
  v_city_key := COALESCE(public.normalize_farsi_search_key(city_filter), '');
  v_city_compact := COALESCE(public.normalize_farsi_compact_key(city_filter), '');
  v_director := COALESCE(public.normalize_farsi_text(director_filter), '');
  v_director_key := COALESCE(public.normalize_farsi_search_key(director_filter), '');
  v_director_compact := COALESCE(public.normalize_farsi_compact_key(director_filter), '');
  v_festival := COALESCE(public.normalize_farsi_text(festival_filter), '');
  v_festival_key := COALESCE(public.normalize_farsi_search_key(festival_filter), '');
  v_festival_compact := COALESCE(public.normalize_farsi_compact_key(festival_filter), '');
  v_source_type := COALESCE(NULLIF(btrim(source_type), ''), 'all');
  v_page := GREATEST(1, LEAST(COALESCE(page_number, 1), 10000));
  v_size := GREATEST(1, LEAST(COALESCE(page_size, 20), 100));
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

  v_playwrights := COALESCE(
    ARRAY(
      SELECT DISTINCT n
      FROM unnest(COALESCE(playwrights, '{}'::text[])) AS x,
           LATERAL (SELECT COALESCE(public.normalize_farsi_text(x), '') AS n) s
      WHERE n <> ''
    ),
    '{}'::text[]
  );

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
        (NOT COALESCE(verified_only, false) AND v_is_mod)
        OR e.is_verified = true
        OR (
          NOT COALESCE(verified_only, false)
          AND e.submitted_by IS NOT NULL
          AND COALESCE(e.is_auto_hidden, false) = false
        )
      )
      AND (v_source_type = 'all'
           OR (v_source_type = 'fa' AND w.source_language = 'fa')
           OR (v_source_type = 'translated' AND w.source_language <> 'fa'))
      AND (array_length(v_playwrights, 1) IS NULL
           OR w.playwright_fa && v_playwrights
           OR COALESCE(w.playwright_latin, '{}'::text[]) && v_playwrights
           OR COALESCE(w.playwright_aliases, '{}'::text[]) && v_playwrights)
      AND (cast_min IS NULL OR e.cast_total >= cast_min)
      AND (cast_max IS NULL OR e.cast_total <= cast_max)
      AND (NOT COALESCE(monologue_only, false) OR e.cast_total = 1)
      AND (duration_min IS NULL OR e.duration_minutes >= duration_min)
      AND (duration_max IS NULL OR e.duration_minutes <= duration_max)
      AND (array_length(age_groups, 1) IS NULL OR COALESCE(e.cast_age_groups, '{}'::text[]) && age_groups)
      AND (
        year_min IS NULL OR EXISTS (
          SELECT 1 FROM public.productions pr
          WHERE pr.farsi_edition_id = e.id
            AND (v_is_mod OR COALESCE(pr.is_auto_hidden, false) = false)
            AND pr.year_solar >= year_min
        )
      )
      AND (
        year_max IS NULL OR EXISTS (
          SELECT 1 FROM public.productions pr
          WHERE pr.farsi_edition_id = e.id
            AND (v_is_mod OR COALESCE(pr.is_auto_hidden, false) = false)
            AND pr.year_solar <= year_max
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
        v_term = '' OR
        e.title_fa ILIKE search_pattern ESCAPE '\' OR
        COALESCE(public.normalize_farsi_search_key(e.title_fa), '') ILIKE key_pattern ESCAPE '\' OR
        (char_length(v_compact_key) >= 3 AND COALESCE(public.normalize_farsi_compact_key(e.title_fa), '') ILIKE compact_key_pattern ESCAPE '\') OR
        w.original_title ILIKE search_pattern ESCAPE '\' OR
        COALESCE(public.normalize_farsi_search_key(w.original_title), '') ILIKE key_pattern ESCAPE '\' OR
        (char_length(v_compact_key) >= 3 AND COALESCE(public.normalize_farsi_compact_key(w.original_title), '') ILIKE compact_key_pattern ESCAPE '\') OR
        w.title_en ILIKE search_pattern ESCAPE '\' OR
        EXISTS (
          SELECT 1 FROM unnest(w.playwright_fa) AS pw
          WHERE pw ILIKE search_pattern ESCAPE '\'
             OR COALESCE(public.normalize_farsi_search_key(pw), '') ILIKE key_pattern ESCAPE '\'
             OR (char_length(v_compact_key) >= 3 AND COALESCE(public.normalize_farsi_compact_key(pw), '') ILIKE compact_key_pattern ESCAPE '\')
        ) OR
        EXISTS (
          SELECT 1 FROM unnest(COALESCE(w.playwright_latin, '{}'::text[])) AS pl
          WHERE pl ILIKE search_pattern ESCAPE '\'
        ) OR
        EXISTS (
          SELECT 1 FROM unnest(COALESCE(w.playwright_aliases, '{}'::text[])) AS pa
          WHERE pa ILIKE search_pattern ESCAPE '\'
             OR COALESCE(public.normalize_farsi_search_key(pa), '') ILIKE key_pattern ESCAPE '\'
             OR (char_length(v_compact_key) >= 3 AND COALESCE(public.normalize_farsi_compact_key(pa), '') ILIKE compact_key_pattern ESCAPE '\')
        ) OR
        EXISTS (
          SELECT 1 FROM unnest(COALESCE(e.translator_fa, '{}'::text[])) AS tr
          WHERE tr ILIKE search_pattern ESCAPE '\'
             OR COALESCE(public.normalize_farsi_search_key(tr), '') ILIKE key_pattern ESCAPE '\'
             OR (char_length(v_compact_key) >= 3 AND COALESCE(public.normalize_farsi_compact_key(tr), '') ILIKE compact_key_pattern ESCAPE '\')
        ) OR
        EXISTS (
          SELECT 1 FROM unnest(COALESCE(e.translator_latin, '{}'::text[])) AS tl
          WHERE tl ILIKE search_pattern ESCAPE '\'
        ) OR
        EXISTS (
          SELECT 1 FROM public.productions pr
          WHERE pr.farsi_edition_id = e.id
            AND (v_is_mod OR COALESCE(pr.is_auto_hidden, false) = false)
            AND (
              COALESCE(public.normalize_farsi_search_key(pr.venue), '') ILIKE key_pattern ESCAPE '\' OR
              (char_length(v_compact_key) >= 3 AND COALESCE(public.normalize_farsi_compact_key(pr.venue), '') ILIKE compact_key_pattern ESCAPE '\') OR
              COALESCE(public.normalize_farsi_search_key(pr.city), '') ILIKE key_pattern ESCAPE '\' OR
              (char_length(v_compact_key) >= 3 AND COALESCE(public.normalize_farsi_compact_key(pr.city), '') ILIKE compact_key_pattern ESCAPE '\') OR
              COALESCE(public.normalize_farsi_search_key(pr.festival), '') ILIKE key_pattern ESCAPE '\' OR
              (char_length(v_compact_key) >= 3 AND COALESCE(public.normalize_farsi_compact_key(pr.festival), '') ILIKE compact_key_pattern ESCAPE '\') OR
              COALESCE(public.normalize_farsi_search_key(pr.theater_group), '') ILIKE key_pattern ESCAPE '\' OR
              (char_length(v_compact_key) >= 3 AND COALESCE(public.normalize_farsi_compact_key(pr.theater_group), '') ILIKE compact_key_pattern ESCAPE '\') OR
              EXISTS (
                SELECT 1 FROM unnest(pr.director_fa) AS d
                WHERE d ILIKE search_pattern ESCAPE '\'
                   OR COALESCE(public.normalize_farsi_search_key(d), '') ILIKE key_pattern ESCAPE '\'
                   OR (char_length(v_compact_key) >= 3 AND COALESCE(public.normalize_farsi_compact_key(d), '') ILIKE compact_key_pattern ESCAPE '\')
              ) OR
              EXISTS (
                SELECT 1 FROM unnest(COALESCE(pr.cast_fa, '{}'::text[])) AS actor
                WHERE actor ILIKE search_pattern ESCAPE '\'
                   OR COALESCE(public.normalize_farsi_search_key(actor), '') ILIKE key_pattern ESCAPE '\'
                   OR (char_length(v_compact_key) >= 3 AND COALESCE(public.normalize_farsi_compact_key(actor), '') ILIKE compact_key_pattern ESCAPE '\')
              ) OR
              EXISTS (
                SELECT 1 FROM jsonb_array_elements(COALESCE(pr.crew, '[]'::jsonb)) AS cr
                WHERE COALESCE(cr->>'name', '') ILIKE search_pattern ESCAPE '\'
                   OR COALESCE(public.normalize_farsi_search_key(cr->>'name'), '') ILIKE key_pattern ESCAPE '\'
                   OR (char_length(v_compact_key) >= 3 AND COALESCE(public.normalize_farsi_compact_key(cr->>'name'), '') ILIKE compact_key_pattern ESCAPE '\')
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
      CASE WHEN sort_by = 'newest' THEN ms.prem_year_solar END DESC NULLS LAST,
      CASE WHEN sort_by = 'oldest' THEN ms.prem_year_solar END ASC NULLS LAST,
      CASE WHEN sort_by = 'title_asc' THEN ms.title_fa END ASC,
      CASE WHEN sort_by = 'title_desc' THEN ms.title_fa END DESC,
      CASE WHEN sort_by = 'created_desc' THEN ms.created_at END DESC NULLS LAST,
      CASE WHEN sort_by = 'created_asc' THEN ms.created_at END ASC NULLS LAST,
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

GRANT EXECUTE ON FUNCTION public.search_productions(
  text, text, text, text, text[], text, integer, integer,
  integer, integer, boolean, integer, integer, text[], boolean, integer, integer, text
) TO anon, authenticated, service_role;

-- B.4 search_editions: add compact-key space-tolerant search across all fields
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
  translator_latin text[],
  is_verified boolean,
  is_auto_hidden boolean,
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
  productions json,
  total_count bigint
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_is_mod            boolean;
  v_term              TEXT;
  v_key               TEXT;
  v_compact_key       TEXT;
  v_pub_key           TEXT;
  v_scope             TEXT;
  v_status            TEXT;
  v_source_type       TEXT;
  v_page              INTEGER;
  v_size              INTEGER;
  offset_val          INTEGER;
  search_pattern      TEXT;
  key_pattern         TEXT;
  compact_key_pattern TEXT;
  pub_key_pattern     TEXT;
  v_playwrights       TEXT[];
  v_translators       TEXT[];
BEGIN
  v_is_mod := public.get_user_role() IN ('moderator'::public.user_role_enum, 'admin'::public.user_role_enum);

  v_term := COALESCE(public.normalize_farsi_text(search_term), '');
  v_key := COALESCE(public.normalize_farsi_search_key(search_term), '');
  v_compact_key := COALESCE(public.normalize_farsi_compact_key(search_term), '');
  v_pub_key := COALESCE(public.normalize_publisher_key(search_term), '');
  v_scope := COALESCE(NULLIF(btrim(search_scope), ''), 'all');
  v_status := COALESCE(NULLIF(btrim(status), ''), 'all');
  v_source_type := COALESCE(NULLIF(btrim(source_type), ''), 'all');
  v_page := GREATEST(1, LEAST(COALESCE(page_number, 1), 10000));
  v_size := GREATEST(1, LEAST(COALESCE(page_size, 20), 100));
  offset_val := (v_page - 1) * v_size;
  search_pattern := '%' || public.escape_like_pattern(v_term) || '%';
  key_pattern := '%' || public.escape_like_pattern(v_key) || '%';
  compact_key_pattern := '%' || public.escape_like_pattern(v_compact_key) || '%';
  pub_key_pattern := '%' || public.escape_like_pattern(v_pub_key) || '%';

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
      (NOT COALESCE(verified_only, false) AND v_is_mod)
      OR e.is_verified = true
      OR (
        NOT COALESCE(verified_only, false)
        AND e.publication_status = 'staged_unpublished'
        AND e.submitted_by IS NOT NULL
        AND COALESCE(e.is_auto_hidden, false) = false
      )
    )
    AND (NOT COALESCE(has_synopsis, false) OR (e.synopsis IS NOT NULL AND e.synopsis != ''))
    AND (NOT COALESCE(in_collection, false) OR e.is_in_collection = true)
    AND (
      v_status = 'all'
      OR (v_status = 'published_only' AND COALESCE(e.publication_status, 'published') <> 'staged_unpublished')
      OR e.publication_status = v_status
    )
    AND (
      year_min IS NULL
      OR e.publication_year_solar >= year_min
      OR (
        e.publication_status = 'staged_unpublished'
        AND EXISTS (
          SELECT 1 FROM public.productions pr_y
          WHERE pr_y.farsi_edition_id = e.id
            AND (v_is_mod OR COALESCE(pr_y.is_auto_hidden, false) = false)
            AND pr_y.year_solar >= year_min
        )
      )
    )
    AND (
      year_max IS NULL
      OR e.publication_year_solar <= year_max
      OR (
        e.publication_status = 'staged_unpublished'
        AND EXISTS (
          SELECT 1 FROM public.productions pr_y
          WHERE pr_y.farsi_edition_id = e.id
            AND (v_is_mod OR COALESCE(pr_y.is_auto_hidden, false) = false)
            AND pr_y.year_solar <= year_max
        )
      )
    )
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
        e.title_fa ILIKE search_pattern ESCAPE '\' OR
        COALESCE(public.normalize_farsi_search_key(e.title_fa), '') ILIKE key_pattern ESCAPE '\' OR
        (char_length(v_compact_key) >= 3 AND COALESCE(public.normalize_farsi_compact_key(e.title_fa), '') ILIKE compact_key_pattern ESCAPE '\') OR
        w.original_title ILIKE search_pattern ESCAPE '\' OR
        COALESCE(public.normalize_farsi_search_key(w.original_title), '') ILIKE key_pattern ESCAPE '\' OR
        (char_length(v_compact_key) >= 3 AND COALESCE(public.normalize_farsi_compact_key(w.original_title), '') ILIKE compact_key_pattern ESCAPE '\') OR
        w.title_en ILIKE search_pattern ESCAPE '\' OR
        b.title_fa ILIKE search_pattern ESCAPE '\' OR
        COALESCE(public.normalize_farsi_search_key(b.title_fa), '') ILIKE key_pattern ESCAPE '\' OR
        (char_length(v_compact_key) >= 3 AND COALESCE(public.normalize_farsi_compact_key(b.title_fa), '') ILIKE compact_key_pattern ESCAPE '\') OR
        EXISTS (
          SELECT 1 FROM unnest(w.alternative_titles) AS alt
          WHERE alt ILIKE search_pattern ESCAPE '\'
             OR COALESCE(public.normalize_farsi_search_key(alt), '') ILIKE key_pattern ESCAPE '\'
             OR (char_length(v_compact_key) >= 3 AND COALESCE(public.normalize_farsi_compact_key(alt), '') ILIKE compact_key_pattern ESCAPE '\')
        )
      )) OR
      (v_scope = 'publisher' AND (
        e.publisher ILIKE search_pattern ESCAPE '\' OR
        b.publisher ILIKE search_pattern ESCAPE '\' OR
        COALESCE(public.normalize_farsi_search_key(e.publisher), '') ILIKE key_pattern ESCAPE '\' OR
        (char_length(v_compact_key) >= 3 AND COALESCE(public.normalize_farsi_compact_key(e.publisher), '') ILIKE compact_key_pattern ESCAPE '\') OR
        (char_length(v_compact_key) >= 3 AND COALESCE(public.normalize_farsi_compact_key(b.publisher), '') ILIKE compact_key_pattern ESCAPE '\') OR
        (v_pub_key <> '' AND (
          COALESCE(public.normalize_publisher_key(e.publisher), '') ILIKE pub_key_pattern ESCAPE '\' OR
          COALESCE(public.normalize_publisher_key(b.publisher), '') ILIKE pub_key_pattern ESCAPE '\'
        ))
      )) OR
      (v_scope = 'synopsis' AND (
        COALESCE(public.normalize_farsi_text(e.synopsis), '') ILIKE search_pattern ESCAPE '\' OR
        COALESCE(public.normalize_farsi_search_key(e.synopsis), '') ILIKE key_pattern ESCAPE '\' OR
        (char_length(v_compact_key) >= 3 AND COALESCE(public.normalize_farsi_compact_key(e.synopsis), '') ILIKE compact_key_pattern ESCAPE '\')
      )) OR
      (v_scope = 'author' AND (
        EXISTS (
          SELECT 1 FROM unnest(w.playwright_fa) AS pw
          WHERE pw ILIKE search_pattern ESCAPE '\'
             OR COALESCE(public.normalize_farsi_search_key(pw), '') ILIKE key_pattern ESCAPE '\'
             OR (char_length(v_compact_key) >= 3 AND COALESCE(public.normalize_farsi_compact_key(pw), '') ILIKE compact_key_pattern ESCAPE '\')
        ) OR
        EXISTS (SELECT 1 FROM unnest(COALESCE(w.playwright_latin, '{}'::text[])) AS pl WHERE pl ILIKE search_pattern ESCAPE '\') OR
        EXISTS (
          SELECT 1 FROM unnest(COALESCE(w.playwright_aliases, '{}'::text[])) AS pa
          WHERE pa ILIKE search_pattern ESCAPE '\'
             OR COALESCE(public.normalize_farsi_search_key(pa), '') ILIKE key_pattern ESCAPE '\'
             OR (char_length(v_compact_key) >= 3 AND COALESCE(public.normalize_farsi_compact_key(pa), '') ILIKE compact_key_pattern ESCAPE '\')
        )
      )) OR
      (v_scope = 'translator' AND (
        EXISTS (
          SELECT 1 FROM unnest(e.translator_fa) AS tr
          WHERE tr ILIKE search_pattern ESCAPE '\'
             OR COALESCE(public.normalize_farsi_search_key(tr), '') ILIKE key_pattern ESCAPE '\'
             OR (char_length(v_compact_key) >= 3 AND COALESCE(public.normalize_farsi_compact_key(tr), '') ILIKE compact_key_pattern ESCAPE '\')
        ) OR
        EXISTS (
          SELECT 1 FROM unnest(COALESCE(e.translator_latin, '{}'::text[])) AS tl
          WHERE tl ILIKE search_pattern ESCAPE '\'
        )
      )) OR
      (v_scope = 'all' AND (
        e.title_fa ILIKE search_pattern ESCAPE '\' OR
        COALESCE(public.normalize_farsi_search_key(e.title_fa), '') ILIKE key_pattern ESCAPE '\' OR
        (char_length(v_compact_key) >= 3 AND COALESCE(public.normalize_farsi_compact_key(e.title_fa), '') ILIKE compact_key_pattern ESCAPE '\') OR
        w.original_title ILIKE search_pattern ESCAPE '\' OR
        COALESCE(public.normalize_farsi_search_key(w.original_title), '') ILIKE key_pattern ESCAPE '\' OR
        (char_length(v_compact_key) >= 3 AND COALESCE(public.normalize_farsi_compact_key(w.original_title), '') ILIKE compact_key_pattern ESCAPE '\') OR
        w.title_en ILIKE search_pattern ESCAPE '\' OR
        b.title_fa ILIKE search_pattern ESCAPE '\' OR
        COALESCE(public.normalize_farsi_search_key(b.title_fa), '') ILIKE key_pattern ESCAPE '\' OR
        (char_length(v_compact_key) >= 3 AND COALESCE(public.normalize_farsi_compact_key(b.title_fa), '') ILIKE compact_key_pattern ESCAPE '\') OR
        EXISTS (
          SELECT 1 FROM unnest(w.alternative_titles) AS alt
          WHERE alt ILIKE search_pattern ESCAPE '\'
             OR COALESCE(public.normalize_farsi_search_key(alt), '') ILIKE key_pattern ESCAPE '\'
             OR (char_length(v_compact_key) >= 3 AND COALESCE(public.normalize_farsi_compact_key(alt), '') ILIKE compact_key_pattern ESCAPE '\')
        ) OR
        e.publisher ILIKE search_pattern ESCAPE '\' OR
        COALESCE(public.normalize_farsi_search_key(e.publisher), '') ILIKE key_pattern ESCAPE '\' OR
        (char_length(v_compact_key) >= 3 AND COALESCE(public.normalize_farsi_compact_key(e.publisher), '') ILIKE compact_key_pattern ESCAPE '\') OR
        (v_pub_key <> '' AND COALESCE(public.normalize_publisher_key(e.publisher), '') ILIKE pub_key_pattern ESCAPE '\') OR
        COALESCE(public.normalize_farsi_text(e.synopsis), '') ILIKE search_pattern ESCAPE '\' OR
        COALESCE(public.normalize_farsi_search_key(e.synopsis), '') ILIKE key_pattern ESCAPE '\' OR
        (char_length(v_compact_key) >= 3 AND COALESCE(public.normalize_farsi_compact_key(e.synopsis), '') ILIKE compact_key_pattern ESCAPE '\') OR
        e.collection_title ILIKE search_pattern ESCAPE '\' OR
        COALESCE(public.normalize_farsi_search_key(e.collection_title), '') ILIKE key_pattern ESCAPE '\' OR
        (char_length(v_compact_key) >= 3 AND COALESCE(public.normalize_farsi_compact_key(e.collection_title), '') ILIKE compact_key_pattern ESCAPE '\') OR
        EXISTS (
          SELECT 1 FROM unnest(w.playwright_fa) AS pw
          WHERE pw ILIKE search_pattern ESCAPE '\'
             OR COALESCE(public.normalize_farsi_search_key(pw), '') ILIKE key_pattern ESCAPE '\'
             OR (char_length(v_compact_key) >= 3 AND COALESCE(public.normalize_farsi_compact_key(pw), '') ILIKE compact_key_pattern ESCAPE '\')
        ) OR
        EXISTS (SELECT 1 FROM unnest(COALESCE(w.playwright_latin, '{}'::text[])) AS pl WHERE pl ILIKE search_pattern ESCAPE '\') OR
        EXISTS (
          SELECT 1 FROM unnest(COALESCE(w.playwright_aliases, '{}'::text[])) AS pa
          WHERE pa ILIKE search_pattern ESCAPE '\'
             OR COALESCE(public.normalize_farsi_search_key(pa), '') ILIKE key_pattern ESCAPE '\'
             OR (char_length(v_compact_key) >= 3 AND COALESCE(public.normalize_farsi_compact_key(pa), '') ILIKE compact_key_pattern ESCAPE '\')
        ) OR
        EXISTS (
          SELECT 1 FROM unnest(e.translator_fa) AS tr
          WHERE tr ILIKE search_pattern ESCAPE '\'
             OR COALESCE(public.normalize_farsi_search_key(tr), '') ILIKE key_pattern ESCAPE '\'
             OR (char_length(v_compact_key) >= 3 AND COALESCE(public.normalize_farsi_compact_key(tr), '') ILIKE compact_key_pattern ESCAPE '\')
        ) OR
        EXISTS (
          SELECT 1 FROM unnest(COALESCE(e.translator_latin, '{}'::text[])) AS tl
          WHERE tl ILIKE search_pattern ESCAPE '\'
        ) OR
        EXISTS (
          SELECT 1 FROM public.productions pr_s
          WHERE pr_s.farsi_edition_id = e.id
            AND (v_is_mod OR COALESCE(pr_s.is_auto_hidden, false) = false)
            AND (
              COALESCE(public.normalize_farsi_search_key(pr_s.venue), '') ILIKE key_pattern ESCAPE '\' OR
              (char_length(v_compact_key) >= 3 AND COALESCE(public.normalize_farsi_compact_key(pr_s.venue), '') ILIKE compact_key_pattern ESCAPE '\') OR
              COALESCE(public.normalize_farsi_search_key(pr_s.city), '') ILIKE key_pattern ESCAPE '\' OR
              (char_length(v_compact_key) >= 3 AND COALESCE(public.normalize_farsi_compact_key(pr_s.city), '') ILIKE compact_key_pattern ESCAPE '\') OR
              COALESCE(public.normalize_farsi_search_key(pr_s.festival), '') ILIKE key_pattern ESCAPE '\' OR
              (char_length(v_compact_key) >= 3 AND COALESCE(public.normalize_farsi_compact_key(pr_s.festival), '') ILIKE compact_key_pattern ESCAPE '\') OR
              EXISTS (
                SELECT 1 FROM unnest(pr_s.director_fa) AS d
                WHERE d ILIKE search_pattern ESCAPE '\'
                   OR COALESCE(public.normalize_farsi_search_key(d), '') ILIKE key_pattern ESCAPE '\'
                   OR (char_length(v_compact_key) >= 3 AND COALESCE(public.normalize_farsi_compact_key(d), '') ILIKE compact_key_pattern ESCAPE '\')
              ) OR
              EXISTS (
                SELECT 1 FROM unnest(COALESCE(pr_s.cast_fa, '{}'::text[])) AS actor
                WHERE actor ILIKE search_pattern ESCAPE '\'
                   OR COALESCE(public.normalize_farsi_search_key(actor), '') ILIKE key_pattern ESCAPE '\'
                   OR (char_length(v_compact_key) >= 3 AND COALESCE(public.normalize_farsi_compact_key(actor), '') ILIKE compact_key_pattern ESCAPE '\')
              ) OR
              EXISTS (
                SELECT 1 FROM jsonb_array_elements(COALESCE(pr_s.crew, '[]'::jsonb)) AS cr
                WHERE COALESCE(cr->>'name', '') ILIKE search_pattern ESCAPE '\'
                   OR COALESCE(public.normalize_farsi_search_key(cr->>'name'), '') ILIKE key_pattern ESCAPE '\'
                   OR (char_length(v_compact_key) >= 3 AND COALESCE(public.normalize_farsi_compact_key(cr->>'name'), '') ILIKE compact_key_pattern ESCAPE '\')
              )
            )
        )
      ))
    )

    AND (array_length(v_playwrights, 1) IS NULL OR w.playwright_fa && v_playwrights OR COALESCE(w.playwright_latin, '{}'::text[]) && v_playwrights OR COALESCE(w.playwright_aliases, '{}'::text[]) && v_playwrights)
    AND (array_length(v_translators, 1) IS NULL OR e.translator_fa && v_translators OR COALESCE(e.translator_latin, '{}'::text[]) && v_translators)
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
      CASE WHEN sort_by = 'newest' THEN COALESCE(fe.publication_year_solar, fe.premiere_year_solar) END DESC NULLS LAST,
      CASE WHEN sort_by = 'oldest' THEN COALESCE(fe.publication_year_solar, fe.premiere_year_solar) END ASC NULLS LAST,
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
    COALESCE(p.translator_latin, '{}'::text[]) AS translator_latin,
    p.is_verified,
    COALESCE(p.is_auto_hidden, false) AS is_auto_hidden,
    p.flag_count,
    p.book_id,
    p.b_title_fa AS book_title_fa,
    p.b_total_page_count AS book_total_page_count,
    p.b_is_collection AS book_is_collection,
    CASE
      WHEN p.book_id IS NOT NULL THEN (
        SELECT COUNT(*) FROM public.farsi_editions fe_b
        WHERE fe_b.book_id = p.book_id
          AND (
            (NOT COALESCE(verified_only, false) AND v_is_mod)
            OR fe_b.is_verified = true
          )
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
          (NOT COALESCE(verified_only, false) AND v_is_mod)
          OR fe2.is_verified = true
          OR (
            NOT COALESCE(verified_only, false)
            AND fe2.publication_status = 'staged_unpublished'
            AND fe2.submitted_by IS NOT NULL
            AND COALESCE(fe2.is_auto_hidden, false) = false
          )
        )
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

GRANT EXECUTE ON FUNCTION public.search_editions(
  text, text, text[], text[], text, integer, integer, text, uuid[],
  integer, integer, boolean, boolean, boolean, boolean, integer, integer,
  integer, integer, integer, integer, integer, integer, boolean, integer, integer, text[], text
) TO anon, authenticated, service_role;

-- B.5 search_books: add compact-key space-tolerant search while keeping book_written_years CTE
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
  v_term              TEXT;
  v_key               TEXT;
  v_compact_key       TEXT;
  v_pub_key           TEXT;
  v_scope             TEXT;
  v_status            TEXT;
  v_source_type       TEXT;
  v_page              INTEGER;
  v_size              INTEGER;
  offset_val          INTEGER;
  search_pattern      TEXT;
  key_pattern         TEXT;
  compact_key_pattern TEXT;
  pub_key_pattern     TEXT;
  v_playwrights       TEXT[];
  v_translators       TEXT[];
BEGIN
  IF COALESCE(verified_only, false) = false
     AND public.get_user_role() NOT IN ('moderator'::public.user_role_enum, 'admin'::public.user_role_enum)
  THEN
    verified_only := true;
  END IF;

  v_term := COALESCE(public.normalize_farsi_text(search_term), '');
  v_key := COALESCE(public.normalize_farsi_search_key(search_term), '');
  v_compact_key := COALESCE(public.normalize_farsi_compact_key(search_term), '');
  v_pub_key := COALESCE(public.normalize_publisher_key(search_term), '');
  v_scope := COALESCE(NULLIF(btrim(search_scope), ''), 'all');
  v_status := COALESCE(NULLIF(btrim(status), ''), 'all');
  v_source_type := COALESCE(NULLIF(btrim(source_type), ''), 'all');
  v_page := GREATEST(1, LEAST(COALESCE(page_number, 1), 10000));
  v_size := GREATEST(1, LEAST(COALESCE(page_size, 20), 100));
  offset_val := (v_page - 1) * v_size;
  search_pattern := '%' || public.escape_like_pattern(v_term) || '%';
  key_pattern := '%' || public.escape_like_pattern(v_key) || '%';
  compact_key_pattern := '%' || public.escape_like_pattern(v_compact_key) || '%';
  pub_key_pattern := '%' || public.escape_like_pattern(v_pub_key) || '%';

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
      AND (array_length(v_translators, 1) IS NULL OR e.translator_fa && v_translators OR COALESCE(e.translator_latin, '{}'::text[]) && v_translators)
      AND (
        v_term = '' OR
        (v_scope = 'title' AND (
          b.title_fa ILIKE search_pattern ESCAPE '\' OR
          COALESCE(public.normalize_farsi_search_key(b.title_fa), '') ILIKE key_pattern ESCAPE '\' OR
          (char_length(v_compact_key) >= 3 AND COALESCE(public.normalize_farsi_compact_key(b.title_fa), '') ILIKE compact_key_pattern ESCAPE '\') OR
          e.title_fa ILIKE search_pattern ESCAPE '\' OR
          COALESCE(public.normalize_farsi_search_key(e.title_fa), '') ILIKE key_pattern ESCAPE '\' OR
          (char_length(v_compact_key) >= 3 AND COALESCE(public.normalize_farsi_compact_key(e.title_fa), '') ILIKE compact_key_pattern ESCAPE '\') OR
          w.original_title ILIKE search_pattern ESCAPE '\' OR
          COALESCE(public.normalize_farsi_search_key(w.original_title), '') ILIKE key_pattern ESCAPE '\' OR
          (char_length(v_compact_key) >= 3 AND COALESCE(public.normalize_farsi_compact_key(w.original_title), '') ILIKE compact_key_pattern ESCAPE '\') OR
          w.title_en ILIKE search_pattern ESCAPE '\'
        )) OR
        (v_scope = 'publisher' AND (
          b.publisher ILIKE search_pattern ESCAPE '\' OR
          COALESCE(public.normalize_farsi_search_key(b.publisher), '') ILIKE key_pattern ESCAPE '\' OR
          (char_length(v_compact_key) >= 3 AND COALESCE(public.normalize_farsi_compact_key(b.publisher), '') ILIKE compact_key_pattern ESCAPE '\') OR
          (v_pub_key <> '' AND COALESCE(public.normalize_publisher_key(b.publisher), '') ILIKE pub_key_pattern ESCAPE '\')
        )) OR
        (v_scope = 'author' AND (
          EXISTS (
            SELECT 1 FROM unnest(w.playwright_fa) AS pw
            WHERE pw ILIKE search_pattern ESCAPE '\'
               OR COALESCE(public.normalize_farsi_search_key(pw), '') ILIKE key_pattern ESCAPE '\'
               OR (char_length(v_compact_key) >= 3 AND COALESCE(public.normalize_farsi_compact_key(pw), '') ILIKE compact_key_pattern ESCAPE '\')
          ) OR
          EXISTS (SELECT 1 FROM unnest(COALESCE(w.playwright_latin, '{}'::text[])) AS pl WHERE pl ILIKE search_pattern ESCAPE '\') OR
          EXISTS (
            SELECT 1 FROM unnest(COALESCE(w.playwright_aliases, '{}'::text[])) AS pa
            WHERE pa ILIKE search_pattern ESCAPE '\'
               OR COALESCE(public.normalize_farsi_search_key(pa), '') ILIKE key_pattern ESCAPE '\'
               OR (char_length(v_compact_key) >= 3 AND COALESCE(public.normalize_farsi_compact_key(pa), '') ILIKE compact_key_pattern ESCAPE '\')
          )
        )) OR
        (v_scope = 'translator' AND (
          EXISTS (
            SELECT 1 FROM unnest(e.translator_fa) AS tr
            WHERE tr ILIKE search_pattern ESCAPE '\'
               OR COALESCE(public.normalize_farsi_search_key(tr), '') ILIKE key_pattern ESCAPE '\'
               OR (char_length(v_compact_key) >= 3 AND COALESCE(public.normalize_farsi_compact_key(tr), '') ILIKE compact_key_pattern ESCAPE '\')
          ) OR
          EXISTS (
            SELECT 1 FROM unnest(COALESCE(e.translator_latin, '{}'::text[])) AS tl
            WHERE tl ILIKE search_pattern ESCAPE '\'
          )
        )) OR
        (v_scope = 'synopsis' AND (
          COALESCE(public.normalize_farsi_text(e.synopsis), '') ILIKE search_pattern ESCAPE '\' OR
          COALESCE(public.normalize_farsi_search_key(e.synopsis), '') ILIKE key_pattern ESCAPE '\' OR
          (char_length(v_compact_key) >= 3 AND COALESCE(public.normalize_farsi_compact_key(e.synopsis), '') ILIKE compact_key_pattern ESCAPE '\')
        )) OR
        (v_scope = 'all' AND (
          b.title_fa ILIKE search_pattern ESCAPE '\' OR
          COALESCE(public.normalize_farsi_search_key(b.title_fa), '') ILIKE key_pattern ESCAPE '\' OR
          (char_length(v_compact_key) >= 3 AND COALESCE(public.normalize_farsi_compact_key(b.title_fa), '') ILIKE compact_key_pattern ESCAPE '\') OR
          b.publisher ILIKE search_pattern ESCAPE '\' OR
          COALESCE(public.normalize_farsi_search_key(b.publisher), '') ILIKE key_pattern ESCAPE '\' OR
          (char_length(v_compact_key) >= 3 AND COALESCE(public.normalize_farsi_compact_key(b.publisher), '') ILIKE compact_key_pattern ESCAPE '\') OR
          (v_pub_key <> '' AND COALESCE(public.normalize_publisher_key(b.publisher), '') ILIKE pub_key_pattern ESCAPE '\') OR
          b.isbn ILIKE search_pattern ESCAPE '\' OR
          e.title_fa ILIKE search_pattern ESCAPE '\' OR
          COALESCE(public.normalize_farsi_search_key(e.title_fa), '') ILIKE key_pattern ESCAPE '\' OR
          (char_length(v_compact_key) >= 3 AND COALESCE(public.normalize_farsi_compact_key(e.title_fa), '') ILIKE compact_key_pattern ESCAPE '\') OR
          w.original_title ILIKE search_pattern ESCAPE '\' OR
          COALESCE(public.normalize_farsi_search_key(w.original_title), '') ILIKE key_pattern ESCAPE '\' OR
          (char_length(v_compact_key) >= 3 AND COALESCE(public.normalize_farsi_compact_key(w.original_title), '') ILIKE compact_key_pattern ESCAPE '\') OR
          w.title_en ILIKE search_pattern ESCAPE '\' OR
          EXISTS (
            SELECT 1 FROM unnest(w.playwright_fa) AS pw
            WHERE pw ILIKE search_pattern ESCAPE '\'
               OR COALESCE(public.normalize_farsi_search_key(pw), '') ILIKE key_pattern ESCAPE '\'
               OR (char_length(v_compact_key) >= 3 AND COALESCE(public.normalize_farsi_compact_key(pw), '') ILIKE compact_key_pattern ESCAPE '\')
          ) OR
          EXISTS (SELECT 1 FROM unnest(COALESCE(w.playwright_latin, '{}'::text[])) AS pl WHERE pl ILIKE search_pattern ESCAPE '\') OR
          EXISTS (
            SELECT 1 FROM unnest(COALESCE(w.playwright_aliases, '{}'::text[])) AS pa
            WHERE pa ILIKE search_pattern ESCAPE '\'
               OR COALESCE(public.normalize_farsi_search_key(pa), '') ILIKE key_pattern ESCAPE '\'
               OR (char_length(v_compact_key) >= 3 AND COALESCE(public.normalize_farsi_compact_key(pa), '') ILIKE compact_key_pattern ESCAPE '\')
          ) OR
          EXISTS (
            SELECT 1 FROM unnest(e.translator_fa) AS tr
            WHERE tr ILIKE search_pattern ESCAPE '\'
               OR COALESCE(public.normalize_farsi_search_key(tr), '') ILIKE key_pattern ESCAPE '\'
               OR (char_length(v_compact_key) >= 3 AND COALESCE(public.normalize_farsi_compact_key(tr), '') ILIKE compact_key_pattern ESCAPE '\')
          ) OR
          EXISTS (
            SELECT 1 FROM unnest(COALESCE(e.translator_latin, '{}'::text[])) AS tl
            WHERE tl ILIKE search_pattern ESCAPE '\'
          )
        ))
      )
  ),
  book_written_years AS (
    SELECT
      fe_wy.book_id,
      MAX(
        CASE
          WHEN COALESCE(fe_wy.original_year, w_wy.written_year) IS NULL THEN NULL
          WHEN COALESCE(fe_wy.original_year_calendar, w_wy.written_year_calendar) = 'solar'
            THEN COALESCE(fe_wy.original_year, w_wy.written_year) + 621
          ELSE COALESCE(fe_wy.original_year, w_wy.written_year)
        END
      ) AS max_written_year,
      MIN(
        CASE
          WHEN COALESCE(fe_wy.original_year, w_wy.written_year) IS NULL THEN NULL
          WHEN COALESCE(fe_wy.original_year_calendar, w_wy.written_year_calendar) = 'solar'
            THEN COALESCE(fe_wy.original_year, w_wy.written_year) + 621
          ELSE COALESCE(fe_wy.original_year, w_wy.written_year)
        END
      ) AS min_written_year
    FROM public.farsi_editions fe_wy
    INNER JOIN public.works w_wy ON w_wy.id = fe_wy.work_id
    WHERE sort_by IN ('written_year_desc', 'written_year_asc')
      AND fe_wy.book_id IN (SELECT id FROM matching_books)
      AND (NOT COALESCE(verified_only, false) OR fe_wy.is_verified = true)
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
      CASE WHEN sort_by = 'newest' THEN mb.publication_year_solar END DESC NULLS LAST,
      CASE WHEN sort_by = 'oldest' THEN mb.publication_year_solar END ASC NULLS LAST,
      CASE WHEN sort_by = 'written_year_desc' THEN bwy.max_written_year END DESC NULLS LAST,
      CASE WHEN sort_by = 'written_year_asc' THEN bwy.min_written_year END ASC NULLS LAST,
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

-- B.6 list_people_directory: compact-key + pg_trgm fuzzy matching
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
  v_is_mod          boolean;
  v_term            text;
  v_key             text;
  v_compact_key     text;
  v_pattern         text;
  v_key_pattern     text;
  v_compact_pattern text;
BEGIN
  v_is_mod := public.get_user_role() IN ('moderator'::public.user_role_enum, 'admin'::public.user_role_enum);
  v_term := COALESCE(public.normalize_farsi_text(p_search), '');
  v_key := COALESCE(public.normalize_farsi_search_key(p_search), '');
  v_compact_key := COALESCE(public.normalize_farsi_compact_key(p_search), '');
  v_pattern := '%' || public.escape_like_pattern(v_term) || '%';
  v_key_pattern := '%' || public.escape_like_pattern(v_key) || '%';
  v_compact_pattern := '%' || public.escape_like_pattern(v_compact_key) || '%';

  IF p_role = 'translator' THEN
    RETURN QUERY
    WITH grouped AS (
      SELECT
        btrim(tr.name) AS p_name,
        COALESCE(
          array_agg(DISTINCT lat_val) FILTER (WHERE NULLIF(btrim(COALESCE(lat_val, '')), '') IS NOT NULL),
          '{}'::text[]
        ) AS lat_arr,
        COUNT(DISTINCT e.work_id) AS w_cnt,
        COUNT(DISTINCT e.id) AS e_cnt
      FROM public.farsi_editions e
      CROSS JOIN LATERAL unnest(COALESCE(e.translator_fa, '{}'::text[])) WITH ORDINALITY AS tr(name, ord)
      LEFT JOIN LATERAL unnest(COALESCE(e.translator_latin, '{}'::text[])) WITH ORDINALITY AS tl(name, ord)
        ON tl.ord = tr.ord OR array_length(e.translator_fa, 1) = 1
      LEFT JOIN public.person_profiles pp
        ON pp.person_name_norm = public.normalize_farsi_text(tr.name)
        AND pp.role = 'translator'
      CROSS JOIN LATERAL (SELECT COALESCE(NULLIF(btrim(tl.name), ''), NULLIF(btrim(pp.latin_name), '')) AS lat_val) l
      WHERE btrim(tr.name) <> ''
        AND (
          v_is_mod
          OR e.is_verified = true
          OR (
            e.publication_status = 'staged_unpublished'
            AND e.submitted_by IS NOT NULL
            AND COALESCE(e.is_auto_hidden, false) = false
          )
        )
      GROUP BY btrim(tr.name)
    ),
    matched AS (
      SELECT
        g.*,
        CASE
          WHEN v_term = '' THEN 2
          WHEN g.p_name ILIKE v_pattern ESCAPE '\'
            OR COALESCE(public.normalize_farsi_search_key(g.p_name), '') ILIKE v_key_pattern ESCAPE '\'
            OR (char_length(v_compact_key) >= 3 AND COALESCE(public.normalize_farsi_compact_key(g.p_name), '') ILIKE v_compact_pattern ESCAPE '\')
            OR EXISTS (SELECT 1 FROM unnest(g.lat_arr) AS lv WHERE lv ILIKE v_pattern ESCAPE '\')
          THEN 2
          WHEN char_length(v_compact_key) >= 3 AND (
            public.similarity(COALESCE(public.normalize_farsi_compact_key(g.p_name), ''), v_compact_key) >= 0.30
            OR public.similarity(COALESCE(public.normalize_farsi_search_key(g.p_name), ''), v_key) >= 0.30
          )
          THEN 1
          ELSE 0
        END AS match_rank,
        CASE
          WHEN v_term <> '' AND char_length(v_compact_key) >= 3
          THEN public.similarity(COALESCE(public.normalize_farsi_compact_key(g.p_name), ''), v_compact_key)
          ELSE 0::real
        END AS sim_score
      FROM grouped g
    )
    SELECT m.p_name AS person_name, m.lat_arr AS latin_names, m.w_cnt AS work_count, m.e_cnt AS edition_count
    FROM matched m
    WHERE m.match_rank > 0
    ORDER BY m.match_rank DESC, CASE WHEN m.match_rank = 1 THEN m.sim_score END DESC NULLS LAST, m.e_cnt DESC, m.p_name ASC
    LIMIT GREATEST(1, LEAST(COALESCE(p_limit, 200), 500));
  ELSE
    RETURN QUERY
    WITH grouped AS (
      SELECT
        btrim(pw.name) AS p_name,
        COALESCE(
          array_agg(DISTINCT lat_val) FILTER (WHERE NULLIF(btrim(COALESCE(lat_val, '')), '') IS NOT NULL),
          '{}'::text[]
        ) AS lat_arr,
        COALESCE(
          array_agg(DISTINCT btrim(pa_all)) FILTER (WHERE btrim(COALESCE(pa_all, '')) <> ''),
          '{}'::text[]
        ) AS alias_arr,
        COUNT(DISTINCT w.id) AS w_cnt,
        COUNT(DISTINCT e.id) AS e_cnt
      FROM public.works w
      INNER JOIN public.farsi_editions e ON e.work_id = w.id
      CROSS JOIN LATERAL unnest(COALESCE(w.playwright_fa, '{}'::text[])) WITH ORDINALITY AS pw(name, ord)
      LEFT JOIN LATERAL unnest(COALESCE(w.playwright_latin, '{}'::text[])) WITH ORDINALITY AS pl(name, ord)
        ON pl.ord = pw.ord OR array_length(w.playwright_fa, 1) = 1
      LEFT JOIN LATERAL unnest(CASE WHEN array_length(w.playwright_fa, 1) = 1 THEN COALESCE(w.playwright_aliases, '{}'::text[]) ELSE '{}'::text[] END) AS pa_all ON true
      LEFT JOIN public.person_profiles pp
        ON pp.person_name_norm = public.normalize_farsi_text(pw.name)
        AND pp.role = 'playwright'
      CROSS JOIN LATERAL (SELECT COALESCE(NULLIF(btrim(pl.name), ''), NULLIF(btrim(pp.latin_name), '')) AS lat_val) l
      WHERE btrim(pw.name) <> ''
        AND (
          v_is_mod
          OR e.is_verified = true
          OR (
            e.publication_status = 'staged_unpublished'
            AND e.submitted_by IS NOT NULL
            AND COALESCE(e.is_auto_hidden, false) = false
          )
        )
      GROUP BY btrim(pw.name)
    ),
    matched AS (
      SELECT
        g.*,
        CASE
          WHEN v_term = '' THEN 2
          WHEN g.p_name ILIKE v_pattern ESCAPE '\'
            OR COALESCE(public.normalize_farsi_search_key(g.p_name), '') ILIKE v_key_pattern ESCAPE '\'
            OR (char_length(v_compact_key) >= 3 AND COALESCE(public.normalize_farsi_compact_key(g.p_name), '') ILIKE v_compact_pattern ESCAPE '\')
            OR EXISTS (SELECT 1 FROM unnest(g.lat_arr) AS lv WHERE lv ILIKE v_pattern ESCAPE '\')
            OR EXISTS (
              SELECT 1 FROM unnest(g.alias_arr) AS av
              WHERE av ILIKE v_pattern ESCAPE '\'
                 OR COALESCE(public.normalize_farsi_search_key(av), '') ILIKE v_key_pattern ESCAPE '\'
                 OR (char_length(v_compact_key) >= 3 AND COALESCE(public.normalize_farsi_compact_key(av), '') ILIKE v_compact_pattern ESCAPE '\')
            )
          THEN 2
          WHEN char_length(v_compact_key) >= 3 AND (
            public.similarity(COALESCE(public.normalize_farsi_compact_key(g.p_name), ''), v_compact_key) >= 0.30
            OR public.similarity(COALESCE(public.normalize_farsi_search_key(g.p_name), ''), v_key) >= 0.30
          )
          THEN 1
          ELSE 0
        END AS match_rank,
        CASE
          WHEN v_term <> '' AND char_length(v_compact_key) >= 3
          THEN public.similarity(COALESCE(public.normalize_farsi_compact_key(g.p_name), ''), v_compact_key)
          ELSE 0::real
        END AS sim_score
      FROM grouped g
    )
    SELECT m.p_name AS person_name, m.lat_arr AS latin_names, m.w_cnt AS work_count, m.e_cnt AS edition_count
    FROM matched m
    WHERE m.match_rank > 0
    ORDER BY m.match_rank DESC, CASE WHEN m.match_rank = 1 THEN m.sim_score END DESC NULLS LAST, m.e_cnt DESC, m.p_name ASC
    LIMIT GREATEST(1, LEAST(COALESCE(p_limit, 200), 500));
  END IF;
END;
$function$;

GRANT EXECUTE ON FUNCTION public.list_people_directory(text, text, integer) TO anon, authenticated, service_role;

-- B.7 get_publishers_directory: compact-key + pg_trgm fuzzy matching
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

-- B.8 search_duplicates: compact-key + high-confidence fuzzy matching (>= 0.55)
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
  v_is_mod          boolean;
  v_trimmed         text;
  v_norm            text;
  v_key             text;
  v_compact_key     text;
  v_norm_pattern    text;
  v_key_pattern     text;
  v_compact_pattern text;
  v_trimmed_pattern text;
BEGIN
  v_is_mod := public.get_user_role() IN ('moderator'::public.user_role_enum, 'admin'::public.user_role_enum);
  v_norm := COALESCE(public.normalize_farsi_text(title_query), '');
  v_key := COALESCE(public.normalize_farsi_search_key(title_query), '');
  v_compact_key := COALESCE(public.normalize_farsi_compact_key(title_query), '');
  v_trimmed := btrim(COALESCE(title_query, ''));

  IF v_norm = '' THEN
    RETURN;
  END IF;

  v_norm_pattern := '%' || public.escape_like_pattern(v_norm) || '%';
  v_key_pattern := '%' || public.escape_like_pattern(v_key) || '%';
  v_compact_pattern := '%' || public.escape_like_pattern(v_compact_key) || '%';
  v_trimmed_pattern := '%' || public.escape_like_pattern(v_trimmed) || '%';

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
  WHERE (
      v_is_mod
      OR fe.is_verified = true
      OR (
        fe.publication_status = 'staged_unpublished'
        AND fe.submitted_by IS NOT NULL
        AND COALESCE(fe.is_auto_hidden, false) = false
      )
    )
    AND (
      COALESCE(public.normalize_farsi_text(fe.title_fa), '') ILIKE v_norm_pattern ESCAPE '\'
      OR (v_key <> '' AND COALESCE(public.normalize_farsi_search_key(fe.title_fa), '') ILIKE v_key_pattern ESCAPE '\')
      OR (char_length(v_compact_key) >= 3 AND COALESCE(public.normalize_farsi_compact_key(fe.title_fa), '') ILIKE v_compact_pattern ESCAPE '\')
      OR (char_length(v_compact_key) >= 4 AND public.similarity(COALESCE(public.normalize_farsi_compact_key(fe.title_fa), ''), v_compact_key) >= 0.55)
      OR COALESCE(w.original_title, '') ILIKE v_norm_pattern ESCAPE '\'
      OR (v_key <> '' AND COALESCE(public.normalize_farsi_search_key(w.original_title), '') ILIKE v_key_pattern ESCAPE '\')
      OR (char_length(v_compact_key) >= 3 AND COALESCE(public.normalize_farsi_compact_key(w.original_title), '') ILIKE v_compact_pattern ESCAPE '\')
      OR COALESCE(w.title_en, '') ILIKE v_trimmed_pattern ESCAPE '\'
      OR EXISTS (
        SELECT 1 FROM unnest(COALESCE(w.alternative_titles, '{}'::text[])) AS alt
        WHERE COALESCE(public.normalize_farsi_text(alt), '') ILIKE v_norm_pattern ESCAPE '\'
           OR (v_key <> '' AND COALESCE(public.normalize_farsi_search_key(alt), '') ILIKE v_key_pattern ESCAPE '\')
           OR (char_length(v_compact_key) >= 3 AND COALESCE(public.normalize_farsi_compact_key(alt), '') ILIKE v_compact_pattern ESCAPE '\')
           OR alt ILIKE v_trimmed_pattern ESCAPE '\'
      )
    )
  ORDER BY
    (char_length(v_compact_key) >= 3 AND COALESCE(public.normalize_farsi_compact_key(fe.title_fa), '') = v_compact_key) DESC,
    public.similarity(COALESCE(public.normalize_farsi_compact_key(fe.title_fa), ''), v_compact_key) DESC,
    fe.created_at DESC
  LIMIT 3;
END;
$function$;

GRANT EXECUTE ON FUNCTION public.search_duplicates(text) TO anon, authenticated, service_role;

-- B.9 search_playwrights: search_key + compact_key + pg_trgm fuzzy fallback + cap 1000
CREATE OR REPLACE FUNCTION public.search_playwrights(
  search_term text DEFAULT ''::text,
  limit_val integer DEFAULT 50
)
RETURNS TABLE(name text)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_is_mod          boolean;
  v_term            text;
  v_key             text;
  v_compact_key     text;
  v_pattern         text;
  v_key_pattern     text;
  v_compact_pattern text;
BEGIN
  v_is_mod := public.get_user_role() IN ('moderator'::public.user_role_enum, 'admin'::public.user_role_enum);
  v_term := COALESCE(public.normalize_farsi_text(search_term), '');
  v_key := COALESCE(public.normalize_farsi_search_key(search_term), '');
  v_compact_key := COALESCE(public.normalize_farsi_compact_key(search_term), '');
  v_pattern := '%' || public.escape_like_pattern(v_term) || '%';
  v_key_pattern := '%' || public.escape_like_pattern(v_key) || '%';
  v_compact_pattern := '%' || public.escape_like_pattern(v_compact_key) || '%';

  RETURN QUERY
  WITH visible_works AS (
    SELECT w.playwright_fa, w.playwright_latin, w.playwright_aliases
    FROM public.works w
    WHERE v_is_mod
       OR EXISTS (
         SELECT 1 FROM public.farsi_editions fe
         WHERE fe.work_id = w.id
           AND (
             fe.is_verified = true
             OR (
               fe.publication_status = 'staged_unpublished'
               AND fe.submitted_by IS NOT NULL
               AND COALESCE(fe.is_auto_hidden, false) = false
             )
           )
       )
  ),
  candidates AS (
    SELECT
      btrim(pw) AS p_name,
      MAX(
        CASE
          WHEN v_term = '' THEN 2
          WHEN pw ILIKE v_pattern ESCAPE '\'
            OR COALESCE(public.normalize_farsi_search_key(pw), '') ILIKE v_key_pattern ESCAPE '\'
            OR (char_length(v_compact_key) >= 3 AND COALESCE(public.normalize_farsi_compact_key(pw), '') ILIKE v_compact_pattern ESCAPE '\')
            OR EXISTS (SELECT 1 FROM unnest(COALESCE(vw.playwright_latin, '{}'::text[])) AS pl WHERE pl ILIKE v_pattern ESCAPE '\')
            OR EXISTS (
              SELECT 1 FROM unnest(COALESCE(vw.playwright_aliases, '{}'::text[])) AS pa
              WHERE pa ILIKE v_pattern ESCAPE '\'
                 OR COALESCE(public.normalize_farsi_search_key(pa), '') ILIKE v_key_pattern ESCAPE '\'
                 OR (char_length(v_compact_key) >= 3 AND COALESCE(public.normalize_farsi_compact_key(pa), '') ILIKE v_compact_pattern ESCAPE '\')
            )
          THEN 2
          WHEN char_length(v_compact_key) >= 3 AND (
            public.similarity(COALESCE(public.normalize_farsi_compact_key(pw), ''), v_compact_key) >= 0.30
            OR public.similarity(COALESCE(public.normalize_farsi_search_key(pw), ''), v_key) >= 0.30
          )
          THEN 1
          ELSE 0
        END
      ) AS match_rank,
      MAX(
        CASE
          WHEN v_term <> '' AND char_length(v_compact_key) >= 3
          THEN public.similarity(COALESCE(public.normalize_farsi_compact_key(pw), ''), v_compact_key)
          ELSE 0::real
        END
      ) AS sim_score
    FROM visible_works vw
    CROSS JOIN LATERAL unnest(COALESCE(vw.playwright_fa, '{}'::text[])) AS pw
    WHERE btrim(pw) <> ''
    GROUP BY btrim(pw)
  )
  SELECT c.p_name AS name
  FROM candidates c
  WHERE c.match_rank > 0
  ORDER BY c.match_rank DESC, CASE WHEN c.match_rank = 1 THEN c.sim_score END DESC NULLS LAST, c.p_name ASC
  LIMIT GREATEST(1, LEAST(COALESCE(limit_val, 50), 1000));
END;
$function$;

GRANT EXECUTE ON FUNCTION public.search_playwrights(text, integer) TO anon, authenticated, service_role;

-- B.10 search_translators: search_key + compact_key + pg_trgm fuzzy fallback + staged plays + cap 1000
CREATE OR REPLACE FUNCTION public.search_translators (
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
  v_is_mod          boolean;
  v_term            text;
  v_key             text;
  v_compact_key     text;
  v_pattern         text;
  v_key_pattern     text;
  v_compact_pattern text;
BEGIN
  v_is_mod := public.get_user_role() IN ('moderator'::public.user_role_enum, 'admin'::public.user_role_enum);
  v_term := COALESCE(public.normalize_farsi_text(search_term), '');
  v_key := COALESCE(public.normalize_farsi_search_key(search_term), '');
  v_compact_key := COALESCE(public.normalize_farsi_compact_key(search_term), '');
  v_pattern := '%' || public.escape_like_pattern(v_term) || '%';
  v_key_pattern := '%' || public.escape_like_pattern(v_key) || '%';
  v_compact_pattern := '%' || public.escape_like_pattern(v_compact_key) || '%';

  RETURN QUERY
  WITH candidates AS (
    SELECT
      btrim(tr) AS t_name,
      MAX(
        CASE
          WHEN v_term = '' THEN 2
          WHEN tr ILIKE v_pattern ESCAPE '\'
            OR COALESCE(public.normalize_farsi_search_key(tr), '') ILIKE v_key_pattern ESCAPE '\'
            OR (char_length(v_compact_key) >= 3 AND COALESCE(public.normalize_farsi_compact_key(tr), '') ILIKE v_compact_pattern ESCAPE '\')
            OR EXISTS (SELECT 1 FROM unnest(COALESCE(fe.translator_latin, '{}'::text[])) AS tl WHERE tl ILIKE v_pattern ESCAPE '\')
          THEN 2
          WHEN char_length(v_compact_key) >= 3 AND (
            public.similarity(COALESCE(public.normalize_farsi_compact_key(tr), ''), v_compact_key) >= 0.30
            OR public.similarity(COALESCE(public.normalize_farsi_search_key(tr), ''), v_key) >= 0.30
          )
          THEN 1
          ELSE 0
        END
      ) AS match_rank,
      MAX(
        CASE
          WHEN v_term <> '' AND char_length(v_compact_key) >= 3
          THEN public.similarity(COALESCE(public.normalize_farsi_compact_key(tr), ''), v_compact_key)
          ELSE 0::real
        END
      ) AS sim_score
    FROM public.farsi_editions fe
    CROSS JOIN LATERAL unnest(COALESCE(fe.translator_fa, '{}'::text[])) AS tr
    WHERE btrim(tr) <> ''
      AND (
        v_is_mod
        OR fe.is_verified = true
        OR (
          fe.publication_status = 'staged_unpublished'
          AND fe.submitted_by IS NOT NULL
          AND COALESCE(fe.is_auto_hidden, false) = false
        )
      )
    GROUP BY btrim(tr)
  )
  SELECT c.t_name AS name
  FROM candidates c
  WHERE c.match_rank > 0
  ORDER BY c.match_rank DESC, CASE WHEN c.match_rank = 1 THEN c.sim_score END DESC NULLS LAST, c.t_name ASC
  LIMIT GREATEST(1, LEAST(COALESCE(limit_val, 50), 1000));
END;
$function$;

GRANT EXECUTE ON FUNCTION public.search_translators(text, integer) TO anon, authenticated, service_role;

-- B.11 search_publishers: search_key + compact_key + pg_trgm fuzzy fallback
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
  v_is_mod          boolean;
  v_term            text;
  v_key             text;
  v_compact_key     text;
  v_pub_key         text;
  v_term_pattern    text;
  v_key_pattern     text;
  v_compact_pattern text;
  v_pub_key_pattern text;
BEGIN
  v_is_mod := public.get_user_role() IN ('moderator'::public.user_role_enum, 'admin'::public.user_role_enum);
  v_term := COALESCE(public.normalize_farsi_text(search_term), '');
  v_key := COALESCE(public.normalize_farsi_search_key(search_term), '');
  v_compact_key := COALESCE(public.normalize_farsi_compact_key(search_term), '');
  v_pub_key := COALESCE(public.normalize_publisher_key(search_term), '');
  v_term_pattern := '%' || public.escape_like_pattern(v_term) || '%';
  v_key_pattern := '%' || public.escape_like_pattern(v_key) || '%';
  v_compact_pattern := '%' || public.escape_like_pattern(v_compact_key) || '%';
  v_pub_key_pattern := '%' || public.escape_like_pattern(v_pub_key) || '%';

  RETURN QUERY
  WITH raw_pubs AS (
    SELECT
      btrim(fe.publisher) AS pub_raw,
      public.normalize_publisher_key(fe.publisher) AS pub_key
    FROM public.farsi_editions fe
    WHERE fe.publisher IS NOT NULL
      AND btrim(fe.publisher) <> ''
      AND public.normalize_publisher_key(fe.publisher) IS NOT NULL
      AND (v_is_mod OR fe.is_verified = true)
  ),
  grouped AS (
    SELECT
      rp.pub_key,
      (
        SELECT rp2.pub_raw
        FROM raw_pubs rp2
        WHERE rp2.pub_key = rp.pub_key
        GROUP BY rp2.pub_raw
        ORDER BY COUNT(*) DESC, rp2.pub_raw ASC
        LIMIT 1
      ) AS canonical_name,
      COUNT(*) AS ed_cnt
    FROM raw_pubs rp
    GROUP BY rp.pub_key
  ),
  matched AS (
    SELECT
      g.*,
      CASE
        WHEN v_term = '' THEN 2
        WHEN COALESCE(public.normalize_farsi_text(g.canonical_name), '') ILIKE v_term_pattern ESCAPE '\'
          OR COALESCE(public.normalize_farsi_search_key(g.canonical_name), '') ILIKE v_key_pattern ESCAPE '\'
          OR (char_length(v_compact_key) >= 3 AND COALESCE(public.normalize_farsi_compact_key(g.canonical_name), '') ILIKE v_compact_pattern ESCAPE '\')
          OR (v_pub_key <> '' AND g.pub_key ILIKE v_pub_key_pattern ESCAPE '\')
        THEN 2
        WHEN char_length(v_compact_key) >= 3 AND (
          public.similarity(COALESCE(public.normalize_farsi_compact_key(g.canonical_name), ''), v_compact_key) >= 0.30
          OR (v_pub_key <> '' AND public.similarity(g.pub_key, v_pub_key) >= 0.30)
        )
        THEN 1
        ELSE 0
      END AS match_rank
    FROM grouped g
  )
  SELECT m.canonical_name AS name
  FROM matched m
  WHERE m.match_rank > 0
  ORDER BY m.match_rank DESC, m.ed_cnt DESC, m.pub_key ASC
  LIMIT GREATEST(1, LEAST(COALESCE(limit_val, 50), 250));
END;
$function$;

GRANT EXECUTE ON FUNCTION public.search_publishers(text, integer) TO anon, authenticated, service_role;

-- B.12 search_tags: search_key + compact_key + pg_trgm fuzzy fallback
CREATE OR REPLACE FUNCTION public.search_tags (
  search_term text DEFAULT ''::text,
  limit_val integer DEFAULT 50
)
RETURNS TABLE (
  id uuid,
  label_fa text
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_term            text;
  v_key             text;
  v_compact_key     text;
  v_pattern         text;
  v_key_pattern     text;
  v_compact_pattern text;
BEGIN
  v_term := COALESCE(public.normalize_farsi_text(search_term), '');
  v_key := COALESCE(public.normalize_farsi_search_key(search_term), '');
  v_compact_key := COALESCE(public.normalize_farsi_compact_key(search_term), '');
  v_pattern := '%' || public.escape_like_pattern(v_term) || '%';
  v_key_pattern := '%' || public.escape_like_pattern(v_key) || '%';
  v_compact_pattern := '%' || public.escape_like_pattern(v_compact_key) || '%';

  RETURN QUERY
  WITH matched AS (
    SELECT
      t.id,
      t.label_fa,
      CASE
        WHEN v_term = '' THEN 2
        WHEN t.label_fa ILIKE v_pattern ESCAPE '\'
          OR COALESCE(public.normalize_farsi_search_key(t.label_fa), '') ILIKE v_key_pattern ESCAPE '\'
          OR (char_length(v_compact_key) >= 3 AND COALESCE(public.normalize_farsi_compact_key(t.label_fa), '') ILIKE v_compact_pattern ESCAPE '\')
        THEN 2
        WHEN char_length(v_compact_key) >= 3 AND (
          public.similarity(COALESCE(public.normalize_farsi_compact_key(t.label_fa), ''), v_compact_key) >= 0.30
          OR public.similarity(COALESCE(public.normalize_farsi_search_key(t.label_fa), ''), v_key) >= 0.30
        )
        THEN 1
        ELSE 0
      END AS match_rank
    FROM public.taxonomy t
    WHERE t.is_approved = true
  )
  SELECT m.id, m.label_fa
  FROM matched m
  WHERE m.match_rank > 0
  ORDER BY m.match_rank DESC, m.label_fa ASC
  LIMIT GREATEST(1, LEAST(COALESCE(limit_val, 50), 200));
END;
$function$;

GRANT EXECUTE ON FUNCTION public.search_tags(text, integer) TO anon, authenticated, service_role;
