-- ============================================================================
-- Migration: 20261214100000_import_soroush_qoqnoos_akhtaran_now.sql
-- Staged web-verified catalog import (Batch D of top-20 drama publishers):
--   - انتشارات سروش (16 verified plays across 7 books/collections)
--   - انتشارات ققنوس (3 verified plays across 3 books)
--   - نشر اختران (7 verified plays across 4 books/collections)
--   - فرهنگ نشر نو (4 verified plays across 4 books)
-- Strictly idempotent and non-destructive.
-- ============================================================================

DO $import_batch_d$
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
    SELECT * FROM jsonb_to_recordset($pubcatalog_d$[
      {"publisher":"انتشارات سروش","book_title":"شب دوازدهم","is_collection":false,"isbn":"978-964-12-2509-6","year":null,"pages":null,"plays":[{"title_fa":"شب دوازدهم","playwright_fa":["ویلیام شکسپیر"],"playwright_latin":["William Shakespeare"],"translator_fa":["علاءالدین پازارگادی"],"source_language":"en","original_title":"Twelfth Night","title_en":"Twelfth Night","written_year":1601,"written_year_calendar":"gregorian"}]},
      {"publisher":"انتشارات سروش","book_title":"توفان","is_collection":false,"isbn":"978-964-12-2523-2","year":null,"pages":null,"plays":[{"title_fa":"توفان","playwright_fa":["ویلیام شکسپیر"],"playwright_latin":["William Shakespeare"],"translator_fa":["علاءالدین پازارگادی"],"source_language":"en","original_title":"The Tempest","title_en":"The Tempest","written_year":1611,"written_year_calendar":"gregorian"}]},
      {"publisher":"انتشارات سروش","book_title":"داستان زمستان","is_collection":false,"isbn":"978-964-12-2524-9","year":null,"pages":null,"plays":[{"title_fa":"داستان زمستان","playwright_fa":["ویلیام شکسپیر"],"playwright_latin":["William Shakespeare"],"translator_fa":["علاءالدین پازارگادی"],"source_language":"en","original_title":"The Winter's Tale","title_en":"The Winter's Tale","written_year":1611,"written_year_calendar":"gregorian"}]},
      {"publisher":"انتشارات سروش","book_title":"ترویلوس و کرسیدا","is_collection":false,"isbn":"978-964-12-2514-0","year":null,"pages":null,"plays":[{"title_fa":"ترویلوس و کرسیدا","playwright_fa":["ویلیام شکسپیر"],"playwright_latin":["William Shakespeare"],"translator_fa":["علاءالدین پازارگادی"],"source_language":"en","original_title":"Troilus and Cressida","title_en":"Troilus and Cressida","written_year":1602,"written_year_calendar":"gregorian"}]},
      {"publisher":"انتشارات سروش","book_title":"شاه هنری ششم (قسمت دوم)","is_collection":false,"isbn":"978-964-12-2723-6","year":null,"pages":null,"plays":[{"title_fa":"شاه هنری ششم (قسمت دوم)","playwright_fa":["ویلیام شکسپیر"],"playwright_latin":["William Shakespeare"],"translator_fa":["حمیدرضا ابراهیمی"],"source_language":"en","original_title":"Henry VI, Part 2","title_en":"Henry VI, Part 2","written_year":1591,"written_year_calendar":"gregorian"}]},
      {"publisher":"انتشارات سروش","book_title":"شاه هنری ششم (قسمت سوم)","is_collection":false,"isbn":"978-964-12-2724-3","year":null,"pages":null,"plays":[{"title_fa":"شاه هنری ششم (قسمت سوم)","playwright_fa":["ویلیام شکسپیر"],"playwright_latin":["William Shakespeare"],"translator_fa":["حمیدرضا ابراهیمی"],"source_language":"en","original_title":"Henry VI, Part 3","title_en":"Henry VI, Part 3","written_year":1591,"written_year_calendar":"gregorian"}]},
      {"publisher":"انتشارات سروش","book_title":"مجموعه آثار نمایشی ویلیام شکسپیر","is_collection":true,"isbn":"978-964-12-1889-0","year":null,"pages":null,"plays":[
        {"title_fa":"هملت","playwright_fa":["ویلیام شکسپیر"],"playwright_latin":["William Shakespeare"],"translator_fa":["علاءالدین پازارگادی"],"source_language":"en","original_title":"Hamlet","title_en":"Hamlet","written_year":1601,"written_year_calendar":"gregorian"},
        {"title_fa":"مکبث","playwright_fa":["ویلیام شکسپیر"],"playwright_latin":["William Shakespeare"],"translator_fa":["علاءالدین پازارگادی"],"source_language":"en","original_title":"Macbeth","title_en":"Macbeth","written_year":1606,"written_year_calendar":"gregorian"},
        {"title_fa":"اتللو","playwright_fa":["ویلیام شکسپیر"],"playwright_latin":["William Shakespeare"],"translator_fa":["علاءالدین پازارگادی"],"source_language":"en","original_title":"Othello","title_en":"Othello","written_year":1603,"written_year_calendar":"gregorian"},
        {"title_fa":"شاه لیر","playwright_fa":["ویلیام شکسپیر"],"playwright_latin":["William Shakespeare"],"translator_fa":["علاءالدین پازارگادی"],"source_language":"en","original_title":"King Lear","title_en":"King Lear","written_year":1605,"written_year_calendar":"gregorian"},
        {"title_fa":"رومئو و ژولیت","playwright_fa":["ویلیام شکسپیر"],"playwright_latin":["William Shakespeare"],"translator_fa":["علاءالدین پازارگادی"],"source_language":"en","original_title":"Romeo and Juliet","title_en":"Romeo and Juliet","written_year":1595,"written_year_calendar":"gregorian"},
        {"title_fa":"ژولیوس سزار","playwright_fa":["ویلیام شکسپیر"],"playwright_latin":["William Shakespeare"],"translator_fa":["علاءالدین پازارگادی"],"source_language":"en","original_title":"Julius Caesar","title_en":"Julius Caesar","written_year":1599,"written_year_calendar":"gregorian"},
        {"title_fa":"تاجر ونیزی","playwright_fa":["ویلیام شکسپیر"],"playwright_latin":["William Shakespeare"],"translator_fa":["علاءالدین پازارگادی"],"source_language":"en","original_title":"The Merchant of Venice","title_en":"The Merchant of Venice","written_year":1596,"written_year_calendar":"gregorian"},
        {"title_fa":"رویای نیمه‌شب تابستان","playwright_fa":["ویلیام شکسپیر"],"playwright_latin":["William Shakespeare"],"translator_fa":["علاءالدین پازارگادی"],"source_language":"en","original_title":"A Midsummer Night's Dream","title_en":"A Midsummer Night's Dream","written_year":1595,"written_year_calendar":"gregorian"},
        {"title_fa":"ریچارد سوم","playwright_fa":["ویلیام شکسپیر"],"playwright_latin":["William Shakespeare"],"translator_fa":["علاءالدین پازارگادی"],"source_language":"en","original_title":"Richard III","title_en":"Richard III","written_year":1592,"written_year_calendar":"gregorian"},
        {"title_fa":"آنتونیوس و کلئوپاترا","playwright_fa":["ویلیام شکسپیر"],"playwright_latin":["William Shakespeare"],"translator_fa":["علاءالدین پازارگادی"],"source_language":"en","original_title":"Antony and Cleopatra","title_en":"Antony and Cleopatra","written_year":1606,"written_year_calendar":"gregorian"}
      ]},

      {"publisher":"انتشارات ققنوس","book_title":"آخربازی","is_collection":false,"isbn":"978-964-311-371-1","year":null,"pages":null,"plays":[{"title_fa":"آخربازی","playwright_fa":["ساموئل بکت"],"playwright_latin":["Samuel Beckett"],"translator_fa":["بهروز حاجی‌محمدی"],"source_language":"fr","original_title":"Fin de partie","title_en":"Endgame","written_year":1957,"written_year_calendar":"gregorian"}]},
      {"publisher":"انتشارات ققنوس","book_title":"ویتسک","is_collection":false,"isbn":"978-964-311-596-8","year":null,"pages":null,"plays":[{"title_fa":"ویتسک","playwright_fa":["گئورگ بوشنر"],"playwright_latin":["Georg Büchner"],"translator_fa":["ناصر حسینی‌مهر"],"source_language":"de","original_title":"Woyzeck","title_en":"Woyzeck","written_year":1837,"written_year_calendar":"gregorian"}]},
      {"publisher":"انتشارات ققنوس","book_title":"توراندخت","is_collection":false,"isbn":null,"year":null,"pages":null,"plays":[{"title_fa":"توراندخت","playwright_fa":["برتولت برشت"],"playwright_latin":["Bertolt Brecht"],"translator_fa":["رضا کرم‌رضایی"],"source_language":"de","original_title":"Turandot","title_en":"Turandot","written_year":1953,"written_year_calendar":"gregorian"}]},

      {"publisher":"نشر اختران","book_title":"پل","is_collection":false,"isbn":"978-964-207-099-2","year":null,"pages":null,"plays":[{"title_fa":"پل","playwright_fa":["پیام یزدانی"],"playwright_latin":["Payam Yazdani"],"translator_fa":[],"source_language":"fa","original_title":null,"title_en":null,"written_year":null,"written_year_calendar":null}]},
      {"publisher":"نشر اختران","book_title":"یه کلیک کوچولو و دو نمایشنامه دیگر","is_collection":true,"isbn":"978-964-207-105-0","year":null,"pages":null,"plays":[{"title_fa":"یه کلیک کوچولو","playwright_fa":["محمدرضا کوهستانی"],"playwright_latin":["Mohammadreza Kouhestani"],"translator_fa":[],"source_language":"fa","original_title":null,"title_en":null,"written_year":null,"written_year_calendar":null}]},
      {"publisher":"نشر اختران","book_title":"سه نمایشنامه","is_collection":true,"isbn":"978-964-207-134-0","year":null,"pages":null,"plays":[
        {"title_fa":"نویسنده مرده است","playwright_fa":["آرش عباسی"],"playwright_latin":["Arash Abbasi"],"translator_fa":[],"source_language":"fa","original_title":null,"title_en":null,"written_year":null,"written_year_calendar":null},
        {"title_fa":"سی سال بعد","playwright_fa":["آرش عباسی"],"playwright_latin":["Arash Abbasi"],"translator_fa":[],"source_language":"fa","original_title":null,"title_en":null,"written_year":null,"written_year_calendar":null},
        {"title_fa":"گاهی","playwright_fa":["آرش عباسی"],"playwright_latin":["Arash Abbasi"],"translator_fa":[],"source_language":"fa","original_title":null,"title_en":null,"written_year":null,"written_year_calendar":null}
      ]},
      {"publisher":"نشر اختران","book_title":"دو نمایشنامه","is_collection":true,"isbn":"978-964-207-142-5","year":null,"pages":null,"plays":[
        {"title_fa":"مستخدم ماشینی","playwright_fa":["هارولد پینتر"],"playwright_latin":["Harold Pinter"],"translator_fa":["غلامرضا صراف"],"source_language":"en","original_title":"The Dumb Waiter","title_en":"The Dumb Waiter","written_year":1957,"written_year_calendar":"gregorian"},
        {"title_fa":"درد خفیف","playwright_fa":["هارولد پینتر"],"playwright_latin":["Harold Pinter"],"translator_fa":["غلامرضا صراف"],"source_language":"en","original_title":"A Slight Ache","title_en":"A Slight Ache","written_year":1959,"written_year_calendar":"gregorian"}
      ]},

      {"publisher":"فرهنگ نشر نو","book_title":"دن کامیلو","is_collection":false,"isbn":"978-600-8547-64-8","year":null,"pages":null,"plays":[{"title_fa":"دن کامیلو","playwright_fa":["کوروش نریمانی"],"playwright_latin":["Kourosh Narimani"],"translator_fa":[],"source_language":"fa","original_title":null,"title_en":null,"written_year":null,"written_year_calendar":null}]},
      {"publisher":"فرهنگ نشر نو","book_title":"عصر معصومیت","is_collection":false,"isbn":"978-600-8547-72-3","year":null,"pages":null,"plays":[{"title_fa":"عصر معصومیت","playwright_fa":["محمد چرمشیر","فرهاد مهندس‌پور"],"playwright_latin":["Mohammad Charmshir","Farhad Mohandespour"],"translator_fa":[],"source_language":"fa","original_title":null,"title_en":null,"written_year":null,"written_year_calendar":null}]},
      {"publisher":"فرهنگ نشر نو","book_title":"یوزف‌کا","is_collection":false,"isbn":"978-600-8547-86-0","year":null,"pages":null,"plays":[{"title_fa":"یوزف‌کا","playwright_fa":["محمد چرمشیر","فرهاد مهندس‌پور"],"playwright_latin":["Mohammad Charmshir","Farhad Mohandespour"],"translator_fa":[],"source_language":"fa","original_title":null,"title_en":null,"written_year":null,"written_year_calendar":null}]},
      {"publisher":"فرهنگ نشر نو","book_title":"دیر راهبان","is_collection":false,"isbn":"978-600-8547-69-3","year":null,"pages":null,"plays":[{"title_fa":"دیر راهبان","playwright_fa":["محمد چرمشیر","فرهاد مهندس‌پور"],"playwright_latin":["Mohammad Charmshir","Farhad Mohandespour"],"translator_fa":[],"source_language":"fa","original_title":null,"title_en":null,"written_year":null,"written_year_calendar":null}]}
    ]$pubcatalog_d$) AS r(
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
$import_batch_d$;
