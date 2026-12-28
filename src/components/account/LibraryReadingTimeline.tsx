import React from 'react';
import { Link } from 'react-router-dom';
import { Calendar, CalendarDays, Pencil } from 'lucide-react';
import type { AnalyzableReadingEntry, LibraryAnalyticsReport } from '../../utils/libraryAnalytics';
import { calculateReadingDays, formatJalaliDate } from '../../utils/jalaliDate';
import { formatPersianNumber, formatPersianYear } from '../../utils/bilingual';
import { joinNamesFromArray } from '../../utils/textUtils';
import type { UserLibraryEntry } from '../../types';

export interface LibraryReadingTimelineProps {
  mode: 'owner' | 'public';
  selectedYear: number | 'all';
  scopeLabel: string;
  report: LibraryAnalyticsReport;
  highlightedMonthKey: string | null;
  ownerEntryById: Map<string, UserLibraryEntry>;
  onEditEntry?: (entry: UserLibraryEntry) => void;
}

export default function LibraryReadingTimeline({
  mode,
  selectedYear,
  scopeLabel,
  report,
  highlightedMonthKey,
  ownerEntryById,
  onEditEntry,
}: LibraryReadingTimelineProps) {
  return (
    <section className="surface-card rounded-xl p-4 sm:p-5 space-y-4" aria-labelledby="reading-timeline-heading">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 id="reading-timeline-heading" className="text-sm sm:text-base font-bold text-ink flex items-center gap-2">
          <CalendarDays className="w-4 h-4 text-accent shrink-0" strokeWidth={1.75} aria-hidden="true" />
          <span>دفترچهٔ زمانی مطالعه ({scopeLabel})</span>
        </h3>
        <span className="text-xs text-ink-muted tabular-nums">
          {formatPersianNumber(report.totals.playsRead)} نمایشنامه
          {report.totals.pagesRead > 0 ? ` · ${formatPersianNumber(report.totals.pagesRead)} صفحه` : ''}
        </span>
      </div>

      {report.timelineGroups.length === 0 &&
      (selectedYear !== 'all' || report.undatedReadEntries.length === 0) ? (
        <p className="text-xs text-ink-muted py-6 text-center">
          در {scopeLabel} نمایشنامه‌ای با تاریخ مطالعه ثبت نشده است.
        </p>
      ) : (
        <div className="space-y-5">
          {report.timelineGroups.map((group) => {
            const isHighlighted = highlightedMonthKey === group.key;
            return (
              <div
                key={group.key}
                id={`reading-journal-${group.key}`}
                className={`space-y-2.5 rounded-xl transition-colors print-avoid-break ${
                  isHighlighted ? 'ring-2 ring-accent/40 bg-accent-soft/20 p-3 -mx-3' : ''
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2 pb-1.5 border-b border-border">
                  <h4 className="text-xs sm:text-sm font-bold text-ink tabular-nums">
                    {group.monthLabel} {formatPersianYear(group.solarYear)}
                  </h4>
                  <span className="text-xs text-ink-muted tabular-nums">
                    {formatPersianNumber(group.playsCount)} متن
                    {group.pagesCount > 0 ? ` · ${formatPersianNumber(group.pagesCount)} صفحه` : ''}
                  </span>
                </div>

                <ul className="divide-y divide-border/70">
                  {group.entries.map((item) => {
                    const meta = [
                      item.playwright_fa?.length ? joinNamesFromArray(item.playwright_fa) : null,
                      item.translator_fa?.length
                        ? `ترجمه: ${joinNamesFromArray(item.translator_fa)}`
                        : null,
                      item.publisher || null,
                      item.page_count ? `${formatPersianNumber(item.page_count)} صفحه` : null,
                    ].filter(Boolean);

                    const days = calculateReadingDays(item.started_at, item.finished_at);
                    const dateTextParts = [
                      item.started_at ? `شروع: ${formatJalaliDate(item.started_at, 'long')}` : null,
                      item.finished_at ? `پایان: ${formatJalaliDate(item.finished_at, 'long')}` : null,
                      days !== null ? `در ${formatPersianNumber(days)} روز` : null,
                    ].filter(Boolean);

                    const ownerEntry = ownerEntryById.get(item.edition_id);

                    return (
                      <li
                        key={item.edition_id}
                        className="py-2.5 first:pt-1 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                      >
                        <div className="min-w-0 space-y-0.5">
                          <Link
                            to={`/play/${item.edition_id}`}
                            className="text-sm font-bold text-ink hover:text-accent transition-colors"
                          >
                            <bdi>{item.title_fa}</bdi>
                          </Link>
                          {meta.length > 0 && (
                            <p className="text-xs text-ink-muted tabular-nums">{meta.join(' · ')}</p>
                          )}
                          {dateTextParts.length > 0 && (
                            <p className="text-xs text-accent font-medium tabular-nums">
                              {dateTextParts.join(' · ')}
                            </p>
                          )}
                        </div>

                        {mode === 'owner' && ownerEntry && onEditEntry && (
                          <button
                            type="button"
                            onClick={() => onEditEntry(ownerEntry)}
                            className="self-start sm:self-center min-h-[44px] sm:min-h-[34px] px-3 py-1.5 rounded-lg border border-border-strong bg-surface dark:bg-elevated hover:border-accent hover:text-accent text-xs font-semibold text-ink-muted inline-flex items-center gap-1 transition-colors cursor-pointer shrink-0 print:hidden"
                          >
                            <Pencil className="w-3 h-3" strokeWidth={1.75} aria-hidden="true" />
                            <span>ویرایش تاریخ</span>
                          </button>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </div>
            );
          })}

          {/* Undated read entries shown in All-Time view */}
          {selectedYear === 'all' && report.undatedReadEntries.length > 0 && (
            <div className="space-y-2.5 pt-2 print-avoid-break">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-1.5 border-b border-border">
                <h4 className="text-xs sm:text-sm font-bold text-ink-muted">
                  متون خوانده‌شدهٔ بدون تاریخ ثبت‌شده
                </h4>
                <span className="text-xs text-ink-muted tabular-nums">
                  {formatPersianNumber(report.undatedReadEntries.length)} متن
                </span>
              </div>
              <ul className="divide-y divide-border/70">
                {report.undatedReadEntries.map((item: AnalyzableReadingEntry) => {
                  const ownerEntry = ownerEntryById.get(item.edition_id);
                  return (
                    <li
                      key={item.edition_id}
                      className="py-2 flex flex-wrap items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <Link
                          to={`/play/${item.edition_id}`}
                          className="text-sm font-semibold text-ink hover:text-accent transition-colors"
                        >
                          <bdi>{item.title_fa}</bdi>
                        </Link>
                        {item.playwright_fa?.length ? (
                          <span className="text-xs text-ink-muted ms-2">
                            · {joinNamesFromArray(item.playwright_fa)}
                          </span>
                        ) : null}
                      </div>
                      {mode === 'owner' && ownerEntry && onEditEntry && (
                        <button
                          type="button"
                          onClick={() => onEditEntry(ownerEntry)}
                          className="min-h-[44px] sm:min-h-[34px] px-3 py-1.5 rounded-lg border border-border-strong bg-surface dark:bg-elevated hover:border-accent hover:text-accent text-xs font-semibold text-accent inline-flex items-center gap-1 transition-colors cursor-pointer shrink-0 print:hidden"
                        >
                          <Calendar className="w-3 h-3" strokeWidth={1.75} aria-hidden="true" />
                          <span>ثبت تاریخ</span>
                        </button>
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
