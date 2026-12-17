import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useForm, FormProvider, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  FileText,
  Mail,
  RotateCcw,
  ScrollText,
  Upload,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  MIN_UNPRODUCED_SYNOPSIS_LENGTH,
  MAX_UNPRODUCED_SYNOPSIS_LENGTH,
  unproducedPlaySchema,
  type UnproducedPlayFormData,
} from '../../schemas/unproducedPlaySchema';
import { useCastTotal } from '../../hooks/useCastTotal';
import { useDuplicateDetection } from '../../hooks/useDuplicateDetection';
import { usePersonSuggestions, useResolvedLatinNames } from '../../hooks/usePersonSuggestions';
import { createUnproducedPlayDirect, queueUnproducedPlay } from './submitActions';
import { invalidateCatalogQueries, invalidateModerationQueries } from '../../utils/cacheInvalidation';
import { CAST_AGE_GROUP_OPTIONS, SOURCE_LANGUAGE_OPTIONS } from '../../constants/editionConstants';
import { formatPersianNumber } from '../../utils/bilingual';
import { extractErrorMessage, extractFormErrorItems } from '../../utils/formErrorUtils';
import {
  deleteScriptSamplePdf,
  formatFileSizeKb,
  uploadScriptSamplePdf,
  validateScriptSampleFile,
} from '../../utils/scriptSampleUpload';
import TagsSection from './TagsSection';
import FieldError from '../ui/FieldError';
import FormErrorSummary from '../ui/FormErrorSummary';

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

const inputClass =
  'w-full min-h-[42px] px-3 py-2 border border-border-strong rounded-xl text-sm bg-surface text-ink placeholder:text-ink-muted focus:border-accent focus:ring-2 focus:ring-accent/20 transition-colors';

