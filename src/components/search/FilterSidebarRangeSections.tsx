import React from 'react';
import { parseFlexibleDigits } from '../../utils/bilingual';
import { CAST_AGE_GROUP_OPTIONS } from '../../constants/editionConstants';
import type { SearchFilters } from '../../types';

const DURATION_PRESETS = [
  { label: 'کوتاه (تا ۳۰ دقیقه)', min: '', max: '30' },
  { label: 'متوسط (۳۰ تا ۶۰)', min: '30', max: '60' },
  { label: 'بلند (بیش از ۹۰)', min: '90', max: '' },
] as const;

const NUM_INPUT_CLASS =
  'w-full min-h-[44px] sm:min-h-[38px] px-2.5 py-1.5 border border-border-strong rounded-lg text-sm text-center bg-surface dark:bg-canvas/65 text-ink placeholder:text-ink-muted tabular-nums focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/25';

export type NumericFilterKey =
  | 'castMin'
  | 'castMax'
  | 'castWomenMin'
  | 'castWomenMax'
  | 'castMenMin'
  | 'castMenMax'
  | 'durationMin'
  | 'durationMax'
  | 'pageCountMin'
  | 'pageCountMax'
  | 'yearMin'
  | 'yearMax';

interface FilterCastSizeSectionProps {
  filters: SearchFilters;
  setFilters: React.Dispatch<React.SetStateAction<SearchFilters>>;
  isProductionsView: boolean;
  updateNumericFilter: (key: NumericFilterKey, raw: string) => void;
}

