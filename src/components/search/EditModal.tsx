import React, { useState, useMemo, useRef, useEffect } from 'react';
import { useForm, FormProvider, useWatch, type Control } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useQueryClient } from '@tanstack/react-query';
import { ChevronDown, Layers } from 'lucide-react';
import { editionSchema, type EditionFormData } from '../../schemas/editionSchema';
import RequiredFields from '../submit/RequiredFields';
import OptionalFields from '../submit/OptionalFields';
import PlayItemsEditor from '../submit/PlayItemsEditor';
import {
  createEmptyPlayDraft,
  serializePlayDraftsForRpc,
  validatePlayDrafts,
  type CollectionPlayDraft,
} from '../submit/playDraftHelpers';
import Modal from '../ui/Modal';
import { supabase } from '../../lib/supabase';
import { useCastTotal } from '../../hooks/useCastTotal';
import { canonicalizePublisher, isValidHttpUrl, normalizeFarsi, normalizeLatinText } from '../../utils/textUtils';
import { formatPersianNumber, parseFlexibleDigits } from '../../utils/bilingual';
import { invalidateCatalogQueries } from '../../utils/cacheInvalidation';
import { getCastAgeGroupLabel, getSourceLanguageLabel } from '../../constants/editionConstants';
import FieldError from '../ui/FieldError';
import FormErrorSummary from '../ui/FormErrorSummary';
import { extractErrorMessage, extractFormErrorItems } from '../../utils/formErrorUtils';
import { toast } from 'sonner';
import {
  getEditionFull,
  linkEditionToWork,
  searchWorksForLinking,
  type WorkLinkSearchResult,
} from '../submit/submitActions';
import ProductionsSection from './ProductionsSection';
import type { Edition } from '../../types';

