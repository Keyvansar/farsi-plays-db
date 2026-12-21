import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useForm, FormProvider, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useQueryClient } from '@tanstack/react-query';
import { BookOpen, ChevronDown, Library, ScrollText, Theater } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { formatPersianNumber, mirrorHorizontalInRTL, parseFlexibleDigits } from '../utils/bilingual';
import { editionSchema, type EditionFormData } from '../schemas/editionSchema';
import { useCastTotal } from '../hooks/useCastTotal';
import { useSubmitDraft } from '../hooks/useSubmitDraft';
import { useDuplicateDetection, type DuplicateMode } from '../hooks/useDuplicateDetection';
import { usePageMeta } from '../hooks/usePageMeta';
import { useUserRole } from '../hooks/useUserRole';
import {
  getUserRole,
  buildPayload,
  insertDirectly,
  insertNewEdition,
  queueNewEdition,
  updateExisting,
  queueCompletionSuggestions,
} from './submit/submitActions';
import RequiredFields from './submit/RequiredFields';
import OptionalFields from './submit/OptionalFields';
import DuplicateWarning from './submit/DuplicateWarning';
import CollectionSubmitForm from './submit/CollectionSubmitForm';
import StagedPlaySubmitForm from './submit/StagedPlaySubmitForm';
import UnproducedPlaySubmitForm from './submit/UnproducedPlaySubmitForm';
import FieldError from './ui/FieldError';
import FormErrorSummary from './ui/FormErrorSummary';
import { extractErrorMessage, extractFormErrorItems } from '../utils/formErrorUtils';
import { toast } from 'sonner';
import { invalidateCatalogQueries, invalidateModerationQueries } from '../utils/cacheInvalidation';

const SUBMIT_ERROR_ID_MAP: Record<string, string> = {
  synopsis: 'submit-synopsis',
  submitter_name: 'submit-guest-name',
  submitter_email: 'submit-guest-email',
};

const SUBMIT_PRIMARY_FIELD_IDS = new Set([
  'title_fa',
  'playwright_fa',
  'source_language',
  'translated_from_language',
  'translator_fa',
  'submit-synopsis',
  'submit-guest-name',
  'submit-guest-email',
]);

