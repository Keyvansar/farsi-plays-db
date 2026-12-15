-- ============================================================================
-- Migration: 20261214090000_import_sooremehr_negah_morvarid.sql
-- Staged web-verified catalog import (Batch C of top-20 drama publishers):
--   - انتشارات سوره مهر (9 verified plays across 9 books)
--   - انتشارات نگاه (21 verified plays across 14 books/collections)
--   - انتشارات مروارید (8 verified plays across 8 books)
-- Strictly idempotent and non-destructive.
-- ============================================================================

DO $import_batch_c$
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
    SELECT * FROM jsonb_to_recordset($pubcatalog_c$[
      {"publisher":"انتشارات سوره مهر","book_title":"ابوالهول","is_collection":false,"isbn":"978-964-506-792-0","year":null,"pages":null,"plays":[{"title_fa":"ابوالهول","playwright_fa":["علی شمس"],"playwright_latin":["Ali Shams"],"translator_fa":[],"source_language":"fa","original_title":null,"title_en":null,"written_year":null,"written_year_calendar":null}]},
      {"publisher":"انتشارات سوره مهر","book_title":"بوبوک","is_collection":false,"isbn":"978-964-506-780-7","year":null,"pages":null,"plays":[{"title_fa":"بوبوک","playwright_fa":["بنفشه اعرابی"],"playwright_latin":["Banafsheh Aarabi"],"translator_fa":[],"source_language":"fa","original_title":null,"title_en":null,"written_year":null,"written_year_calendar":null}]},
      {"publisher":"انتشارات سوره مهر","book_title":"تو شبیه خودتی","is_collection":false,"isbn":"978-600-0334-71-0","year":null,"pages":null,"plays":[{"title_fa":"تو شبیه خودتی","playwright_fa":["لیلا روغنگیر قزوینی"],"playwright_latin":["Leila Roghangir Qazvini"],"translator_fa":[],"source_language":"fa","original_title":null,"title_en":null,"written_year":null,"written_year_calendar":null}]},
      {"publisher":"انتشارات سوره مهر","book_title":"من که دا نیستم","is_collection":false,"isbn":"978-600-175-918-5","year":null,"pages":null,"plays":[{"title_fa":"من که دا نیستم","playwright_fa":["مهرداد رایانی‌مخصوص"],"playwright_latin":["Mehrdad Rayani-Makhsous"],"translator_fa":[],"source_language":"fa","original_title":null,"title_en":null,"written_year":null,"written_year_calendar":null}]},
      {"publisher":"انتشارات سوره مهر","book_title":"کانال کمیل","is_collection":false,"isbn":null,"year":null,"pages":null,"plays":[{"title_fa":"کانال کمیل","playwright_fa":["سیدحسین فدایی حسین"],"playwright_latin":["Seyed Hossein Fadaei Hossein"],"translator_fa":[],"source_language":"fa","original_title":null,"title_en":null,"written_year":null,"written_year_calendar":null}]},
      {"publisher":"انتشارات سوره مهر","book_title":"سحرگاه سوم","is_collection":false,"isbn":"978-600-0317-80-5","year":null,"pages":null,"plays":[{"title_fa":"سحرگاه سوم","playwright_fa":["سیدحسین فدایی حسین"],"playwright_latin":["Seyed Hossein Fadaei Hossein"],"translator_fa":[],"source_language":"fa","original_title":null,"title_en":null,"written_year":null,"written_year_calendar":null}]},
      {"publisher":"انتشارات سوره مهر","book_title":"به خاطر مروارید","is_collection":false,"isbn":"978-600-0317-94-2","year":null,"pages":null,"plays":[{"title_fa":"به خاطر مروارید","playwright_fa":["سیدحسین فدایی حسین"],"playwright_latin":["Seyed Hossein Fadaei Hossein"],"translator_fa":[],"source_language":"fa","original_title":null,"title_en":null,"written_year":null,"written_year_calendar":null}]},
      {"publisher":"انتشارات سوره مهر","book_title":"کلیددار کعبه","is_collection":false,"isbn":null,"year":null,"pages":null,"plays":[{"title_fa":"کلیددار کعبه","playwright_fa":["سیدحسین فدایی حسین"],"playwright_latin":["Seyed Hossein Fadaei Hossein"],"translator_fa":[],"source_language":"fa","original_title":null,"title_en":null,"written_year":null,"written_year_calendar":null}]},
      {"publisher":"انتشارات سوره مهر","book_title":"مسافر دریا","is_collection":false,"isbn":null,"year":null,"pages":null,"plays":[{"title_fa":"مسافر دریا","playwright_fa":["سیدحسین فدایی حسین"],"playwright_latin":["Seyed Hossein Fadaei Hossein"],"translator_fa":[],"source_language":"fa","original_title":null,"title_en":null,"written_year":null,"written_year_calendar":null}]},

      {"publisher":"انتشارات نگاه","book_title":"پنج نمایشنامه","is_collection":true,"isbn":"978-600-376-067-7","year":null,"pages":null,"plays":[
        {"title_fa":"خانهٔ عروسک","playwright_fa":["هنریک ایبسن"],"playwright_latin":["Henrik Ibsen"],"translator_fa":["اصغر رستگار"],"source_language":"no","original_title":"Et dukkehjem","title_en":"A Doll's House","written_year":1879,"written_year_calendar":"gregorian"},
        {"title_fa":"اشباح","playwright_fa":["هنریک ایبسن"],"playwright_latin":["Henrik Ibsen"],"translator_fa":["اصغر رستگار"],"source_language":"no","original_title":"Gengangere","title_en":"Ghosts","written_year":1881,"written_year_calendar":"gregorian"},
        {"title_fa":"روسمرسهولم","playwright_fa":["هنریک ایبسن"],"playwright_latin":["Henrik Ibsen"],"translator_fa":["اصغر رستگار"],"source_language":"no","original_title":"Rosmersholm","title_en":"Rosmersholm","written_year":1886,"written_year_calendar":"gregorian"},
        {"title_fa":"هدا گابلر","playwright_fa":["هنریک ایبسن"],"playwright_latin":["Henrik Ibsen"],"translator_fa":["اصغر رستگار"],"source_language":"no","original_title":"Hedda Gabler","title_en":"Hedda Gabler","written_year":1890,"written_year_calendar":"gregorian"},
        {"title_fa":"استاد معمار","playwright_fa":["هنریک ایبسن"],"playwright_latin":["Henrik Ibsen"],"translator_fa":["اصغر رستگار"],"source_language":"no","original_title":"Bygmester Solness","title_en":"The Master Builder","written_year":1892,"written_year_calendar":"gregorian"}
      ]},
      {"publisher":"انتشارات نگاه","book_title":"چهار نمایشنامه","is_collection":true,"isbn":"978-600-376-072-1","year":null,"pages":null,"plays":[
        {"title_fa":"دشمن مردم","playwright_fa":["هنریک ایبسن"],"playwright_latin":["Henrik Ibsen"],"translator_fa":["اصغر رستگار"],"source_language":"no","original_title":"En folkefiende","title_en":"An Enemy of the People","written_year":1882,"written_year_calendar":"gregorian"},
        {"title_fa":"ستون‌های جامعه","playwright_fa":["هنریک ایبسن"],"playwright_latin":["Henrik Ibsen"],"translator_fa":["اصغر رستگار"],"source_language":"no","original_title":"Samfundets støtter","title_en":"Pillars of Society","written_year":1877,"written_year_calendar":"gregorian"},
        {"title_fa":"مرغابی وحشی","playwright_fa":["هنریک ایبسن"],"playwright_latin":["Henrik Ibsen"],"translator_fa":["اصغر رستگار"],"source_language":"no","original_title":"Vildanden","title_en":"The Wild Duck","written_year":1884,"written_year_calendar":"gregorian"},
        {"title_fa":"یان گابریل بورکمن","playwright_fa":["هنریک ایبسن"],"playwright_latin":["Henrik Ibsen"],"translator_fa":["اصغر رستگار"],"source_language":"no","original_title":"John Gabriel Borkman","title_en":"John Gabriel Borkman","written_year":1896,"written_year_calendar":"gregorian"}
      ]},
      {"publisher":"انتشارات نگاه","book_title":"هملت","is_collection":false,"isbn":"978-600-376-121-6","year":null,"pages":null,"plays":[{"title_fa":"هملت","playwright_fa":["ویلیام شکسپیر"],"playwright_latin":["William Shakespeare"],"translator_fa":["ابوالحسن تهامی"],"source_language":"en","original_title":"Hamlet","title_en":"Hamlet","written_year":1601,"written_year_calendar":"gregorian"}]},
      {"publisher":"انتشارات نگاه","book_title":"مکبث","is_collection":false,"isbn":"978-600-376-435-4","year":null,"pages":null,"plays":[{"title_fa":"مکبث","playwright_fa":["ویلیام شکسپیر"],"playwright_latin":["William Shakespeare"],"translator_fa":["ابوالحسن تهامی"],"source_language":"en","original_title":"Macbeth","title_en":"Macbeth","written_year":1606,"written_year_calendar":"gregorian"}]},
      {"publisher":"انتشارات نگاه","book_title":"شاه لیر","is_collection":false,"isbn":null,"year":null,"pages":null,"plays":[{"title_fa":"شاه لیر","playwright_fa":["ویلیام شکسپیر"],"playwright_latin":["William Shakespeare"],"translator_fa":["ابوالحسن تهامی"],"source_language":"en","original_title":"King Lear","title_en":"King Lear","written_year":1605,"written_year_calendar":"gregorian"}]},
      {"publisher":"انتشارات نگاه","book_title":"تاجر ونیزی","is_collection":false,"isbn":null,"year":null,"pages":null,"plays":[{"title_fa":"تاجر ونیزی","playwright_fa":["ویلیام شکسپیر"],"playwright_latin":["William Shakespeare"],"translator_fa":["ابوالحسن تهامی"],"source_language":"en","original_title":"The Merchant of Venice","title_en":"The Merchant of Venice","written_year":1596,"written_year_calendar":"gregorian"}]},
      {"publisher":"انتشارات نگاه","book_title":"رومئو و ژولیت","is_collection":false,"isbn":null,"year":null,"pages":null,"plays":[{"title_fa":"رومئو و ژولیت","playwright_fa":["ویلیام شکسپیر"],"playwright_latin":["William Shakespeare"],"translator_fa":["ابوالحسن تهامی"],"source_language":"en","original_title":"Romeo and Juliet","title_en":"Romeo and Juliet","written_year":1595,"written_year_calendar":"gregorian"}]},
      {"publisher":"انتشارات نگاه","book_title":"جولیوس قیصر","is_collection":false,"isbn":null,"year":null,"pages":null,"plays":[{"title_fa":"جولیوس قیصر","playwright_fa":["ویلیام شکسپیر"],"playwright_latin":["William Shakespeare"],"translator_fa":["ابوالحسن تهامی"],"source_language":"en","original_title":"Julius Caesar","title_en":"Julius Caesar","written_year":1599,"written_year_calendar":"gregorian"}]},
      {"publisher":"انتشارات نگاه","book_title":"هنری پنجم","is_collection":false,"isbn":null,"year":null,"pages":null,"plays":[{"title_fa":"هنری پنجم","playwright_fa":["ویلیام شکسپیر"],"playwright_latin":["William Shakespeare"],"translator_fa":["ابوالحسن تهامی"],"source_language":"en","original_title":"Henry V","title_en":"Henry V","written_year":1599,"written_year_calendar":"gregorian"}]},
      {"publisher":"انتشارات نگاه","book_title":"چوب‌به‌دست‌های ورزیل","is_collection":false,"isbn":null,"year":null,"pages":null,"plays":[{"title_fa":"چوب‌به‌دست‌های ورزیل","playwright_fa":["غلامحسین ساعدی"],"playwright_latin":["Gholam-Hossein Sa'edi"],"translator_fa":[],"source_language":"fa","original_title":null,"title_en":"The Club-Wielders of Varazil","written_year":null,"written_year_calendar":null}]},
      {"publisher":"انتشارات نگاه","book_title":"آی باکلاه آی بی‌کلاه","is_collection":false,"isbn":null,"year":null,"pages":null,"plays":[{"title_fa":"آی باکلاه آی بی‌کلاه","playwright_fa":["غلامحسین ساعدی"],"playwright_latin":["Gholam-Hossein Sa'edi"],"translator_fa":[],"source_language":"fa","original_title":null,"title_en":"O Fool! O Fooled!","written_year":null,"written_year_calendar":null}]},
      {"publisher":"انتشارات نگاه","book_title":"جانشین","is_collection":false,"isbn":null,"year":null,"pages":null,"plays":[{"title_fa":"جانشین","playwright_fa":["غلامحسین ساعدی"],"playwright_latin":["Gholam-Hossein Sa'edi"],"translator_fa":[],"source_language":"fa","original_title":null,"title_en":null,"written_year":null,"written_year_calendar":null}]},
      {"publisher":"انتشارات نگاه","book_title":"مار در معبد","is_collection":false,"isbn":null,"year":null,"pages":null,"plays":[{"title_fa":"مار در معبد","playwright_fa":["غلامحسین ساعدی"],"playwright_latin":["Gholam-Hossein Sa'edi"],"translator_fa":[],"source_language":"fa","original_title":null,"title_en":null,"written_year":null,"written_year_calendar":null}]},
      {"publisher":"انتشارات نگاه","book_title":"وای بر مغلوب","is_collection":false,"isbn":null,"year":null,"pages":null,"plays":[{"title_fa":"وای بر مغلوب","playwright_fa":["غلامحسین ساعدی"],"playwright_latin":["Gholam-Hossein Sa'edi"],"translator_fa":[],"source_language":"fa","original_title":null,"title_en":null,"written_year":null,"written_year_calendar":null}]},

      {"publisher":"انتشارات مروارید","book_title":"مبشران و یک نمایشنامهٔ دیگر","is_collection":true,"isbn":"978-964-191-537-9","year":null,"pages":null,"plays":[{"title_fa":"مبشران","playwright_fa":["اسلاوومیر مروژک"],"playwright_latin":["Sławomir Mrożek"],"translator_fa":["غلامرضا صراف"],"source_language":"pl","original_title":"Ambasador","title_en":"The Ambassador","written_year":1981,"written_year_calendar":"gregorian"}]},
      {"publisher":"انتشارات مروارید","book_title":"چه کسی از ویرجینیا وولف می‌ترسد؟","is_collection":false,"isbn":null,"year":null,"pages":null,"plays":[{"title_fa":"چه کسی از ویرجینیا وولف می‌ترسد؟","playwright_fa":["ادوارد آلبی"],"playwright_latin":["Edward Albee"],"translator_fa":["سیامک گلشیری"],"source_language":"en","original_title":"Who's Afraid of Virginia Woolf?","title_en":"Who's Afraid of Virginia Woolf?","written_year":1962,"written_year_calendar":"gregorian"}]},
      {"publisher":"انتشارات مروارید","book_title":"ارباب پونتیلا و برده‌اش ماتی","is_collection":false,"isbn":"978-964-191-617-8","year":null,"pages":null,"plays":[{"title_fa":"ارباب پونتیلا و برده‌اش ماتی","playwright_fa":["برتولت برشت"],"playwright_latin":["Bertolt Brecht"],"translator_fa":["شریف لنکرانی"],"source_language":"de","original_title":"Herr Puntila und sein Knecht Matti","title_en":"Mr Puntila and His Man Matti","written_year":1940,"written_year_calendar":"gregorian"}]},
      {"publisher":"انتشارات مروارید","book_title":"ماچیسمو","is_collection":false,"isbn":null,"year":null,"pages":null,"plays":[{"title_fa":"ماچیسمو","playwright_fa":["محمد یعقوبی"],"playwright_latin":["Mohammad Yaghoubi"],"translator_fa":[],"source_language":"fa","original_title":null,"title_en":null,"written_year":null,"written_year_calendar":null}]},
      {"publisher":"انتشارات مروارید","book_title":"ورشو","is_collection":false,"isbn":"978-964-191-979-7","year":null,"pages":null,"plays":[{"title_fa":"ورشو","playwright_fa":["علی حاتمی‌نژاد"],"playwright_latin":["Ali Hataminejad"],"translator_fa":[],"source_language":"fa","original_title":null,"title_en":null,"written_year":null,"written_year_calendar":null}]},
      {"publisher":"انتشارات مروارید","book_title":"شیرهای خان‌بابا سلطنه","is_collection":false,"isbn":"978-964-191-293-4","year":null,"pages":null,"plays":[{"title_fa":"شیرهای خان‌بابا سلطنه","playwright_fa":["افشین هاشمی"],"playwright_latin":["Afshin Hashemi"],"translator_fa":[],"source_language":"fa","original_title":null,"title_en":null,"written_year":null,"written_year_calendar":null}]},
      {"publisher":"انتشارات مروارید","book_title":"نهنگ تنها","is_collection":false,"isbn":"978-964-191-809-7","year":null,"pages":null,"plays":[{"title_fa":"نهنگ تنها","playwright_fa":["مهدی میرباقری"],"playwright_latin":["Mehdi Mirbagheri"],"translator_fa":[],"source_language":"fa","original_title":null,"title_en":null,"written_year":null,"written_year_calendar":null}]},
      {"publisher":"انتشارات مروارید","book_title":"بازی و شکار","is_collection":false,"isbn":"978-964-191-335-1","year":null,"pages":null,"plays":[{"title_fa":"بازی و شکار","playwright_fa":["اصغر نوری"],"playwright_latin":["Asghar Nouri"],"translator_fa":[],"source_language":"fa","original_title":null,"title_en":null,"written_year":null,"written_year_calendar":null}]}
    ]$pubcatalog_c$) AS r(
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
$import_batch_c$;
