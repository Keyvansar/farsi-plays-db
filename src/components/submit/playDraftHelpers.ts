import { formatPersianNumber, parseFlexibleDigits } from '../../utils/bilingual';
import {
  normalizeFarsi,
  normalizeLatinText,
  standardizePersianSpelling,
} from '../../utils/textUtils';

export interface CollectionPlayDraft {
  id: string;
  title_fa: string;
  playwright_fa: string;
  playwright_latin: string;
  translator_fa: string;
  source_language: string;
  original_title: string;
  title_en: string;
  original_year: string;
  original_year_calendar: 'solar' | 'gregorian' | 'bce';
  page_range: string;
  page_count: string;
  synopsis: string;
}

export function createEmptyPlayDraft(defaults?: Partial<CollectionPlayDraft>): CollectionPlayDraft {
  const sourceLang = defaults?.source_language || 'fa';
  return {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    title_fa: '',
    playwright_fa: defaults?.playwright_fa || '',
    playwright_latin: defaults?.playwright_latin || '',
    translator_fa: defaults?.translator_fa || '',
    source_language: sourceLang,
    original_title: '',
    title_en: '',
    original_year: '',
    original_year_calendar:
      defaults?.original_year_calendar || (sourceLang === 'fa' ? 'solar' : 'gregorian'),
    page_range: '',
    page_count: '',
    synopsis: '',
  };
}

export function serializePlayDraftsForRpc(items: CollectionPlayDraft[]) {
  const splitList = (raw: string, isLatin = false) =>
    (raw || '')
      .split(/[,،]/)
      .map((s) => (isLatin ? normalizeLatinText(s) : standardizePersianSpelling(s)))
      .filter(Boolean);

  return items
    .filter((item) => normalizeFarsi(item.title_fa))
    .map((item) => {
      const lang = item.source_language || 'fa';
      const parsedYear = item.original_year
        ? parseInt(parseFlexibleDigits(item.original_year).trim(), 10)
        : NaN;
      const resolvedYear = Number.isNaN(parsedYear)
        ? null
        : item.original_year_calendar === 'bce' || parsedYear < 0
          ? -Math.abs(parsedYear)
          : Math.abs(parsedYear);
      const resolvedCal =
        resolvedYear === null
          ? null
          : resolvedYear < 0
            ? 'gregorian'
            : item.original_year_calendar === 'solar'
              ? 'solar'
              : 'gregorian';
      const parsedPages = item.page_count
        ? parseInt(parseFlexibleDigits(item.page_count).trim(), 10)
        : NaN;

      return {
        title_fa: standardizePersianSpelling(item.title_fa),
        playwright_fa: splitList(item.playwright_fa, false),
        playwright_latin: splitList(item.playwright_latin, true),
        translator_fa: lang === 'fa' ? [] : splitList(item.translator_fa, false),
        source_language: lang,
        original_title: normalizeLatinText(item.original_title) || null,
        title_en: normalizeLatinText(item.title_en) || null,
        original_year: resolvedYear,
        original_year_calendar: resolvedCal,
        page_range: standardizePersianSpelling(item.page_range) || null,
        page_count: Number.isNaN(parsedPages) ? null : parsedPages,
        synopsis: standardizePersianSpelling(item.synopsis) || null,
      };
    });
}

export function validatePlayDrafts(items: CollectionPlayDraft[]): string | null {
  const nonEmpty = items.filter((item) => normalizeFarsi(item.title_fa));
  if (nonEmpty.length === 0) {
    return 'حداقل یک نمایشنامه با عنوان معتبر وارد کنید.';
  }
  for (let i = 0; i < nonEmpty.length; i++) {
    const item = nonEmpty[i];
    if (!normalizeFarsi(item.playwright_fa)) {
      return `نام نویسنده برای نمایشنامهٔ ${formatPersianNumber(i + 1)} («${item.title_fa}») الزامی است.`;
    }
    if (item.source_language !== 'fa' && !normalizeFarsi(item.translator_fa)) {
      return `نام مترجم برای نمایشنامهٔ ترجمه‌شدهٔ «${item.title_fa}» الزامی است.`;
    }
  }
  return null;
}
