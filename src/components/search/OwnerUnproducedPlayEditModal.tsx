import React, { useMemo, useRef, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useQueryClient } from '@tanstack/react-query';
import { ExternalLink, FileText, Mail, Trash2, Upload, X } from 'lucide-react';
import { toast } from 'sonner';
import Modal from '../ui/Modal';
import FieldError from '../ui/FieldError';
import { supabase } from '../../lib/supabase';
import { formatPersianNumber } from '../../utils/bilingual';
import { useCastTotal } from '../../hooks/useCastTotal';
import { updateUnproducedPlayByOwner } from '../submit/submitActions';
import { invalidateCatalogQueries, invalidateModerationQueries } from '../../utils/cacheInvalidation';
import { extractErrorMessage } from '../../utils/formErrorUtils';
import {
  MAX_UNPRODUCED_SYNOPSIS_LENGTH,
  MIN_UNPRODUCED_SYNOPSIS_LENGTH,
  unproducedPlaySchema,
  type UnproducedPlayFormData,
} from '../../schemas/unproducedPlaySchema';
import {
  deleteScriptSamplePdf,
  formatFileSizeKb,
  uploadScriptSamplePdf,
  validateScriptSampleFile,
} from '../../utils/scriptSampleUpload';
import { useSignedScriptSampleUrl } from '../../hooks/useSignedScriptSampleUrl';
import {
  OwnerPlayCastSection,
  OwnerPlayIdentityFields,
  OwnerPlayTagEditor,
} from './OwnerPlayMetadataFields';
import {
  buildOwnerPlayDefaultValues,
  computeCastWarning,
  OWNER_FORM_INPUT_CLASS,
} from './playDetailHelpers';
import type { Edition } from '../../types';

interface OwnerUnproducedPlayEditModalProps {
  edition: Edition;
  userId?: string;
  onClose: () => void;
  onSaved?: () => void;
}

