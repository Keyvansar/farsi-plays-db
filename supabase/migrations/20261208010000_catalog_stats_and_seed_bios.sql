-- ============================================================================
-- Migration: 20261208010000_catalog_stats_and_seed_bios.sql
-- 1. Create `get_catalog_stats()` RPC for /stats dashboard
-- 2. Seed verified encyclopedic short biographies in `person_profiles`
--    for notable Iranian & world playwrights (ON CONFLICT DO NOTHING)
-- ============================================================================

-- 1. get_catalog_stats RPC
DROP FUNCTION IF EXISTS public.get_catalog_stats();

CREATE FUNCTION public.get_catalog_stats()
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_is_mod boolean;
  v_result json;
BEGIN
  v_is_mod := public.get_user_role() IN ('moderator'::public.user_role_enum, 'admin'::public.user_role_enum);

  WITH visible_editions AS (
    SELECT
      e.id,
      e.work_id,
      e.book_id,
      NULLIF(btrim(e.publisher), '') AS publisher,
      e.publication_year_solar,
      e.translator_fa,
      w.source_language,
      w.playwright_fa
    FROM farsi_editions e
    INNER JOIN works w ON w.id = e.work_id
    WHERE v_is_mod OR e.is_verified = true
  ),
  totals AS (
    SELECT
      COUNT(*)::bigint AS editions,
      COUNT(DISTINCT work_id)::bigint AS works,
      COUNT(DISTINCT book_id) FILTER (WHERE book_id IS NOT NULL)::bigint AS books,
      (SELECT COUNT(DISTINCT normalize_farsi_text(pw)) FROM visible_editions ve CROSS JOIN LATERAL unnest(ve.playwright_fa) AS pw WHERE btrim(pw) <> '')::bigint AS playwrights,
      (SELECT COUNT(DISTINCT normalize_farsi_text(tr)) FROM visible_editions ve CROSS JOIN LATERAL unnest(ve.translator_fa) AS tr WHERE btrim(tr) <> '')::bigint AS translators,
      COUNT(DISTINCT normalize_farsi_text(publisher)) FILTER (WHERE publisher IS NOT NULL)::bigint AS publishers
    FROM visible_editions
  ),
  by_lang AS (
    SELECT source_language AS label, COUNT(*)::bigint AS count
    FROM visible_editions
    WHERE source_language IS NOT NULL AND btrim(source_language) <> ''
    GROUP BY source_language
    ORDER BY count DESC, label ASC
    LIMIT 10
  ),
  by_dec AS (
    SELECT
      (FLOOR(publication_year_solar / 10.0) * 10)::int AS dec_num,
      COUNT(*)::bigint AS count
    FROM visible_editions
    WHERE publication_year_solar BETWEEN 1300 AND 1499
    GROUP BY dec_num
    ORDER BY dec_num ASC
  ),
  top_pub AS (
    SELECT
      (SELECT ve2.publisher FROM visible_editions ve2 WHERE normalize_farsi_text(ve2.publisher) = normalize_farsi_text(ve.publisher) GROUP BY ve2.publisher ORDER BY COUNT(*) DESC, ve2.publisher ASC LIMIT 1) AS label,
      COUNT(*)::bigint AS count
    FROM visible_editions ve
    WHERE ve.publisher IS NOT NULL
    GROUP BY normalize_farsi_text(ve.publisher)
    ORDER BY count DESC, label ASC
    LIMIT 10
  ),
  top_pw AS (
    SELECT btrim(pw) AS label, COUNT(*)::bigint AS count
    FROM visible_editions ve
    CROSS JOIN LATERAL unnest(ve.playwright_fa) AS pw
    WHERE btrim(pw) <> ''
    GROUP BY btrim(pw)
    ORDER BY count DESC, label ASC
    LIMIT 10
  ),
  top_tr AS (
    SELECT btrim(tr) AS label, COUNT(*)::bigint AS count
    FROM visible_editions ve
    CROSS JOIN LATERAL unnest(ve.translator_fa) AS tr
    WHERE btrim(tr) <> ''
    GROUP BY btrim(tr)
    ORDER BY count DESC, label ASC
    LIMIT 10
  )
  SELECT json_build_object(
    'totals', (SELECT row_to_json(totals) FROM totals),
    'by_language', COALESCE((SELECT json_agg(row_to_json(by_lang)) FROM by_lang), '[]'::json),
    'by_decade', COALESCE((SELECT json_agg(json_build_object('label', 'دههٔ ' || dec_num::text, 'count', count)) FROM by_dec), '[]'::json),
    'top_publishers', COALESCE((SELECT json_agg(row_to_json(top_pub)) FROM top_pub), '[]'::json),
    'top_playwrights', COALESCE((SELECT json_agg(row_to_json(top_pw)) FROM top_pw), '[]'::json),
    'top_translators', COALESCE((SELECT json_agg(row_to_json(top_tr)) FROM top_tr), '[]'::json)
  ) INTO v_result;

  RETURN v_result;
