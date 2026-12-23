import { getPersonProfilePath } from '../../constants/editionConstants';
import {
  getSafeInternalHref,
  type MergeCandidateItem,
  type MergeEntityKind,
  type MergeFieldChoice,
} from './adminActions';

export interface MergeKindMeta {
  key: MergeEntityKind;
  label: string;
  countUnit: string;
  searchHint: string;
}

export interface MergeComparisonRow {
  key: string;
  label: string;
  sourceValue: unknown;
  targetValue: unknown;
  sourceEmpty: boolean;
  targetEmpty: boolean;
  isDifferent: boolean;
  bothEmpty: boolean;
  choice: MergeFieldChoice;
}

export const MERGE_KIND_ITEMS: MergeKindMeta[] = [
  {
    key: 'edition',
    label: 'نمایشنامه‌ها و نسخه‌ها',
    countUnit: 'اجرا',
    searchHint: 'جست‌وجو با عنوان فارسی، عنوان اصلی، نویسنده، ناشر یا شابک…',
  },
  {
    key: 'book',
    label: 'کتاب‌ها',
    countUnit: 'نمایشنامه',
    searchHint: 'جست‌وجو با عنوان کتاب، ناشر یا شابک…',
  },
  {
    key: 'publisher',
    label: 'ناشران',
    countUnit: 'رکورد',
    searchHint: 'جست‌وجو با نام ناشر…',
  },
  {
    key: 'person',
    label: 'پدیدآورندگان',
    countUnit: 'ارجاع',
    searchHint: 'جست‌وجو با نام نویسنده، مترجم یا کارگردان…',
  },
];

export const MERGE_FIELD_DEFINITIONS: Record<
  Exclude<MergeEntityKind, 'person'>,
  Array<{ key: string; label: string }>
> = {
  edition: [
    { key: 'title_fa', label: 'عنوان فارسی' },
    { key: 'original_title', label: 'عنوان اصلی' },
    { key: 'title_en', label: 'عنوان انگلیسی' },
    { key: 'playwright_fa', label: 'نویسنده (فارسی)' },
    { key: 'playwright_latin', label: 'نویسنده (لاتین)' },
    { key: 'source_language', label: 'زبان مبدأ' },
    { key: 'translator_fa', label: 'مترجم' },
    { key: 'publisher', label: 'ناشر' },
    { key: 'publication_status', label: 'وضعیت انتشار' },
    { key: 'publication_year_solar', label: 'سال انتشار (شمسی)' },
    { key: 'publication_year_gregorian', label: 'سال انتشار (میلادی)' },
    { key: 'original_year', label: 'سال نگارش اثر' },
    { key: 'isbn', label: 'شابک' },
    { key: 'page_count', label: 'تعداد صفحات' },
    { key: 'cast_total', label: 'تعداد کل بازیگران' },
    { key: 'cast_men', label: 'بازیگر مرد' },
    { key: 'cast_women', label: 'بازیگر زن' },
    { key: 'cast_nonspecific', label: 'بازیگر نامشخص' },
    { key: 'collection_title', label: 'عنوان مجموعه' },
    { key: 'synopsis', label: 'خلاصه / معرفی' },
  ],
  book: [
    { key: 'title_fa', label: 'عنوان کتاب' },
    { key: 'publisher', label: 'ناشر' },
    { key: 'isbn', label: 'شابک' },
    { key: 'publication_year_solar', label: 'سال انتشار (شمسی)' },
    { key: 'publication_year_gregorian', label: 'سال انتشار (میلادی)' },
    { key: 'total_page_count', label: 'تعداد صفحات کل کتاب' },
    { key: 'publication_status', label: 'وضعیت انتشار' },
    { key: 'format', label: 'قالب کتاب' },
    { key: 'is_collection', label: 'مجموعه نمایشنامه؟' },
  ],
  publisher: [
    { key: 'description', label: 'توضیحات / معرفی ناشر' },
    { key: 'city', label: 'شهر' },
    { key: 'founded_year', label: 'سال تأسیس' },
    { key: 'website_url', label: 'وب‌سایت' },
  ],
};

export function isEmptyFieldValue(val: unknown): boolean {
  if (val === null || val === undefined) return true;
  if (typeof val === 'string') return val.trim() === '';
  if (Array.isArray(val)) return val.length === 0;
  return false;
}

export function normalizeComparable(val: unknown): string {
  if (isEmptyFieldValue(val)) return '';
  if (Array.isArray(val)) return val.map((v) => String(v).trim()).filter(Boolean).join('|');
  if (typeof val === 'boolean') return val ? 'true' : 'false';
  return String(val).trim();
}

export function formatFieldDisplay(val: unknown): string {
  if (isEmptyFieldValue(val)) return '(خالی)';
  if (typeof val === 'boolean') return val ? 'بله' : 'خیر';
  if (Array.isArray(val)) return val.map(String).join('، ');
  return String(val).trim();
}

export function getCandidateHref(kind: MergeEntityKind, item: MergeCandidateItem): string | null {
  if (kind === 'person') return getPersonProfilePath(item.title);
  if (kind === 'publisher') return `/publishers/${encodeURIComponent(item.title)}`;
  return getSafeInternalHref(item.href);
}
