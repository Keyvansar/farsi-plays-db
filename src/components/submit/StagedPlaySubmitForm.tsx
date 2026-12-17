import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useForm, useFieldArray, FormProvider, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, CheckCircle2, ExternalLink, Plus, RotateCcw, Theater, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { stagedPlaySchema, type StagedPlayFormData } from '../../schemas/stagedPlaySchema';
import { useCastTotal } from '../../hooks/useCastTotal';
import { useDuplicateDetection } from '../../hooks/useDuplicateDetection';
import { usePersonSuggestions, useResolvedLatinNames } from '../../hooks/usePersonSuggestions';
import { createStagedPlayDirect, queueStagedPlay } from './submitActions';
import { invalidateCatalogQueries, invalidateModerationQueries } from '../../utils/cacheInvalidation';
import { SOURCE_LANGUAGE_OPTIONS } from '../../constants/editionConstants';
import { formatPersianNumber } from '../../utils/bilingual';
import { extractErrorMessage, extractFormErrorItems } from '../../utils/formErrorUtils';
import TagsSection from './TagsSection';
import ProductionCrewEditor from './ProductionCrewEditor';
import FieldError from '../ui/FieldError';
import FormErrorSummary from '../ui/FormErrorSummary';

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

const inputClass =
  'w-full min-h-[42px] px-3 py-2 border border-border-strong rounded-xl text-sm bg-surface text-ink placeholder:text-ink-muted focus:border-accent focus:ring-2 focus:ring-accent/20 transition-colors';

