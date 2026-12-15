import React, { useMemo, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useQueryClient } from '@tanstack/react-query';
import { Plus, X } from 'lucide-react';
import { toast } from 'sonner';
import Modal from '../ui/Modal';
import FieldError from '../ui/FieldError';
import { SOURCE_LANGUAGE_OPTIONS } from '../../constants/editionConstants';
import { formatPersianNumber, parseFlexibleDigits } from '../../utils/bilingual';
import { normalizeFarsi } from '../../utils/textUtils';
import { useCastTotal } from '../../hooks/useCastTotal';
import { updateStagedPlayByOwner } from '../submit/submitActions';
import { invalidateCatalogQueries, invalidateModerationQueries } from '../../utils/cacheInvalidation';
import { extractErrorMessage } from '../../utils/formErrorUtils';
import type { Edition } from '../../types';

const optionalIntString = ({
  min = 0,
  max = 999999,
  allowNegative = false,
  disallowZero = false,
  message,
}: {
  min?: number;
  max?: number;
  allowNegative?: boolean;
  disallowZero?: boolean;
  message: string;
}) =>
  z
    .string()
    .optional()
    .default('')
    .refine(
      (val) => {
        if (!val || val.trim() === '') return true;
        const normalized = parseFlexibleDigits(val.trim());
        const pattern = allowNegative ? /^-?\d+$/ : /^\d+$/;
        if (!pattern.test(normalized)) return false;
        const num = parseInt(normalized, 10);
        if (disallowZero && num === 0) return false;
        return num >= min && num <= max;
      },
      { message }
    );

const ownerStagedPlaySchema = z
  .object({
    title_fa: z.string().trim().min(2, 'عنوان نمایشنامه باید حداقل ۲ حرف باشد'),
    playwright_fa: z.string().trim().min(2, 'نام نمایشنامه‌نویس الزامی است'),
    playwright_latin: z.string().optional().default(''),
    source_language: z.string().default('fa'),
    translator_fa: z.string().optional().default(''),
    translator_latin: z.string().optional().default(''),
    original_title: z.string().optional().default(''),
    title_en: z.string().optional().default(''),
    alternative_titles: z.string().optional().default(''),
    original_year: optionalIntString({
      min: -1000,
      max: 2200,
      allowNegative: true,
      disallowZero: true,
      message: 'سال نگارش نامعتبر است',
    }),
    original_year_calendar: z.enum(['solar', 'gregorian', 'bce']).optional().default('solar'),
    cast_men: optionalIntString({ min: 0, max: 500, message: 'تعداد بازیگر مرد نامعتبر است' }),
    cast_women: optionalIntString({ min: 0, max: 500, message: 'تعداد بازیگر زن نامعتبر است' }),
    cast_nonspecific: optionalIntString({ min: 0, max: 500, message: 'تعداد بازیگر نامشخص نامعتبر است' }),
    cast_total: optionalIntString({ min: 0, max: 1000, message: 'مجموع بازیگران نامعتبر است' }),
    cast_unknown: z.boolean().default(false),
    duration_minutes: optionalIntString({
      min: 1,
      max: 1440,
      message: 'زمان اجرا باید عدد مثبت (به دقیقه) باشد',
    }),
    synopsis: z.string().optional().default(''),
    tags: z.array(z.string()).default([]),
  })
  .refine(
    (data) => {
      if (data.source_language !== 'fa') {
        return Boolean(data.translator_fa && data.translator_fa.trim().length >= 2);
      }
      return true;
    },
    { message: 'نام مترجم برای آثار ترجمه‌شده الزامی است', path: ['translator_fa'] }
  );

type OwnerStagedPlayFormData = z.infer<typeof ownerStagedPlaySchema>;

interface OwnerStagedPlayEditModalProps {
  edition: Edition;
  onClose: () => void;
  onSaved?: () => void;
}