interface ChangeItem {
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

interface EditModalProps {
  edition: Edition;
  user: { id?: string; email?: string; email_confirmed_at?: string | null } | null;
  canModerate?: boolean;
  onClose: () => void;
  onSubmitted?: () => void;
}

const INT_FIELDS = [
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

const CALENDAR_LABELS: Record<string, string> = {
  solar: 'شمسی (ه‍.ش)',
  gregorian: 'میلادی (م.)',
  bce: 'پیش از میلاد (ق.م.)',
};

// ===== FIELD LABELS =====
const FIELD_LABELS: Record<string, string> = {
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

const EDIT_ERROR_ID_MAP: Record<string, string> = {
  synopsis: 'edit-synopsis',
};

const EDIT_PRIMARY_FIELD_IDS = new Set([
  'title_fa',
  'playwright_fa',
  'source_language',
  'translated_from_language',
  'translator_fa',
  'edit-synopsis',
]);

function computeEditionChanges(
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

function EditModalUndoButton({
  control,
  originalValues,
  onUndoAll,
}: {
  control: Control<EditionFormData>;
  originalValues: EditionFormData;
  onUndoAll: () => void;
}) {
  const watchedFormData = useWatch({ control });
  const hasChanges = useMemo(
    () =>
      computeEditionChanges(originalValues, {
        ...originalValues,
        ...watchedFormData,
      } as EditionFormData).length > 0,
    [originalValues, watchedFormData]
  );

  if (!hasChanges) return null;

  return (
    <button
      type="button"
      onClick={onUndoAll}
      className="min-h-[36px] px-3 py-1.5 text-sm text-warning bg-warning-soft border border-warning/25 rounded-lg hover:opacity-85 transition-opacity cursor-pointer"
    >
      برگرداندن همه
    </button>
  );
}

function EditModalSubmitButton({
  control,
  originalValues,
}: {
  control: Control<EditionFormData>;
  originalValues: EditionFormData;
}) {
  const watchedFormData = useWatch({ control });
  const changeCount = useMemo(
    () =>
      computeEditionChanges(originalValues, {
        ...originalValues,
        ...watchedFormData,
      } as EditionFormData).length,
    [originalValues, watchedFormData]
  );

  return (
    <button
      type="submit"
      disabled={changeCount === 0}
      className="min-h-[44px] px-6 py-2.5 bg-accent text-accent-fg rounded-xl text-sm font-bold hover:bg-accent-hover disabled:opacity-50 transition-colors cursor-pointer disabled:cursor-not-allowed tabular-nums"
    >
      {changeCount > 0 ? `پیش‌نمایش ${formatPersianNumber(changeCount)} تغییر` : 'بدون تغییر'}
    </button>
  );
}

// ===== MAIN COMPONENT =====
export default function EditModal({
  edition,
  user,
  canModerate = true,
  onClose,
  onSubmitted,
}: EditModalProps) {
  const queryClient = useQueryClient();
  const [refreshedEdition, setRefreshedEdition] = useState<Edition | null>(null);
  const [showConfirmation, setShowConfirmation] = useState(false);
  const [changes, setChanges] = useState<ChangeItem[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [showOptional, setShowOptional] = useState(true);
  const [errorFocusTrigger, setErrorFocusTrigger] = useState(0);
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const liveEdition =
    refreshedEdition && refreshedEdition.id === edition.id ? refreshedEdition : edition;

  useEffect(() => {
    return () => {
      if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
    };
  }, []);

  const hasStageProductions =
    liveEdition.publication_status === 'staged_unpublished' ||
    (Array.isArray(liveEdition.productions) && liveEdition.productions.length > 0);

  const handleProductionChanged = async (editionId: string) => {
    try {
      const refreshed = await getEditionFull(editionId);
      if (refreshed) {
        setRefreshedEdition(refreshed);
      }
    } catch {
      // Non-critical modal refresh; catalog queries are already invalidated
    }
  };

  // 🆕 Work linking state
  const [showLinkSection, setShowLinkSection] = useState(false);

  // 🆕 Convert to collection & extract plays state
  const [showExtractSection, setShowExtractSection] = useState(false);
  const [extractBookTitle, setExtractBookTitle] = useState(
    edition.collection_title || edition.title_fa || ''
  );
  const [replaceCurrentEdition, setReplaceCurrentEdition] = useState(true);
  const [extracting, setExtracting] = useState(false);
  const defaultExtractAuthor = (edition.works?.playwright_fa || []).join('، ');
  const defaultExtractTranslator = (edition.translator_fa || []).join('، ');
  const defaultExtractLang = edition.works?.source_language || 'fa';
  const [extractPlays, setExtractPlays] = useState<CollectionPlayDraft[]>(() => [
    createEmptyPlayDraft({
      playwright_fa: defaultExtractAuthor,
      translator_fa: defaultExtractTranslator,
      source_language: defaultExtractLang,
    }),
    createEmptyPlayDraft({
      playwright_fa: defaultExtractAuthor,
      translator_fa: defaultExtractTranslator,
      source_language: defaultExtractLang,
    }),
  ]);

  const handleExtractFromEdition = async () => {
    if (!supabase) return;
    const validationErr = validatePlayDrafts(extractPlays);
    if (validationErr) {
      toast.error(validationErr);
      return;
    }
    const serialized = serializePlayDraftsForRpc(extractPlays);
    setExtracting(true);
    try {
      const { data, error } = await supabase.rpc('extract_plays_from_book', {
        p_book_id: edition.book_id || null,
        p_replace_edition_id: replaceCurrentEdition ? edition.id : null,
        p_book_title: normalizeFarsi(extractBookTitle) || edition.title_fa,
        p_plays: serialized,
      });
      if (error || !data?.success) {
        throw new Error(error?.message || data?.error || 'خطا در تبدیل و استخراج نمایشنامه‌ها');
      }
      toast.success(
        `کتاب مجموعه با ${formatPersianNumber(data.play_count || serialized.length)} کارت نمایشنامهٔ مجزا ساخته شد.`
      );
      invalidateCatalogQueries(queryClient);
      onSubmitted?.();
      onClose();
    } catch (err) {
      toast.error(extractErrorMessage(err, 'خطا در تبدیل و استخراج نمایشنامه‌ها'));
    } finally {
      setExtracting(false);
    }
  };
  const [linkSearchTerm, setLinkSearchTerm] = useState('');
  const [linkSearchResults, setLinkSearchResults] = useState<WorkLinkSearchResult[]>([]);
  const [linkSearching, setLinkSearching] = useState(false);
  const [linking, setLinking] = useState(false);

  // Convert edition data to form format
  const editionToForm = (ed: Edition): EditionFormData => {
    const work = ed.works;
    const editionTags = ed.edition_tags?.map(et => et.taxonomy?.label_fa).filter(Boolean) || [];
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
      translator_fa: Array.isArray(ed.translator_fa) ? ed.translator_fa.join('، ') : (ed.translator_fa || ''),
      translator_latin: Array.isArray(ed.translator_latin) ? ed.translator_latin.join(', ') : '',
      publication_status: ed.publication_status || 'published',
      publisher: ed.publisher || '',
      is_in_collection: ed.is_in_collection || false,
      collection_title: ed.collection_title || '',
      original_title: work?.original_title || '',
      title_en: work?.title_en || '',
      alternative_titles: Array.isArray(work?.alternative_titles) ? work.alternative_titles.join('، ') : '',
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
  };

  const originalValues = useMemo(() => editionToForm(edition), [edition]);

  const methods = useForm<EditionFormData>({
    resolver: zodResolver(editionSchema) as never,
    defaultValues: originalValues,
  });

  const { handleSubmit, reset, setValue, getValues, control } = methods;

  useCastTotal(control, setValue);

  const castMen = useWatch({ control, name: 'cast_men' });
  const castWomen = useWatch({ control, name: 'cast_women' });
  const castNonspecific = useWatch({ control, name: 'cast_nonspecific' });
  const castTotal = useWatch({ control, name: 'cast_total' });
  const castUnknown = useWatch({ control, name: 'cast_unknown' });
  const castWarning = useMemo(() => {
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
  }, [castMen, castWomen, castNonspecific, castTotal, castUnknown]);

  const calculateChanges = (formData: EditionFormData): ChangeItem[] =>
    computeEditionChanges(originalValues, formData);

  // ===== UNDO =====
  const handleUndoAll = () => {
    reset(originalValues);
    toast.info('همه تغییرات برگردانده شد.');
  };

  const handleUndoField = (fieldName: string) => {
    const key = fieldName as keyof EditionFormData;
    setValue(key, originalValues[key] as never, { shouldDirty: true });
  };

  // 🆕 Search works for linking
  const handleLinkSearch = async () => {
    if (!linkSearchTerm.trim()) return;
    setLinkSearching(true);
    try {
      const results = await searchWorksForLinking(linkSearchTerm.trim());
      const filtered = results.filter(r => r.id !== edition.id);
      setLinkSearchResults(filtered);
    } catch (err) {
      console.error('Link search error:', err);
      toast.error('خطا در جستجوی آثار.');
    } finally {
      setLinkSearching(false);
    }
  };

  // 🆕 Link edition to a different work
  const handleLinkToWork = async (targetWorkId: string, targetTitle: string) => {
    setLinking(true);
    try {
      await linkEditionToWork(edition.id, targetWorkId);
      toast.success(`نسخه به «${targetTitle}» متصل شد.`);

      invalidateCatalogQueries(queryClient);
      onSubmitted?.();
      onClose();
    } catch (err) {
      console.error('Link error:', err);
      const message = extractErrorMessage(err, 'خطای ناشناخته');
      toast.error(`خطا در اتصال: ${message}`);
    } finally {
      setLinking(false);
    }
  };

  // ===== PREVIEW CHANGES =====
  const onPreviewChanges = (formData: EditionFormData) => {
    const diffs = calculateChanges(formData);
    if (diffs.length === 0) {
      toast.info('هیچ تغییری ثبت نشده است.');
      return;
    }
    setChanges(diffs);
    setShowConfirmation(true);
  };

  const errorSummaryItems = extractFormErrorItems(methods.formState.errors, EDIT_ERROR_ID_MAP);

  const handleInvalidEdit = (errors: typeof methods.formState.errors) => {
    const items = extractFormErrorItems(errors, EDIT_ERROR_ID_MAP);
    if (items.some((item) => !EDIT_PRIMARY_FIELD_IDS.has(item.fieldId))) {
      setShowOptional(true);
    }
    setErrorFocusTrigger((prev) => prev + 1);
  };

  // ===== SUBMIT CHANGES =====
  const onConfirmSubmit = async () => {
    if (!supabase) {
      toast.error('اتصال به پایگاه داده برقرار نیست.');
      return;
    }
    setSubmitting(true);

    try {
      const worksTableFields = ['playwright_fa', 'playwright_latin', 'original_title', 'title_en', 'source_language', 'alternative_titles'];
      const arrayFields = ['translator_fa', 'translator_latin', 'playwright_fa', 'playwright_latin', 'alternative_titles'];
      const latinFields = ['playwright_latin', 'translator_latin', 'title_en'];
      const boolFields = ['is_in_collection', 'is_verified'];

      const worksBatchPayload: Record<string, unknown> = {};
      const editionBatchPayload: Record<string, unknown> = {};
      const historyEntries: Array<Record<string, unknown>> = [];

      for (const change of changes) {
        if (change.field === 'tags' || change.field === 'external_references') continue;

        const isWorksField = worksTableFields.includes(change.field);
        if (isWorksField) {
          const normalizeValue = (v: string) => (latinFields.includes(change.field) ? normalizeLatinText(v) : normalizeFarsi(v));
          if (arrayFields.includes(change.field)) {
            worksBatchPayload[change.field] =
              change.newValue === '(خالی)'
                ? []
                : change.newValue.split(/[,،]/).map((s) => normalizeValue(s)).filter(Boolean);
          } else {
            worksBatchPayload[change.field] = change.newValue === '(خالی)' ? null : normalizeValue(change.newValue);
          }
        } else if (change.field === 'cast_age_groups') {
          editionBatchPayload.cast_age_groups = change.newRawValues || [];
        } else if (change.field === 'original_year_calendar') {
          const rawCal = change.newRawValue || 'gregorian';
          const rawYrStr = String(getValues('original_year') || '').trim();
          const parsedYr = rawYrStr ? parseInt(parseFlexibleDigits(rawYrStr), 10) : null;
          editionBatchPayload.original_year_calendar = rawCal === 'solar' ? 'solar' : 'gregorian';
          if (parsedYr !== null && !Number.isNaN(parsedYr)) {
            editionBatchPayload.original_year = rawCal === 'bce' ? -Math.abs(parsedYr) : Math.abs(parsedYr);
          }
        } else if (change.field === 'original_year') {
          if (change.newValue === '(خالی)') {
            editionBatchPayload.original_year = null;
            editionBatchPayload.original_year_calendar = null;
          } else {
            const parsed = parseInt(parseFlexibleDigits(change.newValue), 10);
            const cal = getValues('original_year_calendar') || 'gregorian';
            if (Number.isNaN(parsed)) {
              editionBatchPayload.original_year = null;
              editionBatchPayload.original_year_calendar = null;
            } else {
              editionBatchPayload.original_year = cal === 'bce' || parsed < 0 ? -Math.abs(parsed) : Math.abs(parsed);
              editionBatchPayload.original_year_calendar = cal === 'solar' && parsed > 0 ? 'solar' : 'gregorian';
            }
          }
        } else if (INT_FIELDS.includes(change.field)) {
          if (change.newValue === '(خالی)') {
            editionBatchPayload[change.field] = null;
          } else {
            const parsed = parseInt(parseFlexibleDigits(change.newValue), 10);
            editionBatchPayload[change.field] = Number.isNaN(parsed) ? null : parsed;
          }
        } else if (boolFields.includes(change.field)) {
          editionBatchPayload[change.field] = change.newValue === 'true' || change.newValue === 'بله';
        } else if (arrayFields.includes(change.field)) {
          const normalizeItem = (s: string) =>
            latinFields.includes(change.field) ? normalizeLatinText(s) : normalizeFarsi(s);
          editionBatchPayload[change.field] =
            change.newValue === '(خالی)'
              ? []
              : change.newValue.split(/[,،]/).map((s) => normalizeItem(s)).filter(Boolean);
        } else if (change.field === 'translated_from_language') {
          editionBatchPayload.translated_from_language = change.newRawValue || null;
        } else if (change.field === 'publisher') {
          editionBatchPayload.publisher = change.newValue === '(خالی)' ? null : canonicalizePublisher(change.newValue) || null;
        } else {
          editionBatchPayload[change.field] = change.newValue === '(خالی)' ? null : normalizeFarsi(change.newValue);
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
          const formData = getValues();
          refsToInsert = (formData.external_references || [])
            .filter((r) => isValidHttpUrl(r?.url))
            .map((r) => ({
              url: r.url.trim(),
              ref_type: r.ref_type || 'other',
              title: normalizeFarsi(r.title) || null,
            }));

          historyEntries.push({
            field_name: 'external_references',
            old_value: change.oldValue,
            new_value: change.newValue,
          });
        }
      }

      const { data: rpcRes, error: rpcErr } = await supabase.rpc('update_edition_direct', {
        p_edition_id: edition.id,
        p_work_updates: worksBatchPayload,
        p_edition_updates: editionBatchPayload,
        p_added_tags: addedTags,
        p_removed_tags: removedTags,
        p_update_refs: updateRefs,
        p_refs: refsToInsert,
        p_history: historyEntries,
      });

      if (rpcErr) throw rpcErr;
      if (!rpcRes?.success) {
        throw new Error(rpcRes?.error || 'خطا در اعمال تغییرات');
      }

      toast.success(`${formatPersianNumber(changes.length)} تغییر مستقیماً اعمال شد.`);
      invalidateCatalogQueries(queryClient);

      if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
      closeTimerRef.current = setTimeout(() => {
        reset();
        setShowOptional(false);
        onSubmitted?.();
        onClose();
      }, 1500);
    } catch (err) {
      const message = extractErrorMessage(err, 'خطای ناشناخته');
      toast.error(`خطا در اعمال تغییرات: ${message}`);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      onClose={onClose}
      title="ویرایش اثر"
      subtitle={edition.title_fa}
      maxWidth="max-w-3xl"
      headerActions={
        (!showConfirmation ? (
          <EditModalUndoButton
            control={control}
            originalValues={originalValues}
            onUndoAll={handleUndoAll}
          />
        ) : null) as never
      }
    >
      {/* ===== CONFIRMATION STEP ===== */}
      {showConfirmation ? (
        <div className="p-6">
          <h3 className="text-lg font-bold text-ink mb-4">تایید تغییرات</h3>
          <p className="text-sm text-ink-muted mb-4 tabular-nums">
            {formatPersianNumber(changes.length)} فیلد تغییر کرده است. لطفاً تایید کنید:
          </p>

          <div className="space-y-3 mb-6 max-h-80 overflow-y-auto">
            {changes.map(change => (
              <div key={change.field} className="border border-border-strong rounded-lg p-3">
                <div className="flex justify-between items-start mb-2">
                  <span className="font-bold text-ink text-sm">{change.label}</span>
                  <button
                    type="button"
                    onClick={() => {
                      handleUndoField(change.field);
                      const updated = calculateChanges(getValues());
                      setChanges(updated);
                      if (updated.length === 0) setShowConfirmation(false);
                    }}
                    className="text-xs text-warning hover:underline cursor-pointer"
                  >
                    برگرداندن
                  </button>
                </div>

                {change.field === 'tags' ? (
                  <div className="space-y-1 text-sm">
                    {change.addedTags && change.addedTags.length > 0 && (
                      <p className="text-success">اضافه شده: {change.addedTags.join('، ')}</p>
                    )}
                    {change.removedTags && change.removedTags.length > 0 && (
                      <p className="text-danger">حذف شده: {change.removedTags.join('، ')}</p>
                    )}
                  </div>
                ) : change.field === 'external_references' ? (
                  <div className="space-y-1 text-sm">
                    {change.addedRefs && change.addedRefs.length > 0 && (
                      <p className="text-success" dir="ltr">{change.addedRefs.join('، ')}</p>
                    )}
                    {change.removedRefs && change.removedRefs.length > 0 && (
                      <p className="text-danger" dir="ltr">{change.removedRefs.join('، ')}</p>
                    )}
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-sm">
                    <div className="p-2.5 bg-danger-soft rounded-lg border border-danger/20">
                      <p className="text-xs font-semibold text-danger mb-1">قبلی:</p>
                      <p className="text-ink break-words">{change.oldValue}</p>
                    </div>
                    <div className="p-2.5 bg-success-soft rounded-lg border border-success/20">
                      <p className="text-xs font-semibold text-success mb-1">جدید:</p>
                      <p className="text-ink break-words">{change.newValue}</p>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-border">
            <button
              type="button"
              onClick={() => setShowConfirmation(false)}
              className="min-h-[42px] px-4 py-2 bg-surface hover:bg-subtle border border-border-strong text-ink-muted hover:text-ink rounded-xl text-sm font-semibold transition-colors cursor-pointer"
            >
              بازگشت به ویرایش
            </button>
            <button
              type="button"
              onClick={onConfirmSubmit}
              disabled={submitting}
              className="min-h-[42px] px-6 py-2 bg-success text-accent-fg rounded-xl text-sm font-bold hover:opacity-90 disabled:opacity-50 transition-opacity cursor-pointer disabled:cursor-not-allowed"
            >
              {submitting ? 'در حال ثبت...' : 'تایید و اعمال تغییرات'}
            </button>
          </div>
        </div>
      ) : (
        /* ===== EDIT FORM ===== */
        <div>
          {hasStageProductions && (
            <div className="px-6 pt-6">
              <div className="p-4 sm:p-5 rounded-xl bg-subtle/40 border border-border">
                <ProductionsSection
                  edition={liveEdition}
                  user={user}
                  canModerate={canModerate}
                  embedded
                  onProductionChanged={handleProductionChanged}
                />
              </div>
            </div>
          )}

          <FormProvider {...methods}>
            <form
              noValidate
              onSubmit={(e) => {
                void handleSubmit(onPreviewChanges, handleInvalidEdit)(e);
              }}
              className="p-6 space-y-6"
            >
            <FormErrorSummary
              items={errorSummaryItems}
              focusTrigger={errorFocusTrigger}
              onBeforeFocusField={(fieldId) => {
                if (!EDIT_PRIMARY_FIELD_IDS.has(fieldId)) {
                  setShowOptional(true);
                }
              }}
            />
            <RequiredFields isCheckingDuplicate={false} lockedFields={{}} />

            <button
              type="button"
              aria-expanded={showOptional}
              onClick={() => setShowOptional(!showOptional)}
              className="w-full min-h-[42px] py-2 px-4 bg-subtle hover:bg-accent-soft border border-border rounded-xl text-sm font-medium text-ink-muted hover:text-ink transition-colors duration-150 inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <span>{showOptional ? 'بستن فیلدهای اختیاری' : 'فیلدهای اختیاری'}</span>
              <ChevronDown
                className={`w-4 h-4 transition-transform duration-150 ${showOptional ? 'rotate-180' : ''}`}
                strokeWidth={1.75}
                aria-hidden="true"
              />
            </button>

            {showOptional && <OptionalFields castWarning={castWarning} lockedFields={{}} />}

            <div>
              <label htmlFor="edit-synopsis" className="block text-sm font-semibold text-ink mb-1.5">خلاصه اثر</label>
              <textarea
                id="edit-synopsis"
                {...methods.register('synopsis')}
                rows={4}
                className="w-full px-3.5 py-2.5 border border-border-strong rounded-xl focus:border-accent focus:ring-2 focus:ring-accent/20 bg-surface text-ink placeholder:text-ink-muted transition-colors"
                placeholder="خلاصه‌ای از داستان..."
              />
              <FieldError id="synopsis-error" message={methods.formState.errors.synopsis?.message} />
            </div>

            {/* 🆕 WORK LINKING SECTION */}
            <div className="border-t border-border pt-4">
              <button
                type="button"
                aria-expanded={showLinkSection}
                onClick={() => setShowLinkSection(!showLinkSection)}
                className="w-full min-h-[42px] py-2 px-4 bg-subtle hover:bg-accent-soft border border-border rounded-xl text-sm font-medium text-ink-muted hover:text-ink transition-colors duration-150 flex items-center justify-between cursor-pointer"
              >
                <span>اتصال به نسخه‌های دیگر</span>
                <ChevronDown
                  className={`w-4 h-4 transition-transform duration-150 ${showLinkSection ? 'rotate-180' : ''}`}
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
              </button>

              {showLinkSection && (
                <div className="mt-3 p-4 bg-subtle/50 rounded-xl border border-border space-y-3">
                  {/* Current work info */}
                  <div className="p-3 bg-surface rounded-lg border border-border">
                    <p className="text-xs text-ink-muted mb-1">اثر فعلی:</p>
                    <p className="text-sm font-bold text-ink">
                      {edition.works?.original_title || edition.title_fa}
                      {edition.works?.playwright_fa && edition.works.playwright_fa.length > 0 && (
                        <span className="font-normal text-ink-muted">
                          {' '}— {edition.works.playwright_fa.join('، ')}
                        </span>
                      )}
                    </p>
                  </div>

                  {/* Search for another work */}
                  <div>
                    <label htmlFor="edit-link-work-search" className="block text-xs font-semibold text-ink-muted mb-1.5">
                      جستجوی اثر برای اتصال:
                    </label>
                    <div className="flex gap-2">
                      <input
                        id="edit-link-work-search"
                        type="text"
                        value={linkSearchTerm}
                        onChange={(e) => setLinkSearchTerm(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            handleLinkSearch();
                          }
                        }}
                        className="flex-1 min-h-[40px] px-3 py-2 border border-border-strong rounded-xl text-sm bg-surface text-ink placeholder:text-ink-muted focus:border-accent focus:ring-2 focus:ring-accent/20 transition-colors"
                        placeholder="عنوان اثر یا نام نویسنده..."
                      />
                      <button
                        type="button"
                        onClick={handleLinkSearch}
                        disabled={linkSearching || !linkSearchTerm.trim()}
                        className="min-h-[40px] px-4 py-2 bg-accent text-accent-fg rounded-xl text-sm font-semibold hover:bg-accent-hover disabled:opacity-50 transition-colors cursor-pointer disabled:cursor-not-allowed"
                      >
                        {linkSearching ? '…' : 'جست‌وجو'}
                      </button>
                    </div>
                  </div>

                  {/* Search results */}
                  {linkSearchResults.length > 0 && (
                    <div className="space-y-2">
                      <p className="text-xs text-ink-muted">نتایج یافت شده:</p>
                      {linkSearchResults.map(result => (
                        <div
                          key={result.id}
                          className="p-3 bg-surface rounded-lg border border-border hover:border-accent transition-colors"
                        >
                          <div className="flex justify-between items-start gap-3">
                            <div className="min-w-0">
                              <p className="text-sm font-bold text-ink">
                                {result.title_fa}
                              </p>
                              <p className="text-xs text-ink-muted mt-0.5 flex flex-wrap items-center gap-x-1.5">
                                {result.works?.playwright_fa?.length > 0 && (
                                  <span>{result.works.playwright_fa.join('، ')}</span>
                                )}
                                {result.works?.original_title && (
                                  <>
                                    {result.works?.playwright_fa?.length > 0 && <span aria-hidden="true">•</span>}
                                    <bdi dir="auto">{result.works.original_title}</bdi>
                                  </>
                                )}
                                {result.publisher && (
                                  <>
                                    {(result.works?.playwright_fa?.length > 0 || result.works?.original_title) && <span aria-hidden="true">•</span>}
                                    <span>{result.publisher}</span>
                                  </>
                                )}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => handleLinkToWork(result.works?.id, result.title_fa)}
                              disabled={linking}
                              className="shrink-0 min-h-[34px] px-3 py-1.5 bg-success text-accent-fg rounded-lg text-xs font-bold hover:opacity-90 disabled:opacity-50 transition-opacity cursor-pointer disabled:cursor-not-allowed"
                            >
                              {linking ? '…' : 'اتصال'}
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {linkSearchResults.length === 0 && linkSearchTerm.trim() && !linkSearching && (
                    <p className="text-xs text-ink-muted text-center py-2">
                      اثری یافت نشد.
                    </p>
                  )}
                </div>
              )}
            </div>

            {/* 🆕 Convert Play -> Collection Book & Extract Plays (published/printed plays only) */}
            {liveEdition.publication_status !== 'staged_unpublished' &&
              liveEdition.publication_status !== 'unproduced' && (
            <div className="border-t border-border pt-4">
              <button
                type="button"
                onClick={() => setShowExtractSection((prev) => !prev)}
                aria-expanded={showExtractSection}
                className="w-full min-h-[44px] flex items-center justify-between px-4 py-2.5 bg-subtle hover:bg-subtle/80 border border-border rounded-xl text-sm font-semibold text-ink transition-colors cursor-pointer"
              >
                <span className="inline-flex items-center gap-2">
                  <Layers className="w-4 h-4 text-accent" strokeWidth={1.75} aria-hidden="true" />
                  <span>تبدیل به کتاب مجموعه و استخراج نمایشنامه‌ها</span>
                </span>
                <ChevronDown
                  className={`w-4 h-4 text-ink-muted transition-transform duration-150 ${showExtractSection ? 'rotate-180' : ''}`}
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
              </button>

              {showExtractSection && (
                <div className="mt-3 p-4 rounded-xl bg-subtle/50 border border-border space-y-4">
                  <p className="text-xs text-ink-muted leading-relaxed">
                    اگر این اثر در واقع یک کتاب مجموعه با چند نمایشنامه است، عنوان هر نمایشنامه را در زیر وارد کنید تا به‌صورت خودکار یک کتاب مجموعه و کارت‌های مجزا برای هر نمایشنامه ساخته شود.
                  </p>

                  <div>
                    <label htmlFor="edit-extract-book-title" className="block text-xs font-semibold text-ink mb-1">
                      عنوان کتاب مجموعه
                    </label>
                    <input
                      id="edit-extract-book-title"
                      type="text"
                      value={extractBookTitle}
                      onChange={(e) => setExtractBookTitle(e.target.value)}
                      className="w-full min-h-[40px] px-3 py-2 text-sm border border-border-strong rounded-xl bg-surface text-ink focus:border-accent focus:ring-2 focus:ring-accent/20"
                    />
                  </div>

                  <label className="flex items-start gap-2.5 p-3 rounded-xl bg-warning-soft/50 border border-warning/30 text-xs cursor-pointer">
                    <input
                      type="checkbox"
                      checked={replaceCurrentEdition}
                      onChange={(e) => setReplaceCurrentEdition(e.target.checked)}
                      className="mt-0.5 accent-accent w-4 h-4"
                    />
                    <span className="text-ink leading-relaxed">
                      کارت فعلی («<strong>{edition.title_fa}</strong>») حذف و با نمایشنامه‌های مجزای زیر جایگزین شود (توصیه‌شده برای جلوگیری از تکرار).
                    </span>
                  </label>

                  <PlayItemsEditor
                    items={extractPlays}
                    onChange={setExtractPlays}
                    defaultPlaywright={defaultExtractAuthor}
                    defaultTranslator={defaultExtractTranslator}
                    defaultSourceLanguage={defaultExtractLang}
                    compact
                  />

                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={handleExtractFromEdition}
                      disabled={extracting}
                      className="min-h-[42px] inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-accent text-accent-fg text-sm font-bold hover:bg-accent-hover disabled:opacity-50 transition-colors cursor-pointer"
                    >
                      <Layers className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
                      <span>{extracting ? 'در حال تبدیل و ساخت کارت‌ها...' : 'تبدیل به مجموعه و ساخت کارت‌های مجزا'}</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
            )}

            {/* Submit */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-border">
              <button
                type="button"
                onClick={onClose}
                className="min-h-[44px] px-4 py-2.5 bg-surface hover:bg-subtle border border-border-strong text-ink-muted hover:text-ink rounded-xl text-sm font-semibold transition-colors cursor-pointer"
              >
                انصراف
              </button>
              <EditModalSubmitButton control={control} originalValues={originalValues} />
            </div>
            </form>
          </FormProvider>
        </div>
      )}
    </Modal>
  );
}