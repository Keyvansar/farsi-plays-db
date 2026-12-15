-- ============================================================================
-- Migration: 20261214070000_import_afraz_namayesh_markaz.sql
-- Staged web-verified catalog import (Batch A of top-20 drama publishers):
--   - انتشارات افراز (29 verified plays across 24 books)
--   - انتشارات نمایش (13 verified plays across 11 books)
--   - نشر مرکز (6 verified plays across 6 books — all ISBN-verified)
-- Idempotent: skips existing editions by (publisher key, title_fa key, translators),
-- reuses existing works & books, and inserts verified records cleanly.
-- ============================================================================

DO $import_batch_a$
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
    SELECT * FROM jsonb_to_recordset($pubcatalog_a$[
      {"publisher":"انتشارات افراز","book_title":"یرما","is_collection":false,"isbn":"978-964-243-975-1","year":null,"pages":null,"plays":[{"title_fa":"یرما","playwright_fa":["فدریکو گارسیا لورکا"],"playwright_latin":["Federico García Lorca"],"translator_fa":["یدالله رویایی"],"source_language":"es","original_title":"Yerma","title_en":"Yerma","written_year":1934,"written_year_calendar":"gregorian"}]},
      {"publisher":"انتشارات افراز","book_title":"مرد بالشی","is_collection":false,"isbn":null,"year":null,"pages":null,"plays":[{"title_fa":"مرد بالشی","playwright_fa":["مارتین مک‌دونا"],"playwright_latin":["Martin McDonagh"],"translator_fa":["زهرا جواهری"],"source_language":"en","original_title":"The Pillowman","title_en":"The Pillowman","written_year":2003,"written_year_calendar":"gregorian"}]},
      {"publisher":"انتشارات افراز","book_title":"ستوان آینیشمور","is_collection":false,"isbn":"978-964-243-847-1","year":null,"pages":null,"plays":[{"title_fa":"ستوان آینیشمور","playwright_fa":["مارتین مک‌دونا"],"playwright_latin":["Martin McDonagh"],"translator_fa":["زهرا جواهری"],"source_language":"en","original_title":"The Lieutenant of Inishmore","title_en":"The Lieutenant of Inishmore","written_year":2001,"written_year_calendar":"gregorian"}]},
      {"publisher":"انتشارات افراز","book_title":"غرب غم‌زده","is_collection":false,"isbn":null,"year":null,"pages":null,"plays":[{"title_fa":"غرب غم‌زده","playwright_fa":["مارتین مک‌دونا"],"playwright_latin":["Martin McDonagh"],"translator_fa":["مهرداد بهراد"],"source_language":"en","original_title":"The Lonesome West","title_en":"The Lonesome West","written_year":1997,"written_year_calendar":"gregorian"}]},
      {"publisher":"انتشارات افراز","book_title":"جشن تولد","is_collection":false,"isbn":"978-964-7640-97-8","year":null,"pages":null,"plays":[{"title_fa":"جشن تولد","playwright_fa":["هارولد پینتر"],"playwright_latin":["Harold Pinter"],"translator_fa":["شعله آذر"],"source_language":"en","original_title":"The Birthday Party","title_en":"The Birthday Party","written_year":1957,"written_year_calendar":"gregorian"}]},
      {"publisher":"انتشارات افراز","book_title":"کوتوله‌ها و دو نمایشنامهٔ دیگر","is_collection":true,"isbn":"978-964-243-767-2","year":null,"pages":null,"plays":[
        {"title_fa":"کوتوله‌ها","playwright_fa":["هارولد پینتر"],"playwright_latin":["Harold Pinter"],"translator_fa":["بهاره شفیعی سروستانی"],"source_language":"en","original_title":"The Dwarfs","title_en":"The Dwarfs","written_year":1960,"written_year_calendar":"gregorian"},
        {"title_fa":"درد مختصر","playwright_fa":["هارولد پینتر"],"playwright_latin":["Harold Pinter"],"translator_fa":["بهاره شفیعی سروستانی"],"source_language":"en","original_title":"A Slight Ache","title_en":"A Slight Ache","written_year":1959,"written_year_calendar":"gregorian"},
        {"title_fa":"آخرین روزنامهٔ فروخته‌شده","playwright_fa":["هارولد پینتر"],"playwright_latin":["Harold Pinter"],"translator_fa":["بهاره شفیعی سروستانی"],"source_language":"en","original_title":"The Last to Go","title_en":"The Last to Go","written_year":1959,"written_year_calendar":"gregorian"}
      ]},
      {"publisher":"انتشارات افراز","book_title":"باغ آلبالو","is_collection":false,"isbn":"978-600-326-059-7","year":null,"pages":null,"plays":[{"title_fa":"باغ آلبالو","playwright_fa":["دیوید ممت"],"playwright_latin":["David Mamet"],"translator_fa":["غلامحسین دولت‌آبادی","انسیه رحمتی"],"source_language":"en","original_title":"The Cherry Orchard","title_en":"The Cherry Orchard","written_year":1987,"written_year_calendar":"gregorian"}]},
      {"publisher":"انتشارات افراز","book_title":"باغ‌وحش شیشه‌ای","is_collection":false,"isbn":null,"year":null,"pages":null,"plays":[{"title_fa":"باغ‌وحش شیشه‌ای","playwright_fa":["تنسی ویلیامز"],"playwright_latin":["Tennessee Williams"],"translator_fa":["منوچهر خاکسار هرسینی","الهام مختاری"],"source_language":"en","original_title":"The Glass Menagerie","title_en":"The Glass Menagerie","written_year":1944,"written_year_calendar":"gregorian"}]},
      {"publisher":"انتشارات افراز","book_title":"پدر","is_collection":false,"isbn":"978-964-243-741-2","year":null,"pages":null,"plays":[{"title_fa":"پدر","playwright_fa":["آوگوست استریندبرگ"],"playwright_latin":["August Strindberg"],"translator_fa":["جواد عاطفه"],"source_language":"sv","original_title":"Fadren","title_en":"The Father","written_year":1887,"written_year_calendar":"gregorian"}]},
      {"publisher":"انتشارات افراز","book_title":"نمایش یک رویا","is_collection":false,"isbn":null,"year":null,"pages":null,"plays":[{"title_fa":"نمایش یک رویا","playwright_fa":["آوگوست استریندبرگ"],"playwright_latin":["August Strindberg"],"translator_fa":["جواد عاطفه"],"source_language":"sv","original_title":"Ett drömspel","title_en":"A Dream Play","written_year":1901,"written_year_calendar":"gregorian"}]},
      {"publisher":"انتشارات افراز","book_title":"پلیکان","is_collection":false,"isbn":null,"year":null,"pages":null,"plays":[{"title_fa":"پلیکان","playwright_fa":["آوگوست استریندبرگ"],"playwright_latin":["August Strindberg"],"translator_fa":["جواد عاطفه"],"source_language":"sv","original_title":"Pelikanen","title_en":"The Pelican","written_year":1907,"written_year_calendar":"gregorian"}]},
      {"publisher":"انتشارات افراز","book_title":"چشم‌اندازی از پل و گذر از آزمون","is_collection":true,"isbn":"978-964-283-787-8","year":null,"pages":null,"plays":[
        {"title_fa":"چشم‌اندازی از پل","playwright_fa":["آرتور میلر"],"playwright_latin":["Arthur Miller"],"translator_fa":["منیژه محامدی"],"source_language":"en","original_title":"A View from the Bridge","title_en":"A View from the Bridge","written_year":1955,"written_year_calendar":"gregorian"},
        {"title_fa":"گذر از آزمون","playwright_fa":["آرتور میلر"],"playwright_latin":["Arthur Miller"],"translator_fa":["منیژه محامدی"],"source_language":"en","original_title":"The Crucible","title_en":"The Crucible","written_year":1953,"written_year_calendar":"gregorian"}
      ]},
      {"publisher":"انتشارات افراز","book_title":"پس از سقوط و حادثه در ویشی","is_collection":true,"isbn":"978-964-283-789-2","year":null,"pages":null,"plays":[
        {"title_fa":"پس از سقوط","playwright_fa":["آرتور میلر"],"playwright_latin":["Arthur Miller"],"translator_fa":["منیژه محامدی","مریم غیورزاده"],"source_language":"en","original_title":"After the Fall","title_en":"After the Fall","written_year":1964,"written_year_calendar":"gregorian"},
        {"title_fa":"حادثه در ویشی","playwright_fa":["آرتور میلر"],"playwright_latin":["Arthur Miller"],"translator_fa":["منیژه محامدی","مریم غیورزاده"],"source_language":"en","original_title":"Incident at Vichy","title_en":"Incident at Vichy","written_year":1964,"written_year_calendar":"gregorian"}
      ]},
      {"publisher":"انتشارات افراز","book_title":"در لوناسا","is_collection":false,"isbn":null,"year":null,"pages":null,"plays":[{"title_fa":"در لوناسا","playwright_fa":["برایان فریل"],"playwright_latin":["Brian Friel"],"translator_fa":["سحر خلیلی"],"source_language":"en","original_title":"Dancing at Lughnasa","title_en":"Dancing at Lughnasa","written_year":1990,"written_year_calendar":"gregorian"}]},
      {"publisher":"انتشارات افراز","book_title":"همسایهٔ آقا","is_collection":false,"isbn":"978-600-5218-93-0","year":null,"pages":null,"plays":[{"title_fa":"همسایهٔ آقا","playwright_fa":["حسین کیانی"],"playwright_latin":["Hossein Kiani"],"translator_fa":[],"source_language":"fa","original_title":null,"title_en":null,"written_year":null,"written_year_calendar":null}]},
      {"publisher":"انتشارات افراز","book_title":"پنهان‌خانهٔ پنج‌در و واقعه در مجلس سودابه‌خوانی","is_collection":true,"isbn":"978-600-5218-95-4","year":null,"pages":null,"plays":[
        {"title_fa":"پنهان‌خانهٔ پنج‌در","playwright_fa":["حسین کیانی"],"playwright_latin":["Hossein Kiani"],"translator_fa":[],"source_language":"fa","original_title":null,"title_en":null,"written_year":null,"written_year_calendar":null},
        {"title_fa":"واقعه در مجلس سودابه‌خوانی","playwright_fa":["حسین کیانی"],"playwright_latin":["Hossein Kiani"],"translator_fa":[],"source_language":"fa","original_title":null,"title_en":null,"written_year":null,"written_year_calendar":null}
      ]},
      {"publisher":"انتشارات افراز","book_title":"هیولاخوانی","is_collection":false,"isbn":"978-600-326-031-3","year":null,"pages":null,"plays":[{"title_fa":"هیولاخوانی","playwright_fa":["نغمه ثمینی"],"playwright_latin":["Naghmeh Samini"],"translator_fa":[],"source_language":"fa","original_title":null,"title_en":null,"written_year":null,"written_year_calendar":null}]},
      {"publisher":"انتشارات افراز","book_title":"نگاه‌مان می‌کنند","is_collection":false,"isbn":"978-600-326-014-6","year":null,"pages":null,"plays":[{"title_fa":"نگاه‌مان می‌کنند","playwright_fa":["نغمه ثمینی"],"playwright_latin":["Naghmeh Samini"],"translator_fa":[],"source_language":"fa","original_title":null,"title_en":null,"written_year":null,"written_year_calendar":null}]},
      {"publisher":"انتشارات افراز","book_title":"متولد هزار و سیصد و شصت و یک","is_collection":false,"isbn":"978-964-243-489-3","year":null,"pages":null,"plays":[{"title_fa":"متولد هزار و سیصد و شصت و یک","playwright_fa":["نغمه ثمینی"],"playwright_latin":["Naghmeh Samini"],"translator_fa":[],"source_language":"fa","original_title":null,"title_en":null,"written_year":null,"written_year_calendar":null}]},
      {"publisher":"انتشارات افراز","book_title":"ماه در آب","is_collection":false,"isbn":"978-964-243-615-6","year":null,"pages":null,"plays":[{"title_fa":"ماه در آب","playwright_fa":["محمد یعقوبی"],"playwright_latin":["Mohammad Yaghoubi"],"translator_fa":[],"source_language":"fa","original_title":null,"title_en":null,"written_year":null,"written_year_calendar":null}]},
      {"publisher":"انتشارات افراز","book_title":"رقص کاغذپاره‌ها","is_collection":false,"isbn":"978-964-243-632-3","year":null,"pages":null,"plays":[{"title_fa":"رقص کاغذپاره‌ها","playwright_fa":["محمد یعقوبی"],"playwright_latin":["Mohammad Yaghoubi"],"translator_fa":[],"source_language":"fa","original_title":null,"title_en":null,"written_year":null,"written_year_calendar":null}]},
      {"publisher":"انتشارات افراز","book_title":"تنها یک","is_collection":false,"isbn":"978-964-243-235-6","year":null,"pages":null,"plays":[{"title_fa":"تنها یک","playwright_fa":["محمد یعقوبی"],"playwright_latin":["Mohammad Yaghoubi"],"translator_fa":[],"source_language":"fa","original_title":null,"title_en":null,"written_year":null,"written_year_calendar":null}]},
      {"publisher":"انتشارات افراز","book_title":"توهم سرخ","is_collection":false,"isbn":"978-964-243-728-3","year":null,"pages":null,"plays":[{"title_fa":"توهم سرخ","playwright_fa":["سلما رفیعی"],"playwright_latin":["Salma Rafiei"],"translator_fa":[],"source_language":"fa","original_title":null,"title_en":null,"written_year":null,"written_year_calendar":null}]},
      {"publisher":"انتشارات افراز","book_title":"شب شولای عبدالرحمن","is_collection":false,"isbn":"978-600-326-711-4","year":null,"pages":null,"plays":[{"title_fa":"شب شولای عبدالرحمن","playwright_fa":["ایرج صغیری"],"playwright_latin":["Iraj Saghiri"],"translator_fa":[],"source_language":"fa","original_title":null,"title_en":null,"written_year":null,"written_year_calendar":null}]},

      {"publisher":"انتشارات نمایش","book_title":"پروین","is_collection":false,"isbn":null,"year":null,"pages":null,"plays":[{"title_fa":"پروین","playwright_fa":["حسین کیانی"],"playwright_latin":["Hossein Kiani"],"translator_fa":[],"source_language":"fa","original_title":null,"title_en":null,"written_year":null,"written_year_calendar":null}]},
      {"publisher":"انتشارات نمایش","book_title":"بابا آدم","is_collection":false,"isbn":null,"year":null,"pages":null,"plays":[{"title_fa":"بابا آدم","playwright_fa":["لیلی عاج"],"playwright_latin":["Leili Aaj"],"translator_fa":[],"source_language":"fa","original_title":null,"title_en":null,"written_year":null,"written_year_calendar":null}]},
      {"publisher":"انتشارات نمایش","book_title":"این روبان سیاه که به قاب دنیاست","is_collection":false,"isbn":null,"year":null,"pages":null,"plays":[{"title_fa":"این روبان سیاه که به قاب دنیاست","playwright_fa":["سیدمحمد مساوات"],"playwright_latin":["Seyed Mohammad Mosavat"],"translator_fa":[],"source_language":"fa","original_title":null,"title_en":null,"written_year":null,"written_year_calendar":null}]},
      {"publisher":"انتشارات نمایش","book_title":"قتل آقای کاف و تردید","is_collection":true,"isbn":null,"year":null,"pages":null,"plays":[
        {"title_fa":"قتل آقای کاف","playwright_fa":["جمشید خانیان"],"playwright_latin":["Jamshid Khanian"],"translator_fa":[],"source_language":"fa","original_title":null,"title_en":null,"written_year":null,"written_year_calendar":null},
        {"title_fa":"تردید","playwright_fa":["جمشید خانیان"],"playwright_latin":["Jamshid Khanian"],"translator_fa":[],"source_language":"fa","original_title":null,"title_en":null,"written_year":null,"written_year_calendar":null}
      ]},
      {"publisher":"انتشارات نمایش","book_title":"دل آتش است","is_collection":false,"isbn":null,"year":null,"pages":null,"plays":[{"title_fa":"دل آتش است","playwright_fa":["چیستا یثربی"],"playwright_latin":["Chista Yasrebi"],"translator_fa":[],"source_language":"fa","original_title":null,"title_en":null,"written_year":null,"written_year_calendar":null}]},
      {"publisher":"انتشارات نمایش","book_title":"زندگی شاید...! و عاشقانه تا هشت بشمار","is_collection":true,"isbn":null,"year":null,"pages":null,"plays":[
        {"title_fa":"زندگی شاید...!","playwright_fa":["چیستا یثربی"],"playwright_latin":["Chista Yasrebi"],"translator_fa":[],"source_language":"fa","original_title":null,"title_en":null,"written_year":null,"written_year_calendar":null},
        {"title_fa":"عاشقانه تا هشت بشمار","playwright_fa":["چیستا یثربی"],"playwright_latin":["Chista Yasrebi"],"translator_fa":[],"source_language":"fa","original_title":null,"title_en":null,"written_year":null,"written_year_calendar":null}
      ]},
      {"publisher":"انتشارات نمایش","book_title":"ماری میان موهای مریم","is_collection":false,"isbn":null,"year":null,"pages":null,"plays":[{"title_fa":"ماری میان موهای مریم","playwright_fa":["هادی حوری"],"playwright_latin":["Hadi Houri"],"translator_fa":[],"source_language":"fa","original_title":null,"title_en":null,"written_year":null,"written_year_calendar":null}]},
      {"publisher":"انتشارات نمایش","book_title":"پوستین وارونه","is_collection":false,"isbn":null,"year":null,"pages":null,"plays":[{"title_fa":"پوستین وارونه","playwright_fa":["داوود فتحعلی‌بیگی"],"playwright_latin":["Davood Fathalibeigi"],"translator_fa":[],"source_language":"fa","original_title":null,"title_en":null,"written_year":null,"written_year_calendar":null}]},
      {"publisher":"انتشارات نمایش","book_title":"قربانی همیشه","is_collection":false,"isbn":null,"year":null,"pages":null,"plays":[{"title_fa":"قربانی همیشه","playwright_fa":["نصرالله قادری"],"playwright_latin":["Nasrollah Ghaderi"],"translator_fa":[],"source_language":"fa","original_title":null,"title_en":null,"written_year":null,"written_year_calendar":null}]},
      {"publisher":"انتشارات نمایش","book_title":"سبز-سهراب-سرخ","is_collection":false,"isbn":null,"year":1381,"pages":null,"plays":[{"title_fa":"سبز-سهراب-سرخ","playwright_fa":["محمدباقر نباتی‌مقدم"],"playwright_latin":["Mohammad Bagher Nabati-Moghaddam"],"translator_fa":[],"source_language":"fa","original_title":null,"title_en":null,"written_year":null,"written_year_calendar":null}]},
      {"publisher":"انتشارات نمایش","book_title":"پاییز","is_collection":false,"isbn":null,"year":1381,"pages":null,"plays":[{"title_fa":"پاییز","playwright_fa":["نادر برهانی‌مقدم"],"playwright_latin":["Nader Borhani-Moghaddam"],"translator_fa":[],"source_language":"fa","original_title":null,"title_en":null,"written_year":null,"written_year_calendar":null}]},

      {"publisher":"نشر مرکز","book_title":"ساحره سوزان","is_collection":false,"isbn":"978-964-213-395-6","year":null,"pages":null,"plays":[{"title_fa":"ساحره سوزان","playwright_fa":["آرتور میلر"],"playwright_latin":["Arthur Miller"],"translator_fa":["فریدون فاطمی"],"source_language":"en","original_title":"The Crucible","title_en":"The Crucible","written_year":1953,"written_year_calendar":"gregorian"}]},
      {"publisher":"نشر مرکز","book_title":"پسر بزرگ","is_collection":false,"isbn":"978-964-213-072-6","year":null,"pages":null,"plays":[{"title_fa":"پسر بزرگ","playwright_fa":["الکساندر وامپیلوف"],"playwright_latin":["Alexander Vampilov"],"translator_fa":["مژگان صمدی"],"source_language":"ru","original_title":"Старший сын","title_en":"The Elder Son","written_year":1967,"written_year_calendar":"gregorian"}]},
      {"publisher":"نشر مرکز","book_title":"قضیه متران‌پاژ","is_collection":false,"isbn":"978-964-213-071-9","year":null,"pages":null,"plays":[{"title_fa":"قضیه متران‌پاژ","playwright_fa":["الکساندر وامپیلوف"],"playwright_latin":["Alexander Vampilov"],"translator_fa":["مژگان صمدی"],"source_language":"ru","original_title":"История с метранпажем","title_en":"Provincial Anecdotes","written_year":1971,"written_year_calendar":"gregorian"}]},
      {"publisher":"نشر مرکز","book_title":"خداحافظی در ژوئن","is_collection":false,"isbn":"978-964-213-073-3","year":null,"pages":null,"plays":[{"title_fa":"خداحافظی در ژوئن","playwright_fa":["الکساندر وامپیلوف"],"playwright_latin":["Alexander Vampilov"],"translator_fa":["مژگان صمدی"],"source_language":"ru","original_title":"Прощание в июне","title_en":"Farewell in June","written_year":1966,"written_year_calendar":"gregorian"}]},
      {"publisher":"نشر مرکز","book_title":"شکار مرغابی","is_collection":false,"isbn":"978-964-213-074-0","year":null,"pages":null,"plays":[{"title_fa":"شکار مرغابی","playwright_fa":["الکساندر وامپیلوف"],"playwright_latin":["Alexander Vampilov"],"translator_fa":["مژگان صمدی"],"source_language":"ru","original_title":"Утиная охота","title_en":"Duck Hunting","written_year":1967,"written_year_calendar":"gregorian"}]},
      {"publisher":"نشر مرکز","book_title":"والنتینا","is_collection":false,"isbn":"978-964-213-075-7","year":null,"pages":null,"plays":[{"title_fa":"والنتینا","playwright_fa":["الکساندر وامپیلوف"],"playwright_latin":["Alexander Vampilov"],"translator_fa":["مژگان صمدی"],"source_language":"ru","original_title":"Прошлым летом в Чулимске","title_en":"Last Summer in Chulimsk","written_year":1972,"written_year_calendar":"gregorian"}]}
    ]$pubcatalog_a$) AS r(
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

        IF v_work_id IS NULL AND v_play.source_language = 'fa' THEN
          SELECT w.id INTO v_work_id
          FROM public.farsi_editions fe
          JOIN public.works w ON w.id = fe.work_id
          WHERE w.playwright_fa = v_authors
            AND public.normalize_farsi_search_key(fe.title_fa) = public.normalize_farsi_search_key(v_play.title_fa)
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
$import_batch_a$;
