import React, { useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import {
  BarChart3,
  Book as BookIcon,
  Bookmark,
  BookMarked,
  BookOpen,
  Calendar,
  CalendarClock,
  CheckCircle2,
  ExternalLink,
  FolderPlus,
  Hash,
  Library,
  ListFilter,
  Pencil,
  RotateCcw,
  Search,
  StickyNote,
  Tag,
  Trash2,
  X,
  XCircle,
} from 'lucide-react';
import { toast } from 'sonner';
import { useMyLibrary } from '../../hooks/useUserAccount';
import {
  createPersonalTag,
  createReadingList,
  deletePersonalTag,
  deleteReadingList,
  isAccountMigrationMissingError,
  updatePersonalTag,
  updateReadingList,
  upsertBookLibraryEntry,
  upsertLibraryEntry,
  upsertUserProfile,
} from './accountActions';
import LibraryEntryModal from './LibraryEntryModal';
import BookLibraryEntryModal from './BookLibraryEntryModal';
import LibraryStatsSection from './LibraryStatsSection';
import { PERSONAL_TAG_COLORS, getPersonalTagColorMeta } from './personalTagColors';
import {
  READING_STATUS_OPTIONS,
  getReadingStatusLabel,
} from '../../constants/editionConstants';
import {
  formatPersianNumber,
  formatPersianYear,
  mirrorHorizontalInRTL,
} from '../../utils/bilingual';
import {
  calculateReadingDays,
  formatJalaliDate,
  getTodayIsoDate,
} from '../../utils/jalaliDate';
import { joinNamesFromArray, normalizeFarsi } from '../../utils/textUtils';
import { invalidateAccountQueries } from '../../utils/cacheInvalidation';
import { extractErrorMessage } from '../../utils/formErrorUtils';
import type {
  PersonalTagColor,
  ReadingStatus,
  UserBookLibraryEntry,
  UserLibraryEntry,
  UserPersonalTag,
  UserReadingList,
} from '../../types';

type ShelfFilter = 'all' | 'owned' | ReadingStatus;
type ItemTypeFilter = 'all' | 'plays' | 'books';
type LibraryViewTab = 'list' | 'stats';
type LibrarySortMode = 'updated' | 'read_date' | 'title';

type UnifiedLibraryItem =
  | { kind: 'play'; entry: UserLibraryEntry }
  | { kind: 'book'; entry: UserBookLibraryEntry };

interface PersonalLibrarySectionProps {
  userId: string;
  compactHeader?: boolean;
  initialView?: LibraryViewTab;
  ownerDisplayName?: string;
}

const SHELF_TABS: Array<{ id: ShelfFilter; label: string }> = [
  { id: 'all', label: 'همه' },
  { id: 'owned', label: 'دارم' },
  { id: 'reading', label: 'در حال خواندن' },
  { id: 'want_to_read', label: 'می‌خواهم بخوانم' },
  { id: 'read', label: 'خوانده‌ام' },
  { id: 'dropped', label: 'رها شده' },
];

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

  // Personal category (list) create / rename state
  const [showNewListForm, setShowNewListForm] = useState(false);
  const [newListName, setNewListName] = useState('');
  const [newListDesc, setNewListDesc] = useState('');
  const [savingList, setSavingList] = useState(false);
  const [editingList, setEditingList] = useState<UserReadingList | null>(null);
  const [editListName, setEditListName] = useState('');

  // Personal tag create / edit state
  const [showNewTagForm, setShowNewTagForm] = useState(false);
  const [newTagName, setNewTagName] = useState('');
  const [newTagColor, setNewTagColor] = useState<PersonalTagColor>('accent');
  const [savingTag, setSavingTag] = useState(false);
  const [editingTag, setEditingTag] = useState<UserPersonalTag | null>(null);
  const [editTagName, setEditTagName] = useState('');
  const [editTagColor, setEditTagColor] = useState<PersonalTagColor>('accent');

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

  const filteredItems = useMemo(() => {
    const q = normalizeFarsi(searchTerm).toLowerCase();
    const matched = unifiedItems.filter((item) => {
      const entry = item.entry;
      const entryTagIds = entry.tag_ids || [];

      if (activeListId && !entry.list_ids.includes(activeListId)) return false;
      if (activeTagId && !entryTagIds.includes(activeTagId)) return false;
      if (shelf === 'owned' && !entry.is_owned) return false;
      if (shelf !== 'all' && shelf !== 'owned' && entry.reading_status !== shelf) return false;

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
      let nextStartedAt = entry.started_at ?? null;
      let nextFinishedAt = entry.finished_at ?? null;
      let shouldUpdateDates = false;

      if (preferences.auto_fill_reading_dates && nextStatus) {
        const today = getTodayIsoDate();
        if (nextStatus === 'reading' && !nextStartedAt) {
          nextStartedAt = today;
          shouldUpdateDates = true;
        } else if (nextStatus === 'read' && !nextFinishedAt) {
          nextFinishedAt = today;
          shouldUpdateDates = true;
        }
      }

      await upsertLibraryEntry({
        editionId: entry.edition_id,
        readingStatus: nextStatus,
        isOwned: entry.is_owned,
        personalNote: entry.personal_note,
        listIds: entry.list_ids,
        tagIds: entry.tag_ids ?? [],
        ...(shouldUpdateDates
          ? {
              startedAt: nextStartedAt,
              finishedAt: nextFinishedAt,
              updateDates: true,
            }
          : {}),
      });
      invalidateAccountQueries(queryClient);
    } catch (err) {
      toast.error(extractErrorMessage(err, 'خطا در به‌روزرسانی وضعیت خوانش'));
    } finally {
      setUpdatingKey(null);
    }
  };

  const handleTogglePlayOwned = async (entry: UserLibraryEntry) => {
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
      let nextStartedAt = entry.started_at ?? null;
      let nextFinishedAt = entry.finished_at ?? null;
      let shouldUpdateDates = false;

      if (preferences.auto_fill_reading_dates && nextStatus) {
        const today = getTodayIsoDate();
        if (nextStatus === 'reading' && !nextStartedAt) {
          nextStartedAt = today;
          shouldUpdateDates = true;
        } else if (nextStatus === 'read' && !nextFinishedAt) {
          nextFinishedAt = today;
          shouldUpdateDates = true;
        }
      }

      await upsertBookLibraryEntry({
        bookId: entry.book_id,
        readingStatus: nextStatus,
        isOwned: entry.is_owned,
        personalNote: entry.personal_note,
        listIds: entry.list_ids,
        tagIds: entry.tag_ids,
        ...(shouldUpdateDates
          ? {
              startedAt: nextStartedAt,
              finishedAt: nextFinishedAt,
              updateDates: true,
            }
          : {}),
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

  const handleCreateList = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newListName.trim()) return;
    setSavingList(true);
    try {
      const created = await createReadingList(userId, newListName, newListDesc);
      setNewListName('');
      setNewListDesc('');
      setShowNewListForm(false);
      invalidateAccountQueries(queryClient);
      toast.success(`دسته‌بندی «${created.name}» ساخته شد.`);
    } catch (err) {
      toast.error(extractErrorMessage(err, 'خطا در ساخت دسته‌بندی'));
    } finally {
      setSavingList(false);
    }
  };

  const handleRenameList = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingList || !editListName.trim()) return;
    setSavingList(true);
    try {
      await updateReadingList(editingList.id, editListName, editingList.description || undefined);
      setEditingList(null);
      setEditListName('');
      invalidateAccountQueries(queryClient);
      toast.success('نام دسته‌بندی به‌روزرسانی شد.');
    } catch (err) {
      toast.error(extractErrorMessage(err, 'خطا در ویرایش دسته‌بندی'));
    } finally {
      setSavingList(false);
    }
  };

  const handleDeleteList = async (list: UserReadingList) => {
    try {
      await deleteReadingList(list.id);
      if (activeListId === list.id) setActiveListId(null);
      invalidateAccountQueries(queryClient);
      toast.success(`دسته‌بندی «${list.name}» حذف شد.`);
    } catch (err) {
      toast.error(extractErrorMessage(err, 'خطا در حذف دسته‌بندی'));
    }
  };

  const handleCreateTag = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = newTagName.replace(/^#+/, '').trim();
    if (!cleaned) return;
    setSavingTag(true);
    try {
      const created = await createPersonalTag(cleaned, newTagColor);
      setNewTagName('');
      setNewTagColor('accent');
      setShowNewTagForm(false);
      invalidateAccountQueries(queryClient);
      toast.success(`برچسب «#${created.name}» ساخته شد.`);
    } catch (err) {
      toast.error(extractErrorMessage(err, 'خطا در ساخت برچسب شخصی'));
    } finally {
      setSavingTag(false);
    }
  };

  const handleUpdateTag = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingTag || !editTagName.replace(/^#+/, '').trim()) return;
    setSavingTag(true);
    try {
      await updatePersonalTag(editingTag.id, editTagName, editTagColor);
      setEditingTag(null);
      setEditTagName('');
      invalidateAccountQueries(queryClient);
      toast.success('برچسب شخصی به‌روزرسانی شد.');
    } catch (err) {
      toast.error(extractErrorMessage(err, 'خطا در ویرایش برچسب شخصی'));
    } finally {
      setSavingTag(false);
    }
  };

  const handleDeleteTag = async (tag: UserPersonalTag) => {
    try {
      await deletePersonalTag(tag.id);
      if (activeTagId === tag.id) setActiveTagId(null);
      invalidateAccountQueries(queryClient);
      toast.success(`برچسب «#${tag.name}» حذف شد.`);
    } catch (err) {
      toast.error(extractErrorMessage(err, 'خطا در حذف برچسب شخصی'));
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

      {/* Create New Category Form */}
      {showNewListForm && activeView === 'list' && (
        <form
          onSubmit={handleCreateList}
          className="surface-card rounded-xl p-4 space-y-3 print:hidden"
        >
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-ink">ساخت دسته‌بندی (فهرست) شخصی جدید</h3>
            <button
              type="button"
              onClick={() => setShowNewListForm(false)}
              className="p-1 text-ink-muted hover:text-ink cursor-pointer"
              aria-label="بستن فرم دسته‌بندی"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              type="text"
              value={newListName}
              onChange={(e) => setNewListName(e.target.value)}
              placeholder="نام دسته‌بندی (مثلاً: برای اجرا، مونولوگ‌های زن، قفسهٔ مدرن)..."
              maxLength={100}
              required
              className="min-h-[40px] px-3 py-2 text-sm border border-border-strong rounded-xl bg-surface text-ink placeholder:text-ink-muted focus:border-accent focus:ring-2 focus:ring-accent/20"
            />
            <input
              type="text"
              value={newListDesc}
              onChange={(e) => setNewListDesc(e.target.value)}
              placeholder="توضیح کوتاه (اختیاری)..."
              maxLength={400}
              className="min-h-[40px] px-3 py-2 text-sm border border-border-strong rounded-xl bg-surface text-ink placeholder:text-ink-muted focus:border-accent focus:ring-2 focus:ring-accent/20"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowNewListForm(false)}
              className="min-h-[38px] px-3.5 py-1.5 rounded-xl border border-border text-xs font-semibold text-ink-muted hover:text-ink cursor-pointer"
            >
              انصراف
            </button>
            <button
              type="submit"
              disabled={savingList || !newListName.trim()}
              className="min-h-[38px] px-4 py-1.5 rounded-xl bg-accent text-accent-fg text-xs font-bold hover:bg-accent-hover disabled:opacity-50 cursor-pointer"
            >
              {savingList ? 'در حال ساخت...' : 'ایجاد دسته‌بندی'}
            </button>
          </div>
        </form>
      )}

      {/* Create New Personal Tag Form */}
      {showNewTagForm && activeView === 'list' && (
        <form
          onSubmit={handleCreateTag}
          className="surface-card rounded-xl p-4 space-y-3 print:hidden"
        >
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-ink">ساخت برچسب شخصی جدید</h3>
            <button
              type="button"
              onClick={() => setShowNewTagForm(false)}
              className="p-1 text-ink-muted hover:text-ink cursor-pointer"
              aria-label="بستن فرم برچسب"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative flex-1 min-w-[200px]">
              <Hash
                className="w-4 h-4 text-ink-muted absolute top-1/2 -translate-y-1/2 start-3 pointer-events-none"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              <input
                type="text"
                value={newTagName}
                onChange={(e) => setNewTagName(e.target.value)}
                placeholder="نام برچسب (مثلاً: کمدی سیاه، تمرین، امانتی)..."
                maxLength={50}
                required
                className="w-full min-h-[40px] ps-9 pe-3 py-2 text-sm border border-border-strong rounded-xl bg-surface text-ink placeholder:text-ink-muted focus:border-accent focus:ring-2 focus:ring-accent/20"
              />
            </div>

            <div
              className="inline-flex items-center gap-1.5 px-2.5 min-h-[40px] rounded-xl border border-border bg-subtle/40"
              role="radiogroup"
              aria-label="رنگ برچسب"
            >
              <span className="text-xs text-ink-muted me-1">رنگ:</span>
              {PERSONAL_TAG_COLORS.map((c) => {
                const active = newTagColor === c.value;
                return (
                  <button
                    key={c.value}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    aria-label={`رنگ ${c.label}`}
                    title={c.label}
                    onClick={() => setNewTagColor(c.value)}
                    className={`w-6 h-6 rounded-full inline-flex items-center justify-center cursor-pointer transition-transform ${
                      active ? 'ring-2 ring-offset-1 ring-ink scale-105' : 'opacity-70 hover:opacity-100'
                    }`}
                  >
                    <span className={`w-3.5 h-3.5 rounded-full ${c.dotClass}`} />
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowNewTagForm(false)}
              className="min-h-[38px] px-3.5 py-1.5 rounded-xl border border-border text-xs font-semibold text-ink-muted hover:text-ink cursor-pointer"
            >
              انصراف
            </button>
            <button
              type="submit"
              disabled={savingTag || !newTagName.replace(/^#+/, '').trim()}
              className="min-h-[38px] px-4 py-1.5 rounded-xl bg-accent text-accent-fg text-xs font-bold hover:bg-accent-hover disabled:opacity-50 cursor-pointer"
            >
              {savingTag ? 'در حال ساخت...' : 'ایجاد برچسب'}
            </button>
          </div>
        </form>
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
                  onChange={handleToggleAutoFillDates}
                  className="w-3.5 h-3.5 rounded accent-accent"
                />
                <CalendarClock className="w-3.5 h-3.5 text-accent shrink-0" strokeWidth={1.75} aria-hidden="true" />
                <span className="whitespace-nowrap">ثبت خودکار تاریخ مطالعه</span>
              </label>
            </div>
          </div>

          {/* Personal Categories (Lists) Filter Bar */}
          {lists.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-semibold text-ink-muted inline-flex items-center gap-1 me-1">
                <Library className="w-3.5 h-3.5 text-accent" strokeWidth={1.75} aria-hidden="true" />
                <span>دسته‌بندی‌ها:</span>
              </span>
              <button
                type="button"
                onClick={() => setActiveListId(null)}
                className={`min-h-[34px] px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  activeListId === null
                    ? 'bg-accent text-accent-fg'
                    : 'bg-subtle text-ink-muted hover:text-ink'
                }`}
              >
                همهٔ فهرست‌ها
              </button>
              {lists.map((list) => {
                const active = activeListId === list.id;
                return (
                  <div key={list.id} className="inline-flex items-center gap-0.5">
                    <button
                      type="button"
                      onClick={() => setActiveListId(active ? null : list.id)}
                      className={`min-h-[34px] px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap tabular-nums ${
                        active
                          ? 'bg-accent text-accent-fg'
                          : 'bg-subtle text-ink hover:bg-accent-soft hover:text-accent'
                      }`}
                    >
                      <bdi>{list.name}</bdi> ({formatPersianNumber(list.item_count)})
                    </button>
                    {active && (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingList(list);
                            setEditListName(list.name);
                          }}
                          title="تغییر نام دسته‌بندی"
                          aria-label={`تغییر نام فهرست ${list.name}`}
                          className="p-1.5 text-ink-muted hover:text-accent cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteList(list)}
                          title="حذف دسته‌بندی"
                          aria-label={`حذف فهرست ${list.name}`}
                          className="p-1.5 text-ink-muted hover:text-danger cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* Inline Category Rename Bar */}
          {editingList && (
            <form
              onSubmit={handleRenameList}
              className="p-3 rounded-xl bg-subtle/60 border border-border flex flex-wrap items-center gap-2"
            >
              <span className="text-xs font-semibold text-ink-muted">تغییر نام دسته‌بندی:</span>
              <input
                type="text"
                value={editListName}
                onChange={(e) => setEditListName(e.target.value)}
                maxLength={100}
                className="flex-1 min-w-[160px] min-h-[36px] px-3 py-1 text-xs border border-border-strong rounded-lg bg-surface text-ink"
              />
              <button
                type="submit"
                disabled={savingList || !editListName.trim()}
                className="min-h-[36px] px-3 py-1 rounded-lg bg-accent text-accent-fg text-xs font-bold cursor-pointer disabled:opacity-50"
              >
                ذخیره
              </button>
              <button
                type="button"
                onClick={() => setEditingList(null)}
                className="min-h-[36px] px-3 py-1 rounded-lg text-xs text-ink-muted hover:text-ink cursor-pointer"
              >
                انصراف
              </button>
            </form>
          )}

          {/* Personal Tags Filter Bar */}
          {tags.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-border/60">
              <span className="text-[11px] font-semibold text-ink-muted inline-flex items-center gap-1 me-1">
                <Tag className="w-3.5 h-3.5 text-accent" strokeWidth={1.75} aria-hidden="true" />
                <span>برچسب‌های شخصی:</span>
              </span>
              <button
                type="button"
                onClick={() => setActiveTagId(null)}
                className={`min-h-[32px] px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  activeTagId === null
                    ? 'bg-accent text-accent-fg'
                    : 'bg-subtle text-ink-muted hover:text-ink'
                }`}
              >
                همهٔ برچسب‌ها
              </button>
              {tags.map((tag) => {
                const active = activeTagId === tag.id;
                const colorMeta = getPersonalTagColorMeta(tag.color);
                return (
                  <div key={tag.id} className="inline-flex items-center gap-0.5">
                    <button
                      type="button"
                      onClick={() => setActiveTagId(active ? null : tag.id)}
                      className={`min-h-[32px] px-2.5 py-1 rounded-lg border text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap inline-flex items-center gap-1.5 tabular-nums ${
                        active
                          ? colorMeta.activeClass
                          : 'bg-surface border-border text-ink hover:border-border-strong'
                      }`}
                    >
                      <span
                        className={`w-2 h-2 rounded-full shrink-0 ${colorMeta.dotClass}`}
                        aria-hidden="true"
                      />
                      <span>#<bdi>{tag.name}</bdi></span>{' '}
                      <span className="opacity-70">({formatPersianNumber(tag.item_count)})</span>
                    </button>
                    {active && (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingTag(tag);
                            setEditTagName(tag.name);
                            setEditTagColor(tag.color);
                          }}
                          title="ویرایش برچسب"
                          aria-label={`ویرایش برچسب ${tag.name}`}
                          className="p-1.5 text-ink-muted hover:text-accent cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteTag(tag)}
                          title="حذف برچسب"
                          aria-label={`حذف برچسب ${tag.name}`}
                          className="p-1.5 text-ink-muted hover:text-danger cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* Inline Tag Edit Bar */}
          {editingTag && (
            <form
              onSubmit={handleUpdateTag}
              className="p-3 rounded-xl bg-subtle/60 border border-border flex flex-wrap items-center gap-2"
            >
              <span className="text-xs font-semibold text-ink-muted">ویرایش برچسب:</span>
              <input
                type="text"
                value={editTagName}
                onChange={(e) => setEditTagName(e.target.value)}
                maxLength={50}
                className="flex-1 min-w-[140px] min-h-[36px] px-3 py-1 text-xs border border-border-strong rounded-lg bg-surface text-ink"
              />
              <div className="inline-flex items-center gap-1" role="radiogroup" aria-label="تغییر رنگ برچسب">
                {PERSONAL_TAG_COLORS.map((c) => (
                  <button
                    key={c.value}
                    type="button"
                    role="radio"
                    aria-checked={editTagColor === c.value}
                    aria-label={`رنگ ${c.label}`}
                    onClick={() => setEditTagColor(c.value)}
                    className={`w-6 h-6 rounded-full inline-flex items-center justify-center cursor-pointer ${
                      editTagColor === c.value ? 'ring-2 ring-offset-1 ring-ink' : 'opacity-70'
                    }`}
                  >
                    <span className={`w-3.5 h-3.5 rounded-full ${c.dotClass}`} />
                  </button>
                ))}
              </div>
              <button
                type="submit"
                disabled={savingTag || !editTagName.replace(/^#+/, '').trim()}
                className="min-h-[36px] px-3 py-1 rounded-lg bg-accent text-accent-fg text-xs font-bold cursor-pointer disabled:opacity-50"
              >
                ذخیره
              </button>
              <button
                type="button"
                onClick={() => setEditingTag(null)}
                className="min-h-[36px] px-3 py-1 rounded-lg text-xs text-ink-muted hover:text-ink cursor-pointer"
              >
                انصراف
              </button>
            </form>
          )}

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
                const isPlay = item.kind === 'play';
                const rowKey = isPlay ? `play:${item.entry.edition_id}` : `book:${item.entry.book_id}`;
                const isBusy = updatingKey === rowKey;
                const detailHref = isPlay
                  ? `/play/${item.entry.edition_id}`
                  : `/book/${item.entry.book_id}`;

                const metaParts = isPlay
                  ? [
                      item.entry.playwright_fa?.length
                        ? joinNamesFromArray(item.entry.playwright_fa)
                        : null,
                      item.entry.translator_fa?.length
                        ? `ترجمه: ${joinNamesFromArray(item.entry.translator_fa)}`
                        : null,
                      item.entry.publisher || null,
                      item.entry.publication_year_solar
                        ? formatPersianYear(item.entry.publication_year_solar)
                        : null,
                    ].filter(Boolean)
                  : [
                      item.entry.playwrights_fa?.length
                        ? joinNamesFromArray(item.entry.playwrights_fa)
                        : null,
                      item.entry.translators_fa?.length
                        ? `ترجمه: ${joinNamesFromArray(item.entry.translators_fa)}`
                        : null,
                      item.entry.publisher || null,
                      item.entry.publication_year_solar
                        ? formatPersianYear(item.entry.publication_year_solar)
                        : null,
                      item.entry.total_page_count
                        ? `${formatPersianNumber(item.entry.total_page_count)} صفحه`
                        : null,
                    ].filter(Boolean);

                const days = calculateReadingDays(item.entry.started_at, item.entry.finished_at);
                const readingDateParts = [
                  item.entry.started_at
                    ? `شروع: ${formatJalaliDate(item.entry.started_at, 'long')}`
                    : null,
                  item.entry.finished_at
                    ? `پایان: ${formatJalaliDate(item.entry.finished_at, 'long')}`
                    : null,
                  days !== null ? `در ${formatPersianNumber(days)} روز` : null,
                ].filter(Boolean);

                const assignedLists = item.entry.list_ids
                  .map((id) => {
                    const name = listNameById.get(id);
                    return name ? { id, name } : null;
                  })
                  .filter(Boolean) as Array<{ id: string; name: string }>;

                const assignedTags = (item.entry.tag_ids || [])
                  .map((id) => tagById.get(id))
                  .filter(Boolean) as UserPersonalTag[];

                return (
                  <li key={rowKey} className="py-4 first:pt-1 last:pb-1 space-y-2.5">
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                          {!isPlay && (
                            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-ink-muted">
                              <BookIcon className="w-3.5 h-3.5 text-accent shrink-0" strokeWidth={2} aria-hidden="true" />
                              <span>
                                {item.entry.is_collection && item.entry.play_count > 1
                                  ? `کتاب مجموعه (${formatPersianNumber(item.entry.play_count)} نمایشنامه)`
                                  : 'کتاب'}
                              </span>
                            </span>
                          )}

                          <Link
                            to={detailHref}
                            className="text-sm sm:text-base font-bold text-ink hover:text-accent transition-colors"
                          >
                            <bdi>{item.entry.title_fa}</bdi>
                          </Link>

                          {item.entry.is_owned && (
                            <span className="inline-flex items-center gap-1 text-xs font-semibold text-success">
                              <BookMarked className="w-3.5 h-3.5 shrink-0" strokeWidth={2} aria-hidden="true" />
                              <span>دارم</span>
                            </span>
                          )}

                          {item.entry.reading_status && (
                            <span className="inline-flex items-center gap-1 text-xs font-semibold text-accent">
                              {item.entry.reading_status === 'read' ? (
                                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" strokeWidth={2} aria-hidden="true" />
                              ) : item.entry.reading_status === 'reading' ? (
                                <BookOpen className="w-3.5 h-3.5 shrink-0" strokeWidth={2} aria-hidden="true" />
                              ) : item.entry.reading_status === 'dropped' ? (
                                <XCircle className="w-3.5 h-3.5 shrink-0 text-danger" strokeWidth={2} aria-hidden="true" />
                              ) : (
                                <Bookmark className="w-3.5 h-3.5 shrink-0" strokeWidth={2} aria-hidden="true" />
                              )}
                              <span>{getReadingStatusLabel(item.entry.reading_status)}</span>
                            </span>
                          )}
                        </div>

                        {metaParts.length > 0 && (
                          <p className="text-xs text-ink-muted tabular-nums">
                            {metaParts.join(' · ')}
                          </p>
                        )}

                        {readingDateParts.length > 0 && (
                          <p className="text-xs text-accent font-medium inline-flex items-center gap-1.5 tabular-nums">
                            <Calendar className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                            <span>{readingDateParts.join(' · ')}</span>
                          </p>
                        )}

                        {/* Categories & Personal Tags inline metadata (clean, zero-pill editorial style) */}
                        {(assignedLists.length > 0 || assignedTags.length > 0) && (
                          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
                            {assignedLists.length > 0 && (
                              <div className="inline-flex flex-wrap items-center gap-1 text-ink-muted">
                                <span className="font-medium text-ink">فهرست‌ها:</span>
                                {assignedLists.map((lst, i) => (
                                  <React.Fragment key={lst.id}>
                                    {i > 0 && <span aria-hidden="true">·</span>}
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setActiveListId(activeListId === lst.id ? null : lst.id)
                                      }
                                      className="hover:text-accent hover:underline cursor-pointer"
                                    >
                                      <bdi>{lst.name}</bdi>
                                    </button>
                                  </React.Fragment>
                                ))}
                              </div>
                            )}

                            {assignedTags.length > 0 && (
                              <div className="inline-flex flex-wrap items-center gap-x-2 gap-y-0.5">
                                {assignedTags.map((tg) => {
                                  const colorMeta = getPersonalTagColorMeta(tg.color);
                                  return (
                                    <button
                                      key={tg.id}
                                      type="button"
                                      onClick={() =>
                                        setActiveTagId(activeTagId === tg.id ? null : tg.id)
                                      }
                                      className={`inline-flex items-center gap-1 font-medium hover:underline cursor-pointer ${colorMeta.textClass}`}
                                    >
                                      <span
                                        className={`w-1.5 h-1.5 rounded-full shrink-0 ${colorMeta.dotClass}`}
                                        aria-hidden="true"
                                      />
                                      <span>#<bdi>{tg.name}</bdi></span>
                                    </button>
                                  );
                                })}
                              </div>
                            )}
                          </div>
                        )}
                      </div>

                      {/* Quick Row Controls */}
                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <select
                          aria-label={`تغییر وضعیت خوانش ${item.entry.title_fa}`}
                          value={item.entry.reading_status || ''}
                          disabled={isBusy}
                          onChange={(e) => {
                            const nextVal = (e.target.value || null) as ReadingStatus | null;
                            if (isPlay) {
                              void handleQuickPlayStatusChange(item.entry, nextVal);
                            } else {
                              void handleQuickBookStatusChange(item.entry, nextVal);
                            }
                          }}
                          className="min-h-[36px] px-2.5 py-1 text-xs font-medium border border-border-strong rounded-lg bg-surface text-ink focus:border-accent"
                        >
                          <option value="">بدون وضعیت</option>
                          {READING_STATUS_OPTIONS.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                              {opt.label}
                            </option>
                          ))}
                        </select>

                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() =>
                            isPlay
                              ? handleTogglePlayOwned(item.entry)
                              : handleToggleBookOwned(item.entry)
                          }
                          aria-pressed={item.entry.is_owned}
                          className={`min-h-[36px] px-2.5 py-1 rounded-lg border text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50 ${
                            item.entry.is_owned
                              ? 'bg-success-soft text-success border-success/30'
                              : 'bg-surface text-ink-muted border-border-strong hover:text-ink'
                          }`}
                        >
                          {item.entry.is_owned ? 'دارم ✓' : 'دارم'}
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            isPlay
                              ? setEditTarget(item.entry)
                              : setEditBookTarget(item.entry)
                          }
                          className="min-h-[36px] px-2.5 py-1 rounded-lg border border-border-strong bg-surface hover:border-accent hover:text-accent text-xs font-semibold text-ink inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
                          <span>دسته‌بندی، برچسب و تاریخ</span>
                        </button>

                        <Link
                          to={detailHref}
                          className="min-h-[36px] px-2.5 py-1 rounded-lg bg-subtle hover:bg-accent-soft text-xs font-semibold text-ink hover:text-accent inline-flex items-center gap-1 transition-colors"
                          aria-label={`مشاهدهٔ صفحهٔ ${item.entry.title_fa}`}
                        >
                          <ExternalLink className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
                        </Link>
                      </div>
                    </div>

                    {item.entry.personal_note && (
                      <div className="flex items-start gap-2 p-2.5 rounded-lg bg-subtle/60 border border-border text-xs text-ink">
                        <StickyNote className="w-3.5 h-3.5 text-accent shrink-0 mt-0.5" strokeWidth={1.75} aria-hidden="true" />
                        <p className="leading-relaxed whitespace-pre-wrap"><bdi>{item.entry.personal_note}</bdi></p>
                      </div>
                    )}
                  </li>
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
