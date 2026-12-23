import type { EditionFormData } from '../../schemas/editionSchema';
import {
  canonicalizePublisher,
  isValidHttpUrl,
  normalizeLatinText,
  standardizePersianSpelling,
} from '../../utils/textUtils';
import { parseFlexibleDigits } from '../../utils/bilingual';
import { getCastAgeGroupLabel, getSourceLanguageLabel } from '../../constants/editionConstants';
import type { Edition } from '../../types';

export interface ChangeItem {
  field: string;
  label: string;
  oldValue: string;
  newValue: string;
  newRawValue?: string;
  newRawValues?: string[];
  addedTags?: string[];
  removedTags?: string[];
  addedRefs?: string[];
  removedRefs?: string[];
}

export const INT_FIELDS = [
  'page_count',
  'cast_men',
  'cast_women',
  'cast_nonspecific',
  'cast_total',
  'duration_minutes',
  'publication_year_solar',
  'publication_year_gregorian',
  'original_year',
];

export const CALENDAR_LABELS: Record<string, string> = {
  solar: 'شمسی (ه‍.ش)',
  gregorian: 'میلادی (م.)',
  bce: 'پیش از میلاد (ق.م.)',
};

export const FIELD_LABELS: Record<string, string> = {
  title_fa: 'عنوان',
  playwright_fa: 'نویسنده',
  playwright_latin: 'نام لاتین نویسنده',
  source_language: 'زبان اصلی',
  translated_from_language: 'زبان واسط (ترجمه از زبان غیراصلی)',
  translator_fa: 'مترجم',
  translator_latin: 'نام لاتین مترجم',
  publication_status: 'وضعیت انتشار',
  publisher: 'ناشر',
  is_in_collection: 'بخشی از مجموعه',
  collection_title: 'عنوان مجموعه',
  original_title: 'عنوان به زبان اصلی',
  title_en: 'نام انگلیسی / شناخته‌شده',
  alternative_titles: 'نام‌های دیگر',
  publication_year_solar: 'سال شمسی',
  publication_year_gregorian: 'سال میلادی',
  original_year: 'تاریخ نگارش',
  original_year_calendar: 'تقویم تاریخ نگارش',
  isbn: 'شابک',
  page_count: 'تعداد صفحات',
  cast_men: 'بازیگر مرد',
  cast_women: 'بازیگر زن',
  cast_nonspecific: 'بازیگر نامشخص',
  cast_total: 'مجموع بازیگران',
  duration_minutes: 'زمان اجرا (دقیقه)',
  cast_age_groups: 'رده‌های سنی شخصیت‌ها',
  synopsis: 'خلاصه',
  tags: 'برچسب‌ها',
  external_references: 'لینک‌های خارجی',
};

export const EDIT_ERROR_ID_MAP: Record<string, string> = {
  synopsis: 'edit-synopsis',
};

export const EDIT_PRIMARY_FIELD_IDS = new Set([
  'title_fa',
  'playwright_fa',
  'source_language',
  'translated_from_language',
  'translator_fa',
  'edit-synopsis',
]);

