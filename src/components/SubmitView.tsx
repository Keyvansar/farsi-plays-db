import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useForm, FormProvider, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useQueryClient } from '@tanstack/react-query';
import { ChevronDown } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { submitPendingSubmission } from '../utils/submissionIntake';
import { editionSchema, type EditionFormData } from '../schemas/editionSchema';
import { useCastTotal } from '../hooks/useCastTotal';
import { useSubmitDraft } from '../hooks/useSubmitDraft';
import { useDuplicateDetection, type DuplicateMode } from '../hooks/useDuplicateDetection';
import { Link } from 'react-router-dom';
import { usePageMeta } from '../hooks/usePageMeta';
import { useUserRole } from '../hooks/useUserRole';
import { usePublicAppSettings } from '../hooks/usePublicAppSettings';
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
import SubmitKindTabs, { type SubmitKind } from './submit/SubmitKindTabs';
import {
  EMPTY_FORM_VALUES,
  SUBMIT_ERROR_ID_MAP,
  SUBMIT_PRIMARY_FIELD_IDS,
  buildCompleteModeState,
  buildNewEditionModeValues,
  computeCastMismatchWarning,
} from './submit/submitFormHelpers';
import FieldError from './ui/FieldError';
import FormErrorSummary from './ui/FormErrorSummary';
import { extractErrorMessage, extractFormErrorItems } from '../utils/formErrorUtils';
import { toast } from 'sonner';
import { invalidateCatalogQueries, invalidateModerationQueries } from '../utils/cacheInvalidation';

interface SubmitViewProps {
  user: { id?: string; email?: string; email_confirmed_at?: string | null } | null;
}

