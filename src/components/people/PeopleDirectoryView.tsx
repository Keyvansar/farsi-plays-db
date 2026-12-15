import React, { useState, useRef } from 'react';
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
  type LucideIcon,
} from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useDebouncedValue } from '../../hooks/useDebouncedValue';
import { useSearchSuggestions } from '../../hooks/useSearchSuggestions';
import { formatPersianNumber, mirrorHorizontalInRTL } from '../../utils/bilingual';
import { normalizeFarsi } from '../../utils/textUtils';

type PersonRole = 'playwright' | 'translator';

interface PersonDirectoryRow {
  person_name: string;
  latin_names?: string[] | null;
  work_count: number;
  edition_count: number;
}

async function fetchPeopleDirectory(role: PersonRole, search: string): Promise<PersonDirectoryRow[]> {
  if (!supabase) return [];
  const { data, error } = await supabase.rpc('list_people_directory', {
    p_role: role,
    p_search: normalizeFarsi(search),
    p_limit: 200,
  });
  if (error) throw error;
  return (data as PersonDirectoryRow[] | null) || [];
}

const ROLE_TABS: Array<{ id: PersonRole; label: string; Icon: LucideIcon }> = [
  { id: 'playwright', label: 'نمایشنامه‌نویسان', Icon: Feather },
  { id: 'translator', label: 'مترجمان', Icon: Languages },
];

