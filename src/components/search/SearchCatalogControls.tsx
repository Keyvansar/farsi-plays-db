import type React from 'react';
import { BookmarkPlus, BookOpen, Layers, Library, Theater } from 'lucide-react';
import { PAGE_SIZE_OPTIONS, type CatalogViewMode, type SortOption } from '../../hooks/useSearch';
import { formatPersianNumber, mirrorHorizontalInRTL } from '../../utils/bilingual';
import type { SearchFilters, SearchScope } from '../../types';
import SortControl from '../ui/SortControl';
import ExportMenu from './ExportMenu';
import Pagination from './Pagination';
import PlayCategoryShelf from './PlayCategoryShelf';

const VIEW_MODES = [
  { id: 'editions' as const, label: 'نمایشنامه‌ها', Icon: BookOpen },
  { id: 'books' as const, label: 'کتاب‌ها', Icon: Library },
  { id: 'productions' as const, label: 'اجراها', Icon: Theater },
];

interface SearchCatalogControlsProps {
  viewMode: CatalogViewMode;
  onChangeViewMode: (mode: CatalogViewMode) => void;
  viewTabRefs: React.MutableRefObject<Array<HTMLButtonElement | null>>;
  groupByWork: boolean;
  onToggleGroupByWork: () => void;
  sortBy: SortOption;
  onChangeSort: (nextSort: SortOption) => void;
  searchTerm: string;
  searchScope: SearchScope | string;
  filters: SearchFilters;
  onChangeStatus: (nextStatus: string) => void;
  activeTotalCount: number;
  activeLoading: boolean;
  hasActiveSearchOrFilter: boolean;
  canSaveSearch: boolean;
  onRequestSaveSearch: () => void;
}

