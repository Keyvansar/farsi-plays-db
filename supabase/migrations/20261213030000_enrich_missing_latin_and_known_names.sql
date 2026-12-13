-- ════════════════════════════════════════════════════════════════════════════
-- Migration #41: Data Cleanup + Verified Latin Names & Original/English Titles
--
-- 1. Preserve positional correspondence on multi-collaborator arrays inside
--    trg_normalize_works() and trg_auto_fill_translator_latin().
-- 2. Repair swapped playwrights/translators, bogus Persian-play translators,
--    misattributed Jon Fosse translators, split joined collaborator strings,
--    merged duplicate playwright aliases, wrong source_language values, and
--    duplicated/incomplete Latin arrays.
-- 3. Backfill strictly verified playwright_latin, translator_latin,
--    original_title, and title_en without touching unverified entries.
-- ════════════════════════════════════════════════════════════════════════════

-- ────────────────────────────────────────────────────────────────────────────
-- 1. Preserve positional alignment in Latin-name auto-link triggers
-- ────────────────────────────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.trg_normalize_works() RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'public'
AS $function$
DECLARE
  v_pw_len   integer;
  v_lat_len  integer;
  v_resolved text[] := '{}'::text[];
  v_lat_item text;
  v_has_any  boolean := false;
  v_last_idx integer := 0;
  i          integer;
BEGIN
  IF NEW.original_title IS NOT NULL THEN
    NEW.original_title := NULLIF(btrim(regexp_replace(public.normalize_farsi_text(NEW.original_title), ' {2,}', ' ', 'g')), '');
  END IF;
  IF NEW.title_en IS NOT NULL THEN
    NEW.title_en := NULLIF(btrim(regexp_replace(NEW.title_en, ' {2,}', ' ', 'g')), '');
  END IF;
  IF NEW.playwright_fa IS NOT NULL THEN
    NEW.playwright_fa := COALESCE(
      (SELECT array_agg(v) FROM (
        SELECT public.normalize_farsi_text(x) AS v FROM unnest(NEW.playwright_fa) AS x
      ) s WHERE v IS NOT NULL AND v <> ''),
      '{}'::text[]
    );
  END IF;

  -- Clean playwright_latin while preserving internal empty placeholders before non-empty slots
  IF NEW.playwright_latin IS NOT NULL THEN
    v_lat_len := COALESCE(array_length(NEW.playwright_latin, 1), 0);
    v_resolved := '{}'::text[];
    v_last_idx := 0;
    IF v_lat_len > 0 THEN
      FOR i IN 1..v_lat_len LOOP
        v_lat_item := COALESCE(btrim(regexp_replace(COALESCE(NEW.playwright_latin[i], ''), ' {2,}', ' ', 'g')), '');
        v_resolved := array_append(v_resolved, v_lat_item);
        IF v_lat_item <> '' THEN
          v_last_idx := i;
        END IF;
      END LOOP;
    END IF;
    IF v_last_idx = 0 THEN
      NEW.playwright_latin := '{}'::text[];
    ELSIF v_last_idx < COALESCE(array_length(v_resolved, 1), 0) THEN
      NEW.playwright_latin := v_resolved[1:v_last_idx];
    ELSE
      NEW.playwright_latin := v_resolved;
    END IF;
  ELSE
    NEW.playwright_latin := '{}'::text[];
  END IF;

  IF NEW.playwright_aliases IS NOT NULL THEN
    NEW.playwright_aliases := COALESCE(
      (SELECT array_agg(DISTINCT v) FROM (
        SELECT public.normalize_farsi_text(x) AS v FROM unnest(NEW.playwright_aliases) AS x
      ) s WHERE v IS NOT NULL AND v <> ''),
      '{}'::text[]
    );
  END IF;
  IF NEW.alternative_titles IS NOT NULL THEN
    NEW.alternative_titles := COALESCE(
      (SELECT array_agg(v) FROM (
        SELECT public.normalize_farsi_text(x) AS v FROM unnest(NEW.alternative_titles) AS x
      ) s WHERE v IS NOT NULL AND v <> ''),
      '{}'::text[]
    );
  END IF;

  -- Auto-link missing playwright_latin slots while preserving index correspondence
  v_pw_len := COALESCE(array_length(NEW.playwright_fa, 1), 0);
  v_lat_len := COALESCE(array_length(NEW.playwright_latin, 1), 0);
  IF v_pw_len > 0 AND (v_lat_len < v_pw_len OR '' = ANY(NEW.playwright_latin)) THEN
    v_resolved := '{}'::text[];
    v_last_idx := 0;
    v_has_any := false;
    FOR i IN 1..v_pw_len LOOP
      v_lat_item := CASE
        WHEN i <= v_lat_len AND NULLIF(btrim(COALESCE(NEW.playwright_latin[i], '')), '') IS NOT NULL
          THEN NEW.playwright_latin[i]
        ELSE COALESCE(public.lookup_person_latin_name(NEW.playwright_fa[i], 'playwright'), '')
      END;
      v_resolved := array_append(v_resolved, COALESCE(v_lat_item, ''));
      IF COALESCE(v_lat_item, '') <> '' THEN
        v_has_any := true;
        v_last_idx := i;
      END IF;
    END LOOP;
    IF v_has_any AND v_last_idx > 0 THEN
      NEW.playwright_latin := v_resolved[1:v_last_idx];
    END IF;
  END IF;

  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.trg_auto_fill_translator_latin() RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'public'
AS $function$
DECLARE
  v_tr_len   integer;
  v_lat_len  integer;
  v_resolved text[] := '{}'::text[];
  v_lat_item text;
  v_has_any  boolean := false;
  v_last_idx integer := 0;
  i          integer;
BEGIN
  IF NEW.translator_latin IS NOT NULL THEN
    v_lat_len := COALESCE(array_length(NEW.translator_latin, 1), 0);
    v_resolved := '{}'::text[];
    v_last_idx := 0;
    IF v_lat_len > 0 THEN
      FOR i IN 1..v_lat_len LOOP
        v_lat_item := COALESCE(btrim(regexp_replace(COALESCE(NEW.translator_latin[i], ''), ' {2,}', ' ', 'g')), '');
        v_resolved := array_append(v_resolved, v_lat_item);
        IF v_lat_item <> '' THEN
          v_last_idx := i;
        END IF;
      END LOOP;
    END IF;
    IF v_last_idx = 0 THEN
      NEW.translator_latin := '{}'::text[];
    ELSIF v_last_idx < COALESCE(array_length(v_resolved, 1), 0) THEN
      NEW.translator_latin := v_resolved[1:v_last_idx];
    ELSE
      NEW.translator_latin := v_resolved;
    END IF;
  ELSE
    NEW.translator_latin := '{}'::text[];
  END IF;

  v_tr_len := COALESCE(array_length(NEW.translator_fa, 1), 0);
  IF v_tr_len = 0 THEN
    NEW.translator_latin := '{}'::text[];
    RETURN NEW;
  END IF;

  IF TG_OP = 'UPDATE'
     AND NEW.translator_fa IS DISTINCT FROM OLD.translator_fa
     AND NEW.translator_latin IS NOT DISTINCT FROM OLD.translator_latin
  THEN
    NEW.translator_latin := '{}'::text[];
  END IF;

  v_lat_len := COALESCE(array_length(NEW.translator_latin, 1), 0);
  IF v_lat_len < v_tr_len OR '' = ANY(NEW.translator_latin) THEN
    v_resolved := '{}'::text[];
    v_last_idx := 0;
    v_has_any := false;
    FOR i IN 1..v_tr_len LOOP
      v_lat_item := CASE
        WHEN i <= v_lat_len AND NULLIF(btrim(COALESCE(NEW.translator_latin[i], '')), '') IS NOT NULL
          THEN NEW.translator_latin[i]
        ELSE COALESCE(public.lookup_person_latin_name(NEW.translator_fa[i], 'translator'), '')
      END;
      v_resolved := array_append(v_resolved, COALESCE(v_lat_item, ''));
      IF COALESCE(v_lat_item, '') <> '' THEN
        v_has_any := true;
        v_last_idx := i;
      END IF;
    END LOOP;
    IF v_has_any AND v_last_idx > 0 THEN
      NEW.translator_latin := v_resolved[1:v_last_idx];
    END IF;
  END IF;

  RETURN NEW;
END;
$function$;

-- ────────────────────────────────────────────────────────────────────────────
-- 2. Repair swapped playwrights/translators, duplicates, & language errors
-- ────────────────────────────────────────────────────────────────────────────
UPDATE public.works SET playwright_fa = ARRAY['هارولد پینتر']::text[], playwright_latin = ARRAY['Harold Pinter']::text[], source_language = 'en' WHERE id = '1c50c7b5-a6bf-44fb-8a09-19678ad48968';
UPDATE public.farsi_editions SET translator_fa = ARRAY['شعله آذر']::text[], translator_latin = '{}'::text[] WHERE id = '36e484f5-4df1-425d-8050-7ad0bef5e0fe';
UPDATE public.works SET playwright_fa = ARRAY['امه سه‌زر']::text[], playwright_latin = ARRAY['Aimé Césaire']::text[], source_language = 'fr', original_title = 'Une tempête', title_en = 'A Tempest' WHERE id = 'e1d58365-c995-45e9-b89f-ca17f4e270b4';
UPDATE public.farsi_editions SET translator_fa = ARRAY['فرشید محسن‌زاده', 'فریبا کامگاری']::text[], translator_latin = '{}'::text[] WHERE id = '36c3925c-efa1-4d71-a555-d01ceb94a43a';
UPDATE public.works SET playwright_fa = ARRAY['کوان هان چینگ']::text[], playwright_latin = ARRAY['Guan Hanqing']::text[], source_language = 'zh' WHERE id = '88d351d0-ece6-4fba-a3fe-9ad6c30028c8';
UPDATE public.farsi_editions SET translator_fa = ARRAY['لیلی گلستان']::text[], translator_latin = ARRAY['Lili Golestan']::text[] WHERE id = 'ad32d8a5-3fa5-4155-957c-88a75593c000';
UPDATE public.works SET playwright_fa = ARRAY['گئورگ بوشنر']::text[], playwright_latin = ARRAY['Georg Büchner']::text[], source_language = 'de', playwright_aliases = (SELECT ARRAY(SELECT DISTINCT x FROM unnest(COALESCE(playwright_aliases, '{}'::text[]) || ARRAY['کارل گئورگ بوشنر']::text[]) AS x WHERE x <> '')), original_title = 'Leonce und Lena', title_en = 'Leonce and Lena' WHERE id = '8e54e11a-86a0-4553-a76f-3fbdda04a2eb';
UPDATE public.farsi_editions SET translator_fa = ARRAY['پرویز جاهد']::text[], translator_latin = ARRAY['Parviz Jahed']::text[] WHERE id = '24d6e711-74c3-445b-b432-0aca61894b99';
UPDATE public.works SET playwright_fa = ARRAY['آلبرت اوسترمایر']::text[], playwright_latin = ARRAY['Albert Ostermaier']::text[], source_language = 'de', original_title = 'Erreger' WHERE id = '04c6857c-4acc-4f7c-b97e-6ff955bbdd5e';
UPDATE public.farsi_editions SET translator_fa = ARRAY['محمود حسینی‌زاد']::text[], translator_latin = ARRAY['Mahmoud Hosseini Zad']::text[] WHERE id = 'c81f0330-2100-4aae-b627-27292a7611f3';
UPDATE public.works SET playwright_fa = ARRAY['پیتر شفر']::text[], playwright_latin = ARRAY['Peter Shaffer']::text[], source_language = 'en', original_title = 'The Royal Hunt of the Sun', title_en = 'The Royal Hunt of the Sun' WHERE id = '83ef7f50-9ddd-49c5-8ee2-d1945d7d5741';
UPDATE public.farsi_editions SET translator_fa = ARRAY['محمد حفاظی']::text[], translator_latin = '{}'::text[] WHERE id = 'cf85cbc3-bd78-46fc-b8a8-0ae2f58576ba';
UPDATE public.works SET playwright_fa = ARRAY['یامازاکی ماساکازو']::text[], playwright_latin = ARRAY['Masakazu Yamazaki']::text[], source_language = 'ja', original_title = 'Zeami', title_en = 'Zeami' WHERE id = '3de96080-5f4b-4bcd-972f-be9348d8fdac';
UPDATE public.farsi_editions SET translator_fa = ARRAY['آیدا تدین']::text[], translator_latin = '{}'::text[] WHERE id = 'c14b826e-30d8-4a05-ac6e-58a2fda8257a';
UPDATE public.works SET playwright_fa = ARRAY['آگوست ویلسن']::text[], playwright_latin = ARRAY['August Wilson']::text[], source_language = 'en', original_title = 'The Piano Lesson', title_en = 'The Piano Lesson' WHERE id = '7bac37a6-31a1-47c6-9547-705780e36eda';
UPDATE public.farsi_editions SET translator_fa = ARRAY['حمید احیاء']::text[], translator_latin = ARRAY['Hamid Ehya']::text[] WHERE id = 'a5fe41b7-4891-4d27-9033-f9e5e866cfea';
UPDATE public.works SET playwright_fa = ARRAY['ادوارد آلبی']::text[], playwright_latin = ARRAY['Edward Albee']::text[], source_language = 'en', original_title = 'The Death of Bessie Smith', title_en = 'The Death of Bessie Smith' WHERE id = 'e767a703-9adc-4194-8017-b9b642f205a6';
UPDATE public.farsi_editions SET translator_fa = ARRAY['شهرزاد بارفروشی']::text[], translator_latin = '{}'::text[] WHERE id = '5100d462-64e4-4127-9055-ce2857b7e507';
UPDATE public.works SET playwright_fa = ARRAY['اسلاومیر مروژک']::text[], playwright_latin = ARRAY['Sławomir Mrożek']::text[], source_language = 'pl', original_title = 'Tango', title_en = 'Tango' WHERE id = '5527e064-6e9e-4efd-ae9e-8419ab64c232';
UPDATE public.farsi_editions SET translator_fa = ARRAY['احسان نوروزی']::text[], translator_latin = ARRAY['Ehsan Norouzi']::text[] WHERE id = 'cb182140-518d-4bcd-8679-5c185af0ed75';
UPDATE public.works SET playwright_fa = ARRAY['دیوید فار', 'گیسلی اورن گاردارسن', 'استیون برکوف']::text[], playwright_latin = ARRAY['David Farr', 'Gísli Örn Garðarsson', 'Steven Berkoff']::text[], source_language = 'en' WHERE id = '0be6c763-f3f1-4726-8838-469831fa8801';
UPDATE public.farsi_editions SET translator_fa = ARRAY['حمید احیاء']::text[], translator_latin = ARRAY['Hamid Ehya']::text[] WHERE id = '8f154323-950b-4d90-8448-725551cc7451';
UPDATE public.works SET playwright_fa = ARRAY['آندره ژید', 'ژان لویی بارو']::text[], playwright_latin = ARRAY['André Gide', 'Jean-Louis Barrault']::text[], source_language = 'fr', original_title = 'Le Procès', title_en = 'The Trial' WHERE id = '2d9c368a-5110-44ba-b2e5-c53dcfc3aa8d';
UPDATE public.farsi_editions SET translator_fa = ARRAY['حمید احیاء']::text[], translator_latin = ARRAY['Hamid Ehya']::text[] WHERE id = '7dad4341-2534-4fe0-98b7-a0dc976b7f22';
UPDATE public.works SET playwright_fa = ARRAY['دیوید فیشل‌سن', 'آرون لایکتر']::text[], playwright_latin = ARRAY['David Fishelson', 'Aaron Leichter']::text[], source_language = 'en', original_title = 'The Castle', title_en = 'The Castle' WHERE id = 'd6415aaa-a4ee-418d-930b-7a866774764c';
UPDATE public.farsi_editions SET translator_fa = ARRAY['حمید احیاء']::text[], translator_latin = ARRAY['Hamid Ehya']::text[] WHERE id = '987d6133-3655-487a-ac70-4a4a1bfc0378';

