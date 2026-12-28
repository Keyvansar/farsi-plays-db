import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  AlertCircle,
  BarChart3,
  BookOpen,
  Building2,
  ChevronLeft,
  Loader2,
  RotateCcw,
  Search,
  Users,
  X,
} from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useDebouncedValue } from '../../hooks/useDebouncedValue';
import { getPersonProfilePath, getPersonRoleLabel } from '../../constants/editionConstants';
import { formatPersianNumber, formatPersianYear } from '../../utils/bilingual';
import { encodePlaceholderTiers } from '../../utils/responsivePlaceholders';
import { getFocusableElements, trapTabKeyInElements } from '../../utils/menuKeyboard';
import { joinNamesFromArray, normalizeFarsi } from '../../utils/textUtils';
import { callJsonSearchRpc } from '../../utils/searchRpc';
import type { PersonRole } from '../../types';

interface QuickPlayItem {
  kind: 'play';
  id: string;
  title: string;
  subtitle: string;
  badge?: string;
  to: string;
}

interface QuickPersonItem {
  kind: 'person';
  id: string;
  title: string;
  subtitle: string;
  to: string;
}

interface QuickPublisherItem {
  kind: 'publisher';
  id: string;
  title: string;
  subtitle: string;
  to: string;
}

interface QuickActionItem {
  kind: 'all_results' | 'shortcut';
  id: string;
  title: string;
  subtitle?: string;
  to: string;
  icon?: 'plays' | 'people' | 'publishers' | 'stats' | 'search';
}

type QuickItem = QuickPlayItem | QuickPersonItem | QuickPublisherItem | QuickActionItem;

interface QuickSearchResults {
  plays: QuickPlayItem[];
  people: QuickPersonItem[];
  publishers: QuickPublisherItem[];
  allFailed: boolean;
}

interface RawPlayRow {
  edition_id: string;
  title_fa: string;
  publisher?: string | null;
  publication_year_solar?: number | null;
  work_playwright_fa?: string[] | null;
  work_edition_count?: number | null;
}

interface RawPersonRow {
  person_name: string;
  roles?: PersonRole[] | null;
  work_count?: number | null;
  edition_count?: number | null;
  production_count?: number | null;
}

interface RawPublisherRow {
  publisher_name: string;
  edition_count?: number | null;
  book_count?: number | null;
}

async function fetchQuickSearch(term: string): Promise<QuickSearchResults> {
  const cleanTerm = normalizeFarsi(term);
  if (!supabase || typeof supabase.rpc !== 'function' || cleanTerm.length < 2) {
    return { plays: [], people: [], publishers: [], allFailed: false };
  }

  const client = supabase;
  const quickSearchArgs = {
    search_term: cleanTerm,
    page_number: 1,
    page_size: 4,
    group_by_work: true,
  };

  const [playsRes, peopleRes, publishersRes] = await Promise.allSettled([
    callJsonSearchRpc(
      'search_editions_json',
      () => client.rpc('search_editions_json', { p_filters: quickSearchArgs }),
      () => client.rpc('search_editions', quickSearchArgs)
    ),
    supabase.rpc('list_people_directory', {
      p_role: 'all',
      p_search: cleanTerm,
      p_limit: 3,
    }),
    supabase.rpc('get_publishers_directory', {
      search_query: cleanTerm,
      sort_by: 'edition_count',
      page_num: 1,
      page_size: 3,
    }),
  ]);

  const plays: QuickPlayItem[] =
    playsRes.status === 'fulfilled' && !playsRes.value.error && Array.isArray(playsRes.value.data)
      ? (playsRes.value.data as RawPlayRow[]).map((row) => {
          const authors = row.work_playwright_fa?.length
            ? joinNamesFromArray(row.work_playwright_fa)
            : null;
          const parts = [
            authors,
            row.publisher || null,
            row.publication_year_solar ? formatPersianYear(row.publication_year_solar) : null,
          ].filter(Boolean);
          const edCount = Number(row.work_edition_count || 0);
          return {
            kind: 'play',
            id: `play:${row.edition_id}`,
            title: row.title_fa,
            subtitle: parts.join(' · '),
            badge: edCount > 1 ? `${formatPersianNumber(edCount)} نسخه` : undefined,
            to: `/play/${row.edition_id}`,
          };
        })
      : [];

  const people: QuickPersonItem[] =
    peopleRes.status === 'fulfilled' && !peopleRes.value.error && Array.isArray(peopleRes.value.data)
      ? (peopleRes.value.data as RawPersonRow[]).map((row) => {
          const rolesLabel =
            Array.isArray(row.roles) && row.roles.length > 0
              ? row.roles.map((r) => getPersonRoleLabel(r)).join('، ')
              : 'پدیدآورنده';
          const count = Number(row.work_count || row.edition_count || row.production_count || 0);
          const subtitle =
            count > 0 ? `${rolesLabel} · ${formatPersianNumber(count)} اثر` : rolesLabel;
          return {
            kind: 'person',
            id: `person:${row.person_name}`,
            title: row.person_name,
            subtitle,
            to: getPersonProfilePath(row.person_name),
          };
        })
      : [];

  const publishers: QuickPublisherItem[] =
    publishersRes.status === 'fulfilled' &&
    !publishersRes.value.error &&
    Array.isArray(publishersRes.value.data)
      ? (publishersRes.value.data as RawPublisherRow[]).map((row) => {
          const edCount = Number(row.edition_count || 0);
          return {
            kind: 'publisher',
            id: `pub:${row.publisher_name}`,
            title: row.publisher_name,
            subtitle:
              edCount > 0 ? `${formatPersianNumber(edCount)} نمایشنامه` : 'ناشر',
            to: `/publishers/${encodeURIComponent(row.publisher_name)}`,
          };
        })
      : [];

  const playsFailed = playsRes.status === 'rejected' || Boolean(playsRes.value.error);
  const peopleFailed = peopleRes.status === 'rejected' || Boolean(peopleRes.value.error);
  const publishersFailed = publishersRes.status === 'rejected' || Boolean(publishersRes.value.error);

  return {
    plays,
    people,
    publishers,
    allFailed: playsFailed && peopleFailed && publishersFailed,
  };
}

