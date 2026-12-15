-- ============================================================================
-- Migration: 20261214080000_import_hanooz_saless_kharazmi.sql
-- Staged web-verified catalog import (Batch B of top-20 drama publishers):
--   - نشر هنوز (6 plays in 1 verified collection book)
--   - نشر ثالث (7 verified plays across 7 books)
--   - انتشارات خوارزمی (18 verified plays across 8 books)
-- Strictly idempotent and non-destructive.
-- ============================================================================

DO $import_batch_b$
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
    SELECT * FROM jsonb_to_recordset($pubcatalog_b$[
      {"publisher":"نشر هنوز","book_title":"پنج نمایشنامه","is_collection":true,"isbn":"978-600-6047-07-2","year":null,"pages":null,"plays":[
        {"title_fa":"مهم نیست","playwright_fa":["دیوید آیوز"],"playwright_latin":["David Ives"],"translator_fa":["شادی جلیلیان"],"source_language":"en","original_title":"Sure Thing","title_en":"Sure Thing","written_year":1988,"written_year_calendar":"gregorian"},
        {"title_fa":"پیش‌تر از این‌ها","playwright_fa":["دیوید آیوز"],"playwright_latin":["David Ives"],"translator_fa":["شادی جلیلیان"],"source_language":"en","original_title":"Words, Words, Words","title_en":"Words, Words, Words","written_year":1987,"written_year_calendar":"gregorian"},
        {"title_fa":"دورتر از این‌جا","playwright_fa":["دیوید آیوز"],"playwright_latin":["David Ives"],"translator_fa":["شادی جلیلیان"],"source_language":"en","original_title":"The Universal Language","title_en":"The Universal Language","written_year":1993,"written_year_calendar":"gregorian"},
        {"title_fa":"فیلادلفیا","playwright_fa":["دیوید آیوز"],"playwright_latin":["David Ives"],"translator_fa":["شادی جلیلیان"],"source_language":"en","original_title":"The Philadelphia","title_en":"The Philadelphia","written_year":1992,"written_year_calendar":"gregorian"},
        {"title_fa":"هفت منو","playwright_fa":["دیوید آیوز"],"playwright_latin":["David Ives"],"translator_fa":["شادی جلیلیان"],"source_language":"en","original_title":"Seven Menus","title_en":"Seven Menus","written_year":1993,"written_year_calendar":"gregorian"},
        {"title_fa":"روایت‌هایی از مرگ تروتسکی","playwright_fa":["دیوید آیوز"],"playwright_latin":["David Ives"],"translator_fa":["شادی جلیلیان"],"source_language":"en","original_title":"Variations on the Death of Trotsky","title_en":"Variations on the Death of Trotsky","written_year":1991,"written_year_calendar":"gregorian"}
      ]},

      {"publisher":"نشر ثالث","book_title":"در انتظار گودو","is_collection":false,"isbn":"978-600-405-997-8","year":null,"pages":null,"plays":[{"title_fa":"در انتظار گودو","playwright_fa":["ساموئل بکت"],"playwright_latin":["Samuel Beckett"],"translator_fa":["سهیل سمی"],"source_language":"fr","original_title":"En attendant Godot","title_en":"Waiting for Godot","written_year":1949,"written_year_calendar":"gregorian"}]},
      {"publisher":"نشر ثالث","book_title":"هملت","is_collection":false,"isbn":"978-622-384-299-3","year":null,"pages":null,"plays":[{"title_fa":"هملت","playwright_fa":["ویلیام شکسپیر"],"playwright_latin":["William Shakespeare"],"translator_fa":["مسعود فرزاد"],"source_language":"en","original_title":"Hamlet","title_en":"Hamlet","written_year":1601,"written_year_calendar":"gregorian"}]},
      {"publisher":"نشر ثالث","book_title":"رومئو و ژولیت","is_collection":false,"isbn":"978-964-6404-33-5","year":null,"pages":null,"plays":[{"title_fa":"رومئو و ژولیت","playwright_fa":["ویلیام شکسپیر"],"playwright_latin":["William Shakespeare"],"translator_fa":["فواد نظیری"],"source_language":"en","original_title":"Romeo and Juliet","title_en":"Romeo and Juliet","written_year":1595,"written_year_calendar":"gregorian"}]},
      {"publisher":"نشر ثالث","book_title":"طوفان","is_collection":false,"isbn":"978-600-405-294-8","year":null,"pages":null,"plays":[{"title_fa":"طوفان","playwright_fa":["ویلیام شکسپیر"],"playwright_latin":["William Shakespeare"],"translator_fa":["فواد نظیری"],"source_language":"en","original_title":"The Tempest","title_en":"The Tempest","written_year":1611,"written_year_calendar":"gregorian"}]},
      {"publisher":"نشر ثالث","book_title":"تیمون آتنی","is_collection":false,"isbn":"978-964-380-878-5","year":null,"pages":null,"plays":[{"title_fa":"تیمون آتنی","playwright_fa":["ویلیام شکسپیر"],"playwright_latin":["William Shakespeare"],"translator_fa":["فواد نظیری"],"source_language":"en","original_title":"Timon of Athens","title_en":"Timon of Athens","written_year":1607,"written_year_calendar":"gregorian"}]},
      {"publisher":"نشر ثالث","book_title":"رویایی به شب نیمه تابستان","is_collection":false,"isbn":"978-600-405-787-5","year":null,"pages":null,"plays":[{"title_fa":"رویایی به شب نیمه تابستان","playwright_fa":["ویلیام شکسپیر"],"playwright_latin":["William Shakespeare"],"translator_fa":["فواد نظیری"],"source_language":"en","original_title":"A Midsummer Night's Dream","title_en":"A Midsummer Night's Dream","written_year":1595,"written_year_calendar":"gregorian"}]},
      {"publisher":"نشر ثالث","book_title":"حکایت زمستانی","is_collection":false,"isbn":null,"year":null,"pages":null,"plays":[{"title_fa":"حکایت زمستانی","playwright_fa":["ویلیام شکسپیر"],"playwright_latin":["William Shakespeare"],"translator_fa":["فواد نظیری"],"source_language":"en","original_title":"The Winter's Tale","title_en":"The Winter's Tale","written_year":1611,"written_year_calendar":"gregorian"}]},

      {"publisher":"انتشارات خوارزمی","book_title":"افسانه‌های تبای","is_collection":true,"isbn":"978-964-487-032-3","year":null,"pages":null,"plays":[
        {"title_fa":"ادیپوس شهریار","playwright_fa":["سوفوکل"],"playwright_latin":["Sophocles"],"translator_fa":["شاهرخ مسکوب"],"source_language":"el","original_title":"Οἰδίπους Τύραννος","title_en":"Oedipus Rex","written_year":-429,"written_year_calendar":"gregorian"},
        {"title_fa":"ادیپوس در کلنوس","playwright_fa":["سوفوکل"],"playwright_latin":["Sophocles"],"translator_fa":["شاهرخ مسکوب"],"source_language":"el","original_title":"Οἰδίπους ἐπὶ Κολωνῷ","title_en":"Oedipus at Colonus","written_year":-406,"written_year_calendar":"gregorian"},
        {"title_fa":"آنتیگونه","playwright_fa":["سوفوکل"],"playwright_latin":["Sophocles"],"translator_fa":["شاهرخ مسکوب"],"source_language":"el","original_title":"Ἀντιγόνη","title_en":"Antigone","written_year":-441,"written_year_calendar":"gregorian"}
      ]},
      {"publisher":"انتشارات خوارزمی","book_title":"مرید شیطان","is_collection":false,"isbn":null,"year":null,"pages":null,"plays":[{"title_fa":"مرید شیطان","playwright_fa":["جرج برنارد شاو"],"playwright_latin":["George Bernard Shaw"],"translator_fa":["حسن رضوی"],"source_language":"en","original_title":"The Devil's Disciple","title_en":"The Devil's Disciple","written_year":1897,"written_year_calendar":"gregorian"}]},
      {"publisher":"انتشارات خوارزمی","book_title":"شویک در جنگ جهانی دوم","is_collection":false,"isbn":"978-964-487-113-9","year":null,"pages":null,"plays":[{"title_fa":"شویک در جنگ جهانی دوم","playwright_fa":["برتولت برشت"],"playwright_latin":["Bertolt Brecht"],"translator_fa":["فرامرز بهزاد"],"source_language":"de","original_title":"Schweyk im Zweiten Weltkrieg","title_en":"Schweyk in the Second World War","written_year":1943,"written_year_calendar":"gregorian"}]},
      {"publisher":"انتشارات خوارزمی","book_title":"تفنگ‌های خانم کارار و رؤیاهای سیمون ماشار","is_collection":true,"isbn":"978-964-487-111-5","year":null,"pages":null,"plays":[
        {"title_fa":"تفنگ‌های خانم کارار","playwright_fa":["برتولت برشت"],"playwright_latin":["Bertolt Brecht"],"translator_fa":["فرامرز بهزاد"],"source_language":"de","original_title":"Die Gewehre der Frau Carrar","title_en":"Señora Carrar's Rifles","written_year":1937,"written_year_calendar":"gregorian"},
        {"title_fa":"رؤیاهای سیمون ماشار","playwright_fa":["برتولت برشت"],"playwright_latin":["Bertolt Brecht"],"translator_fa":["فرامرز بهزاد"],"source_language":"de","original_title":"Die Gesichte der Simone Machard","title_en":"The Visions of Simone Machard","written_year":1943,"written_year_calendar":"gregorian"}
      ]},
      {"publisher":"انتشارات خوارزمی","book_title":"در جنگل شهر، صدای طبل در شب، بعل","is_collection":true,"isbn":"978-964-487-060-6","year":null,"pages":null,"plays":[
        {"title_fa":"در جنگل شهر","playwright_fa":["برتولت برشت"],"playwright_latin":["Bertolt Brecht"],"translator_fa":["محمود حسینی‌زاد"],"source_language":"de","original_title":"Im Dickicht der Städte","title_en":"In the Jungle of Cities","written_year":1923,"written_year_calendar":"gregorian"},
        {"title_fa":"صدای طبل در شب","playwright_fa":["برتولت برشت"],"playwright_latin":["Bertolt Brecht"],"translator_fa":["محمود حسینی‌زاد"],"source_language":"de","original_title":"Trommeln in der Nacht","title_en":"Drums in the Night","written_year":1922,"written_year_calendar":"gregorian"},
        {"title_fa":"بعل","playwright_fa":["برتولت برشت"],"playwright_latin":["Bertolt Brecht"],"translator_fa":["محمود حسینی‌زاد"],"source_language":"de","original_title":"Baal","title_en":"Baal","written_year":1918,"written_year_calendar":"gregorian"}
      ]},
      {"publisher":"انتشارات خوارزمی","book_title":"استنطاق","is_collection":false,"isbn":null,"year":null,"pages":null,"plays":[{"title_fa":"استنطاق","playwright_fa":["پتر وایس"],"playwright_latin":["Peter Weiss"],"translator_fa":["فرامرز بهزاد"],"source_language":"de","original_title":"Die Ermittlung","title_en":"The Investigation","written_year":1965,"written_year_calendar":"gregorian"}]},
      {"publisher":"انتشارات خوارزمی","book_title":"قضیه رابرت اوپنهایمر","is_collection":false,"isbn":null,"year":null,"pages":null,"plays":[{"title_fa":"قضیه رابرت اوپنهایمر","playwright_fa":["هاینار کیپهارت"],"playwright_latin":["Heinar Kipphardt"],"translator_fa":["نجف دریابندری"],"source_language":"de","original_title":"In der Sache J. Robert Oppenheimer","title_en":"In the Matter of J. Robert Oppenheimer","written_year":1964,"written_year_calendar":"gregorian"}]},
      {"publisher":"انتشارات خوارزمی","book_title":"تمثیلات","is_collection":true,"isbn":null,"year":1356,"pages":null,"plays":[
        {"title_fa":"حکایت ملا ابراهیم خلیل کیمیاگر","playwright_fa":["میرزا فتحعلی آخوندزاده"],"playwright_latin":["Mirza Fatali Akhundov"],"translator_fa":["میرزا محمدجعفر قراجه‌داغی"],"source_language":"fa","original_title":null,"title_en":"The Alchemist","written_year":1850,"written_year_calendar":"gregorian"},
        {"title_fa":"حکایت موسیو ژوردان حکیم نباتات و درویش مستعلی‌شاه جادوگر","playwright_fa":["میرزا فتحعلی آخوندزاده"],"playwright_latin":["Mirza Fatali Akhundov"],"translator_fa":["میرزا محمدجعفر قراجه‌داغی"],"source_language":"fa","original_title":null,"title_en":"Monsieur Jourdan","written_year":1850,"written_year_calendar":"gregorian"},
        {"title_fa":"حکایت وزیر خان لنکران","playwright_fa":["میرزا فتحعلی آخوندزاده"],"playwright_latin":["Mirza Fatali Akhundov"],"translator_fa":["میرزا محمدجعفر قراجه‌داغی"],"source_language":"fa","original_title":null,"title_en":"The Vizier of the Khan of Lankaran","written_year":1850,"written_year_calendar":"gregorian"},
        {"title_fa":"حکایت خرس قولدورباسان","playwright_fa":["میرزا فتحعلی آخوندزاده"],"playwright_latin":["Mirza Fatali Akhundov"],"translator_fa":["میرزا محمدجعفر قراجه‌داغی"],"source_language":"fa","original_title":null,"title_en":"The Bear That Beat the Robber","written_year":1851,"written_year_calendar":"gregorian"},
        {"title_fa":"حکایت مرد خسیس","playwright_fa":["میرزا فتحعلی آخوندزاده"],"playwright_latin":["Mirza Fatali Akhundov"],"translator_fa":["میرزا محمدجعفر قراجه‌داغی"],"source_language":"fa","original_title":null,"title_en":"The Miser","written_year":1852,"written_year_calendar":"gregorian"},
        {"title_fa":"حکایت وکلای مرافعه در شهر تبریز","playwright_fa":["میرزا فتحعلی آخوندزاده"],"playwright_latin":["Mirza Fatali Akhundov"],"translator_fa":["میرزا محمدجعفر قراجه‌داغی"],"source_language":"fa","original_title":null,"title_en":"The Advocates","written_year":1855,"written_year_calendar":"gregorian"}
      ]}
    ]$pubcatalog_b$) AS r(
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
$import_batch_b$;
