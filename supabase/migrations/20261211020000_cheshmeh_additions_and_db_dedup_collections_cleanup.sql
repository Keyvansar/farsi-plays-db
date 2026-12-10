-- Migration: Add verified remaining Nashr-e Cheshmeh plays, enrich official chshmh.com metadata,
-- merge duplicate editions & split works, fix misclassified collections, and strip series prefixes.

DO $cleanup$
DECLARE
  v_rec record;
  v_play record;
  v_work_id uuid;
  v_book_id uuid;
  v_edition_id uuid;
  v_keep_ed uuid;
  v_drop_ed uuid;
  v_drop_book uuid;
  v_drop_work uuid;
  v_authors text[];
  v_latin text[];
  v_translators text[];
BEGIN
  -- =========================================================================
  -- PART 1: Enrich 9 existing Nashr-e Cheshmeh editions with official chshmh.com ISBN/year/URL
  -- =========================================================================
  FOR v_rec IN
    SELECT * FROM jsonb_to_recordset($chclean$[{"title":"بک تو بلک","isbn":"978-622-01-1317-1","year":1405,"pages":76,"url":"https://chshmh.com/nashrecheshmehpub/book/15174/بک-تو-بلک"},{"title":"در انتظار گودو","isbn":"978-622-01-1144-3","year":1405,"pages":159,"url":"https://chshmh.com/nashrecheshmehpub/book/10211/در-انتظار-گودو"},{"title":"هملت","isbn":"978-622-01-1081-1","year":1405,"pages":206,"url":"https://chshmh.com/nashrecheshmehpub/book/7731/هملت"},{"title":"اتلو","isbn":"978-622-01-1294-5","year":1404,"pages":156,"url":"https://chshmh.com/nashrecheshmehpub/book/7720/اتلو"},{"title":"دست آخر","isbn":"978-600-22-9798-3","year":1403,"pages":259,"url":"https://chshmh.com/nashrecheshmehpub/book/18435/دست-آخر"},{"title":"حکم در برابر حکم","isbn":"978-600-22-9514-9","year":1402,"pages":147,"url":"https://chshmh.com/nashrecheshmehpub/book/7756/حکم-در-برابر-حکم"},{"title":"روزهای خوش","isbn":"978-622-01-1231-0","year":1403,"pages":82,"url":"https://chshmh.com/nashrecheshmehpub/book/6766/روزهای-خوش"},{"title":"زندگی و مرگ شاه یوحنا","isbn":"978-600-22-9778-5","year":1403,"pages":155,"url":"https://chshmh.com/nashrecheshmehpub/book/7788/زندگی-و-مرگ-شاه-یوحنا"},{"title":"کمدی خطاها","isbn":"978-622-01-1122-1","year":1403,"pages":111,"url":"https://chshmh.com/nashrecheshmehpub/book/7870/کمدی-خطاها"}]$chclean$::jsonb) AS x(
      title text, isbn text, year integer, pages integer, url text
    )
  LOOP
    SELECT fe.id, fe.book_id INTO v_edition_id, v_book_id
    FROM public.farsi_editions fe
    WHERE fe.publisher = 'نشر چشمه'
      AND public.normalize_farsi_search_key(fe.title_fa) = public.normalize_farsi_search_key(v_rec.title)
    LIMIT 1;

    IF v_edition_id IS NOT NULL THEN
      UPDATE public.farsi_editions SET
        isbn = COALESCE(isbn, v_rec.isbn),
        publication_year_solar = COALESCE(publication_year_solar, v_rec.year),
        page_count = COALESCE(page_count, v_rec.pages)
      WHERE id = v_edition_id;

      IF v_book_id IS NOT NULL THEN
        UPDATE public.books SET
          isbn = COALESCE(isbn, v_rec.isbn),
          publication_year_solar = COALESCE(publication_year_solar, v_rec.year),
          total_page_count = COALESCE(total_page_count, v_rec.pages)
        WHERE id = v_book_id;
      END IF;

      IF v_rec.url IS NOT NULL THEN
        INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
        SELECT v_edition_id, v_rec.url, 'other', 'صفحه در سایت ناشر'
        WHERE NOT EXISTS (
          SELECT 1 FROM public.external_references
          WHERE farsi_edition_id = v_edition_id AND url = v_rec.url
        );
      END IF;
    END IF;
  END LOOP;

  -- =========================================================================
  -- PART 2: Insert remaining verified Nashr-e Cheshmeh plays (with full enriched metadata)
  -- =========================================================================
  FOR v_rec IN
    SELECT * FROM jsonb_to_recordset($chclean$[{"book_title":"ریچارد دوم","is_collection":false,"isbn":"978-622-01-1251-8","year":1405,"pages":159,"url":"https://chshmh.com/nashrecheshmehpub/book/22732/ریچارد-دوم","link_title":"صفحه در سایت ناشر","plays":[{"title_fa":"ریچارد دوم","playwright_fa":["ویلیام شکسپیر"],"playwright_latin":["William Shakespeare"],"translator_fa":["علیرضا مهدی‌پور"],"source_language":"en","original_title":"Richard II","title_en":"Richard II","written_year":1595}]},{"book_title":"مکبث","is_collection":false,"isbn":null,"year":null,"pages":null,"url":null,"link_title":null,"plays":[{"title_fa":"مکبث","playwright_fa":["ویلیام شکسپیر"],"playwright_latin":["William Shakespeare"],"translator_fa":["علیرضا مهدی‌پور"],"source_language":"en","original_title":"Macbeth","title_en":"Macbeth","written_year":1606}]},{"book_title":"انسان، عشق، عدالت: مجموعه‌ی کامل نمایشنامه‌های آلبر کامو","is_collection":true,"isbn":"978-622-01-0913-6","year":1404,"pages":598,"url":"https://chshmh.com/nashrecheshmehpub/book/6341/انسان-عشق-عدالت-مجموعه‌ی-کامل-نمایشنامه‌های-آلبر-کامو","link_title":"صفحه در سایت ناشر","plays":[{"title_fa":"انسان، عشق، عدالت: مجموعه‌ی کامل نمایشنامه‌های آلبر کامو","playwright_fa":["آلبر کامو"],"playwright_latin":["Albert Camus"],"translator_fa":["بنفشه فریس‌آبادی"],"source_language":"fr","original_title":null,"title_en":null,"written_year":null}]},{"book_title":"دوباره اون آهنگو بزن سم / از این آب ننوشید","is_collection":true,"isbn":null,"year":null,"pages":null,"url":null,"link_title":null,"plays":[{"title_fa":"دوباره اون آهنگو بزن سم","playwright_fa":["وودی آلن"],"playwright_latin":["Woody Allen"],"translator_fa":["بهرنگ رجبی"],"source_language":"en","original_title":"Play It Again, Sam","title_en":"Play It Again, Sam","written_year":1969},{"title_fa":"از این آب ننوشید","playwright_fa":["وودی آلن"],"playwright_latin":["Woody Allen"],"translator_fa":["بهرنگ رجبی"],"source_language":"en","original_title":"Don't Drink the Water","title_en":"Don't Drink the Water","written_year":1966}]},{"book_title":"آرامش از نوعی دیگر","is_collection":false,"isbn":null,"year":null,"pages":null,"url":null,"link_title":null,"plays":[{"title_fa":"آرامش از نوعی دیگر","playwright_fa":["تام استاپارد"],"playwright_latin":["Tom Stoppard"],"translator_fa":["هوشنگ حسامی"],"source_language":"en","original_title":"A Separate Peace","title_en":"A Separate Peace","written_year":1966}]},{"book_title":"جنگ","is_collection":false,"isbn":null,"year":null,"pages":null,"url":null,"link_title":null,"plays":[{"title_fa":"جنگ","playwright_fa":["ژان کلود وان‌ایتالی"],"playwright_latin":["Jean-Claude van Itallie"],"translator_fa":["هوشنگ حسامی"],"source_language":"en","original_title":"War","title_en":"War","written_year":1963}]}]$chclean$::jsonb) AS x(
      book_title text, is_collection boolean, isbn text, year integer, pages integer, url text, link_title text, plays jsonb
    )
  LOOP
    v_book_id := NULL;
    FOR v_play IN
      SELECT * FROM jsonb_to_recordset(v_rec.plays) AS p(
        title_fa text,
        playwright_fa jsonb,
        playwright_latin jsonb,
        translator_fa jsonb,
        source_language text,
        original_title text,
        title_en text,
        written_year integer
      )
    LOOP
      SELECT COALESCE(array_agg(v), ARRAY[]::text[]) INTO v_authors FROM jsonb_array_elements_text(v_play.playwright_fa) AS v;
      SELECT COALESCE(array_agg(v), ARRAY[]::text[]) INTO v_latin FROM jsonb_array_elements_text(v_play.playwright_latin) AS v;
      SELECT COALESCE(array_agg(v), ARRAY[]::text[]) INTO v_translators FROM jsonb_array_elements_text(v_play.translator_fa) AS v;

      IF NOT EXISTS (
        SELECT 1 FROM public.farsi_editions fe
        WHERE fe.publisher = 'نشر چشمه'
          AND public.normalize_farsi_search_key(fe.title_fa) = public.normalize_farsi_search_key(v_play.title_fa)
          AND COALESCE(array_to_string(fe.translator_fa, ','), '') = COALESCE(array_to_string(v_translators, ','), '')
      ) THEN
        -- Match existing work by playwright + title_en or normalized title_fa
        v_work_id := NULL;
        IF v_play.title_en IS NOT NULL THEN
          SELECT w.id INTO v_work_id FROM public.works w
          WHERE w.playwright_fa = v_authors AND lower(w.title_en) = lower(v_play.title_en)
          LIMIT 1;
        END IF;
        IF v_work_id IS NULL THEN
          INSERT INTO public.works (source_language, playwright_fa, playwright_latin, original_title, title_en, written_year, written_year_calendar)
          VALUES (
            v_play.source_language, v_authors, v_latin, v_play.original_title, v_play.title_en,
            v_play.written_year, CASE WHEN v_play.written_year IS NOT NULL THEN 'gregorian' ELSE NULL END
          ) RETURNING id INTO v_work_id;
        END IF;

        IF v_book_id IS NULL THEN
          INSERT INTO public.books (title_fa, publisher, isbn, publication_year_solar, total_page_count, is_collection, publication_status, format)
          VALUES (v_rec.book_title, 'نشر چشمه', v_rec.isbn, v_rec.year, v_rec.pages, v_rec.is_collection, 'published', 'print')
          RETURNING id INTO v_book_id;
        END IF;

        INSERT INTO public.farsi_editions (
          work_id, book_id, title_fa, translator_fa, publication_status, publisher,
          is_in_collection, collection_title, publication_year_solar, isbn, page_count, is_verified
        ) VALUES (
          v_work_id, v_book_id, v_play.title_fa, v_translators, 'published', 'نشر چشمه',
          v_rec.is_collection, CASE WHEN v_rec.is_collection THEN v_rec.book_title ELSE NULL END,
          v_rec.year, v_rec.isbn, CASE WHEN v_rec.is_collection THEN NULL ELSE v_rec.pages END, true
        ) RETURNING id INTO v_edition_id;

        IF v_rec.url IS NOT NULL THEN
          INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
          VALUES (v_edition_id, v_rec.url, 'other', COALESCE(v_rec.link_title, 'صفحه در سایت ناشر'));
        END IF;
      END IF;
    END LOOP;
  END LOOP;

  -- =========================================================================
  -- PART 3: Merge & remove 4 exact duplicate editions (preserving all metadata & links)
  -- =========================================================================
  -- Helper pattern: coalesce fields from drop_ed onto keep_ed, move external_references/tags, delete drop_ed + orphan book/work
  FOR v_rec IN
    SELECT * FROM (VALUES
      -- 1. Moliere Tartuffe (Qatreh / Mahshid Nounehali): keep 941aab6e, drop bdd4cfca (جامانده _ تارتوف)
      ('941aab6e-6200-4af7-97f1-1fd1b3bf69aa'::uuid, 'bdd4cfca-2133-4b62-bcf7-73732435ae4c'::uuid),
      -- 2. Bulgakov Bliss (Qatreh / Mehran Sepehran): keep edition on 92ce07b7, drop edition on 6e819e9a
      (
        (SELECT id FROM public.farsi_editions WHERE work_id = '92ce07b7-a83e-40cd-8e82-0dffb07c7b51'::uuid LIMIT 1),
        (SELECT id FROM public.farsi_editions WHERE work_id = '6e819e9a-76e2-4a92-b1e4-be5b9b7df433'::uuid LIMIT 1)
      ),
      -- 3. Thornton Wilder Wreck on the 5:25 (Nila / Hamid Ehya): keep edition on d60efcf0, drop edition on c3e5af13
      (
        (SELECT id FROM public.farsi_editions WHERE work_id = 'd60efcf0-325c-4a57-9cd9-830c515b0405'::uuid LIMIT 1),
        (SELECT id FROM public.farsi_editions WHERE work_id = 'c3e5af13-012b-4eb3-935d-389b19ac1432'::uuid LIMIT 1)
      ),
      -- 4. Max Frisch The Firebugs (Omid / Jafar Aslani): keep edition on 08f0e733, drop edition on 303a4443
      (
        (SELECT id FROM public.farsi_editions WHERE work_id = '08f0e733-e864-4578-ab23-54dadea2f600'::uuid LIMIT 1),
        (SELECT id FROM public.farsi_editions WHERE work_id = '303a4443-c770-43c8-8555-013843a09f95'::uuid LIMIT 1)
      )
    ) AS pairs(keep_ed, drop_ed)
  LOOP
    v_keep_ed := v_rec.keep_ed;
    v_drop_ed := v_rec.drop_ed;
    IF v_keep_ed IS NOT NULL AND v_drop_ed IS NOT NULL AND v_keep_ed <> v_drop_ed THEN
      SELECT book_id, work_id INTO v_drop_book, v_drop_work FROM public.farsi_editions WHERE id = v_drop_ed;

      UPDATE public.farsi_editions k SET
        isbn = COALESCE(k.isbn, d.isbn),
        publication_year_solar = COALESCE(k.publication_year_solar, d.publication_year_solar),
        page_count = COALESCE(k.page_count, d.page_count),
        cast_men = COALESCE(k.cast_men, d.cast_men),
        cast_women = COALESCE(k.cast_women, d.cast_women),
        cast_nonspecific = COALESCE(k.cast_nonspecific, d.cast_nonspecific),
        synopsis = COALESCE(k.synopsis, d.synopsis)
      FROM public.farsi_editions d
      WHERE k.id = v_keep_ed AND d.id = v_drop_ed;

      -- Move external references not already on keep_ed
      UPDATE public.external_references er
      SET farsi_edition_id = v_keep_ed
      WHERE er.farsi_edition_id = v_drop_ed
        AND NOT EXISTS (
          SELECT 1 FROM public.external_references e2
          WHERE e2.farsi_edition_id = v_keep_ed AND e2.url = er.url
        );

      DELETE FROM public.farsi_editions WHERE id = v_drop_ed;

      IF v_drop_book IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.farsi_editions WHERE book_id = v_drop_book) THEN
        DELETE FROM public.books WHERE id = v_drop_book;
      END IF;
      IF v_drop_work IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.farsi_editions WHERE work_id = v_drop_work) THEN
        DELETE FROM public.works WHERE id = v_drop_work;
      END IF;
    END IF;
  END LOOP;

  -- =========================================================================
  -- PART 4: Merge 7 split duplicate works (different editions of the same play -> 1 canonical work_id)
  -- =========================================================================
  FOR v_rec IN
    SELECT * FROM (VALUES
      ('20bd74be-eb44-4d16-968d-4a90d26f74d2'::uuid, '8ea138e1-358a-4372-873c-d1652fa5676c'::uuid), -- Bernarda Alba (1936)
      ('ae833125-ace0-4926-958b-5accc78cd333'::uuid, '44ca82a4-c4e8-4157-8a84-52f7f1b5c319'::uuid), -- Blood Wedding
      ('fa2ea298-b3c1-4805-a1dc-d9b0d2034d93'::uuid, 'd5fa143e-e49a-4ee1-a790-00fbd17ce601'::uuid), -- Yerma
      ('2c1a8922-ac40-4fb7-9fd1-dc14f071b2a1'::uuid, '6af80038-e8f6-46c7-addb-d4d475b6fd09'::uuid), -- Othello
      ('c6a20d0a-0165-4394-82bc-e7905862f711'::uuid, '195bc562-719a-42c3-b861-181302f811ce'::uuid), -- Endgame
      ('01c83e44-30fa-4c0f-be1e-64d686f5d07c'::uuid, '12e6f49b-d93a-4431-b3ca-727333fdd1de'::uuid), -- Einstein's Betrayal
      ('1c3ad622-fb58-4999-89fb-153f2d0250f5'::uuid, '04d664bd-6a02-4e48-9f64-d13759a3ec59'::uuid)  -- Six Characters in Search of an Author
    ) AS wpairs(keep_work, drop_work)
  LOOP
    IF EXISTS (SELECT 1 FROM public.works WHERE id = v_rec.keep_work)
       AND EXISTS (SELECT 1 FROM public.works WHERE id = v_rec.drop_work) THEN
      UPDATE public.farsi_editions SET work_id = v_rec.keep_work WHERE work_id = v_rec.drop_work;
      DELETE FROM public.works WHERE id = v_rec.drop_work;
    END IF;
  END LOOP;

  -- =========================================================================
  -- PART 5: Fix misclassified collections & strip Qatreh series prefixes
  -- =========================================================================
  -- 5A. Ivanov (Chekhov, Qatreh) is a single play, NOT a collection
  UPDATE public.farsi_editions
  SET is_in_collection = false, collection_title = NULL
  WHERE publisher = 'نشر قطره' AND title_fa = 'ایوانف' AND is_in_collection = true;

  UPDATE public.books b
  SET is_collection = false
  WHERE b.publisher = 'نشر قطره' AND b.title_fa = 'ایوانف' AND b.is_collection = true
    AND (SELECT COUNT(*) FROM public.farsi_editions fe WHERE fe.book_id = b.id) <= 1;

  -- 5B. Multi-volume box sets in Qatreh should be marked as collections
  UPDATE public.farsi_editions
  SET is_in_collection = true, collection_title = title_fa
  WHERE publisher = 'نشر قطره'
    AND title_fa IN ('دوره‌ی 10 جلدی مولیر', 'دوره‌ی 7 جلدی آریستوفانیس');

  UPDATE public.books
  SET is_collection = true
  WHERE publisher = 'نشر قطره'
    AND title_fa IN ('دوره‌ی 10 جلدی مولیر', 'دوره‌ی 7 جلدی آریستوفانیس');

  -- 5C. Any book that actually contains 2+ editions MUST have is_collection = true (and its editions is_in_collection = true)
  UPDATE public.books b
  SET is_collection = true
  WHERE b.is_collection = false
    AND (SELECT COUNT(*) FROM public.farsi_editions fe WHERE fe.book_id = b.id) >= 2;

  UPDATE public.farsi_editions fe
  SET is_in_collection = true,
      collection_title = COALESCE(fe.collection_title, b.title_fa)
  FROM public.books b
  WHERE fe.book_id = b.id
    AND b.is_collection = true
    AND fe.is_in_collection = false;

  -- 5D. Strip Qatreh series prefixes ("دیوار چهارم _ ", "جامانده _ ") from titles
  UPDATE public.farsi_editions
  SET title_fa = regexp_replace(title_fa, '^(?:دیوار چهارم|جامانده)s*[_-]s*', ''),
      collection_title = CASE
        WHEN collection_title IS NOT NULL THEN regexp_replace(collection_title, '^(?:دیوار چهارم|جامانده)s*[_-]s*', '')
        ELSE NULL
      END
  WHERE title_fa ~ '^(?:دیوار چهارم|جامانده)s*[_-]s*';

  UPDATE public.books
  SET title_fa = regexp_replace(title_fa, '^(?:دیوار چهارم|جامانده)s*[_-]s*', '')
  WHERE title_fa ~ '^(?:دیوار چهارم|جامانده)s*[_-]s*';
END $cleanup$;
