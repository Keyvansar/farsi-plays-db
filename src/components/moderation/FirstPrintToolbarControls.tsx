import type React from 'react';
import {
  CheckCheck,
  Columns2,
  List,
  RotateCcw,
  Search,
  Undo2,
  XCircle,
} from 'lucide-react';
import { formatPersianNumber } from '../../utils/bilingual';
import {
  BATCH_SIZE_OPTIONS,
  type BatchSize,
  type BucketTab,
  type ViewLayoutMode,
} from './firstPrintWorkbenchData';

export interface FirstPrintBucketCounts {
  all: number;
  accepted: number;
  rejected: number;
  pending: number;
  done: number;
}

export interface FirstPrintToolbarControlsProps {
  bucketCounts: FirstPrintBucketCounts;
  editionsUpdatedCount: number;
  layoutMode: ViewLayoutMode;
  bucketTab: BucketTab;
  onSelectBucket: (bucket: BucketTab) => void;
  onChangeLayoutMode: (mode: ViewLayoutMode) => void;
  searchQuery: string;
  onSearchQueryChange: (value: string) => void;
  statusFilter: string;
  onStatusFilterChange: (value: string) => void;
  exportPromptBanner: React.ReactNode;
  lastUndoMessage: string | null;
  undoCount: number;
  pinnedOutsideBucketCount: number;
  onClearPinned: () => void;
  onUndo: () => void;
  unifiedTotalPages: number;
  unifiedBatchCount: number;
  onBulkDecision: (decision: 'accepted' | 'rejected', scope: 'filtered' | 'batch') => void;
  batchSize: BatchSize;
  onChangeBatchSize: (size: BatchSize) => void;
  modifiedCount: number;
  hasCustomRules: boolean;
  onRestoreAll: () => void;
}

