-- ============================================================================
-- Migration: 20261209030000_fix_zwnj_across_catalog_fields.sql
-- Fix missing ZWNJs (نیم‌فاصله) across taxonomy, works, books, and farsi_editions
-- (title_fa, collection_title, synopsis) and align محمد چرم‌شیر -> محمد چرمشیر
-- with person_profiles.
-- ============================================================================

-- 1. taxonomy.label_fa
UPDATE public.taxonomy
SET label_fa = 'چندشخصیتی'
WHERE label_fa = 'چند شخصیتی';

-- 2. works.playwright_fa (align محمد چرم‌شیر -> محمد چرمشیر to match person_profiles)
UPDATE public.works
SET playwright_fa = array_replace(playwright_fa, 'محمد چرم‌شیر', 'محمد چرمشیر')
WHERE 'محمد چرم‌شیر' = ANY(playwright_fa);

-- 3. books.title_fa (update before farsi_editions so collection sync trigger sees matching titles)
UPDATE public.books
SET title_fa = CASE title_fa
  WHEN 'پله های یک نردبان' THEN 'پله‌های یک نردبان'
  WHEN 'چشمهایت را ببند و به انگلستان فکر کن' THEN 'چشم‌هایت را ببند و به انگلستان فکر کن'
  WHEN 'اثر پرتوهای گاما بر روی گل‌های همیشه بهارِ ساکنانِ کرۀ ماه' THEN 'اثر پرتوهای گاما بر روی گل‌های همیشه‌بهارِ ساکنانِ کرۀ ماه'
  WHEN 'گفت و گوی ناتمام' THEN 'گفت‌وگوی ناتمام'
  WHEN 'نغمه سرای دوره گرد' THEN 'نغمه‌سرای دوره‌گرد'
  WHEN 'از بامداد تا نیمه شب' THEN 'از بامداد تا نیمه‌شب'
  WHEN 'از نیمه راه یک صحنه' THEN 'از نیمه‌راه یک صحنه'
  WHEN 'آتش افروزان' THEN 'آتش‌افروزان'
  WHEN 'آتش فروزان' THEN 'آتش‌فروزان'
  WHEN 'خانه روشنی' THEN 'خانه‌روشنی'
  WHEN 'سه نمایشنامه تک پرده' THEN 'سه نمایشنامه تک‌پرده'
  WHEN 'هفت نمایشنامه تک پرده‌ای' THEN 'هفت نمایشنامه تک‌پرده‌ای'
  WHEN 'درون و ناخوانده دو نمایشنامه تک پرده‌ای' THEN 'درون و ناخوانده دو نمایشنامه تک‌پرده‌ای'
  WHEN 'نمایش‌های خوش آیند جلد اول' THEN 'نمایش‌های خوش‌آیند جلد اول'
  WHEN 'مجموعه‌ی نمایش‌نامه‌های قرن ۲۱' THEN 'مجموعه‌ی نمایشنامه‌های قرن ۲۱'
  ELSE title_fa
END
WHERE title_fa IN (
  'پله های یک نردبان',
  'چشمهایت را ببند و به انگلستان فکر کن',
  'اثر پرتوهای گاما بر روی گل‌های همیشه بهارِ ساکنانِ کرۀ ماه',
  'گفت و گوی ناتمام',
  'نغمه سرای دوره گرد',
  'از بامداد تا نیمه شب',
  'از نیمه راه یک صحنه',
  'آتش افروزان',
  'آتش فروزان',
  'خانه روشنی',
  'سه نمایشنامه تک پرده',
  'هفت نمایشنامه تک پرده‌ای',
  'درون و ناخوانده دو نمایشنامه تک پرده‌ای',
  'نمایش‌های خوش آیند جلد اول',
  'مجموعه‌ی نمایش‌نامه‌های قرن ۲۱'
);

-- 4. farsi_editions.title_fa
UPDATE public.farsi_editions
SET title_fa = CASE title_fa
  WHEN 'گفت و گوی ناتمام' THEN 'گفت‌وگوی ناتمام'
  WHEN 'خانم کفشدوزک شگفت انگیز' THEN 'خانم کفشدوزک شگفت‌انگیز'
  WHEN 'نغمه سرای دوره گرد' THEN 'نغمه‌سرای دوره‌گرد'
  WHEN 'مرد برهنه و مرد فراگ پوش' THEN 'مرد برهنه و مرد فراگ‌پوش'
  WHEN 'از بامداد تا نیمه شب' THEN 'از بامداد تا نیمه‌شب'
  WHEN 'از نیمه راه یک صحنه' THEN 'از نیمه‌راه یک صحنه'
  WHEN 'آتش افروزان' THEN 'آتش‌افروزان'
  WHEN 'آتش فروزان' THEN 'آتش‌فروزان'
  WHEN 'خانه روشنی' THEN 'خانه‌روشنی'
  ELSE title_fa
END
WHERE title_fa IN (
  'گفت و گوی ناتمام',
  'خانم کفشدوزک شگفت انگیز',
  'نغمه سرای دوره گرد',
  'مرد برهنه و مرد فراگ پوش',
  'از بامداد تا نیمه شب',
  'از نیمه راه یک صحنه',
  'آتش افروزان',
  'آتش فروزان',
  'خانه روشنی'
);

