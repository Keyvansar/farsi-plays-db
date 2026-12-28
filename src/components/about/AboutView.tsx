import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BookOpen,
  Check,
  Compass,
  Copy,
  ExternalLink,
  PlusCircle,
} from 'lucide-react';
import { toast } from 'sonner';
import { usePageMeta } from '../../hooks/usePageMeta';

const CITATION_TEMPLATE =
  'نام نویسنده، «عنوان نمایشنامه»، ترجمهٔ نام مترجم (در صورت ترجمه)، ناشر، سال چاپ اول. (بانک اطلاعات نمایشنامه‌های فارسی)';

interface SourceEntry {
  name: string;
  latinName?: string;
  url?: string;
  domainLabel?: string;
  description: string;
}

interface SourceGroup {
  title: string;
  items: readonly SourceEntry[];
}

const REFERENCE_SOURCE_GROUPS: readonly SourceGroup[] = [
  {
    title: 'مراجع کتاب‌شناختی فارسی و کاتالوگ ناشران',
    items: [
      {
        name: 'سازمان اسناد و کتابخانهٔ ملی ایران (OPAC)',
        url: 'https://opac.nlai.ir',
        domainLabel: 'opac.nlai.ir',
        description:
          'مرجع اصلی راستی‌آزمایی مشخصات کتاب‌شناختی، شابک، نام پدیدآورندگان و سال چاپ اول نمایشنامه‌ها و مجموعه نمایشنامه‌های منتشرشده در ایران.',
      },
      {
        name: 'خانهٔ کتاب و ادبیات ایران',
        url: 'https://ketab.ir',
        domainLabel: 'ketab.ir',
        description:
          'تطبیق تاریخ انتشار، نوبت چاپ، مشخصات ناشران و تکمیل رکوردهای چاپی متون نمایشی.',
      },
      {
        name: 'پایگاه کتاب گیسوم',
        url: 'https://www.gisoom.com',
        domainLabel: 'gisoom.com',
        description:
          'هم‌سنجی مشخصات چاپی، تعداد صفحات و شناسایی چاپ‌ها و ترجمه‌های گوناگون یک نمایشنامه.',
      },
      {
        name: 'فهرست‌ها و کاتالوگ‌های ناشران تخصصی تئاتر',
        description:
          'گردآوری و یکسان‌سازی فهرست آثار بیش از ۶۵ ناشر فعال حوزهٔ ادبیات نمایشی در ایران (از جمله قطره، نیلا، بیدگل، افراز، نمایش، سوره مهر، چشمه، روشنگران و مطالعات زنان، نشر نی، ماهی، کتاب نیستان، علمی و فرهنگی، ثالث، مرکز، امیرکبیر، نیماژ و دیگر ناشران).',
      },
    ],
  },
  {
    title: 'منابع بین‌المللی تئاتر و فراداده‌های نمایشی',
    items: [
      {
        name: 'ویکی‌داده و ویکی‌پدیا (فارسی و انگلیسی)',
        latinName: 'Wikidata & Wikipedia',
        url: 'https://www.wikidata.org',
        domainLabel: 'wikidata.org',
        description:
          'تطبیق شناسه‌های استاندارد پدیدآورندگان و آثار، عناوین اصلی به زبان مبدأ، سال نگارش، خلاصهٔ زندگی‌نامه و پیوندهای مرجع.',
      },
      {
        name: 'کتابخانهٔ باز',
        latinName: 'Open Library',
        url: 'https://openlibrary.org',
        domainLabel: 'openlibrary.org',
        description:
          'تکمیل سال نخستین انتشار و پیوندهای کتاب‌شناختی برای نمایشنامه‌های ترجمه‌شده از زبان‌های دیگر.',
      },
      {
        name: 'رکوردهای کتاب‌شناختی مارک (MARC) مجموعهٔ Drama Online',
        url: 'https://www.dramaonlinelibrary.com',
        domainLabel: 'dramaonlinelibrary.com',
        description:
          'غنی‌سازی فراداده‌های نمایشی و مشخصات کتاب‌شناختی استاندارد متون دراماتیک جهان.',
      },
      {
        name: 'بانک اطلاعات اجرایی Concord Theatricals',
        latinName: 'Dramatists Play Service · Samuel French · Playscripts',
        url: 'https://www.concordtheatricals.com',
        domainLabel: 'concordtheatricals.com',
        description:
          'استخراج و تکمیل مشخصات صحنه‌ای آثار نمایشی بین‌المللی، از جمله تفکیک تعداد بازیگران و مدت زمان تقریبی اجرا.',
      },
    ],
  },
  {
    title: 'مشارکت جامعهٔ تئاتر و پژوهشگران',
    items: [
      {
        name: 'ثبت مستقیم نمایشنامه‌نویسان، مترجمان و اعضای پایگاه',
        description:
          'مستندسازی نمایشنامه‌های چاپ‌نشدهٔ اجراشده، متون اجرانشده، تاریخچهٔ اجراهای صحنه‌ای (کارگردان، سالن و سال اجرا)، برچسب‌گذاری موضوعی و پیشنهاد اصلاح رکوردها با نظارت و بازبینی ویراستاران.',
      },
    ],
  },
];