export function editionToForm(ed: Edition): EditionFormData {
  const work = ed.works;
  const editionTags = ed.edition_tags?.map((et) => et.taxonomy?.label_fa).filter(Boolean) || [];
  const editionRefs =
    ed.external_references
      ?.filter((r) => r.url)
      .map((r) => ({
        url: r.url,
        ref_type: r.ref_type || 'other',
        title: r.title || '',
      })) || [];

  return {
    title_fa: ed.title_fa || '',
    playwright_fa: work?.playwright_fa?.join(', ') || '',
    playwright_latin: work?.playwright_latin?.join(', ') || '',
    source_language: work?.source_language || 'fa',
    translated_from_language: ed.translated_from_language || '',
    translator_fa: Array.isArray(ed.translator_fa)
      ? ed.translator_fa.join('، ')
      : ed.translator_fa || '',
    translator_latin: Array.isArray(ed.translator_latin) ? ed.translator_latin.join(', ') : '',
    publication_status: ed.publication_status || 'published',
    publisher: ed.publisher || '',
    is_in_collection: ed.is_in_collection || false,
    collection_title: ed.collection_title || '',
    original_title: work?.original_title || '',
    title_en: work?.title_en || '',
    alternative_titles: Array.isArray(work?.alternative_titles)
      ? work.alternative_titles.join('، ')
      : '',
    publication_year_solar:
      ed.publication_year_solar != null && ed.publication_year_solar > 0
        ? ed.publication_year_solar.toString()
        : '',
    publication_year_gregorian:
      ed.publication_year_gregorian != null && ed.publication_year_gregorian > 0
        ? ed.publication_year_gregorian.toString()
        : '',
    original_year:
      ed.original_year != null && ed.original_year !== 0
        ? String(Math.abs(ed.original_year))
        : '',
    original_year_calendar:
      ed.original_year != null && ed.original_year < 0
        ? 'bce'
        : ed.original_year_calendar === 'solar' || ed.original_year_calendar === 'gregorian'
          ? ed.original_year_calendar
          : work?.source_language === 'fa'
            ? 'solar'
            : 'gregorian',
    isbn: ed.isbn || '',
    page_count: ed.page_count != null && ed.page_count > 0 ? ed.page_count.toString() : '',
    cast_men: ed.cast_men?.toString() || '',
    cast_women: ed.cast_women?.toString() || '',
    cast_nonspecific: ed.cast_nonspecific?.toString() || '',
    cast_total: ed.cast_total?.toString() || '',
    cast_unknown: !ed.cast_total && !ed.cast_men && !ed.cast_women && !ed.cast_nonspecific,
    duration_minutes:
      ed.duration_minutes != null && ed.duration_minutes > 0
        ? ed.duration_minutes.toString()
        : '',
    cast_age_groups: Array.isArray(ed.cast_age_groups) ? ed.cast_age_groups : [],
    synopsis: ed.synopsis || '',
    tags: editionTags,
    external_references: editionRefs,
    submitter_name: '',
    submitter_email: '',
  };
}

