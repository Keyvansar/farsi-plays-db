import type {
  CastAgeGroup,
  ExternalRefType,
  FlagType,
  PublicationStatus,
  SourceLanguage,
  UserRole,
} from '../types';

export interface SelectOption<T extends string = string> {
  value: T;
  label: string;
}

export const PUBLICATION_STATUS_OPTIONS: SelectOption<PublicationStatus>[] = [
  { value: 'published', label: 'منتشرشده' },
  { value: 'staged_unpublished', label: 'اجراشده (چاپ‌نشده)' },
  { value: 'unproduced', label: 'اجرانشده (چاپ‌نشده)' },
  { value: 'in_press', label: 'زیر چاپ' },
  { value: 'unofficial', label: 'چاپ غیررسمی' },
  { value: 'online', label: 'انتشار آنلاین' },
  { value: 'unpublished', label: 'منتشرنشده' },
  { value: 'manuscript', label: 'نسخه خطی' },
  { value: 'digital', label: 'دیجیتال' },
];

export const BOOK_PUBLICATION_STATUS_OPTIONS: SelectOption<PublicationStatus>[] =
  PUBLICATION_STATUS_OPTIONS.filter(
    (opt) => opt.value !== 'staged_unpublished' && opt.value !== 'unproduced'
  );

export const CATALOG_PHASE_OPTIONS: SelectOption<
  'all' | 'published_only' | 'unpublished_only' | 'staged_unpublished' | 'unproduced'
>[] = [
  { value: 'all', label: 'همه' },
  { value: 'published_only', label: 'منتشرشده' },
  { value: 'unpublished_only', label: 'منتشرنشده' },
  { value: 'staged_unpublished', label: 'اجراشده' },
  { value: 'unproduced', label: 'اجرانشده' },
];

const PUBLICATION_STATUS_LABELS: Record<string, string> = Object.fromEntries(
  PUBLICATION_STATUS_OPTIONS.map((opt) => [opt.value, opt.label])
);

export function getPublicationStatusLabel(status: string | null | undefined): string {
  if (!status) return '—';
  return PUBLICATION_STATUS_LABELS[status] || status;
}

export const SOURCE_LANGUAGE_OPTIONS: SelectOption<SourceLanguage>[] = [
  { value: 'fa', label: 'فارسی (تألیفی)' },
  { value: 'en', label: 'انگلیسی' },
  { value: 'fr', label: 'فرانسوی' },
  { value: 'es', label: 'اسپانیایی' },
  { value: 'el', label: 'یونانی' },
  { value: 'ru', label: 'روسی' },
  { value: 'de', label: 'آلمانی' },
  { value: 'it', label: 'ایتالیایی' },
  { value: 'ar', label: 'عربی' },
  { value: 'no', label: 'نروژی' },
  { value: 'pl', label: 'لهستانی' },
  { value: 'cs', label: 'چکی' },
  { value: 'ja', label: 'ژاپنی' },
  { value: 'la', label: 'لاتین' },
  { value: 'da', label: 'دانمارکی' },
  { value: 'hr', label: 'کرواتی' },
  { value: 'ca', label: 'کاتالان' },
  { value: 'ro', label: 'رومانیایی' },
  { value: 'fi', label: 'فنلاندی' },
  { value: 'nl', label: 'هلندی' },
  { value: 'sv', label: 'سوئدی' },
  { value: 'pt', label: 'پرتغالی' },
  { value: 'hy', label: 'ارمنی' },
  { value: 'is', label: 'ایسلندی' },
  { value: 'hu', label: 'مجاری' },
  { value: 'sa', label: 'سانسکریت' },
];

const SOURCE_LANGUAGE_LABELS: Record<string, string> = Object.fromEntries(
  SOURCE_LANGUAGE_OPTIONS.map((opt) => [opt.value, opt.label])
);

export function getSourceLanguageLabel(lang: string | null | undefined): string {
  if (!lang) return '—';
  return SOURCE_LANGUAGE_LABELS[lang] || lang;
}

export const EXTERNAL_REF_TYPE_OPTIONS: SelectOption<ExternalRefType>[] = [
  { value: 'ebook', label: 'کتاب الکترونیک' },
  { value: 'article', label: 'مقاله' },
  { value: 'review', label: 'نقد و بررسی' },
  { value: 'video', label: 'ویدیو' },
  { value: 'other', label: 'سایر' },
];

