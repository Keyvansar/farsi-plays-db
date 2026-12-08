import React from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  BarChart3,
  BookOpen,
  Building2,
  Feather,
  Globe,
  Languages,
  Library,
  RotateCcw,
} from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { usePageMeta } from '../../hooks/usePageMeta';
import { formatPersianNumber } from '../../utils/bilingual';
import { getSourceLanguageLabel } from '../../constants/editionConstants';

interface StatBucket {
  label: string;
  count: number;
}

interface CatalogStats {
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
  top_publishers: StatBucket[];
  top_playwrights: StatBucket[];
  top_translators: StatBucket[];
}

async function fetchCatalogStats(): Promise<CatalogStats> {
  if (!supabase) {
    throw new Error('اتصال به پایگاه داده برقرار نیست.');
  }

  const { data, error } = await supabase.rpc('get_catalog_stats');
  if (!error && data) {
    return data as CatalogStats;
  }

  // Graceful fallback if get_catalog_stats migration hasn't been applied yet
  const { data: rows, error: fbErr } = await supabase
    .from('farsi_editions')
    .select('id, work_id, book_id, publisher, publication_year_solar, translator_fa, works(source_language, playwright_fa)')
    .limit(5000);

  if (fbErr) throw fbErr;

  const worksSet = new Set<string>();
  const booksSet = new Set<string>();
  const pwCount = new Map<string, number>();
  const trCount = new Map<string, number>();
  const pubCount = new Map<string, number>();
  const langCount = new Map<string, number>();
  const decCount = new Map<string, number>();

  for (const row of (rows || []) as Array<Record<string, unknown>>) {
    if (row.work_id) worksSet.add(String(row.work_id));
    if (row.book_id) booksSet.add(String(row.book_id));

    const pub = typeof row.publisher === 'string' ? row.publisher.trim() : '';
    if (pub) pubCount.set(pub, (pubCount.get(pub) || 0) + 1);

    const yr = typeof row.publication_year_solar === 'number' ? row.publication_year_solar : null;
    if (yr && yr >= 1300 && yr <= 1499) {
      const decade = Math.floor(yr / 10) * 10;
      const label = `دههٔ ${formatPersianNumber(decade)}`;
      decCount.set(label, (decCount.get(label) || 0) + 1);
    }

    const work = row.works as { source_language?: string; playwright_fa?: string[] } | null;
    if (work?.source_language) {
      langCount.set(work.source_language, (langCount.get(work.source_language) || 0) + 1);
    }
    for (const pw of work?.playwright_fa || []) {
      if (pw) pwCount.set(pw, (pwCount.get(pw) || 0) + 1);
    }
    for (const tr of (row.translator_fa as string[]) || []) {
      if (tr) trCount.set(tr, (trCount.get(tr) || 0) + 1);
    }
  }

  const topN = (map: Map<string, number>, n: number): StatBucket[] =>
    [...map.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, n)
      .map(([label, count]) => ({ label, count }));

  return {
    totals: {
      editions: (rows || []).length,
      works: worksSet.size,
      books: booksSet.size,
      playwrights: pwCount.size,
      translators: trCount.size,
      publishers: pubCount.size,
    },
    by_language: topN(langCount, 10),
    by_decade: [...decCount.entries()]
      .sort((a, b) => a[0].localeCompare(b[0], 'fa'))
      .map(([label, count]) => ({ label, count })),
    top_publishers: topN(pubCount, 10),
    top_playwrights: topN(pwCount, 10),
    top_translators: topN(trCount, 10),
  };
}

