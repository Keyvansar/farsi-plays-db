import { formatPersianNumber, formatPersianYear, formatWrittenYear } from '../../utils/bilingual';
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
      return edition.page_count ? formatPersianNumber(edition.page_count) : '';
    case 'cast_men':
      return edition.cast_men != null ? formatPersianNumber(edition.cast_men) : '';
    case 'cast_women':
      return edition.cast_women != null ? formatPersianNumber(edition.cast_women) : '';
    case 'cast_nonspecific':
      return edition.cast_nonspecific != null ? formatPersianNumber(edition.cast_nonspecific) : '';
    case 'cast_total':
      return edition.cast_total != null ? formatPersianNumber(edition.cast_total) : '';
    case 'duration_minutes':
      return edition.duration_minutes ? formatPersianNumber(edition.duration_minutes) : '';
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
