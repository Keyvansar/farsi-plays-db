import React, { useRef } from 'react';
import { Link } from 'react-router-dom';
import { BarChart3, FolderPlus, Handshake, Library, Search, Tag } from 'lucide-react';
import { formatPersianNumber, mirrorHorizontalInRTL } from '../../utils/bilingual';
import type { LibraryViewTab } from './PersonalLibrarySection';

const VIEW_TAB_ORDER: LibraryViewTab[] = ['list', 'lending', 'stats'];

export interface LibraryHeaderAndTabsProps {
  compactHeader: boolean;
  activeView: LibraryViewTab;
  onSelectView: (view: LibraryViewTab) => void;
  showTabs: boolean;
  isLoading: boolean;
  totalLibraryItems: number;
  checkedOutPlaysCount: number;
  readPlaysCount: number;
  onToggleNewListForm: () => void;
  onToggleNewTagForm: () => void;
}

export default function LibraryHeaderAndTabs({
  compactHeader,
  activeView,
  onSelectView,
  showTabs,
  isLoading,
  totalLibraryItems,
  checkedOutPlaysCount,
  readPlaysCount,
  onToggleNewListForm,
  onToggleNewTagForm,
}: LibraryHeaderAndTabsProps) {
  const viewTabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const handleViewTabKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>, idx: number) => {
    const dir = mirrorHorizontalInRTL(e.key, e.currentTarget);
    if (!dir) return;
    e.preventDefault();
    const total = VIEW_TAB_ORDER.length;
    const nextIdx = dir === 'next' ? (idx + 1) % total : (idx - 1 + total) % total;
    onSelectView(VIEW_TAB_ORDER[nextIdx]);
    viewTabRefs.current[nextIdx]?.focus();
  };

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <div>
          {compactHeader ? (
            <h2 id="personal-library-heading" className="text-lg font-bold text-ink">
              کتابخانهٔ شخصی من
            </h2>
          ) : (
            <h1 id="personal-library-heading" className="text-2xl font-bold text-ink">
              کتابخانهٔ شخصی من
            </h1>
          )}
          <p className="text-xs text-ink-muted mt-0.5">
            مدیریت نمایشنامه‌ها و کتاب‌های شخصی با دسته‌بندی‌ها، برچسب‌های خصوصی، تاریخ مطالعهٔ شمسی و گزارش‌های تحلیلی.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {activeView === 'list' && (
            <>
              <button
                type="button"
                onClick={onToggleNewListForm}
                className="min-h-[44px] sm:min-h-[38px] px-3.5 py-1.5 rounded-xl border border-border-strong bg-surface dark:bg-elevated hover:bg-subtle text-xs font-semibold text-ink inline-flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <FolderPlus className="w-3.5 h-3.5 text-accent" strokeWidth={1.75} aria-hidden="true" />
                <span>دسته‌بندی جدید</span>
              </button>
              <button
                type="button"
                onClick={onToggleNewTagForm}
                className="min-h-[44px] sm:min-h-[38px] px-3.5 py-1.5 rounded-xl border border-border-strong bg-surface dark:bg-elevated hover:bg-subtle text-xs font-semibold text-ink inline-flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <Tag className="w-3.5 h-3.5 text-accent" strokeWidth={1.75} aria-hidden="true" />
                <span>برچسب جدید</span>
              </button>
            </>
          )}
          <Link
            to="/"
            className="min-h-[44px] sm:min-h-[38px] px-3.5 py-1.5 rounded-xl bg-accent text-accent-fg hover:bg-accent-hover text-xs font-bold inline-flex items-center gap-1.5 transition-colors"
          >
            <Search className="w-3.5 h-3.5" strokeWidth={2} aria-hidden="true" />
            <span>افزودن از کاتالوگ</span>
          </Link>
        </div>
      </div>

      {showTabs && (
        <div
          role="tablist"
          aria-label="بخش‌های کتابخانهٔ شخصی"
          className="w-full sm:w-auto grid grid-cols-3 sm:inline-flex items-center rounded-xl bg-subtle dark:bg-canvas/75 border border-border p-1 gap-1 print:hidden"
        >
          <button
            ref={(el) => {
              viewTabRefs.current[0] = el;
            }}
            type="button"
            role="tab"
            aria-selected={activeView === 'list'}
            aria-label={
              !isLoading
                ? `فهرست کتابخانه (${formatPersianNumber(totalLibraryItems)})`
                : 'فهرست کتابخانه'
            }
            tabIndex={activeView === 'list' ? 0 : -1}
            onClick={() => onSelectView('list')}
            onKeyDown={(e) => handleViewTabKeyDown(e, 0)}
            className={`min-h-[44px] sm:min-h-[38px] px-2 sm:px-4 py-1.5 rounded-lg text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1 sm:gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 tabular-nums ${
              activeView === 'list'
                ? 'bg-surface dark:bg-elevated text-ink shadow-xs'
                : 'text-ink-muted hover:text-ink'
            }`}
          >
            <Library className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-accent shrink-0" strokeWidth={1.75} aria-hidden="true" />
            <span className="sm:hidden" aria-hidden="true">فهرست</span>
            <span className="hidden sm:inline" aria-hidden="true">فهرست کتابخانه</span>
            {!isLoading && (
              <span
                className={`text-xs font-medium ${activeView === 'list' ? 'text-ink-muted' : 'text-ink-muted'}`}
                aria-hidden="true"
              >
                ({formatPersianNumber(totalLibraryItems)})
              </span>
            )}
          </button>

          <button
            ref={(el) => {
              viewTabRefs.current[1] = el;
            }}
            type="button"
            role="tab"
            aria-selected={activeView === 'lending'}
            aria-label={
              !isLoading && checkedOutPlaysCount > 0
                ? `امانت‌ها (${formatPersianNumber(checkedOutPlaysCount)})`
                : 'امانت‌ها'
            }
            tabIndex={activeView === 'lending' ? 0 : -1}
            onClick={() => onSelectView('lending')}
            onKeyDown={(e) => handleViewTabKeyDown(e, 1)}
            className={`min-h-[44px] sm:min-h-[38px] px-2 sm:px-4 py-1.5 rounded-lg text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1 sm:gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 tabular-nums ${
              activeView === 'lending'
                ? 'bg-surface dark:bg-elevated text-ink shadow-xs'
                : 'text-ink-muted hover:text-ink'
            }`}
          >
            <Handshake
              className={`w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0 ${
                checkedOutPlaysCount > 0 ? 'text-warning' : 'text-accent'
              }`}
              strokeWidth={1.75}
              aria-hidden="true"
            />
            <span aria-hidden="true">امانت‌ها</span>
            {!isLoading && checkedOutPlaysCount > 0 && (
              <span className="text-xs font-bold text-warning" aria-hidden="true">
                ({formatPersianNumber(checkedOutPlaysCount)})
              </span>
            )}
          </button>

          <button
            ref={(el) => {
              viewTabRefs.current[2] = el;
            }}
            type="button"
            role="tab"
            aria-selected={activeView === 'stats'}
            aria-label={
              !isLoading && readPlaysCount > 0
                ? `آمار و گزارش‌ها (${formatPersianNumber(readPlaysCount)})`
                : 'آمار و گزارش‌ها'
            }
            tabIndex={activeView === 'stats' ? 0 : -1}
            onClick={() => onSelectView('stats')}
            onKeyDown={(e) => handleViewTabKeyDown(e, 2)}
            className={`min-h-[44px] sm:min-h-[38px] px-2 sm:px-4 py-1.5 rounded-lg text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1 sm:gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 tabular-nums ${
              activeView === 'stats'
                ? 'bg-surface dark:bg-elevated text-ink shadow-xs'
                : 'text-ink-muted hover:text-ink'
            }`}
          >
            <BarChart3 className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-accent shrink-0" strokeWidth={1.75} aria-hidden="true" />
            <span className="sm:hidden" aria-hidden="true">آمار</span>
            <span className="hidden sm:inline" aria-hidden="true">آمار و گزارش‌ها</span>
            {!isLoading && readPlaysCount > 0 && (
              <span className="text-xs font-medium text-ink-muted" aria-hidden="true">
                ({formatPersianNumber(readPlaysCount)})
              </span>
            )}
          </button>
        </div>
      )}
    </>
  );
}
