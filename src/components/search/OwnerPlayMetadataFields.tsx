import React, { useState } from 'react';
import type { FieldErrors, FieldValues, Path, UseFormRegister } from 'react-hook-form';
import { Plus, X } from 'lucide-react';
import FieldError from '../ui/FieldError';
import { CAST_AGE_GROUP_OPTIONS, SOURCE_LANGUAGE_OPTIONS } from '../../constants/editionConstants';
import { standardizePersianSpelling } from '../../utils/textUtils';
import { OWNER_FORM_INPUT_CLASS } from './playDetailHelpers';

function getFieldErrorMessage<T extends FieldValues>(
  errors: FieldErrors<T>,
  fieldName: string
): string | undefined {
  const entry = (errors as Record<string, { message?: unknown } | undefined>)[fieldName];
  return typeof entry?.message === 'string' ? entry.message : undefined;
}

interface OwnerPlayIdentityFieldsProps<T extends FieldValues> {
  register: UseFormRegister<T>;
  errors: FieldErrors<T>;
  sourceLanguage: string | undefined;
  idPrefix: string;
  showExtendedTitles?: boolean;
}

export function OwnerPlayIdentityFields<T extends FieldValues>({
  register,
  errors,
  sourceLanguage,
  idPrefix,
  showExtendedTitles = false,
}: OwnerPlayIdentityFieldsProps<T>) {
  const reg = (name: string) => register(name as Path<T>);

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
      <div className="sm:col-span-2">
        <label htmlFor={`${idPrefix}-title-fa`} className="block text-sm font-semibold text-ink mb-1">
          عنوان نمایشنامه *
        </label>
        <input
          id={`${idPrefix}-title-fa`}
          type="text"
          {...reg('title_fa')}
          className={OWNER_FORM_INPUT_CLASS}
        />
        <FieldError id={`${idPrefix}-title-fa-error`} message={getFieldErrorMessage(errors, 'title_fa')} />
      </div>

      <div>
        <label htmlFor={`${idPrefix}-playwright-fa`} className="block text-sm font-semibold text-ink mb-1">
          نویسنده *
        </label>
        <input
          id={`${idPrefix}-playwright-fa`}
          type="text"
          {...reg('playwright_fa')}
          className={OWNER_FORM_INPUT_CLASS}
        />
        <FieldError
          id={`${idPrefix}-playwright-fa-error`}
          message={getFieldErrorMessage(errors, 'playwright_fa')}
        />
      </div>

      <div>
        <label htmlFor={`${idPrefix}-playwright-latin`} className="block text-sm font-semibold text-ink mb-1">
          نام لاتین نویسنده
        </label>
        <input
          id={`${idPrefix}-playwright-latin`}
          type="text"
          dir="ltr"
          {...reg('playwright_latin')}
          className={`${OWNER_FORM_INPUT_CLASS} text-start`}
          placeholder="e.g. Bahram Beyzaie"
        />
      </div>

      <div>
        <label htmlFor={`${idPrefix}-source-lang`} className="block text-sm font-semibold text-ink mb-1">
          زبان اصلی
        </label>
        <select id={`${idPrefix}-source-lang`} {...reg('source_language')} className={OWNER_FORM_INPUT_CLASS}>
          {SOURCE_LANGUAGE_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label htmlFor={`${idPrefix}-original-year`} className="block text-sm font-semibold text-ink mb-1">
          سال نگارش
        </label>
        <div className="flex gap-2">
          <input
            id={`${idPrefix}-original-year`}
            type="text"
            inputMode="numeric"
            dir="ltr"
            {...reg('original_year')}
            className={`${OWNER_FORM_INPUT_CLASS} tabular-nums text-center`}
            placeholder="مثلاً ۱۴۰۰"
          />
          <select
            id={`${idPrefix}-original-calendar`}
            aria-label="تقویم سال نگارش"
            {...reg('original_year_calendar')}
            className="min-h-[42px] px-2.5 border border-border-strong rounded-xl text-xs font-semibold bg-surface text-ink"
          >
            <option value="solar">شمسی</option>
            <option value="gregorian">میلادی</option>
            <option value="bce">ق.م</option>
          </select>
        </div>
        <FieldError
          id={`${idPrefix}-original-year-error`}
          message={getFieldErrorMessage(errors, 'original_year')}
        />
      </div>

      {sourceLanguage !== 'fa' && (
        <>
          <div>
            <label htmlFor={`${idPrefix}-translator-fa`} className="block text-sm font-semibold text-ink mb-1">
              مترجم *
            </label>
            <input
              id={`${idPrefix}-translator-fa`}
              type="text"
              {...reg('translator_fa')}
              className={OWNER_FORM_INPUT_CLASS}
            />
            <FieldError
              id={`${idPrefix}-translator-fa-error`}
              message={getFieldErrorMessage(errors, 'translator_fa')}
            />
          </div>

          <div>
            <label htmlFor={`${idPrefix}-translator-latin`} className="block text-sm font-semibold text-ink mb-1">
              نام لاتین مترجم
            </label>
            <input
              id={`${idPrefix}-translator-latin`}
              type="text"
              dir="ltr"
              {...reg('translator_latin')}
              className={`${OWNER_FORM_INPUT_CLASS} text-start`}
              placeholder="e.g. Najaf Daryabandari"
            />
          </div>
        </>
      )}

      {(showExtendedTitles || sourceLanguage !== 'fa') && (
        <div className={showExtendedTitles ? '' : 'sm:col-span-2'}>
          <label htmlFor={`${idPrefix}-original-title`} className="block text-sm font-semibold text-ink mb-1">
            عنوان اصلی
          </label>
          <input
            id={`${idPrefix}-original-title`}
            type="text"
            dir="auto"
            {...reg('original_title')}
            className={OWNER_FORM_INPUT_CLASS}
          />
        </div>
      )}

      {showExtendedTitles && (
        <>
          <div>
            <label htmlFor={`${idPrefix}-title-en`} className="block text-sm font-semibold text-ink mb-1">
              نام انگلیسی / شناخته‌شده
            </label>
            <input
              id={`${idPrefix}-title-en`}
              type="text"
              dir="ltr"
              {...reg('title_en')}
              className={OWNER_FORM_INPUT_CLASS}
            />
          </div>

          <div className="sm:col-span-2">
            <label htmlFor={`${idPrefix}-alt-titles`} className="block text-sm font-semibold text-ink mb-1">
              نام‌های دیگر (با ویرگول جدا کنید)
            </label>
            <input
              id={`${idPrefix}-alt-titles`}
              type="text"
              {...reg('alternative_titles')}
              className={OWNER_FORM_INPUT_CLASS}
            />
          </div>
        </>
      )}
    </div>
  );
}

