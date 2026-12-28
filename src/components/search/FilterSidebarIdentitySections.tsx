import React, { useId } from 'react';
import { Check } from 'lucide-react';
import { SOURCE_LANGUAGE_OPTIONS } from '../../constants/editionConstants';
import type { SearchFilters } from '../../types';

const TEXT_INPUT_CLASS =
  'w-full min-h-[44px] sm:min-h-[38px] px-3 py-1.5 border border-border-strong rounded-lg text-sm bg-surface dark:bg-canvas/65 text-ink placeholder:text-ink-muted focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/25';

const COMPACT_TEXT_INPUT_CLASS =
  'w-full min-h-[44px] sm:min-h-[38px] px-2.5 py-1.5 border border-border-strong rounded-lg text-sm bg-surface dark:bg-canvas/65 text-ink placeholder:text-ink-muted focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/25';

const SELECT_CLASS =
  'w-full min-h-[44px] sm:min-h-[40px] px-3 py-2 border border-border-strong rounded-lg text-sm bg-surface dark:bg-canvas/65 text-ink focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/25';

interface FilterStageProductionInputsProps {
  filters: SearchFilters;
  updateFilter: <K extends keyof SearchFilters>(key: K, value: SearchFilters[K]) => void;
}

export function FilterStageProductionInputs({
  filters,
  updateFilter,
}: FilterStageProductionInputsProps) {
  return (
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
          className={TEXT_INPUT_CLASS}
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
            className={COMPACT_TEXT_INPUT_CLASS}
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
            className={COMPACT_TEXT_INPUT_CLASS}
          />
        </div>
      </div>
    </div>
  );
}

interface FilterSourceLanguageSectionProps {
  filters: SearchFilters;
  setFilters: React.Dispatch<React.SetStateAction<SearchFilters>>;
  updateFilter: <K extends keyof SearchFilters>(key: K, value: SearchFilters[K]) => void;
}

export function FilterSourceLanguageSection({
  filters,
  setFilters,
  updateFilter,
}: FilterSourceLanguageSectionProps) {
  const sourceLangId = useId();
  const relayLangId = useId();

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
      const resetRelayLang =
        resetRelay || (nextLang !== 'all' && prev.translatedFromLanguage === nextLang);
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

  return (
    <>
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
              className={`flex-1 min-h-[44px] sm:min-h-[36px] py-1.5 rounded-lg text-xs font-semibold border transition-colors duration-150 cursor-pointer ${
                filters.sourceType === opt.value
                  ? 'bg-accent text-accent-fg border-accent'
                  : 'bg-surface dark:bg-elevated text-ink-muted border-border hover:border-border-strong hover:text-ink'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </fieldset>

      <div className="space-y-2.5">
        <div>
          <label htmlFor={sourceLangId} className="block text-sm font-semibold text-ink mb-1.5">
            زبان مبدأ
          </label>
          <select
            id={sourceLangId}
            value={filters.sourceLanguage || 'all'}
            onChange={(e) => handleSourceLanguageChange(e.target.value)}
            className={SELECT_CLASS}
          >
            <option value="all">همهٔ زبان‌ها</option>
            {SOURCE_LANGUAGE_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        <label className="relative flex items-center gap-2.5 min-h-[44px] sm:min-h-[36px] py-1 px-1.5 -mx-1.5 rounded-lg cursor-pointer text-sm text-ink hover:bg-subtle/60 transition-colors">
          <input
            type="checkbox"
            checked={Boolean(filters.relayTranslationOnly)}
            onChange={(e) => handleRelayToggle(e.target.checked)}
            className="peer absolute inset-0 w-full h-full opacity-0 cursor-pointer m-0"
          />
          <span
            aria-hidden="true"
            className={`w-4 h-4 rounded border inline-flex items-center justify-center shrink-0 transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-accent/40 peer-focus-visible:ring-offset-1 ${
              filters.relayTranslationOnly
                ? 'bg-accent border-accent text-accent-fg'
                : 'bg-surface dark:bg-canvas/70 border-border-strong text-transparent'
            }`}
          >
            <Check className="w-3 h-3" strokeWidth={2.5} />
          </span>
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
              className="w-full min-h-[44px] sm:min-h-[38px] px-3 py-1.5 border border-border-strong rounded-lg text-sm bg-surface dark:bg-canvas/65 text-ink focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/25"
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
    </>
  );
}
