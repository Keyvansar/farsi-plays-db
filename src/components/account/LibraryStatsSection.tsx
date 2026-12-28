import React, { useMemo, useState } from 'react';
import { BarChart3, CalendarDays, Download, Printer } from 'lucide-react';
import { toast } from 'sonner';
import { computeLibraryAnalytics } from '../../utils/libraryAnalytics';
import {
  formatJalaliDate,
  getCurrentSolarYear,
  getTodayIsoDate,
} from '../../utils/jalaliDate';
import { buildExportLookup, downloadPersonalLibraryCsv } from '../../utils/libraryExport';
import { formatPersianNumber, formatPersianYear } from '../../utils/bilingual';
import LibraryGoalCard from './LibraryGoalCard';
import {
  LibraryActivityCharts,
  LibraryKpiStrip,
  LibraryRankingsGrid,
  type StatsMetricMode,
} from './LibraryStatsCharts';
import LibraryReadingTimeline from './LibraryReadingTimeline';
import LibraryPrivacyCard from './LibraryPrivacyCard';
import type {
  LibraryPreferences,
  PublicReadingEntry,
  UserLibraryEntry,
  UserPersonalTag,
  UserReadingGoal,
  UserReadingList,
} from '../../types';

export interface LibraryStatsSectionProps {
  mode: 'owner' | 'public';
  userId?: string;
  ownerDisplayName?: string;
  entries: Array<UserLibraryEntry | PublicReadingEntry>;
  goals: UserReadingGoal[];
  lists?: UserReadingList[];
  tags?: UserPersonalTag[];
  preferences?: LibraryPreferences;
  onEditEntry?: (entry: UserLibraryEntry) => void;
  onJumpToUndated?: () => void;
}