export const EXTERNAL_REF_SHORT_LABELS: Record<string, string> = {
  ebook: 'کتاب',
  article: 'مقاله',
  review: 'نقد',
  video: 'ویدیو',
  other: 'لینک',
};

export const ROLE_LABELS: Record<UserRole, string> = {
  guest: 'مهمان',
  contributor: 'مشارکت‌کننده',
  moderator: 'ویراستار',
  admin: 'مدیر',
};

export const FLAG_TYPE_OPTIONS: SelectOption<FlagType>[] = [
  { value: 'wrong_info', label: 'اطلاعات نادرست' },
  { value: 'wrong_title', label: 'عنوان نادرست' },
  { value: 'wrong_author', label: 'نویسنده نادرست' },
  { value: 'wrong_translator', label: 'مترجم نادرست' },
  { value: 'wrong_year', label: 'سال نادرست' },
  { value: 'duplicate', label: 'اثر تکراری' },
  { value: 'spam', label: 'اسپم' },
  { value: 'copyright', label: 'نقض حق نشر' },
  { value: 'inappropriate_content', label: 'محتوای نامناسب' },
  { value: 'collection_split', label: 'کتاب مجموعه (نیاز به تفکیک نمایشنامه‌ها)' },
  { value: 'other', label: 'سایر' },
];

const FLAG_TYPE_LABELS: Record<string, string> = Object.fromEntries(
  FLAG_TYPE_OPTIONS.map((opt) => [opt.value, opt.label])
);

export function getFlagTypeLabel(flagType: string | null | undefined): string {
  if (!flagType) return 'سایر';
  return FLAG_TYPE_LABELS[flagType] || flagType;
}

export const CAST_AGE_GROUP_OPTIONS: SelectOption<CastAgeGroup>[] = [
  { value: 'child', label: 'کودک' },
  { value: 'teen', label: 'نوجوان' },
  { value: 'young_adult', label: 'جوان' },
  { value: 'middle_aged', label: 'میانسال' },
  { value: 'elderly', label: 'سالمند' },
];

const CAST_AGE_GROUP_LABELS: Record<string, string> = Object.fromEntries(
  CAST_AGE_GROUP_OPTIONS.map((opt) => [opt.value, opt.label])
);

export function getCastAgeGroupLabel(group: string | null | undefined): string {
  if (!group) return '';
  return CAST_AGE_GROUP_LABELS[group] || group;
}

export const PRODUCTION_CREW_ROLE_SUGGESTIONS: string[] = [
  'طراح صحنه',
  'طراح لباس',
  'طراح نور',
  'آهنگساز',
  'طراح صدا',
  'طراح گریم',
  'دراماتورژ',
  'دستیار کارگردان',
  'تهیه‌کننده',
  'مدیر تولید',
  'طراح حرکت',
  'طراح پوستر و بروشور',
];

export const READING_STATUS_OPTIONS = [
  { value: 'want_to_read' as const, label: 'می‌خواهم بخوانم' },
  { value: 'reading' as const, label: 'در حال خواندن' },
  { value: 'read' as const, label: 'خوانده‌ام' },
  { value: 'dropped' as const, label: 'رهاشده' },
] as const;

const READING_STATUS_LABELS: Record<string, string> = Object.fromEntries(
  READING_STATUS_OPTIONS.map((opt) => [opt.value, opt.label])
);

export function getReadingStatusLabel(status: string | null | undefined): string {
  if (!status) return '';
  return READING_STATUS_LABELS[status] || status;
}

export const THEATER_ROLE_OPTIONS = [
  { value: 'playwright', label: 'نمایشنامه‌نویس' },
  { value: 'director', label: 'کارگردان' },
  { value: 'actor', label: 'بازیگر' },
  { value: 'translator', label: 'مترجم' },
  { value: 'researcher', label: 'پژوهشگر / منتقد' },
  { value: 'dramaturg', label: 'دراماتورژ' },
  { value: 'designer', label: 'طراح / عوامل اجرا' },
  { value: 'reader', label: 'علاقه‌مند و خواننده' },
] as const;

const THEATER_ROLE_LABELS: Record<string, string> = Object.fromEntries(
  THEATER_ROLE_OPTIONS.map((opt) => [opt.value, opt.label])
);