export default function PeopleDirectoryView() {
  const [searchParams, setSearchParams] = useSearchParams();
  const role: PersonRole = searchParams.get('tab') === 'translator' ? 'translator' : 'playwright';
  const [searchTerm, setSearchTerm] = useState('');
  const debouncedSearch = useDebouncedValue(searchTerm, 250);
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const handleTabChange = (nextRole: PersonRole) => {
    setSearchParams(nextRole === 'translator' ? { tab: 'translator' } : {}, { replace: true });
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

  const { data: people = [], isLoading, error, refetch } = useQuery({
    queryKey: ['people_directory', role, normalizedDebouncedSearch],
    queryFn: () => fetchPeopleDirectory(role, normalizedDebouncedSearch),
    staleTime: 60 * 1000,
  });

  const { suggestions } = useSearchSuggestions({
    searchTerm: normalizedDebouncedSearch,
    searchScope: role === 'translator' ? 'translator' : 'author',
    enabled: !isLoading && !error && people.length === 0 && normalizedDebouncedSearch.length >= 2,
    maxResults: 4,
  });

  return (
    <main className="space-y-6" dir="rtl">
      {/* Header & Tabs */}
      <div className="surface-card rounded-xl p-5 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-ink flex items-center gap-2">
              <Users className="w-6 h-6 text-accent shrink-0" strokeWidth={1.75} aria-hidden="true" />
              <span>فهرست نویسندگان و مترجمان</span>
            </h1>
            <p className="text-sm text-ink-muted mt-1">
              مرور نمایشنامه‌نویسان و مترجمان و مشاهده همه آثار ثبت‌شده هر فرد
            </p>
          </div>

          <div
            role="tablist"
            aria-label="فهرست اشخاص"
            className="inline-flex bg-subtle border border-border p-1 rounded-xl gap-1 shrink-0"
          >
            {ROLE_TABS.map(({ id, label, Icon }, idx) => {
              const active = role === id;
              return (
                <button
                  key={id}
                  ref={(el) => { tabRefs.current[idx] = el; }}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  tabIndex={active ? 0 : -1}
                  onClick={() => handleTabChange(id)}
                  onKeyDown={(e) => handleTabKeyDown(e, idx)}
                  className={`inline-flex items-center gap-1.5 min-h-[38px] px-3.5 py-1.5 rounded-lg text-sm font-semibold transition-colors duration-150 cursor-pointer ${
                    active
                      ? 'bg-accent text-accent-fg'
                      : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  <Icon className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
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
          className="flex items-center gap-1 p-1 border border-border-strong rounded-xl bg-surface focus-within:border-accent focus-within:ring-2 focus-within:ring-accent/25 transition-colors duration-150"
        >
          <label htmlFor="people-search" className="sr-only">
            {role === 'playwright' ? 'جست‌وجوی نام نمایشنامه‌نویس' : 'جست‌وجوی نام مترجم'}
          </label>
          <input
            id="people-search"
            type="text"
            dir="rtl"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder={
              role === 'playwright'
                ? 'جست‌وجوی نام نمایشنامه‌نویس (فارسی یا لاتین)…'
                : 'جست‌وجوی نام مترجم…'
            }
            className="flex-1 min-w-0 h-9 ps-3 pe-1 bg-transparent text-ink text-start placeholder:text-ink-muted text-sm focus:outline-none focus-visible:outline-none"
          />
          {searchTerm && (
            <>
              <button
                type="button"
                onClick={() => setSearchTerm('')}
                aria-label="پاک کردن عبارت جست‌وجو"
                title="پاک کردن"
                className="w-9 h-9 inline-flex items-center justify-center rounded-lg text-ink-muted hover:text-ink hover:bg-subtle transition-colors duration-150 shrink-0 cursor-pointer"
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
            className={`w-9 h-9 inline-flex items-center justify-center rounded-lg transition-colors duration-150 shrink-0 cursor-pointer ${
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
      <p className="text-sm text-ink-muted tabular-nums" role="status" aria-live="polite">
        {isLoading
          ? 'در حال بارگذاری فهرست…'
          : `${formatPersianNumber(people.length)} ${role === 'playwright' ? 'نمایشنامه‌نویس' : 'مترجم'} یافت شد`}
      </p>

      {error && (
        <div role="alert" className="surface-card p-5 rounded-xl flex items-center justify-between gap-4 border-danger">
          <p className="text-sm text-danger">خطا در بارگذاری فهرست. لطفاً دوباره تلاش کنید.</p>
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

      {/* Grid */}
      {isLoading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4" aria-hidden="true">
          {Array.from({ length: 9 }).map((_, idx) => (
            <div key={idx} className="h-24 surface-card rounded-xl animate-pulse p-4" />
          ))}
        </div>
      ) : people.length === 0 ? (
        <div className="surface-card rounded-xl p-10 text-center space-y-3">
          <div className="w-11 h-11 rounded-full bg-subtle text-ink-muted inline-flex items-center justify-center mx-auto">
            <SearchX className="w-5 h-5" strokeWidth={1.5} aria-hidden="true" />
          </div>
          <p className="text-sm text-ink-muted font-medium">
            {normalizeFarsi(searchTerm)
              ? 'موردی با این نام یافت نشد.'
              : role === 'playwright'
                ? 'هنوز نمایشنامه‌نویسی ثبت نشده است.'
                : 'هنوز مترجمی ثبت نشده است.'}
          </p>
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
                    onClick={() => setSearchTerm(item.suggestion)}
                    className="min-h-[34px] px-3 py-1 rounded-xl border border-border-strong bg-surface hover:border-accent hover:bg-accent-soft text-xs font-semibold text-ink hover:text-accent transition-colors cursor-pointer"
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
              className="inline-flex items-center gap-1.5 min-h-[36px] px-3.5 py-2 rounded-lg bg-accent-soft text-accent text-xs font-semibold cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5 icon-mirror" strokeWidth={1.75} aria-hidden="true" />
              <span>پاک کردن جست‌وجو</span>
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {people.map((person) => {
            const targetUrl = `/${role}/${encodeURIComponent(person.person_name)}`;
            return (
              <Link
                key={person.person_name}
                to={targetUrl}
                className="group surface-card surface-card-interactive p-4 rounded-xl flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <h2 className="font-bold text-ink group-hover:text-accent transition-colors duration-150 truncate">
                    <bdi>{person.person_name}</bdi>
                  </h2>
                  {person.latin_names && person.latin_names.length > 0 && (
                    <p className="text-xs text-ink-muted truncate mt-0.5" dir="ltr">
                      <bdi>{person.latin_names.join(', ')}</bdi>
                    </p>
                  )}
                  <div className="flex flex-wrap items-center gap-2 mt-2 text-xs tabular-nums">
                    <span className="px-2 py-0.5 bg-accent-soft text-accent rounded-full font-semibold">
                      {formatPersianNumber(person.work_count)} اثر
                    </span>
                    <span className="px-2 py-0.5 bg-subtle text-ink-muted rounded-full font-medium">
                      {formatPersianNumber(person.edition_count)} نسخه
                    </span>
                  </div>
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
      )}
    </main>
  );
}