function readUnproducedDraft(): { values: UnproducedPlayFormData; restored: boolean } {
  try {
    const raw = localStorage.getItem(UNPRODUCED_DRAFT_KEY);
    if (!raw) return { values: EMPTY_UNPRODUCED_VALUES, restored: false };
    const parsed = JSON.parse(raw) as Partial<UnproducedPlayFormData>;
    if (
      parsed &&
      typeof parsed === 'object' &&
      (parsed.title_fa || parsed.playwright_fa || parsed.synopsis)
    ) {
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
  } catch {
    // Ignore malformed draft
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

  // Debounced auto-save to localStorage (excluding guest PII)
  useEffect(() => {
    if (skipNextSaveRef.current) {
      skipNextSaveRef.current = false;
      return;
    }
    const timer = setTimeout(() => {
      try {
        const hasAnyContent = Boolean(
          allFormValues.title_fa?.trim() ||
            allFormValues.playwright_fa?.trim() ||
            allFormValues.synopsis?.trim()
        );
        if (hasAnyContent) {
          const {
            submitter_name: _sn,
            submitter_email: _se,
            ...safeDraft
          } = allFormValues;
          localStorage.setItem(UNPRODUCED_DRAFT_KEY, JSON.stringify(safeDraft));
        }
      } catch {
        // Ignore storage quota errors
      }
    }, 500);
    return () => clearTimeout(timer);
  }, [allFormValues]);

  const clearDraft = () => {
    try {
      localStorage.removeItem(UNPRODUCED_DRAFT_KEY);
    } catch {
      // Ignore storage errors
    }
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

      clearDraft();
      clearSelectedFile();
      lastAutoLatinRef.current = '';
      lastAutoTranslatorLatinRef.current = '';
      skipNextSaveRef.current = true;
      reset(EMPTY_UNPRODUCED_VALUES);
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
          <div className="p-3 rounded-xl border border-accent/25 bg-accent-soft/50 text-xs text-ink flex items-center justify-between gap-3 flex-wrap">
            <span>پیش‌نویس ذخیره‌شدهٔ قبلی شما بازیابی شد.</span>
            <button
              type="button"
              onClick={() => {
                clearDraft();
                clearSelectedFile();
                lastAutoLatinRef.current = '';
                lastAutoTranslatorLatinRef.current = '';
                skipNextSaveRef.current = true;
                reset(EMPTY_UNPRODUCED_VALUES);
                toast.info('پیش‌نویس پاک شد.');
              }}
              className="inline-flex items-center gap-1 text-accent font-semibold hover:underline cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
              <span>پاک کردن پیش‌نویس</span>
            </button>
          </div>
        )}

        {/* Publication Mode Banner */}
        {canModerate ? (
          <div className="p-3.5 rounded-xl border border-success/30 bg-success-soft text-success text-xs sm:text-sm flex items-start gap-2.5">
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" strokeWidth={2} aria-hidden="true" />
            <span>به‌عنوان ویراستار، این نمایشنامهٔ اجرانشده بلافاصله به‌صورت تأییدشده منتشر خواهد شد.</span>
          </div>
        ) : canPublishDirect ? (
          <div className="p-3.5 rounded-xl border border-accent/25 bg-accent-soft text-ink text-xs sm:text-sm flex items-start gap-2.5 leading-relaxed">
            <ScrollText className="w-4 h-4 shrink-0 mt-0.5 text-accent" strokeWidth={1.75} aria-hidden="true" />
            <span>
              حساب مشارکت‌کنندهٔ شما تأیید شده است. متن اجرانشده بلافاصله با برچسب{' '}
              <strong className="text-warning">«تأییدنشده»</strong> در ویترین کاتالوگ نمایش داده می‌شود و کارگردان‌ها می‌توانند از طریق سامانهٔ پیام امن با شما تماس بگیرند.
            </span>
          </div>
        ) : (
          <div className="p-3.5 rounded-xl border border-warning/30 bg-warning-soft text-ink text-xs sm:text-sm flex items-start gap-2.5 leading-relaxed">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-warning" strokeWidth={1.75} aria-hidden="true" />
            <span>
              {user ? (
                <>ایمیل حساب شما هنوز تأیید نشده است؛ ثبت شما به صف بررسی ویراستاران ارسال خواهد شد.</>
              ) : (
                <>
                  به‌عنوان مهمان ثبت می‌کنید (نیاز به بررسی ویراستاران). برای انتشار فوری در ویترین نمایشنامه‌نویسان، پیوست نمونهٔ PDF و دریافت درخواست مطالعهٔ متن،{' '}
                  <Link to="/login" className="text-accent font-semibold hover:underline">
                    وارد شوید یا ثبت‌نام کنید
                  </Link>
                  .
                </>
              )}
            </span>
          </div>
        )}

        {/* Section 1: Play Identity */}
        <section className="space-y-4">
          <h2 className="text-sm font-bold text-ink border-b border-border pb-2">
            ۱. مشخصات نمایشنامه
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="unproduced-title-fa" className="block text-sm font-semibold text-ink mb-1.5">
                عنوان نمایشنامه <span className="text-danger">*</span>
              </label>
              <input
                id="unproduced-title-fa"
                type="text"
                {...register('title_fa')}
                className={inputClass}
                placeholder="عنوان فارسی نمایشنامه"
              />
              <FieldError id="unproduced-title-error" message={errors.title_fa?.message} />
              {dup.isCheckingDuplicate && (
                <p role="status" className="mt-1 text-xs text-accent">در حال بررسی آثار مشابه…</p>
              )}
            </div>

            {dup.duplicateMatches.length > 0 && (
              <div className="sm:col-span-2 p-3.5 rounded-xl border border-warning/35 bg-warning-soft/60 space-y-2">
                <p className="text-xs font-bold text-warning">
                  آثار مشابهی در پایگاه داده یافت شد (پیش از ثبت مطمئن شوید اثر تکراری نیست):
                </p>
                <ul className="space-y-1.5">
                  {dup.duplicateMatches.slice(0, 4).map((m) => (
                    <li
                      key={m.id}
                      className="flex items-center justify-between gap-2 text-xs bg-surface/80 px-3 py-2 rounded-lg border border-border"
                    >
                      <span className="min-w-0 truncate text-ink">
                        <strong><bdi>{m.title_fa}</bdi></strong>
                        {m.works?.playwright_fa?.length ? (
                          <span className="text-ink-muted"> · <bdi>{m.works.playwright_fa.join('، ')}</bdi></span>
                        ) : null}
                      </span>
                      <Link
                        to={`/play/${m.id}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-accent font-semibold hover:underline shrink-0"
                      >
                        <span>باز کردن اثر</span>
                        <ExternalLink className="w-3 h-3" strokeWidth={1.75} aria-hidden="true" />
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div>
              <label htmlFor="unproduced-playwright-fa" className="block text-sm font-semibold text-ink mb-1.5">
                نمایشنامه‌نویس <span className="text-danger">*</span>
              </label>
              <input
                id="unproduced-playwright-fa"
                type="text"
                list="unproduced-playwright-suggestions"
                {...register('playwright_fa')}
                className={inputClass}
                placeholder="نام نویسنده (چند نویسنده با ویرگول)"
              />
              <datalist id="unproduced-playwright-suggestions">
                {playwrightSuggestions.map((name) => (
                  <option key={name} value={name} />
                ))}
              </datalist>
              <FieldError id="unproduced-playwright-error" message={errors.playwright_fa?.message} />
            </div>

            <div>
              <label htmlFor="unproduced-playwright-latin" className="block text-sm font-semibold text-ink mb-1.5">
                نام لاتین نویسنده{' '}
                <span className="text-xs font-normal text-ink-muted">(اختیاری — تکمیل خودکار)</span>
              </label>
              <input
                id="unproduced-playwright-latin"
                type="text"
                dir="ltr"
                {...register('playwright_latin')}
                className={`${inputClass} text-start`}
                placeholder="e.g. Mohammad Charmshir"
              />
              {playwrightLatinLookup.latinJoined && playwrightLatin === playwrightLatinLookup.latinJoined && (
                <p className="mt-1 text-xs text-success">
                  نام لاتین به‌صورت خودکار از نمایهٔ ثبت‌شده وصل شد.
                </p>
              )}
            </div>

            <div>
              <label htmlFor="unproduced-source-lang" className="block text-sm font-semibold text-ink mb-1.5">
                زبان اصلی اثر
              </label>
              <select
                id="unproduced-source-lang"
                {...register('source_language')}
                className={inputClass}
              >
                {SOURCE_LANGUAGE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            {sourceLanguage !== 'fa' && (
              <div>
                <label htmlFor="unproduced-translator-fa" className="block text-sm font-semibold text-ink mb-1.5">
                  مترجم <span className="text-danger">*</span>
                </label>
                <input
                  id="unproduced-translator-fa"
                  type="text"
                  list="unproduced-translator-suggestions"
                  {...register('translator_fa')}
                  className={inputClass}
                  placeholder="نام مترجم"
                />
                <datalist id="unproduced-translator-suggestions">
                  {translatorSuggestions.map((name) => (
                    <option key={name} value={name} />
                  ))}
                </datalist>
                <FieldError id="unproduced-translator-error" message={errors.translator_fa?.message} />
              </div>
            )}

            {sourceLanguage !== 'fa' && (
              <div>
                <label htmlFor="unproduced-translator-latin" className="block text-sm font-semibold text-ink mb-1.5">
                  نام لاتین مترجم{' '}
                  <span className="text-xs font-normal text-ink-muted">(اختیاری — تکمیل خودکار)</span>
                </label>
                <input
                  id="unproduced-translator-latin"
                  type="text"
                  dir="ltr"
                  {...register('translator_latin')}
                  className={`${inputClass} text-start`}
                  placeholder="e.g. Najaf Daryabandari"
                />
                {translatorLatinLookup.latinJoined && translatorLatin === translatorLatinLookup.latinJoined && (
                  <p className="mt-1 text-xs text-success">
                    نام لاتین به‌صورت خودکار از نمایهٔ ثبت‌شده وصل شد.
                  </p>
                )}
              </div>
            )}

            {sourceLanguage !== 'fa' && (
              <div>
                <label htmlFor="unproduced-original-title" className="block text-sm font-semibold text-ink mb-1.5">
                  عنوان اصلی (زبان مبدأ)
                </label>
                <input
                  id="unproduced-original-title"
                  type="text"
                  dir="auto"
                  {...register('original_title')}
                  className={inputClass}
                  placeholder="Original Title"
                />
              </div>
            )}

            <div>
              <label htmlFor="unproduced-orig-year" className="block text-sm font-semibold text-ink mb-1.5">
                سال نگارش (اختیاری)
              </label>
              <div className="flex gap-2">
                <input
                  id="unproduced-orig-year"
                  type="text"
                  inputMode="numeric"
                  dir="ltr"
                  {...register('original_year')}
                  className={`${inputClass} tabular-nums text-center`}
                  placeholder="مثلاً ۱۴۰۴"
                />
                <select
                  aria-label="تقویم سال نگارش"
                  {...register('original_year_calendar')}
                  className="min-h-[42px] px-2.5 border border-border-strong rounded-xl text-xs font-semibold bg-surface text-ink focus:border-accent"
                >
                  <option value="solar">شمسی</option>
                  <option value="gregorian">میلادی</option>
                  <option value="bce">پیش از میلاد (ق.م)</option>
                </select>
              </div>
              <FieldError id="unproduced-orig-year-error" message={errors.original_year?.message} />
            </div>
          </div>
        </section>

        {/* Section 2: Mandatory Synopsis & Optional PDF Script Sample */}
        <section className="space-y-4">
          <h2 className="text-sm font-bold text-ink border-b border-border pb-2">
            ۲. خلاصهٔ داستان و نمونهٔ متن (ویترین خوانش)
          </h2>

          <div>
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <label htmlFor="unproduced-synopsis" className="block text-sm font-semibold text-ink">
                خلاصهٔ داستان <span className="text-danger">*</span>
              </label>
              <span
                className={`text-xs tabular-nums ${
                  synopsisReady ? 'text-success font-medium' : 'text-ink-muted'
                }`}
              >
                {formatPersianNumber(synopsisTrimmedLength)} /{' '}
                {formatPersianNumber(MAX_UNPRODUCED_SYNOPSIS_LENGTH)} کاراکتر (حداقل{' '}
                {formatPersianNumber(MIN_UNPRODUCED_SYNOPSIS_LENGTH)})
              </span>
            </div>
            <textarea
              id="unproduced-synopsis"
              rows={5}
              {...register('synopsis')}
              className="w-full px-3.5 py-2.5 border border-border-strong rounded-xl bg-surface text-ink text-sm placeholder:text-ink-muted focus:border-accent focus:ring-2 focus:ring-accent/20 leading-relaxed"
              placeholder="شرح روشن از موقعیت دراماتیک، شخصیت‌های اصلی، فضا و مضمون نمایشنامه تا کارگردان‌ها و گروه‌های اجرایی بتوانند متن شما را بهتر بشناسند…"
            />
            <FieldError id="unproduced-synopsis-error" message={errors.synopsis?.message} />
          </div>

          {/* Optional PDF Sample Upload */}
          <div className="p-4 rounded-xl border border-border bg-subtle/40 space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-sm font-semibold text-ink flex items-center gap-2">
                  <FileText className="w-4 h-4 text-accent shrink-0" strokeWidth={1.75} aria-hidden="true" />
                  <span>فایل نمونهٔ متن (PDF — اختیاری)</span>
                </h3>
                <p className="text-xs text-ink-muted mt-1 leading-relaxed">
                  می‌توانید چند صفحهٔ منتخب (مثلاً ۵ تا ۱۵ صفحهٔ ابتدایی) را با فرمت PDF (حداکثر ۵ مگابایت) برای خوانش عمومی بارگذاری کنید. متن کامل را می‌توانید فقط در صورت تمایل پس از دریافت درخواست ارسال کنید.
                </p>
              </div>
            </div>

            {canUploadPdf ? (
              <div className="space-y-3">
                <input
                  ref={fileInputRef}
                  id="unproduced-sample-file"
                  type="file"
                  accept=".pdf,application/pdf"
                  onChange={(e) => {
                    void handleFileChange(e);
                  }}
                  className="sr-only"
                />

                {sampleFile ? (
                  <div className="flex items-center justify-between gap-3 p-3 rounded-xl border border-accent/30 bg-surface">
                    <div className="min-w-0 flex items-center gap-2.5">
                      <FileText className="w-4 h-4 text-accent shrink-0" strokeWidth={1.75} aria-hidden="true" />
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-ink truncate" dir="auto">
                          {sampleFile.name}
                        </p>
                        <p className="text-[11px] text-ink-muted tabular-nums">
                          {formatFileSizeKb(sampleFile.size)}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={clearSelectedFile}
                      className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-lg text-ink-muted hover:text-danger hover:bg-danger-soft/40 transition-colors cursor-pointer"
                      aria-label="حذف فایل انتخاب‌شده"
                    >
                      <X className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
                    </button>
                  </div>
                ) : (
                  <label
                    htmlFor="unproduced-sample-file"
                    className="flex items-center justify-center gap-2 min-h-[44px] px-4 py-2.5 rounded-xl border border-dashed border-border-strong bg-surface hover:border-accent hover:bg-accent-soft/20 text-xs sm:text-sm font-semibold text-ink cursor-pointer transition-colors"
                  >
                    <Upload className="w-4 h-4 text-accent shrink-0" strokeWidth={1.75} aria-hidden="true" />
                    <span>انتخاب فایل PDF نمونهٔ متن (حداکثر ۵ مگابایت)</span>
                  </label>
                )}

                {sampleFileError && (
                  <p role="alert" className="text-xs text-danger font-medium">
                    {sampleFileError}
                  </p>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label
                      htmlFor="unproduced-sample-pages"
                      className="block text-xs font-semibold text-ink mb-1"
                    >
                      تعداد صفحات نمونه (اختیاری)
                    </label>
                    <input
                      id="unproduced-sample-pages"
                      type="text"
                      inputMode="numeric"
                      dir="ltr"
                      {...register('script_sample_page_count')}
                      className={`${inputClass} tabular-nums text-center`}
                      placeholder="مثلاً ۱۰"
                    />
                    <FieldError
                      id="unproduced-sample-pages-error"
                      message={errors.script_sample_page_count?.message}
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label
                      htmlFor="unproduced-sample-note"
                      className="block text-xs font-semibold text-ink mb-1"
                    >
                      توضیح کوتاه دربارهٔ نمونهٔ متن (اختیاری)
                    </label>
                    <input
                      id="unproduced-sample-note"
                      type="text"
                      {...register('script_sample_note')}
                      className={inputClass}
                      placeholder="مثلاً پردهٔ اول (صحنه‌های ۱ و ۲) — نسخهٔ بازنگری ۱۴۰۴"
                    />
                    <FieldError
                      id="unproduced-sample-note-error"
                      message={errors.script_sample_note?.message}
                    />
                  </div>
                </div>
              </div>
            ) : (
              <p className="text-xs text-ink-muted bg-surface border border-border rounded-lg px-3 py-2.5">
                بارگذاری فایل PDF نمونهٔ متن برای اعضای دارای حساب کاربری تأییدشده فعال است. پس از ورود و تأیید ایمیل می‌توانید فایل نمونه را در همین فرم یا هنگام ویرایش اثر اضافه کنید.
              </p>
            )}
          </div>
        </section>

        {/* Section 3: Cast, Age Groups, Duration & Tags */}
        <section className="space-y-4">
          <h2 className="text-sm font-bold text-ink border-b border-border pb-2">
            ۳. مشخصات اجرایی (بازیگران، ردهٔ سنی، مدت زمان و برچسب‌ها)
          </h2>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label htmlFor="unproduced-cast-women" className="block text-xs font-semibold text-ink mb-1">
                بازیگر زن
              </label>
              <input
                id="unproduced-cast-women"
                type="text"
                inputMode="numeric"
                dir="ltr"
                disabled={castUnknown}
                {...register('cast_women')}
                className={`${inputClass} tabular-nums text-center`}
                placeholder="۰"
              />
            </div>
            <div>
              <label htmlFor="unproduced-cast-men" className="block text-xs font-semibold text-ink mb-1">
                بازیگر مرد
              </label>
              <input
                id="unproduced-cast-men"
                type="text"
                inputMode="numeric"
                dir="ltr"
                disabled={castUnknown}
                {...register('cast_men')}
                className={`${inputClass} tabular-nums text-center`}
                placeholder="۰"
              />
            </div>
            <div>
              <label htmlFor="unproduced-cast-nonsp" className="block text-xs font-semibold text-ink mb-1">
                نامشخص
              </label>
              <input
                id="unproduced-cast-nonsp"
                type="text"
                inputMode="numeric"
                dir="ltr"
                disabled={castUnknown}
                {...register('cast_nonspecific')}
                className={`${inputClass} tabular-nums text-center`}
                placeholder="۰"
              />
            </div>
            <div>
              <label htmlFor="unproduced-cast-total" className="block text-xs font-semibold text-ink mb-1">
                جمع کل
              </label>
              <input
                id="unproduced-cast-total"
                type="text"
                inputMode="numeric"
                dir="ltr"
                disabled={castUnknown}
                {...register('cast_total')}
                className={`${inputClass} tabular-nums text-center font-semibold`}
                placeholder="خودکار"
              />
            </div>
          </div>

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
                className={`${inputClass} tabular-nums text-center`}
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

        {/* Section 4: Privacy-Preserving Contact Relay Preference */}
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

        {/* Guest Attribution */}
        {!user && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-4 bg-warning-soft border border-warning/25 rounded-xl">
            <div>
              <label htmlFor="unproduced-guest-name" className="block text-sm font-semibold text-ink mb-1.5">
                نام شما (اختیاری)
              </label>
              <input
                id="unproduced-guest-name"
                type="text"
                {...register('submitter_name')}
                className={inputClass}
                placeholder="نام و نام خانوادگی"
              />
            </div>
            <div>
              <label htmlFor="unproduced-guest-email" className="block text-sm font-semibold text-ink mb-1.5">
                ایمیل شما (اختیاری)
              </label>
              <input
                id="unproduced-guest-email"
                type="email"
                dir="ltr"
                {...register('submitter_email')}
                className={`${inputClass} text-start`}
                placeholder="example@email.com"
              />
              <FieldError id="unproduced-guest-email-error" message={errors.submitter_email?.message} />
            </div>
          </div>
        )}

        {/* Form Actions */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-border">
          <button
            type="button"
            onClick={() => {
              clearDraft();
              clearSelectedFile();
              lastAutoLatinRef.current = '';
              lastAutoTranslatorLatinRef.current = '';
              skipNextSaveRef.current = true;
              reset(EMPTY_UNPRODUCED_VALUES);
              toast.info('فرم پاک شد.');
            }}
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
