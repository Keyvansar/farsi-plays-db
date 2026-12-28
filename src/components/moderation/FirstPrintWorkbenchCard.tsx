import { useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  ChevronDown,
  ExternalLink,
  RotateCcw,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { formatPersianNumber, parseFlexibleDigits } from '../../utils/bilingual';
import { sanitizeUrl } from '../../utils/textUtils';
import {
  SOLAR_YEAR_MAX,
  SOLAR_YEAR_MIN,
  getConfidenceLabel,
  getFirstPrintStatusMeta,
  getYearDeltaLabel,
  isValidSolarYear,
} from './firstPrintReviewUtils';
import {
  REJECTION_REASONS,
  isUnusualIsbn,
  type SqlEligibility,
  type TriageDecision,
  type WorkbenchItem,
} from './firstPrintWorkbenchData';

export interface ChangeYearOptions {
  markAccepted?: boolean;
  sourceConfidence?: string;
  isManualYear?: boolean;
}

interface FirstPrintWorkbenchCardProps {
  item: WorkbenchItem;
  eligibility: SqlEligibility;
  isExpanded: boolean;
  justChanged?: boolean;
  isModified: boolean;
  compact?: boolean;
  onToggleExpand: () => void;
  onSetDecision: (editionId: string, decision: TriageDecision, reason?: string) => void;
  onChangeYear: (editionId: string, nextYear: number | null, options?: ChangeYearOptions) => void;
  onResetItem: (editionId: string) => void;
}

function getSourceLabel(source?: string): string {
  if (source === 'nlai') return 'کتابخانه ملی';
  if (source === 'gisoom') return 'گیسوم';
  return 'ketab.ir';
}

export default function FirstPrintWorkbenchCard({
  item,
  eligibility,
  isExpanded,
  justChanged = false,
  isModified,
  compact = false,
  onToggleExpand,
  onSetDecision,
  onChangeYear,
  onResetItem,
}: FirstPrintWorkbenchCardProps) {
  const [yearDraft, setYearDraft] = useState<string | null>(null);
  const yearInput =
    yearDraft ?? (item.proposed_year_solar != null ? String(item.proposed_year_solar) : '');

  const statusMeta = getFirstPrintStatusMeta(item.status);
  const delta = getYearDeltaLabel(item.current_year_solar, item.proposed_year_solar);
  const hasValidYear = isValidSolarYear(item.proposed_year_solar);
  const sources = item.sources || [];
  const isbnWarning = isUnusualIsbn(item.isbn);

  const safeNlaiSearchUrl = item.nlai_search_url ? sanitizeUrl(item.nlai_search_url) : 'about:blank';
  const safeKetabSearchUrl = item.ketab_search_url ? sanitizeUrl(item.ketab_search_url) : 'about:blank';
  const safeGisoomSearchUrl = item.gisoom_search_url ? sanitizeUrl(item.gisoom_search_url) : 'about:blank';

  const handleYearBlur = () => {
    if (yearDraft === null) return;
    const clean = parseFlexibleDigits(yearDraft).trim();
    setYearDraft(null);
    if (!clean) {
      if (item.proposed_year_solar !== null) {
        onChangeYear(item.edition_id, null, { isManualYear: false });
      }
      return;
    }
    const parsed = Number(clean);
    if (isValidSolarYear(parsed)) {
      if (parsed !== item.proposed_year_solar) {
        onChangeYear(item.edition_id, parsed, { isManualYear: true });
      }
    } else {
      toast.error(
        `سال باید عددی بین ${formatPersianNumber(SOLAR_YEAR_MIN, { grouping: false })} تا ${formatPersianNumber(SOLAR_YEAR_MAX, { grouping: false })} باشد.`
      );
    }
  };

  const decisionLabel =
    item.decision === 'done'
      ? 'انجام‌شده'
      : item.decision === 'accepted'
        ? 'پذیرفتنی'
        : item.decision === 'rejected'
          ? 'نپذیرفتنی'
          : 'نیازمند تصمیم';

  const decisionColorClass =
    item.decision === 'done'
      ? 'text-accent'
      : item.decision === 'accepted'
        ? 'text-success'
        : item.decision === 'rejected'
          ? 'text-danger'
          : 'text-warning';

  const cardSurfaceClass =
    item.decision === 'done'
      ? 'bg-subtle/35 dark:bg-canvas/45 border-border'
      : item.decision === 'rejected'
        ? 'bg-subtle/45 dark:bg-canvas/45 border-border'
        : justChanged
          ? 'bg-surface border-border-strong dark:border-accent/50 ring-1 ring-ink/15 dark:ring-accent/25'
          : item.decision === 'accepted' && !eligibility.included
            ? 'bg-surface border-warning/40 dark:border-warning/50'
            : 'bg-surface border-border';

  return (
    <article
      data-decision={item.decision}
      className={`rounded-xl border transition-colors duration-150 ${cardSurfaceClass}`}
    >
      <div className={compact ? 'p-3.5 space-y-2.5' : 'p-4 space-y-3'}>
        {/* Top Row: Title & Metadata + Decision Controls */}
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
          <div className="min-w-0 flex-1 space-y-1">
            {/* Calm meta line: semantic color reserved only for decision state */}
            <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 text-xs">
              <span className={`font-semibold ${decisionColorClass}`}>{decisionLabel}</span>
              {item.decision === 'done' && item.exportedBatchLabel && (
                <>
                  <span aria-hidden="true" className="text-border-strong">·</span>
                  <span className="text-ink-muted tabular-nums">{item.exportedBatchLabel}</span>
                </>
              )}
              <span aria-hidden="true" className="text-border-strong">·</span>
              <span className="text-ink-muted">{statusMeta.label}</span>
              {item.confidence && item.confidence !== 'none' && (
                <>
                  <span aria-hidden="true" className="text-border-strong">·</span>
                  <span className="text-ink-muted">{getConfidenceLabel(item.confidence)}</span>
                </>
              )}
              {isModified && (
                <>
                  <span aria-hidden="true" className="text-border-strong">·</span>
                  <span className="text-accent font-medium">
                    {justChanged ? 'تازه جابه‌جا شده' : 'تغییر داده‌شده'}
                  </span>
                </>
              )}
            </div>

            <h3
              className={`font-bold leading-snug break-words ${
                item.decision === 'rejected' || item.decision === 'done'
                  ? 'text-ink-muted'
                  : 'text-ink'
              } ${compact ? 'text-sm' : 'text-base'}`}
            >
              <bdi>{item.title_fa}</bdi>
            </h3>

            <p className="text-xs text-ink-muted leading-relaxed tabular-nums min-w-0 [overflow-wrap:anywhere]">
              {[
                item.playwright_fa?.length ? item.playwright_fa.join('، ') : null,
                item.publisher,
                item.book_title_fa && item.book_title_fa !== item.title_fa
                  ? `در مجموعه «${item.book_title_fa}»`
                  : null,
              ]
                .filter(Boolean)
                .join(' · ')}
              {item.isbn && (
                <>
                  {' · '}
                  <bdi
                    dir="ltr"
                    className={`font-mono text-xs ${isbnWarning ? 'text-warning font-semibold' : ''}`}
                  >
                    {item.isbn}
                  </bdi>
                  {isbnWarning && <span className="text-warning ms-1">(شابک غیرمعمول)</span>}
                </>
              )}
            </p>
          </div>

          {/* Non-destructive Accept / Reject segmented actions */}
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              disabled={!hasValidYear && item.decision !== 'accepted'}
              aria-pressed={item.decision === 'accepted'}
              onClick={() => onSetDecision(item.edition_id, 'accepted')}
              title={
                !hasValidYear
                  ? 'ابتدا یک سال معتبر وارد یا از منابع انتخاب کنید'
                  : item.decision === 'accepted'
                    ? 'هم‌اکنون در فهرست پذیرفتنی‌ها است'
                    : item.decision === 'done'
                      ? 'بازگرداندن از انجام‌شده به فهرست پذیرفتنی‌ها'
                      : 'افزودن به فهرست پذیرفتنی‌ها'
              }
              className={`min-h-[44px] sm:min-h-[38px] px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 border transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap ${
                item.decision === 'accepted'
                  ? 'bg-success text-accent-fg border-success'
                  : 'bg-surface dark:bg-elevated text-ink border-border-strong hover:border-success/50 hover:text-success'
              }`}
            >
              <Check className="w-3.5 h-3.5 shrink-0" strokeWidth={2.2} aria-hidden="true" />
              <span>{item.decision === 'accepted' ? 'پذیرفته' : 'پذیرش'}</span>
            </button>

            <button
              type="button"
              aria-pressed={item.decision === 'rejected'}
              onClick={() => onSetDecision(item.edition_id, 'rejected')}
              title={
                item.decision === 'rejected'
                  ? 'هم‌اکنون در فهرست نپذیرفتنی‌ها است'
                  : item.decision === 'done'
                    ? 'انتقال از انجام‌شده به فهرست نپذیرفتنی‌ها'
                    : 'انتقال به فهرست نپذیرفتنی‌ها'
              }
              className={`min-h-[44px] sm:min-h-[38px] px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 border transition-colors cursor-pointer whitespace-nowrap ${
                item.decision === 'rejected'
                  ? 'bg-danger-soft text-danger border-danger/35 dark:border-danger/50'
                  : 'bg-surface dark:bg-elevated text-ink-muted border-border-strong hover:text-danger hover:border-danger/40'
              }`}
            >
              <X className="w-3.5 h-3.5 shrink-0" strokeWidth={2.2} aria-hidden="true" />
              <span>{item.decision === 'rejected' ? 'ردشده' : 'رد شدن'}</span>
            </button>

            {isModified && (
              <button
                type="button"
                onClick={() => onResetItem(item.edition_id)}
                aria-label="بازگردانی به وضعیت اولیه"
                title="بازگردانی به وضعیت اولیه"
                className="min-h-[44px] min-w-[44px] sm:min-h-[38px] sm:min-w-[38px] inline-flex items-center justify-center rounded-lg border border-border-strong bg-surface dark:bg-elevated text-ink-muted hover:text-ink hover:bg-subtle transition-colors cursor-pointer shrink-0"
              >
                <RotateCcw className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
              </button>
            )}
          </div>
        </div>

        {/* Year Comparison & Live SQL Status Row */}
        <div className="pt-2.5 border-t border-border/80 flex flex-wrap items-center gap-x-3.5 gap-y-2 text-xs tabular-nums">
          <span className="text-ink-muted">
            فعلی:{' '}
            <strong className="text-ink">
              {item.current_year_solar != null
                ? formatPersianNumber(item.current_year_solar, { grouping: false })
                : 'خالی'}
            </strong>
          </span>

          <span className="text-ink-muted" aria-hidden="true">←</span>

          <label className="inline-flex items-center gap-1.5 text-ink-muted">
            <span>پیشنهادی:</span>
            <input
              type="text"
              inputMode="numeric"
              dir="ltr"
              aria-label={`سال پیشنهادی برای ${item.title_fa}`}
              value={yearInput}
              placeholder="1385"
              onChange={(e) => setYearDraft(e.target.value)}
              onBlur={handleYearBlur}
              onKeyDown={(e) => {
                if (e.key === 'Enter') e.currentTarget.blur();
              }}
              className="w-24 min-h-[44px] sm:min-h-[36px] px-2.5 rounded-lg border border-border-strong bg-canvas dark:bg-canvas/70 text-ink text-center font-semibold tabular-nums focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
            />
          </label>

          {delta && <span className={`font-semibold ${delta.toneClass}`}>{delta.text}</span>}

          {/* Live SQL Inclusion Feedback */}
          {item.decision === 'accepted' && (
            <span
              className={`inline-flex items-center gap-1 font-medium ${
                eligibility.included ? 'text-success' : 'text-warning'
              }`}
            >
              {!eligibility.included && (
                <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              )}
              <span>
                {eligibility.included
                  ? 'وارد SQL می‌شود'
                  : `بیرون از SQL: ${eligibility.reasons[0]}`}
              </span>
            </span>
          )}

          {item.decision === 'done' && (
            <span className="inline-flex items-center gap-1 font-medium text-accent">
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>خروجی SQL گرفته شده و در فایل بعدی تکرار نمی‌شود</span>
            </span>
          )}

          <button
            type="button"
            aria-expanded={isExpanded}
            onClick={onToggleExpand}
            className="ms-auto inline-flex items-center gap-1 min-h-[44px] sm:min-h-[36px] px-2 text-xs font-semibold text-accent hover:text-accent-hover transition-colors cursor-pointer whitespace-nowrap"
          >
            <span>جزئیات و منابع ({formatPersianNumber(sources.length)})</span>
            <ChevronDown
              className={`w-3.5 h-3.5 transition-transform duration-150 ${isExpanded ? 'rotate-180' : ''}`}
              aria-hidden="true"
            />
          </button>
        </div>

        {/* Inline Rejection Reason Selector (quiet, unboxed links when rejected) */}
        {item.decision === 'rejected' && (
          <div className="pt-2 border-t border-border/60 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs">
            <span className="text-ink-muted">دلیل رد (اختیاری):</span>
            {REJECTION_REASONS.map((reason) => {
              const selected = item.rejectionReason === reason;
              return (
                <button
                  key={reason}
                  type="button"
                  onClick={() =>
                    onSetDecision(item.edition_id, 'rejected', selected ? undefined : reason)
                  }
                  className={`min-h-[36px] sm:min-h-[28px] transition-colors cursor-pointer ${
                    selected
                      ? 'text-danger font-semibold underline underline-offset-4'
                      : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  {reason}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Expandable Sources Drawer */}
      {isExpanded && (
        <div className="editorial-drawer-enter border-t border-border bg-subtle/40 dark:bg-canvas/55 p-4 space-y-3 text-xs">
          {item.reason && (
            <p className="text-ink-muted leading-relaxed">
              <strong className="text-ink">توضیح:</strong> {item.reason}
            </p>
          )}
          {item.errors && item.errors.length > 0 && (
            <p className="text-warning leading-relaxed">
              <strong>خطای ثبت‌شده:</strong> {item.errors.join(' · ')}
            </p>
          )}
          {sources.length > 0 ? (
            <div className="space-y-2">
              {sources.map((src, idx) => {
                const candidateYear = isValidSolarYear(src.first_print_year)
                  ? src.first_print_year
                  : Array.isArray(src.later_years) && isValidSolarYear(src.later_years[0])
                    ? src.later_years[0]
                    : null;
                const safeSourceUrl = src.url ? sanitizeUrl(src.url) : 'about:blank';

                return (
                  <div
                    key={`${src.url || src.source}-${idx}`}
                    className="rounded-lg border border-border bg-surface dark:bg-elevated p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <p className="font-semibold text-ink">
                        <bdi>{src.title || 'بدون عنوان'}</bdi>
                        {candidateYear != null && (
                          <span className="text-ink-muted font-normal ms-2 tabular-nums">
                            · سال {formatPersianNumber(candidateYear, { grouping: false })}
                          </span>
                        )}
                      </p>
                      <p className="text-ink-muted">
                        {[
                          src.author,
                          src.publisher,
                          src.confidence ? getConfidenceLabel(src.confidence) : null,
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {candidateYear != null && (
                        <button
                          type="button"
                          onClick={() =>
                            onChangeYear(item.edition_id, candidateYear, {
                              markAccepted: true,
                              sourceConfidence: src.confidence || undefined,
                              isManualYear: false,
                            })
                          }
                          className="min-h-[44px] sm:min-h-[36px] px-3 rounded-lg bg-accent-soft text-accent border border-accent/25 dark:border-accent/45 hover:bg-accent hover:text-accent-fg font-semibold transition-colors cursor-pointer whitespace-nowrap"
                        >
                          پذیرش با {formatPersianNumber(candidateYear, { grouping: false })}
                        </button>
                      )}
                      {safeSourceUrl !== 'about:blank' && (
                        <a
                          href={safeSourceUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="min-h-[44px] sm:min-h-[36px] px-2.5 rounded-lg border border-border-strong bg-surface dark:bg-canvas/60 text-ink-muted hover:text-ink inline-flex items-center gap-1 transition-colors whitespace-nowrap"
                        >
                          <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>{getSourceLabel(src.source)}</span>
                        </a>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="text-ink-muted">منبعی برای این رکورد ثبت نشده است.</p>
          )}

          {/* Direct Play & Search Links */}
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 pt-2 border-t border-border/60 text-xs">
            <a
              href={`/play/${item.edition_id}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-accent hover:underline font-medium"
            >
              <ExternalLink className="w-3 h-3" strokeWidth={1.75} aria-hidden="true" />
              <span>مشاهدهٔ صفحهٔ نمایشنامه در بانک</span>
            </a>
            {safeNlaiSearchUrl !== 'about:blank' && (
              <a
                href={safeNlaiSearchUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-ink-muted hover:text-accent"
              >
                <ExternalLink className="w-3 h-3" strokeWidth={1.75} aria-hidden="true" />
                <span>جست‌وجو در کتابخانهٔ ملی</span>
              </a>
            )}
            {safeKetabSearchUrl !== 'about:blank' && (
              <a
                href={safeKetabSearchUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-ink-muted hover:text-accent"
              >
                <ExternalLink className="w-3 h-3" strokeWidth={1.75} aria-hidden="true" />
                <span>جست‌وجوی پیشرفته ketab.ir</span>
              </a>
            )}
            {safeGisoomSearchUrl !== 'about:blank' && (
              <a
                href={safeGisoomSearchUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-ink-muted hover:text-accent"
              >
                <ExternalLink className="w-3 h-3" strokeWidth={1.75} aria-hidden="true" />
                <span>جست‌وجو در گیسوم</span>
              </a>
            )}
          </div>
        </div>
      )}
    </article>
  );
}
