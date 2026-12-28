import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { Library, RotateCcw } from 'lucide-react';
import { toast } from 'sonner';
import { useDebouncedValue } from '../../hooks/useDebouncedValue';
import { useMyLibrary } from '../../hooks/useUserAccount';
import Pagination from '../search/Pagination';
import {
  isAccountMigrationMissingError,
  upsertBookLibraryEntry,
  upsertLibraryEntry,
  upsertUserProfile,
} from './accountActions';
import LibraryEntryModal from './LibraryEntryModal';
import BookLibraryEntryModal from './BookLibraryEntryModal';
import LibraryLendingSection, { type LendingDashboardSubView } from './LibraryLendingSection';
import LibraryStatsSection from './LibraryStatsSection';
import LibraryCreateForms from './LibraryCreateForms';
import LibraryTaxonomyFilters from './LibraryTaxonomyFilters';
import LibraryItemRow, { type UnifiedLibraryItem } from './LibraryItemRow';
import LibraryHeaderAndTabs from './LibraryHeaderAndTabs';
import LibraryShelfToolbar, {
  type ItemTypeFilter,
  type LibrarySortMode,
  type ShelfFilter,
} from './LibraryShelfToolbar';
import { getTodayIsoDate } from '../../utils/jalaliDate';
import { matchesFarsiSearch, normalizeFarsi } from '../../utils/textUtils';
import { invalidateAccountQueries } from '../../utils/cacheInvalidation';
import { extractErrorMessage } from '../../utils/formErrorUtils';
import type {
  ReadingStatus,
  UserBookLibraryEntry,
  UserLibraryEntry,
  UserPersonalTag,
} from '../../types';

export type LibraryViewTab = 'list' | 'lending' | 'stats';

const PAGE_SIZE = 50;

