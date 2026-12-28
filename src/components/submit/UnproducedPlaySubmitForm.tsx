import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useForm, FormProvider, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useQueryClient } from '@tanstack/react-query';
import {
  CheckCircle2,
  Circle,
  ExternalLink,
  FileText,
  Mail,
  Plus,
  UserCheck,
} from 'lucide-react';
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

interface PublishedResultState {
  titleFa: string;
  mode: 'direct' | 'queued';
  editionId?: string;
  isVerified?: boolean;
  hasSamplePdf: boolean;
  allowContactRequests: boolean;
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
  'w-full min-h-[44px] sm:min-h-[42px] px-3 py-2 border border-border-strong rounded-xl text-sm bg-surface dark:bg-canvas/65 text-ink placeholder:text-ink-muted focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/25 transition-colors';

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
  const [publishedResult, setPublishedResult] = useState<PublishedResultState | null>(null);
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
  const allowContactRequests = useWatch({ control, name: 'allow_contact_requests' }) ?? true;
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

  const validateAndSelectFile = async (picked: File | null) => {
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

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const picked = e.target.files?.[0] || null;
    await validateAndSelectFile(picked);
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
  const identityReady = Boolean(
    watchedTitle?.trim() &&
      playwrightFa?.trim() &&
      (sourceLanguage === 'fa' || translatorFa?.trim())
  );

  const onSubmit = async (formData: UnproducedPlayFormData) => {
    if (submitting) return;
    setSubmitting(true);
    let uploadedSamplePath: string | null = null;
    const submittedTitle = formData.title_fa.trim();
    const submittedAllowContact = formData.allow_contact_requests ?? true;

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
        setPublishedResult({
          titleFa: submittedTitle,
          mode: 'direct',
          editionId: res.edition_id,
          isVerified: Boolean(res.is_verified),
          hasSamplePdf: Boolean(uploadedSamplePath),
          allowContactRequests: submittedAllowContact,
        });
      } else {
        await queueUnproducedPlay(formData, user);
        invalidateModerationQueries(queryClient);
        toast.success('پیشنهاد نمایشنامهٔ اجرانشده برای بررسی ویراستاران ثبت شد.');
        setPublishedResult({
          titleFa: submittedTitle,
          mode: 'queued',
          hasSamplePdf: false,
          allowContactRequests: false,
        });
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
        {publishedResult && (
          <section
            role="status"
            aria-live="polite"
            className="p-4 sm:p-5 rounded-xl border border-success/35 dark:border-success/50 bg-success-soft/70 dark:bg-success-soft/90 space-y-3"
          >
            <div className="flex items-start gap-2.5">
              <CheckCircle2 className="w-5 h-5 text-success shrink-0 mt-0.5" strokeWidth={2} aria-hidden="true" />
              <div className="min-w-0 space-y-1">
                <h2 className="text-sm sm:text-base font-bold text-ink">
                  {publishedResult.mode === 'direct'
                    ? `«${publishedResult.titleFa}» در ویترین آثار اجرانشده منتشر شد`
                    : `پیشنهاد «${publishedResult.titleFa}» برای بررسی ثبت شد`}
                </h2>
                <p className="text-xs text-ink-muted leading-relaxed">
                  {publishedResult.mode === 'direct' ? (
                    <>
                      {publishedResult.isVerified
                        ? 'اثر با وضعیت تأییدشده در کاتالوگ قابل جست‌وجو است.'
                        : 'اثر بلافاصله با برچسب «تأییدنشده» در ویترین نمایش داده می‌شود و تا پیش از تأیید نهایی می‌توانید مشخصات یا فایل نمونهٔ آن را ویرایش کنید.'}
                      {publishedResult.hasSamplePdf ? ' فایل نمونهٔ PDF پیوست شد.' : ''}
                      {publishedResult.allowContactRequests
                        ? ' درخواست‌های مطالعهٔ متن و مجوز اجرا در بخش «درخواست‌های تماس و امانت» حساب شما نمایش داده می‌شوند.'
                        : ''}
                    </>
                  ) : (
                    'پس از بررسی و تأیید ویراستاران، نمایشنامه در ویترین آثار اجرانشده منتشر خواهد شد.'
                  )}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-1">
              {publishedResult.editionId && (
                <Link
                  to={`/play/${publishedResult.editionId}`}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 min-h-[44px] sm:min-h-[38px] px-4 py-2 rounded-lg bg-accent hover:bg-accent-hover text-accent-fg text-xs font-semibold transition-colors"
                >
                  <span>مشاهدهٔ صفحهٔ نمایشنامه</span>
                  <ExternalLink className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                </Link>
              )}
              {publishedResult.mode === 'direct' && (
                <>
                  <Link
                    to="/account?tab=contributions"
                    className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 min-h-[44px] sm:min-h-[38px] px-3.5 py-2 rounded-lg border border-border-strong bg-surface dark:bg-elevated hover:border-accent hover:text-accent text-xs font-semibold text-ink transition-colors"
                  >
                    <FileText className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                    <span>مدیریت و ویرایش اثر</span>
                  </Link>
                  <Link
                    to="/account?tab=profile"
                    className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 min-h-[44px] sm:min-h-[38px] px-3.5 py-2 rounded-lg border border-border-strong bg-surface dark:bg-elevated hover:border-accent hover:text-accent text-xs font-semibold text-ink transition-colors"
                  >
                    <UserCheck className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                    <span>اتصال به صفحهٔ نویسنده</span>
                  </Link>
                </>
              )}
              <button
                type="button"
                onClick={() => setPublishedResult(null)}
                className="inline-flex items-center justify-center gap-1.5 min-h-[44px] sm:min-h-[38px] px-3.5 py-2 rounded-lg text-xs font-semibold text-ink-muted hover:text-ink hover:bg-surface/70 dark:hover:bg-elevated/70 transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                <span>ثبت نمایشنامهٔ دیگر</span>
              </button>
            </div>
          </section>
        )}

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

        {/* Compact Editorial Readiness Strip (zero pills, hairline borders) */}
        <div
          aria-label="وضعیت آمادگی انتشار نمایشنامه"
          className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 p-3 rounded-xl border border-border bg-subtle/50 dark:bg-canvas/60 text-xs"
        >
          <div className="flex items-start sm:items-center gap-1.5 min-w-0">
            {identityReady ? (
              <CheckCircle2 className="w-3.5 h-3.5 text-success shrink-0 mt-0.5 sm:mt-0" strokeWidth={2} aria-hidden="true" />
            ) : (
              <Circle className="w-3.5 h-3.5 text-ink-muted/70 shrink-0 mt-0.5 sm:mt-0" strokeWidth={1.75} aria-hidden="true" />
            )}
            <span className={identityReady ? 'font-semibold text-ink leading-snug' : 'text-ink-muted leading-snug'}>
              عنوان و نویسنده
            </span>
          </div>
          <div className="flex items-start sm:items-center gap-1.5 min-w-0">
            {synopsisReady ? (
              <CheckCircle2 className="w-3.5 h-3.5 text-success shrink-0 mt-0.5 sm:mt-0" strokeWidth={2} aria-hidden="true" />
            ) : (
              <Circle className="w-3.5 h-3.5 text-ink-muted/70 shrink-0 mt-0.5 sm:mt-0" strokeWidth={1.75} aria-hidden="true" />
            )}
            <span className={synopsisReady ? 'font-semibold text-ink leading-snug' : 'text-ink-muted leading-snug'}>
              خلاصهٔ ۴۰+ کاراکتر
            </span>
          </div>
          <div className="flex items-start sm:items-center gap-1.5 min-w-0">
            {sampleFile ? (
              <CheckCircle2 className="w-3.5 h-3.5 text-success shrink-0 mt-0.5 sm:mt-0" strokeWidth={2} aria-hidden="true" />
            ) : (
              <Circle className="w-3.5 h-3.5 text-ink-muted/70 shrink-0 mt-0.5 sm:mt-0" strokeWidth={1.75} aria-hidden="true" />
            )}
            <span className={sampleFile ? 'font-semibold text-ink leading-snug' : 'text-ink-muted leading-snug'}>
              {sampleFile ? 'PDF نمونه پیوست شد' : 'نمونهٔ PDF (اختیاری)'}
            </span>
          </div>
          <div className="flex items-start sm:items-center gap-1.5 min-w-0">
            {canPublishDirect && allowContactRequests ? (
              <CheckCircle2 className="w-3.5 h-3.5 text-success shrink-0 mt-0.5 sm:mt-0" strokeWidth={2} aria-hidden="true" />
            ) : (
              <Circle className="w-3.5 h-3.5 text-ink-muted/70 shrink-0 mt-0.5 sm:mt-0" strokeWidth={1.75} aria-hidden="true" />
            )}
            <span
              className={
                canPublishDirect && allowContactRequests
                  ? 'font-semibold text-ink leading-snug'
                  : 'text-ink-muted leading-snug'
              }
            >
              {canPublishDirect
                ? allowContactRequests
                  ? 'پیام امن فعال'
                  : 'پیام امن غیرفعال'
                : 'نیازمند ورود برای پیام امن'}
            </span>
          </div>
        </div>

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
          onFileDrop={validateAndSelectFile}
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
                      className={`min-h-[44px] sm:min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                        active
                          ? 'bg-accent text-accent-fg border-accent'
                          : 'bg-surface dark:bg-elevated text-ink-muted border-border-strong hover:text-ink hover:border-accent/50'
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
          <section className="p-4 rounded-xl border border-border bg-subtle/50 dark:bg-canvas/60">
            <label className="flex items-start gap-3 min-h-[44px] cursor-pointer">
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
                  ? 'انتشار در ویترین آثار اجرانشده'
                  : 'ارسال برای بررسی ویراستاران'}
          </button>
        </div>
      </form>
    </FormProvider>
  );
}