export function SearchCatalogControls({
  viewMode,
  onChangeViewMode,
  viewTabRefs,
  groupByWork,
  onToggleGroupByWork,
  sortBy,
  onChangeSort,
  searchTerm,
  searchScope,
  filters,
  onChangeStatus,
  activeTotalCount,
  activeLoading,
  hasActiveSearchOrFilter,
  canSaveSearch,
  onRequestSaveSearch,
}: SearchCatalogControlsProps) {
  const isBooksView = viewMode === 'books';
  const isProductionsView = viewMode === 'productions';

  const countLabel = activeLoading
    ? hasActiveSearchOrFilter
      ? 'در حال جست‌وجو…'
      : 'در حال بارگذاری…'
    : isBooksView
      ? hasActiveSearchOrFilter
        ? `${formatPersianNumber(activeTotalCount)} کتاب یافت شد`
        : `${formatPersianNumber(activeTotalCount)} کتاب`
      : isProductionsView
        ? hasActiveSearchOrFilter
          ? `${formatPersianNumber(activeTotalCount)} اثر اجراشدهٔ چاپ‌نشده یافت شد`
          : `${formatPersianNumber(activeTotalCount)} اثر اجراشدهٔ چاپ‌نشده`
        : groupByWork
          ? hasActiveSearchOrFilter
            ? `${formatPersianNumber(activeTotalCount)} اثر مستقل یافت شد`
            : `${formatPersianNumber(activeTotalCount)} اثر مستقل`
          : hasActiveSearchOrFilter
            ? `${formatPersianNumber(activeTotalCount)} نسخه یافت شد`
            : `${formatPersianNumber(activeTotalCount)} نسخه`;

  const handleViewTabKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>, idx: number) => {
    const action = mirrorHorizontalInRTL(e.key, e.currentTarget);
    if (!action) return;
    e.preventDefault();
    const nextIdx =
      action === 'next'
        ? (idx + 1) % VIEW_MODES.length
        : (idx - 1 + VIEW_MODES.length) % VIEW_MODES.length;
    onChangeViewMode(VIEW_MODES[nextIdx].id);
    viewTabRefs.current[nextIdx]?.focus();
  };

  return (
    <>
      {/* Row 1: View Mode Tabs + Play Categories Shelf (start) and Result Count & Actions (end) */}
      <div className="pb-2 sm:pb-3 border-b border-border flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2 sm:gap-3">
        <div className="w-full sm:w-auto flex flex-col min-w-0">
          <div
            role="tablist"
            aria-label="نحوهٔ نمایش نتایج"
            className="w-full sm:w-auto sm:self-start grid grid-cols-3 sm:inline-flex bg-surface dark:bg-canvas/75 border border-border p-0.5 sm:p-1 rounded-xl gap-1"
          >
            {VIEW_MODES.map(({ id, label, Icon }, idx) => {
              const active = viewMode === id;
              return (
                <button
                  key={id}
                  id={`catalog-tab-${id}`}
                  ref={(el) => {
                    viewTabRefs.current[idx] = el;
                  }}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  aria-controls="catalog-results-panel"
                  tabIndex={active ? 0 : -1}
                  onClick={() => onChangeViewMode(id)}
                  onKeyDown={(e) => handleViewTabKeyDown(e, idx)}
                  className={`inline-flex items-center justify-center gap-1.5 min-h-[44px] sm:min-h-[36px] px-2 sm:px-3 py-1 rounded-lg text-xs font-semibold transition-colors duration-150 cursor-pointer ${
                    active
                      ? 'bg-accent text-accent-fg'
                      : 'text-ink-muted hover:text-ink hover:bg-subtle dark:hover:bg-elevated'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                  <span>{label}</span>
                </button>
              );
            })}
          </div>

          {viewMode === 'editions' && (
            <PlayCategoryShelf status={filters.status} onChangeStatus={onChangeStatus} />
          )}
        </div>

        <div className="flex items-center gap-2.5 flex-wrap sm:pt-1.5 shrink-0">
          <p
            className="text-xs sm:text-sm font-medium text-ink-muted whitespace-nowrap"
            role="status"
            aria-live="polite"
          >
            {countLabel}
          </p>
          {hasActiveSearchOrFilter && (
            <>
              <ExportMenu
                viewMode={viewMode}
                groupByWork={groupByWork}
                searchTerm={searchTerm}
                searchScope={searchScope}
                filters={filters}
                sortBy={sortBy}
                totalCount={activeTotalCount}
                disabled={activeLoading}
              />
              {canSaveSearch && (
                <button
                  type="button"
                  onClick={onRequestSaveSearch}
                  className="inline-flex items-center gap-1.5 min-h-[44px] sm:min-h-[36px] px-3 py-1 rounded-lg border border-border bg-surface hover:border-accent hover:text-accent text-xs font-semibold text-ink transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <BookmarkPlus className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                  <span>ذخیرهٔ جست‌وجو</span>
                </button>
              )}
            </>
          )}
        </div>
      </div>

      {/* Row 2: Grouping Toggle (start) + Sort Control (end) */}
      <div className="pt-2 sm:pt-3 mb-2.5 sm:mb-4 flex items-center justify-between gap-2 sm:gap-3 flex-wrap">
        {viewMode === 'editions' ? (
          <button
            type="button"
            role="switch"
            aria-checked={groupByWork}
            aria-label="تجمیع همهٔ نسخه‌ها"
            onClick={onToggleGroupByWork}
            title={
              groupByWork
                ? 'در حالت روشن، ترجمه‌ها و چاپ‌های هر نمایشنامه در یک کارت ادغام می‌شوند؛ برای دیدن جداگانهٔ همهٔ نسخه‌ها خاموش کنید'
                : 'همهٔ ترجمه‌ها و چاپ‌ها جداگانه نمایش داده می‌شوند؛ برای تجمیع نسخه‌های هر نمایشنامه روشن کنید'
            }
            className={`inline-flex items-center gap-1.5 sm:gap-2 min-h-[44px] sm:min-h-[36px] ps-2.5 sm:ps-3 pe-2 sm:pe-2.5 py-1 rounded-lg border text-xs font-semibold transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer ${
              groupByWork
                ? 'bg-accent-soft border-accent/35 dark:border-accent/45 text-accent'
                : 'bg-surface border-border text-ink-muted hover:text-ink hover:border-border-strong'
            }`}
          >
            <Layers className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
            <span className="sm:hidden" aria-hidden="true">
              تجمیع نسخه‌ها
            </span>
            <span className="hidden sm:inline" aria-hidden="true">
              تجمیع همهٔ نسخه‌ها
            </span>
            <span
              dir="ltr"
              aria-hidden="true"
              className={`relative inline-flex h-4 w-7 shrink-0 items-center rounded-full transition-colors duration-150 ${
                groupByWork ? 'bg-accent' : 'bg-border-strong'
              }`}
            >
              <span
                className={`inline-block h-3 w-3 rounded-full bg-surface shadow-xs transition-transform duration-150 ${
                  groupByWork ? 'translate-x-3.5' : 'translate-x-0.5'
                }`}
              />
            </span>
          </button>
        ) : (
          <span aria-hidden="true" />
        )}

        <SortControl
          id="sort-by-select"
          value={sortBy}
          viewMode={viewMode}
          onChange={onChangeSort}
        />
      </div>
    </>
  );
}

interface SearchResultsFooterProps {
  page: number;
  pageSize: number;
  totalPages: number;
  totalCount: number;
  loading: boolean;
  onPageChange: (nextPage: number) => void;
  onPageSizeChange: (nextSize: number) => void;
  onPrefetchPage?: (nextPage: number) => void;
}

export function SearchResultsFooter({
  page,
  pageSize,
  totalPages,
  totalCount,
  loading,
  onPageChange,
  onPageSizeChange,
  onPrefetchPage,
}: SearchResultsFooterProps) {
  if (loading || totalCount <= 0 || (totalPages <= 1 && totalCount <= PAGE_SIZE_OPTIONS[0])) {
    return null;
  }

  return (
    <div className="mt-6 pt-4 border-t border-border/70 flex flex-col sm:flex-row items-center justify-between gap-3">
      <div className="inline-flex items-center gap-2 text-xs text-ink-muted">
        <label htmlFor="page-size-select" className="whitespace-nowrap">
          نمایش در صفحه:
        </label>
        <select
          id="page-size-select"
          value={pageSize}
          onChange={(e) => onPageSizeChange(Number(e.target.value))}
          className="min-h-[44px] sm:min-h-[36px] px-2.5 py-1 border border-border rounded-lg text-xs font-semibold bg-surface text-ink focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/25 cursor-pointer"
        >
          {PAGE_SIZE_OPTIONS.map((opt) => (
            <option key={opt} value={opt}>
              {formatPersianNumber(opt)}
            </option>
          ))}
        </select>
      </div>

      {totalPages > 1 && (
        <Pagination
          page={page}
          totalPages={totalPages}
          onPageChange={onPageChange}
          onPrefetchPage={onPrefetchPage}
          className="pt-0"
        />
      )}
    </div>
  );
}
