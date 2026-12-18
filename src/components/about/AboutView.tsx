import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, BookOpen, Check, Copy, PlusCircle } from 'lucide-react';
import { toast } from 'sonner';
import { usePageMeta } from '../../hooks/usePageMeta';

const CITATION_TEMPLATE =
  'نام نویسنده، «عنوان نمایشنامه»، ترجمهٔ نام مترجم (در صورت ترجمه)، ناشر، سال چاپ اول. (بانک اطلاعات نمایشنامه‌های فارسی)';

export default function AboutView() {
  const [copied, setCopied] = useState(false);

  usePageMeta({
    title: 'دربارهٔ پایگاه و راهنمای مشارکت | بانک اطلاعات نمایشنامه‌های فارسی',
    description:
      'آشنایی با مأموریت، ساختار نمایه‌سازی کتاب‌شناختی، شیوهٔ استناد و راه‌های مشارکت در بانک اطلاعات نمایشنامه‌های فارسی.',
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
    <main dir="rtl" className="max-w-2xl mx-auto py-4 sm:py-8 space-y-10">
      <div>
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-muted hover:text-accent transition-colors"
        >
          <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
          <span>بازگشت به صفحهٔ نخست</span>
        </Link>

        <h1 className="mt-4 text-2xl sm:text-3xl font-extrabold text-ink tracking-tight text-balance">
          دربارهٔ بانک اطلاعات نمایشنامه‌های فارسی
        </h1>
        <p className="mt-3 text-sm sm:text-base text-ink-muted leading-8">
          بانک اطلاعات نمایشنامه‌های فارسی یک آرشیو مستقل، آزاد و قابل جستجو برای مستندسازی
          کتاب‌شناختی متون نمایشی تألیفی و ترجمه‌شده به زبان فارسی است. هدف این پایگاه فراهم
          آوردن مرجعی دقیق، پایدار و بدون شلوغی برای پژوهشگران، دانشجویان، دراماتورژها، کارگردانان
          و علاقه‌مندان ادبیات نمایشی است.
        </p>
      </div>

      <section className="pt-8 border-t border-border space-y-4">
        <h2 className="text-lg font-bold text-ink">ساختار فهرست و نمایه‌سازی</h2>
        <div className="space-y-3 text-sm text-ink-muted leading-7">
          <p>
            در این پایگاه هر نمایشنامه به‌عنوان یک <strong className="font-semibold text-ink">اثر</strong>{' '}
            نمایه‌گذاری می‌شود و چاپ‌ها، ترجمه‌های گوناگون یا نسخه‌های اجراشدهٔ آن در قالب{' '}
            <strong className="font-semibold text-ink">نسخه‌های فارسی</strong> به یکدیگر پیوند
            می‌خورند.
          </p>
          <p>
            علاوه بر مشخصات کتاب‌شناختی (ناشر، سال چاپ اول شمسی و میلادی، شابک، تعداد صفحات و
            مجموعه‌نمایشنامه‌ها)، اطلاعات کاربردی صحنه‌ای مانند تعداد و ترکیب بازیگران، مدت زمان
            اجرا، ردهٔ سنی و سابقهٔ اجراها نیز در کنار هر رکورد ثبت می‌شود تا انتخاب متن برای مطالعه
            یا تولید صحنه‌ای ساده‌تر شود.
          </p>
        </div>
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
            className="inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 rounded-lg border border-border bg-subtle/70 hover:border-accent hover:text-accent text-xs font-semibold text-ink transition-colors cursor-pointer"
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
        <h2 className="text-lg font-bold text-ink">شفافیت در استفاده از هوش مصنوعی</h2>
        <div className="space-y-3 text-sm text-ink-muted leading-7">
          <p>
            با پایبندی به اصول شفافیت و اخلاق پژوهشی، لازم است توضیح داده شود که در طراحی فنی،
            توسعهٔ نرم‌افزاری، بهبود رابط کاربری، بازنویسی کدها و آزمون‌پذیری این وبگاه از ابزارهای
            هوش مصنوعی به‌عنوان دستیار فنی استفاده شده است.
          </p>
          <p>
            <strong className="font-semibold text-ink">مرز میان ابزار فنی و اعتبار علمی:</strong>{' '}
            هوش مصنوعی به‌هیچ‌وجه مرجع مستقل تعیین صحت داده‌های کتاب‌شناختی محسوب نمی‌شود. تصمیم‌گیری
            دربارهٔ ساختار نمایه‌سازی، سیاست‌های آرشیو و بازبینی نهایی رکوردها و اصلاحات ارسالی کاربران
            بر عهدهٔ انسان است و تمامی پیشنهادهای مشارکتی پیش از انتشار نهایی توسط ویراستاران
            پایگاه بررسی می‌شوند.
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
          بانک ثبت نشده، ترجمه یا چاپ تازه‌ای منتشر شده یا مشخصات اثری نیاز به اصلاح و تکمیل دارد،
          می‌توانید مستقیم از طریق فرم ثبت اثر یا دکمهٔ «پیشنهاد» در کارت هر نمایشنامه مشارکت کنید.
          تمامی پیشنهادها پیش از انتشار نهایی توسط ویراستاران پایگاه بازبینی می‌شوند.
        </p>

        <div className="pt-2 flex flex-wrap items-center gap-3">
          <Link
            to="/submit"
            className="inline-flex items-center gap-2 min-h-[42px] px-5 py-2.5 rounded-xl bg-accent hover:bg-accent-hover text-accent-fg text-sm font-semibold transition-colors whitespace-nowrap"
          >
            <PlusCircle className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
            <span>ثبت نمایشنامهٔ جدید</span>
          </Link>

          <Link
            to="/works"
            className="inline-flex items-center gap-2 min-h-[42px] px-5 py-2.5 rounded-xl border border-border-strong bg-surface hover:border-accent hover:text-accent text-ink text-sm font-semibold transition-colors whitespace-nowrap"
          >
            <BookOpen className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
            <span>مرور فهرست آثار</span>
          </Link>
        </div>
      </section>
    </main>
  );
}