export default function LibraryStatsSection({
  mode,
  userId,
  ownerDisplayName,
  entries,
  goals,
  lists = [],
  tags = [],
  preferences,
  onEditEntry,
  onJumpToUndated,
}: LibraryStatsSectionProps) {
  const currentSolarYear = useMemo(() => getCurrentSolarYear(), []);

  const [selectedYear, setSelectedYear] = useState<number | 'all'>(() => currentSolarYear);
  const [metric, setMetric] = useState<StatsMetricMode>('plays');
  const [highlightedMonthKey, setHighlightedMonthKey] = useState<string | null>(null);

  const report = useMemo(
    () => computeLibraryAnalytics(entries, goals, selectedYear),
    [entries, goals, selectedYear]
  );

  const isPublicEnabled = Boolean(preferences?.show_reading_stats_publicly);
  const scopeLabel =
    selectedYear === 'all' ? 'همهٔ سال‌ها' : `سال ${formatPersianYear(selectedYear)}`;

  const handleExportCsv = () => {
    if (mode !== 'owner') return;
    const ownerEntries = entries as UserLibraryEntry[];
    const scopedEditionIds = new Set(report.scopedReadEntries.map((e) => e.edition_id));
    const toExport =
      selectedYear === 'all'
        ? ownerEntries
        : ownerEntries.filter((e) => scopedEditionIds.has(e.edition_id));

    if (toExport.length === 0) {
      toast.error('رکوردی برای خروجی CSV در این بازه وجود ندارد.');
      return;
    }

    const tag = selectedYear === 'all' ? 'all' : String(selectedYear);
    downloadPersonalLibraryCsv(toExport, tag, true, buildExportLookup(lists, tags));
    toast.success(`فایل گزارش (${formatPersianNumber(toExport.length)} ردیف) دانلود شد.`);
  };

  const handlePrint = () => {
    if (typeof window !== 'undefined' && typeof window.print === 'function') {
      window.print();
    }
  };

  const handleMonthClick = (monthNum: number) => {
    if (typeof selectedYear !== 'number') return;
    const key = `${selectedYear}-${String(monthNum).padStart(2, '0')}`;
    setHighlightedMonthKey(key);
    const el = document.getElementById(`reading-journal-${key}`);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const ownerEntryById = useMemo(() => {
    if (mode !== 'owner') return new Map<string, UserLibraryEntry>();
    const map = new Map<string, UserLibraryEntry>();
    for (const e of entries as UserLibraryEntry[]) {
      map.set(e.edition_id, e);
    }
    return map;
  }, [entries, mode]);

  const hasAnyReadHistory =
    report.totals.playsRead > 0 ||
    report.yearly.length > 0 ||
    report.totals.undatedReadCount > 0;

  return (
    <div className="space-y-5 library-report-printable" dir="rtl">
      {/* Print-only editorial header */}
      <div className="hidden print:block border-b border-border pb-4 mb-4">
        <h1 className="text-xl font-bold text-ink">
          گزارش مطالعهٔ نمایشنامه‌ها — {scopeLabel}
        </h1>
        <p className="text-xs text-ink-muted mt-1 tabular-nums">
          {ownerDisplayName ? `${ownerDisplayName} · ` : ''}
          تهیه‌شده در تاریخ {formatJalaliDate(getTodayIsoDate(), 'long')} · بانک اطلاعات نمایشنامه‌های فارسی
        </p>
      </div>

      {/* Top Controls Bar: Year Scope + Export/Print */}
      <div className="surface-card rounded-xl p-4 flex flex-wrap items-center justify-between gap-3 print:hidden">
        <div className="flex flex-wrap items-center gap-2">
          <label htmlFor="library-stats-year" className="text-xs font-semibold text-ink-muted inline-flex items-center gap-1.5">
            <CalendarDays className="w-4 h-4 text-accent shrink-0" strokeWidth={1.75} aria-hidden="true" />
            <span>بازهٔ گزارش:</span>
          </label>
          <select
            id="library-stats-year"
            aria-label="انتخاب سال گزارش مطالعه"
            value={selectedYear === 'all' ? 'all' : String(selectedYear)}
            onChange={(e) => {
              const v = e.target.value;
              setSelectedYear(v === 'all' ? 'all' : Number(v));
              setHighlightedMonthKey(null);
            }}
            className="min-h-[44px] sm:min-h-[40px] px-3 py-1.5 rounded-lg border border-border-strong bg-surface dark:bg-canvas/65 text-xs sm:text-sm font-semibold text-ink tabular-nums focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/25"
          >
            {report.availableYears.map((y) => (
              <option key={y} value={String(y)}>
                سال {formatPersianYear(y)}
                {y === currentSolarYear ? ' (امسال)' : ''}
              </option>
            ))}
            <option value="all">همهٔ سال‌ها</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {mode === 'owner' && (
            <button
              type="button"
              onClick={handleExportCsv}
              className="min-h-[44px] sm:min-h-[40px] px-3.5 py-1.5 rounded-lg border border-border-strong bg-surface dark:bg-elevated hover:bg-subtle text-xs font-semibold text-ink inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <Download className="w-3.5 h-3.5 text-accent" strokeWidth={1.75} aria-hidden="true" />
              <span>خروجی CSV</span>
            </button>
          )}
          <button
            type="button"
            onClick={handlePrint}
            className="min-h-[44px] sm:min-h-[40px] px-3.5 py-1.5 rounded-lg border border-border-strong bg-surface dark:bg-elevated hover:bg-subtle text-xs font-semibold text-ink inline-flex items-center gap-1.5 cursor-pointer transition-colors"
          >
            <Printer className="w-3.5 h-3.5 text-accent" strokeWidth={1.75} aria-hidden="true" />
            <span>چاپ / PDF</span>
          </button>
        </div>
      </div>

      {/* Gentle Reminder for Undated "Read" Plays in Year View */}
      {mode === 'owner' &&
        typeof selectedYear === 'number' &&
        report.totals.undatedReadCount > 0 && (
          <div className="surface-card rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-2 bg-subtle/50 dark:bg-canvas/55 text-xs print:hidden">
            <p className="text-ink-muted">
              <strong className="font-bold text-ink tabular-nums">
                {formatPersianNumber(report.totals.undatedReadCount)} نمایشنامهٔ خوانده‌شده
              </strong>{' '}
              هنوز تاریخ مطالعه ندارند و فقط در نمای «همهٔ سال‌ها» شمارش می‌شوند.
            </p>
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => setSelectedYear('all')}
                className="inline-flex items-center min-h-[44px] sm:min-h-[32px] font-semibold text-accent hover:underline cursor-pointer"
              >
                مشاهدهٔ همهٔ سال‌ها
              </button>
              {onJumpToUndated && (
                <button
                  type="button"
                  onClick={onJumpToUndated}
                  className="inline-flex items-center min-h-[44px] sm:min-h-[32px] font-semibold text-ink hover:text-accent hover:underline cursor-pointer"
                >
                  تکمیل تاریخ‌ها
                </button>
              )}
            </div>
          </div>
        )}

      {/* Annual Reading Goal Card (shown in specific year scope) */}
      {typeof selectedYear === 'number' && (mode === 'owner' || report.goalProgress) && (
        <LibraryGoalCard
          mode={mode}
          selectedYear={selectedYear}
          goals={goals}
          goalProgress={report.goalProgress}
        />
      )}

      {/* Empty State if zero read entries */}
      {!hasAnyReadHistory ? (
        <div className="surface-card rounded-xl py-12 px-5 text-center space-y-3">
          <BarChart3 className="w-9 h-9 mx-auto text-ink-muted/60" strokeWidth={1.5} aria-hidden="true" />
          <div className="space-y-1">
            <p className="text-sm font-bold text-ink">
              هنوز نمایشنامه‌ای با وضعیت «خوانده‌ام» ثبت نشده است
            </p>
            <p className="text-xs text-ink-muted max-w-md mx-auto leading-relaxed">
              وقتی وضعیت نمایشنامه‌های کتابخانه را به «خوانده‌ام» تغییر دهید و تاریخ مطالعه را وارد کنید، نمودار ماهانه، آمار نویسندگان و دفترچهٔ مطالعهٔ شما اینجا ساخته می‌شود.
            </p>
          </div>
        </div>
      ) : (
        <>
          <LibraryKpiStrip totals={report.totals} scopeLabel={scopeLabel} />

          <LibraryActivityCharts
            monthly={report.monthly}
            yearly={report.yearly}
            selectedYear={selectedYear}
            metric={metric}
            highlightedMonthKey={highlightedMonthKey}
            onMetricChange={setMetric}
            onMonthClick={handleMonthClick}
            onSelectYear={(year) => setSelectedYear(year)}
          />

          <LibraryRankingsGrid report={report} />

          <LibraryReadingTimeline
            mode={mode}
            selectedYear={selectedYear}
            scopeLabel={scopeLabel}
            report={report}
            highlightedMonthKey={highlightedMonthKey}
            ownerEntryById={ownerEntryById}
            onEditEntry={onEditEntry}
          />
        </>
      )}

      {/* Privacy & Public Profile Sharing Control (Owner Only) */}
      {mode === 'owner' && userId && (
        <LibraryPrivacyCard userId={userId} isPublicEnabled={isPublicEnabled} />
      )}
    </div>
  );
}