-- Fix Jon Fosse Nila editions mistakenly listing Jon Fosse as translator
UPDATE public.farsi_editions SET translator_fa = ARRAY['محمد حامد']::text[], translator_latin = '{}'::text[]
WHERE id IN ('25d9ce10-02a4-48da-a5b5-16b70dac9f92', '574ad754-33d8-4f76-9561-a7efb2252590', 'f7033951-4a31-40b1-89f2-78665115bf5b', 'fa082947-d1da-495b-a531-eba27222583e', 'f71183f1-ee7f-48aa-90ba-3c19ec6ef490', 'e60b3637-5acc-4b8b-9ab5-0ff9a606a3ce', '06842a40-beaf-4eeb-9730-d061ea26c4dd', '4a15848c-4ce5-4e70-a060-c0f88d6117bb')
  AND translator_fa = ARRAY['یون فوسه']::text[];

-- Clear bogus translator_fa on original Persian plays
UPDATE public.farsi_editions SET translator_fa = '{}'::text[], translator_latin = '{}'::text[]
WHERE id IN ('72f63462-d3c5-4714-a8de-ca52b713a18a', 'bb954e61-d46c-469d-8724-a6a11334147b', 'd0e8a8ae-3fd9-4638-9a49-cfcccb96b6ee', '78998302-1799-48c3-a872-e1ef922e3e52', '1724109c-8f3b-4885-b3ef-92f1c94be7c0', '34a873df-c014-4ed7-8b9b-12106ca990de', '329b8c02-956b-4c92-8038-b0a7acc8c130', 'da61af37-ff9c-46fd-b1fe-62616474aa94', 'c64fa67a-85f6-4ddf-a219-5ff1a4052177', '4234ffb0-46a2-4a35-b3de-78f9fd1ee5db');

-- Merge reversed/typo Persian playwright duplicates while keeping alias
UPDATE public.works SET playwright_fa = ARRAY['مؤیدالممالک فکری ارشاد']::text[], playwright_latin = ARRAY['Moayyed-ol-Mamalek Fekri Ershad']::text[], playwright_aliases = (SELECT ARRAY(SELECT DISTINCT x FROM unnest(COALESCE(playwright_aliases, '{}'::text[]) || ARRAY['ارشاد مؤیدالممالک فکری']::text[]) AS x WHERE x <> '')) WHERE id = '90160a8c-d868-4e32-9634-45afe5320967';
UPDATE public.works SET playwright_fa = ARRAY['میرزاده عشقی']::text[], playwright_latin = ARRAY['Mirzadeh Eshghi']::text[], playwright_aliases = (SELECT ARRAY(SELECT DISTINCT x FROM unnest(COALESCE(playwright_aliases, '{}'::text[]) || ARRAY['عشقی میرزاده']::text[]) AS x WHERE x <> '')) WHERE id = '03f3f6c2-6351-430f-b710-542f3e68b20a';
UPDATE public.works SET playwright_fa = ARRAY['ناصح کامگاری']::text[], playwright_latin = ARRAY['Naseh Kamgari']::text[], playwright_aliases = (SELECT ARRAY(SELECT DISTINCT x FROM unnest(COALESCE(playwright_aliases, '{}'::text[]) || ARRAY['ناصح کامکاری']::text[]) AS x WHERE x <> '')) WHERE id = 'ef74925b-d27f-42ea-8bfc-89828189de4a';

-- Fix wrong/truncated/joined/duplicated translator arrays on editions
UPDATE public.farsi_editions SET translator_fa = ARRAY['روشنک رضا', 'شیرین معیری']::text[], translator_latin = '{}'::text[] WHERE id = '99ad07ff-53eb-4bcd-9a4c-16160e322da7';
UPDATE public.farsi_editions SET translator_fa = ARRAY['آندرانیک خچومیان']::text[], translator_latin = ARRAY['Andranik Khechumian']::text[] WHERE id = 'a238fce6-90e4-4434-b245-c00f777683a8';
UPDATE public.farsi_editions SET translator_fa = ARRAY['اعظم‌السادات ایزدی', 'نسرین خطاط']::text[], translator_latin = '{}'::text[] WHERE id = '79862839-438a-4abc-8cca-9fa80c8fbee3';
UPDATE public.farsi_editions SET translator_fa = ARRAY['نازنین نوذری', 'جواد ذوالفقاری']::text[], translator_latin = ARRAY['', 'Javad Zolfaghari']::text[] WHERE id = '88f3e8c2-c9e7-42e3-a94b-d166b376101a';
UPDATE public.farsi_editions SET translator_fa = ARRAY['لیلا چرمچی', 'مهسا زینعلی']::text[], translator_latin = '{}'::text[] WHERE id = 'f24aa8b6-c4e6-4e64-b30f-fd1f87cbc677';
UPDATE public.farsi_editions SET translator_fa = ARRAY['محمدجواد کمالی', 'ساجده افروز']::text[], translator_latin = ARRAY['Mohammad-Javad Kamali']::text[] WHERE id = '4cd5d0ca-0136-4094-8ff3-8ff3a07d9efa';
UPDATE public.farsi_editions SET translator_fa = ARRAY['بهزاد قادری', 'یدالله آقاعباسی']::text[], translator_latin = ARRAY['Behzad Ghaderi', 'Yadollah Agha-Abbasi']::text[] WHERE id = '259e2173-1321-4adb-bcc3-4d4ba4f3f4a9';
UPDATE public.farsi_editions SET translator_fa = ARRAY['اشکان خطیبی', 'حمید امجد']::text[], translator_latin = ARRAY['Ashkan Khatibi', 'Hamid Amjad']::text[] WHERE id = 'd4a4a026-795d-4629-b919-e1ece833f270';

-- Fix joined/wrong/incomplete work playwrights, Latin arrays, and source_language
UPDATE public.works SET playwright_fa = ARRAY['محمود خسروپرست', 'عرفان غفوری صنعتی']::text[], playwright_latin = '{}'::text[] WHERE id = '73505fc0-637f-466c-a194-69359785ee18';
UPDATE public.works SET playwright_fa = ARRAY['ترنس']::text[], playwright_latin = ARRAY['Terence']::text[], source_language = 'la' WHERE id = 'c6ce79db-3b8f-447f-8272-11aa110bbbaf';
UPDATE public.works SET playwright_latin = ARRAY['William Shakespeare', 'John Fletcher']::text[], original_title = COALESCE(NULLIF(btrim(original_title), ''), 'The Two Noble Kinsmen'), title_en = COALESCE(NULLIF(btrim(title_en), ''), 'The Two Noble Kinsmen') WHERE id = '17260b9e-9e34-4282-97ba-7b877e194307';
UPDATE public.works SET playwright_latin = ARRAY['Tennessee Williams', 'Seán O''Casey']::text[] WHERE id = 'a58c2651-2ca7-4b57-8cfa-3ef91c595f94';
UPDATE public.works SET playwright_latin = ARRAY['Harold Brighouse', 'Jean Anouilh']::text[] WHERE id = 'cba7b016-7982-4f2e-a26a-4dd033904a39';
UPDATE public.works SET playwright_latin = ARRAY['Salvadore Cammarano', 'Leone Emanuele Bardare']::text[], original_title = COALESCE(NULLIF(btrim(original_title), ''), 'Il trovatore'), title_en = COALESCE(NULLIF(btrim(title_en), ''), 'The Troubadour') WHERE id = '04498fd9-648c-4203-87af-c11dd9142071';
UPDATE public.works SET playwright_latin = ARRAY['Joseph Chaikin', 'Sam Shepard']::text[], original_title = COALESCE(NULLIF(btrim(original_title), ''), 'When the World Was Green (A Chef''s Fable)'), title_en = COALESCE(NULLIF(btrim(title_en), ''), 'When the World Was Green (A Chef''s Fable)') WHERE id = '6dd99a3b-0185-44ce-b656-94852528717a';
UPDATE public.works SET source_language = 'fr', original_title = COALESCE(NULLIF(btrim(original_title), ''), 'Nicomède'), title_en = COALESCE(NULLIF(btrim(title_en), ''), 'Nicomedes') WHERE id = '04d99d1e-71ce-4b06-9bcb-56c0f67dc4be';
UPDATE public.works SET source_language = 'en', original_title = COALESCE(NULLIF(btrim(original_title), ''), 'Time Flies'), title_en = COALESCE(NULLIF(btrim(title_en), ''), 'Time Flies') WHERE id = '7eafe056-aaf0-40f0-b160-ec66891390b6';
UPDATE public.works SET source_language = 'fr', original_title = COALESCE(NULLIF(btrim(original_title), ''), 'Huis clos'), title_en = COALESCE(NULLIF(btrim(title_en), ''), 'No Exit') WHERE id = '6f965739-c0d7-4ff4-b337-f10c30cf6a9c';
UPDATE public.works SET source_language = 'fr', original_title = COALESCE(NULLIF(btrim(original_title), ''), 'Morts sans sépulture'), title_en = COALESCE(NULLIF(btrim(title_en), ''), 'The Victors') WHERE id = '69df343c-e477-4911-8ac8-f9052d51bc73';
UPDATE public.works SET playwright_latin = ARRAY['Kan Kikuchi']::text[], source_language = 'ja', original_title = COALESCE(NULLIF(btrim(original_title), ''), '屋上の狂人'), title_en = COALESCE(NULLIF(btrim(title_en), ''), 'The Madman on the Roof') WHERE id = 'd9cb4619-ef19-4fa4-a0dc-10055b208edc';
UPDATE public.works SET playwright_latin = ARRAY['Samvel Kosyan']::text[], source_language = 'hy', original_title = COALESCE(NULLIF(btrim(original_title), ''), 'Գուցե փրկվենք'), title_en = COALESCE(NULLIF(btrim(title_en), ''), 'Maybe We Will Survive') WHERE id = 'f0a9cb74-2630-47cc-9bb4-266d6a784411';

