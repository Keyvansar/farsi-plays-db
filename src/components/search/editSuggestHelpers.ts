import {
  formatPersianNumber,
  formatPersianYear,
  formatWrittenYear,
  parseFlexibleDigits,
} from '../../utils/bilingual';
import {
  getCastAgeGroupLabel,
  getPublicationStatusLabel,
  getSourceLanguageLabel,
} from '../../constants/editionConstants';
import type { Edition } from '../../types';

export const REF_TYPE_OPTIONS = [
  { value: 'ebook', label: 'کتاب الکترونیک' },
  { value: 'article', label: 'مقاله' },
  { value: 'review', label: 'نقد و بررسی' },
  { value: 'video', label: 'ویدیو' },
  { value: 'other', label: 'سایر' },
] as const;

export const INT_SUGGEST_FIELDS = new Set([
  'publication_year_solar',
  'publication_year_gregorian',
  'original_year',
  'page_count',
  'cast_men',
  'cast_women',
  'cast_nonspecific',
  'cast_total',
  'duration_minutes',
]);

export const SUGGESTABLE_FIELD_GROUPS = [
  {
    label: 'شناسنامهٔ اثر',
    fields: [
      { key: 'title_fa', label: 'عنوان' },
      { key: 'playwright_fa', label: 'نویسنده' },
      { key: 'playwright_latin', label: 'نام لاتین نویسنده' },
      { key: 'source_language', label: 'زبان اصلی' },
      { key: 'original_title', label: 'عنوان به زبان اصلی' },
      { key: 'title_en', label: 'نام انگلیسی / شناخته‌شده' },
      { key: 'alternative_titles', label: 'نام‌های دیگر' },
      { key: 'original_year', label: 'سال نگارش' },
    ],
  },
  {
    label: 'نشر و ترجمه',
    fields: [
      { key: 'publication_status', label: 'وضعیت انتشار' },
      { key: 'publisher', label: 'ناشر' },
      { key: 'collection_title', label: 'عنوان مجموعه' },
      { key: 'translator_fa', label: 'مترجم' },
      { key: 'translator_latin', label: 'نام لاتین مترجم' },
      { key: 'publication_year_solar', label: 'سال چاپ اول (شمسی)' },
      { key: 'publication_year_gregorian', label: 'سال چاپ اول (میلادی)' },
      { key: 'page_count', label: 'تعداد صفحات' },
      { key: 'isbn', label: 'شابک' },
    ],
  },
  {
    label: 'بازیگران و اجرا',
    fields: [
      { key: 'cast_total', label: 'تعداد بازیگران' },
      { key: 'cast_men', label: 'بازیگر مرد' },
      { key: 'cast_women', label: 'بازیگر زن' },
      { key: 'cast_nonspecific', label: 'بازیگر نامشخص' },
      { key: 'duration_minutes', label: 'مدت زمان اجرا (دقیقه)' },
      { key: 'cast_age_groups', label: 'رده‌های سنی شخصیت‌ها' },
    ],
  },
  {
    label: 'توضیحات و منابع',
    fields: [
      { key: 'synopsis', label: 'خلاصهٔ داستان' },
      { key: 'tags', label: 'برچسب‌ها' },
      { key: 'external_references', label: 'منبع یا لینک خارجی' },
    ],
  },
] as const;

export const SUGGESTABLE_FIELDS = SUGGESTABLE_FIELD_GROUPS.flatMap((g) => [...g.fields]);

export type YearCalendarSelection = 'solar' | 'gregorian' | 'bce';

export interface FieldInputMeta {
  placeholder: string;
  helperText?: string;
  unit?: string;
  inputMode?: 'numeric' | 'text';
  dir?: 'ltr' | 'rtl' | 'auto';
}

