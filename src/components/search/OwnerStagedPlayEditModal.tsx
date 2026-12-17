import React, { useMemo, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import Modal from '../ui/Modal';
import { parseFlexibleDigits } from '../../utils/bilingual';
import { useCastTotal } from '../../hooks/useCastTotal';
import { updateStagedPlayByOwner } from '../submit/submitActions';
import { invalidateCatalogQueries, invalidateModerationQueries } from '../../utils/cacheInvalidation';
import { extractErrorMessage } from '../../utils/formErrorUtils';
import {
  OwnerPlayCastSection,
  OwnerPlayIdentityFields,
  OwnerPlayTagEditor,
} from './OwnerPlayMetadataFields';
import {
  buildOwnerPlayDefaultValues,
  computeCastWarning,
} from './playDetailHelpers';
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

  const defaultValues = useMemo<OwnerStagedPlayFormData>(
    () => buildOwnerPlayDefaultValues(edition),
    [edition]
  );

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

  const castWarning = useMemo(
    () => computeCastWarning(castMen, castWomen, castNonspecific, castTotal, castUnknown),
    [castMen, castWomen, castNonspecific, castTotal, castUnknown]
  );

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

        <OwnerPlayIdentityFields
          register={register}
          errors={errors}
          sourceLanguage={sourceLanguage}
          idPrefix="owner"
          showExtendedTitles
        />

        <OwnerPlayCastSection
          register={register}
          errors={errors}
          idPrefix="owner"
          castUnknown={Boolean(castUnknown)}
          castWarning={castWarning}
          showUnknownCheckbox
        />

        <OwnerPlayTagEditor
          idPrefix="owner"
          tags={watchedTags}
          onChange={(nextTags) => setValue('tags', nextTags, { shouldDirty: true })}
        />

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