-- ────────────────────────────────────────────────────────────────────────────
-- 3. Backfill verified playwright_latin across works (positional-safe)
-- ────────────────────────────────────────────────────────────────────────────
DO $$
DECLARE
  v_pw_map jsonb := '{"سوزان گلسپل": "Susan Glaspell", "مارکو فالاگوآستا": "Marco Falaguasta", "مائورو گرائیانی": "Mauro Graiani", "ماگدالنا باریله": "Magdalena Barile", "باسم قهار": "Bassem Kahhar", "تد موزل": "Tad Mosel", "جان فلچر": "John Fletcher", "ووله سوئینکا": "Wole Soyinka", "وله شوینکا": "Wole Soyinka", "لورن گاندرسون": "Lauren Gunderson", "پیتر بروک": "Peter Brook", "ماریا هلن استین": "Marie-Hélène Estienne", "ژان پل آلگر": "Jean-Paul Alègre", "هاسمیک چارنتس": "Hasmik Charents", "رمی دو وو": "Rémi De Vos", "الکساندر دولاپتولیر": "Alexandre de La Patellière", "ماتیو دولاپورت": "Matthieu Delaporte", "برنارد پامرنس": "Bernard Pomerance", "اودون فون هوروات": "Ödön von Horváth", "الیاس کانتی": "Elias Canetti", "بوتو اشتراوس": "Botho Strauß", "یوهان سیگوریونسان": "Jóhann Sigurjónsson", "نلسون رودریگز": "Nelson Rodrigues", "الا هیکسون": "Ella Hickson", "گریزلدا گامبارو": "Griselda Gambaro", "چارلز فولر": "Charles Fuller", "محمد الخطیب": "Mohamed El Khatib", "جان مورتیمر": "John Mortimer", "ادوارد پرسی": "Edward Percy", "الکساندر آستروفسکی": "Alexander Ostrovsky", "گیوم پوا": "Guillaume Poix", "کلمنس جی‌ستز": "Clemens J. Setz", "دومینیک بوش": "Dominik Busch", "آنه لپر": "Anne Lepper", "ژان پل ونزل": "Jean-Paul Wenzel", "کریستوفر دورنگ": "Christopher Durang", "الگزاندر والنزا": "Alexander Valenza", "یوگنی شوارتس": "Evgeny Schwartz", "آلکسی آربوزف": "Aleksei Arbuzov", "لنفورد ویلسون": "Lanford Wilson", "نیکلاس بیلن": "Nicholas Billon", "جان گوئر": "John Guare", "اولیویه پی": "Olivier Py", "آ. ر. گرنی": "A. R. Gurney", "موتسو تاکاهاشی": "Mutsuo Takahashi", "دنیل هالپرن": "Daniel Halpern", "برنارد وربر": "Bernard Werber", "شون او کیسی": "Seán O''Casey", "شون اوکیسی": "Seán O''Casey", "نیکلاس رادال": "Nicholas Rudall", "ریچ اورلاف": "Rich Orloff", "لئونه امانوئل بردره": "Leone Emanuele Bardare", "گئورک کایزر": "Georg Kaiser", "مارک ریون‌هیل": "Mark Ravenhill", "استیون دایتز": "Steven Dietz", "پیتر شفر": "Peter Shaffer", "نیل لبیوت": "Neil LaBute", "آنتونی شفر": "Anthony Shaffer", "هانس ورنر کروزینگر": "Hans-Werner Kroesinger", "ریچارد پارسونز": "Richard Parsons", "مری جونز": "Marie Jones", "الکسی فایکو": "Aleksei Faiko", "دانکن مک‌لین": "Duncan McLean", "یوپ آدمیرال": "Joop Admiraal", "ست کریمر": "Seth Kramer", "دونالد مارگولیز": "Donald Margulies", "نائومی والاس": "Naomi Wallace", "جان میلینگتن سینگ": "John Millington Synge", "جان پاتریک": "John Patrick", "ماریا ایرنه فورنس": "María Irene Fornés", "الن گرا": "Alain Gautré", "تینا هاو": "Tina Howe", "مری فلدهاوس وبر": "Mary Feldhaus-Weber", "کیکوچی کان": "Kan Kikuchi", "میخائیل زوشنکو": "Mikhail Zoshchenko", "مارگارت ادسن": "Margaret Edson", "چیوری میاگاوا": "Chiori Miyagawa", "اوگو سالسه‌دو": "Hugo Salcedo", "ریچارد گرینبرگ": "Richard Greenberg", "ساموئل گوسیان": "Samvel Kosyan", "آن‌مری مک‌دونالد": "Ann-Marie MacDonald", "نینا ببر": "Neena Beber", "الن وتز": "Alain Vettese", "پیتر وایس": "Peter Weiss", "پتر وایس": "Peter Weiss", "آئورلیو پس": "Aurelio Pes", "هرب گاردنر": "Herb Gardner", "شارلوت چندلر": "Charlotte Chandler", "ویکتور هائیم": "Victor Haïm", "پی‌یر ژان": "Pierre Jenn", "ترنس": "Terence", "گئورگ بوشنر": "Georg Büchner", "کارل گئورگ بوشنر": "Georg Büchner", "آگوست ویلسن": "August Wilson", "آگوست ویلسون": "August Wilson", "یامازاکی ماساکازو": "Masakazu Yamazaki", "کوان هان چینگ": "Guan Hanqing", "امه سه‌زر": "Aimé Césaire", "آلبرت اوسترمایر": "Albert Ostermaier", "دیوید فار": "David Farr", "گیسلی اورن گاردارسن": "Gísli Örn Garðarsson", "استیون برکوف": "Steven Berkoff", "آندره ژید": "André Gide", "ژان لویی بارو": "Jean-Louis Barrault", "دیوید فیشل‌سن": "David Fishelson", "آرون لایکتر": "Aaron Leichter", "هارولد بریگهاوس": "Harold Brighouse", "جمشید خانیان": "Jamshid Khanian", "شهرام کرمی": "Shahram Karami", "رضا گشتاسب": "Reza Goshtasb", "مهرداد کوروش‌نیا": "Mehrdad Kouroshnia", "امین بهروزی": "Amin Behroozi", "مرتضی میرمنتظمی": "Morteza Mirmontazemi", "ابراهیم پشت‌کوهی": "Ebrahim Poshtkoohi", "آذردخت بهرامی": "Azardokht Bahrami", "علی شمس": "Ali Shams", "احسان نوروزی": "Ehsan Norouzi", "مؤیدالممالک فکری ارشاد": "Moayyed-ol-Mamalek Fekri Ershad", "مؤیدالممالک فکری‌ارشاد": "Moayyed-ol-Mamalek Fekri Ershad", "میرزاده عشقی": "Mirzadeh Eshghi", "ناصح کامگاری": "Naseh Kamgari"}'::jsonb;
  r RECORD;
  v_len integer;
  v_lat_len integer;
  v_arr text[];
  v_item text;
  v_mapped text;
  v_has_any boolean;
  v_last_idx integer;
  i integer;
BEGIN
  FOR r IN
    SELECT id, playwright_fa, playwright_latin
    FROM public.works
    WHERE COALESCE(array_length(playwright_fa, 1), 0) > 0
  LOOP
    v_len := COALESCE(array_length(r.playwright_fa, 1), 0);
    v_lat_len := COALESCE(array_length(r.playwright_latin, 1), 0);
    v_arr := '{}'::text[];
    v_has_any := false;
    v_last_idx := 0;

    FOR i IN 1..v_len LOOP
      v_item := CASE
        WHEN i <= v_lat_len AND NULLIF(btrim(COALESCE(r.playwright_latin[i], '')), '') IS NOT NULL
          THEN r.playwright_latin[i]
        ELSE COALESCE(v_pw_map ->> public.normalize_farsi_text(r.playwright_fa[i]), '')
      END;
      v_arr := array_append(v_arr, COALESCE(v_item, ''));
      IF COALESCE(v_item, '') <> '' THEN
        v_has_any := true;
        v_last_idx := i;
      END IF;
    END LOOP;

    IF v_has_any AND v_last_idx > 0 THEN
      v_arr := v_arr[1:v_last_idx];
      IF v_arr IS DISTINCT FROM COALESCE(r.playwright_latin, '{}'::text[]) THEN
        UPDATE public.works
        SET playwright_latin = v_arr
        WHERE id = r.id;
      END IF;
    END IF;
  END LOOP;
END $$;

-- ────────────────────────────────────────────────────────────────────────────
-- 4. Backfill verified translator_latin across farsi_editions (positional-safe)
-- ────────────────────────────────────────────────────────────────────────────
DO $$
DECLARE
  v_tr_map jsonb := '{"رضا شیرمرز": "Reza Shirmarz", "شهرام زرگر": "Shahram Zargar", "بهرنگ رجبی": "Behrang Rajabi", "شهلا حائری": "Shahla Haeri", "حسن ملکی": "Hassan Maleki", "علی‌اکبر علیزاد": "Ali Akbar Alizad", "غلامرضا شهبازی": "Gholamreza Shahbazi", "حمید سمندریان": "Hamid Samandarian", "تینوش نظم‌جو": "Tinoush Nazmjou", "اصغر نوری": "Asghar Nouri", "عبدالله کوثری": "Abdollah Kowsari", "آبتین گلکار": "Abtin Golkar", "رضا قیصریه": "Reza Gheysariye", "آندرانیک خچومیان": "Andranik Khechumian", "پری صابری": "Pari Saberi", "حمید احیاء": "Hamid Ehya", "حمید امجد": "Hamid Amjad", "محمدرضا خاکی": "Mohammad Reza Khaki", "جواد ذوالفقاری": "Javad Zolfaghari", "مهران سپهران": "Mehran Sepehran", "اسدالله امرایی": "Asadollah Amraei", "هوشنگ حسامی": "Houshang Hesami", "رامین ناصرنصیر": "Ramin Nasernasir", "مائده طهماسبی": "Maedeh Tahmasbi", "آرش عزیزی": "Arash Azizi", "سعیدرضا خوش‌شانس": "Saeedreza Khoshshans", "خاطره کردکریمی": "Khatereh Kordkarimi", "ساناز فلاح‌فرد": "Sanaz Fallahfard", "داود دانشور": "Davoud Daneshvar", "عباس‌علی عزتی": "Abbasali Ezzati", "عباس علی عزتی": "Abbasali Ezzati", "ناصر حسینی‌مهر": "Nasser Hosseini Mehr", "امید روشن‌ضمیر": "Omid Roshanzamir", "محمدعلی معیری": "Mohammad-Ali Moayeri", "احمد پرهیزی": "Ahmad Parhizi", "نرگس انتخابی": "Narges Entekhabi", "بابک تبرایی": "Babak Tabraei", "علی عبداللهی": "Ali Abdollahi", "داریوش مهرجویی": "Dariush Mehrjui", "جلال آل‌احمد": "Jalal Al-e-Ahmad", "سیمین دانشور": "Simin Daneshvar", "محمد قاضی": "Mohammad Ghazi", "شاهرخ مسکوب": "Shahrokh Meskoob", "مسعود فرزاد": "Masoud Farzad", "مراد فرهادپور": "Morad Farhadpour", "خشایار دیهیمی": "Khashayar Deyhimi", "عباس جوانمرد": "Abbas Javanmard", "نگار جواهریان": "Negar Javaherian", "فرزانه طاهری": "Farzaneh Taheri", "سیروس ابراهیم‌زاده": "Sirous Ebrahimzadeh", "احمد کامیابی‌مسک": "Ahmad Kamyabi Mask", "محمدجواد کمالی": "Mohammad-Javad Kamali", "مینو مشیری": "Minoo Moshiri", "بهمن معتمدیان": "Bahman Motamedian", "ناصر ایرانی": "Nasser Irani", "پرویز تاییدی": "Parviz Taeidi", "هوشنگ پیرنظر": "Houshang Pirnazar", "مصطفی اسلامیه": "Mostafa Eslamiyeh", "قاسم صنعوی": "Ghasem Sanavi", "احمد پوری": "Ahmad Pouri", "مهشید نونهالی": "Mahshid Nounehali", "ناهید طباطبایی": "Nahid Tabatabaei", "مهدی فروغ": "Mehdi Forough", "سهراب سلیمی": "Sohrab Salimi", "محمود حدادی": "Mahmud Haddadi", "شهاب‌الدین عادل": "Shahabeddin Adel", "وازریک درساهاکیان": "Vazrik Der-Sahakian", "محمد شهبا": "Mohammad Shahba", "هایده حائری": "Haydeh Haeri", "منصوره شریف‌زاده": "Mansoureh Sharifzadeh", "کتایون شهپرراد": "Katayoun Shahparrad", "آذین حسین‌زاده": "Azin Hosseinzadeh", "عبدالرحمن صدریه": "Abdolrahman Sadriye", "حسین سلیمانی‌نژاد": "Hossein Soleimaninejad", "فارس باقری": "Fars Bagheri", "بهروز غریب‌پور": "Behrouz Gharibpour", "غلامحسین ساعدی": "Gholamhossein Saedi", "اکبر رادی": "Akbar Radi", "محمد چرمشیر": "Mohammad Charmshir", "محسن یلفانی": "Mohsen Yalfani", "کیوان سررشته": "Keyvan Sarreshteh", "علی نصیریان": "Ali Nassirian", "محمود کیانوش": "Mahmud Kianush", "یدالله آقاعباسی": "Yadollah Agha-Abbasi", "عبدالحسین نوشین": "Abdolhossein Noushin", "مسعود خیام": "Masud Khayyam", "احسان نوروزی": "Ehsan Norouzi", "علی شمس": "Ali Shams", "ناصح کامگاری": "Naseh Kamgari", "رضا کرم‌رضایی": "Reza Karam-Rezai", "مزدک بلوری": "Mazdak Bolouri", "فانوس بهادروند": "Fanoos Bahadorvand", "کامران فانی": "Kamran Fani", "سعید حمیدیان": "Saeed Hamidian", "آراز بارسقیان": "Araz Barseghian", "آهو خردمند": "Ahoo Kheradmand", "احمد شاملو": "Ahmad Shamlou", "بهزاد قادری": "Behzad Ghaderi", "اشکان خطیبی": "Ashkan Khatibi", "حسین درخشان": "Hossein Derakhshan", "محمود حسینی‌زاد": "Mahmoud Hosseini Zad", "لیلی گلستان": "Lili Golestan", "سعید طلاجوی": "Saeed Talajooy", "پرویز جاهد": "Parviz Jahed", "احمد خزاعی": "Ahmad Khazaei", "بهرام بیضایی": "Bahram Beyzaie", "ایرج زهری": "Iraj Zohari", "عباس شادروان": "Abbas Shadravan", "چیستا یثربی": "Chista Yasrebi", "سپیده خسروجاه": "Sepideh Khosrowjah", "محمد رحمانیان": "Mohammad Rahmanian"}'::jsonb;
  r RECORD;
  v_len integer;
  v_lat_len integer;
  v_arr text[];
  v_item text;
  v_has_any boolean;
  v_last_idx integer;
  i integer;
