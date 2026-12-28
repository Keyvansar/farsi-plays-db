import type React from 'react';
import { ChevronDown, Search, SlidersHorizontal, X } from 'lucide-react';
import { formatPersianNumber } from '../../utils/bilingual';
import { encodePlaceholderTiers } from '../../utils/responsivePlaceholders';
import type { SearchFilters, SearchScope } from '../../types';
import type { CatalogViewMode } from '../../hooks/useSearch';
import FilterSidebar from './FilterSidebar';

interface SearchBarFormProps {
  isProductionsView: boolean;
  searchScope: SearchScope | string;
  onSearchScopeChange: (scope: SearchScope) => void;
  searchTerm: string;
  onSearchTermChange: (value: string) => void;
  searchInputRef: React.RefObject<HTMLInputElement | null>;
  onSubmit: () => void;
}

export function SearchBarForm({
  isProductionsView,
  searchScope,
  onSearchScopeChange,
  searchTerm,
  onSearchTermChange,
  searchInputRef,
  onSubmit,
}: SearchBarFormProps) {
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit();
      }}
      className="surface-card p-2 sm:p-4 rounded-xl flex flex-row items-center gap-1.5 sm:gap-3 mb-2 sm:mb-5"
    >
      {!isProductionsView && (
        <div className="w-[114px] sm:w-36 shrink-0">
          <label htmlFor="search-scope" className="sr-only">
            محدودهٔ جست‌وجو
          </label>
          <select
            id="search-scope"
            value={searchScope}
            onChange={(e) => onSearchScopeChange(e.target.value as SearchScope)}
            className="w-full min-h-[44px] ps-2.5 sm:ps-3 py-1.5 sm:py-2 border border-border-strong rounded-xl text-xs sm:text-sm bg-surface dark:bg-canvas/65 text-ink focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/25"
          >
            <option value="all">همه فیلدها</option>
            <option value="title">عنوان</option>
            <option value="author">نویسنده</option>
            <option value="translator">مترجم</option>
            <option value="publisher">ناشر</option>
            <option value="synopsis">خلاصه</option>
          </select>
        </div>
      )}
      <div className="flex-1 min-w-0 flex items-center gap-1 p-1 border border-border-strong rounded-xl bg-surface dark:bg-canvas/65 focus-within:border-accent focus-within:ring-2 focus-within:ring-accent/25 transition-colors duration-150">
        <label htmlFor="catalog-search-input" className="sr-only">
          جست‌وجو در نمایشنامه‌ها
        </label>
        <input
          ref={searchInputRef}
          id="catalog-search-input"
          type="text"
          dir="rtl"
          placeholder={
            isProductionsView
              ? 'جست‌وجوی عنوان، نویسنده، کارگردان، سالن، شهر یا جشنواره…'
              : searchScope === 'title'
                ? 'جست‌وجوی عنوان نمایشنامه…'
                : searchScope === 'author'
                  ? 'جست‌وجوی نام نویسنده…'
                  : searchScope === 'translator'
                    ? 'جست‌وجوی نام مترجم…'
                    : searchScope === 'publisher'
                      ? 'جست‌وجوی نام ناشر…'
                      : searchScope === 'synopsis'
                        ? 'جست‌وجو در خلاصهٔ داستان…'
                        : 'جست‌وجوی عنوان، نام اصلی، نویسنده، مترجم یا ناشر…'
          }
          data-placeholder-tiers={
            isProductionsView
              ? encodePlaceholderTiers([
                  'جست‌وجوی عنوان، نویسنده، کارگردان…',
                  'جست‌وجوی عنوان یا کارگردان…',
                  'جست‌وجو در اجراها…',
                ])
              : searchScope === 'all'
                ? encodePlaceholderTiers([
                    'جست‌وجوی عنوان، نویسنده، مترجم یا ناشر…',
                    'جست‌وجوی عنوان، نویسنده، مترجم…',
                    'جست‌وجوی عنوان یا نویسنده…',
                    'جست‌وجو در نمایشنامه‌ها…',
                  ])
                : undefined
          }
          value={searchTerm}
          onChange={(e) => onSearchTermChange(e.target.value)}
          className="flex-1 min-w-0 h-10 sm:h-9 ps-3 pe-1 bg-transparent text-sm text-ink text-start placeholder:text-ink-muted focus:outline-none focus-visible:outline-none"
        />
        {searchTerm && (
          <>
            <button
              type="button"
              onClick={() => onSearchTermChange('')}
              aria-label="پاک کردن عبارت جست‌وجو"
              title="پاک کردن"
              className="w-10 h-10 sm:w-9 sm:h-9 inline-flex items-center justify-center rounded-lg text-ink-muted hover:text-ink hover:bg-subtle transition-colors duration-150 shrink-0 cursor-pointer"
            >
              <X className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
            </button>
            <span className="h-4 w-px bg-border shrink-0" aria-hidden="true" />
          </>
        )}
        <button
          type="submit"
          aria-label="انجام جست‌وجو"
          title="جست‌وجو"
          className={`w-10 h-10 sm:w-9 sm:h-9 inline-flex items-center justify-center rounded-lg transition-colors duration-150 shrink-0 cursor-pointer ${
            searchTerm
              ? 'bg-accent hover:bg-accent-hover text-accent-fg'
              : 'text-ink-muted hover:text-accent hover:bg-accent-soft'
          }`}
        >
          <Search className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
        </button>
      </div>
    </form>
  );
}

interface MobileFiltersAccordionProps {
  open: boolean;
  onToggle: () => void;
  filters: SearchFilters;
  setFilters: React.Dispatch<React.SetStateAction<SearchFilters>>;
  onClearAll: () => void;
  activeCount: number;
  canModerate: boolean;
  viewMode: CatalogViewMode;
}

export function MobileFiltersAccordion({
  open,
  onToggle,
  filters,
  setFilters,
  onClearAll,
  activeCount,
  canModerate,
  viewMode,
}: MobileFiltersAccordionProps) {
  return (
    <div className="lg:hidden mb-2">
      <div className="surface-card rounded-xl overflow-hidden">
        <button
          type="button"
          aria-expanded={open}
          aria-controls="mobile-filters-panel"
          onClick={onToggle}
          className="w-full min-h-[44px] px-3 py-2 cursor-pointer font-semibold text-sm text-ink flex items-center justify-between hover:bg-subtle/60 transition-colors duration-150"
        >
          <span className="inline-flex items-center gap-2">
            <SlidersHorizontal className="w-4 h-4 text-accent" strokeWidth={1.75} aria-hidden="true" />
            <span>فیلترها</span>
            {activeCount > 0 && (
              <span className="px-1.5 py-0.5 rounded-md text-xs font-bold bg-accent-soft text-accent border border-accent/20 dark:border-accent/40 tabular-nums">
                {formatPersianNumber(activeCount)}
              </span>
            )}
          </span>
          <ChevronDown
            className={`w-4 h-4 text-ink-muted transition-transform duration-150 ${
              open ? 'rotate-180' : ''
            }`}
            strokeWidth={1.75}
            aria-hidden="true"
          />
        </button>
        <div
          id="mobile-filters-panel"
          data-open={open ? 'true' : 'false'}
          aria-hidden={!open}
          inert={!open}
          className="collapsible-panel"
        >
          <div className="collapsible-panel-inner">
            <div className="collapsible-panel-body p-4 border-t border-border">
              <FilterSidebar
                filters={filters}
                setFilters={setFilters}
                onClearAll={onClearAll}
                activeCount={activeCount}
                canModerate={canModerate}
                viewMode={viewMode}
                embedded
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