export default function OwnerUnproducedPlayEditModal({
  edition,
  userId,
  onClose,
  onSaved,
}: OwnerUnproducedPlayEditModalProps) {
  const queryClient = useQueryClient();
  const [submitting, setSubmitting] = useState(false);
  const [newSampleFile, setNewSampleFile] = useState<File | null>(null);
  const [sampleFileError, setSampleFileError] = useState<string | null>(null);
  const [clearSample, setClearSample] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const defaultValues = useMemo<UnproducedPlayFormData>(() => {
    return {
      ...buildOwnerPlayDefaultValues(edition),
      cast_age_groups: Array.isArray(edition.cast_age_groups) ? edition.cast_age_groups : [],
      script_sample_page_count: edition.script_sample_page_count?.toString() || '',
      script_sample_note: edition.script_sample_note || '',
      allow_contact_requests: edition.allow_contact_requests ?? true,
      submitter_name: '',
      submitter_email: '',
    };
  }, [edition]);

  const {
    register,
    handleSubmit,
    control,
    setValue,
    formState: { errors },
  } = useForm<UnproducedPlayFormData>({
    resolver: zodResolver(unproducedPlaySchema) as never,
    defaultValues,
  });

  useCastTotal(control as never, setValue as never);

  const sourceLanguage = useWatch({ control, name: 'source_language' });
  const castMen = useWatch({ control, name: 'cast_men' });
  const castWomen = useWatch({ control, name: 'cast_women' });
  const castNonspecific = useWatch({ control, name: 'cast_nonspecific' });
  const castTotal = useWatch({ control, name: 'cast_total' });
  const castUnknown = useWatch({ control, name: 'cast_unknown' });
  const castAgeGroups = useWatch({ control, name: 'cast_age_groups' }) || [];
  const watchedTags = useWatch({ control, name: 'tags' }) || [];
  const synopsisValue = useWatch({ control, name: 'synopsis' }) || '';

  const {
    hasSample: hasExistingSample,
    signedUrl: existingSampleUrl,
    isLoading: isExistingSampleLoading,
    refetch: refetchExistingSampleUrl,
  } = useSignedScriptSampleUrl(edition.id, edition.script_sample_path, !clearSample);

  const castWarning = useMemo(
    () => computeCastWarning(castMen, castWomen, castNonspecific, castTotal, castUnknown),
    [castMen, castWomen, castNonspecific, castTotal, castUnknown]
  );

  const toggleAgeGroup = (groupValue: string) => {
    const current = Array.isArray(castAgeGroups) ? castAgeGroups : [];
    const next = current.includes(groupValue)
      ? current.filter((g) => g !== groupValue)
      : [...current, groupValue];
    setValue('cast_age_groups', next, { shouldDirty: true });
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const picked = e.target.files?.[0] || null;
    setSampleFileError(null);
    if (!picked) {
      setNewSampleFile(null);
      return;
    }
    const check = await validateScriptSampleFile(picked);
    if (!check.valid) {
      setNewSampleFile(null);
      setSampleFileError(check.error || 'فایل انتخاب‌شده معتبر نیست.');
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }
    setNewSampleFile(picked);
    setClearSample(false);
  };

  const onSubmit = async (data: UnproducedPlayFormData) => {
    if (submitting) return;
    setSubmitting(true);
    let uploadedNewPath: string | null = null;
    const oldSamplePath = edition.script_sample_path || null;

    try {
      if (newSampleFile) {
        let resolvedUserId = userId || '';
        if (!resolvedUserId && supabase) {
          const { data: userRes } = await supabase.auth.getUser();
          resolvedUserId = userRes?.user?.id || '';
        }
        uploadedNewPath = await uploadScriptSamplePdf(newSampleFile, resolvedUserId);
      }

      const resolvedSamplePath = uploadedNewPath ?? (clearSample ? null : oldSamplePath);

      await updateUnproducedPlayByOwner(edition.id, {
        ...data,
        script_sample_path: resolvedSamplePath,
      });

      if (oldSamplePath && (uploadedNewPath || clearSample)) {
        await deleteScriptSamplePdf(oldSamplePath);
      }

      invalidateCatalogQueries(queryClient);
      invalidateModerationQueries(queryClient);
      toast.success('مشخصات نمایشنامهٔ اجرانشده با موفقیت به‌روزرسانی شد.');
      onSaved?.();
      onClose();
    } catch (err) {
      if (uploadedNewPath) {
        await deleteScriptSamplePdf(uploadedNewPath);
      }
      const message = extractErrorMessage(err, 'خطا در ویرایش مشخصات نمایشنامه');
      toast.error(message);
    } finally {
      setSubmitting(false);
    }
  };

  const synopsisLen = synopsisValue.trim().length;

  return (
    <Modal
      onClose={onClose}
      title="ویرایش نمایشنامهٔ اجرانشده"
      subtitle={edition.title_fa}
      maxWidth="max-w-2xl"
    >
      <form
        noValidate
        onSubmit={(e) => {
          void handleSubmit(onSubmit)(e);
        }}
        className="p-4 sm:p-6 space-y-5"
        dir="rtl"
      >
        <p className="text-xs text-ink-muted leading-relaxed">
          تا پیش از تأیید نهایی توسط ویراستاران، می‌توانید مشخصات، خلاصه، فایل نمونهٔ PDF و تنظیمات تماس این نمایشنامه را ویرایش کنید.
        </p>

        <OwnerPlayIdentityFields
          register={register}
          errors={errors}
          sourceLanguage={sourceLanguage}
          idPrefix="owner-unp"
        />

        {/* Mandatory Synopsis */}
        <div>
          <div className="flex items-center justify-between gap-2 mb-1">
            <label htmlFor="owner-unp-synopsis" className="block text-sm font-semibold text-ink">
              خلاصهٔ داستان *
            </label>
            <span
              className={`text-xs tabular-nums ${
                synopsisLen >= MIN_UNPRODUCED_SYNOPSIS_LENGTH ? 'text-success font-medium' : 'text-ink-muted'
              }`}
            >
              {formatPersianNumber(synopsisLen)} / {formatPersianNumber(MAX_UNPRODUCED_SYNOPSIS_LENGTH)}
            </span>
          </div>
          <textarea
            id="owner-unp-synopsis"
            rows={4}
            {...register('synopsis')}
            className="w-full px-3.5 py-2.5 border border-border-strong rounded-xl bg-surface text-ink text-sm focus:border-accent focus:ring-2 focus:ring-accent/20"
          />
          <FieldError id="owner-unp-synopsis-err" message={errors.synopsis?.message} />
        </div>

        {/* PDF Script Sample Management */}
        <div className="p-4 rounded-xl border border-border bg-subtle/50 dark:bg-canvas/60 space-y-3">
          <h3 className="text-xs font-bold text-ink flex items-center gap-1.5">
            <FileText className="w-4 h-4 text-accent" strokeWidth={1.75} aria-hidden="true" />
            <span>فایل نمونهٔ متن (PDF)</span>
          </h3>

          <input
            ref={fileInputRef}
            id="owner-unp-sample-file"
            type="file"
            accept=".pdf,application/pdf"
            onChange={(e) => {
              void handleFileChange(e);
            }}
            className="sr-only"
          />

          {newSampleFile ? (
            <div className="flex items-center justify-between gap-2 p-2.5 rounded-lg border border-accent/35 dark:border-accent/45 bg-surface dark:bg-elevated">
              <div className="min-w-0">
                <p className="text-xs font-semibold text-ink truncate" dir="auto" title={newSampleFile.name}>
                  فایل جدید: {newSampleFile.name}
                </p>
                <p className="text-xs text-ink-muted tabular-nums">
                  {formatFileSizeKb(newSampleFile.size)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setNewSampleFile(null);
                  if (fileInputRef.current) fileInputRef.current.value = '';
                }}
                className="min-h-[44px] min-w-[44px] sm:min-h-[36px] sm:min-w-[36px] inline-flex items-center justify-center rounded-lg text-ink-muted hover:text-danger cursor-pointer"
                aria-label="لغو فایل جدید"
              >
                <X className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
              </button>
            </div>
          ) : hasExistingSample && !clearSample ? (
            <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-lg border border-border bg-surface dark:bg-elevated">
              {existingSampleUrl ? (
                <a
                  href={existingSampleUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 min-h-[44px] sm:min-h-[36px] text-xs font-semibold text-accent hover:underline"
                >
                  <ExternalLink className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
                  <span>مشاهدهٔ فایل PDF فعلی</span>
                </a>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    void refetchExistingSampleUrl();
                  }}
                  disabled={isExistingSampleLoading}
                  className="inline-flex items-center gap-1.5 min-h-[44px] sm:min-h-[36px] text-xs font-semibold text-ink-muted hover:text-accent cursor-pointer disabled:opacity-60"
                >
                  <ExternalLink className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
                  <span>{isExistingSampleLoading ? 'در حال آماده‌سازی لینک PDF…' : 'دریافت لینک فایل PDF فعلی'}</span>
                </button>
              )}
              <div className="flex items-center gap-2">
                <label
                  htmlFor="owner-unp-sample-file"
                  className="inline-flex items-center gap-1 min-h-[44px] sm:min-h-[36px] px-3 py-1 rounded-lg border border-border-strong text-xs font-semibold text-ink hover:border-accent hover:text-accent cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
                  <span>جایگزینی</span>
                </label>
                <button
                  type="button"
                  onClick={() => setClearSample(true)}
                  className="inline-flex items-center gap-1 min-h-[44px] sm:min-h-[36px] px-3 py-1 rounded-lg border border-danger/35 text-xs font-semibold text-danger hover:bg-danger-soft cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
                  <span>حذف</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-2">
              {clearSample && hasExistingSample && (
                <div className="flex items-center justify-between gap-2 text-xs text-warning">
                  <span>فایل نمونهٔ فعلی با ذخیرهٔ فرم حذف خواهد شد.</span>
                  <button
                    type="button"
                    onClick={() => setClearSample(false)}
                    className="min-h-[44px] sm:min-h-[32px] px-2 text-accent font-semibold hover:underline cursor-pointer shrink-0"
                  >
                    بازگردانی
                  </button>
                </div>
              )}
              <label
                htmlFor="owner-unp-sample-file"
                className="flex items-center justify-center gap-2 min-h-[48px] sm:min-h-[44px] px-3 py-2 rounded-xl border border-dashed border-border-strong bg-surface dark:bg-elevated/70 hover:border-accent hover:bg-accent-soft/30 dark:hover:bg-accent-soft/80 text-xs font-semibold text-ink cursor-pointer transition-colors"
              >
                <Upload className="w-4 h-4 text-accent shrink-0" strokeWidth={1.75} aria-hidden="true" />
                <span>انتخاب فایل PDF نمونهٔ متن (حداکثر ۵ مگابایت)</span>
              </label>
            </div>
          )}

          {sampleFileError && (
            <p role="alert" className="text-xs text-danger font-medium">
              {sampleFileError}
            </p>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label htmlFor="owner-unp-sample-pages" className="block text-xs font-semibold text-ink mb-1">
                تعداد صفحات نمونه
              </label>
              <input
                id="owner-unp-sample-pages"
                type="text"
                inputMode="numeric"
                dir="ltr"
                {...register('script_sample_page_count')}
                className={`${OWNER_FORM_INPUT_CLASS} tabular-nums text-center`}
              />
              <FieldError
                id="owner-unp-sample-pages-err"
                message={errors.script_sample_page_count?.message}
              />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="owner-unp-sample-note" className="block text-xs font-semibold text-ink mb-1">
                توضیح نمونهٔ متن
              </label>
              <input
                id="owner-unp-sample-note"
                type="text"
                {...register('script_sample_note')}
                className={OWNER_FORM_INPUT_CLASS}
              />
              <FieldError id="owner-unp-sample-note-err" message={errors.script_sample_note?.message} />
            </div>
          </div>
        </div>

        <OwnerPlayCastSection
          register={register}
          errors={errors}
          idPrefix="owner-unp"
          castUnknown={Boolean(castUnknown)}
          castWarning={castWarning}
          showUnknownCheckbox
          castAgeGroups={castAgeGroups}
          onToggleAgeGroup={toggleAgeGroup}
        />

        <OwnerPlayTagEditor
          idPrefix="owner-unp"
          tags={watchedTags}
          onChange={(nextTags) => setValue('tags', nextTags, { shouldDirty: true })}
        />

        {/* Contact Relay Toggle */}
        <div className="p-3.5 rounded-xl border border-border bg-subtle/50 dark:bg-canvas/60">
          <label className="flex items-start gap-2.5 min-h-[44px] cursor-pointer">
            <input
              type="checkbox"
              {...register('allow_contact_requests')}
              className="mt-1 h-4 w-4 rounded border-border-strong text-accent focus:ring-accent/30"
            />
            <span className="text-xs text-ink leading-relaxed flex items-center gap-1.5 flex-wrap">
              <Mail className="w-3.5 h-3.5 text-accent shrink-0" strokeWidth={1.75} aria-hidden="true" />
              <strong className="font-semibold">پذیرش درخواست مطالعهٔ متن و مجوز اجرا</strong>
              <span className="text-ink-muted">(ایمیل شما هرگز به درخواست‌کننده نمایش داده نمی‌شود)</span>
            </span>
          </label>
        </div>

        {/* Footer Actions */}
        <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2 pt-3 border-t border-border">
          <button
            type="button"
            onClick={onClose}
            className="w-full sm:w-auto min-h-[44px] sm:min-h-[40px] px-4 py-2 rounded-xl border border-border-strong bg-surface text-ink-muted hover:text-ink text-sm font-semibold cursor-pointer"
          >
            انصراف
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="w-full sm:w-auto min-h-[44px] sm:min-h-[40px] px-5 py-2 rounded-xl bg-accent text-accent-fg hover:bg-accent-hover text-sm font-bold disabled:opacity-50 cursor-pointer"
          >
            {submitting ? 'در حال ذخیره…' : 'ذخیرهٔ تغییرات'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