-- 5. farsi_editions.collection_title
UPDATE public.farsi_editions
SET collection_title = CASE collection_title
  WHEN 'خانه روشنی' THEN 'خانه‌روشنی'
  WHEN 'سه نمایشنامه تک پرده' THEN 'سه نمایشنامه تک‌پرده'
  WHEN 'هفت نمایشنامه تک پرده‌ای' THEN 'هفت نمایشنامه تک‌پرده‌ای'
  WHEN 'درون و ناخوانده دو نمایشنامه تک پرده‌ای' THEN 'درون و ناخوانده دو نمایشنامه تک‌پرده‌ای'
  WHEN 'نمایش‌های خوش آیند جلد اول' THEN 'نمایش‌های خوش‌آیند جلد اول'
  WHEN 'مجموعه‌ی نمایش‌نامه‌های قرن ۲۱' THEN 'مجموعه‌ی نمایشنامه‌های قرن ۲۱'
  ELSE collection_title
END
WHERE collection_title IN (
  'خانه روشنی',
  'سه نمایشنامه تک پرده',
  'هفت نمایشنامه تک پرده‌ای',
  'درون و ناخوانده دو نمایشنامه تک پرده‌ای',
  'نمایش‌های خوش آیند جلد اول',
  'مجموعه‌ی نمایش‌نامه‌های قرن ۲۱'
);

-- 6. farsi_editions.synopsis (targeted ZWNJ fixes)
UPDATE public.farsi_editions
SET synopsis =
  replace(
  replace(
  replace(
  replace(
  replace(
  replace(
  replace(
  replace(
  replace(
  replace(
  replace(
  replace(
  replace(
  replace(
  replace(
  replace(
  replace(
  replace(
  replace(
  replace(
  replace(
  replace(
  replace(
  replace(
  replace(
  replace(
  replace(
  replace(
  replace(
  replace(
  replace(
  replace(
  replace(
    synopsis,
    'بحث برانگیزترین', 'بحث‌برانگیزترین'),
    'قرار میگیرد', 'قرار می‌گیرد'),
    'چند وجهی', 'چندوجهی'),
    'بی اندازه', 'بی‌اندازه'),
    'تجربه اندوزی', 'تجربه‌اندوزی'),
    'داستان نویسی', 'داستان‌نویسی'),
    'سخت کوشانه', 'سخت‌کوشانه'),
    'عزلت نشینی', 'عزلت‌نشینی'),
    'سلطه جویی', 'سلطه‌جویی'),
    'عظمت خواهی', 'عظمت‌خواهی'),
    'عشرت طلبی', 'عشرت‌طلبی'),
    'شهوت رانی', 'شهوت‌رانی'),
    'بازی نویس', 'بازی‌نویس'),
    'شیرازه بند', 'شیرازه‌بند'),
    'فرم بند', 'فرم‌بند'),
    'نمایشنامه نویس', 'نمایشنامه‌نویس'),
    'میدهد', 'می‌دهد'),
    'یکشنبه ها', 'یکشنبه‌ها'),
    'نغمه سرای دوره گرد', 'نغمه‌سرای دوره‌گرد'),
    'نمیخواست', 'نمی‌خواست'),
    'میدانست', 'می‌دانست'),
    'سخت کوشی', 'سخت‌کوشی'),
    'مهمترین', 'مهم‌ترین'),
    'چهره ی', 'چهره‌ی'),
    'نیمه ی', 'نیمه‌ی'),
    'سده ی', 'سده‌ی'),
    'علاقه اش', 'علاقه‌اش'),
    'حکایت گونه‌هایی', 'حکایت‌گونه‌هایی'),
    'میرسد', 'می‌رسد'),
    'حکایت نویسی', 'حکایت‌نویسی'),
    'شناخته شده', 'شناخته‌شده'),
    'درون مایه‌ی', 'درون‌مایه‌ی'),
    'ترحم آمیزی', 'ترحم‌آمیزی')
WHERE synopsis IS NOT NULL
  AND (
    synopsis LIKE '%بحث برانگیزترین%'
    OR synopsis LIKE '%قرار میگیرد%'
    OR synopsis LIKE '%چند وجهی%'
    OR synopsis LIKE '%بی اندازه%'
    OR synopsis LIKE '%تجربه اندوزی%'
    OR synopsis LIKE '%داستان نویسی%'
    OR synopsis LIKE '%سخت کوشانه%'
    OR synopsis LIKE '%عزلت نشینی%'
    OR synopsis LIKE '%سلطه جویی%'
    OR synopsis LIKE '%عظمت خواهی%'
    OR synopsis LIKE '%عشرت طلبی%'
    OR synopsis LIKE '%شهوت رانی%'
    OR synopsis LIKE '%بازی نویس%'
    OR synopsis LIKE '%شیرازه بند%'
    OR synopsis LIKE '%فرم بند%'
    OR synopsis LIKE '%نمایشنامه نویس%'
    OR synopsis LIKE '%میدهد%'
    OR synopsis LIKE '%یکشنبه ها%'
    OR synopsis LIKE '%نغمه سرای دوره گرد%'
    OR synopsis LIKE '%نمیخواست%'
    OR synopsis LIKE '%میدانست%'
    OR synopsis LIKE '%سخت کوشی%'
    OR synopsis LIKE '%مهمترین%'
    OR synopsis LIKE '%چهره ی%'
    OR synopsis LIKE '%نیمه ی%'
    OR synopsis LIKE '%سده ی%'
    OR synopsis LIKE '%علاقه اش%'
    OR synopsis LIKE '%حکایت گونه‌هایی%'
    OR synopsis LIKE '%میرسد%'
    OR synopsis LIKE '%حکایت نویسی%'
    OR synopsis LIKE '%شناخته شده%'
    OR synopsis LIKE '%درون مایه‌ی%'
    OR synopsis LIKE '%ترحم آمیزی%'
  );
