import React, { useId } from 'react';
import { SlidersHorizontal } from 'lucide-react';
import AutocompleteSelect from '../ui/AutocompleteSelect';
import { supabase } from '../../lib/supabase';
import { formatPersianNumber, parseFlexibleDigits } from '../../utils/bilingual';
import {
  CAST_AGE_GROUP_OPTIONS,
  CATALOG_PHASE_OPTIONS,
  PUBLICATION_STATUS_OPTIONS,
  SOURCE_LANGUAGE_OPTIONS,
} from '../../constants/editionConstants';
import type { SearchFilters } from '../../types';

const DURATION_PRESETS = [
  { label: 'کوتاه (تا ۳۰ دقیقه)', min: '', max: '30' },
  { label: 'متوسط (۳۰ تا ۶۰)', min: '30', max: '60' },
  { label: 'بلند (بیش از ۹۰)', min: '90', max: '' },
] as const;

const numInputClass =
  'w-full min-h-[38px] px-2.5 py-1.5 border border-border-strong rounded-lg text-sm text-center bg-surface text-ink placeholder:text-ink-muted tabular-nums focus:border-accent';

type BooleanFilterKey =
  | 'verifiedOnly'
  | 'hasSynopsis'
  | 'inCollection'
  | 'hasLinks'
  | 'multipleEditionsOnly'
  | 'hasProductions';

export interface FilterSidebarProps {
  filters: SearchFilters;
  setFilters: React.Dispatch<React.SetStateAction<SearchFilters>>;
  onClearAll: () => void;
  activeCount: number;
  canModerate?: boolean;
  embedded?: boolean;
  viewMode?: 'editions' | 'books' | 'productions';
}