export const FIELD_INPUT_META: Record<string, FieldInputMeta> = {
  title_fa: {
    placeholder: 'مثلاً: مرگ یزدگرد',
  },
  playwright_fa: {
    placeholder: 'مثلاً: بهرام بیضایی',
    helperText: 'در صورت چند نویسنده، نام‌ها را با ویرگول فارسی (،) جدا کنید.',
  },
  playwright_latin: {
    placeholder: 'e.g. Bahram Beyzaie, Anton Chekhov',
    helperText: 'برای چند نام، آن‌ها را با کاما (,) جدا کنید.',
    dir: 'ltr',
  },
  original_title: {
    placeholder: 'مثلاً: Waiting for Godot / Вишнёвый сад',
    helperText: 'عنوان نمایشنامه به خط و زبان اصلی اثر.',
    dir: 'auto',
  },
  title_en: {
    placeholder: 'e.g. Waiting for Godot / The Cherry Orchard',
    dir: 'ltr',
  },
  alternative_titles: {
    placeholder: 'مثلاً: ادیپوس شهریار، اودیپ شهریار',
    helperText: 'نام‌های جایگزین یا ضبط‌های مختلف را با ویرگول فارسی (،) جدا کنید.',
  },
  publisher: {
    placeholder: 'مثلاً: انتشارات روشنگران، نشر نی',
  },
  collection_title: {
    placeholder: 'مثلاً: مجموعهٔ نمایشنامه‌های کوتاه',
  },
  translator_fa: {
    placeholder: 'مثلاً: احمد شاملو',
    helperText: 'در صورت چند مترجم، نام‌ها را با ویرگول فارسی (،) جدا کنید.',
  },
  translator_latin: {
    placeholder: 'e.g. Ahmad Shamlou',
    helperText: 'برای چند نام، آن‌ها را با کاما (,) جدا کنید.',
    dir: 'ltr',
  },
  publication_year_solar: {
    placeholder: 'مثلاً ۱۳۸۴',
    helperText: 'سال خورشیدی چهاررقمی (مثلاً ۱۳۴۰ تا ۱۴۰۵).',
    inputMode: 'numeric',
  },
  publication_year_gregorian: {
    placeholder: 'مثلاً ۱۹۹۸',
    helperText: 'سال میلادی چهاررقمی (مثلاً ۱۹۵۲).',
    inputMode: 'numeric',
  },
  page_count: {
    placeholder: 'مثلاً ۹۶',
    unit: 'صفحه',
    inputMode: 'numeric',
  },
  isbn: {
    placeholder: '978-964-362-000-0',
    helperText: 'شابک ۱۰ یا ۱۳ رقمی (با یا بدون خط تیره).',
    dir: 'ltr',
  },
  cast_men: {
    placeholder: 'مثلاً ۲',
    unit: 'نفر',
    inputMode: 'numeric',
  },
  cast_women: {
    placeholder: 'مثلاً ۲',
    unit: 'نفر',
    inputMode: 'numeric',
  },
  cast_nonspecific: {
    placeholder: 'مثلاً ۱',
    unit: 'نفر',
    inputMode: 'numeric',
  },
  duration_minutes: {
    placeholder: 'مثلاً ۷۵',
    helperText: 'زمان تقریبی اجرا به دقیقه (برای نمونه ۴۵، ۷۵ یا ۱۲۰).',
    unit: 'دقیقه',
    inputMode: 'numeric',
  },
  synopsis: {
    placeholder: 'خلاصهٔ کوتاهی از داستان، فضا و موقعیت اصلی نمایشنامه بنویسید (در صورت امکان بدون لو دادن پایان)…',
  },
};

export interface CastBreakdownDraft {
  men: string;
  women: string;
  nonspecific: string;
  total: string;
  totalManuallyEdited: boolean;
}

export interface CastBreakdownPayload {
  cast_men: number | null;
  cast_women: number | null;
  cast_nonspecific: number | null;
  cast_total: number;
}

export interface CastBreakdownResolution {
  valid: boolean;
  payload?: CastBreakdownPayload;
  error?: string;
  warning?: string;
  hasAnyInput: boolean;
}

export interface CastSummaryInput {
  cast_total?: number | null;
  cast_men?: number | null;
  cast_women?: number | null;
  cast_nonspecific?: number | null;
}

function parseOptionalCastInt(raw: string): { present: boolean; value: number | null; valid: boolean } {
  const normalized = parseFlexibleDigits(raw).trim();
  if (!normalized) return { present: false, value: null, valid: true };
  if (!/^\d+$/.test(normalized)) return { present: true, value: null, valid: false };
  const parsed = Number.parseInt(normalized, 10);
  if (Number.isNaN(parsed) || parsed < 0 || parsed > 500) {
    return { present: true, value: null, valid: false };
  }
  return { present: true, value: parsed, valid: true };
}