export function computeEditionChanges(
  originalValues: EditionFormData,
  formData: EditionFormData
): ChangeItem[] {
  const diffs: ChangeItem[] = [];
  const origMap = originalValues as unknown as Record<string, unknown>;
  const formMap = formData as unknown as Record<string, unknown>;

  Object.keys(FIELD_LABELS).forEach((key) => {
    if (key === 'tags' || key === 'external_references' || key === 'cast_age_groups') return;

    if (key === 'is_in_collection') {
      const oldBool = Boolean(origMap[key]);
      const newBool = Boolean(formMap[key]);
      if (oldBool !== newBool) {
        diffs.push({
          field: key,
          label: FIELD_LABELS[key],
          oldValue: oldBool ? 'بله' : 'خیر',
          newValue: newBool ? 'بله' : 'خیر',
        });
      }
      return;
    }

    if (key === 'original_year_calendar') {
      const hasYear = Boolean(String(formData.original_year || '').trim());
      const oldCal = String(origMap[key] || 'gregorian');
      const newCal = String(formMap[key] || 'gregorian');
      if (hasYear && oldCal !== newCal) {
        diffs.push({
          field: key,
          label: FIELD_LABELS[key],
          oldValue: CALENDAR_LABELS[oldCal] || oldCal,
          newValue: CALENDAR_LABELS[newCal] || newCal,
          newRawValue: newCal,
        });
      }
      return;
    }

    if (key === 'translated_from_language') {
      const oldLang = String(origMap[key] || '').trim().toLowerCase();
      const rawNewLang =
        formData.source_language === 'fa' ? '' : String(formMap[key] || '').trim().toLowerCase();
      const newLang =
        rawNewLang &&
        rawNewLang !== 'fa' &&
        rawNewLang !== String(formData.source_language || '').toLowerCase()
          ? rawNewLang
          : '';
      if (oldLang !== newLang) {
        diffs.push({
          field: key,
          label: FIELD_LABELS[key],
          oldValue: oldLang ? getSourceLanguageLabel(oldLang) : '(خالی)',
          newValue: newLang ? getSourceLanguageLabel(newLang) : '(خالی)',
          newRawValue: newLang,
        });
      }
      return;
    }

    const rawOldVal = String(origMap[key] || '').trim();
    const rawNewVal =
      key === 'collection_title' && !formData.is_in_collection
        ? ''
        : String(formMap[key] || '').trim();
    const oldVal = INT_FIELDS.includes(key)
      ? parseFlexibleDigits(rawOldVal).trim()
      : key === 'publisher'
        ? canonicalizePublisher(rawOldVal)
        : rawOldVal;
    const newVal = INT_FIELDS.includes(key)
      ? parseFlexibleDigits(rawNewVal).trim()
      : key === 'publisher'
        ? canonicalizePublisher(rawNewVal)
        : rawNewVal;
    if (oldVal !== newVal) {
      diffs.push({
        field: key,
        label: FIELD_LABELS[key],
        oldValue: oldVal || '(خالی)',
        newValue: newVal || '(خالی)',
      });
    }
  });

  const oldAges = [...(originalValues.cast_age_groups || [])].sort();
  const newAges = [...(formData.cast_age_groups || [])].filter(Boolean).sort();
  if (oldAges.join('|') !== newAges.join('|')) {
    diffs.push({
      field: 'cast_age_groups',
      label: FIELD_LABELS.cast_age_groups,
      oldValue: oldAges.map(getCastAgeGroupLabel).join('، ') || '(خالی)',
      newValue: newAges.map(getCastAgeGroupLabel).join('، ') || '(خالی)',
      newRawValues: newAges,
    });
  }

  const oldTags = originalValues.tags || [];
  const newTags = (formData.tags || []).filter((t) => t);
  const addedTags = newTags.filter((t) => !oldTags.includes(t));
  const removedTags = oldTags.filter((t) => !newTags.includes(t));

  if (addedTags.length > 0 || removedTags.length > 0) {
    diffs.push({
      field: 'tags',
      label: FIELD_LABELS.tags,
      oldValue: oldTags.join('، ') || '(خالی)',
      newValue: newTags.join('، ') || '(خالی)',
      addedTags,
      removedTags,
    });
  }

  const formatRefKey = (r: { url?: string; ref_type?: string; title?: string }) =>
    `${(r.url || '').trim()}||${r.ref_type || 'other'}||${(r.title || '').trim()}`;
  const formatRefLabel = (r: { url?: string; title?: string }) =>
    r.title?.trim() ? `${r.title.trim()} (${(r.url || '').trim()})` : (r.url || '').trim();
  const oldRefObjs = (originalValues.external_references || []).filter((r) => r.url);
  const newRefObjs = (formData.external_references || []).filter((r) => r.url);
  const oldRefKeys = oldRefObjs.map(formatRefKey);
  const newRefKeys = newRefObjs.map(formatRefKey);
  const addedRefObjs = newRefObjs.filter((r) => !oldRefKeys.includes(formatRefKey(r)));
  const removedRefObjs = oldRefObjs.filter((r) => !newRefKeys.includes(formatRefKey(r)));

  if (addedRefObjs.length > 0 || removedRefObjs.length > 0) {
    diffs.push({
      field: 'external_references',
      label: FIELD_LABELS.external_references,
      oldValue: oldRefObjs.map(formatRefLabel).join('، ') || '(خالی)',
      newValue: newRefObjs.map(formatRefLabel).join('، ') || '(خالی)',
      addedRefs: addedRefObjs.map(formatRefLabel),
      removedRefs: removedRefObjs.map(formatRefLabel),
    });
  }

  return diffs;
}

const WORKS_TABLE_FIELDS = [
  'playwright_fa',
  'playwright_latin',
  'original_title',
  'title_en',
  'source_language',
  'alternative_titles',
];
const ARRAY_FIELDS = [
  'translator_fa',
  'translator_latin',
  'playwright_fa',
  'playwright_latin',
  'alternative_titles',
];
const LATIN_FIELDS = ['playwright_latin', 'translator_latin', 'title_en'];
const BOOL_FIELDS = ['is_in_collection', 'is_verified'];