const EMPTY_PLAYS: QuickPlayItem[] = [];
const EMPTY_PEOPLE: QuickPersonItem[] = [];
const EMPTY_PUBLISHERS: QuickPublisherItem[] = [];

const SHORTCUTS: QuickActionItem[] = [
  { kind: 'shortcut', id: 'sc:plays', title: 'آثار و نمایشنامه‌ها', subtitle: 'جست‌وجوی پیشرفته و فیلترها', to: '/', icon: 'plays' },
  { kind: 'shortcut', id: 'sc:people', title: 'پدیدآورندگان', subtitle: 'نمایشنامه‌نویسان، مترجمان و کارگردانان', to: '/people', icon: 'people' },
  { kind: 'shortcut', id: 'sc:publishers', title: 'ناشران', subtitle: 'فهرست ناشران نمایشنامه', to: '/publishers', icon: 'publishers' },
  { kind: 'shortcut', id: 'sc:stats', title: 'آمار کاتالوگ', subtitle: 'نمودارها و پرتکرارترین‌ها', to: '/stats', icon: 'stats' },
];

export interface QuickSearchModalProps {
  onClose: () => void;
}

export default function QuickSearchModal({ onClose }: QuickSearchModalProps) {
  const navigate = useNavigate();
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const previouslyFocused = useRef<Element | null>(null);

  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const debouncedQuery = useDebouncedValue(query, 200);
  const normalizedQuery = normalizeFarsi(debouncedQuery);
  const hasQuery = normalizedQuery.length >= 2;

  useEffect(() => {
    previouslyFocused.current = document.activeElement;
    const dialog = dialogRef.current;

    if (dialog) {
      if (typeof dialog.showModal === 'function' && !dialog.open) {
        try {
          dialog.showModal();
        } catch {
          dialog.setAttribute('open', '');
        }
      } else if (!dialog.open) {
        dialog.setAttribute('open', '');
      }
    }

    inputRef.current?.focus();

    return () => {
      if (dialog && typeof dialog.close === 'function' && dialog.open) {
        dialog.close();
      }
      if (previouslyFocused.current instanceof HTMLElement && previouslyFocused.current.isConnected) {
        previouslyFocused.current.focus();
      }
    };
  }, []);

  const { data, isFetching, isError, refetch } = useQuery<QuickSearchResults>({
    queryKey: ['quick_search', normalizedQuery],
    queryFn: () => fetchQuickSearch(normalizedQuery),
    enabled: hasQuery && Boolean(supabase),
    staleTime: 30 * 1000,
  });

  const plays = data?.plays ?? EMPTY_PLAYS;
  const people = data?.people ?? EMPTY_PEOPLE;
  const publishers = data?.publishers ?? EMPTY_PUBLISHERS;

  const flatItems = useMemo<QuickItem[]>(() => {
    if (!hasQuery) return SHORTCUTS;
    const list: QuickItem[] = [...plays, ...people, ...publishers];
    const trimmed = query.trim();
    if (trimmed) {
      list.push({
        kind: 'all_results',
        id: 'all-results',
        title: `مشاهدهٔ همهٔ نتایج «${trimmed}» در کاتالوگ`,
        to: `/works?q=${encodeURIComponent(trimmed)}`,
        icon: 'search',
      });
    }
    return list;
  }, [hasQuery, plays, people, publishers, query]);

  const clampedIndex = flatItems.length > 0 ? Math.min(activeIndex, flatItems.length - 1) : 0;

  const selectItem = (item: QuickItem) => {
    onClose();
    navigate(item.to);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      if (flatItems.length === 0) return;
      e.preventDefault();
      setActiveIndex((prev) => (prev + 1) % flatItems.length);
    } else if (e.key === 'ArrowUp') {
      if (flatItems.length === 0) return;
      e.preventDefault();
      setActiveIndex((prev) => (prev - 1 + flatItems.length) % flatItems.length);
    } else if (e.key === 'Home') {
      if (flatItems.length === 0) return;
      e.preventDefault();
      setActiveIndex(0);
    } else if (e.key === 'End') {
      if (flatItems.length === 0) return;
      e.preventDefault();
      setActiveIndex(flatItems.length - 1);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const target = flatItems[clampedIndex];
      if (target) {
        selectItem(target);
      } else if (query.trim()) {
        onClose();
        navigate(`/works?q=${encodeURIComponent(query.trim())}`);
      }
    }
  };

  const handleBackdropClick = (e: React.MouseEvent<HTMLDialogElement>) => {
    if (e.target === dialogRef.current) {
      onClose();
    }
  };

  const getItemIndex = (id: string) => flatItems.findIndex((item) => item.id === id);

  const renderSection = (
    heading: string,
    items: Array<QuickPlayItem | QuickPersonItem | QuickPublisherItem>,
    Icon: React.ComponentType<{ className?: string; strokeWidth?: number; 'aria-hidden'?: boolean }>,
  ) => {
    if (items.length === 0) return null;
    return (
      <div className="py-1.5">
        <p className="px-4 py-1.5 text-xs font-semibold text-ink-muted">{heading}</p>
        <div role="group" aria-label={heading}>
          {items.map((item) => {
            const idx = getItemIndex(item.id);
            const active = idx === clampedIndex;
            return (
              <button
                key={item.id}
                id={`quick-search-opt-${idx}`}
                type="button"
                role="option"
                tabIndex={-1}
                aria-selected={active}
                onMouseDown={(e) => e.preventDefault()}
                onMouseEnter={() => setActiveIndex(idx)}
                onClick={() => selectItem(item)}
                className={`w-full min-h-[48px] sm:min-h-[44px] px-4 py-2.5 text-start flex items-center justify-between gap-3 transition-colors duration-100 cursor-pointer ${
                  active
                    ? 'bg-accent-soft/80 dark:bg-accent-soft/90 text-ink'
                    : 'text-ink hover:bg-subtle dark:hover:bg-canvas/55'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <Icon
                    className={`w-4 h-4 shrink-0 ${active ? 'text-accent' : 'text-ink-muted'}`}
                    strokeWidth={1.75}
                    aria-hidden
                  />
                  <div className="min-w-0">
                    <p className="text-sm font-semibold truncate" title={item.title}>
                      <bdi>{item.title}</bdi>
                    </p>
                    {item.subtitle && (
                      <p className="text-xs text-ink-muted truncate tabular-nums" title={item.subtitle}>
                        <bdi>{item.subtitle}</bdi>
                      </p>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {item.kind === 'play' && item.badge && (
                    <span className="text-xs text-ink-muted tabular-nums">{item.badge}</span>
                  )}
                  <ChevronLeft
                    className={`w-4 h-4 shrink-0 ${active ? 'text-accent' : 'text-ink-muted/60'}`}
                    strokeWidth={1.75}
                    aria-hidden="true"
                  />
                </div>
              </button>
            );
          })}
        </div>
      </div>
    );
  };

  const renderShortcutIcon = (icon?: QuickActionItem['icon']) => {
    if (icon === 'people') return <Users className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />;
    if (icon === 'publishers') return <Building2 className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />;
    if (icon === 'stats') return <BarChart3 className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />;
    return <BookOpen className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />;
  };

  const allResultsItem = flatItems.find((item) => item.kind === 'all_results');
  const allResultsIdx = allResultsItem ? getItemIndex(allResultsItem.id) : -1;
  const searchFailed = hasQuery && !isFetching && (isError || Boolean(data?.allFailed));
  const noMatches =
    hasQuery && !isFetching && !searchFailed && plays.length === 0 && people.length === 0 && publishers.length === 0;

  return (
    /* oxlint-disable-next-line jsx-a11y/no-noninteractive-element-interactions -- native <dialog> handles Escape and backdrop clicks */
    <dialog
      ref={dialogRef}
      aria-label="جست‌وجوی سریع"
      aria-modal="true"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onKeyDown={(e) => {
        if (e.key === 'Tab') {
          const focusable = getFocusableElements(dialogRef.current);
          trapTabKeyInElements(e.nativeEvent, focusable);
          return;
        }
        if (e.key === 'Escape' && !e.defaultPrevented) {
          e.preventDefault();
          e.stopPropagation();
          onClose();
        }
      }}
      onClick={handleBackdropClick}
      className="app-dialog rounded-2xl max-w-xl w-[calc(100vw-2rem)] overflow-hidden"
    >
      <div className="bg-overlay text-ink flex flex-col max-h-[80dvh]">
        {/* Search Input Header */}
        <div className="flex items-center gap-2.5 px-4 py-3 border-b border-border">
          {isFetching ? (
            <Loader2 className="w-4 h-4 text-accent animate-spin shrink-0" strokeWidth={2} aria-hidden="true" />
          ) : (
            <Search className="w-4 h-4 text-ink-muted shrink-0" strokeWidth={1.75} aria-hidden="true" />
          )}
          <input
            ref={inputRef}
            type="text"
            role="combobox"
            aria-expanded="true"
            aria-controls="quick-search-listbox"
            aria-autocomplete="list"
            aria-activedescendant={
              flatItems.length > 0 ? `quick-search-opt-${clampedIndex}` : undefined
            }
            aria-label="جست‌وجوی سریع در نمایشنامه‌ها، پدیدآورندگان و ناشران"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActiveIndex(0);
            }}
            onKeyDown={handleKeyDown}
            placeholder="جست‌وجوی نمایشنامه، نویسنده، مترجم، کارگردان یا ناشر…"
            data-placeholder-tiers={encodePlaceholderTiers([
              'جست‌وجوی نمایشنامه، نویسنده، مترجم…',
              'جست‌وجوی نمایشنامه یا نویسنده…',
              'جست‌وجوی سریع…',
            ])}
            className="flex-1 min-w-0 min-h-[40px] bg-transparent text-sm text-ink placeholder:text-ink-muted focus:outline-none py-1.5"
          />
          {query && (
            <button
              type="button"
              onClick={() => {
                setQuery('');
                setActiveIndex(0);
                inputRef.current?.focus();
              }}
              aria-label="پاک کردن عبارت"
              className="w-10 h-10 sm:w-8 sm:h-8 inline-flex items-center justify-center rounded-lg text-ink-muted hover:text-ink hover:bg-subtle transition-colors cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="بستن جست‌وجوی سریع"
            title="بستن (Esc)"
            className="w-10 h-10 sm:w-8 sm:h-8 inline-flex items-center justify-center rounded-lg border border-border bg-surface dark:bg-elevated text-ink-muted hover:text-ink hover:border-border-strong transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
          </button>
        </div>

        {/* Results / Shortcuts Body */}
        <div
          id="quick-search-listbox"
          role="listbox"
          className="overflow-y-auto divide-y divide-border/70"
        >
          {!hasQuery ? (
            <div className="py-2">
              <p className="px-4 py-1.5 text-xs font-semibold text-ink-muted">دسترسی سریع</p>
              {SHORTCUTS.map((sc, idx) => {
                const active = idx === clampedIndex;
                return (
                  <button
                    key={sc.id}
                    id={`quick-search-opt-${idx}`}
                    type="button"
                    role="option"
                    tabIndex={-1}
                    aria-selected={active}
                    onMouseDown={(e) => e.preventDefault()}
                    onMouseEnter={() => setActiveIndex(idx)}
                    onClick={() => selectItem(sc)}
                    className={`w-full min-h-[48px] sm:min-h-[44px] px-4 py-2.5 text-start flex items-center justify-between gap-3 transition-colors duration-100 cursor-pointer ${
                      active
                        ? 'bg-accent-soft/80 dark:bg-accent-soft/90 text-ink'
                        : 'text-ink hover:bg-subtle dark:hover:bg-canvas/55'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className={active ? 'text-accent' : 'text-ink-muted'}>
                        {renderShortcutIcon(sc.icon)}
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold truncate" title={sc.title}>{sc.title}</p>
                        {sc.subtitle && (
                          <p className="text-xs text-ink-muted truncate" title={sc.subtitle}>{sc.subtitle}</p>
                        )}
                      </div>
                    </div>
                    <ChevronLeft className="w-4 h-4 text-ink-muted/60 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                  </button>
                );
              })}
            </div>
          ) : (
            <>
              {renderSection('نمایشنامه‌ها', plays, BookOpen)}
              {renderSection('پدیدآورندگان', people, Users)}
              {renderSection('ناشران', publishers, Building2)}

              {searchFailed && (
                <div role="alert" className="px-4 py-6 text-center space-y-2.5">
                  <p className="text-xs font-medium text-danger inline-flex items-center justify-center gap-1.5">
                    <AlertCircle className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                    <span>خطا در اتصال به سرور جست‌وجو. لطفاً دوباره تلاش کنید.</span>
                  </p>
                  <div>
                    <button
                      type="button"
                      onClick={() => refetch()}
                      className="inline-flex items-center gap-1.5 min-h-[44px] sm:min-h-[36px] px-3.5 py-1.5 rounded-lg border border-border-strong bg-surface dark:bg-elevated text-xs font-semibold text-ink hover:border-accent hover:text-accent transition-colors cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5 icon-mirror" strokeWidth={1.75} aria-hidden="true" />
                      <span>تلاش مجدد</span>
                    </button>
                  </div>
                </div>
              )}

              {noMatches && (
                <div className="px-4 py-6 text-center text-xs text-ink-muted">
                  نتیجهٔ مستقیمی پیدا نشد؛ می‌توانید جست‌وجوی کامل کاتالوگ را ببینید.
                </div>
              )}

              {allResultsItem && (
                <div className="py-1.5">
                  <button
                    id={`quick-search-opt-${allResultsIdx}`}
                    type="button"
                    role="option"
                    tabIndex={-1}
                    aria-selected={allResultsIdx === clampedIndex}
                    onMouseDown={(e) => e.preventDefault()}
                    onMouseEnter={() => setActiveIndex(allResultsIdx)}
                    onClick={() => selectItem(allResultsItem)}
                    className={`w-full min-h-[48px] sm:min-h-[44px] px-4 py-2.5 text-start flex items-center justify-between gap-3 text-xs font-semibold transition-colors duration-100 cursor-pointer ${
                      allResultsIdx === clampedIndex
                        ? 'bg-accent-soft/80 dark:bg-accent-soft/90 text-accent'
                        : 'text-accent hover:bg-subtle dark:hover:bg-canvas/55'
                    }`}
                  >
                    <span className="inline-flex items-center gap-2 min-w-0 truncate">
                      <Search className="w-3.5 h-3.5 shrink-0" strokeWidth={2} aria-hidden="true" />
                      <span className="truncate">{allResultsItem.title}</span>
                    </span>
                    <ChevronLeft className="w-4 h-4 shrink-0" strokeWidth={2} aria-hidden="true" />
                  </button>
                </div>
              )}
            </>
          )}
        </div>

        {/* Subtle Keyboard Footer */}
        <div className="px-4 py-2 border-t border-border bg-subtle/40 dark:bg-canvas/55 flex items-center justify-between gap-3 text-xs text-ink-muted">
          <span>برای جست‌وجو از هر صفحه، کلید «/» را بزنید</span>
          <span className="hidden sm:inline">↑↓ جابه‌جایی · Enter انتخاب · Esc بستن</span>
        </div>
      </div>
    </dialog>
  );
}