export default function SubmitView({ user }: SubmitViewProps) {
  const queryClient = useQueryClient();
  const { canModerate: roleCanModerate, isLoading: roleLoading } = useUserRole(user);
  const { settings: publicSettings } = usePublicAppSettings();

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

  const [submitKind, setSubmitKind] = useState<SubmitKind>(() => {
    if (typeof window === 'undefined') return 'single';
    const kind = new URLSearchParams(window.location.search).get('kind');
    if (kind === 'collection' || kind === 'staged' || kind === 'unproduced') return kind;
    return 'single';
  });
  const [showOptional, setShowOptional] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [lastSubmitTime, setLastSubmitTime] = useState(0);
  const [errorFocusTrigger, setErrorFocusTrigger] = useState(0);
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

  useEffect(() => {
    return () => {
      if (modeTimerRef.current) clearTimeout(modeTimerRef.current);
      if (resetTimerRef.current) clearTimeout(resetTimerRef.current);
    };
  }, []);

  const castMen = useWatch({ control, name: 'cast_men' });
  const castWomen = useWatch({ control, name: 'cast_women' });
  const castNonspecific = useWatch({ control, name: 'cast_nonspecific' });
  const castTotal = useWatch({ control, name: 'cast_total' });
  const castUnknown = useWatch({ control, name: 'cast_unknown' });

  const castWarning = useMemo(
    () =>
      computeCastMismatchWarning({
        castUnknown: Boolean(castUnknown),
        castMen,
        castWomen,
        castNonspecific,
        castTotal,
      }),
    [castMen, castWomen, castNonspecific, castTotal, castUnknown],
  );

  const sourceLanguage = useWatch({ control, name: 'source_language' });
  const isOriginalTitleDirty = !!methods.formState.dirtyFields.original_title;

  useEffect(() => {
    if (
      sourceLanguage === 'fa' &&
      watchedTitle &&
      !dup.lockedFields.original_title &&
      !isOriginalTitleDirty
    ) {
      setValue('original_title', watchedTitle, { shouldDirty: false });
    }
  }, [sourceLanguage, watchedTitle, dup.lockedFields.original_title, isOriginalTitleDirty, setValue]);

  const handleModeChange = (mode: DuplicateMode) => {
    dup.handleModeChange(mode);

    if (mode === 'complete' && dup.selectedMergeTarget) {
      const { locks, values } = buildCompleteModeState(dup.selectedMergeTarget);
      dup.setLockedFields(locks);
      draft.blockSave();
      reset(values);
      if (modeTimerRef.current) clearTimeout(modeTimerRef.current);
      modeTimerRef.current = setTimeout(() => draft.unblockSave(), 1200);
      setShowOptional(true);
    } else if (mode === 'new_edition' && dup.selectedMergeTarget) {
      dup.setLockedFields({});
      draft.blockSave();
      reset(buildNewEditionModeValues(dup.selectedMergeTarget));
      if (modeTimerRef.current) clearTimeout(modeTimerRef.current);
      modeTimerRef.current = setTimeout(() => draft.unblockSave(), 1200);
      setShowOptional(true);
    } else {
      dup.setLockedFields({});
    }
  };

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

      if (dup.isNewEdition && dup.selectedMergeTarget) {
        const existingWorkId = dup.selectedMergeTarget.works?.id;
        if (!existingWorkId) throw new Error('Work ID not found');

        if (canModerate) {
          await insertNewEdition(p, existingWorkId);
          invalidateCatalogQueries(queryClient);
          toast.success('نسخه جدید با موفقیت ثبت و تأیید شد.');
        } else {
          await queueNewEdition(p, existingWorkId, user);
          invalidateModerationQueries(queryClient);
          toast.success('نسخه جدید برای بررسی ثبت شد.');
        }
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
      } else if (canModerate) {
        await insertDirectly(p);
        invalidateCatalogQueries(queryClient);
        toast.success('اثر با موفقیت ثبت و تأیید شد.');
      } else {
        if (!supabase) throw new Error('اتصال به پایگاه داده برقرار نیست');
        await submitPendingSubmission(supabase, {
          action_type: 'new_submission',
          submitted_by: user?.id || null,
          payload: p as unknown as Record<string, unknown>,
        });
        invalidateModerationQueries(queryClient);
        toast.success('اثر شما برای بررسی ثبت شد. پس از تأیید ویراستاران منتشر خواهد شد.');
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

  const handleClearForm = () => {
    draft.clearDraft();
    dup.resetDuplicateState();
    setShowOptional(false);
    toast.info('فرم پاک شد.');
  };

  return (
    <main className="max-w-3xl mx-auto" dir="rtl">
      <div className="surface-card rounded-2xl p-4 sm:p-8">
        <h1 className="text-xl sm:text-2xl font-bold text-ink mb-2">ثبت اثر جدید</h1>
        <p className="text-sm text-ink-muted mb-5">
          {user
            ? 'نوع اثر را انتخاب کنید و اطلاعات را وارد نمایید. فیلدهای ستاره‌دار الزامی هستند.'
            : 'شما به‌عنوان مهمان ثبت می‌کنید؛ اثر پس از بررسی ویراستاران منتشر خواهد شد.'}
        </p>

        {!user && !publicSettings.guestSubmissionsEnabled && (
          <div
            role="alert"
            className="mb-5 p-4 rounded-xl border border-warning/40 dark:border-warning/50 bg-warning-soft/40 dark:bg-warning-soft/75 text-sm text-ink flex flex-wrap items-center justify-between gap-3"
          >
            <p className="leading-6">
              ثبت اثر توسط کاربران مهمان موقتاً غیرفعال شده است. برای ارسال اثر لطفاً وارد حساب کاربری خود شوید.
            </p>
            <Link
              to="/login"
              className="w-full sm:w-auto min-h-[44px] sm:min-h-[40px] px-4 py-2 rounded-lg bg-accent hover:bg-accent-hover text-accent-fg text-xs font-semibold inline-flex items-center justify-center whitespace-nowrap"
            >
              ورود / ثبت‌نام
            </Link>
          </div>
        )}

        <SubmitKindTabs value={submitKind} onChange={setSubmitKind} />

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

                {dup.isNewEdition && dup.selectedMergeTarget && (
                  <div className="p-4 bg-success-soft border border-success/30 dark:border-success/45 rounded-xl">
                    <p className="text-sm font-bold text-success">
                      این نسخه به اثر زیر متصل خواهد شد:
                    </p>
                    <p className="text-sm text-success mt-1">
                      «{dup.selectedMergeTarget.title_fa}»
                      {dup.selectedMergeTarget.works?.playwright_fa &&
                        dup.selectedMergeTarget.works.playwright_fa.length > 0 && (
                          <span> — {dup.selectedMergeTarget.works.playwright_fa.join('، ')}</span>
                        )}
                    </p>
                    <p className="text-xs text-success mt-1">
                      اطلاعات نویسنده و زبان اصلی از اثر موجود کپی شده است.
                      فقط اطلاعات نسخه جدید (مترجم، ناشر، سال و...) را وارد کنید.
                    </p>
                  </div>
                )}

                {dup.isCompletingDuplicate && dup.selectedMergeTarget && (
                  <div className="p-4 bg-accent-soft border border-accent/30 dark:border-accent/45 rounded-xl">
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
                  <label htmlFor="submit-synopsis" className="block text-sm font-semibold text-ink mb-1.5">
                    خلاصه اثر
                  </label>
                  <textarea
                    id="submit-synopsis"
                    {...methods.register('synopsis')}
                    rows={4}
                    disabled={!!dup.lockedFields.synopsis}
                    className={`w-full px-3.5 py-2.5 border border-border-strong rounded-xl focus:border-accent focus:ring-2 focus:ring-accent/20 placeholder:text-ink-muted transition-colors ${dup.lockedFields.synopsis ? 'bg-subtle dark:bg-canvas/40 text-ink-muted cursor-not-allowed' : 'bg-surface dark:bg-canvas/65 text-ink'}`}
                    placeholder="خلاصه‌ای از داستان..."
                  />
                  <FieldError id="synopsis-error" message={methods.formState.errors.synopsis?.message} />
                </div>

                <button
                  type="button"
                  aria-expanded={showOptional}
                  onClick={() => setShowOptional(!showOptional)}
                  className="w-full min-h-[44px] py-2 px-4 bg-subtle dark:bg-elevated hover:bg-accent-soft border border-border rounded-xl text-sm font-medium text-ink-muted hover:text-ink transition-colors duration-150 inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <span>{showOptional ? 'بستن فیلدهای اختیاری' : 'فیلدهای اختیاری'}</span>
                  <ChevronDown
                    className={`w-4 h-4 transition-transform duration-150 ${showOptional ? 'rotate-180' : ''}`}
                    strokeWidth={1.75}
                    aria-hidden="true"
                  />
                </button>

                {showOptional && <OptionalFields castWarning={castWarning} lockedFields={dup.lockedFields} />}

                {!user && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-4 bg-warning-soft border border-warning/25 dark:border-warning/45 rounded-xl">
                    <div>
                      <label htmlFor="submit-guest-name" className="block text-sm font-semibold text-ink mb-1.5">
                        نام شما (اختیاری)
                      </label>
                      <input
                        id="submit-guest-name"
                        type="text"
                        {...methods.register('submitter_name')}
                        className="w-full min-h-[44px] px-3.5 py-2.5 border border-border-strong rounded-xl bg-surface dark:bg-canvas/65 text-ink placeholder:text-ink-muted focus:border-accent focus:ring-2 focus:ring-accent/20 transition-colors"
                        placeholder="نام و نام خانوادگی"
                      />
                    </div>
                    <div>
                      <label htmlFor="submit-guest-email" className="block text-sm font-semibold text-ink mb-1.5">
                        ایمیل شما (اختیاری)
                      </label>
                      <input
                        id="submit-guest-email"
                        type="email"
                        {...methods.register('submitter_email')}
                        className="w-full min-h-[44px] px-3.5 py-2.5 border border-border-strong rounded-xl bg-surface dark:bg-canvas/65 text-ink placeholder:text-ink-muted focus:border-accent focus:ring-2 focus:ring-accent/20 transition-colors"
                        placeholder="example@email.com"
                        dir="ltr"
                      />
                    </div>
                  </div>
                )}

                <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-3 pt-4 border-t border-border">
                  <button
                    type="button"
                    onClick={handleClearForm}
                    className="w-full sm:w-auto min-h-[44px] px-4 py-2.5 bg-surface dark:bg-elevated hover:bg-subtle border border-border-strong text-ink-muted hover:text-ink rounded-xl text-sm font-semibold transition-colors cursor-pointer"
                  >
                    پاک کردن فرم
                  </button>
                  <button
                    type="submit"
                    disabled={submitting || dup.isCheckingDuplicate}
                    className="w-full sm:w-auto min-h-[46px] sm:min-h-[44px] px-7 py-2.5 bg-accent text-accent-fg rounded-xl text-sm font-bold hover:bg-accent-hover disabled:opacity-50 transition-colors cursor-pointer disabled:cursor-not-allowed"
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