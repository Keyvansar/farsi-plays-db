import { useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { formatPersianNumber, parseFlexibleDigits } from '../../utils/bilingual';
import type { BatchSize } from './firstPrintWorkbenchData';

export interface FirstPrintBatchPagerProps {
  currentPage: number;
  totalItems: number;
  batchSize: BatchSize;
  onChangePage: (nextPage: number) => void;
  ariaLabel: string;
  compact?: boolean;
}

export default function FirstPrintBatchPager({
  currentPage,
  totalItems,
  batchSize,
  onChangePage,
  ariaLabel,
  compact = false,
}: FirstPrintBatchPagerProps) {
  const [jumpDraft, setJumpDraft] = useState<string | null>(null);
  const totalPages = Math.max(1, Math.ceil(totalItems / batchSize));
  const safePage = Math.min(Math.max(1, currentPage), totalPages);
  const startIndex = totalItems === 0 ? 0 : (safePage - 1) * batchSize + 1;
  const endIndex = Math.min(totalItems, safePage * batchSize);

  const commitJump = () => {
    if (jumpDraft === null) return;
    const raw = parseFlexibleDigits(jumpDraft).trim();
    setJumpDraft(null);
    if (!raw) return;
    const parsed = Number.parseInt(raw, 10);
    if (!Number.isFinite(parsed) || parsed < 1) return;
    onChangePage(Math.min(Math.max(1, parsed), totalPages));
  };

  if (totalPages <= 1) return null;

  return (
    <nav
      aria-label={ariaLabel}
      className={`flex flex-wrap items-center justify-between gap-2 text-xs tabular-nums ${
        compact ? 'pt-1' : 'rounded-xl border border-border bg-surface px-3.5 py-2.5'
      }`}
    >
      <span className="text-ink-muted">
        دستهٔ <strong className="text-ink">{formatPersianNumber(safePage)}</strong> از{' '}
        <strong className="text-ink">{formatPersianNumber(totalPages)}</strong>
        <span className="mx-1.5 text-border-strong" aria-hidden="true">·</span>
        {formatPersianNumber(startIndex)} تا {formatPersianNumber(endIndex)} از{' '}
        {formatPersianNumber(totalItems)}
      </span>

      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          disabled={safePage <= 1}
          onClick={() => onChangePage(safePage - 1)}
          className="min-h-[44px] sm:min-h-[36px] px-3 sm:px-2.5 rounded-lg border border-border-strong bg-surface dark:bg-elevated text-xs font-medium text-ink hover:bg-subtle inline-flex items-center gap-1 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
        >
          <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
          <span>قبلی</span>
        </button>

        {!compact && totalPages > 2 && (
          <label className="inline-flex items-center gap-1 text-xs text-ink-muted px-1">
            <span>برو به</span>
            <input
              type="text"
              inputMode="numeric"
              dir="ltr"
              aria-label={`شمارهٔ دسته در ${ariaLabel}`}
              value={jumpDraft ?? String(safePage)}
              onChange={(e) => setJumpDraft(e.target.value)}
              onBlur={commitJump}
              onKeyDown={(e) => {
                if (e.key === 'Enter') e.currentTarget.blur();
              }}
              className="w-12 min-h-[44px] sm:min-h-[34px] px-1.5 rounded-lg border border-border-strong bg-canvas dark:bg-canvas/70 text-ink text-center font-semibold tabular-nums focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/25"
            />
          </label>
        )}

        <button
          type="button"
          disabled={safePage >= totalPages}
          onClick={() => onChangePage(safePage + 1)}
          className="min-h-[44px] sm:min-h-[36px] px-3 sm:px-2.5 rounded-lg border border-border-strong bg-surface dark:bg-elevated text-xs font-medium text-ink hover:bg-subtle inline-flex items-center gap-1 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
        >
          <span>بعدی</span>
          <ChevronLeft className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      </div>
    </nav>
  );
}
