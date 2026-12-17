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
    title_fa: z.string().trim().min(2, 'عنوان نمایشنامه باید حداقل ۲ حرف باشد'),
    playwright_fa: z.string().trim().min(2, 'نام نمایشنامه‌نویس الزامی است'),
    playwright_latin: z.string().optional().default(''),
    source_language: z.string().default('fa'),
    translator_fa: z.string().optional().default(''),
    translator_latin: z.string().optional().default(''),
    original_title: z.string().optional().default(''),
    title_en: z.string().optional().default(''),
    alternative_titles: z.string().optional().default(''),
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
    cast_age_groups: z.array(z.string()).default([]),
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
    tags: z.array(z.string()).default([]),
    submitter_name: z.string().optional().default(''),
    submitter_email: z
      .string()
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
