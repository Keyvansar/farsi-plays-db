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

// ===== ZOD SCHEMA =====
export const editionSchema = z.object({
  title_fa: z.string().trim().min(2, 'عنوان باید حداقل ۲ حرف باشد'),
  playwright_fa: z.string().trim().min(2, 'نام نویسنده الزامی است'),
  playwright_latin: z.string().optional().default(''),
  source_language: z.string().default('fa'),
  translated_from_language: z.string().optional().default(''),
  translator_fa: z.string().optional().default(''),
  translator_latin: z.string().optional().default(''),
  publication_status: z.string().default('published'),
  publisher: z.string().optional().default(''),
  is_in_collection: z.boolean().default(false),
  collection_title: z.string().optional().default(''),
  original_title: z.string().optional().default(''),
  title_en: z.string().optional().default(''),
  alternative_titles: z.string().optional().default(''),
  publication_year_solar: optionalIntString({ min: 1000, max: 1600, message: 'سال شمسی نامعتبر است' }),
  publication_year_gregorian: optionalIntString({ min: 1400, max: 2200, message: 'سال میلادی نامعتبر است' }),
  original_year: optionalIntString({
    min: -1000,
    max: 2200,
    allowNegative: true,
    disallowZero: true,
    message: 'تاریخ نگارش نامعتبر است',
  }),
  original_year_calendar: z.enum(['solar', 'gregorian', 'bce']).optional().default('gregorian'),
  isbn: z.string().optional().default(''),
  page_count: optionalIntString({ min: 1, max: 20000, message: 'تعداد صفحات باید عدد مثبت باشد' }),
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
  synopsis: z.string().optional().default(''),
  tags: z.array(z.string()).default([]),
  external_references: z.array(z.object({
    url: z
      .string()
      .refine(
        (u) => {
          const trimmed = u.trim();
          if (trimmed === '') return true;
          if (!/^https?:\/\//i.test(trimmed)) return false;
          try {
            new URL(trimmed);
            return true;
          } catch {
            return false;
          }
        },
        { message: 'لینک نامعتبر است (فقط http یا https مجاز است)' }
      ),
    ref_type: z.string().default('other'),
    title: z.string().max(120, 'عنوان لینک بیش از حد طولانی است').optional().default(''),
  })).default([]),
  submitter_name: z.string().optional().default(''),
  submitter_email: z.string().email('ایمیل نامعتبر است').or(z.literal('')).optional().default(''),
}).refine(
  (data) => {
    if (data.source_language !== 'fa') {
      return data.translator_fa && data.translator_fa.trim().length >= 2;
    }
    return true;
  },
  { message: 'نام مترجم برای آثار ترجمه‌شده الزامی است', path: ['translator_fa'] }
);

// ===== INFERRED TYPES =====

/** The fully parsed, validated form data (all optional fields filled with defaults). */
export type EditionFormData = z.infer<typeof editionSchema>;

/** The raw input before validation (optional fields can be undefined). */
export type EditionFormInput = z.input<typeof editionSchema>;