// Single source of truth for empty form values
const EMPTY_FORM_VALUES: EditionFormData = {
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

interface SubmitViewProps {
  user: { id?: string; email?: string; email_confirmed_at?: string | null } | null;
}

export default function SubmitView({ user }: SubmitViewProps) {
  const queryClient = useQueryClient();
  const { canModerate: roleCanModerate, isLoading: roleLoading } = useUserRole(user);

  const [prefillPerson] = useState<{
    name: string;
    latin: string;
    role: 'playwright' | 'translator';
  } | null>(() => {
    if (typeof window === 'undefined') return null;
    const params = new URLSearchParams(window.location.search);
    const name = params.get('person')?.trim() || '';
    if (!name) return null;
    const latin = params.get('personLatin')?.trim() || '';
    const roleParam = params.get('personRole')?.trim();
    const role: 'playwright' | 'translator' = roleParam === 'translator' ? 'translator' : 'playwright';
    return { name, latin, role };
  });

  const methods = useForm<EditionFormData>({
    resolver: zodResolver(editionSchema) as never,
    defaultValues: EMPTY_FORM_VALUES,
  });

  const { handleSubmit, watch, reset, setValue, control, getValues } = methods;

  // ===== HOOKS =====
  usePageMeta({
    title: 'ثبت اثر جدید',
    description: 'افزودن نمایشنامه، مجموعه نمایشنامه یا اجرای صحنه‌ای جدید به بانک اطلاعات نمایشنامه‌های فارسی.',
  });
  useCastTotal(control, setValue);

  const draft = useSubmitDraft(watch, reset, EMPTY_FORM_VALUES);

  const prefillAppliedRef = useRef(false);
  useEffect(() => {
    if (!prefillPerson || prefillAppliedRef.current) return;
    const current = getValues();
    if (current.title_fa?.trim() || current.playwright_fa?.trim() || current.translator_fa?.trim()) {
      prefillAppliedRef.current = true;
      return;
    }
    prefillAppliedRef.current = true;
    if (prefillPerson.role === 'translator') {
      setValue('source_language', 'en');
      setValue('translator_fa', prefillPerson.name);
      if (prefillPerson.latin) setValue('translator_latin', prefillPerson.latin);
    } else {
      setValue('playwright_fa', prefillPerson.name);
      if (prefillPerson.latin) setValue('playwright_latin', prefillPerson.latin);
    }
  }, [prefillPerson, getValues, setValue]);

  const watchedTitle = useWatch({ control, name: 'title_fa' });
  const dup = useDuplicateDetection(watchedTitle);

  // ===== UI STATE =====
  const [submitKind, setSubmitKind] = useState<'single' | 'collection' | 'staged' | 'unproduced'>(() => {
    if (typeof window === 'undefined') return 'single';
    const kind = new URLSearchParams(window.location.search).get('kind');
    if (kind === 'collection' || kind === 'staged' || kind === 'unproduced') return kind;
    return 'single';
  });
  const [showOptional, setShowOptional] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [lastSubmitTime, setLastSubmitTime] = useState(0);
  const [errorFocusTrigger, setErrorFocusTrigger] = useState(0);
  const singleTabRef = useRef<HTMLButtonElement>(null);
  const collectionTabRef = useRef<HTMLButtonElement>(null);
  const stagedTabRef = useRef<HTMLButtonElement>(null);
  const unproducedTabRef = useRef<HTMLButtonElement>(null);
  const modeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const resetTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const errorSummaryItems = extractFormErrorItems(methods.formState.errors, SUBMIT_ERROR_ID_MAP);

  const handleInvalidSubmit = (errors: typeof methods.formState.errors) => {
    const items = extractFormErrorItems(errors, SUBMIT_ERROR_ID_MAP);
    if (items.some((item) => !SUBMIT_PRIMARY_FIELD_IDS.has(item.fieldId))) {
      setShowOptional(true);
    }
    setErrorFocusTrigger((prev) => prev + 1);
  };

  const handleSubmitKindKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    const kinds: Array<'single' | 'collection' | 'staged' | 'unproduced'> = [
      'single',
      'collection',
      'staged',
      'unproduced',
    ];
    const refs = {
      single: singleTabRef,
      collection: collectionTabRef,
      staged: stagedTabRef,
      unproduced: unproducedTabRef,
    };
    const idx = kinds.indexOf(submitKind);
    const action = mirrorHorizontalInRTL(e.key, e.currentTarget);
    let nextKind: 'single' | 'collection' | 'staged' | 'unproduced' | null = null;
    if (action === 'next') {
      nextKind = kinds[(idx + 1) % kinds.length];
    } else if (action === 'prev') {
      nextKind = kinds[(idx - 1 + kinds.length) % kinds.length];
    } else if (e.key === 'Home') {
      nextKind = 'single';
    } else if (e.key === 'End') {
      nextKind = 'unproduced';
    }
    if (!nextKind) return;
    e.preventDefault();
    setSubmitKind(nextKind);
    refs[nextKind].current?.focus();
  };

  useEffect(() => {
    return () => {
      if (modeTimerRef.current) clearTimeout(modeTimerRef.current);
      if (resetTimerRef.current) clearTimeout(resetTimerRef.current);
    };
  }, []);

  // ===== CAST MISMATCH WARNING =====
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

  // ===== 🆕 AUTO-FILL original_title FOR PERSIAN WORKS (respects manual edits) =====
  const sourceLanguage = useWatch({ control, name: 'source_language' });
  const titleFa = watchedTitle;

  // 🛛 FIX: Detect if user manually edited original_title
  const isOriginalTitleDirty = !!methods.formState.dirtyFields.original_title;

  useEffect(() => {
    if (
      sourceLanguage === 'fa' &&
      titleFa &&
      !dup.lockedFields.original_title &&
      !isOriginalTitleDirty // Only auto-fill if user hasn't manually edited
    ) {
      setValue('original_title', titleFa, { shouldDirty: false });
    }
  }, [sourceLanguage, titleFa, dup.lockedFields.original_title, isOriginalTitleDirty, setValue]);

  // ===== MODE CHANGE HANDLER =====
  const handleModeChange = (mode: DuplicateMode) => {
    dup.handleModeChange(mode);

    if (mode === 'complete' && dup.selectedMergeTarget) {
      const ed = dup.selectedMergeTarget;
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

      const locks = {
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
      dup.setLockedFields(locks);

      const resolvedCalendar: 'solar' | 'gregorian' | 'bce' =
        ed.original_year != null && ed.original_year < 0
          ? 'bce'
          : ed.original_year_calendar || (work?.source_language === 'fa' ? 'solar' : 'gregorian');

      draft.blockSave();
      reset({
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
      });
      if (modeTimerRef.current) clearTimeout(modeTimerRef.current);
      modeTimerRef.current = setTimeout(() => draft.unblockSave(), 1200);
      setShowOptional(true);

    } else if (mode === 'new_edition' && dup.selectedMergeTarget) {
      const work = dup.selectedMergeTarget.works;
      dup.setLockedFields({});

      draft.blockSave();
      reset({
        ...EMPTY_FORM_VALUES,
        playwright_fa: work?.playwright_fa?.join(', ') || '',
        playwright_latin: work?.playwright_latin?.join(', ') || '',
        source_language: work?.source_language || 'fa',
        original_title: work?.original_title || '',
        title_en: work?.title_en || '',
        alternative_titles: work?.alternative_titles?.join('، ') || '',
      });
      if (modeTimerRef.current) clearTimeout(modeTimerRef.current);
      modeTimerRef.current = setTimeout(() => draft.unblockSave(), 1200);
      setShowOptional(true);

    } else {
      dup.setLockedFields({});
    }
  };

  // ===== SUBMIT =====
  const onSubmit = async (formData: EditionFormData) => {
    const now = Date.now();
    if (now - lastSubmitTime < 10000) {
      toast.error('لطفاً چند ثانیه صبر کنید و دوباره تلاش کنید.');
      return;
    }
    setSubmitting(true);
    draft.blockSave();

    try {
      const p = buildPayload(formData);
      let canModerate = roleCanModerate;
      if (user && roleLoading) {
        const role = await getUserRole(user);
        canModerate = role === 'moderator' || role === 'admin';
      }

      // NEW EDITION MODE
      if (dup.isNewEdition && dup.selectedMergeTarget) {
        const existingWorkId = dup.selectedMergeTarget.works?.id;
        if (!existingWorkId) throw new Error('Work ID not found');

        if (canModerate) {
          await insertNewEdition(p, existingWorkId);
          invalidateCatalogQueries(queryClient);
          toast.success('نسخه جدید با موفقیت ثبت و تایید شد.');
        } else {
          await queueNewEdition(p, existingWorkId, user);
          invalidateModerationQueries(queryClient);
          toast.success('نسخه جدید برای بررسی ثبت شد.');
        }

        // COMPLETE EXISTING RECORD MODE
      } else if (dup.isCompletingDuplicate && dup.selectedMergeTarget) {
        if (canModerate) {
          await updateExisting(p, dup.selectedMergeTarget);
          invalidateCatalogQueries(queryClient);
          toast.success('اثر موجود با موفقیت تکمیل شد.');
        } else {
          await queueCompletionSuggestions(p, dup.selectedMergeTarget, dup.lockedFields, user);
          invalidateModerationQueries(queryClient);
          toast.success('پیشنهادهای تکمیل اثر برای بررسی ثبت شد.');
        }

        // NEW SUBMISSION MODE
      } else if (canModerate) {
        await insertDirectly(p);
        invalidateCatalogQueries(queryClient);
        toast.success('اثر با موفقیت ثبت و تایید شد.');
      } else {
        if (!supabase) throw new Error('اتصال به پایگاه داده برقرار نیست');
        const { error: qErr } = await supabase.from('pending_submissions').insert({
          action_type: 'new_submission',
          submitted_by: user?.id || null,
          payload: p,
        });
        if (qErr) throw qErr;
        invalidateModerationQueries(queryClient);
        toast.success('اثر شما برای بررسی ثبت شد. پس از تایید ویراستاران منتشر خواهد شد.');
      }

      setLastSubmitTime(Date.now());
      draft.deleteDraft();
      dup.resetDuplicateState();

      if (resetTimerRef.current) clearTimeout(resetTimerRef.current);
      resetTimerRef.current = setTimeout(() => {
        draft.clearDraft();
        setShowOptional(false);
        draft.reEnableSave();
      }, 1500);

    } catch (err) {
      console.error('Submission error:', err);
      const message = extractErrorMessage(err, 'خطای ناشناخته');
      toast.error(`خطا در ثبت اثر: ${message}`);
      draft.unblockSave();
    } finally {
      setSubmitting(false);
    }
  };

  // ===== CLEAR FORM =====
  const handleClearForm = () => {
    draft.clearDraft();
    dup.resetDuplicateState();
    setShowOptional(false);
    toast.info('فرم پاک شد.');
  };

  return (
    <main className="max-w-3xl mx-auto" dir="rtl">
      <div className="surface-card rounded-2xl p-6 sm:p-8">
        <h1 className="text-2xl font-bold text-ink mb-2">ثبت اثر جدید</h1>
        <p className="text-sm text-ink-muted mb-5">
          {user
            ? 'نوع اثر را انتخاب کنید و اطلاعات را وارد نمایید. فیلدهای ستاره‌دار الزامی هستند.'
            : 'شما به عنوان مهمان ثبت می‌کنید؛ اثر پس از بررسی ویراستاران منتشر خواهد شد.'}
        </p>

        {/* Segmented mode selector: Single Play vs Collection Book vs Staged vs Unproduced */}
        <div
          className="grid grid-cols-2 sm:grid-cols-4 gap-2 p-1 bg-subtle rounded-xl border border-border mb-6"
          role="tablist"
          aria-label="نوع ثبت اثر"
        >
          <button
            ref={singleTabRef}
            id="submit-tab-single"
            type="button"
            role="tab"
            aria-selected={submitKind === 'single'}
            aria-controls="submit-panel-single"
            tabIndex={submitKind === 'single' ? 0 : -1}
            onClick={() => setSubmitKind('single')}
            onKeyDown={handleSubmitKindKeyDown}
            className={`min-h-[42px] inline-flex items-center justify-center gap-1.5 px-2 rounded-lg text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
              submitKind === 'single'
                ? 'bg-surface text-accent shadow-sm'
                : 'text-ink-muted hover:text-ink'
            }`}
          >
            <BookOpen className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
            <span>تک‌نمایشنامه</span>
          </button>
          <button
            ref={collectionTabRef}
            id="submit-tab-collection"
            type="button"
            role="tab"
            aria-selected={submitKind === 'collection'}
            aria-controls="submit-panel-collection"
            tabIndex={submitKind === 'collection' ? 0 : -1}
            onClick={() => setSubmitKind('collection')}
            onKeyDown={handleSubmitKindKeyDown}
            className={`min-h-[42px] inline-flex items-center justify-center gap-1.5 px-2 rounded-lg text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
              submitKind === 'collection'
                ? 'bg-surface text-accent shadow-sm'
                : 'text-ink-muted hover:text-ink'
            }`}
          >
            <Library className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
            <span>کتاب مجموعه</span>
          </button>
          <button
            ref={stagedTabRef}
            id="submit-tab-staged"
            type="button"
            role="tab"
            aria-selected={submitKind === 'staged'}
            aria-controls="submit-panel-staged"
            tabIndex={submitKind === 'staged' ? 0 : -1}
            onClick={() => setSubmitKind('staged')}
            onKeyDown={handleSubmitKindKeyDown}
            className={`min-h-[42px] inline-flex items-center justify-center gap-1.5 px-2 rounded-lg text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
              submitKind === 'staged'
                ? 'bg-surface text-accent shadow-sm'
                : 'text-ink-muted hover:text-ink'
            }`}
          >
            <Theater className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
            <span>اجراشدهٔ چاپ‌نشده</span>
          </button>
          <button
            ref={unproducedTabRef}
            id="submit-tab-unproduced"
            type="button"
            role="tab"
            aria-selected={submitKind === 'unproduced'}
            aria-controls="submit-panel-unproduced"
            tabIndex={submitKind === 'unproduced' ? 0 : -1}
            onClick={() => setSubmitKind('unproduced')}
            onKeyDown={handleSubmitKindKeyDown}
            className={`min-h-[42px] inline-flex items-center justify-center gap-1.5 px-2 rounded-lg text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
              submitKind === 'unproduced'
                ? 'bg-surface text-accent shadow-sm'
                : 'text-ink-muted hover:text-ink'
            }`}
          >
            <ScrollText className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
            <span>اجرانشده (ویترین)</span>
          </button>
        </div>

        {submitKind === 'collection' ? (
          <div id="submit-panel-collection" role="tabpanel" aria-labelledby="submit-tab-collection">
            <CollectionSubmitForm user={user} canModerate={roleCanModerate} />
          </div>
        ) : submitKind === 'staged' ? (
          <div id="submit-panel-staged" role="tabpanel" aria-labelledby="submit-tab-staged">
            <StagedPlaySubmitForm user={user} canModerate={roleCanModerate} prefillPerson={prefillPerson} />
          </div>
        ) : submitKind === 'unproduced' ? (
          <div id="submit-panel-unproduced" role="tabpanel" aria-labelledby="submit-tab-unproduced">
            <UnproducedPlaySubmitForm user={user} canModerate={roleCanModerate} prefillPerson={prefillPerson} />
          </div>
        ) : (
          <div id="submit-panel-single" role="tabpanel" aria-labelledby="submit-tab-single">
        {/* Duplicate Warning */}
        {(dup.isCheckingDuplicate || dup.duplicateMatches.length > 0) && (
          <DuplicateWarning
            matches={dup.duplicateMatches}
            selectedMatch={dup.selectedMergeTarget}
            onSelect={dup.handleSelectMatch}
            isChecking={dup.isCheckingDuplicate}
            isCompleting={dup.isCompletingDuplicate}
            isNewEdition={dup.isNewEdition}
            onChange={handleModeChange}
          />
        )}

        <FormProvider {...methods}>
          <form
            noValidate
            onSubmit={(e) => {
              void handleSubmit(onSubmit, handleInvalidSubmit)(e);
            }}
            className="space-y-6"
          >
            <FormErrorSummary
              items={errorSummaryItems}
              focusTrigger={errorFocusTrigger}
              onBeforeFocusField={(fieldId) => {
                if (!SUBMIT_PRIMARY_FIELD_IDS.has(fieldId)) {
                  setShowOptional(true);
                }
              }}
            />

            {/* 🆕 Visual indicator: new edition linking */}
            {dup.isNewEdition && dup.selectedMergeTarget && (
              <div className="p-4 bg-success-soft border border-success/30 rounded-xl">
                <p className="text-sm font-bold text-success">
                  این نسخه به اثر زیر متصل خواهد شد:
                </p>
                <p className="text-sm text-success mt-1">
                  «{dup.selectedMergeTarget.title_fa}»
                  {dup.selectedMergeTarget.works?.playwright_fa && dup.selectedMergeTarget.works.playwright_fa.length > 0 && (
                    <span> — {dup.selectedMergeTarget.works.playwright_fa.join('، ')}</span>
                  )}
                </p>
                <p className="text-xs text-success mt-1">
                  اطلاعات نویسنده و زبان اصلی از اثر موجود کپی شده است.
                  فقط اطلاعات نسخه جدید (مترجم، ناشر، سال و...) را وارد کنید.
                </p>
              </div>
            )}

            {/* 🆕 Visual indicator: complete mode */}
            {dup.isCompletingDuplicate && dup.selectedMergeTarget && (
              <div className="p-4 bg-accent-soft border border-accent/30 rounded-xl">
                <p className="text-sm font-bold text-accent">
                  در حال تکمیل رکورد: «{dup.selectedMergeTarget.title_fa}»
                </p>
                <p className="text-xs text-accent mt-1">
                  فیلدهای پُر شده قفل هستند. فقط فیلدهای خالی را تکمیل کنید.
                </p>
              </div>
            )}

            <RequiredFields isCheckingDuplicate={dup.isCheckingDuplicate} lockedFields={dup.lockedFields} />

            <div>
              <label htmlFor="submit-synopsis" className="block text-sm font-semibold text-ink mb-1.5">خلاصه اثر</label>
              <textarea
                id="submit-synopsis"
                {...methods.register('synopsis')}
                rows={4}
                disabled={!!dup.lockedFields.synopsis}
                className={`w-full px-3.5 py-2.5 border border-border-strong rounded-xl focus:border-accent focus:ring-2 focus:ring-accent/20 placeholder:text-ink-muted transition-colors ${dup.lockedFields.synopsis ? 'bg-subtle text-ink-muted cursor-not-allowed' : 'bg-surface text-ink'}`}
                placeholder="خلاصه‌ای از داستان..."
              />
              <FieldError id="synopsis-error" message={methods.formState.errors.synopsis?.message} />
            </div>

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

            {showOptional && <OptionalFields castWarning={castWarning} lockedFields={dup.lockedFields} />}

            {/* Guest attribution */}
            {!user && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-4 bg-warning-soft border border-warning/25 rounded-xl">
                <div>
                  <label htmlFor="submit-guest-name" className="block text-sm font-semibold text-ink mb-1.5">نام شما (اختیاری)</label>
                  <input
                    id="submit-guest-name"
                    type="text"
                    {...methods.register('submitter_name')}
                    className="w-full min-h-[44px] px-3.5 py-2.5 border border-border-strong rounded-xl bg-surface text-ink placeholder:text-ink-muted focus:border-accent focus:ring-2 focus:ring-accent/20 transition-colors"
                    placeholder="نام و نام خانوادگی"
                  />
                </div>
                <div>
                  <label htmlFor="submit-guest-email" className="block text-sm font-semibold text-ink mb-1.5">ایمیل شما (اختیاری)</label>
                  <input
                    id="submit-guest-email"
                    type="email"
                    {...methods.register('submitter_email')}
                    className="w-full min-h-[44px] px-3.5 py-2.5 border border-border-strong rounded-xl bg-surface text-ink placeholder:text-ink-muted focus:border-accent focus:ring-2 focus:ring-accent/20 transition-colors"
                    placeholder="example@email.com"
                    dir="ltr"
                  />
                </div>
              </div>
            )}

            {/* Actions */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-border">
              <button
                type="button"
                onClick={handleClearForm}
                className="min-h-[44px] px-4 py-2.5 bg-surface hover:bg-subtle border border-border-strong text-ink-muted hover:text-ink rounded-xl text-sm font-semibold transition-colors cursor-pointer"
              >
                پاک کردن فرم
              </button>
              <button
                type="submit"
                disabled={submitting || dup.isCheckingDuplicate}
                className="min-h-[44px] px-7 py-2.5 bg-accent text-accent-fg rounded-xl text-sm font-bold hover:bg-accent-hover disabled:opacity-50 transition-colors cursor-pointer disabled:cursor-not-allowed"
              >
                {submitting
                  ? 'در حال ثبت...'
                  : dup.isCompletingDuplicate
                    ? 'تکمیل اثر موجود'
                    : dup.isNewEdition
                      ? 'ثبت نسخه جدید'
                      : 'ثبت اثر'}
              </button>
            </div>
          </form>
        </FormProvider>
          </div>
        )}
      </div>
    </main>
  );
}