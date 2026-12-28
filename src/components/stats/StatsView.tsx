import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  BarChart3,
  BookOpen,
  Building2,
  Feather,
  Globe,
  History,
  Languages,
  Library,
  RotateCcw,
} from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { usePageMeta } from '../../hooks/usePageMeta';
import { formatPersianNumber, formatPersianYear, formatWrittenYear } from '../../utils/bilingual';
import { getSourceLanguageLabel } from '../../constants/editionConstants';
import { parseDecadeStartYear } from '../../utils/theaterTimeline';
import PersianTheaterTimeline from './PersianTheaterTimeline';

export interface StatBucket {
  key?: string;
  label: string;
  count: number;
  min_year?: number | null;
  max_year?: number | null;
}

export interface WrittenYearSummary {
  works_with_year: number;
  total_works: number;
  earliest_year_greg: number | null;
  latest_year_greg: number | null;
}

export interface CatalogStats {
  totals: {
    editions: number;
    works: number;
    books: number;
    playwrights: number;
    translators: number;
    publishers: number;
  };
  by_language: StatBucket[];
  by_decade: StatBucket[];
  by_written_period?: StatBucket[];
  by_written_decade_solar?: StatBucket[];
  written_year_summary?: WrittenYearSummary | null;
  top_publishers: StatBucket[];
  top_playwrights: StatBucket[];
  top_translators: StatBucket[];
}

async function fetchCatalogStats(): Promise<CatalogStats> {
  if (!supabase) {
    throw new Error('اتصال به پایگاه داده برقرار نیست.');
  }

  const { data, error } = await supabase.rpc('get_catalog_stats');
  if (error) throw error;
  if (!data) {
    throw new Error('پاسخی از سرویس آمار دریافت نشد.');
  }

  return data as CatalogStats;
}

function formatDecadeLabel(label: string): string {
  return label.replace(/\d+/g, (digits) => formatPersianYear(digits));
}

function buildWrittenYearSearchLink(
  item: StatBucket,
  calendar: 'gregorian' | 'solar'
): string | null {
  const params = new URLSearchParams();
  params.set('grouped', '1');
  if (calendar === 'solar') {
    params.set('wycal', 'solar');
  }
  let hasBound = false;
  if (item.min_year !== null && item.min_year !== undefined) {
    params.set('wymin', String(item.min_year));
    hasBound = true;
  }
  if (item.max_year !== null && item.max_year !== undefined) {
    params.set('wymax', String(item.max_year));
    hasBound = true;
  }
  if (!hasBound) return null;
  return `/works?${params.toString()}`;
}

function buildPublicationDecadeLink(item: StatBucket): string | null {
  let minYear = item.min_year;
  let maxYear = item.max_year;

  if (minYear == null || maxYear == null) {
    const dec = parseDecadeStartYear(item);
    if (dec === null) return null;
    minYear = dec;
    maxYear = dec + 9;
  }

  const params = new URLSearchParams();
  params.set('ymin', String(minYear));
  params.set('ymax', String(maxYear));
  return `/works?${params.toString()}`;
}

