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
    director_fa: z.string().trim().min(2, 'نام کارگردان الزامی است'),
    cast_fa: z.string().max(1500, 'فهرست بازیگران بیش از حد طولانی است').optional().default(''),
    crew: z.array(productionCrewMemberSchema).max(50, 'حداکثر ۵۰ عضو عوامل مجاز است').optional().default([]),
    venue: z.string().optional().default(''),
    city: z.string().optional().default(''),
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
    theater_group: z.string().optional().default(''),
    festival: z.string().optional().default(''),
    source_url: z
      .string()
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
    synopsis: z.string().optional().default(''),
    tags: z.array(z.string()).default([]),
    productions: z.array(productionItemSchema).min(1, 'ثبت دست‌کم نخستین اجرا الزامی است').max(25),
    submitter_name: z.string().optional().default(''),
    submitter_email: z.string().email('ایمیل نامعتبر است').or(z.literal('')).optional().default(''),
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