export function buildUpdateEditionRpcPayload(
  changes: ChangeItem[],
  formData: EditionFormData
) {
  const worksBatchPayload: Record<string, unknown> = {};
  const editionBatchPayload: Record<string, unknown> = {};
  const historyEntries: Array<Record<string, unknown>> = [];

  for (const change of changes) {
    if (change.field === 'tags' || change.field === 'external_references') continue;

    const isWorksField = WORKS_TABLE_FIELDS.includes(change.field);
    if (isWorksField) {
      const normalizeValue = (v: string) =>
        LATIN_FIELDS.includes(change.field) ? normalizeLatinText(v) : standardizePersianSpelling(v);
      if (ARRAY_FIELDS.includes(change.field)) {
        worksBatchPayload[change.field] =
          change.newValue === '(خالی)'
            ? []
            : change.newValue
                .split(/[,،]/)
                .map((s) => normalizeValue(s))
                .filter(Boolean);
      } else {
        worksBatchPayload[change.field] =
          change.newValue === '(خالی)' ? null : normalizeValue(change.newValue);
      }
    } else if (change.field === 'cast_age_groups') {
      editionBatchPayload.cast_age_groups = change.newRawValues || [];
    } else if (change.field === 'original_year_calendar') {
      const rawCal = change.newRawValue || 'gregorian';
      const rawYrStr = String(formData.original_year || '').trim();
      const parsedYr = rawYrStr ? parseInt(parseFlexibleDigits(rawYrStr), 10) : null;
      editionBatchPayload.original_year_calendar = rawCal === 'solar' ? 'solar' : 'gregorian';
      if (parsedYr !== null && !Number.isNaN(parsedYr)) {
        editionBatchPayload.original_year =
          rawCal === 'bce' ? -Math.abs(parsedYr) : Math.abs(parsedYr);
      }
    } else if (change.field === 'original_year') {
      if (change.newValue === '(خالی)') {
        editionBatchPayload.original_year = null;
        editionBatchPayload.original_year_calendar = null;
      } else {
        const parsed = parseInt(parseFlexibleDigits(change.newValue), 10);
        const cal = formData.original_year_calendar || 'gregorian';
        if (Number.isNaN(parsed)) {
          editionBatchPayload.original_year = null;
          editionBatchPayload.original_year_calendar = null;
        } else {
          editionBatchPayload.original_year =
            cal === 'bce' || parsed < 0 ? -Math.abs(parsed) : Math.abs(parsed);
          editionBatchPayload.original_year_calendar =
            cal === 'solar' && parsed > 0 ? 'solar' : 'gregorian';
        }
      }
    } else if (INT_FIELDS.includes(change.field)) {
      if (change.newValue === '(خالی)') {
        editionBatchPayload[change.field] = null;
      } else {
        const parsed = parseInt(parseFlexibleDigits(change.newValue), 10);
        editionBatchPayload[change.field] = Number.isNaN(parsed) ? null : parsed;
      }
    } else if (BOOL_FIELDS.includes(change.field)) {
      editionBatchPayload[change.field] =
        change.newValue === 'true' || change.newValue === 'بله';
    } else if (ARRAY_FIELDS.includes(change.field)) {
      const normalizeItem = (s: string) =>
        LATIN_FIELDS.includes(change.field) ? normalizeLatinText(s) : standardizePersianSpelling(s);
      editionBatchPayload[change.field] =
        change.newValue === '(خالی)'
          ? []
          : change.newValue
              .split(/[,،]/)
              .map((s) => normalizeItem(s))
              .filter(Boolean);
    } else if (change.field === 'translated_from_language') {
      editionBatchPayload.translated_from_language = change.newRawValue || null;
    } else if (change.field === 'publisher') {
      editionBatchPayload.publisher =
        change.newValue === '(خالی)' ? null : canonicalizePublisher(change.newValue) || null;
    } else {
      editionBatchPayload[change.field] =
        change.newValue === '(خالی)' ? null : standardizePersianSpelling(change.newValue);
    }

    historyEntries.push({
      field_name: change.field,
      old_value: change.oldValue,
      new_value: change.newValue,
    });
  }

  const addedTags: string[] = [];
  const removedTags: string[] = [];
  let updateRefs = false;
  let refsToInsert: Array<{ url: string; ref_type: string; title: string | null }> = [];

  for (const change of changes) {
    if (change.field === 'tags') {
      if (change.addedTags?.length) {
        addedTags.push(...change.addedTags);
      }
      if (change.removedTags?.length) {
        removedTags.push(...change.removedTags);
      }

      historyEntries.push({
        field_name: 'tags',
        old_value: change.oldValue,
        new_value: change.newValue,
      });
    } else if (change.field === 'external_references') {
      updateRefs = true;
      refsToInsert = (formData.external_references || [])
        .filter((r) => isValidHttpUrl(r?.url))
        .map((r) => ({
          url: r.url.trim(),
          ref_type: r.ref_type || 'other',
          title: standardizePersianSpelling(r.title) || null,
        }));

      historyEntries.push({
        field_name: 'external_references',
        old_value: change.oldValue,
        new_value: change.newValue,
      });
    }
  }

  return {
    worksBatchPayload,
    editionBatchPayload,
    addedTags,
    removedTags,
    updateRefs,
    refsToInsert,
    historyEntries,
  };
}
