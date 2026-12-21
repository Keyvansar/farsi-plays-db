import { useEffect, useState, type ChangeEvent } from 'react';
import { useFormContext, useWatch } from 'react-hook-form';
import { AlertTriangle, Check } from 'lucide-react';
import FieldError from '../ui/FieldError';
import TagsSection from './TagsSection';
import ExternalLinksSection from './ExternalLinksSection';
import { supabase } from '../../lib/supabase';
import { normalizeFarsi } from '../../utils/textUtils';
import {
  CAST_AGE_GROUP_OPTIONS,
  PUBLICATION_STATUS_OPTIONS,
} from '../../constants/editionConstants';

const inputBase =
  'w-full min-h-[44px] px-3.5 py-2.5 border border-border-strong rounded-xl focus:border-accent focus:ring-2 focus:ring-accent/20 placeholder:text-ink-muted transition-colors';
const unlockedClass = 'bg-surface text-ink';
const lockedClass = 'bg-subtle text-ink-muted cursor-not-allowed';
const fieldClass = (locked: boolean, extra = '') =>
  `${inputBase} ${locked ? lockedClass : unlockedClass} ${extra}`.trim();

function SectionHeading({ number, title }: { number: string; title: string }) {
  return (
    <div className="flex items-center gap-2 text-accent font-bold text-xs">
      <span
        aria-hidden="true"
        className="w-5 h-5 rounded-full bg-accent-soft text-accent inline-flex items-center justify-center text-[11px] font-bold shrink-0"
      >
        {number}
      </span>
      <h3>{title}</h3>
    </div>
  );
}

interface OptionalFieldsProps {
  castWarning?: string;
  lockedFields?: Partial<Record<string, boolean>>;
}

interface PublisherSuggestionRow {
  name?: string | null;
}

