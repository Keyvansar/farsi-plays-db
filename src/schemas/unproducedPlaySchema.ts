import { z } from 'zod';
import { parseFlexibleDigits } from '../utils/bilingual';

export const MIN_UNPRODUCED_SYNOPSIS_LENGTH = 40;
export const MAX_UNPRODUCED_SYNOPSIS_LENGTH = 5000;

const optionalIntString = ({
  min = 0,
  max = 999999,
  allowNegative = false,
  disallowZero = false,
  message,
}: {
  min?: number;
  max?: number;
  allowNegative?: boolean;
  disallowZero?: boolean;
  message: string;
}) =>
  z
    .string()
    .optional()
    .default('')
    .refine(
      (val) => {
        if (!val || val.trim() === '') return true;
        const normalized = parseFlexibleDigits(val.trim());
        const pattern = allowNegative ? /^-?\d+$/ : /^\d+$/;
        if (!pattern.test(normalized)) return false;
        const num = parseInt(normalized, 10);
        if (disallowZero && num === 0) return false;
        return num >= min && num <= max;
      },
      { message }
    );

export const unproducedPlaySchema = z
  .object({
    title_fa: z
      .string()
      .trim()
      .min(2, 'عنوان نمایشنامه باید حداقل ۲ حرف باشد')
      .max(300, 'عنوان نمایشنامه نمی‌تواند بیش از ۳۰۰ کاراکتر باشد'),
    playwright_fa: z
      .string()
      .trim()
      .min(2, 'نام نمایشنامه‌نویس الزامی است')
      .max(500, 'نام نمایشنامه‌نویس نمی‌تواند بیش از ۵۰۰ کاراکتر باشد'),
    playwright_latin: z.string().max(500, 'نام لاتین نویسنده بیش از حد طولانی است').optional().default(''),
    source_language: z.string().default('fa'),
    translator_fa: z.string().max(500, 'نام مترجم نمی‌تواند بیش از ۵۰۰ کاراکتر باشد').optional().default(''),
    translator_latin: z.string().max(500, 'نام لاتین مترجم بیش از حد طولانی است').optional().default(''),
    original_title: z.string().max(300, 'عنوان اصلی بیش از حد طولانی است').optional().default(''),
    title_en: z.string().max(300, 'عنوان انگلیسی بیش از حد طولانی است').optional().default(''),
    alternative_titles: z.string().max(500, 'عناوین جایگزین بیش از حد طولانی است').optional().default(''),
    original_year: optionalIntString({
      min: -1000,
      max: 2200,
      allowNegative: true,
      disallowZero: true,
      message: 'سال نگارش نامعتبر است',
    }),
    original_year_calendar: z.enum(['solar', 'gregorian', 'bce']).optional().default('solar'),
    cast_men: optionalIntString({ min: 0, max: 500, message: 'تعداد بازیگر مرد نامعتبر است' }),
    cast_women: optionalIntString({ min: 0, max: 500, message: 'تعداد بازیگر زن نامعتبر است' }),
    cast_nonspecific: optionalIntString({ min: 0, max: 500, message: 'تعداد بازیگر نامشخص نامعتبر است' }),
    cast_total: optionalIntString({ min: 0, max: 1000, message: 'مجموع بازیگران نامعتبر است' }),
    cast_unknown: z.boolean().default(false),
    duration_minutes: optionalIntString({
      min: 1,
      max: 1440,
      message: 'زمان اجرا باید عدد مثبت (به دقیقه) باشد',
    }),
    cast_age_groups: z.array(z.string().max(40)).max(10).default([]),
    synopsis: z
      .string()
      .trim()
      .min(
        MIN_UNPRODUCED_SYNOPSIS_LENGTH,
        `ثبت خلاصهٔ روشن داستان (دست‌کم ۴۰ کاراکتر) برای نمایشنامه‌های اجرانشده الزامی است`
      )
      .max(MAX_UNPRODUCED_SYNOPSIS_LENGTH, 'خلاصه داستان نمی‌تواند بیش از ۵۰۰۰ کاراکتر باشد'),
    script_sample_page_count: optionalIntString({
      min: 1,
      max: 50,
      message: 'تعداد صفحات نمونهٔ متن باید بین ۱ تا ۵۰ صفحه باشد',
    }),
    script_sample_note: z
      .string()
      .max(300, 'توضیح نمونهٔ متن نباید بیش از ۳۰۰ کاراکتر باشد')
      .optional()
      .default(''),
    allow_contact_requests: z.boolean().default(true),
    tags: z
      .array(z.string().max(80, 'برچسب بیش از حد طولانی است'))
      .max(30, 'حداکثر ۳۰ برچسب مجاز است')
      .default([]),
    submitter_name: z.string().max(150, 'نام ثبت‌کننده بیش از حد طولانی است').optional().default(''),
    submitter_email: z
      .string()
      .max(254, 'ایمیل بیش از حد طولانی است')
      .optional()
      .default('')
      .refine((val) => !val || val.trim() === '' || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val.trim()), {
        message: 'فرمت ایمیل معتبر نیست',
      }),
  })
  .refine(
    (data) => {
      if (data.source_language !== 'fa') {
        return Boolean(data.translator_fa && data.translator_fa.trim().length >= 2);
      }
      return true;
    },
    { message: 'نام مترجم برای آثار ترجمه‌شده الزامی است', path: ['translator_fa'] }
  );

export type UnproducedPlayFormData = z.infer<typeof unproducedPlaySchema>;
export type UnproducedPlayFormInput = z.input<typeof unproducedPlaySchema>;