export function initCastBreakdownDraft(edition: Edition | null | undefined): CastBreakdownDraft {
  const men = edition?.cast_men != null ? String(edition.cast_men) : '';
  const women = edition?.cast_women != null ? String(edition.cast_women) : '';
  const nonspecific = edition?.cast_nonspecific != null ? String(edition.cast_nonspecific) : '';
  const total = edition?.cast_total != null ? String(edition.cast_total) : '';

  const hasParts = edition?.cast_men != null || edition?.cast_women != null || edition?.cast_nonspecific != null;
  const partsSum = (edition?.cast_men ?? 0) + (edition?.cast_women ?? 0) + (edition?.cast_nonspecific ?? 0);
  const totalManuallyEdited =
    edition?.cast_total != null && (!hasParts || edition.cast_total !== partsSum);

  return { men, women, nonspecific, total, totalManuallyEdited };
}

export function updateCastBreakdownField(
  draft: CastBreakdownDraft,
  part: 'men' | 'women' | 'nonspecific' | 'total',
  value: string
): CastBreakdownDraft {
  if (part === 'total') {
    const trimmed = value.trim();
    if (!trimmed) {
      // User cleared manual total -> resume auto-sum from any entered breakdown parts
      const next: CastBreakdownDraft = { ...draft, total: '', totalManuallyEdited: false };
      return recomputeAutoTotal(next);
    }
    return { ...draft, total: value, totalManuallyEdited: true };
  }

  const next: CastBreakdownDraft = { ...draft, [part]: value };
  if (!next.totalManuallyEdited) {
    return recomputeAutoTotal(next);
  }
  return next;
}

function recomputeAutoTotal(draft: CastBreakdownDraft): CastBreakdownDraft {
  const m = parseOptionalCastInt(draft.men);
  const w = parseOptionalCastInt(draft.women);
  const n = parseOptionalCastInt(draft.nonspecific);

  if (!m.present && !w.present && !n.present) {
    return { ...draft, total: '' };
  }
  if (!m.valid || !w.valid || !n.valid) {
    return draft;
  }
  const sum = (m.value ?? 0) + (w.value ?? 0) + (n.value ?? 0);
  return { ...draft, total: String(sum) };
}

export function resolveCastBreakdown(draft: CastBreakdownDraft): CastBreakdownResolution {
  const m = parseOptionalCastInt(draft.men);
  const w = parseOptionalCastInt(draft.women);
  const n = parseOptionalCastInt(draft.nonspecific);
  const t = parseOptionalCastInt(draft.total);

  const hasAnyInput = m.present || w.present || n.present || t.present;
  if (!hasAnyInput) {
    return {
      valid: false,
      hasAnyInput: false,
      error: 'لطفاً تفکیک جنسیت یا مجموع تعداد بازیگران را وارد کنید.',
    };
  }

  if (!m.valid || !w.valid || !n.valid || !t.valid) {
    return {
      valid: false,
      hasAnyInput: true,
      error: 'تعداد بازیگران باید عدد صحیح غیرمنفی (حداکثر ۵۰۰) باشد.',
    };
  }

  const hasBreakdown = m.present || w.present || n.present;
  const breakdownSum = (m.value ?? 0) + (w.value ?? 0) + (n.value ?? 0);
  const resolvedTotal = t.present ? (t.value as number) : breakdownSum;

  if (resolvedTotal <= 0) {
    return {
      valid: false,
      hasAnyInput: true,
      error: 'مجموع تعداد بازیگران باید دست‌کم ۱ نفر باشد.',
    };
  }

  let warning: string | undefined;
  if (hasBreakdown && t.present && t.value !== breakdownSum) {
    warning = `مجموع واردشده (${formatPersianNumber(t.value as number)}) با جمع تفکیک جنسیت (${formatPersianNumber(breakdownSum)}) برابر نیست. در صورت وجود نقش‌های متغیر، همچنان می‌توانید ثبت کنید.`;
  }

  return {
    valid: true,
    hasAnyInput: true,
    warning,
    payload: {
      cast_men: m.value,
      cast_women: w.value,
      cast_nonspecific: n.value,
      cast_total: resolvedTotal,
    },
  };
}

