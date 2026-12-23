import React from 'react';
import { Check } from 'lucide-react';
import { formatPersianNumber } from '../../utils/bilingual';
import type { MergeFieldChoice } from './adminActions';
import { formatFieldDisplay, type MergeComparisonRow } from './adminMergeConfig';

interface MergeFieldCompareSectionProps {
  isLoading: boolean;
  isError: boolean;
  hasData: boolean;
  comparisonRows: MergeComparisonRow[];
  visibleComparisonRows: MergeComparisonRow[];
  diffCount: number;
  onlyDiffs: boolean;
  onToggleOnlyDiffs: () => void;
  onSetAllFields: (side: MergeFieldChoice) => void;
  onSelectFieldChoice: (key: string, side: MergeFieldChoice) => void;
}

export default function MergeFieldCompareSection({
  isLoading,
  isError,
  hasData,
  comparisonRows,
  visibleComparisonRows,
  diffCount,
  onlyDiffs,
  onToggleOnlyDiffs,
  onSetAllFields,
  onSelectFieldChoice,
}: MergeFieldCompareSectionProps) {
  return (
    <section
      aria-labelledby="merge-field-compare-heading"
      className="border border-border rounded-xl bg-surface overflow-hidden"
    >
      <div className="px-4 py-3 border-b border-border bg-subtle/40 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
          <h3 id="merge-field-compare-heading" className="text-sm font-bold text-ink">
            انتخاب مقدار صحیح برای هر فیلد
          </h3>
          {hasData && (
            <span className="text-xs text-ink-muted tabular-nums">
              {formatPersianNumber(diffCount)} فیلد دارای اختلاف
            </span>
          )}
        </div>

        {comparisonRows.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <button
              type="button"
              onClick={() => onSetAllFields('target')}
              className="min-h-[40px] px-3 py-2 rounded-md border border-border bg-surface text-ink-muted hover:text-ink hover:border-border-strong cursor-pointer"
            >
              همه از مقصد
            </button>
            <button
              type="button"
              onClick={() => onSetAllFields('source')}
              className="min-h-[40px] px-3 py-2 rounded-md border border-border bg-surface text-ink-muted hover:text-ink hover:border-border-strong cursor-pointer"
            >
              همه از مبدأ
            </button>
            {diffCount > 0 && (
              <button
                type="button"
                aria-pressed={onlyDiffs}
                onClick={onToggleOnlyDiffs}
                className={`min-h-[40px] px-3 py-2 rounded-md border cursor-pointer ${
                  onlyDiffs
                    ? 'border-accent bg-accent-soft text-accent font-semibold'
                    : 'border-border bg-surface text-ink-muted hover:text-ink'
                }`}
              >
                فقط موارد دارای اختلاف
              </button>
            )}
          </div>
        )}
      </div>

      {isLoading ? (
        <div className="p-4 space-y-2.5" role="status" aria-live="polite">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-10 rounded-lg bg-subtle animate-pulse" />
          ))}
          <span className="sr-only">در حال دریافت مقایسهٔ فیلدها…</span>
        </div>
      ) : isError ? (
        <p className="p-4 text-xs text-warning text-center">
          جزئیات فیلدهای دو رکورد دریافت نشد. می‌توانید پس از اجرای مهاجرت جدید، مقدار هر فیلد را جداگانه انتخاب کنید.
        </p>
      ) : visibleComparisonRows.length === 0 ? (
        <p className="p-4 text-xs text-ink-muted text-center">
          {onlyDiffs
            ? 'اختلافی بین فیلدهای دو رکورد وجود ندارد.'
            : 'اطلاعات قابل مقایسه‌ای در این دو رکورد ثبت نشده است.'}
        </p>
      ) : (
        <div className="divide-y divide-border">
          <div className="hidden md:grid md:grid-cols-[148px_minmax(0,1fr)_minmax(0,1fr)] gap-3 px-4 py-2 text-[11px] font-semibold text-ink-muted bg-subtle/20">
            <span>فیلد</span>
            <span className="text-danger">مبدأ (تکراری)</span>
            <span className="text-success">مقصد (اصلی)</span>
          </div>
          {visibleComparisonRows.map((row) => (
            <div
              key={row.key}
              role="radiogroup"
              aria-label={`انتخاب مقدار برای ${row.label}`}
              className={`px-4 py-3 grid grid-cols-1 md:grid-cols-[148px_minmax(0,1fr)_minmax(0,1fr)] gap-2 md:gap-3 items-stretch ${
                row.isDifferent ? 'bg-warning-soft/15' : ''
              }`}
            >
              <div className="flex md:flex-col md:justify-center gap-1.5 min-w-0">
                <span className="text-xs font-semibold text-ink">{row.label}</span>
                {row.isDifferent && (
                  <span className="text-[11px] text-warning font-medium">دارای اختلاف</span>
                )}
              </div>

              <button
                type="button"
                role="radio"
                aria-checked={row.choice === 'source'}
                onClick={() => onSelectFieldChoice(row.key, 'source')}
                className={`w-full min-w-0 min-h-[42px] text-start px-3 py-2.5 rounded-lg border text-xs transition-colors flex items-start justify-between gap-2 cursor-pointer ${
                  row.choice === 'source'
                    ? 'border-accent bg-accent-soft/25 text-ink font-semibold'
                    : 'border-border bg-canvas text-ink-muted hover:border-border-strong'
                }`}
              >
                <span className="min-w-0 break-words [overflow-wrap:anywhere] leading-relaxed tabular-nums">
                  <span className="md:hidden text-danger font-semibold me-1">مبدأ:</span>
                  <bdi className="[overflow-wrap:anywhere]">{formatFieldDisplay(row.sourceValue)}</bdi>
                </span>
                {row.choice === 'source' && (
                  <Check className="w-3.5 h-3.5 text-accent shrink-0 mt-0.5" strokeWidth={2.5} aria-hidden="true" />
                )}
              </button>

              <button
                type="button"
                role="radio"
                aria-checked={row.choice === 'target'}
                onClick={() => onSelectFieldChoice(row.key, 'target')}
                className={`w-full min-w-0 min-h-[42px] text-start px-3 py-2.5 rounded-lg border text-xs transition-colors flex items-start justify-between gap-2 cursor-pointer ${
                  row.choice === 'target'
                    ? 'border-accent bg-accent-soft/25 text-ink font-semibold'
                    : 'border-border bg-canvas text-ink-muted hover:border-border-strong'
                }`}
              >
                <span className="min-w-0 break-words [overflow-wrap:anywhere] leading-relaxed tabular-nums">
                  <span className="md:hidden text-success font-semibold me-1">مقصد:</span>
                  <bdi className="[overflow-wrap:anywhere]">{formatFieldDisplay(row.targetValue)}</bdi>
                </span>
                {row.choice === 'target' && (
                  <Check className="w-3.5 h-3.5 text-accent shrink-0 mt-0.5" strokeWidth={2.5} aria-hidden="true" />
                )}
              </button>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