export default function OptionalFields({
  castWarning = '',
  lockedFields = {},
}: OptionalFieldsProps) {
  const {
    register,
    control,
    setValue,
    formState: { errors },
  } = useFormContext();

  const isInCollection = Boolean(useWatch({ control, name: 'is_in_collection' }));
  const publicationStatus = useWatch({ control, name: 'publication_status' }) as string | undefined;
  const isStagedUnpublished = publicationStatus === 'staged_unpublished';
  const castUnknown = Boolean(useWatch({ control, name: 'cast_unknown' }));
  const watchedAgeGroups = useWatch({ control, name: 'cast_age_groups' });
  const selectedAgeGroups: string[] = Array.isArray(watchedAgeGroups)
    ? watchedAgeGroups.filter((g): g is string => typeof g === 'string')
    : [];
  const isLocked = (name: string) => Boolean(lockedFields[name]);
  const [publisherSuggestions, setPublisherSuggestions] = useState<string[]>([]);
  const [publisherFocused, setPublisherFocused] = useState(false);
  const [publisherActiveIndex, setPublisherActiveIndex] = useState(-1);
  const publisherValue = String(useWatch({ control, name: 'publisher' }) ?? '');

  const normalizedPublisherQuery = normalizeFarsi(publisherValue).trim().toLowerCase();
  const filteredPublishers: string[] = [];
  if (publisherFocused && normalizedPublisherQuery && publisherSuggestions.length > 0) {
    let hasExactMatch = false;
    for (const pub of publisherSuggestions) {
      const norm = normalizeFarsi(pub).trim().toLowerCase();
      if (norm === normalizedPublisherQuery) {
        hasExactMatch = true;
        break;
      }
      if (norm.includes(normalizedPublisherQuery) && filteredPublishers.length < 6) {
        filteredPublishers.push(pub);
      }
    }
    if (hasExactMatch) {
      filteredPublishers.length = 0;
    }
  }

  const publisherListOpen =
    publisherFocused && !isLocked('publisher') && filteredPublishers.length > 0;
  const clampedPublisherIndex =
    publisherListOpen && publisherActiveIndex >= 0
      ? Math.min(publisherActiveIndex, filteredPublishers.length - 1)
      : -1;

  const publisherField = register('publisher');

  useEffect(() => {
    if (typeof supabase?.rpc !== 'function') return;
    let active = true;
    void (async () => {
      try {
        const { data, error } = await supabase.rpc('search_publishers', {
          search_term: '',
          limit_val: 200,
        });
        if (!active || error || !Array.isArray(data)) return;
        setPublisherSuggestions(
          (data as PublisherSuggestionRow[])
            .map((row) => row.name)
            .filter((name): name is string => Boolean(name))
        );
      } catch {
        // Non-critical autocomplete list; fail silently
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const toggleAgeGroup = (groupValue: string) => {
    if (isLocked('cast_age_groups')) return;
    const next = selectedAgeGroups.includes(groupValue)
      ? selectedAgeGroups.filter((g) => g !== groupValue)
      : [...selectedAgeGroups, groupValue];
    setValue('cast_age_groups', next, { shouldDirty: true, shouldValidate: true });
  };

  const getErrorMessage = (field: string): string | undefined => {
    const err = errors[field];
    return typeof err?.message === 'string' ? err.message : undefined;
  };

  return (
    <div className="space-y-6 bg-subtle/40 border border-border rounded-xl p-4 sm:p-5">
      {/* ===== Section 1: Publication & Dates ===== */}
      <div className="space-y-4">
        <SectionHeading
          number="۱"
          title={isStagedUnpublished ? 'وضعیت و تاریخ نگارش' : 'مشخصات نشر و تاریخ نگارش'}
        />

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="publication_status" className="block text-sm font-semibold text-ink mb-1.5">
              وضعیت انتشار
            </label>
            <select
              id="publication_status"
              {...register('publication_status')}
              disabled={isLocked('publication_status')}
              aria-invalid={Boolean(errors.publication_status)}
              aria-describedby="publication_status-error"
              className={fieldClass(isLocked('publication_status'))}
            >
              {PUBLICATION_STATUS_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
            <FieldError id="publication_status-error" message={getErrorMessage('publication_status')} />
          </div>

          {!isStagedUnpublished ? (
            <div className="relative">
              <label htmlFor="publisher" className="block text-sm font-semibold text-ink mb-1.5">
                ناشر
              </label>
              <input
                id="publisher"
                type="text"
                role="combobox"
                aria-expanded={publisherListOpen}
                aria-controls="publisher-suggestions-listbox"
                aria-autocomplete="list"
                aria-activedescendant={
                  clampedPublisherIndex >= 0
                    ? `publisher-suggestion-${clampedPublisherIndex}`
                    : undefined
                }
                autoComplete="off"
                {...publisherField}
                onChange={(e) => {
                  publisherField.onChange(e);
                  setPublisherActiveIndex(-1);
                }}
                onFocus={() => setPublisherFocused(true)}
                onBlur={(e) => {
                  publisherField.onBlur(e);
                  setPublisherFocused(false);
                  setPublisherActiveIndex(-1);
                }}
                onKeyDown={(e) => {
                  if (!publisherListOpen) return;
                  if (e.key === 'Escape') {
                    e.preventDefault();
                    e.stopPropagation();
                    setPublisherFocused(false);
                    setPublisherActiveIndex(-1);
                  } else if (e.key === 'ArrowDown') {
                    e.preventDefault();
                    setPublisherActiveIndex((prev) =>
                      prev < 0 || prev >= filteredPublishers.length - 1 ? 0 : prev + 1,
                    );
                  } else if (e.key === 'ArrowUp') {
                    e.preventDefault();
                    setPublisherActiveIndex((prev) =>
                      prev <= 0 ? filteredPublishers.length - 1 : prev - 1,
                    );
                  } else if (e.key === 'Enter' && clampedPublisherIndex >= 0) {
                    e.preventDefault();
                    setValue('publisher', filteredPublishers[clampedPublisherIndex], {
                      shouldDirty: true,
                      shouldValidate: true,
                    });
                    setPublisherFocused(false);
                    setPublisherActiveIndex(-1);
                  }
                }}
                disabled={isLocked('publisher')}
                aria-invalid={Boolean(errors.publisher)}
                aria-describedby="publisher-error"
                className={fieldClass(isLocked('publisher'))}
                placeholder="مثال: نشر نی، انتشارات نیلا، نشر نوروز هنر"
              />
              {publisherListOpen && (
                <ul
                  id="publisher-suggestions-listbox"
                  role="listbox"
                  aria-label="پیشنهادهای ناشر"
                  className="absolute inset-x-0 top-full mt-1 z-30 max-h-48 overflow-y-auto rounded-xl border border-border bg-overlay shadow-lg py-1"
                >
                  {filteredPublishers.map((pubName, idx) => {
                    const isHighlighted = idx === clampedPublisherIndex;
                    return (
                      <li
                        key={pubName}
                        id={`publisher-suggestion-${idx}`}
                        role="option"
                        aria-selected={isHighlighted}
                      >
                        <button
                          type="button"
                          tabIndex={-1}
                          onMouseEnter={() => setPublisherActiveIndex(idx)}
                          onMouseDown={(e) => {
                            e.preventDefault();
                            setValue('publisher', pubName, { shouldDirty: true, shouldValidate: true });
                            setPublisherFocused(false);
                            setPublisherActiveIndex(-1);
                          }}
                          className={`w-full text-start px-3.5 py-2 text-sm transition-colors cursor-pointer ${
                            isHighlighted
                              ? 'bg-accent-soft text-accent font-medium'
                              : 'text-ink hover:bg-subtle hover:text-accent'
                          }`}
                        >
                          <bdi>{pubName}</bdi>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
              <FieldError id="publisher-error" message={getErrorMessage('publisher')} />
            </div>
          ) : (
            <div>
              <label htmlFor="original_year" className="block text-sm font-semibold text-ink mb-1.5">
                تاریخ نگارش اثر (سال)
              </label>
              <div
                className={`flex items-stretch border border-border-strong rounded-xl overflow-hidden focus-within:border-accent focus-within:ring-2 focus-within:ring-accent/35 transition-colors ${
                  isLocked('original_year') ? lockedClass : 'bg-surface'
                }`}
              >
                <input
                  id="original_year"
                  type="text"
                  inputMode="numeric"
                  {...register('original_year')}
                  disabled={isLocked('original_year')}
                  aria-invalid={Boolean(errors.original_year)}
                  aria-describedby={errors.original_year ? 'original_year-error' : undefined}
                  className="flex-1 min-w-0 min-h-[44px] px-3.5 py-2.5 bg-transparent text-ink placeholder:text-ink-muted focus:outline-none disabled:cursor-not-allowed tabular-nums text-start"
                  placeholder="مثال: ۱۳۹۴"
                  dir="rtl"
                />
                <select
                  id="original_year_calendar"
                  aria-label="تقویم تاریخ نگارش"
                  {...register('original_year_calendar')}
                  disabled={isLocked('original_year')}
                  className="min-h-[44px] px-3 py-2 bg-subtle text-ink border-s border-border-strong text-xs font-semibold focus:outline-none focus-visible:bg-accent-soft focus-visible:text-accent shrink-0 cursor-pointer disabled:cursor-not-allowed transition-colors"
                >
                  <option value="solar">شمسی (ه‍.ش)</option>
                  <option value="gregorian">میلادی (م.)</option>
                  <option value="bce">پیش از میلاد (ق.م.)</option>
                </select>
              </div>
              <FieldError id="original_year-error" message={getErrorMessage('original_year')} />
            </div>
          )}
        </div>

        {!isStagedUnpublished && (
          <>
            {/* Collection */}
            <div className="space-y-3">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  {...register('is_in_collection')}
                  disabled={isLocked('is_in_collection')}
                  className="w-4 h-4 rounded accent-accent focus:ring-accent"
                />
                <span className="text-sm font-semibold text-ink">این اثر بخشی از یک مجموعه است</span>
              </label>

              {isInCollection && (
                <div>
                  <label htmlFor="collection_title" className="block text-sm font-semibold text-ink mb-1.5">
                    عنوان مجموعه
                  </label>
                  <input
                    id="collection_title"
                    type="text"
                    {...register('collection_title')}
                    disabled={isLocked('collection_title')}
                    aria-invalid={Boolean(errors.collection_title)}
                    aria-describedby="collection_title-error"
                    className={fieldClass(isLocked('collection_title'))}
                    placeholder="مثال: مجموعه نمایشنامه‌های معاصر"
                  />
                  <FieldError id="collection_title-error" message={getErrorMessage('collection_title')} />
                </div>
              )}
            </div>

            {/* Publication years + Page count */}
            <div className="space-y-2">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label htmlFor="publication_year_solar" className="block text-sm font-semibold text-ink mb-1.5">
                    سال چاپ اول (شمسی)
                  </label>
                  <input
                    id="publication_year_solar"
                    type="text"
                    inputMode="numeric"
                    {...register('publication_year_solar')}
                    disabled={isLocked('publication_year_solar')}
                    aria-invalid={Boolean(errors.publication_year_solar)}
                    aria-describedby={
                      errors.publication_year_solar
                        ? 'publication_year_solar-error publication_year-hint'
                        : 'publication_year-hint'
                    }
                    className={fieldClass(isLocked('publication_year_solar'), 'tabular-nums text-start')}
                    placeholder="مثال: ۱۴۰۲"
                    dir="rtl"
                  />
                  <FieldError
                    id="publication_year_solar-error"
                    message={getErrorMessage('publication_year_solar')}
                  />
                </div>

                <div>
                  <label htmlFor="publication_year_gregorian" className="block text-sm font-semibold text-ink mb-1.5">
                    سال چاپ اول (میلادی)
                  </label>
                  <input
                    id="publication_year_gregorian"
                    type="text"
                    inputMode="numeric"
                    {...register('publication_year_gregorian')}
                    disabled={isLocked('publication_year_gregorian')}
                    aria-invalid={Boolean(errors.publication_year_gregorian)}
                    aria-describedby={
                      errors.publication_year_gregorian
                        ? 'publication_year_gregorian-error publication_year-hint'
                        : 'publication_year-hint'
                    }
                    className={fieldClass(isLocked('publication_year_gregorian'), 'tabular-nums')}
                    placeholder="2023"
                    dir="ltr"
                  />
                  <FieldError
                    id="publication_year_gregorian-error"
                    message={getErrorMessage('publication_year_gregorian')}
                  />
                </div>

              <div>
                <label htmlFor="page_count" className="block text-sm font-semibold text-ink mb-1.5">
                  تعداد صفحات
                </label>
                <input
                  id="page_count"
                  type="text"
                  inputMode="numeric"
                  {...register('page_count')}
                  disabled={isLocked('page_count')}
                  aria-invalid={Boolean(errors.page_count)}
                  aria-describedby={errors.page_count ? 'page_count-error' : undefined}
                  className={fieldClass(isLocked('page_count'), 'tabular-nums text-start')}
                  placeholder="مثال: ۱۲۰"
                  dir="rtl"
                />
                <FieldError id="page_count-error" message={getErrorMessage('page_count')} />
              </div>
              </div>
              <p id="publication_year-hint" className="text-xs text-ink-muted leading-6">
                سال چاپ اولِ این ویرایش را وارد کنید، نه تاریخ تجدیدچاپ‌ها.
              </p>
            </div>

            {/* Written year (unified input + calendar) & ISBN */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="original_year" className="block text-sm font-semibold text-ink mb-1.5">
                  تاریخ نگارش اثر (سال)
                </label>
                <div
                  className={`flex items-stretch border border-border-strong rounded-xl overflow-hidden focus-within:border-accent focus-within:ring-2 focus-within:ring-accent/35 transition-colors ${
                    isLocked('original_year') ? lockedClass : 'bg-surface'
                  }`}
                >
                  <input
                    id="original_year"
                    type="text"
                    inputMode="numeric"
                    {...register('original_year')}
                    disabled={isLocked('original_year')}
                    aria-invalid={Boolean(errors.original_year)}
                    aria-describedby={errors.original_year ? 'original_year-error' : undefined}
                    className="flex-1 min-w-0 min-h-[44px] px-3.5 py-2.5 bg-transparent text-ink placeholder:text-ink-muted focus:outline-none disabled:cursor-not-allowed tabular-nums text-start"
                    placeholder="مثال: ۱۸۹۹"
                    dir="rtl"
                  />
                  <select
                    id="original_year_calendar"
                    aria-label="تقویم تاریخ نگارش"
                    {...register('original_year_calendar')}
                    disabled={isLocked('original_year')}
                    className="min-h-[44px] px-3 py-2 bg-subtle text-ink border-s border-border-strong text-xs font-semibold focus:outline-none focus-visible:bg-accent-soft focus-visible:text-accent shrink-0 cursor-pointer disabled:cursor-not-allowed transition-colors"
                  >
                    <option value="solar">شمسی (ه‍.ش)</option>
                    <option value="gregorian">میلادی (م.)</option>
                    <option value="bce">پیش از میلاد (ق.م.)</option>
                  </select>
                </div>
                <FieldError id="original_year-error" message={getErrorMessage('original_year')} />
              </div>

              <div>
                <label htmlFor="isbn" className="block text-sm font-semibold text-ink mb-1.5">
                  شابک (ISBN)
                </label>
                <input
                  id="isbn"
                  type="text"
                  {...register('isbn')}
                  disabled={isLocked('isbn')}
                  aria-invalid={Boolean(errors.isbn)}
                  aria-describedby="isbn-error"
                  className={fieldClass(isLocked('isbn'))}
                  placeholder="978-600-123-456-7"
                  dir="ltr"
                />
                <FieldError id="isbn-error" message={getErrorMessage('isbn')} />
              </div>
            </div>
          </>
        )}
      </div>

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
            <FieldError id="original_title-error" message={getErrorMessage('original_title')} />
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
            <FieldError id="title_en-error" message={getErrorMessage('title_en')} />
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
          <FieldError id="playwright_latin-error" message={getErrorMessage('playwright_latin')} />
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
          <FieldError id="alternative_titles-error" message={getErrorMessage('alternative_titles')} />
          <p className="text-xs text-ink-muted mt-1.5">
            نام‌های جایگزین یا املای‌های مختلف را با کاما (،) جدا کنید. این نام‌ها در جستجو نیز لحاظ می‌شوند.
          </p>
        </div>
      </div>

      {/* ===== Section 3: Cast & Performance ===== */}
      <div className="border-t border-border pt-5 space-y-4">
        <SectionHeading number="۳" title="بازیگران و اجرا" />

        <div>
          <p className="text-sm font-semibold text-ink mb-2">تعداد بازیگران</p>

          <label className="flex items-center gap-2 cursor-pointer mb-3">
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
              <FieldError id="cast_men-error" message={getErrorMessage('cast_men')} />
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
              <FieldError id="cast_women-error" message={getErrorMessage('cast_women')} />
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
                className={fieldClass(castUnknown || isLocked('cast_nonspecific'), 'tabular-nums text-start')}
                dir="rtl"
              />
              <FieldError id="cast_nonspecific-error" message={getErrorMessage('cast_nonspecific')} />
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
              <FieldError id="cast_total-error" message={getErrorMessage('cast_total')} />
            </div>
          </div>

          {castWarning && (
            <p
              role="alert"
              className="mt-2 text-xs text-warning bg-warning-soft border border-warning/25 rounded-lg p-2 flex items-center gap-1.5"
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
            <FieldError id="duration_minutes-error" message={getErrorMessage('duration_minutes')} />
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
                      className={`min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-medium border transition-colors inline-flex items-center gap-1.5 ${
                        checked
                          ? 'bg-accent-soft text-accent border-accent font-semibold'
                          : 'bg-surface text-ink border-border-strong hover:bg-subtle'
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

      {/* ===== Section 4: Tags & External Links ===== */}
      <div className="border-t border-border pt-5 space-y-5">
        <SectionHeading number="۴" title="برچسب‌ها و لینک‌ها" />
        <TagsSection lockedFields={lockedFields} />
        <ExternalLinksSection lockedFields={lockedFields} />
      </div>
    </div>
  );
}
