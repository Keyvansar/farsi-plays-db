import type { ExternalRefType, PublicationStatus, SourceLanguage, UserRole } from '../types';

export interface SelectOption<T extends string = string> {
  value: T;
  label: string;
}

export const PUBLICATION_STATUS_OPTIONS: SelectOption<PublicationStatus>[] = [
  { value: 'published', label: 'منتشر شده' },
  { value: 'in_press', label: 'زیر چاپ' },
  { value: 'unpublished', label: 'منتشر نشده' },
  { value: 'manuscript', label: 'نسخه خطی' },
  { value: 'digital', label: 'دیجیتال' },
];

export const PUBLICATION_STATUS_LABELS: Record<string, string> = Object.fromEntries(
  PUBLICATION_STATUS_OPTIONS.map((opt) => [opt.value, opt.label])
);

export function getPublicationStatusLabel(status: string | null | undefined): string {
  if (!status) return '—';
  return PUBLICATION_STATUS_LABELS[status] || status;
}

export const SOURCE_LANGUAGE_OPTIONS: SelectOption<SourceLanguage>[] = [
  { value: 'fa', label: 'فارسی (تألیفی)' },
  { value: 'en', label: 'انگلیسی' },
  { value: 'ar', label: 'عربی' },
  { value: 'fr', label: 'فرانسوی' },
  { value: 'de', label: 'آلمانی' },
  { value: 'ru', label: 'روسی' },
  { value: 'other', label: 'سایر' },
];

export const SOURCE_LANGUAGE_LABELS: Record<string, string> = Object.fromEntries(
  SOURCE_LANGUAGE_OPTIONS.map((opt) => [opt.value, opt.label])
);

export function getSourceLanguageLabel(lang: string | null | undefined): string {
  if (!lang) return '—';
  return SOURCE_LANGUAGE_LABELS[lang] || lang;
}

export const EXTERNAL_REF_TYPE_OPTIONS: SelectOption<ExternalRefType>[] = [
  { value: 'ebook', label: '📖 کتاب الکترونیک' },
  { value: 'article', label: '📄 مقاله' },
  { value: 'review', label: '⭐ نقد و بررسی' },
  { value: 'video', label: '🎬 ویدیو' },
  { value: 'other', label: '🔗 سایر' },
];

export const EXTERNAL_REF_ICONS: Record<string, string> = {
  ebook: '📖',
  article: '📄',
  review: '⭐',
  video: '🎬',
  other: '🔗',
};

export const EXTERNAL_REF_SHORT_LABELS: Record<string, string> = {
  ebook: '📖 کتاب',
  article: '📄 مقاله',
  review: '⭐ نقد',
  video: '🎬 ویدیو',
  other: '🔗 لینک',
};

export const ROLE_LABELS: Record<UserRole, string> = {
  guest: 'مهمان',
  contributor: 'مشارکت‌کننده',
  moderator: 'ویراستار',
  admin: 'مدیر',
};