export default function OwnerStagedPlayEditModal({
  edition,
  onClose,
  onSaved,
}: OwnerStagedPlayEditModalProps) {
  const queryClient = useQueryClient();
  const [submitting, setSubmitting] = useState(false);
  const [tagInput, setTagInput] = useState('');

  const defaultValues = useMemo<OwnerStagedPlayFormData>(() => {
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
      cast_unknown: !edition.cast_total && !edition.cast_men && !edition.cast_women && !edition.cast_nonspecific,
      duration_minutes: edition.duration_minutes?.toString() || '',
      synopsis: edition.synopsis || '',
      tags: edition.edition_tags?.map((et) => et.taxonomy?.label_fa).filter((t): t is string => Boolean(t)) || [],
    };
  }, [edition]);

  const {
    register,
    handleSubmit,
    control,
    setValue,
    formState: { errors },
  } = useForm<OwnerStagedPlayFormData>({
    resolver: zodResolver(ownerStagedPlaySchema) as never,
    defaultValues,
  });

  useCastTotal(control as never, setValue as never);

  const sourceLanguage = useWatch({ control, name: 'source_language' });
  const castMen = useWatch({ control, name: 'cast_men' });
  const castWomen = useWatch({ control, name: 'cast_women' });
  const castNonspecific = useWatch({ control, name: 'cast_nonspecific' });
  const castTotal = useWatch({ control, name: 'cast_total' });
  const castUnknown = useWatch({ control, name: 'cast_unknown' });
  const watchedTags = useWatch({ control, name: 'tags' }) || [];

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

  const onSubmit = async (data: OwnerStagedPlayFormData) => {
    setSubmitting(true);
    try {
      await updateStagedPlayByOwner(edition.id, data);
      invalidateCatalogQueries(queryClient);
      invalidateModerationQueries(queryClient);
      toast.success('مشخصات نمایشنامه با موفقیت به‌روزرسانی شد.');
      onSaved?.();
      onClose();
    } catch (err) {
      const message = extractErrorMessage(err, 'خطا در ویرایش مشخصات نمایشنامه');
      toast.error(message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      onClose={onClose}
      title="ویرایش مشخصات نمایشنامه"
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
          تا پیش از تأیید نهایی توسط ویراستاران، می‌توانید مشخصات نمایشنامهٔ اجراشده‌ای را که خودتان ثبت کرده‌اید ویرایش کنید.
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="sm:col-span-2">
            <label htmlFor="owner-title-fa" className="block text-sm font-semibold text-ink mb-1">
              عنوان نمایشنامه *
            </label>
            <input
              id="owner-title-fa"
              type="text"
              {...register('title_fa')}
              className="w-full min-h-[42px] px-3.5 py-2 border border-border-strong rounded-xl bg-surface text-ink text-sm focus:border-accent focus:ring-2 focus:ring-accent/20"
            />
            <FieldError id="owner-title-fa-error" message={errors.title_fa?.message} />
          </div>

          <div>
            <label htmlFor="owner-playwright-fa" className="block text-sm font-semibold text-ink mb-1">
              نویسنده *
            </label>
            <input
              id="owner-playwright-fa"
              type="text"
              {...register('playwright_fa')}
              className="w-full min-h-[42px] px-3.5 py-2 border border-border-strong rounded-xl bg-surface text-ink text-sm focus:border-accent focus:ring-2 focus:ring-accent/20"
            />
            <FieldError id="owner-playwright-fa-error" message={errors.playwright_fa?.message} />
          </div>

          <div>
            <label htmlFor="owner-playwright-latin" className="block text-sm font-semibold text-ink mb-1">
              نام لاتین نویسنده
            </label>
            <input
              id="owner-playwright-latin"
              type="text"
              dir="ltr"
              {...register('playwright_latin')}
              className="w-full min-h-[42px] px-3.5 py-2 border border-border-strong rounded-xl bg-surface text-ink text-sm focus:border-accent focus:ring-2 focus:ring-accent/20"
              placeholder="e.g. Bahram Beyzaie"
            />
          </div>

          <div>
            <label htmlFor="owner-source-lang" className="block text-sm font-semibold text-ink mb-1">
              زبان اصلی
            </label>
            <select
              id="owner-source-lang"
              {...register('source_language')}
              className="w-full min-h-[42px] px-3 py-2 border border-border-strong rounded-xl bg-surface text-ink text-sm focus:border-accent"
            >
              {SOURCE_LANGUAGE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          {sourceLanguage !== 'fa' && (
            <>
              <div>
                <label htmlFor="owner-translator-fa" className="block text-sm font-semibold text-ink mb-1">
                  مترجم *
                </label>
                <input
                  id="owner-translator-fa"
                  type="text"
                  {...register('translator_fa')}
                  className="w-full min-h-[42px] px-3.5 py-2 border border-border-strong rounded-xl bg-surface text-ink text-sm focus:border-accent focus:ring-2 focus:ring-accent/20"
                />
                <FieldError id="owner-translator-fa-error" message={errors.translator_fa?.message} />
              </div>

              <div>
                <label htmlFor="owner-translator-latin" className="block text-sm font-semibold text-ink mb-1">
                  نام لاتین مترجم
                </label>
                <input
                  id="owner-translator-latin"
                  type="text"
                  dir="ltr"
                  {...register('translator_latin')}
                  className="w-full min-h-[42px] px-3.5 py-2 border border-border-strong rounded-xl bg-surface text-ink text-sm focus:border-accent focus:ring-2 focus:ring-accent/20"
                  placeholder="e.g. Najaf Daryabandari"
                />
              </div>
            </>
          )}

          <div>
            <label htmlFor="owner-original-title" className="block text-sm font-semibold text-ink mb-1">
              عنوان اصلی
            </label>
            <input
              id="owner-original-title"
              type="text"
              dir="auto"
              {...register('original_title')}
              className="w-full min-h-[42px] px-3.5 py-2 border border-border-strong rounded-xl bg-surface text-ink text-sm focus:border-accent"
            />
          </div>

          <div>
            <label htmlFor="owner-title-en" className="block text-sm font-semibold text-ink mb-1">
              نام انگلیسی / شناخته‌شده
            </label>
            <input
              id="owner-title-en"
              type="text"
              dir="ltr"
              {...register('title_en')}
              className="w-full min-h-[42px] px-3.5 py-2 border border-border-strong rounded-xl bg-surface text-ink text-sm focus:border-accent"
            />
          </div>

          <div className="sm:col-span-2">
            <label htmlFor="owner-alt-titles" className="block text-sm font-semibold text-ink mb-1">
              نام‌های دیگر (با ویرگول جدا کنید)
            </label>
            <input
              id="owner-alt-titles"
              type="text"
              {...register('alternative_titles')}
              className="w-full min-h-[42px] px-3.5 py-2 border border-border-strong rounded-xl bg-surface text-ink text-sm focus:border-accent"
            />
          </div>

          <div>
            <label htmlFor="owner-original-year" className="block text-sm font-semibold text-ink mb-1">
              سال نگارش
            </label>
            <input
              id="owner-original-year"
              type="text"
              inputMode="numeric"
              {...register('original_year')}
              className="w-full min-h-[42px] px-3.5 py-2 border border-border-strong rounded-xl bg-surface text-ink text-sm tabular-nums focus:border-accent"
              placeholder="مثلاً ۱۴۰۰"
            />
            <FieldError id="owner-original-year-error" message={errors.original_year?.message} />
          </div>

          <div>
            <label htmlFor="owner-original-calendar" className="block text-sm font-semibold text-ink mb-1">
              تقویم سال نگارش
            </label>
            <select
              id="owner-original-calendar"
              {...register('original_year_calendar')}
              className="w-full min-h-[42px] px-3 py-2 border border-border-strong rounded-xl bg-surface text-ink text-sm focus:border-accent"
            >
              <option value="solar">شمسی (ه‍.ش)</option>
              <option value="gregorian">میلادی (م.)</option>
              <option value="bce">پیش از میلاد (ق.م)</option>
            </select>
          </div>
        </div>

        {/* Cast & Duration */}
        <div className="pt-4 border-t border-border space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-ink">تعداد بازیگران و زمان اجرا</h3>
            <label className="inline-flex items-center gap-2 text-xs text-ink-muted cursor-pointer">
              <input type="checkbox" {...register('cast_unknown')} className="accent-accent w-4 h-4" />
              <span>تعداد بازیگران نامشخص است</span>
            </label>
          </div>

          {!castUnknown && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div>
                <label htmlFor="owner-cast-men" className="block text-xs font-semibold text-ink-muted mb-1">
                  مرد
                </label>
                <input
                  id="owner-cast-men"
                  type="text"
                  inputMode="numeric"
                  {...register('cast_men')}
                  className="w-full min-h-[40px] px-3 py-1.5 border border-border-strong rounded-xl bg-surface text-ink text-sm tabular-nums"
                />
                <FieldError id="owner-cast-men-error" message={errors.cast_men?.message} />
              </div>
              <div>
                <label htmlFor="owner-cast-women" className="block text-xs font-semibold text-ink-muted mb-1">
                  زن
                </label>
                <input
                  id="owner-cast-women"
                  type="text"
                  inputMode="numeric"
                  {...register('cast_women')}
                  className="w-full min-h-[40px] px-3 py-1.5 border border-border-strong rounded-xl bg-surface text-ink text-sm tabular-nums"
                />
                <FieldError id="owner-cast-women-error" message={errors.cast_women?.message} />
              </div>
              <div>
                <label htmlFor="owner-cast-nonspecific" className="block text-xs font-semibold text-ink-muted mb-1">
                  نامشخص
                </label>
                <input
                  id="owner-cast-nonspecific"
                  type="text"
                  inputMode="numeric"
                  {...register('cast_nonspecific')}
                  className="w-full min-h-[40px] px-3 py-1.5 border border-border-strong rounded-xl bg-surface text-ink text-sm tabular-nums"
                />
                <FieldError id="owner-cast-nonspecific-error" message={errors.cast_nonspecific?.message} />
              </div>
              <div>
                <label htmlFor="owner-cast-total" className="block text-xs font-semibold text-ink-muted mb-1">
                  مجموع
                </label>
                <input
                  id="owner-cast-total"
                  type="text"
                  inputMode="numeric"
                  {...register('cast_total')}
                  className="w-full min-h-[40px] px-3 py-1.5 border border-border-strong rounded-xl bg-surface text-ink text-sm tabular-nums"
                />
                <FieldError id="owner-cast-total-error" message={errors.cast_total?.message} />
              </div>
            </div>
          )}

          {castWarning && (
            <p role="alert" className="text-xs text-warning font-medium">
              {castWarning}
            </p>
          )}

          <div className="max-w-xs">
            <label htmlFor="owner-duration" className="block text-xs font-semibold text-ink-muted mb-1">
              زمان تقریبی اجرا (دقیقه)
            </label>
            <input
              id="owner-duration"
              type="text"
              inputMode="numeric"
              {...register('duration_minutes')}
              className="w-full min-h-[40px] px-3 py-1.5 border border-border-strong rounded-xl bg-surface text-ink text-sm tabular-nums"
              placeholder="مثلاً ۷۵"
            />
            <FieldError id="owner-duration-error" message={errors.duration_minutes?.message} />
          </div>
        </div>

        {/* Tags */}
        <div className="pt-4 border-t border-border space-y-2">
          <label htmlFor="owner-tag-input" className="block text-sm font-semibold text-ink">
            برچسب‌ها
          </label>
          <div className="flex gap-2">
            <input
              id="owner-tag-input"
              type="text"
              value={tagInput}
              onChange={(e) => setTagInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleAddTag();
                }
              }}
              placeholder="برچسب جدید را بنویسید و Enter بزنید..."
              className="flex-1 min-h-[40px] px-3 py-1.5 border border-border-strong rounded-xl bg-surface text-ink text-sm"
            />
            <button
              type="button"
              onClick={handleAddTag}
              className="inline-flex items-center gap-1 min-h-[40px] px-3.5 py-1.5 rounded-xl bg-subtle hover:bg-accent-soft border border-border text-xs font-semibold text-ink hover:text-accent cursor-pointer"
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

        {/* Synopsis */}
        <div className="pt-4 border-t border-border">
          <label htmlFor="owner-synopsis" className="block text-sm font-semibold text-ink mb-1.5">
            خلاصهٔ اثر
          </label>
          <textarea
            id="owner-synopsis"
            rows={4}
            {...register('synopsis')}
            className="w-full px-3.5 py-2.5 border border-border-strong rounded-xl bg-surface text-ink text-sm focus:border-accent focus:ring-2 focus:ring-accent/20"
            placeholder="خلاصه‌ای از نمایشنامه..."
          />
        </div>

        <div className="flex items-center justify-between gap-3 pt-4 border-t border-border">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[42px] px-4 py-2 rounded-xl border border-border-strong bg-surface hover:bg-subtle text-sm font-semibold text-ink-muted hover:text-ink cursor-pointer"
          >
            انصراف
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="min-h-[42px] px-6 py-2 rounded-xl bg-accent hover:bg-accent-hover text-accent-fg text-sm font-bold disabled:opacity-50 transition-colors cursor-pointer"
          >
            {submitting ? 'در حال ذخیره...' : 'ذخیرهٔ تغییرات'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
