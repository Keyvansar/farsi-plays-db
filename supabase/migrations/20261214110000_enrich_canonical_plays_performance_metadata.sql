-- ============================================================================
-- Migration: 20261214110000_enrich_canonical_plays_performance_metadata.sql
-- Non-destructive metadata enrichment for 68 canonical world and Persian plays.
-- Runs after the staged top-20 publisher imports (20261214070000-20261214100000)
-- so both pre-existing and newly imported editions receive missing metadata.
-- Strictly fills NULL/blank columns on existing works & farsi_editions rows:
--   - cast_men, cast_women, cast_nonspecific, cast_total (only when all four
--     cast columns are currently NULL)
--   - duration_minutes (COALESCE)
--   - cast_age_groups (only when NULL/empty)
--   - synopsis (only when NULL/blank)
--   - works.written_year / written_year_calendar & farsi_editions.original_year
-- NEVER inserts new works/editions and NEVER overwrites existing curated values.
--
-- Also permanently fixes SQLSTATE 27000 ("tuple to be updated was already
-- modified by an operation triggered by the current command") in the
-- bidirectional written_year <-> original_year trigger pair by keeping
-- cross-table UPDATEs strictly out of the BEFORE trigger on farsi_editions.
-- ============================================================================

-- 1. Refine works -> farsi_editions AFTER trigger with resolved calendar check
CREATE OR REPLACE FUNCTION public.trg_sync_work_written_year_to_editions() RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_resolved_cal text;
BEGIN
  IF NEW.written_year IS NOT NULL THEN
    v_resolved_cal := CASE
      WHEN NEW.written_year < 0 THEN 'gregorian'
      WHEN NEW.written_year_calendar IN ('solar', 'gregorian') THEN NEW.written_year_calendar
      WHEN NEW.source_language = 'fa' AND NEW.written_year BETWEEN 1000 AND 1550 THEN 'solar'
      ELSE 'gregorian'
    END;
  ELSE
    v_resolved_cal := NULL;
  END IF;

  IF NEW.written_year IS DISTINCT FROM OLD.written_year
     OR NEW.written_year_calendar IS DISTINCT FROM OLD.written_year_calendar
  THEN
    UPDATE public.farsi_editions
    SET
      original_year = NEW.written_year,
      original_year_calendar = v_resolved_cal
    WHERE work_id = NEW.id
      AND (
        original_year IS DISTINCT FROM NEW.written_year
        OR original_year_calendar IS DISTINCT FROM v_resolved_cal
      );
  END IF;
  RETURN NEW;
END;
$$;

-- 2. Keep BEFORE trigger on farsi_editions strictly pure (normalize NEW / inherit on INSERT; NO UPDATE on works)
CREATE OR REPLACE FUNCTION public.trg_sync_edition_original_year_to_work() RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_work_year integer;
  v_work_cal text;
  v_work_lang text;
BEGIN
  IF NEW.work_id IS NOT NULL THEN
    SELECT written_year, written_year_calendar, source_language
    INTO v_work_year, v_work_cal, v_work_lang
    FROM public.works
    WHERE id = NEW.work_id;
  END IF;

  IF TG_OP = 'INSERT' AND NEW.original_year IS NULL AND v_work_year IS NOT NULL THEN
    NEW.original_year := v_work_year;
    NEW.original_year_calendar := COALESCE(
      v_work_cal,
      CASE
        WHEN v_work_year < 0 THEN 'gregorian'
        WHEN v_work_lang = 'fa' AND v_work_year BETWEEN 1000 AND 1550 THEN 'solar'
        ELSE 'gregorian'
      END
    );
  ELSIF NEW.original_year IS NOT NULL THEN
    NEW.original_year_calendar := CASE
      WHEN NEW.original_year < 0 THEN 'gregorian'
      WHEN NEW.original_year_calendar IN ('solar', 'gregorian') THEN NEW.original_year_calendar
      WHEN v_work_lang = 'fa' AND NEW.original_year BETWEEN 1000 AND 1550 THEN 'solar'
      ELSE 'gregorian'
    END;
  ELSE
    NEW.original_year_calendar := NULL;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS sync_edition_original_year_to_work ON public.farsi_editions;
CREATE TRIGGER sync_edition_original_year_to_work
  BEFORE INSERT OR UPDATE OF original_year, original_year_calendar ON public.farsi_editions
  FOR EACH ROW
  EXECUTE FUNCTION public.trg_sync_edition_original_year_to_work();

-- 3. Perform farsi_editions -> works sync in an AFTER trigger guarded by pg_trigger_depth()
CREATE OR REPLACE FUNCTION public.trg_sync_edition_original_year_to_work_after() RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  IF pg_trigger_depth() > 1 OR NEW.work_id IS NULL THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'INSERT' AND NEW.original_year IS NOT NULL THEN
    UPDATE public.works
    SET
      written_year = NEW.original_year,
      written_year_calendar = NEW.original_year_calendar
    WHERE id = NEW.work_id
      AND written_year IS NULL;
  ELSIF TG_OP = 'UPDATE'
     AND (NEW.original_year IS DISTINCT FROM OLD.original_year OR NEW.original_year_calendar IS DISTINCT FROM OLD.original_year_calendar)
  THEN
    UPDATE public.works
    SET
      written_year = NEW.original_year,
      written_year_calendar = NEW.original_year_calendar
    WHERE id = NEW.work_id
      AND (
        written_year IS DISTINCT FROM NEW.original_year
        OR written_year_calendar IS DISTINCT FROM NEW.original_year_calendar
      );
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS sync_edition_original_year_to_work_after ON public.farsi_editions;
CREATE TRIGGER sync_edition_original_year_to_work_after
  AFTER INSERT OR UPDATE OF original_year, original_year_calendar ON public.farsi_editions
  FOR EACH ROW
  EXECUTE FUNCTION public.trg_sync_edition_original_year_to_work_after();

DO $enrich_canonical_perf$
DECLARE
  v_rec         RECORD;
  v_age_groups  text[];
  v_work_ids    uuid[];
BEGIN
  FOR v_rec IN
    SELECT * FROM jsonb_to_recordset($perf_payload$[
      {"title_en":"Waiting for Godot","original_title":"En attendant Godot","author_match":"beckett","title_fa_match":null,"cast_men":5,"cast_women":0,"cast_nonspecific":0,"cast_total":5,"duration_minutes":120,"cast_age_groups":["child","middle_aged","elderly"],"written_year":1949,"cal":"gregorian","synopsis":"دو ولگرد به نام‌های ولادیمیر و استراگون در کنار درختی خشکیده به انتظار شخص مرموزی به نام گودو می‌نشینند و در خلال گفت‌وگوهای پوچ و طنزآلود با پوتزو و لاکی، معنای انتظار و هستی را به چالش می‌کشند."},
      {"title_en":"Endgame","original_title":"Fin de partie","author_match":"beckett","title_fa_match":null,"cast_men":3,"cast_women":1,"cast_nonspecific":0,"cast_total":4,"duration_minutes":90,"cast_age_groups":["middle_aged","elderly"],"written_year":1957,"cal":"gregorian","synopsis":"در اتاقی محصور در جهانی رو به پایان، هامِ نابینا و فلج، کلُوِ خدمتکار و والدین سالخورده‌اش ناگ و نِل در مناسباتی تلخ، طنزآمیز و تکراری در آستانهٔ خاموشی مطلق به سر می‌برند."},
      {"title_en":"Happy Days","original_title":"Oh les beaux jours","author_match":"beckett","title_fa_match":null,"cast_men":1,"cast_women":1,"cast_nonspecific":0,"cast_total":2,"duration_minutes":90,"cast_age_groups":["middle_aged"],"written_year":1961,"cal":"gregorian","synopsis":"وینی که تا کمر و سپس تا گردن در تپه‌ای از خاک فرورفته، با خوش‌بینیِ وسواس‌گونه و تک‌گویی‌های پی‌درپی برای شوهر کم‌حرفش ویلی می‌کوشد روزمرگی را در برابر زوال حفظ کند."},
      {"title_en":"Krapp's Last Tape","original_title":"Krapp's Last Tape","author_match":"beckett","title_fa_match":null,"cast_men":1,"cast_women":0,"cast_nonspecific":0,"cast_total":1,"duration_minutes":50,"cast_age_groups":["elderly"],"written_year":1958,"cal":"gregorian","synopsis":"کراپِ شصت‌ونه‌ساله در شب تولدش به نوارهای صوتی ضبط‌شده از سی سال پیش گوش می‌سپارد و در تقابل با صدای جوانی خود، با حسرت، حافظه و تنهایی روبه‌رو می‌شود."},
      {"title_en":"A Doll's House","original_title":"Et dukkehjem","author_match":"ibsen","title_fa_match":null,"cast_men":4,"cast_women":4,"cast_nonspecific":3,"cast_total":11,"duration_minutes":135,"cast_age_groups":["child","young_adult","middle_aged"],"written_year":1879,"cal":"gregorian","synopsis":"نورا هلمر برای نجات جان همسرش توروالد پنهانی وام گرفته و امضایی جعل کرده است؛ با افشای این راز و واکنش خودخواهانهٔ شوهر، نورا به حقیقت زندگی زناشویی خود پی می‌برد و تصمیمی سرنوشت‌ساز می‌گیرد."},
      {"title_en":"Ghosts","original_title":"Gengangere","author_match":"ibsen","title_fa_match":null,"cast_men":3,"cast_women":2,"cast_nonspecific":0,"cast_total":5,"duration_minutes":115,"cast_age_groups":["young_adult","middle_aged"],"written_year":1881,"cal":"gregorian","synopsis":"هلن آلوینگ در آستانهٔ گشایش پرورشگاهی به یاد همسر فقیدش، ناگزیر با رازهای پنهان گذشته، ریاکاری اخلاقی جامعه و سرنوشت تلخ پسرش اسوالد روبه‌رو می‌شود."},
      {"title_en":"Hedda Gabler","original_title":"Hedda Gabler","author_match":"ibsen","title_fa_match":null,"cast_men":3,"cast_women":4,"cast_nonspecific":0,"cast_total":7,"duration_minutes":135,"cast_age_groups":["young_adult","middle_aged","elderly"],"written_year":1890,"cal":"gregorian","synopsis":"هدا گابلر که از زندگی یکنواخت با همسر دانشگاهی‌اش یورگن تسمان دلزده است، با بازگشت عاشق پیشینش آیلرت لووبورگ دست به بازی‌های ویرانگر قدرت و کنترل می‌زند."},
      {"title_en":"The Master Builder","original_title":"Bygmester Solness","author_match":"ibsen","title_fa_match":null,"cast_men":4,"cast_women":3,"cast_nonspecific":0,"cast_total":7,"duration_minutes":130,"cast_age_groups":["young_adult","middle_aged","elderly"],"written_year":1892,"cal":"gregorian","synopsis":"هالوارد سولنس، معمار نامدار و هراسان از نسل جوان، با ورود ناگهانی هیلده وانگلِ جوان و پرشور به چالشی دوباره برای صعود به قلهٔ بلندترین برج خود کشیده می‌شود."},
      {"title_en":"The Lady from the Sea","original_title":"Fruen fra havet","author_match":"ibsen","title_fa_match":null,"cast_men":5,"cast_women":3,"cast_nonspecific":0,"cast_total":8,"duration_minutes":130,"cast_age_groups":["young_adult","middle_aged"],"written_year":1888,"cal":"gregorian","synopsis":"الیدا وانگل که دل در گرو دریا و پیمان کهن با دریانوردی غریبه دارد، تنها زمانی که همسرش آزادی انتخاب واقعی را به او می‌بخشد، می‌تواند با مسئولیت‌پذیری سرنوشت خود را برگزیند."},
      {"title_en":"Rosmersholm","original_title":"Rosmersholm","author_match":"ibsen","title_fa_match":null,"cast_men":4,"cast_women":2,"cast_nonspecific":0,"cast_total":6,"duration_minutes":130,"cast_age_groups":["young_adult","middle_aged","elderly"],"written_year":1886,"cal":"gregorian","synopsis":"یوهانس روسمر، کشیش پیشین، و ربکا وست در عمارت خانوادگی روسمرسهولم میان آرمان‌های اصلاح‌طلبانه، بحران سیاسی و سایهٔ سنگین خودکشی همسر پیشین گرفتار می‌شوند."},
      {"title_en":"When We Dead Awaken","original_title":"Når vi døde vågner","author_match":"ibsen","title_fa_match":null,"cast_men":2,"cast_women":3,"cast_nonspecific":0,"cast_total":5,"duration_minutes":100,"cast_age_groups":["young_adult","middle_aged","elderly"],"written_year":1899,"cal":"gregorian","synopsis":"پروفسور روبک، مجسمه‌ساز سالخورده، در تفرجگاهی کوهستانی دوباره با ایرنه، الگوی شاهکار هنری خود، دیدار می‌کند و بهای فدا کردن زندگی در پای هنر را بازمی‌جوید."},
      {"title_en":"The Seagull","original_title":"Чайка","author_match":"chekhov","title_fa_match":null,"cast_men":7,"cast_women":6,"cast_nonspecific":0,"cast_total":13,"duration_minutes":135,"cast_age_groups":["young_adult","middle_aged","elderly"],"written_year":1895,"cal":"gregorian","synopsis":"در ملکی کنار دریاچه، برخورد آرمان‌های هنری و عشق‌های نافرجام میان ترپلفِ جوان، نینا، آرکادینای بازیگر و تریگورینِ نویسنده به تراژدی و حسرت می‌انجامد."},
      {"title_en":"Uncle Vanya","original_title":"Дядя Ваня","author_match":"chekhov","title_fa_match":null,"cast_men":5,"cast_women":4,"cast_nonspecific":0,"cast_total":9,"duration_minutes":130,"cast_age_groups":["young_adult","middle_aged","elderly"],"written_year":1897,"cal":"gregorian","synopsis":"ورود پروفسور سره‌بریاکوفِ بازنشسته و همسر جوانش یلنا به ملک روستایی، نظم زندگی دایی وانیا، سونیا و دکتر آستروف را بر هم می‌زند و احساسات فروخوردهٔ سالیان را آشکار می‌کند."},
      {"title_en":"Three Sisters","original_title":"Три сестры","author_match":"chekhov","title_fa_match":null,"cast_men":9,"cast_women":5,"cast_nonspecific":0,"cast_total":14,"duration_minutes":160,"cast_age_groups":["young_adult","middle_aged","elderly"],"written_year":1900,"cal":"gregorian","synopsis":"اولگا، ماشا و ایرینا در شهری استانی با حسرت بازگشت به مسکو روزگار می‌گذرانند و با گذر سال‌ها و تغییر روابط، آرام‌آرام رؤیاهایشان در برابر واقعیت فرسوده می‌شود."},
      {"title_en":"The Cherry Orchard","original_title":"Вишнёвый сад","author_match":"chekhov","title_fa_match":null,"cast_men":10,"cast_women":5,"cast_nonspecific":0,"cast_total":15,"duration_minutes":140,"cast_age_groups":["young_adult","middle_aged","elderly"],"written_year":1903,"cal":"gregorian","synopsis":"لیوبوف رانفسکایا به ملک خانوادگی و باغ آلبالوی در آستانهٔ حراج بازمی‌گردد، اما ناتوانی اشرافیتِ روبه‌زوال در پذیرش پیشنهاد لوپاخین به فروش باغ و پایان یک دوران می‌انجامد."},
      {"title_en":"The Bear","original_title":"Медведь","author_match":"chekhov","title_fa_match":null,"cast_men":2,"cast_women":1,"cast_nonspecific":0,"cast_total":3,"duration_minutes":35,"cast_age_groups":["young_adult","middle_aged","elderly"],"written_year":1888,"cal":"gregorian","synopsis":"کمدی تک‌پرده‌ای که در آن مشاجرهٔ تند یک بیوهٔ عزادار و طلبکارِ بداخلاق بر سر بدهیِ همسر متوفی، به شکل غیرمنتظره‌ای از دوئل به کشش عاشقانه بدل می‌شود."},
      {"title_en":"The Proposal","original_title":"Предложение","author_match":"chekhov","title_fa_match":null,"cast_men":2,"cast_women":1,"cast_nonspecific":0,"cast_total":3,"duration_minutes":30,"cast_age_groups":["young_adult","middle_aged"],"written_year":1888,"cal":"gregorian","synopsis":"کمدی تک‌پرده‌ای دربارهٔ خواستگاریِ مضطربانهٔ لوموف از ناتالیا که بارها به دلیل جدال‌های خنده‌دار بر سر مالکیت زمین و برتری سگ‌های شکاری از مسیر خارج می‌شود."},
      {"title_en":"Death of a Salesman","original_title":"Death of a Salesman","author_match":"miller","title_fa_match":null,"cast_men":8,"cast_women":5,"cast_nonspecific":0,"cast_total":13,"duration_minutes":150,"cast_age_groups":["young_adult","middle_aged","elderly"],"written_year":1949,"cal":"gregorian","synopsis":"ویلی لومان، فروشندهٔ دوره‌گرد سالخورده، در روزهای پایانی عمر میان خاطرات گذشته، تنش با پسرانش بیف و هپی و فروپاشی رؤیای آمریکایی سرگردان است."},
      {"title_en":"All My Sons","original_title":"All My Sons","author_match":"miller","title_fa_match":null,"cast_men":6,"cast_women":4,"cast_nonspecific":0,"cast_total":10,"duration_minutes":125,"cast_age_groups":["child","young_adult","middle_aged"],"written_year":1947,"cal":"gregorian","synopsis":"در خانواده‌ای پس از جنگ جهانی دوم، راز ارسال قطعات معیوب هواپیما توسط جو کلر و سرنوشت پسر مفقودش، وجدان و پیوندهای خانوادگی را به فروپاشی می‌کشاند."},
      {"title_en":"A View from the Bridge","original_title":"A View from the Bridge","author_match":"miller","title_fa_match":null,"cast_men":12,"cast_women":3,"cast_nonspecific":0,"cast_total":15,"duration_minutes":115,"cast_age_groups":["teen","young_adult","middle_aged"],"written_year":1955,"cal":"gregorian","synopsis":"ادی کاربونه، کارگر بارانداز بروکلین، به دو مهاجر غیرقانونی ایتالیایی پناه می‌دهد، اما حسادت و دلبستگی وسواس‌گونه‌اش به خواهرزادهٔ خود کاترین به خیانت و تراژدی می‌انجامد."},
      {"title_en":"The Price","original_title":"The Price","author_match":"miller","title_fa_match":null,"cast_men":3,"cast_women":1,"cast_nonspecific":0,"cast_total":4,"duration_minutes":125,"cast_age_groups":["middle_aged","elderly"],"written_year":1968,"cal":"gregorian","synopsis":"دو برادر پس از شانزده سال جدایی برای فروش اثاثیهٔ خانهٔ پدری با حضور سمساری کهنه‌کار گرد هم می‌آیند و بهای انتخاب‌ها و فداکاری‌های گذشته را با یکدیگر تسویه‌حساب می‌کنند."},
      {"title_en":"The Glass Menagerie","original_title":"The Glass Menagerie","author_match":"williams","title_fa_match":null,"cast_men":2,"cast_women":2,"cast_nonspecific":0,"cast_total":4,"duration_minutes":120,"cast_age_groups":["young_adult","middle_aged"],"written_year":1944,"cal":"gregorian","synopsis":"نمایشنامهٔ خاطره‌محوری که در آن تام وینگفیلد زندگی خانوادهٔ شکنندهٔ خود — مادرِ نوستالژیک آماندا و خواهر خجالتی لورا با مجموعهٔ حیوانات شیشه‌ای‌اش — را بازگو می‌کند."},
      {"title_en":"A Streetcar Named Desire","original_title":"A Streetcar Named Desire","author_match":"williams","title_fa_match":null,"cast_men":6,"cast_women":6,"cast_nonspecific":0,"cast_total":12,"duration_minutes":150,"cast_age_groups":["young_adult","middle_aged"],"written_year":1947,"cal":"gregorian","synopsis":"بلانش دوبوا پس از از دست دادن ملک خانوادگی به آپارتمان کوچک خواهرش استلا در نیواورلئان پناه می‌آورد و در تقابلی خشن با استنلی کووالسکی به مرز فروپاشی روانی می‌رسد."},
      {"title_en":"Cat on a Hot Tin Roof","original_title":"Cat on a Hot Tin Roof","author_match":"williams","title_fa_match":null,"cast_men":8,"cast_women":5,"cast_nonspecific":5,"cast_total":18,"duration_minutes":150,"cast_age_groups":["child","young_adult","middle_aged","elderly"],"written_year":1955,"cal":"gregorian","synopsis":"در شب تولد پدرِ ثروتمند و بیمار خانواده، مگی و بریک در کنار سایر اعضای خانواده با دروغ‌های پنهان، طمع ارث و بحران‌های عاطفی روبه‌رو می‌شوند."},
      {"title_en":"Suddenly, Last Summer","original_title":"Suddenly, Last Summer","author_match":"williams","title_fa_match":null,"cast_men":2,"cast_women":5,"cast_nonspecific":0,"cast_total":7,"duration_minutes":85,"cast_age_groups":["young_adult","middle_aged","elderly"],"written_year":1958,"cal":"gregorian","synopsis":"وایولت ونابلِ ثروتمند می‌کوشد با استخدام جراحی مغز، خواهرزاده‌اش کاترین را از بازگویی حقیقت هولناک مرگ پسرش سباستین بازدارد."},
      {"title_en":"Oleanna","original_title":"Oleanna","author_match":"mamet","title_fa_match":null,"cast_men":1,"cast_women":1,"cast_nonspecific":0,"cast_total":2,"duration_minutes":80,"cast_age_groups":["young_adult","middle_aged"],"written_year":1992,"cal":"gregorian","synopsis":"گفت‌وگویی میان یک استاد دانشگاه در آستانهٔ استخدام رسمی و دانشجویی نگران از نمرهٔ خود، به نبردی پرتنش بر سر قدرت، زبان و اتهام سوءاستفاده تبدیل می‌شود."},
      {"title_en":"Glengarry Glen Ross","original_title":"Glengarry Glen Ross","author_match":"mamet","title_fa_match":null,"cast_men":7,"cast_women":0,"cast_nonspecific":0,"cast_total":7,"duration_minutes":100,"cast_age_groups":["young_adult","middle_aged","elderly"],"written_year":1983,"cal":"gregorian","synopsis":"چهار مشاور املاک تحت فشار مسابقه‌ای بی‌رحمانه برای بقا در شغل خود، در شب سرقت فهرست مشتریان طلایی به فریب، ناامیدی و خیانت کشیده می‌شوند."},
      {"title_en":"American Buffalo","original_title":"American Buffalo","author_match":"mamet","title_fa_match":null,"cast_men":3,"cast_women":0,"cast_nonspecific":0,"cast_total":3,"duration_minutes":105,"cast_age_groups":["young_adult","middle_aged"],"written_year":1975,"cal":"gregorian","synopsis":"در مغازه‌ای سمساری در شیکاگو، سه مرد خرده‌پا نقشهٔ سرقت یک سکهٔ کمیاب را می‌کشند اما سوءظن و خشونت پنهان، نقشه و رفاقتشان را متلاشی می‌کند."},
      {"title_en":"The Caretaker","original_title":"The Caretaker","author_match":"pinter","title_fa_match":null,"cast_men":3,"cast_women":0,"cast_nonspecific":0,"cast_total":3,"duration_minutes":115,"cast_age_groups":["young_adult","middle_aged","elderly"],"written_year":1959,"cal":"gregorian","synopsis":"آستونِ کم‌حرف به پیرمرد بی‌خانمانی به نام دیویس در اتاقی شلوغ پناه می‌دهد، اما ورود برادرش میک بازی پیچیده و پرتنشی بر سر مالکیت، اعتماد و قدرت به راه می‌اندازد."},
      {"title_en":"The Birthday Party","original_title":"The Birthday Party","author_match":"pinter","title_fa_match":null,"cast_men":4,"cast_women":2,"cast_nonspecific":0,"cast_total":6,"duration_minutes":115,"cast_age_groups":["young_adult","middle_aged"],"written_year":1957,"cal":"gregorian","synopsis":"آرامش استنلی وبر در پانسیونی ساحلی با ورود دو غریبهٔ تهدیدآمیز به نام‌های گلدبرگ و مک‌کان که برای او جشن تولدی هراس‌آور برپا می‌کنند، به کابوس تبدیل می‌شود."},
      {"title_en":"The Dumb Waiter","original_title":"The Dumb Waiter","author_match":"pinter","title_fa_match":null,"cast_men":2,"cast_women":0,"cast_nonspecific":0,"cast_total":2,"duration_minutes":55,"cast_age_groups":["young_adult","middle_aged"],"written_year":1957,"cal":"gregorian","synopsis":"دو آدمکش حرفه‌ای به نام‌های بن و گاس در زیرزمینی بی‌ پنجره منتظر فرمان مأموریت بعدی‌اند که ناگهان بالابر غذا سفارش‌های عجیب و مرموزی از طبقهٔ بالا می‌فرستد."},
      {"title_en":"Betrayal","original_title":"Betrayal","author_match":"pinter","title_fa_match":null,"cast_men":3,"cast_women":1,"cast_nonspecific":0,"cast_total":4,"duration_minutes":90,"cast_age_groups":["young_adult","middle_aged"],"written_year":1978,"cal":"gregorian","synopsis":"روایتی معکوس در زمان از یک رابطهٔ پنهانی هفت‌ساله میان اما، جری و رابرت که لایه‌های دروغ، پنهان‌کاری و خودفریبی را از پایان تا آغاز برملا می‌کند."},
      {"title_en":"The Homecoming","original_title":"The Homecoming","author_match":"pinter","title_fa_match":null,"cast_men":5,"cast_women":1,"cast_nonspecific":0,"cast_total":6,"duration_minutes":110,"cast_age_groups":["young_adult","middle_aged","elderly"],"written_year":1964,"cal":"gregorian","synopsis":"تدی پس از سال‌ها اقامت در آمریکا همراه همسرش روث به خانهٔ تماماً مردانهٔ پدر و برادرانش در لندن بازمی‌گردد و موازنهٔ قدرت در خانه به شکلی غیرمنتظره دگرگون می‌شود."},
      {"title_en":"No Man's Land","original_title":"No Man's Land","author_match":"pinter","title_fa_match":null,"cast_men":4,"cast_women":0,"cast_nonspecific":0,"cast_total":4,"duration_minutes":110,"cast_age_groups":["young_adult","middle_aged","elderly"],"written_year":1974,"cal":"gregorian","synopsis":"دو نویسندهٔ سالخورده، هرستِ ثروتمند و اسپونرِ فقیر، شبی را به نوشیدن و بازسازی خاطرات مشکوک می‌گذرانند و در برابر دو ملازم خانه بر سر قلمرو و حافظه جدال می‌کنند."},
      {"title_en":"Ashes to Ashes","original_title":"Ashes to Ashes","author_match":"pinter","title_fa_match":null,"cast_men":1,"cast_women":1,"cast_nonspecific":0,"cast_total":2,"duration_minutes":50,"cast_age_groups":["middle_aged"],"written_year":1996,"cal":"gregorian","synopsis":"گفت‌وگوی دو نفرهٔ ربکا و دولین در اتاقی آرام به‌تدریج از خاطرهٔ یک رابطهٔ شخصی به تصویرهایی هولناک از خشونت، اقتدارگرایی و حافظهٔ تاریخی پیوند می‌خورد."},
      {"title_en":"Who's Afraid of Virginia Woolf?","original_title":"Who's Afraid of Virginia Woolf?","author_match":"albee","title_fa_match":null,"cast_men":2,"cast_women":2,"cast_nonspecific":0,"cast_total":4,"duration_minutes":175,"cast_age_groups":["young_adult","middle_aged"],"written_year":1962,"cal":"gregorian","synopsis":"در مهمانیِ نیمه‌شبی در خانهٔ جرج و مارتا، زوج جوانی به نام‌های نیک و هانی ناخواسته وارد بازی‌های کلامی گزنده و افشاگری‌های تلخ میزبانان خود می‌شوند."},
      {"title_en":"The Zoo Story","original_title":"The Zoo Story","author_match":"albee","title_fa_match":null,"cast_men":2,"cast_women":0,"cast_nonspecific":0,"cast_total":2,"duration_minutes":55,"cast_age_groups":["young_adult","middle_aged"],"written_year":1958,"cal":"gregorian","synopsis":"روی نیمکتی در سنترال پارک نیویورک، جریِ تنها و بی‌پروا به پیترِ آرام و طبقهٔ متوسط نزدیک می‌شود و با داستان‌هایش او را به رویارویی تکان‌دهنده‌ای می‌کشاند."},
      {"title_en":"A Delicate Balance","original_title":"A Delicate Balance","author_match":"albee","title_fa_match":null,"cast_men":2,"cast_women":4,"cast_nonspecific":0,"cast_total":6,"duration_minutes":135,"cast_age_groups":["middle_aged","elderly"],"written_year":1966,"cal":"gregorian","synopsis":"آرامش شکنندهٔ خانهٔ توبیاس و اگنس با ورود دوستان قدیمی‌شان که از هراسی بی‌نام به خانهٔ آن‌ها پناه آورده‌اند و بازگشت دختر مطلقه‌شان در هم می‌ریزد."},
      {"title_en":"Art","original_title":"Art","author_match":"reza","title_fa_match":null,"cast_men":3,"cast_women":0,"cast_nonspecific":0,"cast_total":3,"duration_minutes":90,"cast_age_groups":["middle_aged"],"written_year":1994,"cal":"gregorian","synopsis":"خرید یک تابلوی نقاشی تماماً سفید به بهایی گزاف توسط سرژ، دوستیِ پانزده‌سالهٔ او را با مارک و ایوان دستخوش مشاجره‌ای طنزآمیز و عمیق دربارهٔ هنر و رفاقت می‌کند."},
      {"title_en":"God of Carnage","original_title":"Le Dieu du carnage","author_match":"reza","title_fa_match":null,"cast_men":2,"cast_women":2,"cast_nonspecific":0,"cast_total":4,"duration_minutes":85,"cast_age_groups":["middle_aged"],"written_year":2006,"cal":"gregorian","synopsis":"دو زوج متمدن برای حل‌وفصل دعوای فرزندانشان در پارکی گرد هم می‌آیند، اما گفت‌وگوی مؤدبانهٔ آن‌ها به‌سرعت به جدالی آشوبناک و افشای تعارضات زناشویی می‌کشد."},
      {"title_en":"No Exit","original_title":"Huis clos","author_match":"sartre","title_fa_match":null,"cast_men":2,"cast_women":2,"cast_nonspecific":0,"cast_total":4,"duration_minutes":85,"cast_age_groups":["young_adult","middle_aged"],"written_year":1944,"cal":"gregorian","synopsis":"سه شخصیت پس از مرگ در اتاقی دربسته و بی‌آینه محبوس می‌شوند و درمی‌یابند که شکنجهٔ ابدی آن‌ها نه آتش دوزخ، بلکه نگاه و قضاوت بی‌وقفهٔ یکدیگر است."},
      {"title_en":"The Bald Soprano","original_title":"La Cantatrice chauve","author_match":"ionesco","title_fa_match":null,"cast_men":3,"cast_women":3,"cast_nonspecific":0,"cast_total":6,"duration_minutes":70,"cast_age_groups":["young_adult","middle_aged"],"written_year":1950,"cal":"gregorian","synopsis":"ضدنمایشنامه‌ای در سبک تئاتر ابزورد که در آن مکالمات کلیشه‌ای دو زوج انگلیسی و مهمانانشان به‌تدریج فرو می‌پاشد و بی‌معنایی زبان روزمره را به هجو می‌کشد."},
      {"title_en":"The Chairs","original_title":"Les Chaises","author_match":"ionesco","title_fa_match":null,"cast_men":2,"cast_women":1,"cast_nonspecific":0,"cast_total":3,"duration_minutes":75,"cast_age_groups":["elderly"],"written_year":1952,"cal":"gregorian","synopsis":"پیرمرد و پیرزنی در برجی میان آب، صندلی‌های بی‌شماری برای مهمانان نامرئی می‌چینند تا سخنرانیِ سرنوشت‌ساز پیام زندگی پیرمرد را بشنوند."},
      {"title_en":"The Lesson","original_title":"La Leçon","author_match":"ionesco","title_fa_match":null,"cast_men":1,"cast_women":2,"cast_nonspecific":0,"cast_total":3,"duration_minutes":60,"cast_age_groups":["teen","middle_aged","elderly"],"written_year":1951,"cal":"gregorian","synopsis":"کلاس درس خصوصیِ استادی به‌ظاهر مؤدب با دانش‌آموزی مشتاق به‌تدریج به سلطه‌گری زبانی و خشونتی هولناک می‌انجامد."},
      {"title_en":"The Beauty Queen of Leenane","original_title":"The Beauty Queen of Leenane","author_match":"mcdonagh","title_fa_match":null,"cast_men":2,"cast_women":2,"cast_nonspecific":0,"cast_total":4,"duration_minutes":120,"cast_age_groups":["young_adult","middle_aged","elderly"],"written_year":1996,"cal":"gregorian","synopsis":"در روستایی دورافتاده در غرب ایرلند، رابطهٔ سمی میان مورینِ میانسال و مادرِ کنترل‌گرش مگ با ورود پاتو و امید به عشقی تازه به فاجعه‌ای تلخ و کمدی سیاه می‌کشد."},
      {"title_en":"A Skull in Connemara","original_title":"A Skull in Connemara","author_match":"mcdonagh","title_fa_match":null,"cast_men":3,"cast_women":1,"cast_nonspecific":0,"cast_total":4,"duration_minutes":110,"cast_age_groups":["teen","middle_aged","elderly"],"written_year":1997,"cal":"gregorian","synopsis":"میک داود که هر سال مأمور نبش قبرهای قدیمی گورستان روستا است، هنگام نوبت رسیدن به قبر همسر فقیدش با شایعه‌های قتل و طنز سیاه اهالی روبه‌رو می‌شود."},
      {"title_en":"The Lonesome West","original_title":"The Lonesome West","author_match":"mcdonagh","title_fa_match":null,"cast_men":3,"cast_women":1,"cast_nonspecific":0,"cast_total":4,"duration_minutes":115,"cast_age_groups":["teen","young_adult","middle_aged"],"written_year":1997,"cal":"gregorian","synopsis":"دو برادر ستیزه‌جو، کُلمن و والین، پس از مرگ مشکوک پدرشان در خانه‌ای روستایی به جان هم می‌افتند و کشیش محلی بی‌ثمر می‌کوشد میانشان آشتی برقرار کند."},
      {"title_en":"A Behanding in Spokane","original_title":"A Behanding in Spokane","author_match":"mcdonagh","title_fa_match":null,"cast_men":3,"cast_women":1,"cast_nonspecific":0,"cast_total":4,"duration_minutes":90,"cast_age_groups":["young_adult","middle_aged"],"written_year":2010,"cal":"gregorian","synopsis":"مردی مرموز که بیست‌وهفت سال در جست‌وجوی دست بریدهٔ خود است، در اتاق هتلی در اسپوکن با دو کلاهبردار جوان و کارمند عجیب هتل درگیر موقعیتی پرتنش و کمیک می‌شود."},
      {"title_en":"Enigma Variations","original_title":"Variations énigmatiques","author_match":"schmitt","title_fa_match":null,"cast_men":2,"cast_women":0,"cast_nonspecific":0,"cast_total":2,"duration_minutes":95,"cast_age_groups":["young_adult","middle_aged"],"written_year":1996,"cal":"gregorian","synopsis":"روزنامه‌نگاری برای مصاحبه با نویسندهٔ منزوی و برندهٔ نوبل به جزیره‌ای دورافتاده می‌رود و گفت‌وگوی آن دو دربارهٔ عشق و زنی مشترک، پرده از رازهای پی‌درپی برمی‌دارد."},
      {"title_en":"Death and the Maiden","original_title":"La muerte y la doncella","author_match":"dorfman","title_fa_match":null,"cast_men":2,"cast_women":1,"cast_nonspecific":0,"cast_total":3,"duration_minutes":100,"cast_age_groups":["middle_aged"],"written_year":1990,"cal":"gregorian","synopsis":"در کشوری پس از گذار از دیکتاتوری، پائولینا گمان می‌برد مهمانِ اتفاقیِ شوهر حقوقدانش همان شکنجه‌گر سال‌های زندان اوست و دادگاهی خانگی برای کشف حقیقت و عدالت برپا می‌کند."},
      {"title_en":"The Father","original_title":"Le Père","author_match":"zeller","title_fa_match":null,"cast_men":3,"cast_women":3,"cast_nonspecific":0,"cast_total":6,"duration_minutes":95,"cast_age_groups":["young_adult","middle_aged","elderly"],"written_year":2012,"cal":"gregorian","synopsis":"از دریچهٔ ذهنِ آندرهٔ سالخورده که با زوال عقل دست‌وپنجه نرم می‌کند، مکان‌ها، زمان و چهرهٔ نزدیکان به‌تدریج در هم می‌آمیزد و تماشاگر تجربهٔ سردرگمی او را زیسته می‌شود."},
      {"title_en":"Miss Julie","original_title":"Fröken Julie","author_match":"strindberg","title_fa_match":null,"cast_men":1,"cast_women":2,"cast_nonspecific":0,"cast_total":3,"duration_minutes":85,"cast_age_groups":["young_adult","middle_aged"],"written_year":1888,"cal":"gregorian","synopsis":"در شب جشن نیمه‌تابستان در آشپزخانهٔ یک عمارت اشرافی، رابطهٔ پرخطر میان دوشیزه ژولیِ اشراف‌زاده و ژانِ پیشخدمت به تقابلی ویرانگر میان طبقه و جنسیت می‌انجامد."},
      {"title_en":"The Pelican","original_title":"Pelikanen","author_match":"strindberg","title_fa_match":null,"cast_men":2,"cast_women":3,"cast_nonspecific":0,"cast_total":5,"duration_minutes":85,"cast_age_groups":["young_adult","middle_aged"],"written_year":1907,"cal":"gregorian","synopsis":"پس از مرگ پدر خانواده، فرزندان پی می‌برند که مادرشان سال‌ها در پشت نقاب فداکاری، خانه را در فقر عاطفی و ریاکاری نگه داشته است."},
      {"title_en":"The Physicists","original_title":"Die Physiker","author_match":"rrenmatt","title_fa_match":null,"cast_men":13,"cast_women":7,"cast_nonspecific":0,"cast_total":20,"duration_minutes":115,"cast_age_groups":["child","young_adult","middle_aged","elderly"],"written_year":1961,"cal":"gregorian","synopsis":"در آسایشگاهی روانی که سه فیزیکدان به‌ظاهر دیوانه در آن بستری‌اند، وقوع قتل پرستاران پرده از بازی جاسوسی و مسئولیت اخلاقی دانشمندان در برابر دانش ویرانگر برمی‌دارد."},
      {"title_en":"Accidental Death of an Anarchist","original_title":"Morte accidentale di un anarchico","author_match":"fo","title_fa_match":null,"cast_men":5,"cast_women":1,"cast_nonspecific":0,"cast_total":6,"duration_minutes":115,"cast_age_groups":["young_adult","middle_aged"],"written_year":1970,"cal":"gregorian","synopsis":"یک شیادِ بازیگرنما که به ادارهٔ پلیس آورده شده، در نقش بازرس عالی ظاهر می‌شود و با طنزی گزنده تناقض‌های گزارش رسمی مرگ مشکوک یک متهم را افشا می‌کند."},
      {"title_en":"Hello and Goodbye","original_title":"Hello and Goodbye","author_match":"fugard","title_fa_match":null,"cast_men":1,"cast_women":1,"cast_nonspecific":0,"cast_total":2,"duration_minutes":95,"cast_age_groups":["young_adult","middle_aged"],"written_year":1965,"cal":"gregorian","synopsis":"هستر پس از سال‌ها دوری به خانهٔ محقر پدری در آفریقای جنوبی بازمی‌گردد و در گفت‌وگویی پرتنش با برادرش جانی، خاطرات و زخم‌های خانوادگی را زیرورو می‌کند."},
      {"title_en":"Blood Knot","original_title":"Blood Knot","author_match":"fugard","title_fa_match":null,"cast_men":2,"cast_women":0,"cast_nonspecific":0,"cast_total":2,"duration_minutes":120,"cast_age_groups":["young_adult","middle_aged"],"written_year":1961,"cal":"gregorian","synopsis":"دو برادر ناتنی با رنگ پوست متفاوت در کلبه‌ای در پورت الیزابت، هنگام مکاتبه با زنی ناشناس با شکاف عمیق نژادی و هویتی دوران آپارتاید روبه‌رو می‌شوند."},
      {"title_en":"Sizwe Banzi Is Dead","original_title":"Sizwe Banzi Is Dead","author_match":"fugard","title_fa_match":null,"cast_men":2,"cast_women":0,"cast_nonspecific":0,"cast_total":2,"duration_minutes":85,"cast_age_groups":["young_adult","middle_aged"],"written_year":1972,"cal":"gregorian","synopsis":"در استودیوی عکاسی استایلز در دوران آپارتاید، مردی سیاه‌پوست برای بقا و حق کار ناچار می‌شود هویت مردی درگذشته را برگزیند و پرسشی تند دربارهٔ نام و کرامت انسانی طرح کند."},
      {"title_en":"Outside Mullingar","original_title":"Outside Mullingar","author_match":"shanley","title_fa_match":null,"cast_men":2,"cast_women":2,"cast_nonspecific":0,"cast_total":4,"duration_minutes":95,"cast_age_groups":["middle_aged","elderly"],"written_year":2014,"cal":"gregorian","synopsis":"در مزارع روستایی ایرلند، آنتونیِ خجالتی و رزماریِ سرسخت در میانهٔ اختلاف خانوادگی بر سر زمین، باید برای رسیدن به عشقی دیرپا بر ترس‌های خود غلبه کنند."},
      {"title_en":"Doubt","original_title":"Doubt","author_match":"shanley","title_fa_match":null,"cast_men":1,"cast_women":3,"cast_nonspecific":0,"cast_total":4,"duration_minutes":90,"cast_age_groups":["young_adult","middle_aged","elderly"],"written_year":2004,"cal":"gregorian","synopsis":"در مدرسه‌ای کاتولیک در سال ۱۹۶۴، مدیر سخت‌گیر مدرسه نسبت به رفتار کشیشی محبوب مشکوک می‌شود و کشمکش میان یقین، تردید و وجدان شکل می‌گیرد."},
      {"title_en":"Veronica's Room","original_title":"Veronica's Room","author_match":"levin","title_fa_match":null,"cast_men":2,"cast_women":2,"cast_nonspecific":0,"cast_total":4,"duration_minutes":100,"cast_age_groups":["young_adult","middle_aged","elderly"],"written_year":1973,"cal":"gregorian","synopsis":"تریلری روان‌شناختی دربارهٔ دانشجویی جوان که زوجی سالخورده او را به عمارتی دورافتاده می‌برند تا نقش دختری درگذشته را بازی کند، اما مرز واقعیت و فریب به‌سرعت در هم می‌شکند."},
      {"title_en":"True West","original_title":"True West","author_match":"shepard","title_fa_match":null,"cast_men":3,"cast_women":1,"cast_nonspecific":0,"cast_total":4,"duration_minutes":115,"cast_age_groups":["young_adult","middle_aged","elderly"],"written_year":1980,"cal":"gregorian","synopsis":"دو برادر ناهمگون، آستینِ فیلمنامه‌نویس و لیِ سرکش، در خانهٔ مادرشان در کالیفرنیا بر سر نوشتن یک فیلمنامهٔ وسترن به رقابتی خشونت‌بار و جابه‌جایی نقش‌ها کشیده می‌شوند."},
      {"title_en":"The God of Hell","original_title":"The God of Hell","author_match":"shepard","title_fa_match":null,"cast_men":3,"cast_women":1,"cast_nonspecific":0,"cast_total":4,"duration_minutes":85,"cast_age_groups":["middle_aged"],"written_year":2004,"cal":"gregorian","synopsis":"آرامش مزرعه‌ای در ویسکانسین با پناه آوردن دوستی فراری و سر رسیدن مأموری دولتی که فروشندهٔ پرچم است، به هجویه‌ای تند دربارهٔ ترس و اقتدار بدل می‌شود."},
      {"title_en":null,"original_title":null,"author_match":"بیضایی","title_fa_match":"مرگ یزدگرد","cast_men":5,"cast_women":2,"cast_nonspecific":0,"cast_total":7,"duration_minutes":105,"cast_age_groups":["young_adult","middle_aged"],"written_year":1358,"cal":"solar","synopsis":"در آسیابی در مرو، سرداران ساسانی خانوادهٔ آسیابانی را به اتهام قتل یزدگرد سوم محاکمه می‌کنند و هر روایت تازه، لایه‌ای دیگر از قدرت، تاریخ و حقیقت را به پرسش می‌کشد."},
      {"title_en":null,"original_title":null,"author_match":"بیضایی","title_fa_match":"پهلوان اکبر می‌میرد","cast_men":5,"cast_women":1,"cast_nonspecific":0,"cast_total":6,"duration_minutes":75,"cast_age_groups":["young_adult","middle_aged","elderly"],"written_year":1342,"cal":"solar","synopsis":"پهلوان اکبر در آستانهٔ نبرد با پهلوانی جوان و جویای نام، میان جوانمردی، اعتبار پهلوانی و خواست مادر رقیب در دوراهی اخلاقی سنگینی قرار می‌گیرد."},
      {"title_en":null,"original_title":null,"author_match":"بیضایی","title_fa_match":"چهارصندوق","cast_men":5,"cast_women":1,"cast_nonspecific":0,"cast_total":6,"duration_minutes":90,"cast_age_groups":["young_adult","middle_aged"],"written_year":1346,"cal":"solar","synopsis":"چهار رنگِ نمادین از هراس خطری نامشخص مترسکی می‌سازند تا از آنان محافظت کند، اما ساختهٔ خودشان بر همه‌شان مسلط می‌شود و آزادی را در چهار صندوق محبوس می‌کند."},
      {"title_en":null,"original_title":null,"author_match":"رادی","title_fa_match":"ملودی شهر بارانی","cast_men":4,"cast_women":3,"cast_nonspecific":0,"cast_total":7,"duration_minutes":100,"cast_age_groups":["young_adult","middle_aged"],"written_year":1372,"cal":"solar","synopsis":"در سال‌های پس از شهریور ۱۳۲۰ در رشت، خانواده‌ای فرهیخته در کشاکش تغییرات سیاسی و اجتماعی روزگار، با گسست عاطفی و انتخاب‌های تلخ روبه‌رو می‌شود."},
      {"title_en":null,"original_title":null,"author_match":"رادی","title_fa_match":"لبخند باشکوه آقای گیل","cast_men":5,"cast_women":4,"cast_nonspecific":0,"cast_total":9,"duration_minutes":110,"cast_age_groups":["young_adult","middle_aged","elderly"],"written_year":1351,"cal":"solar","synopsis":"در خانهٔ اربابی در گیلان، فروپاشی تدریجی نظام سنتی و کشمکش نسل‌ها در بستر تحولات اجتماعی ایران به تصویر کشیده می‌شود."}
    ]$perf_payload$) AS r(
      title_en text,
      original_title text,
      author_match text,
      title_fa_match text,
      cast_men integer,
      cast_women integer,
      cast_nonspecific integer,
      cast_total integer,
      duration_minutes integer,
      cast_age_groups jsonb,
      written_year integer,
      cal text,
      synopsis text
    )
  LOOP
    SELECT COALESCE(array_agg(v), ARRAY[]::text[])
      INTO v_age_groups
    FROM jsonb_array_elements_text(v_rec.cast_age_groups) AS v;

    IF v_rec.title_en IS NOT NULL OR v_rec.original_title IS NOT NULL THEN
      SELECT array_agg(DISTINCT w.id)
        INTO v_work_ids
      FROM public.works w
      WHERE (
          (v_rec.title_en IS NOT NULL AND w.title_en IS NOT NULL AND lower(btrim(w.title_en)) = lower(v_rec.title_en))
          OR (v_rec.original_title IS NOT NULL AND w.original_title IS NOT NULL AND lower(btrim(w.original_title)) = lower(v_rec.original_title))
        )
        AND (
          v_rec.author_match IS NULL
          OR lower(COALESCE(array_to_string(w.playwright_latin, ' '), '')) LIKE '%' || lower(v_rec.author_match) || '%'
          OR lower(COALESCE(array_to_string(w.playwright_fa, ' '), '')) LIKE '%' || lower(v_rec.author_match) || '%'
        );
    ELSIF v_rec.title_fa_match IS NOT NULL THEN
      SELECT array_agg(DISTINCT fe.work_id)
        INTO v_work_ids
      FROM public.farsi_editions fe
      JOIN public.works w ON w.id = fe.work_id
      WHERE public.normalize_farsi_search_key(fe.title_fa) = public.normalize_farsi_search_key(v_rec.title_fa_match)
        AND (
          v_rec.author_match IS NULL
          OR COALESCE(array_to_string(w.playwright_fa, ' '), '') LIKE '%' || v_rec.author_match || '%'
        );
    ELSE
      v_work_ids := NULL;
    END IF;

    IF v_work_ids IS NULL OR array_length(v_work_ids, 1) IS NULL THEN
      CONTINUE;
    END IF;

    -- Non-destructive work written_year fill
    IF v_rec.written_year IS NOT NULL THEN
      UPDATE public.works w
      SET
        written_year = COALESCE(w.written_year, v_rec.written_year),
        written_year_calendar = CASE
          WHEN w.written_year IS NULL THEN COALESCE(v_rec.cal, 'gregorian')
          ELSE w.written_year_calendar
        END
      WHERE w.id = ANY(v_work_ids)
        AND w.written_year IS NULL;
    END IF;

    -- Non-destructive edition performance metadata & synopsis fill
    UPDATE public.farsi_editions fe
    SET
      cast_men = CASE
        WHEN fe.cast_men IS NULL AND fe.cast_women IS NULL
         AND fe.cast_nonspecific IS NULL AND fe.cast_total IS NULL
        THEN v_rec.cast_men
        ELSE fe.cast_men
      END,
      cast_women = CASE
        WHEN fe.cast_men IS NULL AND fe.cast_women IS NULL
         AND fe.cast_nonspecific IS NULL AND fe.cast_total IS NULL
        THEN v_rec.cast_women
        ELSE fe.cast_women
      END,
      cast_nonspecific = CASE
        WHEN fe.cast_men IS NULL AND fe.cast_women IS NULL
         AND fe.cast_nonspecific IS NULL AND fe.cast_total IS NULL
        THEN v_rec.cast_nonspecific
        ELSE fe.cast_nonspecific
      END,
      cast_total = CASE
        WHEN fe.cast_men IS NULL AND fe.cast_women IS NULL
         AND fe.cast_nonspecific IS NULL AND fe.cast_total IS NULL
        THEN v_rec.cast_total
        ELSE fe.cast_total
      END,
      duration_minutes = COALESCE(fe.duration_minutes, v_rec.duration_minutes),
      cast_age_groups = CASE
        WHEN fe.cast_age_groups IS NULL OR array_length(fe.cast_age_groups, 1) IS NULL
        THEN v_age_groups
        ELSE fe.cast_age_groups
      END,
      synopsis = CASE
        WHEN NULLIF(btrim(fe.synopsis), '') IS NULL
        THEN v_rec.synopsis
        ELSE fe.synopsis
      END,
      original_year = COALESCE(fe.original_year, v_rec.written_year),
      original_year_calendar = CASE
        WHEN fe.original_year IS NULL AND v_rec.written_year IS NOT NULL
        THEN COALESCE(v_rec.cal, 'gregorian')
        ELSE fe.original_year_calendar
      END
    WHERE fe.work_id = ANY(v_work_ids);
  END LOOP;
END;
$enrich_canonical_perf$;