export function FilterCastSizeSection({
  filters,
  setFilters,
  isProductionsView,
  updateNumericFilter,
}: FilterCastSizeSectionProps) {
  return (
    <div className="pt-4 border-t border-border">
      <fieldset className="space-y-3">
        <legend className="block text-sm font-semibold text-ink mb-2">تعداد بازیگران</legend>

        <div className="flex flex-wrap gap-1.5" role="group" aria-label="انتخاب سریع تعداد بازیگران">
          <button
            type="button"
            aria-pressed={filters.monologueOnly}
            title="شامل آثار تک‌نفره و دارای برچسب مونولوگ / تک‌گویی"
            onClick={() =>
              setFilters((prev) => ({
                ...prev,
                monologueOnly: !prev.monologueOnly,
                ...(!prev.monologueOnly ? { castMin: '', castMax: '' } : {}),
              }))
            }
            className={`min-h-[44px] sm:min-h-[36px] px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition-colors duration-150 cursor-pointer ${
              filters.monologueOnly
                ? 'bg-accent text-accent-fg border-accent'
                : 'bg-surface dark:bg-elevated text-ink-muted border-border hover:border-border-strong hover:text-ink'
            }`}
          >
            تک‌نفره
          </button>

          {([
            { label: 'دونفره', min: '2', max: '2' },
            { label: '۳ تا ۴ نفر', min: '3', max: '4' },
          ] as const).map((preset) => {
            const isActive =
              !filters.monologueOnly &&
              filters.castMin === preset.min &&
              filters.castMax === preset.max;
            return (
              <button
                key={preset.label}
                type="button"
                aria-pressed={isActive}
                onClick={() =>
                  setFilters((prev) => ({
                    ...prev,
                    monologueOnly: false,
                    castMin: isActive ? '' : preset.min,
                    castMax: isActive ? '' : preset.max,
                  }))
                }
                className={`min-h-[44px] sm:min-h-[36px] px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition-colors duration-150 cursor-pointer ${
                  isActive
                    ? 'bg-accent text-accent-fg border-accent'
                    : 'bg-surface dark:bg-elevated text-ink-muted border-border hover:border-border-strong hover:text-ink'
                }`}
              >
                {preset.label}
              </button>
            );
          })}
        </div>

        <div>
          <span className="block text-xs text-ink-muted mb-1">کل بازیگران</span>
          <div className="flex items-center gap-2">
            <input
              type="text"
              inputMode="numeric"
              dir="ltr"
              aria-label="حداقل کل بازیگران"
              placeholder="از"
              value={filters.castMin}
              onChange={(e) => {
                const raw = parseFlexibleDigits(e.target.value).replace(/[^\d]/g, '');
                setFilters((prev) => ({
                  ...prev,
                  castMin: raw,
                  ...(raw ? { monologueOnly: false } : {}),
                }));
              }}
              className={NUM_INPUT_CLASS}
            />
            <span className="text-ink-muted">—</span>
            <input
              type="text"
              inputMode="numeric"
              dir="ltr"
              aria-label="حداکثر کل بازیگران"
              placeholder="تا"
              value={filters.castMax}
              onChange={(e) => {
                const raw = parseFlexibleDigits(e.target.value).replace(/[^\d]/g, '');
                setFilters((prev) => ({
                  ...prev,
                  castMax: raw,
                  ...(raw ? { monologueOnly: false } : {}),
                }));
              }}
              className={NUM_INPUT_CLASS}
            />
          </div>
        </div>

        {!isProductionsView && (
          <div className="grid grid-cols-2 gap-2">
            <div>
              <span className="block text-xs text-ink-muted mb-1">بازیگر زن</span>
              <div className="flex items-center gap-1">
                <input
                  type="text"
                  inputMode="numeric"
                  dir="ltr"
                  aria-label="حداقل بازیگر زن"
                  placeholder="از"
                  value={filters.castWomenMin}
                  onChange={(e) => updateNumericFilter('castWomenMin', e.target.value)}
                  className={NUM_INPUT_CLASS}
                />
                <input
                  type="text"
                  inputMode="numeric"
                  dir="ltr"
                  aria-label="حداکثر بازیگر زن"
                  placeholder="تا"
                  value={filters.castWomenMax}
                  onChange={(e) => updateNumericFilter('castWomenMax', e.target.value)}
                  className={NUM_INPUT_CLASS}
                />
              </div>
            </div>

            <div>
              <span className="block text-xs text-ink-muted mb-1">بازیگر مرد</span>
              <div className="flex items-center gap-1">
                <input
                  type="text"
                  inputMode="numeric"
                  dir="ltr"
                  aria-label="حداقل بازیگر مرد"
                  placeholder="از"
                  value={filters.castMenMin}
                  onChange={(e) => updateNumericFilter('castMenMin', e.target.value)}
                  className={NUM_INPUT_CLASS}
                />
                <input
                  type="text"
                  inputMode="numeric"
                  dir="ltr"
                  aria-label="حداکثر بازیگر مرد"
                  placeholder="تا"
                  value={filters.castMenMax}
                  onChange={(e) => updateNumericFilter('castMenMax', e.target.value)}
                  className={NUM_INPUT_CLASS}
                />
              </div>
            </div>
          </div>
        )}
      </fieldset>
    </div>
  );
}

interface FilterDurationAndPagesSectionProps {
  filters: SearchFilters;
  setFilters: React.Dispatch<React.SetStateAction<SearchFilters>>;
  isBooksView: boolean;
  isProductionsView: boolean;
  updateNumericFilter: (key: NumericFilterKey, raw: string) => void;
}