export default function FirstPrintToolbarControls({
  bucketCounts,
  editionsUpdatedCount,
  layoutMode,
  bucketTab,
  onSelectBucket,
  onChangeLayoutMode,
  searchQuery,
  onSearchQueryChange,
  statusFilter,
  onStatusFilterChange,
  exportPromptBanner,
  lastUndoMessage,
  undoCount,
  pinnedOutsideBucketCount,
  onClearPinned,
  onUndo,
  unifiedTotalPages,
  unifiedBatchCount,
  onBulkDecision,
  batchSize,
  onChangeBatchSize,
  modifiedCount,
  hasCustomRules,
  onRestoreAll,
}: FirstPrintToolbarControlsProps) {
  return (
    <>
      <section
        aria-label="فهرست‌های تصمیم‌گیری"
        className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3"
      >
        {(
          [
            {
              key: 'all' as BucketTab,
              title: 'همهٔ رکوردها',
              count: bucketCounts.all,
              note: 'نمای کامل برای بررسی پیوسته',
              accent: 'text-ink',
            },
            {
              key: 'accepted' as BucketTab,
              title: 'فهرست پذیرفتنی‌ها',
              count: bucketCounts.accepted,
              note: `${formatPersianNumber(editionsUpdatedCount)} مورد وارد SQL می‌شود`,
              accent: 'text-success',
            },
            {
              key: 'rejected' as BucketTab,
              title: 'فهرست نپذیرفتنی‌ها',
              count: bucketCounts.rejected,
              note: 'همیشه قابل بازبینی و بازگردانی',
              accent: 'text-danger',
            },
            {
              key: 'pending' as BucketTab,
              title: 'نیازمند تصمیم',
              count: bucketCounts.pending,
              note: 'موارد نامطمئن یا فقط تجدیدچاپ',
              accent: 'text-warning',
            },
            {
              key: 'done' as BucketTab,
              title: 'انجام‌شده',
              count: bucketCounts.done,
              note: 'خروجی SQL گرفته‌شده و قفل‌شده',
              accent: 'text-accent',
            },
          ] as const
        ).map((bucket) => {
          const isActive = layoutMode === 'unified' && bucketTab === bucket.key;
          return (
            <button
              key={bucket.key}
              type="button"
              aria-pressed={isActive}
              onClick={() => onSelectBucket(bucket.key)}
              className={`group text-start rounded-xl border p-4 transition-colors cursor-pointer ${
                isActive
                  ? 'bg-surface dark:bg-elevated border-border-strong dark:border-accent/55 ring-1 ring-ink/15 dark:ring-accent/25 shadow-[var(--shadow-card)]'
                  : 'bg-surface border-border surface-card-interactive'
              }`}
            >
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-xs font-semibold text-ink-muted">{bucket.title}</span>
                <span className={`text-xl font-bold tabular-nums ${bucket.accent}`}>
                  {formatPersianNumber(bucket.count)}
                </span>
              </div>
              <p className="text-xs text-ink-muted mt-1.5 leading-relaxed tabular-nums">
                {bucket.note}
              </p>
            </button>
          );
        })}
      </section>

      <section className="flex flex-col lg:flex-row lg:items-center gap-3 py-3 border-y border-border">
        <div className="relative flex-1 min-w-0">
          <Search
            className="w-4 h-4 text-ink-muted absolute top-1/2 -translate-y-1/2 start-3 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => onSearchQueryChange(e.target.value)}
            placeholder="جست‌وجو در عنوان، مجموعه، نویسنده، ناشر یا شابک…"
            className="w-full min-h-[44px] sm:min-h-[40px] ps-9 pe-3 rounded-lg border border-border-strong bg-surface dark:bg-canvas/65 text-sm text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/25"
          />
        </div>

        <select
          aria-label="فیلتر بر اساس وضعیت اسکریپت"
          value={statusFilter}
          onChange={(e) => onStatusFilterChange(e.target.value)}
          className="min-h-[44px] sm:min-h-[40px] px-3 rounded-lg border border-border-strong bg-surface dark:bg-canvas/65 text-xs text-ink focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/25"
        >
          <option value="all">همهٔ وضعیت‌ها</option>
          <option value="earlier_first_print">چاپ اول زودتر</option>
          <option value="fill_missing">تکمیل سال خالی</option>
          <option value="needs_review">نیازمند بررسی</option>
          <option value="reprint_only">فقط تجدیدچاپ</option>
          <option value="match">تطابق فعلی</option>
          <option value="not_found">پیدا نشد</option>
        </select>

        <div className="flex flex-wrap sm:inline-flex items-center p-1 rounded-lg bg-subtle dark:bg-canvas/75 gap-1 shrink-0 w-full sm:w-auto">
          <button
            type="button"
            aria-pressed={layoutMode === 'unified'}
            onClick={() => onChangeLayoutMode('unified')}
            className={`flex-1 sm:flex-initial min-h-[44px] sm:min-h-[36px] px-3 rounded-md text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
              layoutMode === 'unified'
                ? 'bg-surface dark:bg-elevated text-ink shadow-[var(--shadow-card)]'
                : 'text-ink-muted hover:text-ink'
            }`}
          >
            <List className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>نمای یکپارچه + کنترل SQL</span>
          </button>
          <button
            type="button"
            aria-pressed={layoutMode === 'split'}
            onClick={() => onChangeLayoutMode('split')}
            className={`flex-1 sm:flex-initial min-h-[44px] sm:min-h-[36px] px-3 rounded-md text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
              layoutMode === 'split'
                ? 'bg-surface dark:bg-elevated text-ink shadow-[var(--shadow-card)]'
                : 'text-ink-muted hover:text-ink'
            }`}
          >
            <Columns2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>دو ستون پذیرفتنی / نپذیرفتنی</span>
          </button>
        </div>
      </section>

      {exportPromptBanner}

      {lastUndoMessage && (
        <div
          role="status"
          aria-live="polite"
          className="editorial-drawer-enter px-4 py-2.5 rounded-lg bg-subtle dark:bg-canvas/60 border border-border flex flex-wrap items-center justify-between gap-2 text-xs"
        >
          <span className="text-ink">{lastUndoMessage}</span>
          <div className="flex items-center gap-3">
            {pinnedOutsideBucketCount > 0 && layoutMode === 'unified' && (
              <button
                type="button"
                onClick={onClearPinned}
                className="min-h-[44px] sm:min-h-[32px] text-ink-muted hover:text-ink font-medium cursor-pointer"
              >
                تازه‌سازی فهرست
              </button>
            )}
            <button
              type="button"
              onClick={onUndo}
              className="inline-flex items-center gap-1 min-h-[44px] sm:min-h-[32px] text-accent hover:text-accent-hover font-semibold cursor-pointer"
            >
              <Undo2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>
                واگرد{undoCount > 1 ? ` (${formatPersianNumber(undoCount)})` : ''}
              </span>
            </button>
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2.5 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onBulkDecision('accepted', 'filtered')}
            className="min-h-[44px] sm:min-h-[36px] px-3 rounded-lg border border-border-strong bg-surface dark:bg-elevated text-ink hover:border-success/50 hover:text-success inline-flex items-center gap-1.5 font-medium cursor-pointer transition-colors"
          >
            <CheckCheck className="w-3.5 h-3.5" aria-hidden="true" />
            <span>پذیرش فیلترشده‌ها</span>
          </button>
          <button
            type="button"
            onClick={() => onBulkDecision('rejected', 'filtered')}
            className="min-h-[44px] sm:min-h-[36px] px-3 rounded-lg border border-border-strong bg-surface dark:bg-elevated text-ink-muted hover:border-danger/40 hover:text-danger inline-flex items-center gap-1.5 font-medium cursor-pointer transition-colors"
          >
            <XCircle className="w-3.5 h-3.5" aria-hidden="true" />
            <span>رد فیلترشده‌ها</span>
          </button>

          {layoutMode === 'unified' && unifiedTotalPages > 1 && (
            <>
              <button
                type="button"
                onClick={() => onBulkDecision('accepted', 'batch')}
                className="min-h-[44px] sm:min-h-[36px] px-3 rounded-lg border border-success/30 dark:border-success/45 bg-surface dark:bg-elevated text-success hover:bg-subtle inline-flex items-center gap-1.5 font-medium cursor-pointer transition-colors tabular-nums"
              >
                <span>پذیرش این دسته ({formatPersianNumber(unifiedBatchCount)})</span>
              </button>
              <button
                type="button"
                onClick={() => onBulkDecision('rejected', 'batch')}
                className="min-h-[44px] sm:min-h-[36px] px-3 rounded-lg border border-danger/25 dark:border-danger/45 bg-surface dark:bg-elevated text-danger hover:bg-subtle inline-flex items-center gap-1.5 font-medium cursor-pointer transition-colors tabular-nums"
              >
                <span>رد این دسته ({formatPersianNumber(unifiedBatchCount)})</span>
              </button>
            </>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex items-center gap-2">
            <span className="text-xs font-medium text-ink-muted">اندازهٔ دسته:</span>
            <div
              role="group"
              aria-label="انتخاب اندازهٔ دسته برای بازبینی"
              className="inline-flex items-center p-0.5 rounded-lg bg-subtle dark:bg-canvas/75 gap-0.5 tabular-nums"
            >
              {BATCH_SIZE_OPTIONS.map((size) => {
                const active = batchSize === size;
                return (
                  <button
                    key={size}
                    type="button"
                    aria-pressed={active}
                    onClick={() => onChangeBatchSize(size)}
                    className={`min-h-[40px] sm:min-h-[32px] min-w-[36px] sm:min-w-[34px] px-2 rounded-md text-xs font-medium cursor-pointer transition-colors ${
                      active
                        ? 'bg-surface dark:bg-elevated text-ink shadow-[var(--shadow-card)] font-semibold'
                        : 'text-ink-muted hover:text-ink'
                    }`}
                  >
                    {formatPersianNumber(size)}
                  </button>
                );
              })}
            </div>
          </div>

          {(modifiedCount > 0 || hasCustomRules) && (
            <button
              type="button"
              onClick={onRestoreAll}
              className="min-h-[44px] sm:min-h-[36px] px-3 rounded-lg border border-border-strong bg-surface dark:bg-elevated text-ink-muted hover:text-ink hover:bg-subtle inline-flex items-center gap-1.5 font-medium cursor-pointer transition-colors tabular-nums"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>
                بازگردانی همه{modifiedCount > 0 ? ` (${formatPersianNumber(modifiedCount)} تغییر)` : ''}
              </span>
            </button>
          )}
        </div>
      </div>
    </>
  );
}
