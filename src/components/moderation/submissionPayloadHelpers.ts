import { formatPersianNumber, formatWrittenYear } from '../../utils/bilingual';
import {
  getCastAgeGroupLabel,
  getPublicationStatusLabel,
  getSourceLanguageLabel,
} from '../../constants/editionConstants';
import { formatCastSummary } from '../search/editSuggestHelpers';

export const PERSON_DIFF_FIELDS: Array<{ key: string; label: string; dir?: 'ltr' }> = [
  { key: 'latin_name', label: 'نام لاتین', dir: 'ltr' },
  { key: 'nationality', label: 'ملیت' },
  { key: 'birth_year', label: 'سال تولد' },
  { key: 'death_year', label: 'سال درگذشت' },
  { key: 'bio', label: 'زندگی‌نامه' },
  { key: 'awards', label: 'جوایز و افتخارات' },
  { key: 'aliases', label: 'نام‌های جایگزین (Aliases)' },
  { key: 'wikipedia_url', label: 'ویکی‌پدیا', dir: 'ltr' },
  { key: 'website_url', label: 'وب‌سایت', dir: 'ltr' },
  { key: 'social_links', label: 'پیوندهای تکمیلی' },
];

export function asString(val: unknown): string | null {
  if (typeof val === 'string') {
    const trimmed = val.trim();
    return trimmed ? trimmed : null;
  }
  return null;
}

export function asStringArray(val: unknown): string[] {
  if (!Array.isArray(val)) return [];
  return val.map((item) => String(item ?? '').trim()).filter(Boolean);
}

export function asNumber(val: unknown): number | null {
  if (typeof val === 'number' && !Number.isNaN(val)) return val;
  if (typeof val === 'string' && val.trim() !== '') {
    const n = Number(val);
    return Number.isNaN(n) ? null : n;
  }
  return null;
}

export function asRefArray(val: unknown): Array<{ url: string; title?: string }> {
  if (!Array.isArray(val)) return [];
  return val
    .filter((item): item is { url: string; title?: string } => {
      return Boolean(
        item &&
          typeof item === 'object' &&
          typeof (item as { url?: unknown }).url === 'string',
      );
    })
    .map((item) => ({
      url: item.url,
      title: typeof item.title === 'string' ? item.title : undefined,
    }));
}

export function formatPersonDiffValue(val: unknown): string {
  if (val === null || val === undefined || val === '') return '(خالی)';
  if (Array.isArray(val)) {
    if (val.length === 0) return '(خالی)';
    return val
      .map((item) => {
        if (item && typeof item === 'object') {
          const obj = item as { label?: string; url?: string };
          return obj.label ? `${obj.label} (${obj.url || ''})` : String(obj.url || '');
        }
        return String(item);
      })
      .join('، ');
  }
  return String(val);
}

export function formatDiffValue(
  fieldName: string | null | undefined,
  val: unknown,
  extra?: { calendar?: string | null; castBreakdown?: unknown },
): string {
  if (
    fieldName === 'cast_total' &&
    extra?.castBreakdown &&
    typeof extra.castBreakdown === 'object'
  ) {
    const cb = extra.castBreakdown as Record<string, unknown>;
    const summary = formatCastSummary({
      cast_total: asNumber(cb.cast_total) ?? asNumber(val),
      cast_men: asNumber(cb.cast_men),
      cast_women: asNumber(cb.cast_women),
      cast_nonspecific: asNumber(cb.cast_nonspecific),
    });
    if (summary) return summary;
  }

  if (val === null || val === undefined || val === '') return '(خالی)';
  if (Array.isArray(val)) {
    if (val.length === 0) return '(خالی)';
    if (fieldName === 'external_references') {
      return val
        .map((item) => {
          if (item && typeof item === 'object') {
            const ref = item as { title?: string; url?: string };
            return ref.title ? `${ref.title} (${ref.url || ''})` : String(ref.url || '');
          }
          return String(item);
        })
        .filter(Boolean)
        .join(' • ');
    }
    if (fieldName === 'cast_age_groups') {
      return val
        .map((item) => getCastAgeGroupLabel(String(item).trim()))
        .filter(Boolean)
        .join('، ');
    }
    return val.map((v) => String(v)).filter(Boolean).join('، ');
  }
  const str = String(val).trim();
  if (!str) return '(خالی)';
  if (fieldName === 'publication_status') {
    return getPublicationStatusLabel(str);
  }
  if (fieldName === 'source_language' || fieldName === 'translated_from_language') {
    return getSourceLanguageLabel(str);
  }
  if (fieldName === 'original_year' && /^-?\d+$/.test(str)) {
    const cal =
      extra?.calendar === 'solar' || extra?.calendar === 'gregorian' ? extra.calendar : null;
    return formatWrittenYear(Number(str), undefined, cal);
  }
  if (fieldName === 'original_year_calendar') {
    if (str === 'solar') return 'خورشیدی (ه‍.ش)';
    if (str === 'gregorian') return 'میلادی';
  }
  if (fieldName === 'duration_minutes' && /^\d+$/.test(str)) {
    return `${formatPersianNumber(Number(str))} دقیقه`;
  }
  if (fieldName === 'page_count' && /^\d+$/.test(str)) {
    return `${formatPersianNumber(Number(str))} صفحه`;
  }
  if (fieldName === 'cast_total' && /^\d+$/.test(str)) {
    return `${formatPersianNumber(Number(str))} نفر`;
  }
  if (fieldName === 'cast_age_groups') {
    return str
      .split(/[,،]/)
      .map((item) => getCastAgeGroupLabel(item.trim()))
      .filter(Boolean)
      .join('، ');
  }
  return str;
}
