import { Search, X } from 'lucide-react';
import SortControl from '../ui/SortControl';
import { PUBLICATION_STATUS_OPTIONS } from '../../constants/editionConstants';
import { formatPersianNumber } from '../../utils/bilingual';
import type { SortOption } from '../../types';
import type { ProfileRoleTab } from './usePersonProfileData';

export interface PersonWorksFilterBarProps {
  effectiveRoleTab: ProfileRoleTab;
  showEditionsSection: boolean;
  isLoading: boolean;
  filterText: string;
  onFilterTextChange: (value: string) => void;
  filterPublisher: string;
  onFilterPublisherChange: (value: string) => void;
  publisherOptions: string[];
  filterStatus: string;
  onFilterStatusChange: (value: string) => void;
  filterMonologue: boolean;
  onFilterMonologueChange: (value: boolean) => void;
  hasActiveFilters: boolean;
  onResetFilters: () => void;
  filteredEditionsCount: number;
  activeEditionsCount: number;
  filteredDirectedCount: number;
  totalDirectedCount: number;
  sortBy: SortOption;
  onSortChange: (value: SortOption) => void;
}

export default function PersonWorksFilterBar({
  effectiveRoleTab,
  showEditionsSection,
  isLoading,
  filterText,
  onFilterTextChange,
  filterPublisher,
  onFilterPublisherChange,
  publisherOptions,
  filterStatus,
  onFilterStatusChange,
  filterMonologue,
  onFilterMonologueChange,
  hasActiveFilters,
  onResetFilters,
  filteredEditionsCount,
  activeEditionsCount,
  filteredDirectedCount,
  totalDirectedCount,
  sortBy,
  onSortChange,
}: PersonWorksFilterBarProps) {
  return (
    <div className="surface-card rounded-xl p-4 space-y-3">
      <div className="flex flex-wrap items-center gap-2.5">
        <div className="relative min-w-0 w-full sm:flex-1 sm:min-w-[200px]">
          <Search
            className="w-4 h-4 text-ink-muted absolute top-1/2 -translate-y-1/2 start-3 pointer-events-none"
            strokeWidth={1.75}
            aria-hidden="true"
          />
          <input
            type="text"
            dir="rtl"
            value={filterText}
            onChange={(e) => onFilterTextChange(e.target.value)}
            placeholder={
              effectiveRoleTab === 'director'
                ? 'فیلتر در عنوان نمایشنامه، تالار، شهر یا جشنواره…'
                : 'فیلتر در عنوان، ناشر، نویسنده یا مترجم…'
            }
            aria-label="فیلتر متنی در آثار"
            className="w-full min-h-[44px] sm:min-h-[38px] ps-9 pe-11 sm:pe-10 py-1.5 border border-border rounded-lg bg-surface dark:bg-canvas/65 text-sm text-ink placeholder:text-ink-muted focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/25"
          />
          {filterText && (
            <button
              type="button"
              onClick={() => onFilterTextChange('')}
              aria-label="پاک کردن جست‌وجو"
              className="w-10 h-10 sm:w-9 sm:h-9 inline-flex items-center justify-center rounded-lg absolute top-1/2 -translate-y-1/2 end-0.5 text-ink-muted hover:text-ink hover:bg-subtle cursor-pointer transition-colors"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          )}
        </div>

        {showEditionsSection && publisherOptions.length > 1 && (
          <select
            value={filterPublisher}
            onChange={(e) => onFilterPublisherChange(e.target.value)}
            aria-label="فیلتر بر اساس ناشر"
            className="min-h-[44px] sm:min-h-[38px] px-2.5 py-1.5 border border-border rounded-lg text-xs font-medium bg-surface dark:bg-canvas/65 text-ink focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/25 cursor-pointer"
          >
            <option value="">همهٔ ناشران</option>
            {publisherOptions.map((pub) => (
              <option key={pub} value={pub}>
                {pub}
              </option>
            ))}
          </select>
        )}

        {showEditionsSection && (
          <>
            <select
              value={filterStatus}
              onChange={(e) => onFilterStatusChange(e.target.value)}
              aria-label="فیلتر بر اساس وضعیت انتشار"
              className="min-h-[44px] sm:min-h-[38px] px-2.5 py-1.5 border border-border rounded-lg text-xs font-medium bg-surface dark:bg-canvas/65 text-ink focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/25 cursor-pointer"
            >
              <option value="all">همهٔ وضعیت‌ها</option>
              {PUBLICATION_STATUS_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>

            <label className="inline-flex items-center gap-1.5 min-h-[44px] sm:min-h-[38px] px-3 py-1.5 border border-border rounded-lg bg-surface dark:bg-canvas/65 text-xs font-medium text-ink cursor-pointer select-none">
              <input
                type="checkbox"
                checked={filterMonologue}
                onChange={(e) => onFilterMonologueChange(e.target.checked)}
                className="rounded accent-accent"
              />
              <span>مونولوگ</span>
            </label>
          </>
        )}

        {hasActiveFilters && (
          <button
            type="button"
            onClick={onResetFilters}
            className="min-h-[44px] sm:min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-semibold text-danger border border-danger/25 dark:border-danger/45 bg-danger-soft/80 dark:bg-danger-soft/90 hover:opacity-90 transition-opacity cursor-pointer"
          >
            پاک کردن فیلترها
          </button>
        )}
      </div>

      <div className="flex items-center justify-between gap-3 flex-wrap pt-2 border-t border-border/60">
        <p role="status" aria-live="polite" className="text-xs text-ink-muted tabular-nums">
          {isLoading
            ? 'در حال بارگذاری آثار…'
            : effectiveRoleTab === 'director'
              ? `نمایش ${formatPersianNumber(filteredDirectedCount)} از ${formatPersianNumber(totalDirectedCount)} کارگردانی`
              : hasActiveFilters
                ? `نمایش ${formatPersianNumber(filteredEditionsCount)} از ${formatPersianNumber(activeEditionsCount)} اثر`
                : `نمایش ${formatPersianNumber(activeEditionsCount)} اثر`}
        </p>

        {showEditionsSection && <SortControl value={sortBy} onChange={onSortChange} />}
      </div>
    </div>
  );
}
