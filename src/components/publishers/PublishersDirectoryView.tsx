import React, { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Building2, ChevronRight, MapPin, RotateCcw, Search, SearchX, Sparkles, X } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useDebouncedValue } from '../../hooks/useDebouncedValue';
import { usePageMeta } from '../../hooks/usePageMeta';
import { useSearchSuggestions } from '../../hooks/useSearchSuggestions';
import { formatPersianNumber, formatPersianYear } from '../../utils/bilingual';
import { matchesFarsiSearch, normalizeFarsi } from '../../utils/textUtils';
import Pagination from '../search/Pagination';

type PublisherSortKey = 'edition_count' | 'book_count' | 'latest_year' | 'name_asc' | 'name_desc';

const PAGE_SIZE = 60;

interface PublisherDirectoryRow {
  publisher_name: string;
  edition_count: number;
  book_count: number;
  latest_year: number | null;
  description: string | null;
  city: string | null;
  founded_year: string | null;
  website_url: string | null;
  total_count?: number | string | null;
}

interface PublishersDirectoryResult {
  items: PublisherDirectoryRow[];
  totalCount: number;
}

const SORT_OPTIONS: Array<{ value: PublisherSortKey; label: string }> = [
  { value: 'edition_count', label: 'پرتعدادترین نمایشنامه‌ها' },
  { value: 'book_count', label: 'بیشترین کتاب‌ها' },
  { value: 'latest_year', label: 'جدیدترین سال چاپ اول' },
  { value: 'name_asc', label: 'نام ناشر (الف ← ی)' },
  { value: 'name_desc', label: 'نام ناشر (ی ← الف)' },
];

async function fetchPublishersDirectory(
  search: string,
  sortBy: PublisherSortKey,
  page: number
): Promise<PublishersDirectoryResult> {
  if (!supabase) return { items: [], totalCount: 0 };

  const { data, error } = await supabase.rpc('get_publishers_directory', {
    search_query: normalizeFarsi(search),
    sort_by: sortBy,
    page_num: page,
    page_size: PAGE_SIZE,
  });

  if (!error && Array.isArray(data)) {
    const rows = data as PublisherDirectoryRow[];
    const totalCount =
      rows.length > 0 ? Number(rows[0].total_count ?? rows.length) : 0;
    return {
      items: rows,
      totalCount: Number.isFinite(totalCount) ? totalCount : rows.length,
    };
  }

  const { data: fallbackRows, error: fbErr } = await supabase
    .from('farsi_editions')
    .select('id, publisher, book_id, publication_year_solar')
    .not('publisher', 'is', null)
    .limit(2000);

  if (fbErr) throw fbErr;

  interface Bucket {
    publisher_name: string;
    edition_count: number;
    bookIds: Set<string>;
    latest_year: number | null;
    description: string | null;
    city: string | null;
    founded_year: string | null;
    website_url: string | null;
  }

  const map = new Map<string, Bucket>();
  const qRaw = search.trim();

  for (const row of (fallbackRows as Array<{
    id: string;
    publisher: string | null;
    book_id: string | null;
    publication_year_solar: number | null;
  }> | null) || []) {
    const raw = (row.publisher || '').trim();
    if (!raw) continue;
    const norm = normalizeFarsi(raw);
    if (qRaw && !matchesFarsiSearch(raw, qRaw)) continue;

    const existing: Bucket = map.get(norm) || {
      publisher_name: raw,
      edition_count: 0,
      bookIds: new Set<string>(),
      latest_year: null,
      description: null,
      city: null,
      founded_year: null,
      website_url: null,
    };
    existing.edition_count += 1;
    if (row.book_id) existing.bookIds.add(row.book_id);
    if (row.publication_year_solar && (!existing.latest_year || row.publication_year_solar > existing.latest_year)) {
      existing.latest_year = row.publication_year_solar;
    }
    map.set(norm, existing);
  }

  const list: PublisherDirectoryRow[] = [...map.values()].map((item) => ({
    publisher_name: item.publisher_name,
    edition_count: item.edition_count,
    book_count: item.bookIds.size,
    latest_year: item.latest_year,
    description: item.description,
    city: item.city,
    founded_year: item.founded_year,
    website_url: item.website_url,
  }));

  list.sort((a, b) => {
    if (sortBy === 'book_count') return (b.book_count - a.book_count) || (b.edition_count - a.edition_count);
    if (sortBy === 'latest_year') return ((b.latest_year || 0) - (a.latest_year || 0)) || (b.edition_count - a.edition_count);
    if (sortBy === 'name_asc') return a.publisher_name.localeCompare(b.publisher_name, 'fa');
    if (sortBy === 'name_desc') return b.publisher_name.localeCompare(a.publisher_name, 'fa');
    return (b.edition_count - a.edition_count) || a.publisher_name.localeCompare(b.publisher_name, 'fa');
  });

  const start = (page - 1) * PAGE_SIZE;
  return {
    items: list.slice(start, start + PAGE_SIZE),
    totalCount: list.length,
  };
}

