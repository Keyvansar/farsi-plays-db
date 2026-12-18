-- Auto-generated non-destructive Wikidata/Wikipedia works enrichment.
-- Strictly updates NULL/blank fields on existing works and inserts missing Wikipedia links.
BEGIN;

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '77c8d5d4-ffb2-4826-a73f-64b0f6fed9bc', 'https://fa.wikipedia.org/wiki/%D8%AE%D8%A7%D9%86%D9%87_%D8%A8%D8%B1%D9%86%D8%A7%D8%B1%D8%AF%D8%A7_%D8%A2%D9%84%D8%A8%D8%A7', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '77c8d5d4-ffb2-4826-a73f-64b0f6fed9bc')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '77c8d5d4-ffb2-4826-a73f-64b0f6fed9bc' AND url = 'https://fa.wikipedia.org/wiki/%D8%AE%D8%A7%D9%86%D9%87_%D8%A8%D8%B1%D9%86%D8%A7%D8%B1%D8%AF%D8%A7_%D8%A2%D9%84%D8%A8%D8%A7');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '76414a32-d9e7-4213-8782-1d676f63b6c4', 'https://fa.wikipedia.org/wiki/%D8%AE%D8%A7%D9%86%D9%87_%D8%A8%D8%B1%D9%86%D8%A7%D8%B1%D8%AF%D8%A7_%D8%A2%D9%84%D8%A8%D8%A7', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '76414a32-d9e7-4213-8782-1d676f63b6c4')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '76414a32-d9e7-4213-8782-1d676f63b6c4' AND url = 'https://fa.wikipedia.org/wiki/%D8%AE%D8%A7%D9%86%D9%87_%D8%A8%D8%B1%D9%86%D8%A7%D8%B1%D8%AF%D8%A7_%D8%A2%D9%84%D8%A8%D8%A7');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '2e5b5dfa-16ba-43ab-9617-1421f30faaa6', 'https://fa.wikipedia.org/wiki/%D8%AE%D8%A7%D9%86%D9%87_%D8%A8%D8%B1%D9%86%D8%A7%D8%B1%D8%AF%D8%A7_%D8%A2%D9%84%D8%A8%D8%A7', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '2e5b5dfa-16ba-43ab-9617-1421f30faaa6')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '2e5b5dfa-16ba-43ab-9617-1421f30faaa6' AND url = 'https://fa.wikipedia.org/wiki/%D8%AE%D8%A7%D9%86%D9%87_%D8%A8%D8%B1%D9%86%D8%A7%D8%B1%D8%AF%D8%A7_%D8%A2%D9%84%D8%A8%D8%A7');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '5a420b1b-6e0a-46f2-84e3-4ee98f5ea809', 'https://fa.wikipedia.org/wiki/%D8%B4%D8%A8_%D8%A7%DB%8C%DA%AF%D9%88%D8%A7%D9%86%D8%A7', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '5a420b1b-6e0a-46f2-84e3-4ee98f5ea809')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '5a420b1b-6e0a-46f2-84e3-4ee98f5ea809' AND url = 'https://fa.wikipedia.org/wiki/%D8%B4%D8%A8_%D8%A7%DB%8C%DA%AF%D9%88%D8%A7%D9%86%D8%A7');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'f30aaba7-54d0-4e32-9b48-e7d54c70c809', 'https://en.wikipedia.org/wiki/Nathan_the_Wise', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'f30aaba7-54d0-4e32-9b48-e7d54c70c809')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'f30aaba7-54d0-4e32-9b48-e7d54c70c809' AND url = 'https://en.wikipedia.org/wiki/Nathan_the_Wise');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '26ef3cc3-562d-4075-b2fc-0b9a58f7b951', 'https://en.wikipedia.org/wiki/Sotoba_Komachi_(Mishima)', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '26ef3cc3-562d-4075-b2fc-0b9a58f7b951')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '26ef3cc3-562d-4075-b2fc-0b9a58f7b951' AND url = 'https://en.wikipedia.org/wiki/Sotoba_Komachi_(Mishima)');

-- طبل ابریشمی (Q3677279)
UPDATE public.works
SET written_year = COALESCE(written_year, 1956),
    written_year_calendar = CASE WHEN written_year IS NULL AND NULLIF(BTRIM(written_year_calendar), '') IS NULL THEN 'gregorian' ELSE written_year_calendar END
WHERE id = 'b31cd899-51b9-48a6-ba02-a930c2bd6a48';

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '3eed24ba-86c5-43d9-9aa3-0e16b29bcc4e', 'https://en.wikipedia.org/wiki/Five_Modern_Noh_Plays', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '3eed24ba-86c5-43d9-9aa3-0e16b29bcc4e')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '3eed24ba-86c5-43d9-9aa3-0e16b29bcc4e' AND url = 'https://en.wikipedia.org/wiki/Five_Modern_Noh_Plays');

-- حکومت نظامی (Q1192449)
UPDATE public.works
SET written_year = COALESCE(written_year, 1948),
    written_year_calendar = CASE WHEN written_year IS NULL AND NULLIF(BTRIM(written_year_calendar), '') IS NULL THEN 'gregorian' ELSE written_year_calendar END
WHERE id = '3c693c10-cd4b-4738-95d4-878ff119955c';

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '4f29c498-c2e0-4ca4-8084-8b8d91436ea2', 'https://fa.wikipedia.org/wiki/%D8%AD%DA%A9%D9%88%D9%85%D8%AA_%D9%86%D8%B8%D8%A7%D9%85%DB%8C_(%D9%86%D9%85%D8%A7%DB%8C%D8%B4%D9%86%D8%A7%D9%85%D9%87)', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '4f29c498-c2e0-4ca4-8084-8b8d91436ea2')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '4f29c498-c2e0-4ca4-8084-8b8d91436ea2' AND url = 'https://fa.wikipedia.org/wiki/%D8%AD%DA%A9%D9%88%D9%85%D8%AA_%D9%86%D8%B8%D8%A7%D9%85%DB%8C_(%D9%86%D9%85%D8%A7%DB%8C%D8%B4%D9%86%D8%A7%D9%85%D9%87)');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '4b679e40-a680-4bc6-8f21-a2ffa99fc29f', 'https://en.wikipedia.org/wiki/In_the_Zone_(play)', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '4b679e40-a680-4bc6-8f21-a2ffa99fc29f')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '4b679e40-a680-4bc6-8f21-a2ffa99fc29f' AND url = 'https://en.wikipedia.org/wiki/In_the_Zone_(play)');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '1534bb30-1b5c-45c4-85a9-2748b21ad870', 'https://en.wikipedia.org/wiki/The_Long_Christmas_Dinner', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '1534bb30-1b5c-45c4-85a9-2748b21ad870')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '1534bb30-1b5c-45c4-85a9-2748b21ad870' AND url = 'https://en.wikipedia.org/wiki/The_Long_Christmas_Dinner');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'a2938096-b43e-4027-8412-cfa0694d7e57', 'https://fa.wikipedia.org/wiki/%D8%B1%D8%A7%D9%86%D9%86%D8%AF%DA%AF%DB%8C_%D8%A8%D8%B1%D8%A7%DB%8C_%D8%AE%D8%A7%D9%86%D9%85_%D8%AF%DB%8C%D8%B2%DB%8C_(%D9%86%D9%85%D8%A7%DB%8C%D8%B4%D9%86%D8%A7%D9%85%D9%87)', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'a2938096-b43e-4027-8412-cfa0694d7e57')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'a2938096-b43e-4027-8412-cfa0694d7e57' AND url = 'https://fa.wikipedia.org/wiki/%D8%B1%D8%A7%D9%86%D9%86%D8%AF%DA%AF%DB%8C_%D8%A8%D8%B1%D8%A7%DB%8C_%D8%AE%D8%A7%D9%86%D9%85_%D8%AF%DB%8C%D8%B2%DB%8C_(%D9%86%D9%85%D8%A7%DB%8C%D8%B4%D9%86%D8%A7%D9%85%D9%87)');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '0b4fc751-15eb-46ea-bf17-fa6d0a4a268f', 'https://fa.wikipedia.org/wiki/%D8%B1%D8%A7%D9%86%D9%86%D8%AF%DA%AF%DB%8C_%D8%A8%D8%B1%D8%A7%DB%8C_%D8%AE%D8%A7%D9%86%D9%85_%D8%AF%DB%8C%D8%B2%DB%8C_(%D9%86%D9%85%D8%A7%DB%8C%D8%B4%D9%86%D8%A7%D9%85%D9%87)', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '0b4fc751-15eb-46ea-bf17-fa6d0a4a268f')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '0b4fc751-15eb-46ea-bf17-fa6d0a4a268f' AND url = 'https://fa.wikipedia.org/wiki/%D8%B1%D8%A7%D9%86%D9%86%D8%AF%DA%AF%DB%8C_%D8%A8%D8%B1%D8%A7%DB%8C_%D8%AE%D8%A7%D9%86%D9%85_%D8%AF%DB%8C%D8%B2%DB%8C_(%D9%86%D9%85%D8%A7%DB%8C%D8%B4%D9%86%D8%A7%D9%85%D9%87)');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'eca3fec4-6425-4a2b-888e-88f45fbb71a8', 'https://en.wikipedia.org/wiki/The_After-Dinner_Joke', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'eca3fec4-6425-4a2b-888e-88f45fbb71a8')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'eca3fec4-6425-4a2b-888e-88f45fbb71a8' AND url = 'https://en.wikipedia.org/wiki/The_After-Dinner_Joke');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '0bec2ac2-3079-476c-9f3f-c5bdff4f9547', 'https://fa.wikipedia.org/wiki/%D9%86%D9%88%D8%B1%DA%AF%DB%8C%D8%B1_(%D9%86%D9%85%D8%A7%DB%8C%D8%B4%D9%86%D8%A7%D9%85%D9%87)', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '0bec2ac2-3079-476c-9f3f-c5bdff4f9547')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '0bec2ac2-3079-476c-9f3f-c5bdff4f9547' AND url = 'https://fa.wikipedia.org/wiki/%D9%86%D9%88%D8%B1%DA%AF%DB%8C%D8%B1_(%D9%86%D9%85%D8%A7%DB%8C%D8%B4%D9%86%D8%A7%D9%85%D9%87)');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '4b8cd35a-387f-48e0-bba2-5451ba42c91d', 'https://fa.wikipedia.org/wiki/%D9%86%D9%88%D8%B1%DA%AF%DB%8C%D8%B1_(%D9%86%D9%85%D8%A7%DB%8C%D8%B4%D9%86%D8%A7%D9%85%D9%87)', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '4b8cd35a-387f-48e0-bba2-5451ba42c91d')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '4b8cd35a-387f-48e0-bba2-5451ba42c91d' AND url = 'https://fa.wikipedia.org/wiki/%D9%86%D9%88%D8%B1%DA%AF%DB%8C%D8%B1_(%D9%86%D9%85%D8%A7%DB%8C%D8%B4%D9%86%D8%A7%D9%85%D9%87)');

-- رویای امریکایی (Q2803124)
UPDATE public.works
SET written_year = COALESCE(written_year, 1961),
    written_year_calendar = CASE WHEN written_year IS NULL AND NULLIF(BTRIM(written_year_calendar), '') IS NULL THEN 'gregorian' ELSE written_year_calendar END
WHERE id = '3d69d52a-3d4b-4524-9cdb-2ae22d53e10b';

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '9792a970-f458-46b6-8cc2-d942cc4681e2', 'https://fa.wikipedia.org/wiki/%D8%B1%D8%A4%DB%8C%D8%A7%DB%8C_%D8%A2%D9%85%D8%B1%DB%8C%DA%A9%D8%A7%DB%8C%DB%8C_(%D9%86%D9%85%D8%A7%DB%8C%D8%B4%D9%86%D8%A7%D9%85%D9%87)', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '9792a970-f458-46b6-8cc2-d942cc4681e2')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '9792a970-f458-46b6-8cc2-d942cc4681e2' AND url = 'https://fa.wikipedia.org/wiki/%D8%B1%D8%A4%DB%8C%D8%A7%DB%8C_%D8%A2%D9%85%D8%B1%DB%8C%DA%A9%D8%A7%DB%8C%DB%8C_(%D9%86%D9%85%D8%A7%DB%8C%D8%B4%D9%86%D8%A7%D9%85%D9%87)');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '6ce6c5be-bf7f-4d5b-aac9-cdc70444eea7', 'https://fa.wikipedia.org/wiki/%D8%B3%D8%B1%DB%8C%D8%B9%E2%80%8C%D8%AA%D8%B1_%D8%B4%D8%AE%D9%85_%D8%A8%D8%B2%D9%86', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '6ce6c5be-bf7f-4d5b-aac9-cdc70444eea7')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '6ce6c5be-bf7f-4d5b-aac9-cdc70444eea7' AND url = 'https://fa.wikipedia.org/wiki/%D8%B3%D8%B1%DB%8C%D8%B9%E2%80%8C%D8%AA%D8%B1_%D8%B4%D8%AE%D9%85_%D8%A8%D8%B2%D9%86');

-- لئونس و لنا (Q1751800)
UPDATE public.works
SET written_year = COALESCE(written_year, 1836),
    written_year_calendar = CASE WHEN written_year IS NULL AND NULLIF(BTRIM(written_year_calendar), '') IS NULL THEN 'gregorian' ELSE written_year_calendar END
WHERE id = '8e54e11a-86a0-4553-a76f-3fbdda04a2eb';

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '24d6e711-74c3-445b-b432-0aca61894b99', 'https://en.wikipedia.org/wiki/Leonce_and_Lena', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '24d6e711-74c3-445b-b432-0aca61894b99')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '24d6e711-74c3-445b-b432-0aca61894b99' AND url = 'https://en.wikipedia.org/wiki/Leonce_and_Lena');

-- درس پیانو (Q7757020)
UPDATE public.works
SET written_year = COALESCE(written_year, 1987),
    written_year_calendar = CASE WHEN written_year IS NULL AND NULLIF(BTRIM(written_year_calendar), '') IS NULL THEN 'gregorian' ELSE written_year_calendar END
WHERE id = '7bac37a6-31a1-47c6-9547-705780e36eda';

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'a5fe41b7-4891-4d27-9033-f9e5e866cfea', 'https://en.wikipedia.org/wiki/The_Piano_Lesson', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'a5fe41b7-4891-4d27-9033-f9e5e866cfea')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'a5fe41b7-4891-4d27-9033-f9e5e866cfea' AND url = 'https://en.wikipedia.org/wiki/The_Piano_Lesson');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '3bd38871-eee5-44e5-bfac-eceaee935b12', 'https://en.wikipedia.org/wiki/La_Musica_deuxi%C3%A8me', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '3bd38871-eee5-44e5-bfac-eceaee935b12')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '3bd38871-eee5-44e5-bfac-eceaee935b12' AND url = 'https://en.wikipedia.org/wiki/La_Musica_deuxi%C3%A8me');

-- آماندا (Q1879393)
UPDATE public.works
SET written_year = COALESCE(written_year, 1940),
    written_year_calendar = CASE WHEN written_year IS NULL AND NULLIF(BTRIM(written_year_calendar), '') IS NULL THEN 'gregorian' ELSE written_year_calendar END
WHERE id = '2a0557b7-8fc3-4d2e-b1f8-82b5a22f8b82';

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'ab86c25c-265d-4c90-bc0b-d293c794b479', 'https://en.wikipedia.org/wiki/L%C3%A9ocadia', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'ab86c25c-265d-4c90-bc0b-d293c794b479')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'ab86c25c-265d-4c90-bc0b-d293c794b479' AND url = 'https://en.wikipedia.org/wiki/L%C3%A9ocadia');

-- دایره‌ی گچی قفقازی (Q891857)
UPDATE public.works
SET written_year = COALESCE(written_year, 1944),
    written_year_calendar = CASE WHEN written_year IS NULL AND NULLIF(BTRIM(written_year_calendar), '') IS NULL THEN 'gregorian' ELSE written_year_calendar END
WHERE id = '0432c8eb-f447-44bc-8afe-7af8daf8a9f8';

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'c9f2665f-5951-4f06-b9c1-a885c247172c', 'https://fa.wikipedia.org/wiki/%D8%AF%D8%A7%DB%8C%D8%B1%D9%87_%DA%AF%DA%86%DB%8C_%D9%82%D9%81%D9%82%D8%A7%D8%B2%DB%8C', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'c9f2665f-5951-4f06-b9c1-a885c247172c')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'c9f2665f-5951-4f06-b9c1-a885c247172c' AND url = 'https://fa.wikipedia.org/wiki/%D8%AF%D8%A7%DB%8C%D8%B1%D9%87_%DA%AF%DA%86%DB%8C_%D9%82%D9%81%D9%82%D8%A7%D8%B2%DB%8C');

-- سیرانو دوبرژراک (Q1048916)
UPDATE public.works
SET written_year = COALESCE(written_year, 1897),
    written_year_calendar = CASE WHEN written_year IS NULL AND NULLIF(BTRIM(written_year_calendar), '') IS NULL THEN 'gregorian' ELSE written_year_calendar END
WHERE id = 'e60c8775-aa5f-4353-8fea-a3a6e8f1b95a';

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '6c5c7aa9-070a-49b0-8497-551b63b87248', 'https://fa.wikipedia.org/wiki/%D8%B3%DB%8C%D8%B1%D8%A7%D9%86%D9%88_%D8%AF%D9%88_%D8%A8%D8%B1%DA%98%D8%B1%D8%A7%DA%A9_(%D9%86%D9%85%D8%A7%DB%8C%D8%B4%D9%86%D8%A7%D9%85%D9%87)', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '6c5c7aa9-070a-49b0-8497-551b63b87248')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '6c5c7aa9-070a-49b0-8497-551b63b87248' AND url = 'https://fa.wikipedia.org/wiki/%D8%B3%DB%8C%D8%B1%D8%A7%D9%86%D9%88_%D8%AF%D9%88_%D8%A8%D8%B1%DA%98%D8%B1%D8%A7%DA%A9_(%D9%86%D9%85%D8%A7%DB%8C%D8%B4%D9%86%D8%A7%D9%85%D9%87)');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '9cdae47e-359c-429c-ac5b-223bcd1812de', 'https://fa.wikipedia.org/wiki/%D9%87%D9%85%D9%87_%D9%BE%D8%B3%D8%B1%D8%A7%D9%86_%D9%85%D9%86_(%D9%86%D9%85%D8%A7%DB%8C%D8%B4%D9%86%D8%A7%D9%85%D9%87)', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '9cdae47e-359c-429c-ac5b-223bcd1812de')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '9cdae47e-359c-429c-ac5b-223bcd1812de' AND url = 'https://fa.wikipedia.org/wiki/%D9%87%D9%85%D9%87_%D9%BE%D8%B3%D8%B1%D8%A7%D9%86_%D9%85%D9%86_(%D9%86%D9%85%D8%A7%DB%8C%D8%B4%D9%86%D8%A7%D9%85%D9%87)');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '8c7cd882-76b3-4063-ba2a-7b49ba40fc06', 'https://fa.wikipedia.org/wiki/%D9%85%D8%B1%DA%AF_%D9%81%D8%B1%D9%88%D8%B4%D9%86%D8%AF%D9%87', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '8c7cd882-76b3-4063-ba2a-7b49ba40fc06')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '8c7cd882-76b3-4063-ba2a-7b49ba40fc06' AND url = 'https://fa.wikipedia.org/wiki/%D9%85%D8%B1%DA%AF_%D9%81%D8%B1%D9%88%D8%B4%D9%86%D8%AF%D9%87');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '6696aaef-119d-4811-b17c-fee10f6e0b80', 'https://fa.wikipedia.org/wiki/%D9%85%D8%B1%DA%AF_%D9%81%D8%B1%D9%88%D8%B4%D9%86%D8%AF%D9%87', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '6696aaef-119d-4811-b17c-fee10f6e0b80')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '6696aaef-119d-4811-b17c-fee10f6e0b80' AND url = 'https://fa.wikipedia.org/wiki/%D9%85%D8%B1%DA%AF_%D9%81%D8%B1%D9%88%D8%B4%D9%86%D8%AF%D9%87');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '9b47d411-3b3a-4697-bf68-925f0735cd92', 'https://fa.wikipedia.org/wiki/%D8%B1%D9%88%D8%B3%D9%85%D8%B1%D8%B3%D9%87%D9%88%D9%84%D9%85', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '9b47d411-3b3a-4697-bf68-925f0735cd92')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '9b47d411-3b3a-4697-bf68-925f0735cd92' AND url = 'https://fa.wikipedia.org/wiki/%D8%B1%D9%88%D8%B3%D9%85%D8%B1%D8%B3%D9%87%D9%88%D9%84%D9%85');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'f0e024cb-6436-40d0-979f-576ef55d6c41', 'https://fa.wikipedia.org/wiki/%D8%B1%D9%88%D8%B3%D9%85%D8%B1%D8%B3%D9%87%D9%88%D9%84%D9%85', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'f0e024cb-6436-40d0-979f-576ef55d6c41')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'f0e024cb-6436-40d0-979f-576ef55d6c41' AND url = 'https://fa.wikipedia.org/wiki/%D8%B1%D9%88%D8%B3%D9%85%D8%B1%D8%B3%D9%87%D9%88%D9%84%D9%85');

-- وقتی کبوترها ناپدید شدند (Q133295970)
UPDATE public.works
SET written_year = COALESCE(written_year, 2016),
    written_year_calendar = CASE WHEN written_year IS NULL AND NULLIF(BTRIM(written_year_calendar), '') IS NULL THEN 'gregorian' ELSE written_year_calendar END
WHERE id = 'fc99e146-533d-457c-b718-25543a59cad9';

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '0d121b05-7992-477b-815a-a248712eb604', 'https://en.wikipedia.org/wiki/No_Sex_Please%2C_We''re_British', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '0d121b05-7992-477b-815a-a248712eb604')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '0d121b05-7992-477b-815a-a248712eb604' AND url = 'https://en.wikipedia.org/wiki/No_Sex_Please%2C_We''re_British');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '196905d7-b4f4-4f6a-a112-0a9406b3addc', 'https://fa.wikipedia.org/wiki/%D9%88%DB%8C%D8%AA%D8%B3%DA%A9', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '196905d7-b4f4-4f6a-a112-0a9406b3addc')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '196905d7-b4f4-4f6a-a112-0a9406b3addc' AND url = 'https://fa.wikipedia.org/wiki/%D9%88%DB%8C%D8%AA%D8%B3%DA%A9');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'c107a535-2c0a-4283-965a-419247ac995f', 'https://fa.wikipedia.org/wiki/%D9%88%DB%8C%D8%AA%D8%B3%DA%A9', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'c107a535-2c0a-4283-965a-419247ac995f')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'c107a535-2c0a-4283-965a-419247ac995f' AND url = 'https://fa.wikipedia.org/wiki/%D9%88%DB%8C%D8%AA%D8%B3%DA%A9');

-- معجزه‌گر (Q218668)
UPDATE public.works
SET written_year = COALESCE(written_year, 1959),
    written_year_calendar = CASE WHEN written_year IS NULL AND NULLIF(BTRIM(written_year_calendar), '') IS NULL THEN 'gregorian' ELSE written_year_calendar END
WHERE id = '1b6fa4dd-09f8-4a60-a714-b146e4f2b590';

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'a0bfa64e-5d5b-4e7c-91d7-a2b2d221666c', 'https://en.wikipedia.org/wiki/The_Miracle_Worker_(play)', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'a0bfa64e-5d5b-4e7c-91d7-a2b2d221666c')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'a0bfa64e-5d5b-4e7c-91d7-a2b2d221666c' AND url = 'https://en.wikipedia.org/wiki/The_Miracle_Worker_(play)');

-- نامه اداری (Q7750966)
UPDATE public.works
SET written_year = COALESCE(written_year, 1965),
    written_year_calendar = CASE WHEN written_year IS NULL AND NULLIF(BTRIM(written_year_calendar), '') IS NULL THEN 'gregorian' ELSE written_year_calendar END
WHERE id = '63ff3d27-ff26-4883-b02c-03aae727ae8c';

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'ff499058-5ed0-4148-b4a5-d4db6be568ca', 'https://en.wikipedia.org/wiki/The_Memorandum', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'ff499058-5ed0-4148-b4a5-d4db6be568ca')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'ff499058-5ed0-4148-b4a5-d4db6be568ca' AND url = 'https://en.wikipedia.org/wiki/The_Memorandum');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'b82a20cf-64a2-4126-b107-5424faa2f9d0', 'https://fa.wikipedia.org/wiki/%D8%A7%D9%85%D8%B4%D8%A8_%D8%A7%D8%B2_%D8%AE%D9%88%D8%AF_%D9%85%DB%8C%E2%80%8C%D8%B3%D8%A7%D8%B2%DB%8C%D9%85', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'b82a20cf-64a2-4126-b107-5424faa2f9d0')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'b82a20cf-64a2-4126-b107-5424faa2f9d0' AND url = 'https://fa.wikipedia.org/wiki/%D8%A7%D9%85%D8%B4%D8%A8_%D8%A7%D8%B2_%D8%AE%D9%88%D8%AF_%D9%85%DB%8C%E2%80%8C%D8%B3%D8%A7%D8%B2%DB%8C%D9%85');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'c65e8748-d42d-451a-9d22-059095238dd3', 'https://fa.wikipedia.org/wiki/%D8%A7%D9%88%D9%84%D8%A6%D8%A7%D9%86%D8%A7', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'c65e8748-d42d-451a-9d22-059095238dd3')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'c65e8748-d42d-451a-9d22-059095238dd3' AND url = 'https://fa.wikipedia.org/wiki/%D8%A7%D9%88%D9%84%D8%A6%D8%A7%D9%86%D8%A7');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '6d1bb522-2c45-4377-a7d3-77a1d7c6a258', 'https://en.wikipedia.org/wiki/Passion%2C_Poison%2C_and_Petrifaction', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '6d1bb522-2c45-4377-a7d3-77a1d7c6a258')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '6d1bb522-2c45-4377-a7d3-77a1d7c6a258' AND url = 'https://en.wikipedia.org/wiki/Passion%2C_Poison%2C_and_Petrifaction');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '927cdeb1-4207-476e-9066-182762579378', 'https://en.wikipedia.org/wiki/The_Ruffian_on_the_Stair', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '927cdeb1-4207-476e-9066-182762579378')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '927cdeb1-4207-476e-9066-182762579378' AND url = 'https://en.wikipedia.org/wiki/The_Ruffian_on_the_Stair');

-- هزارتو (Q14250549)
UPDATE public.works
SET written_year = COALESCE(written_year, 2006),
    written_year_calendar = CASE WHEN written_year IS NULL AND NULLIF(BTRIM(written_year_calendar), '') IS NULL THEN 'gregorian' ELSE written_year_calendar END
WHERE id = '83e4eae0-e13b-4cc4-b0ae-eaeee2508371';

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '5f523ff4-8064-41b7-829a-589e28cc4081', 'https://en.wikipedia.org/wiki/Rabbit_Hole_(play)', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '5f523ff4-8064-41b7-829a-589e28cc4081')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '5f523ff4-8064-41b7-829a-589e28cc4081' AND url = 'https://en.wikipedia.org/wiki/Rabbit_Hole_(play)');

-- آندورا (Q177334)
UPDATE public.works
SET written_year = COALESCE(written_year, 1961),
    written_year_calendar = CASE WHEN written_year IS NULL AND NULLIF(BTRIM(written_year_calendar), '') IS NULL THEN 'gregorian' ELSE written_year_calendar END
WHERE id = 'c963c74d-b8e9-462c-9edb-a3b2a3a7d04e';

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '55a71b68-fdc2-44c2-b155-58f3ee3a76bc', 'https://en.wikipedia.org/wiki/Andorra_(play)', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '55a71b68-fdc2-44c2-b155-58f3ee3a76bc')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '55a71b68-fdc2-44c2-b155-58f3ee3a76bc' AND url = 'https://en.wikipedia.org/wiki/Andorra_(play)');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '6ec7496a-ac5f-4c14-8857-033aa48f2d18', 'https://en.wikipedia.org/wiki/A_Number', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '6ec7496a-ac5f-4c14-8857-033aa48f2d18')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '6ec7496a-ac5f-4c14-8857-033aa48f2d18' AND url = 'https://en.wikipedia.org/wiki/A_Number');

-- پرچم آزادی (Q7757527)
UPDATE public.works
SET written_year = COALESCE(written_year, 1926),
    written_year_calendar = CASE WHEN written_year IS NULL AND NULLIF(BTRIM(written_year_calendar), '') IS NULL THEN 'gregorian' ELSE written_year_calendar END
WHERE id = '47d5f1e9-da8a-4251-9fc5-e235d72d1ef2';

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '9d891f1e-73c3-4384-ba9a-e4e663f6df1b', 'https://en.wikipedia.org/wiki/The_Plough_and_the_Stars', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '9d891f1e-73c3-4384-ba9a-e4e663f6df1b')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '9d891f1e-73c3-4384-ba9a-e4e663f6df1b' AND url = 'https://en.wikipedia.org/wiki/The_Plough_and_the_Stars');

-- تئاتر بی حیوان (Q3527929)
UPDATE public.works
SET written_year = COALESCE(written_year, 2001),
    written_year_calendar = CASE WHEN written_year IS NULL AND NULLIF(BTRIM(written_year_calendar), '') IS NULL THEN 'gregorian' ELSE written_year_calendar END
WHERE id = '8ef121cc-4f2a-49a5-bf9d-9703fb094325';

-- در اعماق اجتماع (Q1330429)
UPDATE public.works
SET written_year = COALESCE(written_year, 1902),
    written_year_calendar = CASE WHEN written_year IS NULL AND NULLIF(BTRIM(written_year_calendar), '') IS NULL THEN 'gregorian' ELSE written_year_calendar END
WHERE id = 'd743c49b-da08-42b7-a70a-89dea6194b30';

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '82cad787-df55-45ab-82db-e2c6c5454c80', 'https://en.wikipedia.org/wiki/The_Lower_Depths', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '82cad787-df55-45ab-82db-e2c6c5454c80')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '82cad787-df55-45ab-82db-e2c6c5454c80' AND url = 'https://en.wikipedia.org/wiki/The_Lower_Depths');

-- مردی برای تمام فصول (Q3779414)
UPDATE public.works
SET written_year = COALESCE(written_year, 1960),
    written_year_calendar = CASE WHEN written_year IS NULL AND NULLIF(BTRIM(written_year_calendar), '') IS NULL THEN 'gregorian' ELSE written_year_calendar END
WHERE id = '5ad0a061-eda8-42d3-a82a-ca2d7737c24b';

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'c4c72b20-b37c-47f3-ba9b-3b5adcc81cf0', 'https://fa.wikipedia.org/wiki/%D9%85%D8%B1%D8%AF%DB%8C_%D8%A8%D8%B1%D8%A7%DB%8C_%D8%AA%D9%85%D8%A7%D9%85_%D9%81%D8%B5%D9%88%D9%84_(%D9%86%D9%85%D8%A7%DB%8C%D8%B4%E2%80%8C%D9%86%D8%A7%D9%85%D9%87)', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'c4c72b20-b37c-47f3-ba9b-3b5adcc81cf0')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'c4c72b20-b37c-47f3-ba9b-3b5adcc81cf0' AND url = 'https://fa.wikipedia.org/wiki/%D9%85%D8%B1%D8%AF%DB%8C_%D8%A8%D8%B1%D8%A7%DB%8C_%D8%AA%D9%85%D8%A7%D9%85_%D9%81%D8%B5%D9%88%D9%84_(%D9%86%D9%85%D8%A7%DB%8C%D8%B4%E2%80%8C%D9%86%D8%A7%D9%85%D9%87)');

-- توراندت (Q354748)
UPDATE public.works
SET written_year = COALESCE(written_year, 1762),
    written_year_calendar = CASE WHEN written_year IS NULL AND NULLIF(BTRIM(written_year_calendar), '') IS NULL THEN 'gregorian' ELSE written_year_calendar END
WHERE id = 'de828d85-a691-44fc-a60f-50f7459160f4';

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '1ec77bbd-7c14-4f3c-8731-89f16b222295', 'https://fa.wikipedia.org/wiki/%D8%AA%D9%88%D8%B1%D8%A7%D9%86%E2%80%8C%D8%AF%D8%AE%D8%AA_(%DA%AF%D9%88%D8%AA%D8%B2%DB%8C)', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '1ec77bbd-7c14-4f3c-8731-89f16b222295')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '1ec77bbd-7c14-4f3c-8731-89f16b222295' AND url = 'https://fa.wikipedia.org/wiki/%D8%AA%D9%88%D8%B1%D8%A7%D9%86%E2%80%8C%D8%AF%D8%AE%D8%AA_(%DA%AF%D9%88%D8%AA%D8%B2%DB%8C)');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '1b270b7b-9070-4733-b074-155ef4be85b7', 'https://en.wikipedia.org/wiki/Sheppey_(play)', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '1b270b7b-9070-4733-b074-155ef4be85b7')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '1b270b7b-9070-4733-b074-155ef4be85b7' AND url = 'https://en.wikipedia.org/wiki/Sheppey_(play)');

-- کمی کمتر بدزدین (Q7847823)
UPDATE public.works
SET written_year = COALESCE(written_year, 1981),
    written_year_calendar = CASE WHEN written_year IS NULL AND NULLIF(BTRIM(written_year_calendar), '') IS NULL THEN 'gregorian' ELSE written_year_calendar END
WHERE id = '2fa4824c-63c5-4a33-b4da-76f288d70dc3';

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '347dcefa-fde5-4d92-8ad0-99d10cfab790', 'https://en.wikipedia.org/wiki/Trumpets_and_Raspberries', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '347dcefa-fde5-4d92-8ad0-99d10cfab790')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '347dcefa-fde5-4d92-8ad0-99d10cfab790' AND url = 'https://en.wikipedia.org/wiki/Trumpets_and_Raspberries');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'cab70768-5bac-472b-9f31-f291924b2f8a', 'https://fa.wikipedia.org/wiki/%D8%B9%D8%A7%D8%AF%D9%84%E2%80%8C%D9%87%D8%A7', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'cab70768-5bac-472b-9f31-f291924b2f8a')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'cab70768-5bac-472b-9f31-f291924b2f8a' AND url = 'https://fa.wikipedia.org/wiki/%D8%B9%D8%A7%D8%AF%D9%84%E2%80%8C%D9%87%D8%A7');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'a0d2fca7-66ce-44aa-82a7-5a752f11a32d', 'https://fa.wikipedia.org/wiki/%D8%B9%D8%A7%D8%AF%D9%84%E2%80%8C%D9%87%D8%A7', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'a0d2fca7-66ce-44aa-82a7-5a752f11a32d')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'a0d2fca7-66ce-44aa-82a7-5a752f11a32d' AND url = 'https://fa.wikipedia.org/wiki/%D8%B9%D8%A7%D8%AF%D9%84%E2%80%8C%D9%87%D8%A7');

-- اژدهای طلایی (Q108067481)
UPDATE public.works
SET written_year = COALESCE(written_year, 2009),
    written_year_calendar = CASE WHEN written_year IS NULL AND NULLIF(BTRIM(written_year_calendar), '') IS NULL THEN 'gregorian' ELSE written_year_calendar END
WHERE id = '1d5c9680-bec0-4cf3-9b53-005a8f2d62ac';

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'ed93da14-74c0-4599-af0e-537e09a226ba', 'https://en.wikipedia.org/wiki/Flare_Path', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'ed93da14-74c0-4599-af0e-537e09a226ba')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'ed93da14-74c0-4599-af0e-537e09a226ba' AND url = 'https://en.wikipedia.org/wiki/Flare_Path');

-- انتخاب (Q7729550)
UPDATE public.works
SET written_year = COALESCE(written_year, 1952),
    written_year_calendar = CASE WHEN written_year IS NULL AND NULLIF(BTRIM(written_year_calendar), '') IS NULL THEN 'gregorian' ELSE written_year_calendar END
WHERE id = 'a4b97b02-440c-4e4b-ab0a-fb6a33b733b4';

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'a46e8589-f7ab-4ff5-b7d2-da3478143cb3', 'https://en.wikipedia.org/wiki/The_Deep_Blue_Sea_(play)', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'a46e8589-f7ab-4ff5-b7d2-da3478143cb3')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'a46e8589-f7ab-4ff5-b7d2-da3478143cb3' AND url = 'https://en.wikipedia.org/wiki/The_Deep_Blue_Sea_(play)');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '1bc96b25-dc8c-448b-9a5e-f1a7317f5dbf', 'https://en.wikipedia.org/wiki/The_Temptation_of_Saint_Anthony_(novel)', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '1bc96b25-dc8c-448b-9a5e-f1a7317f5dbf')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '1bc96b25-dc8c-448b-9a5e-f1a7317f5dbf' AND url = 'https://en.wikipedia.org/wiki/The_Temptation_of_Saint_Anthony_(novel)');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '96d6465d-4c49-4b81-ae0a-5e6b42af3e9d', 'https://en.wikipedia.org/wiki/The_Homecoming', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '96d6465d-4c49-4b81-ae0a-5e6b42af3e9d')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '96d6465d-4c49-4b81-ae0a-5e6b42af3e9d' AND url = 'https://en.wikipedia.org/wiki/The_Homecoming');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '5ef1261b-c4bf-4a48-a8d7-0ffc71970629', 'https://en.wikipedia.org/wiki/The_Fire_Raisers_(play)', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '5ef1261b-c4bf-4a48-a8d7-0ffc71970629')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '5ef1261b-c4bf-4a48-a8d7-0ffc71970629' AND url = 'https://en.wikipedia.org/wiki/The_Fire_Raisers_(play)');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'ba701967-e1a1-4e6f-9a7e-09e4e301cd32', 'https://en.wikipedia.org/wiki/The_Fire_Raisers_(play)', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'ba701967-e1a1-4e6f-9a7e-09e4e301cd32')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'ba701967-e1a1-4e6f-9a7e-09e4e301cd32' AND url = 'https://en.wikipedia.org/wiki/The_Fire_Raisers_(play)');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'ea1b017c-4dab-4caf-820e-e000cfdf1f80', 'https://en.wikipedia.org/wiki/Annajanska%2C_the_Bolshevik_Empress', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'ea1b017c-4dab-4caf-820e-e000cfdf1f80')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'ea1b017c-4dab-4caf-820e-e000cfdf1f80' AND url = 'https://en.wikipedia.org/wiki/Annajanska%2C_the_Bolshevik_Empress');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '675fde51-f981-4736-a4ed-5e22462623e2', 'https://en.wikipedia.org/wiki/Annajanska%2C_the_Bolshevik_Empress', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '675fde51-f981-4736-a4ed-5e22462623e2')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '675fde51-f981-4736-a4ed-5e22462623e2' AND url = 'https://en.wikipedia.org/wiki/Annajanska%2C_the_Bolshevik_Empress');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'b440f081-9519-4baa-ad3b-15251215caa6', 'https://en.wikipedia.org/wiki/Sticks_and_Bones', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'b440f081-9519-4baa-ad3b-15251215caa6')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'b440f081-9519-4baa-ad3b-15251215caa6' AND url = 'https://en.wikipedia.org/wiki/Sticks_and_Bones');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'a5c88c45-eca2-44fe-ae9d-850430f8d9d8', 'https://en.wikipedia.org/wiki/Ma_Rainey''s_Black_Bottom', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'a5c88c45-eca2-44fe-ae9d-850430f8d9d8')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'a5c88c45-eca2-44fe-ae9d-850430f8d9d8' AND url = 'https://en.wikipedia.org/wiki/Ma_Rainey''s_Black_Bottom');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'ae7a1b61-17cb-4677-87cc-acd469adfc36', 'https://en.wikipedia.org/wiki/Sabrina_Fair', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'ae7a1b61-17cb-4677-87cc-acd469adfc36')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'ae7a1b61-17cb-4677-87cc-acd469adfc36' AND url = 'https://en.wikipedia.org/wiki/Sabrina_Fair');

-- یک اشتباه از زیرک‌ترین آدم هم سر می‌زند (Q4310919)
UPDATE public.works
SET written_year = COALESCE(written_year, 1868),
    written_year_calendar = CASE WHEN written_year IS NULL AND NULLIF(BTRIM(written_year_calendar), '') IS NULL THEN 'gregorian' ELSE written_year_calendar END
WHERE id = 'c896282a-b507-4e3c-ae64-5c4a80778c2f';

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '070099db-d43a-43c4-97a9-59697d62138f', 'https://en.wikipedia.org/wiki/Enough_Stupidity_in_Every_Wise_Man', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '070099db-d43a-43c4-97a9-59697d62138f')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '070099db-d43a-43c4-97a9-59697d62138f' AND url = 'https://en.wikipedia.org/wiki/Enough_Stupidity_in_Every_Wise_Man');

-- ماشین حساب (Q7712371)
UPDATE public.works
SET written_year = COALESCE(written_year, 1923),
    written_year_calendar = CASE WHEN written_year IS NULL AND NULLIF(BTRIM(written_year_calendar), '') IS NULL THEN 'gregorian' ELSE written_year_calendar END
WHERE id = 'bda60c76-9039-4d71-b704-a7876f1e9271';

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '03e3ac32-af7b-4d10-81e1-1722a6f167ec', 'https://en.wikipedia.org/wiki/The_Adding_Machine', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '03e3ac32-af7b-4d10-81e1-1722a6f167ec')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '03e3ac32-af7b-4d10-81e1-1722a6f167ec' AND url = 'https://en.wikipedia.org/wiki/The_Adding_Machine');

-- اما ابرها.. (Q4545149)
UPDATE public.works
SET written_year = COALESCE(written_year, 1976),
    written_year_calendar = CASE WHEN written_year IS NULL AND NULLIF(BTRIM(written_year_calendar), '') IS NULL THEN 'gregorian' ELSE written_year_calendar END
WHERE id = '8eee31b3-dc08-4087-9326-a4388fef80fd';

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'ff291394-586e-44f4-ad58-bfdbf8962718', 'https://en.wikipedia.org/wiki/..._but_the_clouds_...', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'ff291394-586e-44f4-ad58-bfdbf8962718')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'ff291394-586e-44f4-ad58-bfdbf8962718' AND url = 'https://en.wikipedia.org/wiki/..._but_the_clouds_...');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '474ab132-9e37-42c1-b9b1-6635cca77198', 'https://en.wikipedia.org/wiki/The_Invisible_Hand_(play)', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '474ab132-9e37-42c1-b9b1-6635cca77198')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '474ab132-9e37-42c1-b9b1-6635cca77198' AND url = 'https://en.wikipedia.org/wiki/The_Invisible_Hand_(play)');

-- تب (Q65249415)
UPDATE public.works
SET written_year = COALESCE(written_year, 1990),
    written_year_calendar = CASE WHEN written_year IS NULL AND NULLIF(BTRIM(written_year_calendar), '') IS NULL THEN 'gregorian' ELSE written_year_calendar END
WHERE id = '06f47b0c-2dec-4c1e-b45a-1b53d8fd5913';

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '3569edc4-3c53-4fa5-972b-c2104d3db124', 'https://en.wikipedia.org/wiki/The_Confidential_Clerk', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '3569edc4-3c53-4fa5-972b-c2104d3db124')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '3569edc4-3c53-4fa5-972b-c2104d3db124' AND url = 'https://en.wikipedia.org/wiki/The_Confidential_Clerk');

-- روبات ها (Q111602109)
UPDATE public.works
SET written_year = COALESCE(written_year, 1920),
    written_year_calendar = CASE WHEN written_year IS NULL AND NULLIF(BTRIM(written_year_calendar), '') IS NULL THEN 'gregorian' ELSE written_year_calendar END
WHERE id = 'fb64fe64-41ca-48fc-a520-5be004a01f3f';

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '69ecc67b-6cbc-4971-b9ac-b9059676389b', 'https://en.wikipedia.org/wiki/Veronica''s_Room', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '69ecc67b-6cbc-4971-b9ac-b9059676389b')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '69ecc67b-6cbc-4971-b9ac-b9059676389b' AND url = 'https://en.wikipedia.org/wiki/Veronica''s_Room');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '6494c91b-8ccf-4d5d-9f35-96e3a493b673', 'https://en.wikipedia.org/wiki/The_Alchemist_(play)', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '6494c91b-8ccf-4d5d-9f35-96e3a493b673')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '6494c91b-8ccf-4d5d-9f35-96e3a493b673' AND url = 'https://en.wikipedia.org/wiki/The_Alchemist_(play)');

-- تمام راه تا خانه (Q4730209)
UPDATE public.works
SET written_year = COALESCE(written_year, 1960),
    written_year_calendar = CASE WHEN written_year IS NULL AND NULLIF(BTRIM(written_year_calendar), '') IS NULL THEN 'gregorian' ELSE written_year_calendar END
WHERE id = 'deaef4c1-eefd-4966-a859-69e66718b796';

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '6be66522-10db-4014-94be-09e06e61b2ee', 'https://en.wikipedia.org/wiki/All_the_Way_Home_(play)', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '6be66522-10db-4014-94be-09e06e61b2ee')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '6be66522-10db-4014-94be-09e06e61b2ee' AND url = 'https://en.wikipedia.org/wiki/All_the_Way_Home_(play)');

-- بیرون جلو در (Q1255949)
UPDATE public.works
SET written_year = COALESCE(written_year, 1947),
    written_year_calendar = CASE WHEN written_year IS NULL AND NULLIF(BTRIM(written_year_calendar), '') IS NULL THEN 'gregorian' ELSE written_year_calendar END
WHERE id = '83831a2a-8b8e-4627-b398-b29974d7ae99';

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '9771a11e-2769-401b-905d-508ba23cdaf2', 'https://en.wikipedia.org/wiki/The_Man_Outside', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '9771a11e-2769-401b-905d-508ba23cdaf2')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '9771a11e-2769-401b-905d-508ba23cdaf2' AND url = 'https://en.wikipedia.org/wiki/The_Man_Outside');

-- کلبه ی عمو تم (Q2222)
UPDATE public.works
SET written_year = COALESCE(written_year, 1852),
    written_year_calendar = CASE WHEN written_year IS NULL AND NULLIF(BTRIM(written_year_calendar), '') IS NULL THEN 'gregorian' ELSE written_year_calendar END
WHERE id = 'cfa85eb1-8482-4e90-9890-0e13872c8057';

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'af8d40f4-5c0b-42e6-99ce-22e0622cc287', 'https://fa.wikipedia.org/wiki/%DA%A9%D9%84%D8%A8%D9%87_%D8%B9%D9%85%D9%88_%D8%AA%D8%A7%D9%85', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'af8d40f4-5c0b-42e6-99ce-22e0622cc287')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'af8d40f4-5c0b-42e6-99ce-22e0622cc287' AND url = 'https://fa.wikipedia.org/wiki/%DA%A9%D9%84%D8%A8%D9%87_%D8%B9%D9%85%D9%88_%D8%AA%D8%A7%D9%85');

-- آنا کارنینا در استوا (Q4767646)
UPDATE public.works
SET written_year = COALESCE(written_year, 2002),
    written_year_calendar = CASE WHEN written_year IS NULL AND NULLIF(BTRIM(written_year_calendar), '') IS NULL THEN 'gregorian' ELSE written_year_calendar END
WHERE id = 'e1ed773b-29fd-4d10-af86-35d412aa3de3';

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '13a875ed-8c14-45bd-af71-d8327bad1c36', 'https://en.wikipedia.org/wiki/Anna_in_the_Tropics', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '13a875ed-8c14-45bd-af71-d8327bad1c36')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '13a875ed-8c14-45bd-af71-d8327bad1c36' AND url = 'https://en.wikipedia.org/wiki/Anna_in_the_Tropics');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'f7b52807-2d9a-4c6a-9bdc-4a5ae361c86e', 'https://fa.wikipedia.org/wiki/%D8%A2%D8%AE%D8%B1%DB%8C%D9%86_%D9%86%D9%88%D8%A7%D8%B1_%DA%A9%D8%B1%D8%A7%D9%BE', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'f7b52807-2d9a-4c6a-9bdc-4a5ae361c86e')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'f7b52807-2d9a-4c6a-9bdc-4a5ae361c86e' AND url = 'https://fa.wikipedia.org/wiki/%D8%A2%D8%AE%D8%B1%DB%8C%D9%86_%D9%86%D9%88%D8%A7%D8%B1_%DA%A9%D8%B1%D8%A7%D9%BE');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '66147d5c-ae56-4c4e-be22-cbf021cc603e', 'https://fa.wikipedia.org/wiki/%D8%A2%D8%AE%D8%B1%DB%8C%D9%86_%D9%86%D9%88%D8%A7%D8%B1_%DA%A9%D8%B1%D8%A7%D9%BE', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '66147d5c-ae56-4c4e-be22-cbf021cc603e')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '66147d5c-ae56-4c4e-be22-cbf021cc603e' AND url = 'https://fa.wikipedia.org/wiki/%D8%A2%D8%AE%D8%B1%DB%8C%D9%86_%D9%86%D9%88%D8%A7%D8%B1_%DA%A9%D8%B1%D8%A7%D9%BE');

-- دو خویشاوند شریف (Q53590)
UPDATE public.works
SET written_year = COALESCE(written_year, 1613),
    written_year_calendar = CASE WHEN written_year IS NULL AND NULLIF(BTRIM(written_year_calendar), '') IS NULL THEN 'gregorian' ELSE written_year_calendar END
WHERE id = '17260b9e-9e34-4282-97ba-7b877e194307';

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '81bb75ba-01f9-4a1a-a402-53751fa56555', 'https://en.wikipedia.org/wiki/The_Two_Noble_Kinsmen', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '81bb75ba-01f9-4a1a-a402-53751fa56555')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '81bb75ba-01f9-4a1a-a402-53751fa56555' AND url = 'https://en.wikipedia.org/wiki/The_Two_Noble_Kinsmen');

-- اختراع والس (Q7348745)
UPDATE public.works
SET written_year = COALESCE(written_year, 1938),
    written_year_calendar = CASE WHEN written_year IS NULL AND NULLIF(BTRIM(written_year_calendar), '') IS NULL THEN 'gregorian' ELSE written_year_calendar END
WHERE id = 'e998de97-ad46-4b38-b9a4-d036e7979911';

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'fb25aab4-80a6-447a-b5e4-545288d0efe7', 'https://en.wikipedia.org/wiki/The_Waltz_Invention', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'fb25aab4-80a6-447a-b5e4-545288d0efe7')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'fb25aab4-80a6-447a-b5e4-545288d0efe7' AND url = 'https://en.wikipedia.org/wiki/The_Waltz_Invention');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '84fceecf-dfe0-4e89-ad87-a78620884d8d', 'https://fa.wikipedia.org/wiki/%D8%B3%D8%A7%D9%84%D9%88%D9%85%D9%87_(%D9%86%D9%85%D8%A7%DB%8C%D8%B4%E2%80%8C%D9%86%D8%A7%D9%85%D9%87)', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '84fceecf-dfe0-4e89-ad87-a78620884d8d')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '84fceecf-dfe0-4e89-ad87-a78620884d8d' AND url = 'https://fa.wikipedia.org/wiki/%D8%B3%D8%A7%D9%84%D9%88%D9%85%D9%87_(%D9%86%D9%85%D8%A7%DB%8C%D8%B4%E2%80%8C%D9%86%D8%A7%D9%85%D9%87)');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '54f66364-03a9-4635-ab75-15f36d9c6bba', 'https://en.wikipedia.org/wiki/Rhesus_(play)', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '54f66364-03a9-4635-ab75-15f36d9c6bba')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '54f66364-03a9-4635-ab75-15f36d9c6bba' AND url = 'https://en.wikipedia.org/wiki/Rhesus_(play)');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'd2de87ec-fb12-47e0-a90a-d1329f532872', 'https://en.wikipedia.org/wiki/Children_of_Heracles', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'd2de87ec-fb12-47e0-a90a-d1329f532872')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'd2de87ec-fb12-47e0-a90a-d1329f532872' AND url = 'https://en.wikipedia.org/wiki/Children_of_Heracles');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '1f54519d-4cf0-4b60-8253-59d20e0c7114', 'https://en.wikipedia.org/wiki/The_Shawl', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '1f54519d-4cf0-4b60-8253-59d20e0c7114')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '1f54519d-4cf0-4b60-8253-59d20e0c7114' AND url = 'https://en.wikipedia.org/wiki/The_Shawl');

-- مرد فیل‌نما (Q7731758)
UPDATE public.works
SET written_year = COALESCE(written_year, 1979),
    written_year_calendar = CASE WHEN written_year IS NULL AND NULLIF(BTRIM(written_year_calendar), '') IS NULL THEN 'gregorian' ELSE written_year_calendar END
WHERE id = 'ccdf6233-51b9-4175-b754-6d0905ee9ed2';

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '4344b99f-71c8-4d3d-9b12-d276a5abc065', 'https://en.wikipedia.org/wiki/The_Elephant_Man_(play)', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '4344b99f-71c8-4d3d-9b12-d276a5abc065')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '4344b99f-71c8-4d3d-9b12-d276a5abc065' AND url = 'https://en.wikipedia.org/wiki/The_Elephant_Man_(play)');

-- اسم (Q3226052)
UPDATE public.works
SET written_year = COALESCE(written_year, 2010),
    written_year_calendar = CASE WHEN written_year IS NULL AND NULLIF(BTRIM(written_year_calendar), '') IS NULL THEN 'gregorian' ELSE written_year_calendar END
WHERE id = 'dffc08e8-e92b-4b19-a677-5b5f180a78d4';

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '8fd971ed-3b05-435c-9be7-b455bb113639', 'https://en.wikipedia.org/wiki/What''s_in_a_Name%3F_(play)', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '8fd971ed-3b05-435c-9be7-b455bb113639')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '8fd971ed-3b05-435c-9be7-b455bb113639' AND url = 'https://en.wikipedia.org/wiki/What''s_in_a_Name%3F_(play)');

-- بالادست پایین‌دست (Q7824793)
UPDATE public.works
SET written_year = COALESCE(written_year, 2001),
    written_year_calendar = CASE WHEN written_year IS NULL AND NULLIF(BTRIM(written_year_calendar), '') IS NULL THEN 'gregorian' ELSE written_year_calendar END
WHERE id = 'f3e87133-65ea-40dc-ad5f-8c0ae43186af';

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'aefeb91d-5e1e-46dd-ab46-2cdf545c420f', 'https://en.wikipedia.org/wiki/Topdog%2FUnderdog', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'aefeb91d-5e1e-46dd-ab46-2cdf545c420f')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'aefeb91d-5e1e-46dd-ab46-2cdf545c420f' AND url = 'https://en.wikipedia.org/wiki/Topdog%2FUnderdog');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'f2c7eff3-c9bc-4d4e-bf56-b502bd3bd052', 'https://en.wikipedia.org/wiki/The_Duck_Variations', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'f2c7eff3-c9bc-4d4e-bf56-b502bd3bd052')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'f2c7eff3-c9bc-4d4e-bf56-b502bd3bd052' AND url = 'https://en.wikipedia.org/wiki/The_Duck_Variations');

-- پابرهنه‌ها تمرین انقلاب می‌کنند (Q1215466)
UPDATE public.works
SET written_year = COALESCE(written_year, 1966),
    written_year_calendar = CASE WHEN written_year IS NULL AND NULLIF(BTRIM(written_year_calendar), '') IS NULL THEN 'gregorian' ELSE written_year_calendar END
WHERE id = '911abf6d-d15f-476e-b577-d04385be4ed0';

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'eccbe212-c770-432a-a0d0-35e2ea9544a3', 'https://en.wikipedia.org/wiki/The_Plebeians_Rehearse_the_Uprising', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'eccbe212-c770-432a-a0d0-35e2ea9544a3')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'eccbe212-c770-432a-a0d0-35e2ea9544a3' AND url = 'https://en.wikipedia.org/wiki/The_Plebeians_Rehearse_the_Uprising');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '5b4d0e1f-7466-45b3-9a80-ec61e4e7bbe7', 'https://en.wikipedia.org/wiki/Squirrels_(play)', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '5b4d0e1f-7466-45b3-9a80-ec61e4e7bbe7')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '5b4d0e1f-7466-45b3-9a80-ec61e4e7bbe7' AND url = 'https://en.wikipedia.org/wiki/Squirrels_(play)');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'a9d3bf09-a9b6-4a5b-ac52-5082a0ac7b38', 'https://fa.wikipedia.org/wiki/%D8%A7%D9%88%D9%86%D8%AF%DB%8C%D9%86_(%D9%86%D9%85%D8%A7%DB%8C%D8%B4%D9%86%D8%A7%D9%85%D9%87)', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'a9d3bf09-a9b6-4a5b-ac52-5082a0ac7b38')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'a9d3bf09-a9b6-4a5b-ac52-5082a0ac7b38' AND url = 'https://fa.wikipedia.org/wiki/%D8%A7%D9%88%D9%86%D8%AF%DB%8C%D9%86_(%D9%86%D9%85%D8%A7%DB%8C%D8%B4%D9%86%D8%A7%D9%85%D9%87)');

-- بازی سرباز (Q4659645)
UPDATE public.works
SET written_year = COALESCE(written_year, 1981),
    written_year_calendar = CASE WHEN written_year IS NULL AND NULLIF(BTRIM(written_year_calendar), '') IS NULL THEN 'gregorian' ELSE written_year_calendar END
WHERE id = 'be02fdc0-b564-4851-a1f2-892f2cf7d06e';

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'f8439ecf-315c-4489-b946-cdd3255e5918', 'https://en.wikipedia.org/wiki/A_Soldier''s_Play', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'f8439ecf-315c-4489-b946-cdd3255e5918')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'f8439ecf-315c-4489-b946-cdd3255e5918' AND url = 'https://en.wikipedia.org/wiki/A_Soldier''s_Play');

-- صاعقه (Q4150068)
UPDATE public.works
SET written_year = COALESCE(written_year, 1859),
    written_year_calendar = CASE WHEN written_year IS NULL AND NULLIF(BTRIM(written_year_calendar), '') IS NULL THEN 'gregorian' ELSE written_year_calendar END
WHERE id = 'f23664de-a57b-4103-a823-3fa3d9da8591';

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'aa36c461-ae2c-45df-b829-34da8f21ef98', 'https://en.wikipedia.org/wiki/The_Storm_(Ostrovsky)', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'aa36c461-ae2c-45df-b829-34da8f21ef98')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'aa36c461-ae2c-45df-b829-34da8f21ef98' AND url = 'https://en.wikipedia.org/wiki/The_Storm_(Ostrovsky)');

-- چلاق آینیشمان (Q831472)
UPDATE public.works
SET written_year = COALESCE(written_year, 1996),
    written_year_calendar = CASE WHEN written_year IS NULL AND NULLIF(BTRIM(written_year_calendar), '') IS NULL THEN 'gregorian' ELSE written_year_calendar END
WHERE id = '979ea8a5-93a9-41cb-8b4b-addd780a1386';

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '28c1fd7d-972e-436f-98c3-ceb09f1b6a60', 'https://en.wikipedia.org/wiki/The_Cripple_of_Inishmaan', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '28c1fd7d-972e-436f-98c3-ceb09f1b6a60')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '28c1fd7d-972e-436f-98c3-ceb09f1b6a60' AND url = 'https://en.wikipedia.org/wiki/The_Cripple_of_Inishmaan');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'c3dacf28-23e0-4570-ac26-ef055bb75263', 'https://en.wikipedia.org/wiki/The_Star-Spangled_Girl', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'c3dacf28-23e0-4570-ac26-ef055bb75263')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'c3dacf28-23e0-4570-ac26-ef055bb75263' AND url = 'https://en.wikipedia.org/wiki/The_Star-Spangled_Girl');

-- رادیو گلف (Q7280821)
UPDATE public.works
SET written_year = COALESCE(written_year, 2005),
    written_year_calendar = CASE WHEN written_year IS NULL AND NULLIF(BTRIM(written_year_calendar), '') IS NULL THEN 'gregorian' ELSE written_year_calendar END
WHERE id = 'ec9044f3-43b5-41da-9d9c-3a45c4087315';

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '3fcdd2ca-f0a8-48ef-a8f5-10289401f15a', 'https://en.wikipedia.org/wiki/Radio_Golf', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '3fcdd2ca-f0a8-48ef-a8f5-10289401f15a')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '3fcdd2ca-f0a8-48ef-a8f5-10289401f15a' AND url = 'https://en.wikipedia.org/wiki/Radio_Golf');

-- شکنجه و قتل ژان پل مارا به‌اجرای ساکنان تیمارستان شارنتون به کارگردانی مارکی دو ساد (Q1217144)
UPDATE public.works
SET written_year = COALESCE(written_year, 1963),
    written_year_calendar = CASE WHEN written_year IS NULL AND NULLIF(BTRIM(written_year_calendar), '') IS NULL THEN 'gregorian' ELSE written_year_calendar END
WHERE id = '12b37066-f76d-46d1-a65f-20659d6b8ba2';

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '85104e0a-1c6e-4d7a-b9ad-3fb6e2121b44', 'https://fa.wikipedia.org/wiki/%D9%85%D8%A7%D8%B1%D8%A7-%D8%B3%D8%A7%D8%AF', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '85104e0a-1c6e-4d7a-b9ad-3fb6e2121b44')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '85104e0a-1c6e-4d7a-b9ad-3fb6e2121b44' AND url = 'https://fa.wikipedia.org/wiki/%D9%85%D8%A7%D8%B1%D8%A7-%D8%B3%D8%A7%D8%AF');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'b47f09a2-097b-4698-9e4e-e39c666630f6', 'https://en.wikipedia.org/wiki/The_Sneeze_(play)', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'b47f09a2-097b-4698-9e4e-e39c666630f6')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'b47f09a2-097b-4698-9e4e-e39c666630f6' AND url = 'https://en.wikipedia.org/wiki/The_Sneeze_(play)');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '283ff94c-224a-4cfc-9424-439a112e6ea0', 'https://en.wikipedia.org/wiki/The_Lonesome_West', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '283ff94c-224a-4cfc-9424-439a112e6ea0')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '283ff94c-224a-4cfc-9424-439a112e6ea0' AND url = 'https://en.wikipedia.org/wiki/The_Lonesome_West');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '6cc6b22b-7927-4bd4-bb2a-5f3b79f7283d', 'https://fa.wikipedia.org/wiki/%D8%B2%D8%A8%D8%A7%D9%86_%DA%A9%D9%88%D9%87%D8%B3%D8%AA%D8%A7%D9%86', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '6cc6b22b-7927-4bd4-bb2a-5f3b79f7283d')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '6cc6b22b-7927-4bd4-bb2a-5f3b79f7283d' AND url = 'https://fa.wikipedia.org/wiki/%D8%B2%D8%A8%D8%A7%D9%86_%DA%A9%D9%88%D9%87%D8%B3%D8%AA%D8%A7%D9%86');

-- گاردن پارتی (Q3645585)
UPDATE public.works
SET written_year = COALESCE(written_year, 1963),
    written_year_calendar = CASE WHEN written_year IS NULL AND NULLIF(BTRIM(written_year_calendar), '') IS NULL THEN 'gregorian' ELSE written_year_calendar END
WHERE id = 'c013e7e8-8b15-4b19-9570-ee23a2b7fc23';

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'd0a16ddd-3d78-410b-81b0-2c5ae0bbb8e2', 'https://en.wikipedia.org/wiki/The_Garden_Party_(play)', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'd0a16ddd-3d78-410b-81b0-2c5ae0bbb8e2')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'd0a16ddd-3d78-410b-81b0-2c5ae0bbb8e2' AND url = 'https://en.wikipedia.org/wiki/The_Garden_Party_(play)');

-- دم در خروجی (Q3611902)
UPDATE public.works
SET written_year = COALESCE(written_year, 1926),
    written_year_calendar = CASE WHEN written_year IS NULL AND NULLIF(BTRIM(written_year_calendar), '') IS NULL THEN 'gregorian' ELSE written_year_calendar END
WHERE id = '9a48d08c-8761-4909-bf39-279117eb72cc';

-- برف در چله تابستان (Q375595)
UPDATE public.works
SET written_year = COALESCE(written_year, 1292),
    written_year_calendar = CASE WHEN written_year IS NULL AND NULLIF(BTRIM(written_year_calendar), '') IS NULL THEN 'gregorian' ELSE written_year_calendar END
WHERE id = '8849689d-46b0-4b72-8066-2acd7805e47f';

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'ad32d8a5-3fa5-4155-957c-88a75593c000', 'https://en.wikipedia.org/wiki/The_Injustice_to_Dou_E', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'ad32d8a5-3fa5-4155-957c-88a75593c000')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'ad32d8a5-3fa5-4155-957c-88a75593c000' AND url = 'https://en.wikipedia.org/wiki/The_Injustice_to_Dou_E');

-- قوی‌تر (Q7767064)
UPDATE public.works
SET written_year = COALESCE(written_year, 1889),
    written_year_calendar = CASE WHEN written_year IS NULL AND NULLIF(BTRIM(written_year_calendar), '') IS NULL THEN 'gregorian' ELSE written_year_calendar END
WHERE id = 'ee07b443-31ea-40d1-9ccd-4158495cdb37';

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '25f3585b-d310-42c8-9da8-7e9293a8977a', 'https://en.wikipedia.org/wiki/The_Stronger', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '25f3585b-d310-42c8-9da8-7e9293a8977a')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '25f3585b-d310-42c8-9da8-7e9293a8977a' AND url = 'https://en.wikipedia.org/wiki/The_Stronger');

-- نفرینِ قحطی‌زدگان (Q4380323)
UPDATE public.works
SET written_year = COALESCE(written_year, 1978),
    written_year_calendar = CASE WHEN written_year IS NULL AND NULLIF(BTRIM(written_year_calendar), '') IS NULL THEN 'gregorian' ELSE written_year_calendar END
WHERE id = '3885cb8c-64f5-4309-91f4-73a6ebf0b5c8';

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '1f05eaaa-a570-4bae-8550-6ccace8032c9', 'https://en.wikipedia.org/wiki/Curse_of_the_Starving_Class', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '1f05eaaa-a570-4bae-8550-6ccace8032c9')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '1f05eaaa-a570-4bae-8550-6ccace8032c9' AND url = 'https://en.wikipedia.org/wiki/Curse_of_the_Starving_Class');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '03a512a2-6393-46a0-ac6f-82221d9ef5ed', 'https://en.wikipedia.org/wiki/Ph%C3%A8dre', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '03a512a2-6393-46a0-ac6f-82221d9ef5ed')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '03a512a2-6393-46a0-ac6f-82221d9ef5ed' AND url = 'https://en.wikipedia.org/wiki/Ph%C3%A8dre');

-- عمارت تالی (Q7680111)
UPDATE public.works
SET written_year = COALESCE(written_year, 1980),
    written_year_calendar = CASE WHEN written_year IS NULL AND NULLIF(BTRIM(written_year_calendar), '') IS NULL THEN 'gregorian' ELSE written_year_calendar END
WHERE id = 'f572163c-bb3e-4714-88b1-1041e201a382';

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'b04743e4-9445-40a9-9a64-7fd1743cf4e7', 'https://en.wikipedia.org/wiki/Talley''s_Folly', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'b04743e4-9445-40a9-9a64-7fd1743cf4e7')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'b04743e4-9445-40a9-9a64-7fd1743cf4e7' AND url = 'https://en.wikipedia.org/wiki/Talley''s_Folly');

-- شش حلقه جدایی (Q3485622)
UPDATE public.works
SET written_year = COALESCE(written_year, 1990),
    written_year_calendar = CASE WHEN written_year IS NULL AND NULLIF(BTRIM(written_year_calendar), '') IS NULL THEN 'gregorian' ELSE written_year_calendar END
WHERE id = '2a2fb65a-dd6a-43c1-9e80-b8beb5dfa76c';

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'e1ceb08f-dc3f-4d22-8b9e-e4d7c7711459', 'https://en.wikipedia.org/wiki/Six_Degrees_of_Separation_(play)', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'e1ceb08f-dc3f-4d22-8b9e-e4d7c7711459')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'e1ceb08f-dc3f-4d22-8b9e-e4d7c7711459' AND url = 'https://en.wikipedia.org/wiki/Six_Degrees_of_Separation_(play)');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '2c091912-c192-4deb-b162-7fc16f951055', 'https://en.wikipedia.org/wiki/Vanya_and_Sonia_and_Masha_and_Spike', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '2c091912-c192-4deb-b162-7fc16f951055')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '2c091912-c192-4deb-b162-7fc16f951055' AND url = 'https://en.wikipedia.org/wiki/Vanya_and_Sonia_and_Masha_and_Spike');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'b05f5f80-2e73-4095-9627-bd7c8ef554f8', 'https://fa.wikipedia.org/wiki/%D8%B1%D9%88%D8%B3%D9%85%D8%B1%D8%B3%D9%87%D9%88%D9%84%D9%85', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'b05f5f80-2e73-4095-9627-bd7c8ef554f8')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'b05f5f80-2e73-4095-9627-bd7c8ef554f8' AND url = 'https://fa.wikipedia.org/wiki/%D8%B1%D9%88%D8%B3%D9%85%D8%B1%D8%B3%D9%87%D9%88%D9%84%D9%85');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'e37f7d8f-b24c-4887-b805-65320c877c32', 'https://fa.wikipedia.org/wiki/%D8%A7%DB%8C%D9%84%D9%81_%DA%A9%D9%88%DA%86%D9%88%D9%84%D9%88', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'e37f7d8f-b24c-4887-b805-65320c877c32')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'e37f7d8f-b24c-4887-b805-65320c877c32' AND url = 'https://fa.wikipedia.org/wiki/%D8%A7%DB%8C%D9%84%D9%81_%DA%A9%D9%88%DA%86%D9%88%D9%84%D9%88');

-- سه‌آمی (Q20045173)
UPDATE public.works
SET written_year = COALESCE(written_year, 1969),
    written_year_calendar = CASE WHEN written_year IS NULL AND NULLIF(BTRIM(written_year_calendar), '') IS NULL THEN 'gregorian' ELSE written_year_calendar END
WHERE id = '3de96080-5f4b-4bcd-972f-be9348d8fdac';

-- دست من (Q61438852)
UPDATE public.works
SET written_year = COALESCE(written_year, 2003),
    written_year_calendar = CASE WHEN written_year IS NULL AND NULLIF(BTRIM(written_year_calendar), '') IS NULL THEN 'gregorian' ELSE written_year_calendar END
WHERE id = 'd2aca610-8d4c-42fe-998e-8d6664c828ce';

-- مؤلف (Q61444522)
UPDATE public.works
SET written_year = COALESCE(written_year, 2009),
    written_year_calendar = CASE WHEN written_year IS NULL AND NULLIF(BTRIM(written_year_calendar), '') IS NULL THEN 'gregorian' ELSE written_year_calendar END
WHERE id = '615c59d2-bfdb-44bf-b01c-d4e03c50b0df';

-- تبار نیرومند (Q7767055)
UPDATE public.works
SET written_year = COALESCE(written_year, 1963),
    written_year_calendar = CASE WHEN written_year IS NULL AND NULLIF(BTRIM(written_year_calendar), '') IS NULL THEN 'gregorian' ELSE written_year_calendar END
WHERE id = 'fb94df01-e46a-4e7e-bf75-362cf24421ce';

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '95f65eec-eb9c-436f-bf14-15e7caa85097', 'https://en.wikipedia.org/wiki/The_Strong_Breed', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '95f65eec-eb9c-436f-bf14-15e7caa85097')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '95f65eec-eb9c-436f-bf14-15e7caa85097' AND url = 'https://en.wikipedia.org/wiki/The_Strong_Breed');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '25d9ce10-02a4-48da-a5b5-16b70dac9f92', 'https://en.wikipedia.org/wiki/Nightsongs_(play)', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '25d9ce10-02a4-48da-a5b5-16b70dac9f92')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '25d9ce10-02a4-48da-a5b5-16b70dac9f92' AND url = 'https://en.wikipedia.org/wiki/Nightsongs_(play)');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'ac2409dc-8242-4a95-b2e3-96f88908e3b2', 'https://fa.wikipedia.org/wiki/%D8%AE%D8%A7%D9%84%DB%8C%E2%80%8C%D8%A8%D9%86%D8%AF_%D8%AF%D9%86%DB%8C%D8%A7%DB%8C_%D8%BA%D8%B1%D8%A8', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'ac2409dc-8242-4a95-b2e3-96f88908e3b2')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'ac2409dc-8242-4a95-b2e3-96f88908e3b2' AND url = 'https://fa.wikipedia.org/wiki/%D8%AE%D8%A7%D9%84%DB%8C%E2%80%8C%D8%A8%D9%86%D8%AF_%D8%AF%D9%86%DB%8C%D8%A7%DB%8C_%D8%BA%D8%B1%D8%A8');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '5f080d33-2e0e-4dac-b5d5-b7300be57c9b', 'https://en.wikipedia.org/wiki/Goodnight_Desdemona_(Good_Morning_Juliet)', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '5f080d33-2e0e-4dac-b5d5-b7300be57c9b')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '5f080d33-2e0e-4dac-b5d5-b7300be57c9b' AND url = 'https://en.wikipedia.org/wiki/Goodnight_Desdemona_(Good_Morning_Juliet)');

-- من راپاپورت نیستم (Q5966593)
UPDATE public.works
SET written_year = COALESCE(written_year, 1984),
    written_year_calendar = CASE WHEN written_year IS NULL AND NULLIF(BTRIM(written_year_calendar), '') IS NULL THEN 'gregorian' ELSE written_year_calendar END
WHERE id = '0e8718bc-dba5-4da1-b438-d48d75df3248';

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '5eeb790b-af33-4c4f-a862-61fb947629d6', 'https://en.wikipedia.org/wiki/I''m_Not_Rappaport', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '5eeb790b-af33-4c4f-a862-61fb947629d6')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '5eeb790b-af33-4c4f-a862-61fb947629d6' AND url = 'https://en.wikipedia.org/wiki/I''m_Not_Rappaport');

-- دیوانه بر بام (Q112303911)
UPDATE public.works
SET written_year = COALESCE(written_year, 1916),
    written_year_calendar = CASE WHEN written_year IS NULL AND NULLIF(BTRIM(written_year_calendar), '') IS NULL THEN 'gregorian' ELSE written_year_calendar END
WHERE id = 'd9cb4619-ef19-4fa4-a0dc-10055b208edc';

-- رویای پاییزی (Q24964812)
UPDATE public.works
SET written_year = COALESCE(written_year, 1999),
    written_year_calendar = CASE WHEN written_year IS NULL AND NULLIF(BTRIM(written_year_calendar), '') IS NULL THEN 'gregorian' ELSE written_year_calendar END
WHERE id = '66df4561-18e6-4f96-a518-40327e5cdfad';

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '94dc8bd9-60f6-446d-baec-cc818873c81a', 'https://en.wikipedia.org/wiki/Dream_of_Autumn', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '94dc8bd9-60f6-446d-baec-cc818873c81a')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '94dc8bd9-60f6-446d-baec-cc818873c81a' AND url = 'https://en.wikipedia.org/wiki/Dream_of_Autumn');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '4cc5b69b-84c7-49aa-8426-8f9993d9858d', 'https://en.wikipedia.org/wiki/I_Am_the_Wind', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '4cc5b69b-84c7-49aa-8426-8f9993d9858d')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '4cc5b69b-84c7-49aa-8426-8f9993d9858d' AND url = 'https://en.wikipedia.org/wiki/I_Am_the_Wind');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'ce58cc8b-a417-4490-9ebe-238940d46c67', 'https://en.wikipedia.org/wiki/The_Rules_of_the_Game_(play)', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'ce58cc8b-a417-4490-9ebe-238940d46c67')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'ce58cc8b-a417-4490-9ebe-238940d46c67' AND url = 'https://en.wikipedia.org/wiki/The_Rules_of_the_Game_(play)');

-- حق با شماست (اگر چنین می‌پندارید) (Q628889)
UPDATE public.works
SET written_year = COALESCE(written_year, 1917),
    written_year_calendar = CASE WHEN written_year IS NULL AND NULLIF(BTRIM(written_year_calendar), '') IS NULL THEN 'gregorian' ELSE written_year_calendar END
WHERE id = 'cb62b1cf-2a44-465d-b9e9-cc8b4ec6ddeb';

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '1c7ebc74-ec8a-48a5-8239-fac1c9d009e4', 'https://fa.wikipedia.org/wiki/%D8%AD%D9%82_%D8%A8%D8%A7_%D8%B4%D9%85%D8%A7%D8%B3%D8%AA_(%D8%A7%DA%AF%D8%B1_%DA%86%D9%86%DB%8C%D9%86_%D9%85%DB%8C%E2%80%8C%D9%BE%D9%86%D8%AF%D8%A7%D8%B1%DB%8C%D8%AF)', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '1c7ebc74-ec8a-48a5-8239-fac1c9d009e4')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '1c7ebc74-ec8a-48a5-8239-fac1c9d009e4' AND url = 'https://fa.wikipedia.org/wiki/%D8%AD%D9%82_%D8%A8%D8%A7_%D8%B4%D9%85%D8%A7%D8%B3%D8%AA_(%D8%A7%DA%AF%D8%B1_%DA%86%D9%86%DB%8C%D9%86_%D9%85%DB%8C%E2%80%8C%D9%BE%D9%86%D8%AF%D8%A7%D8%B1%DB%8C%D8%AF)');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'ac77193e-122a-4d53-b125-0368fda3b14e', 'https://en.wikipedia.org/wiki/The_Advertisement', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'ac77193e-122a-4d53-b125-0368fda3b14e')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'ac77193e-122a-4d53-b125-0368fda3b14e' AND url = 'https://en.wikipedia.org/wiki/The_Advertisement');

-- سه روز باران (Q7797440)
UPDATE public.works
SET written_year = COALESCE(written_year, 1997),
    written_year_calendar = CASE WHEN written_year IS NULL AND NULLIF(BTRIM(written_year_calendar), '') IS NULL THEN 'gregorian' ELSE written_year_calendar END
WHERE id = 'e53de766-10bb-4d94-9621-830300b2893a';

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'b0c1d4b8-80c3-48f6-8b27-cc98f91237f9', 'https://en.wikipedia.org/wiki/Three_Days_of_Rain', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'b0c1d4b8-80c3-48f6-8b27-cc98f91237f9')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'b0c1d4b8-80c3-48f6-8b27-cc98f91237f9' AND url = 'https://en.wikipedia.org/wiki/Three_Days_of_Rain');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'cf85cbc3-bd78-46fc-b8a8-0ae2f58576ba', 'https://en.wikipedia.org/wiki/The_Royal_Hunt_of_the_Sun', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'cf85cbc3-bd78-46fc-b8a8-0ae2f58576ba')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'cf85cbc3-bd78-46fc-b8a8-0ae2f58576ba' AND url = 'https://en.wikipedia.org/wiki/The_Royal_Hunt_of_the_Sun');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '5100d462-64e4-4127-9055-ce2857b7e507', 'https://fa.wikipedia.org/wiki/%D9%85%D8%B1%DA%AF_%D8%A8%D8%B3%DB%8C_%D8%A7%D8%B3%D9%85%DB%8C%D8%AA', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '5100d462-64e4-4127-9055-ce2857b7e507')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '5100d462-64e4-4127-9055-ce2857b7e507' AND url = 'https://fa.wikipedia.org/wiki/%D9%85%D8%B1%DA%AF_%D8%A8%D8%B3%DB%8C_%D8%A7%D8%B3%D9%85%DB%8C%D8%AA');

-- موقتی‌ها (Q10442897)
UPDATE public.works
SET written_year = COALESCE(written_year, 1956),
    written_year_calendar = CASE WHEN written_year IS NULL AND NULLIF(BTRIM(written_year_calendar), '') IS NULL THEN 'gregorian' ELSE written_year_calendar END
WHERE id = '117c4135-3469-4e20-80b5-0e84c95018a4';

-- بازرس (Q7540177)
UPDATE public.works
SET written_year = COALESCE(written_year, 1970),
    written_year_calendar = CASE WHEN written_year IS NULL AND NULLIF(BTRIM(written_year_calendar), '') IS NULL THEN 'gregorian' ELSE written_year_calendar END
WHERE id = '7af89f0d-d652-46b6-8bf3-e8205171ed77';

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '40878462-173c-4152-a456-7f846f322a89', 'https://en.wikipedia.org/wiki/Sleuth_(play)', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '40878462-173c-4152-a456-7f846f322a89')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '40878462-173c-4152-a456-7f846f322a89' AND url = 'https://en.wikipedia.org/wiki/Sleuth_(play)');

-- پاره‌سنگ در جیب‌هایش (Q7619321)
UPDATE public.works
SET written_year = COALESCE(written_year, 1996),
    written_year_calendar = CASE WHEN written_year IS NULL AND NULLIF(BTRIM(written_year_calendar), '') IS NULL THEN 'gregorian' ELSE written_year_calendar END
WHERE id = 'f0eab39f-1165-4e38-96af-883683a75ed7';

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'bb1d3be5-55ee-4891-8c82-e8e8a5c118f5', 'https://en.wikipedia.org/wiki/Stones_in_His_Pockets', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'bb1d3be5-55ee-4891-8c82-e8e8a5c118f5')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'bb1d3be5-55ee-4891-8c82-e8e8a5c118f5' AND url = 'https://en.wikipedia.org/wiki/Stones_in_His_Pockets');

-- خانم سویچ عجیب (Q4443357)
UPDATE public.works
SET written_year = COALESCE(written_year, 1950),
    written_year_calendar = CASE WHEN written_year IS NULL AND NULLIF(BTRIM(written_year_calendar), '') IS NULL THEN 'gregorian' ELSE written_year_calendar END
WHERE id = '63100ca5-21f4-4692-a65a-537da8cffc63';

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'fdacb9ba-6eb0-4886-b73e-e1e2467888e6', 'https://en.wikipedia.org/wiki/The_Curious_Savage', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'fdacb9ba-6eb0-4886-b73e-e1e2467888e6')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'fdacb9ba-6eb0-4886-b73e-e1e2467888e6' AND url = 'https://en.wikipedia.org/wiki/The_Curious_Savage');

-- مارا ساد (Q1217144)
UPDATE public.works
SET written_year = COALESCE(written_year, 1963),
    written_year_calendar = CASE WHEN written_year IS NULL AND NULLIF(BTRIM(written_year_calendar), '') IS NULL THEN 'gregorian' ELSE written_year_calendar END
WHERE id = '706b74ab-b218-45eb-ad16-b1b454ee92b4';

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'de3bbadb-813f-4519-96df-ea375579fb83', 'https://fa.wikipedia.org/wiki/%D9%85%D8%A7%D8%B1%D8%A7-%D8%B3%D8%A7%D8%AF', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'de3bbadb-813f-4519-96df-ea375579fb83')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'de3bbadb-813f-4519-96df-ea375579fb83' AND url = 'https://fa.wikipedia.org/wiki/%D9%85%D8%A7%D8%B1%D8%A7-%D8%B3%D8%A7%D8%AF');

-- زمان و مکان (Q60714475)
UPDATE public.works
SET written_year = COALESCE(written_year, 1988),
    written_year_calendar = CASE WHEN written_year IS NULL AND NULLIF(BTRIM(written_year_calendar), '') IS NULL THEN 'gregorian' ELSE written_year_calendar END
WHERE id = '84f93728-edfd-4bd4-8823-cb82f82d3541';

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '216655e2-84f2-472a-b2ca-71b0e049425e', 'https://en.wikipedia.org/wiki/Seven_Doors', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '216655e2-84f2-472a-b2ca-71b0e049425e')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '216655e2-84f2-472a-b2ca-71b0e049425e' AND url = 'https://en.wikipedia.org/wiki/Seven_Doors');

-- غروب روزهای آخر پاییز (Q319022)
UPDATE public.works
SET written_year = COALESCE(written_year, 1957),
    written_year_calendar = CASE WHEN written_year IS NULL AND NULLIF(BTRIM(written_year_calendar), '') IS NULL THEN 'gregorian' ELSE written_year_calendar END
WHERE id = '4ce7d7d9-ad73-45d2-abe8-1786858d62a6';

-- پیروزی تخم‌مرغ (Q7770298)
UPDATE public.works
SET written_year = COALESCE(written_year, 1921),
    written_year_calendar = CASE WHEN written_year IS NULL AND NULLIF(BTRIM(written_year_calendar), '') IS NULL THEN 'gregorian' ELSE written_year_calendar END
WHERE id = 'f57e4b36-efa6-4fac-a1c3-11a5430931c6';

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '5bf7b02b-2301-4096-a281-36f506f79d56', 'https://en.wikipedia.org/wiki/The_Triumph_of_the_Egg', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '5bf7b02b-2301-4096-a281-36f506f79d56')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '5bf7b02b-2301-4096-a281-36f506f79d56' AND url = 'https://en.wikipedia.org/wiki/The_Triumph_of_the_Egg');

-- شوالیه خسیس (Q3221232)
UPDATE public.works
SET written_year = COALESCE(written_year, 1830),
    written_year_calendar = CASE WHEN written_year IS NULL AND NULLIF(BTRIM(written_year_calendar), '') IS NULL THEN 'gregorian' ELSE written_year_calendar END
WHERE id = '0880f0c9-ba90-47aa-977a-792184235e55';

-- موتسارت و سالی‌یری (Q4305148)
UPDATE public.works
SET written_year = COALESCE(written_year, 1830),
    written_year_calendar = CASE WHEN written_year IS NULL AND NULLIF(BTRIM(written_year_calendar), '') IS NULL THEN 'gregorian' ELSE written_year_calendar END
WHERE id = 'a5a5362c-f3ff-46e9-99e0-9f8f095564df';

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '6fcfc028-8f02-4975-93c4-9f195fc91272', 'https://en.wikipedia.org/wiki/Mozart_and_Salieri_(play)', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '6fcfc028-8f02-4975-93c4-9f195fc91272')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '6fcfc028-8f02-4975-93c4-9f195fc91272' AND url = 'https://en.wikipedia.org/wiki/Mozart_and_Salieri_(play)');

-- مهمان سنگی (Q143688)
UPDATE public.works
SET written_year = COALESCE(written_year, 1830),
    written_year_calendar = CASE WHEN written_year IS NULL AND NULLIF(BTRIM(written_year_calendar), '') IS NULL THEN 'gregorian' ELSE written_year_calendar END
WHERE id = 'fa7ea08b-4d75-4158-b8cb-37b991cbf139';

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'a03d582b-7986-45d8-a7b4-f4747253ac9a', 'https://en.wikipedia.org/wiki/The_Stone_Guest_(play)', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'a03d582b-7986-45d8-a7b4-f4747253ac9a')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'a03d582b-7986-45d8-a7b4-f4747253ac9a' AND url = 'https://en.wikipedia.org/wiki/The_Stone_Guest_(play)');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '3e9c47cb-b2e9-4fd8-b4e0-ef0d9f46f756', 'https://en.wikipedia.org/wiki/Il_teatro_comico', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '3e9c47cb-b2e9-4fd8-b4e0-ef0d9f46f756')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '3e9c47cb-b2e9-4fd8-b4e0-ef0d9f46f756' AND url = 'https://en.wikipedia.org/wiki/Il_teatro_comico');

-- ترانه‌ای در تاریکان (Q4659680)
UPDATE public.works
SET written_year = COALESCE(written_year, 1966),
    written_year_calendar = CASE WHEN written_year IS NULL AND NULLIF(BTRIM(written_year_calendar), '') IS NULL THEN 'gregorian' ELSE written_year_calendar END
WHERE id = '56a78983-ec80-4a3f-8ba6-1cf3e12561b1';

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'b05e14fb-1714-474c-9c27-df5ba32adcc8', 'https://en.wikipedia.org/wiki/A_Song_at_Twilight', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'b05e14fb-1714-474c-9c27-df5ba32adcc8')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'b05e14fb-1714-474c-9c27-df5ba32adcc8' AND url = 'https://en.wikipedia.org/wiki/A_Song_at_Twilight');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '314b5aaa-16af-42f2-bad7-b18bae6b0add', 'https://en.wikipedia.org/wiki/Shadows_of_the_Evening', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '314b5aaa-16af-42f2-bad7-b18bae6b0add')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '314b5aaa-16af-42f2-bad7-b18bae6b0add' AND url = 'https://en.wikipedia.org/wiki/Shadows_of_the_Evening');

-- جناب پاول (Q15435943)
UPDATE public.works
SET written_year = COALESCE(written_year, 1993),
    written_year_calendar = CASE WHEN written_year IS NULL AND NULLIF(BTRIM(written_year_calendar), '') IS NULL THEN 'gregorian' ELSE written_year_calendar END
WHERE id = '17bd0c57-20eb-4f53-a0fb-bfa5a77a2768';

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '9ea96f92-09ab-461b-8a1d-f690c31dbf58', 'https://en.wikipedia.org/wiki/Outside_Mullingar', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '9ea96f92-09ab-461b-8a1d-f690c31dbf58')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '9ea96f92-09ab-461b-8a1d-f690c31dbf58' AND url = 'https://en.wikipedia.org/wiki/Outside_Mullingar');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '12b86a46-be6a-47d3-911d-34165818205c', 'https://en.wikipedia.org/wiki/Outside_Mullingar', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '12b86a46-be6a-47d3-911d-34165818205c')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '12b86a46-be6a-47d3-911d-34165818205c' AND url = 'https://en.wikipedia.org/wiki/Outside_Mullingar');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '9b7fd3d4-11be-46e0-ba5c-2e1ce6fb7ae2', 'https://fa.wikipedia.org/wiki/%D8%B4%D8%A7%DA%A9%D9%88%D9%86%D8%AA%D8%A7%D9%84%D8%A7_(%D9%86%D9%85%D8%A7%DB%8C%D8%B4%D9%86%D8%A7%D9%85%D9%87)', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '9b7fd3d4-11be-46e0-ba5c-2e1ce6fb7ae2')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '9b7fd3d4-11be-46e0-ba5c-2e1ce6fb7ae2' AND url = 'https://fa.wikipedia.org/wiki/%D8%B4%D8%A7%DA%A9%D9%88%D9%86%D8%AA%D8%A7%D9%84%D8%A7_(%D9%86%D9%85%D8%A7%DB%8C%D8%B4%D9%86%D8%A7%D9%85%D9%87)');

-- الکترا (Q106098789)
UPDATE public.works
SET written_year = COALESCE(written_year, 2001),
    written_year_calendar = CASE WHEN written_year IS NULL AND NULLIF(BTRIM(written_year_calendar), '') IS NULL THEN 'gregorian' ELSE written_year_calendar END
WHERE id = '318cd789-a63c-489d-972c-2d8189555b59';

-- زنان تراخیس (Q945342)
UPDATE public.works
SET written_year = COALESCE(written_year, -445),
    written_year_calendar = CASE WHEN written_year IS NULL AND NULLIF(BTRIM(written_year_calendar), '') IS NULL THEN 'gregorian' ELSE written_year_calendar END
WHERE id = 'd704f58b-f025-4c45-94ec-8fc99f0843cc';

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '54ff17a5-3e1d-4f66-bd24-3f8a82883e65', 'https://fa.wikipedia.org/wiki/%D8%B2%D9%86%D8%A7%D9%86_%D8%AA%D8%B1%D8%A7%D8%AE%DB%8C%D8%B3', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '54ff17a5-3e1d-4f66-bd24-3f8a82883e65')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '54ff17a5-3e1d-4f66-bd24-3f8a82883e65' AND url = 'https://fa.wikipedia.org/wiki/%D8%B2%D9%86%D8%A7%D9%86_%D8%AA%D8%B1%D8%A7%D8%AE%DB%8C%D8%B3');

-- مردگان بی کفن و دفن (Q1085507)
UPDATE public.works
SET written_year = COALESCE(written_year, 1947),
    written_year_calendar = CASE WHEN written_year IS NULL AND NULLIF(BTRIM(written_year_calendar), '') IS NULL THEN 'gregorian' ELSE written_year_calendar END
WHERE id = '69df343c-e477-4911-8ac8-f9052d51bc73';

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '986aee63-0034-48f6-9a37-c010afb90890', 'https://fa.wikipedia.org/wiki/%D9%86%D8%A7%DA%AF%D9%87%D8%A7%D9%86_%D8%AA%D8%A7%D8%A8%D8%B3%D8%AA%D8%A7%D9%86_%DA%AF%D8%B0%D8%B4%D8%AA%D9%87', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '986aee63-0034-48f6-9a37-c010afb90890')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '986aee63-0034-48f6-9a37-c010afb90890' AND url = 'https://fa.wikipedia.org/wiki/%D9%86%D8%A7%DA%AF%D9%87%D8%A7%D9%86_%D8%AA%D8%A7%D8%A8%D8%B3%D8%AA%D8%A7%D9%86_%DA%AF%D8%B0%D8%B4%D8%AA%D9%87');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'd0125a71-d669-417c-b0b1-cd115bf4c235', 'https://fa.wikipedia.org/wiki/%D8%B3%D9%87_%D8%AE%D9%88%D8%A7%D9%87%D8%B1', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'd0125a71-d669-417c-b0b1-cd115bf4c235')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'd0125a71-d669-417c-b0b1-cd115bf4c235' AND url = 'https://fa.wikipedia.org/wiki/%D8%B3%D9%87_%D8%AE%D9%88%D8%A7%D9%87%D8%B1');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'b3657398-3a99-4f73-b476-9b60684c87a1', 'https://fa.wikipedia.org/wiki/%D8%A7%D9%85%D9%BE%D8%B1%D8%A7%D8%AA%D9%88%D8%B1_%D8%AC%D9%88%D9%86%D8%B2', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'b3657398-3a99-4f73-b476-9b60684c87a1')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'b3657398-3a99-4f73-b476-9b60684c87a1' AND url = 'https://fa.wikipedia.org/wiki/%D8%A7%D9%85%D9%BE%D8%B1%D8%A7%D8%AA%D9%88%D8%B1_%D8%AC%D9%88%D9%86%D8%B2');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '4119597f-cede-4768-bd92-373ab552c17c', 'https://en.wikipedia.org/wiki/Farewell_in_June', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '4119597f-cede-4768-bd92-373ab552c17c')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '4119597f-cede-4768-bd92-373ab552c17c' AND url = 'https://en.wikipedia.org/wiki/Farewell_in_June');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'f14f90b9-33e2-4331-9fcc-9cd5052f0053', 'https://en.wikipedia.org/wiki/Sure_Thing_(play)', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'f14f90b9-33e2-4331-9fcc-9cd5052f0053')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'f14f90b9-33e2-4331-9fcc-9cd5052f0053' AND url = 'https://en.wikipedia.org/wiki/Sure_Thing_(play)');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'e79121af-2340-4a3a-8cad-29c7a272c599', 'https://fa.wikipedia.org/wiki/%D9%85%D8%B1%D8%AF_%D8%A8%D8%A7%D9%84%D8%B4%DB%8C', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'e79121af-2340-4a3a-8cad-29c7a272c599')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'e79121af-2340-4a3a-8cad-29c7a272c599' AND url = 'https://fa.wikipedia.org/wiki/%D9%85%D8%B1%D8%AF_%D8%A8%D8%A7%D9%84%D8%B4%DB%8C');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'fd3ffccc-2b38-46b5-9966-a3ee974bbff1', 'https://fa.wikipedia.org/wiki/%D9%85%D8%B1%D8%AF_%D8%A8%D8%A7%D9%84%D8%B4%DB%8C', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'fd3ffccc-2b38-46b5-9966-a3ee974bbff1')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'fd3ffccc-2b38-46b5-9966-a3ee974bbff1' AND url = 'https://fa.wikipedia.org/wiki/%D9%85%D8%B1%D8%AF_%D8%A8%D8%A7%D9%84%D8%B4%DB%8C');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '1f39bc5c-6e43-4019-b1af-e394098422e5', 'https://en.wikipedia.org/wiki/Words%2C_Words%2C_Words', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '1f39bc5c-6e43-4019-b1af-e394098422e5')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '1f39bc5c-6e43-4019-b1af-e394098422e5' AND url = 'https://en.wikipedia.org/wiki/Words%2C_Words%2C_Words');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '6c6c0b21-a000-4937-92b2-ddd99df2a1c7', 'https://en.wikipedia.org/wiki/Words%2C_Words%2C_Words', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '6c6c0b21-a000-4937-92b2-ddd99df2a1c7')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '6c6c0b21-a000-4937-92b2-ddd99df2a1c7' AND url = 'https://en.wikipedia.org/wiki/Words%2C_Words%2C_Words');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '1bf2bf66-a655-4cd7-91ea-43c09aef1841', 'https://fa.wikipedia.org/wiki/%D9%85%D8%A7%D9%84%DB%8C_%D8%B3%D9%88%DB%8C%DB%8C%D9%86%DB%8C', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '1bf2bf66-a655-4cd7-91ea-43c09aef1841')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '1bf2bf66-a655-4cd7-91ea-43c09aef1841' AND url = 'https://fa.wikipedia.org/wiki/%D9%85%D8%A7%D9%84%DB%8C_%D8%B3%D9%88%DB%8C%DB%8C%D9%86%DB%8C');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '647beca5-0489-4ca7-964f-59baaa641b5a', 'https://fa.wikipedia.org/wiki/%D9%85%D9%84%DA%A9%D9%87_%D8%B2%DB%8C%D8%A8%D8%A7%DB%8C%DB%8C_%D9%84%DB%8C_%D9%86%DB%8C%D9%86', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '647beca5-0489-4ca7-964f-59baaa641b5a')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '647beca5-0489-4ca7-964f-59baaa641b5a' AND url = 'https://fa.wikipedia.org/wiki/%D9%85%D9%84%DA%A9%D9%87_%D8%B2%DB%8C%D8%A8%D8%A7%DB%8C%DB%8C_%D9%84%DB%8C_%D9%86%DB%8C%D9%86');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '7da881d8-f9f5-4e6d-b062-6d026611c8e6', 'https://fa.wikipedia.org/wiki/%D8%A8%D8%A7%D9%84%D8%A7%D8%A8%D8%B1_%D8%BA%D8%B0%D8%A7', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '7da881d8-f9f5-4e6d-b062-6d026611c8e6')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '7da881d8-f9f5-4e6d-b062-6d026611c8e6' AND url = 'https://fa.wikipedia.org/wiki/%D8%A8%D8%A7%D9%84%D8%A7%D8%A8%D8%B1_%D8%BA%D8%B0%D8%A7');

-- خانواده تت (Q1327537)
UPDATE public.works
SET written_year = COALESCE(written_year, 1966),
    written_year_calendar = CASE WHEN written_year IS NULL AND NULLIF(BTRIM(written_year_calendar), '') IS NULL THEN 'gregorian' ELSE written_year_calendar END
WHERE id = '2fbcc4d8-765a-4404-9272-3cad4f00e395';

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '6eeb46b7-8a14-4025-957f-80a0a2ec0ca6', 'https://en.wikipedia.org/wiki/The_Mandrake', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '6eeb46b7-8a14-4025-957f-80a0a2ec0ca6')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '6eeb46b7-8a14-4025-957f-80a0a2ec0ca6' AND url = 'https://en.wikipedia.org/wiki/The_Mandrake');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '66b5567d-12c2-44a4-8953-f361ea7f54c1', 'https://fa.wikipedia.org/wiki/%D8%B7%D9%84%D8%B3%D9%85_%D9%BE%D8%B1%D9%88%D8%A7%D9%86%D9%87', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '66b5567d-12c2-44a4-8953-f361ea7f54c1')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '66b5567d-12c2-44a4-8953-f361ea7f54c1' AND url = 'https://fa.wikipedia.org/wiki/%D8%B7%D9%84%D8%B3%D9%85_%D9%BE%D8%B1%D9%88%D8%A7%D9%86%D9%87');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '54c12a7c-e9a8-43c6-b28c-84267709383d', 'https://fa.wikipedia.org/wiki/%D8%B7%D9%84%D8%B3%D9%85_%D9%BE%D8%B1%D9%88%D8%A7%D9%86%D9%87', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '54c12a7c-e9a8-43c6-b28c-84267709383d')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '54c12a7c-e9a8-43c6-b28c-84267709383d' AND url = 'https://fa.wikipedia.org/wiki/%D8%B7%D9%84%D8%B3%D9%85_%D9%BE%D8%B1%D9%88%D8%A7%D9%86%D9%87');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '4d8616c6-8ff3-485f-8fc4-9f18289ed57a', 'https://en.wikipedia.org/wiki/The_Acharnians', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '4d8616c6-8ff3-485f-8fc4-9f18289ed57a')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '4d8616c6-8ff3-485f-8fc4-9f18289ed57a' AND url = 'https://en.wikipedia.org/wiki/The_Acharnians');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '17771d16-bfe9-4301-a101-bc6cc0a41914', 'https://fa.wikipedia.org/wiki/%D8%B4%D9%88%D8%A7%D9%84%DB%8C%D9%87%E2%80%8C%D9%87%D8%A7', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '17771d16-bfe9-4301-a101-bc6cc0a41914')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '17771d16-bfe9-4301-a101-bc6cc0a41914' AND url = 'https://fa.wikipedia.org/wiki/%D8%B4%D9%88%D8%A7%D9%84%DB%8C%D9%87%E2%80%8C%D9%87%D8%A7');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '49c43994-308c-441b-a540-5d3de126fa44', 'https://fa.wikipedia.org/wiki/%D8%A7%D8%A8%D8%B1%D9%87%D8%A7_(%D9%86%D9%85%D8%A7%DB%8C%D8%B4%D9%86%D8%A7%D9%85%D9%87)', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '49c43994-308c-441b-a540-5d3de126fa44')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '49c43994-308c-441b-a540-5d3de126fa44' AND url = 'https://fa.wikipedia.org/wiki/%D8%A7%D8%A8%D8%B1%D9%87%D8%A7_(%D9%86%D9%85%D8%A7%DB%8C%D8%B4%D9%86%D8%A7%D9%85%D9%87)');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '7a31bdf8-feea-47a8-bbda-c7d4ba555fe7', 'https://en.wikipedia.org/wiki/The_Wasps', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '7a31bdf8-feea-47a8-bbda-c7d4ba555fe7')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '7a31bdf8-feea-47a8-bbda-c7d4ba555fe7' AND url = 'https://en.wikipedia.org/wiki/The_Wasps');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'efccae72-3ad4-4ceb-a426-752336674e8c', 'https://fa.wikipedia.org/wiki/%D9%BE%D8%B1%D9%86%D8%AF%DA%AF%D8%A7%D9%86_(%D8%A2%D8%B1%DB%8C%D8%B3%D8%AA%D9%88%D9%81%D8%A7%D9%86)', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'efccae72-3ad4-4ceb-a426-752336674e8c')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'efccae72-3ad4-4ceb-a426-752336674e8c' AND url = 'https://fa.wikipedia.org/wiki/%D9%BE%D8%B1%D9%86%D8%AF%DA%AF%D8%A7%D9%86_(%D8%A2%D8%B1%DB%8C%D8%B3%D8%AA%D9%88%D9%81%D8%A7%D9%86)');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '4d3324f5-2af1-4c71-9755-b502825f08c0', 'https://fa.wikipedia.org/wiki/%D9%BE%D8%B1%D9%86%D8%AF%DA%AF%D8%A7%D9%86_(%D8%A2%D8%B1%DB%8C%D8%B3%D8%AA%D9%88%D9%81%D8%A7%D9%86)', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '4d3324f5-2af1-4c71-9755-b502825f08c0')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '4d3324f5-2af1-4c71-9755-b502825f08c0' AND url = 'https://fa.wikipedia.org/wiki/%D9%BE%D8%B1%D9%86%D8%AF%DA%AF%D8%A7%D9%86_(%D8%A2%D8%B1%DB%8C%D8%B3%D8%AA%D9%88%D9%81%D8%A7%D9%86)');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '6fcaabaa-dfe0-4612-a716-37737a98cad6', 'https://fa.wikipedia.org/wiki/%D9%84%DB%8C%D8%B3%DB%8C%D8%B3%D8%AA%D8%B1%D8%A7%D8%AA%D8%A7', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '6fcaabaa-dfe0-4612-a716-37737a98cad6')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '6fcaabaa-dfe0-4612-a716-37737a98cad6' AND url = 'https://fa.wikipedia.org/wiki/%D9%84%DB%8C%D8%B3%DB%8C%D8%B3%D8%AA%D8%B1%D8%A7%D8%AA%D8%A7');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'f69aafc4-796d-452f-b759-5404ca67d7cf', 'https://en.wikipedia.org/wiki/Thesmophoriazusae', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'f69aafc4-796d-452f-b759-5404ca67d7cf')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'f69aafc4-796d-452f-b759-5404ca67d7cf' AND url = 'https://en.wikipedia.org/wiki/Thesmophoriazusae');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'f6a4175d-e261-4997-85f7-6f51b46d4f6a', 'https://en.wikipedia.org/wiki/Play_It_Again%2C_Sam_(play)', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'f6a4175d-e261-4997-85f7-6f51b46d4f6a')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'f6a4175d-e261-4997-85f7-6f51b46d4f6a' AND url = 'https://en.wikipedia.org/wiki/Play_It_Again%2C_Sam_(play)');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '7b0c52aa-0242-4fd2-8963-fbd316fd17be', 'https://en.wikipedia.org/wiki/Don''t_Drink_the_Water_(play)', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '7b0c52aa-0242-4fd2-8963-fbd316fd17be')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '7b0c52aa-0242-4fd2-8963-fbd316fd17be' AND url = 'https://en.wikipedia.org/wiki/Don''t_Drink_the_Water_(play)');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'b2657fce-5ca8-413d-9ab3-909d27daf0b3', 'https://fa.wikipedia.org/wiki/%D9%85%D8%B1%DA%AF_%D9%88_%D8%AF%D9%88%D8%B4%DB%8C%D8%B2%D9%87_(%D9%86%D9%85%D8%A7%DB%8C%D8%B4%D9%86%D8%A7%D9%85%D9%87)', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'b2657fce-5ca8-413d-9ab3-909d27daf0b3')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'b2657fce-5ca8-413d-9ab3-909d27daf0b3' AND url = 'https://fa.wikipedia.org/wiki/%D9%85%D8%B1%DA%AF_%D9%88_%D8%AF%D9%88%D8%B4%DB%8C%D8%B2%D9%87_(%D9%86%D9%85%D8%A7%DB%8C%D8%B4%D9%86%D8%A7%D9%85%D9%87)');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'dc86bf9f-5be3-4b3d-952c-4ea5cdc9ad1d', 'https://fa.wikipedia.org/wiki/%D9%85%D8%B1%DA%AF_%D9%88_%D8%AF%D9%88%D8%B4%DB%8C%D8%B2%D9%87_(%D9%86%D9%85%D8%A7%DB%8C%D8%B4%D9%86%D8%A7%D9%85%D9%87)', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'dc86bf9f-5be3-4b3d-952c-4ea5cdc9ad1d')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'dc86bf9f-5be3-4b3d-952c-4ea5cdc9ad1d' AND url = 'https://fa.wikipedia.org/wiki/%D9%85%D8%B1%DA%AF_%D9%88_%D8%AF%D9%88%D8%B4%DB%8C%D8%B2%D9%87_(%D9%86%D9%85%D8%A7%DB%8C%D8%B4%D9%86%D8%A7%D9%85%D9%87)');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '515770fc-7f1c-4755-938c-937f716772d4', 'https://fa.wikipedia.org/wiki/%D9%85%D8%B1%DA%AF_%D9%88_%D8%AF%D9%88%D8%B4%DB%8C%D8%B2%D9%87_(%D9%86%D9%85%D8%A7%DB%8C%D8%B4%D9%86%D8%A7%D9%85%D9%87)', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '515770fc-7f1c-4755-938c-937f716772d4')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '515770fc-7f1c-4755-938c-937f716772d4' AND url = 'https://fa.wikipedia.org/wiki/%D9%85%D8%B1%DA%AF_%D9%88_%D8%AF%D9%88%D8%B4%DB%8C%D8%B2%D9%87_(%D9%86%D9%85%D8%A7%DB%8C%D8%B4%D9%86%D8%A7%D9%85%D9%87)');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'dcf0d711-c948-4027-a458-d46cf0dcefac', 'https://fa.wikipedia.org/wiki/%D8%B3%D9%81%D8%B1_%D8%AF%D8%B1%D8%A7%D8%B2_%D8%B1%D9%88%D8%B2_%D8%AF%D8%B1_%D8%B4%D8%A8', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'dcf0d711-c948-4027-a458-d46cf0dcefac')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'dcf0d711-c948-4027-a458-d46cf0dcefac' AND url = 'https://fa.wikipedia.org/wiki/%D8%B3%D9%81%D8%B1_%D8%AF%D8%B1%D8%A7%D8%B2_%D8%B1%D9%88%D8%B2_%D8%AF%D8%B1_%D8%B4%D8%A8');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '43353fea-4d1a-4746-84c3-9027c6b0ae5f', 'https://en.wikipedia.org/wiki/Mariana_Pineda_(play)', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '43353fea-4d1a-4746-84c3-9027c6b0ae5f')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '43353fea-4d1a-4746-84c3-9027c6b0ae5f' AND url = 'https://en.wikipedia.org/wiki/Mariana_Pineda_(play)');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'f8a0c519-0a81-4a69-b044-496da6cdea45', 'https://fa.wikipedia.org/wiki/%D8%B9%D8%B1%D9%88%D8%B3%DB%8C_%D8%AE%D9%88%D9%86', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'f8a0c519-0a81-4a69-b044-496da6cdea45')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'f8a0c519-0a81-4a69-b044-496da6cdea45' AND url = 'https://fa.wikipedia.org/wiki/%D8%B9%D8%B1%D9%88%D8%B3%DB%8C_%D8%AE%D9%88%D9%86');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'aff04f96-38a1-4364-85f5-7dc047aa49e1', 'https://fa.wikipedia.org/wiki/%D8%B9%D8%B1%D9%88%D8%B3%DB%8C_%D8%AE%D9%88%D9%86', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'aff04f96-38a1-4364-85f5-7dc047aa49e1')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'aff04f96-38a1-4364-85f5-7dc047aa49e1' AND url = 'https://fa.wikipedia.org/wiki/%D8%B9%D8%B1%D9%88%D8%B3%DB%8C_%D8%AE%D9%88%D9%86');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '4bc66654-5a94-4139-a17c-01606ed56235', 'https://fa.wikipedia.org/wiki/%D8%B9%D8%B1%D9%88%D8%B3%DB%8C_%D8%AE%D9%88%D9%86', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '4bc66654-5a94-4139-a17c-01606ed56235')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '4bc66654-5a94-4139-a17c-01606ed56235' AND url = 'https://fa.wikipedia.org/wiki/%D8%B9%D8%B1%D9%88%D8%B3%DB%8C_%D8%AE%D9%88%D9%86');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'e34df78c-694d-4cee-8aff-68f4d0e450de', 'https://en.wikipedia.org/wiki/The_Shoemaker''s_Prodigious_Wife', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'e34df78c-694d-4cee-8aff-68f4d0e450de')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'e34df78c-694d-4cee-8aff-68f4d0e450de' AND url = 'https://en.wikipedia.org/wiki/The_Shoemaker''s_Prodigious_Wife');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '37993e2a-3104-4318-becf-bda0dc5daa1d', 'https://en.wikipedia.org/wiki/The_Shoemaker''s_Prodigious_Wife', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '37993e2a-3104-4318-becf-bda0dc5daa1d')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '37993e2a-3104-4318-becf-bda0dc5daa1d' AND url = 'https://en.wikipedia.org/wiki/The_Shoemaker''s_Prodigious_Wife');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '88f3e8c2-c9e7-42e3-a94b-d166b376101a', 'https://en.wikipedia.org/wiki/The_Love_of_Don_Perlimpl%C3%ADn_and_Belisa_in_the_Garden', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '88f3e8c2-c9e7-42e3-a94b-d166b376101a')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '88f3e8c2-c9e7-42e3-a94b-d166b376101a' AND url = 'https://en.wikipedia.org/wiki/The_Love_of_Don_Perlimpl%C3%ADn_and_Belisa_in_the_Garden');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '8d7366a9-75f2-4ba8-a8fa-6edc22a3e605', 'https://en.wikipedia.org/wiki/The_Love_of_Don_Perlimpl%C3%ADn_and_Belisa_in_the_Garden', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '8d7366a9-75f2-4ba8-a8fa-6edc22a3e605')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '8d7366a9-75f2-4ba8-a8fa-6edc22a3e605' AND url = 'https://en.wikipedia.org/wiki/The_Love_of_Don_Perlimpl%C3%ADn_and_Belisa_in_the_Garden');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'a397eee4-9ff8-433b-b748-63cf5c4681a7', 'https://en.wikipedia.org/wiki/The_Puppet_Play_of_Don_Crist%C3%B3bal', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'a397eee4-9ff8-433b-b748-63cf5c4681a7')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'a397eee4-9ff8-433b-b748-63cf5c4681a7' AND url = 'https://en.wikipedia.org/wiki/The_Puppet_Play_of_Don_Crist%C3%B3bal');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '93804477-e0e7-4b65-99f0-58e616c15a82', 'https://en.wikipedia.org/wiki/The_Puppet_Play_of_Don_Crist%C3%B3bal', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '93804477-e0e7-4b65-99f0-58e616c15a82')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '93804477-e0e7-4b65-99f0-58e616c15a82' AND url = 'https://en.wikipedia.org/wiki/The_Puppet_Play_of_Don_Crist%C3%B3bal');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '74c9feb3-4b30-4ae4-9d62-2684b0418767', 'https://en.wikipedia.org/wiki/The_Billy-Club_Puppets', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '74c9feb3-4b30-4ae4-9d62-2684b0418767')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '74c9feb3-4b30-4ae4-9d62-2684b0418767' AND url = 'https://en.wikipedia.org/wiki/The_Billy-Club_Puppets');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'cc872b36-aa14-439f-83fb-2aab1adf3f26', 'https://en.wikipedia.org/wiki/The_Billy-Club_Puppets', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'cc872b36-aa14-439f-83fb-2aab1adf3f26')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'cc872b36-aa14-439f-83fb-2aab1adf3f26' AND url = 'https://en.wikipedia.org/wiki/The_Billy-Club_Puppets');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '065eb789-324f-4f55-973d-8434bbf9d365', 'https://en.wikipedia.org/wiki/Heldenplatz_(play)', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '065eb789-324f-4f55-973d-8434bbf9d365')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '065eb789-324f-4f55-973d-8434bbf9d365' AND url = 'https://en.wikipedia.org/wiki/Heldenplatz_(play)');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'aede9c7a-45e7-4592-bb49-b8ec61f438d9', 'https://en.wikipedia.org/wiki/Plutus_(play)', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'aede9c7a-45e7-4592-bb49-b8ec61f438d9')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'aede9c7a-45e7-4592-bb49-b8ec61f438d9' AND url = 'https://en.wikipedia.org/wiki/Plutus_(play)');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '2d9b106d-27ab-424c-b16e-24594b6c06f2', 'https://fa.wikipedia.org/wiki/%D9%82%D9%88%D8%B1%D8%A8%D8%A7%D8%BA%D9%87%E2%80%8C%D9%87%D8%A7_(%D9%86%D9%85%D8%A7%DB%8C%D8%B4%D9%86%D8%A7%D9%85%D9%87)', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '2d9b106d-27ab-424c-b16e-24594b6c06f2')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '2d9b106d-27ab-424c-b16e-24594b6c06f2' AND url = 'https://fa.wikipedia.org/wiki/%D9%82%D9%88%D8%B1%D8%A8%D8%A7%D8%BA%D9%87%E2%80%8C%D9%87%D8%A7_(%D9%86%D9%85%D8%A7%DB%8C%D8%B4%D9%86%D8%A7%D9%85%D9%87)');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '2d3aa44f-1bd0-46e0-9837-74a1f78d0bd2', 'https://fa.wikipedia.org/wiki/%D8%B2%D9%86%D8%A7%D9%86_%D8%AF%D8%B1_%D8%B4%D9%88%D8%B1%D8%A7', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '2d3aa44f-1bd0-46e0-9837-74a1f78d0bd2')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '2d3aa44f-1bd0-46e0-9837-74a1f78d0bd2' AND url = 'https://fa.wikipedia.org/wiki/%D8%B2%D9%86%D8%A7%D9%86_%D8%AF%D8%B1_%D8%B4%D9%88%D8%B1%D8%A7');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'efe361c9-f29b-499e-80ab-40d6c33c082e', 'https://en.wikipedia.org/wiki/Machinal', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'efe361c9-f29b-499e-80ab-40d6c33c082e')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'efe361c9-f29b-499e-80ab-40d6c33c082e' AND url = 'https://en.wikipedia.org/wiki/Machinal');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '60f3c7cc-b3e8-43c1-ae2c-777772c429c6', 'https://en.wikipedia.org/wiki/Andromache_(play)', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '60f3c7cc-b3e8-43c1-ae2c-777772c429c6')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '60f3c7cc-b3e8-43c1-ae2c-777772c429c6' AND url = 'https://en.wikipedia.org/wiki/Andromache_(play)');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '7831e80b-5b51-44bf-a1e4-e4a0deca5321', 'https://en.wikipedia.org/wiki/Hecuba_(play)', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '7831e80b-5b51-44bf-a1e4-e4a0deca5321')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '7831e80b-5b51-44bf-a1e4-e4a0deca5321' AND url = 'https://en.wikipedia.org/wiki/Hecuba_(play)');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '4e90b85a-45cd-42c7-9094-5133e166302b', 'https://en.wikipedia.org/wiki/The_Little_Foxes', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '4e90b85a-45cd-42c7-9094-5133e166302b')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '4e90b85a-45cd-42c7-9094-5133e166302b' AND url = 'https://en.wikipedia.org/wiki/The_Little_Foxes');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '63fe0a44-1040-47ad-8fa4-3682e2fa8b4d', 'https://fa.wikipedia.org/wiki/%D9%81%D8%B1%DB%8C%D8%A7%D8%AF%D8%AE%D9%88%D8%A7%D9%87%D8%A7%D9%86_(%D8%A7%D9%88%D8%B1%DB%8C%D9%BE%DB%8C%D8%AF)', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '63fe0a44-1040-47ad-8fa4-3682e2fa8b4d')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '63fe0a44-1040-47ad-8fa4-3682e2fa8b4d' AND url = 'https://fa.wikipedia.org/wiki/%D9%81%D8%B1%DB%8C%D8%A7%D8%AF%D8%AE%D9%88%D8%A7%D9%87%D8%A7%D9%86_(%D8%A7%D9%88%D8%B1%DB%8C%D9%BE%DB%8C%D8%AF)');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '7e028317-3b12-48dc-855d-aed9a1ed6da6', 'https://en.wikipedia.org/wiki/Herakles_(Euripides)', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '7e028317-3b12-48dc-855d-aed9a1ed6da6')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '7e028317-3b12-48dc-855d-aed9a1ed6da6' AND url = 'https://en.wikipedia.org/wiki/Herakles_(Euripides)');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '117a1420-efc6-4b0e-9f58-c6d29d154e0e', 'https://fa.wikipedia.org/wiki/%D8%A8%D8%A7%D8%BA_%D8%A2%D9%84%D8%A8%D8%A7%D9%84%D9%88', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '117a1420-efc6-4b0e-9f58-c6d29d154e0e')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '117a1420-efc6-4b0e-9f58-c6d29d154e0e' AND url = 'https://fa.wikipedia.org/wiki/%D8%A8%D8%A7%D8%BA_%D8%A2%D9%84%D8%A8%D8%A7%D9%84%D9%88');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '53e2d0b0-5cb0-4a0c-90ce-39205f48cd3b', 'https://en.wikipedia.org/wiki/Do%C3%B1a_Rosita_the_Spinster', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '53e2d0b0-5cb0-4a0c-90ce-39205f48cd3b')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '53e2d0b0-5cb0-4a0c-90ce-39205f48cd3b' AND url = 'https://en.wikipedia.org/wiki/Do%C3%B1a_Rosita_the_Spinster');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'b77320f1-be5c-4def-8be4-48db94733000', 'https://fa.wikipedia.org/wiki/%D8%B2%D9%86%D8%A7%D9%86_%D8%AA%D8%B1%D9%88%D8%A2', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'b77320f1-be5c-4def-8be4-48db94733000')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'b77320f1-be5c-4def-8be4-48db94733000' AND url = 'https://fa.wikipedia.org/wiki/%D8%B2%D9%86%D8%A7%D9%86_%D8%AA%D8%B1%D9%88%D8%A2');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '0838c0b4-0927-4fe1-8aff-acb464cb2d1c', 'https://fa.wikipedia.org/wiki/%D8%B2%D9%86%D8%A7%D9%86_%D8%AA%D8%B1%D9%88%D8%A2', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '0838c0b4-0927-4fe1-8aff-acb464cb2d1c')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '0838c0b4-0927-4fe1-8aff-acb464cb2d1c' AND url = 'https://fa.wikipedia.org/wiki/%D8%B2%D9%86%D8%A7%D9%86_%D8%AA%D8%B1%D9%88%D8%A2');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '16edfaaa-aad0-4415-887e-dad0a21c69ea', 'https://fa.wikipedia.org/wiki/%D8%A7%D8%AF%DB%8C%D9%BE_%D8%B4%D9%87%D8%B1%DB%8C%D8%A7%D8%B1', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '16edfaaa-aad0-4415-887e-dad0a21c69ea')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '16edfaaa-aad0-4415-887e-dad0a21c69ea' AND url = 'https://fa.wikipedia.org/wiki/%D8%A7%D8%AF%DB%8C%D9%BE_%D8%B4%D9%87%D8%B1%DB%8C%D8%A7%D8%B1');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '3e7fb3fb-ce94-4c69-bfd8-d604f7379228', 'https://fa.wikipedia.org/wiki/%D8%A7%D8%AF%DB%8C%D9%BE_%D8%B4%D9%87%D8%B1%DB%8C%D8%A7%D8%B1', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '3e7fb3fb-ce94-4c69-bfd8-d604f7379228')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '3e7fb3fb-ce94-4c69-bfd8-d604f7379228' AND url = 'https://fa.wikipedia.org/wiki/%D8%A7%D8%AF%DB%8C%D9%BE_%D8%B4%D9%87%D8%B1%DB%8C%D8%A7%D8%B1');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'de277de1-68df-4c97-a4f6-ef4e101cea96', 'https://fa.wikipedia.org/wiki/%D8%A7%D8%AF%DB%8C%D9%BE_%D8%B4%D9%87%D8%B1%DB%8C%D8%A7%D8%B1', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'de277de1-68df-4c97-a4f6-ef4e101cea96')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'de277de1-68df-4c97-a4f6-ef4e101cea96' AND url = 'https://fa.wikipedia.org/wiki/%D8%A7%D8%AF%DB%8C%D9%BE_%D8%B4%D9%87%D8%B1%DB%8C%D8%A7%D8%B1');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '38b6882c-b0cd-4d69-ad7f-5523a3765eb3', 'https://en.wikipedia.org/wiki/The_Phoenician_Women', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '38b6882c-b0cd-4d69-ad7f-5523a3765eb3')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '38b6882c-b0cd-4d69-ad7f-5523a3765eb3' AND url = 'https://en.wikipedia.org/wiki/The_Phoenician_Women');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '14cc4c03-b2d6-4c31-b124-050c5686e7f9', 'https://en.wikipedia.org/wiki/Orestes_(play)', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '14cc4c03-b2d6-4c31-b124-050c5686e7f9')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '14cc4c03-b2d6-4c31-b124-050c5686e7f9' AND url = 'https://en.wikipedia.org/wiki/Orestes_(play)');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'a33d8e03-da0c-4565-a4c6-bdc909500579', 'https://fa.wikipedia.org/wiki/%D8%A8%D8%A7%DA%A9%D8%A7%D9%86%D8%AA%E2%80%8C%D9%87%D8%A7', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'a33d8e03-da0c-4565-a4c6-bdc909500579')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'a33d8e03-da0c-4565-a4c6-bdc909500579' AND url = 'https://fa.wikipedia.org/wiki/%D8%A8%D8%A7%DA%A9%D8%A7%D9%86%D8%AA%E2%80%8C%D9%87%D8%A7');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '8b55d0f0-eca7-4466-a599-cb94affb3b67', 'https://fa.wikipedia.org/wiki/%D8%A8%D8%A7%DA%A9%D8%A7%D9%86%D8%AA%E2%80%8C%D9%87%D8%A7', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '8b55d0f0-eca7-4466-a599-cb94affb3b67')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '8b55d0f0-eca7-4466-a599-cb94affb3b67' AND url = 'https://fa.wikipedia.org/wiki/%D8%A8%D8%A7%DA%A9%D8%A7%D9%86%D8%AA%E2%80%8C%D9%87%D8%A7');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'd709525f-19c3-4c9f-9927-c8dcaf9d79df', 'https://fa.wikipedia.org/wiki/%D8%A7%DB%8C%D9%81%DB%8C%DA%AF%D9%86%DB%8C%D8%A7_%D8%AF%D8%B1_%D8%A2%D9%88%D9%84%DB%8C%D8%B3', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'd709525f-19c3-4c9f-9927-c8dcaf9d79df')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'd709525f-19c3-4c9f-9927-c8dcaf9d79df' AND url = 'https://fa.wikipedia.org/wiki/%D8%A7%DB%8C%D9%81%DB%8C%DA%AF%D9%86%DB%8C%D8%A7_%D8%AF%D8%B1_%D8%A2%D9%88%D9%84%DB%8C%D8%B3');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'a9894e87-fbaa-4ff3-9cd5-8df0e5d25a6a', 'https://fa.wikipedia.org/wiki/%D8%AE%D8%A7%D8%B7%D8%B1%D9%87_%D8%AF%D9%88_%D8%AF%D9%88%D8%B4%D9%86%D8%A8%D9%87', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'a9894e87-fbaa-4ff3-9cd5-8df0e5d25a6a')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'a9894e87-fbaa-4ff3-9cd5-8df0e5d25a6a' AND url = 'https://fa.wikipedia.org/wiki/%D8%AE%D8%A7%D8%B7%D8%B1%D9%87_%D8%AF%D9%88_%D8%AF%D9%88%D8%B4%D9%86%D8%A8%D9%87');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '809c0950-0272-4775-af0d-d1152a0f5c5f', 'https://fa.wikipedia.org/wiki/%DA%86%D8%B4%D9%85%E2%80%8C%D8%A7%D9%86%D8%AF%D8%A7%D8%B2%DB%8C_%D8%A7%D8%B2_%D9%BE%D9%84', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '809c0950-0272-4775-af0d-d1152a0f5c5f')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '809c0950-0272-4775-af0d-d1152a0f5c5f' AND url = 'https://fa.wikipedia.org/wiki/%DA%86%D8%B4%D9%85%E2%80%8C%D8%A7%D9%86%D8%AF%D8%A7%D8%B2%DB%8C_%D8%A7%D8%B2_%D9%BE%D9%84');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '4c6ad911-8df8-4be5-84b7-b1aecd6a59d1', 'https://fa.wikipedia.org/wiki/%DA%86%D8%B4%D9%85%E2%80%8C%D8%A7%D9%86%D8%AF%D8%A7%D8%B2%DB%8C_%D8%A7%D8%B2_%D9%BE%D9%84', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '4c6ad911-8df8-4be5-84b7-b1aecd6a59d1')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '4c6ad911-8df8-4be5-84b7-b1aecd6a59d1' AND url = 'https://fa.wikipedia.org/wiki/%DA%86%D8%B4%D9%85%E2%80%8C%D8%A7%D9%86%D8%AF%D8%A7%D8%B2%DB%8C_%D8%A7%D8%B2_%D9%BE%D9%84');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '1236802f-c8a7-4a58-bec9-7e38e5d0fff2', 'https://en.wikipedia.org/wiki/No_Exit', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '1236802f-c8a7-4a58-bec9-7e38e5d0fff2')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '1236802f-c8a7-4a58-bec9-7e38e5d0fff2' AND url = 'https://en.wikipedia.org/wiki/No_Exit');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '1ed5218f-0081-4d12-a405-473ed2887f9a', 'https://fa.wikipedia.org/wiki/%D8%AE%D8%AF%D8%A7%DB%8C_%DA%A9%D8%B4%D8%AA%D8%A7%D8%B1', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '1ed5218f-0081-4d12-a405-473ed2887f9a')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '1ed5218f-0081-4d12-a405-473ed2887f9a' AND url = 'https://fa.wikipedia.org/wiki/%D8%AE%D8%AF%D8%A7%DB%8C_%DA%A9%D8%B4%D8%AA%D8%A7%D8%B1');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '10095772-f732-4a2c-b683-d914ecfe1e85', 'https://fa.wikipedia.org/wiki/%D8%AE%D8%AF%D8%A7%DB%8C_%DA%A9%D8%B4%D8%AA%D8%A7%D8%B1', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '10095772-f732-4a2c-b683-d914ecfe1e85')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '10095772-f732-4a2c-b683-d914ecfe1e85' AND url = 'https://fa.wikipedia.org/wiki/%D8%AE%D8%AF%D8%A7%DB%8C_%DA%A9%D8%B4%D8%AA%D8%A7%D8%B1');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '716e4180-8ca5-429f-81e8-a03704c761de', 'https://fa.wikipedia.org/wiki/%D8%AE%D8%AF%D8%A7%DB%8C_%DA%A9%D8%B4%D8%AA%D8%A7%D8%B1', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '716e4180-8ca5-429f-81e8-a03704c761de')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '716e4180-8ca5-429f-81e8-a03704c761de' AND url = 'https://fa.wikipedia.org/wiki/%D8%AE%D8%AF%D8%A7%DB%8C_%DA%A9%D8%B4%D8%AA%D8%A7%D8%B1');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '838a7311-4d40-401f-b967-d44d250a36ff', 'https://fa.wikipedia.org/wiki/%D9%85%D8%B1%D8%AF_%D8%B3%D8%B1%D9%86%D9%88%D8%B4%D8%AA', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '838a7311-4d40-401f-b967-d44d250a36ff')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '838a7311-4d40-401f-b967-d44d250a36ff' AND url = 'https://fa.wikipedia.org/wiki/%D9%85%D8%B1%D8%AF_%D8%B3%D8%B1%D9%86%D9%88%D8%B4%D8%AA');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'f7aa8ba4-f83f-445a-88b5-e4fcb31b4f24', 'https://en.wikipedia.org/wiki/From_Morning_to_Midnight', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'f7aa8ba4-f83f-445a-88b5-e4fcb31b4f24')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'f7aa8ba4-f83f-445a-88b5-e4fcb31b4f24' AND url = 'https://en.wikipedia.org/wiki/From_Morning_to_Midnight');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '8eec1d19-b090-4c92-8c0b-689e11e92fc1', 'https://fa.wikipedia.org/wiki/%D8%B4%D9%87%D8%B1_%D9%85%D8%A7', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '8eec1d19-b090-4c92-8c0b-689e11e92fc1')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '8eec1d19-b090-4c92-8c0b-689e11e92fc1' AND url = 'https://fa.wikipedia.org/wiki/%D8%B4%D9%87%D8%B1_%D9%85%D8%A7');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'fd041738-0748-4699-bb7c-35fdb927cf56', 'https://fa.wikipedia.org/wiki/%D8%B4%D9%87%D8%B1_%D9%85%D8%A7', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'fd041738-0748-4699-bb7c-35fdb927cf56')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'fd041738-0748-4699-bb7c-35fdb927cf56' AND url = 'https://fa.wikipedia.org/wiki/%D8%B4%D9%87%D8%B1_%D9%85%D8%A7');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '9d8dce0d-8a82-44e4-8e3b-134ec96853e5', 'https://en.wikipedia.org/wiki/The_Ride_Down_Mt._Morgan', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '9d8dce0d-8a82-44e4-8e3b-134ec96853e5')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '9d8dce0d-8a82-44e4-8e3b-134ec96853e5' AND url = 'https://en.wikipedia.org/wiki/The_Ride_Down_Mt._Morgan');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '1ac4921b-c3f7-4535-ac53-3483672970ef', 'https://en.wikipedia.org/wiki/The_Madness_of_George_III', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '1ac4921b-c3f7-4535-ac53-3483672970ef')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '1ac4921b-c3f7-4535-ac53-3483672970ef' AND url = 'https://en.wikipedia.org/wiki/The_Madness_of_George_III');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'f5775ec4-68de-4233-826f-59d874822694', 'https://en.wikipedia.org/wiki/Augustus_Does_His_Bit', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'f5775ec4-68de-4233-826f-59d874822694')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'f5775ec4-68de-4233-826f-59d874822694' AND url = 'https://en.wikipedia.org/wiki/Augustus_Does_His_Bit');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'b0b183d1-5314-4fea-8334-21141fa9fd9d', 'https://en.wikipedia.org/wiki/After_Magritte', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'b0b183d1-5314-4fea-8334-21141fa9fd9d')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'b0b183d1-5314-4fea-8334-21141fa9fd9d' AND url = 'https://en.wikipedia.org/wiki/After_Magritte');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '0d97c384-220d-454f-a867-12b6b4002d1b', 'https://fa.wikipedia.org/wiki/%D8%A2%DA%AF%D9%88%D8%B3%D8%AA%3A_%D8%A7%D9%88%D8%B3%DB%8C%D8%AC_%DA%A9%D8%A7%D9%86%D8%AA%DB%8C', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '0d97c384-220d-454f-a867-12b6b4002d1b')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '0d97c384-220d-454f-a867-12b6b4002d1b' AND url = 'https://fa.wikipedia.org/wiki/%D8%A2%DA%AF%D9%88%D8%B3%D8%AA%3A_%D8%A7%D9%88%D8%B3%DB%8C%D8%AC_%DA%A9%D8%A7%D9%86%D8%AA%DB%8C');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '38c414eb-8840-44fc-b6fd-e401b3ef7647', 'https://en.wikipedia.org/wiki/The_Happy_Journey_to_Trenton_and_Camden', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '38c414eb-8840-44fc-b6fd-e401b3ef7647')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '38c414eb-8840-44fc-b6fd-e401b3ef7647' AND url = 'https://en.wikipedia.org/wiki/The_Happy_Journey_to_Trenton_and_Camden');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'd4ea038e-045e-40ef-8f36-fbd3faf571d6', 'https://en.wikipedia.org/wiki/Between_Riverside_and_Crazy', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'd4ea038e-045e-40ef-8f36-fbd3faf571d6')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'd4ea038e-045e-40ef-8f36-fbd3faf571d6' AND url = 'https://en.wikipedia.org/wiki/Between_Riverside_and_Crazy');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '203bee1a-c3e6-464e-a727-689154538c92', 'https://en.wikipedia.org/wiki/The_Notebook_of_Trigorin', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '203bee1a-c3e6-464e-a727-689154538c92')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '203bee1a-c3e6-464e-a727-689154538c92' AND url = 'https://en.wikipedia.org/wiki/The_Notebook_of_Trigorin');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'c426df73-9408-4e84-9bc6-3a6f0bb0389e', 'https://fa.wikipedia.org/wiki/%D8%AF%D9%88%D8%B4%D8%B3_%D9%85%D9%84%D9%81%DB%8C', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'c426df73-9408-4e84-9bc6-3a6f0bb0389e')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'c426df73-9408-4e84-9bc6-3a6f0bb0389e' AND url = 'https://fa.wikipedia.org/wiki/%D8%AF%D9%88%D8%B4%D8%B3_%D9%85%D9%84%D9%81%DB%8C');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'ea7f9f7d-906a-4536-9adb-5e309368ab07', 'https://fa.wikipedia.org/wiki/%D8%A8%D8%A7%D8%BA%E2%80%8C%D9%88%D8%AD%D8%B4_%D8%B4%DB%8C%D8%B4%D9%87%E2%80%8C%D8%A7%DB%8C', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'ea7f9f7d-906a-4536-9adb-5e309368ab07')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'ea7f9f7d-906a-4536-9adb-5e309368ab07' AND url = 'https://fa.wikipedia.org/wiki/%D8%A8%D8%A7%D8%BA%E2%80%8C%D9%88%D8%AD%D8%B4_%D8%B4%DB%8C%D8%B4%D9%87%E2%80%8C%D8%A7%DB%8C');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'b3249e65-a744-42eb-8a13-620815ba0115', 'https://fa.wikipedia.org/wiki/%D8%A8%D8%A7%D8%BA%E2%80%8C%D9%88%D8%AD%D8%B4_%D8%B4%DB%8C%D8%B4%D9%87%E2%80%8C%D8%A7%DB%8C', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'b3249e65-a744-42eb-8a13-620815ba0115')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'b3249e65-a744-42eb-8a13-620815ba0115' AND url = 'https://fa.wikipedia.org/wiki/%D8%A8%D8%A7%D8%BA%E2%80%8C%D9%88%D8%AD%D8%B4_%D8%B4%DB%8C%D8%B4%D9%87%E2%80%8C%D8%A7%DB%8C');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'c54682a9-2c65-4f94-9256-f015d80f3119', 'https://fa.wikipedia.org/wiki/%D8%A8%D8%A7%D8%BA%E2%80%8C%D9%88%D8%AD%D8%B4_%D8%B4%DB%8C%D8%B4%D9%87%E2%80%8C%D8%A7%DB%8C', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'c54682a9-2c65-4f94-9256-f015d80f3119')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'c54682a9-2c65-4f94-9256-f015d80f3119' AND url = 'https://fa.wikipedia.org/wiki/%D8%A8%D8%A7%D8%BA%E2%80%8C%D9%88%D8%AD%D8%B4_%D8%B4%DB%8C%D8%B4%D9%87%E2%80%8C%D8%A7%DB%8C');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '3ca85db7-7bc7-4857-acf4-00bb88d0e217', 'https://en.wikipedia.org/wiki/Anna_in_the_Tropics', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '3ca85db7-7bc7-4857-acf4-00bb88d0e217')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '3ca85db7-7bc7-4857-acf4-00bb88d0e217' AND url = 'https://en.wikipedia.org/wiki/Anna_in_the_Tropics');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '65ca2425-b537-4e8d-81f9-8092ea16598e', 'https://en.wikipedia.org/wiki/The_Exonerated_(play)', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '65ca2425-b537-4e8d-81f9-8092ea16598e')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '65ca2425-b537-4e8d-81f9-8092ea16598e' AND url = 'https://en.wikipedia.org/wiki/The_Exonerated_(play)');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'd6f33782-0ff6-46ca-bab2-1a04b1053e62', 'https://fa.wikipedia.org/wiki/%D8%B1%D8%A4%DB%8C%D8%A7%DB%8C_%D8%B4%D8%A8_%D9%86%DB%8C%D9%85%D9%87_%D8%AA%D8%A7%D8%A8%D8%B3%D8%AA%D8%A7%D9%86', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'd6f33782-0ff6-46ca-bab2-1a04b1053e62')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'd6f33782-0ff6-46ca-bab2-1a04b1053e62' AND url = 'https://fa.wikipedia.org/wiki/%D8%B1%D8%A4%DB%8C%D8%A7%DB%8C_%D8%B4%D8%A8_%D9%86%DB%8C%D9%85%D9%87_%D8%AA%D8%A7%D8%A8%D8%B3%D8%AA%D8%A7%D9%86');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '0bc9e8b2-6943-44c1-92e7-3984691c4c9f', 'https://fa.wikipedia.org/wiki/%D8%B1%D8%A4%DB%8C%D8%A7%DB%8C_%D8%B4%D8%A8_%D9%86%DB%8C%D9%85%D9%87_%D8%AA%D8%A7%D8%A8%D8%B3%D8%AA%D8%A7%D9%86', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '0bc9e8b2-6943-44c1-92e7-3984691c4c9f')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '0bc9e8b2-6943-44c1-92e7-3984691c4c9f' AND url = 'https://fa.wikipedia.org/wiki/%D8%B1%D8%A4%DB%8C%D8%A7%DB%8C_%D8%B4%D8%A8_%D9%86%DB%8C%D9%85%D9%87_%D8%AA%D8%A7%D8%A8%D8%B3%D8%AA%D8%A7%D9%86');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'ed2920af-4b65-4992-9ac2-af06eacd4429', 'https://fa.wikipedia.org/wiki/%D8%B1%D8%A4%DB%8C%D8%A7%DB%8C_%D8%B4%D8%A8_%D9%86%DB%8C%D9%85%D9%87_%D8%AA%D8%A7%D8%A8%D8%B3%D8%AA%D8%A7%D9%86', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'ed2920af-4b65-4992-9ac2-af06eacd4429')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'ed2920af-4b65-4992-9ac2-af06eacd4429' AND url = 'https://fa.wikipedia.org/wiki/%D8%B1%D8%A4%DB%8C%D8%A7%DB%8C_%D8%B4%D8%A8_%D9%86%DB%8C%D9%85%D9%87_%D8%AA%D8%A7%D8%A8%D8%B3%D8%AA%D8%A7%D9%86');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '36fd55b4-6559-453e-a406-13ae1c2e8bd6', 'https://fa.wikipedia.org/wiki/%D8%B1%D8%A4%DB%8C%D8%A7%DB%8C_%D8%B4%D8%A8_%D9%86%DB%8C%D9%85%D9%87_%D8%AA%D8%A7%D8%A8%D8%B3%D8%AA%D8%A7%D9%86', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '36fd55b4-6559-453e-a406-13ae1c2e8bd6')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '36fd55b4-6559-453e-a406-13ae1c2e8bd6' AND url = 'https://fa.wikipedia.org/wiki/%D8%B1%D8%A4%DB%8C%D8%A7%DB%8C_%D8%B4%D8%A8_%D9%86%DB%8C%D9%85%D9%87_%D8%AA%D8%A7%D8%A8%D8%B3%D8%AA%D8%A7%D9%86');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '897edd4d-a70a-4c20-8307-35b717735711', 'https://fa.wikipedia.org/wiki/%D8%B4%D8%A7%D9%87_%D8%A7%D9%88%D8%A8%D9%88', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '897edd4d-a70a-4c20-8307-35b717735711')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '897edd4d-a70a-4c20-8307-35b717735711' AND url = 'https://fa.wikipedia.org/wiki/%D8%B4%D8%A7%D9%87_%D8%A7%D9%88%D8%A8%D9%88');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '2b0c8228-5c79-4855-8e70-adcda8dc67c4', 'https://fa.wikipedia.org/wiki/%D9%85%D9%87%D9%85%D8%A7%D9%86%E2%80%8C%D8%B3%D8%B1%D8%A7%DB%8C_%D8%AF%D9%88_%D8%AF%D9%86%DB%8C%D8%A7', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '2b0c8228-5c79-4855-8e70-adcda8dc67c4')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '2b0c8228-5c79-4855-8e70-adcda8dc67c4' AND url = 'https://fa.wikipedia.org/wiki/%D9%85%D9%87%D9%85%D8%A7%D9%86%E2%80%8C%D8%B3%D8%B1%D8%A7%DB%8C_%D8%AF%D9%88_%D8%AF%D9%86%DB%8C%D8%A7');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '138e306f-6576-442c-8972-eeb2022c492d', 'https://fa.wikipedia.org/wiki/%D8%B9%D8%B4%D9%82%E2%80%8C%D9%84%D8%B1%D8%B2%D9%87', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '138e306f-6576-442c-8972-eeb2022c492d')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '138e306f-6576-442c-8972-eeb2022c492d' AND url = 'https://fa.wikipedia.org/wiki/%D8%B9%D8%B4%D9%82%E2%80%8C%D9%84%D8%B1%D8%B2%D9%87');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '8e53395e-041a-419a-bd1f-a1ce4d9f3c04', 'https://en.wikipedia.org/wiki/Am%C3%A9d%C3%A9e%2C_or_How_to_Get_Rid_of_It', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '8e53395e-041a-419a-bd1f-a1ce4d9f3c04')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '8e53395e-041a-419a-bd1f-a1ce4d9f3c04' AND url = 'https://en.wikipedia.org/wiki/Am%C3%A9d%C3%A9e%2C_or_How_to_Get_Rid_of_It');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'ab35e079-0244-496d-bf9e-db0a6223e411', 'https://en.wikipedia.org/wiki/L''%C3%8Ele_des_esclaves', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'ab35e079-0244-496d-bf9e-db0a6223e411')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'ab35e079-0244-496d-bf9e-db0a6223e411' AND url = 'https://en.wikipedia.org/wiki/L''%C3%8Ele_des_esclaves');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'f3edf0f1-219c-4e33-9f3f-bf0cd19437f7', 'https://fa.wikipedia.org/wiki/%DA%86%DA%AF%D9%88%D9%86%D9%87_%D8%A2%D9%86_%D9%85%D8%B1%D8%AF_%D8%A8%D9%87_%D8%B4%D9%88%D9%87%D8%B1%D8%B4_%D8%AF%D8%B1%D9%88%D8%BA_%DA%AF%D9%81%D8%AA', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'f3edf0f1-219c-4e33-9f3f-bf0cd19437f7')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'f3edf0f1-219c-4e33-9f3f-bf0cd19437f7' AND url = 'https://fa.wikipedia.org/wiki/%DA%86%DA%AF%D9%88%D9%86%D9%87_%D8%A2%D9%86_%D9%85%D8%B1%D8%AF_%D8%A8%D9%87_%D8%B4%D9%88%D9%87%D8%B1%D8%B4_%D8%AF%D8%B1%D9%88%D8%BA_%DA%AF%D9%81%D8%AA');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'a17e197d-d5ed-4fec-b19c-4d5ad62e38d1', 'https://en.wikipedia.org/wiki/The_Shewing-Up_of_Blanco_Posnet', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'a17e197d-d5ed-4fec-b19c-4d5ad62e38d1')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'a17e197d-d5ed-4fec-b19c-4d5ad62e38d1' AND url = 'https://en.wikipedia.org/wiki/The_Shewing-Up_of_Blanco_Posnet');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '910044cc-6c41-41bc-82dd-0b9bbfd32361', 'https://en.wikipedia.org/wiki/The_Dark_Lady_of_the_Sonnets', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '910044cc-6c41-41bc-82dd-0b9bbfd32361')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '910044cc-6c41-41bc-82dd-0b9bbfd32361' AND url = 'https://en.wikipedia.org/wiki/The_Dark_Lady_of_the_Sonnets');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '7c454717-3d7e-4a59-bcb6-424d19188bcd', 'https://en.wikipedia.org/wiki/The_Glimpse_of_Reality', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '7c454717-3d7e-4a59-bcb6-424d19188bcd')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '7c454717-3d7e-4a59-bcb6-424d19188bcd' AND url = 'https://en.wikipedia.org/wiki/The_Glimpse_of_Reality');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '9c174492-71ee-46fa-9e9f-a526afe7e00d', 'https://en.wikipedia.org/wiki/4.48_Psychosis', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '9c174492-71ee-46fa-9e9f-a526afe7e00d')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '9c174492-71ee-46fa-9e9f-a526afe7e00d' AND url = 'https://en.wikipedia.org/wiki/4.48_Psychosis');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'e495a434-d3c3-43da-a612-466807c92c18', 'https://en.wikipedia.org/wiki/Icarus''s_Mother', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'e495a434-d3c3-43da-a612-466807c92c18')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'e495a434-d3c3-43da-a612-466807c92c18' AND url = 'https://en.wikipedia.org/wiki/Icarus''s_Mother');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '1ca4d311-39f8-4e4f-a9e9-4ee7c6abaa68', 'https://en.wikipedia.org/wiki/Icarus''s_Mother', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '1ca4d311-39f8-4e4f-a9e9-4ee7c6abaa68')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '1ca4d311-39f8-4e4f-a9e9-4ee7c6abaa68' AND url = 'https://en.wikipedia.org/wiki/Icarus''s_Mother');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'faf279d2-c862-4358-8271-7c009dcd05cf', 'https://en.wikipedia.org/wiki/The_God_of_Hell', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'faf279d2-c862-4358-8271-7c009dcd05cf')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'faf279d2-c862-4358-8271-7c009dcd05cf' AND url = 'https://en.wikipedia.org/wiki/The_God_of_Hell');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '4f687eee-d9ea-4f86-baef-c678418efcdb', 'https://fa.wikipedia.org/wiki/%D9%87%D9%85%D9%87_%D8%A7%D9%81%D8%AA%D8%A7%D8%AF%DA%AF%D8%A7%D9%86', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '4f687eee-d9ea-4f86-baef-c678418efcdb')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '4f687eee-d9ea-4f86-baef-c678418efcdb' AND url = 'https://fa.wikipedia.org/wiki/%D9%87%D9%85%D9%87_%D8%A7%D9%81%D8%AA%D8%A7%D8%AF%DA%AF%D8%A7%D9%86');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'd163b545-c210-4fdd-b2b6-94c8b76470e4', 'https://en.wikipedia.org/wiki/Marino_Faliero%2C_Doge_of_Venice', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'd163b545-c210-4fdd-b2b6-94c8b76470e4')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'd163b545-c210-4fdd-b2b6-94c8b76470e4' AND url = 'https://en.wikipedia.org/wiki/Marino_Faliero%2C_Doge_of_Venice');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '04e62d85-0d6e-4287-9aa0-5b4618e9beb6', 'https://fa.wikipedia.org/wiki/%D9%85%D8%B1%D8%A7%D8%B3%D9%85_%D9%82%D8%B7%D8%B9_%D8%AF%D8%B3%D8%AA_%D8%AF%D8%B1_%D8%A7%D8%B3%D9%BE%D9%88%DA%A9%D9%86', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '04e62d85-0d6e-4287-9aa0-5b4618e9beb6')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '04e62d85-0d6e-4287-9aa0-5b4618e9beb6' AND url = 'https://fa.wikipedia.org/wiki/%D9%85%D8%B1%D8%A7%D8%B3%D9%85_%D9%82%D8%B7%D8%B9_%D8%AF%D8%B3%D8%AA_%D8%AF%D8%B1_%D8%A7%D8%B3%D9%BE%D9%88%DA%A9%D9%86');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'fccfdd33-d8f8-453c-b73b-c9ef1d33f7f7', 'https://fa.wikipedia.org/wiki/%D9%85%D8%A3%D9%85%D9%88%D8%B1%DB%8C%D9%86_%D8%A7%D8%B9%D8%AF%D8%A7%D9%85', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'fccfdd33-d8f8-453c-b73b-c9ef1d33f7f7')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'fccfdd33-d8f8-453c-b73b-c9ef1d33f7f7' AND url = 'https://fa.wikipedia.org/wiki/%D9%85%D8%A3%D9%85%D9%88%D8%B1%DB%8C%D9%86_%D8%A7%D8%B9%D8%AF%D8%A7%D9%85');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'e7c49c8b-7ffc-4558-972e-6800ed33c37b', 'https://en.wikipedia.org/wiki/A_Very_Very_Very_Dark_Matter', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'e7c49c8b-7ffc-4558-972e-6800ed33c37b')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'e7c49c8b-7ffc-4558-972e-6800ed33c37b' AND url = 'https://en.wikipedia.org/wiki/A_Very_Very_Very_Dark_Matter');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '5601d604-3e51-412e-a02b-edbc84d0819f', 'https://fa.wikipedia.org/wiki/%D9%BE%D8%B2%D8%B4%DA%A9_%D9%86%D8%A7%D8%B2%D9%86%DB%8C%D9%86', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '5601d604-3e51-412e-a02b-edbc84d0819f')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '5601d604-3e51-412e-a02b-edbc84d0819f' AND url = 'https://fa.wikipedia.org/wiki/%D9%BE%D8%B2%D8%B4%DA%A9_%D9%86%D8%A7%D8%B2%D9%86%DB%8C%D9%86');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'b7597acc-e167-41be-a913-b06c626c15da', 'https://fa.wikipedia.org/wiki/%D9%BE%D8%B2%D8%B4%DA%A9_%D9%86%D8%A7%D8%B2%D9%86%DB%8C%D9%86', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'b7597acc-e167-41be-a913-b06c626c15da')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'b7597acc-e167-41be-a913-b06c626c15da' AND url = 'https://fa.wikipedia.org/wiki/%D9%BE%D8%B2%D8%B4%DA%A9_%D9%86%D8%A7%D8%B2%D9%86%DB%8C%D9%86');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'dbf76e92-cd58-4f14-8e25-1462e20ff8bb', 'https://fa.wikipedia.org/wiki/%D8%A7%D8%AB%D8%B1_%D9%BE%D8%B1%D8%AA%D9%88%D9%87%D8%A7%DB%8C_%DA%AF%D8%A7%D9%85%D8%A7_%D8%A8%D8%B1_%D8%B1%D9%88%DB%8C_%DA%AF%D9%84%E2%80%8C%D9%87%D8%A7%DB%8C_%D9%87%D9%85%DB%8C%D8%B4%D9%87%E2%80%8C%D8%A8%D9%87%D8%A7%D8%B1_%D8%B3%D8%A7%DA%A9%D9%86%D8%A7%D9%86_%DA%A9%D8%B1%D9%87_%D9%85%D8%A7%D9%87', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'dbf76e92-cd58-4f14-8e25-1462e20ff8bb')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'dbf76e92-cd58-4f14-8e25-1462e20ff8bb' AND url = 'https://fa.wikipedia.org/wiki/%D8%A7%D8%AB%D8%B1_%D9%BE%D8%B1%D8%AA%D9%88%D9%87%D8%A7%DB%8C_%DA%AF%D8%A7%D9%85%D8%A7_%D8%A8%D8%B1_%D8%B1%D9%88%DB%8C_%DA%AF%D9%84%E2%80%8C%D9%87%D8%A7%DB%8C_%D9%87%D9%85%DB%8C%D8%B4%D9%87%E2%80%8C%D8%A8%D9%87%D8%A7%D8%B1_%D8%B3%D8%A7%DA%A9%D9%86%D8%A7%D9%86_%DA%A9%D8%B1%D9%87_%D9%85%D8%A7%D9%87');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '19c7f672-d857-4ef4-a9ed-e037b79a830d', 'https://en.wikipedia.org/wiki/The_Weir', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '19c7f672-d857-4ef4-a9ed-e037b79a830d')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '19c7f672-d857-4ef4-a9ed-e037b79a830d' AND url = 'https://en.wikipedia.org/wiki/The_Weir');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'cb37202a-315f-45ea-a0d7-ae36f0ac3448', 'https://fa.wikipedia.org/wiki/%DA%AF%D9%88%D8%B1%DB%8C%D9%84_%D9%BE%D8%B4%D9%85%D8%A7%D9%84%D9%88', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'cb37202a-315f-45ea-a0d7-ae36f0ac3448')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'cb37202a-315f-45ea-a0d7-ae36f0ac3448' AND url = 'https://fa.wikipedia.org/wiki/%DA%AF%D9%88%D8%B1%DB%8C%D9%84_%D9%BE%D8%B4%D9%85%D8%A7%D9%84%D9%88');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'b50a821c-59e5-4d8b-812e-24cec5695950', 'https://en.wikipedia.org/wiki/Deathtrap_(play)', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'b50a821c-59e5-4d8b-812e-24cec5695950')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'b50a821c-59e5-4d8b-812e-24cec5695950' AND url = 'https://en.wikipedia.org/wiki/Deathtrap_(play)');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'f1333459-d0df-482b-b620-c88cba509872', 'https://fa.wikipedia.org/wiki/%D9%BE%DB%8C%D8%B1_%DA%AF%DB%8C%D9%86%D8%AA', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'f1333459-d0df-482b-b620-c88cba509872')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'f1333459-d0df-482b-b620-c88cba509872' AND url = 'https://fa.wikipedia.org/wiki/%D9%BE%DB%8C%D8%B1_%DA%AF%DB%8C%D9%86%D8%AA');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'a18733fd-84ab-4f67-943a-09081e377d32', 'https://en.wikipedia.org/wiki/Bohemian_Lights', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'a18733fd-84ab-4f67-943a-09081e377d32')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'a18733fd-84ab-4f67-943a-09081e377d32' AND url = 'https://en.wikipedia.org/wiki/Bohemian_Lights');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '6fb85f77-6339-49c6-8aa5-35048b7f5fc0', 'https://en.wikipedia.org/wiki/Footfalls', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '6fb85f77-6339-49c6-8aa5-35048b7f5fc0')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '6fb85f77-6339-49c6-8aa5-35048b7f5fc0' AND url = 'https://en.wikipedia.org/wiki/Footfalls');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '8b447ffb-ca62-413e-9f11-9efa7a020b8e', 'https://en.wikipedia.org/wiki/A_Piece_of_Monologue', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '8b447ffb-ca62-413e-9f11-9efa7a020b8e')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '8b447ffb-ca62-413e-9f11-9efa7a020b8e' AND url = 'https://en.wikipedia.org/wiki/A_Piece_of_Monologue');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '5c47fdc8-ea67-4970-95ef-d5be38ee6411', 'https://en.wikipedia.org/wiki/Ohio_Impromptu', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '5c47fdc8-ea67-4970-95ef-d5be38ee6411')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '5c47fdc8-ea67-4970-95ef-d5be38ee6411' AND url = 'https://en.wikipedia.org/wiki/Ohio_Impromptu');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'b1036db8-174c-4268-9224-09d26e47d0e9', 'https://en.wikipedia.org/wiki/Rockaby', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'b1036db8-174c-4268-9224-09d26e47d0e9')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'b1036db8-174c-4268-9224-09d26e47d0e9' AND url = 'https://en.wikipedia.org/wiki/Rockaby');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'd2b85038-8d14-4dc7-ad11-22a9738bfb2e', 'https://fa.wikipedia.org/wiki/%D9%85%D8%AF%D9%87%E2%80%8C%D8%A2_(%D9%86%D9%85%D8%A7%DB%8C%D8%B4%D9%86%D8%A7%D9%85%D9%87)', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'd2b85038-8d14-4dc7-ad11-22a9738bfb2e')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'd2b85038-8d14-4dc7-ad11-22a9738bfb2e' AND url = 'https://fa.wikipedia.org/wiki/%D9%85%D8%AF%D9%87%E2%80%8C%D8%A2_(%D9%86%D9%85%D8%A7%DB%8C%D8%B4%D9%86%D8%A7%D9%85%D9%87)');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '5ba781f5-a90a-458e-abab-327ddc692b0f', 'https://fa.wikipedia.org/wiki/%D9%85%D8%AF%D9%87%E2%80%8C%D8%A2_(%D9%86%D9%85%D8%A7%DB%8C%D8%B4%D9%86%D8%A7%D9%85%D9%87)', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '5ba781f5-a90a-458e-abab-327ddc692b0f')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '5ba781f5-a90a-458e-abab-327ddc692b0f' AND url = 'https://fa.wikipedia.org/wiki/%D9%85%D8%AF%D9%87%E2%80%8C%D8%A2_(%D9%86%D9%85%D8%A7%DB%8C%D8%B4%D9%86%D8%A7%D9%85%D9%87)');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '15984403-9477-406b-ae4f-097f2dd3fb5d', 'https://en.wikipedia.org/wiki/The_Bald_Soprano', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '15984403-9477-406b-ae4f-097f2dd3fb5d')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '15984403-9477-406b-ae4f-097f2dd3fb5d' AND url = 'https://en.wikipedia.org/wiki/The_Bald_Soprano');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'de6cc28d-1508-48dd-a64f-87b0b930625b', 'https://en.wikipedia.org/wiki/The_Bald_Soprano', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'de6cc28d-1508-48dd-a64f-87b0b930625b')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'de6cc28d-1508-48dd-a64f-87b0b930625b' AND url = 'https://en.wikipedia.org/wiki/The_Bald_Soprano');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '62f47d8d-38c6-4d7b-8519-f517641cbbd8', 'https://fa.wikipedia.org/wiki/%D8%B5%D9%86%D8%AF%D9%84%DB%8C%E2%80%8C%D9%87%D8%A7', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '62f47d8d-38c6-4d7b-8519-f517641cbbd8')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '62f47d8d-38c6-4d7b-8519-f517641cbbd8' AND url = 'https://fa.wikipedia.org/wiki/%D8%B5%D9%86%D8%AF%D9%84%DB%8C%E2%80%8C%D9%87%D8%A7');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'ddcc6600-0359-4aac-a399-8cd378396996', 'https://fa.wikipedia.org/wiki/%DA%A9%D8%B1%DA%AF%D8%AF%D9%86_(%D9%86%D9%85%D8%A7%DB%8C%D8%B4%D9%86%D8%A7%D9%85%D9%87)', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'ddcc6600-0359-4aac-a399-8cd378396996')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'ddcc6600-0359-4aac-a399-8cd378396996' AND url = 'https://fa.wikipedia.org/wiki/%DA%A9%D8%B1%DA%AF%D8%AF%D9%86_(%D9%86%D9%85%D8%A7%DB%8C%D8%B4%D9%86%D8%A7%D9%85%D9%87)');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'fe99a71e-4ad4-49ca-b551-7b484e105234', 'https://fa.wikipedia.org/wiki/%DA%A9%D8%B1%DA%AF%D8%AF%D9%86_(%D9%86%D9%85%D8%A7%DB%8C%D8%B4%D9%86%D8%A7%D9%85%D9%87)', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'fe99a71e-4ad4-49ca-b551-7b484e105234')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'fe99a71e-4ad4-49ca-b551-7b484e105234' AND url = 'https://fa.wikipedia.org/wiki/%DA%A9%D8%B1%DA%AF%D8%AF%D9%86_(%D9%86%D9%85%D8%A7%DB%8C%D8%B4%D9%86%D8%A7%D9%85%D9%87)');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '1dcc0eaf-1939-4f23-91a6-aff66cf91e28', 'https://fa.wikipedia.org/wiki/%DA%A9%D8%B1%DA%AF%D8%AF%D9%86_(%D9%86%D9%85%D8%A7%DB%8C%D8%B4%D9%86%D8%A7%D9%85%D9%87)', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '1dcc0eaf-1939-4f23-91a6-aff66cf91e28')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '1dcc0eaf-1939-4f23-91a6-aff66cf91e28' AND url = 'https://fa.wikipedia.org/wiki/%DA%A9%D8%B1%DA%AF%D8%AF%D9%86_(%D9%86%D9%85%D8%A7%DB%8C%D8%B4%D9%86%D8%A7%D9%85%D9%87)');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'd257ef88-e01d-48e0-b446-f1e678d3d52a', 'https://en.wikipedia.org/wiki/Exit_the_King', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'd257ef88-e01d-48e0-b446-f1e678d3d52a')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'd257ef88-e01d-48e0-b446-f1e678d3d52a' AND url = 'https://en.wikipedia.org/wiki/Exit_the_King');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '3661d29f-f369-4dd1-93a2-0f710152320b', 'https://fa.wikipedia.org/wiki/%D8%AF%D8%B1%D8%B3_(%D9%86%D9%85%D8%A7%DB%8C%D8%B4%D9%86%D8%A7%D9%85%D9%87)', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '3661d29f-f369-4dd1-93a2-0f710152320b')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '3661d29f-f369-4dd1-93a2-0f710152320b' AND url = 'https://fa.wikipedia.org/wiki/%D8%AF%D8%B1%D8%B3_(%D9%86%D9%85%D8%A7%DB%8C%D8%B4%D9%86%D8%A7%D9%85%D9%87)');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '6dee2638-68fa-464f-b1e8-281397014582', 'https://fa.wikipedia.org/wiki/%D8%AF%D8%B1%D8%B3_(%D9%86%D9%85%D8%A7%DB%8C%D8%B4%D9%86%D8%A7%D9%85%D9%87)', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '6dee2638-68fa-464f-b1e8-281397014582')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '6dee2638-68fa-464f-b1e8-281397014582' AND url = 'https://fa.wikipedia.org/wiki/%D8%AF%D8%B1%D8%B3_(%D9%86%D9%85%D8%A7%DB%8C%D8%B4%D9%86%D8%A7%D9%85%D9%87)');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '007852ed-7058-4601-b0b0-0ab416eee7ce', 'https://en.wikipedia.org/wiki/Macbett', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '007852ed-7058-4601-b0b0-0ab416eee7ce')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '007852ed-7058-4601-b0b0-0ab416eee7ce' AND url = 'https://en.wikipedia.org/wiki/Macbett');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '73f3e197-e21a-4d87-96f8-29d9d240a6ae', 'https://en.wikipedia.org/wiki/In_the_Solitude_of_Cotton_Fields', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '73f3e197-e21a-4d87-96f8-29d9d240a6ae')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '73f3e197-e21a-4d87-96f8-29d9d240a6ae' AND url = 'https://en.wikipedia.org/wiki/In_the_Solitude_of_Cotton_Fields');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '8210b082-4809-4bdb-b0a0-d798980ff4fc', 'https://en.wikipedia.org/wiki/Rough_for_Theatre_I', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '8210b082-4809-4bdb-b0a0-d798980ff4fc')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '8210b082-4809-4bdb-b0a0-d798980ff4fc' AND url = 'https://en.wikipedia.org/wiki/Rough_for_Theatre_I');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '43ffb24a-a015-4201-bc08-c10939f25697', 'https://en.wikipedia.org/wiki/What_Where', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '43ffb24a-a015-4201-bc08-c10939f25697')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '43ffb24a-a015-4201-bc08-c10939f25697' AND url = 'https://en.wikipedia.org/wiki/What_Where');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '941aab6e-6200-4af7-97f1-1fd1b3bf69aa', 'https://fa.wikipedia.org/wiki/%D8%AA%D8%A7%D8%B1%D8%AA%D9%88%D9%81', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '941aab6e-6200-4af7-97f1-1fd1b3bf69aa')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '941aab6e-6200-4af7-97f1-1fd1b3bf69aa' AND url = 'https://fa.wikipedia.org/wiki/%D8%AA%D8%A7%D8%B1%D8%AA%D9%88%D9%81');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '8574571b-0569-466e-83d3-7692f5c123b8', 'https://en.wikipedia.org/wiki/The_Death_of_Pompey', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '8574571b-0569-466e-83d3-7692f5c123b8')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '8574571b-0569-466e-83d3-7692f5c123b8' AND url = 'https://en.wikipedia.org/wiki/The_Death_of_Pompey');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '5601d762-bcd7-4acd-b874-34249b64a3c6', 'https://en.wikipedia.org/wiki/Rodogune', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '5601d762-bcd7-4acd-b874-34249b64a3c6')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '5601d762-bcd7-4acd-b874-34249b64a3c6' AND url = 'https://en.wikipedia.org/wiki/Rodogune');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '47f4e302-bace-4d98-ad75-f8c881dae307', 'https://en.wikipedia.org/wiki/Life_x_3', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '47f4e302-bace-4d98-ad75-f8c881dae307')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '47f4e302-bace-4d98-ad75-f8c881dae307' AND url = 'https://en.wikipedia.org/wiki/Life_x_3');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'd9752a35-da04-4480-bd56-7f56f2fa22d1', 'https://fa.wikipedia.org/wiki/%D9%85%D9%87%D9%85%D8%A7%D9%86%D8%AE%D8%A7%D9%86%D9%87%E2%80%8C%DA%86%DB%8C', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'd9752a35-da04-4480-bd56-7f56f2fa22d1')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'd9752a35-da04-4480-bd56-7f56f2fa22d1' AND url = 'https://fa.wikipedia.org/wiki/%D9%85%D9%87%D9%85%D8%A7%D9%86%D8%AE%D8%A7%D9%86%D9%87%E2%80%8C%DA%86%DB%8C');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'f389ec4d-013c-4b70-a90c-d5379e19c1d8', 'https://en.wikipedia.org/wiki/Le_baruffe_chiozzotte', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'f389ec4d-013c-4b70-a90c-d5379e19c1d8')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'f389ec4d-013c-4b70-a90c-d5379e19c1d8' AND url = 'https://en.wikipedia.org/wiki/Le_baruffe_chiozzotte');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '4d9e7354-39eb-4f9d-a26d-34d292d3f7e1', 'https://fa.wikipedia.org/wiki/%DA%A9%D8%A7%D9%86%D8%A7%D8%AF%D9%87%D9%88%D9%86_%DA%86%D9%88%D8%B4%DB%8C%D9%86%DA%AF%D9%88%D8%B1%D8%A7', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '4d9e7354-39eb-4f9d-a26d-34d292d3f7e1')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '4d9e7354-39eb-4f9d-a26d-34d292d3f7e1' AND url = 'https://fa.wikipedia.org/wiki/%DA%A9%D8%A7%D9%86%D8%A7%D8%AF%D9%87%D9%88%D9%86_%DA%86%D9%88%D8%B4%DB%8C%D9%86%DA%AF%D9%88%D8%B1%D8%A7');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'ea384984-af7b-4c9c-8e75-339469cc764e', 'https://fa.wikipedia.org/wiki/%D8%B1%D9%88%D8%B3%D9%BE%DB%8C_%D8%A8%D8%B2%D8%B1%DA%AF%D9%88%D8%A7%D8%B1', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'ea384984-af7b-4c9c-8e75-339469cc764e')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'ea384984-af7b-4c9c-8e75-339469cc764e' AND url = 'https://fa.wikipedia.org/wiki/%D8%B1%D9%88%D8%B3%D9%BE%DB%8C_%D8%A8%D8%B2%D8%B1%DA%AF%D9%88%D8%A7%D8%B1');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'f1af34ee-2f09-4c27-8408-e39b26771158', 'https://en.wikipedia.org/wiki/The_Trojan_War_Will_Not_Take_Place', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'f1af34ee-2f09-4c27-8408-e39b26771158')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'f1af34ee-2f09-4c27-8408-e39b26771158' AND url = 'https://en.wikipedia.org/wiki/The_Trojan_War_Will_Not_Take_Place');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '2e439e15-f853-4b37-a436-c4679485ef6d', 'https://fa.wikipedia.org/wiki/%D9%85%D8%B1%D8%BA_%D8%AF%D8%B1%DB%8C%D8%A7%DB%8C%DB%8C_(%D9%86%D9%85%D8%A7%DB%8C%D8%B4%E2%80%8C%D9%86%D8%A7%D9%85%D9%87)', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '2e439e15-f853-4b37-a436-c4679485ef6d')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '2e439e15-f853-4b37-a436-c4679485ef6d' AND url = 'https://fa.wikipedia.org/wiki/%D9%85%D8%B1%D8%BA_%D8%AF%D8%B1%DB%8C%D8%A7%DB%8C%DB%8C_(%D9%86%D9%85%D8%A7%DB%8C%D8%B4%E2%80%8C%D9%86%D8%A7%D9%85%D9%87)');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '6edb204c-4bb2-4991-85c2-685579edc494', 'https://fa.wikipedia.org/wiki/%D8%AF%D8%A7%DB%8C%DB%8C_%D9%88%D8%A7%D9%86%DB%8C%D8%A7', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '6edb204c-4bb2-4991-85c2-685579edc494')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '6edb204c-4bb2-4991-85c2-685579edc494' AND url = 'https://fa.wikipedia.org/wiki/%D8%AF%D8%A7%DB%8C%DB%8C_%D9%88%D8%A7%D9%86%DB%8C%D8%A7');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'df9cee4e-c9cc-4ce8-8a1f-7681d760a475', 'https://en.wikipedia.org/wiki/The_Lower_Depths', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'df9cee4e-c9cc-4ce8-8a1f-7681d760a475')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'df9cee4e-c9cc-4ce8-8a1f-7681d760a475' AND url = 'https://en.wikipedia.org/wiki/The_Lower_Depths');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'bb387ce8-7099-4267-9288-3e8975baedd1', 'https://fa.wikipedia.org/wiki/%D8%A8%D8%A7%D8%B2%D8%B1%D8%B3_(%D9%86%D9%85%D8%A7%DB%8C%D8%B4%D9%86%D8%A7%D9%85%D9%87)', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'bb387ce8-7099-4267-9288-3e8975baedd1')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'bb387ce8-7099-4267-9288-3e8975baedd1' AND url = 'https://fa.wikipedia.org/wiki/%D8%A8%D8%A7%D8%B2%D8%B1%D8%B3_(%D9%86%D9%85%D8%A7%DB%8C%D8%B4%D9%86%D8%A7%D9%85%D9%87)');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '1032e13b-e572-4bc5-b43d-e0c647a33038', 'https://en.wikipedia.org/wiki/The_Lady_from_the_Sea', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '1032e13b-e572-4bc5-b43d-e0c647a33038')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '1032e13b-e572-4bc5-b43d-e0c647a33038' AND url = 'https://en.wikipedia.org/wiki/The_Lady_from_the_Sea');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '9805658b-40b2-49cd-82b7-84ffd1414b40', 'https://en.wikipedia.org/wiki/The_Lady_from_the_Sea', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '9805658b-40b2-49cd-82b7-84ffd1414b40')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '9805658b-40b2-49cd-82b7-84ffd1414b40' AND url = 'https://en.wikipedia.org/wiki/The_Lady_from_the_Sea');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '54a7b5e5-cf17-408f-9940-bb2254ef64a7', 'https://en.wikipedia.org/wiki/The_Lady_from_the_Sea', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '54a7b5e5-cf17-408f-9940-bb2254ef64a7')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '54a7b5e5-cf17-408f-9940-bb2254ef64a7' AND url = 'https://en.wikipedia.org/wiki/The_Lady_from_the_Sea');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '9548d8c1-349b-4fe3-ac32-867b53116bcc', 'https://en.wikipedia.org/wiki/When_We_Dead_Awaken', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '9548d8c1-349b-4fe3-ac32-867b53116bcc')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '9548d8c1-349b-4fe3-ac32-867b53116bcc' AND url = 'https://en.wikipedia.org/wiki/When_We_Dead_Awaken');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '799ef63d-4a45-4775-8f7f-fa6f01ba81a5', 'https://en.wikipedia.org/wiki/When_We_Dead_Awaken', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '799ef63d-4a45-4775-8f7f-fa6f01ba81a5')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '799ef63d-4a45-4775-8f7f-fa6f01ba81a5' AND url = 'https://en.wikipedia.org/wiki/When_We_Dead_Awaken');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '58038d7b-0fbd-4145-9f9b-79707fc70fb6', 'https://fa.wikipedia.org/wiki/%D9%87%D8%AF%D8%A7_%DA%AF%D8%A7%D8%A8%D9%84%D8%B1', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '58038d7b-0fbd-4145-9f9b-79707fc70fb6')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '58038d7b-0fbd-4145-9f9b-79707fc70fb6' AND url = 'https://fa.wikipedia.org/wiki/%D9%87%D8%AF%D8%A7_%DA%AF%D8%A7%D8%A8%D9%84%D8%B1');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'e622cab7-15da-4239-8e94-12eeec8d1474', 'https://fa.wikipedia.org/wiki/%D9%87%D8%AF%D8%A7_%DA%AF%D8%A7%D8%A8%D9%84%D8%B1', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'e622cab7-15da-4239-8e94-12eeec8d1474')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'e622cab7-15da-4239-8e94-12eeec8d1474' AND url = 'https://fa.wikipedia.org/wiki/%D9%87%D8%AF%D8%A7_%DA%AF%D8%A7%D8%A8%D9%84%D8%B1');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '799dd32d-805a-477e-b8fe-07964ed61521', 'https://fa.wikipedia.org/wiki/%D9%87%D8%AF%D8%A7_%DA%AF%D8%A7%D8%A8%D9%84%D8%B1', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '799dd32d-805a-477e-b8fe-07964ed61521')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '799dd32d-805a-477e-b8fe-07964ed61521' AND url = 'https://fa.wikipedia.org/wiki/%D9%87%D8%AF%D8%A7_%DA%AF%D8%A7%D8%A8%D9%84%D8%B1');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '6da417ef-bd3a-4676-a187-4830c539aef9', 'https://fa.wikipedia.org/wiki/%D8%A7%D8%B3%D8%AA%D8%A7%D8%AF_%D8%B3%D9%88%D9%84%D9%86%D8%B3_%D9%85%D8%B9%D9%85%D8%A7%D8%B1', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '6da417ef-bd3a-4676-a187-4830c539aef9')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '6da417ef-bd3a-4676-a187-4830c539aef9' AND url = 'https://fa.wikipedia.org/wiki/%D8%A7%D8%B3%D8%AA%D8%A7%D8%AF_%D8%B3%D9%88%D9%84%D9%86%D8%B3_%D9%85%D8%B9%D9%85%D8%A7%D8%B1');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'e2ca8f3d-2b66-4ce6-bf19-38e2439e4d59', 'https://fa.wikipedia.org/wiki/%D8%A7%D8%B3%D8%AA%D8%A7%D8%AF_%D8%B3%D9%88%D9%84%D9%86%D8%B3_%D9%85%D8%B9%D9%85%D8%A7%D8%B1', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'e2ca8f3d-2b66-4ce6-bf19-38e2439e4d59')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'e2ca8f3d-2b66-4ce6-bf19-38e2439e4d59' AND url = 'https://fa.wikipedia.org/wiki/%D8%A7%D8%B3%D8%AA%D8%A7%D8%AF_%D8%B3%D9%88%D9%84%D9%86%D8%B3_%D9%85%D8%B9%D9%85%D8%A7%D8%B1');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '97a5f672-ec93-471d-a853-8d649ff1c1ee', 'https://fa.wikipedia.org/wiki/%D8%AF%D8%B4%D9%85%D9%86_%D9%85%D8%B1%D8%AF%D9%85', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '97a5f672-ec93-471d-a853-8d649ff1c1ee')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '97a5f672-ec93-471d-a853-8d649ff1c1ee' AND url = 'https://fa.wikipedia.org/wiki/%D8%AF%D8%B4%D9%85%D9%86_%D9%85%D8%B1%D8%AF%D9%85');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '4b249916-9585-470a-bc7a-b6ea898f2524', 'https://fa.wikipedia.org/wiki/%D8%AF%D8%B4%D9%85%D9%86_%D9%85%D8%B1%D8%AF%D9%85', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '4b249916-9585-470a-bc7a-b6ea898f2524')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '4b249916-9585-470a-bc7a-b6ea898f2524' AND url = 'https://fa.wikipedia.org/wiki/%D8%AF%D8%B4%D9%85%D9%86_%D9%85%D8%B1%D8%AF%D9%85');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '259e2173-1321-4adb-bcc3-4d4ba4f3f4a9', 'https://fa.wikipedia.org/wiki/%D9%85%D8%B1%D8%BA%D8%A7%D8%A8%DB%8C_%D9%88%D8%AD%D8%B4%DB%8C_(%D9%86%D9%85%D8%A7%DB%8C%D8%B4%E2%80%8C%D9%86%D8%A7%D9%85%D9%87)', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '259e2173-1321-4adb-bcc3-4d4ba4f3f4a9')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '259e2173-1321-4adb-bcc3-4d4ba4f3f4a9' AND url = 'https://fa.wikipedia.org/wiki/%D9%85%D8%B1%D8%BA%D8%A7%D8%A8%DB%8C_%D9%88%D8%AD%D8%B4%DB%8C_(%D9%86%D9%85%D8%A7%DB%8C%D8%B4%E2%80%8C%D9%86%D8%A7%D9%85%D9%87)');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '6ca5a59f-53e5-4883-bb2e-efc1344517e0', 'https://fa.wikipedia.org/wiki/%D9%85%D8%B1%D8%BA%D8%A7%D8%A8%DB%8C_%D9%88%D8%AD%D8%B4%DB%8C_(%D9%86%D9%85%D8%A7%DB%8C%D8%B4%E2%80%8C%D9%86%D8%A7%D9%85%D9%87)', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '6ca5a59f-53e5-4883-bb2e-efc1344517e0')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '6ca5a59f-53e5-4883-bb2e-efc1344517e0' AND url = 'https://fa.wikipedia.org/wiki/%D9%85%D8%B1%D8%BA%D8%A7%D8%A8%DB%8C_%D9%88%D8%AD%D8%B4%DB%8C_(%D9%86%D9%85%D8%A7%DB%8C%D8%B4%E2%80%8C%D9%86%D8%A7%D9%85%D9%87)');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '4c92da84-096b-448c-9ff4-298017163cab', 'https://fa.wikipedia.org/wiki/%D8%AC%D8%A7%D9%86_%DA%AF%D8%A7%D8%A8%D8%B1%DB%8C%D9%84_%D8%A8%D9%88%D8%B1%DA%A9%D9%85%D9%86', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '4c92da84-096b-448c-9ff4-298017163cab')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '4c92da84-096b-448c-9ff4-298017163cab' AND url = 'https://fa.wikipedia.org/wiki/%D8%AC%D8%A7%D9%86_%DA%AF%D8%A7%D8%A8%D8%B1%DB%8C%D9%84_%D8%A8%D9%88%D8%B1%DA%A9%D9%85%D9%86');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '29eb5436-b9dc-4379-84c6-c4831ec5ed91', 'https://fa.wikipedia.org/wiki/%D8%AC%D8%A7%D9%86_%DA%AF%D8%A7%D8%A8%D8%B1%DB%8C%D9%84_%D8%A8%D9%88%D8%B1%DA%A9%D9%85%D9%86', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '29eb5436-b9dc-4379-84c6-c4831ec5ed91')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '29eb5436-b9dc-4379-84c6-c4831ec5ed91' AND url = 'https://fa.wikipedia.org/wiki/%D8%AC%D8%A7%D9%86_%DA%AF%D8%A7%D8%A8%D8%B1%DB%8C%D9%84_%D8%A8%D9%88%D8%B1%DA%A9%D9%85%D9%86');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'ec2f8aeb-e328-437c-9119-88a189bc6b80', 'https://fa.wikipedia.org/wiki/%D8%AC%D8%A7%D9%86_%DA%AF%D8%A7%D8%A8%D8%B1%DB%8C%D9%84_%D8%A8%D9%88%D8%B1%DA%A9%D9%85%D9%86', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'ec2f8aeb-e328-437c-9119-88a189bc6b80')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'ec2f8aeb-e328-437c-9119-88a189bc6b80' AND url = 'https://fa.wikipedia.org/wiki/%D8%AC%D8%A7%D9%86_%DA%AF%D8%A7%D8%A8%D8%B1%DB%8C%D9%84_%D8%A8%D9%88%D8%B1%DA%A9%D9%85%D9%86');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '7d2ff02e-6e68-428e-aa02-ed4a85af2e7a', 'https://en.wikipedia.org/wiki/One_was_Nude_and_One_wore_Tails', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '7d2ff02e-6e68-428e-aa02-ed4a85af2e7a')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '7d2ff02e-6e68-428e-aa02-ed4a85af2e7a' AND url = 'https://en.wikipedia.org/wiki/One_was_Nude_and_One_wore_Tails');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'ade75e3f-25f2-47a8-9cf8-a069f6c0796c', 'https://en.wikipedia.org/wiki/One_was_Nude_and_One_wore_Tails', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'ade75e3f-25f2-47a8-9cf8-a069f6c0796c')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'ade75e3f-25f2-47a8-9cf8-a069f6c0796c' AND url = 'https://en.wikipedia.org/wiki/One_was_Nude_and_One_wore_Tails');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '5fcdcbf4-b24d-4771-a03d-d6f900ede98b', 'https://en.wikipedia.org/wiki/Someone_is_Going_to_Come', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '5fcdcbf4-b24d-4771-a03d-d6f900ede98b')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '5fcdcbf4-b24d-4771-a03d-d6f900ede98b' AND url = 'https://en.wikipedia.org/wiki/Someone_is_Going_to_Come');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '7c486201-db09-48e3-a89e-fd7e2d9caeb9', 'https://en.wikipedia.org/wiki/Someone_is_Going_to_Come', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '7c486201-db09-48e3-a89e-fd7e2d9caeb9')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '7c486201-db09-48e3-a89e-fd7e2d9caeb9' AND url = 'https://en.wikipedia.org/wiki/Someone_is_Going_to_Come');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '95b8b0d2-fe60-4431-9397-8cbd11ac4a5f', 'https://en.wikipedia.org/wiki/Mr._Peters''_Connections', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '95b8b0d2-fe60-4431-9397-8cbd11ac4a5f')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '95b8b0d2-fe60-4431-9397-8cbd11ac4a5f' AND url = 'https://en.wikipedia.org/wiki/Mr._Peters''_Connections');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '16b7f457-86a5-4ba0-ba7f-89052a736651', 'https://en.wikipedia.org/wiki/The_American_Clock', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '16b7f457-86a5-4ba0-ba7f-89052a736651')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '16b7f457-86a5-4ba0-ba7f-89052a736651' AND url = 'https://en.wikipedia.org/wiki/The_American_Clock');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'dcdb6cb9-2598-42a3-902b-bb40345e4905', 'https://en.wikipedia.org/wiki/Elegy_for_a_Lady', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'dcdb6cb9-2598-42a3-902b-bb40345e4905')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'dcdb6cb9-2598-42a3-902b-bb40345e4905' AND url = 'https://en.wikipedia.org/wiki/Elegy_for_a_Lady');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '505134e5-272e-4769-bb57-95aa1aad6205', 'https://en.wikipedia.org/wiki/Some_Kind_of_Love_Story', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '505134e5-272e-4769-bb57-95aa1aad6205')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '505134e5-272e-4769-bb57-95aa1aad6205' AND url = 'https://en.wikipedia.org/wiki/Some_Kind_of_Love_Story');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'f6b5042c-cd1e-43be-b876-a30d567ac235', 'https://en.wikipedia.org/wiki/The_Archbishop''s_Ceiling', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'f6b5042c-cd1e-43be-b876-a30d567ac235')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'f6b5042c-cd1e-43be-b876-a30d567ac235' AND url = 'https://en.wikipedia.org/wiki/The_Archbishop''s_Ceiling');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '0f7c6443-4696-45a8-925d-99b15176254e', 'https://fa.wikipedia.org/wiki/%D9%85%D9%88%D8%B4%E2%80%8C%D9%87%D8%A7_%D9%88_%D8%A2%D8%AF%D9%85%E2%80%8C%D9%87%D8%A7', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '0f7c6443-4696-45a8-925d-99b15176254e')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '0f7c6443-4696-45a8-925d-99b15176254e' AND url = 'https://fa.wikipedia.org/wiki/%D9%85%D9%88%D8%B4%E2%80%8C%D9%87%D8%A7_%D9%88_%D8%A2%D8%AF%D9%85%E2%80%8C%D9%87%D8%A7');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '121f5221-72ca-4f72-ae27-56714fc3e3d7', 'https://fa.wikipedia.org/wiki/%D8%B3%D9%88%D8%A1%D8%AA%D9%81%D8%A7%D9%87%D9%85', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '121f5221-72ca-4f72-ae27-56714fc3e3d7')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '121f5221-72ca-4f72-ae27-56714fc3e3d7' AND url = 'https://fa.wikipedia.org/wiki/%D8%B3%D9%88%D8%A1%D8%AA%D9%81%D8%A7%D9%87%D9%85');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'a7c65387-d17c-44e2-a65d-2e9cbf223d3e', 'https://fa.wikipedia.org/wiki/%D8%B3%D9%88%D8%A1%D8%AA%D9%81%D8%A7%D9%87%D9%85', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'a7c65387-d17c-44e2-a65d-2e9cbf223d3e')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'a7c65387-d17c-44e2-a65d-2e9cbf223d3e' AND url = 'https://fa.wikipedia.org/wiki/%D8%B3%D9%88%D8%A1%D8%AA%D9%81%D8%A7%D9%87%D9%85');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '518144a9-4270-4685-a19a-2aa7eae56071', 'https://fa.wikipedia.org/wiki/%D8%B3%D9%88%D8%A1%D8%AA%D9%81%D8%A7%D9%87%D9%85', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '518144a9-4270-4685-a19a-2aa7eae56071')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '518144a9-4270-4685-a19a-2aa7eae56071' AND url = 'https://fa.wikipedia.org/wiki/%D8%B3%D9%88%D8%A1%D8%AA%D9%81%D8%A7%D9%87%D9%85');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'f8c037aa-718b-4ee5-b170-470aed276a48', 'https://fa.wikipedia.org/wiki/%D9%85%D8%B1%DA%AF_%D8%AA%D8%B5%D8%A7%D8%AF%D9%81%DB%8C_%DB%8C%DA%A9_%D8%A2%D9%86%D8%A7%D8%B1%D8%B4%DB%8C%D8%B3%D8%AA', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'f8c037aa-718b-4ee5-b170-470aed276a48')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'f8c037aa-718b-4ee5-b170-470aed276a48' AND url = 'https://fa.wikipedia.org/wiki/%D9%85%D8%B1%DA%AF_%D8%AA%D8%B5%D8%A7%D8%AF%D9%81%DB%8C_%DB%8C%DA%A9_%D8%A2%D9%86%D8%A7%D8%B1%D8%B4%DB%8C%D8%B3%D8%AA');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '23c82e39-3094-4dbe-b80c-11044b0a3140', 'https://fa.wikipedia.org/wiki/%D8%B4%D8%B4_%D8%B4%D8%AE%D8%B5%DB%8C%D8%AA_%D8%AF%D8%B1_%D8%AC%D8%B3%D8%AA%D8%AC%D9%88%DB%8C_%DB%8C%DA%A9_%D9%86%D9%88%DB%8C%D8%B3%D9%86%D8%AF%D9%87', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '23c82e39-3094-4dbe-b80c-11044b0a3140')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '23c82e39-3094-4dbe-b80c-11044b0a3140' AND url = 'https://fa.wikipedia.org/wiki/%D8%B4%D8%B4_%D8%B4%D8%AE%D8%B5%DB%8C%D8%AA_%D8%AF%D8%B1_%D8%AC%D8%B3%D8%AA%D8%AC%D9%88%DB%8C_%DB%8C%DA%A9_%D9%86%D9%88%DB%8C%D8%B3%D9%86%D8%AF%D9%87');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '1b459e04-0070-4c6b-9d2c-3d680ecc6621', 'https://fa.wikipedia.org/wiki/%D8%B4%D8%B4_%D8%B4%D8%AE%D8%B5%DB%8C%D8%AA_%D8%AF%D8%B1_%D8%AC%D8%B3%D8%AA%D8%AC%D9%88%DB%8C_%DB%8C%DA%A9_%D9%86%D9%88%DB%8C%D8%B3%D9%86%D8%AF%D9%87', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '1b459e04-0070-4c6b-9d2c-3d680ecc6621')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '1b459e04-0070-4c6b-9d2c-3d680ecc6621' AND url = 'https://fa.wikipedia.org/wiki/%D8%B4%D8%B4_%D8%B4%D8%AE%D8%B5%DB%8C%D8%AA_%D8%AF%D8%B1_%D8%AC%D8%B3%D8%AA%D8%AC%D9%88%DB%8C_%DB%8C%DA%A9_%D9%86%D9%88%DB%8C%D8%B3%D9%86%D8%AF%D9%87');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'f81c6ba3-3111-4a86-8d28-d6e70a6586fa', 'https://en.wikipedia.org/wiki/A_Bright_Room_Called_Day', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'f81c6ba3-3111-4a86-8d28-d6e70a6586fa')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'f81c6ba3-3111-4a86-8d28-d6e70a6586fa' AND url = 'https://en.wikipedia.org/wiki/A_Bright_Room_Called_Day');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '18dca8ae-2b42-4874-a227-e6aed137bd50', 'https://en.wikipedia.org/wiki/Chimerica_(play)', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '18dca8ae-2b42-4874-a227-e6aed137bd50')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '18dca8ae-2b42-4874-a227-e6aed137bd50' AND url = 'https://en.wikipedia.org/wiki/Chimerica_(play)');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '2ddb6930-9440-4a0f-9dc9-ad1210c4a7f1', 'https://fa.wikipedia.org/wiki/%D9%86%D8%A7%D8%A8%DB%8C%D9%86%D8%A7%DB%8C%D8%A7%D9%86', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '2ddb6930-9440-4a0f-9dc9-ad1210c4a7f1')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '2ddb6930-9440-4a0f-9dc9-ad1210c4a7f1' AND url = 'https://fa.wikipedia.org/wiki/%D9%86%D8%A7%D8%A8%DB%8C%D9%86%D8%A7%DB%8C%D8%A7%D9%86');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '57af72aa-9f49-4f65-935f-476bec69d001', 'https://en.wikipedia.org/wiki/Waiting_in_the_Wings_(play)', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '57af72aa-9f49-4f65-935f-476bec69d001')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '57af72aa-9f49-4f65-935f-476bec69d001' AND url = 'https://en.wikipedia.org/wiki/Waiting_in_the_Wings_(play)');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '55810948-5594-4d8d-ae7c-5b067f760531', 'https://fa.wikipedia.org/wiki/%D9%BE%DB%8C%D9%88%D9%86%D8%AF_%D8%AE%D9%88%D9%86%DB%8C', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '55810948-5594-4d8d-ae7c-5b067f760531')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '55810948-5594-4d8d-ae7c-5b067f760531' AND url = 'https://fa.wikipedia.org/wiki/%D9%BE%DB%8C%D9%88%D9%86%D8%AF_%D8%AE%D9%88%D9%86%DB%8C');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'de260de4-3267-49fc-9aae-d19bf52fe6f0', 'https://fa.wikipedia.org/wiki/%D8%B7%D9%88%D9%81%D8%A7%D9%86_(%D9%86%D9%85%D8%A7%DB%8C%D8%B4%D9%86%D8%A7%D9%85%D9%87)', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'de260de4-3267-49fc-9aae-d19bf52fe6f0')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'de260de4-3267-49fc-9aae-d19bf52fe6f0' AND url = 'https://fa.wikipedia.org/wiki/%D8%B7%D9%88%D9%81%D8%A7%D9%86_(%D9%86%D9%85%D8%A7%DB%8C%D8%B4%D9%86%D8%A7%D9%85%D9%87)');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '66b77f27-aefc-41cd-9336-19b6d098a5d9', 'https://fa.wikipedia.org/wiki/%D8%B7%D9%88%D9%81%D8%A7%D9%86_(%D9%86%D9%85%D8%A7%DB%8C%D8%B4%D9%86%D8%A7%D9%85%D9%87)', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '66b77f27-aefc-41cd-9336-19b6d098a5d9')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '66b77f27-aefc-41cd-9336-19b6d098a5d9' AND url = 'https://fa.wikipedia.org/wiki/%D8%B7%D9%88%D9%81%D8%A7%D9%86_(%D9%86%D9%85%D8%A7%DB%8C%D8%B4%D9%86%D8%A7%D9%85%D9%87)');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '90067a0f-ab00-4a98-8073-5a4efe119239', 'https://fa.wikipedia.org/wiki/%D8%B7%D9%88%D9%81%D8%A7%D9%86_(%D9%86%D9%85%D8%A7%DB%8C%D8%B4%D9%86%D8%A7%D9%85%D9%87)', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '90067a0f-ab00-4a98-8073-5a4efe119239')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '90067a0f-ab00-4a98-8073-5a4efe119239' AND url = 'https://fa.wikipedia.org/wiki/%D8%B7%D9%88%D9%81%D8%A7%D9%86_(%D9%86%D9%85%D8%A7%DB%8C%D8%B4%D9%86%D8%A7%D9%85%D9%87)');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '8cff474f-eda5-4d9f-bd51-8a124ed6d7ab', 'https://en.wikipedia.org/wiki/Collaborators_(play)', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '8cff474f-eda5-4d9f-bd51-8a124ed6d7ab')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '8cff474f-eda5-4d9f-bd51-8a124ed6d7ab' AND url = 'https://en.wikipedia.org/wiki/Collaborators_(play)');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '64e967f2-9c13-44af-940c-956b723e7515', 'https://fa.wikipedia.org/wiki/%D8%AA%D9%88%D8%A7%D8%B2%D9%86_%D8%B8%D8%B1%DB%8C%D9%81', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '64e967f2-9c13-44af-940c-956b723e7515')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '64e967f2-9c13-44af-940c-956b723e7515' AND url = 'https://fa.wikipedia.org/wiki/%D8%AA%D9%88%D8%A7%D8%B2%D9%86_%D8%B8%D8%B1%DB%8C%D9%81');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'ed1d00fb-249f-494e-ba66-4196009da4b3', 'https://en.wikipedia.org/wiki/Sizwe_Banzi_Is_Dead', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'ed1d00fb-249f-494e-ba66-4196009da4b3')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'ed1d00fb-249f-494e-ba66-4196009da4b3' AND url = 'https://en.wikipedia.org/wiki/Sizwe_Banzi_Is_Dead');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '492fa5fe-9c36-4bcf-a0e5-4c8310b138bc', 'https://fa.wikipedia.org/wiki/%D8%B3%D8%B1%D8%B2%D9%85%DB%8C%D9%86_%D9%87%DB%8C%DA%86%E2%80%8C%DA%A9%D8%B3_(%D9%86%D9%85%D8%A7%DB%8C%D8%B4%D9%86%D8%A7%D9%85%D9%87)', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '492fa5fe-9c36-4bcf-a0e5-4c8310b138bc')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '492fa5fe-9c36-4bcf-a0e5-4c8310b138bc' AND url = 'https://fa.wikipedia.org/wiki/%D8%B3%D8%B1%D8%B2%D9%85%DB%8C%D9%86_%D9%87%DB%8C%DA%86%E2%80%8C%DA%A9%D8%B3_(%D9%86%D9%85%D8%A7%DB%8C%D8%B4%D9%86%D8%A7%D9%85%D9%87)');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'c2580434-e1f5-4569-b4ee-2ef93acade5e', 'https://en.wikipedia.org/wiki/Lakeboat', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'c2580434-e1f5-4569-b4ee-2ef93acade5e')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'c2580434-e1f5-4569-b4ee-2ef93acade5e' AND url = 'https://en.wikipedia.org/wiki/Lakeboat');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '21c0c494-c7c3-4d21-89da-42023350ba1d', 'https://en.wikipedia.org/wiki/Play_Strindberg', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '21c0c494-c7c3-4d21-89da-42023350ba1d')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '21c0c494-c7c3-4d21-89da-42023350ba1d' AND url = 'https://en.wikipedia.org/wiki/Play_Strindberg');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'f27ff05c-03fb-4159-939c-216c177d86e7', 'https://fa.wikipedia.org/wiki/%D9%85%D9%84%D8%A7%D9%82%D8%A7%D8%AA_%D8%A8%D8%A7%D9%86%D9%88%DB%8C_%D8%B3%D8%A7%D9%84%D8%AE%D9%88%D8%B1%D8%AF%D9%87', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'f27ff05c-03fb-4159-939c-216c177d86e7')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'f27ff05c-03fb-4159-939c-216c177d86e7' AND url = 'https://fa.wikipedia.org/wiki/%D9%85%D9%84%D8%A7%D9%82%D8%A7%D8%AA_%D8%A8%D8%A7%D9%86%D9%88%DB%8C_%D8%B3%D8%A7%D9%84%D8%AE%D9%88%D8%B1%D8%AF%D9%87');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '2eb84223-1292-4acc-87db-6e5e7aef83fc', 'https://fa.wikipedia.org/wiki/%D9%BE%D8%B1%D9%86%D8%AF%D9%87_%D8%B4%DB%8C%D8%B1%DB%8C%D9%86_%D8%AC%D9%88%D8%A7%D9%86%DB%8C', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '2eb84223-1292-4acc-87db-6e5e7aef83fc')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '2eb84223-1292-4acc-87db-6e5e7aef83fc' AND url = 'https://fa.wikipedia.org/wiki/%D9%BE%D8%B1%D9%86%D8%AF%D9%87_%D8%B4%DB%8C%D8%B1%DB%8C%D9%86_%D8%AC%D9%88%D8%A7%D9%86%DB%8C');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'e6f11455-9508-4b2a-b354-8951edda3780', 'https://en.wikipedia.org/wiki/The_Hothouse', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'e6f11455-9508-4b2a-b354-8951edda3780')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'e6f11455-9508-4b2a-b354-8951edda3780' AND url = 'https://en.wikipedia.org/wiki/The_Hothouse');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '9996db15-b329-42a9-8039-98990feef53f', 'https://fa.wikipedia.org/wiki/%D8%AE%D8%B3%DB%8C%D8%B3_(%D9%86%D9%85%D8%A7%DB%8C%D8%B4%D9%86%D8%A7%D9%85%D9%87)', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '9996db15-b329-42a9-8039-98990feef53f')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '9996db15-b329-42a9-8039-98990feef53f' AND url = 'https://fa.wikipedia.org/wiki/%D8%AE%D8%B3%DB%8C%D8%B3_(%D9%86%D9%85%D8%A7%DB%8C%D8%B4%D9%86%D8%A7%D9%85%D9%87)');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'fde8a77a-3e9b-4e50-9969-3899e45e7a54', 'https://fa.wikipedia.org/wiki/%DA%A9%D8%A7%D9%84%DB%8C%DA%AF%D9%88%D9%84%D8%A7_(%D9%86%D9%85%D8%A7%DB%8C%D8%B4%D9%86%D8%A7%D9%85%D9%87)', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'fde8a77a-3e9b-4e50-9969-3899e45e7a54')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'fde8a77a-3e9b-4e50-9969-3899e45e7a54' AND url = 'https://fa.wikipedia.org/wiki/%DA%A9%D8%A7%D9%84%DB%8C%DA%AF%D9%88%D9%84%D8%A7_(%D9%86%D9%85%D8%A7%DB%8C%D8%B4%D9%86%D8%A7%D9%85%D9%87)');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '32332bb7-340d-46bd-b3b2-bb695f387c79', 'https://fa.wikipedia.org/wiki/%DA%A9%D8%A7%D9%84%DB%8C%DA%AF%D9%88%D9%84%D8%A7_(%D9%86%D9%85%D8%A7%DB%8C%D8%B4%D9%86%D8%A7%D9%85%D9%87)', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '32332bb7-340d-46bd-b3b2-bb695f387c79')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '32332bb7-340d-46bd-b3b2-bb695f387c79' AND url = 'https://fa.wikipedia.org/wiki/%DA%A9%D8%A7%D9%84%DB%8C%DA%AF%D9%88%D9%84%D8%A7_(%D9%86%D9%85%D8%A7%DB%8C%D8%B4%D9%86%D8%A7%D9%85%D9%87)');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'b6ac69e4-b9c0-4606-8956-75f7b4db482c', 'https://en.wikipedia.org/wiki/William_Tell_(play)', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'b6ac69e4-b9c0-4606-8956-75f7b4db482c')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'b6ac69e4-b9c0-4606-8956-75f7b4db482c' AND url = 'https://en.wikipedia.org/wiki/William_Tell_(play)');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'a90cd9a9-7f5f-4396-90e6-bc3b8688dccb', 'https://fa.wikipedia.org/wiki/%D9%85%DA%A9%D8%A8%D8%AB', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'a90cd9a9-7f5f-4396-90e6-bc3b8688dccb')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'a90cd9a9-7f5f-4396-90e6-bc3b8688dccb' AND url = 'https://fa.wikipedia.org/wiki/%D9%85%DA%A9%D8%A8%D8%AB');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'e0e1ad3f-036b-4586-a17e-47a84ce4b404', 'https://fa.wikipedia.org/wiki/%D9%85%DA%A9%D8%A8%D8%AB', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'e0e1ad3f-036b-4586-a17e-47a84ce4b404')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'e0e1ad3f-036b-4586-a17e-47a84ce4b404' AND url = 'https://fa.wikipedia.org/wiki/%D9%85%DA%A9%D8%A8%D8%AB');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '3da3e959-c4e4-4704-ac2e-101fa26ed539', 'https://fa.wikipedia.org/wiki/%D9%85%DA%A9%D8%A8%D8%AB', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '3da3e959-c4e4-4704-ac2e-101fa26ed539')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '3da3e959-c4e4-4704-ac2e-101fa26ed539' AND url = 'https://fa.wikipedia.org/wiki/%D9%85%DA%A9%D8%A8%D8%AB');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '07118d9d-aadb-46ef-a468-3fc8244cbd8f', 'https://fa.wikipedia.org/wiki/%D9%85%DA%A9%D8%A8%D8%AB', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '07118d9d-aadb-46ef-a468-3fc8244cbd8f')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '07118d9d-aadb-46ef-a468-3fc8244cbd8f' AND url = 'https://fa.wikipedia.org/wiki/%D9%85%DA%A9%D8%A8%D8%AB');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '9c391523-2b37-4d36-ad82-22c6191dd638', 'https://fa.wikipedia.org/wiki/%D9%85%DA%A9%D8%A8%D8%AB', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '9c391523-2b37-4d36-ad82-22c6191dd638')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '9c391523-2b37-4d36-ad82-22c6191dd638' AND url = 'https://fa.wikipedia.org/wiki/%D9%85%DA%A9%D8%A8%D8%AB');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '1246a556-212a-4dd0-b9bc-7b723455ffb7', 'https://fa.wikipedia.org/wiki/%D9%85%DA%A9%D8%A8%D8%AB', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '1246a556-212a-4dd0-b9bc-7b723455ffb7')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '1246a556-212a-4dd0-b9bc-7b723455ffb7' AND url = 'https://fa.wikipedia.org/wiki/%D9%85%DA%A9%D8%A8%D8%AB');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'aa2211c2-13bc-4740-9a1f-adee100f2abc', 'https://fa.wikipedia.org/wiki/%D8%A2%D9%86%D8%AA%D9%88%D9%86%DB%8C%D9%88%D8%B3_%D9%88_%DA%A9%D9%84%D8%A6%D9%88%D9%BE%D8%A7%D8%AA%D8%B1%D8%A7', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'aa2211c2-13bc-4740-9a1f-adee100f2abc')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'aa2211c2-13bc-4740-9a1f-adee100f2abc' AND url = 'https://fa.wikipedia.org/wiki/%D8%A2%D9%86%D8%AA%D9%88%D9%86%DB%8C%D9%88%D8%B3_%D9%88_%DA%A9%D9%84%D8%A6%D9%88%D9%BE%D8%A7%D8%AA%D8%B1%D8%A7');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '70737146-2c9c-4299-a341-8f3ee137f294', 'https://fa.wikipedia.org/wiki/%D8%A2%D9%86%D8%AA%D9%88%D9%86%DB%8C%D9%88%D8%B3_%D9%88_%DA%A9%D9%84%D8%A6%D9%88%D9%BE%D8%A7%D8%AA%D8%B1%D8%A7', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '70737146-2c9c-4299-a341-8f3ee137f294')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '70737146-2c9c-4299-a341-8f3ee137f294' AND url = 'https://fa.wikipedia.org/wiki/%D8%A2%D9%86%D8%AA%D9%88%D9%86%DB%8C%D9%88%D8%B3_%D9%88_%DA%A9%D9%84%D8%A6%D9%88%D9%BE%D8%A7%D8%AA%D8%B1%D8%A7');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'f34bfe94-2167-490c-9340-87738ee42ae6', 'https://fa.wikipedia.org/wiki/%D9%81%DB%8C%D8%B2%DB%8C%DA%A9%D8%AF%D8%A7%D9%86%E2%80%8C%D9%87%D8%A7', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'f34bfe94-2167-490c-9340-87738ee42ae6')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'f34bfe94-2167-490c-9340-87738ee42ae6' AND url = 'https://fa.wikipedia.org/wiki/%D9%81%DB%8C%D8%B2%DB%8C%DA%A9%D8%AF%D8%A7%D9%86%E2%80%8C%D9%87%D8%A7');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '0dca74f2-7e28-4f27-a45c-06d14480f7dc', 'https://fa.wikipedia.org/wiki/%D8%B4%D8%A7%D8%B2%D8%AF%D9%87_%DA%A9%D9%88%DA%86%D9%88%D9%84%D9%88', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '0dca74f2-7e28-4f27-a45c-06d14480f7dc')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '0dca74f2-7e28-4f27-a45c-06d14480f7dc' AND url = 'https://fa.wikipedia.org/wiki/%D8%B4%D8%A7%D8%B2%D8%AF%D9%87_%DA%A9%D9%88%DA%86%D9%88%D9%84%D9%88');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'e2a89ea5-3c11-43a3-8483-a8e036b461b1', 'https://fa.wikipedia.org/wiki/%D9%81%DB%8C%D9%84%D9%88%DA%A9%D8%AA%D8%AA%D8%B3_(%D8%B3%D9%88%D9%81%D9%88%DA%A9%D9%84)', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'e2a89ea5-3c11-43a3-8483-a8e036b461b1')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'e2a89ea5-3c11-43a3-8483-a8e036b461b1' AND url = 'https://fa.wikipedia.org/wiki/%D9%81%DB%8C%D9%84%D9%88%DA%A9%D8%AA%D8%AA%D8%B3_(%D8%B3%D9%88%D9%81%D9%88%DA%A9%D9%84)');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '9810ae49-d972-4704-bb92-beba6435bbce', 'https://fa.wikipedia.org/wiki/%D9%BE%DB%8C%DA%AF%D9%85%D8%A7%D9%84%DB%8C%D9%88%D9%86_(%D9%86%D9%85%D8%A7%DB%8C%D8%B4%D9%86%D8%A7%D9%85%D9%87)', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '9810ae49-d972-4704-bb92-beba6435bbce')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '9810ae49-d972-4704-bb92-beba6435bbce' AND url = 'https://fa.wikipedia.org/wiki/%D9%BE%DB%8C%DA%AF%D9%85%D8%A7%D9%84%DB%8C%D9%88%D9%86_(%D9%86%D9%85%D8%A7%DB%8C%D8%B4%D9%86%D8%A7%D9%85%D9%87)');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '2a9c2862-168e-4410-a2d5-f13c589bf8aa', 'https://en.wikipedia.org/wiki/Hippolytus_(play)', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '2a9c2862-168e-4410-a2d5-f13c589bf8aa')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '2a9c2862-168e-4410-a2d5-f13c589bf8aa' AND url = 'https://en.wikipedia.org/wiki/Hippolytus_(play)');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '32e49c2f-e4ea-41e3-8ced-2b8e4c24b22f', 'https://en.wikipedia.org/wiki/Hippolytus_(play)', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '32e49c2f-e4ea-41e3-8ced-2b8e4c24b22f')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '32e49c2f-e4ea-41e3-8ced-2b8e4c24b22f' AND url = 'https://en.wikipedia.org/wiki/Hippolytus_(play)');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'cddaca1e-bc38-4656-b7a7-de7fd74dd6fd', 'https://en.wikipedia.org/wiki/Alcestis_(play)', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'cddaca1e-bc38-4656-b7a7-de7fd74dd6fd')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'cddaca1e-bc38-4656-b7a7-de7fd74dd6fd' AND url = 'https://en.wikipedia.org/wiki/Alcestis_(play)');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'ea68bd05-d1c7-475f-9a97-741ed192bd8e', 'https://fa.wikipedia.org/wiki/%D8%B1%D8%A7%D9%87%D8%B2%D9%86%D8%A7%D9%86', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'ea68bd05-d1c7-475f-9a97-741ed192bd8e')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'ea68bd05-d1c7-475f-9a97-741ed192bd8e' AND url = 'https://fa.wikipedia.org/wiki/%D8%B1%D8%A7%D9%87%D8%B2%D9%86%D8%A7%D9%86');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '67300013-1561-478e-8ddf-d1d14fad67b8', 'https://en.wikipedia.org/wiki/Fiesco_(play)', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '67300013-1561-478e-8ddf-d1d14fad67b8')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '67300013-1561-478e-8ddf-d1d14fad67b8' AND url = 'https://en.wikipedia.org/wiki/Fiesco_(play)');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '9b467352-0cf6-4c4c-be70-48d6fd3692f3', 'https://fa.wikipedia.org/wiki/%D8%AC%D8%B4%D9%86_%D8%AA%D9%88%D9%84%D8%AF_(%D9%86%D9%85%D8%A7%DB%8C%D8%B4%E2%80%8C%D9%86%D8%A7%D9%85%D9%87)', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '9b467352-0cf6-4c4c-be70-48d6fd3692f3')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '9b467352-0cf6-4c4c-be70-48d6fd3692f3' AND url = 'https://fa.wikipedia.org/wiki/%D8%AC%D8%B4%D9%86_%D8%AA%D9%88%D9%84%D8%AF_(%D9%86%D9%85%D8%A7%DB%8C%D8%B4%E2%80%8C%D9%86%D8%A7%D9%85%D9%87)');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '136ad183-eabd-4f54-85d2-8c1b68895330', 'https://fa.wikipedia.org/wiki/%D8%AC%D8%B4%D9%86_%D8%AA%D9%88%D9%84%D8%AF_(%D9%86%D9%85%D8%A7%DB%8C%D8%B4%E2%80%8C%D9%86%D8%A7%D9%85%D9%87)', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '136ad183-eabd-4f54-85d2-8c1b68895330')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '136ad183-eabd-4f54-85d2-8c1b68895330' AND url = 'https://fa.wikipedia.org/wiki/%D8%AC%D8%B4%D9%86_%D8%AA%D9%88%D9%84%D8%AF_(%D9%86%D9%85%D8%A7%DB%8C%D8%B4%E2%80%8C%D9%86%D8%A7%D9%85%D9%87)');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'dbfff920-9fa8-4acc-828a-f6a62ff00c75', 'https://fa.wikipedia.org/wiki/%D8%A7%D8%AF%DB%8C%D9%BE_%D8%AF%D8%B1_%DA%A9%D9%88%D9%84%D9%88%D9%86%D9%88%D8%B3', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'dbfff920-9fa8-4acc-828a-f6a62ff00c75')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'dbfff920-9fa8-4acc-828a-f6a62ff00c75' AND url = 'https://fa.wikipedia.org/wiki/%D8%A7%D8%AF%DB%8C%D9%BE_%D8%AF%D8%B1_%DA%A9%D9%88%D9%84%D9%88%D9%86%D9%88%D8%B3');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'f7a0dfa7-2242-452c-bb75-bad9bb0f5a90', 'https://fa.wikipedia.org/wiki/%D8%A7%D8%AF%DB%8C%D9%BE_%D8%AF%D8%B1_%DA%A9%D9%88%D9%84%D9%88%D9%86%D9%88%D8%B3', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'f7a0dfa7-2242-452c-bb75-bad9bb0f5a90')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'f7a0dfa7-2242-452c-bb75-bad9bb0f5a90' AND url = 'https://fa.wikipedia.org/wiki/%D8%A7%D8%AF%DB%8C%D9%BE_%D8%AF%D8%B1_%DA%A9%D9%88%D9%84%D9%88%D9%86%D9%88%D8%B3');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'd0eee98f-1a45-43aa-bb6a-55672dc4b52b', 'https://fa.wikipedia.org/wiki/%D8%A2%D9%86%D8%AA%DB%8C%DA%AF%D9%88%D9%86%D9%87_(%D8%B3%D9%88%D9%81%D9%88%DA%A9%D9%84)', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'd0eee98f-1a45-43aa-bb6a-55672dc4b52b')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'd0eee98f-1a45-43aa-bb6a-55672dc4b52b' AND url = 'https://fa.wikipedia.org/wiki/%D8%A2%D9%86%D8%AA%DB%8C%DA%AF%D9%88%D9%86%D9%87_(%D8%B3%D9%88%D9%81%D9%88%DA%A9%D9%84)');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'e7542fca-7486-4d2b-b9a0-f6d39755363d', 'https://fa.wikipedia.org/wiki/%D8%A2%D9%86%D8%AA%DB%8C%DA%AF%D9%88%D9%86%D9%87_(%D8%B3%D9%88%D9%81%D9%88%DA%A9%D9%84)', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'e7542fca-7486-4d2b-b9a0-f6d39755363d')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'e7542fca-7486-4d2b-b9a0-f6d39755363d' AND url = 'https://fa.wikipedia.org/wiki/%D8%A2%D9%86%D8%AA%DB%8C%DA%AF%D9%88%D9%86%D9%87_(%D8%B3%D9%88%D9%81%D9%88%DA%A9%D9%84)');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '60b9d2a8-fbe3-4865-8503-e5c1a2492aaf', 'https://en.wikipedia.org/wiki/The_Marriage_of_Mr._Mississippi_(play)', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '60b9d2a8-fbe3-4865-8503-e5c1a2492aaf')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '60b9d2a8-fbe3-4865-8503-e5c1a2492aaf' AND url = 'https://en.wikipedia.org/wiki/The_Marriage_of_Mr._Mississippi_(play)');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '65f02e70-7605-45c8-b668-bf75ce825243', 'https://fa.wikipedia.org/wiki/%D8%AE%D8%A7%D9%86%D9%87_%D8%B9%D8%B1%D9%88%D8%B3%DA%A9', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '65f02e70-7605-45c8-b668-bf75ce825243')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '65f02e70-7605-45c8-b668-bf75ce825243' AND url = 'https://fa.wikipedia.org/wiki/%D8%AE%D8%A7%D9%86%D9%87_%D8%B9%D8%B1%D9%88%D8%B3%DA%A9');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '731b8e53-79f7-4d14-8a6e-7d52dc708736', 'https://fa.wikipedia.org/wiki/%D8%AE%D8%A7%D9%86%D9%87_%D8%B9%D8%B1%D9%88%D8%B3%DA%A9', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '731b8e53-79f7-4d14-8a6e-7d52dc708736')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '731b8e53-79f7-4d14-8a6e-7d52dc708736' AND url = 'https://fa.wikipedia.org/wiki/%D8%AE%D8%A7%D9%86%D9%87_%D8%B9%D8%B1%D9%88%D8%B3%DA%A9');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'f9a41e32-dbf9-402f-be52-4e231d5c994a', 'https://fa.wikipedia.org/wiki/%D8%AE%D8%A7%D9%86%D9%87_%D8%B9%D8%B1%D9%88%D8%B3%DA%A9', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'f9a41e32-dbf9-402f-be52-4e231d5c994a')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'f9a41e32-dbf9-402f-be52-4e231d5c994a' AND url = 'https://fa.wikipedia.org/wiki/%D8%AE%D8%A7%D9%86%D9%87_%D8%B9%D8%B1%D9%88%D8%B3%DA%A9');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'b4b1c32c-b9fe-4831-a187-6baf54631de2', 'https://fa.wikipedia.org/wiki/%D8%AE%D8%A7%D9%86%D9%87_%D8%B9%D8%B1%D9%88%D8%B3%DA%A9', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'b4b1c32c-b9fe-4831-a187-6baf54631de2')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'b4b1c32c-b9fe-4831-a187-6baf54631de2' AND url = 'https://fa.wikipedia.org/wiki/%D8%AE%D8%A7%D9%86%D9%87_%D8%B9%D8%B1%D9%88%D8%B3%DA%A9');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'b25120ba-809d-4682-b407-06682bc64324', 'https://en.wikipedia.org/wiki/The_Vortex', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'b25120ba-809d-4682-b407-06682bc64324')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'b25120ba-809d-4682-b407-06682bc64324' AND url = 'https://en.wikipedia.org/wiki/The_Vortex');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '42b1cdb0-8198-4bcf-8e5f-a40a5815a33f', 'https://fa.wikipedia.org/wiki/%D8%A7%D8%B4%D8%A8%D8%A7%D8%AD_(%D9%86%D9%85%D8%A7%DB%8C%D8%B4%D9%86%D8%A7%D9%85%D9%87)', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '42b1cdb0-8198-4bcf-8e5f-a40a5815a33f')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '42b1cdb0-8198-4bcf-8e5f-a40a5815a33f' AND url = 'https://fa.wikipedia.org/wiki/%D8%A7%D8%B4%D8%A8%D8%A7%D8%AD_(%D9%86%D9%85%D8%A7%DB%8C%D8%B4%D9%86%D8%A7%D9%85%D9%87)');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '85315f5c-351a-450d-a222-f13a6a21b9b9', 'https://fa.wikipedia.org/wiki/%D8%A7%D8%B4%D8%A8%D8%A7%D8%AD_(%D9%86%D9%85%D8%A7%DB%8C%D8%B4%D9%86%D8%A7%D9%85%D9%87)', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '85315f5c-351a-450d-a222-f13a6a21b9b9')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '85315f5c-351a-450d-a222-f13a6a21b9b9' AND url = 'https://fa.wikipedia.org/wiki/%D8%A7%D8%B4%D8%A8%D8%A7%D8%AD_(%D9%86%D9%85%D8%A7%DB%8C%D8%B4%D9%86%D8%A7%D9%85%D9%87)');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '7449b57f-e147-4eee-9909-5a1c59d7ecdf', 'https://fa.wikipedia.org/wiki/%D8%A7%D8%B4%D8%A8%D8%A7%D8%AD_(%D9%86%D9%85%D8%A7%DB%8C%D8%B4%D9%86%D8%A7%D9%85%D9%87)', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '7449b57f-e147-4eee-9909-5a1c59d7ecdf')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '7449b57f-e147-4eee-9909-5a1c59d7ecdf' AND url = 'https://fa.wikipedia.org/wiki/%D8%A7%D8%B4%D8%A8%D8%A7%D8%AD_(%D9%86%D9%85%D8%A7%DB%8C%D8%B4%D9%86%D8%A7%D9%85%D9%87)');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '5be4d54e-8dfc-455e-8a6b-75b5a55815f4', 'https://fa.wikipedia.org/wiki/%D8%A7%D8%B4%D8%A8%D8%A7%D8%AD_(%D9%86%D9%85%D8%A7%DB%8C%D8%B4%D9%86%D8%A7%D9%85%D9%87)', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '5be4d54e-8dfc-455e-8a6b-75b5a55815f4')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '5be4d54e-8dfc-455e-8a6b-75b5a55815f4' AND url = 'https://fa.wikipedia.org/wiki/%D8%A7%D8%B4%D8%A8%D8%A7%D8%AD_(%D9%86%D9%85%D8%A7%DB%8C%D8%B4%D9%86%D8%A7%D9%85%D9%87)');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '2f29eefc-c758-4c5e-9564-9722102d496b', 'https://fa.wikipedia.org/wiki/%D8%B1%D9%85%D9%88%D9%84%D9%88%D8%B3_%DA%A9%D8%A8%DB%8C%D8%B1', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '2f29eefc-c758-4c5e-9564-9722102d496b')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '2f29eefc-c758-4c5e-9564-9722102d496b' AND url = 'https://fa.wikipedia.org/wiki/%D8%B1%D9%85%D9%88%D9%84%D9%88%D8%B3_%DA%A9%D8%A8%DB%8C%D8%B1');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '66538e84-e6a9-4c8d-b5c8-537e2412cb31', 'https://en.wikipedia.org/wiki/Translations_(play)', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '66538e84-e6a9-4c8d-b5c8-537e2412cb31')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '66538e84-e6a9-4c8d-b5c8-537e2412cb31' AND url = 'https://en.wikipedia.org/wiki/Translations_(play)');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'b0caebbf-a93f-40bd-ae1f-875492cea3bf', 'https://fa.wikipedia.org/wiki/%D9%87%D9%86%D8%B1%DB%8C_%D8%B4%D8%B4%D9%85%3A_%D9%82%D8%B3%D9%85%D8%AA_%D8%A7%D9%88%D9%84', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'b0caebbf-a93f-40bd-ae1f-875492cea3bf')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'b0caebbf-a93f-40bd-ae1f-875492cea3bf' AND url = 'https://fa.wikipedia.org/wiki/%D9%87%D9%86%D8%B1%DB%8C_%D8%B4%D8%B4%D9%85%3A_%D9%82%D8%B3%D9%85%D8%AA_%D8%A7%D9%88%D9%84');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '9209fbed-d8da-45e2-b3f9-e7da15421c1d', 'https://fa.wikipedia.org/wiki/%D8%B2%D9%86%D8%AF%DA%AF%DB%8C_%D9%88_%D9%85%D8%B1%DA%AF_%DA%A9%DB%8C%D9%86%DA%AF_%D8%AC%D8%A7%D9%86', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '9209fbed-d8da-45e2-b3f9-e7da15421c1d')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '9209fbed-d8da-45e2-b3f9-e7da15421c1d' AND url = 'https://fa.wikipedia.org/wiki/%D8%B2%D9%86%D8%AF%DA%AF%DB%8C_%D9%88_%D9%85%D8%B1%DA%AF_%DA%A9%DB%8C%D9%86%DA%AF_%D8%AC%D8%A7%D9%86');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '53d78c15-4ad0-46e0-a8ea-aaffa13721bb', 'https://fa.wikipedia.org/wiki/%D8%B2%D9%86%D8%AF%DA%AF%DB%8C_%D9%88_%D9%85%D8%B1%DA%AF_%DA%A9%DB%8C%D9%86%DA%AF_%D8%AC%D8%A7%D9%86', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '53d78c15-4ad0-46e0-a8ea-aaffa13721bb')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '53d78c15-4ad0-46e0-a8ea-aaffa13721bb' AND url = 'https://fa.wikipedia.org/wiki/%D8%B2%D9%86%D8%AF%DA%AF%DB%8C_%D9%88_%D9%85%D8%B1%DA%AF_%DA%A9%DB%8C%D9%86%DA%AF_%D8%AC%D8%A7%D9%86');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'f71be22f-1f89-4b2d-a628-dba32a4d3469', 'https://fa.wikipedia.org/wiki/%DB%8C%D8%B1%D9%85%D8%A7', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'f71be22f-1f89-4b2d-a628-dba32a4d3469')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'f71be22f-1f89-4b2d-a628-dba32a4d3469' AND url = 'https://fa.wikipedia.org/wiki/%DB%8C%D8%B1%D9%85%D8%A7');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'ba8e5fd0-ce2b-4471-b8f2-9947a2d8442b', 'https://fa.wikipedia.org/wiki/%DB%8C%D8%B1%D9%85%D8%A7', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'ba8e5fd0-ce2b-4471-b8f2-9947a2d8442b')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'ba8e5fd0-ce2b-4471-b8f2-9947a2d8442b' AND url = 'https://fa.wikipedia.org/wiki/%DB%8C%D8%B1%D9%85%D8%A7');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'fdcb907c-42fc-490e-ae91-3f77ec6723cb', 'https://fa.wikipedia.org/wiki/%DB%8C%D8%B1%D9%85%D8%A7', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'fdcb907c-42fc-490e-ae91-3f77ec6723cb')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'fdcb907c-42fc-490e-ae91-3f77ec6723cb' AND url = 'https://fa.wikipedia.org/wiki/%DB%8C%D8%B1%D9%85%D8%A7');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '722cb6f8-89e7-4e6d-a53e-11618af47802', 'https://fa.wikipedia.org/wiki/%DB%8C%D8%B1%D9%85%D8%A7', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '722cb6f8-89e7-4e6d-a53e-11618af47802')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '722cb6f8-89e7-4e6d-a53e-11618af47802' AND url = 'https://fa.wikipedia.org/wiki/%DB%8C%D8%B1%D9%85%D8%A7');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'cd754fe4-83f8-40b4-a5e6-859769562726', 'https://en.wikipedia.org/wiki/The_Lieutenant_of_Inishmore', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'cd754fe4-83f8-40b4-a5e6-859769562726')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'cd754fe4-83f8-40b4-a5e6-859769562726' AND url = 'https://en.wikipedia.org/wiki/The_Lieutenant_of_Inishmore');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'dcb4dd13-96c8-4440-94d7-8520db529d28', 'https://fa.wikipedia.org/wiki/%D8%B2%D9%86%D8%AF%DA%AF%DB%8C_%DA%AF%D8%A7%D9%84%DB%8C%D9%84%D9%87', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'dcb4dd13-96c8-4440-94d7-8520db529d28')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'dcb4dd13-96c8-4440-94d7-8520db529d28' AND url = 'https://fa.wikipedia.org/wiki/%D8%B2%D9%86%D8%AF%DA%AF%DB%8C_%DA%AF%D8%A7%D9%84%DB%8C%D9%84%D9%87');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'c528812c-0459-476b-a0e6-595cbd611ed6', 'https://en.wikipedia.org/wiki/This_Happy_Breed', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'c528812c-0459-476b-a0e6-595cbd611ed6')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'c528812c-0459-476b-a0e6-595cbd611ed6' AND url = 'https://en.wikipedia.org/wiki/This_Happy_Breed');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'dba48810-c20a-4ac8-93e0-292ed484998f', 'https://en.wikipedia.org/wiki/The_Lonesome_West', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'dba48810-c20a-4ac8-93e0-292ed484998f')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'dba48810-c20a-4ac8-93e0-292ed484998f' AND url = 'https://en.wikipedia.org/wiki/The_Lonesome_West');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '6771f8ca-8ff3-49cc-85d0-1ff669303330', 'https://en.wikipedia.org/wiki/The_Lonesome_West', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '6771f8ca-8ff3-49cc-85d0-1ff669303330')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '6771f8ca-8ff3-49cc-85d0-1ff669303330' AND url = 'https://en.wikipedia.org/wiki/The_Lonesome_West');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'b7a14f3f-9626-4d84-b64e-1743ef07cb02', 'https://en.wikipedia.org/wiki/Broken_Glass_(play)', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'b7a14f3f-9626-4d84-b64e-1743ef07cb02')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'b7a14f3f-9626-4d84-b64e-1743ef07cb02' AND url = 'https://en.wikipedia.org/wiki/Broken_Glass_(play)');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'f1c0a969-d349-4944-bd7f-1cda1a096c2f', 'https://fa.wikipedia.org/wiki/%D8%B9%D8%B2%D8%A7_%D8%A8%D8%B1%D8%A7%D8%B2%D9%86%D8%AF%D9%87%E2%80%8C%DB%8C_%D8%A7%D9%84%DA%A9%D8%AA%D8%B1%D8%A7%D8%B3%D8%AA', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'f1c0a969-d349-4944-bd7f-1cda1a096c2f')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'f1c0a969-d349-4944-bd7f-1cda1a096c2f' AND url = 'https://fa.wikipedia.org/wiki/%D8%B9%D8%B2%D8%A7_%D8%A8%D8%B1%D8%A7%D8%B2%D9%86%D8%AF%D9%87%E2%80%8C%DB%8C_%D8%A7%D9%84%DA%A9%D8%AA%D8%B1%D8%A7%D8%B3%D8%AA');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '434b9860-eda9-43b4-96b6-f615347f9fc4', 'https://en.wikipedia.org/wiki/Living_Quarters', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '434b9860-eda9-43b4-96b6-f615347f9fc4')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '434b9860-eda9-43b4-96b6-f615347f9fc4' AND url = 'https://en.wikipedia.org/wiki/Living_Quarters');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '2cff06cf-4a47-4716-b397-b2c5dc6a974f', 'https://fa.wikipedia.org/wiki/%D9%88%D9%84%D9%BE%D9%86', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '2cff06cf-4a47-4716-b397-b2c5dc6a974f')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '2cff06cf-4a47-4716-b397-b2c5dc6a974f' AND url = 'https://fa.wikipedia.org/wiki/%D9%88%D9%84%D9%BE%D9%86');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '2c7660c7-a442-4dcf-91e2-3c381c0e5248', 'https://en.wikipedia.org/wiki/The_Father_(Strindberg_play)', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '2c7660c7-a442-4dcf-91e2-3c381c0e5248')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '2c7660c7-a442-4dcf-91e2-3c381c0e5248' AND url = 'https://en.wikipedia.org/wiki/The_Father_(Strindberg_play)');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '233efad4-6a11-4585-accf-30d81de39911', 'https://en.wikipedia.org/wiki/A_Dream_Play', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '233efad4-6a11-4585-accf-30d81de39911')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '233efad4-6a11-4585-accf-30d81de39911' AND url = 'https://en.wikipedia.org/wiki/A_Dream_Play');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '6634fcdc-0e1f-4e58-8801-02fe4aae2743', 'https://fa.wikipedia.org/wiki/%D8%AD%D8%A7%D8%AF%D8%AB%D9%87_%D8%AF%D8%B1_%D9%88%DB%8C%D8%B4%DB%8C', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '6634fcdc-0e1f-4e58-8801-02fe4aae2743')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '6634fcdc-0e1f-4e58-8801-02fe4aae2743' AND url = 'https://fa.wikipedia.org/wiki/%D8%AD%D8%A7%D8%AF%D8%AB%D9%87_%D8%AF%D8%B1_%D9%88%DB%8C%D8%B4%DB%8C');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'ccc5bce7-010b-4067-80ac-5d39d442b48d', 'https://fa.wikipedia.org/wiki/%D8%AD%D8%A7%D8%AF%D8%AB%D9%87_%D8%AF%D8%B1_%D9%88%DB%8C%D8%B4%DB%8C', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'ccc5bce7-010b-4067-80ac-5d39d442b48d')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'ccc5bce7-010b-4067-80ac-5d39d442b48d' AND url = 'https://fa.wikipedia.org/wiki/%D8%AD%D8%A7%D8%AF%D8%AB%D9%87_%D8%AF%D8%B1_%D9%88%DB%8C%D8%B4%DB%8C');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '588beee5-2d10-4754-b8c6-d21ca6f385df', 'https://en.wikipedia.org/wiki/Dancing_at_Lughnasa', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '588beee5-2d10-4754-b8c6-d21ca6f385df')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '588beee5-2d10-4754-b8c6-d21ca6f385df' AND url = 'https://en.wikipedia.org/wiki/Dancing_at_Lughnasa');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '0ea5f96c-3934-40ec-a343-f7a57cee8cf1', 'https://en.wikipedia.org/wiki/Oedipus_(Seneca)', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '0ea5f96c-3934-40ec-a343-f7a57cee8cf1')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '0ea5f96c-3934-40ec-a343-f7a57cee8cf1' AND url = 'https://en.wikipedia.org/wiki/Oedipus_(Seneca)');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '8f9b61c4-ce54-4299-b9bc-aa00523f5256', 'https://fa.wikipedia.org/wiki/%D9%BE%D8%B1%D9%86%D8%AF%D9%87_%D8%A2%D8%A8%DB%8C_(%D9%86%D9%85%D8%A7%DB%8C%D8%B4%D9%86%D8%A7%D9%85%D9%87)', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '8f9b61c4-ce54-4299-b9bc-aa00523f5256')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '8f9b61c4-ce54-4299-b9bc-aa00523f5256' AND url = 'https://fa.wikipedia.org/wiki/%D9%BE%D8%B1%D9%86%D8%AF%D9%87_%D8%A2%D8%A8%DB%8C_(%D9%86%D9%85%D8%A7%DB%8C%D8%B4%D9%86%D8%A7%D9%85%D9%87)');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'a64c6809-cefe-4ed8-85dc-6a43dd282b7a', 'https://en.wikipedia.org/wiki/Ivan_Vasilievich_(play)', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'a64c6809-cefe-4ed8-85dc-6a43dd282b7a')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'a64c6809-cefe-4ed8-85dc-6a43dd282b7a' AND url = 'https://en.wikipedia.org/wiki/Ivan_Vasilievich_(play)');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '3d9dbf0e-1451-4371-96f2-3297fbd86c5f', 'https://en.wikipedia.org/wiki/Easy_Virtue_(play)', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '3d9dbf0e-1451-4371-96f2-3297fbd86c5f')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '3d9dbf0e-1451-4371-96f2-3297fbd86c5f' AND url = 'https://en.wikipedia.org/wiki/Easy_Virtue_(play)');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '340f6aa8-3da8-404b-a46a-e582e17d539e', 'https://en.wikipedia.org/wiki/Hay_Fever_(play)', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '340f6aa8-3da8-404b-a46a-e582e17d539e')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '340f6aa8-3da8-404b-a46a-e582e17d539e' AND url = 'https://en.wikipedia.org/wiki/Hay_Fever_(play)');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'bfc36bd5-37e8-47b8-8b16-559d9094413a', 'https://en.wikipedia.org/wiki/The_Freedom_of_the_City', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'bfc36bd5-37e8-47b8-8b16-559d9094413a')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'bfc36bd5-37e8-47b8-8b16-559d9094413a' AND url = 'https://en.wikipedia.org/wiki/The_Freedom_of_the_City');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '1e5dffa7-02ff-4cee-9ab2-955b28f1d604', 'https://en.wikipedia.org/wiki/Present_Laughter', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '1e5dffa7-02ff-4cee-9ab2-955b28f1d604')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '1e5dffa7-02ff-4cee-9ab2-955b28f1d604' AND url = 'https://en.wikipedia.org/wiki/Present_Laughter');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '9d4da449-62a4-4c25-8d46-e471ea69003c', 'https://en.wikipedia.org/wiki/Philadelphia%2C_Here_I_Come!', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '9d4da449-62a4-4c25-8d46-e471ea69003c')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '9d4da449-62a4-4c25-8d46-e471ea69003c' AND url = 'https://en.wikipedia.org/wiki/Philadelphia%2C_Here_I_Come!');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'e4370343-1c9b-4b39-8729-91b7f3130c76', 'https://en.wikipedia.org/wiki/After_the_Dance_(play)', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'e4370343-1c9b-4b39-8729-91b7f3130c76')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'e4370343-1c9b-4b39-8729-91b7f3130c76' AND url = 'https://en.wikipedia.org/wiki/After_the_Dance_(play)');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '24cb5040-7097-4dca-9b1e-7eaf1d912290', 'https://en.wikipedia.org/wiki/Blithe_Spirit_(play)', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '24cb5040-7097-4dca-9b1e-7eaf1d912290')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '24cb5040-7097-4dca-9b1e-7eaf1d912290' AND url = 'https://en.wikipedia.org/wiki/Blithe_Spirit_(play)');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '97d7305e-1683-4fbf-8349-114bb73d2a42', 'https://en.wikipedia.org/wiki/Relative_Values_(play)', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '97d7305e-1683-4fbf-8349-114bb73d2a42')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '97d7305e-1683-4fbf-8349-114bb73d2a42' AND url = 'https://en.wikipedia.org/wiki/Relative_Values_(play)');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '3ba33573-245b-4a9b-b902-f3eeaff1f283', 'https://en.wikipedia.org/wiki/The_Winslow_Boy', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '3ba33573-245b-4a9b-b902-f3eeaff1f283')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '3ba33573-245b-4a9b-b902-f3eeaff1f283' AND url = 'https://en.wikipedia.org/wiki/The_Winslow_Boy');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '8652c864-1f2a-4f19-a491-dade3a867073', 'https://en.wikipedia.org/wiki/Private_Lives', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '8652c864-1f2a-4f19-a491-dade3a867073')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '8652c864-1f2a-4f19-a491-dade3a867073' AND url = 'https://en.wikipedia.org/wiki/Private_Lives');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'dc9a3682-8127-407c-918d-ca3e6a6ba033', 'https://fa.wikipedia.org/wiki/%D8%A8%D9%88%D8%AA%D9%87_%D8%A2%D8%B2%D9%85%D8%A7%DB%8C%D8%B4_(%D9%86%D9%85%D8%A7%DB%8C%D8%B4%D9%86%D8%A7%D9%85%D9%87)', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'dc9a3682-8127-407c-918d-ca3e6a6ba033')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'dc9a3682-8127-407c-918d-ca3e6a6ba033' AND url = 'https://fa.wikipedia.org/wiki/%D8%A8%D9%88%D8%AA%D9%87_%D8%A2%D8%B2%D9%85%D8%A7%DB%8C%D8%B4_(%D9%86%D9%85%D8%A7%DB%8C%D8%B4%D9%86%D8%A7%D9%85%D9%87)');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'a6e3371c-40b3-4f15-ab14-afc92d995237', 'https://fa.wikipedia.org/wiki/%D8%A8%D9%88%D8%AA%D9%87_%D8%A2%D8%B2%D9%85%D8%A7%DB%8C%D8%B4_(%D9%86%D9%85%D8%A7%DB%8C%D8%B4%D9%86%D8%A7%D9%85%D9%87)', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'a6e3371c-40b3-4f15-ab14-afc92d995237')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'a6e3371c-40b3-4f15-ab14-afc92d995237' AND url = 'https://fa.wikipedia.org/wiki/%D8%A8%D9%88%D8%AA%D9%87_%D8%A2%D8%B2%D9%85%D8%A7%DB%8C%D8%B4_(%D9%86%D9%85%D8%A7%DB%8C%D8%B4%D9%86%D8%A7%D9%85%D9%87)');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'f2a763fa-f471-45d3-b9e4-0686512e51ea', 'https://fa.wikipedia.org/wiki/%D8%A8%D9%88%D8%AA%D9%87_%D8%A2%D8%B2%D9%85%D8%A7%DB%8C%D8%B4_(%D9%86%D9%85%D8%A7%DB%8C%D8%B4%D9%86%D8%A7%D9%85%D9%87)', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'f2a763fa-f471-45d3-b9e4-0686512e51ea')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'f2a763fa-f471-45d3-b9e4-0686512e51ea' AND url = 'https://fa.wikipedia.org/wiki/%D8%A8%D9%88%D8%AA%D9%87_%D8%A2%D8%B2%D9%85%D8%A7%DB%8C%D8%B4_(%D9%86%D9%85%D8%A7%DB%8C%D8%B4%D9%86%D8%A7%D9%85%D9%87)');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'fdb27a41-eae0-41d8-8c38-823ba85cceb9', 'https://en.wikipedia.org/wiki/Variations_on_the_Death_of_Trotsky', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'fdb27a41-eae0-41d8-8c38-823ba85cceb9')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'fdb27a41-eae0-41d8-8c38-823ba85cceb9' AND url = 'https://en.wikipedia.org/wiki/Variations_on_the_Death_of_Trotsky');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'e7c4bf31-f2bb-4b0b-ab99-8245e8246c6a', 'https://fa.wikipedia.org/wiki/%D9%85%D8%B1%DB%8C%D8%AF_%D8%B4%DB%8C%D8%B7%D8%A7%D9%86_(%D9%86%D9%85%D8%A7%DB%8C%D8%B4%D9%86%D8%A7%D9%85%D9%87)', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'e7c4bf31-f2bb-4b0b-ab99-8245e8246c6a')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'e7c4bf31-f2bb-4b0b-ab99-8245e8246c6a' AND url = 'https://fa.wikipedia.org/wiki/%D9%85%D8%B1%DB%8C%D8%AF_%D8%B4%DB%8C%D8%B7%D8%A7%D9%86_(%D9%86%D9%85%D8%A7%DB%8C%D8%B4%D9%86%D8%A7%D9%85%D9%87)');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '275b40b2-874a-4335-b11f-04d5e7834d4a', 'https://en.wikipedia.org/wiki/Schweik_in_the_Second_World_War', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '275b40b2-874a-4335-b11f-04d5e7834d4a')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '275b40b2-874a-4335-b11f-04d5e7834d4a' AND url = 'https://en.wikipedia.org/wiki/Schweik_in_the_Second_World_War');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'a6996124-4234-4920-93d4-4c86e8fd0aa0', 'https://fa.wikipedia.org/wiki/%D8%AA%D9%81%D9%86%DA%AF%E2%80%8C%D9%87%D8%A7%DB%8C_%D9%86%D9%86%D9%87_%DA%A9%D8%A7%D8%B1%D8%A7%D8%B1', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'a6996124-4234-4920-93d4-4c86e8fd0aa0')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'a6996124-4234-4920-93d4-4c86e8fd0aa0' AND url = 'https://fa.wikipedia.org/wiki/%D8%AA%D9%81%D9%86%DA%AF%E2%80%8C%D9%87%D8%A7%DB%8C_%D9%86%D9%86%D9%87_%DA%A9%D8%A7%D8%B1%D8%A7%D8%B1');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '4ad173b8-e602-4a50-bcb8-08679ca85149', 'https://fa.wikipedia.org/wiki/%DA%86%D9%87%D8%B1%D9%87%E2%80%8C%D9%87%D8%A7%DB%8C_%D8%B3%DB%8C%D9%85%D9%88%D9%86_%D9%85%D8%A7%D8%B4%D8%A7%D8%B1', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '4ad173b8-e602-4a50-bcb8-08679ca85149')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '4ad173b8-e602-4a50-bcb8-08679ca85149' AND url = 'https://fa.wikipedia.org/wiki/%DA%86%D9%87%D8%B1%D9%87%E2%80%8C%D9%87%D8%A7%DB%8C_%D8%B3%DB%8C%D9%85%D9%88%D9%86_%D9%85%D8%A7%D8%B4%D8%A7%D8%B1');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'd030a17b-40b9-4e90-a2a6-f695415221e0', 'https://fa.wikipedia.org/wiki/%DA%86%D9%87%D8%B1%D9%87%E2%80%8C%D9%87%D8%A7%DB%8C_%D8%B3%DB%8C%D9%85%D9%88%D9%86_%D9%85%D8%A7%D8%B4%D8%A7%D8%B1', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'd030a17b-40b9-4e90-a2a6-f695415221e0')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'd030a17b-40b9-4e90-a2a6-f695415221e0' AND url = 'https://fa.wikipedia.org/wiki/%DA%86%D9%87%D8%B1%D9%87%E2%80%8C%D9%87%D8%A7%DB%8C_%D8%B3%DB%8C%D9%85%D9%88%D9%86_%D9%85%D8%A7%D8%B4%D8%A7%D8%B1');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'a71d0893-9241-4dde-b600-349e76f8c417', 'https://fa.wikipedia.org/wiki/%D8%AF%D8%B1_%D8%AC%D9%86%DA%AF%D9%84_%D8%B4%D9%87%D8%B1', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'a71d0893-9241-4dde-b600-349e76f8c417')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'a71d0893-9241-4dde-b600-349e76f8c417' AND url = 'https://fa.wikipedia.org/wiki/%D8%AF%D8%B1_%D8%AC%D9%86%DA%AF%D9%84_%D8%B4%D9%87%D8%B1');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'a5623263-454f-4185-aec4-6618c884e1f2', 'https://fa.wikipedia.org/wiki/%D8%A2%D9%88%D8%A7%DB%8C_%D8%B7%D8%A8%D9%84_%D8%AF%D8%B1_%D8%B4%D8%A8', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'a5623263-454f-4185-aec4-6618c884e1f2')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'a5623263-454f-4185-aec4-6618c884e1f2' AND url = 'https://fa.wikipedia.org/wiki/%D8%A2%D9%88%D8%A7%DB%8C_%D8%B7%D8%A8%D9%84_%D8%AF%D8%B1_%D8%B4%D8%A8');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'ed0647cf-1260-4519-a616-eb21487559b7', 'https://fa.wikipedia.org/wiki/%D8%AF%D8%B1_%D8%A7%D9%86%D8%AA%D8%B8%D8%A7%D8%B1_%DA%AF%D9%88%D8%AF%D9%88', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'ed0647cf-1260-4519-a616-eb21487559b7')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'ed0647cf-1260-4519-a616-eb21487559b7' AND url = 'https://fa.wikipedia.org/wiki/%D8%AF%D8%B1_%D8%A7%D9%86%D8%AA%D8%B8%D8%A7%D8%B1_%DA%AF%D9%88%D8%AF%D9%88');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '03441278-6420-4136-a840-cfcefd79a928', 'https://fa.wikipedia.org/wiki/%D8%AF%D8%B1_%D8%A7%D9%86%D8%AA%D8%B8%D8%A7%D8%B1_%DA%AF%D9%88%D8%AF%D9%88', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '03441278-6420-4136-a840-cfcefd79a928')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '03441278-6420-4136-a840-cfcefd79a928' AND url = 'https://fa.wikipedia.org/wiki/%D8%AF%D8%B1_%D8%A7%D9%86%D8%AA%D8%B8%D8%A7%D8%B1_%DA%AF%D9%88%D8%AF%D9%88');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'b16f48f0-4315-474f-aa09-0c739e995b6e', 'https://fa.wikipedia.org/wiki/%D8%AF%D8%B1_%D8%A7%D9%86%D8%AA%D8%B8%D8%A7%D8%B1_%DA%AF%D9%88%D8%AF%D9%88', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'b16f48f0-4315-474f-aa09-0c739e995b6e')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'b16f48f0-4315-474f-aa09-0c739e995b6e' AND url = 'https://fa.wikipedia.org/wiki/%D8%AF%D8%B1_%D8%A7%D9%86%D8%AA%D8%B8%D8%A7%D8%B1_%DA%AF%D9%88%D8%AF%D9%88');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '691b84a9-03c5-4670-9040-fe8cae371fc3', 'https://fa.wikipedia.org/wiki/%D8%AF%D8%B1_%D8%A7%D9%86%D8%AA%D8%B8%D8%A7%D8%B1_%DA%AF%D9%88%D8%AF%D9%88', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '691b84a9-03c5-4670-9040-fe8cae371fc3')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '691b84a9-03c5-4670-9040-fe8cae371fc3' AND url = 'https://fa.wikipedia.org/wiki/%D8%AF%D8%B1_%D8%A7%D9%86%D8%AA%D8%B8%D8%A7%D8%B1_%DA%AF%D9%88%D8%AF%D9%88');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'cb83c100-a3af-4698-980f-2a48a75d5399', 'https://en.wikipedia.org/wiki/The_Investigation_(play)', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'cb83c100-a3af-4698-980f-2a48a75d5399')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'cb83c100-a3af-4698-980f-2a48a75d5399' AND url = 'https://en.wikipedia.org/wiki/The_Investigation_(play)');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'c3bb395f-b32a-486c-be08-82cd9bd55c80', 'https://fa.wikipedia.org/wiki/%D8%A8%D9%88%D9%81%D8%A7%D9%84%D9%88%DB%8C_%D8%A2%D9%85%D8%B1%DB%8C%DA%A9%D8%A7%DB%8C%DB%8C_(%D9%86%D9%85%D8%A7%DB%8C%D8%B4%D9%86%D8%A7%D9%85%D9%87)', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'c3bb395f-b32a-486c-be08-82cd9bd55c80')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'c3bb395f-b32a-486c-be08-82cd9bd55c80' AND url = 'https://fa.wikipedia.org/wiki/%D8%A8%D9%88%D9%81%D8%A7%D9%84%D9%88%DB%8C_%D8%A2%D9%85%D8%B1%DB%8C%DA%A9%D8%A7%DB%8C%DB%8C_(%D9%86%D9%85%D8%A7%DB%8C%D8%B4%D9%86%D8%A7%D9%85%D9%87)');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '8950a0cf-51a2-40fd-a53f-2d2dfec20db0', 'https://en.wikipedia.org/wiki/California_Suite', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '8950a0cf-51a2-40fd-a53f-2d2dfec20db0')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '8950a0cf-51a2-40fd-a53f-2d2dfec20db0' AND url = 'https://en.wikipedia.org/wiki/California_Suite');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '5a53ae26-6ff7-4ad1-9ab4-8cd2b90285ba', 'https://en.wikipedia.org/wiki/Travesties', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '5a53ae26-6ff7-4ad1-9ab4-8cd2b90285ba')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '5a53ae26-6ff7-4ad1-9ab4-8cd2b90285ba' AND url = 'https://en.wikipedia.org/wiki/Travesties');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '47bb34d0-ef89-463e-b9b1-704c359b1fc1', 'https://fa.wikipedia.org/wiki/%DA%86%D9%87_%DA%A9%D8%B3%DB%8C_%D8%A7%D8%B2_%D9%88%DB%8C%D8%B1%D8%AC%DB%8C%D9%86%DB%8C%D8%A7_%D9%88%D9%88%D9%84%D9%81_%D9%85%DB%8C%E2%80%8C%D8%AA%D8%B1%D8%B3%D8%AF%D8%9F', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '47bb34d0-ef89-463e-b9b1-704c359b1fc1')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '47bb34d0-ef89-463e-b9b1-704c359b1fc1' AND url = 'https://fa.wikipedia.org/wiki/%DA%86%D9%87_%DA%A9%D8%B3%DB%8C_%D8%A7%D8%B2_%D9%88%DB%8C%D8%B1%D8%AC%DB%8C%D9%86%DB%8C%D8%A7_%D9%88%D9%88%D9%84%D9%81_%D9%85%DB%8C%E2%80%8C%D8%AA%D8%B1%D8%B3%D8%AF%D8%9F');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'f559e492-8c67-4768-9a3c-51de328872ff', 'https://fa.wikipedia.org/wiki/%D8%A7%D8%B1%D8%A8%D8%A7%D8%A8_%D9%BE%D9%88%D9%86%D8%AA%DB%8C%D9%84%D8%A7_%D9%88_%D9%86%D9%88%DA%A9%D8%B1%D8%B4_%D9%85%D8%A7%D8%AA%DB%8C', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'f559e492-8c67-4768-9a3c-51de328872ff')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'f559e492-8c67-4768-9a3c-51de328872ff' AND url = 'https://fa.wikipedia.org/wiki/%D8%A7%D8%B1%D8%A8%D8%A7%D8%A8_%D9%BE%D9%88%D9%86%D8%AA%DB%8C%D9%84%D8%A7_%D9%88_%D9%86%D9%88%DA%A9%D8%B1%D8%B4_%D9%85%D8%A7%D8%AA%DB%8C');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '9529fd1f-8880-4d48-bd78-26f7d01193e1', 'https://fa.wikipedia.org/wiki/%D8%AD%DA%A9%D8%A7%DB%8C%D8%AA_%D8%B2%D9%85%D8%B3%D8%AA%D8%A7%D9%86', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '9529fd1f-8880-4d48-bd78-26f7d01193e1')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '9529fd1f-8880-4d48-bd78-26f7d01193e1' AND url = 'https://fa.wikipedia.org/wiki/%D8%AD%DA%A9%D8%A7%DB%8C%D8%AA_%D8%B2%D9%85%D8%B3%D8%AA%D8%A7%D9%86');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'da44d5ec-2e85-407a-80ed-937be57efad2', 'https://fa.wikipedia.org/wiki/%D8%AD%DA%A9%D8%A7%DB%8C%D8%AA_%D8%B2%D9%85%D8%B3%D8%AA%D8%A7%D9%86', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'da44d5ec-2e85-407a-80ed-937be57efad2')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'da44d5ec-2e85-407a-80ed-937be57efad2' AND url = 'https://fa.wikipedia.org/wiki/%D8%AD%DA%A9%D8%A7%DB%8C%D8%AA_%D8%B2%D9%85%D8%B3%D8%AA%D8%A7%D9%86');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'e7f245fe-bb87-4f33-a614-04f686fcc98b', 'https://fa.wikipedia.org/wiki/%D8%AA%D8%B1%D9%88%DB%8C%D9%84%D9%88%D8%B3_%D9%88_%DA%A9%D8%B1%D8%B3%DB%8C%D8%AF%D8%A7', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'e7f245fe-bb87-4f33-a614-04f686fcc98b')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'e7f245fe-bb87-4f33-a614-04f686fcc98b' AND url = 'https://fa.wikipedia.org/wiki/%D8%AA%D8%B1%D9%88%DB%8C%D9%84%D9%88%D8%B3_%D9%88_%DA%A9%D8%B1%D8%B3%DB%8C%D8%AF%D8%A7');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '9b06dee5-f776-4ae7-b4d5-1d27d798f040', 'https://fa.wikipedia.org/wiki/%D9%87%D9%86%D8%B1%DB%8C_%D8%B4%D8%B4%D9%85%3A_%D9%82%D8%B3%D9%85%D8%AA_%D8%AF%D9%88%D9%85', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '9b06dee5-f776-4ae7-b4d5-1d27d798f040')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '9b06dee5-f776-4ae7-b4d5-1d27d798f040' AND url = 'https://fa.wikipedia.org/wiki/%D9%87%D9%86%D8%B1%DB%8C_%D8%B4%D8%B4%D9%85%3A_%D9%82%D8%B3%D9%85%D8%AA_%D8%AF%D9%88%D9%85');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '15053c62-2012-486e-8478-9f47be88c8ea', 'https://fa.wikipedia.org/wiki/%D9%87%D9%86%D8%B1%DB%8C_%D8%B4%D8%B4%D9%85%D8%8C_%D8%A8%D8%AE%D8%B4_%D8%B3%D9%88%D9%85', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '15053c62-2012-486e-8478-9f47be88c8ea')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '15053c62-2012-486e-8478-9f47be88c8ea' AND url = 'https://fa.wikipedia.org/wiki/%D9%87%D9%86%D8%B1%DB%8C_%D8%B4%D8%B4%D9%85%D8%8C_%D8%A8%D8%AE%D8%B4_%D8%B3%D9%88%D9%85');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '0cf0ffc7-658e-48e4-a44e-e985200f6018', 'https://en.wikipedia.org/wiki/A_Night_Out_(play)', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '0cf0ffc7-658e-48e4-a44e-e985200f6018')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '0cf0ffc7-658e-48e4-a44e-e985200f6018' AND url = 'https://en.wikipedia.org/wiki/A_Night_Out_(play)');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '98e135fe-ebc4-44db-8c5d-1acc68b2c561', 'https://fa.wikipedia.org/wiki/%D8%B4%D8%A7%D9%87_%D9%84%DB%8C%D8%B1', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '98e135fe-ebc4-44db-8c5d-1acc68b2c561')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '98e135fe-ebc4-44db-8c5d-1acc68b2c561' AND url = 'https://fa.wikipedia.org/wiki/%D8%B4%D8%A7%D9%87_%D9%84%DB%8C%D8%B1');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '4c14997c-5b09-4090-bd0a-065f42b1059a', 'https://fa.wikipedia.org/wiki/%D8%B4%D8%A7%D9%87_%D9%84%DB%8C%D8%B1', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '4c14997c-5b09-4090-bd0a-065f42b1059a')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '4c14997c-5b09-4090-bd0a-065f42b1059a' AND url = 'https://fa.wikipedia.org/wiki/%D8%B4%D8%A7%D9%87_%D9%84%DB%8C%D8%B1');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '160b8f1a-0a4f-4811-a808-48755120d6d3', 'https://fa.wikipedia.org/wiki/%D8%B4%D8%A7%D9%87_%D9%84%DB%8C%D8%B1', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '160b8f1a-0a4f-4811-a808-48755120d6d3')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '160b8f1a-0a4f-4811-a808-48755120d6d3' AND url = 'https://fa.wikipedia.org/wiki/%D8%B4%D8%A7%D9%87_%D9%84%DB%8C%D8%B1');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '280c98c7-956b-4e77-b686-65d84c1d5d69', 'https://fa.wikipedia.org/wiki/%D8%B1%D9%88%D9%85%D8%A6%D9%88_%D9%88_%DA%98%D9%88%D9%84%DB%8C%D8%AA', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '280c98c7-956b-4e77-b686-65d84c1d5d69')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '280c98c7-956b-4e77-b686-65d84c1d5d69' AND url = 'https://fa.wikipedia.org/wiki/%D8%B1%D9%88%D9%85%D8%A6%D9%88_%D9%88_%DA%98%D9%88%D9%84%DB%8C%D8%AA');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'b8774fbb-6502-44b4-8c17-0f3706d04def', 'https://fa.wikipedia.org/wiki/%D8%B1%D9%88%D9%85%D8%A6%D9%88_%D9%88_%DA%98%D9%88%D9%84%DB%8C%D8%AA', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'b8774fbb-6502-44b4-8c17-0f3706d04def')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'b8774fbb-6502-44b4-8c17-0f3706d04def' AND url = 'https://fa.wikipedia.org/wiki/%D8%B1%D9%88%D9%85%D8%A6%D9%88_%D9%88_%DA%98%D9%88%D9%84%DB%8C%D8%AA');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '4f6607b5-7c27-43b6-8216-cfabdc15619a', 'https://fa.wikipedia.org/wiki/%D8%B1%D9%88%D9%85%D8%A6%D9%88_%D9%88_%DA%98%D9%88%D9%84%DB%8C%D8%AA', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '4f6607b5-7c27-43b6-8216-cfabdc15619a')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '4f6607b5-7c27-43b6-8216-cfabdc15619a' AND url = 'https://fa.wikipedia.org/wiki/%D8%B1%D9%88%D9%85%D8%A6%D9%88_%D9%88_%DA%98%D9%88%D9%84%DB%8C%D8%AA');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'f4137407-96fc-4901-bdc5-41861caeb515', 'https://fa.wikipedia.org/wiki/%D8%B1%D9%88%D9%85%D8%A6%D9%88_%D9%88_%DA%98%D9%88%D9%84%DB%8C%D8%AA', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'f4137407-96fc-4901-bdc5-41861caeb515')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'f4137407-96fc-4901-bdc5-41861caeb515' AND url = 'https://fa.wikipedia.org/wiki/%D8%B1%D9%88%D9%85%D8%A6%D9%88_%D9%88_%DA%98%D9%88%D9%84%DB%8C%D8%AA');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '45aaa0e0-06a2-4bdb-85d0-264299a7a990', 'https://fa.wikipedia.org/wiki/%DA%98%D9%88%D9%84%DB%8C%D9%88%D8%B3_%D8%B3%D8%B2%D8%A7%D8%B1_(%D9%86%D9%85%D8%A7%DB%8C%D8%B4%D9%86%D8%A7%D9%85%D9%87)', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '45aaa0e0-06a2-4bdb-85d0-264299a7a990')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '45aaa0e0-06a2-4bdb-85d0-264299a7a990' AND url = 'https://fa.wikipedia.org/wiki/%DA%98%D9%88%D9%84%DB%8C%D9%88%D8%B3_%D8%B3%D8%B2%D8%A7%D8%B1_(%D9%86%D9%85%D8%A7%DB%8C%D8%B4%D9%86%D8%A7%D9%85%D9%87)');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'e9bde2ee-823b-4b2d-bd06-a564a5bd73c0', 'https://fa.wikipedia.org/wiki/%DA%98%D9%88%D9%84%DB%8C%D9%88%D8%B3_%D8%B3%D8%B2%D8%A7%D8%B1_(%D9%86%D9%85%D8%A7%DB%8C%D8%B4%D9%86%D8%A7%D9%85%D9%87)', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'e9bde2ee-823b-4b2d-bd06-a564a5bd73c0')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'e9bde2ee-823b-4b2d-bd06-a564a5bd73c0' AND url = 'https://fa.wikipedia.org/wiki/%DA%98%D9%88%D9%84%DB%8C%D9%88%D8%B3_%D8%B3%D8%B2%D8%A7%D8%B1_(%D9%86%D9%85%D8%A7%DB%8C%D8%B4%D9%86%D8%A7%D9%85%D9%87)');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '88b64a93-f821-4dec-863c-4169a34cab86', 'https://fa.wikipedia.org/wiki/%DA%98%D9%88%D9%84%DB%8C%D9%88%D8%B3_%D8%B3%D8%B2%D8%A7%D8%B1_(%D9%86%D9%85%D8%A7%DB%8C%D8%B4%D9%86%D8%A7%D9%85%D9%87)', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '88b64a93-f821-4dec-863c-4169a34cab86')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '88b64a93-f821-4dec-863c-4169a34cab86' AND url = 'https://fa.wikipedia.org/wiki/%DA%98%D9%88%D9%84%DB%8C%D9%88%D8%B3_%D8%B3%D8%B2%D8%A7%D8%B1_(%D9%86%D9%85%D8%A7%DB%8C%D8%B4%D9%86%D8%A7%D9%85%D9%87)');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '3693f7a1-3f54-41c4-bb35-482e53928c08', 'https://fa.wikipedia.org/wiki/%D8%AA%D8%A7%D8%AC%D8%B1_%D9%88%D9%86%DB%8C%D8%B2%DB%8C', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '3693f7a1-3f54-41c4-bb35-482e53928c08')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '3693f7a1-3f54-41c4-bb35-482e53928c08' AND url = 'https://fa.wikipedia.org/wiki/%D8%AA%D8%A7%D8%AC%D8%B1_%D9%88%D9%86%DB%8C%D8%B2%DB%8C');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'bcc37ae2-8853-443c-8179-e46710473185', 'https://fa.wikipedia.org/wiki/%D8%AA%D8%A7%D8%AC%D8%B1_%D9%88%D9%86%DB%8C%D8%B2%DB%8C', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'bcc37ae2-8853-443c-8179-e46710473185')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'bcc37ae2-8853-443c-8179-e46710473185' AND url = 'https://fa.wikipedia.org/wiki/%D8%AA%D8%A7%D8%AC%D8%B1_%D9%88%D9%86%DB%8C%D8%B2%DB%8C');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '8a0cddd0-ac51-44cd-af58-0506e18cf5e7', 'https://fa.wikipedia.org/wiki/%D8%AA%D8%A7%D8%AC%D8%B1_%D9%88%D9%86%DB%8C%D8%B2%DB%8C', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '8a0cddd0-ac51-44cd-af58-0506e18cf5e7')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '8a0cddd0-ac51-44cd-af58-0506e18cf5e7' AND url = 'https://fa.wikipedia.org/wiki/%D8%AA%D8%A7%D8%AC%D8%B1_%D9%88%D9%86%DB%8C%D8%B2%DB%8C');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '12d3c556-5a29-416e-8476-09ea070860eb', 'https://fa.wikipedia.org/wiki/%D8%AF%D8%B1%D8%AF_%D8%AE%D9%81%DB%8C%D9%81', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '12d3c556-5a29-416e-8476-09ea070860eb')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '12d3c556-5a29-416e-8476-09ea070860eb' AND url = 'https://fa.wikipedia.org/wiki/%D8%AF%D8%B1%D8%AF_%D8%AE%D9%81%DB%8C%D9%81');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '3244725b-ce46-4e4e-90b2-3e8afb05e66b', 'https://fa.wikipedia.org/wiki/%D8%AF%D8%B1%D8%AF_%D8%AE%D9%81%DB%8C%D9%81', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '3244725b-ce46-4e4e-90b2-3e8afb05e66b')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '3244725b-ce46-4e4e-90b2-3e8afb05e66b' AND url = 'https://fa.wikipedia.org/wiki/%D8%AF%D8%B1%D8%AF_%D8%AE%D9%81%DB%8C%D9%81');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'f7371762-846e-4496-a3e0-6bf607342a8c', 'https://en.wikipedia.org/wiki/The_Real_Inspector_Hound', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'f7371762-846e-4496-a3e0-6bf607342a8c')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'f7371762-846e-4496-a3e0-6bf607342a8c' AND url = 'https://en.wikipedia.org/wiki/The_Real_Inspector_Hound');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'f9de62ca-9250-4885-8c71-96f915255c84', 'https://fa.wikipedia.org/wiki/%D9%BE%D8%A7%D8%A8%D8%B1%D9%87%D9%86%D9%87_%D8%AF%D8%B1_%D9%BE%D8%A7%D8%B1%DA%A9_(%D9%86%D9%85%D8%A7%DB%8C%D8%B4%D9%86%D8%A7%D9%85%D9%87)', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'f9de62ca-9250-4885-8c71-96f915255c84')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'f9de62ca-9250-4885-8c71-96f915255c84' AND url = 'https://fa.wikipedia.org/wiki/%D9%BE%D8%A7%D8%A8%D8%B1%D9%87%D9%86%D9%87_%D8%AF%D8%B1_%D9%BE%D8%A7%D8%B1%DA%A9_(%D9%86%D9%85%D8%A7%DB%8C%D8%B4%D9%86%D8%A7%D9%85%D9%87)');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '2b457bf3-b006-454b-bbc4-b558d69fd46c', 'https://en.wikipedia.org/wiki/Last_of_the_Red_Hot_Lovers', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '2b457bf3-b006-454b-bbc4-b558d69fd46c')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '2b457bf3-b006-454b-bbc4-b558d69fd46c' AND url = 'https://en.wikipedia.org/wiki/Last_of_the_Red_Hot_Lovers');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '95ff85b3-d551-4210-ab8b-a3756af73e62', 'https://en.wikipedia.org/wiki/Plaza_Suite', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '95ff85b3-d551-4210-ab8b-a3756af73e62')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '95ff85b3-d551-4210-ab8b-a3756af73e62' AND url = 'https://en.wikipedia.org/wiki/Plaza_Suite');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'd1f98eb2-f077-49d5-9b11-28ca9323f336', 'https://fa.wikipedia.org/wiki/%D9%87%D9%86%D8%B1%DB%8C_%D9%BE%D9%86%D8%AC%D9%85_(%D9%86%D9%85%D8%A7%DB%8C%D8%B4%D9%86%D8%A7%D9%85%D9%87)', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'd1f98eb2-f077-49d5-9b11-28ca9323f336')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'd1f98eb2-f077-49d5-9b11-28ca9323f336' AND url = 'https://fa.wikipedia.org/wiki/%D9%87%D9%86%D8%B1%DB%8C_%D9%BE%D9%86%D8%AC%D9%85_(%D9%86%D9%85%D8%A7%DB%8C%D8%B4%D9%86%D8%A7%D9%85%D9%87)');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'fdd72388-07c2-4938-8b1c-a76a2583a3f2', 'https://fa.wikipedia.org/wiki/%D9%87%D9%86%D8%B1%DB%8C_%D9%BE%D9%86%D8%AC%D9%85_(%D9%86%D9%85%D8%A7%DB%8C%D8%B4%D9%86%D8%A7%D9%85%D9%87)', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'fdd72388-07c2-4938-8b1c-a76a2583a3f2')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'fdd72388-07c2-4938-8b1c-a76a2583a3f2' AND url = 'https://fa.wikipedia.org/wiki/%D9%87%D9%86%D8%B1%DB%8C_%D9%BE%D9%86%D8%AC%D9%85_(%D9%86%D9%85%D8%A7%DB%8C%D8%B4%D9%86%D8%A7%D9%85%D9%87)');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '11ef354c-bb4b-443b-abb1-ade9fd8da9a3', 'https://fa.wikipedia.org/wiki/%D9%87%D9%86%D8%B1%DB%8C_%D9%BE%D9%86%D8%AC%D9%85_(%D9%86%D9%85%D8%A7%DB%8C%D8%B4%D9%86%D8%A7%D9%85%D9%87)', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '11ef354c-bb4b-443b-abb1-ade9fd8da9a3')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '11ef354c-bb4b-443b-abb1-ade9fd8da9a3' AND url = 'https://fa.wikipedia.org/wiki/%D9%87%D9%86%D8%B1%DB%8C_%D9%BE%D9%86%D8%AC%D9%85_(%D9%86%D9%85%D8%A7%DB%8C%D8%B4%D9%86%D8%A7%D9%85%D9%87)');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'ffaf96a7-1028-4a7e-8a87-669b209cfa9f', 'https://fa.wikipedia.org/wiki/%D8%AD%D8%B5%D8%A7%D8%B1%D9%87%D8%A7_(%D9%86%D9%85%D8%A7%DB%8C%D8%B4%D9%86%D8%A7%D9%85%D9%87)', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'ffaf96a7-1028-4a7e-8a87-669b209cfa9f')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'ffaf96a7-1028-4a7e-8a87-669b209cfa9f' AND url = 'https://fa.wikipedia.org/wiki/%D8%AD%D8%B5%D8%A7%D8%B1%D9%87%D8%A7_(%D9%86%D9%85%D8%A7%DB%8C%D8%B4%D9%86%D8%A7%D9%85%D9%87)');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '5fc6e1ec-7012-48b7-bd26-e968585387a6', 'https://en.wikipedia.org/wiki/The_Cryptogram', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '5fc6e1ec-7012-48b7-bd26-e968585387a6')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '5fc6e1ec-7012-48b7-bd26-e968585387a6' AND url = 'https://en.wikipedia.org/wiki/The_Cryptogram');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'd522d61f-1632-4e78-bb91-0623a2d8dac1', 'https://fa.wikipedia.org/wiki/%D9%87%D9%86%D8%B1%DB%8C_%DA%86%D9%87%D8%A7%D8%B1%D9%85%D8%8C_%D9%82%D8%B3%D9%85%D8%AA_%DB%B1', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'd522d61f-1632-4e78-bb91-0623a2d8dac1')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'd522d61f-1632-4e78-bb91-0623a2d8dac1' AND url = 'https://fa.wikipedia.org/wiki/%D9%87%D9%86%D8%B1%DB%8C_%DA%86%D9%87%D8%A7%D8%B1%D9%85%D8%8C_%D9%82%D8%B3%D9%85%D8%AA_%DB%B1');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'aa1b2efa-8449-4694-babb-eea6733bdd4f', 'https://en.wikipedia.org/wiki/Henry_IV%2C_Part_2', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'aa1b2efa-8449-4694-babb-eea6733bdd4f')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'aa1b2efa-8449-4694-babb-eea6733bdd4f' AND url = 'https://en.wikipedia.org/wiki/Henry_IV%2C_Part_2');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'bab8acea-155b-48e1-824a-55e0ca89ca3c', 'https://fa.wikipedia.org/wiki/%D9%87%D9%86%D8%B1%DB%8C_%D9%87%D8%B4%D8%AA%D9%85_(%D9%86%D9%85%D8%A7%DB%8C%D8%B4%D9%86%D8%A7%D9%85%D9%87)', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'bab8acea-155b-48e1-824a-55e0ca89ca3c')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'bab8acea-155b-48e1-824a-55e0ca89ca3c' AND url = 'https://fa.wikipedia.org/wiki/%D9%87%D9%86%D8%B1%DB%8C_%D9%87%D8%B4%D8%AA%D9%85_(%D9%86%D9%85%D8%A7%DB%8C%D8%B4%D9%86%D8%A7%D9%85%D9%87)');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'e499ca51-bee9-4a23-9de0-8731ffcadb6e', 'https://fa.wikipedia.org/wiki/%D8%B1%DB%8C%DA%86%D8%A7%D8%B1%D8%AF_%D8%AF%D9%88%D9%85_(%D9%86%D9%85%D8%A7%DB%8C%D8%B4%D9%86%D8%A7%D9%85%D9%87)', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'e499ca51-bee9-4a23-9de0-8731ffcadb6e')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'e499ca51-bee9-4a23-9de0-8731ffcadb6e' AND url = 'https://fa.wikipedia.org/wiki/%D8%B1%DB%8C%DA%86%D8%A7%D8%B1%D8%AF_%D8%AF%D9%88%D9%85_(%D9%86%D9%85%D8%A7%DB%8C%D8%B4%D9%86%D8%A7%D9%85%D9%87)');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '769912f7-bcf5-4255-930b-6985ec6a9b56', 'https://fa.wikipedia.org/wiki/%D8%B1%DB%8C%DA%86%D8%A7%D8%B1%D8%AF_%D8%AF%D9%88%D9%85_(%D9%86%D9%85%D8%A7%DB%8C%D8%B4%D9%86%D8%A7%D9%85%D9%87)', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '769912f7-bcf5-4255-930b-6985ec6a9b56')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '769912f7-bcf5-4255-930b-6985ec6a9b56' AND url = 'https://fa.wikipedia.org/wiki/%D8%B1%DB%8C%DA%86%D8%A7%D8%B1%D8%AF_%D8%AF%D9%88%D9%85_(%D9%86%D9%85%D8%A7%DB%8C%D8%B4%D9%86%D8%A7%D9%85%D9%87)');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '8bf6f07d-06ec-45af-9407-76a8558815da', 'https://fa.wikipedia.org/wiki/%D9%BE%D8%B1%DB%8C%DA%A9%D9%84%D8%B3_(%D8%B4%D8%A7%D9%87%D8%B2%D8%A7%D8%AF%D9%87_%D8%AA%D8%A7%DB%8C%D8%B1)', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '8bf6f07d-06ec-45af-9407-76a8558815da')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '8bf6f07d-06ec-45af-9407-76a8558815da' AND url = 'https://fa.wikipedia.org/wiki/%D9%BE%D8%B1%DB%8C%DA%A9%D9%84%D8%B3_(%D8%B4%D8%A7%D9%87%D8%B2%D8%A7%D8%AF%D9%87_%D8%AA%D8%A7%DB%8C%D8%B1)');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'a1846dcb-2b04-4749-a386-77e4b2bddc48', 'https://fa.wikipedia.org/wiki/%D8%AA%DB%8C%D9%85%D9%88%D9%86_%D8%A2%D8%AA%D9%86%DB%8C', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'a1846dcb-2b04-4749-a386-77e4b2bddc48')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'a1846dcb-2b04-4749-a386-77e4b2bddc48' AND url = 'https://fa.wikipedia.org/wiki/%D8%AA%DB%8C%D9%85%D9%88%D9%86_%D8%A2%D8%AA%D9%86%DB%8C');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'f395df1f-11e8-4eac-a2f7-69430b74cef3', 'https://fa.wikipedia.org/wiki/%D8%AA%DB%8C%D9%85%D9%88%D9%86_%D8%A2%D8%AA%D9%86%DB%8C', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'f395df1f-11e8-4eac-a2f7-69430b74cef3')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'f395df1f-11e8-4eac-a2f7-69430b74cef3' AND url = 'https://fa.wikipedia.org/wiki/%D8%AA%DB%8C%D9%85%D9%88%D9%86_%D8%A2%D8%AA%D9%86%DB%8C');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'abe8e058-89ea-438b-a2c4-3eb852aaa597', 'https://fa.wikipedia.org/wiki/%D8%AA%DB%8C%D8%AA%D9%88%D8%B3_%D8%A2%D9%86%D8%AF%D8%B1%D9%88%D9%86%DB%8C%DA%A9%D9%88%D8%B3', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'abe8e058-89ea-438b-a2c4-3eb852aaa597')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'abe8e058-89ea-438b-a2c4-3eb852aaa597' AND url = 'https://fa.wikipedia.org/wiki/%D8%AA%DB%8C%D8%AA%D9%88%D8%B3_%D8%A2%D9%86%D8%AF%D8%B1%D9%88%D9%86%DB%8C%DA%A9%D9%88%D8%B3');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '777abc4e-3455-4469-a015-e53d7d4e512c', 'https://fa.wikipedia.org/wiki/%DA%A9%D9%88%D8%B1%DB%8C%D9%88%D9%84%D8%A7%D9%86%D9%88%D8%B3', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '777abc4e-3455-4469-a015-e53d7d4e512c')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '777abc4e-3455-4469-a015-e53d7d4e512c' AND url = 'https://fa.wikipedia.org/wiki/%DA%A9%D9%88%D8%B1%DB%8C%D9%88%D9%84%D8%A7%D9%86%D9%88%D8%B3');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'a8800581-7244-4415-8f24-118386402111', 'https://fa.wikipedia.org/wiki/%D8%B3%DB%8C%D9%85%D8%A8%D9%84%DB%8C%D9%86', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'a8800581-7244-4415-8f24-118386402111')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'a8800581-7244-4415-8f24-118386402111' AND url = 'https://fa.wikipedia.org/wiki/%D8%B3%DB%8C%D9%85%D8%A8%D9%84%DB%8C%D9%86');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '212cdefb-3036-4bec-94e8-3d5428079404', 'https://fa.wikipedia.org/wiki/%D9%82%DB%8C%D8%A7%D8%B3_%D8%A8%D8%B1%D8%A7%DB%8C_%D9%82%DB%8C%D8%A7%D8%B3', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '212cdefb-3036-4bec-94e8-3d5428079404')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '212cdefb-3036-4bec-94e8-3d5428079404' AND url = 'https://fa.wikipedia.org/wiki/%D9%82%DB%8C%D8%A7%D8%B3_%D8%A8%D8%B1%D8%A7%DB%8C_%D9%82%DB%8C%D8%A7%D8%B3');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '21acec23-af1b-4b1e-868d-c7372a4571ac', 'https://fa.wikipedia.org/wiki/%D9%82%DB%8C%D8%A7%D8%B3_%D8%A8%D8%B1%D8%A7%DB%8C_%D9%82%DB%8C%D8%A7%D8%B3', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '21acec23-af1b-4b1e-868d-c7372a4571ac')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '21acec23-af1b-4b1e-868d-c7372a4571ac' AND url = 'https://fa.wikipedia.org/wiki/%D9%82%DB%8C%D8%A7%D8%B3_%D8%A8%D8%B1%D8%A7%DB%8C_%D9%82%DB%8C%D8%A7%D8%B3');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '47bbd9be-be30-427d-bd6b-776c6f69cfa7', 'https://fa.wikipedia.org/wiki/%D8%B1%D9%88%D8%B2%D9%87%D8%A7%DB%8C_%D8%AE%D9%88%D8%B4_(%D9%86%D9%85%D8%A7%DB%8C%D8%B4%D9%86%D8%A7%D9%85%D9%87)', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '47bbd9be-be30-427d-bd6b-776c6f69cfa7')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '47bbd9be-be30-427d-bd6b-776c6f69cfa7' AND url = 'https://fa.wikipedia.org/wiki/%D8%B1%D9%88%D8%B2%D9%87%D8%A7%DB%8C_%D8%AE%D9%88%D8%B4_(%D9%86%D9%85%D8%A7%DB%8C%D8%B4%D9%86%D8%A7%D9%85%D9%87)');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '6440b1c9-95a8-4f99-81d1-a2f6a1621e73', 'https://fa.wikipedia.org/wiki/%D9%87%D9%85%D8%B3%D8%B1%D8%A7%D9%86_%D8%AE%D9%88%D8%B4_%D9%88%DB%8C%D9%86%D8%AF%D8%B2%D9%88%D8%B1', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '6440b1c9-95a8-4f99-81d1-a2f6a1621e73')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '6440b1c9-95a8-4f99-81d1-a2f6a1621e73' AND url = 'https://fa.wikipedia.org/wiki/%D9%87%D9%85%D8%B3%D8%B1%D8%A7%D9%86_%D8%AE%D9%88%D8%B4_%D9%88%DB%8C%D9%86%D8%AF%D8%B2%D9%88%D8%B1');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '5278147e-6588-46fd-b288-1119de1ee791', 'https://fa.wikipedia.org/wiki/%D8%B4%D8%A8_%D8%AF%D9%88%D8%A7%D8%B2%D8%AF%D9%87%D9%85', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '5278147e-6588-46fd-b288-1119de1ee791')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '5278147e-6588-46fd-b288-1119de1ee791' AND url = 'https://fa.wikipedia.org/wiki/%D8%B4%D8%A8_%D8%AF%D9%88%D8%A7%D8%B2%D8%AF%D9%87%D9%85');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'bfd8ff68-ad92-48a2-8413-03e0ad10f6d4', 'https://fa.wikipedia.org/wiki/%D8%B4%D8%A8_%D8%AF%D9%88%D8%A7%D8%B2%D8%AF%D9%87%D9%85', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'bfd8ff68-ad92-48a2-8413-03e0ad10f6d4')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'bfd8ff68-ad92-48a2-8413-03e0ad10f6d4' AND url = 'https://fa.wikipedia.org/wiki/%D8%B4%D8%A8_%D8%AF%D9%88%D8%A7%D8%B2%D8%AF%D9%87%D9%85');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '12b4a8c1-b7da-4b8f-9157-e9c7d2c56b2d', 'https://fa.wikipedia.org/wiki/%D8%AF%D8%A7%D8%B3%D8%AA%D8%A7%D9%86_%D8%A8%D8%A7%D8%BA%E2%80%8C%D9%88%D8%AD%D8%B4', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '12b4a8c1-b7da-4b8f-9157-e9c7d2c56b2d')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '12b4a8c1-b7da-4b8f-9157-e9c7d2c56b2d' AND url = 'https://fa.wikipedia.org/wiki/%D8%AF%D8%A7%D8%B3%D8%AA%D8%A7%D9%86_%D8%A8%D8%A7%D8%BA%E2%80%8C%D9%88%D8%AD%D8%B4');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'c96aafc4-738a-4f7f-ba64-2beb20983399', 'https://fa.wikipedia.org/wiki/%D8%AF%D8%B1%D8%AF_%D8%A8%DB%8C%D9%87%D9%88%D8%AF%D9%87_%D8%B9%D8%B4%D9%82', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'c96aafc4-738a-4f7f-ba64-2beb20983399')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'c96aafc4-738a-4f7f-ba64-2beb20983399' AND url = 'https://fa.wikipedia.org/wiki/%D8%AF%D8%B1%D8%AF_%D8%A8%DB%8C%D9%87%D9%88%D8%AF%D9%87_%D8%B9%D8%B4%D9%82');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '48445939-3a1b-4be4-abee-8f76cb715d74', 'https://fa.wikipedia.org/wiki/%D8%B1%D8%A7%D9%85_%DA%A9%D8%B1%D8%AF%D9%86_%D8%B2%D9%86_%D8%B3%D8%B1%DA%A9%D8%B4', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '48445939-3a1b-4be4-abee-8f76cb715d74')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '48445939-3a1b-4be4-abee-8f76cb715d74' AND url = 'https://fa.wikipedia.org/wiki/%D8%B1%D8%A7%D9%85_%DA%A9%D8%B1%D8%AF%D9%86_%D8%B2%D9%86_%D8%B3%D8%B1%DA%A9%D8%B4');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '5245bb0b-c8f0-490d-93f1-d8a552243530', 'https://fa.wikipedia.org/wiki/%D9%87%D8%B1_%D8%B7%D9%88%D8%B1_%D8%B4%D9%85%D8%A7_%D8%AF%D9%88%D8%B3%D8%AA_%D8%AF%D8%A7%D8%B1%DB%8C%D8%AF', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '5245bb0b-c8f0-490d-93f1-d8a552243530')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '5245bb0b-c8f0-490d-93f1-d8a552243530' AND url = 'https://fa.wikipedia.org/wiki/%D9%87%D8%B1_%D8%B7%D9%88%D8%B1_%D8%B4%D9%85%D8%A7_%D8%AF%D9%88%D8%B3%D8%AA_%D8%AF%D8%A7%D8%B1%DB%8C%D8%AF');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '35e20a6b-05b4-4190-8daa-63d3a88075e1', 'https://fa.wikipedia.org/wiki/%D9%87%D8%B1_%D8%B7%D9%88%D8%B1_%D8%B4%D9%85%D8%A7_%D8%AF%D9%88%D8%B3%D8%AA_%D8%AF%D8%A7%D8%B1%DB%8C%D8%AF', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '35e20a6b-05b4-4190-8daa-63d3a88075e1')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '35e20a6b-05b4-4190-8daa-63d3a88075e1' AND url = 'https://fa.wikipedia.org/wiki/%D9%87%D8%B1_%D8%B7%D9%88%D8%B1_%D8%B4%D9%85%D8%A7_%D8%AF%D9%88%D8%B3%D8%AA_%D8%AF%D8%A7%D8%B1%DB%8C%D8%AF');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '34189594-4a41-4f3e-8137-e826b1d8a9cf', 'https://fa.wikipedia.org/wiki/%D9%86%DB%8C%DA%A9_%D8%A2%D9%86_%D8%A8%D8%A7%D8%B4%D8%AF_%DA%A9%D9%87_%D8%A7%D9%86%D8%AC%D8%A7%D9%85%D8%B4_%D9%86%DA%A9%D9%88%D8%B3%D8%AA', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '34189594-4a41-4f3e-8137-e826b1d8a9cf')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '34189594-4a41-4f3e-8137-e826b1d8a9cf' AND url = 'https://fa.wikipedia.org/wiki/%D9%86%DB%8C%DA%A9_%D8%A2%D9%86_%D8%A8%D8%A7%D8%B4%D8%AF_%DA%A9%D9%87_%D8%A7%D9%86%D8%AC%D8%A7%D9%85%D8%B4_%D9%86%DA%A9%D9%88%D8%B3%D8%AA');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '0d42451f-da03-4de6-9aa2-a43bb26f8607', 'https://fa.wikipedia.org/wiki/%D8%AF%D9%88_%D9%86%D8%AC%DB%8C%D8%A8%E2%80%8C%D8%B2%D8%A7%D8%AF%D9%87_%D9%88%D8%B1%D9%88%D9%86%D8%A7%DB%8C%DB%8C', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '0d42451f-da03-4de6-9aa2-a43bb26f8607')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '0d42451f-da03-4de6-9aa2-a43bb26f8607' AND url = 'https://fa.wikipedia.org/wiki/%D8%AF%D9%88_%D9%86%D8%AC%DB%8C%D8%A8%E2%80%8C%D8%B2%D8%A7%D8%AF%D9%87_%D9%88%D8%B1%D9%88%D9%86%D8%A7%DB%8C%DB%8C');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'a9441cdc-0683-4f7b-b37f-d5b51238416e', 'https://fa.wikipedia.org/wiki/%DA%A9%D9%85%D8%AF%DB%8C_%D8%A7%D8%B4%D8%AA%D8%A8%D8%A7%D9%87%D8%A7%D8%AA', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'a9441cdc-0683-4f7b-b37f-d5b51238416e')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'a9441cdc-0683-4f7b-b37f-d5b51238416e' AND url = 'https://fa.wikipedia.org/wiki/%DA%A9%D9%85%D8%AF%DB%8C_%D8%A7%D8%B4%D8%AA%D8%A8%D8%A7%D9%87%D8%A7%D8%AA');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '7695841c-2b3a-4b2c-9291-8f5e0718e2fc', 'https://fa.wikipedia.org/wiki/%DA%A9%D9%85%D8%AF%DB%8C_%D8%A7%D8%B4%D8%AA%D8%A8%D8%A7%D9%87%D8%A7%D8%AA', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '7695841c-2b3a-4b2c-9291-8f5e0718e2fc')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '7695841c-2b3a-4b2c-9291-8f5e0718e2fc' AND url = 'https://fa.wikipedia.org/wiki/%DA%A9%D9%85%D8%AF%DB%8C_%D8%A7%D8%B4%D8%AA%D8%A8%D8%A7%D9%87%D8%A7%D8%AA');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'cc43dcc7-8c21-4398-9ec2-104c9dc45781', 'https://fa.wikipedia.org/wiki/%D8%A2%D8%AF%D9%85_%D8%A2%D8%AF%D9%85_%D8%A7%D8%B3%D8%AA', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'cc43dcc7-8c21-4398-9ec2-104c9dc45781')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'cc43dcc7-8c21-4398-9ec2-104c9dc45781' AND url = 'https://fa.wikipedia.org/wiki/%D8%A2%D8%AF%D9%85_%D8%A2%D8%AF%D9%85_%D8%A7%D8%B3%D8%AA');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'b7ae1903-07d3-41c2-89ae-ca4656b147db', 'https://fa.wikipedia.org/wiki/%D9%85%DA%AF%D8%B3%E2%80%8C%D9%87%D8%A7', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'b7ae1903-07d3-41c2-89ae-ca4656b147db')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'b7ae1903-07d3-41c2-89ae-ca4656b147db' AND url = 'https://fa.wikipedia.org/wiki/%D9%85%DA%AF%D8%B3%E2%80%8C%D9%87%D8%A7');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'dcdb385b-8bc9-47fa-a68d-6e070c6a8133', 'https://en.wikipedia.org/wiki/The_Hard_Problem', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'dcdb385b-8bc9-47fa-a68d-6e070c6a8133')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'dcdb385b-8bc9-47fa-a68d-6e070c6a8133' AND url = 'https://en.wikipedia.org/wiki/The_Hard_Problem');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'cc356891-a198-4254-8768-4bbdbb9e6049', 'https://fa.wikipedia.org/wiki/%D8%A7%D9%BE%D8%B1%D8%A7%DB%8C_%D8%B3%D9%87%E2%80%8C%D9%BE%D9%88%D9%84%DB%8C', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'cc356891-a198-4254-8768-4bbdbb9e6049')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'cc356891-a198-4254-8768-4bbdbb9e6049' AND url = 'https://fa.wikipedia.org/wiki/%D8%A7%D9%BE%D8%B1%D8%A7%DB%8C_%D8%B3%D9%87%E2%80%8C%D9%BE%D9%88%D9%84%DB%8C');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'f3ada8a5-858d-4336-866a-ba7a32f8aa88', 'https://fa.wikipedia.org/wiki/%D8%B9%D8%B8%D9%85%D8%AA_%D9%88_%D8%A7%D9%86%D8%AD%D8%B7%D8%A7%D8%B7_%D8%B4%D9%87%D8%B1_%D9%85%D8%A7%D9%87%D8%A7%DA%AF%D9%88%D9%86%DB%8C', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'f3ada8a5-858d-4336-866a-ba7a32f8aa88')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'f3ada8a5-858d-4336-866a-ba7a32f8aa88' AND url = 'https://fa.wikipedia.org/wiki/%D8%B9%D8%B8%D9%85%D8%AA_%D9%88_%D8%A7%D9%86%D8%AD%D8%B7%D8%A7%D8%B7_%D8%B4%D9%87%D8%B1_%D9%85%D8%A7%D9%87%D8%A7%DA%AF%D9%88%D9%86%DB%8C');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '507f94ea-8370-456a-9531-9c0c6dbdc801', 'https://fa.wikipedia.org/wiki/%D8%B8%D9%87%D9%88%D8%B1_%D9%82%D8%A7%D8%A8%D9%84_%D9%85%D9%82%D8%A7%D9%88%D9%85%D8%AA_%D8%A2%D8%B1%D8%AA%D9%88%D8%B1%D9%88_%D8%A7%D9%88%D8%A6%DB%8C', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '507f94ea-8370-456a-9531-9c0c6dbdc801')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '507f94ea-8370-456a-9531-9c0c6dbdc801' AND url = 'https://fa.wikipedia.org/wiki/%D8%B8%D9%87%D9%88%D8%B1_%D9%82%D8%A7%D8%A8%D9%84_%D9%85%D9%82%D8%A7%D9%88%D9%85%D8%AA_%D8%A2%D8%B1%D8%AA%D9%88%D8%B1%D9%88_%D8%A7%D9%88%D8%A6%DB%8C');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '3ff8f635-6bb4-4684-9c57-a78256833584', 'https://en.wikipedia.org/wiki/A_Respectable_Wedding', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '3ff8f635-6bb4-4684-9c57-a78256833584')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '3ff8f635-6bb4-4684-9c57-a78256833584' AND url = 'https://en.wikipedia.org/wiki/A_Respectable_Wedding');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'ece9fba8-cf07-43f6-9bb7-487dd377d560', 'https://en.wikipedia.org/wiki/Driving_Out_a_Devil', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'ece9fba8-cf07-43f6-9bb7-487dd377d560')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'ece9fba8-cf07-43f6-9bb7-487dd377d560' AND url = 'https://en.wikipedia.org/wiki/Driving_Out_a_Devil');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '05e163c9-8520-41c3-8cc9-344017ca87d9', 'https://en.wikipedia.org/wiki/Lux_in_Tenebris', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '05e163c9-8520-41c3-8cc9-344017ca87d9')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '05e163c9-8520-41c3-8cc9-344017ca87d9' AND url = 'https://en.wikipedia.org/wiki/Lux_in_Tenebris');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '1dbd7921-894e-4394-9572-501b748c7c49', 'https://en.wikipedia.org/wiki/Dansen', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '1dbd7921-894e-4394-9572-501b748c7c49')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '1dbd7921-894e-4394-9572-501b748c7c49' AND url = 'https://en.wikipedia.org/wiki/Dansen');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'f3e74f87-12bd-4f48-99dd-3046f90aadaf', 'https://en.wikipedia.org/wiki/How_Much_Is_Your_Iron%3F', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'f3e74f87-12bd-4f48-99dd-3046f90aadaf')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'f3e74f87-12bd-4f48-99dd-3046f90aadaf' AND url = 'https://en.wikipedia.org/wiki/How_Much_Is_Your_Iron%3F');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '08bfab78-7801-4d2f-a787-3fb54d76f37f', 'https://en.wikipedia.org/wiki/How_Much_Is_Your_Iron%3F', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '08bfab78-7801-4d2f-a787-3fb54d76f37f')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '08bfab78-7801-4d2f-a787-3fb54d76f37f' AND url = 'https://en.wikipedia.org/wiki/How_Much_Is_Your_Iron%3F');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'f5008f56-1c17-4280-a74a-bb38edcf476a', 'https://en.wikipedia.org/wiki/Krechinsky''s_Wedding', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'f5008f56-1c17-4280-a74a-bb38edcf476a')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'f5008f56-1c17-4280-a74a-bb38edcf476a' AND url = 'https://en.wikipedia.org/wiki/Krechinsky''s_Wedding');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '6d1d19f5-4da7-4a33-ab29-85da79d113ac', 'https://en.wikipedia.org/wiki/Vassa_Zheleznova_(play)', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '6d1d19f5-4da7-4a33-ab29-85da79d113ac')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '6d1d19f5-4da7-4a33-ab29-85da79d113ac' AND url = 'https://en.wikipedia.org/wiki/Vassa_Zheleznova_(play)');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '39e84cfa-edbb-4ab4-9a2e-6866c503931c', 'https://fa.wikipedia.org/wiki/%D9%85%D8%B1%D8%AF_%D8%B3%D8%B1%D9%86%D9%88%D8%B4%D8%AA', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '39e84cfa-edbb-4ab4-9a2e-6866c503931c')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '39e84cfa-edbb-4ab4-9a2e-6866c503931c' AND url = 'https://fa.wikipedia.org/wiki/%D9%85%D8%B1%D8%AF_%D8%B3%D8%B1%D9%86%D9%88%D8%B4%D8%AA');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '840d403f-3ae7-4e10-9b7c-0abcde06c296', 'https://fa.wikipedia.org/wiki/%D8%A7%D8%AA%D9%84%D9%88', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '840d403f-3ae7-4e10-9b7c-0abcde06c296')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '840d403f-3ae7-4e10-9b7c-0abcde06c296' AND url = 'https://fa.wikipedia.org/wiki/%D8%A7%D8%AA%D9%84%D9%88');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '6ab50f07-a7d5-4ee4-a459-2f278a4c1f5d', 'https://fa.wikipedia.org/wiki/%D8%A7%D8%AA%D9%84%D9%88', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '6ab50f07-a7d5-4ee4-a459-2f278a4c1f5d')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '6ab50f07-a7d5-4ee4-a459-2f278a4c1f5d' AND url = 'https://fa.wikipedia.org/wiki/%D8%A7%D8%AA%D9%84%D9%88');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'afc7e244-ef6a-43c2-99e1-aed56a1ac0e1', 'https://fa.wikipedia.org/wiki/%D8%A7%D8%AA%D9%84%D9%88', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'afc7e244-ef6a-43c2-99e1-aed56a1ac0e1')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'afc7e244-ef6a-43c2-99e1-aed56a1ac0e1' AND url = 'https://fa.wikipedia.org/wiki/%D8%A7%D8%AA%D9%84%D9%88');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '27d45722-6713-44ef-bb2e-30666d67a367', 'https://fa.wikipedia.org/wiki/%D8%A7%D8%AA%D9%84%D9%88', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '27d45722-6713-44ef-bb2e-30666d67a367')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '27d45722-6713-44ef-bb2e-30666d67a367' AND url = 'https://fa.wikipedia.org/wiki/%D8%A7%D8%AA%D9%84%D9%88');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'e603f10b-8363-492a-a8c0-372e1b3d1365', 'https://fa.wikipedia.org/wiki/%D8%A7%D8%AA%D9%84%D9%88', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'e603f10b-8363-492a-a8c0-372e1b3d1365')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'e603f10b-8363-492a-a8c0-372e1b3d1365' AND url = 'https://fa.wikipedia.org/wiki/%D8%A7%D8%AA%D9%84%D9%88');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'a597134e-6c24-48e5-b1f7-829e24e345fa', 'https://en.wikipedia.org/wiki/The_Height_of_the_Storm', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'a597134e-6c24-48e5-b1f7-829e24e345fa')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'a597134e-6c24-48e5-b1f7-829e24e345fa' AND url = 'https://en.wikipedia.org/wiki/The_Height_of_the_Storm');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'd0692f8a-9434-4cf5-96b6-8288e2e4796c', 'https://fa.wikipedia.org/wiki/%DA%98%D8%A7%DA%A9_%D9%88_%D8%A7%D8%B1%D8%A8%D8%A7%D8%A8%D8%B4', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'd0692f8a-9434-4cf5-96b6-8288e2e4796c')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'd0692f8a-9434-4cf5-96b6-8288e2e4796c' AND url = 'https://fa.wikipedia.org/wiki/%DA%98%D8%A7%DA%A9_%D9%88_%D8%A7%D8%B1%D8%A8%D8%A7%D8%A8%D8%B4');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'be0fd992-1b7f-4cc6-b981-149be323b042', 'https://en.wikipedia.org/wiki/Largo_desolato', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'be0fd992-1b7f-4cc6-b981-149be323b042')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'be0fd992-1b7f-4cc6-b981-149be323b042' AND url = 'https://en.wikipedia.org/wiki/Largo_desolato');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'cb929dff-c33c-42a3-a56a-fd7f88322f7a', 'https://en.wikipedia.org/wiki/A_Month_in_the_Country_(play)', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'cb929dff-c33c-42a3-a56a-fd7f88322f7a')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'cb929dff-c33c-42a3-a56a-fd7f88322f7a' AND url = 'https://en.wikipedia.org/wiki/A_Month_in_the_Country_(play)');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'e1ca7828-3861-4073-9669-d876642538cc', 'https://fa.wikipedia.org/wiki/%D8%AE%D9%88%D8%A7%D8%B3%D8%AA%DA%AF%D8%A7%D8%B1%DB%8C_%D8%A8%D9%87_%D8%B3%D8%A8%DA%A9_%D8%B1%D9%88%D8%B3%D8%AA%D8%A7%DB%8C%DB%8C', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'e1ca7828-3861-4073-9669-d876642538cc')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'e1ca7828-3861-4073-9669-d876642538cc' AND url = 'https://fa.wikipedia.org/wiki/%D8%AE%D9%88%D8%A7%D8%B3%D8%AA%DA%AF%D8%A7%D8%B1%DB%8C_%D8%A8%D9%87_%D8%B3%D8%A8%DA%A9_%D8%B1%D9%88%D8%B3%D8%AA%D8%A7%DB%8C%DB%8C');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '2fb80e5b-f1cb-47f0-bb87-6fc89d93ef97', 'https://en.wikipedia.org/wiki/The_Family_Reunion', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '2fb80e5b-f1cb-47f0-bb87-6fc89d93ef97')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '2fb80e5b-f1cb-47f0-bb87-6fc89d93ef97' AND url = 'https://en.wikipedia.org/wiki/The_Family_Reunion');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'bdea5755-be8b-4038-a353-e28ed39ff82f', 'https://en.wikipedia.org/wiki/Boris_Godunov_(play)', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'bdea5755-be8b-4038-a353-e28ed39ff82f')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'bdea5755-be8b-4038-a353-e28ed39ff82f' AND url = 'https://en.wikipedia.org/wiki/Boris_Godunov_(play)');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '1a3ae26d-1997-410c-9905-dad4460b309d', 'https://en.wikipedia.org/wiki/The_Life_of_Man', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '1a3ae26d-1997-410c-9905-dad4460b309d')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '1a3ae26d-1997-410c-9905-dad4460b309d' AND url = 'https://en.wikipedia.org/wiki/The_Life_of_Man');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '086c48c6-cd9a-4178-a065-cff955609b6c', 'https://en.wikipedia.org/wiki/Marriage_(play)', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '086c48c6-cd9a-4178-a065-cff955609b6c')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '086c48c6-cd9a-4178-a065-cff955609b6c' AND url = 'https://en.wikipedia.org/wiki/Marriage_(play)');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '017f980e-4120-4d02-a722-1af672fbc5af', 'https://en.wikipedia.org/wiki/The_Living_Corpse', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '017f980e-4120-4d02-a722-1af672fbc5af')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '017f980e-4120-4d02-a722-1af672fbc5af' AND url = 'https://en.wikipedia.org/wiki/The_Living_Corpse');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'ad05e7d3-2df0-40d0-8453-9c03b7a9cadb', 'https://en.wikipedia.org/wiki/Buried_Child', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'ad05e7d3-2df0-40d0-8453-9c03b7a9cadb')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'ad05e7d3-2df0-40d0-8453-9c03b7a9cadb' AND url = 'https://en.wikipedia.org/wiki/Buried_Child');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '3e8544b4-10b0-435d-8128-26aac4c9bb16', 'https://en.wikipedia.org/wiki/Buried_Child', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '3e8544b4-10b0-435d-8128-26aac4c9bb16')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '3e8544b4-10b0-435d-8128-26aac4c9bb16' AND url = 'https://en.wikipedia.org/wiki/Buried_Child');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '132193cb-b01d-4f5f-aff8-71a16433d135', 'https://en.wikipedia.org/wiki/True_West_(play)', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '132193cb-b01d-4f5f-aff8-71a16433d135')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '132193cb-b01d-4f5f-aff8-71a16433d135' AND url = 'https://en.wikipedia.org/wiki/True_West_(play)');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '8f3b6c03-3e4d-4600-8910-17f7542109d5', 'https://en.wikipedia.org/wiki/True_West_(play)', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '8f3b6c03-3e4d-4600-8910-17f7542109d5')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '8f3b6c03-3e4d-4600-8910-17f7542109d5' AND url = 'https://en.wikipedia.org/wiki/True_West_(play)');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '44b6c79b-8bfb-422f-9dce-9a5d3e75de69', 'https://en.wikipedia.org/wiki/Not_I', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '44b6c79b-8bfb-422f-9dce-9a5d3e75de69')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '44b6c79b-8bfb-422f-9dce-9a5d3e75de69' AND url = 'https://en.wikipedia.org/wiki/Not_I');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'c7479ef4-1702-4a36-9ef7-51b99f7b3562', 'https://en.wikipedia.org/wiki/Not_I', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'c7479ef4-1702-4a36-9ef7-51b99f7b3562')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'c7479ef4-1702-4a36-9ef7-51b99f7b3562' AND url = 'https://en.wikipedia.org/wiki/Not_I');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'e8e4a269-816c-4728-9e9f-cd46b50219db', 'https://en.wikipedia.org/wiki/Come_and_Go', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'e8e4a269-816c-4728-9e9f-cd46b50219db')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'e8e4a269-816c-4728-9e9f-cd46b50219db' AND url = 'https://en.wikipedia.org/wiki/Come_and_Go');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'd4da7f40-92c5-4658-8dd0-549b28d230de', 'https://en.wikipedia.org/wiki/Come_and_Go', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'd4da7f40-92c5-4658-8dd0-549b28d230de')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'd4da7f40-92c5-4658-8dd0-549b28d230de' AND url = 'https://en.wikipedia.org/wiki/Come_and_Go');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'fde96455-4c01-4095-8520-19bb21f2bfbe', 'https://fa.wikipedia.org/wiki/%DA%A9%D9%84%D9%87%E2%80%8C%DA%AF%D8%B1%D8%AF%D9%87%D8%A7_%D9%88_%DA%A9%D9%84%D9%87%E2%80%8C%D8%AA%DB%8C%D8%B2%D9%87%D8%A7', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'fde96455-4c01-4095-8520-19bb21f2bfbe')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'fde96455-4c01-4095-8520-19bb21f2bfbe' AND url = 'https://fa.wikipedia.org/wiki/%DA%A9%D9%84%D9%87%E2%80%8C%DA%AF%D8%B1%D8%AF%D9%87%D8%A7_%D9%88_%DA%A9%D9%84%D9%87%E2%80%8C%D8%AA%DB%8C%D8%B2%D9%87%D8%A7');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'd06271f8-a37c-450b-b8f3-4d6fbe4d9cd4', 'https://fa.wikipedia.org/wiki/%D8%B1%DB%8C%DA%86%D8%A7%D8%B1%D8%AF_%D8%B3%D9%88%D9%85_(%D9%86%D9%85%D8%A7%DB%8C%D8%B4%D9%86%D8%A7%D9%85%D9%87)', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'd06271f8-a37c-450b-b8f3-4d6fbe4d9cd4')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'd06271f8-a37c-450b-b8f3-4d6fbe4d9cd4' AND url = 'https://fa.wikipedia.org/wiki/%D8%B1%DB%8C%DA%86%D8%A7%D8%B1%D8%AF_%D8%B3%D9%88%D9%85_(%D9%86%D9%85%D8%A7%DB%8C%D8%B4%D9%86%D8%A7%D9%85%D9%87)');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '374f9531-aaab-411d-89a1-4b0e2631877a', 'https://fa.wikipedia.org/wiki/%D8%B1%DB%8C%DA%86%D8%A7%D8%B1%D8%AF_%D8%B3%D9%88%D9%85_(%D9%86%D9%85%D8%A7%DB%8C%D8%B4%D9%86%D8%A7%D9%85%D9%87)', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '374f9531-aaab-411d-89a1-4b0e2631877a')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '374f9531-aaab-411d-89a1-4b0e2631877a' AND url = 'https://fa.wikipedia.org/wiki/%D8%B1%DB%8C%DA%86%D8%A7%D8%B1%D8%AF_%D8%B3%D9%88%D9%85_(%D9%86%D9%85%D8%A7%DB%8C%D8%B4%D9%86%D8%A7%D9%85%D9%87)');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'a558a1b2-f31f-4bdc-940b-ba67bb64abb3', 'https://fa.wikipedia.org/wiki/%D8%B1%DB%8C%DA%86%D8%A7%D8%B1%D8%AF_%D8%B3%D9%88%D9%85_(%D9%86%D9%85%D8%A7%DB%8C%D8%B4%D9%86%D8%A7%D9%85%D9%87)', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'a558a1b2-f31f-4bdc-940b-ba67bb64abb3')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'a558a1b2-f31f-4bdc-940b-ba67bb64abb3' AND url = 'https://fa.wikipedia.org/wiki/%D8%B1%DB%8C%DA%86%D8%A7%D8%B1%D8%AF_%D8%B3%D9%88%D9%85_(%D9%86%D9%85%D8%A7%DB%8C%D8%B4%D9%86%D8%A7%D9%85%D9%87)');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '61d32612-5705-44e1-9763-2588be86f557', 'https://fa.wikipedia.org/wiki/%D8%B3%D9%87_%D8%B2%D9%86_%D8%A8%D9%84%D9%86%D8%AF%D8%A8%D8%A7%D9%84%D8%A7', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '61d32612-5705-44e1-9763-2588be86f557')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '61d32612-5705-44e1-9763-2588be86f557' AND url = 'https://fa.wikipedia.org/wiki/%D8%B3%D9%87_%D8%B2%D9%86_%D8%A8%D9%84%D9%86%D8%AF%D8%A8%D8%A7%D9%84%D8%A7');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '4c5f3205-d8ba-4e74-b248-dfba2e62c8d2', 'https://en.wikipedia.org/wiki/A_Place_with_the_Pigs', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '4c5f3205-d8ba-4e74-b248-dfba2e62c8d2')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '4c5f3205-d8ba-4e74-b248-dfba2e62c8d2' AND url = 'https://en.wikipedia.org/wiki/A_Place_with_the_Pigs');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '635c5b7b-4014-42fb-a566-b08f2a1e1835', 'https://en.wikipedia.org/wiki/The_Last_Yankee', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '635c5b7b-4014-42fb-a566-b08f2a1e1835')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '635c5b7b-4014-42fb-a566-b08f2a1e1835' AND url = 'https://en.wikipedia.org/wiki/The_Last_Yankee');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'd22ca8ea-13e5-441b-b899-53ec575f9992', 'https://en.wikipedia.org/wiki/Hunger_and_Thirst', 'article', 'Wikipedia'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'd22ca8ea-13e5-441b-b899-53ec575f9992')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'd22ca8ea-13e5-441b-b899-53ec575f9992' AND url = 'https://en.wikipedia.org/wiki/Hunger_and_Thirst');

-- خاکستر بیشتر (Q125352663)
UPDATE public.works
SET title_en = CASE WHEN NULLIF(BTRIM(title_en), '') IS NULL THEN 'Más ceniza' ELSE title_en END
WHERE id = '697f64c5-661c-42f5-8218-49458f615084';

-- پیام‌آور تاریخ (Q16654158)
UPDATE public.works
SET written_year = COALESCE(written_year, 2012),
    written_year_calendar = CASE WHEN written_year IS NULL AND NULLIF(BTRIM(written_year_calendar), '') IS NULL THEN 'gregorian' ELSE written_year_calendar END
WHERE id = '9ca536a5-4997-40cb-abfb-71e39518e3ac';

-- یک روز در موزه (Q3330580)
UPDATE public.works
SET written_year = COALESCE(written_year, 2004),
    written_year_calendar = CASE WHEN written_year IS NULL AND NULLIF(BTRIM(written_year_calendar), '') IS NULL THEN 'gregorian' ELSE written_year_calendar END
WHERE id = 'b90415df-2ad6-458d-aa4c-0627babc410f';

-- فرناندو کراپ این نامه را نوشت (Q15809552)
UPDATE public.works
SET title_en = CASE WHEN NULLIF(BTRIM(title_en), '') IS NULL THEN 'Fernando Krapp Wrote Me This Letter' ELSE title_en END
WHERE id = '6f97308c-c9f0-4c1a-8193-d0fcc4802917';

-- تأخیر (Q116939007)
UPDATE public.works
SET title_en = CASE WHEN NULLIF(BTRIM(title_en), '') IS NULL THEN 'Delay' ELSE title_en END,
    written_year = COALESCE(written_year, 1961),
    written_year_calendar = CASE WHEN written_year IS NULL AND NULLIF(BTRIM(written_year_calendar), '') IS NULL THEN 'gregorian' ELSE written_year_calendar END
WHERE id = '73fe34b5-dd65-4c81-990d-87c1deec7dee';

-- کار خانگی (Q100979924)
UPDATE public.works
SET title_en = CASE WHEN NULLIF(BTRIM(title_en), '') IS NULL THEN 'Homeworker' ELSE title_en END,
    written_year = COALESCE(written_year, 1971),
    written_year_calendar = CASE WHEN written_year IS NULL AND NULLIF(BTRIM(written_year_calendar), '') IS NULL THEN 'gregorian' ELSE written_year_calendar END
WHERE id = '3d3be13b-5767-41dd-849d-f2badf94ae60';

-- فتح‌نامه‌ی کلات (Q26791237)
UPDATE public.works
SET original_title = CASE WHEN NULLIF(BTRIM(original_title), '') IS NULL THEN 'فتحنامه کلات' ELSE original_title END,
    written_year = COALESCE(written_year, 1395),
    written_year_calendar = CASE WHEN written_year IS NULL AND NULLIF(BTRIM(written_year_calendar), '') IS NULL THEN 'solar' ELSE written_year_calendar END
WHERE id = 'bab73ef6-5081-48dd-8d5e-bcce98f1c001';

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '3a13b98e-1396-4df9-82bf-82ed3909d5c2', 'https://fa.wikipedia.org/wiki/%D9%81%D8%AA%D8%AD%D9%86%D8%A7%D9%85%D9%87%E2%80%8C%DB%8C_%DA%A9%D9%84%D8%A7%D8%AA', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '3a13b98e-1396-4df9-82bf-82ed3909d5c2')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '3a13b98e-1396-4df9-82bf-82ed3909d5c2' AND url = 'https://fa.wikipedia.org/wiki/%D9%81%D8%AA%D8%AD%D9%86%D8%A7%D9%85%D9%87%E2%80%8C%DB%8C_%DA%A9%D9%84%D8%A7%D8%AA');

-- شب هزار و یکم (Q20110532)
UPDATE public.works
SET original_title = CASE WHEN NULLIF(BTRIM(original_title), '') IS NULL THEN 'شب هزار و یکم' ELSE original_title END
WHERE id = '8e256770-1349-4b1e-882f-3126c3af9408';

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '0cb12404-447c-4df9-8d3c-7310756fb1ef', 'https://fa.wikipedia.org/wiki/%D8%B4%D8%A8_%D9%87%D8%B2%D8%A7%D8%B1%D9%88%DB%8C%DA%A9%D9%85', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '0cb12404-447c-4df9-8d3c-7310756fb1ef')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '0cb12404-447c-4df9-8d3c-7310756fb1ef' AND url = 'https://fa.wikipedia.org/wiki/%D8%B4%D8%A8_%D9%87%D8%B2%D8%A7%D8%B1%D9%88%DB%8C%DA%A9%D9%85');

-- خاطرات هنرپیشه نقش دوم (Q20110094)
UPDATE public.works
SET original_title = CASE WHEN NULLIF(BTRIM(original_title), '') IS NULL THEN 'خاطرات هنرپیشه نقش دوم' ELSE original_title END
WHERE id = 'bfe3512e-df8c-4c61-acab-ea42dff9ade6';

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '2869b0ed-b03e-400b-9f7b-cb0c5a231eea', 'https://fa.wikipedia.org/wiki/%D8%AE%D8%A7%D8%B7%D8%B1%D8%A7%D8%AA_%D9%87%D9%86%D8%B1%D9%BE%DB%8C%D8%B4%D9%87_%D9%86%D9%82%D8%B4_%D8%AF%D9%88%D9%85', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '2869b0ed-b03e-400b-9f7b-cb0c5a231eea')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '2869b0ed-b03e-400b-9f7b-cb0c5a231eea' AND url = 'https://fa.wikipedia.org/wiki/%D8%AE%D8%A7%D8%B7%D8%B1%D8%A7%D8%AA_%D9%87%D9%86%D8%B1%D9%BE%DB%8C%D8%B4%D9%87_%D9%86%D9%82%D8%B4_%D8%AF%D9%88%D9%85');

-- چهار صندوق (Q16074920)
UPDATE public.works
SET original_title = CASE WHEN NULLIF(BTRIM(original_title), '') IS NULL THEN 'چهار صندوق' ELSE original_title END
WHERE id = '229208a2-eaba-487a-ab52-5ce94276d4f7';

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '80e8b951-b70f-4e86-8fc7-b1f50b7ff0a0', 'https://fa.wikipedia.org/wiki/%DA%86%D9%87%D8%A7%D8%B1_%D8%B5%D9%86%D8%AF%D9%88%D9%82', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '80e8b951-b70f-4e86-8fc7-b1f50b7ff0a0')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '80e8b951-b70f-4e86-8fc7-b1f50b7ff0a0' AND url = 'https://fa.wikipedia.org/wiki/%DA%86%D9%87%D8%A7%D8%B1_%D8%B5%D9%86%D8%AF%D9%88%D9%82');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'bc7fbe82-123e-4013-ae0a-fd09ab626c57', 'https://fa.wikipedia.org/wiki/%DA%86%D9%87%D8%A7%D8%B1_%D8%B5%D9%86%D8%AF%D9%88%D9%82', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'bc7fbe82-123e-4013-ae0a-fd09ab626c57')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'bc7fbe82-123e-4013-ae0a-fd09ab626c57' AND url = 'https://fa.wikipedia.org/wiki/%DA%86%D9%87%D8%A7%D8%B1_%D8%B5%D9%86%D8%AF%D9%88%D9%82');

-- چهارصندوق (Q16074920)
UPDATE public.works
SET original_title = CASE WHEN NULLIF(BTRIM(original_title), '') IS NULL THEN 'چهار صندوق' ELSE original_title END
WHERE id = '63be1a47-dc59-4bc2-986b-d43eb758120f';

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'b943c997-06d3-4c74-b58d-c214123b3f14', 'https://fa.wikipedia.org/wiki/%DA%86%D9%87%D8%A7%D8%B1_%D8%B5%D9%86%D8%AF%D9%88%D9%82', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'b943c997-06d3-4c74-b58d-c214123b3f14')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'b943c997-06d3-4c74-b58d-c214123b3f14' AND url = 'https://fa.wikipedia.org/wiki/%DA%86%D9%87%D8%A7%D8%B1_%D8%B5%D9%86%D8%AF%D9%88%D9%82');

-- هشتمین سفر سندباد (Q20111283)
UPDATE public.works
SET original_title = CASE WHEN NULLIF(BTRIM(original_title), '') IS NULL THEN 'هشتمین سفر سندباد' ELSE original_title END
WHERE id = '8ec81cf9-2b66-4f8d-b9e8-d56a52c414ed';

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'd755c116-644d-4e4b-9b61-c04ca0d56fd2', 'https://fa.wikipedia.org/wiki/%D9%87%D8%B4%D8%AA%D9%85%DB%8C%D9%86_%D8%B3%D9%81%D8%B1_%D8%B3%D9%86%D8%AF%D8%A8%D8%A7%D8%AF', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'd755c116-644d-4e4b-9b61-c04ca0d56fd2')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'd755c116-644d-4e4b-9b61-c04ca0d56fd2' AND url = 'https://fa.wikipedia.org/wiki/%D9%87%D8%B4%D8%AA%D9%85%DB%8C%D9%86_%D8%B3%D9%81%D8%B1_%D8%B3%D9%86%D8%AF%D8%A8%D8%A7%D8%AF');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '3b2d2275-e71e-40b0-b199-77544018bf62', 'https://fa.wikipedia.org/wiki/%D9%87%D8%B4%D8%AA%D9%85%DB%8C%D9%86_%D8%B3%D9%81%D8%B1_%D8%B3%D9%86%D8%AF%D8%A8%D8%A7%D8%AF', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '3b2d2275-e71e-40b0-b199-77544018bf62')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '3b2d2275-e71e-40b0-b199-77544018bf62' AND url = 'https://fa.wikipedia.org/wiki/%D9%87%D8%B4%D8%AA%D9%85%DB%8C%D9%86_%D8%B3%D9%81%D8%B1_%D8%B3%D9%86%D8%AF%D8%A8%D8%A7%D8%AF');

-- مرگ یزدگرد (Q29167267)
UPDATE public.works
SET original_title = CASE WHEN NULLIF(BTRIM(original_title), '') IS NULL THEN 'مرگ یزدگرد' ELSE original_title END
WHERE id = 'b8b35452-499e-40e8-babc-4b2fba1ae8e2';

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'b9ed9017-0ff8-40a4-99d1-b5cdc9fb7ba5', 'https://fa.wikipedia.org/wiki/%D9%85%D8%B1%DA%AF_%DB%8C%D8%B2%D8%AF%DA%AF%D8%B1%D8%AF', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'b9ed9017-0ff8-40a4-99d1-b5cdc9fb7ba5')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'b9ed9017-0ff8-40a4-99d1-b5cdc9fb7ba5' AND url = 'https://fa.wikipedia.org/wiki/%D9%85%D8%B1%DA%AF_%DB%8C%D8%B2%D8%AF%DA%AF%D8%B1%D8%AF');

-- شهر قصه (Q6565053)
UPDATE public.works
SET original_title = CASE WHEN NULLIF(BTRIM(original_title), '') IS NULL THEN 'شهر قصه' ELSE original_title END
WHERE id = '19cf9340-56b2-43ec-9257-888de7509c7d';

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '3834a591-1cdc-4c8c-808a-86e1a4fb371e', 'https://fa.wikipedia.org/wiki/%D8%B4%D9%87%D8%B1_%D9%82%D8%B5%D9%87', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '3834a591-1cdc-4c8c-808a-86e1a4fb371e')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '3834a591-1cdc-4c8c-808a-86e1a4fb371e' AND url = 'https://fa.wikipedia.org/wiki/%D8%B4%D9%87%D8%B1_%D9%82%D8%B5%D9%87');

-- خشک‌سالی و دروغ (Q5962469)
UPDATE public.works
SET original_title = CASE WHEN NULLIF(BTRIM(original_title), '') IS NULL THEN 'خشکسالی و دروغ' ELSE original_title END
WHERE id = '4a2d522f-2511-4b70-8545-a5e07ae04598';

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'fb131ec9-1943-4831-874f-650c6b5c3d78', 'https://fa.wikipedia.org/wiki/%D8%AE%D8%B4%DA%A9%D8%B3%D8%A7%D9%84%DB%8C_%D9%88_%D8%AF%D8%B1%D9%88%D8%BA', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'fb131ec9-1943-4831-874f-650c6b5c3d78')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'fb131ec9-1943-4831-874f-650c6b5c3d78' AND url = 'https://fa.wikipedia.org/wiki/%D8%AE%D8%B4%DA%A9%D8%B3%D8%A7%D9%84%DB%8C_%D9%88_%D8%AF%D8%B1%D9%88%D8%BA');

-- عروسک‌ها (Q16051524)
UPDATE public.works
SET original_title = CASE WHEN NULLIF(BTRIM(original_title), '') IS NULL THEN 'عروسک‌ها' ELSE original_title END,
    title_en = CASE WHEN NULLIF(BTRIM(title_en), '') IS NULL THEN 'The Marionettes' ELSE title_en END,
    written_year = COALESCE(written_year, 1342),
    written_year_calendar = CASE WHEN written_year IS NULL AND NULLIF(BTRIM(written_year_calendar), '') IS NULL THEN 'solar' ELSE written_year_calendar END
WHERE id = '3b4f93f9-dfe6-4c42-a493-18c8c2201160';

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '8e106e59-c93e-4523-8a4e-3265c6080fa7', 'https://fa.wikipedia.org/wiki/%D8%B9%D8%B1%D9%88%D8%B3%DA%A9%E2%80%8C%D9%87%D8%A7_(%D8%A8%D9%87%D8%B1%D8%A7%D9%85_%D8%A8%DB%8C%D8%B6%D8%A7%DB%8C%DB%8C)', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '8e106e59-c93e-4523-8a4e-3265c6080fa7')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '8e106e59-c93e-4523-8a4e-3265c6080fa7' AND url = 'https://fa.wikipedia.org/wiki/%D8%B9%D8%B1%D9%88%D8%B3%DA%A9%E2%80%8C%D9%87%D8%A7_(%D8%A8%D9%87%D8%B1%D8%A7%D9%85_%D8%A8%DB%8C%D8%B6%D8%A7%DB%8C%DB%8C)');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'c6a96858-e66e-4c8e-b1dd-ff4b64ac7710', 'https://fa.wikipedia.org/wiki/%D8%B9%D8%B1%D9%88%D8%B3%DA%A9%E2%80%8C%D9%87%D8%A7_(%D8%A8%D9%87%D8%B1%D8%A7%D9%85_%D8%A8%DB%8C%D8%B6%D8%A7%DB%8C%DB%8C)', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'c6a96858-e66e-4c8e-b1dd-ff4b64ac7710')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'c6a96858-e66e-4c8e-b1dd-ff4b64ac7710' AND url = 'https://fa.wikipedia.org/wiki/%D8%B9%D8%B1%D9%88%D8%B3%DA%A9%E2%80%8C%D9%87%D8%A7_(%D8%A8%D9%87%D8%B1%D8%A7%D9%85_%D8%A8%DB%8C%D8%B6%D8%A7%DB%8C%DB%8C)');

-- غروب در دیاری غریب (Q16049698)
UPDATE public.works
SET original_title = CASE WHEN NULLIF(BTRIM(original_title), '') IS NULL THEN 'غروب در دیاری غریب' ELSE original_title END
WHERE id = 'c3fdf0ae-d4cc-4bdd-89f3-c8507872ddde';

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '89c1dfe2-18cd-456d-9074-5ea8113deda3', 'https://fa.wikipedia.org/wiki/%D8%BA%D8%B1%D9%88%D8%A8_%D8%AF%D8%B1_%D8%AF%DB%8C%D8%A7%D8%B1%DB%8C_%D8%BA%D8%B1%DB%8C%D8%A8', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '89c1dfe2-18cd-456d-9074-5ea8113deda3')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '89c1dfe2-18cd-456d-9074-5ea8113deda3' AND url = 'https://fa.wikipedia.org/wiki/%D8%BA%D8%B1%D9%88%D8%A8_%D8%AF%D8%B1_%D8%AF%DB%8C%D8%A7%D8%B1%DB%8C_%D8%BA%D8%B1%DB%8C%D8%A8');

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'bf151df7-dcd4-423f-bfb9-15bd5cab81ca', 'https://fa.wikipedia.org/wiki/%D8%BA%D8%B1%D9%88%D8%A8_%D8%AF%D8%B1_%D8%AF%DB%8C%D8%A7%D8%B1%DB%8C_%D8%BA%D8%B1%DB%8C%D8%A8', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'bf151df7-dcd4-423f-bfb9-15bd5cab81ca')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'bf151df7-dcd4-423f-bfb9-15bd5cab81ca' AND url = 'https://fa.wikipedia.org/wiki/%D8%BA%D8%B1%D9%88%D8%A8_%D8%AF%D8%B1_%D8%AF%DB%8C%D8%A7%D8%B1%DB%8C_%D8%BA%D8%B1%DB%8C%D8%A8');

-- ساحل نجات (Q20110368)
UPDATE public.works
SET original_title = CASE WHEN NULLIF(BTRIM(original_title), '') IS NULL THEN 'ساحل نجات' ELSE original_title END
WHERE id = '1c5040b6-0532-4cc9-b681-2b1413726a33';

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'cf3f835d-1c28-44c6-bd6c-a60a78f4b487', 'https://fa.wikipedia.org/wiki/%D8%B3%D8%A7%D8%AD%D9%84_%D9%86%D8%AC%D8%A7%D8%AA', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'cf3f835d-1c28-44c6-bd6c-a60a78f4b487')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'cf3f835d-1c28-44c6-bd6c-a60a78f4b487' AND url = 'https://fa.wikipedia.org/wiki/%D8%B3%D8%A7%D8%AD%D9%84_%D9%86%D8%AC%D8%A7%D8%AA');

-- در حضور باد (Q20110185)
UPDATE public.works
SET original_title = CASE WHEN NULLIF(BTRIM(original_title), '') IS NULL THEN 'در حضور باد' ELSE original_title END
WHERE id = '50e0e35b-c26b-4617-b0f2-120e0f23772c';

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '8e58e2b7-cf7a-4ce2-bfc5-37d0cfa4130f', 'https://fa.wikipedia.org/wiki/%D8%AF%D8%B1_%D8%AD%D8%B6%D9%88%D8%B1_%D8%A8%D8%A7%D8%AF', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '8e58e2b7-cf7a-4ce2-bfc5-37d0cfa4130f')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '8e58e2b7-cf7a-4ce2-bfc5-37d0cfa4130f' AND url = 'https://fa.wikipedia.org/wiki/%D8%AF%D8%B1_%D8%AD%D8%B6%D9%88%D8%B1_%D8%A8%D8%A7%D8%AF');

-- گمشدگان (Q20111003)
UPDATE public.works
SET original_title = CASE WHEN NULLIF(BTRIM(original_title), '') IS NULL THEN 'گمشدگان' ELSE original_title END
WHERE id = 'fbce497c-2d2d-43e5-8665-7bd1b44652a3';

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '79e5e8bc-f767-4f4d-a4bd-f412e842f47b', 'https://fa.wikipedia.org/wiki/%DA%AF%D9%85%D8%B4%D8%AF%DA%AF%D8%A7%D9%86_(%D9%86%D9%85%D8%A7%DB%8C%D8%B4%D9%86%D8%A7%D9%85%D9%87)', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '79e5e8bc-f767-4f4d-a4bd-f412e842f47b')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '79e5e8bc-f767-4f4d-a4bd-f412e842f47b' AND url = 'https://fa.wikipedia.org/wiki/%DA%AF%D9%85%D8%B4%D8%AF%DA%AF%D8%A7%D9%86_(%D9%86%D9%85%D8%A7%DB%8C%D8%B4%D9%86%D8%A7%D9%85%D9%87)');

-- فعل (Q85973526)
UPDATE public.works
SET original_title = CASE WHEN NULLIF(BTRIM(original_title), '') IS NULL THEN 'فعل' ELSE original_title END,
    title_en = CASE WHEN NULLIF(BTRIM(title_en), '') IS NULL THEN 'Fiʻl' ELSE title_en END,
    written_year = COALESCE(written_year, 1395),
    written_year_calendar = CASE WHEN written_year IS NULL AND NULLIF(BTRIM(written_year_calendar), '') IS NULL THEN 'solar' ELSE written_year_calendar END
WHERE id = '5542b0ec-c25a-4a93-819d-4a6da2bf8342';

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT 'ccf3de44-b7ed-41aa-829e-179cab4d4607', 'https://fa.wikipedia.org/wiki/%D9%81%D8%B9%D9%84_(%D9%86%D9%85%D8%A7%DB%8C%D8%B4)', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = 'ccf3de44-b7ed-41aa-829e-179cab4d4607')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = 'ccf3de44-b7ed-41aa-829e-179cab4d4607' AND url = 'https://fa.wikipedia.org/wiki/%D9%81%D8%B9%D9%84_(%D9%86%D9%85%D8%A7%DB%8C%D8%B4)');

-- پرده‌ی نئی (Q109552432)
UPDATE public.works
SET original_title = CASE WHEN NULLIF(BTRIM(original_title), '') IS NULL THEN 'پرده‌ی نئی' ELSE original_title END
WHERE id = '4cfc565c-6b43-49c6-92d7-053faaca885a';

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '77f450c4-a897-4da4-abd0-aa3965fac05d', 'https://fa.wikipedia.org/wiki/%D9%BE%D8%B1%D8%AF%D9%87%E2%80%8C%DB%8C_%D9%86%D8%A6%DB%8C', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '77f450c4-a897-4da4-abd0-aa3965fac05d')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '77f450c4-a897-4da4-abd0-aa3965fac05d' AND url = 'https://fa.wikipedia.org/wiki/%D9%BE%D8%B1%D8%AF%D9%87%E2%80%8C%DB%8C_%D9%86%D8%A6%DB%8C');

-- آوازهای ننه آرسو (Q25424756)
UPDATE public.works
SET original_title = CASE WHEN NULLIF(BTRIM(original_title), '') IS NULL THEN 'آوازهای ننه آرسو' ELSE original_title END
WHERE id = '426f0138-9b75-4670-8304-7a576d903e69';

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '1d847770-cc6a-47f0-b51f-6a58254142af', 'https://fa.wikipedia.org/wiki/%D8%A2%D9%88%D8%A7%D8%B2%D9%87%D8%A7%DB%8C_%D9%86%D9%86%D9%87_%D8%A2%D8%B1%D8%B3%D9%88', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '1d847770-cc6a-47f0-b51f-6a58254142af')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '1d847770-cc6a-47f0-b51f-6a58254142af' AND url = 'https://fa.wikipedia.org/wiki/%D8%A2%D9%88%D8%A7%D8%B2%D9%87%D8%A7%DB%8C_%D9%86%D9%86%D9%87_%D8%A2%D8%B1%D8%B3%D9%88');

-- پرده‌خانه (Q20109844)
UPDATE public.works
SET original_title = CASE WHEN NULLIF(BTRIM(original_title), '') IS NULL THEN 'پرده‌خانه' ELSE original_title END
WHERE id = 'b2e2c924-efe8-44e1-9893-e20dfffd89de';

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '7ea7d152-eb92-47da-b6ba-bad7993a58b9', 'https://fa.wikipedia.org/wiki/%D9%BE%D8%B1%D8%AF%D9%87%E2%80%8C%D8%AE%D8%A7%D9%86%D9%87', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '7ea7d152-eb92-47da-b6ba-bad7993a58b9')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '7ea7d152-eb92-47da-b6ba-bad7993a58b9' AND url = 'https://fa.wikipedia.org/wiki/%D9%BE%D8%B1%D8%AF%D9%87%E2%80%8C%D8%AE%D8%A7%D9%86%D9%87');

-- آونگ خاطره‌های ما (Q5948436)
UPDATE public.works
SET original_title = CASE WHEN NULLIF(BTRIM(original_title), '') IS NULL THEN 'آونگ خاطره‌های ما' ELSE original_title END
WHERE id = '5a9f2ead-a0a0-455e-a446-0ece35d2adae';

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '15d436fc-a88e-4895-9c14-7a90ea602042', 'https://fa.wikipedia.org/wiki/%D8%A2%D9%88%D9%86%DA%AF_%D8%AE%D8%A7%D8%B7%D8%B1%D9%87%E2%80%8C%D9%87%D8%A7%DB%8C_%D9%85%D8%A7', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '15d436fc-a88e-4895-9c14-7a90ea602042')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '15d436fc-a88e-4895-9c14-7a90ea602042' AND url = 'https://fa.wikipedia.org/wiki/%D8%A2%D9%88%D9%86%DA%AF_%D8%AE%D8%A7%D8%B7%D8%B1%D9%87%E2%80%8C%D9%87%D8%A7%DB%8C_%D9%85%D8%A7');

-- سیاوش‌خوانی (Q97207519)
UPDATE public.works
SET original_title = CASE WHEN NULLIF(BTRIM(original_title), '') IS NULL THEN 'سیاوش‌خوانی' ELSE original_title END
WHERE id = 'a98a2830-280f-4f9e-bca3-96370877f42e';

INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
SELECT '50ab3d0f-57fb-47f6-8695-a79998aaefdc', 'https://fa.wikipedia.org/wiki/%D8%B3%DB%8C%D8%A7%D9%88%D8%B4%E2%80%8C%D8%AE%D9%88%D8%A7%D9%86%DB%8C', 'article', 'ویکی‌پدیا (فارسی)'
WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '50ab3d0f-57fb-47f6-8695-a79998aaefdc')
  AND NOT EXISTS (SELECT 1 FROM public.external_references WHERE farsi_edition_id = '50ab3d0f-57fb-47f6-8695-a79998aaefdc' AND url = 'https://fa.wikipedia.org/wiki/%D8%B3%DB%8C%D8%A7%D9%88%D8%B4%E2%80%8C%D8%AE%D9%88%D8%A7%D9%86%DB%8C');

COMMIT;