BEGIN
  FOR r IN
    SELECT id, translator_fa, translator_latin
    FROM public.farsi_editions
    WHERE COALESCE(array_length(translator_fa, 1), 0) > 0
  LOOP
    v_len := COALESCE(array_length(r.translator_fa, 1), 0);
    v_lat_len := COALESCE(array_length(r.translator_latin, 1), 0);
    v_arr := '{}'::text[];
    v_has_any := false;
    v_last_idx := 0;

    FOR i IN 1..v_len LOOP
      v_item := CASE
        WHEN i <= v_lat_len AND NULLIF(btrim(COALESCE(r.translator_latin[i], '')), '') IS NOT NULL
          THEN r.translator_latin[i]
        ELSE COALESCE(v_tr_map ->> public.normalize_farsi_text(r.translator_fa[i]), '')
      END;
      v_arr := array_append(v_arr, COALESCE(v_item, ''));
      IF COALESCE(v_item, '') <> '' THEN
        v_has_any := true;
        v_last_idx := i;
      END IF;
    END LOOP;

    IF v_has_any AND v_last_idx > 0 THEN
      v_arr := v_arr[1:v_last_idx];
      IF v_arr IS DISTINCT FROM COALESCE(r.translator_latin, '{}'::text[]) THEN
        UPDATE public.farsi_editions
        SET translator_latin = v_arr
        WHERE id = r.id;
      END IF;
    END IF;
  END LOOP;
END $$;

