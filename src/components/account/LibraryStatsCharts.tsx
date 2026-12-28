import React, { useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  BarChart3,
  BookOpen,
  Building2,
  Calendar,
  CheckCircle2,
  Feather,
  Globe,
  Languages,
  TrendingUp,
} from 'lucide-react';
import type { LibraryAnalyticsReport, LibraryStatBucket } from '../../utils/libraryAnalytics';
import { formatPersianNumber, formatPersianYear } from '../../utils/bilingual';
import { getSourceLanguageLabel } from '../../constants/editionConstants';

export type StatsMetricMode = 'plays' | 'pages';

function RankingBarCard({
  title,
  icon: Icon,
  items,
  formatLabel,
  getLink,
  summary,
  emptyMessage = 'داده‌ای برای این بازه ثبت نشده است.',
}: {
  title: string;
  icon: React.ComponentType<{ className?: string; strokeWidth?: number; 'aria-hidden'?: boolean }>;
  items: LibraryStatBucket[];
  formatLabel?: (label: string) => string;
  getLink?: (item: LibraryStatBucket) => string | null;
  summary?: React.ReactNode;
  emptyMessage?: string;
}) {
  const max = items.reduce((m, item) => Math.max(m, item.count), 1);

  return (
    <section className="surface-card rounded-xl p-4 sm:p-5 space-y-4 print-avoid-break">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-sm sm:text-base font-bold text-ink flex items-center gap-2">
          <Icon className="w-4 h-4 text-accent shrink-0" strokeWidth={1.75} aria-hidden={true} />
          <span>{title}</span>
        </h3>
      </div>

      {summary}

      {items.length === 0 ? (
        <p className="text-xs text-ink-muted py-4 text-center">{emptyMessage}</p>
      ) : (
        <ul className="space-y-2.5">
          {items.map((item) => {
            const pct =
              item.count > 0 ? Math.max(6, Math.min(100, Math.round((item.count / max) * 100))) : 0;
            const displayLabel = formatLabel ? formatLabel(item.label) : item.label;
            const href = getLink ? getLink(item) : null;

            return (
              <li key={item.key} className="space-y-1">
                <div className="flex items-center justify-between gap-2 text-xs">
                  {href ? (
                    <Link
                      to={href}
                      title={displayLabel}
                      className="font-semibold text-ink hover:text-accent hover:underline truncate"
                    >
                      <bdi>{displayLabel}</bdi>
                    </Link>
                  ) : (
                    <span title={displayLabel} className="font-semibold text-ink truncate">
                      <bdi>{displayLabel}</bdi>
                    </span>
                  )}
                  <span className="text-ink-muted font-semibold tabular-nums shrink-0">
                    {formatPersianNumber(item.count)} متن
                    {item.pages > 0 ? ` · ${formatPersianNumber(item.pages)} ص` : ''}
                  </span>
                </div>
                <div className="h-2 w-full rounded-full bg-subtle dark:bg-canvas/70 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-accent transition-all duration-300"
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

export function LibraryKpiStrip({
  totals,
  scopeLabel,
}: {
  totals: LibraryAnalyticsReport['totals'];
  scopeLabel: string;
}) {
  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 print-avoid-break">
      <div className="surface-card rounded-xl p-4 flex flex-col justify-between gap-2">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-medium text-ink-muted">نمایشنامه‌های خوانده‌شده</span>
          <CheckCircle2 className="w-4 h-4 text-accent shrink-0" strokeWidth={1.75} aria-hidden="true" />
        </div>
        <p className="text-xl sm:text-2xl font-extrabold text-ink min-w-0 break-words tabular-nums">
          {formatPersianNumber(totals.playsRead)}
        </p>
        <p className="text-xs text-ink-muted tabular-nums">
          {totals.currentlyReading > 0
            ? `در حال خواندن: ${formatPersianNumber(totals.currentlyReading)} متن`
            : scopeLabel}
        </p>
      </div>

      <div className="surface-card rounded-xl p-4 flex flex-col justify-between gap-2">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-medium text-ink-muted">صفحات خوانده‌شده</span>
          <BookOpen className="w-4 h-4 text-accent shrink-0" strokeWidth={1.75} aria-hidden="true" />
        </div>
        <p className="text-xl sm:text-2xl font-extrabold text-ink min-w-0 break-words tabular-nums">
          {formatPersianNumber(totals.pagesRead)}
        </p>
        <p className="text-xs text-ink-muted tabular-nums">
          {totals.avgPagesPerPlay !== null
            ? `میانگین ${formatPersianNumber(totals.avgPagesPerPlay)} صفحه در هر متن`
            : 'بر اساس نسخه‌های دارای تعداد صفحه'}
        </p>
      </div>

      <div className="surface-card rounded-xl p-4 flex flex-col justify-between gap-2">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-medium text-ink-muted">میانگین مطالعهٔ ماهانه</span>
          <TrendingUp className="w-4 h-4 text-accent shrink-0" strokeWidth={1.75} aria-hidden="true" />
        </div>
        <p className="text-xl sm:text-2xl font-extrabold text-ink min-w-0 break-words tabular-nums">
          {totals.playsPerMonthAvg !== null ? formatPersianNumber(totals.playsPerMonthAvg) : '۰'}
        </p>
        <p
          title={
            totals.busiestMonth
              ? `پرمطالعه‌ترین ماه: ${totals.busiestMonth.label} (${formatPersianNumber(totals.busiestMonth.plays)})`
              : undefined
          }
          className="text-xs text-ink-muted tabular-nums truncate"
        >
          {totals.busiestMonth
            ? `پرمطالعه‌ترین ماه: ${totals.busiestMonth.label} (${formatPersianNumber(totals.busiestMonth.plays)})`
            : totals.avgDaysPerPlay !== null
              ? `میانگین مدت: ${formatPersianNumber(totals.avgDaysPerPlay)} روز`
              : 'متن در ماه'}
        </p>
      </div>

      <div className="surface-card rounded-xl p-4 flex flex-col justify-between gap-2">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-medium text-ink-muted">تنوع مطالعاتی</span>
          <Feather className="w-4 h-4 text-accent shrink-0" strokeWidth={1.75} aria-hidden="true" />
        </div>
        <p className="text-xl sm:text-2xl font-extrabold text-ink min-w-0 break-words tabular-nums">
          {formatPersianNumber(totals.uniquePlaywrights)}
        </p>
        <p className="text-xs text-ink-muted tabular-nums">
          نویسندهٔ یکتا · {formatPersianNumber(totals.uniqueLanguages)} زبان
        </p>
      </div>
    </div>
  );
}

export function LibraryActivityCharts({
  monthly,
  yearly,
  selectedYear,
  metric,
  highlightedMonthKey,
  onMetricChange,
  onMonthClick,
  onSelectYear,
}: {
  monthly: LibraryAnalyticsReport['monthly'];
  yearly: LibraryAnalyticsReport['yearly'];
  selectedYear: number | 'all';
  metric: StatsMetricMode;
  highlightedMonthKey: string | null;
  onMetricChange: (metric: StatsMetricMode) => void;
  onMonthClick: (monthNum: number) => void;
  onSelectYear: (year: number) => void;
}) {
  const maxMonthlyValue = useMemo(() => {
    const m = monthly.reduce(
      (acc, pt) => Math.max(acc, metric === 'plays' ? pt.plays : pt.pages),
      0
    );
    return Math.max(1, m);
  }, [monthly, metric]);

  const maxYearlyValue = useMemo(() => {
    const m = yearly.reduce(
      (acc, pt) => Math.max(acc, metric === 'plays' ? pt.plays : pt.pages),
      0
    );
    return Math.max(1, m);
  }, [yearly, metric]);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 print-avoid-break">
      {/* Monthly 12-Month Solar Chart */}
      <section
        className={`surface-card rounded-xl p-5 space-y-4 ${
          yearly.length >= 2 ? 'lg:col-span-2' : 'lg:col-span-3'
        }`}
        aria-labelledby="monthly-chart-heading"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 id="monthly-chart-heading" className="text-sm sm:text-base font-bold text-ink flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-accent shrink-0" strokeWidth={1.75} aria-hidden="true" />
              <span>
                {selectedYear === 'all'
                  ? 'توزیع ماهانهٔ مطالعه (مجموع همهٔ سال‌ها)'
                  : `نمودار ماهانهٔ مطالعه در سال ${formatPersianYear(selectedYear)}`}
              </span>
            </h3>
            {typeof selectedYear === 'number' && (
              <p className="text-xs text-ink-muted mt-0.5 print:hidden">
                برای مشاهدهٔ فهرست متون هر ماه در دفترچهٔ زمانی، روی ستون آن کلیک کنید.
              </p>
            )}
          </div>

          <div
            role="group"
            aria-label="واحد نمودار"
            className="inline-flex items-center rounded-lg bg-subtle dark:bg-canvas/75 border border-border p-1 gap-0.5 text-xs font-semibold print:hidden"
          >
            <button
              type="button"
              aria-pressed={metric === 'plays'}
              onClick={() => onMetricChange('plays')}
              className={`min-h-[44px] sm:min-h-[34px] px-3 py-1 rounded-md transition-colors cursor-pointer ${
                metric === 'plays' ? 'bg-surface dark:bg-elevated text-ink shadow-xs' : 'text-ink-muted hover:text-ink'
              }`}
            >
              تعداد متن
            </button>
            <button
              type="button"
              aria-pressed={metric === 'pages'}
              onClick={() => onMetricChange('pages')}
              className={`min-h-[44px] sm:min-h-[34px] px-3 py-1 rounded-md transition-colors cursor-pointer ${
                metric === 'pages' ? 'bg-surface dark:bg-elevated text-ink shadow-xs' : 'text-ink-muted hover:text-ink'
              }`}
            >
              تعداد صفحه
            </button>
          </div>
        </div>

        <div className="grid grid-cols-6 sm:grid-cols-12 gap-2 pt-2 items-end">
          {monthly.map((pt) => {
            const val = metric === 'plays' ? pt.plays : pt.pages;
            const heightPct = val > 0 ? Math.max(10, Math.round((val / maxMonthlyValue) * 100)) : 0;
            const clickable = typeof selectedYear === 'number' && pt.plays > 0;
            const monthKey =
              typeof selectedYear === 'number'
                ? `${selectedYear}-${String(pt.month).padStart(2, '0')}`
                : '';
            const isHighlighted = Boolean(monthKey && highlightedMonthKey === monthKey);

            return (
              <button
                key={pt.month}
                type="button"
                disabled={!clickable}
                onClick={() => clickable && onMonthClick(pt.month)}
                title={`${pt.label}: ${formatPersianNumber(pt.plays)} متن (${formatPersianNumber(pt.pages)} صفحه)`}
                aria-label={`${pt.label}: ${formatPersianNumber(pt.plays)} نمایشنامه و ${formatPersianNumber(pt.pages)} صفحه`}
                className={`group flex flex-col items-center gap-1.5 rounded-lg p-1 transition-colors ${
                  clickable ? 'cursor-pointer hover:bg-subtle/70' : 'cursor-default'
                } ${isHighlighted ? 'bg-accent-soft/60' : ''}`}
              >
                <span className="text-xs font-bold text-ink tabular-nums min-h-[16px]">
                  {val > 0 ? formatPersianNumber(val) : ''}
                </span>
                <div className="w-full max-w-[26px] h-28 rounded-t-md bg-subtle/80 dark:bg-canvas/65 flex items-end overflow-hidden">
                  <div
                    className={`w-full rounded-t-md transition-all duration-300 ${
                      val > 0 ? 'bg-accent group-hover:bg-accent-hover' : 'bg-transparent'
                    }`}
                    style={{ height: `${heightPct}%` }}
                  />
                </div>
                <span className="text-xs font-medium text-ink-muted truncate max-w-full" title={pt.label}>
                  {pt.label}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Yearly Comparison Chart (when >= 2 Solar years exist) */}
      {yearly.length >= 2 && (
        <section className="surface-card rounded-xl p-5 space-y-4" aria-labelledby="yearly-chart-heading">
          <h3 id="yearly-chart-heading" className="text-sm sm:text-base font-bold text-ink flex items-center gap-2">
            <Calendar className="w-4 h-4 text-accent shrink-0" strokeWidth={1.75} aria-hidden="true" />
            <span>مقایسهٔ سالانه</span>
          </h3>
          <ul className="space-y-3">
            {[...yearly].reverse().map((yr) => {
              const val = metric === 'plays' ? yr.plays : yr.pages;
              const pct =
                val > 0 ? Math.max(8, Math.min(100, Math.round((val / maxYearlyValue) * 100))) : 0;
              const isActiveYear = selectedYear === yr.solarYear;

              return (
                <li key={yr.solarYear}>
                  <button
                    type="button"
                    aria-labelledby={`yearly-stat-label-${yr.solarYear}`}
                    onClick={() => onSelectYear(yr.solarYear)}
                    className={`w-full min-h-[44px] sm:min-h-0 text-start space-y-1 p-1.5 -m-1.5 rounded-lg transition-colors cursor-pointer ${
                      isActiveYear ? 'bg-accent-soft/60' : 'hover:bg-subtle/60'
                    }`}
                  >
                    <span
                      id={`yearly-stat-label-${yr.solarYear}`}
                      className="flex items-center justify-between gap-2 text-xs tabular-nums"
                    >
                      <span className="font-bold text-ink">سال {formatPersianYear(yr.solarYear)}</span>
                      <span className="text-ink-muted font-semibold">
                        {formatPersianNumber(yr.plays)} متن
                        {yr.pages > 0 ? ` · ${formatPersianNumber(yr.pages)} ص` : ''}
                      </span>
                    </span>
                    <span className="block h-2 w-full rounded-full bg-subtle dark:bg-canvas/70 overflow-hidden" aria-hidden="true">
                      <span
                        className="block h-full rounded-full bg-accent transition-all duration-300"
                        style={{ width: `${pct}%` }}
                      />
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </div>
  );
}

export function LibraryRankingsGrid({ report }: { report: LibraryAnalyticsReport }) {
  const originTotal = report.originBreakdown.farsiOriginal + report.originBreakdown.translated;
  const farsiPct =
    originTotal > 0 ? Math.round((report.originBreakdown.farsiOriginal / originTotal) * 100) : null;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
      <RankingBarCard
        title="پرتکرارترین نمایشنامه‌نویسان خوانده‌شده"
        icon={Feather}
        items={report.topPlaywrights}
        getLink={(item) => `/person/${encodeURIComponent(item.label)}`}
      />

      <RankingBarCard
        title="پرتکرارترین مترجمان خوانده‌شده"
        icon={Languages}
        items={report.topTranslators}
        getLink={(item) => `/person/${encodeURIComponent(item.label)}`}
        emptyMessage="متن ترجمه‌شده‌ای در این بازه ثبت نشده است."
      />

      <RankingBarCard
        title="پرتکرارترین ناشران"
        icon={Building2}
        items={report.topPublishers}
        getLink={(item) => `/publishers/${encodeURIComponent(item.label)}`}
      />

      <RankingBarCard
        title="زبان‌های مبدأ خوانده‌شده"
        icon={Globe}
        items={report.byLanguage}
        formatLabel={(code) => getSourceLanguageLabel(code)}
        getLink={(item) => `/works?lang=${encodeURIComponent(item.label)}`}
        summary={
          farsiPct !== null ? (
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-ink-muted bg-subtle/60 dark:bg-canvas/55 rounded-lg px-3 py-2 tabular-nums">
              <span>
                تألیفی فارسی:{' '}
                <strong className="font-bold text-ink">
                  {formatPersianNumber(report.originBreakdown.farsiOriginal)}
                </strong>{' '}
                ({formatPersianNumber(farsiPct)}٪)
              </span>
              <span>
                ترجمه:{' '}
                <strong className="font-bold text-ink">
                  {formatPersianNumber(report.originBreakdown.translated)}
                </strong>{' '}
                ({formatPersianNumber(100 - farsiPct)}٪)
              </span>
            </div>
          ) : null
        }
      />
    </div>
  );
}
