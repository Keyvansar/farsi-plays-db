import React, { useMemo, useRef, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useQueryClient } from '@tanstack/react-query';
import { ExternalLink, FileText, Mail, Plus, Trash2, Upload, X } from 'lucide-react';
import { toast } from 'sonner';
import Modal from '../ui/Modal';
import FieldError from '../ui/FieldError';
import { supabase } from '../../lib/supabase';
import { CAST_AGE_GROUP_OPTIONS, SOURCE_LANGUAGE_OPTIONS } from '../../constants/editionConstants';
import { formatPersianNumber, parseFlexibleDigits } from '../../utils/bilingual';
import { normalizeFarsi } from '../../utils/textUtils';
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
import type { Edition } from '../../types';

interface OwnerUnproducedPlayEditModalProps {
  edition: Edition;
  userId?: string;
  onClose: () => void;
  onSaved?: () => void;
}

const inputClass =
  'w-full min-h-[42px] px-3.5 py-2 border border-border-strong rounded-xl bg-surface text-ink text-sm focus:border-accent focus:ring-2 focus:ring-accent/20';

export default function OwnerUnproducedPlayEditModal({
  edition,
  userId,
  onClose,
  onSaved,
}: OwnerUnproducedPlayEditModalProps) {
  const queryClient = useQueryClient();
  const [submitting, setSubmitting] = useState(false);
  const [tagInput, setTagInput] = useState('');
  const [newSampleFile, setNewSampleFile] = useState<File | null>(null);
  const [sampleFileError, setSampleFileError] = useState<string | null>(null);
  const [clearSample, setClearSample] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const defaultValues = useMemo<UnproducedPlayFormData>(() => {
    const work = edition.works;
    const resolvedCal: 'solar' | 'gregorian' | 'bce' =
      edition.original_year != null && edition.original_year < 0
        ? 'bce'
        : edition.original_year_calendar || (work?.source_language === 'fa' ? 'solar' : 'gregorian');

    return {
      title_fa: edition.title_fa || '',
      playwright_fa: (work?.playwright_fa || []).join('، '),
      playwright_latin: (work?.playwright_latin || []).join(', '),
      source_language: work?.source_language || 'fa',
      translator_fa: (edition.translator_fa || []).join('، '),
      translator_latin: (edition.translator_latin || []).join(', '),
      original_title: work?.original_title || '',
      title_en: work?.title_en || '',
      alternative_titles: (work?.alternative_titles || []).join('، '),
      original_year: edition.original_year != null ? String(Math.abs(edition.original_year)) : '',
      original_year_calendar: resolvedCal,
      cast_men: edition.cast_men?.toString() || '',
      cast_women: edition.cast_women?.toString() || '',
      cast_nonspecific: edition.cast_nonspecific?.toString() || '',
      cast_total: edition.cast_total?.toString() || '',
      cast_unknown:
        !edition.cast_total && !edition.cast_men && !edition.cast_women && !edition.cast_nonspecific,
      duration_minutes: edition.duration_minutes?.toString() || '',
      cast_age_groups: Array.isArray(edition.cast_age_groups) ? edition.cast_age_groups : [],
      synopsis: edition.synopsis || '',
      script_sample_page_count: edition.script_sample_page_count?.toString() || '',
      script_sample_note: edition.script_sample_note || '',
      allow_contact_requests: edition.allow_contact_requests ?? true,
      tags:
        edition.edition_tags
          ?.map((et) => et.taxonomy?.label_fa)
          .filter((t): t is string => Boolean(t)) || [],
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

  const handleAddTag = () => {
    const clean = normalizeFarsi(tagInput);
    if (!clean) return;
    if (!watchedTags.includes(clean)) {
      setValue('tags', [...watchedTags, clean], { shouldDirty: true });
    }
    setTagInput('');
  };

  const handleRemoveTag = (tagToRemove: string) => {
    setValue(
      'tags',
      watchedTags.filter((t) => t !== tagToRemove),
      { shouldDirty: true }
    );
  };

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
        className="p-6 space-y-5"
        dir="rtl"
      >
        <p className="text-xs text-ink-muted leading-relaxed">
          تا پیش از تأیید نهایی توسط ویراستاران، می‌توانید مشخصات، خلاصه، فایل نمونهٔ PDF و تنظیمات تماس این نمایشنامه را ویرایش کنید.
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="sm:col-span-2">
            <label htmlFor="owner-unp-title" className="block text-sm font-semibold text-ink mb-1">
              عنوان نمایشنامه *
            </label>
            <input id="owner-unp-title" type="text" {...register('title_fa')} className={inputClass} />
            <FieldError id="owner-unp-title-err" message={errors.title_fa?.message} />
          </div>

          <div>
            <label htmlFor="owner-unp-pw" className="block text-sm font-semibold text-ink mb-1">
              نویسنده *
            </label>
            <input id="owner-unp-pw" type="text" {...register('playwright_fa')} className={inputClass} />
            <FieldError id="owner-unp-pw-err" message={errors.playwright_fa?.message} />
          </div>

          <div>
            <label htmlFor="owner-unp-pw-latin" className="block text-sm font-semibold text-ink mb-1">
              نام لاتین نویسنده
            </label>
            <input
              id="owner-unp-pw-latin"
              type="text"
              dir="ltr"
              {...register('playwright_latin')}
              className={`${inputClass} text-start`}
            />
          </div>

          <div>
            <label htmlFor="owner-unp-lang" className="block text-sm font-semibold text-ink mb-1">
              زبان اصلی
            </label>
            <select id="owner-unp-lang" {...register('source_language')} className={inputClass}>
              {SOURCE_LANGUAGE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="owner-unp-year" className="block text-sm font-semibold text-ink mb-1">
              سال نگارش
            </label>
            <div className="flex gap-2">
              <input
                id="owner-unp-year"
                type="text"
                inputMode="numeric"
                dir="ltr"
                {...register('original_year')}
                className={`${inputClass} tabular-nums text-center`}
              />
              <select
                aria-label="تقویم سال نگارش"
                {...register('original_year_calendar')}
                className="min-h-[42px] px-2.5 border border-border-strong rounded-xl text-xs font-semibold bg-surface text-ink"
              >
                <option value="solar">شمسی</option>
                <option value="gregorian">میلادی</option>
                <option value="bce">ق.م</option>
              </select>
            </div>
            <FieldError id="owner-unp-year-err" message={errors.original_year?.message} />
          </div>

          {sourceLanguage !== 'fa' && (
            <>
              <div>
                <label htmlFor="owner-unp-tr" className="block text-sm font-semibold text-ink mb-1">
                  مترجم *
                </label>
                <input id="owner-unp-tr" type="text" {...register('translator_fa')} className={inputClass} />
                <FieldError id="owner-unp-tr-err" message={errors.translator_fa?.message} />
              </div>
              <div>
                <label htmlFor="owner-unp-tr-latin" className="block text-sm font-semibold text-ink mb-1">
                  نام لاتین مترجم
                </label>
                <input
                  id="owner-unp-tr-latin"
                  type="text"
                  dir="ltr"
                  {...register('translator_latin')}
                  className={`${inputClass} text-start`}
                />
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="owner-unp-orig-title" className="block text-sm font-semibold text-ink mb-1">
                  عنوان اصلی
                </label>
                <input
                  id="owner-unp-orig-title"
                  type="text"
                  dir="auto"
                  {...register('original_title')}
                  className={inputClass}
                />
              </div>
            </>
          )}
        </div>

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
        <div className="p-4 rounded-xl border border-border bg-subtle/40 space-y-3">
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
            <div className="flex items-center justify-between gap-2 p-2.5 rounded-lg border border-accent/30 bg-surface">
              <div className="min-w-0">
                <p className="text-xs font-semibold text-ink truncate" dir="auto">
                  فایل جدید: {newSampleFile.name}
                </p>
                <p className="text-[11px] text-ink-muted tabular-nums">
                  {formatFileSizeKb(newSampleFile.size)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setNewSampleFile(null);
                  if (fileInputRef.current) fileInputRef.current.value = '';
                }}
                className="min-h-[34px] min-w-[34px] inline-flex items-center justify-center rounded-lg text-ink-muted hover:text-danger cursor-pointer"
                aria-label="لغو فایل جدید"
              >
                <X className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
              </button>
            </div>
          ) : hasExistingSample && !clearSample ? (
            <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-lg border border-border bg-surface">
              {existingSampleUrl ? (
                <a
                  href={existingSampleUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-accent hover:underline"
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
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink-muted hover:text-accent cursor-pointer disabled:opacity-60"
                >
                  <ExternalLink className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
                  <span>{isExistingSampleLoading ? 'در حال آماده‌سازی لینک PDF…' : 'دریافت لینک فایل PDF فعلی'}</span>
                </button>
              )}
              <div className="flex items-center gap-2">
                <label
                  htmlFor="owner-unp-sample-file"
                  className="inline-flex items-center gap-1 min-h-[34px] px-2.5 py-1 rounded-lg border border-border-strong text-xs font-semibold text-ink hover:border-accent hover:text-accent cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
                  <span>جایگزینی</span>
                </label>
                <button
                  type="button"
                  onClick={() => setClearSample(true)}
                  className="inline-flex items-center gap-1 min-h-[34px] px-2.5 py-1 rounded-lg border border-danger/30 text-xs font-semibold text-danger hover:bg-danger-soft cursor-pointer"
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
                    className="text-accent font-semibold hover:underline cursor-pointer"
                  >
                    بازگردانی
                  </button>
                </div>
              )}
              <label
                htmlFor="owner-unp-sample-file"
                className="flex items-center justify-center gap-2 min-h-[42px] px-3 py-2 rounded-xl border border-dashed border-border-strong bg-surface hover:border-accent text-xs font-semibold text-ink cursor-pointer"
              >
                <Upload className="w-4 h-4 text-accent" strokeWidth={1.75} aria-hidden="true" />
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
                className={`${inputClass} tabular-nums text-center`}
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
                className={inputClass}
              />
              <FieldError id="owner-unp-sample-note-err" message={errors.script_sample_note?.message} />
            </div>
          </div>
        </div>

        {/* Cast, Duration & Age Groups */}
        <div className="space-y-3">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label htmlFor="owner-unp-women" className="block text-xs font-semibold text-ink mb-1">
                بازیگر زن
              </label>
              <input
                id="owner-unp-women"
                type="text"
                inputMode="numeric"
                dir="ltr"
                disabled={castUnknown}
                {...register('cast_women')}
                className={`${inputClass} tabular-nums text-center`}
              />
            </div>
            <div>
              <label htmlFor="owner-unp-men" className="block text-xs font-semibold text-ink mb-1">
                بازیگر مرد
              </label>
              <input
                id="owner-unp-men"
                type="text"
                inputMode="numeric"
                dir="ltr"
                disabled={castUnknown}
                {...register('cast_men')}
                className={`${inputClass} tabular-nums text-center`}
              />
            </div>
            <div>
              <label htmlFor="owner-unp-nonsp" className="block text-xs font-semibold text-ink mb-1">
                نامشخص
              </label>
              <input
                id="owner-unp-nonsp"
                type="text"
                inputMode="numeric"
                dir="ltr"
                disabled={castUnknown}
                {...register('cast_nonspecific')}
                className={`${inputClass} tabular-nums text-center`}
              />
            </div>
            <div>
              <label htmlFor="owner-unp-total" className="block text-xs font-semibold text-ink mb-1">
                جمع کل
              </label>
              <input
                id="owner-unp-total"
                type="text"
                inputMode="numeric"
                dir="ltr"
                disabled={castUnknown}
                {...register('cast_total')}
                className={`${inputClass} tabular-nums text-center font-semibold`}
              />
            </div>
          </div>
          {castWarning && <p className="text-xs text-warning">{castWarning}</p>}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-start">
            <div>
              <label htmlFor="owner-unp-dur" className="block text-xs font-semibold text-ink mb-1">
                مدت زمان تقریبی اجرا (دقیقه)
              </label>
              <input
                id="owner-unp-dur"
                type="text"
                inputMode="numeric"
                dir="ltr"
                {...register('duration_minutes')}
                className={`${inputClass} tabular-nums text-center`}
              />
              <FieldError id="owner-unp-dur-err" message={errors.duration_minutes?.message} />
            </div>
            <div>
              <span className="block text-xs font-semibold text-ink mb-1">ردهٔ سنی</span>
              <div className="flex flex-wrap gap-1.5">
                {CAST_AGE_GROUP_OPTIONS.map((opt) => {
                  const active = castAgeGroups.includes(opt.value);
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      aria-pressed={active}
                      onClick={() => toggleAgeGroup(opt.value)}
                      className={`min-h-[34px] px-2.5 py-1 rounded-lg text-xs font-semibold border cursor-pointer ${
                        active
                          ? 'bg-accent text-accent-fg border-accent'
                          : 'bg-surface text-ink-muted border-border-strong hover:text-ink'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        {/* Tags */}
        <div className="space-y-2">
          <label htmlFor="owner-unp-tag-input" className="block text-xs font-semibold text-ink">
            برچسب‌ها
          </label>
          <div className="flex gap-2">
            <input
              id="owner-unp-tag-input"
              type="text"
              value={tagInput}
              onChange={(e) => setTagInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleAddTag();
                }
              }}
              placeholder="برچسب جدید..."
              className={inputClass}
            />
            <button
              type="button"
              onClick={handleAddTag}
              className="min-h-[42px] px-3.5 rounded-xl border border-border-strong bg-subtle text-ink text-xs font-semibold inline-flex items-center gap-1 hover:border-accent cursor-pointer shrink-0"
            >
              <Plus className="w-3.5 h-3.5" strokeWidth={2} aria-hidden="true" />
              <span>افزودن</span>
            </button>
          </div>
          {watchedTags.length > 0 && (
            <div className="flex flex-wrap gap-1.5 pt-1">
              {watchedTags.map((tag) => (
                <span
                  key={tag}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-subtle border border-border text-xs text-ink"
                >
                  <bdi>{tag}</bdi>
                  <button
                    type="button"
                    onClick={() => handleRemoveTag(tag)}
                    aria-label={`حذف برچسب ${tag}`}
                    className="text-ink-muted hover:text-danger cursor-pointer"
                  >
                    <X className="w-3 h-3" strokeWidth={2} aria-hidden="true" />
                  </button>
                </span>
              ))}
            </div>
          )}
        </div>

        {/* Contact Relay Toggle */}
        <div className="p-3.5 rounded-xl border border-border bg-subtle/40">
          <label className="flex items-start gap-2.5 cursor-pointer">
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
        <div className="flex items-center justify-end gap-2 pt-3 border-t border-border">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] px-4 py-2 rounded-xl border border-border-strong bg-surface text-ink-muted hover:text-ink text-sm font-semibold cursor-pointer"
          >
            انصراف
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="min-h-[40px] px-5 py-2 rounded-xl bg-accent text-accent-fg hover:bg-accent-hover text-sm font-bold disabled:opacity-50 cursor-pointer"
          >
            {submitting ? 'در حال ذخیره…' : 'ذخیرهٔ تغییرات'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
