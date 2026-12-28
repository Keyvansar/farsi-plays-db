import { useEffect, useRef, useState } from 'react';
import { useForm, useFieldArray, FormProvider, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { stagedPlaySchema, type StagedPlayFormData } from '../../schemas/stagedPlaySchema';
import { useCastTotal } from '../../hooks/useCastTotal';
import { useDuplicateDetection } from '../../hooks/useDuplicateDetection';
import { usePersonSuggestions, useResolvedLatinNames } from '../../hooks/usePersonSuggestions';
import { readStoredDraft, removeStoredDraft, useAutoSaveDraft } from '../../hooks/useSubmitDraft';
import { createStagedPlayDirect, queueStagedPlay } from './submitActions';
import { invalidateCatalogQueries, invalidateModerationQueries } from '../../utils/cacheInvalidation';
import { extractErrorMessage, extractFormErrorItems } from '../../utils/formErrorUtils';
import TagsSection from './TagsSection';
import FieldError from '../ui/FieldError';
import FormErrorSummary from '../ui/FormErrorSummary';
import {
  PlaySubmitCastGrid,
  PlaySubmitDraftBanner,
  PlaySubmitGuestAttribution,
  PlaySubmitIdentitySection,
  PlaySubmitModeBanner,
} from './PlaySubmitSharedSections';
import StagedProductionsListSection from './StagedProductionsListSection';

const STAGED_DRAFT_KEY = 'farsi_plays_staged_draft_v1';

const STAGED_ERROR_ID_MAP: Record<string, string> = {
  title_fa: 'staged-title-fa',
  playwright_fa: 'staged-playwright-fa',
  translator_fa: 'staged-translator-fa',
  original_year: 'staged-orig-year',
  duration_minutes: 'staged-duration',
  submitter_email: 'staged-guest-email',
};

interface StagedPlaySubmitFormProps {
  user: { id?: string; email?: string; email_confirmed_at?: string | null } | null;
  canModerate: boolean;
  prefillPerson?: { name: string; latin?: string; role: 'playwright' | 'translator' } | null;
}

const EMPTY_PRODUCTION = {
  director_fa: '',
  cast_fa: '',
  crew: [] as Array<{ role: string; name: string }>,
  venue: '',
  city: '',
  year_solar: '',
  year_gregorian: '',
  theater_group: '',
  festival: '',
  source_url: '',
  notes: '',
  is_premiere: false,
};

const EMPTY_STAGED_VALUES: StagedPlayFormData = {
  title_fa: '',
  playwright_fa: '',
  playwright_latin: '',
  source_language: 'fa',
  translator_fa: '',
  translator_latin: '',
  original_title: '',
  title_en: '',
  alternative_titles: '',
  original_year: '',
  original_year_calendar: 'solar',
  cast_men: '',
  cast_women: '',
  cast_nonspecific: '',
  cast_total: '',
  cast_unknown: false,
  duration_minutes: '',
  synopsis: '',
  tags: [],
  productions: [{ ...EMPTY_PRODUCTION, is_premiere: true }],
  submitter_name: '',
  submitter_email: '',
};

const INPUT_CLASS =
  'w-full min-h-[44px] sm:min-h-[42px] px-3 py-2 border border-border-strong rounded-xl text-sm bg-surface dark:bg-canvas/65 text-ink placeholder:text-ink-muted focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/25 transition-colors';

function readStagedDraft(): { values: StagedPlayFormData; restored: boolean } {
  const parsed = readStoredDraft<StagedPlayFormData>(STAGED_DRAFT_KEY);
  if (parsed && (parsed.title_fa || parsed.playwright_fa || parsed.productions?.[0]?.director_fa)) {
    return {
      restored: true,
      values: {
        ...EMPTY_STAGED_VALUES,
        ...parsed,
        submitter_name: '',
        submitter_email: '',
        productions:
          Array.isArray(parsed.productions) && parsed.productions.length > 0
            ? parsed.productions.map((p, idx) => ({
                ...EMPTY_PRODUCTION,
                ...p,
                is_premiere: idx === 0,
              }))
            : [{ ...EMPTY_PRODUCTION, is_premiere: true }],
      },
    };
  }
  return { values: EMPTY_STAGED_VALUES, restored: false };
}

export default function StagedPlaySubmitForm({
  user,
  canModerate,
  prefillPerson = null,
}: StagedPlaySubmitFormProps) {
  const queryClient = useQueryClient();
  const [initialDraft] = useState(readStagedDraft);
  const [submitting, setSubmitting] = useState(false);
  const [draftRestored, setDraftRestored] = useState(initialDraft.restored);
  const [errorFocusTrigger, setErrorFocusTrigger] = useState(0);
  const skipNextSaveRef = useRef(false);

  const isEmailConfirmed = Boolean(user?.email_confirmed_at);
  const canPublishDirect = canModerate || (Boolean(user) && isEmailConfirmed);

  const defaultValues = (() => {
    if (initialDraft.restored || !prefillPerson) return initialDraft.values;
    if (prefillPerson.role === 'translator') {
      return {
        ...initialDraft.values,
        source_language: 'en',
        translator_fa: prefillPerson.name,
        translator_latin: prefillPerson.latin || '',
      };
    }
    return {
      ...initialDraft.values,
      playwright_fa: prefillPerson.name,
      playwright_latin: prefillPerson.latin || '',
    };
  })();

  const methods = useForm<StagedPlayFormData>({
    resolver: zodResolver(stagedPlaySchema) as never,
    defaultValues,
  });

  const {
    register,
    control,
    handleSubmit,
    setValue,
    reset,
    formState: { errors },
  } = methods;

  useCastTotal(control as never, setValue as never);

  const { fields, append, remove } = useFieldArray({
    control,
    name: 'productions',
  });

  const watchedTitle = useWatch({ control, name: 'title_fa' });
  const sourceLanguage = useWatch({ control, name: 'source_language' });
  const playwrightFa = useWatch({ control, name: 'playwright_fa' });
  const playwrightLatin = useWatch({ control, name: 'playwright_latin' });
  const translatorFa = useWatch({ control, name: 'translator_fa' });
  const translatorLatin = useWatch({ control, name: 'translator_latin' });
  const castUnknown = useWatch({ control, name: 'cast_unknown' });
  const watchedProductions = useWatch({ control, name: 'productions' }) || [];
  const allFormValues = useWatch({ control });

  const dup = useDuplicateDetection(watchedTitle);
  const playwrightSuggestions = usePersonSuggestions('playwright');
  const translatorSuggestions = usePersonSuggestions('translator');
  const playwrightLatinLookup = useResolvedLatinNames(playwrightFa, 'playwright');
  const translatorLatinLookup = useResolvedLatinNames(
    sourceLanguage !== 'fa' ? translatorFa : '',
    'translator'
  );
  const lastAutoLatinRef = useRef('');
  const lastAutoTranslatorLatinRef = useRef('');

  useAutoSaveDraft({
    storageKey: STAGED_DRAFT_KEY,
    value: allFormValues,
    hasContent: Boolean(
      allFormValues.title_fa?.trim() ||
        allFormValues.playwright_fa?.trim() ||
        allFormValues.synopsis?.trim() ||
        allFormValues.productions?.some(
          (p) => p?.director_fa?.trim() || p?.venue?.trim() || p?.city?.trim()
        )
    ),
    skipNextSaveRef,
  });

  const clearStagedDraft = () => {
    removeStoredDraft(STAGED_DRAFT_KEY);
    setDraftRestored(false);
  };

  const resetEntireForm = (toastMessage?: string) => {
    clearStagedDraft();
    lastAutoLatinRef.current = '';
    lastAutoTranslatorLatinRef.current = '';
    skipNextSaveRef.current = true;
    reset(EMPTY_STAGED_VALUES);
    if (toastMessage) toast.info(toastMessage);
  };

  useEffect(() => {
    const currentLatin = methods.getValues('playwright_latin') || '';
    if (playwrightLatinLookup.latinJoined) {
      if (!currentLatin || currentLatin === lastAutoLatinRef.current) {
        setValue('playwright_latin', playwrightLatinLookup.latinJoined, { shouldDirty: false });
        lastAutoLatinRef.current = playwrightLatinLookup.latinJoined;
      }
    } else if (lastAutoLatinRef.current && currentLatin === lastAutoLatinRef.current) {
      setValue('playwright_latin', '', { shouldDirty: false });
      lastAutoLatinRef.current = '';
    }
  }, [methods, playwrightLatinLookup.latinJoined, setValue]);

  useEffect(() => {
    const currentLatin = methods.getValues('translator_latin') || '';
    if (sourceLanguage !== 'fa' && translatorLatinLookup.latinJoined) {
      if (!currentLatin || currentLatin === lastAutoTranslatorLatinRef.current) {
        setValue('translator_latin', translatorLatinLookup.latinJoined, { shouldDirty: false });
        lastAutoTranslatorLatinRef.current = translatorLatinLookup.latinJoined;
      }
    } else if (lastAutoTranslatorLatinRef.current && currentLatin === lastAutoTranslatorLatinRef.current) {
      setValue('translator_latin', '', { shouldDirty: false });
      lastAutoTranslatorLatinRef.current = '';
    }
  }, [methods, sourceLanguage, translatorLatinLookup.latinJoined, setValue]);

  const errorSummaryItems = extractFormErrorItems(errors, STAGED_ERROR_ID_MAP);

  const onSubmit = async (formData: StagedPlayFormData) => {
    if (submitting) return;
    setSubmitting(true);
    try {
      if (canPublishDirect) {
        const res = await createStagedPlayDirect(formData);
        invalidateCatalogQueries(queryClient);
        if (res.is_verified) {
          toast.success('نمایشنامهٔ اجراشده با موفقیت ثبت و تأیید شد.');
        } else {
          toast.success('نمایشنامهٔ اجراشده با برچسب «تأییدنشده» در کاتالوگ منتشر شد.');
        }
      } else {
        await queueStagedPlay(formData, user);
        invalidateModerationQueries(queryClient);
        toast.success('پیشنهاد شما برای بررسی ویراستاران ثبت شد.');
      }
      resetEntireForm();
    } catch (err) {
      console.error('Staged play submit error:', err);
      const message = extractErrorMessage(err, 'خطای ناشناخته');
      toast.error(`خطا در ثبت نمایشنامهٔ اجراشده: ${message}`);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <FormProvider {...methods}>
      <form
        noValidate
        onSubmit={(e) => {
          void handleSubmit(onSubmit, () => {
            setErrorFocusTrigger((prev) => prev + 1);
          })(e);
        }}
        className="space-y-6"
      >
        <FormErrorSummary items={errorSummaryItems} focusTrigger={errorFocusTrigger} />

        {draftRestored && (
          <PlaySubmitDraftBanner onClearDraft={() => resetEntireForm('پیش‌نویس پاک شد.')} />
        )}

        <PlaySubmitModeBanner
          variant="staged"
          canModerate={canModerate}
          canPublishDirect={canPublishDirect}
          hasUser={Boolean(user)}
        />

        <PlaySubmitIdentitySection
          idPrefix="staged"
          sourceLanguage={sourceLanguage}
          playwrightLatin={playwrightLatin}
          translatorLatin={translatorLatin}
          playwrightSuggestions={playwrightSuggestions}
          translatorSuggestions={translatorSuggestions}
          playwrightLatinAutoJoined={playwrightLatinLookup.latinJoined}
          translatorLatinAutoJoined={translatorLatinLookup.latinJoined}
          isCheckingDuplicate={dup.isCheckingDuplicate}
          duplicateMatches={dup.duplicateMatches}
          duplicateWarningText="آثار مشابهی در پایگاه داده یافت شد (اگر قصد افزودن بازتولید یا اجرای جدید به اثر موجود را دارید، از صفحهٔ همان اثر اقدام کنید):"
          playwrightLatinPlaceholder="e.g. Amir Reza Koohestani"
          yearPlaceholder="مثلاً ۱۴۰۱"
        />

        <StagedProductionsListSection
          fields={fields}
          watchedProductions={watchedProductions}
          onAddProduction={() => append({ ...EMPTY_PRODUCTION, is_premiere: false })}
          onRemoveProduction={remove}
        />

        <section className="space-y-4">
          <h2 className="text-sm font-bold text-ink border-b border-border pb-2">
            ۳. بازیگران، زمان اجرا و خلاصه (اختیاری)
          </h2>

          <PlaySubmitCastGrid idPrefix="staged" disabled={Boolean(castUnknown)} />

          <div className="max-w-xs">
            <label htmlFor="staged-duration" className="block text-sm font-semibold text-ink mb-1.5">
              مدت زمان اجرا (دقیقه)
            </label>
            <input
              id="staged-duration"
              type="text"
              inputMode="numeric"
              dir="ltr"
              {...register('duration_minutes')}
              className={`${INPUT_CLASS} tabular-nums text-center`}
              placeholder="مثلاً ۷۰"
            />
            <FieldError id="staged-duration-error" message={errors.duration_minutes?.message} />
          </div>

          <div>
            <label htmlFor="staged-synopsis" className="block text-sm font-semibold text-ink mb-1.5">
              خلاصه نمایشنامه
            </label>
            <textarea
              id="staged-synopsis"
              rows={3}
              {...register('synopsis')}
              className="w-full px-3.5 py-2.5 border border-border-strong rounded-xl bg-surface dark:bg-canvas/65 text-ink text-sm placeholder:text-ink-muted focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/25"
              placeholder="خلاصه‌ای کوتاه از داستان یا موضوع نمایش…"
            />
          </div>

          <TagsSection />
        </section>

        {!user && <PlaySubmitGuestAttribution idPrefix="staged" />}

        <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-3 pt-4 border-t border-border">
          <button
            type="button"
            onClick={() => resetEntireForm('فرم پاک شد.')}
            className="w-full sm:w-auto min-h-[44px] px-4 py-2.5 bg-surface dark:bg-elevated hover:bg-subtle border border-border-strong text-ink-muted hover:text-ink rounded-xl text-sm font-semibold transition-colors cursor-pointer"
          >
            پاک کردن فرم
          </button>

          <button
            type="submit"
            disabled={submitting}
            className="w-full sm:w-auto min-h-[46px] sm:min-h-[44px] px-7 py-2.5 bg-accent text-accent-fg rounded-xl text-sm font-bold hover:bg-accent-hover disabled:opacity-50 transition-colors cursor-pointer disabled:cursor-not-allowed"
          >
            {submitting
              ? 'در حال ثبت…'
              : canModerate
                ? 'ثبت و تأیید فوری'
                : canPublishDirect
                  ? 'انتشار نمایشنامهٔ اجراشده'
                  : 'ارسال برای بررسی ویراستاران'}
          </button>
        </div>
      </form>
    </FormProvider>
  );
}