function readStagedDraft(): { values: StagedPlayFormData; restored: boolean } {
  try {
    const raw = localStorage.getItem(STAGED_DRAFT_KEY);
    if (!raw) return { values: EMPTY_STAGED_VALUES, restored: false };
    const parsed = JSON.parse(raw) as Partial<StagedPlayFormData>;
    if (
      parsed &&
      typeof parsed === 'object' &&
      (parsed.title_fa || parsed.playwright_fa || parsed.productions?.[0]?.director_fa)
    ) {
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
  } catch {
    // Ignore malformed draft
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

  const allFormValues = useWatch({ control });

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
            allFormValues.synopsis?.trim() ||
            allFormValues.productions?.some((p) => p?.director_fa?.trim() || p?.venue?.trim() || p?.city?.trim())
        );
        if (hasAnyContent) {
          const {
            submitter_name: _sn,
            submitter_email: _se,
            ...safeDraft
          } = allFormValues;
          localStorage.setItem(STAGED_DRAFT_KEY, JSON.stringify(safeDraft));
        }
      } catch {
        // Ignore storage quota errors
      }
    }, 500);
    return () => clearTimeout(timer);
  }, [allFormValues]);

  const clearStagedDraft = () => {
    try {
      localStorage.removeItem(STAGED_DRAFT_KEY);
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
      clearStagedDraft();
      lastAutoLatinRef.current = '';
      lastAutoTranslatorLatinRef.current = '';
      skipNextSaveRef.current = true;
      reset(EMPTY_STAGED_VALUES);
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
          <div className="p-3 rounded-xl border border-accent/25 bg-accent-soft/50 text-xs text-ink flex items-center justify-between gap-3 flex-wrap">
            <span>پیش‌نویس ذخیره‌شدهٔ قبلی شما بازیابی شد.</span>
            <button
              type="button"
              onClick={() => {
                clearStagedDraft();
                lastAutoLatinRef.current = '';
                lastAutoTranslatorLatinRef.current = '';
                skipNextSaveRef.current = true;
                reset(EMPTY_STAGED_VALUES);
                toast.info('پیش‌نویس پاک شد.');
              }}
              className="inline-flex items-center gap-1 text-accent font-semibold hover:underline cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
              <span>پاک کردن پیش‌نویس</span>
            </button>
          </div>
        )}
        {/* Trust / Publication Mode Banner */}
        {canModerate ? (
          <div className="p-3.5 rounded-xl border border-success/30 bg-success-soft text-success text-xs sm:text-sm flex items-start gap-2.5">
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" strokeWidth={2} aria-hidden="true" />
            <span>به‌عنوان ویراستار، این نمایشنامهٔ اجراشده بلافاصله به‌صورت تأییدشده منتشر خواهد شد.</span>
          </div>
        ) : canPublishDirect ? (
          <div className="p-3.5 rounded-xl border border-accent/25 bg-accent-soft text-ink text-xs sm:text-sm flex items-start gap-2.5 leading-relaxed">
            <Theater className="w-4 h-4 shrink-0 mt-0.5 text-accent" strokeWidth={1.75} aria-hidden="true" />
            <span>
              حساب مشارکت‌کنندهٔ شما تأیید شده است. این نمایشنامه بلافاصله با برچسب{' '}
              <strong className="text-warning">«تأییدنشده»</strong> در تب «اجراها» و فهرست نمایشنامه‌ها نمایش داده می‌شود تا پس از بررسی ویراستاران تأیید نهایی شود.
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
                  به‌عنوان مهمان ثبت می‌کنید (نیاز به بررسی ویراستاران). برای انتشار فوری نمایشنامه‌های اجراشده،{' '}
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
              <label htmlFor="staged-title-fa" className="block text-sm font-semibold text-ink mb-1.5">
                عنوان نمایشنامه <span className="text-danger">*</span>
              </label>
              <input
                id="staged-title-fa"
                type="text"
                {...register('title_fa')}
                className={inputClass}
                placeholder="عنوان فارسی نمایشنامه"
              />
              <FieldError id="staged-title-error" message={errors.title_fa?.message} />
              {dup.isCheckingDuplicate && (
                <p role="status" className="mt-1 text-xs text-accent">در حال بررسی آثار مشابه…</p>
              )}
            </div>

            {dup.duplicateMatches.length > 0 && (
              <div className="sm:col-span-2 p-3.5 rounded-xl border border-warning/35 bg-warning-soft/60 space-y-2">
                <p className="text-xs font-bold text-warning">
                  آثار مشابهی در پایگاه داده یافت شد (اگر قصد افزودن بازتولید یا اجرای جدید به اثر موجود را دارید، از صفحهٔ همان اثر اقدام کنید):
                </p>
                <ul className="space-y-1.5">
                  {dup.duplicateMatches.slice(0, 4).map((m) => (
                    <li key={m.id} className="flex items-center justify-between gap-2 text-xs bg-surface/80 px-3 py-2 rounded-lg border border-border">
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
              <label htmlFor="staged-playwright-fa" className="block text-sm font-semibold text-ink mb-1.5">
                نمایشنامه‌نویس <span className="text-danger">*</span>
              </label>
              <input
                id="staged-playwright-fa"
                type="text"
                list="staged-playwright-suggestions"
                {...register('playwright_fa')}
                className={inputClass}
                placeholder="نام نویسنده (چند نویسنده با ویرگول)"
              />
              <datalist id="staged-playwright-suggestions">
                {playwrightSuggestions.map((name) => (
                  <option key={name} value={name} />
                ))}
              </datalist>
              <FieldError id="staged-playwright-error" message={errors.playwright_fa?.message} />
            </div>

            <div>
              <label htmlFor="staged-playwright-latin" className="block text-sm font-semibold text-ink mb-1.5">
                نام لاتین نویسنده{' '}
                <span className="text-xs font-normal text-ink-muted">(اختیاری — تکمیل خودکار)</span>
              </label>
              <input
                id="staged-playwright-latin"
                type="text"
                dir="ltr"
                {...register('playwright_latin')}
                className={`${inputClass} text-start`}
                placeholder="e.g. Amir Reza Koohestani"
              />
              {playwrightLatinLookup.latinJoined && playwrightLatin === playwrightLatinLookup.latinJoined && (
                <p className="mt-1 text-xs text-success">
                  نام لاتین به‌صورت خودکار از نمایهٔ ثبت‌شده وصل شد.
                </p>
              )}
            </div>

            <div>
              <label htmlFor="staged-source-lang" className="block text-sm font-semibold text-ink mb-1.5">
                زبان اصلی اثر
              </label>
              <select
                id="staged-source-lang"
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
                <label htmlFor="staged-translator-fa" className="block text-sm font-semibold text-ink mb-1.5">
                  مترجم <span className="text-danger">*</span>
                </label>
                <input
                  id="staged-translator-fa"
                  type="text"
                  list="staged-translator-suggestions"
                  {...register('translator_fa')}
                  className={inputClass}
                  placeholder="نام مترجم"
                />
                <datalist id="staged-translator-suggestions">
                  {translatorSuggestions.map((name) => (
                    <option key={name} value={name} />
                  ))}
                </datalist>
                <FieldError id="staged-translator-error" message={errors.translator_fa?.message} />
              </div>
            )}

            {sourceLanguage !== 'fa' && (
              <div>
                <label htmlFor="staged-translator-latin" className="block text-sm font-semibold text-ink mb-1.5">
                  نام لاتین مترجم{' '}
                  <span className="text-xs font-normal text-ink-muted">(اختیاری — تکمیل خودکار)</span>
                </label>
                <input
                  id="staged-translator-latin"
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
                <label htmlFor="staged-original-title" className="block text-sm font-semibold text-ink mb-1.5">
                  عنوان اصلی (زبان مبدأ)
                </label>
                <input
                  id="staged-original-title"
                  type="text"
                  dir="auto"
                  {...register('original_title')}
                  className={inputClass}
                  placeholder="Original Title"
                />
              </div>
            )}

            <div>
              <label htmlFor="staged-orig-year" className="block text-sm font-semibold text-ink mb-1.5">
                سال نگارش (اختیاری)
              </label>
              <div className="flex gap-2">
                <input
                  id="staged-orig-year"
                  type="text"
                  inputMode="numeric"
                  dir="ltr"
                  {...register('original_year')}
                  className={`${inputClass} tabular-nums text-center`}
                  placeholder="مثلاً ۱۴۰۱"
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
              <FieldError id="staged-orig-year-error" message={errors.original_year?.message} />
            </div>
          </div>
        </section>

        {/* Section 2: Stage Productions (Premiere + Optional Revivals) */}
        <section className="space-y-4">
          <div className="flex items-center justify-between gap-2 border-b border-border pb-2">
            <h2 className="text-sm font-bold text-ink">
              ۲. مشخصات اجراها (نخستین اجرا و بازتولیدها)
            </h2>
            <button
              type="button"
              onClick={() => append({ ...EMPTY_PRODUCTION, is_premiere: false })}
              className="inline-flex items-center gap-1.5 min-h-[34px] px-3 py-1 rounded-lg bg-accent-soft text-accent text-xs font-semibold hover:opacity-90 transition-opacity cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" strokeWidth={2} aria-hidden="true" />
              <span>افزودن اجرای بعدی</span>
            </button>
          </div>

          <div className="space-y-4">
            {fields.map((field, index) => {
              const prodErrors = errors.productions?.[index];
              const isPremiere = index === 0;
              return (
                <div
                  key={field.id}
                  className="p-4 rounded-xl border border-border bg-subtle/40 space-y-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-accent">
                      {isPremiere
                        ? 'نخستین اجرا (الزامی)'
                        : `بازتولید / اجرای شمارهٔ ${formatPersianNumber(index + 1)}`}
                    </span>
                    {!isPremiere && (
                      <button
                        type="button"
                        onClick={() => remove(index)}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-danger hover:underline cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
                        <span>حذف</span>
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label
                        htmlFor={`prod-dir-${index}`}
                        className="block text-xs font-semibold text-ink mb-1"
                      >
                        کارگردان <span className="text-danger">*</span>
                      </label>
                      <input
                        id={`prod-dir-${index}`}
                        type="text"
                        {...register(`productions.${index}.director_fa`)}
                        className={inputClass}
                        placeholder="نام کارگردان (چند نفر با ویرگول)"
                      />
                      <FieldError
                        id={`prod-dir-error-${index}`}
                        message={prodErrors?.director_fa?.message}
                      />
                    </div>

                    <div>
                      <label
                        htmlFor={`prod-year-${index}`}
                        className="block text-xs font-semibold text-ink mb-1"
                      >
                        سال اجرا (شمسی)
                      </label>
                      <input
                        id={`prod-year-${index}`}
                        type="text"
                        inputMode="numeric"
                        dir="ltr"
                        {...register(`productions.${index}.year_solar`)}
                        className={`${inputClass} tabular-nums text-center`}
                        placeholder="مثلاً ۱۴۰۳"
                      />
                      <FieldError
                        id={`prod-year-error-${index}`}
                        message={prodErrors?.year_solar?.message}
                      />
                    </div>

                    <div>
                      <label
                        htmlFor={`prod-city-${index}`}
                        className="block text-xs font-semibold text-ink mb-1"
                      >
                        شهر اجرا
                      </label>
                      <input
                        id={`prod-city-${index}`}
                        type="text"
                        {...register(`productions.${index}.city`)}
                        className={inputClass}
                        placeholder="تهران، مشهد، شیراز…"
                      />
                      <FieldError
                        id={`prod-city-error-${index}`}
                        message={prodErrors?.city?.message}
                      />
                    </div>

                    <div>
                      <label
                        htmlFor={`prod-venue-${index}`}
                        className="block text-xs font-semibold text-ink mb-1"
                      >
                        سالن / تماشاخانه
                      </label>
                      <input
                        id={`prod-venue-${index}`}
                        type="text"
                        {...register(`productions.${index}.venue`)}
                        className={inputClass}
                        placeholder="تئاتر شهر (سالن چهارسو)، تماشاخانه ایرانشهر…"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor={`prod-group-${index}`}
                        className="block text-xs font-semibold text-ink mb-1"
                      >
                        گروه اجرایی (اختیاری)
                      </label>
                      <input
                        id={`prod-group-${index}`}
                        type="text"
                        {...register(`productions.${index}.theater_group`)}
                        className={inputClass}
                        placeholder="نام گروه تئاتر"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor={`prod-fest-${index}`}
                        className="block text-xs font-semibold text-ink mb-1"
                      >
                        جشنواره (اختیاری)
                      </label>
                      <input
                        id={`prod-fest-${index}`}
                        type="text"
                        {...register(`productions.${index}.festival`)}
                        className={inputClass}
                        placeholder="جشنواره تئاتر فجر، دانشگاهی…"
                      />
                    </div>

                    <div className="sm:col-span-2">
                      <label
                        htmlFor={`prod-cast-${index}`}
                        className="block text-xs font-semibold text-ink mb-1"
                      >
                        بازیگران این اجرا (اختیاری)
                      </label>
                      <input
                        id={`prod-cast-${index}`}
                        type="text"
                        {...register(`productions.${index}.cast_fa`)}
                        className={inputClass}
                        placeholder="نام بازیگران را با ویرگول جدا کنید (مثلاً مهین صدری، الهام کردا، …)"
                      />
                      <FieldError
                        id={`prod-cast-error-${index}`}
                        message={prodErrors?.cast_fa?.message}
                      />
                    </div>

                    <div className="sm:col-span-2">
                      <ProductionCrewEditor
                        idPrefix={`staged-prod-${index}`}
                        members={watchedProductions[index]?.crew || []}
                        onChange={(nextCrew) =>
                          setValue(`productions.${index}.crew`, nextCrew, { shouldDirty: true })
                        }
                      />
                    </div>

                    <div className="sm:col-span-2">
                      <label
                        htmlFor={`prod-url-${index}`}
                        className="block text-xs font-semibold text-ink mb-1"
                      >
                        لینک منبع / تیوال / ایران‌تئاتر (اختیاری)
                      </label>
                      <input
                        id={`prod-url-${index}`}
                        type="url"
                        dir="ltr"
                        {...register(`productions.${index}.source_url`)}
                        className={`${inputClass} text-start`}
                        placeholder="https://www.tiwall.com/..."
                      />
                      <FieldError
                        id={`prod-url-error-${index}`}
                        message={prodErrors?.source_url?.message}
                      />
                    </div>

                    <div className="sm:col-span-2">
                      <label
                        htmlFor={`prod-notes-${index}`}
                        className="block text-xs font-semibold text-ink mb-1"
                      >
                        توضیحات اجرا (اختیاری)
                      </label>
                      <input
                        id={`prod-notes-${index}`}
                        type="text"
                        {...register(`productions.${index}.notes`)}
                        className={inputClass}
                        placeholder="جوایز، نکات اجرایی یا یادداشت کوتاه"
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Section 3: Cast, Duration, Synopsis & Tags */}
        <section className="space-y-4">
          <h2 className="text-sm font-bold text-ink border-b border-border pb-2">
            ۳. بازیگران، زمان اجرا و خلاصه (اختیاری)
          </h2>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label htmlFor="staged-cast-women" className="block text-xs font-semibold text-ink mb-1">
                بازیگر زن
              </label>
              <input
                id="staged-cast-women"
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
              <label htmlFor="staged-cast-men" className="block text-xs font-semibold text-ink mb-1">
                بازیگر مرد
              </label>
              <input
                id="staged-cast-men"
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
              <label htmlFor="staged-cast-nonsp" className="block text-xs font-semibold text-ink mb-1">
                نامشخص
              </label>
              <input
                id="staged-cast-nonsp"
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
              <label htmlFor="staged-cast-total" className="block text-xs font-semibold text-ink mb-1">
                جمع کل
              </label>
              <input
                id="staged-cast-total"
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
              className={`${inputClass} tabular-nums text-center`}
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
              className="w-full px-3.5 py-2.5 border border-border-strong rounded-xl bg-surface text-ink text-sm placeholder:text-ink-muted focus:border-accent focus:ring-2 focus:ring-accent/20"
              placeholder="خلاصه‌ای کوتاه از داستان یا موضوع نمایش…"
            />
          </div>

          <TagsSection />
        </section>

        {/* Guest Attribution */}
        {!user && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-4 bg-warning-soft border border-warning/25 rounded-xl">
            <div>
              <label htmlFor="staged-guest-name" className="block text-sm font-semibold text-ink mb-1.5">
                نام شما (اختیاری)
              </label>
              <input
                id="staged-guest-name"
                type="text"
                {...register('submitter_name')}
                className={inputClass}
                placeholder="نام و نام خانوادگی"
              />
            </div>
            <div>
              <label htmlFor="staged-guest-email" className="block text-sm font-semibold text-ink mb-1.5">
                ایمیل شما (اختیاری)
              </label>
              <input
                id="staged-guest-email"
                type="email"
                dir="ltr"
                {...register('submitter_email')}
                className={`${inputClass} text-start`}
                placeholder="example@email.com"
              />
              <FieldError id="staged-guest-email-error" message={errors.submitter_email?.message} />
            </div>
          </div>
        )}

        {/* Form Actions */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-border">
          <button
            type="button"
            onClick={() => {
              clearStagedDraft();
              lastAutoLatinRef.current = '';
              lastAutoTranslatorLatinRef.current = '';
              skipNextSaveRef.current = true;
              reset(EMPTY_STAGED_VALUES);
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
                  ? 'انتشار نمایشنامهٔ اجراشده'
                  : 'ارسال برای بررسی ویراستاران'}
          </button>
        </div>
      </form>
    </FormProvider>
  );
}
