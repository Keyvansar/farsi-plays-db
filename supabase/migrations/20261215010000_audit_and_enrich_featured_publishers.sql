-- ============================================================================
-- Migration: 20261215010000_audit_and_enrich_featured_publishers.sql
-- Publisher Catalog Audit & Enrichment (Flash subagent audit + cross-check):
--   1. Seed verified publisher_profiles for 6 prominent unprofiled publishers
--      (نشر نی، نشر نوروز هنر، نشر هرمس، نشر مشکی، انتشارات امیرکبیر، انتشارات تجربه)
--      and update verified official website URLs for نمایش، مروارید، چشمه، علمی و فرهنگی.
--   2. Non-destructive metadata backfill (year, pages, ISBN) on existing
--      books and farsi_editions where currently NULL.
--   3. Fix ققنوس's «آخربازی، در انتظار گودو» collection record and idempotently
--      import verified missing books and stage plays across audited publishers.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Seed & update verified publisher_profiles
-- ----------------------------------------------------------------------------
INSERT INTO public.publisher_profiles (
  publisher_name,
  publisher_name_norm,
  description,
  city,
  founded_year,
  website_url
)
SELECT
  public.canonicalize_publisher_name(p.publisher),
  public.normalize_farsi_text(public.canonicalize_publisher_name(p.publisher)),
  p.description,
  p.city,
  p.founded_year,
  p.website_url
