import type { Edition } from '../../types';

export interface MissingPlayField {
  key: string;
  label: string;
}

/**
 * Computes the prioritized list of missing bibliographic and dramaturgical
 * fields for a given play edition so readers and researchers can complete them
 * with one click.
 */
export function getMissingPlayFields(edition: Edition | null | undefined): MissingPlayField[] {
  if (!edition) return [];

  const work = edition.works;
  const missing: MissingPlayField[] = [];
  const isPublishedEdition =
    edition.publication_status !== 'staged_unpublished' &&
    edition.publication_status !== 'unproduced';
  const isTranslated = Boolean(work?.source_language && work.source_language !== 'fa');

  if (!edition.synopsis || !edition.synopsis.trim()) {
    missing.push({ key: 'synopsis', label: 'خلاصهٔ داستان' });
  }

  if (edition.original_year == null) {
    missing.push({ key: 'original_year', label: 'سال نگارش' });
  }

  if (edition.cast_total == null) {
    missing.push({ key: 'cast_total', label: 'تعداد بازیگران' });
  }

  if (edition.duration_minutes == null) {
    missing.push({ key: 'duration_minutes', label: 'مدت زمان اجرا' });
  }

  if (
    edition.publication_status !== 'staged_unpublished' &&
    (!Array.isArray(edition.cast_age_groups) || edition.cast_age_groups.length === 0)
  ) {
    missing.push({ key: 'cast_age_groups', label: 'ردهٔ سنی شخصیت‌ها' });
  }

  const tagCount =
    edition.edition_tags?.filter((et) => Boolean(et.taxonomy?.label_fa)).length ?? 0;
  if (tagCount === 0) {
    missing.push({ key: 'tags', label: 'برچسب‌ها' });
  }

  if (isTranslated) {
    if (!work?.original_title || !work.original_title.trim()) {
      missing.push({ key: 'original_title', label: 'عنوان به زبان اصلی' });
    }
    if (!Array.isArray(edition.translator_fa) || edition.translator_fa.length === 0) {
      missing.push({ key: 'translator_fa', label: 'نام مترجم' });
    }
  }

  if (isPublishedEdition) {
    if (edition.publication_year_solar == null) {
      missing.push({ key: 'publication_year_solar', label: 'سال چاپ اول (شمسی)' });
    }
    if (
      edition.page_count == null &&
      edition.book_total_page_count == null &&
      (!edition.page_range || !edition.page_range.trim())
    ) {
      missing.push({ key: 'page_count', label: 'تعداد صفحات' });
    }
    if (!edition.isbn || !edition.isbn.trim()) {
      missing.push({ key: 'isbn', label: 'شابک' });
    }
  }

  if (!Array.isArray(edition.external_references) || edition.external_references.length === 0) {
    missing.push({ key: 'external_references', label: 'منبع یا لینک خارجی' });
  }

  return missing;
}