-- ────────────────────────────────────────────────────────────────────────────
-- 5. Backfill verified original_title and title_en on works
-- ────────────────────────────────────────────────────────────────────────────
UPDATE public.works SET original_title = COALESCE(NULLIF(btrim(original_title), ''), 'Léocadia'), title_en = COALESCE(NULLIF(btrim(title_en), ''), 'Time Remembered') WHERE id = '2a0557b7-8fc3-4d2e-b1f8-82b5a22f8b82';
UPDATE public.works SET original_title = COALESCE(NULLIF(btrim(original_title), ''), 'Suppressed Desires'), title_en = COALESCE(NULLIF(btrim(title_en), ''), 'Suppressed Desires') WHERE id = 'b00ea077-1263-4754-8f2f-aad6d000c471';
UPDATE public.works SET original_title = COALESCE(NULLIF(btrim(original_title), ''), 'Bernice'), title_en = COALESCE(NULLIF(btrim(title_en), ''), 'Bernice') WHERE id = '84cd011a-8be5-4909-a32e-978c138c8ed9';
UPDATE public.works SET original_title = COALESCE(NULLIF(btrim(original_title), ''), 'Come tre aringhe') WHERE id = 'b9e48470-fdc7-47c6-a657-e452ab2ddb00';
UPDATE public.works SET original_title = COALESCE(NULLIF(btrim(original_title), ''), 'Fine famiglia') WHERE id = '46379576-16bf-4ebe-8c76-56f24423e4c4';
UPDATE public.works SET original_title = COALESCE(NULLIF(btrim(original_title), ''), 'برتقال') WHERE id = 'cd5913e4-d8f8-42de-bab2-49111646a07d';
UPDATE public.works SET original_title = COALESCE(NULLIF(btrim(original_title), ''), 'Afterlife'), title_en = COALESCE(NULLIF(btrim(title_en), ''), 'Afterlife') WHERE id = 'a211a5dd-f748-42f0-bd4d-baa4a4ff2e28';
UPDATE public.works SET original_title = COALESCE(NULLIF(btrim(original_title), ''), '近代能楽集'), title_en = COALESCE(NULLIF(btrim(title_en), ''), 'Five Modern Noh Plays') WHERE id = '9501648e-150e-4808-a40a-bea02963a787';
UPDATE public.works SET original_title = COALESCE(NULLIF(btrim(original_title), ''), 'All the Way Home'), title_en = COALESCE(NULLIF(btrim(title_en), ''), 'All the Way Home') WHERE id = 'deaef4c1-eefd-4966-a859-69e66718b796';
UPDATE public.works SET original_title = COALESCE(NULLIF(btrim(original_title), ''), 'Herr Paul'), title_en = COALESCE(NULLIF(btrim(title_en), ''), 'Herr Paul') WHERE id = '17bd0c57-20eb-4f53-a0fb-bfa5a77a2768';
UPDATE public.works SET original_title = COALESCE(NULLIF(btrim(original_title), ''), 'Más ceniza') WHERE id = '697f64c5-661c-42f5-8218-49458f615084';
UPDATE public.works SET original_title = COALESCE(NULLIF(btrim(original_title), ''), 'Le Dieu du carnage'), title_en = COALESCE(NULLIF(btrim(title_en), ''), 'God of Carnage') WHERE id = 'e396d90b-8cb8-4c15-9ad3-f9d58ce44152';
UPDATE public.works SET original_title = COALESCE(NULLIF(btrim(original_title), ''), 'Der kaukasische Kreidekreis'), title_en = COALESCE(NULLIF(btrim(title_en), ''), 'The Caucasian Chalk Circle') WHERE id = '0432c8eb-f447-44bc-8afe-7af8daf8a9f8';
UPDATE public.works SET original_title = COALESCE(NULLIF(btrim(original_title), ''), 'Requiem pour une nonne'), title_en = COALESCE(NULLIF(btrim(title_en), ''), 'Requiem for a Nun') WHERE id = '16aea40b-596b-4129-92d4-4d1b9b805ee9';
UPDATE public.works SET original_title = COALESCE(NULLIF(btrim(original_title), ''), 'Rosmersholm'), title_en = COALESCE(NULLIF(btrim(title_en), ''), 'Rosmersholm') WHERE id = '822f9807-15cc-442b-9241-e697c8760777';
UPDATE public.works SET original_title = COALESCE(NULLIF(btrim(original_title), ''), 'Cyrano de Bergerac'), title_en = COALESCE(NULLIF(btrim(title_en), ''), 'Cyrano de Bergerac') WHERE id = 'e60c8775-aa5f-4353-8fea-a3a6e8f1b95a';
UPDATE public.works SET original_title = COALESCE(NULLIF(btrim(original_title), ''), 'The Book of Will'), title_en = COALESCE(NULLIF(btrim(title_en), ''), 'The Book of Will') WHERE id = 'c929af63-6faf-4eed-ac93-c035b2003a2d';
UPDATE public.works SET original_title = COALESCE(NULLIF(btrim(original_title), ''), 'La Machine Tchekhov'), title_en = COALESCE(NULLIF(btrim(title_en), ''), 'The Chekhov Machine') WHERE id = '9c9685d1-a694-4fcd-834a-93a9792e2e85';
UPDATE public.works SET original_title = COALESCE(NULLIF(btrim(original_title), ''), 'Mum'), title_en = COALESCE(NULLIF(btrim(title_en), ''), 'Mum') WHERE id = '71762fa5-f534-4803-b033-726c792ea87d';
UPDATE public.works SET original_title = COALESCE(NULLIF(btrim(original_title), ''), 'The Miracle Worker'), title_en = COALESCE(NULLIF(btrim(title_en), ''), 'The Miracle Worker') WHERE id = '1b6fa4dd-09f8-4a60-a714-b146e4f2b590';
UPDATE public.works SET original_title = COALESCE(NULLIF(btrim(original_title), ''), 'Moi, Ota, rivière d''Hiroshima') WHERE id = 'a2eff264-5e1a-4ce9-9fd5-e89282043bcf';
UPDATE public.works SET original_title = COALESCE(NULLIF(btrim(original_title), ''), 'Mojo'), title_en = COALESCE(NULLIF(btrim(title_en), ''), 'Mojo') WHERE id = 'eec378d0-073b-4d10-89bb-b98f6e027a64';
UPDATE public.works SET original_title = COALESCE(NULLIF(btrim(original_title), ''), 'Vyrozumění'), title_en = COALESCE(NULLIF(btrim(title_en), ''), 'The Memorandum') WHERE id = '63ff3d27-ff26-4883-b02c-03aae727ae8c';
UPDATE public.works SET original_title = COALESCE(NULLIF(btrim(original_title), ''), 'Hilda'), title_en = COALESCE(NULLIF(btrim(title_en), ''), 'Hilda') WHERE id = '6916aec0-93b2-414a-9bcf-00bd901df10b';
UPDATE public.works SET original_title = COALESCE(NULLIF(btrim(original_title), ''), 'Qui est Monsieur Schmitt ?') WHERE id = '4244c8a3-35ed-49fa-95a6-c60b5197d650';
UPDATE public.works SET original_title = COALESCE(NULLIF(btrim(original_title), ''), 'Questa sera si recita a soggetto'), title_en = COALESCE(NULLIF(btrim(title_en), ''), 'Tonight We Improvise') WHERE id = '6892cfb2-543a-4f8e-a08e-4cf36095d4a4';
UPDATE public.works SET original_title = COALESCE(NULLIF(btrim(original_title), ''), 'Eurydice'), title_en = COALESCE(NULLIF(btrim(title_en), ''), 'Eurydice') WHERE id = '3dc27345-f374-44f2-aaae-0833d1feb1aa';
UPDATE public.works SET original_title = COALESCE(NULLIF(btrim(original_title), ''), 'Die große Wut des Philipp Hotz'), title_en = COALESCE(NULLIF(btrim(title_en), ''), 'The Great Fury of Philip Hotz') WHERE id = '8300ae27-0fe5-47fc-9b0e-2d11ff0526b2';
UPDATE public.works SET original_title = COALESCE(NULLIF(btrim(original_title), ''), 'Quad'), title_en = COALESCE(NULLIF(btrim(title_en), ''), 'Quad') WHERE id = '8ae89b8e-d1fe-4dca-a683-89a0dba76814';
UPDATE public.works SET original_title = COALESCE(NULLIF(btrim(original_title), ''), 'Le ravissement d''Adèle') WHERE id = '9a85fc9c-4305-4fdc-b82a-365c0c28a762';
UPDATE public.works SET original_title = COALESCE(NULLIF(btrim(original_title), ''), 'The Wasp'), title_en = COALESCE(NULLIF(btrim(title_en), ''), 'The Wasp') WHERE id = 'f39042b0-fbf1-4fb6-bffb-85c02058035e';
UPDATE public.works SET original_title = COALESCE(NULLIF(btrim(original_title), ''), 'Der Hauptmann von Köpenick'), title_en = COALESCE(NULLIF(btrim(title_en), ''), 'The Captain of Köpenick') WHERE id = '04d0b560-2b08-4bd5-9fa5-bdfec23f0d5e';
UPDATE public.works SET original_title = COALESCE(NULLIF(btrim(original_title), ''), 'Un dîner d''adieu') WHERE id = '3eaf465c-565b-483d-9e6b-fd78670ac628';
UPDATE public.works SET original_title = COALESCE(NULLIF(btrim(original_title), ''), 'Majitelé klíčů'), title_en = COALESCE(NULLIF(btrim(title_en), ''), 'The Keepers of the Keys') WHERE id = '89170ced-d01a-4f30-b340-da4ab1b44cff';
UPDATE public.works SET original_title = COALESCE(NULLIF(btrim(original_title), ''), 'King'), title_en = COALESCE(NULLIF(btrim(title_en), ''), 'King') WHERE id = '3a293a35-15bd-4b98-97db-219f2fa5c733';
UPDATE public.works SET original_title = COALESCE(NULLIF(btrim(original_title), ''), 'The Ruffian on the Stair'), title_en = COALESCE(NULLIF(btrim(title_en), ''), 'The Ruffian on the Stair') WHERE id = '6a74650d-13f6-4cf5-9302-deed23f15ee3';
UPDATE public.works SET original_title = COALESCE(NULLIF(btrim(original_title), ''), 'The Elephant Man'), title_en = COALESCE(NULLIF(btrim(title_en), ''), 'The Elephant Man') WHERE id = 'ccdf6233-51b9-4175-b754-6d0905ee9ed2';
UPDATE public.works SET original_title = COALESCE(NULLIF(btrim(original_title), ''), 'Rabbit Hole'), title_en = COALESCE(NULLIF(btrim(title_en), ''), 'Rabbit Hole') WHERE id = '83e4eae0-e13b-4cc4-b0ae-eaeee2508371';
UPDATE public.works SET original_title = COALESCE(NULLIF(btrim(original_title), ''), 'Andorra'), title_en = COALESCE(NULLIF(btrim(title_en), ''), 'Andorra') WHERE id = 'c963c74d-b8e9-462c-9edb-a3b2a3a7d04e';
UPDATE public.works SET original_title = COALESCE(NULLIF(btrim(original_title), ''), 'Angèle'), title_en = COALESCE(NULLIF(btrim(title_en), ''), 'Angèle') WHERE id = 'a2d17e16-096f-42e6-af17-013d43259f23';
UPDATE public.works SET original_title = COALESCE(NULLIF(btrim(original_title), ''), 'Le Prénom'), title_en = COALESCE(NULLIF(btrim(title_en), ''), 'What''s in a Name?') WHERE id = 'dffc08e8-e92b-4b19-a677-5b5f180a78d4';
UPDATE public.works SET original_title = COALESCE(NULLIF(btrim(original_title), ''), 'La Passion du jardinier') WHERE id = '4930961b-b34b-4d15-a302-05b062bca6d8';
UPDATE public.works SET original_title = COALESCE(NULLIF(btrim(original_title), ''), 'The Plough and the Stars'), title_en = COALESCE(NULLIF(btrim(title_en), ''), 'The Plough and the Stars') WHERE id = '47d5f1e9-da8a-4251-9fc5-e235d72d1ef2';
UPDATE public.works SET original_title = COALESCE(NULLIF(btrim(original_title), ''), 'Théâtre sans animaux'), title_en = COALESCE(NULLIF(btrim(title_en), ''), 'Theater Without Animals') WHERE id = '8ef121cc-4f2a-49a5-bf9d-9703fb094325';
UPDATE public.works SET original_title = COALESCE(NULLIF(btrim(original_title), ''), 'Compromis') WHERE id = '61250864-66dd-41fa-83d1-2008c6b0b6f6';
UPDATE public.works SET original_title = COALESCE(NULLIF(btrim(original_title), ''), 'Pullman Car Hiawatha'), title_en = COALESCE(NULLIF(btrim(title_en), ''), 'Pullman Car Hiawatha') WHERE id = '7e7a1cc5-cb5d-4eba-aed4-f4d945b5a0b8';
UPDATE public.works SET original_title = COALESCE(NULLIF(btrim(original_title), ''), 'Sœurs'), title_en = COALESCE(NULLIF(btrim(title_en), ''), 'Sisters') WHERE id = '3d9b5ac8-690d-4ada-9874-d7eb163be56f';
UPDATE public.works SET original_title = COALESCE(NULLIF(btrim(original_title), ''), 'На дне'), title_en = COALESCE(NULLIF(btrim(title_en), ''), 'The Lower Depths') WHERE id = 'd743c49b-da08-42b7-a70a-89dea6194b30';
UPDATE public.works SET original_title = COALESCE(NULLIF(btrim(original_title), ''), 'Deux petites dames vers le nord') WHERE id = '5deb4e81-353e-4665-8be2-74f20663488a';
UPDATE public.works SET original_title = COALESCE(NULLIF(btrim(original_title), ''), 'Samfundets støtter'), title_en = COALESCE(NULLIF(btrim(title_en), ''), 'Pillars of Society') WHERE id = '6396a107-4718-40ed-9d32-9e781cc0b9c8';
UPDATE public.works SET original_title = COALESCE(NULLIF(btrim(original_title), ''), 'Vestido de Noiva'), title_en = COALESCE(NULLIF(btrim(title_en), ''), 'The Wedding Dress') WHERE id = 'ed39e69d-4a94-4ffc-99fe-83d1a202151a';
UPDATE public.works SET original_title = COALESCE(NULLIF(btrim(original_title), ''), 'A Man for All Seasons'), title_en = COALESCE(NULLIF(btrim(title_en), ''), 'A Man for All Seasons') WHERE id = '5ad0a061-eda8-42d3-a82a-ca2d7737c24b';
UPDATE public.works SET original_title = COALESCE(NULLIF(btrim(original_title), ''), 'Seascape'), title_en = COALESCE(NULLIF(btrim(title_en), ''), 'Seascape') WHERE id = '7416062d-6696-4df8-9fd8-d03bf6606b47';
UPDATE public.works SET original_title = COALESCE(NULLIF(btrim(original_title), ''), 'Oil'), title_en = COALESCE(NULLIF(btrim(title_en), ''), 'Oil') WHERE id = '44de4738-ecdb-4e06-b7aa-69dc667b663d';
UPDATE public.works SET original_title = COALESCE(NULLIF(btrim(original_title), ''), 'El campo'), title_en = COALESCE(NULLIF(btrim(title_en), ''), 'The Camp') WHERE id = 'bfa71fc2-fcd3-470d-b29e-186d73910f42';
UPDATE public.works SET original_title = COALESCE(NULLIF(btrim(original_title), ''), 'A Soldier''s Play'), title_en = COALESCE(NULLIF(btrim(title_en), ''), 'A Soldier''s Play') WHERE id = 'be02fdc0-b564-4851-a1f2-892f2cf7d06e';
UPDATE public.works SET original_title = COALESCE(NULLIF(btrim(original_title), ''), 'Finir en beauté') WHERE id = '3169567e-aace-4691-b75a-7dd81e75a3b7';
UPDATE public.works SET original_title = COALESCE(NULLIF(btrim(original_title), ''), 'Le Porteur d''histoire') WHERE id = '9ca536a5-4997-40cb-abfb-71e39518e3ac';
UPDATE public.works SET original_title = COALESCE(NULLIF(btrim(original_title), ''), 'Family Album'), title_en = COALESCE(NULLIF(btrim(title_en), ''), 'Family Album') WHERE id = '084276e8-4dd1-41c1-bf47-7da4969eddd5';
UPDATE public.works SET original_title = COALESCE(NULLIF(btrim(original_title), ''), 'Turandot'), title_en = COALESCE(NULLIF(btrim(title_en), ''), 'Turandot') WHERE id = 'de828d85-a691-44fc-a60f-50f7459160f4';
UPDATE public.works SET original_title = COALESCE(NULLIF(btrim(original_title), ''), 'The Witch'), title_en = COALESCE(NULLIF(btrim(title_en), ''), 'The Witch') WHERE id = '31cea82e-854e-4518-948c-f984f4ae465b';
UPDATE public.works SET original_title = COALESCE(NULLIF(btrim(original_title), ''), 'Clyde''s'), title_en = COALESCE(NULLIF(btrim(title_en), ''), 'Clyde''s') WHERE id = '4cb1367b-87e2-4159-bc45-a0dd70428141';
UPDATE public.works SET original_title = COALESCE(NULLIF(btrim(original_title), ''), 'Sheppey'), title_en = COALESCE(NULLIF(btrim(title_en), ''), 'Sheppey') WHERE id = '40fce09b-a8df-4c4b-afd6-09aa56ed16df';
UPDATE public.works SET original_title = COALESCE(NULLIF(btrim(original_title), ''), 'Гроза'), title_en = COALESCE(NULLIF(btrim(title_en), ''), 'The Storm') WHERE id = 'f23664de-a57b-4103-a823-3fa3d9da8591';
UPDATE public.works SET original_title = COALESCE(NULLIF(btrim(original_title), ''), 'Clacson, trombette e pernacchi'), title_en = COALESCE(NULLIF(btrim(title_en), ''), 'Trumpets and Raspberries') WHERE id = '2fa4824c-63c5-4a33-b4da-76f288d70dc3';
UPDATE public.works SET original_title = COALESCE(NULLIF(btrim(original_title), ''), 'Le Labyrinthe'), title_en = COALESCE(NULLIF(btrim(title_en), ''), 'The Labyrinth') WHERE id = '421fdef6-60e4-4fa9-afa6-637893a7e91e';
UPDATE public.works SET original_title = COALESCE(NULLIF(btrim(original_title), ''), 'The Accused'), title_en = COALESCE(NULLIF(btrim(title_en), ''), 'The Accused') WHERE id = '51b82d40-0d0e-4693-bc92-228c46576078';
UPDATE public.works SET original_title = COALESCE(NULLIF(btrim(original_title), ''), 'Royan, la professeure de français') WHERE id = '5acc5289-9212-4ba7-acb8-db522dd22fdc';
UPDATE public.works SET original_title = COALESCE(NULLIF(btrim(original_title), ''), 'Le voci di dentro'), title_en = COALESCE(NULLIF(btrim(title_en), ''), 'Inner Voices') WHERE id = '7d5a7a4c-8877-40cb-87fb-009d7dc5575c';
UPDATE public.works SET original_title = COALESCE(NULLIF(btrim(original_title), ''), 'The Seven Deadly Sins'), title_en = COALESCE(NULLIF(btrim(title_en), ''), 'The Seven Deadly Sins') WHERE id = '64b691a5-9e93-4374-9a3a-a6d2f96a1cba';
UPDATE public.works SET original_title = COALESCE(NULLIF(btrim(original_title), ''), 'Musée haut, musée bas') WHERE id = 'b90415df-2ad6-458d-aa4c-0627babc410f';
UPDATE public.works SET original_title = COALESCE(NULLIF(btrim(original_title), ''), 'Les Larmes d’Œdipe') WHERE id = '45786821-b3ae-4cc4-ab52-9093cc4c6d9b';
UPDATE public.works SET original_title = COALESCE(NULLIF(btrim(original_title), ''), 'The Seven Ages of Man'), title_en = COALESCE(NULLIF(btrim(title_en), ''), 'The Seven Ages of Man') WHERE id = '8621220f-1bb3-4903-960b-ad5aff7dff3b';
UPDATE public.works SET original_title = COALESCE(NULLIF(btrim(original_title), ''), 'Mon ami'), title_en = COALESCE(NULLIF(btrim(title_en), ''), 'My Friend') WHERE id = '5d9a8c4b-2533-47bc-aa22-379ff5810ac1';
UPDATE public.works SET original_title = COALESCE(NULLIF(btrim(original_title), ''), 'Fondre') WHERE id = 'f2deb3b2-6493-4c96-9b42-00078ab8619b';
UPDATE public.works SET original_title = COALESCE(NULLIF(btrim(original_title), ''), 'Der goldene Drache'), title_en = COALESCE(NULLIF(btrim(title_en), ''), 'The Golden Dragon') WHERE id = '1d5c9680-bec0-4cf3-9b53-005a8f2d62ac';
UPDATE public.works SET original_title = COALESCE(NULLIF(btrim(original_title), ''), 'Flüstern in stehenden Zügen') WHERE id = '820b7d5f-47ff-4485-aa3d-1eb83e6b6447';
UPDATE public.works SET original_title = COALESCE(NULLIF(btrim(original_title), ''), 'Deinen Platz in der Welt') WHERE id = '7e516f3f-771a-4dc3-9f0c-10a952cdc389';
UPDATE public.works SET original_title = COALESCE(NULLIF(btrim(original_title), ''), 'Käthe Hermann') WHERE id = '16746aea-e430-42cd-8f27-8077a9d049bf';
UPDATE public.works SET original_title = COALESCE(NULLIF(btrim(original_title), ''), 'Flare Path'), title_en = COALESCE(NULLIF(btrim(title_en), ''), 'Flare Path') WHERE id = '07f0b899-f973-4ee3-81cd-52d2912cc7d5';
UPDATE public.works SET original_title = COALESCE(NULLIF(btrim(original_title), ''), 'Pédagogies de l''échec') WHERE id = '1d530a78-13f2-4fd1-990a-6849100b4f42';
UPDATE public.works SET original_title = COALESCE(NULLIF(btrim(original_title), ''), 'The Deep Blue Sea'), title_en = COALESCE(NULLIF(btrim(title_en), ''), 'The Deep Blue Sea') WHERE id = 'a4b97b02-440c-4e4b-ab0a-fb6a33b733b4';
UPDATE public.works SET original_title = COALESCE(NULLIF(btrim(original_title), ''), 'Голый король'), title_en = COALESCE(NULLIF(btrim(title_en), ''), 'The Naked King') WHERE id = '45bfe653-c2b3-496b-a04d-679e33f1c35e';
UPDATE public.works SET original_title = COALESCE(NULLIF(btrim(original_title), ''), 'Таня'), title_en = COALESCE(NULLIF(btrim(title_en), ''), 'Tanya') WHERE id = 'eac92d9f-4250-4ee9-bc9a-9c57b7c8cfa2';
UPDATE public.works SET original_title = COALESCE(NULLIF(btrim(original_title), ''), 'Les Inséparables') WHERE id = '3658efbb-728b-4d3c-9baf-72d1cdb53ce4';
UPDATE public.works SET original_title = COALESCE(NULLIF(btrim(original_title), ''), 'Au monde') WHERE id = '1bb92163-a51d-43df-8123-5c1e7456cb85';
UPDATE public.works SET original_title = COALESCE(NULLIF(btrim(original_title), ''), 'Le Silence'), title_en = COALESCE(NULLIF(btrim(title_en), ''), 'Silence') WHERE id = 'd2b3b1d4-db88-4273-84e1-bbabb93ea139';
UPDATE public.works SET original_title = COALESCE(NULLIF(btrim(original_title), ''), 'Talley''s Folly'), title_en = COALESCE(NULLIF(btrim(title_en), ''), 'Talley''s Folly') WHERE id = 'f572163c-bb3e-4714-88b1-1041e201a382';
UPDATE public.works SET original_title = COALESCE(NULLIF(btrim(original_title), ''), 'Fernando Krapp hat mir diesen Brief geschrieben') WHERE id = '6f97308c-c9f0-4c1a-8193-d0fcc4802917';
UPDATE public.works SET original_title = COALESCE(NULLIF(btrim(original_title), ''), 'Butcher'), title_en = COALESCE(NULLIF(btrim(title_en), ''), 'Butcher') WHERE id = 'bb3bcf36-4203-4615-bf31-97bd8b37241b';
UPDATE public.works SET original_title = COALESCE(NULLIF(btrim(original_title), ''), 'Migraaaants'), title_en = COALESCE(NULLIF(btrim(title_en), ''), 'Migraaaants') WHERE id = 'b2baafbf-392c-4062-8d66-2180e46f75f9';
UPDATE public.works SET original_title = COALESCE(NULLIF(btrim(original_title), ''), 'Six Degrees of Separation'), title_en = COALESCE(NULLIF(btrim(title_en), ''), 'Six Degrees of Separation') WHERE id = '2a2fb65a-dd6a-43c1-9e80-b8beb5dfa76c';
UPDATE public.works SET original_title = COALESCE(NULLIF(btrim(original_title), ''), 'The Adding Machine'), title_en = COALESCE(NULLIF(btrim(title_en), ''), 'The Adding Machine') WHERE id = 'bda60c76-9039-4d71-b704-a7876f1e9271';
UPDATE public.works SET original_title = COALESCE(NULLIF(btrim(original_title), ''), 'The Dining Room'), title_en = COALESCE(NULLIF(btrim(title_en), ''), 'The Dining Room') WHERE id = '5741bb08-cb0c-4f84-ac8c-b0b71a88a594';
UPDATE public.works SET original_title = COALESCE(NULLIF(btrim(original_title), ''), '... but the clouds ...'), title_en = COALESCE(NULLIF(btrim(title_en), ''), '... but the clouds ...') WHERE id = '8eee31b3-dc08-4087-9326-a4388fef80fd';
UPDATE public.works SET original_title = COALESCE(NULLIF(btrim(original_title), ''), 'The Invisible Hand'), title_en = COALESCE(NULLIF(btrim(title_en), ''), 'The Invisible Hand') WHERE id = '151b2885-fd18-423e-be1c-ee9fa716edce';
UPDATE public.works SET original_title = COALESCE(NULLIF(btrim(original_title), ''), 'Seascape with Sharks and Dancer'), title_en = COALESCE(NULLIF(btrim(title_en), ''), 'Seascape with Sharks and Dancer') WHERE id = 'd9214c04-787d-484f-9905-3f6bea079999';
UPDATE public.works SET original_title = COALESCE(NULLIF(btrim(original_title), ''), 'The Confidential Clerk'), title_en = COALESCE(NULLIF(btrim(title_en), ''), 'The Confidential Clerk') WHERE id = '37650744-3817-4495-9e9b-5ba9b877ce66';
UPDATE public.works SET original_title = COALESCE(NULLIF(btrim(original_title), ''), 'The News from St. Petersburg'), title_en = COALESCE(NULLIF(btrim(title_en), ''), 'The News from St. Petersburg') WHERE id = 'a221290c-5d53-434d-aa79-0bbf769b85b4';
UPDATE public.works SET original_title = COALESCE(NULLIF(btrim(original_title), ''), 'R.U.R.'), title_en = COALESCE(NULLIF(btrim(title_en), ''), 'R.U.R.') WHERE id = 'fb64fe64-41ca-48fc-a520-5be004a01f3f';
UPDATE public.works SET original_title = COALESCE(NULLIF(btrim(original_title), ''), 'Golden Boy'), title_en = COALESCE(NULLIF(btrim(title_en), ''), 'Golden Boy') WHERE id = '53fe21bf-ce28-44e6-bbbd-d20361ccc0b2';
UPDATE public.works SET original_title = COALESCE(NULLIF(btrim(original_title), ''), 'Draußen vor der Tür'), title_en = COALESCE(NULLIF(btrim(title_en), ''), 'The Man Outside') WHERE id = '83831a2a-8b8e-4627-b398-b29974d7ae99';
UPDATE public.works SET original_title = COALESCE(NULLIF(btrim(original_title), ''), 'Tóték'), title_en = COALESCE(NULLIF(btrim(title_en), ''), 'The Tót Family') WHERE id = '2fbcc4d8-765a-4404-9272-3cad4f00e395';
UPDATE public.works SET original_title = COALESCE(NULLIF(btrim(original_title), ''), 'Hochwasser'), title_en = COALESCE(NULLIF(btrim(title_en), ''), 'Flood') WHERE id = 'f1e48d70-35e8-4d49-920c-e2f8af551921';
UPDATE public.works SET original_title = COALESCE(NULLIF(btrim(original_title), ''), 'Von morgens bis mitternachts'), title_en = COALESCE(NULLIF(btrim(title_en), ''), 'From Morn to Midnight') WHERE id = '116253c9-24de-49d4-bc1b-d85dcb5f58bb';
UPDATE public.works SET original_title = COALESCE(NULLIF(btrim(original_title), ''), 'Uncle Tom''s Cabin'), title_en = COALESCE(NULLIF(btrim(title_en), ''), 'Uncle Tom''s Cabin') WHERE id = 'cfa85eb1-8482-4e90-9890-0e13872c8057';
UPDATE public.works SET original_title = COALESCE(NULLIF(btrim(original_title), ''), 'The Experiment'), title_en = COALESCE(NULLIF(btrim(title_en), ''), 'The Experiment') WHERE id = '51083658-ff17-4614-b15b-96b84b1a5739';
UPDATE public.works SET original_title = COALESCE(NULLIF(btrim(original_title), ''), 'L''Homme-poubelle') WHERE id = '06796937-b805-43c3-8a1c-d17fa8c44dee';
UPDATE public.works SET original_title = COALESCE(NULLIF(btrim(original_title), ''), 'Anna in the Tropics'), title_en = COALESCE(NULLIF(btrim(title_en), ''), 'Anna in the Tropics') WHERE id = 'e1ed773b-29fd-4d10-af86-35d412aa3de3';
UPDATE public.works SET original_title = COALESCE(NULLIF(btrim(original_title), ''), 'Oh Dad, Poor Dad, Mamma’s Hung You in the Closet and I’m Feelin’ So Sad'), title_en = COALESCE(NULLIF(btrim(title_en), ''), 'Oh Dad, Poor Dad, Mamma’s Hung You in the Closet and I’m Feelin’ So Sad') WHERE id = '7ab03031-037b-42c9-8a16-b942ab1ee14d';
UPDATE public.works SET original_title = COALESCE(NULLIF(btrim(original_title), ''), 'Изобретение Вальса'), title_en = COALESCE(NULLIF(btrim(title_en), ''), 'The Waltz Invention') WHERE id = 'e998de97-ad46-4b38-b9a4-d036e7979911';
UPDATE public.works SET original_title = COALESCE(NULLIF(btrim(original_title), ''), 'Orquídeas a la luz de la luna'), title_en = COALESCE(NULLIF(btrim(title_en), ''), 'Orchids in the Moonlight') WHERE id = '1fdce666-88e6-4766-9669-24b6d6b12819';
UPDATE public.works SET original_title = COALESCE(NULLIF(btrim(original_title), ''), 'Equus'), title_en = COALESCE(NULLIF(btrim(title_en), ''), 'Equus') WHERE id = 'c5dd4838-681b-41bf-82b3-edf1ba92dc3f';
UPDATE public.works SET original_title = COALESCE(NULLIF(btrim(original_title), ''), 'Ondine'), title_en = COALESCE(NULLIF(btrim(title_en), ''), 'Ondine') WHERE id = '9339186e-3c87-4947-a494-9cfc48c553a3';
UPDATE public.works SET original_title = COALESCE(NULLIF(btrim(original_title), ''), 'Sleuth'), title_en = COALESCE(NULLIF(btrim(title_en), ''), 'Sleuth') WHERE id = '7af89f0d-d652-46b6-8bf3-e8205171ed77';
UPDATE public.works SET original_title = COALESCE(NULLIF(btrim(original_title), ''), 'Topdog/Underdog'), title_en = COALESCE(NULLIF(btrim(title_en), ''), 'Topdog/Underdog') WHERE id = 'f3e87133-65ea-40dc-ad5f-8c0ae43186af';
UPDATE public.works SET original_title = COALESCE(NULLIF(btrim(original_title), ''), 'The Lady from the Sea'), title_en = COALESCE(NULLIF(btrim(title_en), ''), 'The Lady from the Sea') WHERE id = 'c03de684-938e-41f9-b665-d0748df3cf96';
UPDATE public.works SET original_title = COALESCE(NULLIF(btrim(original_title), ''), 'Dead End'), title_en = COALESCE(NULLIF(btrim(title_en), ''), 'Dead End') WHERE id = '498b29ac-8213-4249-adc4-2bac5e51a01f';
UPDATE public.works SET original_title = COALESCE(NULLIF(btrim(original_title), ''), 'The Best Daddy'), title_en = COALESCE(NULLIF(btrim(title_en), ''), 'The Best Daddy') WHERE id = '5faf15ea-0b83-44ce-a761-f4661481f5d5';
UPDATE public.works SET original_title = COALESCE(NULLIF(btrim(original_title), ''), 'The Best Year of My Life'), title_en = COALESCE(NULLIF(btrim(title_en), ''), 'The Best Year of My Life') WHERE id = '8836d8fd-8283-47cc-abac-1327feb4d5ab';
UPDATE public.works SET original_title = COALESCE(NULLIF(btrim(original_title), ''), 'Let Us Go Out into the Starry Night'), title_en = COALESCE(NULLIF(btrim(title_en), ''), 'Let Us Go Out into the Starry Night') WHERE id = '7583edb9-f992-400c-a016-2e7b69e98eb5';
UPDATE public.works SET original_title = COALESCE(NULLIF(btrim(original_title), ''), 'Die Plebejer proben den Aufstand'), title_en = COALESCE(NULLIF(btrim(title_en), ''), 'The Plebeians Rehearse the Uprising') WHERE id = '911abf6d-d15f-476e-b577-d04385be4ed0';
UPDATE public.works SET original_title = COALESCE(NULLIF(btrim(original_title), ''), 'Stones in His Pockets'), title_en = COALESCE(NULLIF(btrim(title_en), ''), 'Stones in His Pockets') WHERE id = 'f0eab39f-1165-4e38-96af-883683a75ed7';
UPDATE public.works SET original_title = COALESCE(NULLIF(btrim(original_title), ''), 'The Query'), title_en = COALESCE(NULLIF(btrim(title_en), ''), 'The Query') WHERE id = '49a2bd26-7081-4a92-802e-517359ee4080';
UPDATE public.works SET original_title = COALESCE(NULLIF(btrim(original_title), ''), 'Pinocchia') WHERE id = '31e7db7b-00a9-4efb-b383-6c5b6f4f3585';
UPDATE public.works SET original_title = COALESCE(NULLIF(btrim(original_title), ''), 'Darkness Like a Dream'), title_en = COALESCE(NULLIF(btrim(title_en), ''), 'Darkness Like a Dream') WHERE id = '30fb5b77-6c72-4d4d-9ba4-6c21acaacc3c';
UPDATE public.works SET original_title = COALESCE(NULLIF(btrim(original_title), ''), 'The Strong Breed'), title_en = COALESCE(NULLIF(btrim(title_en), ''), 'The Strong Breed') WHERE id = 'fb94df01-e46a-4e7e-bf75-362cf24421ce';
UPDATE public.works SET original_title = COALESCE(NULLIF(btrim(original_title), ''), 'Il Rosario'), title_en = COALESCE(NULLIF(btrim(title_en), ''), 'The Rosary') WHERE id = '93bab14a-0475-481b-9815-9f250ac25cdd';
UPDATE public.works SET original_title = COALESCE(NULLIF(btrim(original_title), ''), 'U bent mijn moeder'), title_en = COALESCE(NULLIF(btrim(title_en), ''), 'You Are My Mother') WHERE id = 'c7a48c21-93b1-48d9-9671-c5eda421fbc9';
UPDATE public.works SET original_title = COALESCE(NULLIF(btrim(original_title), ''), 'The Tarantino Variation'), title_en = COALESCE(NULLIF(btrim(title_en), ''), 'The Tarantino Variation') WHERE id = '591e98b5-9196-48ab-8640-d4d9cdd081b3';
UPDATE public.works SET original_title = COALESCE(NULLIF(btrim(original_title), ''), 'The Cripple of Inishmaan'), title_en = COALESCE(NULLIF(btrim(title_en), ''), 'The Cripple of Inishmaan') WHERE id = '979ea8a5-93a9-41cb-8b4b-addd780a1386';
UPDATE public.works SET original_title = COALESCE(NULLIF(btrim(original_title), ''), 'Things That Go Bump in the Night'), title_en = COALESCE(NULLIF(btrim(title_en), ''), 'Things That Go Bump in the Night') WHERE id = 'faf25eb8-4f2f-413d-8cdf-da44dc904997';
UPDATE public.works SET original_title = COALESCE(NULLIF(btrim(original_title), ''), 'The Playboy of the Western World'), title_en = COALESCE(NULLIF(btrim(title_en), ''), 'The Playboy of the Western World') WHERE id = '0d94eebb-8021-4e99-81e5-9aa67ba70b1b';
UPDATE public.works SET original_title = COALESCE(NULLIF(btrim(original_title), ''), 'The Curious Savage'), title_en = COALESCE(NULLIF(btrim(title_en), ''), 'The Curious Savage') WHERE id = '63100ca5-21f4-4692-a65a-537da8cffc63';
UPDATE public.works SET original_title = COALESCE(NULLIF(btrim(original_title), ''), 'Good to Know You'), title_en = COALESCE(NULLIF(btrim(title_en), ''), 'Good to Know You') WHERE id = 'cfb66c26-f0c2-4f87-ad57-5c62a383c429';
UPDATE public.works SET original_title = COALESCE(NULLIF(btrim(original_title), ''), 'The Danube'), title_en = COALESCE(NULLIF(btrim(title_en), ''), 'The Danube') WHERE id = '2dd71bd9-8f99-4268-9d9e-9bca35ed7e18';
UPDATE public.works SET original_title = COALESCE(NULLIF(btrim(original_title), ''), 'The Star-Spangled Girl'), title_en = COALESCE(NULLIF(btrim(title_en), ''), 'The Star-Spangled Girl') WHERE id = '9bac32a5-68ae-4de5-870e-39590fe30734';
UPDATE public.works SET original_title = COALESCE(NULLIF(btrim(original_title), ''), 'Sur le quai') WHERE id = '717ba84e-272f-4d4f-9f99-5711e7a36265';
UPDATE public.works SET original_title = COALESCE(NULLIF(btrim(original_title), ''), 'Drama'), title_en = COALESCE(NULLIF(btrim(title_en), ''), 'Drama') WHERE id = 'c649d691-3169-4d62-8b7a-52cc905545a2';
UPDATE public.works SET original_title = COALESCE(NULLIF(btrim(original_title), ''), 'Dr. Kheal'), title_en = COALESCE(NULLIF(btrim(title_en), ''), 'Dr. Kheal') WHERE id = '3116c1ed-4ed1-47c4-8735-e4d49029469d';
UPDATE public.works SET original_title = COALESCE(NULLIF(btrim(original_title), ''), 'Heartless'), title_en = COALESCE(NULLIF(btrim(title_en), ''), 'Heartless') WHERE id = '796e9b73-ae82-4595-a642-16fbc6448ef1';
UPDATE public.works SET original_title = COALESCE(NULLIF(btrim(original_title), ''), 'All''uscita'), title_en = COALESCE(NULLIF(btrim(title_en), ''), 'At the Gate') WHERE id = 'a55df865-a000-473d-ba4b-5b143d7d38c1';
UPDATE public.works SET original_title = COALESCE(NULLIF(btrim(original_title), ''), 'La Dent') WHERE id = '97239b85-895d-4258-aff6-13c2b4b9769c';
UPDATE public.works SET original_title = COALESCE(NULLIF(btrim(original_title), ''), 'Radio Golf'), title_en = COALESCE(NULLIF(btrim(title_en), ''), 'Radio Golf') WHERE id = 'ec9044f3-43b5-41da-9d9c-3a45c4087315';
UPDATE public.works SET original_title = COALESCE(NULLIF(btrim(original_title), ''), 'Неудачный день') WHERE id = '6d4060a6-b94c-48bc-981e-d66323a00226';
UPDATE public.works SET original_title = COALESCE(NULLIF(btrim(original_title), ''), 'Riverside Drive'), title_en = COALESCE(NULLIF(btrim(title_en), ''), 'Riverside Drive') WHERE id = '657fc804-2fbd-4a24-ba13-4f45db99a39f';
UPDATE public.works SET original_title = COALESCE(NULLIF(btrim(original_title), ''), 'Baglady'), title_en = COALESCE(NULLIF(btrim(title_en), ''), 'Baglady') WHERE id = '058b9224-3b94-4ac6-b534-144146816e67';
UPDATE public.works SET original_title = COALESCE(NULLIF(btrim(original_title), ''), 'Wit'), title_en = COALESCE(NULLIF(btrim(title_en), ''), 'Wit') WHERE id = '960c8597-918e-4895-a0d4-1d3f141a037f';
UPDATE public.works SET original_title = COALESCE(NULLIF(btrim(original_title), ''), 'Red Again'), title_en = COALESCE(NULLIF(btrim(title_en), ''), 'Red Again') WHERE id = 'd65098f1-89f3-465c-a703-505ce0b68273';
UPDATE public.works SET original_title = COALESCE(NULLIF(btrim(original_title), ''), 'The Journey of the Fifth Horse'), title_en = COALESCE(NULLIF(btrim(title_en), ''), 'The Journey of the Fifth Horse') WHERE id = '6e42b8d8-0504-429a-a8d2-19071d1efcab';
UPDATE public.works SET original_title = COALESCE(NULLIF(btrim(original_title), ''), 'No Skronking'), title_en = COALESCE(NULLIF(btrim(title_en), ''), 'No Skronking') WHERE id = 'e0738040-c615-4623-8b28-8f147e421c55';
UPDATE public.works SET original_title = COALESCE(NULLIF(btrim(original_title), ''), 'Three Days of Rain'), title_en = COALESCE(NULLIF(btrim(title_en), ''), 'Three Days of Rain') WHERE id = 'e53de766-10bb-4d94-9621-830300b2893a';
UPDATE public.works SET original_title = COALESCE(NULLIF(btrim(original_title), ''), 'Goodnight Desdemona (Good Morning Juliet)'), title_en = COALESCE(NULLIF(btrim(title_en), ''), 'Goodnight Desdemona (Good Morning Juliet)') WHERE id = 'a2b31646-6b44-4f9a-8edb-2f61cdd940cf';
UPDATE public.works SET original_title = COALESCE(NULLIF(btrim(original_title), ''), 'Doubt'), title_en = COALESCE(NULLIF(btrim(title_en), ''), 'Doubt') WHERE id = '665c813c-4493-43a0-8a70-63258fd8e22d';
UPDATE public.works SET original_title = COALESCE(NULLIF(btrim(original_title), ''), 'Die Verfolgung und Ermordung Jean Paul Marats dargestellt durch die Schauspielgruppe des Hospizes zu Charenton unter Anleitung des Herrn de Sade'), title_en = COALESCE(NULLIF(btrim(title_en), ''), 'Marat/Sade') WHERE id = '12b37066-f76d-46d1-a65f-20659d6b8ba2';
UPDATE public.works SET original_title = COALESCE(NULLIF(btrim(original_title), ''), 'Die Verfolgung und Ermordung Jean Paul Marats dargestellt durch die Schauspielgruppe des Hospizes zu Charenton unter Anleitung des Herrn de Sade'), title_en = COALESCE(NULLIF(btrim(title_en), ''), 'Marat/Sade') WHERE id = '706b74ab-b218-45eb-ad16-b1b454ee92b4';
UPDATE public.works SET original_title = COALESCE(NULLIF(btrim(original_title), ''), 'My Apology'), title_en = COALESCE(NULLIF(btrim(title_en), ''), 'My Apology') WHERE id = '90c74b4a-4387-451f-86d2-0942f8ca32ec';
UPDATE public.works SET original_title = COALESCE(NULLIF(btrim(original_title), ''), 'Tone Clusters'), title_en = COALESCE(NULLIF(btrim(title_en), ''), 'Tone Clusters') WHERE id = 'e5f1824f-2bf5-494a-9e01-15318a9e7aa5';
UPDATE public.works SET original_title = COALESCE(NULLIF(btrim(original_title), ''), 'New Skin for the Old Ceremony'), title_en = COALESCE(NULLIF(btrim(title_en), ''), 'New Skin for the Old Ceremony') WHERE id = '0a06ff13-d849-4b38-999d-a869ec6e4ff1';
UPDATE public.works SET original_title = COALESCE(NULLIF(btrim(original_title), ''), 'The Sneeze'), title_en = COALESCE(NULLIF(btrim(title_en), ''), 'The Sneeze') WHERE id = '6d1ec486-3fe6-4692-a597-8dcfad73c145';
UPDATE public.works SET original_title = COALESCE(NULLIF(btrim(original_title), ''), 'Les Bâtisseurs d''empire'), title_en = COALESCE(NULLIF(btrim(title_en), ''), 'The Empire Builders') WHERE id = '8adff5c5-84d8-4aff-a8e0-fed3484d3770';
UPDATE public.works SET original_title = COALESCE(NULLIF(btrim(original_title), ''), 'Wild Goose'), title_en = COALESCE(NULLIF(btrim(title_en), ''), 'Wild Goose') WHERE id = '6c14fe70-abe4-43cb-b233-7f5da5768479';
UPDATE public.works SET original_title = COALESCE(NULLIF(btrim(original_title), ''), 'The Lonesome West'), title_en = COALESCE(NULLIF(btrim(title_en), ''), 'The Lonesome West') WHERE id = 'a2596683-270c-4d05-9a3b-29dbb62bfe0f';
UPDATE public.works SET original_title = COALESCE(NULLIF(btrim(original_title), ''), 'Nur eine Scheibe Brot') WHERE id = '79871332-9fb2-4e2a-8ff6-e8ef7320b48f';
UPDATE public.works SET original_title = COALESCE(NULLIF(btrim(original_title), ''), 'Kafka in Bed'), title_en = COALESCE(NULLIF(btrim(title_en), ''), 'Kafka in Bed') WHERE id = 'ec30b41a-aec6-4ef1-bfa5-c352a5453a64';
UPDATE public.works SET original_title = COALESCE(NULLIF(btrim(original_title), ''), 'Chez Pulchérie') WHERE id = '3fe5b86c-3234-4429-b4ed-0c347b48b97c';
UPDATE public.works SET original_title = COALESCE(NULLIF(btrim(original_title), ''), 'Copenhagen'), title_en = COALESCE(NULLIF(btrim(title_en), ''), 'Copenhagen') WHERE id = '937fa17b-4304-4519-a796-7546ccb0d393';
UPDATE public.works SET original_title = COALESCE(NULLIF(btrim(original_title), ''), 'Zahradní slavnost'), title_en = COALESCE(NULLIF(btrim(title_en), ''), 'The Garden Party') WHERE id = 'c013e7e8-8b15-4b19-9570-ee23a2b7fc23';
UPDATE public.works SET original_title = COALESCE(NULLIF(btrim(original_title), ''), 'Marconi, se non mi ricordo male') WHERE id = 'eff434e5-98f6-4920-8364-cc0debc15b19';
UPDATE public.works SET original_title = COALESCE(NULLIF(btrim(original_title), ''), 'L''Écharde') WHERE id = 'a85c25b8-f308-4ede-bdb1-63610f48c3ac';
UPDATE public.works SET original_title = COALESCE(NULLIF(btrim(original_title), ''), 'Dissident, il va sans dire') WHERE id = '097f4446-6c16-4520-bee2-c3bad0b01a98';
UPDATE public.works SET original_title = COALESCE(NULLIF(btrim(original_title), ''), 'Il giuoco delle parti'), title_en = COALESCE(NULLIF(btrim(title_en), ''), 'The Rules of the Game') WHERE id = 'c07f812e-9d7d-4cb2-84d1-c80915fb35da';
UPDATE public.works SET original_title = COALESCE(NULLIF(btrim(original_title), ''), 'School'), title_en = COALESCE(NULLIF(btrim(title_en), ''), 'School') WHERE id = '00dafb1b-5576-4058-b3c4-5650de920044';
UPDATE public.works SET original_title = COALESCE(NULLIF(btrim(original_title), ''), 'Medea'), title_en = COALESCE(NULLIF(btrim(title_en), ''), 'Medea') WHERE id = '13382208-2c96-4175-8d1d-1b5554a6aef2';
UPDATE public.works SET original_title = COALESCE(NULLIF(btrim(original_title), ''), 'I''m Not Rappaport'), title_en = COALESCE(NULLIF(btrim(title_en), ''), 'I''m Not Rappaport') WHERE id = '0e8718bc-dba5-4da1-b438-d48d75df3248';
UPDATE public.works SET original_title = COALESCE(NULLIF(btrim(original_title), ''), 'A Sermon'), title_en = COALESCE(NULLIF(btrim(title_en), ''), 'A Sermon') WHERE id = 'd39d6cb5-8c86-4f03-9b1b-b1f96d607669';
UPDATE public.works SET original_title = COALESCE(NULLIF(btrim(original_title), ''), 'A Lady of Letters'), title_en = COALESCE(NULLIF(btrim(title_en), ''), 'A Lady of Letters') WHERE id = '886de3b3-a711-4dcd-8553-19b27287813d';
UPDATE public.works SET original_title = COALESCE(NULLIF(btrim(original_title), ''), 'Nobody''s Perfect: Billy Wilder, A Personal Biography'), title_en = COALESCE(NULLIF(btrim(title_en), ''), 'Nobody''s Perfect') WHERE id = 'b604c164-63c9-40c2-a8f2-4a642b9f4988';
UPDATE public.works SET original_title = COALESCE(NULLIF(btrim(original_title), ''), 'Nobody''s Perfect: Billy Wilder, A Personal Biography'), title_en = COALESCE(NULLIF(btrim(title_en), ''), 'Nobody''s Perfect') WHERE id = '30c87679-fef2-4da2-860f-1baf3e5304fe';
UPDATE public.works SET original_title = COALESCE(NULLIF(btrim(original_title), ''), 'Vanya and Sonia and Masha and Spike'), title_en = COALESCE(NULLIF(btrim(title_en), ''), 'Vanya and Sonia and Masha and Spike') WHERE id = '732ed2f5-be1f-482b-b794-cec07c8bd585';
UPDATE public.works SET original_title = COALESCE(NULLIF(btrim(original_title), ''), 'La tortura'), title_en = COALESCE(NULLIF(btrim(title_en), ''), 'The Torture') WHERE id = 'f96efe10-ab33-4ff9-9495-909f1732a2ad';
UPDATE public.works SET original_title = COALESCE(NULLIF(btrim(original_title), ''), 'When I Was a Little Girl and My Mother Didn''t Want Me'), title_en = COALESCE(NULLIF(btrim(title_en), ''), 'When I Was a Little Girl and My Mother Didn''t Want Me') WHERE id = 'bcc2df04-df53-43c8-aca1-fb3feb2f47b1';
UPDATE public.works SET original_title = COALESCE(NULLIF(btrim(original_title), ''), 'Accordez vos violons') WHERE id = 'e590df56-1339-459f-9156-7383e4923a39';
UPDATE public.works SET original_title = COALESCE(NULLIF(btrim(original_title), ''), 'En scène pour le Un') WHERE id = '0790e06a-35d2-46d4-96ca-aed7221e0433';
UPDATE public.works SET title_en = COALESCE(NULLIF(btrim(title_en), ''), 'Death of Yazdgerd') WHERE id = 'b8b35452-499e-40e8-babc-4b2fba1ae8e2';
UPDATE public.works SET title_en = COALESCE(NULLIF(btrim(title_en), ''), 'The Eighth Voyage of Sinbad') WHERE id = '8ec81cf9-2b66-4f8d-b9e8-d56a52c414ed';
UPDATE public.works SET title_en = COALESCE(NULLIF(btrim(title_en), ''), 'The Night of the Thousandth Year') WHERE id = '8e256770-1349-4b1e-882f-3126c3af9408';
UPDATE public.works SET title_en = COALESCE(NULLIF(btrim(title_en), ''), 'Memoirs of the Actor in a Supporting Role') WHERE id = 'bfe3512e-df8c-4c61-acab-ea42dff9ade6';
UPDATE public.works SET title_en = COALESCE(NULLIF(btrim(title_en), ''), 'Four Boxes') WHERE id = '63be1a47-dc59-4bc2-986b-d43eb758120f';
UPDATE public.works SET title_en = COALESCE(NULLIF(btrim(title_en), ''), 'Four Boxes') WHERE id = '229208a2-eaba-487a-ab52-5ce94276d4f7';
UPDATE public.works SET title_en = COALESCE(NULLIF(btrim(title_en), ''), 'Kalat Claimed') WHERE id = 'bab73ef6-5081-48dd-8d5e-bcce98f1c001';
UPDATE public.works SET title_en = COALESCE(NULLIF(btrim(title_en), ''), 'The Sacrifice of Senemar') WHERE id = '2497b35c-f22f-42b5-a735-1a9366502cc8';
UPDATE public.works SET title_en = COALESCE(NULLIF(btrim(title_en), ''), 'Afra, or the Day Is Passing') WHERE id = '3a1f4216-4fcf-4b45-8f6a-3047a5472b80';
UPDATE public.works SET title_en = COALESCE(NULLIF(btrim(title_en), ''), 'Pahlavan Akbar Dies') WHERE id = '6a0affa3-783f-43c1-80ef-d3c8f9b1fa7f';
UPDATE public.works SET title_en = COALESCE(NULLIF(btrim(title_en), ''), 'The Child') WHERE id = '56a5392b-686c-4459-b760-456d73f68b62';
UPDATE public.works SET title_en = COALESCE(NULLIF(btrim(title_en), ''), 'Home') WHERE id = '0b9268c2-72a7-4350-9012-bf3d7575eebc';
UPDATE public.works SET title_en = COALESCE(NULLIF(btrim(title_en), ''), 'Sky Horses Rain Ashes') WHERE id = 'e4994f44-a571-4582-93f2-50596c71ddcf';
UPDATE public.works SET title_en = COALESCE(NULLIF(btrim(title_en), ''), 'Sleeping in an Empty Cup') WHERE id = '36b3489c-e0d8-4662-8aa6-d800a690da41';
UPDATE public.works SET title_en = COALESCE(NULLIF(btrim(title_en), ''), 'The Language of Wild Berries') WHERE id = 'f8316ab2-d7cc-40fc-8450-64aabc64ebb5';
UPDATE public.works SET title_en = COALESCE(NULLIF(btrim(title_en), ''), 'Oblivion') WHERE id = 'ce18758b-b316-42b5-9713-847fbd2bf7f2';
UPDATE public.works SET title_en = COALESCE(NULLIF(btrim(title_en), ''), 'Bird of Dawn') WHERE id = '4c476ec0-4616-4c11-90a9-8e5f79b8e8ed';
UPDATE public.works SET title_en = COALESCE(NULLIF(btrim(title_en), ''), 'The Dance of Mares') WHERE id = '847b2c4f-fe6f-4b78-9958-0f90ad533fc5';
UPDATE public.works SET title_en = COALESCE(NULLIF(btrim(title_en), ''), 'The Angel of History') WHERE id = '6e9e6b29-d716-442d-bb02-1731f79f24b9';
UPDATE public.works SET title_en = COALESCE(NULLIF(btrim(title_en), ''), 'The Fourth Wall') WHERE id = '05e73ae9-66f7-42f9-bb56-be2a0af12567';
UPDATE public.works SET title_en = COALESCE(NULLIF(btrim(title_en), ''), 'Recent Experiences') WHERE id = 'a911cdd3-aff7-40c6-bd61-8d292d3626f9';
UPDATE public.works SET title_en = COALESCE(NULLIF(btrim(title_en), ''), 'O Fool! O Fooled!') WHERE id = '2dd286d1-c524-4f72-937a-bd88bf5536b2';
UPDATE public.works SET title_en = COALESCE(NULLIF(btrim(title_en), ''), 'Dictation and Angle') WHERE id = 'b1623caa-045e-4d4a-be6d-cc8404d51bbf';
UPDATE public.works SET title_en = COALESCE(NULLIF(btrim(title_en), ''), 'An Eye for an Eye') WHERE id = 'be8f00e6-9d61-48ea-8b84-1ab9486049d4';
UPDATE public.works SET title_en = COALESCE(NULLIF(btrim(title_en), ''), 'The Vase') WHERE id = '9b18fa26-494d-4675-b56f-a75ba72b02bd';
UPDATE public.works SET title_en = COALESCE(NULLIF(btrim(title_en), ''), 'City of Tales') WHERE id = '19cf9340-56b2-43ec-9257-888de7509c7d';
UPDATE public.works SET title_en = COALESCE(NULLIF(btrim(title_en), ''), 'The Butterfly') WHERE id = '5e733e0c-2ff4-4084-ae3d-335e61a19336';
UPDATE public.works SET original_title = COALESCE(NULLIF(btrim(original_title), ''), 'La caccia al lupo'), title_en = COALESCE(NULLIF(btrim(title_en), ''), 'The Wolf Hunt') WHERE id = '42ff60a1-f3d6-4abf-8841-7ae3284a14a3';
UPDATE public.works SET original_title = COALESCE(NULLIF(btrim(original_title), ''), 'The Rats'), title_en = COALESCE(NULLIF(btrim(title_en), ''), 'The Rats') WHERE id = '09294d4c-4f21-4bbb-ab25-7b5c5fea5a67';
UPDATE public.works SET original_title = COALESCE(NULLIF(btrim(original_title), ''), 'La caccia alla volpe'), title_en = COALESCE(NULLIF(btrim(title_en), ''), 'The Fox Hunt') WHERE id = 'e17a9147-3dcf-448e-b0ca-ef5c11614074';