const ARCHIVE_PHASES = [
  {
    code: 'فاز ۱',
    title: 'متون نمایشی چاپ‌شده و کتاب‌ها',
    detail:
      'نمایه‌سازی تک‌نمایشنامه‌ها و مجموعه نمایشنامه‌ها (آنتولوژی‌ها) همراه با شابک، ناشر، سال چاپ اول، ترجمه‌های گوناگون و امکان مقایسهٔ کنار همِ نسخه‌ها.',
  },
  {
    code: 'فاز ۲',
    title: 'نمایشنامه‌های اجراشدهٔ چاپ‌نشده',
    detail:
      'مستندسازی آثاری که روی صحنه رفته‌اند اما چاپ نشده‌اند، همراه با سابقهٔ اجرا (کارگردان، سالن، شهر، سال اجرا و ترکیب بازیگران).',
  },
  {
    code: 'فاز ۳',
    title: 'ویترین نمایشنامه‌های اجرانشده',
    detail:
      'معرفی متون تازه توسط خود نمایشنامه‌نویسان با امکان بارگذاری نمونهٔ خوانش PDF، تأیید هویت صفحهٔ پدیدآورنده و دریافت درخواست مطالعه یا اجرا از مسیر ارتباط امن بدون افشای ایمیل.',
  },
] as const;