export function formatCastSummary(cast: CastSummaryInput | null | undefined): string {
  if (!cast) return '';
  const total = cast.cast_total ?? null;
  const men = cast.cast_men ?? null;
  const women = cast.cast_women ?? null;
  const nonspecific = cast.cast_nonspecific ?? null;

  const parts: string[] = [];
  if (men != null) parts.push(`${formatPersianNumber(men)} مرد`);
  if (women != null) parts.push(`${formatPersianNumber(women)} زن`);
  if (nonspecific != null) parts.push(`${formatPersianNumber(nonspecific)} نامشخص`);

  if (total != null && parts.length > 0) {
    return `${formatPersianNumber(total)} نفر (${parts.join('، ')})`;
  }
  if (total != null) {
    return `${formatPersianNumber(total)} نفر`;
  }
  if (parts.length > 0) {
    return parts.join('، ');
  }
  return '';
}

export interface SuggestFieldValidationResult {
  valid: boolean;
  normalizedValue?: string;
  normalizedCalendar?: 'solar' | 'gregorian' | null;
  error?: string;
}

export function validateSuggestFieldValue(
  fieldKey: string,
  rawValue: string,
  yearCalendar: YearCalendarSelection = 'solar'
): SuggestFieldValidationResult {
  const trimmed = rawValue.trim();

  if (fieldKey === 'isbn') {
    const latinized = parseFlexibleDigits(trimmed).trim();
    const compact = latinized.replace(/[-\s]/g, '');
    const isIsbn10 = /^\d{9}[\dXx]$/.test(compact);
    const isIsbn13 = /^\d{13}$/.test(compact);
    if (!isIsbn10 && !isIsbn13) {
      return {
        valid: false,
        error: 'شابک باید ۱۰ یا ۱۳ رقم معتبر باشد (مثلاً 978-964-362-000-0).',
      };
    }
    return { valid: true, normalizedValue: latinized.toUpperCase() };
  }

  if (INT_SUGGEST_FIELDS.has(fieldKey)) {
    const numericText = parseFlexibleDigits(trimmed).trim();
    const pattern = fieldKey === 'original_year' ? /^-?\d+$/ : /^\d+$/;
    const parsed = Number.parseInt(numericText, 10);
    if (!pattern.test(numericText) || Number.isNaN(parsed)) {
      return { valid: false, error: 'لطفاً یک عدد صحیح معتبر وارد کنید.' };
    }

    if (fieldKey === 'original_year') {
      const normalizedYear = yearCalendar === 'bce' ? -Math.abs(parsed) : parsed;
      if (normalizedYear === 0 || normalizedYear < -1000 || normalizedYear > 2200) {
        return { valid: false, error: 'لطفاً یک سال نگارش معتبر وارد کنید.' };
      }
      return {
        valid: true,
        normalizedValue: String(normalizedYear),
        normalizedCalendar:
          normalizedYear < 0 || yearCalendar === 'bce' ? 'gregorian' : yearCalendar,
      };
    }

    if (fieldKey === 'publication_year_solar' && (parsed < 1250 || parsed > 1500)) {
      return {
        valid: false,
        error: 'سال چاپ شمسی باید عددی بین ۱۲۵۰ تا ۱۵۰۰ باشد (مثلاً ۱۳۸۴).',
      };
    }

    if (fieldKey === 'publication_year_gregorian' && (parsed < 1500 || parsed > 2100)) {
      return {
        valid: false,
        error: 'سال چاپ میلادی باید عددی بین ۱۵۰۰ تا ۲۱۰۰ باشد (مثلاً ۱۹۹۸).',
      };
    }

    if (fieldKey === 'page_count' && (parsed < 1 || parsed > 5000)) {
      return {
        valid: false,
        error: 'تعداد صفحات باید عددی بین ۱ تا ۵۰۰۰ باشد.',
      };
    }

    if (fieldKey === 'duration_minutes' && (parsed < 1 || parsed > 1440)) {
      return {
        valid: false,
        error: 'مدت زمان اجرا باید بین ۱ تا ۱۴۴۰ دقیقه باشد (مثلاً ۷۵).',
      };
    }

    if (
      (fieldKey === 'cast_men' ||
        fieldKey === 'cast_women' ||
        fieldKey === 'cast_nonspecific') &&
      (parsed < 0 || parsed > 500)
    ) {
      return {
        valid: false,
        error: 'تعداد بازیگران باید عددی بین ۰ تا ۵۰۰ باشد.',
      };
    }

    return { valid: true, normalizedValue: String(parsed) };
  }

  return { valid: true, normalizedValue: trimmed };
}

