import React, { useId } from 'react';
import { SlidersHorizontal } from 'lucide-react';
import AutocompleteSelect from '../ui/AutocompleteSelect';
import { supabase } from '../../lib/supabase';
import { formatPersianNumber, parseFlexibleDigits } from '../../utils/bilingual';
import {
  CATALOG_PHASE_OPTIONS,
  PUBLICATION_STATUS_OPTIONS,
} from '../../constants/editionConstants';
import {
  FilterSourceLanguageSection,
  FilterStageProductionInputs,
} from './FilterSidebarIdentitySections';
import {
  FilterCastSizeSection,
  FilterDurationAndPagesSection,
  FilterYearRangesSection,
  type NumericFilterKey,
} from './FilterSidebarRangeSections';
import type { SearchFilters } from '../../types';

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
  const isBooksView = viewMode === 'books';
  const isProductionsView = viewMode === 'productions';

  const updateFilter = <K extends keyof SearchFilters>(key: K, value: SearchFilters[K]) => {
    setFilters((prev) => ({ ...prev, [key]: value }));
  };

  const updateNumericFilter = (key: NumericFilterKey, raw: string) => {
    const cleaned = parseFlexibleDigits(raw).replace(/[^\d]/g, '');
    updateFilter(key, cleaned);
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
            className="min-h-[36px] px-2 py-1 -me-2 rounded-lg text-xs text-danger hover:bg-danger-soft/50 hover:underline font-semibold cursor-pointer tabular-nums inline-flex items-center"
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
                  className={`min-h-[36px] px-1.5 py-1.5 rounded-lg text-xs font-semibold border transition-colors duration-150 cursor-pointer ${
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
        <FilterStageProductionInputs filters={filters} updateFilter={updateFilter} />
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

      {/* Source Type + Source Language + Relay Translation */}
      <FilterSourceLanguageSection
        filters={filters}
        setFilters={setFilters}
        updateFilter={updateFilter}
      />

      {/* Cast Size (Total + Gender Breakdown) */}
      {!isBooksView && (
        <FilterCastSizeSection
          filters={filters}
          setFilters={setFilters}
          isProductionsView={isProductionsView}
          updateNumericFilter={updateNumericFilter}
        />
      )}

      {/* Duration, Page Count & Cast Age Groups */}
      <FilterDurationAndPagesSection
        filters={filters}
        setFilters={setFilters}
        isBooksView={isBooksView}
        isProductionsView={isProductionsView}
        updateNumericFilter={updateNumericFilter}
      />

      {/* Written Year & Publication/Performance Year Ranges */}
      <FilterYearRangesSection
        filters={filters}
        setFilters={setFilters}
        isProductionsView={isProductionsView}
        updateFilter={updateFilter}
        updateNumericFilter={updateNumericFilter}
      />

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
            className="w-full min-h-[40px] px-3 py-2 border border-border-strong rounded-lg text-sm bg-surface text-ink focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/25"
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
      <fieldset className="space-y-0.5 pt-3 border-t border-border">
        <legend className="sr-only">فیلترهای تکمیلی</legend>
        {booleanToggles.map((toggle) => (
          <label key={toggle.key} className="flex items-center gap-2.5 min-h-[36px] py-1 cursor-pointer text-sm text-ink">
            <input
              type="checkbox"
              checked={filters[toggle.key]}
              onChange={(e) => updateFilter(toggle.key, e.target.checked)}
              className="w-4 h-4 rounded accent-accent cursor-pointer shrink-0"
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
