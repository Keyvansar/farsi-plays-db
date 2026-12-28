import { Check, ChevronDown, ExternalLink, Search, X } from 'lucide-react';
import { formatPersianNumber } from '../../utils/bilingual';
import type { PendingSubmission } from '../../types';
import SubmissionPayloadDetails from './SubmissionPayloadDetails';
import { formatCompactValue, getSubmissionRowMeta } from './moderationHelpers';

interface ModerationSubmissionQueueProps {
  activeTabCount: number;
  filtered: PendingSubmission[];
  searchQuery: string;
  onSearchQueryChange: (value: string) => void;
  allVisibleExpanded: boolean;
  onToggleExpandAll: () => void;
  selectedIds: Set<string>;
  expandedIds: Set<string>;
  processingIds: Set<string>;
  onToggleSelect: (id: string) => void;
  onToggleSelectAll: () => void;
  onClearSelection: () => void;
  onToggleExpand: (id: string) => void;
  onBulkApprove: (ids: string[]) => void;
  onBulkReject: (ids: string[]) => void;
}

export default function ModerationSubmissionQueue({
  activeTabCount,
  filtered,
  searchQuery,
  onSearchQueryChange,
  allVisibleExpanded,
  onToggleExpandAll,
  selectedIds,
  expandedIds,
  processingIds,
  onToggleSelect,
  onToggleSelectAll,
  onClearSelection,
  onToggleExpand,
  onBulkApprove,
  onBulkReject,
}: ModerationSubmissionQueueProps) {
  return (
    <>
      {activeTabCount > 0 && (
        <div className="space-y-3 pb-3 border-b border-border">
          <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
            <div className="relative flex-1 min-w-0">
              <Search
                className="w-4 h-4 text-ink-muted absolute start-3 top-1/2 -translate-y-1/2 pointer-events-none"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => onSearchQueryChange(e.target.value)}
                placeholder="جست‌وجو بر اساس عنوان، فیلد یا نام ثبت‌کننده…"
                aria-label="جست‌وجو در درخواست‌ها"
                className="w-full min-h-[44px] sm:min-h-[38px] ps-9 pe-3 py-1.5 rounded-lg border border-border-strong bg-canvas dark:bg-canvas/70 text-sm text-ink placeholder:text-ink-muted focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/25"
              />
            </div>

            {filtered.length > 0 && (
              <button
                type="button"
                onClick={onToggleExpandAll}
                className="min-h-[44px] sm:min-h-[38px] px-3 py-1.5 rounded-lg border border-border-strong bg-surface dark:bg-elevated text-xs font-medium text-ink-muted hover:text-ink hover:border-accent/50 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
              >
                {allVisibleExpanded ? 'بستن جزئیات همه' : 'نمایش جزئیات همه'}
              </button>
            )}
          </div>

          {filtered.length > 0 && (
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-xs">
              <label className="inline-flex items-center gap-2 min-h-[44px] sm:min-h-[34px] cursor-pointer text-ink">
                <input
                  type="checkbox"
                  checked={selectedIds.size === filtered.length && filtered.length > 0}
                  onChange={onToggleSelectAll}
                  className="w-4 h-4 rounded accent-accent"
                />
                <span>انتخاب همه</span>
              </label>

              {selectedIds.size > 0 && (
                <>
                  <span aria-hidden="true" className="text-border-strong">·</span>
                  <span className="text-ink font-semibold tabular-nums">
                    {formatPersianNumber(selectedIds.size)} انتخاب‌شده
                  </span>
                  <button
                    type="button"
                    onClick={() => onBulkApprove([...selectedIds])}
                    disabled={processingIds.size > 0}
                    className="min-h-[44px] sm:min-h-[34px] px-3 py-1.5 bg-success text-accent-fg rounded-lg font-semibold hover:opacity-90 disabled:opacity-50 transition-opacity cursor-pointer tabular-nums"
                  >
                    تأیید انتخاب‌شده‌ها
                  </button>
                  <button
                    type="button"
                    onClick={() => onBulkReject([...selectedIds])}
                    disabled={processingIds.size > 0}
                    className="min-h-[44px] sm:min-h-[34px] px-3 py-1.5 bg-danger text-accent-fg rounded-lg font-semibold hover:opacity-90 disabled:opacity-50 transition-opacity cursor-pointer tabular-nums"
                  >
                    رد انتخاب‌شده‌ها
                  </button>
                  <button
                    type="button"
                    onClick={onClearSelection}
                    className="min-h-[44px] sm:min-h-[34px] px-2.5 py-1.5 text-ink-muted hover:text-ink font-medium cursor-pointer"
                  >
                    لغو انتخاب
                  </button>
                </>
              )}

              <div className="flex flex-wrap items-center gap-2 ms-auto">
                <button
                  type="button"
                  onClick={() => onBulkApprove(filtered.map((s) => s.id))}
                  disabled={processingIds.size > 0}
                  className="min-h-[44px] sm:min-h-[34px] px-2.5 py-1.5 text-success hover:underline font-semibold disabled:opacity-50 cursor-pointer tabular-nums"
                >
                  تأیید همه ({formatPersianNumber(filtered.length)})
                </button>
                <button
                  type="button"
                  onClick={() => onBulkReject(filtered.map((s) => s.id))}
                  disabled={processingIds.size > 0}
                  className="min-h-[44px] sm:min-h-[34px] px-2.5 py-1.5 text-danger hover:underline font-semibold disabled:opacity-50 cursor-pointer tabular-nums"
                >
                  رد همه ({formatPersianNumber(filtered.length)})
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {filtered.length === 0 ? (
        <div className="text-center py-12 px-4 text-sm text-ink-muted border border-dashed border-border-strong rounded-xl space-y-2">
          <p>
            {searchQuery.trim()
              ? 'درخواستی مطابق عبارت جست‌وجو پیدا نشد.'
              : 'موردی برای بررسی وجود ندارد.'}
          </p>
          {searchQuery.trim() && (
            <button
              type="button"
              onClick={() => onSearchQueryChange('')}
              className="inline-flex items-center justify-center min-h-[44px] sm:min-h-[32px] px-3 text-xs font-semibold text-accent hover:underline cursor-pointer"
            >
              پاک کردن جست‌وجو
            </button>
          )}
        </div>
      ) : (
        <div className="divide-y divide-border border border-border rounded-xl bg-surface overflow-hidden">
          {filtered.map((sub) => {
            const isExpanded = expandedIds.has(sub.id);
            const isSelected = selectedIds.has(sub.id);
            const isProcessing = processingIds.has(sub.id);
            const meta = getSubmissionRowMeta(sub);

            const rawTimestamp =
              sub.submitted_at || (sub as { created_at?: string | null }).created_at || null;
            const parsedDate = rawTimestamp ? new Date(rawTimestamp) : null;
            const formattedTimestamp =
              parsedDate && !Number.isNaN(parsedDate.getTime())
                ? parsedDate.toLocaleString('fa-IR')
                : null;

            return (
              <article
                key={sub.id}
                className={`p-4 transition-colors duration-150 ${
                  isSelected
                    ? 'bg-accent-soft/25 dark:bg-accent-soft/45'
                    : 'bg-surface hover:bg-subtle/35 dark:hover:bg-elevated/45'
                }`}
              >
                <div className="flex items-start gap-3">
                  <input
                    type="checkbox"
                    aria-label={`انتخاب ${meta.rowTitle === '—' ? 'درخواست' : meta.rowTitle}`}
                    checked={isSelected}
                    onChange={() => onToggleSelect(sub.id)}
                    className="w-4 h-4 mt-1 rounded accent-accent shrink-0 cursor-pointer"
                  />

                  <div className="min-w-0 flex-1 space-y-2.5">
                    <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-1.5">
                      <button
                        type="button"
                        onClick={() => onToggleExpand(sub.id)}
                        aria-expanded={isExpanded}
                        className="min-w-0 text-start cursor-pointer group"
                      >
                        <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-baseline gap-x-2 gap-y-0.5">
                          <span className={`text-xs font-semibold shrink-0 ${meta.typeTextClass}`}>
                            {meta.typeLabel}
                          </span>
                          <span aria-hidden="true" className="hidden sm:inline text-border-strong text-xs">·</span>
                          <span className="font-bold text-ink text-sm sm:text-[15px] group-hover:text-accent transition-colors min-w-0 [overflow-wrap:anywhere]">
                            <bdi>{meta.rowTitle}</bdi>
                          </span>
                          {meta.fieldLabel && meta.fieldLabel !== meta.rowTitle && (
                            <>
                              <span aria-hidden="true" className="hidden sm:inline text-border-strong text-xs">·</span>
                              <span className="text-xs text-ink-muted">{meta.fieldLabel}</span>
                            </>
                          )}
                        </div>
                      </button>

                      {formattedTimestamp && (
                        <span className="text-xs text-ink-muted tabular-nums shrink-0">
                          {formattedTimestamp}
                        </span>
                      )}
                    </div>

                    {!isExpanded && meta.hasInlineDiff && (
                      <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1 text-xs tabular-nums">
                        <span className="text-ink-muted line-through decoration-danger/60 min-w-0 [overflow-wrap:anywhere]">
                          {formatCompactValue(meta.currentValue)}
                        </span>
                        <span aria-hidden="true" className="text-border-strong">←</span>
                        <span className="text-success font-semibold min-w-0 [overflow-wrap:anywhere]">
                          {formatCompactValue(meta.newValue)}
                        </span>
                      </div>
                    )}

                    {isExpanded && (
                      <div className="pt-2 border-t border-border/70">
                        <SubmissionPayloadDetails submission={sub} />
                      </div>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => onBulkApprove([sub.id])}
                          disabled={isProcessing}
                          className="min-h-[44px] sm:min-h-[36px] px-3.5 py-1.5 bg-success text-accent-fg rounded-lg font-semibold hover:opacity-90 disabled:opacity-50 transition-opacity text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <Check className="w-3.5 h-3.5" strokeWidth={2.25} aria-hidden="true" />
                          <span>{isProcessing ? 'در حال ثبت…' : 'تأیید'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onBulkReject([sub.id])}
                          disabled={isProcessing}
                          className="min-h-[44px] sm:min-h-[36px] px-3.5 py-1.5 bg-surface dark:bg-elevated text-danger border border-danger/30 dark:border-danger/45 rounded-lg font-semibold hover:bg-danger-soft disabled:opacity-50 transition-colors text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" strokeWidth={2.25} aria-hidden="true" />
                          <span>{isProcessing ? 'در حال ثبت…' : 'رد'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onToggleExpand(sub.id)}
                          aria-expanded={isExpanded}
                          className="min-h-[44px] sm:min-h-[36px] px-2.5 py-1.5 rounded-lg text-xs font-medium text-ink-muted hover:text-ink hover:bg-subtle dark:hover:bg-elevated inline-flex items-center gap-1 transition-colors cursor-pointer"
                        >
                          <span>{isExpanded ? 'بستن جزئیات' : 'جزئیات'}</span>
                          <ChevronDown
                            className={`w-3.5 h-3.5 transition-transform duration-150 ${
                              isExpanded ? 'rotate-180' : ''
                            }`}
                            strokeWidth={1.75}
                            aria-hidden="true"
                          />
                        </button>
                      </div>

                      <div className="flex flex-wrap items-center gap-3 text-xs">
                        {meta.submitterName && (
                          <span className="text-ink-muted">
                            ثبت‌کننده:{' '}
                            <span className="text-ink font-medium">{meta.submitterName}</span>
                          </span>
                        )}
                        {meta.targetPageHref && (
                          <a
                            href={meta.targetPageHref}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="min-h-[44px] sm:min-h-0 text-accent font-medium hover:underline inline-flex items-center gap-1 whitespace-nowrap"
                          >
                            <ExternalLink className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
                            <span>{meta.targetPageLabel}</span>
                          </a>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </>
  );
}