FROM jsonb_to_recordset($pubprofiles$
[
  {
    "publisher": "نشر نی",
    "description": "از ناشران معتبر و باسابقه ایران در حوزه‌های علوم انسانی، ادبیات و هنر؛ ناشر مجموعه شاخص «جهان نمایش» و آثار نمایشنامه‌نویسان برجسته ایران و جهان.",
    "city": "تهران",
    "founded_year": "۱۳۶۳",
    "website_url": "https://nashreney.com"
  },
  {
    "publisher": "نشر نوروز هنر",
    "description": "مؤسسه فرهنگی هنری و ناشر تخصصی در حوزه تئاتر، هنرهای نمایشی و ادبیات؛ منتشرکننده مجموعه «متن اجرا» و نمایشنامه‌های معاصر و عروسکی.",
    "city": "تهران",
    "founded_year": "۱۳۷۶",
    "website_url": null
  },
  {
    "publisher": "نشر هرمس",
    "description": "ناشر شناخته‌شده در حوزه‌های فلسفه، اندیشه، ادبیات و هنر؛ منتشرکننده گزیده مهمی از نمایشنامه‌های کلاسیک و مدرن جهان به‌ویژه از ادبیات روسیه و اروپا.",
    "city": "تهران",
    "founded_year": "۱۳۷۵",
    "website_url": "https://hermespub.ir"
  },
  {
    "publisher": "نشر مشکی",
    "description": "ناشر مستقل در حوزه دیزاین، هنر، شعر، سینما و تئاتر با رویکرد ویژه به طراحی و کیفیت بصری کتاب؛ ناشر شماری از نمایشنامه‌های مدرن جهان.",
    "city": "تهران",
    "founded_year": "۱۳۸۲",
    "website_url": "https://meshkipublication.com"
  },
  {
    "publisher": "انتشارات امیرکبیر",
    "description": "از قدیمی‌ترین و بزرگ‌ترین مؤسسات انتشاراتی ایران؛ ناشر چاپ‌های نخست و کلاسیک بسیاری از نمایشنامه‌های برجسته معاصر ایران و آثار دراماتیک جهان.",
    "city": "تهران",
    "founded_year": "۱۳۲۸",
    "website_url": "https://amirkabirpub.ir"
  },
  {
    "publisher": "انتشارات تجربه",
    "description": "ناشر فعال در حوزه ادبیات و هنرهای نمایشی؛ منتشرکننده نمایشنامه‌های کوتاه و معاصر جهان در مجموعه «تجربه‌های کوتاه» با ترجمه مترجمان سرشناس تئاتر.",
    "city": "تهران",
    "founded_year": "۱۳۷۳",
    "website_url": null
  }
]
$pubprofiles$) AS p(
  publisher text,
  description text,
  city text,
  founded_year text,
  website_url text
)
ON CONFLICT (publisher_name_norm) DO UPDATE SET
  description  = COALESCE(NULLIF(btrim(public.publisher_profiles.description), ''), EXCLUDED.description),
  city         = COALESCE(NULLIF(btrim(public.publisher_profiles.city), ''), EXCLUDED.city),
  founded_year = COALESCE(NULLIF(btrim(public.publisher_profiles.founded_year), ''), EXCLUDED.founded_year),
  website_url  = COALESCE(NULLIF(btrim(public.publisher_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at   = now();

-- Update verified/broken official website URLs on existing featured profiles
UPDATE public.publisher_profiles
SET website_url = 'https://namayeshpub.theater.ir', updated_at = now()
WHERE public.normalize_publisher_key(publisher_name) = 'نمایش'
  AND (website_url IS NULL OR btrim(website_url) = '');

UPDATE public.publisher_profiles
SET website_url = 'https://morvarid.pub', updated_at = now()
WHERE public.normalize_publisher_key(publisher_name) = 'مروارید'
  AND (website_url IS NULL OR btrim(website_url) = '' OR website_url = 'https://morvarid-pub.com');

UPDATE public.publisher_profiles
SET website_url = 'https://chshmh.com', updated_at = now()
WHERE public.normalize_publisher_key(publisher_name) = 'چشمه'
  AND (website_url IS NULL OR btrim(website_url) = '' OR website_url = 'https://cheshmeh.ir');

UPDATE public.publisher_profiles
SET website_url = 'https://elmifarhangipub.com', updated_at = now()
WHERE public.normalize_publisher_key(publisher_name) = 'علمی و فرهنگی'
  AND (website_url IS NULL OR btrim(website_url) = '' OR website_url = 'https://elmifarhangi.ir');

-- ----------------------------------------------------------------------------
-- 2. Upgrade ققنوس «آخربازی» (978-964-311-371-1) to its 2-play collection
-- ----------------------------------------------------------------------------
DO $fix_qoqnoos_collection$
DECLARE
  v_book_id uuid;
BEGIN
  SELECT b.id INTO v_book_id
  FROM public.books b
  WHERE public.normalize_publisher_key(b.publisher) = 'ققنوس'
    AND b.isbn = '978-964-311-371-1'
  LIMIT 1;

  IF v_book_id IS NOT NULL THEN
    UPDATE public.books
    SET
      title_fa               = 'آخربازی، در انتظار گودو',
      is_collection          = true,
      publication_year_solar = COALESCE(publication_year_solar, 1386),
      total_page_count       = COALESCE(total_page_count, 216)
    WHERE id = v_book_id;

    UPDATE public.farsi_editions
    SET
      is_in_collection       = true,
      collection_title       = 'آخربازی، در انتظار گودو',
      position_in_book       = COALESCE(position_in_book, 1),
      page_count             = NULL,
      publication_year_solar = COALESCE(publication_year_solar, 1386)
    WHERE book_id = v_book_id
      AND public.normalize_farsi_search_key(title_fa) = public.normalize_farsi_search_key('آخربازی');
  END IF;
END;
$fix_qoqnoos_collection$;

-- ----------------------------------------------------------------------------
-- 3. Non-destructive metadata backfill for existing books & editions
-- ----------------------------------------------------------------------------
DO $backfill_meta$
DECLARE
  v_bf        RECORD;
  v_pub_key   text;
BEGIN
  FOR v_bf IN
    SELECT * FROM jsonb_to_recordset($bfdata$
[{"publisher": "انتشارات ققنوس", "book_title": "آخربازی", "edition_title_fa": "آخربازی", "year": 1386, "pages": 216, "isbn": "978-964-311-371-1"}, {"publisher": "انتشارات ققنوس", "book_title": "ویتسک", "edition_title_fa": "ویتسک", "year": 1384, "pages": 112, "isbn": "978-964-311-596-8"}, {"publisher": "انتشارات ققنوس", "book_title": "توراندخت", "edition_title_fa": "توراندخت", "year": 1356, "pages": null, "isbn": null}, {"publisher": "فرهنگ نشر نو", "book_title": "دن کامیلو", "edition_title_fa": "دن کامیلو", "year": 1397, "pages": 119, "isbn": "978-600-8547-64-8"}, {"publisher": "فرهنگ نشر نو", "book_title": "دیر راهبان", "edition_title_fa": "دیر راهبان", "year": 1397, "pages": null, "isbn": "978-600-8547-69-3"}, {"publisher": "فرهنگ نشر نو", "book_title": "عصر معصومیت", "edition_title_fa": "عصر معصومیت", "year": 1397, "pages": 56, "isbn": "978-600-8547-72-3"}, {"publisher": "فرهنگ نشر نو", "book_title": "یوزف‌کا", "edition_title_fa": "یوزف‌کا", "year": 1397, "pages": null, "isbn": "978-600-8547-86-0"}, {"publisher": "نشر اختران", "book_title": "پل", "edition_title_fa": "پل", "year": 1396, "pages": 81, "isbn": "978-964-207-099-2"}, {"publisher": "نشر اختران", "book_title": "یه کلیک کوچولو و دو نمایشنامه دیگر", "edition_title_fa": "یه کلیک کوچولو", "year": 1396, "pages": 85, "isbn": "978-964-207-105-0"}, {"publisher": "نشر اختران", "book_title": "سه نمایشنامه", "edition_title_fa": null, "year": 1396, "pages": 131, "isbn": "978-964-207-134-0"}, {"publisher": "نشر اختران", "book_title": "دو نمایشنامه", "edition_title_fa": null, "year": 1396, "pages": 96, "isbn": "978-964-207-142-5"}, {"publisher": "نشر مرکز", "book_title": "پسر بزرگ", "edition_title_fa": "پسر بزرگ", "year": 1389, "pages": 120, "isbn": "978-964-213-072-6"}, {"publisher": "نشر مرکز", "book_title": "قضیه متران‌پاژ", "edition_title_fa": "قضیه متران‌پاژ", "year": 1389, "pages": null, "isbn": "978-964-213-071-9"}, {"publisher": "نشر مرکز", "book_title": "والنتینا", "edition_title_fa": "والنتینا", "year": 1390, "pages": 100, "isbn": "978-964-213-075-7"}, {"publisher": "نشر مرکز", "book_title": "خداحافظی در ژوئن", "edition_title_fa": "خداحافظی در ژوئن", "year": 1397, "pages": 104, "isbn": "978-964-213-073-3"}, {"publisher": "نشر مرکز", "book_title": "شکار مرغابی", "edition_title_fa": "شکار مرغابی", "year": 1397, "pages": 136, "isbn": "978-964-213-074-0"}, {"publisher": "نشر مرکز", "book_title": "ساحره سوزان", "edition_title_fa": "ساحره سوزان", "year": null, "pages": 168, "isbn": "978-964-213-395-6"}, {"publisher": "نشر مرکز", "book_title": "ماه گرفته", "edition_title_fa": "ماه گرفته", "year": 1386, "pages": 71, "isbn": "978-964-305-695-7"}, {"publisher": "نشر هنوز", "book_title": "پنج نمایشنامه", "edition_title_fa": null, "year": 1395, "pages": 128, "isbn": "978-600-6047-07-2"}, {"publisher": "نشر ثالث", "book_title": "تیمون آتنی", "edition_title_fa": "تیمون آتنی", "year": null, "pages": 188, "isbn": "978-964-380-878-5"}, {"publisher": "نشر ثالث", "book_title": "حکایت زمستانی", "edition_title_fa": "حکایت زمستانی", "year": null, "pages": null, "isbn": "978-600-405-092-0"}, {"publisher": "نشر ثالث", "book_title": "رومئو و ژولیت", "edition_title_fa": "رومئو و ژولیت", "year": null, "pages": 192, "isbn": "978-964-6404-33-5"}, {"publisher": "نشر ثالث", "book_title": "رویایی به شب نیمه تابستان", "edition_title_fa": "رویایی به شب نیمه تابستان", "year": 1401, "pages": 182, "isbn": "978-600-405-787-5"}, {"publisher": "نشر ثالث", "book_title": "طوفان", "edition_title_fa": "طوفان", "year": 1397, "pages": 149, "isbn": "978-600-405-294-8"}, {"publisher": "نشر ثالث", "book_title": "گفت‌وگو", "edition_title_fa": "گفت‌وگو", "year": 1383, "pages": 43, "isbn": "978-964-380-065-9"}, {"publisher": "نشر ثالث", "book_title": "هملت", "edition_title_fa": "هملت", "year": null, "pages": 272, "isbn": "978-622-384-299-3"}, {"publisher": "انتشارات مروارید", "book_title": "ارباب پونتیلا و برده‌اش ماتی", "edition_title_fa": "ارباب پونتیلا و برده‌اش ماتی", "year": 1404, "pages": 146, "isbn": "978-964-191-617-8"}, {"publisher": "انتشارات مروارید", "book_title": "بازی و شکار", "edition_title_fa": "بازی و شکار", "year": 1401, "pages": 100, "isbn": "978-964-191-335-1"}, {"publisher": "انتشارات مروارید", "book_title": "چه کسی از ویرجینیا وولف می‌ترسد؟", "edition_title_fa": "چه کسی از ویرجینیا وولف می‌ترسد؟", "year": null, "pages": 180, "isbn": "978-964-191-082-4"}, {"publisher": "انتشارات مروارید", "book_title": "شیرهای خان‌بابا سلطنه", "edition_title_fa": "شیرهای خان‌بابا سلطنه", "year": null, "pages": 112, "isbn": "978-964-191-293-4"}, {"publisher": "انتشارات مروارید", "book_title": "ماچیسمو", "edition_title_fa": "ماچیسمو", "year": 1399, "pages": 120, "isbn": null}, {"publisher": "انتشارات مروارید", "book_title": "مبشران و یک نمایشنامهٔ دیگر", "edition_title_fa": "مبشران", "year": 1396, "pages": 216, "isbn": "978-964-191-537-9"}, {"publisher": "انتشارات مروارید", "book_title": "نهنگ تنها", "edition_title_fa": "نهنگ تنها", "year": 1398, "pages": 74, "isbn": "978-964-191-809-7"}, {"publisher": "انتشارات مروارید", "book_title": "ورشو", "edition_title_fa": "ورشو", "year": 1401, "pages": 102, "isbn": "978-964-191-979-7"}, {"publisher": "انتشارات سوره مهر", "book_title": "ابوالهول", "edition_title_fa": "ابوالهول", "year": 1388, "pages": 40, "isbn": "978-964-506-792-0"}, {"publisher": "انتشارات سوره مهر", "book_title": "به خاطر مروارید", "edition_title_fa": "به خاطر مروارید", "year": 1396, "pages": 52, "isbn": "978-600-0317-94-2"}, {"publisher": "انتشارات سوره مهر", "book_title": "بوبوک", "edition_title_fa": "بوبوک", "year": 1388, "pages": 32, "isbn": "978-964-506-780-7"}, {"publisher": "انتشارات سوره مهر", "book_title": "تو شبیه خودتی", "edition_title_fa": "تو شبیه خودتی", "year": 1400, "pages": 136, "isbn": "978-600-0334-71-0"}, {"publisher": "انتشارات سوره مهر", "book_title": "حدیث نفس", "edition_title_fa": "حدیث نفس", "year": 1387, "pages": 80, "isbn": "978-964-506-482-0"}, {"publisher": "انتشارات سوره مهر", "book_title": "سحرگاه سوم", "edition_title_fa": "سحرگاه سوم", "year": 1397, "pages": 48, "isbn": "978-600-0317-80-5"}, {"publisher": "انتشارات سوره مهر", "book_title": "کانال کمیل", "edition_title_fa": "کانال کمیل", "year": 1379, "pages": 186, "isbn": "978-964-471-548-9"}, {"publisher": "انتشارات سوره مهر", "book_title": "کلیددار کعبه", "edition_title_fa": "کلیددار کعبه", "year": 1396, "pages": 40, "isbn": "978-600-03-1686-0"}, {"publisher": "انتشارات سوره مهر", "book_title": "مسافر دریا", "edition_title_fa": "مسافر دریا", "year": 1389, "pages": 40, "isbn": "978-964-506-864-4"}, {"publisher": "انتشارات سوره مهر", "book_title": "من که دا نیستم", "edition_title_fa": "من که دا نیستم", "year": 1396, "pages": 54, "isbn": "978-600-175-918-5"}, {"publisher": "نشر ماهی", "book_title": "آقای نویسنده و همکارش", "edition_title_fa": "آقای نویسنده و همکارش", "year": 1396, "pages": 136, "isbn": "978-964-209-276-5"}, {"publisher": "نشر ماهی", "book_title": "سفر (ساحل آرمان‌شهر، کتاب اول)", "edition_title_fa": "سفر (ساحل آرمان‌شهر، کتاب اول)", "year": 1394, "pages": 136, "isbn": "978-964-209-201-7"}, {"publisher": "نشر ماهی", "book_title": "کشتی‌شکستگان (ساحل آرمان‌شهر، کتاب دوم)", "edition_title_fa": "کشتی‌شکستگان (ساحل آرمان‌شهر، کتاب دوم)", "year": 1395, "pages": 124, "isbn": "978-964-209-203-1"}, {"publisher": "نشر ماهی", "book_title": "نجات (ساحل آرمان‌شهر، کتاب سوم)", "edition_title_fa": "نجات (ساحل آرمان‌شهر، کتاب سوم)", "year": 1394, "pages": 144, "isbn": "978-964-209-206-2"}, {"publisher": "نشر ماهی", "book_title": "صالحان", "edition_title_fa": "صالحان", "year": 1391, "pages": 106, "isbn": "978-964-209-128-7"}, {"publisher": "انتشارات سروش", "book_title": "شب دوازدهم", "edition_title_fa": "شب دوازدهم", "year": 1403, "pages": 82, "isbn": "978-964-12-2509-6"}, {"publisher": "انتشارات سروش", "book_title": "توفان", "edition_title_fa": "توفان", "year": 1403, "pages": 64, "isbn": "978-964-12-2523-2"}, {"publisher": "انتشارات سروش", "book_title": "داستان زمستان", "edition_title_fa": "داستان زمستان", "year": 1403, "pages": 90, "isbn": "978-964-12-2524-9"}, {"publisher": "انتشارات سروش", "book_title": "ترویلوس و کرسیدا", "edition_title_fa": "ترویلوس و کرسیدا", "year": 1403, "pages": 108, "isbn": "978-964-12-2514-0"}, {"publisher": "انتشارات سروش", "book_title": "شاه هنری ششم (قسمت دوم)", "edition_title_fa": "شاه هنری ششم (قسمت دوم)", "year": 1404, "pages": 174, "isbn": "978-964-12-2723-6"}, {"publisher": "انتشارات سروش", "book_title": "شاه هنری ششم (قسمت سوم)", "edition_title_fa": "شاه هنری ششم (قسمت سوم)", "year": 1404, "pages": 164, "isbn": "978-964-12-2724-3"}, {"publisher": "انتشارات خوارزمی", "book_title": "افسانه‌های تبای", "edition_title_fa": "آنتیگونه", "year": 1352, "pages": 375, "isbn": "978-964-487-032-3"}, {"publisher": "انتشارات خوارزمی", "book_title": "مرید شیطان", "edition_title_fa": "مرید شیطان", "year": 1358, "pages": 188, "isbn": null}, {"publisher": "انتشارات خوارزمی", "book_title": "شویک در جنگ جهانی دوم", "edition_title_fa": "شویک در جنگ جهانی دوم", "year": 1358, "pages": 169, "isbn": "978-964-487-113-9"}, {"publisher": "انتشارات خوارزمی", "book_title": "تفنگ‌های خانم کارار و رؤیاهای سیمون ماشار", "edition_title_fa": "تفنگ‌های خانم کارار", "year": 1359, "pages": 207, "isbn": "978-964-487-111-5"}, {"publisher": "انتشارات خوارزمی", "book_title": "در جنگل شهر، صدای طبل در شب، بعل", "edition_title_fa": "در جنگل شهر", "year": 1380, "pages": 380, "isbn": "978-964-487-060-6"}, {"publisher": "انتشارات خوارزمی", "book_title": "استنطاق", "edition_title_fa": "استنطاق", "year": 1360, "pages": 320, "isbn": "978-964-487-091-0"}, {"publisher": "انتشارات خوارزمی", "book_title": "قضیه رابرت اوپنهایمر", "edition_title_fa": "قضیه رابرت اوپنهایمر", "year": 1349, "pages": 168, "isbn": "964-487-074-3"}, {"publisher": "انتشارات خوارزمی", "book_title": "تمثیلات", "edition_title_fa": "حکایت خرس قولدورباسان", "year": 1356, "pages": 460, "isbn": "978-964-487-152-8"}, {"publisher": "انتشارات نگاه", "book_title": "پنج نمایشنامه", "edition_title_fa": "خانهٔ عروسک", "year": 1398, "pages": 629, "isbn": "978-600-376-067-7"}, {"publisher": "انتشارات نگاه", "book_title": "چهار نمایشنامه", "edition_title_fa": "دشمن مردم", "year": 1398, "pages": 558, "isbn": "978-600-376-072-1"}, {"publisher": "انتشارات نگاه", "book_title": "هملت", "edition_title_fa": "هملت", "year": null, "pages": 335, "isbn": "978-600-376-121-6"}, {"publisher": "انتشارات نگاه", "book_title": "مکبث", "edition_title_fa": "مکبث", "year": null, "pages": 232, "isbn": "978-600-376-435-4"}, {"publisher": "انتشارات نگاه", "book_title": "شاه لیر", "edition_title_fa": "شاه لیر", "year": 1403, "pages": 312, "isbn": "978-622-267-078-8"}, {"publisher": "انتشارات نگاه", "book_title": "تاجر ونیزی", "edition_title_fa": "تاجر ونیزی", "year": 1405, "pages": 197, "isbn": "978-600-376-388-3"}, {"publisher": "انتشارات نگاه", "book_title": "رومئو و ژولیت", "edition_title_fa": "رومئو و ژولیت", "year": 1404, "pages": 240, "isbn": "978-600-376-229-9"}, {"publisher": "انتشارات نگاه", "book_title": "جولیوس قیصر", "edition_title_fa": "جولیوس قیصر", "year": 1404, "pages": 247, "isbn": "978-600-376-190-2"}, {"publisher": "انتشارات نگاه", "book_title": "هنری پنجم", "edition_title_fa": "هنری پنجم", "year": 1403, "pages": 304, "isbn": "978-600-376-170-4"}, {"publisher": "انتشارات نگاه", "book_title": "چوب‌به‌دست‌های ورزیل", "edition_title_fa": "چوب‌به‌دست‌های ورزیل", "year": null, "pages": 95, "isbn": "978-964-351-891-2"}, {"publisher": "انتشارات نگاه", "book_title": "آی باکلاه آی بی‌کلاه", "edition_title_fa": "آی باکلاه آی بی‌کلاه", "year": null, "pages": 96, "isbn": "978-964-351-890-5"}, {"publisher": "انتشارات نگاه", "book_title": "جانشین", "edition_title_fa": "جانشین", "year": 1402, "pages": 111, "isbn": "978-964-351-907-0"}, {"publisher": "انتشارات نگاه", "book_title": "مار در معبد", "edition_title_fa": "مار در معبد", "year": null, "pages": 100, "isbn": "978-964-351-893-6"}, {"publisher": "انتشارات نگاه", "book_title": "وای بر مغلوب", "edition_title_fa": "وای بر مغلوب", "year": 1402, "pages": 112, "isbn": "978-964-351-911-7"}, {"publisher": "انتشارات نمایش", "book_title": "مجموعه نمایشنامه‌های آریستوفان", "edition_title_fa": "زنبوران", "year": 1381, "pages": 360, "isbn": "964-5596-57-2"}, {"publisher": "انتشارات نمایش", "book_title": "مجموعه نمایشنامه‌های آریستوفان جلد دوم", "edition_title_fa": "پرندگان", "year": 1382, "pages": 392, "isbn": "964-5596-58-0"}, {"publisher": "انتشارات نمایش", "book_title": "آرش، اولین پری دریایی، ویشکا، اسب استثنایی", "edition_title_fa": "آرش", "year": 1393, "pages": 79, "isbn": "978-600-5765-72-4"}, {"publisher": "انتشارات نمایش", "book_title": "دل آتش است", "edition_title_fa": "دل آتش است", "year": 1401, "pages": 40, "isbn": "978-622-7973-07-5"}, {"publisher": "انتشارات نمایش", "book_title": "پوستین وارونه", "edition_title_fa": "پوستین وارونه", "year": 1401, "pages": 136, "isbn": "978-622-7973-09-9"}, {"publisher": "انتشارات نمایش", "book_title": "ماری میان موهای مریم", "edition_title_fa": "ماری میان موهای مریم", "year": 1401, "pages": 124, "isbn": "978-622-7973-08-2"}, {"publisher": "انتشارات نمایش", "book_title": "قربانی همیشه", "edition_title_fa": "قربانی همیشه", "year": 1401, "pages": 220, "isbn": "978-622-7973-14-3"}, {"publisher": "انتشارات نمایش", "book_title": "پروین", "edition_title_fa": "پروین", "year": 1400, "pages": 148, "isbn": "978-622-7973-03-7"}, {"publisher": "انتشارات نمایش", "book_title": "قتل آقای کاف و تردید", "edition_title_fa": "قتل آقای کاف", "year": 1387, "pages": 144, "isbn": "978-964-2747-56-6"}, {"publisher": "انتشارات علمی و فرهنگی", "book_title": "تراژدی مکبث", "edition_title_fa": "تراژدی مکبث", "year": 1401, "pages": 127, "isbn": "978-964-445-017-4"}, {"publisher": "انتشارات علمی و فرهنگی", "book_title": "تراژدی قیصر", "edition_title_fa": "تراژدی قیصر", "year": 1404, "pages": 170, "isbn": "978-964-445-973-3"}, {"publisher": "انتشارات علمی و فرهنگی", "book_title": "شاه لیر", "edition_title_fa": "شاه لیر", "year": 1392, "pages": 296, "isbn": "978-964-445-251-2"}, {"publisher": "انتشارات علمی و فرهنگی", "book_title": "تاجر ونیزی", "edition_title_fa": "تاجر ونیزی", "year": 1405, "pages": 187, "isbn": "978-964-445-159-1"}, {"publisher": "انتشارات علمی و فرهنگی", "book_title": "رومئو و ژولیت", "edition_title_fa": "رومئو و ژولیت", "year": 1404, "pages": 223, "isbn": "978-964-445-730-2"}, {"publisher": "انتشارات علمی و فرهنگی", "book_title": "آنتونی و کلئوپاترا", "edition_title_fa": "آنتونی و کلئوپاترا", "year": 1404, "pages": 227, "isbn": "978-964-445-258-1"}, {"publisher": "انتشارات علمی و فرهنگی", "book_title": "دون کارلوس", "edition_title_fa": "دون کارلوس", "year": 1405, "pages": 249, "isbn": "978-964-445-279-6"}, {"publisher": "انتشارات علمی و فرهنگی", "book_title": "هدا گابلر", "edition_title_fa": "هدا گابلر", "year": 1401, "pages": 95, "isbn": "978-600-121-536-0"}, {"publisher": "انتشارات علمی و فرهنگی", "book_title": "دو نمایشنامه: راهزنان و توطئه فیسکو", "edition_title_fa": "راهزنان", "year": 1395, "pages": 326, "isbn": "978-600-121-738-8"}, {"publisher": "انتشارات علمی و فرهنگی", "book_title": "خانه عروسک و اشباح", "edition_title_fa": "خانه عروسک", "year": 1394, "pages": 193, "isbn": "978-600-121-628-2"}, {"publisher": "انتشارات افراز", "book_title": "چهار بند مخالف", "edition_title_fa": "اسید", "year": 1388, "pages": 63, "isbn": "964-7640-92-7"}, {"publisher": "انتشارات افراز", "book_title": "زیباترین گل‌های قالی و دو نمایشنامه دیگر", "edition_title_fa": "عروسی چاه", "year": 1388, "pages": null, "isbn": "978-600-521-050-3"}, {"publisher": "انتشارات افراز", "book_title": "تبرئه‌شده", "edition_title_fa": "تبرئه‌شده", "year": 1387, "pages": 56, "isbn": "978-964-283-046-5"}, {"publisher": "انتشارات افراز", "book_title": "زمستان در آتش", "edition_title_fa": "زمستان در آتش", "year": 1387, "pages": 87, "isbn": "978-600-521-010-7"}, {"publisher": "انتشارات افراز", "book_title": "خیانت اینیشتین", "edition_title_fa": "خیانت اینیشتین", "year": 1396, "pages": 94, "isbn": "978-600-326-136-5"}, {"publisher": "انتشارات افراز", "book_title": "گل‌های میخک و دو نمایشنامه دیگر", "edition_title_fa": "گل‌های میخک", "year": 1384, "pages": 72, "isbn": "978-964-7640-33-6"}, {"publisher": "انتشارات افراز", "book_title": "جشن تولد", "edition_title_fa": "جشن تولد", "year": 1400, "pages": 244, "isbn": "978-964-7640-97-8"}, {"publisher": "انتشارات افراز", "book_title": "کوتوله‌ها و دو نمایشنامهٔ دیگر", "edition_title_fa": "کوتوله‌ها", "year": 1392, "pages": null, "isbn": "978-964-243-767-2"}, {"publisher": "انتشارات افراز", "book_title": "باغ آلبالو", "edition_title_fa": "باغ آلبالو", "year": 1396, "pages": 104, "isbn": "978-600-326-059-7"}, {"publisher": "انتشارات افراز", "book_title": "پدر", "edition_title_fa": "پدر", "year": 1401, "pages": 128, "isbn": "978-964-243-741-2"}, {"publisher": "انتشارات افراز", "book_title": "چشم‌اندازی از پل و گذر از آزمون", "edition_title_fa": "چشم‌اندازی از پل", "year": 1388, "pages": 191, "isbn": "978-964-283-787-8"}, {"publisher": "انتشارات افراز", "book_title": "پس از سقوط و حادثه در ویشی", "edition_title_fa": "پس از سقوط", "year": 1395, "pages": null, "isbn": "978-964-283-789-2"}, {"publisher": "انتشارات افراز", "book_title": "در لوناسا", "edition_title_fa": "در لوناسا", "year": 1391, "pages": 128, "isbn": "978-964-243-731-3"}, {"publisher": "انتشارات افراز", "book_title": "هیولاخوانی", "edition_title_fa": "هیولاخوانی", "year": 1393, "pages": null, "isbn": "978-600-326-031-3"}, {"publisher": "انتشارات افراز", "book_title": "ماه در آب", "edition_title_fa": "ماه در آب", "year": 1392, "pages": null, "isbn": "978-964-243-615-6"}, {"publisher": "انتشارات افراز", "book_title": "تنها یک", "edition_title_fa": "تنها یک", "year": 1389, "pages": 200, "isbn": "978-964-243-235-6"}, {"publisher": "انتشارات افراز", "book_title": "مرد بالشی", "edition_title_fa": "مرد بالشی", "year": 1404, "pages": 160, "isbn": "978-964-243-448-0"}, {"publisher": "انتشارات روشنگران و مطالعات زنان", "book_title": "چهار صندوق", "edition_title_fa": "چهار صندوق", "year": 1394, "pages": 96, "isbn": null}, {"publisher": "انتشارات روشنگران و مطالعات زنان", "book_title": "جنگ‌نامه‌ی غلامان", "edition_title_fa": "جنگ‌نامه‌ی غلامان", "year": 1400, "pages": 91, "isbn": "978-964-6751-18-7"}, {"publisher": "انتشارات روشنگران و مطالعات زنان", "book_title": "آواز قوی آنتون چخوف", "edition_title_fa": "آواز قوی آنتون چخوف", "year": 1387, "pages": 63, "isbn": "978-964-8564-94-5"}, {"publisher": "انتشارات روشنگران و مطالعات زنان", "book_title": "سه برخوانی", "edition_title_fa": "آرش", "year": 1404, "pages": 99, "isbn": "978-964-5512-82-6"}, {"publisher": "انتشارات روشنگران و مطالعات زنان", "book_title": "دیوان نمایش 1", "edition_title_fa": "آرش", "year": 1382, "pages": 632, "isbn": "978-964-6751-69-9"}, {"publisher": "انتشارات روشنگران و مطالعات زنان", "book_title": "دیوان نمایش 2", "edition_title_fa": "چهارصندوق", "year": 1382, "pages": 619, "isbn": "978-964-6751-70-5"}, {"publisher": "نشر چشمه", "book_title": "مکبث", "edition_title_fa": "مکبث", "year": null, "pages": 181, "isbn": "978-600-229-898-0"}, {"publisher": "نشر چشمه", "book_title": "دوباره اون آهنگو بزن سم / از این آب ننوشید", "edition_title_fa": "دوباره اون آهنگو بزن سم", "year": 1387, "pages": null, "isbn": "978-964-362-525-2"}, {"publisher": "نشر چشمه", "book_title": "آرامش از نوعی دیگر", "edition_title_fa": "آرامش از نوعی دیگر", "year": 1396, "pages": 51, "isbn": "978-600-229-587-3"}, {"publisher": "نشر چشمه", "book_title": "جنگ", "edition_title_fa": "جنگ", "year": 1399, "pages": 32, "isbn": "978-600-229-644-3"}, {"publisher": "نشر چشمه", "book_title": "خلواره", "edition_title_fa": "خلواره", "year": 1404, "pages": 110, "isbn": "978-622-01-1383-6"}, {"publisher": "نشر چشمه", "book_title": "فرضیه زمین مسطح", "edition_title_fa": "فرضیه زمین مسطح", "year": 1401, "pages": 118, "isbn": "978-622-01-1003-3"}, {"publisher": "نشر چشمه", "book_title": "تمام نخ", "edition_title_fa": "تمام نخ", "year": 1400, "pages": 130, "isbn": "978-600-229-656-6"}, {"publisher": "نشر چشمه", "book_title": "اما ابرها..", "edition_title_fa": "اما ابرها..", "year": 1402, "pages": 232, "isbn": "978-600-229-994-9"}, {"publisher": "نشر چشمه", "book_title": "خانواده تت", "edition_title_fa": "خانواده تت", "year": 1388, "pages": 125, "isbn": "978-964-362-558-0"}, {"publisher": "نشر چشمه", "book_title": "دعواهای کیوتزا و نوکر دو ارباب", "edition_title_fa": "دعواهای کیوتزا", "year": 1390, "pages": 222, "isbn": "978-600-229-029-8"}, {"publisher": "نشر چشمه", "book_title": "رویای امریکایی؛ داستان باغ وحش", "edition_title_fa": "رویای امریکایی", "year": 1396, "pages": 98, "isbn": "978-600-229-817-1"}, {"publisher": "نشر چشمه", "book_title": "آسید کاظم و تیغ و ترنا", "edition_title_fa": "آسید کاظم", "year": 1395, "pages": 131, "isbn": "978-600-229-725-9"}, {"publisher": "نشر چشمه", "book_title": "تهرن و خونیان و خوزیان", "edition_title_fa": "تهرن", "year": 1395, "pages": 103, "isbn": "978-600-229-808-9"}, {"publisher": "نشر چشمه", "book_title": "سید دلبر، چلچراغ، سرمه و دیوان تئاترال", "edition_title_fa": "سید دلبر", "year": 1395, "pages": 222, "isbn": "978-600-229-731-0"}, {"publisher": "نشر چشمه", "book_title": "کافه مک ادم و آخرین بازی", "edition_title_fa": "کافه مک‌ادم", "year": 1395, "pages": 144, "isbn": "978-600-229-727-3"}, {"publisher": "نشر چشمه", "book_title": "گل یاس و عکس خانوادگی", "edition_title_fa": "گل یاس", "year": 1395, "pages": 60, "isbn": "978-600-229-740-2"}, {"publisher": "نشر چشمه", "book_title": "انواع مرغابی و سه نمایشنامه‌ی دیگر", "edition_title_fa": "انواع مرغابی", "year": 1394, "pages": 161, "isbn": "978-964-362-934-2"}, {"publisher": "نشر هرمس", "book_title": "بازرس", "edition_title_fa": "بازرس", "year": 1403, "pages": null, "isbn": "978-964-363-602-9"}, {"publisher": "نشر هرمس", "book_title": "درس و آوازخوان طاس", "edition_title_fa": "درس", "year": 1402, "pages": null, "isbn": "978-964-363-257-1"}, {"publisher": "نشر هرمس", "book_title": "درس و آوازخوان طاس", "edition_title_fa": "آوازخوان طاس", "year": 1402, "pages": null, "isbn": "978-964-363-257-1"}, {"publisher": "نشر هرمس", "book_title": "سالومه", "edition_title_fa": "سالومه", "year": 1403, "pages": null, "isbn": "978-964-363-348-6"}, {"publisher": "نشر هرمس", "book_title": "تراژدی‌های کوچک", "edition_title_fa": "شوالیه خسیس", "year": 1404, "pages": null, "isbn": "978-964-363-658-6"}, {"publisher": "نشر هرمس", "book_title": "تراژدی‌های کوچک", "edition_title_fa": "ضیافت در زمان طاعون", "year": 1404, "pages": null, "isbn": "978-964-363-658-6"}, {"publisher": "نشر هرمس", "book_title": "تراژدی‌های کوچک", "edition_title_fa": "مهمان سنگی", "year": 1404, "pages": null, "isbn": "978-964-363-658-6"}, {"publisher": "نشر هرمس", "book_title": "تراژدی‌های کوچک", "edition_title_fa": "موتسارت و سالی‌یری", "year": 1404, "pages": null, "isbn": "978-964-363-658-6"}, {"publisher": "نشر هرمس", "book_title": "گفت‌وگوی ناتمام", "edition_title_fa": "گفت‌وگوی ناتمام", "year": 1399, "pages": null, "isbn": "978-964-363-580-0"}, {"publisher": "نشر هرمس", "book_title": "مصاحبه در بونوس آیرس", "edition_title_fa": "مصاحبه در بونوس آیرس", "year": 1399, "pages": null, "isbn": "978-964-363-580-0"}, {"publisher": "نشر هرمس", "book_title": "نفوس مرده", "edition_title_fa": "نفوس مرده", "year": 1404, "pages": null, "isbn": "978-964-363-711-8"}, {"publisher": "نشر مشکی", "book_title": "آشغال‌ـ‌مرد", "edition_title_fa": "آشغال‌ـ‌مرد", "year": 1396, "pages": null, "isbn": null}, {"publisher": "نشر مشکی", "book_title": "سه تک‌گویی", "edition_title_fa": "پیش از صبحانه", "year": 1401, "pages": null, "isbn": null}, {"publisher": "نشر مشکی", "book_title": "سه تک‌گویی", "edition_title_fa": "قوی‌تر", "year": 1401, "pages": null, "isbn": null}, {"publisher": "نشر مشکی", "book_title": "سه تک‌گویی", "edition_title_fa": "مونولوگ", "year": 1401, "pages": null, "isbn": null}, {"publisher": "نشر مشکی", "book_title": "فاجعه", "edition_title_fa": "فاجعه", "year": 1399, "pages": null, "isbn": null}, {"publisher": "نشر مشکی", "book_title": "نقاب برکش بناپارت", "edition_title_fa": "نقاب برکش بناپارت", "year": 1394, "pages": null, "isbn": null}, {"publisher": "نشر مشکی", "book_title": "یاغی", "edition_title_fa": "یاغی", "year": 1393, "pages": null, "isbn": null}, {"publisher": "نشر نوروز هنر", "book_title": "مونولیو", "edition_title_fa": "آپارتـ/مان", "year": null, "pages": null, "isbn": "978-964-7109-61-1"}, {"publisher": "نشر نوروز هنر", "book_title": "مونولیو", "edition_title_fa": "بالماسکه", "year": null, "pages": null, "isbn": "978-964-7109-61-1"}, {"publisher": "نشر نوروز هنر", "book_title": "مونولیو", "edition_title_fa": "به تونل نزدیک می‌شوید", "year": null, "pages": null, "isbn": "978-964-7109-61-1"}, {"publisher": "نشر نوروز هنر", "book_title": "مونولیو", "edition_title_fa": "درباره‌ی ماندن", "year": null, "pages": null, "isbn": "978-964-7109-61-1"}, {"publisher": "نشر نوروز هنر", "book_title": "مونولیو", "edition_title_fa": "نسبیت خاص", "year": null, "pages": null, "isbn": "978-964-7109-61-1"}, {"publisher": "نشر نوروز هنر", "book_title": "پنج نمایشنامه عروسکی", "edition_title_fa": "افسون شوم شاپرک", "year": null, "pages": 264, "isbn": "978-964-7109-16-1"}, {"publisher": "نشر نوروز هنر", "book_title": "پنج نمایشنامه عروسکی", "edition_title_fa": "خانم کفشدوزک شگفت‌انگیز", "year": null, "pages": 264, "isbn": "978-964-7109-16-1"}, {"publisher": "نشر نوروز هنر", "book_title": "پنج نمایشنامه عروسکی", "edition_title_fa": "دون پرلیم‌پلین و عشق او به بلیسا در باغش", "year": null, "pages": 264, "isbn": "978-964-7109-16-1"}, {"publisher": "نشر نوروز هنر", "book_title": "پنج نمایشنامه عروسکی", "edition_title_fa": "دون کریستوبال و دوشیزه روزیتا", "year": null, "pages": 264, "isbn": "978-964-7109-16-1"}, {"publisher": "نشر نوروز هنر", "book_title": "پنج نمایشنامه عروسکی", "edition_title_fa": "نمایش کوتاه دون کریستوبال", "year": null, "pages": 264, "isbn": "978-964-7109-16-1"}, {"publisher": "نشر نوروز هنر", "book_title": "متن اجرا ۱: چهار نمایشنامه برای تماشاگران معاصر", "edition_title_fa": "انگلستان", "year": 1402, "pages": 280, "isbn": "978-964-7109-67-3"}, {"publisher": "نشر نوروز هنر", "book_title": "متن اجرا ۱: چهار نمایشنامه برای تماشاگران معاصر", "edition_title_fa": "درخت بلوط", "year": 1402, "pages": 280, "isbn": "978-964-7109-67-3"}, {"publisher": "نشر نوروز هنر", "book_title": "متن اجرا ۱: چهار نمایشنامه برای تماشاگران معاصر", "edition_title_fa": "دست من", "year": 1402, "pages": 280, "isbn": "978-964-7109-67-3"}, {"publisher": "نشر نوروز هنر", "book_title": "متن اجرا ۱: چهار نمایشنامه برای تماشاگران معاصر", "edition_title_fa": "مؤلف", "year": 1402, "pages": 280, "isbn": "978-964-7109-67-3"}, {"publisher": "نشر نوروز هنر", "book_title": "شاه اوبو", "edition_title_fa": "شاه اوبو", "year": 1386, "pages": null, "isbn": "978-964-7109-36-9"}, {"publisher": "نشر نوروز هنر", "book_title": "قبیله‌ها", "edition_title_fa": "قبیله‌ها", "year": 1399, "pages": 144, "isbn": "978-964-7109-68-0"}, {"publisher": "انتشارات امیرکبیر", "book_title": "خانه‌روشنی", "edition_title_fa": "پیام زن دانا", "year": 1351, "pages": null, "isbn": null}, {"publisher": "انتشارات امیرکبیر", "book_title": "خانه‌روشنی", "edition_title_fa": "خانه‌روشنی", "year": 1351, "pages": null, "isbn": null}, {"publisher": "انتشارات امیرکبیر", "book_title": "خانه‌روشنی", "edition_title_fa": "خوشا به حال بردباران", "year": 1351, "pages": null, "isbn": null}, {"publisher": "انتشارات امیرکبیر", "book_title": "خانه‌روشنی", "edition_title_fa": "دست بالای دست", "year": 1351, "pages": null, "isbn": null}, {"publisher": "انتشارات امیرکبیر", "book_title": "خانه‌روشنی", "edition_title_fa": "دعوت", "year": 1351, "pages": null, "isbn": null}, {"publisher": "انتشارات امیرکبیر", "book_title": "چشم در برابر چشم", "edition_title_fa": "چشم در برابر چشم", "year": 1350, "pages": null, "isbn": null}, {"publisher": "انتشارات تجربه", "book_title": "اورفئوس", "edition_title_fa": "اورفئوس", "year": 1381, "pages": null, "isbn": "978-600-8075-14-1"}, {"publisher": "انتشارات تجربه", "book_title": "بازی", "edition_title_fa": "بازی", "year": 1395, "pages": null, "isbn": "978-600-8075-12-7"}, {"publisher": "انتشارات تجربه", "book_title": "بعد از مگریت", "edition_title_fa": "بعد از مگریت", "year": 1379, "pages": null, "isbn": "978-964-6481-49-7"}, {"publisher": "انتشارات تجربه", "book_title": "جنگ", "edition_title_fa": "جنگ", "year": 1378, "pages": null, "isbn": null}, {"publisher": "انتشارات تجربه", "book_title": "رئیس مگس‌ها", "edition_title_fa": "رئیس مگس‌ها", "year": 1388, "pages": null, "isbn": null}, {"publisher": "انتشارات تجربه", "book_title": "ناتان تبیلت", "edition_title_fa": "ناتان تبیلت", "year": 1379, "pages": null, "isbn": "978-964-6481-80-0"}, {"publisher": "نشر نی", "book_title": "آخرین روزهای کانت به روایت ارنست تئودور آمادئوس هوفمان", "edition_title_fa": "آخرین روزهای کانت به روایت ارنست تئودور آمادئوس هوفمان", "year": 1402, "pages": null, "isbn": null}, {"publisher": "نشر نی", "book_title": "آخرین غول", "edition_title_fa": "آخرین غول", "year": 1403, "pages": null, "isbn": null}, {"publisher": "نشر نی", "book_title": "آخرین پر سیمرغ", "edition_title_fa": "آخرین پر سیمرغ", "year": 1403, "pages": null, "isbn": null}, {"publisher": "نشر نی", "book_title": "آدریانا ماتر", "edition_title_fa": "آدریانا ماتر", "year": 1403, "pages": null, "isbn": null}, {"publisher": "نشر نی", "book_title": "آن‌سوی آینه", "edition_title_fa": "آن‌سوی آینه", "year": 1399, "pages": null, "isbn": null}, {"publisher": "نشر نی", "book_title": "ئی ـ قاچاقچی . کام ؛ من مرگ را دوست دارم همچون شما که زندگی را", "edition_title_fa": "ئی‌ـ‌قاچاقچی.کام", "year": 1399, "pages": null, "isbn": null}, {"publisher": "نشر نی", "book_title": "ئی ـ قاچاقچی . کام ؛ من مرگ را دوست دارم همچون شما که زندگی را", "edition_title_fa": "من مرگ را دوست دارم همچون شما که زندگی را", "year": 1399, "pages": null, "isbn": null}, {"publisher": "نشر نی", "book_title": "از تو برکت", "edition_title_fa": "از تو برکت", "year": 1402, "pages": null, "isbn": null}, {"publisher": "نشر نی", "book_title": "ازدواج‌های مرده", "edition_title_fa": "ازدواج‌های مرده", "year": 1403, "pages": null, "isbn": null}, {"publisher": "نشر نی", "book_title": "اسب‌های آسمان خاکستر می‌بارند", "edition_title_fa": "اسب‌های آسمان خاکستر می‌بارند", "year": 1403, "pages": null, "isbn": null}, {"publisher": "نشر نی", "book_title": "اسب‌های پشت پنجره", "edition_title_fa": "اسب‌های پشت پنجره", "year": 1399, "pages": null, "isbn": null}, {"publisher": "نشر نی", "book_title": "اما و جین آستین", "edition_title_fa": "اما و جین آستین", "year": 1400, "pages": null, "isbn": null}, {"publisher": "نشر نی", "book_title": "انبارشدگان", "edition_title_fa": "انبارشدگان", "year": 1404, "pages": null, "isbn": null}, {"publisher": "نشر نی", "book_title": "اودوسئوس و پنلوپه", "edition_title_fa": "اودوسئوس و پنلوپه", "year": 1403, "pages": null, "isbn": null}, {"publisher": "نشر نی", "book_title": "اورستس: خون و نور", "edition_title_fa": "اورستس: خون و نور", "year": 1404, "pages": null, "isbn": null}, {"publisher": "نشر نی", "book_title": "اگر بمیری…", "edition_title_fa": "اگر بمیری…", "year": 1398, "pages": null, "isbn": null}, {"publisher": "نشر نی", "book_title": "باخ و پسران", "edition_title_fa": "باخ و پسران", "year": 1403, "pages": null, "isbn": null}, {"publisher": "نشر نی", "book_title": "بانویی از تاکنا", "edition_title_fa": "بانویی از تاکنا", "year": 1400, "pages": null, "isbn": null}, {"publisher": "نشر نی", "book_title": "ببر پشت دروازه", "edition_title_fa": "ببر پشت دروازه", "year": 1400, "pages": null, "isbn": null}, {"publisher": "نشر نی", "book_title": "بر فراز صخره‌ها", "edition_title_fa": "بر فراز صخره‌ها", "year": 1400, "pages": null, "isbn": null}, {"publisher": "نشر نی", "book_title": "بسی ناگفته‌ها", "edition_title_fa": "بسی ناگفته‌ها", "year": 1402, "pages": null, "isbn": null}, {"publisher": "نشر نی", "book_title": "بهار ۷۱", "edition_title_fa": "بهار ۷۱", "year": 1396, "pages": null, "isbn": null}, {"publisher": "نشر نی", "book_title": "بچه و این‌جا کجاست؟", "edition_title_fa": "اینجا کجاست؟", "year": 1403, "pages": null, "isbn": null}, {"publisher": "نشر نی", "book_title": "بچه و این‌جا کجاست؟", "edition_title_fa": "بچه", "year": 1403, "pages": null, "isbn": null}, {"publisher": "نشر نی", "book_title": "تابلو", "edition_title_fa": "تابلو", "year": 1403, "pages": null, "isbn": null}, {"publisher": "نشر نی", "book_title": "تجربه‌های اخیر", "edition_title_fa": "تجربه‌های اخیر", "year": 1403, "pages": null, "isbn": null}, {"publisher": "نشر نی", "book_title": "تراژدی سترگ مادام بوواری", "edition_title_fa": "تراژدی سترگ مادام بوواری", "year": 1402, "pages": null, "isbn": null}, {"publisher": "نشر نی", "book_title": "جنون جورج سوم", "edition_title_fa": "جنون جورج سوم", "year": 1400, "pages": null, "isbn": null}, {"publisher": "نشر نی", "book_title": "جوزف ک", "edition_title_fa": "جوزف ک", "year": 1400, "pages": null, "isbn": null}, {"publisher": "نشر نی", "book_title": "جین ایر", "edition_title_fa": "جین ایر", "year": 1403, "pages": null, "isbn": null}, {"publisher": "نشر نی", "book_title": "حلقه", "edition_title_fa": "حلقه", "year": 1401, "pages": null, "isbn": null}, {"publisher": "نشر نی", "book_title": "خانه", "edition_title_fa": "خانه", "year": 1403, "pages": null, "isbn": null}, {"publisher": "نشر نی", "book_title": "خواب در فنجان خالی", "edition_title_fa": "خواب در فنجان خالی", "year": 1403, "pages": null, "isbn": null}, {"publisher": "نشر نی", "book_title": "خواب‌نامه", "edition_title_fa": "خواب‌نامه", "year": 1403, "pages": null, "isbn": null}, {"publisher": "نشر نی", "book_title": "خواجگان شاهین اژدها", "edition_title_fa": "خواجگان شاهین اژدها", "year": 1404, "pages": null, "isbn": null}, {"publisher": "نشر نی", "book_title": "داستان داروتیا", "edition_title_fa": "داستان داروتیا", "year": 1402, "pages": null, "isbn": null}, {"publisher": "نشر نی", "book_title": "داستان زندگی فیل آفریقایی", "edition_title_fa": "داستان زندگی فیل آفریقایی", "year": 1403, "pages": null, "isbn": null}, {"publisher": "نشر نی", "book_title": "داستان یک پلکان", "edition_title_fa": "داستان یک پلکان", "year": 1403, "pages": null, "isbn": null}, {"publisher": "نشر نی", "book_title": "درخت اقیانوس و آروم‌آروم قدم بردار", "edition_title_fa": "آروم‌آروم قدم بردار", "year": 1405, "pages": null, "isbn": null}, {"publisher": "نشر نی", "book_title": "درخت اقیانوس و آروم‌آروم قدم بردار", "edition_title_fa": "درخت اقیانوس", "year": 1405, "pages": null, "isbn": null}, {"publisher": "نشر نی", "book_title": "دور از آشوب جهان", "edition_title_fa": "دور از آشوب جهان", "year": 1402, "pages": null, "isbn": null}, {"publisher": "نشر نی", "book_title": "دوشس ملفی", "edition_title_fa": "دوشس ملفی", "year": 1397, "pages": null, "isbn": null}, {"publisher": "نشر نی", "book_title": "دون ژوان", "edition_title_fa": "دون ژوان", "year": 1402, "pages": null, "isbn": null}, {"publisher": "نشر نی", "book_title": "دیو جغرافی و دست‌های دکتر زمل وایس", "edition_title_fa": "دست‌های دکتر زمل‌وایس", "year": 1403, "pages": null, "isbn": null}, {"publisher": "نشر نی", "book_title": "دیو جغرافی و دست‌های دکتر زمل وایس", "edition_title_fa": "دیو جغرافی", "year": 1403, "pages": null, "isbn": null}, {"publisher": "نشر نی", "book_title": "روایت عاشقانه‌ای از مرگ در ماه اردیبهشت", "edition_title_fa": "روایت عاشقانه‌ای از مرگ در ماه اردیبهشت", "year": 1403, "pages": null, "isbn": null}, {"publisher": "نشر نی", "book_title": "ساعت ۲۵ / اشخاص", "edition_title_fa": "اشخاص", "year": 1403, "pages": null, "isbn": null}, {"publisher": "نشر نی", "book_title": "ساعت ۲۵ / اشخاص", "edition_title_fa": "ساعت ۲۵", "year": 1403, "pages": null, "isbn": null}, {"publisher": "نشر نی", "book_title": "سنگ، کاغذ، قیچی", "edition_title_fa": "ای خوانندهٔ محترم", "year": 1402, "pages": null, "isbn": null}, {"publisher": "نشر نی", "book_title": "سنگ، کاغذ، قیچی", "edition_title_fa": "سنگ، کاغذ، قیچی", "year": 1402, "pages": null, "isbn": null}, {"publisher": "نشر نی", "book_title": "سنگ، کاغذ، قیچی", "edition_title_fa": "شبگرد", "year": 1402, "pages": null, "isbn": null}, {"publisher": "نشر نی", "book_title": "سنگ، کاغذ، قیچی", "edition_title_fa": "مشعل‌داران", "year": 1402, "pages": null, "isbn": null}, {"publisher": "نشر نی", "book_title": "سه‌گانه صندلی", "edition_title_fa": "اتاق مخفی", "year": 1405, "pages": null, "isbn": null}, {"publisher": "نشر نی", "book_title": "سه‌گانه صندلی", "edition_title_fa": "صندلی", "year": 1405, "pages": null, "isbn": null}, {"publisher": "نشر نی", "book_title": "سه‌گانه صندلی", "edition_title_fa": "من کسی را ندارم", "year": 1405, "pages": null, "isbn": null}, {"publisher": "نشر نی", "book_title": "سه‌گانه کوچ: استرالیا، اهالی کاله، مدیترانه‌ای", "edition_title_fa": "استرالیا", "year": 1405, "pages": null, "isbn": null}, {"publisher": "نشر نی", "book_title": "سه‌گانه کوچ: استرالیا، اهالی کاله، مدیترانه‌ای", "edition_title_fa": "اهالی کاله", "year": 1405, "pages": null, "isbn": null}, {"publisher": "نشر نی", "book_title": "سه‌گانه کوچ: استرالیا، اهالی کاله، مدیترانه‌ای", "edition_title_fa": "مدیترانه‌ای", "year": 1405, "pages": null, "isbn": null}, {"publisher": "نشر نی", "book_title": "سوخته از یخ", "edition_title_fa": "سوخته از یخ", "year": 1403, "pages": null, "isbn": null}, {"publisher": "نشر نی", "book_title": "سیندخت", "edition_title_fa": "سیندخت", "year": 1403, "pages": null, "isbn": null}, {"publisher": "نشر نی", "book_title": "شاه‌موش و مارا و دیوار", "edition_title_fa": "دیوار", "year": 1404, "pages": null, "isbn": null}, {"publisher": "نشر نی", "book_title": "شاه‌موش و مارا و دیوار", "edition_title_fa": "شاه‌موش", "year": 1404, "pages": null, "isbn": null}, {"publisher": "نشر نی", "book_title": "شاه‌موش و مارا و دیوار", "edition_title_fa": "مارا", "year": 1404, "pages": null, "isbn": null}, {"publisher": "نشر نی", "book_title": "شب را توصیف کن", "edition_title_fa": "شب را توصیف کن", "year": 1401, "pages": null, "isbn": null}, {"publisher": "نشر نی", "book_title": "شب شرقی و ایستگاه هفتم", "edition_title_fa": "ایستگاه هفتم", "year": 1402, "pages": null, "isbn": null}, {"publisher": "نشر نی", "book_title": "شب شرقی و ایستگاه هفتم", "edition_title_fa": "شب شرقی", "year": 1402, "pages": null, "isbn": null}, {"publisher": "نشر نی", "book_title": "شکلک", "edition_title_fa": "شکلک", "year": 1403, "pages": null, "isbn": null}, {"publisher": "نشر نی", "book_title": "شگفت و بی‌شکست", "edition_title_fa": "شگفت و بی‌شکست", "year": 1402, "pages": null, "isbn": null}, {"publisher": "نشر نی", "book_title": "قانون پیران", "edition_title_fa": "قانون پیران", "year": 1403, "pages": null, "isbn": null}, {"publisher": "نشر نی", "book_title": "لطیف است شب", "edition_title_fa": "لطیف است شب", "year": 1400, "pages": null, "isbn": null}, {"publisher": "نشر نی", "book_title": "لطیفه پس از شام", "edition_title_fa": "لطیفه پس از شام", "year": 1403, "pages": null, "isbn": null}, {"publisher": "نشر نی", "book_title": "مارینو فالیرو، دوک ونیز", "edition_title_fa": "مارینو فالیرو، دوک ونیز", "year": 1405, "pages": null, "isbn": null}, {"publisher": "نشر نی", "book_title": "مانفرد", "edition_title_fa": "مانفرد", "year": 1403, "pages": null, "isbn": null}, {"publisher": "نشر نی", "book_title": "مدئای منهتن", "edition_title_fa": "مدئای منهتن", "year": 1399, "pages": null, "isbn": null}, {"publisher": "نشر نی", "book_title": "مرده‌سوزی", "edition_title_fa": "مرده‌سوزی", "year": 1402, "pages": null, "isbn": null}, {"publisher": "نشر نی", "book_title": "من و خاله جانم", "edition_title_fa": "من و خاله جانم", "year": 1398, "pages": null, "isbn": null}, {"publisher": "نشر نی", "book_title": "موجود دوست‌داشتنی", "edition_title_fa": "موجود دوست‌داشتنی", "year": 1404, "pages": null, "isbn": null}, {"publisher": "نشر نی", "book_title": "میدان قهرمانان و کلاوس پایمان برای خودش شلوار می‌خرد و با من غذا می‌خورد", "edition_title_fa": "کلاوس پایمان برای خودش شلوار می‌خرد و با من غذا می‌خورد", "year": 1405, "pages": null, "isbn": null}, {"publisher": "نشر نی", "book_title": "میدان قهرمانان و کلاوس پایمان برای خودش شلوار می‌خرد و با من غذا می‌خورد", "edition_title_fa": "میدان قهرمانان", "year": 1405, "pages": null, "isbn": null}, {"publisher": "نشر نی", "book_title": "ناامنی", "edition_title_fa": "ناامنی", "year": 1405, "pages": null, "isbn": null}, {"publisher": "نشر نی", "book_title": "هزار و یک شب", "edition_title_fa": "هزار و یک شب", "year": 1402, "pages": null, "isbn": null}, {"publisher": "نشر نی", "book_title": "هفت شاهدخت و ژویزل و درون", "edition_title_fa": "درون", "year": 1402, "pages": null, "isbn": null}, {"publisher": "نشر نی", "book_title": "هفت شاهدخت و ژویزل و درون", "edition_title_fa": "ژویزل", "year": 1402, "pages": null, "isbn": null}, {"publisher": "نشر نی", "book_title": "هفت شاهدخت و ژویزل و درون", "edition_title_fa": "هفت شاهدخت", "year": 1402, "pages": null, "isbn": null}, {"publisher": "نشر نی", "book_title": "همچون درون آینه", "edition_title_fa": "همچون درون آینه", "year": 1401, "pages": null, "isbn": null}, {"publisher": "نشر نی", "book_title": "وانیا و مرغ دریایی", "edition_title_fa": "مرغ دریایی", "year": 1404, "pages": null, "isbn": null}, {"publisher": "نشر نی", "book_title": "وانیا و مرغ دریایی", "edition_title_fa": "وانیا", "year": 1404, "pages": null, "isbn": null}, {"publisher": "نشر نی", "book_title": "پدر و مادر عزیزم", "edition_title_fa": "پدر و مادر عزیزم", "year": 1404, "pages": null, "isbn": null}, {"publisher": "نشر نی", "book_title": "پدرو و کاپیتان", "edition_title_fa": "پدرو و کاپیتان", "year": 1401, "pages": null, "isbn": null}, {"publisher": "نشر نی", "book_title": "پروانه و یوغ", "edition_title_fa": "پروانه و یوغ", "year": 1403, "pages": null, "isbn": null}, {"publisher": "نشر نی", "book_title": "پری دریایی", "edition_title_fa": "پری دریایی", "year": 1401, "pages": null, "isbn": null}, {"publisher": "نشر نی", "book_title": "پس از باران", "edition_title_fa": "پس از باران", "year": 1403, "pages": null, "isbn": null}, {"publisher": "نشر نی", "book_title": "پسربچه تخس", "edition_title_fa": "پسربچه تخس", "year": 1400, "pages": null, "isbn": null}, {"publisher": "نشر نی", "book_title": "پنجره زیرزمین", "edition_title_fa": "پنجره زیرزمین", "year": 1403, "pages": null, "isbn": null}, {"publisher": "نشر نی", "book_title": "پنلوپه", "edition_title_fa": "پنلوپه", "year": 1403, "pages": null, "isbn": null}, {"publisher": "نشر نی", "book_title": "چهار دقیقه و همان چهار دقیقه", "edition_title_fa": "چهار دقیقه", "year": 1399, "pages": null, "isbn": null}, {"publisher": "نشر نی", "book_title": "چهار دقیقه و همان چهار دقیقه", "edition_title_fa": "همان چهار دقیقه", "year": 1399, "pages": null, "isbn": null}, {"publisher": "نشر نی", "book_title": "چهار پرتره از مادران و حراج اثاث خانه و چه بر سر بتی لمون آمد؟ و زن دیگر", "edition_title_fa": "چه بر سر بتی لمون آمد؟", "year": 1404, "pages": null, "isbn": null}, {"publisher": "نشر نی", "book_title": "چهار پرتره از مادران و حراج اثاث خانه و چه بر سر بتی لمون آمد؟ و زن دیگر", "edition_title_fa": "چهار پرتره از مادران", "year": 1404, "pages": null, "isbn": null}, {"publisher": "نشر نی", "book_title": "چهار پرتره از مادران و حراج اثاث خانه و چه بر سر بتی لمون آمد؟ و زن دیگر", "edition_title_fa": "حراج اثاث خانه", "year": 1404, "pages": null, "isbn": null}, {"publisher": "نشر نی", "book_title": "چهار پرتره از مادران و حراج اثاث خانه و چه بر سر بتی لمون آمد؟ و زن دیگر", "edition_title_fa": "زن دیگر", "year": 1404, "pages": null, "isbn": null}, {"publisher": "نشر نی", "book_title": "چون آوایی از داود", "edition_title_fa": "چون آوایی از داود", "year": 1387, "pages": null, "isbn": null}, {"publisher": "نشر نی", "book_title": "کافه کنار سد", "edition_title_fa": "کافه کنار سد", "year": 1403, "pages": null, "isbn": null}, {"publisher": "نشر نی", "book_title": "کروکودیل", "edition_title_fa": "کروکودیل", "year": 1402, "pages": null, "isbn": null}, {"publisher": "نشر نی", "book_title": "کسی می‌آید", "edition_title_fa": "کسی می‌آید", "year": 1397, "pages": null, "isbn": null}, {"publisher": "نشر نی", "book_title": "کنفرانس یالتا و قطار هیچ و پوچ", "edition_title_fa": "قطار هیچ و پوچ", "year": 1403, "pages": null, "isbn": null}, {"publisher": "نشر نی", "book_title": "کنفرانس یالتا و قطار هیچ و پوچ", "edition_title_fa": "کنفرانس یالتا", "year": 1403, "pages": null, "isbn": null}, {"publisher": "نشر نی", "book_title": "گتسبی بزرگ", "edition_title_fa": "گتسبی بزرگ", "year": 1403, "pages": null, "isbn": null}, {"publisher": "نشر نی", "book_title": "پنج نمایشنامه از ائوریپیدس", "edition_title_fa": "الکترا", "year": 1404, "pages": 555, "isbn": "978-964-185-466-1"}, {"publisher": "نشر نی", "book_title": "پنج نمایشنامه از ائوریپیدس", "edition_title_fa": "ایپولیتوس", "year": 1404, "pages": 555, "isbn": "978-964-185-466-1"}, {"publisher": "نشر نی", "book_title": "پنج نمایشنامه از ائوریپیدس", "edition_title_fa": "باکخانت‌ها", "year": 1404, "pages": 555, "isbn": "978-964-185-466-1"}, {"publisher": "نشر نی", "book_title": "پنج نمایشنامه از ائوریپیدس", "edition_title_fa": "زنان تروا", "year": 1404, "pages": 555, "isbn": "978-964-185-466-1"}, {"publisher": "نشر نی", "book_title": "پنج نمایشنامه از ائوریپیدس", "edition_title_fa": "مده‌آ", "year": 1404, "pages": 555, "isbn": "978-964-185-466-1"}, {"publisher": "نشر نی", "book_title": "عبور از حلقه و دو نمایشنامه دیگر", "edition_title_fa": "آدم که نیازش فقط به نون نیست", "year": 1384, "pages": 80, "isbn": "978-964-312-753-4"}, {"publisher": "نشر نی", "book_title": "عبور از حلقه و دو نمایشنامه دیگر", "edition_title_fa": "عبور از حلقه", "year": 1384, "pages": 80, "isbn": "978-964-312-753-4"}, {"publisher": "نشر نی", "book_title": "عبور از حلقه و دو نمایشنامه دیگر", "edition_title_fa": "وضع بغرنج", "year": 1384, "pages": 80, "isbn": "978-964-312-753-4"}, {"publisher": "نشر بیدگل", "book_title": "تشنگی و دو نمایشنامۀ دیگر", "edition_title_fa": "بی‌پروایی", "year": null, "pages": null, "isbn": "978-600-7806-85-2"}, {"publisher": "نشر بیدگل", "book_title": "تشنگی و دو نمایشنامۀ دیگر", "edition_title_fa": "تشنگی", "year": null, "pages": null, "isbn": "978-600-7806-85-2"}, {"publisher": "نشر بیدگل", "book_title": "تشنگی و دو نمایشنامۀ دیگر", "edition_title_fa": "سقط جنین", "year": null, "pages": null, "isbn": "978-600-7806-85-2"}, {"publisher": "نشر قطره", "book_title": "شام خداحافظی", "edition_title_fa": "شام خداحافظی", "year": null, "pages": null, "isbn": "978-622-201-860-3"}, {"publisher": "نشر قطره", "book_title": "دوره‌ی 10 جلدی مولیر", "edition_title_fa": "دوره‌ی 10 جلدی مولیر", "year": null, "pages": null, "isbn": null}, {"publisher": "نشر قطره", "book_title": "دوره‌ی 7 جلدی آریستوفانیس", "edition_title_fa": "دوره‌ی 7 جلدی آریستوفانیس", "year": null, "pages": null, "isbn": null}, {"publisher": "نشر قطره", "book_title": "سعادت (رؤیای مهندس رین در چهار پرده)", "edition_title_fa": "سعادت (رؤیای مهندس رین در چهار پرده)", "year": null, "pages": null, "isbn": "978-600-119-727-7"}, {"publisher": "نشر قطره", "book_title": "مفیستو", "edition_title_fa": "مفیستو", "year": null, "pages": null, "isbn": "978-964-341-461-0"}, {"publisher": "نشر قطره", "book_title": "مضحکه‌نامه‌ی دن کیشوت لامانچایی", "edition_title_fa": "مضحکه‌نامه‌ی دن کیشوت لامانچایی", "year": null, "pages": null, "isbn": "978-964-341-609-6"}, {"publisher": "نشر قطره", "book_title": "کلبه‌ی عموتُم", "edition_title_fa": "کلبه‌ی عموتُم", "year": null, "pages": null, "isbn": "978-964-341-576-1"}, {"publisher": "نشر قطره", "book_title": "از بامداد تا نیمه‌شب", "edition_title_fa": "از بامداد تا نیمه‌شب", "year": 1387, "pages": null, "isbn": "978-964-341-815-1"}, {"publisher": "نشر قطره", "book_title": "از خون سیاوش", "edition_title_fa": "از خون سیاوش", "year": 1384, "pages": 96, "isbn": null}, {"publisher": "نشر قطره", "book_title": "ترکه‌ها و استخوان‌ها", "edition_title_fa": "ترکه‌ها و استخوان‌ها", "year": 1389, "pages": null, "isbn": "978-600-119-044-5"}, {"publisher": "نشر قطره", "book_title": "تیاتر کمدی و عروس ایرانی", "edition_title_fa": "تیاتر کمدی", "year": 1403, "pages": 204, "isbn": null}, {"publisher": "نشر قطره", "book_title": "تیاتر کمدی و عروس ایرانی", "edition_title_fa": "عروس ایرانی", "year": 1403, "pages": 204, "isbn": null}, {"publisher": "نشر قطره", "book_title": "تیغ کهنه", "edition_title_fa": "تیغ کهنه", "year": 1386, "pages": null, "isbn": "978-964-341-723-9"}, {"publisher": "نشر قطره", "book_title": "در اعماق گورکی", "edition_title_fa": "در اعماق گورکی", "year": 1404, "pages": null, "isbn": "978-964-341-404-7"}, {"publisher": "نشر قطره", "book_title": "روبات‌ها", "edition_title_fa": "روبات‌ها", "year": 1392, "pages": null, "isbn": "978-600-119-605-8"}, {"publisher": "نشر قطره", "book_title": "ستارگان در آسمان بامدادی", "edition_title_fa": "ستارگان در آسمان بامدادی", "year": 1384, "pages": null, "isbn": "978-964-341-420-7"}, {"publisher": "نشر قطره", "book_title": "شب‌های آوینیون", "edition_title_fa": "شب‌های آوینیون", "year": 1387, "pages": null, "isbn": "978-964-341-753-6"}, {"publisher": "نشر قطره", "book_title": "طوفان بر فراز خیابان سایکمور", "edition_title_fa": "طوفان بر فراز خیابان سایکمور", "year": 1386, "pages": null, "isbn": "978-964-341-630-0"}, {"publisher": "نشر قطره", "book_title": "عشق لرزه", "edition_title_fa": "عشق لرزه", "year": 1404, "pages": null, "isbn": "978-964-341-828-1"}, {"publisher": "نشر قطره", "book_title": "قصه ی باغ زالزالک", "edition_title_fa": "قصه ی باغ زالزالک", "year": 1386, "pages": 160, "isbn": "978-964-341-605-8"}, {"publisher": "نشر قطره", "book_title": "ما عددی نیستیم", "edition_title_fa": "ما عددی نیستیم", "year": 1390, "pages": null, "isbn": "978-600-119-485-6"}, {"publisher": "نشر قطره", "book_title": "یک زندگی کوچک", "edition_title_fa": "یک زندگی کوچک", "year": 1383, "pages": null, "isbn": "978-964-341-268-5"}, {"publisher": "نشر قطره", "book_title": "هفت نمایشنامه تک‌پرده‌ای", "edition_title_fa": "اشتیاق، گزش و تحجر", "year": null, "pages": 247, "isbn": "978-964-341-579-2"}, {"publisher": "نشر قطره", "book_title": "هفت نمایشنامه تک‌پرده‌ای", "edition_title_fa": "بارقه‌ی واقعیت", "year": null, "pages": 247, "isbn": "978-964-341-579-2"}, {"publisher": "نشر قطره", "book_title": "هفت نمایشنامه تک‌پرده‌ای", "edition_title_fa": "بانوی سیاه غزل‌ها", "year": null, "pages": 247, "isbn": "978-964-341-579-2"}, {"publisher": "نشر قطره", "book_title": "هفت نمایشنامه تک‌پرده‌ای", "edition_title_fa": "مراسم تطهیر بلانکو پوزنت", "year": null, "pages": 247, "isbn": "978-964-341-579-2"}, {"publisher": "نشر قطره", "book_title": "هفت نمایشنامه تک‌پرده‌ای", "edition_title_fa": "دروغ‌های هنری عاشق", "year": null, "pages": 247, "isbn": "978-964-341-579-2"}, {"publisher": "انتشارات نیلا", "book_title": "تانگو", "edition_title_fa": "تانگو", "year": 1382, "pages": 140, "isbn": "978-964-6900-35-6"}, {"publisher": "انتشارات نیلا", "book_title": "اکوئوس (اسب)", "edition_title_fa": "اکوئوس (اسب)", "year": 1404, "pages": 160, "isbn": "978-600-122-221-4"}, {"publisher": "انتشارات نیلا", "book_title": "آخرین نوار کراپ", "edition_title_fa": "آخرین نوار کراپ", "year": 1402, "pages": 20, "isbn": "978-964-8573-99-2"}, {"publisher": "انتشارات نیلا", "book_title": "شب به‌خیر دزدمونا (روز به‌خیر ژولیت)", "edition_title_fa": "شب به‌خیر دزدمونا (روز به‌خیر ژولیت)", "year": 1402, "pages": null, "isbn": "978-600-122-201-6"}, {"publisher": "انتشارات نیلا", "book_title": "وقتِ خوش", "edition_title_fa": "وقتِ خوش", "year": 1401, "pages": null, "isbn": null}]
$bfdata$) AS r(
      publisher text,
      book_title text,
      edition_title_fa text,
      year integer,
      pages integer,
      isbn text
    )
  LOOP
    v_pub_key := public.normalize_publisher_key(v_bf.publisher);

    UPDATE public.books b
    SET
      publication_year_solar = COALESCE(b.publication_year_solar, v_bf.year),
      total_page_count       = COALESCE(b.total_page_count, v_bf.pages),
      isbn                   = COALESCE(NULLIF(btrim(b.isbn), ''), v_bf.isbn)
    WHERE public.normalize_publisher_key(b.publisher) = v_pub_key
      AND public.normalize_farsi_search_key(b.title_fa) = public.normalize_farsi_search_key(v_bf.book_title)
      AND (
        (v_bf.year IS NOT NULL AND b.publication_year_solar IS NULL)
        OR (v_bf.pages IS NOT NULL AND b.total_page_count IS NULL)
        OR (v_bf.isbn IS NOT NULL AND NULLIF(btrim(b.isbn), '') IS NULL)
      );

    IF v_bf.edition_title_fa IS NOT NULL THEN
      UPDATE public.farsi_editions fe
      SET
        publication_year_solar = COALESCE(fe.publication_year_solar, v_bf.year),
        page_count             = CASE
                                   WHEN fe.is_in_collection = false THEN COALESCE(fe.page_count, v_bf.pages)
                                   ELSE fe.page_count
                                 END,
        isbn                   = COALESCE(NULLIF(btrim(fe.isbn), ''), v_bf.isbn)
      WHERE public.normalize_publisher_key(fe.publisher) = v_pub_key
        AND public.normalize_farsi_search_key(fe.title_fa) = public.normalize_farsi_search_key(v_bf.edition_title_fa)
        AND (
          (v_bf.year IS NOT NULL AND fe.publication_year_solar IS NULL)
          OR (fe.is_in_collection = false AND v_bf.pages IS NOT NULL AND fe.page_count IS NULL)
          OR (v_bf.isbn IS NOT NULL AND NULLIF(btrim(fe.isbn), '') IS NULL)
        );
    END IF;
  END LOOP;
END;
$backfill_meta$;

-- ----------------------------------------------------------------------------
-- 4. Idempotent import of verified missing books & stage plays
-- ----------------------------------------------------------------------------
DO $import_audit_20261215$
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
    SELECT * FROM jsonb_to_recordset($auditcatalog$
[
  {
    "publisher": "انتشارات ققنوس",
    "book_title": "آخربازی، در انتظار گودو",
    "is_collection": true,
    "isbn": "978-964-311-371-1",
    "year": 1386,
    "pages": 216,
    "plays": [
      {
        "title_fa": "در انتظار گودو",
        "playwright_fa": [
          "ساموئل بکت"
        ],
        "playwright_latin": [
          "Samuel Beckett"
        ],
        "translator_fa": [
          "بهروز حاجی‌محمدی"
        ],
        "source_language": "fr",
        "original_title": "En attendant Godot",
        "title_en": "Waiting for Godot",
        "written_year": 1953,
        "written_year_calendar": "gregorian"
      }
    ]
  },
  {
    "publisher": "انتشارات ققنوس",
    "book_title": "آونگ خاطره‌های ما و دو نمایشنامه دیگر",
    "is_collection": true,
    "isbn": "978-964-311-421-3",
    "year": 1382,
    "pages": 208,
    "plays": [
      {
        "title_fa": "آونگ خاطره‌های ما",
        "playwright_fa": [
          "عباس معروفی"
        ],
        "playwright_latin": [
          "Abbas Maroufi"
        ],
        "translator_fa": [],
        "source_language": "fa",
        "original_title": null,
        "title_en": null,
        "written_year": null,
        "written_year_calendar": null
      },
      {
        "title_fa": "دلی‌بای و آهو",
        "playwright_fa": [
          "عباس معروفی"
        ],
        "playwright_latin": [
          "Abbas Maroufi"
        ],
        "translator_fa": [],
        "source_language": "fa",
        "original_title": null,
        "title_en": null,
        "written_year": null,
        "written_year_calendar": null
      },
      {
        "title_fa": "ورگ",
        "playwright_fa": [
          "عباس معروفی"
        ],
        "playwright_latin": [
          "Abbas Maroufi"
        ],
        "translator_fa": [],
        "source_language": "fa",
        "original_title": null,
        "title_en": null,
        "written_year": null,
        "written_year_calendar": null
      }
    ]
  },
  {
    "publisher": "انتشارات ققنوس",
    "book_title": "آسید کاظم و دو نمایشنامه دیگر",
    "is_collection": true,
    "isbn": "978-964-311-422-0",
    "year": 1383,
    "pages": 190,
    "plays": [
      {
        "title_fa": "آسید کاظم",
        "playwright_fa": [
          "محمود استادمحمد"
        ],
        "playwright_latin": [
          "Mahmoud Ostadmohammad"
        ],
        "translator_fa": [],
        "source_language": "fa",
        "original_title": null,
        "title_en": null,
        "written_year": null,
        "written_year_calendar": null
      },
      {
        "title_fa": "شب بیست و یکم",
        "playwright_fa": [
          "محمود استادمحمد"
        ],
        "playwright_latin": [
          "Mahmoud Ostadmohammad"
        ],
        "translator_fa": [],
        "source_language": "fa",
        "original_title": null,
        "title_en": null,
        "written_year": null,
        "written_year_calendar": null
      },
      {
        "title_fa": "سپنج رنج و شکنج",
        "playwright_fa": [
          "محمود استادمحمد"
        ],
        "playwright_latin": [
          "Mahmoud Ostadmohammad"
        ],
        "translator_fa": [],
        "source_language": "fa",
        "original_title": null,
        "title_en": null,
        "written_year": null,
        "written_year_calendar": null
      }
    ]
  },
  {
    "publisher": "انتشارات ققنوس",
    "book_title": "کافه مک‌ادم",
    "is_collection": false,
    "isbn": "978-964-311-995-9",
    "year": 1391,
    "pages": 96,
    "plays": [
      {
        "title_fa": "کافه مک‌ادم",
        "playwright_fa": [
          "محمود استادمحمد"
        ],
        "playwright_latin": [
          "Mahmoud Ostadmohammad"
        ],
        "translator_fa": [],
        "source_language": "fa",
        "original_title": null,
        "title_en": null,
        "written_year": null,
        "written_year_calendar": null
      }
    ]
  },
  {
    "publisher": "انتشارات ققنوس",
    "book_title": "حواستون به پیرزن‌هایی که از تنهایی پوسیده‌ن باشه",
    "is_collection": false,
    "isbn": "978-600-278-456-8",
    "year": 1397,
    "pages": 120,
    "plays": [
      {
        "title_fa": "حواستون به پیرزن‌هایی که از تنهایی پوسیده‌ن باشه",
        "playwright_fa": [
          "ماتئی ویسنی‌یک"
        ],
        "playwright_latin": [
          "Matéi Visniec"
        ],
        "translator_fa": [
          "محمد تمدنی"
        ],
        "source_language": "fr",
        "original_title": "Attention aux vieilles dames rongées par la solitude",
        "title_en": null,
        "written_year": null,
        "written_year_calendar": null
      }
    ]
  },
  {
    "publisher": "فرهنگ نشر نو",
    "book_title": "شب‌های آوینیون",
    "is_collection": false,
    "isbn": "978-600-8547-62-4",
    "year": 1397,
    "pages": null,
    "plays": [
      {
        "title_fa": "شب‌های آوینیون",
        "playwright_fa": [
          "کوروش نریمانی"
        ],
        "playwright_latin": [
          "Kourosh Narimani"
        ],
        "translator_fa": [],
        "source_language": "fa",
        "original_title": null,
        "title_en": null,
        "written_year": null,
        "written_year_calendar": null
      }
    ]
  },
  {
    "publisher": "فرهنگ نشر نو",
    "book_title": "روز رستاخیز",
    "is_collection": false,
    "isbn": "978-600-8547-60-0",
    "year": 1397,
    "pages": 80,
    "plays": [
      {
        "title_fa": "روز رستاخیز",
        "playwright_fa": [
          "محمد چرمشیر",
          "فرهاد مهندس‌پور"
        ],
        "playwright_latin": [
          "Mohammad Charmshir",
          "Farhad Mohandespour"
        ],
        "translator_fa": [],
        "source_language": "fa",
        "original_title": null,
        "title_en": null,
        "written_year": null,
        "written_year_calendar": null
      }
    ]
  },
  {
    "publisher": "فرهنگ نشر نو",
    "book_title": "مهرگیاه",
    "is_collection": false,
    "isbn": "978-600-490-607-4",
    "year": 1404,
    "pages": 112,
    "plays": [
      {
        "title_fa": "مهرگیاه",
        "playwright_fa": [
          "نیکولو ماکیاولی"
        ],
        "playwright_latin": [
          "Niccolò Machiavelli"
        ],
        "translator_fa": [
          "هوشنگ پیرنظر"
        ],
        "source_language": "it",
        "original_title": "La Mandragola",
        "title_en": "The Mandrake",
        "written_year": 1518,
        "written_year_calendar": "gregorian"
      }
    ]
  },
  {
    "publisher": "فرهنگ نشر نو",
    "book_title": "صحنه و روشنگری: آثار نمایشی سید علی نصر",
    "is_collection": true,
    "isbn": "978-600-490-118-5",
    "year": 1402,
    "pages": 1741,
    "plays": [
      {
        "title_fa": "سیروس",
        "playwright_fa": [
          "سید علی نصر"
        ],
        "playwright_latin": [
          "Seyyed Ali Nasr"
        ],
        "translator_fa": [],
        "source_language": "fa",
        "original_title": null,
        "title_en": null,
        "written_year": null,
        "written_year_calendar": null
      },
      {
        "title_fa": "اشتباه لپی",
        "playwright_fa": [
          "سید علی نصر"
        ],
        "playwright_latin": [
          "Seyyed Ali Nasr"
        ],
        "translator_fa": [],
        "source_language": "fa",
        "original_title": null,
        "title_en": null,
        "written_year": null,
        "written_year_calendar": null
      },
      {
        "title_fa": "نتیجه تعدد زوجات",
        "playwright_fa": [
          "سید علی نصر"
        ],
        "playwright_latin": [
          "Seyyed Ali Nasr"
        ],
        "translator_fa": [],
        "source_language": "fa",
        "original_title": null,
        "title_en": null,
        "written_year": null,
        "written_year_calendar": null
      },
      {
        "title_fa": "زن بی‌وفا",
        "playwright_fa": [
          "سید علی نصر"
        ],
        "playwright_latin": [
          "Seyyed Ali Nasr"
        ],
        "translator_fa": [],
        "source_language": "fa",
        "original_title": null,
        "title_en": null,
        "written_year": null,
        "written_year_calendar": null
      },
      {
        "title_fa": "قمارخانه",
        "playwright_fa": [
          "سید علی نصر"
        ],
        "playwright_latin": [
          "Seyyed Ali Nasr"
        ],
        "translator_fa": [],
        "source_language": "fa",
        "original_title": null,
        "title_en": null,
        "written_year": null,
        "written_year_calendar": null
      },
      {
        "title_fa": "عوام‌فریب سالوس",
        "playwright_fa": [
          "سید علی نصر"
        ],
        "playwright_latin": [
          "Seyyed Ali Nasr"
        ],
        "translator_fa": [],
        "source_language": "fa",
        "original_title": null,
        "title_en": null,
        "written_year": null,
        "written_year_calendar": null
      },
      {
        "title_fa": "سه عروسی در یک شب",
        "playwright_fa": [
          "سید علی نصر"
        ],
        "playwright_latin": [
          "Seyyed Ali Nasr"
        ],
        "translator_fa": [],
        "source_language": "fa",
        "original_title": null,
        "title_en": null,
        "written_year": null,
        "written_year_calendar": null
      }
    ]
  },
  {
    "publisher": "نشر اختران",
    "book_title": "یه کلیک کوچولو و دو نمایشنامه دیگر",
    "is_collection": true,
    "isbn": "978-964-207-105-0",
    "year": 1396,
    "pages": 85,
    "plays": [
      {
        "title_fa": "شام آخر",
        "playwright_fa": [
          "محمدرضا کوهستانی"
        ],
        "playwright_latin": [
          "Mohammadreza Kouhestani"
        ],
        "translator_fa": [],
        "source_language": "fa",
        "original_title": null,
        "title_en": null,
        "written_year": null,
        "written_year_calendar": null
      },
      {
        "title_fa": "وقت سکوت عروسک‌ها",
        "playwright_fa": [
          "محمدرضا کوهستانی"
        ],
        "playwright_latin": [
          "Mohammadreza Kouhestani"
        ],
        "translator_fa": [],
        "source_language": "fa",
        "original_title": null,
        "title_en": null,
        "written_year": null,
        "written_year_calendar": null
      }
    ]
  },
  {
    "publisher": "نشر اختران",
    "book_title": "نوشتن در تاریکی",
    "is_collection": false,
    "isbn": "978-964-8897-82-1",
    "year": 1394,
    "pages": null,
    "plays": [
      {
        "title_fa": "نوشتن در تاریکی",
        "playwright_fa": [
          "محمد یعقوبی"
        ],
        "playwright_latin": [
          "Mohammad Yaghoubi"
        ],
        "translator_fa": [],
        "source_language": "fa",
        "original_title": null,
        "title_en": null,
        "written_year": null,
        "written_year_calendar": null
      }
    ]
  },
  {
    "publisher": "نشر اختران",
    "book_title": "چکامه‌های روشنایی",
    "is_collection": false,
    "isbn": "978-964-207-047-3",
    "year": 1394,
    "pages": 104,
    "plays": [
      {
        "title_fa": "چکامه‌های روشنایی",
        "playwright_fa": [
          "علی اتحاد"
        ],
        "playwright_latin": [
          "Ali Ettehad"
        ],
        "translator_fa": [],
        "source_language": "fa",
        "original_title": null,
        "title_en": null,
        "written_year": null,
        "written_year_calendar": null
      }
    ]
  },
  {
    "publisher": "نشر اختران",
    "book_title": "بینگو: صحنه‌هایی از پول و مرگ",
    "is_collection": false,
    "isbn": "978-964-207-040-4",
    "year": 1395,
    "pages": null,
    "plays": [
      {
        "title_fa": "بینگو",
        "playwright_fa": [
          "ادوارد باند"
        ],
        "playwright_latin": [
          "Edward Bond"
        ],
        "translator_fa": [
          "بابک اشرف‌خانی"
        ],
        "source_language": "en",
        "original_title": "Bingo: Scenes of Money and Death",
        "title_en": "Bingo",
        "written_year": 1973,
        "written_year_calendar": "gregorian"
      }
    ]
  },
  {
    "publisher": "نشر اختران",
    "book_title": "ساوانا بای",
    "is_collection": false,
    "isbn": "978-964-8897-88-3",
    "year": 1395,
    "pages": 87,
    "plays": [
      {
        "title_fa": "ساوانا بای",
        "playwright_fa": [
          "مارگریت دوراس"
        ],
        "playwright_latin": [
          "Marguerite Duras"
        ],
        "translator_fa": [
          "قاسم روبین"
        ],
        "source_language": "fr",
        "original_title": "Savannah Bay",
        "title_en": "Savannah Bay",
        "written_year": 1982,
        "written_year_calendar": "gregorian"
      }
    ]
  },
  {
    "publisher": "نشر هنوز",
    "book_title": "پناهجووووو: در این قایق لعنتی دیگر جا نیست",
    "is_collection": false,
    "isbn": "978-622-7255-26-3",
    "year": 1400,
    "pages": 164,
    "plays": [
      {
        "title_fa": "در این قایق لعنتی دیگر جا نیست",
        "playwright_fa": [
          "ماتئی ویسنی‌یک"
        ],
        "playwright_latin": [
          "Matéi Visniec"
        ],
        "translator_fa": [
          "زهره خلیلی"
        ],
        "source_language": "fr",
        "original_title": "Migraaaants ou y'en a trop sur ce putain de bateau",
        "title_en": "Migraaaants",
        "written_year": null,
        "written_year_calendar": null
      }
    ]
  },
  {
    "publisher": "نشر ثالث",
    "book_title": "اتللو",
    "is_collection": false,
    "isbn": "978-600-405-122-4",
    "year": null,
    "pages": 128,
    "plays": [
      {
        "title_fa": "اتللو",
        "playwright_fa": [
          "ویلیام شکسپیر"
        ],
        "playwright_latin": [
          "William Shakespeare"
        ],
        "translator_fa": [
          "عبدالحسین نوشین"
        ],
        "source_language": "en",
        "original_title": "Othello",
        "title_en": "Othello",
        "written_year": 1603,
        "written_year_calendar": "gregorian"
      }
    ]
  },
  {
    "publisher": "نشر ثالث",
    "book_title": "مگس‌ها",
    "is_collection": false,
    "isbn": "978-964-380-448-0",
    "year": 1387,
    "pages": 168,
    "plays": [
      {
        "title_fa": "مگس‌ها",
        "playwright_fa": [
          "ژان‌پل سارتر"
        ],
        "playwright_latin": [
          "Jean-Paul Sartre"
        ],
        "translator_fa": [
          "مهدی روشن‌زاده"
        ],
        "source_language": "fr",
        "original_title": "Les Mouches",
        "title_en": "The Flies",
        "written_year": 1943,
        "written_year_calendar": "gregorian"
      }
    ]
  },
  {
    "publisher": "نشر ثالث",
    "book_title": "حرفه‌ای",
    "is_collection": false,
    "isbn": "978-622-384-204-7",
    "year": 1403,
    "pages": 64,
    "plays": [
      {
        "title_fa": "حرفه‌ای",
        "playwright_fa": [
          "دوشان کواچویچ"
        ],
        "playwright_latin": [
          "Dušan Kovačević"
        ],
        "translator_fa": [
          "ایرج امامی"
        ],
        "source_language": "sr",
        "original_title": "Profesionalac",
        "title_en": "The Professional",
        "written_year": 1990,
        "written_year_calendar": "gregorian"
      }
    ]
  },
  {
    "publisher": "نشر ثالث",
    "book_title": "مسئله غامض",
    "is_collection": false,
    "isbn": "978-600-405-205-4",
    "year": 1397,
    "pages": 136,
    "plays": [
      {
        "title_fa": "مسئله غامض",
        "playwright_fa": [
          "تام استاپارد"
        ],
        "playwright_latin": [
          "Tom Stoppard"
        ],
        "translator_fa": [
          "سمیرامیس بابایی"
        ],
        "source_language": "en",
        "original_title": "The Hard Problem",
        "title_en": "The Hard Problem",
        "written_year": 2015,
        "written_year_calendar": "gregorian"
      }
    ]
  },
  {
    "publisher": "نشر ثالث",
    "book_title": "روباه‌یاب",
    "is_collection": false,
    "isbn": "978-622-384-116-3",
    "year": null,
    "pages": 120,
    "plays": [
      {
        "title_fa": "روباه‌یاب",
        "playwright_fa": [
          "دان کینگ"
        ],
        "playwright_latin": [
          "Dawn King"
        ],
        "translator_fa": [
          "سیدمهرزاد حسینی"
        ],
        "source_language": "en",
        "original_title": "Foxfinder",
        "title_en": "Foxfinder",
        "written_year": 2011,
        "written_year_calendar": "gregorian"
      }
    ]
  },
  {
    "publisher": "نشر ثالث",
    "book_title": "آشغال‌سازان",
    "is_collection": false,
    "isbn": "978-600-405-209-2",
    "year": 1396,
    "pages": 132,
    "plays": [
      {
        "title_fa": "آشغال‌سازان",
        "playwright_fa": [
          "سعید پورصمیمی"
        ],
        "playwright_latin": [
          "Saeed Poursamimi"
        ],
        "translator_fa": [],
        "source_language": "fa",
        "original_title": null,
        "title_en": null,
        "written_year": null,
        "written_year_calendar": null
      }
    ]
  },
  {
    "publisher": "نشر ثالث",
    "book_title": "آخ از این حفره، این حفرۀ وحشتناک در روح آدمی!",
    "is_collection": false,
    "isbn": "978-600-405-961-9",
    "year": 1403,
    "pages": 120,
    "plays": [
      {
        "title_fa": "آخ از این حفره، این حفرۀ وحشتناک در روح آدمی!",
        "playwright_fa": [
          "علیرضا کوشک جلالی"
        ],
        "playwright_latin": [
          "Alireza Koushki Jalali"
        ],
        "translator_fa": [],
        "source_language": "fa",
        "original_title": null,
        "title_en": null,
        "written_year": null,
        "written_year_calendar": null
      }
    ]
  },
  {
    "publisher": "انتشارات مروارید",
    "book_title": "مبشران و یک نمایشنامهٔ دیگر",
    "is_collection": true,
    "isbn": "978-964-191-537-9",
    "year": 1396,
    "pages": 216,
    "plays": [
      {
        "title_fa": "اجرا را تکرار کنید",
        "playwright_fa": [
          "اسلاومیر مروژک"
        ],
        "playwright_latin": [
          "Sławomir Mrożek"
        ],
        "translator_fa": [
          "غلامرضا صراف"
        ],
        "source_language": "pl",
        "original_title": null,
        "title_en": null,
        "written_year": null,
        "written_year_calendar": null
      }
    ]
  },
  {
    "publisher": "انتشارات مروارید",
    "book_title": "دیده‌بانان",
    "is_collection": false,
    "isbn": "978-964-191-299-6",
    "year": 1393,
    "pages": 108,
    "plays": [
      {
        "title_fa": "دیده‌بانان",
        "playwright_fa": [
          "پی‌یر روبر لوکلرک"
        ],
        "playwright_latin": [
          "Pierre Robert Leclercq"
        ],
        "translator_fa": [
          "محمدرضا خاکی"
        ],
        "source_language": "fr",
        "original_title": "Les Sentinelles",
        "title_en": null,
        "written_year": null,
        "written_year_calendar": null
      }
    ]
  },
  {
    "publisher": "انتشارات مروارید",
    "book_title": "تاج‌ماه - عروس - هوای مقوایی",
    "is_collection": true,
    "isbn": "978-964-191-227-9",
    "year": 1393,
    "pages": 166,
    "plays": [
      {
        "title_fa": "تاج‌ماه",
        "playwright_fa": [
          "فریده فرجام"
        ],
        "playwright_latin": [
          "Farideh Farjam"
        ],
        "translator_fa": [],
        "source_language": "fa",
        "original_title": null,
        "title_en": null,
        "written_year": null,
        "written_year_calendar": null
      },
      {
        "title_fa": "عروس",
        "playwright_fa": [
          "فریده فرجام"
        ],
        "playwright_latin": [
          "Farideh Farjam"
        ],
        "translator_fa": [],
        "source_language": "fa",
        "original_title": null,
        "title_en": null,
        "written_year": null,
        "written_year_calendar": null
      },
      {
        "title_fa": "هوای مقوایی",
        "playwright_fa": [
          "فریده فرجام"
        ],
        "playwright_latin": [
          "Farideh Farjam"
        ],
        "translator_fa": [],
        "source_language": "fa",
        "original_title": null,
        "title_en": null,
        "written_year": null,
        "written_year_calendar": null
      }
    ]
  },
  {
    "publisher": "انتشارات مروارید",
    "book_title": "خواب خیس ماهی",
    "is_collection": true,
    "isbn": "978-964-191-945-2",
    "year": 1400,
    "pages": 127,
    "plays": [
      {
        "title_fa": "خواب خیس ماهی",
        "playwright_fa": [
          "مهدی میرباقری"
        ],
        "playwright_latin": [
          "Mehdi Mirbagheri"
        ],
        "translator_fa": [],
        "source_language": "fa",
        "original_title": null,
        "title_en": null,
        "written_year": null,
        "written_year_calendar": null
      },
      {
        "title_fa": "ماندن",
        "playwright_fa": [
          "مهدی میرباقری"
        ],
        "playwright_latin": [
          "Mehdi Mirbagheri"
        ],
        "translator_fa": [],
        "source_language": "fa",
        "original_title": null,
        "title_en": null,
        "written_year": null,
        "written_year_calendar": null
      },
      {
        "title_fa": "عشق و اندوه",
        "playwright_fa": [
          "مهدی میرباقری"
        ],
        "playwright_latin": [
          "Mehdi Mirbagheri"
        ],
        "translator_fa": [],
        "source_language": "fa",
        "original_title": null,
        "title_en": null,
        "written_year": null,
        "written_year_calendar": null
      }
    ]
  },
  {
    "publisher": "انتشارات مروارید",
    "book_title": "آنا کارنینا",
    "is_collection": false,
    "isbn": "978-964-191-555-3",
    "year": 1396,
    "pages": 104,
    "plays": [
      {
        "title_fa": "آنا کارنینا",
        "playwright_fa": [
          "مهدی میرباقری"
        ],
        "playwright_latin": [
          "Mehdi Mirbagheri"
        ],
        "translator_fa": [],
        "source_language": "fa",
        "original_title": null,
        "title_en": null,
        "written_year": null,
        "written_year_calendar": null
      }
    ]
  },
  {
    "publisher": "انتشارات مروارید",
    "book_title": "صحنه‌هایی از زندگی پدرم",
    "is_collection": false,
    "isbn": "978-964-191-889-9",
    "year": 1399,
    "pages": 86,
    "plays": [
      {
        "title_fa": "صحنه‌هایی از زندگی پدرم",
        "playwright_fa": [
          "مهدی میرباقری"
        ],
        "playwright_latin": [
          "Mehdi Mirbagheri"
        ],
        "translator_fa": [],
        "source_language": "fa",
        "original_title": null,
        "title_en": null,
        "written_year": null,
        "written_year_calendar": null
      }
    ]
  },
  {
    "publisher": "انتشارات مروارید",
    "book_title": "خواستگاری",
    "is_collection": false,
    "isbn": "978-964-191-359-7",
    "year": 1394,
    "pages": 84,
    "plays": [
      {
        "title_fa": "خواستگاری",
        "playwright_fa": [
          "مهدی میرباقری"
        ],
        "playwright_latin": [
          "Mehdi Mirbagheri"
        ],
        "translator_fa": [],
        "source_language": "fa",
        "original_title": null,
        "title_en": null,
        "written_year": null,
        "written_year_calendar": null
      }
    ]
  },
  {
    "publisher": "انتشارات مروارید",
    "book_title": "کافکا",
    "is_collection": false,
    "isbn": "978-964-191-477-8",
    "year": 1395,
    "pages": 62,
    "plays": [
      {
        "title_fa": "کافکا",
        "playwright_fa": [
          "مهدی میرباقری"
        ],
        "playwright_latin": [
          "Mehdi Mirbagheri"
        ],
        "translator_fa": [],
        "source_language": "fa",
        "original_title": null,
        "title_en": null,
        "written_year": null,
        "written_year_calendar": null
      }
    ]
  },
  {
    "publisher": "انتشارات مروارید",
    "book_title": "مجموعه نمایشنامه‌های بهاره رهنما",
    "is_collection": true,
    "isbn": null,
    "year": 1394,
    "pages": 284,
    "plays": [
      {
        "title_fa": "چشم‌هایی که مال توست",
        "playwright_fa": [
          "بهاره رهنما"
        ],
        "playwright_latin": [
          "Bahareh Rahnama"
        ],
        "translator_fa": [],
        "source_language": "fa",
        "original_title": null,
        "title_en": null,
        "written_year": null,
        "written_year_calendar": null
      },
      {
        "title_fa": "با من بستنی می‌خوری؟",
        "playwright_fa": [
          "بهاره رهنما"
        ],
        "playwright_latin": [
          "Bahareh Rahnama"
        ],
        "translator_fa": [],
        "source_language": "fa",
        "original_title": null,
        "title_en": null,
        "written_year": null,
        "written_year_calendar": null
      },
      {
        "title_fa": "تو دهنتو می‌بندی یا من؟",
        "playwright_fa": [
          "بهاره رهنما"
        ],
        "playwright_latin": [
          "Bahareh Rahnama"
        ],
        "translator_fa": [],
        "source_language": "fa",
        "original_title": null,
        "title_en": null,
        "written_year": null,
        "written_year_calendar": null
      },
      {
        "title_fa": "غبار",
        "playwright_fa": [
          "بهاره رهنما"
        ],
        "playwright_latin": [
          "Bahareh Rahnama"
        ],
        "translator_fa": [],
        "source_language": "fa",
        "original_title": null,
        "title_en": null,
        "written_year": null,
        "written_year_calendar": null
      }
    ]
  },
  {
    "publisher": "انتشارات مروارید",
    "book_title": "چوب‌به‌دست‌های ورزیل",
    "is_collection": false,
    "isbn": null,
    "year": 1344,
    "pages": null,
    "plays": [
      {
        "title_fa": "چوب‌به‌دست‌های ورزیل",
        "playwright_fa": [
          "غلامحسین ساعدی"
        ],
        "playwright_latin": [
          "Gholamhossein Saedi"
        ],
        "translator_fa": [],
        "source_language": "fa",
        "original_title": null,
        "title_en": null,
        "written_year": 1344,
        "written_year_calendar": "solar"
      }
    ]
  },
  {
    "publisher": "انتشارات سوره مهر",
    "book_title": "یک شاخه گل سرخ",
    "is_collection": true,
    "isbn": "978-600-175-398-5",
    "year": 1392,
    "pages": 128,
    "plays": [
      {
        "title_fa": "یک شاخه گل سرخ",
        "playwright_fa": [
          "سیروس همتی"
        ],
        "playwright_latin": [
          "Sirous Hemmati"
        ],
        "translator_fa": [],
        "source_language": "fa",
        "original_title": null,
        "title_en": null,
        "written_year": null,
        "written_year_calendar": null
      },
      {
        "title_fa": "جاثلیق",
        "playwright_fa": [
          "سیروس همتی"
        ],
        "playwright_latin": [
          "Sirous Hemmati"
        ],
        "translator_fa": [],
        "source_language": "fa",
        "original_title": null,
        "title_en": null,
        "written_year": null,
        "written_year_calendar": null
      },
      {
        "title_fa": "جناب هالو",
        "playwright_fa": [
          "سیروس همتی"
        ],
        "playwright_latin": [
          "Sirous Hemmati"
        ],
        "translator_fa": [],
        "source_language": "fa",
        "original_title": null,
        "title_en": null,
        "written_year": null,
        "written_year_calendar": null
      }
    ]
  },
  {
    "publisher": "انتشارات سوره مهر",
    "book_title": "من قاسم سلیمانی‌ام",
    "is_collection": true,
    "isbn": "978-600-03-4886-1",
    "year": 1402,
    "pages": 88,
    "plays": [
      {
        "title_fa": "مهندس مین",
        "playwright_fa": [
          "مرتضی شاه‌کرم"
        ],
        "playwright_latin": [
          "Morteza Shahkaram"
        ],
        "translator_fa": [],
        "source_language": "fa",
        "original_title": null,
        "title_en": null,
        "written_year": null,
        "written_year_calendar": null
      },
      {
        "title_fa": "کاخ ریاست جمهوری",
        "playwright_fa": [
          "مرتضی شاه‌کرم"
        ],
        "playwright_latin": [
          "Morteza Shahkaram"
        ],
        "translator_fa": [],
        "source_language": "fa",
        "original_title": null,
        "title_en": null,
        "written_year": null,
        "written_year_calendar": null
      },
      {
        "title_fa": "سرباز سردار",
        "playwright_fa": [
          "مرتضی شاه‌کرم"
        ],
        "playwright_latin": [
          "Morteza Shahkaram"
        ],
        "translator_fa": [],
        "source_language": "fa",
        "original_title": null,
        "title_en": null,
        "written_year": null,
        "written_year_calendar": null
      },
      {
        "title_fa": "مفقود دوم",
        "playwright_fa": [
          "مرتضی شاه‌کرم"
        ],
        "playwright_latin": [
          "Morteza Shahkaram"
        ],
        "translator_fa": [],
        "source_language": "fa",
        "original_title": null,
        "title_en": null,
        "written_year": null,
        "written_year_calendar": null
      },
      {
        "title_fa": "من قاسم سلیمانی‌ام",
        "playwright_fa": [
          "مرتضی شاه‌کرم"
        ],
        "playwright_latin": [
          "Morteza Shahkaram"
        ],
        "translator_fa": [],
        "source_language": "fa",
        "original_title": null,
        "title_en": null,
        "written_year": null,
        "written_year_calendar": null
      }
    ]
  },
  {
    "publisher": "انتشارات سوره مهر",
    "book_title": "گویا کسی در می‌زند!",
    "is_collection": false,
    "isbn": "978-600-03-5130-4",
    "year": 1401,
    "pages": 124,
    "plays": [
      {
        "title_fa": "گویا کسی در می‌زند!",
        "playwright_fa": [
          "نصرالله قادری"
        ],
        "playwright_latin": [
          "Nasrollah Ghaderi"
        ],
        "translator_fa": [],
        "source_language": "fa",
        "original_title": null,
        "title_en": null,
        "written_year": null,
        "written_year_calendar": null
      }
    ]
  },
  {
    "publisher": "انتشارات سوره مهر",
    "book_title": "در مجلس تشرف",
    "is_collection": false,
    "isbn": "978-600-03-4723-9",
    "year": 1400,
    "pages": 80,
    "plays": [
      {
        "title_fa": "در مجلس تشرف",
        "playwright_fa": [
          "فرهاد احمدی",
          "شیدا دانشور"
        ],
        "playwright_latin": [
          "Farhad Ahmadi",
          "Sheida Daneshvar"
        ],
        "translator_fa": [],
        "source_language": "fa",
        "original_title": null,
        "title_en": null,
        "written_year": null,
        "written_year_calendar": null
      }
    ]
  },
  {
    "publisher": "انتشارات سوره مهر",
    "book_title": "نوزده، نودونُه",
    "is_collection": false,
    "isbn": null,
    "year": 1402,
    "pages": 72,
    "plays": [
      {
        "title_fa": "نوزده، نودونُه",
        "playwright_fa": [
          "ایوب آقاخانی"
        ],
        "playwright_latin": [
          "Ayoub Aghakhani"
        ],
        "translator_fa": [],
        "source_language": "fa",
        "original_title": null,
        "title_en": null,
        "written_year": null,
        "written_year_calendar": null
      }
    ]
  },
  {
    "publisher": "انتشارات سوره مهر",
    "book_title": "بلندبالای ایل",
    "is_collection": true,
    "isbn": "978-964-506-781-4",
    "year": 1389,
    "pages": 96,
    "plays": [
      {
        "title_fa": "دل‌آشوب",
        "playwright_fa": [
          "حمید قاسم‌زادگان جهرمی"
        ],
        "playwright_latin": [
          "Hamid Ghasemzadegan Jahromi"
        ],
        "translator_fa": [],
        "source_language": "fa",
        "original_title": null,
        "title_en": null,
        "written_year": null,
        "written_year_calendar": null
      },
      {
        "title_fa": "منورها تنها می‌سوزند",
        "playwright_fa": [
          "حمید قاسم‌زادگان جهرمی"
        ],
        "playwright_latin": [
          "Hamid Ghasemzadegan Jahromi"
        ],
        "translator_fa": [],
        "source_language": "fa",
        "original_title": null,
        "title_en": null,
        "written_year": null,
        "written_year_calendar": null
      },
      {
        "title_fa": "پشت ویرانی همسایه",
        "playwright_fa": [
          "حمید قاسم‌زادگان جهرمی"
        ],
        "playwright_latin": [
          "Hamid Ghasemzadegan Jahromi"
        ],
        "translator_fa": [],
        "source_language": "fa",
        "original_title": null,
        "title_en": null,
        "written_year": null,
        "written_year_calendar": null
      },
      {
        "title_fa": "بلندبالای ایل",
        "playwright_fa": [
          "حمید قاسم‌زادگان جهرمی"
        ],
        "playwright_latin": [
          "Hamid Ghasemzadegan Jahromi"
        ],
        "translator_fa": [],
        "source_language": "fa",
        "original_title": null,
        "title_en": null,
        "written_year": null,
        "written_year_calendar": null
      }
    ]
  },
  {
    "publisher": "انتشارات سوره مهر",
    "book_title": "یوسف کنعان",
    "is_collection": true,
    "isbn": "978-964-471-389-7",
    "year": 1377,
    "pages": 77,
    "plays": [
      {
        "title_fa": "یوسف کنعان",
        "playwright_fa": [
          "مرتضی داریوندنژاد"
        ],
        "playwright_latin": [
          "Morteza Darivandnejad"
        ],
        "translator_fa": [],
        "source_language": "fa",
        "original_title": null,
        "title_en": null,
        "written_year": null,
        "written_year_calendar": null
      },
      {
        "title_fa": "ماهی سرخ سیب",
        "playwright_fa": [
          "مرتضی داریوندنژاد"
        ],
        "playwright_latin": [
          "Morteza Darivandnejad"
        ],
        "translator_fa": [],
        "source_language": "fa",
        "original_title": null,
        "title_en": null,
        "written_year": null,
        "written_year_calendar": null
      }
    ]
  },
  {
    "publisher": "انتشارات سوره مهر",
    "book_title": "آب بر آتش",
    "is_collection": false,
    "isbn": "978-600-175-201-8",
    "year": 1394,
    "pages": 40,
    "plays": [
      {
        "title_fa": "آب بر آتش",
        "playwright_fa": [
          "سیروس همتی"
        ],
        "playwright_latin": [
          "Sirous Hemmati"
        ],
        "translator_fa": [],
        "source_language": "fa",
        "original_title": null,
        "title_en": null,
        "written_year": null,
        "written_year_calendar": null
      }
    ]
  },
  {
    "publisher": "انتشارات سوره مهر",
    "book_title": "خواب دریا",
    "is_collection": true,
    "isbn": "978-964-471-973-8",
    "year": 1383,
    "pages": 94,
    "plays": [
      {
        "title_fa": "خواب دریا",
        "playwright_fa": [
          "نصرالله قادری"
        ],
        "playwright_latin": [
          "Nasrollah Ghaderi"
        ],
        "translator_fa": [],
        "source_language": "fa",
        "original_title": null,
        "title_en": null,
        "written_year": null,
        "written_year_calendar": null
      },
      {
        "title_fa": "حدیث آصف",
        "playwright_fa": [
          "نصرالله قادری"
        ],
        "playwright_latin": [
          "Nasrollah Ghaderi"
        ],
        "translator_fa": [],
        "source_language": "fa",
        "original_title": null,
        "title_en": null,
        "written_year": null,
        "written_year_calendar": null
      }
    ]
  },
  {
    "publisher": "انتشارات سوره مهر",
    "book_title": "تنهاترین مظلوم، مظلوم‌ترین تنها!",
    "is_collection": false,
    "isbn": "978-600-03-5234-9",
    "year": null,
    "pages": null,
    "plays": [
      {
        "title_fa": "تنهاترین مظلوم، مظلوم‌ترین تنها!",
        "playwright_fa": [
          "نصرالله قادری"
        ],
        "playwright_latin": [
          "Nasrollah Ghaderi"
        ],
        "translator_fa": [],
        "source_language": "fa",
        "original_title": null,
        "title_en": null,
        "written_year": null,
        "written_year_calendar": null
      }
    ]
  },
  {
    "publisher": "انتشارات سروش",
    "book_title": "شاه هنری ششم (قسمت اول)",
    "is_collection": false,
    "isbn": "978-964-12-2722-9",
    "year": 1404,
    "pages": 160,
    "plays": [
      {
        "title_fa": "شاه هنری ششم (قسمت اول)",
        "playwright_fa": [
          "ویلیام شکسپیر"
        ],
        "playwright_latin": [
          "William Shakespeare"
        ],
        "translator_fa": [
          "حمیدرضا ابراهیمی"
        ],
        "source_language": "en",
        "original_title": "Henry VI, Part 1",
        "title_en": "Henry VI, Part 1",
        "written_year": 1591,
        "written_year_calendar": "gregorian"
      }
    ]
  },
  {
    "publisher": "انتشارات سروش",
    "book_title": "جان شاه",
    "is_collection": false,
    "isbn": "978-964-12-3072-4",
    "year": 1405,
    "pages": 156,
    "plays": [
      {
        "title_fa": "جان شاه",
        "playwright_fa": [
          "ویلیام شکسپیر"
        ],
        "playwright_latin": [
          "William Shakespeare"
        ],
        "translator_fa": [
          "حمیدرضا ابراهیمی"
        ],
        "source_language": "en",
        "original_title": "King John",
        "title_en": "King John",
        "written_year": 1596,
        "written_year_calendar": "gregorian"
      }
    ]
  },
  {
    "publisher": "انتشارات سروش",
    "book_title": "شاه هنری پنجم",
    "is_collection": false,
    "isbn": "978-964-12-2946-9",
    "year": 1405,
    "pages": 173,
    "plays": [
      {
        "title_fa": "شاه هنری پنجم",
        "playwright_fa": [
          "ویلیام شکسپیر"
        ],
        "playwright_latin": [
          "William Shakespeare"
        ],
        "translator_fa": [
          "حمیدرضا ابراهیمی"
        ],
        "source_language": "en",
        "original_title": "Henry V",
        "title_en": "Henry V",
        "written_year": 1599,
        "written_year_calendar": "gregorian"
      }
    ]
  },
  {
    "publisher": "انتشارات سروش",
    "book_title": "شاه هنری چهارم (قسمت اول)",
    "is_collection": false,
    "isbn": "978-964-12-3038-0",
    "year": 1405,
    "pages": 165,
    "plays": [
      {
        "title_fa": "شاه هنری چهارم (قسمت اول)",
        "playwright_fa": [
          "ویلیام شکسپیر"
        ],
        "playwright_latin": [
          "William Shakespeare"
        ],
        "translator_fa": [
          "حمیدرضا ابراهیمی"
        ],
        "source_language": "en",
        "original_title": "Henry IV, Part 1",
        "title_en": "Henry IV, Part 1",
        "written_year": 1597,
        "written_year_calendar": "gregorian"
      }
    ]
  },
  {
    "publisher": "انتشارات سروش",
    "book_title": "شاه هنری چهارم (قسمت دوم)",
    "is_collection": false,
    "isbn": "978-964-12-3039-0",
    "year": 1405,
    "pages": 178,
    "plays": [
      {
        "title_fa": "شاه هنری چهارم (قسمت دوم)",
        "playwright_fa": [
          "ویلیام شکسپیر"
        ],
        "playwright_latin": [
          "William Shakespeare"
        ],
        "translator_fa": [
          "حمیدرضا ابراهیمی"
        ],
        "source_language": "en",
        "original_title": "Henry IV, Part 2",
        "title_en": "Henry IV, Part 2",
        "written_year": 1598,
        "written_year_calendar": "gregorian"
      }
    ]
  },
  {
    "publisher": "انتشارات سروش",
    "book_title": "شاه هنری هشتم",
    "is_collection": false,
    "isbn": null,
    "year": 1404,
    "pages": 186,
    "plays": [
      {
        "title_fa": "شاه هنری هشتم",
        "playwright_fa": [
          "ویلیام شکسپیر"
        ],
        "playwright_latin": [
          "William Shakespeare"
        ],
        "translator_fa": [
          "حمیدرضا ابراهیمی"
        ],
        "source_language": "en",
        "original_title": "Henry VIII",
        "title_en": "Henry VIII",
        "written_year": 1613,
        "written_year_calendar": "gregorian"
      }
    ]
  },
  {
    "publisher": "انتشارات سروش",
    "book_title": "شاه ریچرد سوم",
    "is_collection": false,
    "isbn": null,
    "year": 1404,
    "pages": 185,
    "plays": [
      {
        "title_fa": "شاه ریچرد سوم",
        "playwright_fa": [
          "ویلیام شکسپیر"
        ],
        "playwright_latin": [
          "William Shakespeare"
        ],
        "translator_fa": [
          "حمیدرضا ابراهیمی"
        ],
        "source_language": "en",
        "original_title": "Richard III",
        "title_en": "Richard III",
        "written_year": 1592,
        "written_year_calendar": "gregorian"
      }
    ]
  },
  {
    "publisher": "انتشارات سروش",
    "book_title": "شاه ریچرد دوم",
    "is_collection": false,
    "isbn": null,
    "year": 1404,
    "pages": 153,
    "plays": [
      {
        "title_fa": "شاه ریچرد دوم",
        "playwright_fa": [
          "ویلیام شکسپیر"
        ],
        "playwright_latin": [
          "William Shakespeare"
        ],
        "translator_fa": [
          "حمیدرضا ابراهیمی"
        ],
        "source_language": "en",
        "original_title": "Richard II",
        "title_en": "Richard II",
        "written_year": 1595,
        "written_year_calendar": "gregorian"
      }
    ]
  },
  {
    "publisher": "انتشارات سروش",
    "book_title": "پریکلس",
    "is_collection": false,
    "isbn": null,
    "year": 1403,
    "pages": 68,
    "plays": [
      {
        "title_fa": "پریکلس",
        "playwright_fa": [
          "ویلیام شکسپیر"
        ],
        "playwright_latin": [
          "William Shakespeare"
        ],
        "translator_fa": [
          "علاءالدین پازارگادی"
        ],
        "source_language": "en",
        "original_title": "Pericles, Prince of Tyre",
        "title_en": "Pericles, Prince of Tyre",
        "written_year": 1608,
        "written_year_calendar": "gregorian"
      }
    ]
  },
  {
    "publisher": "انتشارات سروش",
    "book_title": "تیمون آتنی",
    "is_collection": false,
    "isbn": null,
    "year": 1403,
    "pages": 72,
    "plays": [
      {
        "title_fa": "تیمون آتنی",
        "playwright_fa": [
          "ویلیام شکسپیر"
        ],
        "playwright_latin": [
          "William Shakespeare"
        ],
        "translator_fa": [
          "علاءالدین پازارگادی"
        ],
        "source_language": "en",
        "original_title": "Timon of Athens",
        "title_en": "Timon of Athens",
        "written_year": 1607,
        "written_year_calendar": "gregorian"
      }
    ]
  },
  {
    "publisher": "انتشارات سروش",
    "book_title": "تیتوس اندرونیکوس",
    "is_collection": false,
    "isbn": null,
    "year": 1403,
    "pages": 72,
    "plays": [
      {
        "title_fa": "تیتوس اندرونیکوس",
        "playwright_fa": [
          "ویلیام شکسپیر"
        ],
        "playwright_latin": [
          "William Shakespeare"
        ],
        "translator_fa": [
          "علاءالدین پازارگادی"
        ],
        "source_language": "en",
        "original_title": "Titus Andronicus",
        "title_en": "Titus Andronicus",
        "written_year": 1592,
        "written_year_calendar": "gregorian"
      }
    ]
  },
  {
    "publisher": "انتشارات سروش",
    "book_title": "کوریولانوس",
    "is_collection": false,
    "isbn": null,
    "year": 1403,
    "pages": 104,
    "plays": [
      {
        "title_fa": "کوریولانوس",
        "playwright_fa": [
          "ویلیام شکسپیر"
        ],
        "playwright_latin": [
          "William Shakespeare"
        ],
        "translator_fa": [
          "علاءالدین پازارگادی"
        ],
        "source_language": "en",
        "original_title": "Coriolanus",
        "title_en": "Coriolanus",
        "written_year": 1608,
        "written_year_calendar": "gregorian"
      }
    ]
  },
  {
    "publisher": "انتشارات سروش",
    "book_title": "تلاش بیهودۀ عشق",
    "is_collection": false,
    "isbn": null,
    "year": 1403,
    "pages": 84,
    "plays": [
      {
        "title_fa": "تلاش بیهودۀ عشق",
        "playwright_fa": [
          "ویلیام شکسپیر"
        ],
        "playwright_latin": [
          "William Shakespeare"
        ],
        "translator_fa": [
          "علاءالدین پازارگادی"
        ],
        "source_language": "en",
        "original_title": "Love's Labour's Lost",
        "title_en": "Love's Labour's Lost",
        "written_year": 1595,
        "written_year_calendar": "gregorian"
      }
    ]
  },
  {
    "publisher": "انتشارات سروش",
    "book_title": "رام کردن زن سرکش",
    "is_collection": false,
    "isbn": null,
    "year": 1403,
    "pages": 78,
    "plays": [
      {
        "title_fa": "رام کردن زن سرکش",
        "playwright_fa": [
          "ویلیام شکسپیر"
        ],
        "playwright_latin": [
          "William Shakespeare"
        ],
        "translator_fa": [
          "علاءالدین پازارگادی"
        ],
        "source_language": "en",
        "original_title": "The Taming of the Shrew",
        "title_en": "The Taming of the Shrew",
        "written_year": 1591,
        "written_year_calendar": "gregorian"
      }
    ]
  },
  {
    "publisher": "انتشارات سروش",
    "book_title": "آنچه دلخواه تو است",
    "is_collection": false,
    "isbn": null,
    "year": 1403,
    "pages": 76,
    "plays": [
      {
        "title_fa": "آنچه دلخواه تو است",
        "playwright_fa": [
          "ویلیام شکسپیر"
        ],
        "playwright_latin": [
          "William Shakespeare"
        ],
        "translator_fa": [
          "علاءالدین پازارگادی"
        ],
        "source_language": "en",
        "original_title": "As You Like It",
        "title_en": "As You Like It",
        "written_year": 1599,
        "written_year_calendar": "gregorian"
      }
    ]
  },
  {
    "publisher": "انتشارات سروش",
    "book_title": "آنچه به نیکی پایان پذیرد نیک است",
    "is_collection": false,
    "isbn": null,
    "year": 1403,
    "pages": 84,
    "plays": [
      {
        "title_fa": "آنچه به نیکی پایان پذیرد نیک است",
        "playwright_fa": [
          "ویلیام شکسپیر"
        ],
        "playwright_latin": [
          "William Shakespeare"
        ],
        "translator_fa": [
          "علاءالدین پازارگادی"
        ],
        "source_language": "en",
        "original_title": "All's Well That Ends Well",
        "title_en": "All's Well That Ends Well",
        "written_year": 1604,
        "written_year_calendar": "gregorian"
      }
    ]
  },
  {
    "publisher": "انتشارات سروش",
    "book_title": "سیمبلین",
    "is_collection": false,
    "isbn": null,
    "year": 1403,
    "pages": 102,
    "plays": [
      {
        "title_fa": "سیمبلین",
        "playwright_fa": [
          "ویلیام شکسپیر"
        ],
        "playwright_latin": [
          "William Shakespeare"
        ],
        "translator_fa": [
          "علاءالدین پازارگادی"
        ],
        "source_language": "en",
        "original_title": "Cymbeline",
        "title_en": "Cymbeline",
        "written_year": 1610,
        "written_year_calendar": "gregorian"
      }
    ]
  },
  {
    "publisher": "انتشارات سروش",
    "book_title": "کلوخ‌انداز را پاداش سنگ است",
    "is_collection": false,
    "isbn": "978-964-12-2513-3",
    "year": 1403,
    "pages": 78,
    "plays": [
      {
        "title_fa": "کلوخ‌انداز را پاداش سنگ است",
        "playwright_fa": [
          "ویلیام شکسپیر"
        ],
        "playwright_latin": [
          "William Shakespeare"
        ],
        "translator_fa": [
          "علاءالدین پازارگادی"
        ],
        "source_language": "en",
        "original_title": "Measure for Measure",
        "title_en": "Measure for Measure",
        "written_year": 1604,
        "written_year_calendar": "gregorian"
      }
    ]
  },
  {
    "publisher": "انتشارات سروش",
    "book_title": "زنان شوخ‌طبع وینزر",
    "is_collection": false,
    "isbn": null,
    "year": 1403,
    "pages": 82,
    "plays": [
      {
        "title_fa": "زنان شوخ‌طبع وینزر",
        "playwright_fa": [
          "ویلیام شکسپیر"
        ],
        "playwright_latin": [
          "William Shakespeare"
        ],
        "translator_fa": [
          "علاءالدین پازارگادی"
        ],
        "source_language": "en",
        "original_title": "The Merry Wives of Windsor",
        "title_en": "The Merry Wives of Windsor",
        "written_year": 1597,
        "written_year_calendar": "gregorian"
      }
    ]
  },
  {
    "publisher": "انتشارات سروش",
    "book_title": "دو نجیب‌زادۀ ورونا",
    "is_collection": false,
    "isbn": null,
    "year": 1403,
    "pages": 72,
    "plays": [
      {
        "title_fa": "دو نجیب‌زادۀ ورونا",
        "playwright_fa": [
          "ویلیام شکسپیر"
        ],
        "playwright_latin": [
          "William Shakespeare"
        ],
        "translator_fa": [
          "علاءالدین پازارگادی"
        ],
        "source_language": "en",
        "original_title": "The Two Gentlemen of Verona",
        "title_en": "The Two Gentlemen of Verona",
        "written_year": 1590,
        "written_year_calendar": "gregorian"
      }
    ]
  },
  {
    "publisher": "انتشارات سروش",
    "book_title": "کمدی اشتباهات",
    "is_collection": false,
    "isbn": null,
    "year": 1403,
    "pages": 56,
    "plays": [
      {
        "title_fa": "کمدی اشتباهات",
        "playwright_fa": [
          "ویلیام شکسپیر"
        ],
        "playwright_latin": [
          "William Shakespeare"
        ],
        "translator_fa": [
          "علاءالدین پازارگادی"
        ],
        "source_language": "en",
        "original_title": "The Comedy of Errors",
        "title_en": "The Comedy of Errors",
        "written_year": 1594,
        "written_year_calendar": "gregorian"
      }
    ]
  },
  {
    "publisher": "انتشارات سروش",
    "book_title": "هیاهوی بسیار برای هیچ",
    "is_collection": false,
    "isbn": null,
    "year": 1403,
    "pages": 76,
    "plays": [
      {
        "title_fa": "هیاهوی بسیار برای هیچ",
        "playwright_fa": [
          "ویلیام شکسپیر"
        ],
        "playwright_latin": [
          "William Shakespeare"
        ],
        "translator_fa": [
          "علاءالدین پازارگادی"
        ],
        "source_language": "en",
        "original_title": "Much Ado About Nothing",
        "title_en": "Much Ado About Nothing",
        "written_year": 1598,
        "written_year_calendar": "gregorian"
      }
    ]
  },
  {
    "publisher": "انتشارات خوارزمی",
    "book_title": "آدم آدم است، بچه‌فیل، استنطاق لوکولوس",
    "is_collection": true,
    "isbn": "978-964-487-121-4",
    "year": 1348,
    "pages": 257,
    "plays": [
      {
        "title_fa": "آدم آدم است",
        "playwright_fa": [
          "برتولت برشت"
        ],
        "playwright_latin": [
          "Bertolt Brecht"
        ],
        "translator_fa": [
          "شریف لنکرانی"
        ],
        "source_language": "de",
        "original_title": "Mann ist Mann",
        "title_en": "Man Equals Man",
        "written_year": 1926,
        "written_year_calendar": "gregorian"
      },
      {
        "title_fa": "بچه‌فیل",
        "playwright_fa": [
          "برتولت برشت"
        ],
        "playwright_latin": [
          "Bertolt Brecht"
        ],
        "translator_fa": [
          "شریف لنکرانی"
        ],
        "source_language": "de",
        "original_title": "Das Elefantenkalb",
        "title_en": "The Baby Elephant",
        "written_year": 1926,
        "written_year_calendar": "gregorian"
      },
      {
        "title_fa": "استنطاق لوکولوس",
        "playwright_fa": [
          "برتولت برشت"
        ],
        "playwright_latin": [
          "Bertolt Brecht"
        ],
        "translator_fa": [
          "شریف لنکرانی"
        ],
        "source_language": "de",
        "original_title": "Das Verhör des Lukullus",
        "title_en": "The Trial of Lucullus",
        "written_year": 1939,
        "written_year_calendar": "gregorian"
      }
    ]
  },
  {
    "publisher": "انتشارات خوارزمی",
    "book_title": "اپرای سه پولی و ظهور و سقوط شهر ماهاگونی",
    "is_collection": true,
    "isbn": "978-964-487-122-1",
    "year": 1359,
    "pages": 286,
    "plays": [
      {
        "title_fa": "اپرای سه پولی",
        "playwright_fa": [
          "برتولت برشت"
        ],
        "playwright_latin": [
          "Bertolt Brecht"
        ],
        "translator_fa": [
          "شریف لنکرانی"
        ],
        "source_language": "de",
        "original_title": "Die Dreigroschenoper",
        "title_en": "The Threepenny Opera",
        "written_year": 1928,
        "written_year_calendar": "gregorian"
      },
      {
        "title_fa": "ظهور و سقوط شهر ماهاگونی",
        "playwright_fa": [
          "برتولت برشت"
        ],
        "playwright_latin": [
          "Bertolt Brecht"
        ],
        "translator_fa": [
          "شریف لنکرانی"
        ],
        "source_language": "de",
        "original_title": "Aufstieg und Fall der Stadt Mahagonny",
        "title_en": "Rise and Fall of the City of Mahagonny",
        "written_year": 1930,
        "written_year_calendar": "gregorian"
      }
    ]
  },
  {
    "publisher": "انتشارات خوارزمی",
    "book_title": "صعود ممانعت‌پذیر آرتورو اوئی",
    "is_collection": false,
    "isbn": null,
    "year": 1366,
    "pages": 181,
    "plays": [
      {
        "title_fa": "صعود ممانعت‌پذیر آرتورو اوئی",
        "playwright_fa": [
          "برتولت برشت"
        ],
        "playwright_latin": [
          "Bertolt Brecht"
        ],
        "translator_fa": [
          "فرامرز بهزاد"
        ],
        "source_language": "de",
        "original_title": "Der aufhaltsame Aufstieg des Arturo Ui",
        "title_en": "The Resistible Rise of Arturo Ui",
        "written_year": 1941,
        "written_year_calendar": "gregorian"
      }
    ]
  },
  {
    "publisher": "انتشارات خوارزمی",
    "book_title": "تک‌پرده‌ای‌ها",
    "is_collection": true,
    "isbn": "978-964-487-112-2",
    "year": 1358,
    "pages": 292,
    "plays": [
      {
        "title_fa": "جشن عروسی خرده‌بورژواها",
        "playwright_fa": [
          "برتولت برشت"
        ],
        "playwright_latin": [
          "Bertolt Brecht"
        ],
        "translator_fa": [
          "محمود حسینی‌زاد",
          "اردشیر فرید مجتهدی"
        ],
        "source_language": "de",
        "original_title": "Die Kleinbürgerhochzeit",
        "title_en": "A Respectable Wedding",
        "written_year": 1919,
        "written_year_calendar": "gregorian"
      },
      {
        "title_fa": "گدا یا سگ مرده",
        "playwright_fa": [
          "برتولت برشت"
        ],
        "playwright_latin": [
          "Bertolt Brecht"
        ],
        "translator_fa": [
          "محمود حسینی‌زاد",
          "اردشیر فرید مجتهدی"
        ],
        "source_language": "de",
        "original_title": "Der Bettler oder Der tote Hund",
        "title_en": "The Beggar or the Dead Dog",
        "written_year": 1919,
        "written_year_calendar": "gregorian"
      },
      {
        "title_fa": "جن‌گیر",
        "playwright_fa": [
          "برتولت برشت"
        ],
        "playwright_latin": [
          "Bertolt Brecht"
        ],
        "translator_fa": [
          "محمود حسینی‌زاد",
          "اردشیر فرید مجتهدی"
        ],
        "source_language": "de",
        "original_title": "Er treibt einen Teufel aus",
        "title_en": "Driving Out a Devil",
        "written_year": 1919,
        "written_year_calendar": "gregorian"
      },
      {
        "title_fa": "نور در ظلمت",
        "playwright_fa": [
          "برتولت برشت"
        ],
        "playwright_latin": [
          "Bertolt Brecht"
        ],
        "translator_fa": [
          "محمود حسینی‌زاد",
          "اردشیر فرید مجتهدی"
        ],
        "source_language": "de",
        "original_title": "Lux in Tenebris",
        "title_en": "Lux in Tenebris",
        "written_year": 1919,
        "written_year_calendar": "gregorian"
      },
      {
        "title_fa": "صید ماهی",
        "playwright_fa": [
          "برتولت برشت"
        ],
        "playwright_latin": [
          "Bertolt Brecht"
        ],
        "translator_fa": [
          "محمود حسینی‌زاد",
          "اردشیر فرید مجتهدی"
        ],
        "source_language": "de",
        "original_title": "Der Fischzug",
        "title_en": "The Catch",
        "written_year": 1919,
        "written_year_calendar": "gregorian"
      },
      {
        "title_fa": "دانزن",
        "playwright_fa": [
          "برتولت برشت"
        ],
        "playwright_latin": [
          "Bertolt Brecht"
        ],
        "translator_fa": [
          "محمود حسینی‌زاد",
          "اردشیر فرید مجتهدی"
        ],
        "source_language": "de",
        "original_title": "Dansen",
        "title_en": "Dansen",
        "written_year": 1939,
        "written_year_calendar": "gregorian"
      },
      {
        "title_fa": "آهن چند است",
        "playwright_fa": [
          "برتولت برشت"
        ],
        "playwright_latin": [
          "Bertolt Brecht"
        ],
        "translator_fa": [
          "محمود حسینی‌زاد",
          "اردشیر فرید مجتهدی"
        ],
        "source_language": "de",
        "original_title": "Was kostet das Eisen?",
        "title_en": "How Much Is Your Iron?",
        "written_year": 1939,
        "written_year_calendar": "gregorian"
      }
    ]
  },
  {
    "publisher": "انتشارات خوارزمی",
    "book_title": "عروسی کریچینسکی و پرونده",
    "is_collection": true,
    "isbn": null,
    "year": 1355,
    "pages": 344,
    "plays": [
      {
        "title_fa": "عروسی کریچینسکی",
        "playwright_fa": [
          "الکساندر سوخوو-کوبیلین"
        ],
        "playwright_latin": [
          "Aleksandr Sukhovo-Kobylin"
        ],
        "translator_fa": [
          "ضیاءالله فروشانی"
        ],
        "source_language": "ru",
        "original_title": "Свадьба Кречинского",
        "title_en": "Krechinsky's Wedding",
        "written_year": 1854,
        "written_year_calendar": "gregorian"
      },
      {
        "title_fa": "پرونده",
        "playwright_fa": [
          "الکساندر سوخوو-کوبیلین"
        ],
        "playwright_latin": [
          "Aleksandr Sukhovo-Kobylin"
        ],
        "translator_fa": [
          "ضیاءالله فروشانی"
        ],
        "source_language": "ru",
        "original_title": "Дело",
        "title_en": "The Case",
        "written_year": 1861,
        "written_year_calendar": "gregorian"
      }
    ]
  },
  {
    "publisher": "انتشارات خوارزمی",
    "book_title": "واسا ژلزنوا و یاکوف باگامولوف",
    "is_collection": true,
    "isbn": null,
    "year": 1358,
    "pages": 247,
    "plays": [
      {
        "title_fa": "واسا ژلزنوا",
        "playwright_fa": [
          "ماکسیم گورکی"
        ],
        "playwright_latin": [
          "Maxim Gorky"
        ],
        "translator_fa": [
          "ضیاءالله فروشانی"
        ],
        "source_language": "ru",
        "original_title": "Васса Железнова",
        "title_en": "Vassa Zheleznova",
        "written_year": 1910,
        "written_year_calendar": "gregorian"
      },
      {
        "title_fa": "یاکوف باگامولوف",
        "playwright_fa": [
          "ماکسیم گورکی"
        ],
        "playwright_latin": [
          "Maxim Gorky"
        ],
        "translator_fa": [
          "ضیاءالله فروشانی"
        ],
        "source_language": "ru",
        "original_title": "Яков Богомолов",
        "title_en": "Yakov Bogomolov",
        "written_year": 1916,
        "written_year_calendar": "gregorian"
      }
    ]
  },
  {
    "publisher": "انتشارات خوارزمی",
    "book_title": "مرد سرنوشت",
    "is_collection": false,
    "isbn": null,
    "year": 1354,
    "pages": 184,
    "plays": [
      {
        "title_fa": "مرد سرنوشت",
        "playwright_fa": [
          "جرج برنارد شاو"
        ],
        "playwright_latin": [
          "George Bernard Shaw"
        ],
        "translator_fa": [
          "جواد شیخ‌الاسلامی"
        ],
        "source_language": "en",
        "original_title": "The Man of Destiny",
        "title_en": "The Man of Destiny",
        "written_year": 1897,
        "written_year_calendar": "gregorian"
      }
    ]
  },
  {
    "publisher": "انتشارات نگاه",
    "book_title": "اتللو",
    "is_collection": false,
    "isbn": "978-622-267-552-3",
    "year": 1403,
    "pages": 327,
    "plays": [
      {
        "title_fa": "اتللو",
        "playwright_fa": [
          "ویلیام شکسپیر"
        ],
        "playwright_latin": [
          "William Shakespeare"
        ],
        "translator_fa": [
          "ابوالحسن تهامی"
        ],
        "source_language": "en",
        "original_title": "Othello",
        "title_en": "Othello",
        "written_year": 1603,
        "written_year_calendar": "gregorian"
      }
    ]
  },
  {
    "publisher": "انتشارات نگاه",
    "book_title": "ضحاک",
    "is_collection": false,
    "isbn": "978-964-351-894-3",
    "year": 1404,
    "pages": 120,
    "plays": [
      {
        "title_fa": "ضحاک",
        "playwright_fa": [
          "غلامحسین ساعدی"
        ],
        "playwright_latin": [
          "Gholam-Hossein Sa'edi"
        ],
        "translator_fa": [],
        "source_language": "fa",
        "original_title": null,
        "title_en": "Zahhak",
        "written_year": 1355,
        "written_year_calendar": "solar"
      }
    ]
  },
  {
    "publisher": "انتشارات نمایش",
    "book_title": "جل‌پشت‌ها: کشتی‌گیرنده با خرس",
    "is_collection": false,
    "isbn": "978-622-7973-05-1",
    "year": 1401,
    "pages": 100,
    "plays": [
      {
        "title_fa": "جل‌پشت‌ها: کشتی‌گیرنده با خرس",
        "playwright_fa": [
          "حسین فضل‌اللهی"
        ],
        "playwright_latin": [
          "Hossein Fazlollahi"
        ],
        "translator_fa": [],
        "source_language": "fa",
        "original_title": null,
        "title_en": null,
        "written_year": null,
        "written_year_calendar": null
      }
    ]
  },
  {
    "publisher": "انتشارات نمایش",
    "book_title": "تمام صبح‌های زمین",
    "is_collection": false,
    "isbn": null,
    "year": 1387,
    "pages": 96,
    "plays": [
      {
        "title_fa": "تمام صبح‌های زمین",
        "playwright_fa": [
          "ایوب آقاخانی"
        ],
        "playwright_latin": [
          "Ayoub Aghakhani"
        ],
        "translator_fa": [],
        "source_language": "fa",
        "original_title": null,
        "title_en": null,
        "written_year": 1387,
        "written_year_calendar": "solar"
      }
    ]
  },
  {
    "publisher": "انتشارات نمایش",
    "book_title": "من قاضی‌القضات‌ام که مرگ مرد مهر کردم به مهر! و روزی که زمین نان می‌شود",
    "is_collection": true,
    "isbn": null,
    "year": 1387,
    "pages": 102,
    "plays": [
      {
        "title_fa": "من قاضی‌القضات‌ام که مرگ مرد مهر کردم به مهر!",
        "playwright_fa": [
          "نصرالله قادری"
        ],
        "playwright_latin": [
          "Nasrollah Ghaderi"
        ],
        "translator_fa": [],
        "source_language": "fa",
        "original_title": null,
        "title_en": null,
        "written_year": null,
        "written_year_calendar": null
      },
      {
        "title_fa": "روزی که زمین نان می‌شود",
        "playwright_fa": [
          "جمشید خانیان"
        ],
        "playwright_latin": [
          "Jamshid Khanian"
        ],
        "translator_fa": [],
        "source_language": "fa",
        "original_title": null,
        "title_en": null,
        "written_year": null,
        "written_year_calendar": null
      }
    ]
  },
  {
    "publisher": "انتشارات نمایش",
    "book_title": "برخورد نزدیک از نوع آخر",
    "is_collection": false,
    "isbn": null,
    "year": 1382,
    "pages": null,
    "plays": [
      {
        "title_fa": "برخورد نزدیک از نوع آخر",
        "playwright_fa": [
          "چیستا یثربی"
        ],
        "playwright_latin": [
          "Chista Yasrebi"
        ],
        "translator_fa": [],
        "source_language": "fa",
        "original_title": null,
        "title_en": null,
        "written_year": null,
        "written_year_calendar": null
      }
    ]
  },
  {
    "publisher": "انتشارات علمی و فرهنگی",
    "book_title": "هراس",
    "is_collection": false,
    "isbn": "978-600-121-543-8",
    "year": 1394,
    "pages": null,
    "plays": [
      {
        "title_fa": "هراس",
        "playwright_fa": [
          "پی‌یر کورنی"
        ],
        "playwright_latin": [
          "Pierre Corneille"
        ],
        "translator_fa": [
          "محمدعلی معیری"
        ],
        "source_language": "fr",
        "original_title": "Horace",
        "title_en": "Horace",
        "written_year": 1640,
        "written_year_calendar": "gregorian"
      }
    ]
  },
  {
    "publisher": "انتشارات افراز",
    "book_title": "خشک‌سالی و دروغ",
    "is_collection": false,
    "isbn": "978-964-243-234-9",
    "year": 1389,
    "pages": 104,
    "plays": [
      {
        "title_fa": "خشک‌سالی و دروغ",
        "playwright_fa": [
          "محمد یعقوبی"
        ],
        "playwright_latin": [
          "Mohammad Yaghoubi"
        ],
        "translator_fa": [],
        "source_language": "fa",
        "original_title": null,
        "title_en": "Drought and Lies",
        "written_year": 1388,
        "written_year_calendar": "solar"
      }
    ]
  },
  {
    "publisher": "انتشارات افراز",
    "book_title": "زمستان ۶۶",
    "is_collection": false,
    "isbn": "978-964-243-606-4",
    "year": 1398,
    "pages": 160,
    "plays": [
      {
        "title_fa": "زمستان ۶۶",
        "playwright_fa": [
          "محمد یعقوبی"
        ],
        "playwright_latin": [
          "Mohammad Yaghoubi"
        ],
        "translator_fa": [],
        "source_language": "fa",
        "original_title": null,
        "title_en": "Winter 66",
        "written_year": 1376,
        "written_year_calendar": "solar"
      }
    ]
  },
  {
    "publisher": "انتشارات افراز",
    "book_title": "خدای کشتار",
    "is_collection": false,
    "isbn": "978-600-5218-80-9",
    "year": 1398,
    "pages": 96,
    "plays": [
      {
        "title_fa": "خدای کشتار",
        "playwright_fa": [
          "یاسمینا رضا"
        ],
        "playwright_latin": [
          "Yasmina Reza"
        ],
        "translator_fa": [
          "علیرضا کوشک‌جلالی"
        ],
        "source_language": "fr",
        "original_title": "Le Dieu du carnage",
        "title_en": "God of Carnage",
        "written_year": 2006,
        "written_year_calendar": "gregorian"
      }
    ]
  },
  {
    "publisher": "انتشارات افراز",
    "book_title": "نمایش اسپانیایی",
    "is_collection": false,
    "isbn": "978-964-243-392-6",
    "year": 1397,
    "pages": 104,
    "plays": [
      {
        "title_fa": "نمایش اسپانیایی",
        "playwright_fa": [
          "یاسمینا رضا"
        ],
        "playwright_latin": [
          "Yasmina Reza"
        ],
        "translator_fa": [
          "زهرا قربان‌خانلو",
          "غلامحسین دولت‌آبادی"
        ],
        "source_language": "fr",
        "original_title": "Une pièce espagnole",
        "title_en": "A Spanish Play",
        "written_year": 2004,
        "written_year_calendar": "gregorian"
      }
    ]
  },
  {
    "publisher": "انتشارات افراز",
    "book_title": "بللا فیگورا",
    "is_collection": false,
    "isbn": "978-600-326-287-4",
    "year": 1399,
    "pages": 78,
    "plays": [
      {
        "title_fa": "بللا فیگورا",
        "playwright_fa": [
          "یاسمینا رضا"
        ],
        "playwright_latin": [
          "Yasmina Reza"
        ],
        "translator_fa": [
          "بهروز سروعلیشاهی"
        ],
        "source_language": "fr",
        "original_title": "Bella Figura",
        "title_en": "Bella Figura",
        "written_year": 2015,
        "written_year_calendar": "gregorian"
      }
    ]
  },
  {
    "publisher": "انتشارات افراز",
    "book_title": "اوج طوفان",
    "is_collection": false,
    "isbn": "978-600-326-490-8",
    "year": 1400,
    "pages": 82,
    "plays": [
      {
        "title_fa": "اوج طوفان",
        "playwright_fa": [
          "فلوریان زلر"
        ],
        "playwright_latin": [
          "Florian Zeller"
        ],
        "translator_fa": [
          "سروش جوادزاده"
        ],
        "source_language": "fr",
        "original_title": "Avant de s'envoler",
        "title_en": "The Height of the Storm",
        "written_year": 2016,
        "written_year_calendar": "gregorian"
      }
    ]
  },
  {
    "publisher": "انتشارات روشنگران و مطالعات زنان",
    "book_title": "ژاک و اربابش",
    "is_collection": false,
    "isbn": "978-964-5512-86-7",
    "year": 1398,
    "pages": 107,
    "plays": [
      {
        "title_fa": "ژاک و اربابش",
        "playwright_fa": [
          "میلان کوندرا"
        ],
        "playwright_latin": [
          "Milan Kundera"
        ],
        "translator_fa": [
          "فروغ پوریاوری"
        ],
        "source_language": "fr",
        "original_title": "Jacques et son maître",
        "title_en": "Jacques and His Master",
        "written_year": 1971,
        "written_year_calendar": "gregorian"
      }
    ]
  },
  {
    "publisher": "نشر چشمه",
    "book_title": "شهاب، اشترانیتسکی و قهرمان ملی",
    "is_collection": true,
    "isbn": "978-964-362-501-6",
    "year": 1388,
    "pages": 152,
    "plays": [
      {
        "title_fa": "شهاب",
        "playwright_fa": [
          "فریدریش دورنمات"
        ],
        "playwright_latin": [
          "Friedrich Dürrenmatt"
        ],
        "translator_fa": [
          "آرش اباذری"
        ],
        "source_language": "de",
        "original_title": "Der Meteor",
        "title_en": "The Meteor",
        "written_year": 1966,
        "written_year_calendar": "gregorian"
      },
      {
        "title_fa": "اشترانیتسکی و قهرمان ملی",
        "playwright_fa": [
          "فریدریش دورنمات"
        ],
        "playwright_latin": [
          "Friedrich Dürrenmatt"
        ],
        "translator_fa": [
          "آرش اباذری"
        ],
        "source_language": "de",
        "original_title": "Stranitzky und der Nationalheld",
        "title_en": "Stranitzky and the National Hero",
        "written_year": 1952,
        "written_year_calendar": "gregorian"
      }
    ]
  },
  {
    "publisher": "نشر هرمس",
    "book_title": "پریزاد دره‌ها",
    "is_collection": false,
    "isbn": "978-600-456-458-8",
    "year": 1405,
    "pages": 74,
    "plays": [
      {
        "title_fa": "پریزاد دره‌ها",
        "playwright_fa": [
          "جبران خلیل جبران"
        ],
        "playwright_latin": [
          "Kahlil Gibran"
        ],
        "translator_fa": [
          "اسماعیل باغستانی"
        ],
        "source_language": "ar",
        "original_title": "إرم ذات العماد",
        "title_en": "Iram, City of Lofty Pillars",
        "written_year": 1921,
        "written_year_calendar": "gregorian"
      }
    ]
  },
  {
    "publisher": "نشر هرمس",
    "book_title": "ملال بی‌کران",
    "is_collection": false,
    "isbn": "978-600-456-457-1",
    "year": 1405,
    "pages": 92,
    "plays": [
      {
        "title_fa": "ملال بی‌کران",
        "playwright_fa": [
          "واسلاو هاول"
        ],
        "playwright_latin": [
          "Václav Havel"
        ],
        "translator_fa": [
          "سمانه خلیلی"
        ],
        "source_language": "cs",
        "original_title": "Largo desolato",
        "title_en": "Largo Desolato",
        "written_year": 1984,
        "written_year_calendar": "gregorian"
      }
    ]
  },
  {
    "publisher": "نشر هرمس",
    "book_title": "یک ماه در دهکده: کمدی در پنج پرده",
    "is_collection": false,
    "isbn": "978-964-363-755-2",
    "year": 1404,
    "pages": 168,
    "plays": [
      {
        "title_fa": "یک ماه در دهکده",
        "playwright_fa": [
          "ایوان تورگنیف"
        ],
        "playwright_latin": [
          "Ivan Turgenev"
        ],
        "translator_fa": [
          "آبتین گلکار"
        ],
        "source_language": "ru",
        "original_title": "Месяц в деревне",
        "title_en": "A Month in the Country",
        "written_year": 1850,
        "written_year_calendar": "gregorian"
      }
    ]
  },
  {
    "publisher": "نشر هرمس",
    "book_title": "فامیلی بی‌لهجه",
    "is_collection": false,
    "isbn": "978-964-363-883-2",
    "year": 1404,
    "pages": 127,
    "plays": [
      {
        "title_fa": "فامیلی بی‌لهجه",
        "playwright_fa": [
          "میکولا کولیش"
        ],
        "playwright_latin": [
          "Mykola Kulish"
        ],
        "translator_fa": [
          "آبتین گلکار"
        ],
        "source_language": "uk",
        "original_title": "Мина Мазайло",
        "title_en": "Myna Mazailo",
        "written_year": 1929,
        "written_year_calendar": "gregorian"
      }
    ]
  },
  {
    "publisher": "نشر هرمس",
    "book_title": "خواستگاری در دهکده",
    "is_collection": false,
    "isbn": "978-964-363-982-2",
    "year": 1404,
    "pages": 60,
    "plays": [
      {
        "title_fa": "خواستگاری در دهکده",
        "playwright_fa": [
          "جورج برنارد شاو"
        ],
        "playwright_latin": [
          "George Bernard Shaw"
        ],
        "translator_fa": [
          "مهرداد یوسف‌پوری نعیم",
          "نیلوفر همت‌یار"
        ],
        "source_language": "en",
        "original_title": "Village Wooing",
        "title_en": "Village Wooing",
        "written_year": 1933,
        "written_year_calendar": "gregorian"
      }
    ]
  },
  {
    "publisher": "نشر هرمس",
    "book_title": "دادگاه ویژه",
    "is_collection": false,
    "isbn": "978-964-363-606-7",
    "year": 1404,
    "pages": 132,
    "plays": [
      {
        "title_fa": "دادگاه ویژه",
        "playwright_fa": [
          "ولادیمیر واینوویچ"
        ],
        "playwright_latin": [
          "Vladimir Voinovich"
        ],
        "translator_fa": [
          "آبتین گلکار"
        ],
        "source_language": "ru",
        "original_title": "Трибунал",
        "title_en": "The Tribunal",
        "written_year": 1985,
        "written_year_calendar": "gregorian"
      }
    ]
  },
  {
    "publisher": "نشر هرمس",
    "book_title": "سواری روی دریاچه کنستانس",
    "is_collection": false,
    "isbn": "978-600-456-197-6",
    "year": 1404,
    "pages": 114,
    "plays": [
      {
        "title_fa": "سواری روی دریاچه کنستانس",
        "playwright_fa": [
          "پتر هاندکه"
        ],
        "playwright_latin": [
          "Peter Handke"
        ],
        "translator_fa": [
          "قاسم هاشمی‌نژاد"
        ],
        "source_language": "de",
        "original_title": "Der Ritt über den Bodensee",
        "title_en": "The Ride Across Lake Constance",
        "written_year": 1970,
        "written_year_calendar": "gregorian"
      }
    ]
  },
  {
    "publisher": "نشر هرمس",
    "book_title": "مولودی",
    "is_collection": false,
    "isbn": "978-600-456-421-2",
    "year": 1404,
    "pages": 136,
    "plays": [
      {
        "title_fa": "مولودی",
        "playwright_fa": [
          "تی. اس. الیوت"
        ],
        "playwright_latin": [
          "T. S. Eliot"
        ],
        "translator_fa": [
          "قاسم هاشمی‌نژاد"
        ],
        "source_language": "en",
        "original_title": "The Family Reunion",
        "title_en": "The Family Reunion",
        "written_year": 1939,
        "written_year_calendar": "gregorian"
      }
    ]
  },
  {
    "publisher": "نشر هرمس",
    "book_title": "دیوانه روی بام و دو نمایشنامۀ دیگر",
    "is_collection": true,
    "isbn": "978-600-456-413-7",
    "year": 1404,
    "pages": 119,
    "plays": [
      {
        "title_fa": "دیوانه روی بام",
        "playwright_fa": [
          "کان کیکوچی"
        ],
        "playwright_latin": [
          "Kan Kikuchi"
        ],
        "translator_fa": [
          "سید آیت حسینی"
        ],
        "source_language": "ja",
        "original_title": "屋上の狂人",
        "title_en": "The Madman on the Roof",
        "written_year": 1916,
        "written_year_calendar": "gregorian"
      },
      {
        "title_fa": "دلاور دریا",
        "playwright_fa": [
          "کان کیکوچی"
        ],
        "playwright_latin": [
          "Kan Kikuchi"
        ],
        "translator_fa": [
          "سید آیت حسینی"
        ],
        "source_language": "ja",
        "original_title": "海の勇者",
        "title_en": "The Hero of the Sea",
        "written_year": 1916,
        "written_year_calendar": "gregorian"
      },
      {
        "title_fa": "پدر بازمی‌گردد",
        "playwright_fa": [
          "کان کیکوچی"
        ],
        "playwright_latin": [
          "Kan Kikuchi"
        ],
        "translator_fa": [
          "سید آیت حسینی"
        ],
        "source_language": "ja",
        "original_title": "父帰る",
        "title_en": "Father Returns",
        "written_year": 1917,
        "written_year_calendar": "gregorian"
      }
    ]
  },
  {
    "publisher": "نشر هرمس",
    "book_title": "باریس گادونوف",
    "is_collection": false,
    "isbn": "978-964-363-782-8",
    "year": 1404,
    "pages": 96,
    "plays": [
      {
        "title_fa": "باریس گادونوف",
        "playwright_fa": [
          "الکساندر پوشکین"
        ],
        "playwright_latin": [
          "Alexander Pushkin"
        ],
        "translator_fa": [
          "آبتین گلکار"
        ],
        "source_language": "ru",
        "original_title": "Борис Годунов",
        "title_en": "Boris Godunov",
        "written_year": 1825,
        "written_year_calendar": "gregorian"
      }
    ]
  },
  {
    "publisher": "نشر هرمس",
    "book_title": "در جستجوی زمان از دست رفته",
    "is_collection": false,
    "isbn": "978-964-363-337-0",
    "year": 1404,
    "pages": 112,
    "plays": [
      {
        "title_fa": "در جستجوی زمان از دست رفته",
        "playwright_fa": [
          "هارولد پینتر",
          "دای ترویس"
        ],
        "playwright_latin": [
          "Harold Pinter",
          "Di Trevis"
        ],
        "translator_fa": [
          "عباس پژمان"
        ],
        "source_language": "en",
        "original_title": "Remembrance of Things Past",
        "title_en": "Remembrance of Things Past",
        "written_year": 2000,
        "written_year_calendar": "gregorian"
      }
    ]
  },
  {
    "publisher": "نشر هرمس",
    "book_title": "شکار مرغابی",
    "is_collection": false,
    "isbn": "978-600-456-021-4",
    "year": 1403,
    "pages": 130,
    "plays": [
      {
        "title_fa": "شکار مرغابی",
        "playwright_fa": [
          "الکساندر وامپیلوف"
        ],
        "playwright_latin": [
          "Alexander Vampilov"
        ],
        "translator_fa": [
          "مریم شفقی"
        ],
        "source_language": "ru",
        "original_title": "Утиная охота",
        "title_en": "Duck Hunting",
        "written_year": 1970,
        "written_year_calendar": "gregorian"
      }
    ]
  },
  {
    "publisher": "نشر هرمس",
    "book_title": "اژدها",
    "is_collection": false,
    "isbn": "978-600-456-308-6",
    "year": 1403,
    "pages": 119,
    "plays": [
      {
        "title_fa": "اژدها",
        "playwright_fa": [
          "یوگنی شوارتس"
        ],
        "playwright_latin": [
          "Evgeny Schwartz"
        ],
        "translator_fa": [
          "آبتین گلکار"
        ],
        "source_language": "ru",
        "original_title": "Дракон",
        "title_en": "The Dragon",
        "written_year": 1944,
        "written_year_calendar": "gregorian"
      }
    ]
  },
  {
    "publisher": "نشر هرمس",
    "book_title": "زندگی انسان و فرمانروای گرسنگان",
    "is_collection": true,
    "isbn": "978-964-363-596-1",
    "year": 1403,
    "pages": 216,
    "plays": [
      {
        "title_fa": "زندگی انسان",
        "playwright_fa": [
          "لئونید آندری‌یف"
        ],
        "playwright_latin": [
          "Leonid Andreyev"
        ],
        "translator_fa": [
          "آبتین گلکار"
        ],
        "source_language": "ru",
        "original_title": "Жизнь человека",
        "title_en": "The Life of Man",
        "written_year": 1907,
        "written_year_calendar": "gregorian"
      },
      {
        "title_fa": "فرمانروای گرسنگان",
        "playwright_fa": [
          "لئونید آندری‌یف"
        ],
        "playwright_latin": [
          "Leonid Andreyev"
        ],
        "translator_fa": [
          "آبتین گلکار"
        ],
        "source_language": "ru",
        "original_title": "Царь Голод",
        "title_en": "King Hunger",
        "written_year": 1908,
        "written_year_calendar": "gregorian"
      }
    ]
  },
  {
    "publisher": "نشر هرمس",
    "book_title": "عروسی",
    "is_collection": false,
    "isbn": "978-964-363-604-3",
    "year": 1403,
    "pages": 92,
    "plays": [
      {
        "title_fa": "عروسی",
        "playwright_fa": [
          "نیکلای گوگول"
        ],
        "playwright_latin": [
          "Nikolai Gogol"
        ],
        "translator_fa": [
          "آبتین گلکار"
        ],
        "source_language": "ru",
        "original_title": "Женитьба",
        "title_en": "Marriage",
        "written_year": 1842,
        "written_year_calendar": "gregorian"
      }
    ]
  },
  {
    "publisher": "نشر هرمس",
    "book_title": "مردۀ متحرک",
    "is_collection": false,
    "isbn": "978-964-363-649-4",
    "year": 1403,
    "pages": 126,
    "plays": [
      {
        "title_fa": "مردۀ متحرک",
        "playwright_fa": [
          "لف تالستوی"
        ],
        "playwright_latin": [
          "Leo Tolstoy"
        ],
        "translator_fa": [
          "آبتین گلکار"
        ],
        "source_language": "ru",
        "original_title": "Живой труп",
        "title_en": "The Living Corpse",
        "written_year": 1900,
        "written_year_calendar": "gregorian"
      }
    ]
  },
  {
    "publisher": "نشر هرمس",
    "book_title": "سیزدهمین رئیس",
    "is_collection": false,
    "isbn": "978-600-456-265-2",
    "year": 1400,
    "pages": 74,
    "plays": [
      {
        "title_fa": "سیزدهمین رئیس",
        "playwright_fa": [
          "آزات آبدولین"
        ],
        "playwright_latin": [
          "Azat Abdullin"
        ],
        "translator_fa": [
          "آبتین گلکار"
        ],
        "source_language": "ru",
        "original_title": "Тринадцатый председатель",
        "title_en": "The Thirteenth Chairman",
        "written_year": 1979,
        "written_year_calendar": "gregorian"
      }
    ]
  },
  {
    "publisher": "نشر هرمس",
    "book_title": "کودک مدفون و غرب واقعی",
    "is_collection": true,
    "isbn": "978-964-363-359-2",
    "year": 1402,
    "pages": 256,
    "plays": [
      {
        "title_fa": "کودک مدفون",
        "playwright_fa": [
          "سام شپرد"
        ],
        "playwright_latin": [
          "Sam Shepard"
        ],
        "translator_fa": [
          "داریوش مهرجویی"
        ],
        "source_language": "en",
        "original_title": "Buried Child",
        "title_en": "Buried Child",
        "written_year": 1978,
        "written_year_calendar": "gregorian"
      },
      {
        "title_fa": "غرب واقعی",
        "playwright_fa": [
          "سام شپرد"
        ],
        "playwright_latin": [
          "Sam Shepard"
        ],
        "translator_fa": [
          "داریوش مهرجویی"
        ],
        "source_language": "en",
        "original_title": "True West",
        "title_en": "True West",
        "written_year": 1980,
        "written_year_calendar": "gregorian"
      }
    ]
  },
  {
    "publisher": "نشر هرمس",
    "book_title": "گریز",
    "is_collection": false,
    "isbn": "978-600-456-282-9",
    "year": 1402,
    "pages": 128,
    "plays": [
      {
        "title_fa": "گریز",
        "playwright_fa": [
          "میخائیل بولگاکف"
        ],
        "playwright_latin": [
          "Mikhail Bulgakov"
        ],
        "translator_fa": [
          "آبتین گلکار"
        ],
        "source_language": "ru",
        "original_title": "Бег",
        "title_en": "Flight",
        "written_year": 1928,
        "written_year_calendar": "gregorian"
      }
    ]
  },
  {
    "publisher": "نشر هرمس",
    "book_title": "مربای روسی",
    "is_collection": false,
    "isbn": "978-964-363-951-8",
    "year": 1402,
    "pages": 130,
    "plays": [
      {
        "title_fa": "مربای روسی",
        "playwright_fa": [
          "لودمیلا اولیتسکایا"
        ],
        "playwright_latin": [
          "Lyudmila Ulitskaya"
        ],
        "translator_fa": [
          "مریم شفقی"
        ],
        "source_language": "ru",
        "original_title": "Русское варенье",
        "title_en": "Russian Jam",
        "written_year": 2008,
        "written_year_calendar": "gregorian"
      }
    ]
  },
  {
    "publisher": "نشر هرمس",
    "book_title": "دوئل",
    "is_collection": false,
    "isbn": "978-600-456-320-8",
    "year": 1401,
    "pages": 182,
    "plays": [
      {
        "title_fa": "دوئل",
        "playwright_fa": [
          "گابریله لاویا"
        ],
        "playwright_latin": [
          "Gabriele Lavia"
        ],
        "translator_fa": [
          "علیرضا زارعی"
        ],
        "source_language": "it",
        "original_title": "Il duello",
        "title_en": "The Duel",
        "written_year": null,
        "written_year_calendar": null
      }
    ]
  },
  {
    "publisher": "نشر هرمس",
    "book_title": "آقای نویسنده",
    "is_collection": false,
    "isbn": "978-600-456-235-5",
    "year": 1400,
    "pages": 80,
    "plays": [
      {
        "title_fa": "آقای نویسنده",
        "playwright_fa": [
          "مهدی رعنائی"
        ],
        "playwright_latin": [
          "Mehdi Ranaei"
        ],
        "translator_fa": [],
        "source_language": "fa",
        "original_title": null,
        "title_en": null,
        "written_year": null,
        "written_year_calendar": null
      }
    ]
  },
  {
    "publisher": "نشر هرمس",
    "book_title": "بانکدار آنارشیست و دریانورد",
    "is_collection": true,
    "isbn": "978-964-363-539-8",
    "year": 1399,
    "pages": 75,
    "plays": [
      {
        "title_fa": "بانکدار آنارشیست",
        "playwright_fa": [
          "فرناندو پسوا"
        ],
        "playwright_latin": [
          "Fernando Pessoa"
        ],
        "translator_fa": [
          "علیرضا زارعی"
        ],
        "source_language": "pt",
        "original_title": "O Banqueiro Anarquista",
        "title_en": "The Anarchist Banker",
        "written_year": 1922,
        "written_year_calendar": "gregorian"
      },
      {
        "title_fa": "دریانورد",
        "playwright_fa": [
          "فرناندو پسوا"
        ],
        "playwright_latin": [
          "Fernando Pessoa"
        ],
        "translator_fa": [
          "علیرضا زارعی"
        ],
        "source_language": "pt",
        "original_title": "O Marinheiro",
        "title_en": "The Mariner",
        "written_year": 1913,
        "written_year_calendar": "gregorian"
      }
    ]
  },
  {
    "publisher": "نشر هرمس",
    "book_title": "رولت قفقازی: نمایشنامه در دو پرده",
    "is_collection": false,
    "isbn": "978-964-363-762-0",
    "year": 1399,
    "pages": 86,
    "plays": [
      {
        "title_fa": "رولت قفقازی",
        "playwright_fa": [
          "ویکتور مرژکو"
        ],
        "playwright_latin": [
          "Viktor Merezhko"
        ],
        "translator_fa": [
          "آبتین گلکار"
        ],
        "source_language": "ru",
        "original_title": "Кавказская рулетка",
        "title_en": "Caucasian Roulette",
        "written_year": 2000,
        "written_year_calendar": "gregorian"
      }
    ]
  },
  {
    "publisher": "نشر هرمس",
    "book_title": "ابله (براساس رمان فئودور داستایفسکی)",
    "is_collection": false,
    "isbn": "978-964-363-673-9",
    "year": 1400,
    "pages": 91,
    "plays": [
      {
        "title_fa": "ابله",
        "playwright_fa": [
          "فوریو بوردون"
        ],
        "playwright_latin": [
          "Furio Bordon"
        ],
        "translator_fa": [
          "علیرضا زارعی"
        ],
        "source_language": "it",
        "original_title": "L'idiota",
        "title_en": "The Idiot",
        "written_year": null,
        "written_year_calendar": null
      }
    ]
  },
  {
    "publisher": "نشر مشکی",
    "book_title": "نه من و آمد و رفت",
    "is_collection": true,
    "isbn": "978-964-8765-22-9",
    "year": 1395,
    "pages": 32,
    "plays": [
      {
        "title_fa": "نه من",
        "playwright_fa": [
          "ساموئل بکت"
        ],
        "playwright_latin": [
          "Samuel Beckett"
        ],
        "translator_fa": [
          "علیرضا بهنام"
        ],
        "source_language": "en",
        "original_title": "Not I",
        "title_en": "Not I",
        "written_year": 1972,
        "written_year_calendar": "gregorian"
      },
      {
        "title_fa": "آمد و رفت",
        "playwright_fa": [
          "ساموئل بکت"
        ],
        "playwright_latin": [
          "Samuel Beckett"
        ],
        "translator_fa": [
          "علیرضا بهنام"
        ],
        "source_language": "en",
        "original_title": "Come and Go",
        "title_en": "Come and Go",
        "written_year": 1965,
        "written_year_calendar": "gregorian"
      }
    ]
  },
  {
    "publisher": "نشر نوروز هنر",
    "book_title": "متن اجرا ۳: دو نمایشنامه‌ی مستند از خردسالی تا سالخوردگی (میمون‌بازی، قرارمدار)",
    "is_collection": true,
    "isbn": "978-964-7109-74-1",
    "year": 1401,
    "pages": 220,
    "plays": [
      {
        "title_fa": "میمون‌بازی",
        "playwright_fa": [
          "کریس گود"
        ],
        "playwright_latin": [
          "Chris Goode"
        ],
        "translator_fa": [
          "نیلوفر امن‌زاده"
        ],
        "source_language": "en",
        "original_title": "Monkey Bars",
        "title_en": "Monkey Bars",
        "written_year": 2012,
        "written_year_calendar": "gregorian"
      },
      {
        "title_fa": "قرارمدار",
        "playwright_fa": [
          "الکی بلیث"
        ],
        "playwright_latin": [
          "Alecky Blythe"
        ],
        "translator_fa": [
          "نیلوفر امن‌زاده"
        ],
        "source_language": "en",
        "original_title": "Cruising",
        "title_en": "Cruising",
        "written_year": 2006,
        "written_year_calendar": "gregorian"
      }
    ]
  },
  {
    "publisher": "نشر نوروز هنر",
    "book_title": "متن اجرا ۴: پرسش ۲۷، پرسش ۲۸ و برای اطلاع عموم",
    "is_collection": true,
    "isbn": "978-964-7109-76-5",
    "year": 1402,
    "pages": 200,
    "plays": [
      {
        "title_fa": "پرسش ۲۷، پرسش ۲۸",
        "playwright_fa": [
          "چی یو"
        ],
        "playwright_latin": [
          "Chay Yew"
        ],
        "translator_fa": [
          "مهسا شیدانی",
          "پویان رمضان‌پور"
        ],
        "source_language": "en",
        "original_title": "Question 27, Question 28",
        "title_en": "Question 27, Question 28",
        "written_year": null,
        "written_year_calendar": null
      },
      {
        "title_fa": "برای اطلاع عموم",
        "playwright_fa": [
          "کریستین بیکن",
          "نوآ برکستدبرین"
        ],
        "playwright_latin": [
          "Christine Bacon",
          "Noah Birksted-Breen"
        ],
        "translator_fa": [
          "مهسا شیدانی",
          "پویان رمضان‌پور"
        ],
        "source_language": "en",
        "original_title": "On the Record",
        "title_en": "On the Record",
        "written_year": 2011,
        "written_year_calendar": "gregorian"
      }
    ]
  },
  {
    "publisher": "نشر نوروز هنر",
    "book_title": "سیاوش، فرنگیس",
    "is_collection": false,
    "isbn": "978-964-7109-64-2",
    "year": 1399,
    "pages": 80,
    "plays": [
      {
        "title_fa": "سیاوش، فرنگیس",
        "playwright_fa": [
          "جواد ذوالفقاری"
        ],
        "playwright_latin": [
          "Javad Zolfaghari"
        ],
        "translator_fa": [],
        "source_language": "fa",
        "original_title": null,
        "title_en": null,
        "written_year": 1377,
        "written_year_calendar": "solar"
      }
    ]
  },
  {
    "publisher": "نشر نوروز هنر",
    "book_title": "خرمشیر",
    "is_collection": false,
    "isbn": "978-964-7109-65-9",
    "year": 1399,
    "pages": 40,
    "plays": [
      {
        "title_fa": "خرمشیر",
        "playwright_fa": [
          "جواد ذوالفقاری",
          "شادی پورمهدی"
        ],
        "playwright_latin": [
          "Javad Zolfaghari",
          "Shadi Pourmehdi"
        ],
        "translator_fa": [],
        "source_language": "fa",
        "original_title": null,
        "title_en": null,
        "written_year": null,
        "written_year_calendar": null
      }
    ]
  },
  {
    "publisher": "انتشارات امیرکبیر",
    "book_title": "پنج نمایشنامه از انقلاب مشروطیت",
    "is_collection": true,
    "isbn": null,
    "year": 1353,
    "pages": 172,
    "plays": [
      {
        "title_fa": "از پا نیفتاده‌ها",
        "playwright_fa": [
          "غلامحسین ساعدی"
        ],
        "playwright_latin": [
          "Gholam-Hossein Sa'edi"
        ],
        "translator_fa": [],
        "source_language": "fa",
        "original_title": null,
        "title_en": null,
        "written_year": null,
        "written_year_calendar": null
      },
      {
        "title_fa": "گرگ‌ها",
        "playwright_fa": [
          "غلامحسین ساعدی"
        ],
        "playwright_latin": [
          "Gholam-Hossein Sa'edi"
        ],
        "translator_fa": [],
        "source_language": "fa",
        "original_title": null,
        "title_en": null,
        "written_year": null,
        "written_year_calendar": null
      },
      {
        "title_fa": "ننه انسی",
        "playwright_fa": [
          "غلامحسین ساعدی"
        ],
        "playwright_latin": [
          "Gholam-Hossein Sa'edi"
        ],
        "translator_fa": [],
        "source_language": "fa",
        "original_title": null,
        "title_en": null,
        "written_year": null,
        "written_year_calendar": null
      },
      {
        "title_fa": "خانه‌ها را خراب کنید",
        "playwright_fa": [
          "غلامحسین ساعدی"
        ],
        "playwright_latin": [
          "Gholam-Hossein Sa'edi"
        ],
        "translator_fa": [],
        "source_language": "fa",
        "original_title": null,
        "title_en": null,
        "written_year": null,
        "written_year_calendar": null
      },
      {
        "title_fa": "بام‌ها و زیربام‌ها",
        "playwright_fa": [
          "غلامحسین ساعدی"
        ],
        "playwright_latin": [
          "Gholam-Hossein Sa'edi"
        ],
        "translator_fa": [],
        "source_language": "fa",
        "original_title": null,
        "title_en": null,
        "written_year": null,
        "written_year_calendar": null
      }
    ]
  },
  {
    "publisher": "انتشارات امیرکبیر",
    "book_title": "ارثیه ایرانی",
    "is_collection": false,
    "isbn": null,
    "year": 1347,
    "pages": 124,
    "plays": [
      {
        "title_fa": "ارثیه ایرانی",
        "playwright_fa": [
          "اکبر رادی"
        ],
        "playwright_latin": [
          "Akbar Radi"
        ],
        "translator_fa": [],
        "source_language": "fa",
        "original_title": null,
        "title_en": null,
        "written_year": 1346,
        "written_year_calendar": "solar"
      }
    ]
  },
  {
    "publisher": "انتشارات امیرکبیر",
    "book_title": "کله‌گردها و کله‌تیزها",
    "is_collection": false,
    "isbn": null,
    "year": 1351,
    "pages": 204,
    "plays": [
      {
        "title_fa": "کله‌گردها و کله‌تیزها",
        "playwright_fa": [
          "برتولت برشت"
        ],
        "playwright_latin": [
          "Bertolt Brecht"
        ],
        "translator_fa": [
          "بهروز مشیری"
        ],
        "source_language": "de",
        "original_title": "Die Rundköpfe und die Spitzköpfe",
        "title_en": "Round Heads and Pointed Heads",
        "written_year": 1936,
        "written_year_calendar": "gregorian"
      }
    ]
  },
  {
    "publisher": "انتشارات امیرکبیر",
    "book_title": "ریچارد سوم",
    "is_collection": false,
    "isbn": null,
    "year": 1343,
    "pages": null,
    "plays": [
      {
        "title_fa": "ریچارد سوم",
        "playwright_fa": [
          "ویلیام شکسپیر"
        ],
        "playwright_latin": [
          "William Shakespeare"
        ],
        "translator_fa": [
          "رضا براهنی"
        ],
        "source_language": "en",
        "original_title": "Richard III",
        "title_en": "Richard III",
        "written_year": 1593,
        "written_year_calendar": "gregorian"
      }
    ]
  },
  {
    "publisher": "انتشارات تجربه",
    "book_title": "سه زن بلندبالا",
    "is_collection": false,
    "isbn": "978-964-6481-68-8",
    "year": 1388,
    "pages": 88,
    "plays": [
      {
        "title_fa": "سه زن بلندبالا",
        "playwright_fa": [
          "ادوارد آلبی"
        ],
        "playwright_latin": [
          "Edward Albee"
        ],
        "translator_fa": [
          "هوشنگ حسامی"
        ],
        "source_language": "en",
        "original_title": "Three Tall Women",
        "title_en": "Three Tall Women",
        "written_year": 1994,
        "written_year_calendar": "gregorian"
      }
    ]
  },
  {
    "publisher": "انتشارات تجربه",
    "book_title": "آنتیگونه در نیویورک",
    "is_collection": false,
    "isbn": "978-964-7204-03-3",
    "year": 1380,
    "pages": 88,
    "plays": [
      {
        "title_fa": "آنتیگونه در نیویورک",
        "playwright_fa": [
          "یانوش گلوواتسکی"
        ],
        "playwright_latin": [
          "Janusz Głowacki"
        ],
        "translator_fa": [
          "حسن ملکی"
        ],
        "source_language": "pl",
        "original_title": "Antygona w Nowym Jorku",
        "title_en": "Antigone in New York",
        "written_year": 1992,
        "written_year_calendar": "gregorian"
      }
    ]
  },
  {
    "publisher": "انتشارات تجربه",
    "book_title": "جایی در میان خوک‌ها",
    "is_collection": false,
    "isbn": "978-964-6481-75-6",
    "year": 1379,
    "pages": 64,
    "plays": [
      {
        "title_fa": "جایی در میان خوک‌ها",
        "playwright_fa": [
          "آتول فوگارد"
        ],
        "playwright_latin": [
          "Athol Fugard"
        ],
        "translator_fa": [
          "هوشنگ حسامی"
        ],
        "source_language": "en",
        "original_title": "A Place with the Pigs",
        "title_en": "A Place with the Pigs",
        "written_year": 1987,
        "written_year_calendar": "gregorian"
      }
    ]
  },
  {
    "publisher": "انتشارات تجربه",
    "book_title": "پوف!",
    "is_collection": false,
    "isbn": "964-7204-14-0",
    "year": 1380,
    "pages": null,
    "plays": [
      {
        "title_fa": "پوف!",
        "playwright_fa": [
          "لین ناتیج"
        ],
        "playwright_latin": [
          "Lynn Nottage"
        ],
        "translator_fa": [
          "هوشنگ حسامی"
        ],
        "source_language": "en",
        "original_title": "Poof!",
        "title_en": "Poof!",
        "written_year": 1993,
        "written_year_calendar": "gregorian"
      }
    ]
  },
  {
    "publisher": "انتشارات تجربه",
    "book_title": "فریب‌خورده",
    "is_collection": false,
    "isbn": null,
    "year": 1378,
    "pages": null,
    "plays": [
      {
        "title_fa": "فریب‌خورده",
        "playwright_fa": [
          "جویس اتکینز"
        ],
        "playwright_latin": [
          "Joyce Atkins"
        ],
        "translator_fa": [
          "هوشنگ حسامی"
        ],
        "source_language": "en",
        "original_title": "Fetched",
        "title_en": "Fetched",
        "written_year": null,
        "written_year_calendar": null
      }
    ]
  },
  {
    "publisher": "انتشارات تجربه",
    "book_title": "آرامش از نوعی دیگر",
    "is_collection": false,
    "isbn": null,
    "year": null,
    "pages": null,
    "plays": [
      {
        "title_fa": "آرامش از نوعی دیگر",
        "playwright_fa": [
          "تام استاپارد"
        ],
        "playwright_latin": [
          "Tom Stoppard"
        ],
        "translator_fa": [
          "هوشنگ حسامی"
        ],
        "source_language": "en",
        "original_title": "A Separate Peace",
        "title_en": "A Separate Peace",
        "written_year": 1966,
        "written_year_calendar": "gregorian"
      }
    ]
  },
  {
    "publisher": "نشر نی",
    "book_title": "مکاشفات جادو",
    "is_collection": true,
    "isbn": "978-622-06-0598-0",
    "year": 1403,
    "pages": 1165,
    "plays": [
      {
        "title_fa": "خاله اودیسه",
        "playwright_fa": [
          "نغمه ثمینی"
        ],
        "playwright_latin": [
          "Naghmeh Samini"
        ],
        "translator_fa": [],
        "source_language": "fa",
        "original_title": null,
        "title_en": null,
        "written_year": null,
        "written_year_calendar": null
      },
      {
        "title_fa": "تلخ‌بازی قمر در عقرب",
        "playwright_fa": [
          "نغمه ثمینی"
        ],
        "playwright_latin": [
          "Naghmeh Samini"
        ],
        "translator_fa": [],
        "source_language": "fa",
        "original_title": null,
        "title_en": null,
        "written_year": null,
        "written_year_calendar": null
      },
      {
        "title_fa": "شکلک",
        "playwright_fa": [
          "نغمه ثمینی"
        ],
        "playwright_latin": [
          "Naghmeh Samini"
        ],
        "translator_fa": [],
        "source_language": "fa",
        "original_title": null,
        "title_en": null,
        "written_year": null,
        "written_year_calendar": null
      },
      {
        "title_fa": "خواب در فنجان خالی",
        "playwright_fa": [
          "نغمه ثمینی"
        ],
        "playwright_latin": [
          "Naghmeh Samini"
        ],
        "translator_fa": [],
        "source_language": "fa",
        "original_title": null,
        "title_en": null,
        "written_year": null,
        "written_year_calendar": null
      },
      {
        "title_fa": "اسب‌های آسمان خاکستر می‌بارند",
        "playwright_fa": [
          "نغمه ثمینی"
        ],
        "playwright_latin": [
          "Naghmeh Samini"
        ],
        "translator_fa": [],
        "source_language": "fa",
        "original_title": null,
        "title_en": null,
        "written_year": null,
        "written_year_calendar": null
      },
      {
        "title_fa": "دیو جغرافی",
        "playwright_fa": [
          "نغمه ثمینی"
        ],
        "playwright_latin": [
          "Naghmeh Samini"
        ],
        "translator_fa": [],
        "source_language": "fa",
        "original_title": null,
        "title_en": null,
        "written_year": null,
        "written_year_calendar": null
      },
      {
        "title_fa": "دست‌های دکتر زمل‌وایس",
        "playwright_fa": [
          "نغمه ثمینی"
        ],
        "playwright_latin": [
          "Naghmeh Samini"
        ],
        "translator_fa": [],
        "source_language": "fa",
        "original_title": null,
        "title_en": null,
        "written_year": null,
        "written_year_calendar": null
      },
      {
        "title_fa": "هیولاخوانی",
        "playwright_fa": [
          "نغمه ثمینی"
        ],
        "playwright_latin": [
          "Naghmeh Samini"
        ],
        "translator_fa": [],
        "source_language": "fa",
        "original_title": null,
        "title_en": null,
        "written_year": null,
        "written_year_calendar": null
      },
      {
        "title_fa": "زبان تمشک‌های وحشی",
        "playwright_fa": [
          "نغمه ثمینی"
        ],
        "playwright_latin": [
          "Naghmeh Samini"
        ],
        "translator_fa": [],
        "source_language": "fa",
        "original_title": null,
        "title_en": null,
        "written_year": null,
        "written_year_calendar": null
      },
      {
        "title_fa": "همان چهار دقیقه",
        "playwright_fa": [
          "نغمه ثمینی"
        ],
        "playwright_latin": [
          "Naghmeh Samini"
        ],
        "translator_fa": [],
        "source_language": "fa",
        "original_title": null,
        "title_en": null,
        "written_year": null,
        "written_year_calendar": null
      },
      {
        "title_fa": "تابوت‌ساز خیابان چهل‌وپنجم",
        "playwright_fa": [
          "نغمه ثمینی"
        ],
        "playwright_latin": [
          "Naghmeh Samini"
        ],
        "translator_fa": [],
        "source_language": "fa",
        "original_title": null,
        "title_en": null,
        "written_year": null,
        "written_year_calendar": null
      }
    ]
  },
  {
    "publisher": "نشر نی",
    "book_title": "غنا، آشوب و صورت",
    "is_collection": false,
    "isbn": "978-622-06-0514-0",
    "year": 1402,
    "pages": 67,
    "plays": [
      {
        "title_fa": "غنا، آشوب و صورت",
        "playwright_fa": [
          "گئورگ لوکاچ"
        ],
        "playwright_latin": [
          "György Lukács"
        ],
        "translator_fa": [
          "رضا رضایی"
        ],
        "source_language": "de",
        "original_title": "Reichtum, Chaos und Form",
        "title_en": "Riches, Chaos and Form",
        "written_year": 1909,
        "written_year_calendar": "gregorian"
      }
    ]
  },
  {
    "publisher": "نشر بیدگل",
    "book_title": "خاطرۀ دو دوشنبه",
    "is_collection": true,
    "isbn": "978-622-313-152-3",
    "year": 1403,
    "pages": 159,
    "plays": [
      {
        "title_fa": "چیزی یادم نمی‌آد",
        "playwright_fa": [
          "آرتور میلر"
        ],
        "playwright_latin": [
          "Arthur Miller"
        ],
        "translator_fa": [
          "حسن ملکی"
        ],
        "source_language": "en",
        "original_title": "I Can't Remember Anything",
        "title_en": "I Can't Remember Anything",
        "written_year": 1987,
        "written_year_calendar": "gregorian"
      },
      {
        "title_fa": "کلارا",
        "playwright_fa": [
          "آرتور میلر"
        ],
        "playwright_latin": [
          "Arthur Miller"
        ],
        "translator_fa": [
          "حسن ملکی"
        ],
        "source_language": "en",
        "original_title": "Clara",
        "title_en": "Clara",
        "written_year": 1987,
        "written_year_calendar": "gregorian"
      }
    ]
  },
  {
    "publisher": "نشر بیدگل",
    "book_title": "نوعی داستان عاشقانه",
    "is_collection": true,
    "isbn": "978-622-7554-02-1",
    "year": 1403,
    "pages": 130,
    "plays": [
      {
        "title_fa": "آخرین یانکی",
        "playwright_fa": [
          "آرتور میلر"
        ],
        "playwright_latin": [
          "Arthur Miller"
        ],
        "translator_fa": [
          "حسن ملکی"
        ],
        "source_language": "en",
        "original_title": "The Last Yankee",
        "title_en": "The Last Yankee",
        "written_year": 1991,
        "written_year_calendar": "gregorian"
      }
    ]
  },
  {
    "publisher": "نشر بیدگل",
    "book_title": "درس",
    "is_collection": true,
    "isbn": "978-622-313-136-3",
    "year": 1403,
    "pages": null,
    "plays": [
      {
        "title_fa": "تشنگی و گشنگی",
        "playwright_fa": [
          "اوژن یونسکو"
        ],
        "playwright_latin": [
          "Eugène Ionesco"
        ],
        "translator_fa": [
          "سحر داوری"
        ],
        "source_language": "fr",
        "original_title": "La Soif et la faim",
        "title_en": "Hunger and Thirst",
        "written_year": 1964,
        "written_year_calendar": "gregorian"
      }
    ]
  }
]
$auditcatalog$) AS r(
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

    -- Check if the target book already exists (for adding missing plays to existing collections)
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

    IF v_book_id IS NOT NULL THEN
      SELECT COALESCE(MAX(fe.position_in_book), 0)::smallint
        INTO v_pos
      FROM public.farsi_editions fe
      WHERE fe.book_id = v_book_id;
    END IF;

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
        ELSIF v_rec.is_collection THEN
          UPDATE public.books
          SET
            is_collection          = true,
            publication_year_solar = COALESCE(publication_year_solar, v_rec.year),
            total_page_count       = COALESCE(total_page_count, v_rec.pages),
            isbn                   = COALESCE(NULLIF(btrim(isbn), ''), v_rec.isbn)
          WHERE id = v_book_id;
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
$import_audit_20261215$;