export function FilterDurationAndPagesSection({
  filters,
  setFilters,
  isBooksView,
  isProductionsView,
  updateNumericFilter,
}: FilterDurationAndPagesSectionProps) {
  const toggleAgeGroup = (groupValue: string) => {
    setFilters((prev) => {
      const current = prev.ageGroups || [];
      const next = current.includes(groupValue)
        ? current.filter((g) => g !== groupValue)
        : [...current, groupValue];
      return { ...prev, ageGroups: next };
    });
  };

  return (
    <>
      {!isBooksView && (
        <div className="pt-4 border-t border-border">
          <fieldset className="space-y-2">
            <legend className="block text-sm font-semibold text-ink mb-2">زمان اجرا (دقیقه)</legend>
            <div className="flex items-center gap-2">
              <input
                type="text"
                inputMode="numeric"
                dir="ltr"
                aria-label="حداقل زمان اجرا"
                placeholder="از"
                value={filters.durationMin}
                onChange={(e) => updateNumericFilter('durationMin', e.target.value)}
                className={NUM_INPUT_CLASS}
              />
              <span className="text-ink-muted">—</span>
              <input
                type="text"
                inputMode="numeric"
                dir="ltr"
                aria-label="حداکثر زمان اجرا"
                placeholder="تا"
                value={filters.durationMax}
                onChange={(e) => updateNumericFilter('durationMax', e.target.value)}
                className={NUM_INPUT_CLASS}
              />
            </div>
            <div className="flex flex-wrap gap-1.5">
              {DURATION_PRESETS.map((preset) => {
                const active = filters.durationMin === preset.min && filters.durationMax === preset.max;
                return (
                  <button
                    key={preset.label}
                    type="button"
                    aria-pressed={active}
                    onClick={() =>
                      setFilters((prev) =>
                        active
                          ? { ...prev, durationMin: '', durationMax: '' }
                          : { ...prev, durationMin: preset.min, durationMax: preset.max }
                      )
                    }
                    className={`min-h-[44px] sm:min-h-[36px] px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors duration-150 cursor-pointer ${
                      active
                        ? 'bg-accent text-accent-fg border-accent'
                        : 'bg-subtle/70 dark:bg-elevated text-ink-muted border-border hover:border-border-strong hover:text-ink'
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>
          </fieldset>
        </div>
      )}

      {!isProductionsView && (
        <div className="pt-4 border-t border-border">
          <fieldset>
            <legend className="block text-sm font-semibold text-ink mb-2">
              {isBooksView ? 'تعداد صفحات کتاب' : 'تعداد صفحات'}
            </legend>
            <div className="flex items-center gap-2">
              <input
                type="text"
                inputMode="numeric"
                dir="ltr"
                aria-label="حداقل تعداد صفحات"
                placeholder="از"
                value={filters.pageCountMin || ''}
                onChange={(e) => updateNumericFilter('pageCountMin', e.target.value)}
                className={NUM_INPUT_CLASS}
              />
              <span className="text-ink-muted">—</span>
              <input
                type="text"
                inputMode="numeric"
                dir="ltr"
                aria-label="حداکثر تعداد صفحات"
                placeholder="تا"
                value={filters.pageCountMax || ''}
                onChange={(e) => updateNumericFilter('pageCountMax', e.target.value)}
                className={NUM_INPUT_CLASS}
              />
            </div>
          </fieldset>
        </div>
      )}

      {!isBooksView && !isProductionsView && (
        <div className="pt-4 border-t border-border">
          <fieldset>
            <legend className="block text-sm font-semibold text-ink mb-2">ردهٔ سنی شخصیت‌ها</legend>
            <div className="flex flex-wrap gap-1.5">
              {CAST_AGE_GROUP_OPTIONS.map((opt) => {
                const active = (filters.ageGroups || []).includes(opt.value);
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => toggleAgeGroup(opt.value)}
                    aria-pressed={active}
                    className={`min-h-[44px] sm:min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors duration-150 cursor-pointer ${
                      active
                        ? 'bg-accent text-accent-fg border-accent'
                        : 'bg-surface dark:bg-elevated text-ink-muted border-border hover:border-border-strong hover:text-ink'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </fieldset>
        </div>
      )}
    </>
  );
}

interface FilterYearRangesSectionProps {
  filters: SearchFilters;
  setFilters: React.Dispatch<React.SetStateAction<SearchFilters>>;
  isProductionsView: boolean;
  updateFilter: <K extends keyof SearchFilters>(key: K, value: SearchFilters[K]) => void;
  updateNumericFilter: (key: NumericFilterKey, raw: string) => void;
}

export function FilterYearRangesSection({
  filters,
  setFilters,
  isProductionsView,
  updateFilter,
  updateNumericFilter,
}: FilterYearRangesSectionProps) {
  const updateWrittenYearFilter = (key: 'writtenYearMin' | 'writtenYearMax', raw: string) => {
    const normalized = parseFlexibleDigits(raw);
    const allowNegative = filters.writtenYearCalendar !== 'solar';
    const hasLeadingMinus = allowNegative && normalized.trimStart().startsWith('-');
    const digits = normalized.replace(/[^\d]/g, '').slice(0, 4);
    updateFilter(key, hasLeadingMinus ? `-${digits}` : digits);
  };

  return (
    <>
      <div className="pt-4 border-t border-border">
        <fieldset className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <legend className="text-sm font-semibold text-ink">سال نگارش</legend>
            <div
              role="radiogroup"
              aria-label="تقویم سال نگارش"
              className="inline-flex items-center bg-subtle dark:bg-canvas/75 border border-border p-0.5 rounded-lg gap-0.5"
            >
              {([
                { value: 'gregorian', label: 'میلادی' },
                { value: 'solar', label: 'شمسی' },
              ] as const).map((cal) => {
                const active = (filters.writtenYearCalendar || 'gregorian') === cal.value;
                return (
                  <button
                    key={cal.value}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() =>
                      setFilters((prev) => ({
                        ...prev,
                        writtenYearCalendar: cal.value,
                        writtenYearMin:
                          cal.value === 'solar'
                            ? (prev.writtenYearMin || '').replace(/^-/, '')
                            : prev.writtenYearMin,
                        writtenYearMax:
                          cal.value === 'solar'
                            ? (prev.writtenYearMax || '').replace(/^-/, '')
                            : prev.writtenYearMax,
                      }))
                    }
                    className={`min-h-[40px] sm:min-h-[34px] px-2.5 py-1 rounded-md text-xs font-semibold transition-colors duration-150 cursor-pointer ${
                      active
                        ? 'bg-surface dark:bg-elevated text-accent shadow-xs'
                        : 'text-ink-muted hover:text-ink'
                    }`}
                  >
                    {cal.label}
                  </button>
                );
              })}
            </div>
          </div>
          <div className="flex items-center gap-2">
            <input
              type="text"
              inputMode="numeric"
              dir="ltr"
              aria-label="حداقل سال نگارش"
              placeholder={filters.writtenYearCalendar === 'solar' ? 'مثلاً ۱۳۵۰' : 'مثلاً ۱۹۰۰'}
              value={filters.writtenYearMin || ''}
              onChange={(e) => updateWrittenYearFilter('writtenYearMin', e.target.value)}
              className={NUM_INPUT_CLASS}
            />
            <span className="text-ink-muted">—</span>
            <input
              type="text"
              inputMode="numeric"
              dir="ltr"
              aria-label="حداکثر سال نگارش"
              placeholder={filters.writtenYearCalendar === 'solar' ? 'مثلاً ۱۴۰۳' : 'مثلاً ۲۰۲۵'}
              value={filters.writtenYearMax || ''}
              onChange={(e) => updateWrittenYearFilter('writtenYearMax', e.target.value)}
              className={NUM_INPUT_CLASS}
            />
          </div>
          <p className="text-xs text-ink-muted leading-relaxed">
            آثار شمسی و میلادی روی خط زمانی واحد مقایسه می‌شوند.
          </p>
        </fieldset>
      </div>

      <div className="pt-4 border-t border-border">
        <fieldset>
          <legend className="block text-sm font-semibold text-ink mb-2">
            {isProductionsView ? 'سال اجرا (شمسی)' : 'سال چاپ اول در ایران (شمسی)'}
          </legend>
          <div className="flex items-center gap-2">
            <input
              type="text"
              inputMode="numeric"
              dir="ltr"
              aria-label="از سال شمسی"
              placeholder="از"
              value={filters.yearMin}
              onChange={(e) => updateNumericFilter('yearMin', e.target.value)}
              className={NUM_INPUT_CLASS}
            />
            <span className="text-ink-muted">—</span>
            <input
              type="text"
              inputMode="numeric"
              dir="ltr"
              aria-label="تا سال شمسی"
              placeholder="تا"
              value={filters.yearMax}
              onChange={(e) => updateNumericFilter('yearMax', e.target.value)}
              className={NUM_INPUT_CLASS}
            />
          </div>
        </fieldset>
      </div>
    </>
  );
}
