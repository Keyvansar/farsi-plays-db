import React, { useRef } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  ChevronRight,
  Feather,
  Languages,
  RotateCcw,
  Search,
  SearchX,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useDebouncedValue } from '../../hooks/useDebouncedValue';
import { usePageMeta } from '../../hooks/usePageMeta';
import { useSearchSuggestions } from '../../hooks/useSearchSuggestions';
import { getPersonProfilePath, getPersonRoleLabel } from '../../constants/editionConstants';
import { formatPersianNumber, mirrorHorizontalInRTL } from '../../utils/bilingual';
import { normalizeFarsi } from '../../utils/textUtils';
import DirectorDeskIcon from '../ui/DirectorDeskIcon';
import Pagination from '../search/Pagination';
import type { PersonRole } from '../../types';

type DirectoryRoleTab = 'all' | PersonRole;

const PEOPLE_PAGE_SIZE = 60;

interface PersonDirectoryRow {
  person_name: string;
  latin_names?: string[] | null;
  roles?: PersonRole[] | null;
  work_count: number;
  edition_count: number;
  production_count?: number;
  total_count?: number | null;
}

interface DirectoryQueryResult {
  rows: PersonDirectoryRow[];
  totalCount: number;
  isLegacySchema: boolean;
}

function isMissingPaginatedSignatureError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const code = 'code' in err ? String((err as { code?: unknown }).code || '') : '';
  const msg = 'message' in err ? String((err as { message?: unknown }).message || '').toLowerCase() : '';
  return (
    code === 'PGRST202' ||
    code === '42883' ||
    msg.includes('could not find the function') ||
    msg.includes('schema cache')
  );
}

function normalizeDirectoryRows(
  rawRows: PersonDirectoryRow[],
  role: DirectoryRoleTab
): { rows: PersonDirectoryRow[]; isLegacySchema: boolean } {
  const isLegacySchema = rawRows.length > 0 && rawRows[0].roles === undefined;

  if (isLegacySchema) {
    if (role === 'director') {
      return { rows: [], isLegacySchema: true };
    }
    const inferredRole: PersonRole = role === 'translator' ? 'translator' : 'playwright';
    return {
      rows: rawRows.map((row) => ({
        ...row,
        roles: [inferredRole],
        production_count: 0,
      })),
      isLegacySchema: true,
    };
  }

  return {
    rows: rawRows.map((row) => ({
      ...row,
      roles: Array.isArray(row.roles) ? row.roles : [],
      production_count: Number(row.production_count || 0),
    })),
    isLegacySchema: false,
  };
}

async function fetchPeopleDirectory(
  role: DirectoryRoleTab,
  search: string,
  page: number
): Promise<DirectoryQueryResult> {
  if (!supabase) return { rows: [], totalCount: 0, isLegacySchema: false };
  const cleanSearch = normalizeFarsi(search);
  const offset = Math.max(0, (page - 1) * PEOPLE_PAGE_SIZE);

  const paginatedRes = await supabase.rpc('list_people_directory', {
    p_role: role,
    p_search: cleanSearch,
    p_limit: PEOPLE_PAGE_SIZE,
    p_offset: offset,
  });

  if (!paginatedRes.error) {
    const rawRows = (paginatedRes.data as PersonDirectoryRow[] | null) || [];
    const { rows, isLegacySchema } = normalizeDirectoryRows(rawRows, role);
    const serverTotal =
      rawRows.length > 0 && rawRows[0].total_count != null
        ? Number(rawRows[0].total_count)
        : rows.length;
    return {
      rows,
      totalCount: Number.isFinite(serverTotal) ? serverTotal : rows.length,
      isLegacySchema,
    };
  }

  if (!isMissingPaginatedSignatureError(paginatedRes.error)) {
    throw paginatedRes.error;
  }

  // Fallback for databases that still have the 3-argument list_people_directory RPC
  const fallbackRes = await supabase.rpc('list_people_directory', {
    p_role: role,
    p_search: cleanSearch,
    p_limit: 500,
  });
  if (fallbackRes.error) throw fallbackRes.error;

  const rawRows = (fallbackRes.data as PersonDirectoryRow[] | null) || [];
  const { rows, isLegacySchema } = normalizeDirectoryRows(rawRows, role);
  return {
    rows: rows.slice(offset, offset + PEOPLE_PAGE_SIZE),
    totalCount: rows.length,
    isLegacySchema,
  };
}

