-- Auto-generated non-destructive Wikidata/Wikipedia person_profiles enrichment.
-- Strictly inserts new profiles or fills only NULL/blank fields on existing rows.
BEGIN;

-- رضا شیرمرز (translator | Q98425221)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('رضا شیرمرز', public.normalize_farsi_text('رضا شیرمرز'), 'translator', NULL, '۱۳۵۳', NULL, 'ایران', 'Reza Shirmarz', 'https://en.wikipedia.org/wiki/Reza_Shirmarz', 'http://www.rezashirmarz.com')
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- علاءالدین پازارگادی (translator | Q5952652)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('علاءالدین پازارگادی', public.normalize_farsi_text('علاءالدین پازارگادی'), 'translator', 'علاءالدین پازارگادی نویسنده و مترجم ایرانی بود. وی دارای مدرک کارشناسی در رشتهٔ تاریخ، کارشناسی ارشد در رشته تعلیم و تربیت و دکترا در رشتهٔ علوم سیاسی و اقتصادی از دانشگاه آکسفورد انگلستان بود. او را بنیان‌گذار رشته «زبان و ادبیات انگلیسی» در ایران می‌دانند.', '۱۲۹۲', '۱۳۸۳', 'ایران', NULL, 'https://fa.wikipedia.org/wiki/%D8%B9%D9%84%D8%A7%D8%A1%D8%A7%D9%84%D8%AF%DB%8C%D9%86_%D9%BE%D8%A7%D8%B2%D8%A7%D8%B1%DA%AF%D8%A7%D8%AF%DB%8C', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- یون فوسه (playwright | Q443868)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('یون فوسه', public.normalize_farsi_text('یون فوسه'), 'playwright', 'یون فوسه نمایشنامه‌نویس و داستان‌نویس و شاعر اهل نروژ و برنده جایزه نوبل ادبیات در سال ۲۰۲۳ است. فوسه از مهم‌ترین نویسندگان نروژ و همچنین از مطرح‌ترین نمایشنامه‌نویسان جهان به‌شمار می‌رود. آثارش ادامه‌دهنده سنت نمایشی است که توسط هنریک ایبسن در قرن نوزدهم در نروژ ایجاد شد.', '1959', NULL, 'نروژ', 'Jon Fosse', 'https://fa.wikipedia.org/wiki/%DB%8C%D9%88%D9%86_%D9%81%D9%88%D8%B3%D9%87', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- آبتین گلکار (translator | Q25424375)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('آبتین گلکار', public.normalize_farsi_text('آبتین گلکار'), 'translator', 'آبتین گلکار مترجم ایرانی، پژوهشگر زبان و ادبیات روسی و استادیار دانشگاه تربیت مدرس است. او آثاری از نیکلای گوگول، نیکلای اردمان، آلکساندر هرتسن و آنا آخماتووا را ترجمه کرده است.', NULL, NULL, 'ایران', 'Abtin Golkar', 'https://fa.wikipedia.org/wiki/%D8%A2%D8%A8%D8%AA%DB%8C%D9%86_%DA%AF%D9%84%DA%A9%D8%A7%D8%B1', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- یوجین اونیل (playwright | Q93157)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('یوجین اونیل', public.normalize_farsi_text('یوجین اونیل'), 'playwright', 'یوجین گِلَدِستون اونیل نمایشنامه نویس برجستهٔ آمریکایی بود که نمایشنامه های او اغلب عناوینی شاعرانه داشتند و از نخستین نمایشنامه هایی بودند که روش های نمایشی رئالیسم را به ایالات متحده وارد کردند، روش هایی که پیش‌تر با نام نویسندگانی چون چخوف، ایبسن و استریندبرگ پیوند خورده بود.', '1888', '1953', 'ایالات متحده آمریکا', 'Eugene O''Neill', 'https://fa.wikipedia.org/wiki/%DB%8C%D9%88%D8%AC%DB%8C%D9%86_%D8%A7%D9%88%D9%86%DB%8C%D9%84', 'http://www.eoneill.com')
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- حسن ملکی (translator | Q21034235)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('حسن ملکی', public.normalize_farsi_text('حسن ملکی'), 'translator', 'حسن (منصور) ملکی (۱۳۲۱–۱۳۹۴) روزنامه‌نگار، شاعر، منتقد و مدرس ادبیات ایرانی بود. وی مدتی نیز مدیریت روابط عمومی موزه هنرهای معاصر تهران را بر عهده داشت. حسن (منصور) ملکی در سال ۱۳۲۱ در تجریش تهران متولد شد. وی ابتدا در دبیرستان‌های تهران به عنوان دبیر ادبیات فارسی مشغول به کار شد.', '۱۳۲۱', '۱۳۹۴', 'ایران', 'Hassan Maleki', 'https://fa.wikipedia.org/wiki/%D8%AD%D8%B3%D9%86_%D9%85%D9%84%DA%A9%DB%8C', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- اوریپید (playwright | Q48305)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('اوریپید', public.normalize_farsi_text('اوریپید'), 'playwright', 'اوریپید یا اوریپیدس از شاعران و نمایش‌نامه‌نویسان یونان باستان است. او با سوفوکلس و آیسخولوس مثلث نمایش‌نامه‌نویسان یونان باستان را تشکیل می‌دهند.', '۴۸۰ ق.م.', '۴۰۶ ق.م.', 'آتن باستان', 'Euripides', 'https://fa.wikipedia.org/wiki/%D8%A7%D9%88%D8%B1%DB%8C%D9%BE%DB%8C%D8%AF', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- بهزاد قادری (translator | Q5955896)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('بهزاد قادری', public.normalize_farsi_text('بهزاد قادری'), 'translator', 'بهزاد قادری سُهی ، نویسنده، مترجم، محقق و ناقد ایرانی و استاد بازنشسته گروه زبان و ادبیات انگلیسی دانشکده زبان‌ها و ادبیات خارجی دانشگاه تهران است.', NULL, NULL, 'ایران', 'Behzad Ghaderi', 'https://fa.wikipedia.org/wiki/%D8%A8%D9%87%D8%B2%D8%A7%D8%AF_%D9%82%D8%A7%D8%AF%D8%B1%DB%8C', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- دیوید ممت (playwright | Q269927)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('دیوید ممت', public.normalize_farsi_text('دیوید ممت'), 'playwright', 'دیوید آلن مَمِت نمایشنامه‌نویس، فیلم‌نامه‌نویس و کارگردان آمریکایی است. ممت به معبد خدایان نمایش‌نامه‌نویس این قرن تعلق دارد؛ هیچ نمایشنامه‌نویس آمریکایی دیگری، جز «تنسی ویلیامز»، با این وسعت به جلو نرفته‌است.', '1947', NULL, 'ایالات متحده آمریکا', 'David Mamet', 'https://fa.wikipedia.org/wiki/%D8%AF%DB%8C%D9%88%DB%8C%D8%AF_%D9%85%D9%85%D8%AA', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- حمید امجد (playwright | Q5962104)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('حمید امجد', public.normalize_farsi_text('حمید امجد'), 'playwright', 'حمید امجد نویسنده، کارگردان تئاتر و سینما، داستان‌نویس، مدرّس، مترجم و پژوهشگر و بازیگرِ ایرانی است.', '۱۳۴۷', NULL, 'ایران', 'Hamid Amjad', 'https://fa.wikipedia.org/wiki/%D8%AD%D9%85%DB%8C%D8%AF_%D8%A7%D9%85%D8%AC%D8%AF', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- محمود استادمحمد (playwright | Q5941691)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('محمود استادمحمد', public.normalize_farsi_text('محمود استادمحمد'), 'playwright', 'محمود استادمحمّد نمایشنامه‌نویس و کارگردان و بازیگر تئاتر ایرانی بود.', '۱۳۲۹', '۱۳۹۲', 'ایران', 'Mahmood Ostad Mohammad', 'https://fa.wikipedia.org/wiki/%D9%85%D8%AD%D9%85%D9%88%D8%AF_%D8%A7%D8%B3%D8%AA%D8%A7%D8%AF%D9%85%D8%AD%D9%85%D8%AF', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- سام شپرد (playwright | Q294583)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('سام شپرد', public.normalize_farsi_text('سام شپرد'), 'playwright', 'ساموئل «سم» شپرد راجرز چهارم نمایش‌نامه‌نویس، کارگردان و بازیگر آمریکایی بود. شپرد در طول زندگی حرفه‌ای اش بیش از ۴۰ نمایش‌نامه نوشت.', '1943', '2017', 'ایالات متحده آمریکا', 'Sam Shepard', 'https://fa.wikipedia.org/wiki/%D8%B3%D9%85_%D8%B4%D9%BE%D8%B1%D8%AF', 'http://www.samshepardarchive.com')
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- علی‌اکبر علیزاد (translator | Q4700402)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('علی‌اکبر علیزاد', public.normalize_farsi_text('علی‌اکبر علیزاد'), 'translator', NULL, '1973', NULL, NULL, 'Akbar Alizad', 'https://en.wikipedia.org/wiki/Akbar_Alizad', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- ماتئی ویسنی‌یک (playwright | Q2609058)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('ماتئی ویسنی‌یک', public.normalize_farsi_text('ماتئی ویسنی‌یک'), 'playwright', 'ماتئی ویسنی‌یک یا ماتِی ویشنیِک نمایشنامه‌نویس، شاعر و روزنامه‌نگار فرانسوی رومانیایی تبار است. یکی از معروف‌ترین آثار او، نمایشنامه‌ای با نام بلند «داستان خرس‌های پاندا به روایت یک ساکسیفونیست که دوست دختری در فرانکفورت دارد» (۱۹۹۶) است که به زبان‌های مختلف دنیا ترجمه و اجرا شده است.', '1956', NULL, 'فرانسه، رومانی', 'Matei Vișniec', 'https://fa.wikipedia.org/wiki/%D9%85%D8%A7%D8%AA%D8%A6%DB%8C_%D9%88%DB%8C%D8%B3%D9%86%DB%8C%E2%80%8C%DB%8C%DA%A9', 'https://www.visniec.com')
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- محمد رحمانیان (playwright | Q5959376)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('محمد رحمانیان', public.normalize_farsi_text('محمد رحمانیان'), 'playwright', 'محمّد رحمانیان نمایشنامه‌نویس، کارگردان نمایش و مدرس تئاتر ایرانی است. رحمانیان، نمایش‌های مختلفی را به روی صحنه برده است. از آثار او می‌توان به نمایش‌های مصاحبه، پل، فنز و آرش ساد اشاره کرد.', '۱۳۴۱', NULL, 'ایران', 'Mohammad Rahmanian', 'https://fa.wikipedia.org/wiki/%D9%85%D8%AD%D9%85%D8%AF_%D8%B1%D8%AD%D9%85%D8%A7%D9%86%DB%8C%D8%A7%D9%86', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- غلامرضا شهبازی (translator | Q5862239)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('غلامرضا شهبازی', public.normalize_farsi_text('غلامرضا شهبازی'), 'translator', 'غلامرضا شهبازی پژوهشگر، مترجم و بازیگر تئاتر و تلویزیون ایرانی است.', '۱۳۵۲', NULL, 'ایران', 'Gholam-Reza Shahbazi', 'https://fa.wikipedia.org/wiki/%D8%BA%D9%84%D8%A7%D9%85%D8%B1%D8%B6%D8%A7_%D8%B4%D9%87%D8%A8%D8%A7%D8%B2%DB%8C', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- حمید سمندریان (translator | Q5644651)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('حمید سمندریان', public.normalize_farsi_text('حمید سمندریان'), 'translator', 'حمید سَمَندَریان کارگردان و مترجم ایرانی بود. سمندریان از سرآمدان نسلی از کارگردانان نامدار نمایش چون عبّاس جوانمرد، علی نصیریان، بهرام بیضایی، رکن‌الدّین خسروی، آربی اوانسیان به‌شمار می‌رفت که تئاتر را در ایران دههٔ ۱۳۴۰ و ۱۳۵۰ به پایگاه جدی‌تری رسانیدند.', '۱۳۱۰', '۱۳۹۱', 'ایران', 'Hamid Samandarian', 'https://fa.wikipedia.org/wiki/%D8%AD%D9%85%DB%8C%D8%AF_%D8%B3%D9%85%D9%86%D8%AF%D8%B1%DB%8C%D8%A7%D9%86', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- نوئل کاورد (playwright | Q298388)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('نوئل کاورد', public.normalize_farsi_text('نوئل کاورد'), 'playwright', 'نوئل پیرس کَوارد نمایش‌نامه‌نویس، آهنگساز، کارگردان، بازیگر و خوانندهٔ اهل انگلستان بود.', '1899', '1973', 'بریتانیا', 'Noël Coward', 'https://fa.wikipedia.org/wiki/%D9%86%D9%88%D8%A6%D9%84_%DA%A9%D9%88%D8%A7%D8%B1%D8%AF', 'http://www.noelcoward.com/')
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- محمود حسینی‌زاد (translator | Q5953882)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('محمود حسینی‌زاد', public.normalize_farsi_text('محمود حسینی‌زاد'), 'translator', 'محمود حسینی‌زاد نمایش‌نامه‌نویس، مترجم آثار آلمانی، داستان‌نویس، و منتقد ادبی ایرانی است.', '۱۳۲۵', NULL, 'ایران', 'Mahmoud Hosseini Zad', 'https://fa.wikipedia.org/wiki/%D9%85%D8%AD%D9%85%D9%88%D8%AF_%D8%AD%D8%B3%DB%8C%D9%86%DB%8C%E2%80%8C%D8%B2%D8%A7%D8%AF', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- تینوش نظم‌جو (translator | Q56370483)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('تینوش نظم‌جو', public.normalize_farsi_text('تینوش نظم‌جو'), 'translator', 'تینوش نظم‌جو کارگردان و نویسنده تئاتر و سینما، مترجم، بازیگر و ناشر ایرانی-فرانسوی است. او با تأسیس و مدیریت نشر ناکجا در پاریس از پیشگامان نشر الکترونیک فارسی‌زبان است.', NULL, NULL, NULL, 'Tinoush Nazmjou', 'https://fa.wikipedia.org/wiki/%D8%AA%DB%8C%D9%86%D9%88%D8%B4_%D9%86%D8%B8%D9%85%E2%80%8C%D8%AC%D9%88', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- آریستوفان (playwright | Q43353)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('آریستوفان', public.normalize_farsi_text('آریستوفان'), 'playwright', 'آریستوفان، نمایشنامه نویس یونان باستان، در سال ۴۴۸ پیش از میلاد به دنیا آمد. پدر وی فیلیپوس نام داشت و در آئیگینا می‌زیسته است. تولد و دوران جوانی او مصادف با اوج قدرت پریکلس پایه‌گذار دموکراسی آتن بود.', '۴۴۸ ق.م.', '۳۸۶ ق.م.', 'آتن باستان', 'Aristophanes', 'https://fa.wikipedia.org/wiki/%D8%A2%D8%B1%DB%8C%D8%B3%D8%AA%D9%88%D9%81%D8%A7%D9%86', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- حمید امجد (translator | Q5962104)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('حمید امجد', public.normalize_farsi_text('حمید امجد'), 'translator', 'حمید امجد نویسنده، کارگردان تئاتر و سینما، داستان‌نویس، مدرّس، مترجم و پژوهشگر و بازیگرِ ایرانی است.', '۱۳۴۷', NULL, 'ایران', 'Hamid Amjad', 'https://fa.wikipedia.org/wiki/%D8%AD%D9%85%DB%8C%D8%AF_%D8%A7%D9%85%D8%AC%D8%AF', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- جورج برنارد شاو (playwright | Q19185)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('جورج برنارد شاو', public.normalize_farsi_text('جورج برنارد شاو'), 'playwright', 'جرج برنارد شاو ، که به اصرار خود با نام برنارد شاو شناخته می‌شود، نمایشنامه‌نویس، منتقد ادبی، اهل جدل و کنشگر سیاسی اهل ایرلند بود. او ۶۰ نمایشنامه از خود به جای گذاشت که از برجسته‌ترین آن‌ها می‌توان به مردی و ابرمرد (۱۹۰۲)، پیگمالیون (۱۹۱۳) و ژاندارک (۱۹۲۳) اشاره کرد.', '1856', '1950', 'بریتانیا، ایرلند', 'George Bernard Shaw', 'https://fa.wikipedia.org/wiki/%D8%AC%D8%B1%D8%AC_%D8%A8%D8%B1%D9%86%D8%A7%D8%B1%D8%AF_%D8%B4%D8%A7%D9%88', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- چیستا یثربی (playwright | Q34401890)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('چیستا یثربی', public.normalize_farsi_text('چیستا یثربی'), 'playwright', 'چیستا یثربی فیلمنامه‌نویس، نمایش‌نامه‌نویس، کارگردان تئاتر، منتقد، مترجم، شاعر، ناشر و نویسنده ایرانی است.', '۱۳۴۷', NULL, 'ایران', 'Chista Yasrebi', 'https://fa.wikipedia.org/wiki/%DA%86%DB%8C%D8%B3%D8%AA%D8%A7_%DB%8C%D8%AB%D8%B1%D8%A8%DB%8C', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- تام استاپارد (playwright | Q294773)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('تام استاپارد', public.normalize_farsi_text('تام استاپارد'), 'playwright', 'تام استاپارد نمایش‌نامه‌نویس و فیلم‌نامه‌نویس اهل بریتانیا بود.', '1937', '2025', 'چکسلواکی، بریتانیا', 'Tom Stoppard', 'https://fa.wikipedia.org/wiki/%D8%AA%D8%A7%D9%85_%D8%A7%D8%B3%D8%AA%D8%A7%D9%BE%D8%A7%D8%B1%D8%AF', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- جواد ذوالفقاری (translator | Q134484748)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('جواد ذوالفقاری', public.normalize_farsi_text('جواد ذوالفقاری'), 'translator', 'جواد ذوالفقاری مترجم، نمایشنامه‌نویس، کارگردان تئاتر و تئاتر عروسکی و مدرس دانشگاه بود.', '۱۳۳۱', '۱۳۹۰', 'ایران', 'Javad Zolfaghari', 'https://fa.wikipedia.org/wiki/%D8%AC%D9%88%D8%A7%D8%AF_%D8%B0%D9%88%D8%A7%D9%84%D9%81%D9%82%D8%A7%D8%B1%DB%8C', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- محمد سعیدی (translator | Q135319895)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('محمد سعیدی', public.normalize_farsi_text('محمد سعیدی'), 'translator', NULL, NULL, NULL, 'ایران', NULL, NULL, NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- مارتین مک‌دونا (playwright | Q372394)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('مارتین مک‌دونا', public.normalize_farsi_text('مارتین مک‌دونا'), 'playwright', 'مارتین فارانان مک‌دونا نمایشنامه‌نویس و فیلم‌ساز بریتانیایی-ایرلندی است. او بابت به‌کار بردن کمدی سیاه ابسوردیست خود که اغلب زیبایی‌شناسی تئاتر مدرن را به چالش می‌کشد، شناخته شده‌است. او جوایز متعددی از جمله یک جایزه اسکار، شش جایزه بفتا، چهار جایزه گلدن گلوب، سه جایزه اولیویه و نامزدی پنج جایزه تونی دریافت کرده‌است.', '1970', NULL, 'ایرلند، بریتانیا', 'Martin McDonagh', 'https://fa.wikipedia.org/wiki/%D9%85%D8%A7%D8%B1%D8%AA%DB%8C%D9%86_%D9%85%DA%A9%E2%80%8C%D8%AF%D9%88%D9%86%D8%A7', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- نیل سایمون (playwright | Q315808)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('نیل سایمون', public.normalize_farsi_text('نیل سایمون'), 'playwright', 'نیل ماروین سایمون نمایشنامه‌نویس و فیلم‌نامه‌نویس آمریکایی بود. او یکی از سرشناس‌ترین نمایشنامه‌نویسان جهان و نیز تاریخ برادوی بود. با وجود شهرت سایمون به‌عنوان کمدی‌نویس، در برخی از نمایشنامه‌هایش، به‌ویژه «سه‌گانه اوژن» و «پسران آفتاب» به تجارب آمریکاییان یهودی‌تبار در قرن بیستم نیز پرداخته‌است.', '1927', '2018', 'ایالات متحده آمریکا', 'Neil Simon', 'https://fa.wikipedia.org/wiki/%D9%86%DB%8C%D9%84_%D8%B3%D8%A7%DB%8C%D9%85%D9%88%D9%86', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- فریدریش دورنمات (playwright | Q23481)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('فریدریش دورنمات', public.normalize_farsi_text('فریدریش دورنمات'), 'playwright', 'فریدریش دورنمات نمایشنامه‌نویس و رمان‌نویس برجسته سوئیسی در پنجم ژانویه ۱۹۲۱ در یکی از روستاهای اطراف شهر برن در کشور سوئیس متولد شد. پدر دورنمات کشیشی معتقد و متدین و پدربزرگش شاعری بذله‌گو و سرشناس بود که به خاطر شعرهای انتقادآمیز سیاسی که می‌سرود به او لقب شاعر سیاسی پرخاشجو داده بودند.', '1921', '1990', 'سوئیس', 'Friedrich Dürrenmatt', 'https://fa.wikipedia.org/wiki/%D9%81%D8%B1%DB%8C%D8%AF%D8%B1%DB%8C%D8%B4_%D8%AF%D9%88%D8%B1%D9%86%D9%85%D8%A7%D8%AA', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- تورنتون وایلدر (playwright | Q155087)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('تورنتون وایلدر', public.normalize_farsi_text('تورنتون وایلدر'), 'playwright', 'تورنتون وایلدر ‏(۱۸۹۷–۱۹۷۵) داستان‌سرا و نمایشنامه‌نویس برجستهٔ آمریکایی بود.', '1897', '1975', 'ایالات متحده آمریکا', 'Thornton Wilder', 'https://fa.wikipedia.org/wiki/%D8%AA%D9%88%D8%B1%D9%86%D8%AA%D9%88%D9%86_%D9%88%D8%A7%DB%8C%D9%84%D8%AF%D8%B1', 'http://www.thorntonwilder.com/')
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- بهمن فرسی (playwright | Q5956721)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('بهمن فرسی', public.normalize_farsi_text('بهمن فرسی'), 'playwright', 'بهمن فُرسی نویسنده، نمایش‌نامه‌نویس، ترانه‌سرا، شاعر و بازیگر ایرانی است.', '۱۳۱۳', NULL, 'ایران', 'Bahman Forsi', 'https://fa.wikipedia.org/wiki/%D8%A8%D9%87%D9%85%D9%86_%D9%81%D8%B1%D8%B3%DB%8C', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- دیوید آیوز (playwright | Q2893202)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('دیوید آیوز', public.normalize_farsi_text('دیوید آیوز'), 'playwright', NULL, '1950', NULL, 'ایالات متحده آمریکا', 'David Ives', 'https://en.wikipedia.org/wiki/David_Ives', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- رضا کرم‌رضایی (translator | Q5959337)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('رضا کرم‌رضایی', public.normalize_farsi_text('رضا کرم‌رضایی'), 'translator', 'رضا کرم‌رضایی بازیگر، نمایشنامه‌نویس و کارگردان و مترجم ایرانی بود.', '۱۳۱۶', '۱۳۸۹', 'ایران', 'Reza Karam-Rezai', 'https://fa.wikipedia.org/wiki/%D8%B1%D8%B6%D8%A7_%DA%A9%D8%B1%D9%85%E2%80%8C%D8%B1%D8%B6%D8%A7%DB%8C%DB%8C', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- پری صابری (translator | Q7136993)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('پری صابری', public.normalize_farsi_text('پری صابری'), 'translator', 'پری صابری کارگردان تئاتر، نمایش‌نامه‌نویس و نویسنده رمان ایرانی بود. وی گروه تئاتر پازارگاد را ایجاد کرد و تالار مولوی را در تهران تأسیس نمود.', '۱۳۱۱', '۱۴۰۳', 'ایران پهلوی، ایران', 'Pari Saberi', 'https://fa.wikipedia.org/wiki/%D9%BE%D8%B1%DB%8C_%D8%B5%D8%A7%D8%A8%D8%B1%DB%8C', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- هوشنگ حسامی (translator | Q17992055)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('هوشنگ حسامی', public.normalize_farsi_text('هوشنگ حسامی'), 'translator', 'هوشنگ حسامی روزنامه‌نگار، کارگردان و منتقد سینما، تئاتر و مترجم متن‌های نمایشی اهل ایران بود.', '۱۳۱۷', '۱۳۷۹', 'ایران', 'Houshang Hessami', 'https://fa.wikipedia.org/wiki/%D9%87%D9%88%D8%B4%D9%86%DA%AF_%D8%AD%D8%B3%D8%A7%D9%85%DB%8C', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- لوئیجی پیراندلو (playwright | Q1403)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('لوئیجی پیراندلو', public.normalize_farsi_text('لوئیجی پیراندلو'), 'playwright', 'لوئیجی پیراندلو ؛ نمایشنامه‌نویس و رمان‌نویس ایتالیایی بود که در سال ۱۹۳۴ برندهٔ جایزه نوبل ادبیات شد. داستان‌های کوتاه او نیز شهرت زیادی دارد.', '1867', '1936', 'پادشاهی ایتالیا', 'Luigi Pirandello', 'https://fa.wikipedia.org/wiki/%D9%84%D9%88%D8%A6%DB%8C%D8%AC%DB%8C_%D9%BE%DB%8C%D8%B1%D8%A7%D9%86%D8%AF%D9%84%D9%88', 'https://pirandelloweb.com')
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- امیر دژاکام (playwright | Q28712864)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('امیر دژاکام', public.normalize_farsi_text('امیر دژاکام'), 'playwright', 'امیر دژاکام ، هنرپیشه، کارگردان و مدرس ایرانی است. وی مدرک کارشناسی ارشد خود را از دانشگاه تربیت مدرس، دریافت کرده است. وی با فیلم سینمایی هیس! دخترها فریاد نمی‌زنند در سال ۱۳۹۱ و آزاد به قید شرط حسین شهابی در سال ۱۳۹۵ در سی و چهارمین جشنواره فیلم فجر، شرکت کرده است.', '۱۳۴۱', NULL, 'ایران', 'Amir Dezhakam', 'https://fa.wikipedia.org/wiki/%D8%A7%D9%85%DB%8C%D8%B1_%D8%AF%DA%98%D8%A7%DA%A9%D8%A7%D9%85', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- عبدالحسین نوشین (translator | Q5954046)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('عبدالحسین نوشین', public.normalize_farsi_text('عبدالحسین نوشین'), 'translator', 'سید عبدالحسین نوشین نمایش‌نامه‌نویس، کارگردان تئاتر و شاهنامه‌پژوه ایرانی و از مصححان شاهنامه مشهور به مسکو بود.', '۱۲۸۵', '۱۳۵۰', 'ایران', 'ʻAbd al-Ḥusayn Nūshīn', 'https://fa.wikipedia.org/wiki/%D8%B9%D8%A8%D8%AF%D8%A7%D9%84%D8%AD%D8%B3%DB%8C%D9%86_%D9%86%D9%88%D8%B4%DB%8C%D9%86', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- عبدالله کوثری (translator | Q5961501)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('عبدالله کوثری', public.normalize_farsi_text('عبدالله کوثری'), 'translator', 'عبدالله کوثری شاعر، مترجم، ویراستار و داور چند دورهٔ جوایز ادبی هوشنگ گلشیری، ابوالحسن نجفی و کتاب سال ایران است. کوثری که از نسل سوم مترجمان معاصر ایران محسوب می‌شود، تاکنون چندین بار برندهٔ جایزهٔ کتاب سال ایران شده و نامش بدل به برند.', '۱۳۲۵', NULL, 'ایران', 'Abdollah Kowsari', 'https://fa.wikipedia.org/wiki/%D8%B9%D8%A8%D8%AF%D8%A7%D9%84%D9%84%D9%87_%DA%A9%D9%88%D8%AB%D8%B1%DB%8C', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- ابوالحسن تهامی (translator | Q5945345)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('ابوالحسن تهامی', public.normalize_farsi_text('ابوالحسن تهامی'), 'translator', 'ابوالحسن تهامی‌ صداپیشه، گویندهٔ حرفه‌ای آنونس، مدیر دوبلاژ پیشکسوت و مترجم ایرانی است. وی گویندگی آنونس بسیاری از فیلم‌های سینمایی پیش و پس از انقلاب، نقش‌گویی، مدیریت دوبلاژ و ترجمهٔ دوبلاژ بسیاری از آثار مطرح سینمایی را در کارنامه هنری خود ثبت کرده است.', '۱۳۱۷', NULL, 'ایران', 'Abolhassan Tahami Nejad', 'https://fa.wikipedia.org/wiki/%D8%A7%D8%A8%D9%88%D8%A7%D9%84%D8%AD%D8%B3%D9%86_%D8%AA%D9%87%D8%A7%D9%85%DB%8C', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- آلبر کامو (playwright | Q34670)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('آلبر کامو', public.normalize_farsi_text('آلبر کامو'), 'playwright', 'آلبر کامو نویسنده، فیلسوف و روزنامه‌نگار فرانسوی برنده جایزه نوبل ادبیات ۱۹۵۷ بود. او یکی از نویسندگان بزرگ در مکتب رئالیسم، خالق کتاب بیگانه و مقاله جریان‌ساز افسانهٔ سیزیف بود. او خالق مکتب فلسفی ابسوردیسم است. گرچه او هیچگاه خود را اگزیستانسیالیست ندانست اما ناخواسته آثار او تأثیر زیادی بر این مکتب گذاشت.', '1913', '1960', 'فرانسه', 'Albert Camus', 'https://fa.wikipedia.org/wiki/%D8%A2%D9%84%D8%A8%D8%B1_%DA%A9%D8%A7%D9%85%D9%88', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- ادوارد آلبی (playwright | Q219420)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('ادوارد آلبی', public.normalize_farsi_text('ادوارد آلبی'), 'playwright', 'ادوارد فرانکلین آلبی نمایشنامه نویس آمریکایی و برنده ۳ جایزه پولیتزر بود. او را که بیشتر به خاطر نگارش نمایشنامه های چه کسی از ویرجینیا وولف می‌ترسد؟، داستان باغ وحش و رویای آمریکایی می شناختند، وجدان بیدار آمریکا نامیده بودند.', '1928', '2016', 'ایالات متحده آمریکا', 'Edward Albee', 'https://fa.wikipedia.org/wiki/%D8%A7%D8%AF%D9%88%D8%A7%D8%B1%D8%AF_%D8%A2%D9%84%D8%A8%DB%8C', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- افشین هاشمی (playwright | Q6564971)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('افشین هاشمی', public.normalize_farsi_text('افشین هاشمی'), 'playwright', 'سید افشین هاشمی مرغزار کارگردان، فیلمنامه‌نویس، بازیگر سینما، تئاتر، تلویزیون و نوازنده ایرانی است.', '۱۳۵۴', NULL, 'ایران', 'Afshin Hashemi', 'https://fa.wikipedia.org/wiki/%D8%A7%D9%81%D8%B4%DB%8C%D9%86_%D9%87%D8%A7%D8%B4%D9%85%DB%8C', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- محمد یعقوبی (playwright | Q5948283)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('محمد یعقوبی', public.normalize_farsi_text('محمد یعقوبی'), 'playwright', 'محمّد یعقوبی نمایش‌نامه‌نویس و کارگردان نمایش ایرانی است.', '۱۳۴۶', NULL, 'ایران', 'Mohammad Yaghoubi', 'https://fa.wikipedia.org/wiki/%D9%85%D8%AD%D9%85%D8%AF_%DB%8C%D8%B9%D9%82%D9%88%D8%A8%DB%8C', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- سید علی نصر (playwright | Q5686041)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('سید علی نصر', public.normalize_farsi_text('سید علی نصر'), 'playwright', 'سیّد علی نصر ، نمایشنامه‌نویس، نویسنده، مترجم و دولتمرد و دیپلمات و از بنیان‌گذاران هنر نمایش در ایران است. او «پدر تئاتر ایران» نام گرفته و بنیان‌گذار نخستین هنرستان هنرپیشگی در ایران است.', '۱۲۷۰', '۱۳۴۰', 'ایران', 'Ali Nasr', 'https://fa.wikipedia.org/wiki/%D8%B3%DB%8C%D8%AF_%D8%B9%D9%84%DB%8C_%D9%86%D8%B5%D8%B1', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- رضا قیصریه (translator | Q5954029)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('رضا قیصریه', public.normalize_farsi_text('رضا قیصریه'), 'translator', 'رضا قیصریه مترجم و نویسنده ایرانی است.', NULL, NULL, 'ایران', 'Reza Gheysarieh', 'https://fa.wikipedia.org/wiki/%D8%B1%D8%B6%D8%A7_%D9%82%DB%8C%D8%B5%D8%B1%DB%8C%D9%87', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- داریو فو (playwright | Q765)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('داریو فو', public.normalize_farsi_text('داریو فو'), 'playwright', 'داریو فو ؛ از تأثیرگذارترین نویسندگان معاصر ایتالیا بود که علاوه بر نویسندگی، به کارگردانی تئاتر، طراحی صحنه و لباس، بازیگری و آهنگسازی، سرایش ترانه، نقاشی و فعالیت سیاسی چپ نیز می‌پرداخت. او برنده جایزه نوبل ادبیات در سال ۱۹۹۷ بود. وی اغلب، طراح صحنه، لباس، آهنگساز و بازیگر نمایش‌های خودش بود.', '1926', '2016', 'پادشاهی ایتالیا، ایتالیا', 'Dario Fo', 'https://fa.wikipedia.org/wiki/%D8%AF%D8%A7%D8%B1%DB%8C%D9%88_%D9%81%D9%88', 'http://www.dariofo.it/')
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- ترنس راتیگان (playwright | Q544627)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('ترنس راتیگان', public.normalize_farsi_text('ترنس راتیگان'), 'playwright', 'ترنس رتیگان یک نمایش‌نامه‌نویس اهل بریتانیا بود.', '1911', '1977', 'بریتانیا', 'Terence Rattigan', 'https://fa.wikipedia.org/wiki/%D8%AA%D8%B1%D9%86%D8%B3_%D8%B1%D8%AA%DB%8C%DA%AF%D8%A7%D9%86', 'https://www.terencerattigan.com/')
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- میخائیل بولگاکف (playwright | Q835)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('میخائیل بولگاکف', public.normalize_farsi_text('میخائیل بولگاکف'), 'playwright', 'میخائیل آفاناسیویچ بولگاکُف نویسنده، پزشک و نمایشنامه‌نویس مشهور روسی در نیمهٔ اول قرن بیستم بود. مشهورترین اثر او مرشد و مارگاریتا، از شاهکارهای ادبی قرن بیستم است.', '1891', '1940', 'امپراتوری روسیه، جمهوری سوسیالیستی فدراتیو روسیه شوروی، اتحاد جماهیر شوروی', 'Mikhail Bulgakov', 'https://fa.wikipedia.org/wiki/%D9%85%DB%8C%D8%AE%D8%A7%D8%A6%DB%8C%D9%84_%D8%A8%D9%88%D9%84%DA%AF%D8%A7%DA%A9%D9%81', 'http://bulgakov.ru/')
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- قطب‌الدین صادقی (playwright | Q4121921)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('قطب‌الدین صادقی', public.normalize_farsi_text('قطب‌الدین صادقی'), 'playwright', 'قطب‌الدین صادقی فیلم‌نامه‌نویس، نمایشنامه‌نویس، مترجم، کارگردان تئاتر، بازیگر سینما و تلویزیون است.', '۱۳۳۱', NULL, 'ایران', 'Qotbeddin Sadeqi', 'https://fa.wikipedia.org/wiki/%D9%82%D8%B7%D8%A8%E2%80%8C%D8%A7%D9%84%D8%AF%DB%8C%D9%86_%D8%B5%D8%A7%D8%AF%D9%82%DB%8C', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- موریس مترلینک (playwright | Q49747)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('موریس مترلینک', public.normalize_farsi_text('موریس مترلینک'), 'playwright', 'موریس پُلیدور ماری برنار مترلینک ، نویسنده، شاعر و فیلسوف بلژیکی بود. مترلینک در سال ۱۹۱۱ برندهٔ جایزهٔ نوبل در ادبیات شد. تم اصلی نوشته‌های مترلینک مفهوم مرگ و زندگی است و آثار او نقش مهمی در جنبش نمادگرائی (symbolism) در ادبیات دارد.', '1862', '1949', 'بلژیک', 'Maurice Maeterlinck', 'https://fa.wikipedia.org/wiki/%D9%85%D9%88%D8%B1%DB%8C%D8%B3_%D9%85%D8%AA%D8%B1%D9%84%DB%8C%D9%86%DA%A9', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- برایان فریل (playwright | Q283227)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('برایان فریل', public.normalize_farsi_text('برایان فریل'), 'playwright', 'برایان فریل نمایشنامه‌نویس و نویسنده داستان کوتاه ایرلندی بود. او که از مهم‌ترین نمایشنامه‌نویسان انگلیسی‌زبان نسل خود محسوب می‌شود، به نام چخوف ایرلند هم شناخته می‌شد.', '1929', '2015', 'ایرلند', 'Brian Friel', 'https://fa.wikipedia.org/wiki/%D8%A8%D8%B1%D8%A7%DB%8C%D8%A7%D9%86_%D9%81%D8%B1%DB%8C%D9%84', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- میرزا فتحعلی آخوندزاده (playwright | Q315158)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('میرزا فتحعلی آخوندزاده', public.normalize_farsi_text('میرزا فتحعلی آخوندزاده'), 'playwright', 'میرزا فتحعلی آخوندزاده نمایش‌نامه‌نویس و آزادی‌خواه ایرانی بود. او را بنیان‌گذار ادبیات نو در ایران، نخستین نمایشنامه‌نویس ایرانی، پیشرو فن نمایش‌نویسی اروپایی در آسیا و از پیشگامان جنبش ترقی‌خواهی و ملی‌گرایی ایرانی می‌دانند. او یکی از اولین و صریح‌ترین خداناباوران در جهان است.', '1812', '1878', 'خانات شکی، امپراتوری روسیه', 'Mirza Fatali Akhundov', 'https://fa.wikipedia.org/wiki/%D9%85%DB%8C%D8%B1%D8%B2%D8%A7_%D9%81%D8%AA%D8%AD%D8%B9%D9%84%DB%8C_%D8%A2%D8%AE%D9%88%D9%86%D8%AF%D8%B2%D8%A7%D8%AF%D9%87', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- امیررضا کوهستانی (playwright | Q20895137)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('امیررضا کوهستانی', public.normalize_farsi_text('امیررضا کوهستانی'), 'playwright', 'امیررضا کوهستانی نویسنده و کارگردان تئاتر ایرانی است. او با اجرای بیش از ۲۰۰ تئاتر در خارج از ایران، از جمله موفق‌ترین کارگردانان تئاتر ایران به‌شمار می‌رود.', '۱۳۵۷', NULL, 'ایران', 'Amir Reza Koohestani', 'https://fa.wikipedia.org/wiki/%D8%A7%D9%85%DB%8C%D8%B1%D8%B1%D8%B6%D8%A7_%DA%A9%D9%88%D9%87%D8%B3%D8%AA%D8%A7%D9%86%DB%8C', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- یوکیو میشیما (playwright | Q134456)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('یوکیو میشیما', public.normalize_farsi_text('یوکیو میشیما'), 'playwright', 'یوکیو میشیما نام ادبیِ کیمیتاکه هیرائوکا نویسنده، شاعر، نمایشنامه‌نویس، بازیگر و کارگردان نامدار ژاپنی بود که سه بار کاندیدای جایزه نوبل ادبیات شد و یکی از بزرگ‌ترین نویسندگان سده بیستم ژاپن به‌شمار می‌رود.', '1925', '1970', 'ژاپن', 'Yukio Mishima', 'https://fa.wikipedia.org/wiki/%D9%85%DB%8C%D8%B4%DB%8C%D9%85%D8%A7_%DB%8C%D9%88%DA%A9%DB%8C%D9%88', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- آیرا لوین (playwright | Q317631)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('آیرا لوین', public.normalize_farsi_text('آیرا لوین'), 'playwright', 'آیرا لِوین با نام کامل آیرا ماروین لوین رمان‌نویس، نمایش‌نامه‌نویس و ترانه‌پرداز اهل ایالات متحده آمریکا بود. اولین رمان وی بوسه‌ای پیش از مرگ با موفقیت روبرو شد و در سال ۱۹۵۴ برنده جایزه ادگار بهترین رمان نخست شد. از این رمان دو فیلم در سال‌های ۱۹۵۶ و ۱۹۹۱ ساخته شد.', '1929', '2007', 'ایالات متحده آمریکا', 'Ira Levin', 'https://fa.wikipedia.org/wiki/%D8%A2%DB%8C%D8%B1%D8%A7_%D9%84%D9%88%DB%8C%D9%86', 'http://www.iralevin.org')
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- وودی آلن (playwright | Q25089)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('وودی آلن', public.normalize_farsi_text('وودی آلن'), 'playwright', 'وودی آلن فیلم‌ساز، نویسنده و بازیگر آمریکایی است. او دارای بیشترین نامزدی جایزه اسکار در رشتهٔ بهترین فیلم‌نامه غیراقتباسی (۱۶) است؛ آلن چهار جایزه اسکار، یکی برای بهترین کارگردانی و سه جایزه برای بهترین فیلمنامه غیراقتباسی دریافت کرده است. او همچنین ۹ جایزه از آکادمی فیلم بریتانیا دریافت کرده است.', '1935', NULL, 'ایالات متحده آمریکا', 'Woody Allen', 'https://fa.wikipedia.org/wiki/%D9%88%D9%88%D8%AF%DB%8C_%D8%A2%D9%84%D9%86', 'http://www.WoodyAllen.com/')
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- ناتالیا گینزبورگ (playwright | Q275985)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('ناتالیا گینزبورگ', public.normalize_farsi_text('ناتالیا گینزبورگ'), 'playwright', 'ناتالیا گینزبورگ نویسندهٔ مشهور ایتالیایی بود که در آثارش به روابط خانوادگی، سیاست و فلسفه می‌پردازد. بسیاری از آثار گینزبورگ به فارسی ترجمه شده‌است.', '1916', '1991', 'ایتالیا، پادشاهی ایتالیا', 'Natalia Ginzburg', 'https://fa.wikipedia.org/wiki/%D9%86%D8%A7%D8%AA%D8%A7%D9%84%DB%8C%D8%A7_%DA%AF%DB%8C%D9%86%D8%B2%D8%A8%D9%88%D8%B1%DA%AF', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- کارلو گولدونی (playwright | Q165534)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('کارلو گولدونی', public.normalize_farsi_text('کارلو گولدونی'), 'playwright', 'کارلو گولدونی (۱۷۰۷–۱۷۹۳) نمایشنامه‌نویس مشهور ایتالیایی است که امروزه منتقدان هنری او را یکی از بزرگ‌ترین نمایشنامه‌نویسان اروپا به شمار می‌آورند. تعدادی از آثار او در زمره بهترین و محبوب‌ترین کمدی‌های جهان قرار دارد که مشهورترین‌شان کمدی «نوکر دو ارباب» است.', '1707', '1794', 'جمهوری ونیز، فرانسه', 'Carlo Goldoni', 'https://fa.wikipedia.org/wiki/%DA%A9%D8%A7%D8%B1%D9%84%D9%88_%DA%AF%D9%88%D9%84%D8%AF%D9%88%D9%86%DB%8C', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- الکساندر پوشکین (playwright | Q7200)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('الکساندر پوشکین', public.normalize_farsi_text('الکساندر پوشکین'), 'playwright', 'الکساندر سِرگِیویچ پوشکین شاعر و نویسندهٔ روسی سبک رومانتیسیسم است. پوشکین بنیان‌گذار ادبیات روسی مدرن به حساب می‌آید و برخی او را بزرگ‌ترین شاعر زبان روسی می‌دانند.', '1799', '1837', 'امپراتوری روسیه', 'Alexander Pushkin', 'https://fa.wikipedia.org/wiki/%D8%A7%D9%84%DA%A9%D8%B3%D8%A7%D9%86%D8%AF%D8%B1_%D9%BE%D9%88%D8%B4%DA%A9%DB%8C%D9%86', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- حسین کیانی (playwright | Q5927807)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('حسین کیانی', public.normalize_farsi_text('حسین کیانی'), 'playwright', 'حسین کیانی پژوهشگر، مدرس، نویسنده و کارگردان تئاتر است. او صاحب سبک است و نمایش‌هایش به داشتن «هویت ایرانی» معروف هستند. او همسر رؤیا میرعلمی است. آثار وی معمولاً فضای سنتی، مذهبی، تاریخی و شرایط اجتماعی ایران را روایت می‌کند.', '۱۳۵۴', NULL, 'ایران', 'Hossein Kiani', 'https://fa.wikipedia.org/wiki/%D8%AD%D8%B3%DB%8C%D9%86_%DA%A9%DB%8C%D8%A7%D9%86%DB%8C', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- ادوارد باند (playwright | Q918625)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('ادوارد باند', public.normalize_farsi_text('ادوارد باند'), 'playwright', 'ادوارد باند نمایشنامه‌نویس و کارگردان تئاتر و فیلمنامه‌نویس انگلیسی است. نجات‌یافته از نامدارترین نمایشنامه‌های اوست.', '1934', '2024', 'بریتانیا', 'Edward Bond', 'https://fa.wikipedia.org/wiki/%D8%A7%D8%AF%D9%88%D8%A7%D8%B1%D8%AF_%D8%A8%D8%A7%D9%86%D8%AF', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- الکساندر وامپیلوف (playwright | Q1706297)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('الکساندر وامپیلوف', public.normalize_farsi_text('الکساندر وامپیلوف'), 'playwright', 'الکساندر والنتینوویچ وامپیلوف نمایشنامه نویس اهل شوروی بود. نمایشنامه پسر بزرگ او اولین بار در ۱۹۶۹ اجرا شد و دو سال بعد به موفقیت ملی دست یافت. بسیاری از نمایشنامه‌های او در روسیه از تلویزیون پخش شده‌است. چهار نمایشنامهٔ کامل او به انگلیسی ترجمه شد و شکار مرغابی در لندن و واشینگتن. دی.سی. به روی صحنه رفت.', '1937', '1972', 'اتحاد جماهیر شوروی', 'Alexander Vampilov', 'https://fa.wikipedia.org/wiki/%D8%A7%D9%84%DA%A9%D8%B3%D8%A7%D9%86%D8%AF%D8%B1_%D9%88%D8%A7%D9%85%D9%BE%DB%8C%D9%84%D9%88%D9%81', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- فلوریان زلر (playwright | Q3074245)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('فلوریان زلر', public.normalize_farsi_text('فلوریان زلر'), 'playwright', 'فلوریان زلر نویسنده، و فیلم‌نامه‌نویس اهل فرانسه است. وی از سال ۲۰۰۲ میلادی تاکنون مشغول فعالیت بوده است. وی همچنین برندهٔ جوایزی همچون جایزه انترالیه و جایزه مولیر شده است. از نمایش‌نامه‌های برجسته زلر می‌توان به نمایش‌نامه «پدر» اشاره داشت.', '1979', NULL, 'فرانسه', 'Florian Zeller', 'https://fa.wikipedia.org/wiki/%D9%81%D9%84%D9%88%D8%B1%DB%8C%D8%A7%D9%86_%D8%B2%D9%84%D8%B1', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- نازنین دیهیمی (translator | Q43854580)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('نازنین دیهیمی', public.normalize_farsi_text('نازنین دیهیمی'), 'translator', 'نازنین دیهیمی مترجم، ویراستار و روزنامه‌نگار ایرانی بود.', NULL, NULL, 'ایران', NULL, 'https://fa.wikipedia.org/wiki/%D9%86%D8%A7%D8%B2%D9%86%DB%8C%D9%86_%D8%AF%DB%8C%D9%87%DB%8C%D9%85%DB%8C', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- شاهرخ مسکوب (translator | Q7462266)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('شاهرخ مسکوب', public.normalize_farsi_text('شاهرخ مسکوب'), 'translator', 'شاهرخ مِسکوب پژوهشگر، جستارنویس، شاهنامه‌پژوه، مترجم و خاطره‌نویس ایرانی بود. او را از نخستین کسانی می‌دانند که شاهنامه را با نگاه نقد ادبی جدید خواندند، و از پیشگامان جستارنویسی در زبان فارسی به شمار می‌آورند.', '۱۳۰۳', '۱۳۸۴', 'ایران', 'Shahrokh Meskoob', 'https://fa.wikipedia.org/wiki/%D8%B4%D8%A7%D9%87%D8%B1%D8%AE_%D9%85%D8%B3%DA%A9%D9%88%D8%A8', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- اشکان خطیبی (translator | Q5949316)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('اشکان خطیبی', public.normalize_farsi_text('اشکان خطیبی'), 'translator', 'اشکان خطیبی بازیگر، خواننده، ترانه‌سرا و کارگردان ایرانی است. او به سبب بازی در نقش شیرزاد ملک در سریال خاتون (۱۴۰۰–۱۴۰۱) تحسین شده‌است. خطیبی برای بازی در فیلم سینما نیمکت (۱۳۹۵) نامزد جایزه انجمن منتقدان و نویسندگان فیلم ایران شد.', '۱۳۵۸', NULL, 'ایران', 'Ashkan Khatibi Vatanforosh', 'https://fa.wikipedia.org/wiki/%D8%A7%D8%B4%DA%A9%D8%A7%D9%86_%D8%AE%D8%B7%DB%8C%D8%A8%DB%8C', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- محمود کیانوش (translator | Q5956571)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('محمود کیانوش', public.normalize_farsi_text('محمود کیانوش'), 'translator', 'محمود کیانوش شاعر و نویسنده ایرانی بود. او را پدر شعر کودک فارسی می‌نامند.', '۱۳۱۳', '۱۴۰۰', 'ایران', 'Mahmud Kianush', 'https://fa.wikipedia.org/wiki/%D9%85%D8%AD%D9%85%D9%88%D8%AF_%DA%A9%DB%8C%D8%A7%D9%86%D9%88%D8%B4', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- علی عبداللهی (translator | Q5945479)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('علی عبداللهی', public.normalize_farsi_text('علی عبداللهی'), 'translator', 'علی عبداللهی شاعر، پژوهشگر، مدرس پیشین دانشگاه و از مترجمان فعال ادبیات آلمانی به فارسی است. او طی سال‌ها فعالیت، بیش از هفتاد اثر از نویسندگانی چون هاینریش هاینه، فریدریش نیچه، راینر ماریا ریلکه، فرانتس کافکا، برتولت برشت، کورت توخولسکی، الیاس کانتی، روبرت موزیل، مارتین هایدگر و گونتر گراس را به فارسی ترجمه کرده است.', '۱۳۴۷', NULL, 'ایران', 'ʿAlī ʿAbdallāhī', 'https://fa.wikipedia.org/wiki/%D8%B9%D9%84%DB%8C_%D8%B9%D8%A8%D8%AF%D8%A7%D9%84%D9%84%D9%87%DB%8C', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- آندرانیک خچومیان (translator | Q47361911)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('آندرانیک خچومیان', public.normalize_farsi_text('آندرانیک خچومیان'), 'translator', 'آندرانیک خچومیان ، مترجم و بازیگر تئاترو عضو انجمن نویسندگان خانه تئاتر و همچنین عضو انجمن نویسندگان کودک و نوجوان است.', '1955', NULL, NULL, 'Andranik Khechumyan', 'https://fa.wikipedia.org/wiki/%D8%A2%D9%86%D8%AF%D8%B1%D8%A7%D9%86%DB%8C%DA%A9_%D8%AE%DA%86%D9%88%D9%85%DB%8C%D8%A7%D9%86', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- فرامرز بهزاد (translator | Q5701255)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('فرامرز بهزاد', public.normalize_farsi_text('فرامرز بهزاد'), 'translator', 'فرامرز بهزاد استاد زبان و ادبیات آلمانی در دانشگاه تهران، مترجم و فرهنگ‌نویس پیشکسوت ایرانی بود. وی آثاری از برتولت برشت و فرانتس کافکا را از زبان آلمانی به فارسی برگردانده است. فرهنگ آلمانی-فارسی فرامرز بهزاد یکی از معتبرترین فرهنگ‌های آلمانی به فارسی است.', '۱۳۱۴', '۱۴۰۲', 'ایران', 'Faramarz Behzad', 'https://fa.wikipedia.org/wiki/%D9%81%D8%B1%D8%A7%D9%85%D8%B1%D8%B2_%D8%A8%D9%87%D8%B2%D8%A7%D8%AF', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- فریده فرجام (playwright | Q20110731)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('فریده فرجام', public.normalize_farsi_text('فریده فرجام'), 'playwright', 'فریده فرجام نویسنده کودکان، نمایش‌نامه‌نویس، نویسنده و شاعر بزرگسالان اهل ایران است. او نخستین زن نمایش‌نامه‌نویس ایرانی است که در دهه ۱۳۳۰ خورشیدی نمایش‌نامه نوشته‌است.', '۱۳۱۸', NULL, 'ایران', 'Farideh Farjam', 'https://fa.wikipedia.org/wiki/%D9%81%D8%B1%DB%8C%D8%AF%D9%87_%D9%81%D8%B1%D8%AC%D8%A7%D9%85', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- آرنولد وسکر (playwright | Q202385)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('آرنولد وسکر', public.normalize_farsi_text('آرنولد وسکر'), 'playwright', 'سر آرنولد وسکر یک نمایش‌نامه‌نویس اهل بریتانیا بود که برای نمایش‌نامه‌هایی با محوریت طبقه کارگر شهرت داشت.', '1932', '2016', 'بریتانیا', 'Arnold Wesker', 'https://fa.wikipedia.org/wiki/%D8%A2%D8%B1%D9%86%D9%88%D9%84%D8%AF_%D9%88%D8%B3%DA%A9%D8%B1', 'http://arnoldwesker.com/')
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- ژان آنوی (playwright | Q179025)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('ژان آنوی', public.normalize_farsi_text('ژان آنوی'), 'playwright', 'ژان آنوی با نام کامل ژان ماری لوسیَن پیِر آنوی دراماتورژ و نمایشنامه‌نویس قرن بیستم میلادی اهل فرانسه است. ژان آنوی ۲۳ ژوئن ۱۹۱۰ در شهر بوردو در فرانسه چشم به جهان گشود. پدرش خیاط و مادرش موزیسین بود. آنوی مدتی منشی لویی ژووه کارگردان معروف تئاتر بود.', '1910', '1987', 'فرانسه', 'Jean Anouilh', 'https://fa.wikipedia.org/wiki/%DA%98%D8%A7%D9%86_%D8%A2%D9%86%D9%88%DB%8C', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- میشل ویناور (playwright | Q1930941)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('میشل ویناور', public.normalize_farsi_text('میشل ویناور'), 'playwright', NULL, '1927', '2022', 'فرانسه', 'Michel Vinaver', 'https://en.wikipedia.org/wiki/Michel_Vinaver', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- ماکسیم گورکی (playwright | Q12706)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('ماکسیم گورکی', public.normalize_farsi_text('ماکسیم گورکی'), 'playwright', 'آلکسی ماکسیموویچ پشکُف که با نام ماکسیم گورکی شناخته می‌شود، نویسنده و فعال سیاسی روس‌تبار بود. او پنج بار نامزد دریافت جایزهٔ نوبل ادبیات شد. او از بنیان‌گذاران سبک ادبی واقع‌گرایی سوسیالیستی است.', '1868', '1936', 'امپراتوری روسیه، اتحاد جماهیر شوروی', 'Maxim Gorky', 'https://fa.wikipedia.org/wiki/%D9%85%D8%A7%DA%A9%D8%B3%DB%8C%D9%85_%DA%AF%D9%88%D8%B1%DA%A9%DB%8C', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- پری صابری (playwright | Q7136993)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('پری صابری', public.normalize_farsi_text('پری صابری'), 'playwright', 'پری صابری کارگردان تئاتر، نمایش‌نامه‌نویس و نویسنده رمان ایرانی بود. وی گروه تئاتر پازارگاد را ایجاد کرد و تالار مولوی را در تهران تأسیس نمود.', '۱۳۱۱', '۱۴۰۳', 'ایران پهلوی، ایران', 'Pari Saberi', 'https://fa.wikipedia.org/wiki/%D9%BE%D8%B1%DB%8C_%D8%B5%D8%A7%D8%A8%D8%B1%DB%8C', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- آگوست ویلسون (playwright | Q764812)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('آگوست ویلسون', public.normalize_farsi_text('آگوست ویلسون'), 'playwright', 'آگوست ویلسون نمایشنامه‌نویس آمریکایی بود. میراث منثور او مجموعه‌ای از ۱۰ نمایشنامه با نام دوره پیتزبورگ می‌باشد که به خاطر دو نمایشنامه از این سری ۱۰ تایی جایزه پولیتزر را به دست آورده است که هر کدام از این جوایز در دهه متفاوتی کسب شده است.', '1945', '2005', 'ایالات متحده آمریکا', 'August Wilson', 'https://fa.wikipedia.org/wiki/%D8%A2%DA%AF%D9%88%D8%B3%D8%AA_%D9%88%DB%8C%D9%84%D8%B3%D9%88%D9%86', 'https://www.augustwilson.net')
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- اسلاومیر مروژک (playwright | Q18832)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('اسلاومیر مروژک', public.normalize_farsi_text('اسلاومیر مروژک'), 'playwright', 'اسلاومیر مروژک نمایشنامه‌نویس و نویسنده لهستانی بود.', '1930', '2013', 'لهستان، فرانسه', 'Sławomir Mrożek', 'https://fa.wikipedia.org/wiki/%D8%A7%D8%B3%D9%84%D8%A7%D9%88%D9%85%DB%8C%D8%B1_%D9%85%D8%B1%D9%88%DA%98%DA%A9', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- جان پاتریک شنلی (playwright | Q1349456)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('جان پاتریک شنلی', public.normalize_farsi_text('جان پاتریک شنلی'), 'playwright', 'جان پاتریک شنلی یک نمایش‌نامه‌نویس و فیلم‌نامه‌نویس اهل ایالات متحده آمریکا است. او موفق شده است برای نمایش‌نامهٔ تردید: یک حکایت تمثیلی، جایزه پولیتزر، جایزه تونی و جایزه دراما دسک را از آن خود کند.', '1950', NULL, 'ایالات متحده آمریکا', 'John Patrick Shanley', 'https://fa.wikipedia.org/wiki/%D8%AC%D8%A7%D9%86_%D9%BE%D8%A7%D8%AA%D8%B1%DB%8C%DA%A9_%D8%B4%D9%86%D9%84%DB%8C', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- نیل لبیوت (playwright | Q965498)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('نیل لبیوت', public.normalize_farsi_text('نیل لبیوت'), 'playwright', 'نیل لابوت ؛ زادهٔ ۱۹ مارس ۱۹۶۳) یک نمایشنامه نویس، کارگردان، فیلم‌نامه‌نویس، هنرپیشه آمریکایی است.', '1963', NULL, 'ایالات متحده آمریکا', 'Neil LaBute', 'https://fa.wikipedia.org/wiki/%D9%86%DB%8C%D9%84_%D9%84%D8%A7%D8%A8%DB%8C%D8%AA', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- آگوست استریندبرگ (playwright | Q7724)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('آگوست استریندبرگ', public.normalize_farsi_text('آگوست استریندبرگ'), 'playwright', 'یوهان آوگوست استریندبرگ نویسندهٔ داستان کوتاه، رمان و نمایش‌نامه‌نویس پرکار سوئدی بود که در کنار هنریک ایبسن، سورن کی‌یرکگور و هانس کریستیان آندرسن از مهم‌ترین و تأثیرگذارترین نویسندگان اسکاندیناوی به‌شمار می‌آید. استریندبری از بنیان‌گذاران تئاتر مدرن شمرده می‌شود و در وطنش به شکسپیرِ سوئد معروف بود.', '1849', '1912', 'سوئد', 'August Strindberg', 'https://fa.wikipedia.org/wiki/%D8%A2%D9%88%DA%AF%D9%88%D8%B3%D8%AA_%D8%A7%D8%B3%D8%AA%D8%B1%DB%8C%D9%86%D8%AF%D8%A8%D8%B1%DB%8C', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- تیم کراوچ (playwright | Q16195482)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('تیم کراوچ', public.normalize_farsi_text('تیم کراوچ'), 'playwright', NULL, '1964', NULL, 'بریتانیا', 'Tim Crouch', 'https://en.wikipedia.org/wiki/Tim_Crouch', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- بهاره رهنما (playwright | Q4842449)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('بهاره رهنما', public.normalize_farsi_text('بهاره رهنما'), 'playwright', 'بهاره رهنما بازیگر اهل ایران است. او دختر بازیگر پروین قائم‌مقامی است و کار خود را در اوایل دههٔ ۱۳۷۰ با بازی در فیلم اکشن افعی (۱۳۷۱) آغاز کرد.', '۱۳۵۰', NULL, 'ایران', 'Bahareh Rahnama', 'https://fa.wikipedia.org/wiki/%D8%A8%D9%87%D8%A7%D8%B1%D9%87_%D8%B1%D9%87%D9%86%D9%85%D8%A7', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- آرش عباسی (playwright | Q26433920)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('آرش عباسی', public.normalize_farsi_text('آرش عباسی'), 'playwright', 'آرش عباسی، نویسنده، کارگردان و بازیگر تئاتر اهل ایران است.', '۱۳۵۶', NULL, 'ایران', 'Arash Abbasi', 'https://fa.wikipedia.org/wiki/%D8%A2%D8%B1%D8%B4_%D8%B9%D8%A8%D8%A7%D8%B3%DB%8C_(%D9%86%D9%88%DB%8C%D8%B3%D9%86%D8%AF%D9%87)', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- سیروس همتی (playwright | Q56360267)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('سیروس همتی', public.normalize_farsi_text('سیروس همتی'), 'playwright', 'سیروس همتی بازیگر، کارگردان، معلم، نمایش‌نامه‌نویس، نویسنده، گوینده و طراح صحنه ایرانی است. او در جوادیه تهران زاده شده، اصالت او مربوط به روستای اجیرآباد سراب است.', '۱۳۵۱', NULL, 'ایران', 'Sirus Hemmati', 'https://fa.wikipedia.org/wiki/%D8%B3%DB%8C%D8%B1%D9%88%D8%B3_%D9%87%D9%85%D8%AA%DB%8C', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- ژان‌پل سارتر (playwright | Q9364)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('ژان‌پل سارتر', public.normalize_farsi_text('ژان‌پل سارتر'), 'playwright', 'ژان-پل شارل ایمار سارْتْرْ : فیلسوف، اگزیستانسیالیست، رمان‌نویس، نمایش‌نامه‌نویس، منتقد فرانسوی و یکی از چهره‌های کلیدی در فلسفه اگزیستانسیالیسم به‌شمار می‌رود. آثار او بر جامعه‌شناسی، نظریه انتقادی، نظریه پسااستعماری و مطالعات ادبی تأثیر گذاشته است و این تأثیر کماکان ادامه دارد.', '1905', '1980', 'فرانسه', 'Jean-Paul Sartre', 'https://fa.wikipedia.org/wiki/%DA%98%D8%A7%D9%86-%D9%BE%D9%84_%D8%B3%D8%A7%D8%B1%D8%AA%D8%B1', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- بیژن مفید (playwright | Q4907165)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('بیژن مفید', public.normalize_farsi_text('بیژن مفید'), 'playwright', 'بیژن مفید نمایش‌نامه‌نویس ایرانی بود.', '۱۳۱۴', '۱۳۶۳', 'ایران', 'Bijan Mofid', 'https://fa.wikipedia.org/wiki/%D8%A8%DB%8C%DA%98%D9%86_%D9%85%D9%81%DB%8C%D8%AF', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- آثول فوگارد (playwright | Q601307)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('آثول فوگارد', public.normalize_farsi_text('آثول فوگارد'), 'playwright', 'هارولد آثول لانیگان فوگارد, ۱۱ ژوئن ۱۹۳۲ – ۸ مارس ۲۰۲۵) رمان‌نویس، نمایشنامه‌نویس، بازیگر و کارگردان اهل کیپ شرقی، آفریقای جنوبی بود.', '1932', '2025', 'آفریقای جنوبی', 'Athol Fugard', 'https://fa.wikipedia.org/wiki/%D8%A2%D8%AB%D9%88%D9%84_%D9%81%D9%88%DA%AF%D8%A7%D8%B1%D8%AF', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- فریدریش شیلر (playwright | Q22670)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('فریدریش شیلر', public.normalize_farsi_text('فریدریش شیلر'), 'playwright', 'یوهان کریستوف فریدریش فون شیلر شاعر، نمایشنامه‌نویس، فیلسوف، پزشک و مورخ آلمانی بود.', '1759', '1805', 'دوک‌نشین وورتمبرگ، زاکسن-وایمار', 'Friedrich Schiller', 'https://fa.wikipedia.org/wiki/%D9%81%D8%B1%DB%8C%D8%AF%D8%B1%DB%8C%D8%B4_%D8%B4%DB%8C%D9%84%D8%B1', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- مسعود فرزاد (translator | Q5941739)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('مسعود فرزاد', public.normalize_farsi_text('مسعود فرزاد'), 'translator', 'مسعود فرزاد ، نویسنده و مترجم معاصر ایرانی بود. وی برادر هومان فرزاد و برادر زن سعید نفیسی بود.', NULL, NULL, 'ایران', 'Masoud Farzad', 'https://fa.wikipedia.org/wiki/%D9%85%D8%B3%D8%B9%D9%88%D8%AF_%D9%81%D8%B1%D8%B2%D8%A7%D8%AF', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- سعید حمیدیان (translator | Q5947365)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('سعید حمیدیان', public.normalize_farsi_text('سعید حمیدیان'), 'translator', 'سعید حمیدیان استاد گروه زبان و ادبیات فارسی دانشگاه علامه طباطبایی است.', '۱۳۲۴', NULL, 'ایران', 'Saʻīd Ḥamīdiyān', 'https://fa.wikipedia.org/wiki/%D8%B3%D8%B9%DB%8C%D8%AF_%D8%AD%D9%85%DB%8C%D8%AF%DB%8C%D8%A7%D9%86', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- کامران فانی (translator | Q5948796)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('کامران فانی', public.normalize_farsi_text('کامران فانی'), 'translator', 'کامران فانی نویسنده، مترجم، کتابدار و نسخه‌پژوه ایرانی و عضو پیوستهٔ فرهنگستان زبان و ادب فارسی و عضو هیئت علمی دانشنامه تشیع بود.', '۱۳۲۳', '۱۴۰۴', 'ایران', 'Kamran Fani', 'https://fa.wikipedia.org/wiki/%DA%A9%D8%A7%D9%85%D8%B1%D8%A7%D9%86_%D9%81%D8%A7%D9%86%DB%8C', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- مائده طهماسبی (translator | Q5947536)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('مائده طهماسبی', public.normalize_farsi_text('مائده طهماسبی'), 'translator', 'مائده طهماسبی بازیگر تئاتر، سینما، تلویزیون، کارگردان تئاتر، تهیه‌کننده و مترجم است.', '۱۳۳۶', NULL, 'ایران', 'Maedeh Tahmasebi', 'https://fa.wikipedia.org/wiki/%D9%85%D8%A7%D8%A6%D8%AF%D9%87_%D8%B7%D9%87%D9%85%D8%A7%D8%B3%D8%A8%DB%8C', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- مهدی فروغ (translator | Q6809295)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('مهدی فروغ', public.normalize_farsi_text('مهدی فروغ'), 'translator', 'مهدی فروغ نویسنده، مترجم و موسیقیدان اهل ایران بود. وی بنیانگذار دانشکده هنرهای دراماتیک و تئاتر آکادمیک در ایران بود.', '1911', '2008', NULL, 'Mehdi Forough', 'https://fa.wikipedia.org/wiki/%D9%85%D9%87%D8%AF%DB%8C_%D9%81%D8%B1%D9%88%D8%BA', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- داریوش مهرجویی (translator | Q1166019)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('داریوش مهرجویی', public.normalize_farsi_text('داریوش مهرجویی'), 'translator', 'داریوش مهرجویی فیلم‌ساز، نویسنده و مترجم ایرانی بود. او یکی از چهره‌های اصلی موج نوی سینمای ایران به‌شمار می‌رود. مهرجویی از بنیان‌گذارانِ کانونِ سینماگرانِ پیشرو بود.', '۱۳۱۸', '۱۴۰۲', 'ایران پهلوی، ایران', 'Dariush Mehrjui', 'https://fa.wikipedia.org/wiki/%D8%AF%D8%A7%D8%B1%DB%8C%D9%88%D8%B4_%D9%85%D9%87%D8%B1%D8%AC%D9%88%DB%8C%DB%8C', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- مریم خراسانی (translator | Q5954596)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('مریم خراسانی', public.normalize_farsi_text('مریم خراسانی'), 'translator', 'مریم خراسانی پژوهشگر، مترجم، تحلیلگر ادبی است و مقالات بسیاری در طیفی از اقتصاد سیاسی تا زمینه‌های نظری جامعه‌شناسی زنان دارد. او از میانهٔ دهه ۱۳۷۰ در مجامع ادبی به عنوان یکی از چهره‌های سرشناس نقد فمینیستی شناخته می‌شود.', NULL, NULL, 'ایران', NULL, 'https://fa.wikipedia.org/wiki/%D9%85%D8%B1%DB%8C%D9%85_%D8%AE%D8%B1%D8%A7%D8%B3%D8%A7%D9%86%DB%8C', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- توماس برنهارت (playwright | Q44336)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('توماس برنهارت', public.normalize_farsi_text('توماس برنهارت'), 'playwright', 'نیکولاس توماس برنهارد داستان‌نویس، نمایشنامه‌نویس و شاعر اتریشی است. آثار او را «بزرگ‌ترین دستاوردهای ادبی پس از جنگ جهانی دوم» و خودش را از مهم‌ترین نویسندگان آلمانی‌زبانِ پس از جنگ جهانی دانسته‌اند.', '1931', '1989', 'اتریش', 'Thomas Bernhard', 'https://fa.wikipedia.org/wiki/%D8%AA%D9%88%D9%85%D8%A7%D8%B3_%D8%A8%D8%B1%D9%86%D9%87%D8%A7%D8%B1%D8%AF', 'https://thomasbernhard.at')
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- سایمون استیونز (playwright | Q363488)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('سایمون استیونز', public.normalize_farsi_text('سایمون استیونز'), 'playwright', NULL, '1971', NULL, 'بریتانیا', 'Simon Stephens', 'https://en.wikipedia.org/wiki/Simon_Stephens', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- پالی تیل (playwright | Q7225835)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('پالی تیل', public.normalize_farsi_text('پالی تیل'), 'playwright', NULL, '1962', NULL, NULL, 'Polly Teale', 'https://en.wikipedia.org/wiki/Polly_Teale', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- آنتونیو بوئرو بایخو (playwright | Q373044)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('آنتونیو بوئرو بایخو', public.normalize_farsi_text('آنتونیو بوئرو بایخو'), 'playwright', 'آنتونیو بوئرو بایخو نمایش‌نامه‌نویس اهل اسپانیا بود. همراه فدریکو گارسیا لورکا و رامون ماریا دل بایه اینکلان از تحول‌آفرینانِ ادبیاتِ نمایشی اسپانیا در قرن بیستم منظور می‌شود.', '1916', '2000', 'اسپانیا', 'Antonio Buero Vallejo', 'https://fa.wikipedia.org/wiki/%D8%A2%D9%86%D8%AA%D9%88%D9%86%DB%8C%D9%88_%D8%A8%D9%88%D8%A6%D8%B1%D9%88_%D8%A8%D8%A7%DB%8C%D8%AE%D9%88', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- والنتین کراسناگوروف (playwright | Q4238461)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('والنتین کراسناگوروف', public.normalize_farsi_text('والنتین کراسناگوروف'), 'playwright', NULL, '1934', NULL, 'اتحاد جماهیر شوروی، روسیه', 'Valentin Krasnogorov', 'https://en.wikipedia.org/wiki/Valentin_Krasnogorov', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- ماریو بارگاس یوسا (playwright | Q39803)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('ماریو بارگاس یوسا', public.normalize_farsi_text('ماریو بارگاس یوسا'), 'playwright', 'خورخه ماریو پدرو بارگاس یوسا داستان‌نویس، مقاله‌نویس، سیاستمدار و روزنامه‌نگار اهل پرو بود. یوسا از رمان‌نویسان و مقاله‌نویسان معاصر آمریکای جنوبی و برنده جایزه نوبل ادبیات بود.', '1936', '2025', 'پرو، اسپانیا، جمهوری دومینیکن', 'Mario Vargas Llosa', 'https://fa.wikipedia.org/wiki/%D9%85%D8%A7%D8%B1%DB%8C%D9%88_%D8%A8%D8%A7%D8%B1%DA%AF%D8%A7%D8%B3_%DB%8C%D9%88%D8%B3%D8%A7', 'http://www.mvargasllosa.com/')
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- سامرست موآم (playwright | Q134942)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('سامرست موآم', public.normalize_farsi_text('سامرست موآم'), 'playwright', 'ویلیام سامرست موآم ، داستان‌نویس و نمایشنامه‌نویس انگلیسی بود.', '1874', '1965', 'بریتانیا، فرانسه', 'William Somerset Maugham', 'https://fa.wikipedia.org/wiki/%D8%B3%D8%A7%D9%85%D8%B1%D8%B3%D8%AA_%D9%85%D9%88%D8%A2%D9%85', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- تادئوش روژه‌ویچ (playwright | Q327275)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('تادئوش روژه‌ویچ', public.normalize_farsi_text('تادئوش روژه‌ویچ'), 'playwright', 'تادئوش روژه‌ویچ یک نویسنده، شاعرو نمایش‌نامه‌نویس اهل لهستان بود.', '1921', '2014', 'لهستان', 'Tadeusz Różewicz', 'https://fa.wikipedia.org/wiki/%D8%AA%D8%A7%D8%AF%D8%A6%D9%88%D8%B4_%D8%B1%D9%88%DA%98%D9%87%E2%80%8C%D9%88%DB%8C%DA%86', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- ماکس فریش (playwright | Q115483)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('ماکس فریش', public.normalize_farsi_text('ماکس فریش'), 'playwright', 'ماکس رودلف فریش داستان‌نویس، نمایش نامه‌نویس و معمار سوئیسی بود.', '1911', '1991', 'سوئیس', 'Max Frisch', 'https://fa.wikipedia.org/wiki/%D9%85%D8%A7%DA%A9%D8%B3_%D9%81%D8%B1%DB%8C%D8%B4', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- ریموند کارور (playwright | Q219862)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('ریموند کارور', public.normalize_farsi_text('ریموند کارور'), 'playwright', 'ریموند کِلِوی کاروِر جونیور نویسندهٔ داستان‌های کوتاه و شاعر امریکایی بود. او یکی از نویسندگان مطرح قرن بیستم و هم‌چنین یکی از کسانی شمرده می‌شود که موجب تجدید حیات داستان کوتاه در دههٔ ۱۹۸۰ شده‌اند.', '1938', '1988', 'ایالات متحده آمریکا', 'Raymond Carver', 'https://fa.wikipedia.org/wiki/%D8%B1%DB%8C%D9%85%D9%88%D9%86%D8%AF_%DA%A9%D8%A7%D8%B1%D9%88%D8%B1', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- تس گالاگر (playwright | Q3984991)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('تس گالاگر', public.normalize_farsi_text('تس گالاگر'), 'playwright', 'تس گالاگر متولد ۱۹۴۳، از زنانشاعر و نویسندهٔ آمریکایی است.', '1943', NULL, 'ایالات متحده آمریکا', 'Tess Gallagher', 'https://fa.wikipedia.org/wiki/%D8%AA%D8%B3_%DA%AF%D8%A7%D9%84%D8%A7%DA%AF%D8%B1', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- مؤیدالممالک فکری ارشاد (playwright | Q5951669)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('مؤیدالممالک فکری ارشاد', public.normalize_farsi_text('مؤیدالممالک فکری ارشاد'), 'playwright', 'مؤیدالممالک فکری ارشاد نمایشنامه‌نویس و روزنامه‌نگار عهد مشروطه و صاحب روزنامه صبح صادق و روزنامه ارشاد بوده‌است.', '۱۲۴۸', '۱۲۹۵', 'ایران', 'Moayed-ol Mamalek Fekri Ershad', 'https://fa.wikipedia.org/wiki/%D9%85%D8%A4%DB%8C%D8%AF%D8%A7%D9%84%D9%85%D9%85%D8%A7%D9%84%DA%A9_%D9%81%DA%A9%D8%B1%DB%8C_%D8%A7%D8%B1%D8%B4%D8%A7%D8%AF', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- ژوئل پومرا (playwright | Q933547)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('ژوئل پومرا', public.normalize_farsi_text('ژوئل پومرا'), 'playwright', NULL, '1963', NULL, 'فرانسه', 'Joël Pommerat', NULL, NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- والاس شان (playwright | Q311068)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('والاس شان', public.normalize_farsi_text('والاس شان'), 'playwright', 'والاس شاون نمایشنامه نویس و بازیگر آمریکایی است.', '1943', NULL, 'ایالات متحده آمریکا', 'Wallace Shawn', 'https://fa.wikipedia.org/wiki/%D9%88%D8%A7%D9%84%D8%A7%D8%B3_%D8%B4%D8%A7%D9%88%D9%86', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- دان نیگرو (playwright | Q5293220)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('دان نیگرو', public.normalize_farsi_text('دان نیگرو'), 'playwright', NULL, '1949', '2026', 'ایالات متحده آمریکا', 'Don Nigro', 'https://en.wikipedia.org/wiki/Don_Nigro', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- تد موزل (playwright | Q1529199)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('تد موزل', public.normalize_farsi_text('تد موزل'), 'playwright', NULL, '1922', '2008', 'ایالات متحده آمریکا', 'Tad Mosel', 'https://en.wikipedia.org/wiki/Tad_Mosel', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- رضا کرم‌رضایی (playwright | Q5959337)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('رضا کرم‌رضایی', public.normalize_farsi_text('رضا کرم‌رضایی'), 'playwright', 'رضا کرم‌رضایی بازیگر، نمایشنامه‌نویس و کارگردان و مترجم ایرانی بود.', '۱۳۱۶', '۱۳۸۹', 'ایران', 'Reza Karam-Rezai', 'https://fa.wikipedia.org/wiki/%D8%B1%D8%B6%D8%A7_%DA%A9%D8%B1%D9%85%E2%80%8C%D8%B1%D8%B6%D8%A7%DB%8C%DB%8C', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- برنار ماری کلتس (playwright | Q379934)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('برنار ماری کلتس', public.normalize_farsi_text('برنار ماری کلتس'), 'playwright', 'برنار-ماری کُلتِس نمایشنامه‌نویس برجسته و داستان‌پرداز قرن بیستم میلادی اهل فرانسه بود.', '1948', '1989', 'فرانسه', 'Bernard-Marie Koltès', 'https://fa.wikipedia.org/wiki/%D8%A8%D8%B1%D9%86%D8%A7%D8%B1-%D9%85%D8%A7%D8%B1%DB%8C_%DA%A9%D9%84%D8%AA%D8%B3', 'http://www.bernardmariekoltes.com')
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- شل سیلوراستاین (playwright | Q361257)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('شل سیلوراستاین', public.normalize_farsi_text('شل سیلوراستاین'), 'playwright', 'شل سیلورستاین با نام کامل شلدون آلن سیلورستاین شاعر، نویسنده، کاریکاتوریست و خواننده آمریکایی در ۲۵ سپتامبر ۱۹۳۰ در شیکاگو، ایلینوی متولد شد و در ۱۰ مه ۱۹۹۹ بر اثر حمله قلبی درگذشت.', '1930', '1999', 'ایالات متحده آمریکا', 'Shel Silverstein', 'https://fa.wikipedia.org/wiki/%D8%B4%D9%84_%D8%B3%DB%8C%D9%84%D9%88%D8%B1%D8%B3%D8%AA%D8%A7%DB%8C%D9%86', 'http://www.shelsilverstein.com')
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- جویس کرول اوتس (playwright | Q217557)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('جویس کرول اوتس', public.normalize_farsi_text('جویس کرول اوتس'), 'playwright', 'جویس کارول اوتس یک نمایش‌نامه‌نویس، شاعر، پدیدآور، و رمان‌نویس اهل ایالات متحده آمریکا است.', '1938', NULL, 'ایالات متحده آمریکا', 'Joyce Carol Oates', 'https://fa.wikipedia.org/wiki/%D8%AC%D9%88%DB%8C%D8%B3_%DA%A9%D8%A7%D8%B1%D9%88%D9%84_%D8%A7%D9%88%D8%AA%D8%B3', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- مایکل فرین (playwright | Q506231)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('مایکل فرین', public.normalize_farsi_text('مایکل فرین'), 'playwright', 'مایکل فرِین نمایشنامه‌نویس، رمان‌نویس، فیلم‌نامه‌نویس، روزنامه‌نگار و نمایشنامه‌نویس اهل بریتانیا است که برندهٔ جوایزی همچون جایزه لارنس الیویه و جایزه امی شده‌است.', '1933', NULL, 'بریتانیا', 'Michael Frayn', 'https://fa.wikipedia.org/wiki/%D9%85%D8%A7%DB%8C%DA%A9%D9%84_%D9%81%D8%B1%DB%8C%D9%86', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- ژان لوک لاگارس (playwright | Q729065)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('ژان لوک لاگارس', public.normalize_farsi_text('ژان لوک لاگارس'), 'playwright', 'ژان-لوک لاگارس نمایش‌نامه‌نویس و کارگردان نمایش اهل فرانسه بود.', '1957', '1995', 'فرانسه', 'Jean-Luc Lagarce', 'https://fa.wikipedia.org/wiki/%DA%98%D8%A7%D9%86-%D9%84%D9%88%DA%A9_%D9%84%D8%A7%DA%AF%D8%A7%D8%B1%D8%B3', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- آلن بنت (playwright | Q654730)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('آلن بنت', public.normalize_farsi_text('آلن بنت'), 'playwright', 'الن بنت هنرپیشه، فیلم‌نامه‌نویس و نمایش‌نامه‌نویس اهل انگلستان است. وی از سال ۱۹۶۰ میلادی تاکنون مشغول فعالیت بوده‌است.', '1934', NULL, 'بریتانیا', 'Alan Bennett', 'https://fa.wikipedia.org/wiki/%D8%A7%D9%84%D9%86_%D8%A8%D9%86%D8%AA', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- سپیده خسروجاه (playwright | Q5721824)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('سپیده خسروجاه', public.normalize_farsi_text('سپیده خسروجاه'), 'playwright', 'سپیده خسروجاه نمایشنامه‌نویس، کارگردان سینما و تاتر و بازیگر ایرانی مقیم آمریکا است.', NULL, NULL, 'ایران', 'Sepideh Khosrowjah', 'https://fa.wikipedia.org/wiki/%D8%B3%D9%BE%DB%8C%D8%AF%D9%87_%D8%AE%D8%B3%D8%B1%D9%88%D8%AC%D8%A7%D9%87', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- میرزاده عشقی (playwright | Q3574805)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('میرزاده عشقی', public.normalize_farsi_text('میرزاده عشقی'), 'playwright', 'میرزاده عشقی ، با نام اصلی سیّد محمّدرضا کردستانی، شاعر، روزنامه‌نگار، نویسنده و نمایش‌نامه‌نویس ایرانی دورهٔ مشروطیت و مدیر نشریهٔ قرن بیستم بود که در دورهٔ حکومت احمدشاه ترور گشت. عشقی از جمله مهم‌ترین شاعران عصر مشروطه به شمار می‌رود که از عنصر هویت ملی در جهت ایجاد انگیزه و آگاهی در تودهٔ مردم بهره می‌گرفت.', '1894', '1924', NULL, 'Mirzadeh Eshghi', 'https://fa.wikipedia.org/wiki/%D9%85%DB%8C%D8%B1%D8%B2%D8%A7%D8%AF%D9%87_%D8%B9%D8%B4%D9%82%DB%8C', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- علیرضا کوشک جلالی (playwright | Q4726885)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('علیرضا کوشک جلالی', public.normalize_farsi_text('علیرضا کوشک جلالی'), 'playwright', 'علیرضا کوشک جلالی نویسنده، نمایش‌نامه‌نویس، محقق، مترجم، مدرس تئاتر، کارگردان تئاتر و برنده جایزه افتخاری تئاتر شهر کلن / آلمان در سال ۲۰۱۶ می‌باشد. او عضو کانون کارگردانان ایران و آلمان است و از سال ۱۹۸۶ در آلمان به عنوان نویسنده و کارگردان مشغول کار است. در سال ۱۳۹۳ از طرف وزارت ارشاد، مدرک درجه یک هنری را دریافت کرد.', '۱۳۳۷', NULL, 'ایران', 'Alireza Koushk Jalali', 'https://fa.wikipedia.org/wiki/%D8%B9%D9%84%DB%8C%D8%B1%D8%B6%D8%A7_%DA%A9%D9%88%D8%B4%DA%A9_%D8%AC%D9%84%D8%A7%D9%84%DB%8C', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- ایرج زهری (playwright | Q5952930)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('ایرج زهری', public.normalize_farsi_text('ایرج زهری'), 'playwright', 'ایرج زُهری نمایشنامه‌نویس، منتقد، مدرس و کارگردان تئاتر ایران است.', '۱۳۱۱', '۱۳۹۱', 'ایران', 'Iraj Zohari', 'https://fa.wikipedia.org/wiki/%D8%A7%DB%8C%D8%B1%D8%AC_%D8%B2%D9%87%D8%B1%DB%8C', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- تونی کوشنر (playwright | Q704433)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('تونی کوشنر', public.normalize_farsi_text('تونی کوشنر'), 'playwright', 'تونی کوشنِر نویسنده یهودی‌تبار آمریکایی است که برای نوشتن داستان‌ها و سناریوهایی همچون «فرشتگان در آمریکا»، «شش فیت زیر زمین » و «مونیخ» جوایز مختلفی را در عرصه ادبیات، سینما و تلویزیون کسب کرده‌است.', '1956', NULL, 'ایالات متحده آمریکا', 'Tony Kushner', 'https://fa.wikipedia.org/wiki/%D8%AA%D9%88%D9%86%DB%8C_%DA%A9%D9%88%D8%B4%D9%86%D8%B1', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- مصطفی مستور (playwright | Q6916861)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('مصطفی مستور', public.normalize_farsi_text('مصطفی مستور'), 'playwright', 'مصطفی مستور داستان‌نویس، پژوهشگر و مترجم ایرانی است.', '۱۳۴۴', NULL, 'ایران', 'Mostafa Mastoor', 'https://fa.wikipedia.org/wiki/%D9%85%D8%B5%D8%B7%D9%81%DB%8C_%D9%85%D8%B3%D8%AA%D9%88%D8%B1', 'http://bachehayeghalam.ir/links/personality/سایت-رسمی-مصطفی-مستور/')
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- عباس معروفی (playwright | Q305909)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('عباس معروفی', public.normalize_farsi_text('عباس معروفی'), 'playwright', 'سیّد عبّاس معروفی ، رمان‌نویس، نمایش‌نامه‌نویس، شاعر، ناشر و روزنامه‌نگار ایرانی بود. او، فعالیّت ادبی را با هوشنگ گلشیری و محمّدعلی سپانلو آغاز کرد و در دهه‌ی شصت با چاپ رمان سمفونی مردگان در عرصه‌ی ادبیّات ایران به شهرت رسید.', '۱۳۳۶', '۱۴۰۱', 'ایران', 'Abbas Maroufi', 'https://fa.wikipedia.org/wiki/%D8%B9%D8%A8%D8%A7%D8%B3_%D9%85%D8%B9%D8%B1%D9%88%D9%81%DB%8C', 'http://www.abbasmaroufi.de')
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- لرد بایرون (playwright | Q5679)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('لرد بایرون', public.normalize_farsi_text('لرد بایرون'), 'playwright', 'جرج گوردون نوئل بایرون، ششمین بارون بایرون ، مشهور به لرد بایرون، شاعر، نمایشنامه‌نویس و سیاستمدار بریتانیایی و از چهره‌های اصلی نسل دوم رمانتیسم بود. او در ۱۷۹۸ عنوان موروثی بارون بایرون را به ارث برد و پس از رسیدن به سن قانونی در مجلس اعیان بریتانیا نشست.', '1788', '1824', 'پادشاهی متحد بریتانیای کبیر و ایرلند، پادشاهی بریتانیای کبیر، بریتانیا', 'Lord Byron', 'https://fa.wikipedia.org/wiki/%D9%84%D8%B1%D8%AF_%D8%A8%D8%A7%DB%8C%D8%B1%D9%88%D9%86', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- کارلو گلدونی (playwright | Q165534)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('کارلو گلدونی', public.normalize_farsi_text('کارلو گلدونی'), 'playwright', 'کارلو گولدونی (۱۷۰۷–۱۷۹۳) نمایشنامه‌نویس مشهور ایتالیایی است که امروزه منتقدان هنری او را یکی از بزرگ‌ترین نمایشنامه‌نویسان اروپا به شمار می‌آورند. تعدادی از آثار او در زمره بهترین و محبوب‌ترین کمدی‌های جهان قرار دارد که مشهورترین‌شان کمدی «نوکر دو ارباب» است.', '1707', '1794', 'جمهوری ونیز، فرانسه', 'Carlo Goldoni', 'https://fa.wikipedia.org/wiki/%DA%A9%D8%A7%D8%B1%D9%84%D9%88_%DA%AF%D9%88%D9%84%D8%AF%D9%88%D9%86%DB%8C', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- سنکا (playwright | Q2054)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('سنکا', public.normalize_farsi_text('سنکا'), 'playwright', 'لوکیوس سِنِکا «Lucius Annaeus Seneca» ، اهل رم، فیلسوف رواقی، سیاستمدار، نمایشنامه نویس، معلم و مشاور پرقدرت و بانفوذ نرون بود و در او به خصوص در سالهای اول سلطنتش نفوذی بسیار قوی ای همراه بوروس و اگریپینا داشت که فوق‌العاده عظیم بود، به خصوص در سال اول از سلطنت نرون مادر وی نفوذی ویرانگر حتی در مقابل سنکا و بوروس بر…', '۴ ق.م.', '65', 'روم باستان', 'Seneca', 'https://fa.wikipedia.org/wiki/%D8%B3%D9%86%DA%A9%D8%A7%DB%8C_%D8%AC%D9%88%D8%A7%D9%86', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- آوگوست استریندبرگ (playwright | Q7724)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('آوگوست استریندبرگ', public.normalize_farsi_text('آوگوست استریندبرگ'), 'playwright', 'یوهان آوگوست استریندبرگ نویسندهٔ داستان کوتاه، رمان و نمایش‌نامه‌نویس پرکار سوئدی بود که در کنار هنریک ایبسن، سورن کی‌یرکگور و هانس کریستیان آندرسن از مهم‌ترین و تأثیرگذارترین نویسندگان اسکاندیناوی به‌شمار می‌آید. استریندبری از بنیان‌گذاران تئاتر مدرن شمرده می‌شود و در وطنش به شکسپیرِ سوئد معروف بود.', '1849', '1912', 'سوئد', 'August Strindberg', 'https://fa.wikipedia.org/wiki/%D8%A2%D9%88%DA%AF%D9%88%D8%B3%D8%AA_%D8%A7%D8%B3%D8%AA%D8%B1%DB%8C%D9%86%D8%AF%D8%A8%D8%B1%DB%8C', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- کان کیکوچی (playwright | Q647687)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('کان کیکوچی', public.normalize_farsi_text('کان کیکوچی'), 'playwright', 'کان کیکوچی رمان‌نویس اهل ژاپن بود.', '1888', '1948', 'ژاپن، امپراتوری ژاپن', 'Kan Kikuchi', 'https://fa.wikipedia.org/wiki/%DA%A9%D8%A7%D9%86_%DA%A9%DB%8C%DA%A9%D9%88%DA%86%DB%8C', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- اسدالله امرایی (translator | Q5939873)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('اسدالله امرایی', public.normalize_farsi_text('اسدالله امرایی'), 'translator', 'اسدالله امرایی نویسنده و مترجم ایرانی است. امرایی کارشناس زبان و ادبیات انگلیسی است و از سال ۱۳۶۰ با مطبوعات همکاری دارد یکی از پرطرفدارترین ترین آثار او کتاب کوری به نویسندگی ژوزه ساراماگو است.', NULL, NULL, 'ایران', 'Asadollah Amraei', 'https://fa.wikipedia.org/wiki/%D8%A7%D8%B3%D8%AF%D8%A7%D9%84%D9%84%D9%87_%D8%A7%D9%85%D8%B1%D8%A7%DB%8C%DB%8C', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- لیلی گلستان (translator | Q6547616)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('لیلی گلستان', public.normalize_farsi_text('لیلی گلستان'), 'translator', 'لیلی گلستان مترجم و نگارخانه‌دار ایرانی و عضو کانون نویسندگان ایران است. وی دختر ابراهیم گلستان و فخری گلستان و خواهر کاوه گلستان است که با نعمت حقیقی ازدواج کرد و پس از شش سال از او جدا شد. حاصل آن ازدواج سه فرزند شامل فیلم‌ساز مانی حقیقی و صنم حقیقی است.', '۱۳۲۳', NULL, 'ایران', 'Lili Golestan', 'https://fa.wikipedia.org/wiki/%D9%84%DB%8C%D9%84%DB%8C_%DA%AF%D9%84%D8%B3%D8%AA%D8%A7%D9%86', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- مینو مشیری (translator | Q6869047)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('مینو مشیری', public.normalize_farsi_text('مینو مشیری'), 'translator', 'مینو مشیری (تهران) مترجم، نویسنده و پژوهشگر ادبی اهل ایران است.', NULL, NULL, 'ایران', 'Minoo Moshiri', 'https://fa.wikipedia.org/wiki/%D9%85%DB%8C%D9%86%D9%88_%D9%85%D8%B4%DB%8C%D8%B1%DB%8C', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- رامین ناصرنصیر (translator | Q5893051)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('رامین ناصرنصیر', public.normalize_farsi_text('رامین ناصرنصیر'), 'translator', 'رامین ناصرنصیر هنرپیشه ایرانی است.', '۱۳۵۵', NULL, 'ایران', 'Ramin NaserNasir', 'https://fa.wikipedia.org/wiki/%D8%B1%D8%A7%D9%85%DB%8C%D9%86_%D9%86%D8%A7%D8%B5%D8%B1%D9%86%D8%B5%DB%8C%D8%B1', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- آراز بارسقیان (translator | Q21694172)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('آراز بارسقیان', public.normalize_farsi_text('آراز بارسقیان'), 'translator', 'آراز بارسقیان نویسنده ایرانی است. که علاوه بر داستان‌نویسی در حیطهٔ ترجمه نیز فعالیت می‌کند. از میان آثار او که یکی از برگزیدگان جشنوارهٔ صادق هدایت است، می‌توان به ترجمهٔ کتاب‌های «جاسوس اول شخص» و «عمل خلاقانه» اشاره کرد.', NULL, NULL, NULL, 'Araz Barseghian', 'https://fa.wikipedia.org/wiki/%D8%A2%D8%B1%D8%A7%D8%B2_%D8%A8%D8%A7%D8%B1%D8%B3%D9%82%DB%8C%D8%A7%D9%86', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- احمد پوری (translator | Q5959853)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('احمد پوری', public.normalize_farsi_text('احمد پوری'), 'translator', 'احمد پوری مترجم، نویسنده و ویراستار ایرانی است.', '۱۳۳۲', NULL, 'ایران', 'Ahmad Poori', 'https://fa.wikipedia.org/wiki/%D8%A7%D8%AD%D9%85%D8%AF_%D9%BE%D9%88%D8%B1%DB%8C', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- آهو خردمند (translator | Q6560413)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('آهو خردمند', public.normalize_farsi_text('آهو خردمند'), 'translator', 'آهو خردمند بازیگر و مترجم اهل ایران است. خردمند برای بازی در فیلم‌های شهر زیبا (۱۳۸۲)، ما همه خوبیم (۱۳۸۳) و ستاره‌ها ۱: ستاره می‌شود (۱۳۸۴) نامزد سیمرغ بلورین شد. ایفای نقش «عزیز» در سریال به کجا چنین شتابان (۱۳۸۹) از مهم‌ترین آثار او می‌باشد.', '۱۳۲۹', NULL, 'ایران', 'Ahu Kheradmand', 'https://fa.wikipedia.org/wiki/%D8%A2%D9%87%D9%88_%D8%AE%D8%B1%D8%AF%D9%85%D9%86%D8%AF', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- احمد شاملو (translator | Q366521)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('احمد شاملو', public.normalize_farsi_text('احمد شاملو'), 'translator', 'احمد شاملو متخلص به الف. بامداد و الف. صبح، شاعر، فیلم‌نامه‌نویس، روزنامه‌نگار، پژوهشگر، مترجم، فرهنگ‌نویس و از دبیران کانون نویسندگان ایران بود. او بنیان‌گذار قالب شعری موسوم به شعر سپید بود که تحولی در شعر نو فارسی پس از شعر نیمایی به‌شمار می‌آمد و از این رو او را پدرِ شعرِ سپیدِ فارسی می‌نامند.', '۱۳۰۴', '۱۳۷۹', 'ایران پهلوی، ایران', 'Ahmad Shamloo', 'https://fa.wikipedia.org/wiki/%D8%A7%D8%AD%D9%85%D8%AF_%D8%B4%D8%A7%D9%85%D9%84%D9%88', 'http://www.shamlou.org/')
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- خشایار دیهیمی (translator | Q5745674)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('خشایار دیهیمی', public.normalize_farsi_text('خشایار دیهیمی'), 'translator', 'خشایار دیهیمی مترجم و ویراستار ادبی و فلسفی است. او چندین اثر را در فلسفه سیاسی، فلسفه زندگی، و ادبیات بلوک شرق به فارسی ترجمه کرده، که منتشر شده‌اند. او هم‌چنین، سرپرست ترجمه چند مجموعه کتاب از جمله نسل قلم، تجربه و هنر زندگی، و ن‍ام آوران ف‍ره‍ن‍گ بوده‌است.', '۱۳۳۴', NULL, 'ایران', 'Khashayar Deyhimi', 'https://fa.wikipedia.org/wiki/%D8%AE%D8%B4%D8%A7%DB%8C%D8%A7%D8%B1_%D8%AF%DB%8C%D9%87%DB%8C%D9%85%DB%8C', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- محمدعلی جمال‌زاده (translator | Q1393111)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('محمدعلی جمال‌زاده', public.normalize_farsi_text('محمدعلی جمال‌زاده'), 'translator', 'سیّد محمّدعلی موسوی جمال‌زاده اصفهانی نویسنده و مترجم معاصر ایرانی بود. او را پیشتاز قصّه‌نویسی معاصر، پدر داستان کوتاه در زبان فارسی و آغازگر سبک واقع‌گرایی در ادبیات فارسی می‌دانند.', '۱۲۷۱', '۱۳۷۶', 'ایران', 'Mohammad-Ali Jamalzadeh', 'https://fa.wikipedia.org/wiki/%D9%85%D8%AD%D9%85%D8%AF%D8%B9%D9%84%DB%8C_%D8%AC%D9%85%D8%A7%D9%84%E2%80%8C%D8%B2%D8%A7%D8%AF%D9%87', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- اوریزا هیراتا (playwright | Q3136214)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('اوریزا هیراتا', public.normalize_farsi_text('اوریزا هیراتا'), 'playwright', NULL, '1962', NULL, 'ژاپن', 'Oriza Hirata', 'https://en.wikipedia.org/wiki/Oriza_Hirata', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- سباستین تیری (playwright | Q3510330)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('سباستین تیری', public.normalize_farsi_text('سباستین تیری'), 'playwright', NULL, '1970', NULL, 'فرانسه', 'Sébastien Thiéry', NULL, NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- کریل چرچیل (playwright | Q463574)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('کریل چرچیل', public.normalize_farsi_text('کریل چرچیل'), 'playwright', 'کاریل چرچیل نمایشنامه‌نویس انگلیسی است که بیشتر به خاطر سبک غیر ناتورالیستی و موضوعات فمینیستی اش شناخته می‌شود.', '1938', NULL, 'بریتانیا', 'Caryl Churchill', 'https://fa.wikipedia.org/wiki/%DA%A9%D8%A7%D8%B1%DB%8C%D9%84_%DA%86%D8%B1%DA%86%DB%8C%D9%84', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- توماس میدلتون (playwright | Q344865)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('توماس میدلتون', public.normalize_farsi_text('توماس میدلتون'), 'playwright', 'توماس میدلتون نمایشنامه نویس و شاعر دوره ی جاکوبین ادبیات انگلستان است. او از جمله معدود دراماتیست‌های رنسانس است که در تراژدی و کمدی به موفقیت یکسان دست پیدا کرد. او در لندن به دنیا آمد. پدرش ابتدا یک آجرچین بود که بعدها به مال و منال دست پیدا کرد. املاک او اتفاقاً درست چسبیده به سالن تئاتر کرتن بود.', '1580', '1627', 'پادشاهی انگلیس', 'Thomas Middleton', 'https://fa.wikipedia.org/wiki/%D8%AA%D9%88%D9%85%D8%A7%D8%B3_%D9%85%DB%8C%D8%AF%D9%84%D8%AA%D9%88%D9%86', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- کلم مارتینی (playwright | Q47112798)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('کلم مارتینی', public.normalize_farsi_text('کلم مارتینی'), 'playwright', NULL, '1956', NULL, 'کانادا', 'Clem Martini', 'https://en.wikipedia.org/wiki/Clem_Martini', 'http://people.ucalgary.ca/~martini/')
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- امیل زولا (playwright | Q504)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('امیل زولا', public.normalize_farsi_text('امیل زولا'), 'playwright', 'امیل ادوار شارل آنتوان زولا رمان‌نویس، نمایش‌نامه‌نویس و روزنامه‌نگار فرانسوی، نمایندهٔ مکتب ادبی ناتورالیسم و عامل گسترش تئاتر ناتورالیستی بود. او یکی از معروف‌ترین نویسندگان فرانسوی است که کتاب‌هایش در سطح وسیع در جهان ترجمه و چاپ شده و مورد تحلیل و تفسیر قرار گرفته است.', '1840', '1902', 'فرانسه، بریتانیا', 'Émile Zola', 'https://fa.wikipedia.org/wiki/%D8%A7%D9%85%DB%8C%D9%84_%D8%B2%D9%88%D9%84%D8%A7', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- تام باسدن (playwright | Q7814896)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('تام باسدن', public.normalize_farsi_text('تام باسدن'), 'playwright', 'تام بسدن بازیگر، کمدین و نویسنده اهل بریتانیا است. او بیشتر به‌خاطر هم‌آفرینی و بازی در سریال مردم عادی شناخته می‌شود، که در سال ۲۰۱۴ جایزه انجمن تلویزیون سلطنتی برای بهترین کمدی نوشته‌شده را کسب کرد.', '1980', NULL, 'بریتانیا', 'Tom Basden', 'https://fa.wikipedia.org/wiki/%D8%AA%D8%A7%D9%85_%D8%A8%D8%B3%D8%AF%D9%86', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- کیت همیل (playwright | Q45972315)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('کیت همیل', public.normalize_farsi_text('کیت همیل'), 'playwright', NULL, NULL, NULL, NULL, 'Kate Hamill', 'https://en.wikipedia.org/wiki/Kate_Hamill', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- گئورگ بوشنر (playwright | Q154014)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('گئورگ بوشنر', public.normalize_farsi_text('گئورگ بوشنر'), 'playwright', 'کارل گئورگ بوشنر نویسنده، شاعر، پزشک و انقلابی آلمانی بود.', '1813', '1837', 'دوک‌نشین هسن', 'Georg Büchner', 'https://fa.wikipedia.org/wiki/%DA%AF%D8%A6%D9%88%D8%B1%DA%AF_%D8%A8%D9%88%D8%B4%D9%86%D8%B1', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- پی‌یر کورنی (playwright | Q747)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('پی‌یر کورنی', public.normalize_farsi_text('پی‌یر کورنی'), 'playwright', 'پی‌یر کورنِی تراژدی‌نویس مشهور فرانسوی است که همراه با ژان راسین و مولیر از درام‌نویسان بزرگ قرن هفدهمِ فرانسه به‌شمار می‌آید. از او به عنوان بنیان‌گذار تراژدی فرانسوی یاد شده‌است.', '1606', '1684', 'پادشاهی فرانسه', 'Pierre Corneille', 'https://fa.wikipedia.org/wiki/%D9%BE%DB%8C%E2%80%8C%DB%8C%D8%B1_%DA%A9%D9%88%D8%B1%D9%86%DB%8C', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- مارگریت دوراس (playwright | Q153248)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('مارگریت دوراس', public.normalize_farsi_text('مارگریت دوراس'), 'playwright', 'مارگریت ژرمن ماری دونادیو ، که با نام مارگریت دوراس شناخته می‌شد، رمان‌نویس، نمایشنامه‌نویس، فیلم‌نامه‌نویس، جستارنویس و فیلم‌ساز تجربی فرانسوی بود. فیلم‌نامهٔ او برای فیلم هیروشیما عشق من (۱۹۵۹) نامزدی جایزه اسکار بهترین فیلم‌نامه غیراقتباسی را در مراسم جوایز اسکار برایش به ارمغان آورد.', '1911', '1996', 'فرانسه', 'Marguerite Duras', 'https://fa.wikipedia.org/wiki/%D9%85%D8%A7%D8%B1%DA%AF%D8%B1%DB%8C%D8%AA_%D8%AF%D9%88%D8%B1%D8%A7%D8%B3', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- سوزان گلسپل (playwright | Q468667)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('سوزان گلسپل', public.normalize_farsi_text('سوزان گلسپل'), 'playwright', 'سوزان گلسپل یک خبرنگار اهل ایالات متحده آمریکا بود.', '1876', '1948', 'ایالات متحده آمریکا', 'Susan Glaspell', 'https://fa.wikipedia.org/wiki/%D8%B3%D9%88%D8%B2%D8%A7%D9%86_%DA%AF%D9%84%D8%B3%D9%BE%D9%84', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- مورگان لوید مالکوم (playwright | Q125365147)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('مورگان لوید مالکوم', public.normalize_farsi_text('مورگان لوید مالکوم'), 'playwright', 'مورگان لوید مالکم یک نویسنده انگلیسی برنده جایزه اولیویئر است.', '1980', NULL, 'بریتانیا', 'Morgan Lloyd Malcolm', 'https://fa.wikipedia.org/wiki/%D9%85%D9%88%D8%B1%DA%AF%D8%A7%D9%86_%D9%84%D9%88%DB%8C%D8%AF_%D9%85%D8%A7%D9%84%DA%A9%D9%88%D9%85', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- ریچارد فورمن (playwright | Q2149500)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('ریچارد فورمن', public.normalize_farsi_text('ریچارد فورمن'), 'playwright', 'ریچارد فورمن کارگردان، نمایشنامه‌نویس و نویسنده آمریکایی صاحب‌سبک بود. او بنیان‌گذار کمپانی و جریان تئاتر آنتولوجیکال-هیستریک تیتر می‌باشد. این جریان که بیشتر شامل تولیدات کمپانی تئاتری است که به فارسی تئاتر هستی‌شناختی-متشنج هم ترجمه شده‌است، اجراهایی است که خود ریچارد فورمن و گروهش از اواسط دهه شصت میلادی در ساختمان…', '1937', '2025', 'ایالات متحده آمریکا', 'Richard Foreman', 'https://fa.wikipedia.org/wiki/%D8%B1%DB%8C%DA%86%D8%A7%D8%B1%D8%AF_%D9%81%D9%88%D8%B1%D9%85%D9%86', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- میشل دویچ (playwright | Q48756547)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('میشل دویچ', public.normalize_farsi_text('میشل دویچ'), 'playwright', NULL, '1924', '1996', 'فرانسه', 'Michel Deutsch', NULL, NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- واتسلاو هاول (playwright | Q36233)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('واتسلاو هاول', public.normalize_farsi_text('واتسلاو هاول'), 'playwright', 'واتسلاف هاول سیاستمدار اهل پراگ، واپسین رئیس‌جمهور کشور چکسلواکی سابق و اولین رئیس‌جمهور جمهوری چک بود. او همچنین نمایش‌نامه‌نویس و نویسنده بود. کتاب مشهور قدرت بی‌قدرتان از اوست.', '1936', '2011', 'چکسلواکی، جمهوری چک', 'Václav Havel', 'https://fa.wikipedia.org/wiki/%D9%88%D8%A7%D8%AA%D8%B3%D9%84%D8%A7%D9%81_%D9%87%D8%A7%D9%88%D9%84', 'https://www.vaclavhavel.cz')
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- ماری اندیای (playwright | Q237106)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('ماری اندیای', public.normalize_farsi_text('ماری اندیای'), 'playwright', 'ماری اِندیای نویسندهٔ فرانسوی سنگالی‌تبار برنده گنکور معتبرترین جایزهٔ ادبیات سال کشور فرانسه در سال ۲۰۰۹ است. ماری اِندیای همچنین نخستین زنی‌است که از سال ۱۹۹۸ تا به امروز جایزهٔ گنکور را به خانه می‌برد. وی نخستین زن سیاه‌پوستی است که در تاریخ ۱۰۶ سالهٔ گنکور این جایزهٔ فرانسوی را از آن خود کرده‌است.', '1967', NULL, 'فرانسه', 'Marie NDiaye', 'https://fa.wikipedia.org/wiki/%D9%85%D8%A7%D8%B1%DB%8C_%D8%A7%D9%86%E2%80%8C%D8%AF%DB%8C%D8%A7%DB%8C%D9%87', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- میلان کوندرا (playwright | Q93166)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('میلان کوندرا', public.normalize_farsi_text('میلان کوندرا'), 'playwright', 'میلان کوندِرا نویسنده اهل جمهوری چک بود. او از سال ۱۹۷۵ به فرانسه تبعید شد و در سال ۱۹۸۱ به تابعیت آن کشور درآمد. او خود را نویسنده‌ای فرانسوی می‌دانست. او پس از نوشتن رمان جاودانگی به زبان چکی در دهه ۱۹۹۰ (میلادی) کوشش می‌کرد تا واسطه مترجم را حذف کند و مستقیماً به فرانسه بنویسد.', '1929', '2023', 'فرانسه، جمهوری چک، چکسلواکی، بدون تابعیت', 'Milan Kundera', 'https://fa.wikipedia.org/wiki/%D9%85%DB%8C%D9%84%D8%A7%D9%86_%DA%A9%D9%88%D9%86%D8%AF%D8%B1%D8%A7', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- رونالد ریبمن (playwright | Q7365221)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('رونالد ریبمن', public.normalize_farsi_text('رونالد ریبمن'), 'playwright', 'رونالد یرت ریبمن نویسنده، شاعر و نمایشنامه‌نویس امریکایی متولد ۲۸ مه ۱۹۳۲ و اهل شهر نیویورک است، ابتدا در کالج بروکلین و سپس در دانشگاه ادبیات پیتسبرگ تحصیل و مدرک دکترای خود را در رشته ادبیات انگلیسی از همان دانشگاه دریافت کرده است.', '1932', '2025', 'ایالات متحده آمریکا', 'Ronald Ribman', 'https://fa.wikipedia.org/wiki/%D8%B1%D9%88%D9%86%D8%A7%D9%84%D8%AF_%D8%B1%DB%8C%D8%A8%D9%85%D9%86', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- ژان کلود وان ایتالی (playwright | Q1684789)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('ژان کلود وان ایتالی', public.normalize_farsi_text('ژان کلود وان ایتالی'), 'playwright', 'ژان کلود وان ایتالی نمایشنامه‌نویس و آموزگار اهل ایالات متحده آمریکا است. او برندهٔ جوایزی همچون کمک‌هزینه گوگنهایم، جایزه اوبی و جایزه دراما دسک شده‌است. او بیش از هرچیز با نمایش آمریکا هورا شناخته می‌شود که نمایشی ضد جنگ ویتنام بود.', '1936', '2021', 'ایالات متحده آمریکا، بلژیک', 'Jean-Claude van Itallie', 'https://fa.wikipedia.org/wiki/%DA%98%D8%A7%D9%86_%DA%A9%D9%84%D9%88%D8%AF_%D9%88%D8%A7%D9%86_%D8%A7%DB%8C%D8%AA%D8%A7%D9%84%DB%8C', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- وندی واسراستاین (playwright | Q450050)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('وندی واسراستاین', public.normalize_farsi_text('وندی واسراستاین'), 'playwright', 'وندی واسرستاین یک فیلم‌نامه‌نویس اهل ایالات متحده آمریکا بود.', '1950', '2006', 'ایالات متحده آمریکا', 'Wendy Wasserstein', 'https://fa.wikipedia.org/wiki/%D9%88%D9%86%D8%AF%DB%8C_%D9%88%D8%A7%D8%B3%D8%B1%D8%B3%D8%AA%D8%A7%DB%8C%D9%86', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- ژان پیر سارازاک (playwright | Q3169746)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('ژان پیر سارازاک', public.normalize_farsi_text('ژان پیر سارازاک'), 'playwright', NULL, '1946', NULL, 'فرانسه', 'Jean-Pierre Sarrazac', 'https://en.wikipedia.org/wiki/Jean-Pierre_Sarrazac', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- ژان میشل ریب (playwright | Q3168126)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('ژان میشل ریب', public.normalize_farsi_text('ژان میشل ریب'), 'playwright', 'ژان-میشل ریب نمایشنامه نویس، فیلمنامه‌نویس، کارگردان تئاتر، فیلمساز و بازیگر فرانسوی است. از سال ۲۰۰۲ او مدیر عامل تئاتر دو روند پوینت است.', '1946', NULL, 'فرانسه', 'Jean-Michel Ribes', 'https://fa.wikipedia.org/wiki/%DA%98%D8%A7%D9%86-%D9%85%DB%8C%D8%B4%D9%84_%D8%B1%DB%8C%D8%A8', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- وجدی معوض (playwright | Q733091)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('وجدی معوض', public.normalize_farsi_text('وجدی معوض'), 'playwright', 'وجدی معود ، متولد سال ۱۹۶۸در شهر دیرالقمر لبنان، نویسنده، هنرپیشه و کارگردان لبنانی/کانادایی است.', '1968', NULL, 'لبنان، کانادا', 'Wajdi Mouawad', 'https://fa.wikipedia.org/wiki/%D9%88%D8%AC%D8%AF%DB%8C_%D9%85%D8%B9%D9%88%D8%B6', 'http://www.wajdimouawad.fr/')
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- پیر نوت (playwright | Q3386453)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('پیر نوت', public.normalize_farsi_text('پیر نوت'), 'playwright', NULL, '1969', NULL, 'فرانسه', 'Pierre Notte', NULL, NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- بهروز غریب‌پور (playwright | Q37450)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('بهروز غریب‌پور', public.normalize_farsi_text('بهروز غریب‌پور'), 'playwright', 'بهروز غریب‌پور نویسنده، کارگردان تئاتر و سینما و استاد نمایش عروسکی و نیز مدیرِ فرهنگیِ ایرانی است. وی از ۱۳۴۶ تاکنون بیش از ۵۰ نمایش و اپرای عروسکی را طراحی و کارگردانی کرده و بیش از ۲۰ اثر نوشته و ترجمه در کارنامه او به جای مانده است.', '۱۳۲۹', NULL, 'ایران', 'Behruz Gharibpur', 'https://fa.wikipedia.org/wiki/%D8%A8%D9%87%D8%B1%D9%88%D8%B2_%D8%BA%D8%B1%DB%8C%D8%A8%E2%80%8C%D9%BE%D9%88%D8%B1', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- علی نصیریان (playwright | Q4725088)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('علی نصیریان', public.normalize_farsi_text('علی نصیریان'), 'playwright', 'علی نصیریان بازیگر، نمایشنامه‌نویس و کارگردان سینما، تئاتر و تلویزیون اهل ایران است. او در سال ۱۳۸۰ به‌عنوان چهره ماندگار ایرانی در رشتهٔ بازیگری شناخته شد و نشان درجه یک هنری را دریافت کرد.', '۱۳۱۴', NULL, 'ایران', 'Ali Nassirian', 'https://fa.wikipedia.org/wiki/%D8%B9%D9%84%DB%8C_%D9%86%D8%B5%DB%8C%D8%B1%DB%8C%D8%A7%D9%86', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- لین ناتج (playwright | Q541910)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('لین ناتج', public.normalize_farsi_text('لین ناتج'), 'playwright', 'لین ناتیج, نویسنده و نمایش‌نامه‌نویس آمریکایی است. او نخستین زنی است که دو بار برنده جایزه ادبی پولیتزر یکی در سال ۲۰۰۹ بخاطر نمایشنامه «ویران شده» (Ruins)؛ که مبارزه زنان کنگو را برای بقا نشان می‌دهد، و دیگری در سال ۲۰۱۷ برای نمایشنامه «عرق» (sweat)؛', '1964', NULL, 'ایالات متحده آمریکا', 'Lynn Nottage', 'https://fa.wikipedia.org/wiki/%D9%84%DB%8C%D9%86_%D9%86%D8%A7%D8%AA%DB%8C%D8%AC', 'http://www.lynnnottage.net/')
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- محمود دولت‌آبادی (playwright | Q1373235)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('محمود دولت‌آبادی', public.normalize_farsi_text('محمود دولت‌آبادی'), 'playwright', 'محمود دولت‌آبادی نویسنده اهل ایران است. رمان ده‌جلدیِ کلیدر نام‌آورترین اثر اوست. برخی از آثار دولت‌آبادی به چندین زبانِ باختری و خاوری برگردانده شده و به چاپ رسیده‌اند. داستانِ بیشترِ نوشته‌های دولت‌آبادی در روستاهای خراسان رخ می‌دهد و راوی رنج و محنت روستاییان شرق ایران است.', '۱۳۱۹', NULL, 'ایران', 'Mahmoud Dowlatabadi', 'https://fa.wikipedia.org/wiki/%D9%85%D8%AD%D9%85%D9%88%D8%AF_%D8%AF%D9%88%D9%84%D8%AA%E2%80%8C%D8%A2%D8%A8%D8%A7%D8%AF%DB%8C', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- تانکرد دورست (playwright | Q77468)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('تانکرد دورست', public.normalize_farsi_text('تانکرد دورست'), 'playwright', NULL, '1925', '2017', 'آلمان', 'Tankred Dorst', 'https://en.wikipedia.org/wiki/Tankred_Dorst', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- یانوش گلوواتسکی (playwright | Q1683054)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('یانوش گلوواتسکی', public.normalize_farsi_text('یانوش گلوواتسکی'), 'playwright', 'یانوش گووواتسکی فیلم‌نامه‌نویس، نویسنده، و نمایشنامه‌نویس اهل لهستان بود.', '1938', '2017', 'ایالات متحده آمریکا، لهستان', 'Janusz Głowacki', 'https://fa.wikipedia.org/wiki/%DB%8C%D8%A7%D9%86%D9%88%D8%B4_%DA%AF%D9%88%D9%88%D9%88%D8%A7%D8%AA%D8%B3%DA%A9%DB%8C', 'http://www.januszglowacki.com/')
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- الکساندر آستروفسکی (playwright | Q171976)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('الکساندر آستروفسکی', public.normalize_farsi_text('الکساندر آستروفسکی'), 'playwright', 'آلکساندر نیکالایویچ آستروفسکی ، نمایش‌نامه‌نویس روس.', '1823', '1886', 'امپراتوری روسیه', 'Alexander Ostrovsky', 'https://fa.wikipedia.org/wiki/%D8%A2%D9%84%DA%A9%D8%B3%D8%A7%D9%86%D8%AF%D8%B1_%D8%A2%D8%B3%D8%AA%D8%B1%D9%88%D9%81%D8%B3%DA%A9%DB%8C', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- تی. اس. الیوت (playwright | Q37767)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('تی. اس. الیوت', public.normalize_farsi_text('تی. اس. الیوت'), 'playwright', 'تی. اِس. اِلیوت با نام کامل توماس استرنز الیوت شاعر، نمایشنامه‌نویس، منتقد ادبی و ویراستار آمریکایی-بریتانیایی بود. او با آثاری چون «خراب آباد» (۱۹۲۲) که به فارسی به نام‌های سرزمین هرز، بیابان برهوت و سرزمین بی‌حاصل نیر ترجمه شده است، و «چهار کوارتت» (۱۹۴۳)، از پیشتازان بزرگ جنبش نوسازی و مدرنیسم شعر غربی به‌شمار…', '1888', '1965', 'ایالات متحده آمریکا، بریتانیا', 'T. S. Eliot', 'https://fa.wikipedia.org/wiki/%D8%AA%DB%8C._%D8%A7%D8%B3._%D8%A7%D9%84%DB%8C%D9%88%D8%AA', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- کارل چاپک (playwright | Q155855)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('کارل چاپک', public.normalize_farsi_text('کارل چاپک'), 'playwright', 'کارل چاپک یکی از نویسندگان چک در سده بیستم است. واژهٔ ربات برای اولین بار در اثری از این نویسنده به کار برده شده است.', '1890', '1938', 'سیسلتنیا، چکسلواکی', 'Karel Čapek', 'https://fa.wikipedia.org/wiki/%DA%A9%D8%A7%D8%B1%D9%84_%DA%86%D8%A7%D9%BE%DA%A9', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- فردریش دورنمات (playwright | Q23481)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('فردریش دورنمات', public.normalize_farsi_text('فردریش دورنمات'), 'playwright', 'فریدریش دورنمات نمایشنامه‌نویس و رمان‌نویس برجسته سوئیسی در پنجم ژانویه ۱۹۲۱ در یکی از روستاهای اطراف شهر برن در کشور سوئیس متولد شد. پدر دورنمات کشیشی معتقد و متدین و پدربزرگش شاعری بذله‌گو و سرشناس بود که به خاطر شعرهای انتقادآمیز سیاسی که می‌سرود به او لقب شاعر سیاسی پرخاشجو داده بودند.', '1921', '1990', 'سوئیس', 'Friedrich Dürrenmatt', 'https://fa.wikipedia.org/wiki/%D9%81%D8%B1%DB%8C%D8%AF%D8%B1%DB%8C%D8%B4_%D8%AF%D9%88%D8%B1%D9%86%D9%85%D8%A7%D8%AA', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- گونتر گراس (playwright | Q6538)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('گونتر گراس', public.normalize_farsi_text('گونتر گراس'), 'playwright', 'گونتر ویلهلم گراس نویسنده، مجسمه‌ساز و نقاش آلمانی بود. او عضو برجسته گروه ۴۷ و از نویسندگان بزرگ و معروف آلمان بود. گونتر گراس بازتاب صدای نسلی از آلمانها بود که در زمان سلطه نازیسم بزرگ شده بودند. او خود را روایتگر تاریخ از نگاه پایین‌دستی‌ها می‌دانست.', '1927', '2015', 'شهر آزاد دانتسیگ، آلمان', 'Günter Grass', 'https://fa.wikipedia.org/wiki/%DA%AF%D9%88%D9%86%D8%AA%D8%B1_%DA%AF%D8%B1%D8%A7%D8%B3', 'https://www.grass-stiftung.de/')
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- نیلو کروز (playwright | Q535258)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('نیلو کروز', public.normalize_farsi_text('نیلو کروز'), 'playwright', 'نیلو کروز یک فیلم‌نامه‌نویس اهل ایالات متحده آمریکا است.', '1960', NULL, 'ایالات متحده آمریکا، کوبا', 'Nilo Cruz', 'https://fa.wikipedia.org/wiki/%D9%86%DB%8C%D9%84%D9%88_%DA%A9%D8%B1%D9%88%D8%B2', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- ژان کلود کری‌یر (playwright | Q551429)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('ژان کلود کری‌یر', public.normalize_farsi_text('ژان کلود کری‌یر'), 'playwright', 'ژان-کلود کاریِر \ka.rjɛr\ فیلم‌نامه‌نویس و بازیگر فرانسوی بود. او همچنین در چندین فیلم نیز بازی کرد. او رئیس مدرسه عالی تصویر و صدای فرانسه بود و در سال ۱۹۸۱ جزو هیئت داوران جشنوارهٔ کن بود. کاریر همکاری طولانی‌مدتی با لوییس بونوئل داشت.', '1931', '2021', 'فرانسه', 'Jean-Claude Carrière', 'https://fa.wikipedia.org/wiki/%DA%98%D8%A7%D9%86-%DA%A9%D9%84%D9%88%D8%AF_%DA%A9%D8%A7%D8%B1%DB%8C%D8%B1', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- ایاکووس کامپانلیس (playwright | Q701802)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('ایاکووس کامپانلیس', public.normalize_farsi_text('ایاکووس کامپانلیس'), 'playwright', 'ایاکووس کامبانلیس شاعر یونانی، نمایشنامه نویس، فیلم نامه نویس، متن ترانه و رمان‌نویس یونانی بود.', '1921', '2011', 'یونان', 'Iakovos Kambanelis', 'https://fa.wikipedia.org/wiki/%D8%A7%DB%8C%D8%A7%DA%A9%D9%88%D9%88%D8%B3_%DA%A9%D8%A7%D9%85%D8%A8%D8%A7%D9%86%D9%84%DB%8C%D8%B3', 'http://www.kambanellis.gr')
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- الکساندر دولاپتولیر (playwright | Q2834188)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('الکساندر دولاپتولیر', public.normalize_farsi_text('الکساندر دولاپتولیر'), 'playwright', NULL, '1971', NULL, 'فرانسه', 'Alexandre de La Patellière', NULL, NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- ماتیو دولاپورت (playwright | Q3299877)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('ماتیو دولاپورت', public.normalize_farsi_text('ماتیو دولاپورت'), 'playwright', NULL, '1971', NULL, 'فرانسه', 'Matthieu Delaporte', NULL, NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- ژان ژیرودو (playwright | Q309974)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('ژان ژیرودو', public.normalize_farsi_text('ژان ژیرودو'), 'playwright', 'ژان ژیرودو رمان‌نویس، مقاله‌نویس، نمایش‌نامه نویس و دیپلمات قرن نوزدهم میلادی اهل فرانسه بود. از آثار او می‌توان به «جنگ تروآ به وقوع نخواهد پیوست» اشاره کرد.', '1882', '1944', 'فرانسه', 'Jean Giraudoux', 'https://fa.wikipedia.org/wiki/%DA%98%D8%A7%D9%86_%DA%98%DB%8C%D8%B1%D9%88%D8%AF%D9%88', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- یوهان سیگوریونسان (playwright | Q1715036)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('یوهان سیگوریونسان', public.normalize_farsi_text('یوهان سیگوریونسان'), 'playwright', NULL, '1880', '1919', 'ایسلند', 'Jóhann Sigurjónsson', 'https://en.wikipedia.org/wiki/J%C3%B3hann_Sigurj%C3%B3nsson', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- پتر وایس (playwright | Q1385015)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('پتر وایس', public.normalize_farsi_text('پتر وایس'), 'playwright', NULL, '1984', NULL, 'آلمان', 'Peter Weiss', NULL, NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- یوگنی شوارتس (playwright | Q268111)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('یوگنی شوارتس', public.normalize_farsi_text('یوگنی شوارتس'), 'playwright', NULL, '1896', '1958', 'امپراتوری روسیه، اتحاد جماهیر شوروی', 'Evgeny Shvarts', 'https://en.wikipedia.org/wiki/Evgeny_Schwartz', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- کوان هان چینگ (playwright | Q28777)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('کوان هان چینگ', public.normalize_farsi_text('کوان هان چینگ'), 'playwright', NULL, '1210', '1298', 'دودمان یوآن، دودمان کین', 'Guan Hanqing', 'https://en.wikipedia.org/wiki/Guan_Hanqing', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- سالواتوره کامارانو (playwright | Q343560)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('سالواتوره کامارانو', public.normalize_farsi_text('سالواتوره کامارانو'), 'playwright', 'سالوادور کامارانو اپرانامه‌نویس و نمایشنامه‌نویس ایتالیایی متولد شهر ناپل بود. او بیش تر برای نوشتن متن لوچیا دی لامرمور برای گائتانو دونیزتی شناخته شده‌است.', '1801', '1852', 'پادشاهی دو سیسیلی', 'Salvadore Cammarano', 'https://fa.wikipedia.org/wiki/%D8%B3%D8%A7%D9%84%D9%88%D8%A7%D8%AF%D9%88%D8%B1_%DA%A9%D8%A7%D9%85%D8%A7%D8%B1%D8%A7%D9%86%D9%88', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- پیتر شفر (playwright | Q318188)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('پیتر شفر', public.normalize_farsi_text('پیتر شفر'), 'playwright', 'پیتر شِـفر فیلم‌نامه‌نویس و نمایش‌نامه‌نویس اهل بریتانیا بود.', '1926', '2016', 'بریتانیا، پادشاهی متحد بریتانیای کبیر و ایرلند', 'Peter Shaffer', 'https://fa.wikipedia.org/wiki/%D9%BE%DB%8C%D8%AA%D8%B1_%D8%B4%DB%8C%D9%81%D8%B1', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- ماریا ایرنه فورنس (playwright | Q959128)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('ماریا ایرنه فورنس', public.normalize_farsi_text('ماریا ایرنه فورنس'), 'playwright', NULL, '1930', '2018', 'ایالات متحده آمریکا، کوبا', 'María Irene Fornés', 'https://en.wikipedia.org/wiki/Mar%C3%ADa_Irene_Forn%C3%A9s', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- گورگن خانجیان (playwright | Q13052591)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('گورگن خانجیان', public.normalize_farsi_text('گورگن خانجیان'), 'playwright', 'گورگن وازگنی خانجیان رمان‌نویس، نمایشنامه‌نویس، مترجم و ویراستار اهل ارمنستان است.', '1950', NULL, 'اتحاد جماهیر شوروی، ارمنستان', 'Gurgen Khanjyan', 'https://fa.wikipedia.org/wiki/%DA%AF%D9%88%D8%B1%DA%AF%D9%86_%D8%AE%D8%A7%D9%86%D8%AC%DB%8C%D8%A7%D9%86', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- جووانی ورگا (playwright | Q271814)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('جووانی ورگا', public.normalize_farsi_text('جووانی ورگا'), 'playwright', 'جووانی کارملو ورگا ‏ نویسنده ایتالیایی و بنیان‌گذار مکتب ادبی «وریسم» یا واقع‌گری محض است.', '1840', '1922', 'پادشاهی ایتالیا', 'Giovanni Verga', 'https://fa.wikipedia.org/wiki/%D8%AC%D9%88%D9%88%D8%A7%D9%86%DB%8C_%D9%88%D8%B1%DA%AF%D8%A7', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- بوتو اشتراوس (playwright | Q60955)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('بوتو اشتراوس', public.normalize_farsi_text('بوتو اشتراوس'), 'playwright', NULL, '1944', NULL, 'آلمان', 'Botho Strauss', 'https://en.wikipedia.org/wiki/Botho_Strauss', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- ساناز بیان (playwright | Q31067741)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('ساناز بیان', public.normalize_farsi_text('ساناز بیان'), 'playwright', 'ساناز بیان نمایشنامه‌نویس، کارگردان تئاتر ایرانی است. او دارای کارشناسی ادبیات نمایشی از دانشکده هنر و معماری دانشگاه آزاد اسلامی است. او در سال ۱۳۷۲ در مسابقه جهانی نقاشی یونسکو و یونیسف با عنوان زلزله و آمادگی رتبهٔ برتر را کسب کرد.', '۱۳۶۲', NULL, 'ایران', 'Sanaz Bayan', 'https://fa.wikipedia.org/wiki/%D8%B3%D8%A7%D9%86%D8%A7%D8%B2_%D8%A8%DB%8C%D8%A7%D9%86', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- عباس شادروان (playwright | Q17992676)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('عباس شادروان', public.normalize_farsi_text('عباس شادروان'), 'playwright', 'عباس شادروان بازیگر تئاتر، سینما و تلویزیون اهل ایران است. وی دارای مدرک کارشناسی بازیگری، کارگردانی از دانشکده هنرهای زیبای دانشگاه تهران و تحصیلات تکمیلی علوم تئاتراز دانشکده انستیتو سینما ـ تئاتر دانشگاه کلن آلمان است.', '۱۳۳۵', NULL, 'ایران', 'Abbas Shadravan', 'https://fa.wikipedia.org/wiki/%D8%B9%D8%A8%D8%A7%D8%B3_%D8%B4%D8%A7%D8%AF%D8%B1%D9%88%D8%A7%D9%86', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- اسماعیل خلج (playwright | Q5732063)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('اسماعیل خلج', public.normalize_farsi_text('اسماعیل خلج'), 'playwright', 'اسماعیل خلج نمایشنامه‌نویس و کارگردان و بازیگر صاحب سبک ایرانی است. مهم‌ترین دست‌آورد خلج، دراماتیزه کردن زبان لایه‌های فقیر و حاشیه‌نشین شهری در دهه‌های چهل و پنجاه است.', '۱۳۱۵', NULL, 'ایران', 'Esmaeel Khalaj', 'https://fa.wikipedia.org/wiki/%D8%A7%D8%B3%D9%85%D8%A7%D8%B9%DB%8C%D9%84_%D8%AE%D9%84%D8%AC', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- داوود فتحعلی بیگی (playwright | Q31070313)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('داوود فتحعلی بیگی', public.normalize_farsi_text('داوود فتحعلی بیگی'), 'playwright', 'داوود فتحعلی بیگی بازیگر اهل ایران است.', '۱۳۲۹', NULL, 'ایران', 'Davood Fathalibeigi', 'https://fa.wikipedia.org/wiki/%D8%AF%D8%A7%D9%88%D9%88%D8%AF_%D9%81%D8%AA%D8%AD%D8%B9%D9%84%DB%8C%E2%80%8C%D8%A8%DB%8C%DA%AF%DB%8C', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- ایوب آقاخانی (playwright | Q5962349)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('ایوب آقاخانی', public.normalize_farsi_text('ایوب آقاخانی'), 'playwright', 'ایوب آقاخانی نمایشنامه‌نویس، کارگردان، بازیگر تئاتر، سینما و تلویزیون، گوینده کتاب صوتی، مترجم و مدرس دانشگاه اهل ایران است. او عضو هیئت علمی و مدیر گروه نمایش و ادبیات نمایشی دانشگاه بین‌المللی سوره است.', NULL, NULL, 'ایران', 'Ayoub Aghakhani', 'https://fa.wikipedia.org/wiki/%D8%A7%DB%8C%D9%88%D8%A8_%D8%A2%D9%82%D8%A7%D8%AE%D8%A7%D9%86%DB%8C', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- محمود کیانوش (playwright | Q5956571)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('محمود کیانوش', public.normalize_farsi_text('محمود کیانوش'), 'playwright', 'محمود کیانوش شاعر و نویسنده ایرانی بود. او را پدر شعر کودک فارسی می‌نامند.', '۱۳۱۳', '۱۴۰۰', 'ایران', 'Mahmud Kianush', 'https://fa.wikipedia.org/wiki/%D9%85%D8%AD%D9%85%D9%88%D8%AF_%DA%A9%DB%8C%D8%A7%D9%86%D9%88%D8%B4', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- ژان کوکتو (playwright | Q83158)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('ژان کوکتو', public.normalize_farsi_text('ژان کوکتو'), 'playwright', 'ژان موریس اوژن کلمان کوکتو شاعر، نقاش، فیلم‌ساز، نمایشنامه نویس و کارگردان فرانسوی بود.', '1889', '1963', 'فرانسه', 'Jean Cocteau', 'https://fa.wikipedia.org/wiki/%DA%98%D8%A7%D9%86_%DA%A9%D9%88%DA%A9%D8%AA%D9%88', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- جواد ذوالفقاری (playwright | Q134484748)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('جواد ذوالفقاری', public.normalize_farsi_text('جواد ذوالفقاری'), 'playwright', 'جواد ذوالفقاری مترجم، نمایشنامه‌نویس، کارگردان تئاتر و تئاتر عروسکی و مدرس دانشگاه بود.', '۱۳۳۱', '۱۳۹۰', 'ایران', 'Javad Zolfaghari', 'https://fa.wikipedia.org/wiki/%D8%AC%D9%88%D8%A7%D8%AF_%D8%B0%D9%88%D8%A7%D9%84%D9%81%D9%82%D8%A7%D8%B1%DB%8C', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- نینا رین (playwright | Q7038086)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('نینا رین', public.normalize_farsi_text('نینا رین'), 'playwright', 'نینا رین کارگردان نمایش اهل بریتانیا است.', '1975', NULL, 'بریتانیا', 'Nina Raine', 'https://fa.wikipedia.org/wiki/%D9%86%DB%8C%D9%86%D8%A7_%D8%B1%DB%8C%D9%86', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- ماریوو (playwright | Q49478)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('ماریوو', public.normalize_farsi_text('ماریوو'), 'playwright', 'پیر کارله دو شامبلن دو ماریوو ، معروف به ماریوو ، نمایش‌نامه‌نویس معروف قرن هجدهم فرانسه است.', '1688', '1763', 'فرانسه', 'Pierre de Marivaux', 'https://fa.wikipedia.org/wiki/%D9%BE%DB%8C%D8%B1_%D8%AF%D9%88_%D9%85%D8%A7%D8%B1%DB%8C%D9%88%D9%88', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- رابرت آیک (playwright | Q24996641)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('رابرت آیک', public.normalize_farsi_text('رابرت آیک'), 'playwright', NULL, '1986', NULL, 'بریتانیا', 'Robert Icke', 'https://en.wikipedia.org/wiki/Robert_Icke', 'https://roberticke.com/')
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- پیر کورنی (playwright | Q747)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('پیر کورنی', public.normalize_farsi_text('پیر کورنی'), 'playwright', 'پی‌یر کورنِی تراژدی‌نویس مشهور فرانسوی است که همراه با ژان راسین و مولیر از درام‌نویسان بزرگ قرن هفدهمِ فرانسه به‌شمار می‌آید. از او به عنوان بنیان‌گذار تراژدی فرانسوی یاد شده‌است.', '1606', '1684', 'پادشاهی فرانسه', 'Pierre Corneille', 'https://fa.wikipedia.org/wiki/%D9%BE%DB%8C%E2%80%8C%DB%8C%D8%B1_%DA%A9%D9%88%D8%B1%D9%86%DB%8C', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- نیکلای گوگول (playwright | Q43718)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('نیکلای گوگول', public.normalize_farsi_text('نیکلای گوگول'), 'playwright', 'نیکلای واسیلیِویچ گوگول ‏ (۱۸۰۹–۱۸۵۲) نویسندهٔ بزرگ روس بود. گوگول بنیان‌گذار سبک رئالیسم انتقادی در ادبیات روسی و یکی از بزرگ‌ترین طنزپردازان جهان است.', '1809', '1852', 'امپراتوری روسیه', 'Nikolai Gogol', 'https://fa.wikipedia.org/wiki/%D9%86%DB%8C%DA%A9%D9%84%D8%A7%DB%8C_%DA%AF%D9%88%DA%AF%D9%88%D9%84', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- پتر هاندکه (playwright | Q44107)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('پتر هاندکه', public.normalize_farsi_text('پتر هاندکه'), 'playwright', 'پیتر هانتکه آلمانی: [ˈhantkə] نویسنده و نمایشنامه‌نویس پیشرو (آوان-گارد) اتریشی و برنده جایزه نوبل ادبیات ۲۰۱۹ است.', '1942', NULL, 'اتریش', 'Peter Handke', 'https://fa.wikipedia.org/wiki/%D9%BE%DB%8C%D8%AA%D8%B1_%D9%87%D8%A7%D9%86%D8%AA%DA%A9%D9%87', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- جرج برنارد شاو (playwright | Q19185)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('جرج برنارد شاو', public.normalize_farsi_text('جرج برنارد شاو'), 'playwright', 'جرج برنارد شاو ، که به اصرار خود با نام برنارد شاو شناخته می‌شود، نمایشنامه‌نویس، منتقد ادبی، اهل جدل و کنشگر سیاسی اهل ایرلند بود. او ۶۰ نمایشنامه از خود به جای گذاشت که از برجسته‌ترین آن‌ها می‌توان به مردی و ابرمرد (۱۹۰۲)، پیگمالیون (۱۹۱۳) و ژاندارک (۱۹۲۳) اشاره کرد.', '1856', '1950', 'بریتانیا، ایرلند', 'George Bernard Shaw', 'https://fa.wikipedia.org/wiki/%D8%AC%D8%B1%D8%AC_%D8%A8%D8%B1%D9%86%D8%A7%D8%B1%D8%AF_%D8%B4%D8%A7%D9%88', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- الکساندر سوخوو-کوبیلین (playwright | Q2640236)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('الکساندر سوخوو-کوبیلین', public.normalize_farsi_text('الکساندر سوخوو-کوبیلین'), 'playwright', 'آلکساندر واسیلیویچ سوخاوو-کابیلین یک نمایش‌نامه‌نویس روس بود.', '1817', '1903', 'امپراتوری روسیه', 'Aleksandr Sukhovo-Kobylin', 'https://fa.wikipedia.org/wiki/%D8%A2%D9%84%DA%A9%D8%B3%D8%A7%D9%86%D8%AF%D8%B1_%D8%B3%D9%88%D8%AE%D8%A7%D9%88%D9%88-%DA%A9%D8%A7%D8%A8%DB%8C%D9%84%DB%8C%D9%86', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- لئونید آندری‌یف (playwright | Q310866)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('لئونید آندری‌یف', public.normalize_farsi_text('لئونید آندری‌یف'), 'playwright', 'لئونید نیکلایویچ آندریف به روسی:Леони́д Никола́евич Андре́ев؛ ۲۱ اوت ۱۸۷۱–۱۲ سپتامبر ۱۹۱۹) یک نمایشنامه‌نویس و نویسندهٔ رمان و داستان کوتاه اهل روسیه بود که او را به عنوان پدر اکسپرسیونیسم ادبیات روسی می‌شناسند. او یکی از با استعدادترین و پرکارترین نمایندگان عصر نقره‌ای بود.', '1871', '1919', 'امپراتوری روسیه', 'Leonid Andreyev', 'https://fa.wikipedia.org/wiki/%D9%84%D8%A6%D9%88%D9%86%DB%8C%D8%AF_%D8%A2%D9%86%D8%AF%D8%B1%DB%8C%D9%81', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- فرناندو پسوا (playwright | Q173481)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('فرناندو پسوا', public.normalize_farsi_text('فرناندو پسوا'), 'playwright', 'فرناندو آنتونیو نگورا د سیبرا پسوآ معروف به فرناندو پسوا شاعر، نویسنده و همچنین مترجم و منتقد پرتغالی است. منتقدان، وی را تأثیرگذارترین نویسنده جریان‌ساز پرتغالی و از بانیان پست مدرنیسم می‌دانند.', '1888', '1935', 'پرتغال، پادشاهی پرتغال', 'Fernando Pessoa', 'https://fa.wikipedia.org/wiki/%D9%81%D8%B1%D9%86%D8%A7%D9%86%D8%AF%D9%88_%D9%BE%D8%B3%D9%88%D8%A2', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- کتایون حسین‌زاده (translator | Q5946952)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('کتایون حسین‌زاده', public.normalize_farsi_text('کتایون حسین‌زاده'), 'translator', 'کتایون حسین‌زاده سلماسی نویسنده و کارگردان تئاتر است. او کارشناسی ادبیات نمایشی را از دانشگاه تهران و کارشناسی ارشد ادبیات نمایشی را از دانشگاه هنر دریافت کرده‌است و سپس دکتری فیلولوژی (تبارشناسی) را از دانشگاه ملی تاجیکستان (مسکو) دریافت کرده‌است.', NULL, NULL, 'ایران', 'Katayun Hosseinzadeh', 'https://fa.wikipedia.org/wiki/%DA%A9%D8%AA%D8%A7%DB%8C%D9%88%D9%86_%D8%AD%D8%B3%DB%8C%D9%86%E2%80%8C%D8%B2%D8%A7%D8%AF%D9%87', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- ناهید طباطبایی (translator | Q6400011)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('ناهید طباطبایی', public.normalize_farsi_text('ناهید طباطبایی'), 'translator', 'ناهید طباطبایی نویسنده ایرانی است.', '۱۳۳۷', NULL, 'ایران', 'Nahid Tabatabaei', 'https://fa.wikipedia.org/wiki/%D9%86%D8%A7%D9%87%DB%8C%D8%AF_%D8%B7%D8%A8%D8%A7%D8%B7%D8%A8%D8%A7%DB%8C%DB%8C', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- عباس شادروان (translator | Q17992676)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('عباس شادروان', public.normalize_farsi_text('عباس شادروان'), 'translator', 'عباس شادروان بازیگر تئاتر، سینما و تلویزیون اهل ایران است. وی دارای مدرک کارشناسی بازیگری، کارگردانی از دانشکده هنرهای زیبای دانشگاه تهران و تحصیلات تکمیلی علوم تئاتراز دانشکده انستیتو سینما ـ تئاتر دانشگاه کلن آلمان است.', '۱۳۳۵', NULL, 'ایران', 'Abbas Shadravan', 'https://fa.wikipedia.org/wiki/%D8%B9%D8%A8%D8%A7%D8%B3_%D8%B4%D8%A7%D8%AF%D8%B1%D9%88%D8%A7%D9%86', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- احمد پرهیزی (translator | Q2827451)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('احمد پرهیزی', public.normalize_farsi_text('احمد پرهیزی'), 'translator', NULL, '۱۳۵۷', NULL, 'ایران', 'Ahmad Parhizi', NULL, NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- مسعود خیام (translator | Q5939840)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('مسعود خیام', public.normalize_farsi_text('مسعود خیام'), 'translator', 'مسعود خیام نویسنده و مترجم ایرانی است.', '۱۳۲۶', NULL, 'ایران', 'Masud Khayyam', 'https://fa.wikipedia.org/wiki/%D9%85%D8%B3%D8%B9%D9%88%D8%AF_%D8%AE%DB%8C%D8%A7%D9%85', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- نرگس انتخابی (translator | Q5943746)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('نرگس انتخابی', public.normalize_farsi_text('نرگس انتخابی'), 'translator', 'نرگس انتخابی نویسنده و مترجم ایرانی است. او دارای کارشناسی ارشد زبان آلمانی از دانشگاه هامبورگ آلمان است و در دانشگاه تهران و دانشگاه شهید بهشتی به تدریس زبان‌های انگلیسی و آلمانی می‌پردازد.', NULL, NULL, 'ایران', 'Narges Ekhtihab', 'https://fa.wikipedia.org/wiki/%D9%86%D8%B1%DA%AF%D8%B3_%D8%A7%D9%86%D8%AA%D8%AE%D8%A7%D8%A8%DB%8C', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- چیستا یثربی (translator | Q34401890)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('چیستا یثربی', public.normalize_farsi_text('چیستا یثربی'), 'translator', 'چیستا یثربی فیلمنامه‌نویس، نمایش‌نامه‌نویس، کارگردان تئاتر، منتقد، مترجم، شاعر، ناشر و نویسنده ایرانی است.', '۱۳۴۷', NULL, 'ایران', 'Chista Yasrebi', 'https://fa.wikipedia.org/wiki/%DA%86%DB%8C%D8%B3%D8%AA%D8%A7_%DB%8C%D8%AB%D8%B1%D8%A8%DB%8C', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- حسین پرورش (translator | Q97213651)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('حسین پرورش', public.normalize_farsi_text('حسین پرورش'), 'translator', 'حسین پرورش ، که با نامِ پرویز پرورش نیز شناخته می‌شد، بازیگر اهل ایران بود. او از سال ۱۳۵۲ برای چندین سال استاد دانشگاه در رشتهٔ بازیگری در پردیس هنرهای زیبای دانشگاه تهران بود.', NULL, NULL, 'ایران', 'Hossein Parvaresh', 'https://fa.wikipedia.org/wiki/%D8%AD%D8%B3%DB%8C%D9%86_%D9%BE%D8%B1%D9%88%D8%B1%D8%B4', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- منصوره شریف‌زاده (translator | Q5730368)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('منصوره شریف‌زاده', public.normalize_farsi_text('منصوره شریف‌زاده'), 'translator', 'منصوره شریف‌زاده نویسنده و مترجم ادبیات بزرگسالان ایرانی است. نخستین رمان او با عنوان چنار دالبتی در سال ۱۳۸۱ منتشر شد.', '۱۳۳۲', NULL, 'ایران', 'Mansoureh Sharifzadeh', 'https://fa.wikipedia.org/wiki/%D9%85%D9%86%D8%B5%D9%88%D8%B1%D9%87_%D8%B4%D8%B1%DB%8C%D9%81%E2%80%8C%D8%B2%D8%A7%D8%AF%D9%87', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- عباس جوانمرد (translator | Q20110623)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('عباس جوانمرد', public.normalize_farsi_text('عباس جوانمرد'), 'translator', 'عبّاس جوانمرد بازیگر و کارگردان تئاتر اهل ایران بود. پرآوازه‌ترین بازی او در نقش پهلوان اکبر در نمایشِ پهلوان اکبر می‌میرد (۱۳۴۴) بوده است.', '۱۳۰۸', '۱۳۹۹', 'ایران', 'Abbas Javanmard', 'https://fa.wikipedia.org/wiki/%D8%B9%D8%A8%D8%A7%D8%B3_%D8%AC%D9%88%D8%A7%D9%86%D9%85%D8%B1%D8%AF', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- ترانه برومند (translator | Q30640207)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('ترانه برومند', public.normalize_farsi_text('ترانه برومند'), 'translator', NULL, NULL, NULL, 'ایران', 'Taraneh Boroumand', 'https://en.wikipedia.org/wiki/Taraneh_Boroumand', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- حشمت‌الله کامرانی (translator | Q97207184)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('حشمت‌الله کامرانی', public.normalize_farsi_text('حشمت‌الله کامرانی'), 'translator', 'حشمت‌الله کامرانی مترجم و نویسنده اهل ایران بود.', NULL, NULL, NULL, NULL, 'https://fa.wikipedia.org/wiki/%D8%AD%D8%B4%D9%85%D8%AA%E2%80%8C%D8%A7%D9%84%D9%84%D9%87_%DA%A9%D8%A7%D9%85%D8%B1%D8%A7%D9%86%DB%8C', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- قاسم هاشمی‌نژاد (translator | Q5963531)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('قاسم هاشمی‌نژاد', public.normalize_farsi_text('قاسم هاشمی‌نژاد'), 'translator', 'قاسم هاشمی‌نژاد درویش، نویسنده، شاعر، مصحح،داستان‌نویس، منتقد ادبی، عرفان‌پژوه و مترجم ایرانی بود. او فعالیت ادبی خود را در دههٔ ۱۳۴۰ با نوشتن نقد در مجله فردوسی و نوشتن نقد ادبی در صفحه‌ی عیارسنجی کتاب در روزنامهٔ آیندگان آغاز کرد و در سال ۱۳۵۸ رمان پلیسی را با نام فیل در تاریکی نوشت که مشهورترین اثر وی نیز به‌شمار…', '۱۳۱۹', '۱۳۹۵', 'ایران', 'Ghassem Hashemi Nezhad', 'https://fa.wikipedia.org/wiki/%D9%82%D8%A7%D8%B3%D9%85_%D9%87%D8%A7%D8%B4%D9%85%DB%8C%E2%80%8C%D9%86%DA%98%D8%A7%D8%AF', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- خورخه دیاس (playwright | Q3392441)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('خورخه دیاس', public.normalize_farsi_text('خورخه دیاس'), 'playwright', NULL, '1930', '2007', 'شیلی', 'Jorge Díaz', NULL, NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- رافائل آلبارادو (playwright | Q6096968)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('رافائل آلبارادو', public.normalize_farsi_text('رافائل آلبارادو'), 'playwright', NULL, '1924', '2001', 'اسپانیا', 'Rafael Alvarado Ballester', NULL, NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- گوتهولد افرایم لسینگ (playwright | Q34628)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('گوتهولد افرایم لسینگ', public.normalize_farsi_text('گوتهولد افرایم لسینگ'), 'playwright', 'لسینگ ، نویسنده، فیلسوف، ناشر و منتقد ادبی آلمانی و از چهره‌های مهم عصر روشنگری بود. نوشته‌ها و نمایشنامه‌های او نقش کلیدی در شکل‌گیری ادبیات آلمانی داشته‌است.', '1729', '1781', 'قلمرو ساکسونی', 'Gotthold Ephraim Lessing', 'https://fa.wikipedia.org/wiki/%DA%AF%D9%88%D8%AA%D9%87%D9%88%D9%84%D8%AF_%D8%A7%D9%81%D8%B1%D8%A7%DB%8C%D9%85_%D9%84%D8%B3%DB%8C%D9%86%DA%AF', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- لئوناردو شاشا (playwright | Q317142)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('لئوناردو شاشا', public.normalize_farsi_text('لئوناردو شاشا'), 'playwright', 'لئوناردو شاشا نویسنده، نمایش‌نامه‌نویس، داستان‌نویس، منتقد ادبی و پژوهشگر اجتماعی ایتالیایی بود.', '1921', '1989', 'ایتالیا، پادشاهی ایتالیا', 'Leonardo Sciascia', 'https://fa.wikipedia.org/wiki/%D9%84%D8%A6%D9%88%D9%86%D8%A7%D8%B1%D8%AF%D9%88_%D8%B4%D8%A7%D8%B4%D8%A7', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- واهه کاچا (playwright | Q3553283)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('واهه کاچا', public.normalize_farsi_text('واهه کاچا'), 'playwright', 'واهه-کارنیک خاچادوریان با نام ادبی واهه کاچا نویسنده، فیلم‌نامه‌نویس، روزنامه‌نگار فرانسوی ارمنی‌تبار بود.', '1928', '2003', 'فرانسه', 'Vahé Katcha', 'https://fa.wikipedia.org/wiki/%D9%88%D8%A7%D9%87%D9%87_%DA%A9%D8%A7%DA%86%D8%A7', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- امانوئل پاترون (playwright | Q3052815)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('امانوئل پاترون', public.normalize_farsi_text('امانوئل پاترون'), 'playwright', NULL, '1962', NULL, 'فرانسه', 'Emmanuel Patron', NULL, NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- جفری هچر (playwright | Q6176044)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('جفری هچر', public.normalize_farsi_text('جفری هچر'), 'playwright', NULL, '1958', NULL, 'ایالات متحده آمریکا', 'Jeffrey Hatcher', 'https://en.wikipedia.org/wiki/Jeffrey_Hatcher', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- فائوستو پاراویدینو (playwright | Q344075)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('فائوستو پاراویدینو', public.normalize_farsi_text('فائوستو پاراویدینو'), 'playwright', 'فائوستو پاراویدینو یک نمایشنامه‌نویس، کارگردان نمایش، فیلم‌نامه‌نویس، مترجم، هنرپیشه و کارگردان فیلم اهل ایتالیا است.', '1976', NULL, 'ایتالیا', 'Fausto Paravidino', 'https://fa.wikipedia.org/wiki/%D9%81%D8%A7%D8%A6%D9%88%D8%B3%D8%AA%D9%88_%D9%BE%D8%A7%D8%B1%D8%A7%D9%88%DB%8C%D8%AF%DB%8C%D9%86%D9%88', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- امین معلوف (playwright | Q115243)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('امین معلوف', public.normalize_farsi_text('امین معلوف'), 'playwright', 'امین معلوف زاده ۲۵ فوریه ۱۹۴۹ در بیروت، نویسنده لبنانی است. زبان مادری وی عربی است، اما به زبان فرانسه می‌نویسد و آثارش به زبان‌های بسیار ترجمه شده‌است. وی در ۱۹۹۳ جایزه گنکور را برای رمان صخره تانیوس دریافت کرد.', '1949', NULL, 'لبنان، فرانسه', 'Amin Maalouf', 'https://fa.wikipedia.org/wiki/%D8%A7%D9%85%DB%8C%D9%86_%D9%85%D8%B9%D9%84%D9%88%D9%81', 'http://www.aminmaalouf.org')
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- آلفرد یوری (playwright | Q766468)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('آلفرد یوری', public.normalize_farsi_text('آلفرد یوری'), 'playwright', 'آلفرد یوری یک فیلم‌نامه‌نویس اهل ایالات متحده آمریکا است.', '1936', NULL, 'ایالات متحده آمریکا', 'Alfred Uhry', 'https://fa.wikipedia.org/wiki/%D8%A2%D9%84%D9%81%D8%B1%D8%AF_%DB%8C%D9%88%D8%B1%DB%8C', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- ویلیام رولی (playwright | Q2248582)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('ویلیام رولی', public.normalize_farsi_text('ویلیام رولی'), 'playwright', 'ویلیام رولی نمایشنامه نویس انگلیسی دورهٔ جاکوبین بود که بیشتر به خاطر آثاری که با همکاری با نویسندگان موفق‌تر نوشته شده است، شناخته می‌شود. تاریخ ولادت او را سال ۱۵۸۵ تخمین زده‌اند. او در ۱۱ فوریه ۱۶۲۶ در قبرستان سنت جیمز، کلارکن‌ول در شمال لندن به خاک سپرده شد.', '1585', '1626', 'بریتانیا', 'William Rowley', 'https://fa.wikipedia.org/wiki/%D9%88%DB%8C%D9%84%DB%8C%D8%A7%D9%85_%D8%B1%D9%88%D9%84%DB%8C_(%D9%86%D9%85%D8%A7%DB%8C%D8%B4%D9%86%D8%A7%D9%85%D9%87%E2%80%8C%D9%86%D9%88%DB%8C%D8%B3)', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- پیتر آسموسن (playwright | Q3900819)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('پیتر آسموسن', public.normalize_farsi_text('پیتر آسموسن'), 'playwright', NULL, '1957', '2016', 'دانمارک', 'Peter Asmussen', NULL, NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- جی. تی. راجرز (playwright | Q6107212)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('جی. تی. راجرز', public.normalize_farsi_text('جی. تی. راجرز'), 'playwright', NULL, '1968', NULL, 'ایالات متحده آمریکا', 'J. T. Rogers', 'https://en.wikipedia.org/wiki/J._T._Rogers', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- جفری بیورز (playwright | Q5534446)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('جفری بیورز', public.normalize_farsi_text('جفری بیورز'), 'playwright', 'جافری بیورز بازیگر و کارگردان نمایش اهل بریتانیا است.', '1941', NULL, 'بریتانیا', 'Geoffrey Beevers', 'https://fa.wikipedia.org/wiki/%D8%AC%D8%A7%D9%81%D8%B1%DB%8C_%D8%A8%DB%8C%D9%88%D8%B1%D8%B2', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- گابریل مارسل (playwright | Q154145)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('گابریل مارسل', public.normalize_farsi_text('گابریل مارسل'), 'playwright', 'گابریل اونوره مارسل ‏ فیلسوف فرانسوی بود. او یکی مهمترین فیلسوفان اگزیستانسیالیسم مسیحی به‌ شمار می‌رود و نویسنده‌ی حدود ۳۰ نمایشنامه است. وی علاوه بر فلسفه و تئاتر منتقد موسیقی نیز بود.', '1889', '1973', 'فرانسه', 'Gabriel Marcel', 'https://fa.wikipedia.org/wiki/%DA%AF%D8%A7%D8%A8%D8%B1%DB%8C%D9%84_%D9%85%D8%A7%D8%B1%D8%B3%D9%84', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- مارک هیلی (playwright | Q112548372)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('مارک هیلی', public.normalize_farsi_text('مارک هیلی'), 'playwright', NULL, '1953', NULL, NULL, 'Mark Healy', NULL, NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- آلفونسو ساستره (playwright | Q1210254)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('آلفونسو ساستره', public.normalize_farsi_text('آلفونسو ساستره'), 'playwright', 'آلفونسو ساستره نمایشنامه‌نویس، مقاله‌نویس و منتقد اهل اسپانیا بود.', '1926', '2021', 'اسپانیا', 'Alfonso Sastre', 'https://fa.wikipedia.org/wiki/%D8%A2%D9%84%D9%81%D9%88%D9%86%D8%B3%D9%88_%D8%B3%D8%A7%D8%B3%D8%AA%D8%B1%D9%87', 'http://www.sastre-forest.com/')
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- جان نیکلسن (playwright | Q112673124)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('جان نیکلسن', public.normalize_farsi_text('جان نیکلسن'), 'playwright', NULL, '1940', '2021', 'بریتانیا', 'John Nicholson', NULL, NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- داون کینگ (playwright | Q58624393)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('داون کینگ', public.normalize_farsi_text('داون کینگ'), 'playwright', NULL, '1978', NULL, 'بریتانیا', 'Dawn King', 'https://en.wikipedia.org/wiki/Dawn_King', 'https://www.dawn-king.com/')
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- هلن ادموندسن (playwright | Q5702185)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('هلن ادموندسن', public.normalize_farsi_text('هلن ادموندسن'), 'playwright', NULL, '1964', NULL, 'بریتانیا', 'Helen Edmundson', 'https://en.wikipedia.org/wiki/Helen_Edmundson', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- آندره ژید (playwright | Q47484)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('آندره ژید', public.normalize_farsi_text('آندره ژید'), 'playwright', 'پل گیوم آندره ژید نویسندهٔ فرانسوی و برنده جایزه ادبی نوبل در سال ۱۹۴۷ بود.', '1869', '1951', 'فرانسه', 'André Gide', 'https://fa.wikipedia.org/wiki/%D8%A2%D9%86%D8%AF%D8%B1%D9%87_%DA%98%DB%8C%D8%AF', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- ژان لویی بارو (playwright | Q309898)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('ژان لویی بارو', public.normalize_farsi_text('ژان لویی بارو'), 'playwright', 'ژان لویی بارو بازیگر، کارگردان و هنرمند نمایش پانتومیم اهل فرانسه بود. بارو همراه با همسرش مدلن رنو که او هم بازیگر بود یک گروه تئاتر با نام رنو- بارو راه انداخت.', '1910', '1994', 'فرانسه', 'Jean-Louis Barrault', 'https://fa.wikipedia.org/wiki/%DA%98%D8%A7%D9%86_%D9%84%D9%88%DB%8C%DB%8C_%D8%A8%D8%A7%D8%B1%D9%88', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- ماریو بندتی (playwright | Q16285)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('ماریو بندتی', public.normalize_farsi_text('ماریو بندتی'), 'playwright', 'ماریو اورلاندو هملت هاردی برنئو بندتی فاروگیا ‏ روزنامه‌نگار، شاعر و نویسنده سرشناس اروگوئه ای بود. از او به عنوان یکی از مهمترین نویسندگان ادبیات آمریکای لاتین در قرن بیستم یاد می‌شود.', '1920', '2009', 'اروگوئه', 'Mario Benedetti', 'https://fa.wikipedia.org/wiki/%D9%85%D8%A7%D8%B1%DB%8C%D9%88_%D8%A8%D9%86%D8%AF%D8%AA%DB%8C', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- راجیو جوزف (playwright | Q7286231)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('راجیو جوزف', public.normalize_farsi_text('راجیو جوزف'), 'playwright', NULL, '1974', NULL, 'ایالات متحده آمریکا', 'Rajiv Joseph', 'https://en.wikipedia.org/wiki/Rajiv_Joseph', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- برنارد اسلید (playwright | Q822714)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('برنارد اسلید', public.normalize_farsi_text('برنارد اسلید'), 'playwright', 'برنارد اسلید فیلم‌نامه‌نویس و نمایشنامه‌نویس اهل کانادا بود.', '1930', '2019', 'کانادا', 'Bernard Slade', 'https://fa.wikipedia.org/wiki/%D8%A8%D8%B1%D9%86%D8%A7%D8%B1%D8%AF_%D8%A7%D8%B3%D9%84%DB%8C%D8%AF', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- نیک دیر (playwright | Q1780331)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('نیک دیر', public.normalize_farsi_text('نیک دیر'), 'playwright', 'نیک دی‌یر نمایشنامه‌نویس و فیلم‌نامه‌نویس اهل بریتانیا است.', '1955', NULL, 'بریتانیا', 'Nick Dear', 'https://fa.wikipedia.org/wiki/%D9%86%DB%8C%DA%A9_%D8%AF%DB%8C%E2%80%8C%DB%8C%D8%B1', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- آلبرت اوسترمایر (playwright | Q106795)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('آلبرت اوسترمایر', public.normalize_farsi_text('آلبرت اوسترمایر'), 'playwright', NULL, '1967', NULL, 'آلمان', 'Albert Ostermaier', NULL, NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- پتر اس. روسنلوند (playwright | Q3377703)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('پتر اس. روسنلوند', public.normalize_farsi_text('پتر اس. روسنلوند'), 'playwright', NULL, '1967', NULL, 'نروژ', 'Petter S. Rosenlund', 'https://en.wikipedia.org/wiki/Petter_S._Rosenlund', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- امیلی مان (playwright | Q5372276)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('امیلی مان', public.normalize_farsi_text('امیلی مان'), 'playwright', NULL, '1952', NULL, 'ایالات متحده آمریکا', 'Emily Mann', 'https://en.wikipedia.org/wiki/Emily_Mann_(director)', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- آگوست ویلسن (playwright | Q764812)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('آگوست ویلسن', public.normalize_farsi_text('آگوست ویلسن'), 'playwright', 'آگوست ویلسون نمایشنامه‌نویس آمریکایی بود. میراث منثور او مجموعه‌ای از ۱۰ نمایشنامه با نام دوره پیتزبورگ می‌باشد که به خاطر دو نمایشنامه از این سری ۱۰ تایی جایزه پولیتزر را به دست آورده است که هر کدام از این جوایز در دهه متفاوتی کسب شده است.', '1945', '2005', 'ایالات متحده آمریکا', 'August Wilson', 'https://fa.wikipedia.org/wiki/%D8%A2%DA%AF%D9%88%D8%B3%D8%AA_%D9%88%DB%8C%D9%84%D8%B3%D9%88%D9%86', 'https://www.augustwilson.net')
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- دون مکیچان (playwright | Q3714065)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('دون مکیچان', public.normalize_farsi_text('دون مکیچان'), 'playwright', NULL, '1962', NULL, 'بریتانیا', 'Doon Mackichan', 'https://en.wikipedia.org/wiki/Doon_Mackichan', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- مارتین میلار (playwright | Q325531)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('مارتین میلار', public.normalize_farsi_text('مارتین میلار'), 'playwright', NULL, '1956', NULL, 'بریتانیا', 'Martin Millar', 'https://en.wikipedia.org/wiki/Martin_Millar', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- دئا لوهر (playwright | Q72224)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('دئا لوهر', public.normalize_farsi_text('دئا لوهر'), 'playwright', NULL, '1964', NULL, 'آلمان', 'Dea Loher', 'https://en.wikipedia.org/wiki/Dea_Loher', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- دیوید فیشل‌سن (playwright | Q15032311)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('دیوید فیشل‌سن', public.normalize_farsi_text('دیوید فیشل‌سن'), 'playwright', NULL, '1956', NULL, 'ایالات متحده آمریکا', 'David Fishelson', 'https://en.wikipedia.org/wiki/David_Fishelson', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- ترنس (playwright | Q46248)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('ترنس', public.normalize_farsi_text('ترنس'), 'playwright', 'ترنس دیوید جان پرچت یا تری پرچت ، نویسنده‌ای بریتانیایی در سبک خیال‌پردازی، علمی‌تخیلی و کتاب کودکان بود.', '1948', '2015', 'بریتانیا', 'Terry Pratchett', 'https://fa.wikipedia.org/wiki/%D8%AA%D8%B1%DB%8C_%D9%BE%D8%B1%DA%86%D8%AA', 'https://www.terrypratchettbooks.com')
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- صدف اجر (playwright | Q16675961)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('صدف اجر', public.normalize_farsi_text('صدف اجر'), 'playwright', 'صدف اجر رمان‌نویس، نمایشنامه‌نویس، کارگردان نمایش، فیلم‌نامه‌نویس، بازیگر، کارگردان، نویسنده، روزنامه‌نگار، و مترجم اهل فرانسه/ترکیه است.', '1965', NULL, 'فرانسه، ترکیه', 'Sedef Ecer', 'https://fa.wikipedia.org/wiki/%D8%B5%D8%AF%D9%81_%D8%A7%D8%AC%D8%B1', 'https://www.sedefecer.com/')
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- محمد القاسمی (playwright | Q3318619)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('محمد القاسمی', public.normalize_farsi_text('محمد القاسمی'), 'playwright', NULL, '1942', '2003', 'مراکش', 'Mohammed Kacimi', 'https://en.wikipedia.org/wiki/Mohamed_Kacimi_(painter)', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- موریس پنیچ (playwright | Q3067926)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('موریس پنیچ', public.normalize_farsi_text('موریس پنیچ'), 'playwright', NULL, '1952', NULL, 'کانادا', 'Morris Panych', 'https://en.wikipedia.org/wiki/Morris_Panych', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- آرتور آداموف (playwright | Q213582)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('آرتور آداموف', public.normalize_farsi_text('آرتور آداموف'), 'playwright', 'آرتور آدامف ‏ (۱۹۰۸–۱۹۷۰) نمایش‌نامه‌نویس ارمنی-فرانسوی و یکی از نمایندگان تئاتر ابسورد.', '1908', '1970', 'فرانسه', 'Arthur Adamov', 'https://fa.wikipedia.org/wiki/%D8%A2%D8%B1%D8%AA%D9%88%D8%B1_%D8%A2%D8%AF%D8%A7%D9%85%D9%81', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- ورونیک اولمی (playwright | Q3564348)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('ورونیک اولمی', public.normalize_farsi_text('ورونیک اولمی'), 'playwright', 'ورونیک اولمی رمان‌نویس و نمایشنامه‌نویس اهل فرانسه است. او در سال ۲۰۰۱ برای رمان کوتاه لبهٔ دریا برندهٔ جایزهٔ هنرمند نوظهورِ جایزهٔ آلن فورنیه شد.', '1962', NULL, 'فرانسه', 'Véronique Olmi', 'https://fa.wikipedia.org/wiki/%D9%88%D8%B1%D9%88%D9%86%DB%8C%DA%A9_%D8%A7%D9%88%D9%84%D9%85%DB%8C', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- محسن یلفانی (playwright | Q5958655)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('محسن یلفانی', public.normalize_farsi_text('محسن یلفانی'), 'playwright', 'محسن یلفانی، متولّد خرداد ۱۳۲٢ در همدان، نمایشنامه‌نویس ایرانی‌الاصل است.', NULL, NULL, 'ایران', 'Mohsen Yalfani', 'https://fa.wikipedia.org/wiki/%D9%85%D8%AD%D8%B3%D9%86_%DB%8C%D9%84%D9%81%D8%A7%D9%86%DB%8C', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- مرتضی میرمنتظمی (playwright | Q135456050)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('مرتضی میرمنتظمی', public.normalize_farsi_text('مرتضی میرمنتظمی'), 'playwright', 'مرتضی میرمنتظمی کارگردان طراح صحنه، لباس و نور تئاتر، فیلم‌ساز و سرپرست گروه تئاتر مشق است.', '۱۳۶۲', NULL, 'ایران', 'Morteza Mirmontaze', 'https://fa.wikipedia.org/wiki/%D9%85%D8%B1%D8%AA%D8%B6%DB%8C_%D9%85%DB%8C%D8%B1%D9%85%D9%86%D8%AA%D8%B8%D9%85%DB%8C', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- هادی احمدی (playwright | Q131545595)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('هادی احمدی', public.normalize_farsi_text('هادی احمدی'), 'playwright', NULL, '۱۳۶۶', NULL, 'ایران', 'Hadi Ahmadi', 'https://en.wikipedia.org/wiki/Hadi_Ahmadi', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- جک تورن (playwright | Q6115483)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('جک تورن', public.normalize_farsi_text('جک تورن'), 'playwright', 'جک تورن فیلمنامه و نمایشنامه‌نویس اهل بریتانیا است.', '1978', NULL, 'بریتانیا', 'Jack Thorne', 'https://fa.wikipedia.org/wiki/%D8%AC%DA%A9_%D8%AA%D9%88%D8%B1%D9%86', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- خوان مایورگا (playwright | Q644694)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('خوان مایورگا', public.normalize_farsi_text('خوان مایورگا'), 'playwright', 'خوان مایورگا یک نمایش‌نامه‌نویس، فیلم‌نامه‌نویس و نویسنده اهل اسپانیا است.', '1965', NULL, 'اسپانیا', 'Juan Mayorga', 'https://fa.wikipedia.org/wiki/%D8%AE%D9%88%D8%A7%D9%86_%D9%85%D8%A7%DB%8C%D9%88%D8%B1%DA%AF%D8%A7', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- ادمون روستان (playwright | Q202749)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('ادمون روستان', public.normalize_farsi_text('ادمون روستان'), 'playwright', 'ادمون روستان نویسنده و شاعر قرن نوزدهم میلادی اهل فرانسه بود.', '1868', '1918', 'فرانسه', 'Edmond Rostand', 'https://fa.wikipedia.org/wiki/%D8%A7%D8%AF%D9%85%D9%88%D9%86_%D8%B1%D9%88%D8%B3%D8%AA%D8%A7%D9%86', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- نفتالی یاوین (playwright | Q6571068)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('نفتالی یاوین', public.normalize_farsi_text('نفتالی یاوین'), 'playwright', NULL, '1936', '1972', 'اسرائیل', 'Naftali Yavin', NULL, NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- سوفی اوکسانن (playwright | Q233953)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('سوفی اوکسانن', public.normalize_farsi_text('سوفی اوکسانن'), 'playwright', 'سوفی-الینا اُکسانن نویسندهٔ فنلاندی است. تطهیر مشهورترین رمان او است که در سال ۲۰۰۸ منتشر شد و چندین جایزه برای او به‌همراه داشت. فیلمی با همان نام نیز در سال ۲۰۱۲ از روی آن ساخته شد.', '1977', NULL, 'فنلاند', 'Sofi Oksanen', 'https://fa.wikipedia.org/wiki/%D8%B3%D9%88%D9%81%DB%8C_%D8%A7%DA%A9%D8%B3%D8%A7%D9%86%D9%86', 'http://www.sofioksanen.com/')
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- بوریس آکونین (playwright | Q125663)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('بوریس آکونین', public.normalize_farsi_text('بوریس آکونین'), 'playwright', 'بوریس آکونین با نام اصلی گْریگُلْ چْخارْتیشْویلی در سال ۱۹۵۶ در شهر زستاپونی واقع در کشور گرجستان زاده شد. وی نویسنده‌ای اهل روسیه با اصالت گرجی است. پدرش یک گرجی و مادرش یک یهودی بود. این نویسنده تا کنون کتاب‌هایی پرفروش با موضوعات جنایی و پلیسی نگاشته است که برایش شهرت بین‌المللی به ارمغان آورده‌اند.', '1956', NULL, 'اتحاد جماهیر شوروی، روسیه', 'Boris Akunin', 'https://fa.wikipedia.org/wiki/%D8%A8%D9%88%D8%B1%DB%8C%D8%B3_%D8%A2%DA%A9%D9%88%D9%86%DB%8C%D9%86', 'https://www.akunin.ru/')
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- شیلا استفنسن (playwright | Q3887626)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('شیلا استفنسن', public.normalize_farsi_text('شیلا استفنسن'), 'playwright', 'شلای استیفنسن بانوی نمایشنامه‌نویسانگلیسی است.', '1955', NULL, 'بریتانیا', 'Shelagh Stephenson', 'https://fa.wikipedia.org/wiki/%D8%B4%D9%84%D8%A7%DB%8C_%D8%A7%D8%B3%D8%AA%DB%8C%D9%81%D9%86%D8%B3%D9%86', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- زینی هریس (playwright | Q8072439)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('زینی هریس', public.normalize_farsi_text('زینی هریس'), 'playwright', NULL, '1972', NULL, 'بریتانیا', 'Zinnie Harris', 'https://en.wikipedia.org/wiki/Zinnie_Harris', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- آنتونی ماریوت (playwright | Q4773017)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('آنتونی ماریوت', public.normalize_farsi_text('آنتونی ماریوت'), 'playwright', NULL, '1931', '2014', 'بریتانیا', 'Anthony Marriott', 'https://en.wikipedia.org/wiki/Anthony_Marriott', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- ویلیام گیبسون (playwright | Q188987)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('ویلیام گیبسون', public.normalize_farsi_text('ویلیام گیبسون'), 'playwright', 'ویلیام گیبسون نویسنده اهل کانادا-ایالات متحده آمریکا است. وی یکی از پیشگامان سبک سایبرپانک است.', '1948', NULL, 'ایالات متحده آمریکا، کانادا', 'William Gibson', 'https://fa.wikipedia.org/wiki/%D9%88%DB%8C%D9%84%DB%8C%D8%A7%D9%85_%DA%AF%DB%8C%D8%A8%D8%B3%D9%88%D9%86', 'https://williamgibsonbooks.com/')
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- سابینه هاربکه (playwright | Q2209728)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('سابینه هاربکه', public.normalize_farsi_text('سابینه هاربکه'), 'playwright', NULL, '1965', NULL, 'سوئیس', 'Sabine Harbeke', NULL, NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- رجینالد رز (playwright | Q1934890)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('رجینالد رز', public.normalize_farsi_text('رجینالد رز'), 'playwright', 'رجینالد رز فیلمنامه‌نویس و نویسنده داستان‌های تلویزیونی آمریکایی بود که بیش از هر چیز به خاطر فعالیت‌هایش در سال‌های اولیه متولد شدن درام تلویزیونی، مشهور است.', '1920', '2002', 'ایالات متحده آمریکا', 'Reginald Rose', 'https://fa.wikipedia.org/wiki/%D8%B1%D8%AC%DB%8C%D9%86%D8%A7%D9%84%D8%AF_%D8%B1%D8%B2', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- بری برمنج (playwright | Q809007)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('بری برمنج', public.normalize_farsi_text('بری برمنج'), 'playwright', NULL, '1933', NULL, 'بریتانیا', 'Barry Bermange', NULL, NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- بن کالدول (playwright | Q4885382)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('بن کالدول', public.normalize_farsi_text('بن کالدول'), 'playwright', NULL, '1945', NULL, 'ایالات متحده آمریکا', 'Ben Caldwell', 'https://en.wikipedia.org/wiki/Ben_Caldwell_(filmmaker)', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- تد هیوز (playwright | Q272194)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('تد هیوز', public.normalize_farsi_text('تد هیوز'), 'playwright', 'ادوارد جیمز «تد» هیوز شاعر انگلیسی و نویسندهٔ کودکان که از سال ۱۹۸۴ تا هنگام مرگ دارای عنوان مَلِک‌الشّعرای بریتانیا بوده‌است. وی در رده‌بندی منتقدان مرتباً در ردهٔ بهترین شاعران نسل خود انتخاب می‌شده‌است. در سال ۲۰۰۸ مجلهٔ تایمز در فهرست پنجاه نویسندهٔ بزرگ انگلیس از سال ۱۹۴۵، وی را در رتبهٔ چهارم قرار داد.', '1930', '1998', 'بریتانیا', 'Ted Hughes', 'https://fa.wikipedia.org/wiki/%D8%AA%D8%AF_%D9%87%DB%8C%D9%88%D8%B2', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- ترنس مک‌نالی (playwright | Q1566335)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('ترنس مک‌نالی', public.normalize_farsi_text('ترنس مک‌نالی'), 'playwright', 'ترنس مک‌نالی نمایشنامه‌نویس، فیلم‌نامه‌نویس و نویسنده اهل ایالات متحده آمریکا بود.', '1938', '2020', 'ایالات متحده آمریکا', 'Terrence McNally', 'https://fa.wikipedia.org/wiki/%D8%AA%D8%B1%D9%86%D8%B3_%D9%85%DA%A9%E2%80%8C%D9%86%D8%A7%D9%84%DB%8C', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- جیمز پردی (playwright | Q984415)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('جیمز پردی', public.normalize_farsi_text('جیمز پردی'), 'playwright', NULL, '1914', '2009', 'ایالات متحده آمریکا', 'James Purdy', 'https://en.wikipedia.org/wiki/James_Purdy', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- راشل فیلد (playwright | Q1453687)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('راشل فیلد', public.normalize_farsi_text('راشل فیلد'), 'playwright', NULL, '1894', '1942', 'ایالات متحده آمریکا', 'Rachel Field', 'https://en.wikipedia.org/wiki/Rachel_Field', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- ریچارد فورد (playwright | Q1500208)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('ریچارد فورد', public.normalize_farsi_text('ریچارد فورد'), 'playwright', NULL, '1796', '1858', 'پادشاهی متحد بریتانیای کبیر و ایرلند', 'Richard Ford', 'https://en.wikipedia.org/wiki/Richard_Ford_(English_writer)', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- جو اورتن (playwright | Q368866)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('جو اورتن', public.normalize_farsi_text('جو اورتن'), 'playwright', 'جان کینگزلی اورتن که به نام تخلص جو اورتن شناخته می‌شود، نمایشنامه‌نویس، نویسنده و روزنامه‌نگار انگلستانی بود. فعالیت عمومی او — از سال ۱۹۶۴ تا زمان مرگ در سال ۱۹۶۷ — کوتاه اما بسیار تأثیرگذار بود. در این مدت کوتاه او با کمدی سیاه‌های جنجالی خود مخاطبان را شوکه، خشمگین و سرگرم کرد.', '1933', '1967', 'بریتانیا', 'Joe Orton', 'https://fa.wikipedia.org/wiki/%D8%AC%D9%88_%D8%A7%D9%88%D8%B1%D8%AA%D9%86', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- دیوید لیندسی-آبیر (playwright | Q532488)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('دیوید لیندسی-آبیر', public.normalize_farsi_text('دیوید لیندسی-آبیر'), 'playwright', 'دیوید لیندسی-آبیر نمایشنامه‌نویس برنده جایزه پولیتزر و فیلم‌نامه‌نویس اهل ایالات متحده آمریکا است.', '1969', NULL, 'ایالات متحده آمریکا', 'David Lindsay-Abaire', 'https://fa.wikipedia.org/wiki/%D8%AF%DB%8C%D9%88%DB%8C%D8%AF_%D9%84%DB%8C%D9%86%D8%AF%D8%B3%DB%8C-%D8%A2%D8%A8%DB%8C%D8%B1', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- مارسل پانیول (playwright | Q236630)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('مارسل پانیول', public.normalize_farsi_text('مارسل پانیول'), 'playwright', 'مارسل پانیول ‏ نویسنده، نمایش‌نامه‌نویس و فیلم‌ساز اهل فرانسه است. او در سال ۱۹۴۶ نخستین فیلم‌سازی بود که به عضویت آکادمی فرانسه درآمد.', '1895', '1974', 'فرانسه', 'Marcel Pagnol', 'https://fa.wikipedia.org/wiki/%D9%85%D8%A7%D8%B1%D8%B3%D9%84_%D9%BE%D8%A7%D9%86%DB%8C%D9%88%D9%84', 'http://www.marcel-pagnol.com/')
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- گرترود استاین (playwright | Q188385)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('گرترود استاین', public.normalize_farsi_text('گرترود استاین'), 'playwright', 'گرترود استاین ‏(زاده ۳ فوریه ۱۸۷۴ – درگذشته ۲۷ ژوئیه ۱۹۴۶) رمان‌نویس، نمایشنامه‌نویس و شاعر آمریکایی ساکن پاریس بود. گرترود استاین را پدیدآور اصطلاح نسل گمشده می‌خوانند.', '1874', '1946', 'ایالات متحده آمریکا', 'Gertrude Stein', 'https://fa.wikipedia.org/wiki/%DA%AF%D8%B1%D8%AA%D8%B1%D9%88%D8%AF_%D8%A7%D8%B3%D8%AA%D8%A7%DB%8C%D9%86', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- لزلی آیوازیان (playwright | Q6530617)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('لزلی آیوازیان', public.normalize_farsi_text('لزلی آیوازیان'), 'playwright', NULL, '1948', NULL, 'ایالات متحده آمریکا', 'Leslie Ayvazian', 'https://en.wikipedia.org/wiki/Leslie_Ayvazian', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- لئونارد ملفی (playwright | Q16015213)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('لئونارد ملفی', public.normalize_farsi_text('لئونارد ملفی'), 'playwright', NULL, '1932', '2001', 'ایالات متحده آمریکا', 'Leonard Melfi', 'https://en.wikipedia.org/wiki/Leonard_Melfi', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- شان اوکیسی (playwright | Q315170)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('شان اوکیسی', public.normalize_farsi_text('شان اوکیسی'), 'playwright', 'شان اوکیسی شاعر و نمایشنامه‌نویس، در ۳۰ مارس سال ۱۸۸۰ در دوبلین به دنیا آمده است. کودکی‌اش را در سختی و تنگدستی گذراند و در چهارده سالگی خواندن و نوشتن آموخت.', '1880', '1964', 'ایرلند', 'Seán O''Casey', 'https://fa.wikipedia.org/wiki/%D8%B4%D8%A7%D9%86_%D8%A7%D9%88%DA%A9%DB%8C%D8%B3%DB%8C', 'http://www.seanocasey.co.uk/')
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- فیلیپ کلودل (playwright | Q472613)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('فیلیپ کلودل', public.normalize_farsi_text('فیلیپ کلودل'), 'playwright', 'فیلیپ کلودل کارگردان و رمان‌نویس قرن بیستم میلادی اهل فرانسه است.', '1962', NULL, 'فرانسه', 'Philippe Claudel', 'https://fa.wikipedia.org/wiki/%D9%81%DB%8C%D9%84%DB%8C%D9%BE_%DA%A9%D9%84%D9%88%D8%AF%D9%84', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- رابرت بولت (playwright | Q26062)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('رابرت بولت', public.normalize_farsi_text('رابرت بولت'), 'playwright', 'رابرت آکستن بولت فیلم‌نامه‌نویس و نمایش‌نامه‌نویس اهل بریتانیا که برنده جایزه اسکار بهترین فیلم‌نامه اقتباسی شد.', '1924', '1995', 'بریتانیا', 'Robert Bolt', 'https://fa.wikipedia.org/wiki/%D8%B1%D8%A7%D8%A8%D8%B1%D8%AA_%D8%A8%D9%88%D9%84%D8%AA', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- الکسی میشالیک (playwright | Q2834586)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('الکسی میشالیک', public.normalize_farsi_text('الکسی میشالیک'), 'playwright', 'آلکسی میشالیک بازیگر، نمایشنامه‌نویس و کارگردان فیلم اهل فرانسه است. او فرزند پدری لهستانی و هنرمند، و مادری بریتانیایی است. وی در محله آبسِس در منطقه ۱۸ پاریس بزرگ شد. میشالیک در کالج ژول فری و کنسرواتوار منطقه نوزدهم پاریس تحصیل کرد و در آزمون ورودی دانشکده ملی هنرهای دراماتیک پذیرفته شد.', '1982', NULL, 'فرانسه، بریتانیا', 'Alexis Michalik', 'https://fa.wikipedia.org/wiki/%D8%A2%D9%84%DA%A9%D8%B3%DB%8C_%D9%85%DB%8C%D8%B4%D8%A7%D9%84%DB%8C%DA%A9', 'http://www.agencesimpson.fr/spip.php?article92')
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- کارلو گوتزی (playwright | Q263270)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('کارلو گوتزی', public.normalize_farsi_text('کارلو گوتزی'), 'playwright', 'کارلو گوتزی نمایش‌نامه‌نویس، نویسنده، و شاعر اهل ایتالیا بود. او از نامداران سنت نمایشی کمدیا دلارته به شمار می‌رود و از نمایشهای مشهورش توران‌دخت را می‌توان نام برد.', '1720', '1806', 'جمهوری ونیز', 'Carlo Gozzi', 'https://fa.wikipedia.org/wiki/%DA%A9%D8%A7%D8%B1%D9%84%D9%88_%DA%AF%D9%88%D8%AA%D8%B2%DB%8C', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- عزت‌الله مهرآوران (playwright | Q5865636)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('عزت‌الله مهرآوران', public.normalize_farsi_text('عزت‌الله مهرآوران'), 'playwright', 'عزت‌الله مهرآوران بازیگر و نمایشنامه‌نویس ایرانی بود. او دارای نشان درجه ۱ هنری از سوی وزارت علوم و وزارت ارشاد اسلامی بود.', '۱۳۲۸', '۱۴۰۰', 'ایران', 'Ezzatollah Mehravaran', 'https://fa.wikipedia.org/wiki/%D8%B9%D8%B2%D8%AA%E2%80%8C%D8%A7%D9%84%D9%84%D9%87_%D9%85%D9%87%D8%B1%D8%A2%D9%88%D8%B1%D8%A7%D9%86', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- فرناندو آرابال (playwright | Q309768)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('فرناندو آرابال', public.normalize_farsi_text('فرناندو آرابال'), 'playwright', 'فرناندو آرابال تران نمایشنامه‌نویس، فیلمنامه‌نویس، کارگردان تئاتر و سینما، شاعر، پژوهشگر، نقاش و هنرمند اسپانیایی است.', '1932', NULL, 'اسپانیا، فرانسه', 'Fernando Arrabal', 'https://fa.wikipedia.org/wiki/%D9%81%D8%B1%D9%86%D8%A7%D9%86%D8%AF%D9%88_%D8%A2%D8%B1%D8%A7%D8%A8%D8%A7%D9%84', 'https://arrabalfernando.com/')
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- جفری آرچر (playwright | Q313489)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('جفری آرچر', public.normalize_farsi_text('جفری آرچر'), 'playwright', 'جفری هاوارد آرچر نویسنده و سیاستمدار سابق انگلیسی بود. وی پیش از پرداختن به کار ادبی، حد فاصل سال‌های ۱۹۶۹ تا ۱۹۷۴ عضو پارلمان بریتانیا بود. آرچر در سال‌های ۱۹۸۵–۱۹۸۶ معاون رئیس حزب محافظه‌کار بریتانیا را بر عهده داشت.', '1940', '2026', 'بریتانیا', 'Jeffrey Archer', 'https://fa.wikipedia.org/wiki/%D8%AC%D9%81%D8%B1%DB%8C_%D8%A2%D8%B1%DA%86%D8%B1', 'http://www.jeffreyarcher.co.uk/')
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- م. ف. فرزانه (playwright | Q3092694)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('م. ف. فرزانه', public.normalize_farsi_text('م. ف. فرزانه'), 'playwright', 'مصطفی فرزانه نویسنده، فیلم‌ساز و متفکر ایرانی مقیم پاریس بود. او نام خود را در آثارش م. فرزانه می‌نوشت و در میان دوستانش به «فری» معروف بود. در ایران او را بیشتر به با نوشتن کتاب آشنایی با صادق هدایت می‌شناسند. موفقیت‌های او در عرصهٔ سینما نمود بیشتری پیدا کرد.', '۱۳۰۸', '۱۴۰۱', 'فرانسه، ایران', 'Maxime Feri Farzaneh', 'https://fa.wikipedia.org/wiki/%D9%85%D8%B5%D8%B7%D9%81%DB%8C_%D9%81%D8%B1%D8%B2%D8%A7%D9%86%D9%87', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- آریان منوشکین (playwright | Q179449)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('آریان منوشکین', public.normalize_farsi_text('آریان منوشکین'), 'playwright', 'آریان نوشکین کارگردان تئاتر اهل فرانسه است. او در ۱۹۶۴ گروه تئاتر آوانگارد تیاتر دو سولی را در پاریس تأسیس کرد.', '1939', NULL, 'فرانسه', 'Ariane Mnouchkine', 'https://fa.wikipedia.org/wiki/%D8%A2%D8%B1%DB%8C%D8%A7%D9%86_%D9%86%D9%88%D8%B4%DA%A9%DB%8C%D9%86', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- ژاکی ویالون (playwright | Q30728499)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('ژاکی ویالون', public.normalize_farsi_text('ژاکی ویالون'), 'playwright', NULL, '1945', '2018', 'فرانسه', 'Jacky Viallon', NULL, NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- ژیلبر سسبرون (playwright | Q2714618)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('ژیلبر سسبرون', public.normalize_farsi_text('ژیلبر سسبرون'), 'playwright', 'ژیلبر سسبورن نویسنده قرن بیستم میلادی اهل فرانسه است.', '1913', '1979', 'فرانسه', 'Gilbert Cesbron', 'https://fa.wikipedia.org/wiki/%DA%98%DB%8C%D9%84%D8%A8%D8%B1_%D8%B3%D8%B3%D8%A8%D9%88%D8%B1%D9%86', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- ساموئل بنشتریت (playwright | Q970408)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('ساموئل بنشتریت', public.normalize_farsi_text('ساموئل بنشتریت'), 'playwright', 'ساموئل بنشتریت کارگردان فیلم، فیلم‌نامه‌نویس و هنرپیشه اهل فرانسه است. وی از سال ۲۰۰۰ میلادی تاکنون مشغول فعالیت بوده‌است.', '1973', NULL, 'فرانسه', 'Samuel Benchetrit', 'https://fa.wikipedia.org/wiki/%D8%B3%D8%A7%D9%85%D9%88%D8%A6%D9%84_%D8%A8%D9%86%D8%B4%D8%AA%D8%B1%DB%8C%D8%AA', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- مارسل کوولیه (playwright | Q3288835)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('مارسل کوولیه', public.normalize_farsi_text('مارسل کوولیه'), 'playwright', NULL, '1924', '2015', 'فرانسه', 'Marcel Cuvelier', 'https://en.wikipedia.org/wiki/Marcel_Cuvelier', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- ادواردو د فیلیپو (playwright | Q332632)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('ادواردو د فیلیپو', public.normalize_farsi_text('ادواردو د فیلیپو'), 'playwright', 'ادواردو دِ فیلیپو کارگردان، هنرپیشه، شاعر، فیلم‌نامه‌نویس، نویسنده و نمایش‌نامه‌نویس اهل ایتالیا بود.', '1900', '1984', 'پادشاهی ایتالیا، ایتالیا', 'Eduardo De Filippo', 'https://fa.wikipedia.org/wiki/%D8%A7%D8%AF%D9%88%D8%A7%D8%B1%D8%AF%D9%88_%D8%AF_%D9%81%DB%8C%D9%84%DB%8C%D9%BE%D9%88', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- فرخ غفاری (playwright | Q3067013)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('فرخ غفاری', public.normalize_farsi_text('فرخ غفاری'), 'playwright', 'محمّدابراهیم فرّخ غفّاری سینماشناس، مورّخ، ناقد، کارگردان، پایه‌گذارِ کانونِ فیلم و فیلم‌خانهٔ ملّیِ ایران و از پیشگامان سینمای مدرن ایران بود. او همچنین قائم مقام مدیرعامل جشن هنر شیراز در سال‌های پیش از انقلاب ۵۷ ایران بود.', '۱۳۰۰', '۱۳۸۵', 'ایران', 'Farrokh Ghaffari', 'https://fa.wikipedia.org/wiki/%D9%81%D8%B1%D8%AE_%D8%BA%D9%81%D8%A7%D8%B1%DB%8C', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- رولاند شیملپفنیگ (playwright | Q77603)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('رولاند شیملپفنیگ', public.normalize_farsi_text('رولاند شیملپفنیگ'), 'playwright', NULL, '1967', NULL, 'آلمان', 'Roland Schimmelpfennig', 'https://en.wikipedia.org/wiki/Roland_Schimmelpfennig', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- گوستاو فلوبر (playwright | Q43444)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('گوستاو فلوبر', public.normalize_farsi_text('گوستاو فلوبر'), 'playwright', 'گوستاو فلوبر از نویسندگان تأثیرگذار قرن نوزدهم فرانسه بود که اغلب جزو بزرگترین رمان نویسان ادبیات غرب شمرده می‌شود. نوع نگارش واقع‌گرایانهٔ فلوبر، ادبیات بسیار غنی و تحلیل‌های روان‌شناختی عمیق او از جمله خصوصیات آثار وی است که الهام‌بخش نویسندگانی چون گی دو موپاسان، امیل زولا و آلفونس دوده بوده‌است.', '1821', '1880', 'فرانسه', 'Gustave Flaubert', 'https://fa.wikipedia.org/wiki/%DA%AF%D9%88%D8%B3%D8%AA%D8%A7%D9%88_%D9%81%D9%84%D9%88%D8%A8%D8%B1', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- لویی کالافرت (playwright | Q3261403)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('لویی کالافرت', public.normalize_farsi_text('لویی کالافرت'), 'playwright', NULL, '1928', '1994', 'فرانسه', 'Louis Calaferte', 'https://en.wikipedia.org/wiki/Louis_Calaferte', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- ناتالی ساروت (playwright | Q297758)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('ناتالی ساروت', public.normalize_farsi_text('ناتالی ساروت'), 'playwright', 'ناتالی ساروت ‏ حقوق‌دان، رمان نویس و نظریه‌پرداز ادبی یهودی فرانسوی‌زبان بود.', '1900', '1999', 'امپراتوری روسیه، فرانسه', 'Nathalie Sarraute', 'https://fa.wikipedia.org/wiki/%D9%86%D8%A7%D8%AA%D8%A7%D9%84%DB%8C_%D8%B3%D8%A7%D8%B1%D9%88%D8%AA', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- دیوید ریب (playwright | Q497375)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('دیوید ریب', public.normalize_farsi_text('دیوید ریب'), 'playwright', 'دیوید ریب یک فیلم‌نامه‌نویس اهل ایالات متحده آمریکا است.', '1940', NULL, 'ایالات متحده آمریکا', 'David Rabe', 'https://fa.wikipedia.org/wiki/%D8%AF%DB%8C%D9%88%DB%8C%D8%AF_%D8%B1%DB%8C%D8%A8', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- الکساندر گالین (playwright | Q4132454)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('الکساندر گالین', public.normalize_farsi_text('الکساندر گالین'), 'playwright', NULL, '1947', NULL, 'اتحاد جماهیر شوروی، روسیه', 'Alexander Galin', NULL, 'http://www.a-galin.ru')
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- گنریخ باراویک (playwright | Q4094238)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('گنریخ باراویک', public.normalize_farsi_text('گنریخ باراویک'), 'playwright', NULL, '1929', NULL, 'اتحاد جماهیر شوروی، روسیه', 'Genrikh Borovik', 'https://en.wikipedia.org/wiki/Genrikh_Borovik', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- تام لانوی (playwright | Q1970232)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('تام لانوی', public.normalize_farsi_text('تام لانوی'), 'playwright', NULL, '1958', NULL, 'بلژیک', 'Tom Lanoye', 'https://en.wikipedia.org/wiki/Tom_Lanoye', 'http://www.lanoye.be/')
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- ساموئل تیلور (playwright | Q249718)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('ساموئل تیلور', public.normalize_farsi_text('ساموئل تیلور'), 'playwright', 'ساموئل ای تیلور یک فیلم‌نامه‌نویس اهل ایالات متحده آمریکا بود.', '1912', '2000', 'ایالات متحده آمریکا', 'Samuel A. Taylor', 'https://fa.wikipedia.org/wiki/%D8%B3%D8%A7%D9%85%D9%88%D8%A6%D9%84_%D8%A7%DB%8C_%D8%AA%DB%8C%D9%84%D9%88%D8%B1', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- هاسمیک چارنتس (playwright | Q124881093)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('هاسمیک چارنتس', public.normalize_farsi_text('هاسمیک چارنتس'), 'playwright', NULL, '1956', '2020', 'ارمنستان', 'Hasmik Charents', NULL, NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- المر رایس (playwright | Q1333006)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('المر رایس', public.normalize_farsi_text('المر رایس'), 'playwright', 'المر رایس یک نویسنده، نمایش‌نامه‌نویس، و فیلم‌نامه‌نویس اهل ایالات متحده آمریکا بود.', '1892', '1967', 'ایالات متحده آمریکا', 'Elmer Rice', 'https://fa.wikipedia.org/wiki/%D8%A7%D9%84%D9%85%D8%B1_%D8%B1%D8%A7%DB%8C%D8%B3', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- ایاد اختر (playwright | Q4830797)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('ایاد اختر', public.normalize_farsi_text('ایاد اختر'), 'playwright', 'ایاد اختر یک هنرپیشه، نمایش‌نامه‌نویس، و فیلم‌نامه‌نویس آمریکایی پاکستانی تبار است. وی از سال ۲۰۰۲ میلادی تاکنون مشغول فعالیت بوده‌است. اختر در سال ۲۰۱۳ برای نمایش‌نامه بی‌آبرو برندهٔ جایزه پولیتزر برای نمایش‌نامه شد.', '1970', NULL, 'ایالات متحده آمریکا', 'Ayad Akhtar', 'https://fa.wikipedia.org/wiki/%D8%A7%DB%8C%D8%A7%D8%AF_%D8%A7%D8%AE%D8%AA%D8%B1', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- کلیفورد اودتس (playwright | Q734944)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('کلیفورد اودتس', public.normalize_farsi_text('کلیفورد اودتس'), 'playwright', 'کلیفورد اودتس فیلم‌نامه‌نویس، کارگردان و هنرپیشه اهل ایالات متحده آمریکا بود.', '1906', '1963', 'ایالات متحده آمریکا', 'Clifford Odets', 'https://fa.wikipedia.org/wiki/%DA%A9%D9%84%DB%8C%D9%81%D9%88%D8%B1%D8%AF_%D8%A7%D9%88%D8%AF%D8%AA%D8%B3', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- بن جانسون (playwright | Q193857)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('بن جانسون', public.normalize_farsi_text('بن جانسون'), 'playwright', 'بنجامین جانسن مشهور به بن جانسن ، شاعر، نمایشنامه‌نویس، هنرپیشه و منتقد ادبی انگلیسی در دوران رنسانس بود. او از برجسته‌ترین نویسندگان تئاتر انگلستان در اواخر سدهٔ شانزدهم و اوایل سدهٔ هفدهم میلادی و از دوستان و رقیبان ویلیام شکسپیر به شمار می‌رفت.', '1572', '1637', 'پادشاهی انگلیس، انگلستان', 'Ben Jonson', 'https://fa.wikipedia.org/wiki/%D8%A8%D9%86_%D8%AC%D8%A7%D9%86%D8%B3%D9%86', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- ولفگانگ هیلدسهایمر (playwright | Q51510)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('ولفگانگ هیلدسهایمر', public.normalize_farsi_text('ولفگانگ هیلدسهایمر'), 'playwright', NULL, '1916', '1991', 'قیومیت بریتانیا بر فلسطین، سوئیس، رایش آلمان', 'Wolfgang Hildesheimer', 'https://en.wikipedia.org/wiki/Wolfgang_Hildesheimer', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- رومن واینگارتن (playwright | Q2164506)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('رومن واینگارتن', public.normalize_farsi_text('رومن واینگارتن'), 'playwright', NULL, '1926', '2006', 'فرانسه', 'Romain Weingarten', 'https://en.wikipedia.org/wiki/Romain_Weingarten', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- فرانتس کساور کروتس (playwright | Q45239)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('فرانتس کساور کروتس', public.normalize_farsi_text('فرانتس کساور کروتس'), 'playwright', 'فرانتس زاور کروتس نمایشنامه‌نویس، کارگردان فیلم، بازیگر و مؤلف اهل آلمان است.', '1946', NULL, 'آلمان', 'Franz Xaver Kroetz', 'https://fa.wikipedia.org/wiki/%D9%81%D8%B1%D8%A7%D9%86%D8%AA%D8%B3_%DA%A9%D8%B3%D8%A7%D9%88%D8%B1_%DA%A9%D8%B1%D9%88%D8%AA%D8%B3', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- لورن گاندرسون (playwright | Q6500241)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('لورن گاندرسون', public.normalize_farsi_text('لورن گاندرسون'), 'playwright', NULL, '1982', NULL, 'ایالات متحده آمریکا', 'Lauren Gunderson', 'https://en.wikipedia.org/wiki/Lauren_Gunderson', 'http://www.LaurenGunderson.com/')
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- ولفگانگ بورشرت (playwright | Q58799)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('ولفگانگ بورشرت', public.normalize_farsi_text('ولفگانگ بورشرت'), 'playwright', 'ولفگانگ بورشرت شاعر، نمایشنامه‌نویس و نویسنده آلمانی بود.', '1921', '1947', 'آلمان', 'Wolfgang Borchert', 'https://fa.wikipedia.org/wiki/%D9%88%D9%84%D9%81%DA%AF%D8%A7%D9%86%DA%AF_%D8%A8%D9%88%D8%B1%D8%B4%D8%B1%D8%AA', 'https://www.borchertgesellschaft.de')
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- گئورک کایزر (playwright | Q60477)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('گئورک کایزر', public.normalize_farsi_text('گئورک کایزر'), 'playwright', 'گئورگ کایزر یک نمایش‌نامه‌نویس، هنرپیشه، اپرانامه‌نویس و فیلم‌نامه‌نویس اهل آلمان بود. وی یکی از موفق‌ترین نمایش‌نامه‌نویس نسل اکسپرسونیست است.', '1878', '1945', 'آلمان', 'Georg Kaiser', 'https://fa.wikipedia.org/wiki/%DA%AF%D8%A6%D9%88%D8%B1%DA%AF_%DA%A9%D8%A7%DB%8C%D8%B2%D8%B1', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- هریت بیچر استو (playwright | Q102513)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('هریت بیچر استو', public.normalize_farsi_text('هریت بیچر استو'), 'playwright', 'هریت الیزابت بیچر استو از نامی‌ترین نویسندگان ادبیات پایداری سیاهان و از هواداران فعال لغو بردگی در ایالات متحده آمریکا به‌شمار می‌رود.', '1811', '1896', 'ایالات متحده آمریکا', 'Harriet Beecher Stowe', 'https://fa.wikipedia.org/wiki/%D9%87%D8%B1%DB%8C%D8%AA_%D8%A8%DB%8C%DA%86%D8%B1_%D8%A7%D8%B3%D8%AA%D9%88', 'https://harrietbeecherstowecenter.org')
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- جان فلچر (playwright | Q312444)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('جان فلچر', public.normalize_farsi_text('جان فلچر'), 'playwright', 'جان فلچر نمایش‌نامه‌نویس اهل انگلستان بود.', '1579', '1625', 'پادشاهی انگلیس', 'John Fletcher', 'https://fa.wikipedia.org/wiki/%D8%AC%D8%A7%D9%86_%D9%81%D9%84%DA%86%D8%B1_(%D9%86%D9%85%D8%A7%DB%8C%D8%B4%D9%86%D8%A7%D9%85%D9%87%E2%80%8C%D9%86%D9%88%DB%8C%D8%B3)', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- پیتر بروک (playwright | Q49760)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('پیتر بروک', public.normalize_farsi_text('پیتر بروک'), 'playwright', 'پیتر استفان پل بروک کارگردان نوآور تئاتر و سینمای بریتانیایی بود. او با بدعت و تأثیرگذاری بر تئاتر معاصر با به‌کارگیری عناصر تئاتر شرق به شهرت رسید.', '1925', '2022', 'پرتغال، مراکش', 'Peter Brook', 'https://fa.wikipedia.org/wiki/%D9%BE%DB%8C%D8%AA%D8%B1_%D8%A8%D8%B1%D9%88%DA%A9', 'http://www.newspeterbrook.com/')
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- ماریا هلن استین (playwright | Q20740826)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('ماریا هلن استین', public.normalize_farsi_text('ماریا هلن استین'), 'playwright', NULL, '1901', NULL, NULL, 'Marie-Hélène Estienne', 'https://en.wikipedia.org/wiki/Marie-H%C3%A9l%C3%A8ne_Estienne', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- آرتور کوپیت (playwright | Q770566)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('آرتور کوپیت', public.normalize_farsi_text('آرتور کوپیت'), 'playwright', 'آرتور لی کوپیت نمایشنامه‌نویس اهل ایالات متحده آمریکا بود. او دوبار در فهرست نامزدهای نهایی جایزه پولیتزر برای نمایشنامه‌های سرخچوستها و بالها قرار گرفته‌است.', '1937', '2021', 'ایالات متحده آمریکا', 'Arthur Kopit', 'https://fa.wikipedia.org/wiki/%D8%A2%D8%B1%D8%AA%D9%88%D8%B1_%DA%A9%D9%88%D9%BE%DB%8C%D8%AA', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- آدام رپ (playwright | Q4679649)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('آدام رپ', public.normalize_farsi_text('آدام رپ'), 'playwright', NULL, '1968', NULL, 'ایالات متحده آمریکا', 'Adam Rapp', 'https://en.wikipedia.org/wiki/Adam_Rapp', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- آلن بیتس (playwright | Q309160)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('آلن بیتس', public.normalize_farsi_text('آلن بیتس'), 'playwright', 'آلن آرتور بیتس هنرپیشه اهل بریتانیا بود. وی بین سال‌های ۱۹۵۶ تا ۲۰۰۳ میلادی فعالیت می‌کرد.', '1934', '2003', 'بریتانیا', 'Alan Bates', 'https://fa.wikipedia.org/wiki/%D8%A2%D9%84%D9%86_%D8%A8%DB%8C%D8%AA%D8%B3', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- ولادیمیر ناباکوف (playwright | Q36591)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('ولادیمیر ناباکوف', public.normalize_farsi_text('ولادیمیر ناباکوف'), 'playwright', 'ولادیمیر ولادیمیرویچ نابوکوف نویسندهٔ رمان، داستان کوتاه، مترجم و منتقد چندزبانه روسی-آمریکایی بود؛ همچنین شاعر، استاد و طراح مسائل شطرنج، و پروانه‌شناس. او از برجسته‌ترین نویسندگان مهاجر بعداز سال ۱۹۱۷ بود که به زبان‌های انگلیسی آمریکایی و روسی می‌نوشت. لولیتا یکی از بهترین آثار اوست.', '1899', '1977', 'امپراتوری روسیه، ایالات متحده آمریکا', 'Vladimir Nabokov', 'https://fa.wikipedia.org/wiki/%D9%88%D9%84%D8%A7%D8%AF%DB%8C%D9%85%DB%8C%D8%B1_%D9%86%D8%A7%D8%A8%D9%88%DA%A9%D9%88%D9%81', 'https://www.vladimir-nabokov.org/')
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- اسکار وایلد (playwright | Q30875)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('اسکار وایلد', public.normalize_farsi_text('اسکار وایلد'), 'playwright', 'اسکار فینگل اُ. فِلاهرتی ویلز وایلد که به نام هنری اسکار وایلد شناخته می‌شود شاعر، نمایش‌نامه‌نویس و نویسنده ایرلندی بود.', '1854', '1900', 'پادشاهی متحد بریتانیای کبیر و ایرلند، ایرلند، بریتانیا، فرانسه', 'Oscar Wilde', 'https://fa.wikipedia.org/wiki/%D8%A7%D8%B3%DA%A9%D8%A7%D8%B1_%D9%88%D8%A7%DB%8C%D9%84%D8%AF', 'http://www.cmgww.com/historic/wilde/')
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- انیس ژاوی (playwright | Q240521)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('انیس ژاوی', public.normalize_farsi_text('انیس ژاوی'), 'playwright', 'اَنی‌یس ژاوی خواننده، بازیگر، فیلم‌نامه‌نویس و کارگردان فیلم یهودی‌تبار اهل فرانسه است.', '1964', NULL, 'فرانسه', 'Agnès Jaoui', 'https://fa.wikipedia.org/wiki/%D8%A7%D9%86%DB%8C%DB%8C%D8%B3_%DA%98%D8%A7%D9%88%DB%8C', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- ژان پیر بکری (playwright | Q981203)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('ژان پیر بکری', public.normalize_farsi_text('ژان پیر بکری'), 'playwright', 'ژان-پیر باکری یک فیلم‌نامه‌نویس و هنرپیشه اهل فرانسه است.', '1951', '2021', 'فرانسه', 'Jean-Pierre Bacri', 'https://fa.wikipedia.org/wiki/%DA%98%D8%A7%D9%86-%D9%BE%DB%8C%D8%B1_%D8%A8%D8%A7%DA%A9%D8%B1%DB%8C', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- هانری مشونیک (playwright | Q1388925)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('هانری مشونیک', public.normalize_farsi_text('هانری مشونیک'), 'playwright', NULL, '1932', '2009', 'فرانسه', 'Henri Meschonnic', 'https://en.wikipedia.org/wiki/Henri_Meschonnic', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- نوران داوید کالیس (playwright | Q2005287)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('نوران داوید کالیس', public.normalize_farsi_text('نوران داوید کالیس'), 'playwright', NULL, '1978', NULL, 'آلمان', 'Nuran David Calis', NULL, NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- آلن ریکمن (playwright | Q106481)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('آلن ریکمن', public.normalize_farsi_text('آلن ریکمن'), 'playwright', 'آلن سیدنی پاتریک ریکمن بازیگر اهل انگلستان بود. وی برندهٔ جایزه امی، گلدن گلوب، انجمن فیلم انگلستان، بهترین بازیگر تلویزیونی و بهترین بازیگر روی صحنه تئاتر شده بود. هم‌چنین او در مجموعه فیلم‌های هری پاتر در نقش سوروس اسنیپ به ایفای نقش پرداخت. وی در ۱۴ ژانویهٔ ۲۰۱۶ به دلیل سرطان لوزالمعده درگذشت.', '1946', '2016', 'بریتانیا', 'Alan Rickman', 'https://fa.wikipedia.org/wiki/%D8%A2%D9%84%D9%86_%D8%B1%DB%8C%DA%A9%D9%85%D9%86', 'https://alanrickman.com')
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- کاترین واینر (playwright | Q6376237)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('کاترین واینر', public.normalize_farsi_text('کاترین واینر'), 'playwright', 'کاترین واینر روزنامه‌نگار و نمایشنامه‌نویس بریتانیایی است. او اولین سردبیر زن در گاردین است که در اول ژوئن ۲۰۱۵ به جای الن راسبریجر شد. واینر پیش از این که برای سمت سردبیری انتخاب شود، ریاست عملیات وب گاردین در استرالیا و ایالات متحده را بر عهده داشت.', '1971', NULL, 'بریتانیا', 'Katharine Viner', 'https://fa.wikipedia.org/wiki/%DA%A9%D8%A7%D8%AA%D8%B1%DB%8C%D9%86_%D9%88%D8%A7%DB%8C%D9%86%D8%B1', 'https://www.theguardian.com/profile/katharineviner')
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- سرژی بلبل (playwright | Q1383469)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('سرژی بلبل', public.normalize_farsi_text('سرژی بلبل'), 'playwright', NULL, '1963', NULL, 'اسپانیا', 'Sergi Belbel', 'https://en.wikipedia.org/wiki/Sergi_Belbel', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- کارلوس فوئنتس (playwright | Q154691)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('کارلوس فوئنتس', public.normalize_farsi_text('کارلوس فوئنتس'), 'playwright', 'کارلوس فوئنتس نویسنده مکزیکی و یکی از سرشناس‌ترین و پر آوازه‌ترین نویسندگان اسپانیایی زبان بود. آثار او به بسیاری از زبان‌ها ترجمه شده‌اند.', '1928', '2012', 'مکزیک', 'Carlos Fuentes', 'https://fa.wikipedia.org/wiki/%DA%A9%D8%A7%D8%B1%D9%84%D9%88%D8%B3_%D9%81%D9%88%D8%A6%D9%86%D8%AA%D8%B3', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- ووله سوئینکا (playwright | Q41488)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('ووله سوئینکا', public.normalize_farsi_text('ووله سوئینکا'), 'playwright', 'آکینوانده اولووله (وله) سوینکا نویسنده، شاعر، نمایشنامه‌نویس و فعال سیاسی اهل نیجریه است. وی در سال ۱۹۸۶، به پاس "دیدگاه فرهنگی گسترده و مضامین شاعرانه اش" برنده جایزه نوبل ادبیات شد. او سه رمان، ده مجموعه داستان کوتاه، هفت مجموعه شعر، بیست و پنج نمایش نامه و پنج خاطره نوشته است.', '1934', NULL, 'نیجریه', 'Wole Soyinka', 'https://fa.wikipedia.org/wiki/%D9%88%D9%84%D9%87_%D8%B3%D9%88%DB%8C%D9%86%DA%A9%D8%A7', 'https://www.wolesoyinkafoundation.org/')
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- مارکو فالاگوآستا (playwright | Q3846102)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('مارکو فالاگوآستا', public.normalize_farsi_text('مارکو فالاگوآستا'), 'playwright', NULL, '1970', NULL, 'ایتالیا', 'Marco Falaguasta', NULL, NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- مائورو گرائیانی (playwright | Q3852837)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('مائورو گرائیانی', public.normalize_farsi_text('مائورو گرائیانی'), 'playwright', NULL, '1962', NULL, 'ایتالیا', 'Mauro Graiani', NULL, NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- ژان پل آلگر (playwright | Q3168332)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('ژان پل آلگر', public.normalize_farsi_text('ژان پل آلگر'), 'playwright', NULL, '1951', NULL, 'فرانسه', 'Jean-Paul Alègre', NULL, NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- رمی دو وو (playwright | Q3456079)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('رمی دو وو', public.normalize_farsi_text('رمی دو وو'), 'playwright', NULL, '1963', NULL, 'فرانسه', 'Rémi de Vos', NULL, NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- برنارد پامرنس (playwright | Q2898455)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('برنارد پامرنس', public.normalize_farsi_text('برنارد پامرنس'), 'playwright', NULL, '1940', '2017', 'ایالات متحده آمریکا', 'Bernard Pomerance', 'https://en.wikipedia.org/wiki/Bernard_Pomerance', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- سوزان لوری پارکز (playwright | Q511432)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('سوزان لوری پارکز', public.normalize_farsi_text('سوزان لوری پارکز'), 'playwright', 'سوزان لوری پارکز یک فیلم‌نامه‌نویس، پدیدآور، و رمان‌نویس اهل ایالات متحده آمریکا است.', '1963', NULL, 'ایالات متحده آمریکا', 'Suzan-Lori Parks', 'https://fa.wikipedia.org/wiki/%D8%B3%D9%88%D8%B2%D8%A7%D9%86_%D9%84%D9%88%D8%B1%DB%8C_%D9%BE%D8%A7%D8%B1%DA%A9%D8%B2', 'http://suzanloriparks.com/')
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- سوزان سانتاگ (playwright | Q152824)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('سوزان سانتاگ', public.normalize_farsi_text('سوزان سانتاگ'), 'playwright', 'سوزان سانتَگ, ‏(۱۶ ژانویه ۱۹۳۳ – ۲۸ دسامبر ۲۰۰۴) نویسنده، نظریه‌پرداز ادبی و فعال سیاسی آمریکایی بود. از مشهورترین نوشته‌های او جستار «علیه تفسیر» است.', '1933', '2004', 'ایالات متحده آمریکا', 'Susan Sontag', 'https://fa.wikipedia.org/wiki/%D8%B3%D9%88%D8%B2%D8%A7%D9%86_%D8%B3%D8%A7%D9%86%D8%AA%D8%A7%DA%AF', 'http://www.susansontag.com')
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- پل ترو (playwright | Q510320)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('پل ترو', public.normalize_farsi_text('پل ترو'), 'playwright', 'پل ترو نویسنده و رمان‌نویس اهل ایالات متحده آمریکا است.', '1941', NULL, 'ایالات متحده آمریکا', 'Paul Theroux', 'https://fa.wikipedia.org/wiki/%D9%BE%D9%84_%D8%AA%D8%B1%D9%88', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- استفانو بننی (playwright | Q561116)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('استفانو بننی', public.normalize_farsi_text('استفانو بننی'), 'playwright', 'استفانو بننی ؛ نویسنده، شاعر و روزنامه‌نگار ایتالیایی بود.', '1947', '2025', 'ایتالیا', 'Stefano Benni', 'https://fa.wikipedia.org/wiki/%D8%A7%D8%B3%D8%AA%D9%81%D8%A7%D9%86%D9%88_%D8%A8%D9%86%D9%86%DB%8C', 'https://www.stefanobenni.it')
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- فدریکو د روبرتو (playwright | Q2641199)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('فدریکو د روبرتو', public.normalize_farsi_text('فدریکو د روبرتو'), 'playwright', 'فدریکو د روبرتو نویسنده ایتالیایی بود که به خاطر رمان تاریخی خود، به نایب‌السلطنه‌ها (۱۸۹۴) مشهور شد.', '1861', '1927', 'پادشاهی ایتالیا', 'Federico de Roberto', 'https://fa.wikipedia.org/wiki/%D9%81%D8%AF%D8%B1%DB%8C%DA%A9%D9%88_%D8%AF_%D8%B1%D9%88%D8%A8%D8%B1%D8%AA%D9%88', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- نلسون رودریگز (playwright | Q2411958)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('نلسون رودریگز', public.normalize_farsi_text('نلسون رودریگز'), 'playwright', NULL, '1912', '1980', 'برزیل', 'Nelson Rodrigues', 'https://en.wikipedia.org/wiki/Nelson_Rodrigues', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- چارلز فولر (playwright | Q1064470)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('چارلز فولر', public.normalize_farsi_text('چارلز فولر'), 'playwright', NULL, '1939', '2022', 'ایالات متحده آمریکا', 'Charles Fuller', 'https://en.wikipedia.org/wiki/Charles_Fuller', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- فرانک مک‌گینس (playwright | Q370940)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('فرانک مک‌گینس', public.normalize_farsi_text('فرانک مک‌گینس'), 'playwright', 'فرانک مک‌گینس نمایشنامه‌نویس، شاعر، ترجمه اهل جمهوری ایرلند است. دو نمایشنامه از او در ایران منتشر شده است.', '1953', NULL, 'ایرلند', 'Frank McGuinness', 'https://fa.wikipedia.org/wiki/%D9%81%D8%B1%D8%A7%D9%86%DA%A9_%D9%85%DA%A9%E2%80%8C%DA%AF%DB%8C%D9%86%D8%B3', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- لئونارد کوهن (playwright | Q1276)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('لئونارد کوهن', public.normalize_farsi_text('لئونارد کوهن'), 'playwright', 'لئونارد کوهن خواننده، ترانه‌سرا، شاعر و رمان‌نویس کانادایی بود. درونمایهٔ آثارش مذهب، سیاست، انزوا، افسردگی، جنسیت، فقدان، مرگ و روابط عاشقانه است.', '1934', '2016', 'کانادا', 'Leonard Cohen', 'https://fa.wikipedia.org/wiki/%D9%84%D8%A6%D9%88%D9%86%D8%A7%D8%B1%D8%AF_%DA%A9%D9%88%D9%87%D9%86', 'https://www.leonardcohen.com/')
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- بوریس ویان (playwright | Q7833)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('بوریس ویان', public.normalize_farsi_text('بوریس ویان'), 'playwright', 'بوریس ویان نویسنده، شاعر، ترانه‌سرا، خواننده، موسیقی‌دان جاز، نقاش و آهنگساز قرن بیستم میلادی اهل فرانسه بود. او هنرمندی جامع الاطراف بود اما اکنون بیشتر به واسطهٔ رمانهای جنجالی و صاحب‌سبکش شناخته می‌شود که گاه با نام حقیقی و گاه با نام مستعارِ «ورنون سولیوان» منتشر می‌شد.', '1920', '1959', 'فرانسه', 'Boris Vian', 'https://fa.wikipedia.org/wiki/%D8%A8%D9%88%D8%B1%DB%8C%D8%B3_%D9%88%DB%8C%D8%A7%D9%86', 'https://borisvian.org')
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- دونالد مارگولیز (playwright | Q531705)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('دونالد مارگولیز', public.normalize_farsi_text('دونالد مارگولیز'), 'playwright', 'دانالد مارگولیس یک نمایش‌نامه‌نویس اهل ایالات متحده آمریکا است.', '1954', NULL, 'ایالات متحده آمریکا', 'Donald Margulies', 'https://fa.wikipedia.org/wiki/%D8%AF%D8%A7%D9%86%D8%A7%D9%84%D8%AF_%D9%85%D8%A7%D8%B1%DA%AF%D9%88%D9%84%DB%8C%D8%B3', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- ژان پل ونزل (playwright | Q3168715)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('ژان پل ونزل', public.normalize_farsi_text('ژان پل ونزل'), 'playwright', NULL, '1947', NULL, 'فرانسه', 'Jean-Paul Wenzel', NULL, NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- نائومی والاس (playwright | Q3335849)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('نائومی والاس', public.normalize_farsi_text('نائومی والاس'), 'playwright', NULL, '1960', NULL, 'ایالات متحده آمریکا', 'Naomi Wallace', 'https://en.wikipedia.org/wiki/Naomi_Wallace', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- کریستوفر دورنگ (playwright | Q328590)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('کریستوفر دورنگ', public.normalize_farsi_text('کریستوفر دورنگ'), 'playwright', 'کریستوفر دورانگ نمایشنامه‌نویس مطرح آمریکایی بود که بیشتر به خاطر کمدی ابزورد سیاسی-اجتماعی‌اش شناخته می‌شود.', '1949', '2024', 'ایالات متحده آمریکا', 'Christopher Durang', 'https://fa.wikipedia.org/wiki/%DA%A9%D8%B1%DB%8C%D8%B3%D8%AA%D9%88%D9%81%D8%B1_%D8%AF%D9%88%D8%B1%D8%A7%D9%86%DA%AF', 'http://www.christopherdurang.com/')
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- گریزلدا گامبارو (playwright | Q468838)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('گریزلدا گامبارو', public.normalize_farsi_text('گریزلدا گامبارو'), 'playwright', NULL, '1928', '2026', 'آرژانتین', 'Griselda Gambaro', 'https://en.wikipedia.org/wiki/Griselda_Gambaro', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- محمد الخطیب (playwright | Q41586694)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('محمد الخطیب', public.normalize_farsi_text('محمد الخطیب'), 'playwright', NULL, '1980', NULL, 'فرانسه', 'Mohamed El Khatib', NULL, NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- گیوم پوا (playwright | Q39072790)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('گیوم پوا', public.normalize_farsi_text('گیوم پوا'), 'playwright', NULL, '1986', NULL, 'فرانسه', 'Guillaume Poix', NULL, NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- کلمنس جی‌ستز (playwright | Q1099987)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('کلمنس جی‌ستز', public.normalize_farsi_text('کلمنس جی‌ستز'), 'playwright', NULL, '1982', NULL, 'اتریش', 'Clemens J. Setz', 'https://en.wikipedia.org/wiki/Clemens_J._Setz', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- دومینیک بوش (playwright | Q112518850)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('دومینیک بوش', public.normalize_farsi_text('دومینیک بوش'), 'playwright', NULL, '1979', NULL, NULL, 'Dominik Busch', NULL, NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- آنه لپر (playwright | Q565514)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('آنه لپر', public.normalize_farsi_text('آنه لپر'), 'playwright', NULL, '1978', NULL, 'آلمان', 'Anne Lepper', NULL, NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- راینر ورنر فاسبیندر (playwright | Q44426)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('راینر ورنر فاسبیندر', public.normalize_farsi_text('راینر ورنر فاسبیندر'), 'playwright', 'راینر ورنر فاسبیندر کارگردان، فیلم‌نامه‌نویس، نمایشنامه‌نویس و بازیگر آلمانی بود. او یکی از کلیدی‌ترین فیلمسازان سینمای نوین آلمان پس از جنگ جهانی دوم به‌شمار می‌رود.', '1945', '1982', 'بایزون، آلمان غربی، آلمان', 'Rainer Werner Fassbinder', 'https://fa.wikipedia.org/wiki/%D8%B1%D8%A7%DB%8C%D9%86%D8%B1_%D9%88%D8%B1%D9%86%D8%B1_%D9%81%D8%A7%D8%B3%D8%A8%DB%8C%D9%86%D8%AF%D8%B1', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- آنتونیو تابوکی (playwright | Q231781)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('آنتونیو تابوکی', public.normalize_farsi_text('آنتونیو تابوکی'), 'playwright', 'آنتونیو تابوکی از نویسندگان ایتالیایی بود. وی استاد زبان و ادبیات پرتغالی در دانشگاه سی ینای شهر فلورانس و مترجم آثار فرناندو پسوآ به ایتالیایی بوده‌است.', '1943', '2012', 'ایتالیا، پرتغال، پادشاهی ایتالیا', 'Antonio Tabucchi', 'https://fa.wikipedia.org/wiki/%D8%A2%D9%86%D8%AA%D9%88%D9%86%DB%8C%D9%88_%D8%AA%D8%A7%D8%A8%D9%88%DA%A9%DB%8C', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- فرانسواز ساگان (playwright | Q1646)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('فرانسواز ساگان', public.normalize_farsi_text('فرانسواز ساگان'), 'playwright', 'فرانسواز ساگان رمان‌نویس و نمایشنامه نویس فرانسوی بود. ساگان یکی از نویسندگان موج نو فرانسه بود که به‌عنوان نماد طغیان جوانان در پاریس بعد از جنگ دوم و شکوفایی عصر اگزیستانسیالیسم توصیف شده‌است.', '1935', '2004', 'فرانسه', 'Françoise Sagan', 'https://fa.wikipedia.org/wiki/%D9%81%D8%B1%D8%A7%D9%86%D8%B3%D9%88%D8%A7%D8%B2_%D8%B3%D8%A7%DA%AF%D8%A7%D9%86', 'http://www.francoisesagan.fr/')
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- شون اوکیسی (playwright | Q315170)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('شون اوکیسی', public.normalize_farsi_text('شون اوکیسی'), 'playwright', 'شان اوکیسی شاعر و نمایشنامه‌نویس، در ۳۰ مارس سال ۱۸۸۰ در دوبلین به دنیا آمده است. کودکی‌اش را در سختی و تنگدستی گذراند و در چهارده سالگی خواندن و نوشتن آموخت.', '1880', '1964', 'ایرلند', 'Seán O''Casey', 'https://fa.wikipedia.org/wiki/%D8%B4%D8%A7%D9%86_%D8%A7%D9%88%DA%A9%DB%8C%D8%B3%DB%8C', 'http://www.seanocasey.co.uk/')
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- شون او کیسی (playwright | Q315170)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('شون او کیسی', public.normalize_farsi_text('شون او کیسی'), 'playwright', 'شان اوکیسی شاعر و نمایشنامه‌نویس، در ۳۰ مارس سال ۱۸۸۰ در دوبلین به دنیا آمده است. کودکی‌اش را در سختی و تنگدستی گذراند و در چهارده سالگی خواندن و نوشتن آموخت.', '1880', '1964', 'ایرلند', 'Seán O''Casey', 'https://fa.wikipedia.org/wiki/%D8%B4%D8%A7%D9%86_%D8%A7%D9%88%DA%A9%DB%8C%D8%B3%DB%8C', 'http://www.seanocasey.co.uk/')
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- لئونه امانوئل بردره (playwright | Q3229755)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('لئونه امانوئل بردره', public.normalize_farsi_text('لئونه امانوئل بردره'), 'playwright', NULL, '1819', '1801', NULL, 'Leone Emanuele Bardare', 'https://en.wikipedia.org/wiki/Leone_Emanuele_Bardare', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- اولیویه پی (playwright | Q225531)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('اولیویه پی', public.normalize_farsi_text('اولیویه پی'), 'playwright', 'الیویه پی هنرپیشه و نویسنده اهل فرانسه است. مذهب وی کاتولیک است. این هنرمند همجنسگرا می‌باشد. وی از سال ۱۹۸۳ میلادی تاکنون مشغول فعالیت بوده‌است. از فیلم‌هایی که وی در آن ظاهر شده است می‌توان به اواخر اوت، اوایل سپتامبر اشاره کرد.', '1965', NULL, 'فرانسه', 'Olivier Py', 'https://fa.wikipedia.org/wiki/%D8%A7%D9%84%DB%8C%D9%88%DB%8C%D9%87_%D9%BE%DB%8C', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- موتسو تاکاهاشی (playwright | Q3045558)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('موتسو تاکاهاشی', public.normalize_farsi_text('موتسو تاکاهاشی'), 'playwright', NULL, '1937', NULL, 'ژاپن', 'Mutsuo Takahashi', 'https://en.wikipedia.org/wiki/Mutsuo_Takahashi', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- ژان راسین (playwright | Q742)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('ژان راسین', public.normalize_farsi_text('ژان راسین'), 'playwright', 'ژان راسین (۲۲ دسامبر ۱۶۳۹-۲۱ آوریل ۱۶۹۹) همراه با کورنی و مولیر یکی از ۳ درامنویس برتر قرن هفدهم فرانسه است. او بیش‌تر به نوشتن سوگ نامه می‌پرداخت، ولی یک کمدی نیز از خود برجای گذاشت.', '1639', '1699', 'پادشاهی فرانسه', 'Jean Racine', 'https://fa.wikipedia.org/wiki/%DA%98%D8%A7%D9%86_%D8%B1%D8%A7%D8%B3%DB%8C%D9%86', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- برنارد وربر (playwright | Q12054)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('برنارد وربر', public.normalize_farsi_text('برنارد وربر'), 'playwright', 'برنارد وربر رمان‌نویس، داستان‌کوتاه‌نویس و فیلم‌نامه‌نویس قرن بیستم میلادی اهل فرانسه است.', '1961', NULL, 'فرانسه', 'Bernard Werber', 'https://fa.wikipedia.org/wiki/%D8%A8%D8%B1%D9%86%D8%A7%D8%B1_%D9%88%D8%B1%D8%A8%D9%87', 'http://www.bernardwerber.com/')
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- دنیل هالپرن (playwright | Q55941553)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('دنیل هالپرن', public.normalize_farsi_text('دنیل هالپرن'), 'playwright', NULL, '1945', NULL, NULL, 'Daniel Halpern', 'https://en.wikipedia.org/wiki/Daniel_Halpern', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- آلکسی آربوزف (playwright | Q678053)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('آلکسی آربوزف', public.normalize_farsi_text('آلکسی آربوزف'), 'playwright', NULL, '1908', '1986', 'امپراتوری روسیه، اتحاد جماهیر شوروی', 'Aleksei Arbuzov', 'https://en.wikipedia.org/wiki/Aleksei_Arbuzov', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- لنفورد ویلسون (playwright | Q503635)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('لنفورد ویلسون', public.normalize_farsi_text('لنفورد ویلسون'), 'playwright', 'لنفورد ویسلون یک نمایش‌نامه‌نویس اهل ایالات متحده آمریکا بود.', '1937', '2011', 'ایالات متحده آمریکا', 'Lanford Wilson', 'https://fa.wikipedia.org/wiki/%D9%84%D9%86%D9%81%D9%88%D8%B1%D8%AF_%D9%88%DB%8C%D8%B3%D9%84%D9%88%D9%86', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- جان گوئر (playwright | Q320556)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('جان گوئر', public.normalize_farsi_text('جان گوئر'), 'playwright', 'جان گوئیر یک پدیدآور و نمایشنامه‌نویس اهل ایالات متحده آمریکا است.', '1938', NULL, 'ایالات متحده آمریکا', 'John Guare', 'https://fa.wikipedia.org/wiki/%D8%AC%D8%A7%D9%86_%DA%AF%D9%88%D8%A6%DB%8C%D8%B1', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- آ. ر. گرنی (playwright | Q328627)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('آ. ر. گرنی', public.normalize_farsi_text('آ. ر. گرنی'), 'playwright', NULL, '1930', '2017', 'ایالات متحده آمریکا', 'A. R. Gurney', 'https://en.wikipedia.org/wiki/A._R._Gurney', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- آئورلیو پس (playwright | Q55281305)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('آئورلیو پس', public.normalize_farsi_text('آئورلیو پس'), 'playwright', NULL, '1942', '2020', 'ایتالیا', 'Aurelio Pes', NULL, NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- کریستوفر دورانگ (playwright | Q328590)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('کریستوفر دورانگ', public.normalize_farsi_text('کریستوفر دورانگ'), 'playwright', 'کریستوفر دورانگ نمایشنامه‌نویس مطرح آمریکایی بود که بیشتر به خاطر کمدی ابزورد سیاسی-اجتماعی‌اش شناخته می‌شود.', '1949', '2024', 'ایالات متحده آمریکا', 'Christopher Durang', 'https://fa.wikipedia.org/wiki/%DA%A9%D8%B1%DB%8C%D8%B3%D8%AA%D9%88%D9%81%D8%B1_%D8%AF%D9%88%D8%B1%D8%A7%D9%86%DA%AF', 'http://www.christopherdurang.com/')
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- یامازاکی ماساکازو (playwright | Q11468118)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('یامازاکی ماساکازو', public.normalize_farsi_text('یامازاکی ماساکازو'), 'playwright', NULL, '1934', '2020', 'ژاپن، امپراتوری ژاپن', 'Masakazu Yamazaki', 'https://en.wikipedia.org/wiki/Masakazu_Yamazaki', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- مارک ریون‌هیل (playwright | Q1798017)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('مارک ریون‌هیل', public.normalize_farsi_text('مارک ریون‌هیل'), 'playwright', 'مارک ریون‌هیل نمایشنامه‌نویس، فیلم‌نامه‌نویس، بازیگر تئاتر، روزنامه‌نگار، و کارگردان نمایش اهل بریتانیا است. آثار او نخستین‌بار با ترجمه‌های حمید دشتی در ایران معرفی و منتشر شد: نمایشنامه‌ی «بُرش» نشر کرگدن، «آزمایش/ استخر (خالی)» انتشارات مروارید، «آن طرف»، «ترکه» و «تصویرهای بی‌پروا» نشر کتاب دیدآور.', '1966', NULL, 'بریتانیا', 'Mark Ravenhill', 'https://fa.wikipedia.org/wiki/%D9%85%D8%A7%D8%B1%DA%A9_%D8%B1%D8%A7%D9%88%D9%86%E2%80%8C%D9%87%DB%8C%D9%84', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- وله شوینکا (playwright | Q41488)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('وله شوینکا', public.normalize_farsi_text('وله شوینکا'), 'playwright', 'آکینوانده اولووله (وله) سوینکا نویسنده، شاعر، نمایشنامه‌نویس و فعال سیاسی اهل نیجریه است. وی در سال ۱۹۸۶، به پاس "دیدگاه فرهنگی گسترده و مضامین شاعرانه اش" برنده جایزه نوبل ادبیات شد. او سه رمان، ده مجموعه داستان کوتاه، هفت مجموعه شعر، بیست و پنج نمایش نامه و پنج خاطره نوشته است.', '1934', NULL, 'نیجریه', 'Wole Soyinka', 'https://fa.wikipedia.org/wiki/%D9%88%D9%84%D9%87_%D8%B3%D9%88%DB%8C%D9%86%DA%A9%D8%A7', 'https://www.wolesoyinkafoundation.org/')
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- یوپ آدمیرال (playwright | Q2208309)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('یوپ آدمیرال', public.normalize_farsi_text('یوپ آدمیرال'), 'playwright', NULL, '1937', '2006', 'پادشاهی هلند', 'Joop Admiraal', NULL, NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- جان میلینگتن سینگ (playwright | Q213447)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('جان میلینگتن سینگ', public.normalize_farsi_text('جان میلینگتن سینگ'), 'playwright', 'جان میلینگتون سینگ یک نمایش‌نامه‌نویس، سفرنامه نویس، شاعر و گردآورندهٔ افسانه‌های قدیمی اهل ایرلند بود. او یکی از چهره‌های کلیدی در «جنبش احیای ادبی ایرلند» بود و در تأسیس «تئاتر ابی» نیز نقش عمده‌ای داشت.', '1871', '1909', 'ایرلند', 'John Millington Synge', 'https://fa.wikipedia.org/wiki/%D8%AC%D8%A7%D9%86_%D9%85%DB%8C%D9%84%DB%8C%D9%86%DA%AF%D8%AA%D9%88%D9%86_%D8%B3%DB%8C%D9%86%DA%AF', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- آن‌مری مک‌دونالد (playwright | Q437321)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('آن‌مری مک‌دونالد', public.normalize_farsi_text('آن‌مری مک‌دونالد'), 'playwright', 'اَن-مری مک‌دانلد بازیگر تئاتر و سینما، مجری تلویزیون، رمان‌نویس، روزنامه‌نگار و نویسنده اهل کانادا است. وی نویسندۀ مقیم در دانشگاه کنکوردیا است و از مدرک افتخاری از انشگاه ویندزور دارد.', '1958', NULL, 'کانادا', 'Ann-Marie MacDonald', 'https://fa.wikipedia.org/wiki/%D8%A7%D9%86-%D9%85%D8%B1%DB%8C_%D9%85%DA%A9%E2%80%8C%D8%AF%D8%A7%D9%86%D9%84%D8%AF', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- هرب گاردنر (playwright | Q113570)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('هرب گاردنر', public.normalize_farsi_text('هرب گاردنر'), 'playwright', NULL, '1934', '2003', 'ایالات متحده آمریکا', 'Herb Gardner', 'https://en.wikipedia.org/wiki/Herb_Gardner', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- ویکتور هائیم (playwright | Q3557356)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('ویکتور هائیم', public.normalize_farsi_text('ویکتور هائیم'), 'playwright', NULL, '1935', NULL, 'فرانسه', 'Victor Haïm', 'https://en.wikipedia.org/wiki/Victor_Ha%C3%AFm', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- کیکوچی کان (playwright | Q647687)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('کیکوچی کان', public.normalize_farsi_text('کیکوچی کان'), 'playwright', 'کان کیکوچی رمان‌نویس اهل ژاپن بود.', '1888', '1948', 'ژاپن، امپراتوری ژاپن', 'Kan Kikuchi', 'https://fa.wikipedia.org/wiki/%DA%A9%D8%A7%D9%86_%DA%A9%DB%8C%DA%A9%D9%88%DA%86%DB%8C', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- هانس ورنر کروزینگر (playwright | Q20752938)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('هانس ورنر کروزینگر', public.normalize_farsi_text('هانس ورنر کروزینگر'), 'playwright', NULL, '1962', NULL, 'آلمان', 'Hans-Werner Kroesinger', NULL, NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- الن گرا (playwright | Q2829841)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('الن گرا', public.normalize_farsi_text('الن گرا'), 'playwright', NULL, '1951', '2017', 'فرانسه', 'Alain Gautré', NULL, NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- چیوری میاگاوا (playwright | Q27975263)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('چیوری میاگاوا', public.normalize_farsi_text('چیوری میاگاوا'), 'playwright', NULL, NULL, NULL, 'ایالات متحده آمریکا', 'Chiori Miyagawa', 'https://en.wikipedia.org/wiki/Chiori_Miyagawa', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- پی‌یر ژان (playwright | Q112556197)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('پی‌یر ژان', public.normalize_farsi_text('پی‌یر ژان'), 'playwright', NULL, '1947', '1993', NULL, 'Pierre Jenn', NULL, NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- امه سه‌زر (playwright | Q223955)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('امه سه‌زر', public.normalize_farsi_text('امه سه‌زر'), 'playwright', 'اِمه فرنان داوید سزر شاعر سیاه‌پوست فرانسوی‌زبان و فعال سیاسی فرانسوی بود.', '1913', '2008', 'فرانسه', 'Aimé Césaire', 'https://fa.wikipedia.org/wiki/%D8%A7%D9%85%D9%87_%D8%B3%D8%B2%D8%B1', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- جوزف چایکین (playwright | Q6282054)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('جوزف چایکین', public.normalize_farsi_text('جوزف چایکین'), 'playwright', NULL, '1935', '2003', 'ایالات متحده آمریکا', 'Joseph Chaikin', 'https://en.wikipedia.org/wiki/Joseph_Chaikin', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- تینا هاو (playwright | Q15488944)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('تینا هاو', public.normalize_farsi_text('تینا هاو'), 'playwright', NULL, '1937', '2023', 'ایالات متحده آمریکا', 'Tina Howe', 'https://en.wikipedia.org/wiki/Tina_Howe', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- استیون دایتز (playwright | Q7614635)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('استیون دایتز', public.normalize_farsi_text('استیون دایتز'), 'playwright', NULL, '1958', NULL, 'ایالات متحده آمریکا', 'Steven Dietz', 'https://en.wikipedia.org/wiki/Steven_Dietz', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- ریچارد پارسونز (playwright | Q16090883)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('ریچارد پارسونز', public.normalize_farsi_text('ریچارد پارسونز'), 'playwright', NULL, '1928', '2016', 'بریتانیا', 'Richard Parsons', 'https://en.wikipedia.org/wiki/Richard_Parsons_(diplomat)', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- میخائیل زوشنکو (playwright | Q360507)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('میخائیل زوشنکو', public.normalize_farsi_text('میخائیل زوشنکو'), 'playwright', 'میخاییل میخایلُویچ زوشّنکو (روسی: Михаи́л Миха́йлович Зо́щенко؛ نویسنده و نمایشنامه‌نویس روسی بود.', '1894', '1958', 'امپراتوری روسیه، اتحاد جماهیر شوروی', 'Mikhail Zoshchenko', 'https://fa.wikipedia.org/wiki/%D9%85%DB%8C%D8%AE%D8%A7%DB%8C%DB%8C%D9%84_%D8%B2%D9%88%D8%B4%D9%86%DA%A9%D9%88', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- ریچارد گرینبرگ (playwright | Q2149632)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('ریچارد گرینبرگ', public.normalize_farsi_text('ریچارد گرینبرگ'), 'playwright', NULL, '1958', '2025', 'ایالات متحده آمریکا', 'Richard Greenberg', 'https://en.wikipedia.org/wiki/Richard_Greenberg', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- نینا ببر (playwright | Q6016870)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('نینا ببر', public.normalize_farsi_text('نینا ببر'), 'playwright', NULL, NULL, NULL, 'ایالات متحده آمریکا', 'Neena Beber', 'https://en.wikipedia.org/wiki/Neena_Beber', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- الیاس کانتی (playwright | Q80064)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('الیاس کانتی', public.normalize_farsi_text('الیاس کانتی'), 'playwright', 'الیاس کانتی ، رمان‌نویس بلغاری بریتانیایی بود. وی در سال ۱۹۸۱ برنده جایزه نوبل ادبیات شد. او به زبان‌های بلغاری، انگلیسی، فرانسوی، آلمانی، لادینو تکلم می‌کرد. رمان نابینایی در فهرست ۱۰۰۱ کتاب که باید قبل از مرگ بخوانید و همچنین فهرست روزنامه گاردین قرار دارد.', '1905', '1994', 'بریتانیا، بلغارستان', 'Elias Canetti', 'https://fa.wikipedia.org/wiki/%D8%A7%D9%84%DB%8C%D8%A7%D8%B3_%DA%A9%D8%A7%D9%86%D8%AA%DB%8C', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- آنتونی شفر (playwright | Q573997)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('آنتونی شفر', public.normalize_farsi_text('آنتونی شفر'), 'playwright', 'آنتونی جاشوا شِیفر نمایشنامه‌نویس فیلمنامه‌نویس، رمان‌نویس، وکیل مدافع و مدیر تبلیغاتی انگلیسی بود.', '1926', '2001', 'بریتانیا', 'Anthony Shaffer', 'https://fa.wikipedia.org/wiki/%D8%A2%D9%86%D8%AA%D9%88%D9%86%DB%8C_%D8%B4%DB%8C%D9%81%D8%B1', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- اودون فون هوروات (playwright | Q84455)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('اودون فون هوروات', public.normalize_farsi_text('اودون فون هوروات'), 'playwright', NULL, '1901', '1938', 'مجارستان، آلمان، اتریش', 'Ödön von Horváth', 'https://en.wikipedia.org/wiki/%C3%96d%C3%B6n_von_Horv%C3%A1th', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- مری جونز (playwright | Q6762892)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('مری جونز', public.normalize_farsi_text('مری جونز'), 'playwright', 'ماری جونز بازیگر، نمایشنامه‌نویس، و نویسنده اهل بریتانیا است.', '1951', NULL, 'بریتانیا', 'Marie Jones', 'https://fa.wikipedia.org/wiki/%D9%85%D8%A7%D8%B1%DB%8C_%D8%AC%D9%88%D9%86%D8%B2', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- جان پاتریک (playwright | Q4347021)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('جان پاتریک', public.normalize_farsi_text('جان پاتریک'), 'playwright', NULL, '1905', '1995', 'ایالات متحده آمریکا', 'John Patrick', 'https://en.wikipedia.org/wiki/John_Patrick_(dramatist)', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- مارگارت ادسن (playwright | Q516100)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('مارگارت ادسن', public.normalize_farsi_text('مارگارت ادسن'), 'playwright', NULL, '1961', NULL, 'ایالات متحده آمریکا', 'Margaret Edson', 'https://en.wikipedia.org/wiki/Margaret_Edson', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- پیتر وایس (playwright | Q1385015)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('پیتر وایس', public.normalize_farsi_text('پیتر وایس'), 'playwright', NULL, '1984', NULL, 'آلمان', 'Peter Weiss', NULL, NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- آگاتا کریستی (playwright | Q35064)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('آگاتا کریستی', public.normalize_farsi_text('آگاتا کریستی'), 'playwright', 'آگاتا کریستی، DBE نویسنده مشهور انگلیسی و خالق داستان‌های جنایی و ادبیات کارآگاهی بود. کریستی، نویسنده‌ای است که کتاب‌هایش تاکنون بیشترین ترجمه را به زبان‌های مختلف دنیا داشته‌است.', '1890', '1976', 'بریتانیا، پادشاهی متحد بریتانیای کبیر و ایرلند', 'Agatha Christie', 'https://fa.wikipedia.org/wiki/%D8%A2%DA%AF%D8%A7%D8%AA%D8%A7_%DA%A9%D8%B1%DB%8C%D8%B3%D8%AA%DB%8C', 'https://agathachristie.com')
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- جان مورتیمر (playwright | Q973713)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('جان مورتیمر', public.normalize_farsi_text('جان مورتیمر'), 'playwright', 'جان کلیفورد مورتیمر ؛ نمایشنامه‌نویس، فیلم‌نامه‌نویس، و پدیدآور اهل بریتانیا بود.', '1923', '2009', 'بریتانیا، پادشاهی متحد بریتانیای کبیر و ایرلند', 'John Mortimer', 'https://fa.wikipedia.org/wiki/%D8%AC%D8%A7%D9%86_%D9%85%D9%88%D8%B1%D8%AA%DB%8C%D9%85%D8%B1', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- شروود اندرسن (playwright | Q233898)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('شروود اندرسن', public.normalize_farsi_text('شروود اندرسن'), 'playwright', 'شروود اندرسن از نویسندگان برجستهٔ آمریکایی است. وی از نویسندگان عصر طلایی داستان کوتاه در آمریکا به‌شمار می‌رود. داستان‌های اندرسون روایت زندگی طبقه متوسط جامعه آمریکا و به ویژه آدم‌های حاشیه اجتماع است. آدم‌هایی محروم و ناکام که گریزی جز تنهایی و خیال‌بافی ندارند.', '1876', '1941', 'ایالات متحده آمریکا', 'Sherwood Anderson', 'https://fa.wikipedia.org/wiki/%D8%B4%D8%B1%D9%88%D9%88%D8%AF_%D8%A7%D9%86%D8%AF%D8%B1%D8%B3%D9%86', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- هارولد بریگهاوس (playwright | Q5660172)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('هارولد بریگهاوس', public.normalize_farsi_text('هارولد بریگهاوس'), 'playwright', NULL, '1882', '1958', NULL, 'Harold Brighouse', 'https://en.wikipedia.org/wiki/Harold_Brighouse', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- حسین مهکام (playwright | Q56359178)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('حسین مهکام', public.normalize_farsi_text('حسین مهکام'), 'playwright', 'حسین مَهکام کارگردان، فیلم‌نامه‌نویس و تهیه‌کنندۀ سینمای ایران است. وی فارغ‌التحصیل رشتۀ فلسفه و کلام و همچنین رشتۀ تئاتر است و فعالیت سینمایی خود را از سال ۱۳۸۵ با فیلم «آدم» آغاز کرد.', '۱۳۵۹', NULL, 'ایران', 'Hossein Mahkam', 'https://fa.wikipedia.org/wiki/%D8%AD%D8%B3%DB%8C%D9%86_%D9%85%D9%87%DA%A9%D8%A7%D9%85', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- حسین پاکدل (playwright | Q5938566)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('حسین پاکدل', public.normalize_farsi_text('حسین پاکدل'), 'playwright', 'حسین پاکدل نویسنده، کارگردان تئاتر و بازیگر ایرانی است. او در سال‌های ۱۳۶۶ تا ۱۳۷۳، مدیر پخش شبکه یک و هم‌چنین مدیر دوره‌های دهم و یازدهم جشنوارهٔ بین‌المللی فیلم‌های کودکان و نوجوانان بود. پاکدل مدتی نیز مدیر تئاتر شهر بود.', '۱۳۳۸', NULL, 'ایران', 'Hossein Pakdel', 'https://fa.wikipedia.org/wiki/%D8%AD%D8%B3%DB%8C%D9%86_%D9%BE%D8%A7%DA%A9%D8%AF%D9%84', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- مسعود خیام (playwright | Q5939840)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('مسعود خیام', public.normalize_farsi_text('مسعود خیام'), 'playwright', 'مسعود خیام نویسنده و مترجم ایرانی است.', '۱۳۲۶', NULL, 'ایران', 'Masud Khayyam', 'https://fa.wikipedia.org/wiki/%D9%85%D8%B3%D8%B9%D9%88%D8%AF_%D8%AE%DB%8C%D8%A7%D9%85', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- دیوید فار (playwright | Q5233558)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('دیوید فار', public.normalize_farsi_text('دیوید فار'), 'playwright', 'دیوید فار کارگردان نمایش، نمایشنامه‌نویس، فیلم‌نامه‌نویس، نویسنده و معاون مدیر رویال شکسپیر کامپنی است. وی دانش‌آموختهٔ دانشگاه کمبریج است و کارش را از کارگردانی تئاتر در دانشگاه شروع کرد و در سال۱۹۹۱ در جشنواره ادینبرو فرینج برنده جایزه شد.', '1969', NULL, 'بریتانیا', 'David Farr', 'https://fa.wikipedia.org/wiki/%D8%AF%DB%8C%D9%88%DB%8C%D8%AF_%D9%81%D8%A7%D8%B1_(%D9%86%D9%88%DB%8C%D8%B3%D9%86%D8%AF%D9%87)', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- گیسلی اورن گاردارسن (playwright | Q15929501)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('گیسلی اورن گاردارسن', public.normalize_farsi_text('گیسلی اورن گاردارسن'), 'playwright', 'گیسلی اورن گاردارشون فیلم‌نامه‌نویس، بازیگر، تهیه‌کننده فیلم و کارگردان اهل ایسلند است. وی دانش‌آموختۀ دانشگاه هنر ایسلند است. او می‌خواست در اسلو نمایش‌نامه‌خوانی بخواند اما در ورود به این رشته موفق نشد.', '1973', NULL, 'ایسلند', 'Gísli Örn Garðarsson', 'https://fa.wikipedia.org/wiki/%DA%AF%DB%8C%D8%B3%D9%84%DB%8C_%D8%A7%D9%88%D8%B1%D9%86_%DA%AF%D8%A7%D8%B1%D8%AF%D8%A7%D8%B1%D8%B4%D9%88%D9%86', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- استیون برکوف (playwright | Q529849)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('استیون برکوف', public.normalize_farsi_text('استیون برکوف'), 'playwright', 'استیون برکوف بازیگر، نویسنده و کارگردان اهل بریتانیا است. وی از سال ۱۹۶۲ میلادی تاکنون مشغول فعالیت بوده‌است.', '1937', NULL, 'بریتانیا', 'Steven Berkoff', 'https://fa.wikipedia.org/wiki/%D8%A7%D8%B3%D8%AA%DB%8C%D9%88%D9%86_%D8%A8%D8%B1%DA%A9%D9%88%D9%81', 'http://www.stevenberkoff.com')
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- داود فتحعلی‌بیگی (playwright | Q31070313)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('داود فتحعلی‌بیگی', public.normalize_farsi_text('داود فتحعلی‌بیگی'), 'playwright', 'داوود فتحعلی بیگی بازیگر اهل ایران است.', '۱۳۲۹', NULL, 'ایران', 'Davood Fathalibeigi', 'https://fa.wikipedia.org/wiki/%D8%AF%D8%A7%D9%88%D9%88%D8%AF_%D9%81%D8%AA%D8%AD%D8%B9%D9%84%DB%8C%E2%80%8C%D8%A8%DB%8C%DA%AF%DB%8C', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- رضا کمال شهرزاد (playwright | Q5952556)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('رضا کمال شهرزاد', public.normalize_farsi_text('رضا کمال شهرزاد'), 'playwright', 'کبری امین‌سعیدی با نام هنری شهرزاد، بازیگر و نویسندهٔ ایرانی بود. او یکی از نخستین فیلمسازان زن در سینمای ایران محسوب می‌شود.', '۱۳۲۹', '۱۴۰۴', 'ایران', 'Shahrzad', 'https://fa.wikipedia.org/wiki/%D8%B4%D9%87%D8%B1%D8%B2%D8%A7%D8%AF_(%D8%A8%D8%A7%D8%B2%DB%8C%DA%AF%D8%B1)', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- ژیرایر آنانیان (playwright | Q8070849)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('ژیرایر آنانیان', public.normalize_farsi_text('ژیرایر آنانیان'), 'playwright', 'ژیرایر هرایری آنانیان (تر-آنانیان) یک نمایش‌نامه‌نویس اهل ارمنستان بود.', '1934', '2004', 'اتحاد جماهیر شوروی، ارمنستان', 'Zhirayr Ananyan', 'https://fa.wikipedia.org/wiki/%DA%98%DB%8C%D8%B1%D8%A7%DB%8C%D8%B1_%D8%A2%D9%86%D8%A7%D9%86%DB%8C%D8%A7%D9%86', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- کالیداسه (playwright | Q7011)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('کالیداسه', public.normalize_farsi_text('کالیداسه'), 'playwright', 'کالیداس یا کالیداسه نمایشنامهنویس و شاعر نامدار کلاسیک زبان سانسکریت و هند بود.', NULL, NULL, NULL, 'Kalidasa', 'https://fa.wikipedia.org/wiki/%DA%A9%D8%A7%D9%84%DB%8C%D8%AF%D8%A7%D8%B3', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- جز باترورث (playwright | Q1688756)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('جز باترورث', public.normalize_farsi_text('جز باترورث'), 'playwright', 'جرمی «جز» باترورث نمایشنامه‌نویس، فیلم‌نامه‌نویس و کارگردان فیلم انگلیسی است. او فیلم‌نامه‌هایی را با همکاری برادرانش جان هنری و تام نوشته است.', '1969', NULL, 'بریتانیا', 'Jez Butterworth', 'https://fa.wikipedia.org/wiki/%D8%AC%D8%B2_%D8%A8%D8%A7%D8%AA%D8%B1%D9%88%D8%B1%D8%AB', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- ایرج صغیری (playwright | Q6543461)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('ایرج صغیری', public.normalize_farsi_text('ایرج صغیری'), 'playwright', 'ایرج صغیری متولد بوشهر، کوی شکری، بازیگر، کارگردان، نمایشنامه‌نویس و داستان‌نویس ایرانی‌ بود.او با بازی در نقش ابوذر در تئاتری که با همکاری داریوش ارجمند و نظارت علی شریعتی در دانشگاه فردوسی و حسینیه ارشاد اجرا شد، توانست مهارت خود را به نمایش بگذارد و به محبوبیت دست یابد.', '۱۳۲۵', '۱۴۰۴', 'ایران', 'Iraj Saghiri', 'https://fa.wikipedia.org/wiki/%D8%A7%DB%8C%D8%B1%D8%AC_%D8%B5%D8%BA%DB%8C%D8%B1%DB%8C', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- لیلی عاج (playwright | Q116698467)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('لیلی عاج', public.normalize_farsi_text('لیلی عاج'), 'playwright', 'لیلی عاج نویسنده، کارگردان و فیلم‌نامه‌نویس اهل ایران است. وی برای کارگردانی و نویسندگی سرهنگ ثریا (۱۴۰۱) که نخستین اثر سینمایی خود و با تهیه‌کنندگی موسسه اوج بود، موفق به دریافت دیپلم افتخار و سیمرغ بلورین گوهرشاد در چهل و یکمین دوره جشنواره بین‌المللی فیلم فجر شد.', NULL, NULL, 'ایران', 'Leili Aaj', 'https://fa.wikipedia.org/wiki/%D9%84%DB%8C%D9%84%DB%8C_%D8%B9%D8%A7%D8%AC', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- عبدالحسین نوشین (playwright | Q5954046)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('عبدالحسین نوشین', public.normalize_farsi_text('عبدالحسین نوشین'), 'playwright', 'سید عبدالحسین نوشین نمایش‌نامه‌نویس، کارگردان تئاتر و شاهنامه‌پژوه ایرانی و از مصححان شاهنامه مشهور به مسکو بود.', '۱۲۸۵', '۱۳۵۰', 'ایران', 'ʻAbd al-Ḥusayn Nūshīn', 'https://fa.wikipedia.org/wiki/%D8%B9%D8%A8%D8%AF%D8%A7%D9%84%D8%AD%D8%B3%DB%8C%D9%86_%D9%86%D9%88%D8%B4%DB%8C%D9%86', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- محمد طلوعی (playwright | Q6892497)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('محمد طلوعی', public.normalize_farsi_text('محمد طلوعی'), 'playwright', 'محمد طلوعی، نویسنده، فیلم‌نامه‌نویس و شاعر اهل ایران و موسس و سردبیر مجله‌ی ناداستان بود و حالا سردبیر ضمیمه‌ی ادبی مجله‌ی طبل است. او فارغ‌التحصیل رشته سینما از دانشگاه سوره و ادبیات نمایشی از پردیس هنرهای زیبای دانشگاه تهران است و در مجلات همشهری داستان، ۲۴، ناداستان، آنگاه و سان، داستان‌ها و ناداستان‌هایی منتشر…', '۱۳۵۸', NULL, 'ایران', 'Mohammad Tolouei', 'https://fa.wikipedia.org/wiki/%D9%85%D8%AD%D9%85%D8%AF_%D8%B7%D9%84%D9%88%D8%B9%DB%8C', 'http://www.mohammadtolouei.com')
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- پل استر (playwright | Q214642)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('پل استر', public.normalize_farsi_text('پل استر'), 'playwright', 'پال بنجامین اُستِر رمان‌نویس، فیلم‌ساز، شاعر و مترجم آمریکایی بود. شهرت او بیشتر به خاطر مجموعهٔ سه‌گانه نیویورک است. از فیلم‌نامه‌های او می‌توان به لولو روی پل اشاره کرد. کتاب‌های او به بیش از چهل زبان ترجمه شده‌اند.', '1947', '2024', 'ایالات متحده آمریکا', 'Paul Auster', 'https://fa.wikipedia.org/wiki/%D9%BE%D9%84_%D8%A7%D8%B3%D8%AA%D8%B1', 'http://paul-auster.com/')
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- اسلاوومیر مروژک (playwright | Q18832)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('اسلاوومیر مروژک', public.normalize_farsi_text('اسلاوومیر مروژک'), 'playwright', 'اسلاومیر مروژک نمایشنامه‌نویس و نویسنده لهستانی بود.', '1930', '2013', 'لهستان، فرانسه', 'Sławomir Mrożek', 'https://fa.wikipedia.org/wiki/%D8%A7%D8%B3%D9%84%D8%A7%D9%88%D9%85%DB%8C%D8%B1_%D9%85%D8%B1%D9%88%DA%98%DA%A9', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- پیام یزدانی (playwright | Q136186187)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('پیام یزدانی', public.normalize_farsi_text('پیام یزدانی'), 'playwright', NULL, '1994', NULL, 'آلمان', 'Payam Yazdani', NULL, NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- براین فری‌یل (playwright | Q283227)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('براین فری‌یل', public.normalize_farsi_text('براین فری‌یل'), 'playwright', 'برایان فریل نمایشنامه‌نویس و نویسنده داستان کوتاه ایرلندی بود. او که از مهم‌ترین نمایشنامه‌نویسان انگلیسی‌زبان نسل خود محسوب می‌شود، به نام چخوف ایرلند هم شناخته می‌شد.', '1929', '2015', 'ایرلند', 'Brian Friel', 'https://fa.wikipedia.org/wiki/%D8%A8%D8%B1%D8%A7%DB%8C%D8%A7%D9%86_%D9%81%D8%B1%DB%8C%D9%84', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- سجاد افشاریان (playwright | Q25423924)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('سجاد افشاریان', public.normalize_farsi_text('سجاد افشاریان'), 'playwright', 'سجاد افشاریان نویسنده، بازیگر، کارگردان و تهیه کننده ایرانی است.', NULL, NULL, NULL, 'Sajad Afsharian', 'https://fa.wikipedia.org/wiki/%D8%B3%D8%AC%D8%A7%D8%AF_%D8%A7%D9%81%D8%B4%D8%A7%D8%B1%DB%8C%D8%A7%D9%86', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- یوهان ولفگانگ فون گوته (playwright | Q5879)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('یوهان ولفگانگ فون گوته', public.normalize_farsi_text('یوهان ولفگانگ فون گوته'), 'playwright', 'یوهان ولفگانگ فون گوته ؛ شاعر، ادیب، نویسنده، نقاش، محقق، انسان‌شناس، فیلسوف، و سیاستمدار آلمانی بود. او یکی از چهره‌های اصلی ادبیات آلمانی و جنبش وایمار کلاسیک و همچنین رمانتیسم به‌شمار می‌رود. گوته یکی از مردان بزرگ فرهنگی سده‌های ۱۸ و ۱۹ اروپا و یکی از افراد برجستهٔ ادبیات جهان محسوب می‌شود.', '1749', '1832', 'زاکسن-وایمار-آیزناخ', 'Johann Wolfgang von Goethe', 'https://fa.wikipedia.org/wiki/%DB%8C%D9%88%D9%87%D8%A7%D9%86_%D9%88%D9%84%D9%81%DA%AF%D8%A7%D9%86%DA%AF_%D9%81%D9%88%D9%86_%DA%AF%D9%88%D8%AA%D9%87', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- ایشتوان ارکنی (playwright | Q361918)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('ایشتوان ارکنی', public.normalize_farsi_text('ایشتوان ارکنی'), 'playwright', 'ایشتوان اِرکنی رمان‌نویس و نمایش‌نامه‌نویس مجار بود. نمایشنامه‌ها و رمان‌های او اغلب در ژانر گروتسک و طنز سیاه نوشته می‌شدند. او در سال ۱۹۷۳ برنده جایزه کشوت شد.', '1912', '1979', 'مجارستان', 'István Örkény', 'https://fa.wikipedia.org/wiki/%D8%A7%DB%8C%D8%B4%D8%AA%D9%88%D8%A7%D9%86_%D8%A7%D8%B1%DA%A9%D9%86%DB%8C', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- سعید پورصمیمی (playwright | Q7398246)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('سعید پورصمیمی', public.normalize_farsi_text('سعید پورصمیمی'), 'playwright', 'سعید پورصمیمی بازیگر اهل ایران است. او فارغ‌التحصیل رشتهٔ بازیگری و کارگردانی تئاتر از دانشکدهٔ هنرهای زیبای دانشگاه تهران است. او سه سیمرغ بلورین در رشتهٔ بهترین بازیگر نقش مکمل برای بازی در فیلم‌های ناخدا خورشید (۱۳۶۵)، تحفه‌ها (۱۳۶۶) و پرده آخر (۱۳۶۹) کسب کرده است.', '۱۳۲۳', NULL, 'ایران', 'Saeed Poorsamimi', 'https://fa.wikipedia.org/wiki/%D8%B3%D8%B9%DB%8C%D8%AF_%D9%BE%D9%88%D8%B1%D8%B5%D9%85%DB%8C%D9%85%DB%8C', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- پی‌یر روبر لوکلرک (playwright | Q3383496)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('پی‌یر روبر لوکلرک', public.normalize_farsi_text('پی‌یر روبر لوکلرک'), 'playwright', NULL, '1931', '2016', 'فرانسه', 'Pierre-Robert Leclercq', NULL, NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- نیکولو ماکیاولی (playwright | Q1399)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('نیکولو ماکیاولی', public.normalize_farsi_text('نیکولو ماکیاولی'), 'playwright', 'نیکولو دی برناردو دِی ماکیاولی فیلسوف سیاسی، شاعر، مورخ و نمایشنامه‌نویس ایتالیایی بود. او زندگی خود را صرف سیاست و میهن‌پرستی کرد. با این حال برخی او را به اتهام حمایت از حکومت اقتدارگرا و ستمگر همواره مورد حمله قرار داده‌اند. علت آن نوشتن کتابی به نام شهریار است که وی برای دودمان مدیچی از حاکمان فلورانس نوشته است.', '1469', '1527', 'جمهوری فلورانس', 'Niccolò Machiavelli', 'https://fa.wikipedia.org/wiki/%D9%86%DB%8C%DA%A9%D9%88%D9%84%D9%88_%D9%85%D8%A7%DA%A9%DB%8C%D8%A7%D9%88%D9%84%DB%8C', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- گابریله لاویا (playwright | Q183096)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('گابریله لاویا', public.normalize_farsi_text('گابریله لاویا'), 'playwright', 'گابریلیه لاویا کارگردان فیلم، بازیگر و فیلم‌نامه‌نویس اهل ایتالیا است.', '1942', NULL, 'ایتالیا', 'Gabriele Lavia', 'https://fa.wikipedia.org/wiki/%DA%AF%D8%A7%D8%A8%D8%B1%DB%8C%D9%84%DB%8C%D9%87_%D9%84%D8%A7%D9%88%DB%8C%D8%A7', 'http://www.compagnialavia.it/')
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- فوریو بوردون (playwright | Q3754776)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('فوریو بوردون', public.normalize_farsi_text('فوریو بوردون'), 'playwright', NULL, '1943', NULL, 'ایتالیا', 'Furio Bordon', 'https://en.wikipedia.org/wiki/Furio_Bordon', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- چی یو (playwright | Q5088604)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('چی یو', public.normalize_farsi_text('چی یو'), 'playwright', NULL, '1975', NULL, 'ایالات متحده آمریکا', 'Chay Yew', 'https://en.wikipedia.org/wiki/Chay_Yew', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- آریل دورفمن (playwright | Q659027)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('آریل دورفمن', public.normalize_farsi_text('آریل دورفمن'), 'playwright', 'ولادیمیرو آریل دورفمان نویسنده، نمایشنامه‌نویس، روزنامه‌نگار و فعال حقوق بشر است.', '1942', NULL, 'آرژانتین، شیلی، ایالات متحده آمریکا', 'Ariel Dorfman', 'https://fa.wikipedia.org/wiki/%D8%A2%D8%B1%DB%8C%D9%84_%D8%AF%D9%88%D8%B1%D9%81%D9%85%D8%A7%D9%86', 'http://arieldorfman.com')
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- آ. آ. میلن (playwright | Q207036)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('آ. آ. میلن', public.normalize_farsi_text('آ. آ. میلن'), 'playwright', 'آلن الکساندر میلن یک نویسنده اهل بریتانیا است که برای کتابهایش تدی خرسه وینی پو و شعرهای مختلفش شناخته شده‌است.پیش از موفقیت بزرگ وینی پو که همه کار قبلی میلن را تحت‌الشعاع قرار داد او یک یادداشت‌نویس و نمایشنامه‌نویس بود.', '1882', '1956', 'بریتانیا', 'A. A. Milne', 'https://fa.wikipedia.org/wiki/%D8%A2%D9%84%D9%86_%D8%A7%D9%84%DA%A9%D8%B3%D8%A7%D9%86%D8%AF%D8%B1_%D9%85%DB%8C%D9%84%D9%86', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- لئونه امانوئل بارداره (playwright | Q3229755)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('لئونه امانوئل بارداره', public.normalize_farsi_text('لئونه امانوئل بارداره'), 'playwright', NULL, '1819', '1801', NULL, 'Leone Emanuele Bardare', 'https://en.wikipedia.org/wiki/Leone_Emanuele_Bardare', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- ایمی رزنتال (playwright | Q4749365)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('ایمی رزنتال', public.normalize_farsi_text('ایمی رزنتال'), 'playwright', NULL, '1974', NULL, 'بریتانیا', 'Amy Rosenthal', 'https://en.wikipedia.org/wiki/Amy_Rosenthal', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- سوفی تردول (playwright | Q7563073)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('سوفی تردول', public.normalize_farsi_text('سوفی تردول'), 'playwright', NULL, '1885', '1970', 'ایالات متحده آمریکا', 'Sophie Treadwell', 'https://en.wikipedia.org/wiki/Sophie_Treadwell', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- سال لویت (playwright | Q44919643)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('سال لویت', public.normalize_farsi_text('سال لویت'), 'playwright', NULL, '1911', '1977', 'ایالات متحده آمریکا', 'Saul Levitt', 'https://en.wikipedia.org/wiki/Saul_Levitt', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- لیلین هلمن (playwright | Q233701)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('لیلین هلمن', public.normalize_farsi_text('لیلین هلمن'), 'playwright', 'لیلین فلورنس (لیلی) هلمن نمایش‌نامه‌نویس، فیلم‌نامه‌نویس چپ‌گرای امریکایی بود که بسیاری از جنبه‌های زندگی‌اش به این چپ‌گرایی پیوند خورد و آن را تحت تأثیر قرار داد.', '1905', '1984', 'ایالات متحده آمریکا', 'Lillian Hellman', 'https://fa.wikipedia.org/wiki/%D9%84%DB%8C%D9%84%DB%8C%D8%A7%D9%86_%D9%87%D9%84%D9%85%D9%86', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- گئورگ کایزر (playwright | Q60477)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('گئورگ کایزر', public.normalize_farsi_text('گئورگ کایزر'), 'playwright', 'گئورگ کایزر یک نمایش‌نامه‌نویس، هنرپیشه، اپرانامه‌نویس و فیلم‌نامه‌نویس اهل آلمان بود. وی یکی از موفق‌ترین نمایش‌نامه‌نویس نسل اکسپرسونیست است.', '1878', '1945', 'آلمان', 'Georg Kaiser', 'https://fa.wikipedia.org/wiki/%DA%AF%D8%A6%D9%88%D8%B1%DA%AF_%DA%A9%D8%A7%DB%8C%D8%B2%D8%B1', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- تریسی لتس (playwright | Q984572)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('تریسی لتس', public.normalize_farsi_text('تریسی لتس'), 'playwright', 'تریسی لِتس نمایشنامه‌نویس، فیلم‌نامه‌نویس و هنرپیشه آمریکایی است. او موفق به دریافت جایزه پولیتزر برای نویسندگی نمایشنامهٔ آگوست: اوسیج کانتی (۲۰۰۸) شده است. او همچنین توانست جایزه تونی را برای بازی در نمایش چه کسی از ویرجینیا وولف می‌ترسد؟ (۲۰۱۳) به دست آورد.', '1965', NULL, 'ایالات متحده آمریکا', 'Tracy Letts', 'https://fa.wikipedia.org/wiki/%D8%AA%D8%B1%DB%8C%D8%B3%DB%8C_%D9%84%D8%AA%D8%B3', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- استیون آدلی گرگس (playwright | Q7608558)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('استیون آدلی گرگس', public.normalize_farsi_text('استیون آدلی گرگس'), 'playwright', NULL, '1950', NULL, 'ایالات متحده آمریکا', 'Stephen Adly Guirgis', 'https://en.wikipedia.org/wiki/Stephen_Adly_Guirgis', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- استیون بلبر (playwright | Q3498509)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('استیون بلبر', public.normalize_farsi_text('استیون بلبر'), 'playwright', NULL, '1967', NULL, 'ایالات متحده آمریکا', 'Stephen Belber', 'https://en.wikipedia.org/wiki/Stephen_Belber', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- جان وبستر (playwright | Q225904)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('جان وبستر', public.normalize_farsi_text('جان وبستر'), 'playwright', 'جان وبستر یک نمایش‌نامه‌نویس، شاعر، و نویسنده اهل بریتانیا بود. شهرت او به خاطر دو نمایشنامه تراژیک شیطان سفید و دوشس ملفی است. سبک او به ادبیات گوتیک قرن هجده و نوزده بریتانیا مشابهت دارد.', '1578', '1634', 'پادشاهی متحد بریتانیای کبیر و ایرلند', 'John Webster', 'https://fa.wikipedia.org/wiki/%D8%AC%D8%A7%D9%86_%D9%88%D8%A8%D8%B3%D8%AA%D8%B1', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- جلال تهرانی (playwright | Q136229971)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('جلال تهرانی', public.normalize_farsi_text('جلال تهرانی'), 'playwright', 'جلال تهرانی نویسنده و کارگردانِ ایرانیِ تئاتر است. از کارهای دیگرش می‌شود مقاله‌نویسی، طراحی صحنه و نور، فیلمنامه‌نویسی و تربیت هنرجویان اشاره کرد. بعضی از نمایشنامه‌هایش به زبان‌های دیگری ترجمه شده است.', '۱۳۴۷', NULL, 'ایران', 'Jalal Tehrani', 'https://fa.wikipedia.org/wiki/%D8%AC%D9%84%D8%A7%D9%84_%D8%AA%D9%87%D8%B1%D8%A7%D9%86%DB%8C', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- جسیکا بلنک (playwright | Q6187102)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('جسیکا بلنک', public.normalize_farsi_text('جسیکا بلنک'), 'playwright', NULL, '1975', NULL, 'ایالات متحده آمریکا', 'Jessica Blank', 'https://en.wikipedia.org/wiki/Jessica_Blank', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- آلفرد ژاری (playwright | Q7841)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('آلفرد ژاری', public.normalize_farsi_text('آلفرد ژاری'), 'playwright', 'آلفرد ژاری شاعر، نویسنده و نمایشنامه‌نویس سمبولیست فرانسوی بود.', '1873', '1907', 'فرانسه', 'Alfred Jarry', 'https://fa.wikipedia.org/wiki/%D8%A2%D9%84%D9%81%D8%B1%D8%AF_%DA%98%D8%A7%D8%B1%DB%8C', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- دانکن مک‌میلان (playwright | Q26709980)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('دانکن مک‌میلان', public.normalize_farsi_text('دانکن مک‌میلان'), 'playwright', 'دانکن مک‌میلان نمایشنامه‌نویس انگلیسی و مدیر تئاتر است.', '1980', NULL, NULL, 'Duncan Macmillan', 'https://fa.wikipedia.org/wiki/%D8%AF%D8%A7%D9%86%DA%A9%D9%86_%D9%85%DA%A9%E2%80%8C%D9%85%DB%8C%D9%84%D8%A7%D9%86_(%D9%86%D9%85%D8%A7%DB%8C%D8%B4%D9%86%D8%A7%D9%85%D9%87%E2%80%8C%D9%86%D9%88%DB%8C%D8%B3)', 'http://www.duncanmacmillan.co.uk/')
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- سارا کین (playwright | Q231141)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('سارا کین', public.normalize_farsi_text('سارا کین'), 'playwright', 'سارا کِین نمایش‌نامه‌نویس بریتانیایی بود. عشق، تمایل‌های جنسی، مرگ، خشونت و درد، برخی از مضامین آثار او هستند.', '1971', '1999', 'بریتانیا', 'Sarah Kane', 'https://fa.wikipedia.org/wiki/%D8%B3%D8%A7%D8%B1%D8%A7_%DA%A9%DB%8C%D9%86', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- پل زیندل (playwright | Q2063290)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('پل زیندل', public.normalize_farsi_text('پل زیندل'), 'playwright', 'پاول زیندل نویسنده اهل ایالات متحده آمریکا بود.', '1936', '2003', 'ایالات متحده آمریکا', 'Paul Zindel', 'https://fa.wikipedia.org/wiki/%D9%BE%D8%A7%D9%88%D9%84_%D8%B2%DB%8C%D9%86%D8%AF%D9%84', 'http://www.paulzindel.com')
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- کانر مک‌فرسن (playwright | Q734207)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('کانر مک‌فرسن', public.normalize_farsi_text('کانر مک‌فرسن'), 'playwright', 'کانر مک‌فرسون نمایشنامه‌نویس، فیلم‌نامه‌نویس و کارگردان اهل جمهوری ایرلند است.', '1971', NULL, 'ایرلند', 'Conor McPherson', 'https://fa.wikipedia.org/wiki/%DA%A9%D8%A7%D9%86%D8%B1_%D9%85%DA%A9%E2%80%8C%D9%81%D8%B1%D8%B3%D9%88%D9%86', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- مارتین کریمپ (playwright | Q2641841)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('مارتین کریمپ', public.normalize_farsi_text('مارتین کریمپ'), 'playwright', NULL, '1956', NULL, 'بریتانیا', 'Martin Crimp', 'https://en.wikipedia.org/wiki/Martin_Crimp', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- مری چیس (playwright | Q1906238)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('مری چیس', public.normalize_farsi_text('مری چیس'), 'playwright', 'مری چیس یک فیلم‌نامه‌نویس، روزنامه‌نگار، و نمایش‌نامه‌نویس اهل ایالات متحده آمریکا بود.', '1907', '1981', 'ایالات متحده آمریکا', 'Mary Chase', 'https://fa.wikipedia.org/wiki/%D9%85%D8%B1%DB%8C_%DA%86%DB%8C%D8%B3_(%D9%86%D9%85%D8%A7%DB%8C%D8%B4%E2%80%8C%D9%86%D8%A7%D9%85%D9%87%E2%80%8C%D9%86%D9%88%DB%8C%D8%B3)', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- داوید دسولا (playwright | Q5799926)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('داوید دسولا', public.normalize_farsi_text('داوید دسولا'), 'playwright', NULL, '1971', NULL, 'اسپانیا', 'David Desola', NULL, NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- رامون ماریا دل بایه اینکلان (playwright | Q311001)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('رامون ماریا دل بایه اینکلان', public.normalize_farsi_text('رامون ماریا دل بایه اینکلان'), 'playwright', 'رامون دل ویه-اینکلن نویسنده، نمایشنامه‌نویس و رمان‌نویس اهل اسپانیا بود.', '1866', '1936', 'اسپانیا', 'Ramón María del Valle-Inclán', 'https://fa.wikipedia.org/wiki/%D8%B1%D8%A7%D9%85%D9%88%D9%86_%D8%AF%D9%84_%D9%88%DB%8C%D9%87-%D8%A7%DB%8C%D9%86%DA%A9%D9%84%D9%86', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- تاکدا ایزومو (playwright | Q732590)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('تاکدا ایزومو', public.normalize_farsi_text('تاکدا ایزومو'), 'playwright', 'تاکدا ایزومو ; ۱ ژانویهٔ ۱۷۰۰ – ۱ ژانویهٔ ۱۷۴۷ نمایشنامه‌نویس، و نویسنده اهل ژاپن بود. او جانشین چیکاماتسو مونزائمون در تئاتر تاکه‌موتو بود. او سه نمایشنامه مشهور در دوره بونراکو نوشت: سوگاوارا و اسرار خوشنویسی (۱۷۴۶)، یوشی‌تسونه و هزاران درخت ساکورا ۱۷۴۷)، و «خزانهٔ ملازمان وفادار» (کانادهون چوشینگورا.', NULL, '1747', 'ژاپن', 'Takeda Izumo I', 'https://fa.wikipedia.org/wiki/%D8%AA%D8%A7%DA%A9%D8%AF%D8%A7_%D8%A7%DB%8C%D8%B2%D9%88%D9%85%D9%88', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- مییوشی شوراکو (playwright | Q112483578)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('مییوشی شوراکو', public.normalize_farsi_text('مییوشی شوراکو'), 'playwright', NULL, '1706', '1777', NULL, 'Miyoshi Shōraku', NULL, NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- نامیکی سنریو (playwright | Q1964334)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('نامیکی سنریو', public.normalize_farsi_text('نامیکی سنریو'), 'playwright', 'نامیکی سوسوکه، نامیکی سنریو ژاپنی: 並木宗輔؛ 1695 – c. ۱۷۵۱) نویسنده، و نمایش‌نامه‌نویس اهل ژاپن بود.', '1695', '1751', 'ژاپن', 'Namiki Sōsuke', 'https://fa.wikipedia.org/wiki/%D9%86%D8%A7%D9%85%DB%8C%DA%A9%DB%8C_%D8%B3%D9%88%D8%B3%D9%88%DA%A9%D9%87', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- لورنتسو دا پونته (playwright | Q268166)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('لورنتسو دا پونته', public.normalize_farsi_text('لورنتسو دا پونته'), 'playwright', 'لُرِنزُ دا پُنتِ یک نویسندهٔ اشعار اپرا، اپرانامه در جمهوری ونیز و شاعر و کشیش کاتولیک رومی بود. او ۱۱ اپرا از آهنگسازان مشهور از جمله سه اپرا از بزرگترین اپراهای ولفگانگ آمادئوس موتسارت شاملِ دون ژوان, ازدواج فیگارو و همه زن‌ها اینگونه‌اند را نوشت.', '1749', '1838', 'جمهوری ونیز', 'Lorenzo Da Ponte', 'https://fa.wikipedia.org/wiki/%D9%84%D8%B1%D9%86%D8%B2%D9%88_%D8%AF%D8%A7_%D9%BE%D9%88%D9%86%D8%AA%D9%87', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- جان استاین‌بک (playwright | Q39212)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('جان استاین‌بک', public.normalize_farsi_text('جان استاین‌بک'), 'playwright', 'جان ارنست استاین‌بک جونیور که در منابع فارسی بیشتر با نام جان اشتاین‌بک شناخته می‌شود، یکی از شناخته شده‌ترین و پرخواننده‌ترین نویسندگان قرن بیستم آمریکا، برندهٔ نوبل ادبیات و همچنین یکی از مهم‌ترین نمایندگان مکتب ادبی ناتورالیسم می‌باشد. از بهترین آثارش می‌توان به خوشه‌های خشم (۱۹۳۹) اشاره کرد.', '1902', '1968', 'ایالات متحده آمریکا', 'John Steinbeck', 'https://fa.wikipedia.org/wiki/%D8%AC%D8%A7%D9%86_%D8%A7%D8%B3%D8%AA%D8%A7%DB%8C%D9%86%E2%80%8C%D8%A8%DA%A9', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- لن جنکین (playwright | Q100606435)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('لن جنکین', public.normalize_farsi_text('لن جنکین'), 'playwright', NULL, '1941', NULL, 'ایالات متحده آمریکا', 'Len Jenkin', 'https://en.wikipedia.org/wiki/Len_Jenkin', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- لوسی کرک‌وود (playwright | Q6698397)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('لوسی کرک‌وود', public.normalize_farsi_text('لوسی کرک‌وود'), 'playwright', 'لوسی اَن کرک‌وود نویسنده، نمایشنامه‌نویس و فیلم‌نامه‌نویس اهل بریتانیا است.', '1984', NULL, 'بریتانیا', 'Lucy Kirkwood', 'https://fa.wikipedia.org/wiki/%D9%84%D9%88%D8%B3%DB%8C_%DA%A9%D8%B1%DA%A9%E2%80%8C%D9%88%D9%88%D8%AF', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- لئانید زورین (playwright | Q4193953)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('لئانید زورین', public.normalize_farsi_text('لئانید زورین'), 'playwright', NULL, '1924', '2020', 'اتحاد جماهیر شوروی، روسیه', 'Leonid Zorin', 'https://en.wikipedia.org/wiki/Leonid_Zorin', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- دیوید اوبرن (playwright | Q57061)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('دیوید اوبرن', public.normalize_farsi_text('دیوید اوبرن'), 'playwright', 'دیوید اوبرن (انگلیسی: David Auburn؛ یک فیلم‌نامه‌نویس و نویسنده اهل ایالات متحده آمریکا است.', '1969', NULL, 'ایالات متحده آمریکا', 'David Auburn', 'https://fa.wikipedia.org/wiki/%D8%AF%DB%8C%D9%88%DB%8C%D8%AF_%D8%A7%D9%88%D8%A8%D8%B1%D9%86', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- جان هاج (playwright | Q337976)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('جان هاج', public.normalize_farsi_text('جان هاج'), 'playwright', 'جان هاج یک فیلم‌نامه‌نویس اهل بریتانیا است.', '1964', NULL, 'بریتانیا', 'John Hodge', 'https://fa.wikipedia.org/wiki/%D8%AC%D8%A7%D9%86_%D9%87%D8%A7%D8%AC', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- آنتوان دو سنت-اگزوپری (playwright | Q2908)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('آنتوان دو سنت-اگزوپری', public.normalize_farsi_text('آنتوان دو سنت-اگزوپری'), 'playwright', 'آنتوان دو سَنت‌اگزوپری ، زادهٔ ۲۹ ژوئن ۱۹۰۰ در لیون و ناپدیدشدهٔ پروازی در سواحل مارسی در تاریخ ۳۱ ژوئیهٔ ۱۹۴۴، نویسنده، شاعر، خلبان و گزارشگر اهل فرانسه بود. اگزوپری پس از مرگ، تبدیل به قهرمان ملی فرانسه شد. اثر معروف او شازده کوچولو است.', '1900', '1944', 'فرانسه', 'Antoine de Saint-Exupéry', 'https://fa.wikipedia.org/wiki/%D8%A2%D9%86%D8%AA%D9%88%D8%A7%D9%86_%D8%AF%D9%88_%D8%B3%D9%86%D8%AA%E2%80%8C%D8%A7%DA%AF%D8%B2%D9%88%D9%BE%D8%B1%DB%8C', 'https://www.antoinedesaintexupery.com/')
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- بن جانسن (playwright | Q193857)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('بن جانسن', public.normalize_farsi_text('بن جانسن'), 'playwright', 'بنجامین جانسن مشهور به بن جانسن ، شاعر، نمایشنامه‌نویس، هنرپیشه و منتقد ادبی انگلیسی در دوران رنسانس بود. او از برجسته‌ترین نویسندگان تئاتر انگلستان در اواخر سدهٔ شانزدهم و اوایل سدهٔ هفدهم میلادی و از دوستان و رقیبان ویلیام شکسپیر به شمار می‌رفت.', '1572', '1637', 'پادشاهی انگلیس، انگلستان', 'Ben Jonson', 'https://fa.wikipedia.org/wiki/%D8%A8%D9%86_%D8%AC%D8%A7%D9%86%D8%B3%D9%86', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- هاینار کیپهارت (playwright | Q77900)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('هاینار کیپهارت', public.normalize_farsi_text('هاینار کیپهارت'), 'playwright', NULL, '1922', '1982', 'آلمان', 'Heinar Kipphardt', 'https://en.wikipedia.org/wiki/Heinar_Kipphardt', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- دوشان کواچویچ (playwright | Q929016)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('دوشان کواچویچ', public.normalize_farsi_text('دوشان کواچویچ'), 'playwright', NULL, '1948', NULL, 'صربستان، جمهوری فدرال سوسیالیستی یوگسلاوی، صربستان و مونته‌نگرو', 'Dušan Kovačević', 'https://en.wikipedia.org/wiki/Du%C5%A1an_Kova%C4%8Devi%C4%87', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- دان کینگ (playwright | Q58624393)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('دان کینگ', public.normalize_farsi_text('دان کینگ'), 'playwright', NULL, '1978', NULL, 'بریتانیا', 'Dawn King', 'https://en.wikipedia.org/wiki/Dawn_King', 'https://www.dawn-king.com/')
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- جبران خلیل جبران (playwright | Q47737)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('جبران خلیل جبران', public.normalize_farsi_text('جبران خلیل جبران'), 'playwright', 'جبران خلیل جبران نویسنده، شاعر و هنرمند تجسمی لبنانی-آمریکایی بود. از او همچنین به‌عنوان فیلسوف یاد شده است، هرچند خود او این عنوان را نمی‌پذیرفت. جبران بیش از همه به‌عنوان مؤلف پیامبر شناخته می‌شود؛', '1883', '1931', 'امپراتوری عثمانی', 'Kahlil Gibran', 'https://fa.wikipedia.org/wiki/%D8%AC%D8%A8%D8%B1%D8%A7%D9%86_%D8%AE%D9%84%DB%8C%D9%84_%D8%AC%D8%A8%D8%B1%D8%A7%D9%86', 'https://www.kahlilgibran.com/')
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- واسلاو هاول (playwright | Q36233)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('واسلاو هاول', public.normalize_farsi_text('واسلاو هاول'), 'playwright', 'واتسلاف هاول سیاستمدار اهل پراگ، واپسین رئیس‌جمهور کشور چکسلواکی سابق و اولین رئیس‌جمهور جمهوری چک بود. او همچنین نمایش‌نامه‌نویس و نویسنده بود. کتاب مشهور قدرت بی‌قدرتان از اوست.', '1936', '2011', 'چکسلواکی، جمهوری چک', 'Václav Havel', 'https://fa.wikipedia.org/wiki/%D9%88%D8%A7%D8%AA%D8%B3%D9%84%D8%A7%D9%81_%D9%87%D8%A7%D9%88%D9%84', 'https://www.vaclavhavel.cz')
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- ایوان تورگنیف (playwright | Q42831)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('ایوان تورگنیف', public.normalize_farsi_text('ایوان تورگنیف'), 'playwright', 'ایوان سرگئی‌یویچ تورگنیف رمان‌نویس، شاعر و نمایشنامه‌نویس روس بود که نخستین بار کشورهای غربی را با ادبیات روسی، آشنا کرد. آثار او تصویری واقع‌گرایانه و پر عطوفت از دهقانان روس و بررسی تیزبینانه‌ای از طبقه روشنفکر جامعه روسیه، که در تقلای سوق‌دادن کشور به عصری نوین بودند، ارائه می‌دهد.', '1818', '1883', 'امپراتوری روسیه', 'Ivan Turgenev', 'https://fa.wikipedia.org/wiki/%D8%A7%DB%8C%D9%88%D8%A7%D9%86_%D8%AA%D9%88%D8%B1%DA%AF%D9%86%DB%8C%D9%81', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- میکولا کولیش (playwright | Q933749)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('میکولا کولیش', public.normalize_farsi_text('میکولا کولیش'), 'playwright', 'میکولا کولیش روزنامه‌نگار، نمایشنامه‌نویس، نویسنده، و آموزگار اهل امپراتوری روسیه بود.', '1892', '1937', 'امپراتوری روسیه، جمهوری خلق اوکراین، اتحاد جماهیر شوروی', 'Mykola Kulish', 'https://fa.wikipedia.org/wiki/%D9%85%DB%8C%DA%A9%D9%88%D9%84%D8%A7_%DA%A9%D9%88%D9%84%DB%8C%D8%B4', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- ولادیمیر واینوویچ (playwright | Q454630)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('ولادیمیر واینوویچ', public.normalize_farsi_text('ولادیمیر واینوویچ'), 'playwright', 'ولادیمیر نیکالایویچ واینوویچ ، نویسنده و طنز پرداز روس بود که در سال ۱۹۳۲ در شهر دوشنبه از مادری یهودی و پدری روس با تبار صرب زاده شد. واینوویچ در سال ۱۹۸۰ به‌دلیل نگاه انتقادی‌اش نسبت به حکومت شوروی از کشور اخراج شد اما در سال ۱۹۹۰ با بازگرداندن شهروندی اتحادیه جماهیر شوروی وی توسط میخائیل گورباچف به مسکو بازگشت.', '1932', '2018', 'اتحاد جماهیر شوروی، آلمان، روسیه', 'Vladimir Voinovich', 'https://fa.wikipedia.org/wiki/%D9%88%D9%84%D8%A7%D8%AF%DB%8C%D9%85%DB%8C%D8%B1_%D9%88%D8%A7%DB%8C%D9%86%D9%88%D9%88%DB%8C%DA%86', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- دای ترویس (playwright | Q5270058)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('دای ترویس', public.normalize_farsi_text('دای ترویس'), 'playwright', NULL, '1947', NULL, 'بریتانیا', 'Di Trevis', 'https://en.wikipedia.org/wiki/Di_Trevis', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- لف تالستوی (playwright | Q7243)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('لف تالستوی', public.normalize_farsi_text('لف تالستوی'), 'playwright', 'لف نیکلایِویچ تولستوی [lʲef nʲɪkɐˈlaɪvʲɪtɕ tɐlˈstoj] () فیلسوف، عارف و نویسندۀ روس بود. او را از بزرگ‌ترین رمان‌نویسان جهان می‌دانند. او بارها نامزد دریافت جایزۀ نوبل ادبیات و جایزۀ صلح نوبل شد؛ ولی هرگز به آنها دست نیافت.', '1828', '1910', 'امپراتوری روسیه', 'Leo Tolstoy', 'https://fa.wikipedia.org/wiki/%D9%84%D8%A6%D9%88_%D8%AA%D9%88%D9%84%D8%B3%D8%AA%D9%88%DB%8C', 'https://tolstoy.ru')
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- آزات آبدولین (playwright | Q4054585)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('آزات آبدولین', public.normalize_farsi_text('آزات آبدولین'), 'playwright', NULL, '1931', '2023', 'اتحاد جماهیر شوروی، روسیه', 'Azat Abdullin', NULL, NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- لودمیلا اولیتسکایا (playwright | Q266661)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('لودمیلا اولیتسکایا', public.normalize_farsi_text('لودمیلا اولیتسکایا'), 'playwright', 'لودمیلا اولیتسکایا نویسنده، و پدیدآور روس.', '1943', NULL, 'اتحاد جماهیر شوروی، روسیه', 'Lyudmila Ulitskaya', 'https://fa.wikipedia.org/wiki/%D9%84%DB%8C%D9%88%D8%AF%D9%85%DB%8C%D9%84%D8%A7_%D8%A7%D9%88%D9%84%DB%8C%D8%AA%D8%B3%DA%A9%D8%A7%DB%8C%D8%A7', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- ویکتور مرژکو (playwright | Q4290811)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('ویکتور مرژکو', public.normalize_farsi_text('ویکتور مرژکو'), 'playwright', NULL, '1937', '2022', 'اتحاد جماهیر شوروی، روسیه', 'Viktor Merezhko', 'https://en.wikipedia.org/wiki/Viktor_Merezhko', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- کریس گود (playwright | Q28741851)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('کریس گود', public.normalize_farsi_text('کریس گود'), 'playwright', NULL, '1973', '2021', 'بریتانیا', 'Chris Goode', 'https://en.wikipedia.org/wiki/Chris_Goode_(playwright)', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- الکی بلیث (playwright | Q16239140)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('الکی بلیث', public.normalize_farsi_text('الکی بلیث'), 'playwright', NULL, '2000', NULL, 'بریتانیا', 'Alecky Blythe', 'https://en.wikipedia.org/wiki/Alecky_Blythe', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- آتول فوگارد (playwright | Q601307)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('آتول فوگارد', public.normalize_farsi_text('آتول فوگارد'), 'playwright', 'هارولد آثول لانیگان فوگارد, ۱۱ ژوئن ۱۹۳۲ – ۸ مارس ۲۰۲۵) رمان‌نویس، نمایشنامه‌نویس، بازیگر و کارگردان اهل کیپ شرقی، آفریقای جنوبی بود.', '1932', '2025', 'آفریقای جنوبی', 'Athol Fugard', 'https://fa.wikipedia.org/wiki/%D8%A2%D8%AB%D9%88%D9%84_%D9%81%D9%88%DA%AF%D8%A7%D8%B1%D8%AF', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- لین ناتیج (playwright | Q541910)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('لین ناتیج', public.normalize_farsi_text('لین ناتیج'), 'playwright', 'لین ناتیج, نویسنده و نمایش‌نامه‌نویس آمریکایی است. او نخستین زنی است که دو بار برنده جایزه ادبی پولیتزر یکی در سال ۲۰۰۹ بخاطر نمایشنامه «ویران شده» (Ruins)؛ که مبارزه زنان کنگو را برای بقا نشان می‌دهد، و دیگری در سال ۲۰۱۷ برای نمایشنامه «عرق» (sweat)؛', '1964', NULL, 'ایالات متحده آمریکا', 'Lynn Nottage', 'https://fa.wikipedia.org/wiki/%D9%84%DB%8C%D9%86_%D9%86%D8%A7%D8%AA%DB%8C%D8%AC', 'http://www.lynnnottage.net/')
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- گئورگ لوکاچ (playwright | Q151523)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('گئورگ لوکاچ', public.normalize_farsi_text('گئورگ لوکاچ'), 'playwright', 'گئورگ لوکاچ فیلسوف، نویسنده، منتقد ادبی، نظریه‌پرداز، مبارز کمونیست مجار، کمیسر فرهنگ و آموزش در جمهوری شورایی مجارستان در ۱۹۱۹ و از رهبران انقلاب ۱۹۵۶ مجارستان بود.', '1885', '1971', 'مجارستان', 'Georg Lukács', 'https://fa.wikipedia.org/wiki/%DA%AF%D8%A6%D9%88%D8%B1%DA%AF_%D9%84%D9%88%DA%A9%D8%A7%DA%86', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- هایده حائری (translator | Q5937618)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('هایده حائری', public.normalize_farsi_text('هایده حائری'), 'translator', 'هایده حائری بازیگر، نویسنده، کارگردان فیلم، مجری، مترجم و بازیگردان سینما، تئاتر و تلویزیون ایرانی است. وی دختردایی داوود رشیدی است.', '۱۳۳۴', NULL, 'ایران', 'Haideh Haeri', 'https://fa.wikipedia.org/wiki/%D9%87%D8%A7%DB%8C%D8%AF%D9%87_%D8%AD%D8%A7%D8%A6%D8%B1%DB%8C', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- بهروز غریب‌پور (translator | Q37450)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('بهروز غریب‌پور', public.normalize_farsi_text('بهروز غریب‌پور'), 'translator', 'بهروز غریب‌پور نویسنده، کارگردان تئاتر و سینما و استاد نمایش عروسکی و نیز مدیرِ فرهنگیِ ایرانی است. وی از ۱۳۴۶ تاکنون بیش از ۵۰ نمایش و اپرای عروسکی را طراحی و کارگردانی کرده و بیش از ۲۰ اثر نوشته و ترجمه در کارنامه او به جای مانده است.', '۱۳۲۹', NULL, 'ایران', 'Behruz Gharibpur', 'https://fa.wikipedia.org/wiki/%D8%A8%D9%87%D8%B1%D9%88%D8%B2_%D8%BA%D8%B1%DB%8C%D8%A8%E2%80%8C%D9%BE%D9%88%D8%B1', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- رضا بهرامی (translator | Q7319729)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('رضا بهرامی', public.normalize_farsi_text('رضا بهرامی'), 'translator', 'رضا بهرامی‌نژاد (۱۳۵۷) کارگردان و مستندساز ایرانی و دانش‌آموختهٔ رشتهٔ گرافیک از دانشگاه تربیت معلم است.', '۱۳۵۷', NULL, 'ایران', 'Reza Bahrami (Artist)', 'https://fa.wikipedia.org/wiki/%D8%B1%D8%B6%D8%A7_%D8%A8%D9%87%D8%B1%D8%A7%D9%85%DB%8C%E2%80%8C%D9%86%DA%98%D8%A7%D8%AF', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- مراد فرهادپور (translator | Q5958413)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('مراد فرهادپور', public.normalize_farsi_text('مراد فرهادپور'), 'translator', 'مراد فرهادپور نویسنده، مترجم، روزنامه‌نگار معاصر ایرانی است که به عنوان نماد روشنفکر جریان چپ نو ایران شناخته می‌شود.', '۱۳۳۷', NULL, 'ایران', 'Morad Farhadpour', 'https://fa.wikipedia.org/wiki/%D9%85%D8%B1%D8%A7%D8%AF_%D9%81%D8%B1%D9%87%D8%A7%D8%AF%D9%BE%D9%88%D8%B1', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- حسین درخشان (translator | Q1362305)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('حسین درخشان', public.normalize_farsi_text('حسین درخشان'), 'translator', 'حسین درخشان ملقب به حودر یا هودر (hoder)، وبلاگ‌نویس و روزنامه‌نگار از ایرانیان کانادا است. وی در ۱۱ آبان ۱۳۸۷ دستگیر و محکوم به ۱۹ سال و ۶ ماه حبس و ۵ سال محرومیت از عضویت در احزاب و فعالیت در رسانه‌ها شد اما هفت سال بعد، در ۲۸ آبان ۱۳۹۴ با عفو رهبری آزاد شد. وی هم‌اکنون در لندن اقامت دارد.', '۱۳۵۴', NULL, 'کانادا، ایران', 'Hossein Derakhshan', 'https://fa.wikipedia.org/wiki/%D8%AD%D8%B3%DB%8C%D9%86_%D8%AF%D8%B1%D8%AE%D8%B4%D8%A7%D9%86', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- جلال آل‌احمد (translator | Q1399341)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('جلال آل‌احمد', public.normalize_farsi_text('جلال آل‌احمد'), 'translator', 'سیّد جلال‌الدّین سادات آل‌احمد نویسنده، منتقد ادبی و مترجم ایرانی بود. آل‌احمد در دههٔ ۱۳۴۰ به شهرت رسید و در جنبش روشن‌فکری و نویسندگی ایران تأثیر به‌سزایی گذاشت. مهم‌ترین اثر او غرب‌زدگی با بیان اصطلاح نوظهور غرب‌زدگی تأثیر زیادی بر اندیشهٔ جریان‌های سیاسی چپ‌گرا و کمونیستی ایرانی گذاشت که تا به‌امروز ادامه دارد.', '۱۳۰۲', '۱۳۴۸', 'ایران', 'Jalal Al-e-Ahmad', 'https://fa.wikipedia.org/wiki/%D8%AC%D9%84%D8%A7%D9%84_%D8%A2%D9%84_%D8%A7%D8%AD%D9%85%D8%AF', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- پرویز جاهد (translator | Q5703971)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('پرویز جاهد', public.normalize_farsi_text('پرویز جاهد'), 'translator', 'پرویز جاهد نویسنده، منتقد فیلم، پژوهش‌گر سینما و مدرس دانشگاه در زمینه ادبیات نمایشی و مطالعات سینمایی است. او در رشتهٔ مطالعات فیلم در دانشگاه وست‌مینستر لندن تحصیل کرده و دکترای خود را در رشته زبان‌های مدرن از دانشگاه سنت اندروز اسکاتلند گرفته است.', '۱۳۴۰', NULL, 'ایران', 'Parviz Jahed', 'https://fa.wikipedia.org/wiki/%D9%BE%D8%B1%D9%88%DB%8C%D8%B2_%D8%AC%D8%A7%D9%87%D8%AF', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- مهدی موسوی (translator | Q5960484)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('مهدی موسوی', public.normalize_farsi_text('مهدی موسوی'), 'translator', 'مهدی موسوی با نام شناسنامه‌ای سید مهدی موسوی شاعر، داستان‌نویس، ترانه‌سرا، منتقد ادبی و دکتر داروساز ایرانی است که بسیاری او را به‌عنوان «پدر غزل پست‌مدرن» می‌شناسند. او در دههٔ هفتاد با چاپ مجموعهٔ زیرزمینی فرشته‌ها خودکشی کردند جریان غزل پست‌مدرن را آغاز کرد.', '۱۳۵۵', NULL, 'ایران', 'Mehdi Mousavi', 'https://fa.wikipedia.org/wiki/%D8%B3%DB%8C%D8%AF_%D9%85%D9%87%D8%AF%DB%8C_%D9%85%D9%88%D8%B3%D9%88%DB%8C', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- نجف دریابندری (translator | Q24897)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('نجف دریابندری', public.normalize_farsi_text('نجف دریابندری'), 'translator', 'نجف دریابندری متفکّر، مترجم و نویسندۀ ایرانی بود. ترجمهٔ کتاب‌های وداع با اسلحه و پیرمرد و دریا نوشته ارنست همینگوی، از جمله مهم‌ترین کارهای شناخته‌شدۀ او هستند.', '۱۳۰۸', '۱۳۹۹', 'ایران پهلوی، ایران', 'Najaf Daryabandari', 'https://fa.wikipedia.org/wiki/%D9%86%D8%AC%D9%81_%D8%AF%D8%B1%DB%8C%D8%A7%D8%A8%D9%86%D8%AF%D8%B1%DB%8C', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- ایرج زهری (translator | Q5952930)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('ایرج زهری', public.normalize_farsi_text('ایرج زهری'), 'translator', 'ایرج زُهری نمایشنامه‌نویس، منتقد، مدرس و کارگردان تئاتر ایران است.', '۱۳۱۱', '۱۳۹۱', 'ایران', 'Iraj Zohari', 'https://fa.wikipedia.org/wiki/%D8%A7%DB%8C%D8%B1%D8%AC_%D8%B2%D9%87%D8%B1%DB%8C', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- بهمن معتمدیان (translator | Q4842655)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('بهمن معتمدیان', public.normalize_farsi_text('بهمن معتمدیان'), 'translator', 'بهمن معتمدیان نویسنده، تهیه‌کننده، کارگردان متولد تهران است.', '۱۳۴۸', NULL, 'ایران', 'Bahman Motamedian', 'https://fa.wikipedia.org/wiki/%D8%A8%D9%87%D9%85%D9%86_%D9%85%D8%B9%D8%AA%D9%85%D8%AF%DB%8C%D8%A7%D9%86', 'https://bahmanmotamedian.com')
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- قاسم روبین (translator | Q5774667)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('قاسم روبین', public.normalize_farsi_text('قاسم روبین'), 'translator', 'قاسم روبین مترجم ایرانی‌ست. او فعالیت ترجمه را از سال ۱۳۵۷ آغاز کرده‌است.', NULL, NULL, 'ایران', NULL, 'https://fa.wikipedia.org/wiki/%D9%82%D8%A7%D8%B3%D9%85_%D8%B1%D9%88%D8%A8%DB%8C%D9%86', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- محمدجواد کمالی (translator | Q12346556)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('محمدجواد کمالی', public.normalize_farsi_text('محمدجواد کمالی'), 'translator', NULL, '۱۳۴۴', NULL, 'ایران', 'Mohammad Javad Kamali', NULL, NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- علی حاتم (translator | Q250608)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('علی حاتم', public.normalize_farsi_text('علی حاتم'), 'translator', 'عبّاس‌علی حاتمی نویسنده و فیلم‌سازِ اهلِ ایران بود. او فعالیت خود را در سال ۱۳۴۴ با نوشتن نمایش‌نامهٔ دیب آغاز کرد و سپس کارگردانی را با ساخت فیلم حسن کچل (۱۳۴۸) تجربه کرد. از اقدامات او برای سینمای ایران ساخت شهرک سینمایی غزالی بود.', '۱۳۲۳', '۱۳۷۵', 'ایران', 'Ali Hatami', 'https://fa.wikipedia.org/wiki/%D8%B9%D9%84%DB%8C_%D8%AD%D8%A7%D8%AA%D9%85%DB%8C', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- نگار جواهریان (translator | Q6987117)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('نگار جواهریان', public.normalize_farsi_text('نگار جواهریان'), 'translator', 'نگار جواهریان بازیگر ایرانی است. او برای فیلم طلا و مس (۱۳۸۸) برندهٔ جایزهٔ سیمرغ بلورین بهترین بازیگر نقش اول زن جشنوارهٔ فیلم فجر شد. او برای فیلم حوض نقاشی (۱۳۹۱) بار دیگر نامزد دریافت این جایزه شد. جواهریان از سال ۱۳۹۵ با رامبد جوان، بازیگر و کارگردان ایرانی ازدواج کرد.', '۱۳۶۲', NULL, 'ایران', 'Negar Javaherian', 'https://fa.wikipedia.org/wiki/%D9%86%DA%AF%D8%A7%D8%B1_%D8%AC%D9%88%D8%A7%D9%87%D8%B1%DB%8C%D8%A7%D9%86', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- نادعلی همدانی (translator | Q5961905)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('نادعلی همدانی', public.normalize_farsi_text('نادعلی همدانی'), 'translator', 'نادعلی همدانی (۱۳۱۲–۱۳۸۷)، نویسنده و مترجم ایرانی.', '۱۳۱۲', '۱۳۸۸', 'ایران', NULL, 'https://fa.wikipedia.org/wiki/%D9%86%D8%A7%D8%AF%D8%B9%D9%84%DB%8C_%D9%87%D9%85%D8%AF%D8%A7%D9%86%DB%8C', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- سیروس ابراهیم‌زاده (translator | Q5956257)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('سیروس ابراهیم‌زاده', public.normalize_farsi_text('سیروس ابراهیم‌زاده'), 'translator', 'سیروس ابراهیم‌زاده بازیگر سینما، تلویزیون و تئاتر ایران بود. او دارای مدرک کارشناسی ارشد تئاتر از انگلستان بود.', '۱۳۱۶', '۱۴۰۵', 'ایران', 'Sirous EbrahimZadeh', 'https://fa.wikipedia.org/wiki/%D8%B3%DB%8C%D8%B1%D9%88%D8%B3_%D8%A7%D8%A8%D8%B1%D8%A7%D9%87%DB%8C%D9%85%E2%80%8C%D8%B2%D8%A7%D8%AF%D9%87', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- قاسم صنعوی (translator | Q20110605)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('قاسم صنعوی', public.normalize_farsi_text('قاسم صنعوی'), 'translator', 'قاسم صُنعوی مترجم اهل ایران و سردبیر پیشین مجلّهٔ سخن است.', '۱۳۱۶', NULL, 'ایران', 'Ghasem Sanavi', 'https://fa.wikipedia.org/wiki/%D9%82%D8%A7%D8%B3%D9%85_%D8%B5%D9%86%D8%B9%D9%88%DB%8C', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- علی‌اصغر حداد (translator | Q5957473)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('علی‌اصغر حداد', public.normalize_farsi_text('علی‌اصغر حداد'), 'translator', 'علی‌اصغر حدّاد مترجمِ ایرانی است. او بیشتر به خاطر ترجمه داستان‌های آلمانی و آلمانی زبان شناخته شده‌است.', '۱۳۳۰', NULL, 'ایران', 'Ali-Asghar Haddad', 'https://fa.wikipedia.org/wiki/%D8%B9%D9%84%DB%8C%E2%80%8C%D8%A7%D8%B5%D8%BA%D8%B1_%D8%AD%D8%AF%D8%A7%D8%AF', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- یدالله رویایی (translator | Q8046594)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('یدالله رویایی', public.normalize_farsi_text('یدالله رویایی'), 'translator', 'یدالله رؤیایی مشهور به رؤیا شاعر ایرانی بود که در دهه‌های آخر زندگی خود در پاریس زندگی می‌کرد. او در ۲۳ شهریور ۱۴۰۱ در پاریس درگذشت.', '۱۳۱۱', '۱۴۰۱', 'ایران، فرانسه', 'Yadollah Royaee', 'https://fa.wikipedia.org/wiki/%DB%8C%D8%AF%D8%A7%D9%84%D9%84%D9%87_%D8%B1%D8%A4%DB%8C%D8%A7%DB%8C%DB%8C', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- مصطفی اسلامیه (translator | Q16074654)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('مصطفی اسلامیه', public.normalize_farsi_text('مصطفی اسلامیه'), 'translator', 'مصطفی اسلامیه زندگی‌نامه‌نویس، مترجم و نمایش‌نامه‌نویس معاصر ایران بود.', '۱۳۲۰', '۱۳۹۵', 'ایران', 'Mostafa Eslamiyeh', 'https://fa.wikipedia.org/wiki/%D9%85%D8%B5%D8%B7%D9%81%DB%8C_%D8%A7%D8%B3%D9%84%D8%A7%D9%85%DB%8C%D9%87', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- محمد قاضی (translator | Q13512643)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('محمد قاضی', public.normalize_farsi_text('محمد قاضی'), 'translator', 'محمّد قاضی مترجم و نویسنده ایرانی، و مترجم آثاری چون دن کیشوت و زوربای یونانی و شازده کوچولو به زبان فارسی است.', '۱۲۹۲', '۱۳۷۷', 'ایران', 'Mohammad Ghazi', 'https://fa.wikipedia.org/wiki/%D9%85%D8%AD%D9%85%D8%AF_%D9%82%D8%A7%D8%B6%DB%8C', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- سهیل سمی (translator | Q16051320)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('سهیل سمی', public.normalize_farsi_text('سهیل سمی'), 'translator', 'سهیل سُمّی مترجم اهل ایران است. او در ۱۳۴۹ در تهران متولد شد. تحصیلات متوسطه را در قائم‌شهر گذراند و سپس به ترتیب در دانشگاه علامه طباطبایی و دانشگاه تهران در رشتهٔ زبان و ادبیات انگلیسی به تحصیل پرداخت.', NULL, NULL, 'ایران', 'Sohéyl Sommi', 'https://fa.wikipedia.org/wiki/%D8%B3%D9%87%DB%8C%D9%84_%D8%B3%D9%85%DB%8C', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- احمد کامیابی‌مسک (translator | Q5964149)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('احمد کامیابی‌مسک', public.normalize_farsi_text('احمد کامیابی‌مسک'), 'translator', 'احمد کامیابی نویسنده و مترجم و استاد دانشکده هنرهای زیبای دانشگاه تهران است.', '۱۳۲۲', NULL, 'ایران', 'Ahmad Kamyabi Mask', 'https://fa.wikipedia.org/wiki/%D8%A7%D8%AD%D9%85%D8%AF_%DA%A9%D8%A7%D9%85%DB%8C%D8%A7%D8%A8%DB%8C_%D9%85%D8%B3%DA%A9', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- سیمین دانشور (translator | Q263807)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('سیمین دانشور', public.normalize_farsi_text('سیمین دانشور'), 'translator', 'سیمین‌تاج دانشور نویسنده و مترجم ایرانی بود. او نخستین زن ایرانی بود که به صورت حرفه‌ای در زبان فارسی داستان نوشت. مهم‌ترین اثر او نخستین رمانش سووشون است که نثری سهل و ممتنع دارد و به ۱۷ زبان ترجمه شده است. سووشون از جمله پرفروش‌ترین آثار ادبیات داستانی در ایران به‌شمار می‌رود.', '۱۳۰۰', '۱۳۹۱', 'ایران', 'Simin Daneshvar', 'https://fa.wikipedia.org/wiki/%D8%B3%DB%8C%D9%85%DB%8C%D9%86_%D8%AF%D8%A7%D9%86%D8%B4%D9%88%D8%B1', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- سیامک گلشیری (translator | Q16052999)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('سیامک گلشیری', public.normalize_farsi_text('سیامک گلشیری'), 'translator', 'سیامک گلشیری نویسنده معاصر ایرانی و اهل اصفهان است.', '۱۳۴۷', NULL, 'ایران', 'Siamak Golshiri', 'https://fa.wikipedia.org/wiki/%D8%B3%DB%8C%D8%A7%D9%85%DA%A9_%DA%AF%D9%84%D8%B4%DB%8C%D8%B1%DB%8C', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- پرویز تاییدی (translator | Q31070102)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('پرویز تاییدی', public.normalize_farsi_text('پرویز تاییدی'), 'translator', 'پرویز تأییدی کارگردان، نویسنده، مدرس و مترجم اهل ایران بود. او پیشکوست تئاتر ایران و یکی از بانیان تئاتر تلویزیونی بود. وی ۳۱ شهریور ۱۳۹۷ در سن ۸۱ سالگی درگذشت.', '۱۳۱۶', NULL, 'ایران', 'Parviz Tayeidi', 'https://fa.wikipedia.org/wiki/%D9%BE%D8%B1%D9%88%DB%8C%D8%B2_%D8%AA%D8%A3%DB%8C%DB%8C%D8%AF%DB%8C', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- جواد شیخ‌الاسلامی (translator | Q5946673)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('جواد شیخ‌الاسلامی', public.normalize_farsi_text('جواد شیخ‌الاسلامی'), 'translator', 'جواد شیخ‌الاسلامی (۱۳۰۰-۱۳۷۹) تاریخ‌نگار معاصر ایرانی.', NULL, '۱۳۷۹', 'ایران', NULL, 'https://fa.wikipedia.org/wiki/%D8%AC%D9%88%D8%A7%D8%AF_%D8%B4%DB%8C%D8%AE%E2%80%8C%D8%A7%D9%84%D8%A7%D8%B3%D9%84%D8%A7%D9%85%DB%8C', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- علیرضا کوشک‌جلالی (translator | Q4726885)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('علیرضا کوشک‌جلالی', public.normalize_farsi_text('علیرضا کوشک‌جلالی'), 'translator', 'علیرضا کوشک جلالی نویسنده، نمایش‌نامه‌نویس، محقق، مترجم، مدرس تئاتر، کارگردان تئاتر و برنده جایزه افتخاری تئاتر شهر کلن / آلمان در سال ۲۰۱۶ می‌باشد. او عضو کانون کارگردانان ایران و آلمان است و از سال ۱۹۸۶ در آلمان به عنوان نویسنده و کارگردان مشغول کار است. در سال ۱۳۹۳ از طرف وزارت ارشاد، مدرک درجه یک هنری را دریافت کرد.', '۱۳۳۷', NULL, 'ایران', 'Alireza Koushk Jalali', 'https://fa.wikipedia.org/wiki/%D8%B9%D9%84%DB%8C%D8%B1%D8%B6%D8%A7_%DA%A9%D9%88%D8%B4%DA%A9_%D8%AC%D9%84%D8%A7%D9%84%DB%8C', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- عباس پژمان (translator | Q5954484)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('عباس پژمان', public.normalize_farsi_text('عباس پژمان'), 'translator', 'عباس پژمان، پزشک، مترجم و نویسنده ایرانی است. او از زبان‌های انگلیسی و فرانسه ترجمه می‌کند و به زبان اسپانیایی هم آشناست. او ترجمهٔ آثار ادبی را در اویل دههٔ ۱۳۷۰ و ضمن اشتغال به طبابت شروع کرد و اولین اثرش در سال ۱۳۷۳ به چاپ رسید.', NULL, NULL, 'ایران', 'Abbas Pejman', 'https://fa.wikipedia.org/wiki/%D8%B9%D8%A8%D8%A7%D8%B3_%D9%BE%DA%98%D9%85%D8%A7%D9%86', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- رضا براهنی (translator | Q3098537)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('رضا براهنی', public.normalize_farsi_text('رضا براهنی'), 'translator', 'رضا براهنی ، شاعر، داستان‌نویس، منتقد و فعّال سیاسی اهل ایران بود. او از بنیان‌گذاران کانون نویسندگان ایران بود و از سال ۲۰۰۱ تا ۲۰۰۳، ریاست انجمن قلم کانادا را بر عهده داشت. براهنی هم در دوران ایران پهلوی و هم در نظام جمهوری اسلامی ایران، زندانی شد و از اواسط دهه‌ی ۱۳۷۰ تا پایان عمر در کانادا زندگی کرد.', '۱۳۱۴', '۱۴۰۱', 'ایران پهلوی، ایران', 'Reza Baraheni', 'https://fa.wikipedia.org/wiki/%D8%B1%D8%B6%D8%A7_%D8%A8%D8%B1%D8%A7%D9%87%D9%86%DB%8C', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

-- رضا رضایی (translator | Q20110301)
INSERT INTO public.person_profiles (person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url)
VALUES ('رضا رضایی', public.normalize_farsi_text('رضا رضایی'), 'translator', 'رضا رضایی مترجم و شطرنجباز اهل ایران است. رضا رضایی مترجم کتاب اهل ایران است. او سابقهٔ تحصیل در رشتهٔ مهندسی مکانیک را دارد، اما آن را رها کرد. وی سابقه عضویت در تیم ملی شطرنج ایران را دارد.', NULL, NULL, 'ایران', NULL, 'https://fa.wikipedia.org/wiki/%D8%B1%D8%B6%D8%A7_%D8%B1%D8%B6%D8%A7%DB%8C%DB%8C_(%D9%85%D8%AA%D8%B1%D8%AC%D9%85)', NULL)
ON CONFLICT (person_name_norm, role) DO UPDATE SET
  bio = COALESCE(NULLIF(BTRIM(person_profiles.bio), ''), EXCLUDED.bio),
  birth_year = COALESCE(NULLIF(BTRIM(person_profiles.birth_year), ''), EXCLUDED.birth_year),
  death_year = COALESCE(NULLIF(BTRIM(person_profiles.death_year), ''), EXCLUDED.death_year),
  nationality = COALESCE(NULLIF(BTRIM(person_profiles.nationality), ''), EXCLUDED.nationality),
  latin_name = COALESCE(NULLIF(BTRIM(person_profiles.latin_name), ''), EXCLUDED.latin_name),
  wikipedia_url = COALESCE(NULLIF(BTRIM(person_profiles.wikipedia_url), ''), EXCLUDED.wikipedia_url),
  website_url = COALESCE(NULLIF(BTRIM(person_profiles.website_url), ''), EXCLUDED.website_url),
  updated_at = now();

COMMIT;
