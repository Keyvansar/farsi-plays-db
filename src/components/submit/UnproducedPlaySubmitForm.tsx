import React, { useEffect, useRef, useState } from 'react';
import { useForm, FormProvider, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useQueryClient } from '@tanstack/react-query';
import { Mail } from 'lucide-react';
import { toast } from 'sonner';
import {
  MIN_UNPRODUCED_SYNOPSIS_LENGTH,
  unproducedPlaySchema,
  type UnproducedPlayFormData,
} from '../../schemas/unproducedPlaySchema';
import { useCastTotal } from '../../hooks/useCastTotal';
import { useDuplicateDetection } from '../../hooks/useDuplicateDetection';
import { usePersonSuggestions, useResolvedLatinNames } from '../../hooks/usePersonSuggestions';
import { readStoredDraft, removeStoredDraft, useAutoSaveDraft } from '../../hooks/useSubmitDraft';
import { createUnproducedPlayDirect, queueUnproducedPlay } from './submitActions';
import { invalidateCatalogQueries, invalidateModerationQueries } from '../../utils/cacheInvalidation';
import { CAST_AGE_GROUP_OPTIONS } from '../../constants/editionConstants';
import { extractErrorMessage, extractFormErrorItems } from '../../utils/formErrorUtils';
import {
  deleteScriptSamplePdf,
  uploadScriptSamplePdf,
  validateScriptSampleFile,
} from '../../utils/scriptSampleUpload';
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
import UnproducedScriptSampleSection from './UnproducedScriptSampleSection';

const UNPRODUCED_DRAFT_KEY = 'farsi_plays_unproduced_draft_v1';

const UNPRODUCED_ERROR_ID_MAP: Record<string, string> = {
  title_fa: 'unproduced-title-fa',
  playwright_fa: 'unproduced-playwright-fa',
  translator_fa: 'unproduced-translator-fa',
  original_year: 'unproduced-orig-year',
  duration_minutes: 'unproduced-duration',
  synopsis: 'unproduced-synopsis',
  script_sample_page_count: 'unproduced-sample-pages',
  script_sample_note: 'unproduced-sample-note',
  submitter_email: 'unproduced-guest-email',
};

interface UnproducedPlaySubmitFormProps {
  user: { id?: string; email?: string; email_confirmed_at?: string | null } | null;
  canModerate: boolean;
  prefillPerson?: { name: string; latin?: string; role: 'playwright' | 'translator' } | null;
}

const EMPTY_UNPRODUCED_VALUES: UnproducedPlayFormData = {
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
  cast_age_groups: [],
  synopsis: '',
  script_sample_page_count: '',
  script_sample_note: '',
  allow_contact_requests: true,
  tags: [],
  submitter_name: '',
  submitter_email: '',
};

const INPUT_CLASS =
  'w-full min-h-[42px] px-3 py-2 border border-border-strong rounded-xl text-sm bg-surface text-ink placeholder:text-ink-muted focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/25 transition-colors';

function readUnproducedDraft(): { values: UnproducedPlayFormData; restored: boolean } {
  const parsed = readStoredDraft<UnproducedPlayFormData>(UNPRODUCED_DRAFT_KEY);
  if (parsed && (parsed.title_fa || parsed.playwright_fa || parsed.synopsis)) {
    return {
      restored: true,
      values: {
        ...EMPTY_UNPRODUCED_VALUES,
        ...parsed,
        cast_age_groups: Array.isArray(parsed.cast_age_groups) ? parsed.cast_age_groups : [],
        tags: Array.isArray(parsed.tags) ? parsed.tags : [],
        allow_contact_requests:
          typeof parsed.allow_contact_requests === 'boolean' ? parsed.allow_contact_requests : true,
        submitter_name: '',
        submitter_email: '',
      },
    };
  }
  return { values: EMPTY_UNPRODUCED_VALUES, restored: false };
}

