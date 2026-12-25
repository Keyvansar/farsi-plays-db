import { z } from 'zod';
import { parseFlexibleDigits } from '../utils/bilingual';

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

export const productionCrewMemberSchema = z.object({
  role: z.string().trim().max(80, 'عنوان سمت بیش از حد طولانی است').optional().default(''),
  name: z.string().trim().max(120, 'نام عضو عوامل بیش از حد طولانی است').optional().default(''),
});

export const productionItemSchema = z
  .object({
    director_fa: z
      .string()
      .trim()
      .min(2, 'نام کارگردان الزامی است')
      .max(300, 'نام کارگردان بیش از حد طولانی است'),
    cast_fa: z.string().max(1500, 'فهرست بازیگران بیش از حد طولانی است').optional().default(''),
    crew: z.array(productionCrewMemberSchema).max(50, 'حداکثر ۵۰ عضو عوامل مجاز است').optional().default([]),
    venue: z.string().max(200, 'نام سالن بیش از حد طولانی است').optional().default(''),
    city: z.string().max(120, 'نام شهر بیش از حد طولانی است').optional().default(''),
    year_solar: optionalIntString({
      min: 1200,
      max: 1500,
      message: 'سال اجرای شمسی نامعتبر است (مثلاً ۱۴۰۳)',
    }),
    year_gregorian: optionalIntString({
      min: 1800,
      max: 2150,
      message: 'سال اجرای میلادی نامعتبر است',
    }),
    theater_group: z.string().max(200, 'نام گروه تئاتر بیش از حد طولانی است').optional().default(''),
    festival: z.string().max(200, 'نام جشنواره بیش از حد طولانی است').optional().default(''),
    source_url: z
      .string()
      .max(2000, 'لینک منبع بیش از حد طولانی است')
      .optional()
      .default('')
      .refine(
        (u) => {
          const trimmed = (u || '').trim();
          if (trimmed === '') return true;
          if (!/^https?:\/\//i.test(trimmed)) return false;
          try {
            new URL(trimmed);
            return true;
          } catch {
            return false;
          }
        },
        { message: 'لینک منبع نامعتبر است (فقط http یا https مجاز است)' }
      ),
    notes: z.string().max(1000, 'یادداشت بیش از حد طولانی است').optional().default(''),
    is_premiere: z.boolean().optional().default(false),
  })
  .refine(
    (item) =>
      Boolean(
        (item.venue && item.venue.trim() !== '') ||
          (item.city && item.city.trim() !== '') ||
          (item.year_solar && item.year_solar.trim() !== '')
      ),
    {
      message: 'دست‌کم یکی از فیلدهای سالن، شهر یا سال اجرا باید تکمیل شود',
      path: ['city'],
    }
  );

export const stagedPlaySchema = z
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
    synopsis: z.string().max(5000, 'خلاصه داستان نمی‌تواند بیش از ۵۰۰۰ کاراکتر باشد').optional().default(''),
    tags: z
      .array(z.string().max(80, 'برچسب بیش از حد طولانی است'))
      .max(30, 'حداکثر ۳۰ برچسب مجاز است')
      .default([]),
    productions: z.array(productionItemSchema).min(1, 'ثبت دست‌کم نخستین اجرا الزامی است').max(25),
    submitter_name: z.string().max(150, 'نام ثبت‌کننده بیش از حد طولانی است').optional().default(''),
    submitter_email: z
      .string()
      .max(254, 'ایمیل بیش از حد طولانی است')
      .email('ایمیل نامعتبر است')
      .or(z.literal(''))
      .optional()
      .default(''),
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

export type ProductionCrewMemberFormData = z.infer<typeof productionCrewMemberSchema>;
export type ProductionItemFormData = z.infer<typeof productionItemSchema>;
export type StagedPlayFormData = z.infer<typeof stagedPlaySchema>;
export type StagedPlayFormInput = z.input<typeof stagedPlaySchema>;
