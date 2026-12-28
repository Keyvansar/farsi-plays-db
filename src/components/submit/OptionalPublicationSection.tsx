import { useEffect, useState } from 'react';
import { useFormContext, useWatch } from 'react-hook-form';
import FieldError from '../ui/FieldError';
import { supabase } from '../../lib/supabase';
import { matchesFarsiSearch, normalizeFarsiSearchKey } from '../../utils/textUtils';
import { PUBLICATION_STATUS_OPTIONS } from '../../constants/editionConstants';
import { SectionHeading, WrittenYearField } from './OptionalFieldPrimitives';
import { fieldClass, getFieldErrorMessage } from './optionalFieldStyles';

interface OptionalPublicationSectionProps {
  isStagedUnpublished: boolean;
  lockedFields: Partial<Record<string, boolean>>;
}

export default function OptionalPublicationSection({
  isStagedUnpublished,
  lockedFields,
}: OptionalPublicationSectionProps) {
  const {
    register,
    control,
    setValue,
    formState: { errors },
  } = useFormContext();

  const isInCollection = Boolean(useWatch({ control, name: 'is_in_collection' }));
  const isLocked = (name: string) => Boolean(lockedFields[name]);
  const [publisherSuggestions, setPublisherSuggestions] = useState<string[]>([]);
  const [publisherFocused, setPublisherFocused] = useState(false);
  const [publisherActiveIndex, setPublisherActiveIndex] = useState(-1);
  const publisherValue = String(useWatch({ control, name: 'publisher' }) ?? '');

  const normalizedPublisherQuery = normalizeFarsiSearchKey(publisherValue);
  const filteredPublishers: string[] = [];
  if (publisherFocused && normalizedPublisherQuery && publisherSuggestions.length > 0) {
    let hasExactMatch = false;
    for (const pub of publisherSuggestions) {
      const norm = normalizeFarsiSearchKey(pub);
      if (norm === normalizedPublisherQuery) {
        hasExactMatch = true;
        break;
      }
      if (matchesFarsiSearch(pub, publisherValue) && filteredPublishers.length < 6) {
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
          data
            .map((row) => row.name)
            .filter((name): name is string => Boolean(name)),
        );
      } catch {
        // Non-critical autocomplete list; fail silently
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  return (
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
          <FieldError
            id="publication_status-error"
            message={getFieldErrorMessage(errors, 'publication_status')}
          />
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
              <div
                id="publisher-suggestions-listbox"
                role="listbox"
                tabIndex={-1}
                aria-label="پیشنهادهای ناشر"
                className="absolute inset-x-0 top-full mt-1 z-30 max-h-48 overflow-y-auto rounded-xl border border-border bg-overlay shadow-lg py-1"
              >
                {filteredPublishers.map((pubName, idx) => {
                  const isHighlighted = idx === clampedPublisherIndex;
                  return (
                    <button
                      key={pubName}
                      id={`publisher-suggestion-${idx}`}
                      type="button"
                      role="option"
                      aria-selected={isHighlighted}
                      aria-label={pubName}
                      tabIndex={-1}
                      onMouseEnter={() => setPublisherActiveIndex(idx)}
                      onMouseDown={(e) => {
                        e.preventDefault();
                        setValue('publisher', pubName, { shouldDirty: true, shouldValidate: true });
                        setPublisherFocused(false);
                        setPublisherActiveIndex(-1);
                      }}
                      className={`w-full min-h-[44px] sm:min-h-[36px] text-start px-3.5 py-2 text-sm transition-colors cursor-pointer ${
                        isHighlighted
                          ? 'bg-accent-soft text-accent font-medium'
                          : 'text-ink hover:bg-subtle hover:text-accent'
                      }`}
                    >
                      <bdi>{pubName}</bdi>
                    </button>
                  );
                })}
              </div>
            )}
            <FieldError id="publisher-error" message={getFieldErrorMessage(errors, 'publisher')} />
          </div>
        ) : (
          <WrittenYearField locked={isLocked('original_year')} placeholder="مثال: ۱۳۹۴" />
        )}
      </div>

      {!isStagedUnpublished && (
        <>
          {/* Collection */}
          <div className="space-y-3">
            <label className="min-h-[44px] sm:min-h-0 flex items-center gap-2 cursor-pointer">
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
                <FieldError
                  id="collection_title-error"
                  message={getFieldErrorMessage(errors, 'collection_title')}
                />
              </div>
            )}
          </div>

          {/* Publication years + Page count */}
          <div className="space-y-2">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label
                  htmlFor="publication_year_solar"
                  className="block text-sm font-semibold text-ink mb-1.5"
                >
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
                  message={getFieldErrorMessage(errors, 'publication_year_solar')}
                />
              </div>

              <div>
                <label
                  htmlFor="publication_year_gregorian"
                  className="block text-sm font-semibold text-ink mb-1.5"
                >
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
                  message={getFieldErrorMessage(errors, 'publication_year_gregorian')}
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
                <FieldError id="page_count-error" message={getFieldErrorMessage(errors, 'page_count')} />
              </div>
            </div>
            <p id="publication_year-hint" className="text-xs text-ink-muted leading-6">
              سال چاپ اولِ این ویرایش را وارد کنید، نه تاریخ تجدیدچاپ‌ها.
            </p>
          </div>

          {/* Written year (unified input + calendar) & ISBN */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <WrittenYearField locked={isLocked('original_year')} placeholder="مثال: ۱۸۹۹" />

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
              <FieldError id="isbn-error" message={getFieldErrorMessage(errors, 'isbn')} />
            </div>
          </div>
        </>
      )}
    </div>
  );
}