export function getTheaterRoleLabel(role: string | null | undefined): string {
  if (!role) return '';
  return THEATER_ROLE_LABELS[role] || role;
}

export const LENDING_STATUS_OPTIONS = [
  {
    value: 'private' as const,
    label: 'خصوصی (فقط خودم)',
    shortLabel: 'خصوصی',
    description: 'مالکیت این نسخه فقط در کتابخانهٔ شخصی شما نمایش داده می‌شود.',
  },
  {
    value: 'available' as const,
    label: 'موجود برای امانت',
    shortLabel: 'موجود برای امانت',
    description: 'کاربران تأییدشده می‌توانند از طریق صندوق امن، درخواست امانت بفرستند.',
  },
  {
    value: 'lent' as const,
    label: 'امانت‌داده‌شده',
    shortLabel: 'امانت‌داده‌شده',
    description: 'در صفحهٔ نمایشنامه به‌عنوان نسخهٔ در دست امانت نمایش داده می‌شود.',
  },
] as const;

const LENDING_STATUS_LABELS: Record<string, string> = Object.fromEntries(
  LENDING_STATUS_OPTIONS.map((opt) => [opt.value, opt.shortLabel])
);

export function getLendingStatusLabel(status: string | null | undefined): string {
  if (!status) return '';
  return LENDING_STATUS_LABELS[status] || status;
}

export const CONTACT_SUBJECT_OPTIONS = [
  { value: 'contact_info' as const, label: 'درخواست اطلاعات تماس' },
  { value: 'read_script' as const, label: 'درخواست مطالعهٔ متن' },
  { value: 'stage_rights' as const, label: 'درخواست مجوز اجرا' },
  { value: 'collaboration' as const, label: 'پژوهش یا پیشنهاد همکاری' },
] as const;

const CONTACT_SUBJECT_LABELS: Record<string, string> = {
  ...Object.fromEntries(CONTACT_SUBJECT_OPTIONS.map((opt) => [opt.value, opt.label])),
  borrow_copy: 'درخواست امانت نسخهٔ چاپی',
};

export function getContactSubjectLabel(subject: string | null | undefined): string {
  if (!subject) return '';
  return CONTACT_SUBJECT_LABELS[subject] || subject;
}

const PERSON_ROLE_LABELS: Record<string, string> = {
  playwright: 'نمایشنامه‌نویس',
  translator: 'مترجم',
  director: 'کارگردان',
  holder: 'دارندهٔ نسخه',
  unified: 'پدیدآورنده',
};

export function getPersonRoleLabel(role: string | null | undefined): string {
  if (!role) return '';
  return PERSON_ROLE_LABELS[role] || role;
}

export function getPersonProfilePath(personName: string): string {
  return `/person/${encodeURIComponent(personName)}`;
}

export type TaxonomyCategory = 'genre' | 'form' | 'theme' | 'period' | 'audience' | 'user_tag';

export const TAXONOMY_CATEGORY_OPTIONS: SelectOption<TaxonomyCategory>[] = [
  { value: 'genre', label: 'ژانر و گونه' },
  { value: 'form', label: 'قالب و سبک اجرایی' },
  { value: 'theme', label: 'موضوع و درون‌مایه' },
  { value: 'period', label: 'دوره و مکتب' },
  { value: 'audience', label: 'مخاطب' },
  { value: 'user_tag', label: 'برچسب کاربری' },
];

export const TAXONOMY_CANONICAL_CATEGORIES: SelectOption<Exclude<TaxonomyCategory, 'user_tag'>>[] = [
  { value: 'genre', label: 'ژانر و گونه' },
  { value: 'form', label: 'قالب و سبک اجرایی' },
  { value: 'theme', label: 'موضوع و درون‌مایه' },
  { value: 'period', label: 'دوره و مکتب' },
  { value: 'audience', label: 'مخاطب' },
];

const TAXONOMY_CATEGORY_LABELS: Record<string, string> = Object.fromEntries(
  TAXONOMY_CATEGORY_OPTIONS.map((opt) => [opt.value, opt.label])
);

export function getTaxonomyCategoryLabel(category: string | null | undefined): string {
  if (!category) return 'برچسب کاربری';
  return TAXONOMY_CATEGORY_LABELS[category] || category;
}