export default function PublishersDirectoryView() {
  const [searchParams, setSearchParams] = useSearchParams();
  const searchTerm = searchParams.get('q') ?? '';
  const rawPage = Number(searchParams.get('page') || '1');
  const page = Number.isFinite(rawPage) && rawPage >= 1 ? Math.floor(rawPage) : 1;
  const [sortBy, setSortBy] = useState<PublisherSortKey>('edition_count');
  const debouncedSearch = useDebouncedValue(searchTerm, 250);

  usePageMeta({
    title: 'فهرست ناشران',
    description: 'فهرست ناشران نمایشنامه‌های فارسی به همراه آمار آثار و کتاب‌های منتشرشده.',
  });

  const setSearchTerm = (value: string) => {
    const next = new URLSearchParams(searchParams);
    if (value) next.set('q', value);
    else next.delete('q');
    next.delete('page');
    setSearchParams(next, { replace: true });
  };

  const handleSortChange = (nextSort: PublisherSortKey) => {
    setSortBy(nextSort);
    if (searchParams.has('page')) {
      const next = new URLSearchParams(searchParams);
      next.delete('page');
      setSearchParams(next, { replace: true });
    }
  };

  const handlePageChange = (nextPage: number) => {
    const next = new URLSearchParams(searchParams);
    if (nextPage > 1) next.set('page', String(nextPage));
    else next.delete('page');
    setSearchParams(next);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['publishers_directory', debouncedSearch, sortBy, page],
    queryFn: () => fetchPublishersDirectory(debouncedSearch, sortBy, page),
    staleTime: 60 * 1000,
  });

  const publishers = data?.items ?? [];
  const totalCount = data?.totalCount ?? 0;
  const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));

  const normalizedDebouncedSearch = normalizeFarsi(debouncedSearch);
  const { suggestions } = useSearchSuggestions({
    searchTerm: normalizedDebouncedSearch,
    searchScope: 'publisher',
    enabled: !isLoading && !error && totalCount === 0 && normalizedDebouncedSearch.length >= 2,
    maxResults: 4,
  });

  return (
    <main className="space-y-6" dir="rtl">
      {/* Header & Search */}
      <div className="surface-card rounded-xl p-4 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-ink flex items-center gap-2">
              <Building2 className="w-6 h-6 text-accent shrink-0" strokeWidth={1.75} aria-hidden="true" />
              <span>فهرست ناشران</span>
            </h1>
            <p className="text-sm text-ink-muted mt-1">
              مرور انتشارات و ناشران نمایشنامه‌های فارسی و مشاهدهٔ کارنامهٔ نشر هر ناشر
            </p>
          </div>

          <div className="w-full sm:w-auto shrink-0">
            <label htmlFor="publishers-sort" className="sr-only">مرتب‌سازی ناشران</label>
            <select
              id="publishers-sort"
              value={sortBy}
              onChange={(e) => handleSortChange(e.target.value as PublisherSortKey)}
              className="w-full sm:w-auto min-h-[44px] sm:min-h-[40px] px-3 py-2 border border-border-strong rounded-xl bg-surface dark:bg-canvas/65 text-ink text-xs font-semibold focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/25 cursor-pointer"
            >
              {SORT_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Search Input */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            refetch();
          }}
          className="flex items-center gap-1 p-1 border border-border-strong rounded-xl bg-surface dark:bg-canvas/65 focus-within:border-accent focus-within:ring-2 focus-within:ring-accent/25 transition-colors duration-150"
        >
          <label htmlFor="publishers-search" className="sr-only">جست‌وجوی نام ناشر</label>
          <input
            id="publishers-search"
            type="text"
            dir="rtl"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="جست‌وجوی نام نشر یا شهر…"
            className="flex-1 min-w-0 h-11 sm:h-9 ps-3 pe-1 bg-transparent text-ink text-start placeholder:text-ink-muted text-sm focus:outline-none focus-visible:outline-none"
          />
          {searchTerm && (
            <>
              <button
                type="button"
                onClick={() => setSearchTerm('')}
                aria-label="پاک کردن عبارت جست‌وجو"
                title="پاک کردن"
                className="w-11 h-11 sm:w-9 sm:h-9 inline-flex items-center justify-center rounded-lg text-ink-muted hover:text-ink hover:bg-subtle transition-colors duration-150 shrink-0 cursor-pointer"
              >
                <X className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
              </button>
              <span className="h-4 w-px bg-border shrink-0" aria-hidden="true" />
            </>
          )}
          <button
            type="submit"
            aria-label="انجام جست‌وجو"
            title="جست‌وجو"
            className={`w-11 h-11 sm:w-9 sm:h-9 inline-flex items-center justify-center rounded-lg transition-colors duration-150 shrink-0 cursor-pointer ${
              searchTerm
                ? 'bg-accent hover:bg-accent-hover text-accent-fg'
                : 'text-ink-muted hover:text-accent hover:bg-accent-soft'
            }`}
          >
            <Search className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
          </button>
        </form>
      </div>

      {/* Count */}
      <p className="text-sm text-ink-muted tabular-nums" role="status" aria-live="polite">
        {isLoading
          ? 'در حال بارگذاری فهرست ناشران…'
          : totalPages > 1
            ? `${formatPersianNumber(totalCount)} ناشر یافت شد (صفحهٔ ${formatPersianNumber(page)} از ${formatPersianNumber(totalPages)})`
            : `${formatPersianNumber(totalCount)} ناشر یافت شد`}
      </p>

      {error && (
        <div
          role="alert"
          className="surface-card p-4 sm:p-5 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-danger/35 dark:border-danger/45 bg-danger-soft/50 dark:bg-danger-soft/85"
        >
          <p className="text-sm text-danger">خطا در بارگذاری فهرست ناشران. لطفاً دوباره تلاش کنید.</p>
          <button
            type="button"
            onClick={() => refetch()}
            className="inline-flex items-center justify-center gap-1.5 w-full sm:w-auto min-h-[44px] sm:min-h-[36px] px-3 py-1.5 rounded-lg bg-accent hover:bg-accent-hover text-accent-fg text-xs font-semibold cursor-pointer transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5 icon-mirror" strokeWidth={1.75} aria-hidden="true" />
            <span>تلاش مجدد</span>
          </button>
        </div>
      )}

      {/* Grid */}
      {isLoading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4" aria-hidden="true">
          {Array.from({ length: 9 }).map((_, idx) => (
            <div key={idx} className="h-28 surface-card rounded-xl animate-pulse p-4" />
          ))}
        </div>
      ) : publishers.length === 0 ? (
        <div className="surface-card rounded-xl p-8 sm:p-10 text-center space-y-3">
          <div className="w-11 h-11 rounded-full bg-subtle dark:bg-canvas/75 text-ink-muted inline-flex items-center justify-center mx-auto">
            <SearchX className="w-5 h-5" strokeWidth={1.5} aria-hidden="true" />
          </div>
          <p className="text-sm text-ink-muted font-medium">
            {normalizeFarsi(searchTerm) ? 'ناشری با این نام یافت نشد.' : 'هنوز ناشری ثبت نشده است.'}
          </p>
          {suggestions.length > 0 && (
            <div className="pt-1 space-y-2 max-w-md mx-auto">
              <p className="text-xs font-semibold text-ink-muted inline-flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-accent" strokeWidth={1.75} aria-hidden="true" />
                <span>آیا منظورتان این ناشر بود؟</span>
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2">
                {suggestions.map((item) => (
                  <button
                    key={item.suggestion}
                    type="button"
                    onClick={() => setSearchTerm(item.suggestion)}
                    className="min-h-[44px] sm:min-h-[36px] px-3 py-1 rounded-xl border border-border-strong bg-surface dark:bg-elevated hover:border-accent hover:bg-accent-soft text-xs font-semibold text-ink hover:text-accent transition-colors cursor-pointer"
                  >
                    <bdi>{item.suggestion}</bdi>
                  </button>
                ))}
              </div>
            </div>
          )}
          {searchTerm && (
            <button
              type="button"
              onClick={() => setSearchTerm('')}
              className="inline-flex items-center gap-1.5 min-h-[44px] sm:min-h-[36px] px-3.5 py-2 rounded-lg bg-accent-soft text-accent border border-accent/25 dark:border-accent/45 text-xs font-semibold cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5 icon-mirror" strokeWidth={1.75} aria-hidden="true" />
              <span>پاک کردن جست‌وجو</span>
            </button>
          )}
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {publishers.map((pub) => (
              <Link
                key={pub.publisher_name}
                to={`/publishers/${encodeURIComponent(pub.publisher_name)}`}
                className="group surface-card surface-card-interactive p-4 rounded-xl flex items-center justify-between gap-3"
              >
                <div className="min-w-0 space-y-1.5">
                  <h2
                    title={pub.publisher_name}
                    className="font-bold text-ink group-hover:text-accent transition-colors duration-150 truncate"
                  >
                    <bdi>{pub.publisher_name}</bdi>
                  </h2>
                  {pub.city && (
                    <p className="text-xs text-ink-muted inline-flex items-center gap-1">
                      <MapPin className="w-3 h-3 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                      <span><bdi>{pub.city}</bdi></span>
                    </p>
                  )}
                  {pub.description && (
                    <p className="text-xs text-ink-muted line-clamp-2" title={pub.description}>{pub.description}</p>
                  )}
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 pt-1 text-xs text-ink-muted tabular-nums">
                    <span className="font-semibold text-accent">
                      {formatPersianNumber(pub.edition_count)} نمایشنامه
                    </span>
                    {pub.book_count > 0 && (
                      <>
                        <span aria-hidden="true" className="text-border-strong">·</span>
                        <span className="font-medium text-ink">
                          {formatPersianNumber(pub.book_count)} کتاب
                        </span>
                      </>
                    )}
                    {pub.latest_year && (
                      <>
                        <span aria-hidden="true" className="text-border-strong">·</span>
                        <span>تا {formatPersianYear(pub.latest_year)}</span>
                      </>
                    )}
                  </div>
                </div>
                <ChevronRight
                  className="w-4 h-4 text-ink-muted group-hover:text-accent icon-mirror shrink-0 transition-colors duration-150"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
              </Link>
            ))}
          </div>

          <Pagination
            page={page}
            totalPages={totalPages}
            onPageChange={handlePageChange}
          />
        </>
      )}
    </main>
  );
}