export default function FilterSidebar({
  filters,
  setFilters,
  onClearAll,
  activeCount,
  canModerate = false,
  embedded = false,
  viewMode = 'editions',
}: FilterSidebarProps) {
  const pubStatusId = useId();
  const sourceLangId = useId();
  const relayLangId = useId();
  const isBooksView = viewMode === 'books';
  const isProductionsView = viewMode === 'productions';

  const updateFilter = <K extends keyof SearchFilters>(key: K, value: SearchFilters[K]) => {
    setFilters((prev) => ({ ...prev, [key]: value }));
  };

  const handleSourceTypeChange = (nextType: SearchFilters['sourceType']) => {
    setFilters((prev) => {
      let nextLang = prev.sourceLanguage || 'all';
      if (nextType === 'fa' && nextLang !== 'all' && nextLang !== 'fa') {
        nextLang = 'all';
      } else if (nextType === 'translated' && nextLang === 'fa') {
        nextLang = 'all';
      }
      return {
        ...prev,
        sourceType: nextType,
        sourceLanguage: nextLang,
        ...(nextType === 'fa'
          ? { relayTranslationOnly: false, translatedFromLanguage: 'all' }
          : {}),
      };
    });
  };

  const handleSourceLanguageChange = (nextLang: string) => {
    setFilters((prev) => {
      let nextType = prev.sourceType;
      if (nextLang === 'fa' && nextType === 'translated') {
        nextType = 'all';
      } else if (nextLang !== 'all' && nextLang !== 'fa' && nextType === 'fa') {
        nextType = 'all';
      }
      const resetRelay = nextLang === 'fa';
      const resetRelayLang = resetRelay || (nextLang !== 'all' && prev.translatedFromLanguage === nextLang);
      return {
        ...prev,
        sourceLanguage: nextLang,
        sourceType: nextType,
        ...(resetRelay ? { relayTranslationOnly: false } : {}),
        ...(resetRelayLang ? { translatedFromLanguage: 'all' } : {}),
      };
    });
  };

  const handleRelayToggle = (checked: boolean) => {
    setFilters((prev) => {
      if (!checked) {
        return {
          ...prev,
          relayTranslationOnly: false,
          translatedFromLanguage: 'all',
        };
      }
      return {
        ...prev,
        relayTranslationOnly: true,
        sourceType: prev.sourceType === 'fa' ? 'all' : prev.sourceType,
        sourceLanguage: prev.sourceLanguage === 'fa' ? 'all' : prev.sourceLanguage,
      };
    });
  };

  const updateNumericFilter = (
    key:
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
      | 'yearMax',
    raw: string
  ) => {
    const cleaned = parseFlexibleDigits(raw).replace(/[^\d]/g, '');
    updateFilter(key, cleaned);
  };

  const updateWrittenYearFilter = (key: 'writtenYearMin' | 'writtenYearMax', raw: string) => {
    const normalized = parseFlexibleDigits(raw);
    const allowNegative = filters.writtenYearCalendar !== 'solar';
    const hasLeadingMinus = allowNegative && normalized.trimStart().startsWith('-');
    const digits = normalized.replace(/[^\d]/g, '').slice(0, 4);
    updateFilter(key, hasLeadingMinus ? `-${digits}` : digits);
  };

  const toggleAgeGroup = (groupValue: string) => {
    setFilters((prev) => {
      const current = prev.ageGroups || [];
      const next = current.includes(groupValue)
        ? current.filter((g) => g !== groupValue)
        : [...current, groupValue];
      return { ...prev, ageGroups: next };
    });
  };

  const booleanToggles: Array<{ key: BooleanFilterKey; label: string }> = [
    ...(!isBooksView || canModerate ? [{ key: 'verifiedOnly' as const, label: 'فقط تأییدشده‌ها' }] : []),
    ...(!isBooksView && !isProductionsView ? [{ key: 'hasSynopsis' as const, label: 'دارای خلاصه' }] : []),
    ...(!isProductionsView
      ? [{ key: 'inCollection' as const, label: isBooksView ? 'فقط کتاب‌های مجموعه' : 'بخشی از مجموعه' }]
      : []),
    ...(!isBooksView && !isProductionsView ? [{ key: 'hasLinks' as const, label: 'دارای لینک خارجی' }] : []),
    ...(!isBooksView && !isProductionsView
      ? [
          { key: 'multipleEditionsOnly' as const, label: 'دارای چند نسخه / ترجمه' },
          { key: 'hasProductions' as const, label: 'دارای سابقهٔ اجرا' },
        ]
      : []),
  ];

  return (
    <div className={embedded ? 'space-y-5' : 'surface-card rounded-xl p-5 space-y-5'}>
      <div className="flex justify-between items-center gap-2">
        <h2 className="font-bold text-sm text-ink inline-flex items-center gap-1.5">
          <SlidersHorizontal className="w-4 h-4 text-accent" strokeWidth={1.75} aria-hidden="true" />
          <span>فیلترها</span>
        </h2>
        {activeCount > 0 && (
          <button
            type="button"
            onClick={onClearAll}
            className="text-xs text-danger hover:underline font-semibold cursor-pointer tabular-nums"
          >
            پاک کردن همه ({formatPersianNumber(activeCount)})
          </button>
        )}
      </div>

      {/* Catalog Phase Filter — Editions unified view */}
      {!isBooksView && !isProductionsView && (
        <fieldset className="space-y-1.5">
          <legend className="block text-sm font-semibold text-ink mb-1.5">دستهٔ نمایشنامه</legend>
          <div className="grid grid-cols-2 gap-1.5">
            {CATALOG_PHASE_OPTIONS.map((opt) => {
              const active = filters.status === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  aria-pressed={active}
                  onClick={() => updateFilter('status', opt.value)}
                  className={`min-h-[36px] px-1.5 py-1.5 rounded-lg text-[11px] font-semibold border transition-colors duration-150 cursor-pointer ${
                    active
                      ? 'bg-accent text-accent-fg border-accent'
                      : 'bg-surface text-ink-muted border-border hover:border-border-strong hover:text-ink'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </fieldset>
      )}

      {/* Stage Production Filters — Productions tab */}
      {isProductionsView && (
        <div className="space-y-3">
          <div>
            <label htmlFor="filter-director" className="block text-sm font-semibold text-ink mb-1">
              کارگردان
            </label>
            <input
              id="filter-director"
              type="text"
              placeholder="مثلاً بهرام بیضایی…"
              value={filters.director || ''}
              onChange={(e) => updateFilter('director', e.target.value)}
              className="w-full min-h-[38px] px-3 py-1.5 border border-border-strong rounded-lg text-sm bg-surface text-ink placeholder:text-ink-muted focus:border-accent"
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label htmlFor="filter-city" className="block text-xs font-semibold text-ink mb-1">
                شهر اجرا
              </label>
              <input
                id="filter-city"
                type="text"
                placeholder="تهران، شیراز…"
                value={filters.city || ''}
                onChange={(e) => updateFilter('city', e.target.value)}
                className="w-full min-h-[38px] px-2.5 py-1.5 border border-border-strong rounded-lg text-sm bg-surface text-ink placeholder:text-ink-muted focus:border-accent"
              />
            </div>
            <div>
              <label htmlFor="filter-festival" className="block text-xs font-semibold text-ink mb-1">
                جشنواره
              </label>
              <input
                id="filter-festival"
                type="text"
                placeholder="فجر، دانشجویی…"
                value={filters.festival || ''}
                onChange={(e) => updateFilter('festival', e.target.value)}
                className="w-full min-h-[38px] px-2.5 py-1.5 border border-border-strong rounded-lg text-sm bg-surface text-ink placeholder:text-ink-muted focus:border-accent"
              />
            </div>
          </div>
        </div>
      )}

      {/* Writers */}
      <AutocompleteSelect
        label="نویسندگان"
        selectedValues={filters.playwrights}
        onChange={(newValues) => setFilters({ ...filters, playwrights: newValues })}
        searchFn={async (term) => {
          if (!supabase) return [];
          const { data } = await supabase.rpc('search_playwrights', {
            search_term: term,
            limit_val: 50,
          });
          return ((data as Array<{ name: string }> | null) || []).map(({ name }) => ({
            value: name,
            label: name,
          }));
        }}
        placeholder="نام نویسنده…"
      />

      {/* Translators — Editions & Books views */}
      {!isProductionsView && (
        <AutocompleteSelect
          label="مترجمان"
          selectedValues={filters.translators}
          onChange={(newValues) => setFilters({ ...filters, translators: newValues })}
          searchFn={async (term) => {
            if (!supabase) return [];
            const { data } = await supabase.rpc('search_translators', {
              search_term: term,
              limit_val: 50,
            });
            return ((data as Array<{ name: string }> | null) || []).map(({ name }) => ({
              value: name,
              label: name,
            }));
          }}
          placeholder="نام مترجم…"
        />
      )}

      {/* Publishers — Editions & Books views */}
      {!isProductionsView && (
        <AutocompleteSelect
          label="ناشران"
          selectedValues={filters.publishers || []}
          onChange={(newValues) => setFilters({ ...filters, publishers: newValues })}
          searchFn={async (term) => {
            if (!supabase) return [];
            const { data } = await supabase.rpc('search_publishers', {
              search_term: term,
              limit_val: 50,
            });
            return ((data as Array<{ name: string }> | null) || []).map(({ name }) => ({
              value: name,
              label: name,
            }));
          }}
          placeholder="نام ناشر…"
        />
      )}

      {/* Source Type */}
      <fieldset className="space-y-1.5">
        <legend className="block text-sm font-semibold text-ink mb-1.5">نوع اثر</legend>
        <div className="flex gap-1.5">
          {([
            { value: 'all', label: 'همه' },
            { value: 'fa', label: 'تألیفی' },
            { value: 'translated', label: 'ترجمه' },
          ] as const).map((opt) => (
            <button
              key={opt.value}
              type="button"
              aria-pressed={filters.sourceType === opt.value}
              onClick={() => handleSourceTypeChange(opt.value)}
              className={`flex-1 min-h-[36px] py-1.5 rounded-lg text-xs font-semibold border transition-colors duration-150 cursor-pointer ${
                filters.sourceType === opt.value
                  ? 'bg-accent text-accent-fg border-accent'
                  : 'bg-surface text-ink-muted border-border hover:border-border-strong hover:text-ink'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </fieldset>

      {/* Source Language + Relay Translation */}
      <div className="space-y-2.5">
        <div>
          <label htmlFor={sourceLangId} className="block text-sm font-semibold text-ink mb-1.5">
            زبان مبدأ
          </label>
          <select
            id={sourceLangId}
            value={filters.sourceLanguage || 'all'}
            onChange={(e) => handleSourceLanguageChange(e.target.value)}
            className="w-full min-h-[40px] px-3 py-2 border border-border-strong rounded-lg text-sm bg-surface text-ink focus:border-accent"
          >
            <option value="all">همهٔ زبان‌ها</option>
            {SOURCE_LANGUAGE_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        <label className="flex items-center gap-2 cursor-pointer text-sm text-ink">
          <input
            type="checkbox"
            checked={Boolean(filters.relayTranslationOnly)}
            onChange={(e) => handleRelayToggle(e.target.checked)}
            className="w-4 h-4 rounded accent-accent cursor-pointer"
          />
          <span>ترجمه از زبان غیراصلی</span>
        </label>

        {filters.relayTranslationOnly && (
          <div>
            <label htmlFor={relayLangId} className="block text-xs font-semibold text-ink-muted mb-1">
              زبان واسط (ترجمه از)
            </label>
            <select
              id={relayLangId}
              value={filters.translatedFromLanguage || 'all'}
              onChange={(e) => updateFilter('translatedFromLanguage', e.target.value)}
              className="w-full min-h-[38px] px-3 py-1.5 border border-border-strong rounded-lg text-sm bg-surface text-ink focus:border-accent"
            >
              <option value="all">همهٔ زبان‌های واسط</option>
              {SOURCE_LANGUAGE_OPTIONS.filter(
                (opt) => opt.value !== 'fa' && opt.value !== filters.sourceLanguage
              ).map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* Cast Size (Total + Gender Breakdown) */}
      {!isBooksView && (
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
                className={`min-h-[34px] px-2.5 py-1 rounded-lg text-xs font-semibold border transition-colors duration-150 cursor-pointer ${
                  filters.monologueOnly
                    ? 'bg-accent text-accent-fg border-accent'
                    : 'bg-surface text-ink-muted border-border hover:border-border-strong hover:text-ink'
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
                    className={`min-h-[34px] px-2.5 py-1 rounded-lg text-xs font-semibold border transition-colors duration-150 cursor-pointer ${
                      isActive
                        ? 'bg-accent text-accent-fg border-accent'
                        : 'bg-surface text-ink-muted border-border hover:border-border-strong hover:text-ink'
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
                  className={numInputClass}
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
                  className={numInputClass}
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
                      className={numInputClass}
                    />
                    <input
                      type="text"
                      inputMode="numeric"
                      dir="ltr"
                      aria-label="حداکثر بازیگر زن"
                      placeholder="تا"
                      value={filters.castWomenMax}
                      onChange={(e) => updateNumericFilter('castWomenMax', e.target.value)}
                      className={numInputClass}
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
                      className={numInputClass}
                    />
                    <input
                      type="text"
                      inputMode="numeric"
                      dir="ltr"
                      aria-label="حداکثر بازیگر مرد"
                      placeholder="تا"
                      value={filters.castMenMax}
                      onChange={(e) => updateNumericFilter('castMenMax', e.target.value)}
                      className={numInputClass}
                    />
                  </div>
                </div>
              </div>
            )}
          </fieldset>
        </div>
      )}

      {/* Duration */}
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
                className={numInputClass}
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
                className={numInputClass}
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
                    className={`px-2 py-1 rounded-md text-xs font-medium border transition-colors duration-150 cursor-pointer ${
                      active
                        ? 'bg-accent text-accent-fg border-accent'
                        : 'bg-subtle text-ink-muted border-border hover:text-ink'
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

      {/* Page Count Range — Editions & Books views */}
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
                className={numInputClass}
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
                className={numInputClass}
              />
            </div>
          </fieldset>
        </div>
      )}

      {/* Cast Age Groups */}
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
                    className={`px-2.5 py-1 rounded-full text-xs font-medium border transition-colors duration-150 cursor-pointer ${
                      active
                        ? 'bg-accent text-accent-fg border-accent'
                        : 'bg-surface text-ink-muted border-border hover:border-border-strong hover:text-ink'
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

      {/* Written Year Range (Primary Chronological Filter) */}
      <div className="pt-4 border-t border-border">
        <fieldset className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <legend className="text-sm font-semibold text-ink">سال نگارش</legend>
            <div
              role="radiogroup"
              aria-label="تقویم سال نگارش"
              className="inline-flex items-center bg-subtle border border-border p-0.5 rounded-lg gap-0.5"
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
                    className={`px-2 py-0.5 rounded-md text-[11px] font-semibold transition-colors duration-150 cursor-pointer ${
                      active
                        ? 'bg-surface text-accent shadow-xs'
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
              className={numInputClass}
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
              className={numInputClass}
            />
          </div>
          <p className="text-[11px] text-ink-muted leading-relaxed">
            آثار شمسی و میلادی روی خط زمانی واحد مقایسه می‌شوند.
          </p>
        </fieldset>
      </div>

      {/* Publication / Performance Year Range in Iran */}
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
              className={numInputClass}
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
              className={numInputClass}
            />
          </div>
        </fieldset>
      </div>

      {/* Publication Status */}
      {!isProductionsView && (
        <div>
          <label htmlFor={pubStatusId} className="block text-sm font-semibold text-ink mb-1.5">
            وضعیت انتشار
          </label>
          <select
            id={pubStatusId}
            value={filters.status}
            onChange={(e) => updateFilter('status', e.target.value)}
            className="w-full min-h-[40px] px-3 py-2 border border-border-strong rounded-lg text-sm bg-surface text-ink focus:border-accent"
          >
            <option value="all">همه</option>
            {!isBooksView && <option value="published_only">فقط آثار منتشرشده / چاپی</option>}
            {PUBLICATION_STATUS_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>
      )}

      {/* Tags */}
      {!isBooksView && !isProductionsView && (
        <AutocompleteSelect
          label="برچسب‌ها"
          selectedValues={filters.tags}
          onChange={(newValues) => setFilters({ ...filters, tags: newValues })}
          searchFn={async (term) => {
            if (!supabase) return [];
            const { data } = await supabase.rpc('search_tags', {
              search_term: term,
              limit_val: 50,
            });
            return ((data as Array<{ id: string; label_fa: string }> | null) || []).map(
              ({ id, label_fa }) => ({ value: id, label: label_fa })
            );
          }}
          resolveValuesFn={async (ids) => {
            if (!supabase || !ids?.length) return [];
            const { data } = await supabase
              .from('taxonomy')
              .select('id, label_fa')
              .in('id', ids);
            return ((data as Array<{ id: string; label_fa: string }> | null) || []).map(
              ({ id, label_fa }) => ({ value: id, label: label_fa })
            );
          }}
          placeholder="جست‌وجوی برچسب…"
        />
      )}

      {/* Boolean Toggles */}
      <fieldset className="space-y-2 pt-3 border-t border-border">
        <legend className="sr-only">فیلترهای تکمیلی</legend>
        {booleanToggles.map((toggle) => (
          <label key={toggle.key} className="flex items-center gap-2 cursor-pointer text-sm text-ink">
            <input
              type="checkbox"
              checked={filters[toggle.key]}
              onChange={(e) => updateFilter(toggle.key, e.target.checked)}
              className="w-4 h-4 rounded accent-accent cursor-pointer"
            />
            <span>{toggle.label}</span>
          </label>
        ))}
      </fieldset>

      {isBooksView && (
        <p className="text-xs text-ink-muted leading-relaxed pt-2 border-t border-border">
          فیلترهای ویژهٔ نمایشنامه (تعداد بازیگر، زمان اجرا، ردهٔ سنی و برچسب‌ها) در تب «نمایشنامه‌ها» در دسترس است.
        </p>
      )}
    </div>
  );
}