interface PersonalLibrarySectionProps {
  userId: string;
  compactHeader?: boolean;
  initialView?: LibraryViewTab;
  onViewChange?: (view: LibraryViewTab) => void;
  initialLendingSubView?: LendingDashboardSubView;
  onLendingSubViewChange?: (subView: LendingDashboardSubView) => void;
  ownerDisplayName?: string;
}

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
  onViewChange,
  initialLendingSubView = 'lent',
  onLendingSubViewChange,
  ownerDisplayName,
}: PersonalLibrarySectionProps) {
  const queryClient = useQueryClient();
  const { data, isLoading, isError, error, refetch } = useMyLibrary(userId);
  const [uncontrolledView, setUncontrolledView] = useState<LibraryViewTab>(initialView);
  const activeView = onViewChange ? initialView : uncontrolledView;

  const setActiveView = (nextView: LibraryViewTab) => {
    if (onViewChange) {
      onViewChange(nextView);
    } else {
      setUncontrolledView(nextView);
    }
  };

  const [itemType, setItemType] = useState<ItemTypeFilter>('all');
  const [shelf, setShelf] = useState<ShelfFilter>('all');
  const [activeListId, setActiveListId] = useState<string | null>(null);
  const [activeTagId, setActiveTagId] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const debouncedSearchTerm = useDebouncedValue(searchTerm, 200);
  const [sortMode, setSortMode] = useState<LibrarySortMode>('updated');
  const [page, setPage] = useState(1);
  const [editTarget, setEditTarget] = useState<UserLibraryEntry | null>(null);
  const [editBookTarget, setEditBookTarget] = useState<UserBookLibraryEntry | null>(null);
  const [updatingKey, setUpdatingKey] = useState<string | null>(null);
  const [savingAutoFill, setSavingAutoFill] = useState(false);

  const [showNewListForm, setShowNewListForm] = useState(false);
  const [showNewTagForm, setShowNewTagForm] = useState(false);

  const filterResetKey = `${itemType}|${shelf}|${activeListId ?? ''}|${activeTagId ?? ''}|${debouncedSearchTerm}|${sortMode}`;
  const [prevFilterResetKey, setPrevFilterResetKey] = useState(filterResetKey);
  if (prevFilterResetKey !== filterResetKey) {
    setPrevFilterResetKey(filterResetKey);
    setPage(1);
  }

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
      want_to_read: 0,
      reading: 0,
      read: 0,
      dropped: 0,
    };
    for (const item of unifiedItems) {
      if (item.entry.is_owned) c.owned += 1;
      if (item.entry.reading_status) c[item.entry.reading_status] += 1;
    }
    return c;
  }, [unifiedItems]);

  const readPlaysCount = useMemo(
    () => entries.filter((e) => e.reading_status === 'read').length,
    [entries]
  );

  const checkedOutPlaysCount = useMemo(
    () => entries.filter((e) => e.is_owned && e.lending_status === 'lent').length,
    [entries]
  );

  const filteredItems = useMemo(() => {
    const q = normalizeFarsi(debouncedSearchTerm).toLowerCase();
    const matched = unifiedItems.filter((item) => {
      const entry = item.entry;
      const entryTagIds = entry.tag_ids || [];

      if (activeListId && !entry.list_ids.includes(activeListId)) return false;
      if (activeTagId && !entryTagIds.includes(activeTagId)) return false;
      if (shelf === 'owned' && !entry.is_owned) return false;
      if (shelf !== 'all' && shelf !== 'owned' && entry.reading_status !== shelf) {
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
        if (!matchesFarsiSearch(hayParts.join(' '), q)) return false;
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
  }, [
    unifiedItems,
    shelf,
    activeListId,
    activeTagId,
    debouncedSearchTerm,
    sortMode,
    listNameById,
    tagById,
  ]);

  const totalPages = Math.max(1, Math.ceil(filteredItems.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginatedItems = useMemo(
    () => filteredItems.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE),
    [filteredItems, safePage]
  );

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
      <LibraryHeaderAndTabs
        compactHeader={compactHeader}
        activeView={activeView}
        onSelectView={setActiveView}
        showTabs={!migrationMissing && !isError}
        isLoading={isLoading}
        totalLibraryItems={totalLibraryItems}
        checkedOutPlaysCount={checkedOutPlaysCount}
        readPlaysCount={readPlaysCount}
        onToggleNewListForm={() => {
          setShowNewListForm((prev) => !prev);
          setShowNewTagForm(false);
        }}
        onToggleNewTagForm={() => {
          setShowNewTagForm((prev) => !prev);
          setShowNewListForm(false);
        }}
      />

      {activeView === 'list' && (
        <LibraryCreateForms
          userId={userId}
          showNewListForm={showNewListForm}
          onCloseNewListForm={() => setShowNewListForm(false)}
          showNewTagForm={showNewTagForm}
          onCloseNewTagForm={() => setShowNewTagForm(false)}
        />
      )}

      {migrationMissing ? (
        <div role="alert" className="surface-card rounded-xl p-5 space-y-2 border-warning/40 dark:border-warning/50">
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
          className="surface-card rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-danger/30 dark:border-danger/45 text-sm text-danger"
        >
          <span>{extractErrorMessage(error, 'خطا در بارگذاری کتابخانهٔ شخصی.')}</span>
          <button
            type="button"
            onClick={() => refetch()}
            className="inline-flex items-center justify-center gap-1.5 min-h-[44px] sm:min-h-[36px] px-3 py-1.5 rounded-lg border border-border-strong bg-surface dark:bg-elevated hover:border-accent text-xs font-semibold text-accent transition-colors cursor-pointer shrink-0 self-start sm:self-auto"
          >
            <RotateCcw className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
            <span>تلاش مجدد</span>
          </button>
        </div>
      ) : activeView === 'lending' ? (
        isLoading ? (
          <div className="space-y-4 animate-pulse" role="status" aria-live="polite">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              <div className="h-24 rounded-xl bg-subtle" />
              <div className="h-24 rounded-xl bg-subtle" />
              <div className="h-24 rounded-xl bg-subtle" />
              <div className="h-24 rounded-xl bg-subtle" />
            </div>
            <div className="h-52 rounded-xl bg-subtle" />
            <div className="h-44 rounded-xl bg-subtle" />
          </div>
        ) : (
          <LibraryLendingSection
            userId={userId}
            entries={entries}
            onEditEntry={setEditTarget}
            onSwitchToLibraryList={() => setActiveView('list')}
            initialSubView={initialLendingSubView}
            onSubViewChange={onLendingSubViewChange}
          />
        )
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
          <LibraryShelfToolbar
            isLoading={isLoading}
            shelf={shelf}
            onSelectShelf={setShelf}
            counts={counts}
            itemType={itemType}
            onSelectItemType={setItemType}
            totalLibraryItems={totalLibraryItems}
            playsCount={entries.length}
            booksCount={bookEntries.length}
            searchTerm={searchTerm}
            onSearchTermChange={setSearchTerm}
            sortMode={sortMode}
            onSortModeChange={setSortMode}
            autoFillDates={preferences.auto_fill_reading_dates}
            savingAutoFill={savingAutoFill}
            onToggleAutoFillDates={() => void handleToggleAutoFillDates()}
          />

          <LibraryTaxonomyFilters
            lists={lists}
            tags={tags}
            activeListId={activeListId}
            onSelectListId={setActiveListId}
            activeTagId={activeTagId}
            onSelectTagId={setActiveTagId}
          />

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
                className="inline-flex items-center justify-center gap-1.5 min-h-[44px] sm:min-h-[40px] px-4 py-2 rounded-xl bg-accent text-accent-fg text-xs font-bold hover:bg-accent-hover transition-colors"
              >
                <span>جست‌وجو در کاتالوگ نمایشنامه‌ها و کتاب‌ها</span>
              </Link>
            </div>
          ) : filteredItems.length === 0 ? (
            <div className="py-10 text-center space-y-3">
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
                className="inline-flex items-center justify-center min-h-[44px] sm:min-h-[36px] px-3.5 py-1.5 rounded-lg border border-border-strong bg-surface dark:bg-elevated hover:border-accent text-xs font-semibold text-accent transition-colors cursor-pointer"
              >
                نمایش همهٔ آثار کتابخانه
              </button>
            </div>
          ) : (
            <>
              <ul className="divide-y divide-border">
                {paginatedItems.map((item) => {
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
              {totalPages > 1 && (
                <Pagination
                  page={safePage}
                  totalPages={totalPages}
                  onPageChange={(nextPage) => {
                    setPage(nextPage);
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                />
              )}
            </>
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