export default function AboutView() {
  const [copied, setCopied] = useState(false);

  usePageMeta({
    title: 'دربارهٔ پایگاه، منابع و راهنمای مشارکت',
    description:
      'آشنایی با مأموریت، سه فاز آرشیو، منابع کتاب‌شناختی و بین‌المللی، حریم خصوصی، شیوهٔ استناد، شفافیت فنی و راه‌های مشارکت در بانک اطلاعات نمایشنامه‌های فارسی.',
  });

  const handleCopyCitation = async () => {
    try {
      await navigator.clipboard.writeText(CITATION_TEMPLATE);
      setCopied(true);
      toast.success('الگوی استناد کتاب‌شناختی کپی شد.');
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      toast.error('امکان کپی خودکار وجود نداشت.');
    }
  };

  return (
    <main dir="rtl" className="max-w-2xl mx-auto py-4 sm:py-8 space-y-8">
      <div className="space-y-4">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 min-h-[44px] sm:min-h-[36px] text-xs font-medium text-ink-muted hover:text-accent transition-colors"
        >
          <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
          <span>بازگشت به صفحهٔ نخست</span>
        </Link>

        <header className="surface-card rounded-xl p-4 sm:p-6 space-y-3">
          <h1 className="text-2xl sm:text-3xl font-extrabold text-ink tracking-tight text-balance">
            دربارهٔ بانک اطلاعات نمایشنامه‌های فارسی
          </h1>
          <p className="text-sm sm:text-base text-ink-muted leading-8">
            بانک اطلاعات نمایشنامه‌های فارسی یک آرشیو مستقل، متن‌باز و قابل جست‌وجو برای مستندسازی
            کتاب‌شناختی و اجرایی متون نمایشی تألیفی و ترجمه‌شده به زبان فارسی است. هدف این پایگاه
            فراهم آوردن مرجعی دقیق، پایدار و بدون شلوغی برای پژوهشگران، دانشجویان، دراماتورژها،
            کارگردانان، کتابداران و علاقه‌مندان ادبیات نمایشی است.
          </p>
        </header>
      </div>

      <section className="space-y-5">
        <h2 className="text-lg font-bold text-ink">ساختار فهرست و سه فاز آرشیو</h2>
        <div className="space-y-3 text-sm text-ink-muted leading-7">
          <p>
            در این پایگاه هر نمایشنامه به‌عنوان یک <strong className="font-semibold text-ink">اثر</strong>{' '}
            نمایه‌گذاری می‌شود و چاپ‌ها، ترجمه‌های گوناگون یا نسخه‌های اجراشدهٔ آن در قالب{' '}
            <strong className="font-semibold text-ink">نسخه‌های فارسی</strong> به یکدیگر پیوند
            می‌خورند. در کنار مشخصات کتاب‌شناختی، داده‌های کاربردی صحنه‌ای مانند تعداد و تفکیک
            بازیگران، تک‌گویی، مدت زمان اجرا، ردهٔ سنی و برچسب‌های موضوعی استاندارد ثبت می‌شود تا
            یافتن متن برای مطالعه، پژوهش یا تولید صحنه‌ای ساده‌تر شود.
          </p>
        </div>

        <ol className="space-y-2.5">
          {ARCHIVE_PHASES.map((phase) => (
            <li
              key={phase.code}
              className="p-4 rounded-xl border border-border bg-surface space-y-1"
            >
              <div className="flex items-baseline gap-2 text-sm">
                <span className="font-bold text-accent shrink-0">{phase.code}</span>
                <span aria-hidden="true" className="text-border-strong">·</span>
                <h3 className="font-bold text-ink">{phase.title}</h3>
              </div>
              <p className="text-xs sm:text-sm text-ink-muted leading-7">{phase.detail}</p>
            </li>
          ))}
        </ol>

        <p className="text-sm text-ink-muted leading-7">
          افزون بر کاتالوگ عمومی، پایگاه شامل{' '}
          <strong className="font-semibold text-ink">صفحات یکپارچهٔ پدیدآورندگان و ناشران</strong>،{' '}
          <strong className="font-semibold text-ink">فهرست‌های موضوعی برگزیده</strong> و{' '}
          <strong className="font-semibold text-ink">آمار کلان کاتالوگ</strong> است. اعضای پایگاه
          همچنین می‌توانند در <strong className="font-semibold text-ink">کتابخانهٔ شخصی</strong> خود
          وضعیت مطالعهٔ نمایشنامه‌ها و کتاب‌ها را با تاریخ شمسی و برچسب‌های دلخواه ثبت کنند، آمار
          مطالعهٔ سالانه ببینند و در صورت تمایل نسخه‌های چاپی خود را با حفظ حریم خصوصی به دیگر اعضا
          امانت دهند.
        </p>
      </section>

      <section id="sources" className="pt-8 border-t border-border space-y-6">
        <div className="space-y-2">
          <h2 className="text-lg font-bold text-ink">منابع و مراجع مورد استفاده</h2>
          <p className="text-sm text-ink-muted leading-7">
            داده‌های کتاب‌شناختی و اجرایی این پایگاه از ترکیب مراجع رسمی کتاب‌شناسی ایران، منابع
            آزاد و تخصصی بین‌المللی تئاتر و مشارکت مستقیم جامعهٔ نمایشی گردآوری و هم‌سنجی می‌شود:
          </p>
        </div>

        <div className="space-y-6">
          {REFERENCE_SOURCE_GROUPS.map((group) => (
            <div key={group.title} className="space-y-2.5">
              <h3 className="text-sm font-bold text-ink">{group.title}</h3>
              <ul className="divide-y divide-border/70 rounded-xl border border-border bg-surface overflow-hidden">
                {group.items.map((source) => (
                  <li key={source.name} className="p-4 space-y-1.5">
                    <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                      <div className="text-sm font-semibold text-ink">
                        <span>{source.name}</span>
                        {source.latinName && (
                          <>
                            <span aria-hidden="true" className="mx-1.5 text-border-strong">·</span>
                            <bdi className="text-xs font-normal text-ink-muted">
                              {source.latinName}
                            </bdi>
                          </>
                        )}
                      </div>
                      {source.url && source.domainLabel && (
                        <a
                          href={source.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 min-h-[44px] sm:min-h-0 text-xs font-medium text-accent hover:underline shrink-0"
                        >
                          <bdi dir="ltr">{source.domainLabel}</bdi>
                          <ExternalLink
                            className="w-3 h-3 shrink-0"
                            strokeWidth={1.75}
                            aria-hidden="true"
                          />
                        </a>
                      )}
                    </div>
                    <p className="text-xs sm:text-sm text-ink-muted leading-6">
                      {source.description}
                    </p>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <p className="text-xs sm:text-sm text-ink-muted leading-7">
          <strong className="font-semibold text-ink">مالکیت معنوی و پیوند به منبع اصلی:</strong>{' '}
          این پایگاه صرفاً فراداده‌های کتاب‌شناختی، اجرایی و شناسنامه‌ای آثار را نمایه‌سازی می‌کند و
          متن کامل نمایشنامه‌های دارای حق نشر را منتشر نمی‌کند (به‌جز نمونهٔ محدودی که خود
          نمایشنامه‌نویس در فاز ۳ داوطلبانه بارگذاری می‌کند). پیوندهای خارجی هر رکورد کاربر را
          مستقیماً به صفحهٔ مرجع اصلی هدایت می‌کند.
        </p>
      </section>

      <section className="pt-8 border-t border-border space-y-4">
        <h2 className="text-lg font-bold text-ink">شیوهٔ استناد کتاب‌شناختی</h2>
        <p className="text-sm text-ink-muted leading-7">
          در صورت استفاده از اطلاعات این پایگاه در پژوهش‌ها، پایان‌نامه‌ها یا بروشورهای اجرایی،
          می‌توانید از الگوی زیر بهره ببرید:
        </p>
        <div className="p-4 rounded-xl border border-border bg-surface space-y-3">
          <p className="text-sm text-ink leading-7">{CITATION_TEMPLATE}</p>
          <button
            type="button"
            onClick={handleCopyCitation}
            className="inline-flex items-center gap-1.5 min-h-[44px] sm:min-h-[36px] px-3.5 sm:px-3 py-1.5 rounded-lg border border-border-strong bg-surface dark:bg-elevated hover:border-accent hover:text-accent text-xs font-semibold text-ink transition-colors cursor-pointer"
          >
            {copied ? (
              <Check className="w-3.5 h-3.5 text-success" strokeWidth={2} aria-hidden="true" />
            ) : (
              <Copy className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
            )}
            <span>{copied ? 'کپی شد' : 'کپی الگوی استناد'}</span>
          </button>
        </div>
      </section>

      <section className="pt-8 border-t border-border space-y-4">
        <h2 className="text-lg font-bold text-ink">دسترسی آزاد و متن‌باز بودن پروژه</h2>
        <div className="space-y-3 text-sm text-ink-muted leading-7">
          <p>
            پژوهشگران و دانشجویان می‌توانند نتایج هر جست‌وجوی فیلترشده در کاتالوگ را مستقیماً در
            قالب‌های استاندارد <bdi dir="ltr">CSV</bdi> و <bdi dir="ltr">JSON</bdi> برای تحلیل
            داده‌ای و آرشیو پژوهشی دریافت کنند.
          </p>
          <p>
            کد منبع این سامانه تحت مجوز آزاد <bdi dir="ltr">MIT</bdi> در{' '}
            <a
              href="https://github.com/Keyvansar/farsi-plays-db"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 font-semibold text-accent hover:underline"
            >
              <span>مخزن گیت‌هاب پروژه</span>
              <ExternalLink className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
            </a>{' '}
            در دسترس عموم است تا توسعه، بررسی فنی و ماندگاری آن با همراهی جامعهٔ تئاتر و فناوری
            تداوم یابد.
          </p>
        </div>
      </section>

      <section id="privacy" className="pt-8 border-t border-border space-y-4">
        <h2 className="text-lg font-bold text-ink">حریم خصوصی، امنیت داده‌ها و مدل اعتماد</h2>
        <div className="space-y-3 text-sm text-ink-muted leading-7">
          <p>
            <strong className="font-semibold text-ink">کتابخانهٔ شخصی و امانت کتاب:</strong>{' '}
            قفسه‌ها، یادداشت‌های مطالعه و یادداشت‌های خصوصی امانت‌گیرندگان به‌طور پیش‌فرض کاملاً
            خصوصی هستند. فعال‌سازی نمایهٔ عمومی خواننده یا اعلام آمادگی برای امانت نسخهٔ چاپی کاملاً
            اختیاری است و هر زمان قابل تغییر خواهد بود.
          </p>
          <p>
            <strong className="font-semibold text-ink">ارتباط امن بدون افشای ایمیل:</strong>{' '}
            درخواست‌های مطالعهٔ متن، مجوز اجرا (فاز ۳) و امانت کتاب از مسیر پیام‌رسان داخلی پایگاه
            ارسال می‌شوند و نشانی ایمیل یا شمارهٔ تماس اعضا هرگز به‌صورت عمومی نمایش داده نمی‌شود.
          </p>
          <p>
            <strong className="font-semibold text-ink">نمونه‌های PDF خصوصی:</strong>{' '}
            فایل‌های نمونهٔ متن بارگذاری‌شده در فاز ۳ پیش از ذخیره از نظر قالب و سقف حجم بررسی
            می‌شوند، در فضای ذخیره‌سازی خصوصی نگهداری می‌گردند و تنها از طریق پیوندهای موقت و
            امضاشده در دسترس قرار می‌گیرند.
          </p>
          <p>
            <strong className="font-semibold text-ink">سازوکار مشارکت و نظارت:</strong>{' '}
            ثبت‌نام برای نقش «مشارکت‌کننده» با تأیید ایمیل آزاد است. ثبت یا ویرایش آثار چاپی (فاز ۱)
            پس از بازبینی ویراستاران منتشر می‌شود و آثار فاز ۲ و ۳ با برچسب روشن «تأییدنشده» ثبت
            شده و در صورت دریافت ۳ گزارش مجزا به‌طور خودکار تا زمان بررسی پنهان می‌گردند.
          </p>
        </div>
      </section>

      <section className="pt-8 border-t border-border space-y-4">
        <h2 className="text-lg font-bold text-ink">شفافیت در استفاده از هوش مصنوعی</h2>
        <div className="space-y-3 text-sm text-ink-muted leading-7">
          <p>
            با پایبندی به اصول شفافیت و اخلاق پژوهشی، لازم است توضیح داده شود که در طراحی فنی،
            توسعهٔ نرم‌افزاری، بهبود رابط کاربری، بازنویسی کدها، آزمون‌پذیری و نیز به‌عنوان دستیار
            کمکی در گردآوری و یکسان‌سازی فراداده‌های کتاب‌شناختی از مراجع یادشده در این وبگاه، از
            ابزارهای هوش مصنوعی استفاده شده است.
          </p>
          <p>
            <strong className="font-semibold text-ink">مرز میان ابزار فنی و اعتبار علمی:</strong>{' '}
            هوش مصنوعی به‌هیچ‌وجه مرجع مستقل تعیین صحت داده‌های کتاب‌شناختی محسوب نمی‌شود. تصمیم‌گیری
            دربارهٔ ساختار نمایه‌سازی، سیاست‌های آرشیو، راستی‌آزمایی نمونه‌ای و بازبینی نهایی رکوردها
            و اصلاحات ارسالی کاربران بر عهدهٔ انسان است و تمامی پیشنهادهای مشارکتی پیش از انتشار نهایی
            توسط ویراستاران پایگاه بررسی می‌شوند.
          </p>
          <p>
            <strong className="font-semibold text-ink">مسئولیت راستی‌آزمایی و استناد:</strong>{' '}
            از آنجا که در هر فرایند دیجیتال یا مبتنی بر ابزارهای کمکی احتمال بروز خطا، سهو تایپی یا
            ناهم‌خوانی در داده‌ها وجود دارد، توصیه می‌شود پژوهشگران در استنادهای رسمی و دانشگاهی،
            اطلاعات حساس (مانند سال چاپ اول، نام مترجم یا مشخصات ناشر) را با نسخهٔ چاپی یا منبع اصلی
            تطبیق دهند. همچنین این پایگاه داده‌های کاربران را برای تولید محتوای خودکار بدون نظارت به
            کار نمی‌برد.
          </p>
          <p>
            در صورتی که در هر رکورد یا بخشی از سایت خطا یا نادرستی مشاهده کردید، از طریق بخش تکمیل
            یا اصلاح اطلاعات در همان صفحه گزارش دهید تا پس از راستی‌آزمایی اصلاح شود.
          </p>
        </div>
      </section>

      <section className="pt-8 border-t border-border space-y-4">
        <h2 className="text-lg font-bold text-ink">مشارکت در تکمیل آرشیو</h2>
        <p className="text-sm text-ink-muted leading-7">
          پویایی و دقت این فهرست به همراهی جامعهٔ تئاتر و پژوهشگران وابسته است. اگر نمایشنامه‌ای در
          بانک ثبت نشده، ترجمه یا چاپ تازه‌ای منتشر شده، اثری روی صحنه رفته یا مشخصات رکوردی نیاز
          به اصلاح و تکمیل دارد، می‌توانید مستقیم از طریق فرم ثبت اثر یا دکمهٔ «پیشنهاد» در کارت هر
          نمایشنامه مشارکت کنید. تمامی پیشنهادهای چاپی و ویرایشی پیش از انتشار نهایی توسط ویراستاران
          پایگاه بازبینی می‌شوند.
        </p>

        <div className="pt-2 flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2.5 sm:gap-3">
          <Link
            to="/submit"
            className="inline-flex items-center justify-center gap-2 min-h-[44px] sm:min-h-[42px] px-5 py-2.5 rounded-xl bg-accent hover:bg-accent-hover text-accent-fg text-sm font-semibold transition-colors whitespace-nowrap"
          >
            <PlusCircle className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
            <span>ثبت نمایشنامهٔ جدید</span>
          </Link>

          <Link
            to="/guide"
            className="inline-flex items-center justify-center gap-2 min-h-[44px] sm:min-h-[42px] px-5 py-2.5 rounded-xl border border-border-strong bg-surface dark:bg-elevated hover:border-accent hover:text-accent text-ink text-sm font-semibold transition-colors whitespace-nowrap"
          >
            <Compass className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
            <span>راهنمای تعاملی استفاده</span>
          </Link>

          <Link
            to="/works"
            className="inline-flex items-center justify-center gap-2 min-h-[44px] sm:min-h-[42px] px-5 py-2.5 rounded-xl border border-border-strong bg-surface dark:bg-elevated hover:border-accent hover:text-accent text-ink text-sm font-semibold transition-colors whitespace-nowrap"
          >
            <BookOpen className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
            <span>مرور فهرست آثار</span>
          </Link>
        </div>
      </section>
    </main>
  );
}