END;
$function$;

GRANT EXECUTE ON FUNCTION public.get_catalog_stats() TO anon, authenticated, service_role;

-- 2. Seed verified encyclopedic short biographies (never overwrites existing profiles)
INSERT INTO public.person_profiles (
  person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url
)
VALUES
  (
    'بهرام بیضایی', normalize_farsi_text('بهرام بیضایی'), 'playwright',
    'نمایشنامه‌نویس، کارگردان تئاتر و سینما و پژوهشگر برجستهٔ تاریخ نمایش و اسطوره در ایران. آثار او با پیوند زبان فاخر فارسی، اسطوره، تاریخ و نمایش‌های آیینی شناخته می‌شوند.',
    '۱۳۱۷', NULL, 'ایران، تهران', 'Bahram Beyzaie', 'https://fa.wikipedia.org/wiki/بهرام_بیضایی'
  ),
  (
    'اکبر رادی', normalize_farsi_text('اکبر رادی'), 'playwright',
    'نمایشنامه‌نویس شاخص تئاتر معاصر ایران که با درام‌های رئالیستی و شخصیت‌پردازی‌های عمیق دربارهٔ طبقهٔ متوسط و تحولات اجتماعی ایران شناخته می‌شود.',
    '۱۳۱۸', '۱۳۸۶', 'ایران، رشت', 'Akbar Radi', 'https://fa.wikipedia.org/wiki/اکبر_رادی'
  ),
  (
    'غلامحسین ساعدی', normalize_farsi_text('غلامحسین ساعدی'), 'playwright',
    'داستان‌نویس، نمایشنامه‌نویس و روان‌پزشک ایرانی که با نام مستعار «گوهر مراد» نیز می‌نوشت. نمایشنامه‌های او از بنیان‌های ادبیات نمایشی مدرن ایران به شمار می‌روند.',
    '۱۳۱۴', '۱۳۶۴', 'ایران، تبریز', 'Gholam-Hossein Sa''edi', 'https://fa.wikipedia.org/wiki/غلامحسین_ساعدی'
  ),
  (
    'محمد چرمشیر', normalize_farsi_text('محمد چرمشیر'), 'playwright',
    'نمایشنامه‌نویس و مدرس دانشگاه ایرانی و از پرکارترین درام‌نویسان معاصر ایران که با بازخوانی‌های مدرن از متون کلاسیک و ساختارهای زبانی خلاقانه شناخته می‌شود.',
    '۱۳۳۹', NULL, 'ایران، تهران', 'Mohammad Charmshir', 'https://fa.wikipedia.org/wiki/محمد_چرمشیر'
  ),
  (
    'محمد رضایی‌راد', normalize_farsi_text('محمد رضایی‌راد'), 'playwright',
    'نمایشنامه‌نویس، کارگردان تئاتر و پژوهشگر ایرانی که آثار نمایشی او به دلیل زبان ادبی دقیق و نگاه فلسفی و تاریخی به انسان معاصر مورد توجه قرار گرفته‌اند.',
    '۱۳۴۴', NULL, 'ایران', 'Mohammad Rezaeirad', 'https://fa.wikipedia.org/wiki/محمد_رضایی‌راد'
  ),
  (
    'نغمه ثمینی', normalize_farsi_text('نغمه ثمینی'), 'playwright',
    'نمایشنامه‌نویس، فیلم‌نامه‌نویس و استاد دانشگاه ایرانی که در آثار خود به بازآفرینی افسانه‌ها، اسطوره‌ها و روایت‌های معاصر با زبانی شاعرانه می‌پردازد.',
    '۱۳۵۲', NULL, 'ایران، تهران', 'Naghmeh Samini', 'https://fa.wikipedia.org/wiki/نغمه_ثمینی'
  ),
  (
    'ویلیام شکسپیر', normalize_farsi_text('ویلیام شکسپیر'), 'playwright',
    'شاعر و نمایشنامه‌نویس بزرگ انگلیسی دورهٔ الیزابت و از اثرگذارترین نویسندگان تاریخ ادبیات جهان. تراژدی‌ها، کمدی‌ها و نمایشنامه‌های تاریخی او بارها به فارسی ترجمه شده‌اند.',
    '۱۵۶۴ م.', '۱۶۱۶ م.', 'انگلستان', 'William Shakespeare', 'https://fa.wikipedia.org/wiki/ویلیام_شکسپیر'
  ),
  (
    'آنتون چخوف', normalize_farsi_text('آنتون چخوف'), 'playwright',
    'نمایشنامه‌نویس و داستان‌نویس بزرگ روس که با درام‌های مدرن و زیرمتن‌های دقیق روان‌شناختی، مسیر تئاتر قرن بیستم را دگرگون کرد.',
    '۱۸۶۰ م.', '۱۹۰۴ م.', 'روسیه', 'Anton Chekhov', 'https://fa.wikipedia.org/wiki/آنتون_چخوف'
  ),
  (
    'هنریک ایبسن', normalize_farsi_text('هنریک ایبسن'), 'playwright',
    'نمایشنامه‌نویس و شاعر نروژی که از او به‌عنوان پدر درام مدرن و تئاتر رئالیستی یاد می‌شود.',
    '۱۸۲۸ م.', '۱۹۰۶ م.', 'نروژ', 'Henrik Ibsen', 'https://fa.wikipedia.org/wiki/هنریک_ایبسن'
  ),
  (
    'ساموئل بکت', normalize_farsi_text('ساموئل بکت'), 'playwright',
    'نمایشنامه‌نویس، رمان‌نویس و برندهٔ جایزهٔ نوبل ادبیات (۱۹۶۹) از ایرلند و از چهره‌های کلیدی تئاتر ابزورد و ادبیات مدرنیستی قرن بیستم.',
    '۱۹۰۶ م.', '۱۹۸۹ م.', 'ایرلند', 'Samuel Beckett', 'https://fa.wikipedia.org/wiki/ساموئل_بکت'
  ),
  (
    'آرتور میلر', normalize_farsi_text('آرتور میلر'), 'playwright',
    'نمایشنامه‌نویس برجستهٔ آمریکایی قرن بیستم که در آثارش به نقد اجتماعی، اخلاق فردی و رؤیای آمریکایی می‌پرداخت.',
    '۱۹۱۵ م.', '۲۰۰۵ م.', 'ایالات متحده', 'Arthur Miller', 'https://fa.wikipedia.org/wiki/آرتور_میلر'
  ),
  (
    'برتولت برشت', normalize_farsi_text('برتولت برشت'), 'playwright',
    'نمایشنامه‌نویس، شاعر و نظریه‌پرداز آلمانی و بنیان‌گذار تئاتر حماسی که تأثیر عمیقی بر تئاتر سیاسی و مدرن جهان گذاشت.',
    '۱۸۹۸ م.', '۱۹۵۶ م.', 'آلمان', 'Bertolt Brecht', 'https://fa.wikipedia.org/wiki/برتولت_برشت'
  ),
  (
    'سوفوکل', normalize_farsi_text('سوفوکل'), 'playwright',
    'از سه تراژدی‌نویس بزرگ یونان باستان که ساختار تراژدی کلاسیک را به اوج رساند و آثاری چون «ادیپ شهریار» و «آنتیگونه» را آفرید.',
    '۴۹۷ ق.م.', '۴۰۶ ق.م.', 'یونان باستان', 'Sophocles', 'https://fa.wikipedia.org/wiki/سوفوکل'
  ),
  (
    'مولیر', normalize_farsi_text('مولیر'), 'playwright',
    'نمایشنامه‌نویس، بازیگر و استاد بزرگ کمدی کلاسیک فرانسه در قرن هفدهم که با هجو تیزبینانهٔ ریاکاری و آداب اجتماعی شناخته می‌شود.',
    '۱۶۲۲ م.', '۱۶۷۳ م.', 'فرانسه', 'Molière', 'https://fa.wikipedia.org/wiki/مولیر'
  ),
  (
    'تنسی ویلیامز', normalize_farsi_text('تنسی ویلیامز'), 'playwright',
    'نمایشنامه‌نویس برجستهٔ آمریکایی که با درام‌های شاعرانه و شخصیت‌های شکننده و پیچیدهٔ جنوب آمریکا شناخته می‌شود.',
    '۱۹۱۱ م.', '۱۹۸۳ م.', 'ایالات متحده', 'Tennessee Williams', 'https://fa.wikipedia.org/wiki/تنسی_ویلیامز'
  ),
  (
    'هارولد پینتر', normalize_farsi_text('هارولد پینتر'), 'playwright',
    'نمایشنامه‌نویس، فیلم‌نامه‌نویس و برندهٔ جایزهٔ نوبل ادبیات (۲۰۰۵) از بریتانیا که به دیالوگ‌های موجز، سکوت‌های معنادار و فضای تهدیدآمیز آثارش مشهور است.',
    '۱۹۳۰ م.', '۲۰۰۸ م.', 'بریتانیا', 'Harold Pinter', 'https://fa.wikipedia.org/wiki/هارولد_پینتر'
  ),
  (
    'اوژن یونسکو', normalize_farsi_text('اوژن یونسکو'), 'playwright',
    'نمایشنامه‌نویس رومانیایی-فرانسوی و از پایه‌گذاران تئاتر ابزورد که با طنز تلخ و بازی با زبان به بیگانگی انسان مدرن پرداخت.',
    '۱۹۰۹ م.', '۱۹۹۴ م.', 'رومانی / فرانسه', 'Eugène Ionesco', 'https://fa.wikipedia.org/wiki/اوژن_یونسکو'
  ),
  (
    'فدریکو گارسیا لورکا', normalize_farsi_text('فدریکو گارسیا لورکا'), 'playwright',
    'شاعر و نمایشنامه‌نویس بزرگ اسپانیایی نسل ۲۷ که تراژدی‌های روستایی او سرشار از تصویرهای شاعرانه و فرهنگ اندلسی است.',
    '۱۸۹۸ م.', '۱۹۳۶ م.', 'اسپانیا', 'Federico García Lorca', 'https://fa.wikipedia.org/wiki/فدریکو_گارسیا_لورکا'
  ),
  (
    'اریک امانوئل اشمیت', normalize_farsi_text('اریک امانوئل اشمیت'), 'playwright',
    'نمایشنامه‌نویس و رمان‌نویس فرانسوی-بلژیکی که آثار فلسفی و انسانی او از پرترجمه‌ترین و پرمخاطب‌ترین نمایشنامه‌های معاصر در ایران و جهان هستند.',
    '۱۹۶۰ م.', NULL, 'فرانسه / بلژیک', 'Éric-Emmanuel Schmitt', 'https://fa.wikipedia.org/wiki/اریک_امانوئل_اشمیت'
  ),
  (
    'یاسمینا رضا', normalize_farsi_text('یاسمینا رضا'), 'playwright',
    'نمایشنامه‌نویس و نویسندهٔ فرانسوی که با کمدی‌های هوشمندانه و تیزبینانه دربارهٔ روابط انسانی و طبقهٔ متوسط در سراسر جهان به شهرت رسیده است.',
    '۱۹۵۹ م.', NULL, 'فرانسه', 'Yasmina Reza', 'https://fa.wikipedia.org/wiki/یاسمینا_رضا'
  )
ON CONFLICT (person_name_norm, role) DO NOTHING;