interface OwnerPlayCastSectionProps<T extends FieldValues> {
  register: UseFormRegister<T>;
  errors: FieldErrors<T>;
  idPrefix: string;
  castUnknown: boolean;
  castWarning: string;
  showUnknownCheckbox?: boolean;
  castAgeGroups?: string[];
  onToggleAgeGroup?: (groupValue: string) => void;
}

export function OwnerPlayCastSection<T extends FieldValues>({
  register,
  errors,
  idPrefix,
  castUnknown,
  castWarning,
  showUnknownCheckbox = true,
  castAgeGroups,
  onToggleAgeGroup,
}: OwnerPlayCastSectionProps<T>) {
  const reg = (name: string) => register(name as Path<T>);

  return (
    <div className="pt-4 border-t border-border space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-sm font-bold text-ink">تعداد بازیگران و زمان اجرا</h3>
        {showUnknownCheckbox && (
          <label className="inline-flex items-center gap-2 text-xs text-ink-muted cursor-pointer">
            <input type="checkbox" {...reg('cast_unknown')} className="accent-accent w-4 h-4" />
            <span>تعداد بازیگران نامشخص است</span>
          </label>
        )}
      </div>

      {(!showUnknownCheckbox || !castUnknown) && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div>
            <label htmlFor={`${idPrefix}-cast-men`} className="block text-xs font-semibold text-ink-muted mb-1">
              مرد
            </label>
            <input
              id={`${idPrefix}-cast-men`}
              type="text"
              inputMode="numeric"
              dir="ltr"
              disabled={castUnknown}
              {...reg('cast_men')}
              className="w-full min-h-[40px] px-3 py-1.5 border border-border-strong rounded-xl bg-surface text-ink text-sm tabular-nums text-center"
            />
            <FieldError id={`${idPrefix}-cast-men-error`} message={getFieldErrorMessage(errors, 'cast_men')} />
          </div>
          <div>
            <label htmlFor={`${idPrefix}-cast-women`} className="block text-xs font-semibold text-ink-muted mb-1">
              زن
            </label>
            <input
              id={`${idPrefix}-cast-women`}
              type="text"
              inputMode="numeric"
              dir="ltr"
              disabled={castUnknown}
              {...reg('cast_women')}
              className="w-full min-h-[40px] px-3 py-1.5 border border-border-strong rounded-xl bg-surface text-ink text-sm tabular-nums text-center"
            />
            <FieldError
              id={`${idPrefix}-cast-women-error`}
              message={getFieldErrorMessage(errors, 'cast_women')}
            />
          </div>
          <div>
            <label
              htmlFor={`${idPrefix}-cast-nonspecific`}
              className="block text-xs font-semibold text-ink-muted mb-1"
            >
              نامشخص
            </label>
            <input
              id={`${idPrefix}-cast-nonspecific`}
              type="text"
              inputMode="numeric"
              dir="ltr"
              disabled={castUnknown}
              {...reg('cast_nonspecific')}
              className="w-full min-h-[40px] px-3 py-1.5 border border-border-strong rounded-xl bg-surface text-ink text-sm tabular-nums text-center"
            />
            <FieldError
              id={`${idPrefix}-cast-nonspecific-error`}
              message={getFieldErrorMessage(errors, 'cast_nonspecific')}
            />
          </div>
          <div>
            <label htmlFor={`${idPrefix}-cast-total`} className="block text-xs font-semibold text-ink-muted mb-1">
              مجموع
            </label>
            <input
              id={`${idPrefix}-cast-total`}
              type="text"
              inputMode="numeric"
              dir="ltr"
              disabled={castUnknown}
              {...reg('cast_total')}
              className="w-full min-h-[40px] px-3 py-1.5 border border-border-strong rounded-xl bg-surface text-ink text-sm tabular-nums text-center font-semibold"
            />
            <FieldError
              id={`${idPrefix}-cast-total-error`}
              message={getFieldErrorMessage(errors, 'cast_total')}
            />
          </div>
        </div>
      )}

      {castWarning && (
        <p role="alert" className="text-xs text-warning font-medium">
          {castWarning}
        </p>
      )}

      <div className={onToggleAgeGroup ? 'grid grid-cols-1 sm:grid-cols-2 gap-3 items-start' : 'max-w-xs'}>
        <div>
          <label htmlFor={`${idPrefix}-duration`} className="block text-xs font-semibold text-ink-muted mb-1">
            زمان تقریبی اجرا (دقیقه)
          </label>
          <input
            id={`${idPrefix}-duration`}
            type="text"
            inputMode="numeric"
            dir="ltr"
            {...reg('duration_minutes')}
            className="w-full min-h-[40px] px-3 py-1.5 border border-border-strong rounded-xl bg-surface text-ink text-sm tabular-nums text-center"
            placeholder="مثلاً ۷۵"
          />
          <FieldError
            id={`${idPrefix}-duration-error`}
            message={getFieldErrorMessage(errors, 'duration_minutes')}
          />
        </div>

        {onToggleAgeGroup && castAgeGroups && (
          <div>
            <span className="block text-xs font-semibold text-ink-muted mb-1">ردهٔ سنی</span>
            <div className="flex flex-wrap gap-1.5">
              {CAST_AGE_GROUP_OPTIONS.map((opt) => {
                const active = castAgeGroups.includes(opt.value);
                return (
                  <button
                    key={opt.value}
                    type="button"
                    aria-pressed={active}
                    onClick={() => onToggleAgeGroup(opt.value)}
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
        )}
      </div>
    </div>
  );
}

interface OwnerPlayTagEditorProps {
  idPrefix: string;
  tags: string[];
  onChange: (nextTags: string[]) => void;
}

export function OwnerPlayTagEditor({ idPrefix, tags, onChange }: OwnerPlayTagEditorProps) {
  const [tagInput, setTagInput] = useState('');

  const handleAddTag = () => {
    const clean = standardizePersianSpelling(tagInput);
    if (!clean) return;
    if (!tags.includes(clean)) {
      onChange([...tags, clean]);
    }
    setTagInput('');
  };

  const handleRemoveTag = (tagToRemove: string) => {
    onChange(tags.filter((t) => t !== tagToRemove));
  };

  return (
    <div className="pt-4 border-t border-border space-y-2">
      <label htmlFor={`${idPrefix}-tag-input`} className="block text-sm font-semibold text-ink">
        برچسب‌ها
      </label>
      <div className="flex gap-2">
        <input
          id={`${idPrefix}-tag-input`}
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
          className="inline-flex items-center gap-1 min-h-[40px] px-3.5 py-1.5 rounded-xl bg-subtle hover:bg-accent-soft border border-border text-xs font-semibold text-ink hover:text-accent cursor-pointer shrink-0"
        >
          <Plus className="w-3.5 h-3.5" strokeWidth={2} aria-hidden="true" />
          <span>افزودن</span>
        </button>
      </div>
      {tags.length > 0 && (
        <div className="flex flex-wrap gap-1.5 pt-1">
          {tags.map((tag) => (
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
  );
}