type RoleIconComponent = React.ComponentType<{
  className?: string;
  strokeWidth?: number | string;
  'aria-hidden'?: boolean | 'true' | 'false';
}>;

const ROLE_TABS: Array<{ id: DirectoryRoleTab; label: string; Icon: RoleIconComponent }> = [
  { id: 'all', label: 'همه', Icon: Users },
  { id: 'playwright', label: 'نمایشنامه‌نویسان', Icon: Feather },
  { id: 'translator', label: 'مترجمان', Icon: Languages },
  { id: 'director', label: 'کارگردانان', Icon: DirectorDeskIcon },
];

function parseTabParam(raw: string | null): DirectoryRoleTab {
  if (raw === 'playwright' || raw === 'translator' || raw === 'director') return raw;
  return 'all';
}

function parsePageParam(raw: string | null): number {
  if (!raw) return 1;
  const parsed = Number.parseInt(raw, 10);
  return Number.isFinite(parsed) && parsed >= 1 ? parsed : 1;
}

export default function PeopleDirectoryView() {
  const [searchParams, setSearchParams] = useSearchParams();
  const role: DirectoryRoleTab = parseTabParam(searchParams.get('tab'));
  const page = parsePageParam(searchParams.get('page'));
  const searchTerm = searchParams.get('q') ?? '';
  const debouncedSearch = useDebouncedValue(searchTerm, 250);
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  usePageMeta({
    title: 'پدیدآورندگان و هنرمندان',
    description: 'فهرست نمایشنامه‌نویسان، مترجمان و کارگردانان در بانک اطلاعات نمایشنامه‌های فارسی.',
  });

  const updateParams = (
    nextRole: DirectoryRoleTab,
    nextPage: number,
    nextQuery: string,
    replace = true
  ) => {
    const next = new URLSearchParams();
    if (nextRole !== 'all') next.set('tab', nextRole);
    if (nextQuery) next.set('q', nextQuery);
    if (nextPage > 1) next.set('page', String(nextPage));
    setSearchParams(next, { replace });
  };

  const handleTabChange = (nextRole: DirectoryRoleTab) => {
    updateParams(nextRole, 1, searchTerm, true);
  };

  const handleSearchChange = (value: string) => {
    updateParams(role, 1, value, true);
  };

  const handlePageChange = (nextPage: number) => {
    const clamped = Math.max(1, nextPage);
    updateParams(role, clamped, searchTerm, false);
    if (typeof window !== 'undefined' && typeof window.scrollTo === 'function') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleTabKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>, idx: number) => {
    const action = mirrorHorizontalInRTL(e.key, e.currentTarget);
    if (!action) return;
    e.preventDefault();
    const nextIdx =
      action === 'next'
        ? (idx + 1) % ROLE_TABS.length
        : (idx - 1 + ROLE_TABS.length) % ROLE_TABS.length;
    handleTabChange(ROLE_TABS[nextIdx].id);
    tabRefs.current[nextIdx]?.focus();
  };

  const normalizedDebouncedSearch = normalizeFarsi(debouncedSearch);

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['people_directory', role, normalizedDebouncedSearch, page],
    queryFn: () => fetchPeopleDirectory(role, normalizedDebouncedSearch, page),
    staleTime: 60 * 1000,
  });

  const people = data?.rows || [];
  const totalCount = data?.totalCount ?? people.length;
  const totalPages = Math.max(1, Math.ceil(totalCount / PEOPLE_PAGE_SIZE));
  const rangeStart = totalCount === 0 ? 0 : (page - 1) * PEOPLE_PAGE_SIZE + 1;
  const rangeEnd = Math.min(totalCount, (page - 1) * PEOPLE_PAGE_SIZE + people.length);
  const isLegacySchema = Boolean(data?.isLegacySchema);

  const { suggestions } = useSearchSuggestions({
    searchTerm: normalizedDebouncedSearch,
    searchScope: role === 'translator' ? 'translator' : role === 'playwright' ? 'author' : 'all',
    enabled: !isLoading && !error && people.length === 0 && normalizedDebouncedSearch.length >= 2,
    maxResults: 4,
  });

  const countEntityLabel =
    role === 'playwright'
      ? 'نمایشنامه‌نویس'
      : role === 'translator'
        ? 'مترجم'
        : role === 'director'
          ? 'کارگردان'
          : 'پدیدآورنده و هنرمند';

  const searchPlaceholder =
    role === 'playwright'
      ? 'جست‌وجوی نام نمایشنامه‌نویس (فارسی یا لاتین)…'
      : role === 'translator'
        ? 'جست‌وجوی نام مترجم…'
        : role === 'director'
          ? 'جست‌وجوی نام کارگردان…'
          : 'جست‌وجوی نام نمایشنامه‌نویس، مترجم یا کارگردان (فارسی یا لاتین)…';

  return (
    <main className="space-y-6" dir="rtl">
      {/* Header & Tabs */}
      <div className="surface-card rounded-xl p-4 sm:p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-ink flex items-center gap-2">
              <Users className="w-6 h-6 text-accent shrink-0" strokeWidth={1.75} aria-hidden="true" />
              <span>پدیدآورندگان و هنرمندان</span>
            </h1>
            <p className="text-sm text-ink-muted mt-1">
              مرور نمایشنامه‌نویسان، مترجمان و کارگردانان با صفحهٔ یکپارچه برای تمام نقش‌های هر فرد
            </p>
          </div>

          <div
            role="tablist"
            aria-label="فهرست اشخاص"
            className="inline-flex flex-wrap w-full sm:w-auto bg-subtle dark:bg-canvas/75 border border-border p-1 rounded-xl gap-1 shrink-0"
          >
            {ROLE_TABS.map(({ id, label, Icon }, idx) => {
              const active = role === id;
              return (
                <button
                  key={id}
                  ref={(el) => {
                    tabRefs.current[idx] = el;
                  }}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  tabIndex={active ? 0 : -1}
                  onClick={() => handleTabChange(id)}
                  onKeyDown={(e) => handleTabKeyDown(e, idx)}
                  className={`inline-flex items-center justify-center flex-1 sm:flex-initial gap-1.5 min-h-[44px] sm:min-h-[38px] px-3 py-1.5 rounded-lg text-sm font-semibold whitespace-nowrap shrink-0 transition-colors duration-150 cursor-pointer ${
                    active
                      ? 'bg-accent text-accent-fg'
                      : 'text-ink-muted hover:text-ink hover:bg-surface/70 dark:hover:bg-elevated'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                  <span>{label}</span>
                </button>
              );
            })}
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
          <label htmlFor="people-search" className="sr-only">
            {searchPlaceholder}
          </label>
          <input
            id="people-search"
            type="text"
            dir="rtl"
            value={searchTerm}
            onChange={(e) => handleSearchChange(e.target.value)}
            placeholder={searchPlaceholder}
            className="flex-1 min-w-0 h-11 sm:h-9 ps-3 pe-1 bg-transparent text-ink text-start placeholder:text-ink-muted text-sm focus:outline-none focus-visible:outline-none"
          />
          {searchTerm && (
            <>
              <button
                type="button"
                onClick={() => handleSearchChange('')}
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

      {/* Results Count */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-ink-muted tabular-nums">
        <p role="status" aria-live="polite">
          {isLoading
            ? 'در حال بارگذاری فهرست…'
            : normalizedDebouncedSearch
              ? `${formatPersianNumber(totalCount)} ${countEntityLabel} یافت شد`
              : `${formatPersianNumber(totalCount)} ${countEntityLabel}`}
        </p>
        {!isLoading && totalPages > 1 && people.length > 0 && (
          <p className="text-xs text-ink-muted">
            نمایش {formatPersianNumber(rangeStart)} تا {formatPersianNumber(rangeEnd)} از{' '}
            {formatPersianNumber(totalCount)}
          </p>
        )}
      </div>

      {error && (
        <div
          role="alert"
          className="surface-card p-4 sm:p-5 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-danger/35 dark:border-danger/45 bg-danger-soft/50 dark:bg-danger-soft/85"
        >
          <p className="text-sm text-danger">خطا در بارگذاری فهرست. لطفاً دوباره تلاش کنید.</p>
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
            <div key={idx} className="h-24 surface-card rounded-xl animate-pulse p-4" />
          ))}
        </div>
      ) : people.length === 0 ? (
        <div className="surface-card rounded-xl p-8 sm:p-10 text-center space-y-3">
          <div className="w-11 h-11 rounded-full bg-subtle dark:bg-canvas/75 text-ink-muted inline-flex items-center justify-center mx-auto">
            <SearchX className="w-5 h-5" strokeWidth={1.5} aria-hidden="true" />
          </div>
          <p className="text-sm text-ink-muted font-medium">
            {page > 1
              ? 'در این صفحه موردی وجود ندارد.'
              : isLegacySchema && role === 'director'
                ? 'فهرست کارگردانان پس از اجرای مایگریشن یکپارچه‌سازی اشخاص در پایگاه داده فعال می‌شود.'
                : normalizeFarsi(searchTerm)
                  ? 'موردی با این نام یافت نشد.'
                  : `هنوز موردی در بخش ${countEntityLabel} ثبت نشده است.`}
          </p>
          {page > 1 && (
            <button
              type="button"
              onClick={() => handlePageChange(1)}
              className="inline-flex items-center gap-1.5 min-h-[44px] sm:min-h-[36px] px-3.5 py-2 rounded-lg bg-accent-soft text-accent border border-accent/25 dark:border-accent/45 text-xs font-semibold cursor-pointer"
            >
              <span>بازگشت به صفحهٔ اول</span>
            </button>
          )}
          {suggestions.length > 0 && (
            <div className="pt-1 space-y-2 max-w-md mx-auto">
              <p className="text-xs font-semibold text-ink-muted inline-flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-accent" strokeWidth={1.75} aria-hidden="true" />
                <span>آیا منظورتان این نام بود؟</span>
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2">
                {suggestions.map((item) => (
                  <button
                    key={item.suggestion}
                    type="button"
                    onClick={() => handleSearchChange(item.suggestion)}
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
              onClick={() => handleSearchChange('')}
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
            {people.map((person) => {
              const targetUrl = getPersonProfilePath(person.person_name);
              const activeRoles = person.roles && person.roles.length > 0 ? person.roles : [];
              const roleSummary = activeRoles.map((r) => getPersonRoleLabel(r)).join(' · ');

              const countParts: string[] = [];
              if (person.work_count > 0) {
                countParts.push(`${formatPersianNumber(person.work_count)} اثر`);
              }
              if (person.edition_count > 0) {
                countParts.push(`${formatPersianNumber(person.edition_count)} نسخه`);
              }
              if (person.production_count && person.production_count > 0) {
                countParts.push(`${formatPersianNumber(person.production_count)} کارگردانی`);
              }

              return (
                <Link
                  key={person.person_name}
                  to={targetUrl}
                  className="group surface-card surface-card-interactive p-4 rounded-xl flex items-center justify-between gap-3"
                >
                  <div className="min-w-0 space-y-1">
                    <h2
                      title={person.person_name}
                      className="font-bold text-ink group-hover:text-accent transition-colors duration-150 truncate"
                    >
                      <bdi>{person.person_name}</bdi>
                    </h2>
                    {person.latin_names && person.latin_names.length > 0 && (
                      <p
                        title={person.latin_names.join(', ')}
                        className="text-xs text-ink-muted truncate"
                        dir="ltr"
                      >
                        <bdi>{person.latin_names.join(', ')}</bdi>
                      </p>
                    )}
                    {roleSummary && (
                      <p title={roleSummary} className="text-xs font-semibold text-accent truncate">
                        {roleSummary}
                      </p>
                    )}
                    {countParts.length > 0 && (
                      <p className="text-xs text-ink-muted tabular-nums">
                        {countParts.join(' · ')}
                      </p>
                    )}
                  </div>
                  <ChevronRight
                    className="w-4 h-4 text-ink-muted group-hover:text-accent icon-mirror shrink-0 transition-colors duration-150"
                    strokeWidth={1.75}
                    aria-hidden="true"
                  />
                </Link>
              );
            })}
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
