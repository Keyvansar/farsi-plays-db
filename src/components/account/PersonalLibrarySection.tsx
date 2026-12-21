import React, { useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import {
  BarChart3,
  CalendarClock,
  FolderPlus,
  Library,
  ListFilter,
  RotateCcw,
  Search,
  Tag,
} from 'lucide-react';
import { toast } from 'sonner';
import { useMyLibrary } from '../../hooks/useUserAccount';
import {
  isAccountMigrationMissingError,
  upsertBookLibraryEntry,
  upsertLibraryEntry,
  upsertUserProfile,
} from './accountActions';
import LibraryEntryModal from './LibraryEntryModal';
import BookLibraryEntryModal from './BookLibraryEntryModal';
import LibraryStatsSection from './LibraryStatsSection';
import LibraryCreateForms from './LibraryCreateForms';
import LibraryTaxonomyFilters from './LibraryTaxonomyFilters';
import LibraryItemRow, { type UnifiedLibraryItem } from './LibraryItemRow';
import { formatPersianNumber, mirrorHorizontalInRTL } from '../../utils/bilingual';
import { getTodayIsoDate } from '../../utils/jalaliDate';
import { normalizeFarsi } from '../../utils/textUtils';
import { invalidateAccountQueries } from '../../utils/cacheInvalidation';
import { extractErrorMessage } from '../../utils/formErrorUtils';
import type {
  ReadingStatus,
  UserBookLibraryEntry,
  UserLibraryEntry,
  UserPersonalTag,
} from '../../types';

type ShelfFilter = 'all' | 'owned' | 'lendable' | 'lent' | ReadingStatus;
type ItemTypeFilter = 'all' | 'plays' | 'books';
type LibraryViewTab = 'list' | 'stats';
type LibrarySortMode = 'updated' | 'read_date' | 'title';

interface PersonalLibrarySectionProps {
  userId: string;
  compactHeader?: boolean;
  initialView?: LibraryViewTab;
  ownerDisplayName?: string;
}

const SHELF_TABS: Array<{ id: ShelfFilter; label: string }> = [
  { id: 'all', label: 'همه' },
  { id: 'owned', label: 'دارم' },
  { id: 'lendable', label: 'موجود برای امانت' },
  { id: 'lent', label: 'امانت داده شده' },
  { id: 'reading', label: 'در حال خواندن' },
  { id: 'want_to_read', label: 'می‌خواهم بخوانم' },
  { id: 'read', label: 'خوانده‌ام' },
  { id: 'dropped', label: 'رها شده' },
];

function computeAutoFillDates(
  autoFillEnabled: boolean,
  nextStatus: ReadingStatus | null,
  startedAt: string | null | undefined,
  finishedAt: string | null | undefined
): { startedAt: string | null; finishedAt: string | null; updateDates: true } | Record<string, never> {
  if (!autoFillEnabled || !nextStatus) return {};
  const today = getTodayIsoDate();
  let nextStartedAt = startedAt ?? null;
  let nextFinishedAt = finishedAt ?? null;
  let changed = false;

  if (nextStatus === 'reading' && !nextStartedAt) {
    nextStartedAt = today;
    changed = true;
  } else if (nextStatus === 'read' && !nextFinishedAt) {
    nextFinishedAt = today;
    changed = true;
  }

  return changed
    ? { startedAt: nextStartedAt, finishedAt: nextFinishedAt, updateDates: true }
    : {};
}

export default function PersonalLibrarySection({
  userId,
  compactHeader = false,
  initialView = 'list',
  ownerDisplayName,
}: PersonalLibrarySectionProps) {
  const queryClient = useQueryClient();
  const { data, isLoading, isError, error, refetch } = useMyLibrary(userId);
  const [activeView, setActiveView] = useState<LibraryViewTab>(initialView);
  const [itemType, setItemType] = useState<ItemTypeFilter>('all');
  const [shelf, setShelf] = useState<ShelfFilter>('all');
  const [activeListId, setActiveListId] = useState<string | null>(null);
  const [activeTagId, setActiveTagId] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [sortMode, setSortMode] = useState<LibrarySortMode>('updated');
  const [editTarget, setEditTarget] = useState<UserLibraryEntry | null>(null);
  const [editBookTarget, setEditBookTarget] = useState<UserBookLibraryEntry | null>(null);
  const [updatingKey, setUpdatingKey] = useState<string | null>(null);
  const [savingAutoFill, setSavingAutoFill] = useState(false);

  const [showNewListForm, setShowNewListForm] = useState(false);
  const [showNewTagForm, setShowNewTagForm] = useState(false);

  const shelfRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const viewTabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const entries = useMemo(() => data?.entries || [], [data]);
  const bookEntries = useMemo(() => data?.book_entries || [], [data]);
  const lists = useMemo(() => data?.lists || [], [data]);
  const tags = useMemo(() => data?.tags || [], [data]);
  const goals = useMemo(() => data?.goals || [], [data]);
  const preferences = useMemo(
    () =>
      data?.preferences || {
        auto_fill_reading_dates: true,
        show_reading_stats_publicly: false,
      },
    [data]
  );

  const totalLibraryItems = entries.length + bookEntries.length;

  const listNameById = useMemo(() => {
    const map = new Map<string, string>();
    for (const l of lists) map.set(l.id, l.name);
    return map;
  }, [lists]);

  const tagById = useMemo(() => {
    const map = new Map<string, UserPersonalTag>();
    for (const t of tags) map.set(t.id, t);
    return map;
  }, [tags]);

  const unifiedItems = useMemo<UnifiedLibraryItem[]>(() => {
    const playItems: UnifiedLibraryItem[] = entries.map((entry) => ({ kind: 'play', entry }));
    const bookItems: UnifiedLibraryItem[] = bookEntries.map((entry) => ({ kind: 'book', entry }));
    if (itemType === 'plays') return playItems;
    if (itemType === 'books') return bookItems;
    return [...playItems, ...bookItems].sort((a, b) =>
      b.entry.updated_at.localeCompare(a.entry.updated_at)
    );
  }, [entries, bookEntries, itemType]);

  const counts = useMemo(() => {
    const c: Record<ShelfFilter, number> = {
      all: unifiedItems.length,
      owned: 0,
      lendable: 0,
      lent: 0,
      want_to_read: 0,
      reading: 0,
      read: 0,
      dropped: 0,
    };
    for (const item of unifiedItems) {
      if (item.entry.is_owned) c.owned += 1;
      if (item.kind === 'play' && item.entry.is_owned) {
        if (item.entry.lending_status === 'available') c.lendable += 1;
        if (item.entry.lending_status === 'lent') c.lent += 1;
      }
      if (item.entry.reading_status) c[item.entry.reading_status] += 1;
    }
    return c;
  }, [unifiedItems]);

  const readPlaysCount = useMemo(
    () => entries.filter((e) => e.reading_status === 'read').length,
    [entries]
  );

  const filteredItems = useMemo(() => {
    const q = normalizeFarsi(searchTerm).toLowerCase();
    const matched = unifiedItems.filter((item) => {
      const entry = item.entry;
      const entryTagIds = entry.tag_ids || [];

      if (activeListId && !entry.list_ids.includes(activeListId)) return false;
      if (activeTagId && !entryTagIds.includes(activeTagId)) return false;
      if (shelf === 'owned' && !entry.is_owned) return false;
      if (
        shelf === 'lendable' &&
        !(item.kind === 'play' && item.entry.is_owned && item.entry.lending_status === 'available')
      ) {
        return false;
      }
      if (
        shelf === 'lent' &&
        !(item.kind === 'play' && item.entry.is_owned && item.entry.lending_status === 'lent')
      ) {
        return false;
      }
      if (
        shelf !== 'all' &&
        shelf !== 'owned' &&
        shelf !== 'lendable' &&
        shelf !== 'lent' &&
        entry.reading_status !== shelf
      ) {
        return false;
      }

      if (q) {
        const listNames = entry.list_ids.map((id) => listNameById.get(id) || '');
        const tagNames = entryTagIds.map((id) => tagById.get(id)?.name || '');
        const hayParts =
          item.kind === 'play'
            ? [
                item.entry.title_fa,
                ...(item.entry.playwright_fa || []),
                ...(item.entry.translator_fa || []),
                item.entry.publisher || '',
                item.entry.personal_note || '',
                ...listNames,
                ...tagNames,
              ]
            : [
                item.entry.title_fa,
                ...(item.entry.playwrights_fa || []),
                ...(item.entry.translators_fa || []),
                item.entry.publisher || '',
                item.entry.isbn || '',
                item.entry.personal_note || '',
                ...listNames,
                ...tagNames,
              ];
        if (!hayParts.join(' ').toLowerCase().includes(q)) return false;
      }

      return true;
    });

    if (sortMode === 'title') {
      return [...matched].sort((a, b) => a.entry.title_fa.localeCompare(b.entry.title_fa, 'fa'));
    }
    if (sortMode === 'read_date') {
      return [...matched].sort((a, b) => {
        const da = a.entry.finished_at || a.entry.started_at || '';
        const db = b.entry.finished_at || b.entry.started_at || '';
        if (da && db) return db.localeCompare(da);
        if (da) return -1;
        if (db) return 1;
        return b.entry.updated_at.localeCompare(a.entry.updated_at);
      });
    }
    return matched;
  }, [unifiedItems, shelf, activeListId, activeTagId, searchTerm, sortMode, listNameById, tagById]);

  const handleViewTabKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>, idx: number) => {
    const dir = mirrorHorizontalInRTL(e.key, e.currentTarget);
    if (!dir) return;
    e.preventDefault();
    const nextIdx = (idx + 1) % 2;
    const nextView: LibraryViewTab = nextIdx === 0 ? 'list' : 'stats';
    setActiveView(nextView);
    viewTabRefs.current[nextIdx]?.focus();
  };

  const handleShelfKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>, idx: number) => {
    const dir = mirrorHorizontalInRTL(e.key, e.currentTarget);
    if (!dir) return;
    e.preventDefault();
    const nextIdx =
      dir === 'next' ? (idx + 1) % SHELF_TABS.length : (idx - 1 + SHELF_TABS.length) % SHELF_TABS.length;
    setShelf(SHELF_TABS[nextIdx].id);
    shelfRefs.current[nextIdx]?.focus();
  };

  const handleQuickPlayStatusChange = async (
    entry: UserLibraryEntry,
    nextStatus: ReadingStatus | null
  ) => {
    setUpdatingKey(`play:${entry.edition_id}`);
    try {
      await upsertLibraryEntry({
        editionId: entry.edition_id,
        readingStatus: nextStatus,
        isOwned: entry.is_owned,
        personalNote: entry.personal_note,
        listIds: entry.list_ids,
        tagIds: entry.tag_ids ?? [],
        ...computeAutoFillDates(
          preferences.auto_fill_reading_dates,
          nextStatus,
          entry.started_at,
          entry.finished_at
        ),
      });
      invalidateAccountQueries(queryClient);
    } catch (err) {
      toast.error(extractErrorMessage(err, 'خطا در به‌روزرسانی وضعیت خوانش'));
    } finally {
      setUpdatingKey(null);
    }
  };

  const handleTogglePlayOwned = async (entry: UserLibraryEntry) => {
    if (entry.is_owned && entry.lending_status && entry.lending_status !== 'private') {
      setEditTarget(entry);
      toast.info(
        'این نسخه برای امانت ثبت شده است؛ برای حذف مالکیت یا تغییر وضعیت امانت از این پنجره استفاده کنید.'
      );
      return;
    }
    setUpdatingKey(`play:${entry.edition_id}`);
    try {
      await upsertLibraryEntry({
        editionId: entry.edition_id,
        readingStatus: entry.reading_status,
        isOwned: !entry.is_owned,
        personalNote: entry.personal_note,
        listIds: entry.list_ids,
        tagIds: entry.tag_ids ?? [],
      });
      invalidateAccountQueries(queryClient);
    } catch (err) {
      toast.error(extractErrorMessage(err, 'خطا در تغییر وضعیت مالکیت'));
    } finally {
      setUpdatingKey(null);
    }
  };

  const handleQuickBookStatusChange = async (
    entry: UserBookLibraryEntry,
    nextStatus: ReadingStatus | null
  ) => {
    setUpdatingKey(`book:${entry.book_id}`);
    try {
      await upsertBookLibraryEntry({
        bookId: entry.book_id,
        readingStatus: nextStatus,
        isOwned: entry.is_owned,
        personalNote: entry.personal_note,
        listIds: entry.list_ids,
        tagIds: entry.tag_ids,
        ...computeAutoFillDates(
          preferences.auto_fill_reading_dates,
          nextStatus,
          entry.started_at,
          entry.finished_at
        ),
      });
      invalidateAccountQueries(queryClient);
    } catch (err) {
      toast.error(extractErrorMessage(err, 'خطا در به‌روزرسانی وضعیت مطالعهٔ کتاب'));
    } finally {
      setUpdatingKey(null);
    }
  };

  const handleToggleBookOwned = async (entry: UserBookLibraryEntry) => {
    setUpdatingKey(`book:${entry.book_id}`);
    try {
      await upsertBookLibraryEntry({
        bookId: entry.book_id,
        readingStatus: entry.reading_status,
        isOwned: !entry.is_owned,
        personalNote: entry.personal_note,
        listIds: entry.list_ids,
        tagIds: entry.tag_ids,
      });
      invalidateAccountQueries(queryClient);
    } catch (err) {
      toast.error(extractErrorMessage(err, 'خطا در تغییر وضعیت مالکیت کتاب'));
    } finally {
      setUpdatingKey(null);
    }
  };

  const handleToggleAutoFillDates = async () => {
    if (savingAutoFill) return;
    const nextVal = !preferences.auto_fill_reading_dates;
    setSavingAutoFill(true);
    try {
      await upsertUserProfile({
        user_id: userId,
        auto_fill_reading_dates: nextVal,
      });
      invalidateAccountQueries(queryClient);
      toast.success(
        nextVal
          ? 'ثبت خودکار تاریخ مطالعه هنگام تغییر وضعیت فعال شد.'
          : 'ثبت خودکار تاریخ مطالعه غیرفعال شد.'
      );
    } catch (err) {
      toast.error(extractErrorMessage(err, 'خطا در ذخیرهٔ تنظیم ثبت خودکار تاریخ'));
    } finally {
      setSavingAutoFill(false);
    }
  };

  const migrationMissing = isError && isAccountMigrationMissingError(error);

  return (
    <section className="space-y-5" dir="rtl" aria-labelledby="personal-library-heading">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <div>
          {compactHeader ? (
            <h2 id="personal-library-heading" className="text-lg font-bold text-ink">
              کتابخانهٔ شخصی من
            </h2>
          ) : (
            <h1 id="personal-library-heading" className="text-2xl font-bold text-ink">
              کتابخانهٔ شخصی من
            </h1>
          )}
          <p className="text-xs text-ink-muted mt-0.5">
            مدیریت نمایشنامه‌ها و کتاب‌های شخصی با دسته‌بندی‌ها، برچسب‌های خصوصی، تاریخ مطالعهٔ شمسی و گزارش‌های تحلیلی.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {activeView === 'list' && (
            <>
              <button
                type="button"
                onClick={() => {
                  setShowNewListForm((prev) => !prev);
                  setShowNewTagForm(false);
                }}
                className="min-h-[38px] px-3.5 py-1.5 rounded-xl border border-border-strong bg-surface hover:bg-subtle text-xs font-semibold text-ink inline-flex items-center gap-1.5 cursor-pointer"
              >
                <FolderPlus className="w-3.5 h-3.5 text-accent" strokeWidth={1.75} aria-hidden="true" />
                <span>دسته‌بندی جدید</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowNewTagForm((prev) => !prev);
                  setShowNewListForm(false);
                }}
                className="min-h-[38px] px-3.5 py-1.5 rounded-xl border border-border-strong bg-surface hover:bg-subtle text-xs font-semibold text-ink inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Tag className="w-3.5 h-3.5 text-accent" strokeWidth={1.75} aria-hidden="true" />
                <span>برچسب جدید</span>
              </button>
            </>
          )}
          <Link
            to="/"
            className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-accent text-accent-fg hover:bg-accent-hover text-xs font-bold inline-flex items-center gap-1.5 transition-colors"
          >
            <Search className="w-3.5 h-3.5" strokeWidth={2} aria-hidden="true" />
            <span>افزودن از کاتالوگ</span>
          </Link>
        </div>
      </div>

      {/* Top-Level Library Mode Tabs: فهرست کتابخانه | آمار و گزارش‌ها */}
      {!migrationMissing && !isError && (
        <div
          role="tablist"
          aria-label="بخش‌های کتابخانهٔ شخصی"
          className="inline-flex items-center rounded-xl bg-subtle border border-border p-1 gap-1 print:hidden"
        >
          <button
            ref={(el) => {
              viewTabRefs.current[0] = el;
            }}
            type="button"
            role="tab"
            aria-selected={activeView === 'list'}
            tabIndex={activeView === 'list' ? 0 : -1}
            onClick={() => setActiveView('list')}
            onKeyDown={(e) => handleViewTabKeyDown(e, 0)}
            className={`min-h-[38px] px-4 py-1.5 rounded-lg text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap tabular-nums ${
              activeView === 'list'
                ? 'bg-surface text-ink shadow-xs'
                : 'text-ink-muted hover:text-ink'
            }`}
          >
            <Library className="w-4 h-4 text-accent shrink-0" strokeWidth={1.75} aria-hidden="true" />
            <span>فهرست کتابخانه</span>
            {!isLoading && (
              <span className="text-xs opacity-75">({formatPersianNumber(totalLibraryItems)})</span>
            )}
          </button>

          <button
            ref={(el) => {
              viewTabRefs.current[1] = el;
            }}
            type="button"
            role="tab"
            aria-selected={activeView === 'stats'}
            tabIndex={activeView === 'stats' ? 0 : -1}
            onClick={() => setActiveView('stats')}
            onKeyDown={(e) => handleViewTabKeyDown(e, 1)}
            className={`min-h-[38px] px-4 py-1.5 rounded-lg text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap tabular-nums ${
              activeView === 'stats'
                ? 'bg-surface text-ink shadow-xs'
                : 'text-ink-muted hover:text-ink'
            }`}
          >
            <BarChart3 className="w-4 h-4 text-accent shrink-0" strokeWidth={1.75} aria-hidden="true" />
            <span>آمار و گزارش‌ها</span>
            {!isLoading && readPlaysCount > 0 && (
              <span className="text-xs opacity-75">({formatPersianNumber(readPlaysCount)})</span>
            )}
          </button>
        </div>
      )}

      {activeView === 'list' && (
        <LibraryCreateForms
          userId={userId}
          showNewListForm={showNewListForm}
          onCloseNewListForm={() => setShowNewListForm(false)}
          showNewTagForm={showNewTagForm}
          onCloseNewTagForm={() => setShowNewTagForm(false)}
        />
      )}

      {/* Migration Pending / Error State */}
      {migrationMissing ? (
        <div role="alert" className="surface-card rounded-xl p-5 space-y-2 border-warning/40">
          <p className="text-sm font-bold text-warning">
            جداول کتابخانهٔ شخصی هنوز روی پایگاه دادهٔ سوپابیس اعمال نشده‌اند
          </p>
          <p className="text-xs text-ink-muted leading-relaxed">
            برای فعال شدن کتابخانهٔ شخصی، لطفاً آخرین مایگریشن‌های کتابخانه را روی پروژهٔ سوپابیس خود اجرا کنید.
          </p>
        </div>
      ) : isError ? (
        <div
          role="alert"
          className="surface-card rounded-xl p-4 flex items-center justify-between gap-3 border-danger/30 text-sm text-danger"
        >
          <span>{extractErrorMessage(error, 'خطا در بارگذاری کتابخانهٔ شخصی.')}</span>
          <button
            type="button"
            onClick={() => refetch()}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-accent hover:underline cursor-pointer shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
            <span>تلاش مجدد</span>
          </button>
        </div>
      ) : activeView === 'stats' ? (
        isLoading ? (
          <div className="space-y-4 animate-pulse" role="status" aria-live="polite">
            <div className="h-16 rounded-xl bg-subtle" />
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              <div className="h-24 rounded-xl bg-subtle" />
              <div className="h-24 rounded-xl bg-subtle" />
              <div className="h-24 rounded-xl bg-subtle" />
              <div className="h-24 rounded-xl bg-subtle" />
            </div>
            <div className="h-56 rounded-xl bg-subtle" />
          </div>
        ) : (
          <LibraryStatsSection
            mode="owner"
            userId={userId}
            ownerDisplayName={ownerDisplayName}
            entries={entries}
            goals={goals}
            lists={lists}
            tags={tags}
            preferences={preferences}
            onEditEntry={setEditTarget}
            onJumpToUndated={() => {
              setActiveView('list');
              setItemType('plays');
              setShelf('read');
              setSortMode('read_date');
            }}
          />
        )
      ) : (
        <div className="surface-card rounded-xl p-4 sm:p-5 space-y-4">
          {/* Item Type Switcher (All / Plays / Books) + Shelf Filter Tabs */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-2 border-b border-border">
            <div
              role="tablist"
              aria-label="قفسه‌های کتابخانه"
              className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0"
            >
              {SHELF_TABS.map((tab, idx) => {
                const active = shelf === tab.id;
                return (
                  <button
                    key={tab.id}
                    ref={(el) => {
                      shelfRefs.current[idx] = el;
                    }}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    tabIndex={active ? 0 : -1}
                    onClick={() => setShelf(tab.id)}
                    onKeyDown={(e) => handleShelfKeyDown(e, idx)}
                    className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 transition-colors cursor-pointer tabular-nums ${
                      active
                        ? 'bg-accent-soft text-accent'
                        : 'text-ink-muted hover:text-ink hover:bg-subtle'
                    }`}
                  >
                    <span>{tab.label}</span>
                    {!isLoading && (
                      <span className="text-xs opacity-75">
                        ({formatPersianNumber(counts[tab.id])})
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            <div
              role="group"
              aria-label="فیلتر نوع اثر در کتابخانه"
              className="inline-flex items-center rounded-lg bg-subtle border border-border p-0.5 gap-0.5 self-start sm:self-auto shrink-0"
            >
              {(
                [
                  { id: 'all', label: 'همه', count: totalLibraryItems },
                  { id: 'plays', label: 'نمایشنامه‌ها', count: entries.length },
                  { id: 'books', label: 'کتاب‌ها', count: bookEntries.length },
                ] as const
              ).map((opt) => {
                const active = itemType === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setItemType(opt.id)}
                    className={`min-h-[32px] px-2.5 py-1 rounded-md text-xs font-semibold whitespace-nowrap tabular-nums transition-colors cursor-pointer ${
                      active
                        ? 'bg-surface text-ink shadow-xs'
                        : 'text-ink-muted hover:text-ink'
                    }`}
                  >
                    {opt.label}
                    {!isLoading && (
                      <span className="ms-1 opacity-75">({formatPersianNumber(opt.count)})</span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Search + Sort + Auto-Fill Dates Row */}
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-md">
              <Search
                className="w-4 h-4 text-ink-muted absolute top-1/2 -translate-y-1/2 start-3 pointer-events-none"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="جست‌وجو در عنوان، نویسنده، برچسب، دسته‌بندی یا یادداشت..."
                className="w-full min-h-[40px] ps-9 pe-3 py-2 text-xs sm:text-sm border border-border-strong rounded-xl bg-surface text-ink placeholder:text-ink-muted focus:border-accent focus:ring-2 focus:ring-accent/20"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex items-center gap-1.5">
                <ListFilter className="w-3.5 h-3.5 text-ink-muted shrink-0" strokeWidth={1.75} aria-hidden="true" />
                <select
                  aria-label="مرتب‌سازی کتابخانه"
                  value={sortMode}
                  onChange={(e) => setSortMode(e.target.value as LibrarySortMode)}
                  className="min-h-[38px] px-2.5 py-1 text-xs font-medium border border-border-strong rounded-lg bg-surface text-ink focus:border-accent"
                >
                  <option value="updated">آخرین تغییر</option>
                  <option value="read_date">جدیدترین تاریخ مطالعه</option>
                  <option value="title">عنوان (الفبایی)</option>
                </select>
              </div>

              <label className="inline-flex items-center gap-1.5 min-h-[38px] px-2.5 py-1 rounded-lg border border-border bg-subtle/40 text-xs text-ink-muted cursor-pointer">
                <input
                  type="checkbox"
                  checked={preferences.auto_fill_reading_dates}
                  disabled={savingAutoFill}
                  onChange={() => void handleToggleAutoFillDates()}
                  className="w-3.5 h-3.5 rounded accent-accent"
                />
                <CalendarClock className="w-3.5 h-3.5 text-accent shrink-0" strokeWidth={1.75} aria-hidden="true" />
                <span className="whitespace-nowrap">ثبت خودکار تاریخ مطالعه</span>
              </label>
            </div>
          </div>

          <LibraryTaxonomyFilters
            lists={lists}
            tags={tags}
            activeListId={activeListId}
            onSelectListId={setActiveListId}
            activeTagId={activeTagId}
            onSelectTagId={setActiveTagId}
          />

          {/* Unified Entries List (Plays & Books) */}
          {isLoading ? (
            <div className="space-y-3 animate-pulse" role="status" aria-live="polite">
              <div className="h-20 rounded-xl bg-subtle" />
              <div className="h-20 rounded-xl bg-subtle" />
              <div className="h-20 rounded-xl bg-subtle" />
            </div>
          ) : totalLibraryItems === 0 ? (
            <div className="py-12 text-center space-y-3">
              <Library className="w-9 h-9 mx-auto text-ink-muted/60" strokeWidth={1.5} aria-hidden="true" />
              <div className="space-y-1">
                <p className="text-sm font-semibold text-ink">کتابخانهٔ شخصی شما هنوز خالی است</p>
                <p className="text-xs text-ink-muted max-w-md mx-auto">
                  روی هر نمایشنامه یا کتاب در کاتالوگ دکمهٔ «افزودن به کتابخانه» را بزنید تا آن را با وضعیت خوانش، تاریخ مطالعه، دسته‌بندی‌ها و برچسب‌های شخصی ذخیره کنید.
                </p>
              </div>
              <Link
                to="/"
                className="inline-flex items-center gap-1.5 min-h-[40px] px-4 py-2 rounded-xl bg-accent text-accent-fg text-xs font-bold hover:bg-accent-hover transition-colors"
              >
                <span>جست‌وجو در کاتالوگ نمایشنامه‌ها و کتاب‌ها</span>
              </Link>
            </div>
          ) : filteredItems.length === 0 ? (
            <div className="py-10 text-center space-y-2">
              <p className="text-sm text-ink-muted">
                موردی مطابق این قفسه، دسته‌بندی، برچسب یا عبارت جست‌وجو یافت نشد.
              </p>
              <button
                type="button"
                onClick={() => {
                  setItemType('all');
                  setShelf('all');
                  setActiveListId(null);
                  setActiveTagId(null);
                  setSearchTerm('');
                }}
                className="text-xs font-semibold text-accent hover:underline cursor-pointer"
              >
                نمایش همهٔ آثار کتابخانه
              </button>
            </div>
          ) : (
            <ul className="divide-y divide-border">
              {filteredItems.map((item) => {
                const rowKey =
                  item.kind === 'play'
                    ? `play:${item.entry.edition_id}`
                    : `book:${item.entry.book_id}`;
                return (
                  <LibraryItemRow
                    key={rowKey}
                    item={item}
                    isBusy={updatingKey === rowKey}
                    activeListId={activeListId}
                    activeTagId={activeTagId}
                    listNameById={listNameById}
                    tagById={tagById}
                    onSelectListId={setActiveListId}
                    onSelectTagId={setActiveTagId}
                    onQuickPlayStatusChange={(e, s) => void handleQuickPlayStatusChange(e, s)}
                    onQuickBookStatusChange={(e, s) => void handleQuickBookStatusChange(e, s)}
                    onTogglePlayOwned={(e) => void handleTogglePlayOwned(e)}
                    onToggleBookOwned={(e) => void handleToggleBookOwned(e)}
                    onEditPlay={setEditTarget}
                    onEditBook={setEditBookTarget}
                  />
                );
              })}
            </ul>
          )}
        </div>
      )}

      {editTarget && (
        <LibraryEntryModal
          userId={userId}
          editionId={editTarget.edition_id}
          editionTitle={editTarget.title_fa}
          initialEntry={editTarget}
          lists={lists}
          tags={tags}
          autoFillDates={preferences.auto_fill_reading_dates}
          onClose={() => setEditTarget(null)}
        />
      )}

      {editBookTarget && (
        <BookLibraryEntryModal
          userId={userId}
          bookId={editBookTarget.book_id}
          bookTitle={editBookTarget.title_fa}
          initialEntry={editBookTarget}
          lists={lists}
          tags={tags}
          autoFillDates={preferences.auto_fill_reading_dates}
          onClose={() => setEditBookTarget(null)}
        />
      )}
    </section>
  );
}
