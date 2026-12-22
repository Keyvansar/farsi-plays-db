import type { EditionFormData } from '../../schemas/editionSchema';
import type { DuplicateMatch, Edition } from '../../types';
import { formatPersianNumber, parseFlexibleDigits } from '../../utils/bilingual';

export const SUBMIT_ERROR_ID_MAP: Record<string, string> = {
  synopsis: 'submit-synopsis',
  submitter_name: 'submit-guest-name',
  submitter_email: 'submit-guest-email',
};

export const SUBMIT_PRIMARY_FIELD_IDS = new Set([
  'title_fa',
  'playwright_fa',
  'source_language',
  'translated_from_language',
  'translator_fa',
  'submit-synopsis',
  'submit-guest-name',
  'submit-guest-email',
]);

export const EMPTY_FORM_VALUES: EditionFormData = {
  title_fa: '',
  playwright_fa: '',
  playwright_latin: '',
  source_language: 'fa',
  translated_from_language: '',
  translator_fa: '',
  translator_latin: '',
  publication_status: 'published',
  publisher: '',
  is_in_collection: false,
  collection_title: '',
  original_title: '',
  title_en: '',
  alternative_titles: '',
  publication_year_solar: '',
  publication_year_gregorian: '',
  original_year: '',
  original_year_calendar: 'solar',
  isbn: '',
  page_count: '',
  cast_men: '',
  cast_women: '',
  cast_nonspecific: '',
  cast_total: '',
  cast_unknown: false,
  duration_minutes: '',
  cast_age_groups: [],
  synopsis: '',
  tags: [],
  external_references: [],
  submitter_name: '',
  submitter_email: '',
};

export function computeCastMismatchWarning(params: {
  castUnknown: boolean;
  castMen: unknown;
  castWomen: unknown;
  castNonspecific: unknown;
  castTotal: unknown;
}): string {
  if (params.castUnknown) return '';
  const parseCount = (val: unknown) => {
    const parsed = parseInt(parseFlexibleDigits(String(val ?? '')), 10);
    return Number.isNaN(parsed) ? 0 : parsed;
  };
  const sum =
    parseCount(params.castMen) +
    parseCount(params.castWomen) +
    parseCount(params.castNonspecific);
  const total = parseCount(params.castTotal);
  if (params.castTotal && sum > 0 && total !== sum) {
    return `مجموع بازیگران (${formatPersianNumber(total)}) با جمع جزئیات (${formatPersianNumber(sum)}) مطابقت ندارد.`;
  }
  return '';
}

export function buildCompleteModeState(ed: DuplicateMatch | Edition): {
  locks: Record<string, boolean>;
  values: EditionFormData;
} {
  const work = ed.works;
  const editionTags =
    ed.edition_tags?.map((et) => et.taxonomy?.label_fa).filter((t): t is string => Boolean(t)) || [];
  const editionRefs =
    ed.external_references
      ?.filter((r) => r.url)
      .map((r) => ({
        url: r.url,
        ref_type: r.ref_type || 'other',
        title: r.title || '',
      })) || [];

  const locks: Record<string, boolean> = {
    title_fa: !!ed.title_fa,
    playwright_fa: !!(work?.playwright_fa && work.playwright_fa.length > 0),
    playwright_latin: !!(work?.playwright_latin && work.playwright_latin.length > 0),
    translator_fa: !!(ed.translator_fa && ed.translator_fa.length > 0),
    translator_latin: !!(ed.translator_latin && ed.translator_latin.length > 0),
    source_language: !!work?.source_language,
    translated_from_language: !!ed.translated_from_language,
    original_title: !!work?.original_title,
    title_en: !!work?.title_en,
    alternative_titles: !!(work?.alternative_titles && work.alternative_titles.length > 0),
    publisher: !!ed.publisher,
    publication_year_solar: !!ed.publication_year_solar,
    publication_year_gregorian: !!ed.publication_year_gregorian,
    original_year: ed.original_year != null,
    original_year_calendar: ed.original_year != null,
    isbn: !!ed.isbn,
    page_count: !!ed.page_count,
    synopsis: !!ed.synopsis,
    cast_men: !!ed.cast_men,
    cast_women: !!ed.cast_women,
    cast_nonspecific: !!ed.cast_nonspecific,
    cast_total: !!ed.cast_total,
    duration_minutes: !!ed.duration_minutes,
    cast_age_groups: Array.isArray(ed.cast_age_groups) && ed.cast_age_groups.length > 0,
    publication_status: !!ed.publication_status,
    is_in_collection: !!ed.is_in_collection,
    collection_title: !!ed.collection_title,
    tags: editionTags.length > 0,
    external_references: editionRefs.length > 0,
  };

  const resolvedCalendar: 'solar' | 'gregorian' | 'bce' =
    ed.original_year != null && ed.original_year < 0
      ? 'bce'
      : ed.original_year_calendar || (work?.source_language === 'fa' ? 'solar' : 'gregorian');

  const values: EditionFormData = {
    title_fa: ed.title_fa || '',
    playwright_fa: work?.playwright_fa?.join(', ') || '',
    playwright_latin: work?.playwright_latin?.join(', ') || '',
    source_language: work?.source_language || 'fa',
    translated_from_language: ed.translated_from_language || '',
    translator_fa: ed.translator_fa?.join(', ') || '',
    translator_latin: ed.translator_latin?.join(', ') || '',
    publication_status: ed.publication_status || 'published',
    publisher: ed.publisher || '',
    is_in_collection: ed.is_in_collection || false,
    collection_title: ed.collection_title || '',
    original_title: work?.original_title || '',
    title_en: work?.title_en || '',
    alternative_titles: work?.alternative_titles?.join('، ') || '',
    publication_year_solar: ed.publication_year_solar?.toString() || '',
    publication_year_gregorian: ed.publication_year_gregorian?.toString() || '',
    original_year: ed.original_year != null ? String(Math.abs(ed.original_year)) : '',
    original_year_calendar: resolvedCalendar,
    isbn: ed.isbn || '',
    page_count: ed.page_count?.toString() || '',
    cast_men: ed.cast_men?.toString() || '',
    cast_women: ed.cast_women?.toString() || '',
    cast_nonspecific: ed.cast_nonspecific?.toString() || '',
    cast_total: ed.cast_total?.toString() || '',
    cast_unknown: false,
    duration_minutes: ed.duration_minutes?.toString() || '',
    cast_age_groups: Array.isArray(ed.cast_age_groups) ? ed.cast_age_groups : [],
    synopsis: ed.synopsis || '',
    tags: editionTags,
    external_references: editionRefs,
    submitter_name: '',
    submitter_email: '',
  };

  return { locks, values };
}

export function buildNewEditionModeValues(ed: DuplicateMatch | Edition): EditionFormData {
  const work = ed.works;
  return {
    ...EMPTY_FORM_VALUES,
    playwright_fa: work?.playwright_fa?.join(', ') || '',
    playwright_latin: work?.playwright_latin?.join(', ') || '',
    source_language: work?.source_language || 'fa',
    original_title: work?.original_title || '',
    title_en: work?.title_en || '',
    alternative_titles: work?.alternative_titles?.join('، ') || '',
  };
}