export default function UnproducedPlaySubmitForm({
  user,
  canModerate,
  prefillPerson = null,
}: UnproducedPlaySubmitFormProps) {
  const queryClient = useQueryClient();
  const [initialDraft] = useState(readUnproducedDraft);
  const [submitting, setSubmitting] = useState(false);
  const [draftRestored, setDraftRestored] = useState(initialDraft.restored);
  const [errorFocusTrigger, setErrorFocusTrigger] = useState(0);
  const [sampleFile, setSampleFile] = useState<File | null>(null);
  const [sampleFileError, setSampleFileError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const skipNextSaveRef = useRef(false);

  const isEmailConfirmed = Boolean(user?.email_confirmed_at);
  const canPublishDirect = canModerate || (Boolean(user) && isEmailConfirmed);
  const canUploadPdf = Boolean(user?.id) && canPublishDirect;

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

  const methods = useForm<UnproducedPlayFormData>({
    resolver: zodResolver(unproducedPlaySchema) as never,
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

  const watchedTitle = useWatch({ control, name: 'title_fa' });
  const sourceLanguage = useWatch({ control, name: 'source_language' });
  const playwrightFa = useWatch({ control, name: 'playwright_fa' });
  const playwrightLatin = useWatch({ control, name: 'playwright_latin' });
  const translatorFa = useWatch({ control, name: 'translator_fa' });
  const translatorLatin = useWatch({ control, name: 'translator_latin' });
  const castUnknown = useWatch({ control, name: 'cast_unknown' });
  const castAgeGroups = useWatch({ control, name: 'cast_age_groups' }) || [];
  const synopsisValue = useWatch({ control, name: 'synopsis' }) || '';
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
    storageKey: UNPRODUCED_DRAFT_KEY,
    value: allFormValues,
    hasContent: Boolean(
      allFormValues.title_fa?.trim() ||
        allFormValues.playwright_fa?.trim() ||
        allFormValues.synopsis?.trim()
    ),
    skipNextSaveRef,
  });

  const clearDraft = () => {
    removeStoredDraft(UNPRODUCED_DRAFT_KEY);
    setDraftRestored(false);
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

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const picked = e.target.files?.[0] || null;
    setSampleFileError(null);
    if (!picked) {
      setSampleFile(null);
      return;
    }
    const check = await validateScriptSampleFile(picked);
    if (!check.valid) {
      setSampleFile(null);
      setSampleFileError(check.error || 'فایل انتخاب‌شده معتبر نیست.');
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }
    setSampleFile(picked);
  };

  const clearSelectedFile = () => {
    setSampleFile(null);
    setSampleFileError(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const resetEntireForm = (toastMessage?: string) => {
    clearDraft();
    clearSelectedFile();
    lastAutoLatinRef.current = '';
    lastAutoTranslatorLatinRef.current = '';
    skipNextSaveRef.current = true;
    reset(EMPTY_UNPRODUCED_VALUES);
    if (toastMessage) toast.info(toastMessage);
  };

  const toggleAgeGroup = (groupValue: string) => {
    const current = Array.isArray(castAgeGroups) ? castAgeGroups : [];
    const next = current.includes(groupValue)
      ? current.filter((g) => g !== groupValue)
      : [...current, groupValue];
    setValue('cast_age_groups', next, { shouldDirty: true });
  };

  const errorSummaryItems = extractFormErrorItems(errors, UNPRODUCED_ERROR_ID_MAP);
  const synopsisTrimmedLength = synopsisValue.trim().length;
  const synopsisReady = synopsisTrimmedLength >= MIN_UNPRODUCED_SYNOPSIS_LENGTH;

  const onSubmit = async (formData: UnproducedPlayFormData) => {
    if (submitting) return;
    setSubmitting(true);
    let uploadedSamplePath: string | null = null;
    try {
      if (canPublishDirect) {
        if (sampleFile && user?.id) {
          uploadedSamplePath = await uploadScriptSamplePdf(sampleFile, user.id);
        }
        const res = await createUnproducedPlayDirect(formData, uploadedSamplePath);
        invalidateCatalogQueries(queryClient);
        if (res.is_verified) {
          toast.success('نمایشنامهٔ اجرانشده با موفقیت ثبت و تأیید شد.');
        } else {
          toast.success('نمایشنامهٔ اجرانشده با برچسب «تأییدنشده» در ویترین منتشر شد.');
        }
      } else {
        await queueUnproducedPlay(formData, user);
        invalidateModerationQueries(queryClient);
        toast.success('پیشنهاد نمایشنامهٔ اجرانشده برای بررسی ویراستاران ثبت شد.');
      }

      resetEntireForm();
    } catch (err) {
      if (uploadedSamplePath) {
        await deleteScriptSamplePdf(uploadedSamplePath);
      }
      console.error('Unproduced play submit error:', err);
      const message = extractErrorMessage(err, 'خطای ناشناخته');
      toast.error(`خطا در ثبت نمایشنامهٔ اجرانشده: ${message}`);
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
          variant="unproduced"
          canModerate={canModerate}
          canPublishDirect={canPublishDirect}
          hasUser={Boolean(user)}
        />

        <PlaySubmitIdentitySection
          idPrefix="unproduced"
          sourceLanguage={sourceLanguage}
          playwrightLatin={playwrightLatin}
          translatorLatin={translatorLatin}
          playwrightSuggestions={playwrightSuggestions}
          translatorSuggestions={translatorSuggestions}
          playwrightLatinAutoJoined={playwrightLatinLookup.latinJoined}
          translatorLatinAutoJoined={translatorLatinLookup.latinJoined}
          isCheckingDuplicate={dup.isCheckingDuplicate}
          duplicateMatches={dup.duplicateMatches}
          duplicateWarningText="آثار مشابهی در پایگاه داده یافت شد (پیش از ثبت مطمئن شوید اثر تکراری نیست):"
          playwrightLatinPlaceholder="e.g. Mohammad Charmshir"
          yearPlaceholder="مثلاً ۱۴۰۴"
        />

        <UnproducedScriptSampleSection
          synopsisTrimmedLength={synopsisTrimmedLength}
          synopsisReady={synopsisReady}
          canUploadPdf={canUploadPdf}
          fileInputRef={fileInputRef}
          sampleFile={sampleFile}
          sampleFileError={sampleFileError}
          onFileChange={handleFileChange}
          onClearSelectedFile={clearSelectedFile}
        />

        <section className="space-y-4">
          <h2 className="text-sm font-bold text-ink border-b border-border pb-2">
            ۳. مشخصات اجرایی (بازیگران، ردهٔ سنی، مدت زمان و برچسب‌ها)
          </h2>

          <PlaySubmitCastGrid idPrefix="unproduced" disabled={Boolean(castUnknown)} />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-start">
            <div>
              <label htmlFor="unproduced-duration" className="block text-sm font-semibold text-ink mb-1.5">
                مدت زمان تقریبی اجرا (دقیقه)
              </label>
              <input
                id="unproduced-duration"
                type="text"
                inputMode="numeric"
                dir="ltr"
                {...register('duration_minutes')}
                className={`${INPUT_CLASS} tabular-nums text-center`}
                placeholder="مثلاً ۶۵"
              />
              <FieldError id="unproduced-duration-error" message={errors.duration_minutes?.message} />
            </div>

            <div>
              <span className="block text-sm font-semibold text-ink mb-1.5">
                ردهٔ سنی شخصیت‌ها (اختیاری)
              </span>
              <div className="flex flex-wrap gap-2">
                {CAST_AGE_GROUP_OPTIONS.map((opt) => {
                  const active = castAgeGroups.includes(opt.value);
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      aria-pressed={active}
                      onClick={() => toggleAgeGroup(opt.value)}
                      className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                        active
                          ? 'bg-accent text-accent-fg border-accent'
                          : 'bg-surface text-ink-muted border-border-strong hover:text-ink hover:border-accent/50'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <TagsSection />
        </section>

        {canPublishDirect && (
          <section className="p-4 rounded-xl border border-border bg-subtle/40">
            <label className="flex items-start gap-3 cursor-pointer">
              <input
                type="checkbox"
                {...register('allow_contact_requests')}
                className="mt-1 h-4 w-4 rounded border-border-strong text-accent focus:ring-accent/30"
              />
              <div className="space-y-1">
                <span className="text-sm font-semibold text-ink flex items-center gap-1.5">
                  <Mail className="w-4 h-4 text-accent shrink-0" strokeWidth={1.75} aria-hidden="true" />
                  <span>پذیرش درخواست مطالعهٔ متن و مجوز اجرا از طریق سامانهٔ پیام امن</span>
                </span>
                <p className="text-xs text-ink-muted leading-relaxed">
                  در صورت فعال بودن، کارگردان‌ها و پژوهشگران می‌توانند از صفحهٔ این نمایشنامه برای شما پیام ارسال کنند. نشانی ایمیل شما هرگز به درخواست‌کننده نمایش داده نمی‌شود و پاسخ‌گویی کاملاً در اختیار شماست.
                </p>
              </div>
            </label>
          </section>
        )}

        {!user && <PlaySubmitGuestAttribution idPrefix="unproduced" />}

        <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-border">
          <button
            type="button"
            onClick={() => resetEntireForm('فرم پاک شد.')}
            className="min-h-[44px] px-4 py-2.5 bg-surface hover:bg-subtle border border-border-strong text-ink-muted hover:text-ink rounded-xl text-sm font-semibold transition-colors cursor-pointer"
          >
            پاک کردن فرم
          </button>

          <button
            type="submit"
            disabled={submitting}
            className="min-h-[44px] px-7 py-2.5 bg-accent text-accent-fg rounded-xl text-sm font-bold hover:bg-accent-hover disabled:opacity-50 transition-colors cursor-pointer disabled:cursor-not-allowed"
          >
            {submitting
              ? 'در حال ثبت…'
              : canModerate
                ? 'ثبت و تأیید فوری'
                : canPublishDirect
                  ? 'انتشار در ویترین آثار اجرانشده'
                  : 'ارسال برای بررسی ویراستاران'}
          </button>
        </div>
      </form>
    </FormProvider>
  );
}