export function getDefaultYearCalendar(edition: Edition | null | undefined): YearCalendarSelection {
  if (edition?.original_year != null && Number(edition.original_year) < 0) return 'bce';
  if (edition?.original_year_calendar === 'solar') return 'solar';
  if (edition?.original_year_calendar === 'gregorian') return 'gregorian';
  return edition?.works?.source_language === 'fa' ? 'solar' : 'gregorian';
}

export function getEditionCurrentFieldValue(edition: Edition, fieldKey: string): string {
  const work = edition?.works;
  switch (fieldKey) {
    case 'title_fa':
      return edition.title_fa || '';
    case 'playwright_fa':
      return Array.isArray(work?.playwright_fa) ? work.playwright_fa.join('، ') : '';
    case 'original_title':
      return work?.original_title || '';
    case 'title_en':
      return work?.title_en || '';
    case 'playwright_latin':
      return Array.isArray(work?.playwright_latin) ? work.playwright_latin.join(', ') : '';
    case 'source_language':
      return work?.source_language ? getSourceLanguageLabel(work.source_language) : '';
    case 'translator_fa':
      return Array.isArray(edition.translator_fa) ? edition.translator_fa.join('، ') : '';
    case 'translator_latin':
      return Array.isArray(edition.translator_latin) ? edition.translator_latin.join(', ') : '';
    case 'alternative_titles':
      return Array.isArray(work?.alternative_titles) ? work.alternative_titles.join('، ') : '';
    case 'publication_status':
      return edition.publication_status ? getPublicationStatusLabel(edition.publication_status) : '';
    case 'publisher':
      return edition.publisher || '';
    case 'collection_title':
      return edition.collection_title || '';
    case 'publication_year_solar':
      return edition.publication_year_solar ? formatPersianYear(edition.publication_year_solar) : '';
    case 'publication_year_gregorian':
      return edition.publication_year_gregorian ? formatPersianYear(edition.publication_year_gregorian) : '';
    case 'original_year':
      return edition.original_year != null
        ? formatWrittenYear(edition.original_year, work?.source_language, edition.original_year_calendar)
        : '';
    case 'isbn':
      return edition.isbn || '';
    case 'page_count':
      return edition.page_count ? `${formatPersianNumber(edition.page_count)} صفحه` : '';
    case 'cast_men':
      return edition.cast_men != null ? formatPersianNumber(edition.cast_men) : '';
    case 'cast_women':
      return edition.cast_women != null ? formatPersianNumber(edition.cast_women) : '';
    case 'cast_nonspecific':
      return edition.cast_nonspecific != null ? formatPersianNumber(edition.cast_nonspecific) : '';
    case 'cast_total':
      return formatCastSummary(edition);
    case 'duration_minutes':
      return edition.duration_minutes ? `${formatPersianNumber(edition.duration_minutes)} دقیقه` : '';
    case 'cast_age_groups':
      return Array.isArray(edition.cast_age_groups)
        ? edition.cast_age_groups.map(getCastAgeGroupLabel).join('، ')
        : '';
    case 'tags':
      return Array.isArray(edition.edition_tags)
        ? edition.edition_tags
            .map((et) => et.taxonomy?.label_fa)
            .filter(Boolean)
            .join('، ')
        : '';
    case 'external_references':
      return Array.isArray(edition.external_references)
        ? edition.external_references
            .map((r) => (r.title ? `${r.title} (${r.url})` : r.url))
            .join('، ')
        : '';
    case 'synopsis':
      return edition.synopsis || '';
    default:
      return '';
  }
}
