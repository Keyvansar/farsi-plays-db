import React, { useRef } from 'react';
import { CalendarClock, ListFilter, Search } from 'lucide-react';
import { formatPersianNumber, mirrorHorizontalInRTL } from '../../utils/bilingual';
import type { ReadingStatus } from '../../types';

export type ShelfFilter = 'all' | 'owned' | ReadingStatus;
export type ItemTypeFilter = 'all' | 'plays' | 'books';
export type LibrarySortMode = 'updated' | 'read_date' | 'title';

const SHELF_TABS: Array<{ id: ShelfFilter; label: string }> = [
  { id: 'all', label: 'همه' },
  { id: 'owned', label: 'دارم' },
  { id: 'reading', label: 'در حال خواندن' },
  { id: 'want_to_read', label: 'می‌خواهم بخوانم' },
  { id: 'read', label: 'خوانده‌ام' },
  { id: 'dropped', label: 'رهاشده' },
];

export interface LibraryShelfToolbarProps {
  isLoading: boolean;
  shelf: ShelfFilter;
  onSelectShelf: (shelf: ShelfFilter) => void;
  counts: Record<ShelfFilter, number>;
  itemType: ItemTypeFilter;
  onSelectItemType: (itemType: ItemTypeFilter) => void;
  totalLibraryItems: number;
  playsCount: number;
  booksCount: number;
  searchTerm: string;
  onSearchTermChange: (value: string) => void;
  sortMode: LibrarySortMode;
  onSortModeChange: (mode: LibrarySortMode) => void;
  autoFillDates: boolean;
  savingAutoFill: boolean;
  onToggleAutoFillDates: () => void;
}

export default function LibraryShelfToolbar({
  isLoading,
  shelf,
  onSelectShelf,
  counts,
  itemType,
  onSelectItemType,
  totalLibraryItems,
  playsCount,
  booksCount,
  searchTerm,
  onSearchTermChange,
  sortMode,
  onSortModeChange,
  autoFillDates,
  savingAutoFill,
  onToggleAutoFillDates,
}: LibraryShelfToolbarProps) {
  const shelfRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const handleShelfKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>, idx: number) => {
    const dir = mirrorHorizontalInRTL(e.key, e.currentTarget);
    if (!dir) return;
    e.preventDefault();
    const nextIdx =
      dir === 'next'
        ? (idx + 1) % SHELF_TABS.length
        : (idx - 1 + SHELF_TABS.length) % SHELF_TABS.length;
    onSelectShelf(SHELF_TABS[nextIdx].id);
    shelfRefs.current[nextIdx]?.focus();
  };

  return (
    <>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-2 border-b border-border">
        <div
          role="tablist"
          aria-label="قفسه‌های کتابخانه"
          className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0"
        >
          {SHELF_TABS.map((tab, idx) => {
            const active = shelf === tab.id;
            return (
              <button
                key={tab.id}
                ref={(el) => {
                  shelfRefs.current[idx] = el;
                }}
                type="button"
                role="tab"
                aria-selected={active}
                tabIndex={active ? 0 : -1}
                onClick={() => onSelectShelf(tab.id)}
                onKeyDown={(e) => handleShelfKeyDown(e, idx)}
                className={`min-h-[44px] sm:min-h-[40px] px-3 py-1.5 rounded-lg text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 transition-colors cursor-pointer tabular-nums ${
                  active
                    ? 'bg-accent-soft text-accent'
                    : 'text-ink-muted hover:text-ink hover:bg-subtle'
                }`}
              >
                <span>{tab.label}</span>
                {!isLoading && (
                  <span className={`text-xs font-semibold ${active ? 'text-accent' : 'text-ink-muted'}`}>
                    ({formatPersianNumber(counts[tab.id])})
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <div
          role="group"
          aria-label="فیلتر نوع اثر در کتابخانه"
          className="inline-flex items-center rounded-lg bg-subtle dark:bg-canvas/75 border border-border p-0.5 gap-0.5 self-start sm:self-auto shrink-0 max-w-full overflow-x-auto"
        >
          {(
            [
              { id: 'all', label: 'همه', count: totalLibraryItems },
              { id: 'plays', label: 'نمایشنامه‌ها', count: playsCount },
              { id: 'books', label: 'کتاب‌ها', count: booksCount },
            ] as const
          ).map((opt) => {
            const active = itemType === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                aria-pressed={active}
                onClick={() => onSelectItemType(opt.id)}
                className={`min-h-[44px] sm:min-h-[38px] px-2.5 py-1.5 rounded-md text-xs font-semibold whitespace-nowrap tabular-nums transition-colors cursor-pointer ${
                  active
                    ? 'bg-surface dark:bg-elevated text-ink shadow-xs'
                    : 'text-ink-muted hover:text-ink'
                }`}
              >
                {opt.label}
                {!isLoading && (
                  <span className={`ms-1 font-medium ${active ? 'text-ink-muted' : 'text-ink-muted'}`}>
                    ({formatPersianNumber(opt.count)})
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search
            className="w-4 h-4 text-ink-muted absolute top-1/2 -translate-y-1/2 start-3 pointer-events-none"
            strokeWidth={1.75}
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchTerm}
            onChange={(e) => onSearchTermChange(e.target.value)}
            placeholder="جست‌وجو در عنوان، نویسنده، برچسب، دسته‌بندی یا یادداشت..."
            className="w-full min-h-[44px] sm:min-h-[40px] ps-9 pe-3 py-2 text-xs sm:text-sm border border-border-strong rounded-xl bg-surface dark:bg-canvas/65 text-ink placeholder:text-ink-muted focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/25"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center gap-1.5">
            <ListFilter className="w-3.5 h-3.5 text-ink-muted shrink-0" strokeWidth={1.75} aria-hidden="true" />
            <select
              aria-label="مرتب‌سازی کتابخانه"
              value={sortMode}
              onChange={(e) => onSortModeChange(e.target.value as LibrarySortMode)}
              className="min-h-[44px] sm:min-h-[38px] px-2.5 py-1 text-xs font-medium border border-border-strong rounded-lg bg-surface dark:bg-canvas/65 text-ink focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/25"
            >
              <option value="updated">آخرین تغییر</option>
              <option value="read_date">جدیدترین تاریخ مطالعه</option>
              <option value="title">عنوان (الفبایی)</option>
            </select>
          </div>

          <label className="inline-flex items-center gap-1.5 min-h-[44px] sm:min-h-[38px] px-2.5 py-1 rounded-lg border border-border bg-subtle/40 dark:bg-canvas/55 text-xs text-ink-muted cursor-pointer">
            <input
              type="checkbox"
              checked={autoFillDates}
              disabled={savingAutoFill}
              onChange={onToggleAutoFillDates}
              className="w-4 h-4 sm:w-3.5 sm:h-3.5 rounded accent-accent"
            />
            <CalendarClock className="w-3.5 h-3.5 text-accent shrink-0" strokeWidth={1.75} aria-hidden="true" />
            <span className="whitespace-nowrap">ثبت خودکار تاریخ مطالعه</span>
          </label>
        </div>
      </div>
    </>
  );
}