function BarListCard({
  title,
  icon: Icon,
  items,
  formatLabel,
  getLink,
}: {
  title: string;
  icon: React.ComponentType<{ className?: string; strokeWidth?: number; 'aria-hidden'?: boolean }>;
  items: StatBucket[];
  formatLabel?: (label: string) => string;
  getLink?: (label: string) => string;
}) {
  const max = items.reduce((m, item) => Math.max(m, item.count), 1);

  return (
    <section className="surface-card rounded-xl p-5 space-y-4">
      <h2 className="text-base font-bold text-ink flex items-center gap-2">
        <Icon className="w-4 h-4 text-accent shrink-0" strokeWidth={1.75} aria-hidden={true} />
        <span>{title}</span>
      </h2>

      {items.length === 0 ? (
        <p className="text-xs text-ink-muted py-4 text-center">داده‌ای برای نمایش وجود ندارد.</p>
      ) : (
        <ul className="space-y-2.5">
          {items.map((item) => {
            const pct = Math.max(4, Math.round((item.count / max) * 100));
            const displayLabel = formatLabel ? formatLabel(item.label) : item.label;
            const href = getLink ? getLink(item.label) : null;

            return (
              <li key={item.label} className="space-y-1">
                <div className="flex items-center justify-between gap-2 text-xs">
                  {href ? (
                    <Link to={href} className="font-semibold text-ink hover:text-accent hover:underline truncate">
                      <bdi>{displayLabel}</bdi>
                    </Link>
                  ) : (
                    <span className="font-semibold text-ink truncate">
                      <bdi>{displayLabel}</bdi>
                    </span>
                  )}
                  <span className="text-ink-muted font-semibold tabular-nums shrink-0">
                    {formatPersianNumber(item.count)}
                  </span>
                </div>
                <div className="h-2 w-full rounded-full bg-subtle overflow-hidden">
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

export default function StatsView() {
  usePageMeta({
    title: 'آمار و نمودارهای کاتالوگ',
    description: 'نمای کلی آماری از نمایشنامه‌های فارسی، زبان‌های مبدأ، دهه‌های انتشار، ناشران و نمایشنامه‌نویسان.',
  });

  const { data: stats, isLoading, isError, refetch } = useQuery<CatalogStats>({
    queryKey: ['catalog_stats'],
    queryFn: fetchCatalogStats,
    staleTime: 5 * 60 * 1000,
  });

  const kpiCards = stats
    ? [
        { label: 'نمایشنامه‌ها و نسخه‌ها', value: stats.totals.editions, Icon: BookOpen, to: '/' },
        { label: 'آثار متمایز', value: stats.totals.works, Icon: Feather, to: '/' },
        { label: 'کتاب‌های ثبت‌شده', value: stats.totals.books, Icon: Library, to: '/' },
        { label: 'نمایشنامه‌نویسان', value: stats.totals.playwrights, Icon: Feather, to: '/people' },
        { label: 'مترجمان', value: stats.totals.translators, Icon: Languages, to: '/people?tab=translator' },
        { label: 'ناشران', value: stats.totals.publishers, Icon: Building2, to: '/publishers' },
      ]
    : [];

  return (
    <main className="space-y-6" dir="rtl">
      <div className="surface-card rounded-xl p-5 sm:p-6">
        <h1 className="text-xl sm:text-2xl font-bold text-ink flex items-center gap-2">
          <BarChart3 className="w-6 h-6 text-accent shrink-0" strokeWidth={1.75} aria-hidden="true" />
          <span>آمار و نمودارهای کاتالوگ</span>
        </h1>
        <p className="text-sm text-ink-muted mt-1">
          نمای کلی از گستردگی بانک اطلاعات نمایشنامه‌های فارسی بر اساس زبان اصلی، دههٔ انتشار، ناشران و پدیدآورندگان
        </p>
      </div>

      {isError && (
        <div role="alert" className="surface-card p-5 rounded-xl border-danger flex items-center justify-between gap-4">
          <p className="text-sm text-danger">خطا در بارگذاری آمار کاتالوگ. لطفاً دوباره تلاش کنید.</p>
          <button
            type="button"
            onClick={() => refetch()}
            className="inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 rounded-lg bg-accent text-accent-fg text-xs font-semibold cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5 icon-mirror" strokeWidth={1.75} aria-hidden="true" />
            <span>تلاش مجدد</span>
          </button>
        </div>
      )}

      {isLoading ? (
        <div className="space-y-6" role="status" aria-live="polite">
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            {Array.from({ length: 6 }).map((_, idx) => (
              <div key={idx} className="h-24 surface-card rounded-xl animate-pulse" />
            ))}
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {Array.from({ length: 4 }).map((_, idx) => (
              <div key={idx} className="h-64 surface-card rounded-xl animate-pulse" />
            ))}
          </div>
        </div>
      ) : stats ? (
        <>
          {/* KPI Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            {kpiCards.map(({ label, value, Icon, to }) => (
              <Link
                key={label}
                to={to}
                className="surface-card surface-card-interactive rounded-xl p-4 flex flex-col justify-between gap-2"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-ink-muted">{label}</span>
                  <Icon className="w-4 h-4 text-accent shrink-0" strokeWidth={1.75} aria-hidden="true" />
                </div>
                <p className="text-2xl font-extrabold text-ink tabular-nums">
                  {formatPersianNumber(value)}
                </p>
              </Link>
            ))}
          </div>

          {/* Charts Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <BarListCard
              title="تفکیک زبان اصلی آثار"
              icon={Globe}
              items={stats.by_language}
              formatLabel={(code) => getSourceLanguageLabel(code)}
            />

            <BarListCard
              title="پراکندگی دههٔ انتشار (شمسی)"
              icon={BarChart3}
              items={stats.by_decade}
            />

            <BarListCard
              title="پرکارترین ناشران"
              icon={Building2}
              items={stats.top_publishers}
              getLink={(name) => `/publishers/${encodeURIComponent(name)}`}
            />

            <BarListCard
              title="پرکارترین نمایشنامه‌نویسان"
              icon={Feather}
              items={stats.top_playwrights}
              getLink={(name) => `/playwright/${encodeURIComponent(name)}`}
            />
          </div>

          {stats.top_translators.length > 0 && (
            <BarListCard
              title="پرکارترین مترجمان"
              icon={Languages}
              items={stats.top_translators}
              getLink={(name) => `/translator/${encodeURIComponent(name)}`}
            />
          )}
        </>
      ) : null}
    </main>
  );
}
