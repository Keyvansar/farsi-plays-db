import type { ChangeEvent } from 'react';
import { useFormContext, useWatch } from 'react-hook-form';
import { AlertTriangle, Check } from 'lucide-react';
import FieldError from '../ui/FieldError';
import { CAST_AGE_GROUP_OPTIONS } from '../../constants/editionConstants';
import { SectionHeading } from './OptionalFieldPrimitives';
import { fieldClass, getFieldErrorMessage } from './optionalFieldStyles';

interface OptionalWorkAndCastSectionsProps {
  castWarning: string;
  isStagedUnpublished: boolean;
  lockedFields: Partial<Record<string, boolean>>;
}

export default function OptionalWorkAndCastSections({
  castWarning,
  isStagedUnpublished,
  lockedFields,
}: OptionalWorkAndCastSectionsProps) {
  const {
    register,
    control,
    setValue,
    formState: { errors },
  } = useFormContext();

  const castUnknown = Boolean(useWatch({ control, name: 'cast_unknown' }));
  const watchedAgeGroups = useWatch({ control, name: 'cast_age_groups' });
  const selectedAgeGroups: string[] = Array.isArray(watchedAgeGroups)
    ? watchedAgeGroups.filter((g): g is string => typeof g === 'string')
    : [];
  const isLocked = (name: string) => Boolean(lockedFields[name]);

  const toggleAgeGroup = (groupValue: string) => {
    if (isLocked('cast_age_groups')) return;
    const next = selectedAgeGroups.includes(groupValue)
      ? selectedAgeGroups.filter((g) => g !== groupValue)
      : [...selectedAgeGroups, groupValue];
    setValue('cast_age_groups', next, { shouldDirty: true, shouldValidate: true });
  };

  return (
    <>
      {/* ===== Section 2: Original Work & Titles ===== */}
      <div className="border-t border-border pt-5 space-y-4">
        <SectionHeading number="۲" title="اثر اصلی و عنوان‌ها" />

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="original_title" className="block text-sm font-semibold text-ink mb-1.5">
              عنوان اثر به زبان اصلی
            </label>
            <input
              id="original_title"
              type="text"
              {...register('original_title')}
              disabled={isLocked('original_title')}
              aria-invalid={Boolean(errors.original_title)}
              aria-describedby="original_title-error"
              className={fieldClass(isLocked('original_title'))}
              placeholder="Вишнёвый сад / Hamlet"
              dir="auto"
            />
            <FieldError
              id="original_title-error"
              message={getFieldErrorMessage(errors, 'original_title')}
            />
          </div>

          <div>
            <label htmlFor="title_en" className="block text-sm font-semibold text-ink mb-1.5">
              نام انگلیسی / شناخته‌شده
            </label>
            <input
              id="title_en"
              type="text"
              {...register('title_en')}
              disabled={isLocked('title_en')}
              aria-invalid={Boolean(errors.title_en)}
              aria-describedby="title_en-error"
              className={fieldClass(isLocked('title_en'))}
              placeholder="The Cherry Orchard / Hamlet"
              dir="ltr"
            />
            <FieldError id="title_en-error" message={getFieldErrorMessage(errors, 'title_en')} />
          </div>
        </div>

        <div>
          <label htmlFor="playwright_latin" className="block text-sm font-semibold text-ink mb-1.5">
            نام نویسنده به حروف لاتین
          </label>
          <input
            id="playwright_latin"
            type="text"
            {...register('playwright_latin')}
            disabled={isLocked('playwright_latin')}
            aria-invalid={Boolean(errors.playwright_latin)}
            aria-describedby="playwright_latin-error"
            className={fieldClass(isLocked('playwright_latin'))}
            placeholder="Anton Chekhov, William Shakespeare"
            dir="ltr"
          />
          <FieldError
            id="playwright_latin-error"
            message={getFieldErrorMessage(errors, 'playwright_latin')}
          />
        </div>

        <div>
          <label htmlFor="alternative_titles" className="block text-sm font-semibold text-ink mb-1.5">
            نام‌های دیگر (معادل‌ها و ضبط‌های مختلف)
          </label>
          <input
            id="alternative_titles"
            type="text"
            {...register('alternative_titles')}
            disabled={isLocked('alternative_titles')}
            aria-invalid={Boolean(errors.alternative_titles)}
            aria-describedby="alternative_titles-error"
            className={fieldClass(isLocked('alternative_titles'))}
            placeholder="مثال: ادیپوس شهریار، اودیپ شهریار"
          />
          <FieldError
            id="alternative_titles-error"
            message={getFieldErrorMessage(errors, 'alternative_titles')}
          />
          <p className="text-xs text-ink-muted mt-1.5">
            نام‌های جایگزین یا املاهای مختلف را با کاما (،) جدا کنید. این نام‌ها در جست‌وجو نیز لحاظ می‌شوند.
          </p>
        </div>
      </div>

      {/* ===== Section 3: Cast & Performance ===== */}
      <div className="border-t border-border pt-5 space-y-4">
        <SectionHeading number="۳" title="بازیگران و اجرا" />

        <div>
          <p className="text-sm font-semibold text-ink mb-2">تعداد بازیگران</p>

          <label className="min-h-[44px] sm:min-h-0 flex items-center gap-2 cursor-pointer mb-3">
            <input
              type="checkbox"
              {...register('cast_unknown', {
                onChange: (e: ChangeEvent<HTMLInputElement>) => {
                  if (e.target.checked) {
                    setValue('cast_men', '', { shouldDirty: true });
                    setValue('cast_women', '', { shouldDirty: true });
                    setValue('cast_nonspecific', '', { shouldDirty: true });
                    setValue('cast_total', '', { shouldDirty: true });
                  }
                },
              })}
              disabled={isLocked('cast_unknown')}
              className="w-4 h-4 rounded accent-accent focus:ring-accent"
            />
            <span className="text-sm text-ink">تعداد بازیگران نامشخص است</span>
          </label>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label htmlFor="cast_men" className="block text-xs font-medium text-ink-muted mb-1">
                مرد
              </label>
              <input
                id="cast_men"
                type="text"
                inputMode="numeric"
                {...register('cast_men')}
                disabled={castUnknown || isLocked('cast_men')}
                aria-invalid={Boolean(errors.cast_men)}
                aria-describedby={errors.cast_men ? 'cast_men-error' : undefined}
                className={fieldClass(castUnknown || isLocked('cast_men'), 'tabular-nums text-start')}
                dir="rtl"
              />
              <FieldError id="cast_men-error" message={getFieldErrorMessage(errors, 'cast_men')} />
            </div>

            <div>
              <label htmlFor="cast_women" className="block text-xs font-medium text-ink-muted mb-1">
                زن
              </label>
              <input
                id="cast_women"
                type="text"
                inputMode="numeric"
                {...register('cast_women')}
                disabled={castUnknown || isLocked('cast_women')}
                aria-invalid={Boolean(errors.cast_women)}
                aria-describedby={errors.cast_women ? 'cast_women-error' : undefined}
                className={fieldClass(castUnknown || isLocked('cast_women'), 'tabular-nums text-start')}
                dir="rtl"
              />
              <FieldError id="cast_women-error" message={getFieldErrorMessage(errors, 'cast_women')} />
            </div>

            <div>
              <label htmlFor="cast_nonspecific" className="block text-xs font-medium text-ink-muted mb-1">
                نامشخص
              </label>
              <input
                id="cast_nonspecific"
                type="text"
                inputMode="numeric"
                {...register('cast_nonspecific')}
                disabled={castUnknown || isLocked('cast_nonspecific')}
                aria-invalid={Boolean(errors.cast_nonspecific)}
                aria-describedby={errors.cast_nonspecific ? 'cast_nonspecific-error' : undefined}
                className={fieldClass(
                  castUnknown || isLocked('cast_nonspecific'),
                  'tabular-nums text-start',
                )}
                dir="rtl"
              />
              <FieldError
                id="cast_nonspecific-error"
                message={getFieldErrorMessage(errors, 'cast_nonspecific')}
              />
            </div>

            <div>
              <label htmlFor="cast_total" className="block text-xs font-medium text-ink-muted mb-1">
                مجموع (خودکار)
              </label>
              <input
                id="cast_total"
                type="text"
                inputMode="numeric"
                {...register('cast_total')}
                disabled={castUnknown || isLocked('cast_total')}
                aria-invalid={Boolean(errors.cast_total)}
                aria-describedby={errors.cast_total ? 'cast_total-error' : undefined}
                className={fieldClass(castUnknown || isLocked('cast_total'), 'tabular-nums text-start')}
                dir="rtl"
              />
              <FieldError id="cast_total-error" message={getFieldErrorMessage(errors, 'cast_total')} />
            </div>
          </div>

          {castWarning && (
            <p
              role="alert"
              className="mt-2 text-xs text-warning bg-warning-soft border border-warning/25 dark:border-warning/45 rounded-lg p-2.5 flex items-center gap-1.5"
            >
              <AlertTriangle className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
              <span>{castWarning}</span>
            </p>
          )}
        </div>

        {/* Duration & Cast Age Groups */}
        <div className={`grid grid-cols-1 ${isStagedUnpublished ? '' : 'sm:grid-cols-2'} gap-4`}>
          <div className={isStagedUnpublished ? 'max-w-xs' : undefined}>
            <label htmlFor="duration_minutes" className="block text-sm font-semibold text-ink mb-1.5">
              زمان تقریبی اجرا (دقیقه)
            </label>
            <input
              id="duration_minutes"
              type="text"
              inputMode="numeric"
              {...register('duration_minutes')}
              disabled={isLocked('duration_minutes')}
              aria-invalid={Boolean(errors.duration_minutes)}
              aria-describedby={errors.duration_minutes ? 'duration_minutes-error' : undefined}
              className={fieldClass(isLocked('duration_minutes'), 'tabular-nums text-start')}
              placeholder="مثال: ۷۵"
              dir="rtl"
            />
            <FieldError
              id="duration_minutes-error"
              message={getFieldErrorMessage(errors, 'duration_minutes')}
            />
          </div>

          {!isStagedUnpublished && (
            <div>
              <p className="text-sm font-semibold text-ink mb-1.5">
                رده‌های سنی شخصیت‌ها
                {isLocked('cast_age_groups') && (
                  <span className="text-xs text-ink-muted ms-2 font-normal">(موجود)</span>
                )}
              </p>
              <div className="flex flex-wrap gap-2 pt-1">
                {CAST_AGE_GROUP_OPTIONS.map((opt) => {
                  const checked = selectedAgeGroups.includes(opt.value);
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      disabled={isLocked('cast_age_groups')}
                      onClick={() => toggleAgeGroup(opt.value)}
                      aria-pressed={checked}
                      className={`min-h-[44px] sm:min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-medium border transition-colors inline-flex items-center gap-1.5 ${
                        checked
                          ? 'bg-accent-soft text-accent border-accent dark:border-accent/60 font-semibold'
                          : 'bg-surface dark:bg-elevated text-ink border-border-strong hover:bg-subtle'
                      } ${isLocked('cast_age_groups') ? 'opacity-60 cursor-not-allowed' : 'cursor-pointer'}`}
                    >
                      {checked && <Check className="w-3.5 h-3.5 shrink-0" strokeWidth={2.25} aria-hidden="true" />}
                      <span>{opt.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </>
  );
}
