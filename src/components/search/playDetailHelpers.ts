import { getReadingStatusLabel } from '../../constants/editionConstants';
import { formatPersianNumber, parseFlexibleDigits } from '../../utils/bilingual';
import type { Edition, UserLibraryEntry } from '../../types';

export function formatPlayLibraryLabel(entry: UserLibraryEntry | null | undefined): string {
  if (!entry) return 'افزودن به کتابخانه';
  return (
    [
      entry.is_owned ? 'دارم' : null,
      entry.reading_status ? getReadingStatusLabel(entry.reading_status) : null,
    ]
      .filter(Boolean)
      .join(' · ') || 'در کتابخانه'
  );
}

export const OWNER_FORM_INPUT_CLASS =
  'w-full min-h-[42px] px-3.5 py-2 border border-border-strong rounded-xl bg-surface text-ink text-sm focus:border-accent focus:ring-2 focus:ring-accent/20';

export interface OwnerCommonPlayDefaults {
  title_fa: string;
  playwright_fa: string;
  playwright_latin: string;
  source_language: string;
  translator_fa: string;
  translator_latin: string;
  original_title: string;
  title_en: string;
  alternative_titles: string;
  original_year: string;
  original_year_calendar: 'solar' | 'gregorian' | 'bce';
  cast_men: string;
  cast_women: string;
  cast_nonspecific: string;
  cast_total: string;
  cast_unknown: boolean;
  duration_minutes: string;
  synopsis: string;
  tags: string[];
}

export function buildOwnerPlayDefaultValues(edition: Edition): OwnerCommonPlayDefaults {
  const work = edition.works;
  const resolvedCal: 'solar' | 'gregorian' | 'bce' =
    edition.original_year != null && edition.original_year < 0
      ? 'bce'
      : edition.original_year_calendar || (work?.source_language === 'fa' ? 'solar' : 'gregorian');

  return {
    title_fa: edition.title_fa || '',
    playwright_fa: (work?.playwright_fa || []).join('، '),
    playwright_latin: (work?.playwright_latin || []).join(', '),
    source_language: work?.source_language || 'fa',
    translator_fa: (edition.translator_fa || []).join('، '),
    translator_latin: (edition.translator_latin || []).join(', '),
    original_title: work?.original_title || '',
    title_en: work?.title_en || '',
    alternative_titles: (work?.alternative_titles || []).join('، '),
    original_year: edition.original_year != null ? String(Math.abs(edition.original_year)) : '',
    original_year_calendar: resolvedCal,
    cast_men: edition.cast_men?.toString() || '',
    cast_women: edition.cast_women?.toString() || '',
    cast_nonspecific: edition.cast_nonspecific?.toString() || '',
    cast_total: edition.cast_total?.toString() || '',
    cast_unknown:
      !edition.cast_total && !edition.cast_men && !edition.cast_women && !edition.cast_nonspecific,
    duration_minutes: edition.duration_minutes?.toString() || '',
    synopsis: edition.synopsis || '',
    tags:
      edition.edition_tags
        ?.map((et) => et.taxonomy?.label_fa)
        .filter((t): t is string => Boolean(t)) || [],
  };
}

export function computeCastWarning(
  castMen: unknown,
  castWomen: unknown,
  castNonspecific: unknown,
  castTotal: unknown,
  castUnknown: boolean | undefined
): string {
  if (castUnknown) return '';
  const parseCount = (val: unknown) => {
    const parsed = parseInt(parseFlexibleDigits(String(val ?? '')), 10);
    return Number.isNaN(parsed) ? 0 : parsed;
  };
  const sum = parseCount(castMen) + parseCount(castWomen) + parseCount(castNonspecific);
  const total = parseCount(castTotal);
  if (castTotal && sum > 0 && total !== sum) {
    return `مجموع بازیگران (${formatPersianNumber(total)}) با جمع جزئیات (${formatPersianNumber(sum)}) مطابقت ندارد.`;
  }
  return '';
}