function BarListCard({
  title,
  icon: Icon,
  items,
  formatLabel,
  getLink,
  headerAction,
  summary,
  emptyMessage = 'داده‌ای برای نمایش وجود ندارد.',
}: {
  title: string;
  icon: React.ComponentType<{ className?: string; strokeWidth?: number; 'aria-hidden'?: boolean }>;
  items: StatBucket[];
  formatLabel?: (label: string) => string;
  getLink?: (item: StatBucket) => string | null;
  headerAction?: React.ReactNode;
  summary?: React.ReactNode;
  emptyMessage?: string;
}) {
  const max = items.reduce((m, item) => Math.max(m, item.count), 1);

  return (
    <section className="surface-card rounded-xl p-4 sm:p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-base font-bold text-ink flex items-center gap-2">
          <Icon className="w-4 h-4 text-accent shrink-0" strokeWidth={1.75} aria-hidden={true} />
          <span>{title}</span>
        </h2>
        {headerAction}
      </div>

      {summary}

      {items.length === 0 ? (
        <p className="text-xs text-ink-muted py-4 text-center">{emptyMessage}</p>
      ) : (
        <ul className="space-y-2.5">
          {items.map((item) => {
            const pct =
              item.count > 0 ? Math.max(4, Math.min(100, Math.round((item.count / max) * 100))) : 0;
            const displayLabel = formatLabel ? formatLabel(item.label) : item.label;
            const href = getLink ? getLink(item) : null;

            const rowContent = (
              <>
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span
                    title={displayLabel}
                    className="font-semibold text-ink group-hover:text-accent group-hover:underline truncate"
                  >
                    <bdi>{displayLabel}</bdi>
                  </span>{' '}
                  <span className="text-ink-muted font-semibold tabular-nums shrink-0">
                    {formatPersianNumber(item.count)}
                  </span>
                </div>
                <div className="h-2 w-full rounded-full bg-subtle dark:bg-canvas/85 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-accent transition-all duration-300"
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </>
            );

            return (
              <li key={item.key || item.label}>
                {href ? (
                  <Link
                    to={href}
                    className="group flex flex-col justify-center gap-1.5 min-h-[44px] py-1.5 px-2 -mx-2 rounded-lg hover:bg-subtle/60 dark:hover:bg-elevated/70 transition-colors"
                  >
                    {rowContent}
                  </Link>
                ) : (
                  <div className="flex flex-col justify-center gap-1.5 min-h-[40px] py-1">
                    {rowContent}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

export default function StatsView() {
  usePageMeta({
    title: 'آمار و نمودارهای کاتالوگ',
    description:
      'نمای کلی آماری از نمایشنامه‌های فارسی، زمان نگارش، زبان‌های مبدأ، دهه‌های انتشار، ناشران و نمایشنامه‌نویسان.',
  });

  const [writtenViewMode, setWrittenViewMode] = useState<'historical' | 'solar'>('historical');

  const { data: stats, isLoading, isError, refetch } = useQuery<CatalogStats>({
    queryKey: ['catalog_stats'],
    queryFn: fetchCatalogStats,
    staleTime: 5 * 60 * 1000,
  });

  const kpiCards = stats
    ? [
        { label: 'نمایشنامه‌ها و نسخه‌ها', value: stats.totals.editions, Icon: BookOpen, to: '/works' },
        { label: 'آثار متمایز', value: stats.totals.works, Icon: Feather, to: '/works' },
        { label: 'کتاب‌های ثبت‌شده', value: stats.totals.books, Icon: Library, to: '/works?view=books' },
        { label: 'نمایشنامه‌نویسان', value: stats.totals.playwrights, Icon: Feather, to: '/people' },
        { label: 'مترجمان', value: stats.totals.translators, Icon: Languages, to: '/people?tab=translator' },
        { label: 'ناشران', value: stats.totals.publishers, Icon: Building2, to: '/publishers' },
      ]
    : [];

  const writtenPeriodItems = stats?.by_written_period ?? [];
  const writtenSolarDecadeItems = stats?.by_written_decade_solar ?? [];
  const writtenSummary = stats?.written_year_summary ?? null;
  const writtenCoveragePct =
    writtenSummary && writtenSummary.total_works > 0
      ? Math.min(100, Math.max(0, Math.round((writtenSummary.works_with_year / writtenSummary.total_works) * 100)))
      : null;

  return (
    <main className="space-y-6" dir="rtl">
      <div className="surface-card rounded-xl p-4 sm:p-6">
        <h1 className="text-xl sm:text-2xl font-bold text-ink flex items-center gap-2">
          <BarChart3 className="w-6 h-6 text-accent shrink-0" strokeWidth={1.75} aria-hidden="true" />
          <span>آمار، گاه‌شمار و نمودارهای کاتالوگ</span>
        </h1>
        <p className="text-sm text-ink-muted mt-1 leading-relaxed">
          نمای کلی از گستردگی بانک اطلاعات نمایشنامه‌های فارسی و گاه‌شمار دوره‌های نمایشنامه‌نویسی، چاپ و اجرا بر اساس زبان اصلی، زمان نگارش، ناشران و پدیدآورندگان
        </p>
      </div>

      {isError && (
        <div role="alert" className="surface-card p-4 sm:p-5 rounded-xl border-danger/40 dark:border-danger/55 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <p className="text-sm text-danger">خطا در بارگذاری آمار کاتالوگ. لطفاً دوباره تلاش کنید.</p>
          <button
            type="button"
            onClick={() => refetch()}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 min-h-[44px] sm:min-h-[40px] px-4 py-2 rounded-lg bg-accent text-accent-fg text-xs font-semibold cursor-pointer shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5 icon-mirror" strokeWidth={1.75} aria-hidden="true" />
            <span>تلاش مجدد</span>
          </button>
        </div>
      )}

      {isLoading ? (
        <div className="space-y-6" role="status" aria-live="polite">
          <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-3">
            {Array.from({ length: 6 }).map((_, idx) => (
              <div key={idx} className="h-24 surface-card rounded-xl animate-pulse" />
            ))}
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {Array.from({ length: 6 }).map((_, idx) => (
              <div key={idx} className="h-64 surface-card rounded-xl animate-pulse" />
            ))}
          </div>
        </div>
      ) : stats ? (
        <>
          {/* KPI Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-3">
            {kpiCards.map(({ label, value, Icon, to }) => {
              const formattedValue = formatPersianNumber(value);
              return (
                <Link
                  key={label}
                  to={to}
                  className="surface-card surface-card-interactive rounded-xl p-4 flex flex-col justify-between gap-2 min-w-0"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-ink-muted">{label}</span>
                    <Icon className="w-4 h-4 text-accent shrink-0" strokeWidth={1.75} aria-hidden="true" />
                  </div>
                  <p
                    title={formattedValue}
                    className="text-xl sm:text-2xl font-extrabold text-ink tabular-nums min-w-0 break-words"
                  >
                    {formattedValue}
                  </p>
                </Link>
              );
            })}
          </div>

          {/* Interactive Visual Timeline of Persian Theater Eras & Stagings */}
          <PersianTheaterTimeline
            writtenSolarDecades={writtenSolarDecadeItems}
            publicationDecades={stats.by_decade}
          />

          {/* Charts Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <BarListCard
              title="تفکیک زبان اصلی آثار"
              icon={Globe}
              items={stats.by_language}
              formatLabel={(code) => getSourceLanguageLabel(code)}
              getLink={(item) => `/works?lang=${encodeURIComponent(item.label)}`}
            />

            <BarListCard
              title="پراکندگی زمان نگارش آثار"
              icon={History}
              items={writtenViewMode === 'historical' ? writtenPeriodItems : writtenSolarDecadeItems}
              formatLabel={writtenViewMode === 'solar' ? formatDecadeLabel : undefined}
              getLink={(item) =>
                buildWrittenYearSearchLink(item, writtenViewMode === 'solar' ? 'solar' : 'gregorian')
              }
              emptyMessage={
                writtenViewMode === 'solar'
                  ? 'اثری با تاریخ نگارش شمسی ثبت نشده است.'
                  : 'داده‌ای برای زمان نگارش آثار در دسترس نیست.'
              }
              headerAction={
                <div
                  role="group"
                  aria-label="نحوهٔ نمایش زمان نگارش"
                  className="grid grid-cols-2 w-full sm:w-auto sm:inline-flex items-center rounded-lg bg-subtle dark:bg-canvas/75 border border-border p-1 text-xs font-semibold gap-1"
                >
                  <button
                    type="button"
                    aria-pressed={writtenViewMode === 'historical'}
                    onClick={() => setWrittenViewMode('historical')}
                    className={`min-h-[44px] sm:min-h-[36px] px-3 py-1.5 rounded-md transition-colors cursor-pointer text-center ${
                      writtenViewMode === 'historical'
                        ? 'bg-surface dark:bg-elevated text-accent shadow-xs'
                        : 'text-ink-muted hover:text-ink'
                    }`}
                  >
                    دوره‌های تاریخی
                  </button>
                  <button
                    type="button"
                    aria-pressed={writtenViewMode === 'solar'}
                    onClick={() => setWrittenViewMode('solar')}
                    className={`min-h-[44px] sm:min-h-[36px] px-3 py-1.5 rounded-md transition-colors cursor-pointer text-center ${
                      writtenViewMode === 'solar'
                        ? 'bg-surface dark:bg-elevated text-accent shadow-xs'
                        : 'text-ink-muted hover:text-ink'
                    }`}
                  >
                    دههٔ نگارش (شمسی)
                  </button>
                </div>
              }
              summary={
                writtenSummary && writtenSummary.works_with_year > 0 ? (
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-ink-muted tabular-nums bg-subtle/60 dark:bg-canvas/55 border border-border/60 rounded-lg px-3 py-2">
                    <span>
                      <strong className="font-bold text-ink">
                        {formatPersianNumber(writtenSummary.works_with_year)}
                      </strong>{' '}
                      از {formatPersianNumber(writtenSummary.total_works)} اثر دارای سال نگارش
                      {writtenCoveragePct !== null && (
                        <> ({formatPersianNumber(writtenCoveragePct)}٪)</>
                      )}
                    </span>
                    {writtenSummary.earliest_year_greg !== null &&
                      writtenSummary.latest_year_greg !== null && (
                        <span>
                          بازه: {formatWrittenYear(writtenSummary.earliest_year_greg, null, 'gregorian')} تا{' '}
                          {formatWrittenYear(writtenSummary.latest_year_greg, null, 'gregorian')}
                        </span>
                      )}
                  </div>
                ) : null
              }
            />

            <BarListCard
              title="پراکندگی دههٔ چاپ در ایران (شمسی)"
              icon={BarChart3}
              items={stats.by_decade}
              formatLabel={formatDecadeLabel}
              getLink={buildPublicationDecadeLink}
            />

            <BarListCard
              title="پرتکرارترین ناشران"
              icon={Building2}
              items={stats.top_publishers}
              getLink={(item) => `/publishers/${encodeURIComponent(item.label)}`}
            />

            <BarListCard
              title="پرتکرارترین نمایشنامه‌نویسان"
              icon={Feather}
              items={stats.top_playwrights}
              getLink={(item) => `/person/${encodeURIComponent(item.label)}`}
            />

            {stats.top_translators.length > 0 && (
              <BarListCard
                title="پرتکرارترین مترجمان"
                icon={Languages}
                items={stats.top_translators}
                getLink={(item) => `/person/${encodeURIComponent(item.label)}`}
              />
            )}
          </div>
        </>
      ) : null}
    </main>
  );
}
