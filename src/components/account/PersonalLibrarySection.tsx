import React, { useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import {
  BarChart3,
  Bookmark,
  BookMarked,
  BookOpen,
  Calendar,
  CalendarClock,
  CheckCircle2,
  ExternalLink,
  FolderPlus,
  Library,
  ListFilter,
  Pencil,
  RotateCcw,
  Search,
  StickyNote,
  Trash2,
  X,
  XCircle,
} from 'lucide-react';
import { toast } from 'sonner';
import { useMyLibrary } from '../../hooks/useUserAccount';
import {
  createReadingList,
  deleteReadingList,
  isAccountMigrationMissingError,
  updateReadingList,
  upsertLibraryEntry,
  upsertUserProfile,
} from './accountActions';
import LibraryEntryModal from './LibraryEntryModal';
import LibraryStatsSection from './LibraryStatsSection';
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
import type { ReadingStatus, UserLibraryEntry, UserReadingList } from '../../types';

type ShelfFilter = 'all' | 'owned' | ReadingStatus;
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
  const [shelf, setShelf] = useState<ShelfFilter>('all');
  const [activeListId, setActiveListId] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [sortMode, setSortMode] = useState<LibrarySortMode>('updated');
  const [editTarget, setEditTarget] = useState<UserLibraryEntry | null>(null);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [savingAutoFill, setSavingAutoFill] = useState(false);

  // Custom list create / rename state
  const [showNewListForm, setShowNewListForm] = useState(false);
  const [newListName, setNewListName] = useState('');
  const [newListDesc, setNewListDesc] = useState('');
  const [savingList, setSavingList] = useState(false);
  const [editingList, setEditingList] = useState<UserReadingList | null>(null);
  const [editListName, setEditListName] = useState('');

  const shelfRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const viewTabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const entries = useMemo(() => data?.entries || [], [data]);
  const lists = useMemo(() => data?.lists || [], [data]);
  const goals = useMemo(() => data?.goals || [], [data]);
  const preferences = useMemo(
    () =>
      data?.preferences || {
        auto_fill_reading_dates: true,
        show_reading_stats_publicly: false,
      },
    [data]
  );

  const counts = useMemo(() => {
    const c: Record<ShelfFilter, number> = {
      all: entries.length,
      owned: 0,
      want_to_read: 0,
      reading: 0,
      read: 0,
      dropped: 0,
    };
    for (const e of entries) {
      if (e.is_owned) c.owned += 1;
      if (e.reading_status) c[e.reading_status] += 1;
    }
    return c;
  }, [entries]);

  const filteredEntries = useMemo(() => {
    const q = normalizeFarsi(searchTerm).toLowerCase();
    const matched = entries.filter((entry) => {
      if (activeListId && !entry.list_ids.includes(activeListId)) return false;
      if (shelf === 'owned' && !entry.is_owned) return false;
      if (shelf !== 'all' && shelf !== 'owned' && entry.reading_status !== shelf) return false;
      if (q) {
        const hay = [
          entry.title_fa,
          ...(entry.playwright_fa || []),
          ...(entry.translator_fa || []),
          entry.publisher || '',
          entry.personal_note || '',
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (sortMode === 'title') {
      return [...matched].sort((a, b) => a.title_fa.localeCompare(b.title_fa, 'fa'));
    }
    if (sortMode === 'read_date') {
      return [...matched].sort((a, b) => {
        const da = a.finished_at || a.started_at || '';
        const db = b.finished_at || b.started_at || '';
        if (da && db) return db.localeCompare(da);
        if (da) return -1;
        if (db) return 1;
        return b.updated_at.localeCompare(a.updated_at);
      });
    }
    return matched;
  }, [entries, shelf, activeListId, searchTerm, sortMode]);

  const listNameById = useMemo(() => {
    const map = new Map<string, string>();
    for (const l of lists) map.set(l.id, l.name);
    return map;
  }, [lists]);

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

  const handleQuickStatusChange = async (
    entry: UserLibraryEntry,
    nextStatus: ReadingStatus | null
  ) => {
    setUpdatingId(entry.edition_id);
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
      setUpdatingId(null);
    }
  };

  const handleToggleOwned = async (entry: UserLibraryEntry) => {
    setUpdatingId(entry.edition_id);
    try {
      await upsertLibraryEntry({
        editionId: entry.edition_id,
        readingStatus: entry.reading_status,
        isOwned: !entry.is_owned,
        personalNote: entry.personal_note,
        listIds: entry.list_ids,
      });
      invalidateAccountQueries(queryClient);
    } catch (err) {
      toast.error(extractErrorMessage(err, 'خطا در تغییر وضعیت مالکیت'));
    } finally {
      setUpdatingId(null);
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
      toast.success(`فهرست «${created.name}» ساخته شد.`);
    } catch (err) {
      toast.error(extractErrorMessage(err, 'خطا در ساخت فهرست'));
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
      toast.success('نام فهرست به‌روزرسانی شد.');
    } catch (err) {
      toast.error(extractErrorMessage(err, 'خطا در ویرایش فهرست'));
    } finally {
      setSavingList(false);
    }
  };

  const handleDeleteList = async (list: UserReadingList) => {
    try {
      await deleteReadingList(list.id);
      if (activeListId === list.id) setActiveListId(null);
      invalidateAccountQueries(queryClient);
      toast.success(`فهرست «${list.name}» حذف شد.`);
    } catch (err) {
      toast.error(extractErrorMessage(err, 'خطا در حذف فهرست'));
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
            مدیریت نمایشنامه‌های کتابخانه، ثبت تاریخ‌های مطالعهٔ شمسی، هدف سالانه و گزارش‌های تحلیلی.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {activeView === 'list' && (
            <button
              type="button"
              onClick={() => setShowNewListForm((prev) => !prev)}
              className="min-h-[38px] px-3.5 py-1.5 rounded-xl border border-border-strong bg-surface hover:bg-subtle text-xs font-semibold text-ink inline-flex items-center gap-1.5 cursor-pointer"
            >
              <FolderPlus className="w-3.5 h-3.5 text-accent" strokeWidth={1.75} aria-hidden="true" />
              <span>فهرست جدید</span>
            </button>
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
              <span className="text-xs opacity-75">({formatPersianNumber(entries.length)})</span>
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
            {!isLoading && counts.read > 0 && (
              <span className="text-xs opacity-75">({formatPersianNumber(counts.read)})</span>
            )}
          </button>
        </div>
      )}

      {/* Create New Custom List Form */}
      {showNewListForm && activeView === 'list' && (
        <form
          onSubmit={handleCreateList}
          className="surface-card rounded-xl p-4 space-y-3 print:hidden"
        >
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-ink">ساخت فهرست سفارشی جدید</h3>
            <button
              type="button"
              onClick={() => setShowNewListForm(false)}
              className="p-1 text-ink-muted hover:text-ink cursor-pointer"
              aria-label="بستن فرم"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              type="text"
              value={newListName}
              onChange={(e) => setNewListName(e.target.value)}
              placeholder="نام فهرست (مثلاً: برای اجرا، مونولوگ‌های زن)..."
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
              {savingList ? 'در حال ساخت...' : 'ایجاد فهرست'}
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
            برای فعال شدن کتابخانهٔ شخصی، لطفاً مایگریشن جدید <span dir="ltr" className="font-mono">20261216000000_user_account_hub.sql</span> را روی پروژهٔ سوپابیس خود اجرا کنید.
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
            preferences={preferences}
            onEditEntry={setEditTarget}
            onJumpToUndated={() => {
              setActiveView('list');
              setShelf('read');
              setSortMode('read_date');
            }}
          />
        )
      ) : (
        <div className="surface-card rounded-xl p-4 sm:p-5 space-y-4">
          {/* Shelf Filter Tabs */}
          <div
            role="tablist"
            aria-label="قفسه‌های کتابخانه"
            className="flex items-center gap-1.5 overflow-x-auto pb-1 border-b border-border"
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
                placeholder="جست‌وجو در عنوان، نویسنده یا یادداشت‌های کتابخانه..."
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

          {/* Custom Lists Filter Chips */}
          {lists.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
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
                          title="تغییر نام فهرست"
                          aria-label={`تغییر نام فهرست ${list.name}`}
                          className="p-1.5 text-ink-muted hover:text-accent cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteList(list)}
                          title="حذف فهرست"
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

          {/* Inline List Rename Bar */}
          {editingList && (
            <form
              onSubmit={handleRenameList}
              className="p-3 rounded-xl bg-subtle/60 border border-border flex flex-wrap items-center gap-2"
            >
              <span className="text-xs font-semibold text-ink-muted">تغییر نام فهرست:</span>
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

          {/* Entries List */}
          {isLoading ? (
            <div className="space-y-3 animate-pulse" role="status" aria-live="polite">
              <div className="h-20 rounded-xl bg-subtle" />
              <div className="h-20 rounded-xl bg-subtle" />
              <div className="h-20 rounded-xl bg-subtle" />
            </div>
          ) : entries.length === 0 ? (
            <div className="py-12 text-center space-y-3">
              <Library className="w-9 h-9 mx-auto text-ink-muted/60" strokeWidth={1.5} aria-hidden="true" />
              <div className="space-y-1">
                <p className="text-sm font-semibold text-ink">کتابخانهٔ شخصی شما هنوز خالی است</p>
                <p className="text-xs text-ink-muted max-w-md mx-auto">
                  روی هر نمایشنامه در کاتالوگ دکمهٔ «افزودن به کتابخانه» را بزنید تا آن را با برچسب «دارم»، «در حال خواندن»، «خوانده‌ام»، تاریخ مطالعه یا فهرست‌های دلخواه ذخیره کنید.
                </p>
              </div>
              <Link
                to="/"
                className="inline-flex items-center gap-1.5 min-h-[40px] px-4 py-2 rounded-xl bg-accent text-accent-fg text-xs font-bold hover:bg-accent-hover transition-colors"
              >
                <span>جست‌وجو در کاتالوگ نمایشنامه‌ها</span>
              </Link>
            </div>
          ) : filteredEntries.length === 0 ? (
            <div className="py-10 text-center space-y-2">
              <p className="text-sm text-ink-muted">
                موردی مطابق این قفسه یا عبارت جست‌وجو در کتابخانهٔ شما یافت نشد.
              </p>
              <button
                type="button"
                onClick={() => {
                  setShelf('all');
                  setActiveListId(null);
                  setSearchTerm('');
                }}
                className="text-xs font-semibold text-accent hover:underline cursor-pointer"
              >
                نمایش همهٔ آثار کتابخانه
              </button>
            </div>
          ) : (
            <ul className="divide-y divide-border">
              {filteredEntries.map((entry) => {
                const isBusy = updatingId === entry.edition_id;
                const metaParts = [
                  entry.playwright_fa?.length ? joinNamesFromArray(entry.playwright_fa) : null,
                  entry.translator_fa?.length
                    ? `ترجمه: ${joinNamesFromArray(entry.translator_fa)}`
                    : null,
                  entry.publisher || null,
                  entry.publication_year_solar
                    ? formatPersianYear(entry.publication_year_solar)
                    : null,
                ].filter(Boolean);

                const days = calculateReadingDays(entry.started_at, entry.finished_at);
                const readingDateParts = [
                  entry.started_at ? `شروع: ${formatJalaliDate(entry.started_at, 'long')}` : null,
                  entry.finished_at ? `پایان: ${formatJalaliDate(entry.finished_at, 'long')}` : null,
                  days !== null ? `در ${formatPersianNumber(days)} روز` : null,
                ].filter(Boolean);

                const listLabels = entry.list_ids
                  .map((id) => listNameById.get(id))
                  .filter(Boolean) as string[];

                return (
                  <li key={entry.edition_id} className="py-4 first:pt-1 last:pb-1 space-y-2.5">
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                          <Link
                            to={`/play/${entry.edition_id}`}
                            className="text-sm sm:text-base font-bold text-ink hover:text-accent transition-colors"
                          >
                            <bdi>{entry.title_fa}</bdi>
                          </Link>

                          {entry.is_owned && (
                            <span className="inline-flex items-center gap-1 text-xs font-semibold text-success">
                              <BookMarked className="w-3.5 h-3.5 shrink-0" strokeWidth={2} aria-hidden="true" />
                              <span>دارم</span>
                            </span>
                          )}

                          {entry.reading_status && (
                            <span className="inline-flex items-center gap-1 text-xs font-semibold text-accent">
                              {entry.reading_status === 'read' ? (
                                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" strokeWidth={2} aria-hidden="true" />
                              ) : entry.reading_status === 'reading' ? (
                                <BookOpen className="w-3.5 h-3.5 shrink-0" strokeWidth={2} aria-hidden="true" />
                              ) : entry.reading_status === 'dropped' ? (
                                <XCircle className="w-3.5 h-3.5 shrink-0 text-danger" strokeWidth={2} aria-hidden="true" />
                              ) : (
                                <Bookmark className="w-3.5 h-3.5 shrink-0" strokeWidth={2} aria-hidden="true" />
                              )}
                              <span>{getReadingStatusLabel(entry.reading_status)}</span>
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

                        {listLabels.length > 0 && (
                          <p className="text-xs text-ink-muted">
                            <span className="font-medium text-ink">فهرست‌ها: </span>
                            {listLabels.join(' · ')}
                          </p>
                        )}
                      </div>

                      {/* Quick Row Controls */}
                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <select
                          aria-label={`تغییر وضعیت خوانش ${entry.title_fa}`}
                          value={entry.reading_status || ''}
                          disabled={isBusy}
                          onChange={(e) =>
                            handleQuickStatusChange(
                              entry,
                              (e.target.value || null) as ReadingStatus | null
                            )
                          }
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
                          onClick={() => handleToggleOwned(entry)}
                          aria-pressed={entry.is_owned}
                          className={`min-h-[36px] px-2.5 py-1 rounded-lg border text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50 ${
                            entry.is_owned
                              ? 'bg-success-soft text-success border-success/30'
                              : 'bg-surface text-ink-muted border-border-strong hover:text-ink'
                          }`}
                        >
                          {entry.is_owned ? 'دارم ✓' : 'دارم'}
                        </button>

                        <button
                          type="button"
                          onClick={() => setEditTarget(entry)}
                          className="min-h-[36px] px-2.5 py-1 rounded-lg border border-border-strong bg-surface hover:border-accent hover:text-accent text-xs font-semibold text-ink inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
                          <span>تاریخ، فهرست و یادداشت</span>
                        </button>

                        <Link
                          to={`/play/${entry.edition_id}`}
                          className="min-h-[36px] px-2.5 py-1 rounded-lg bg-subtle hover:bg-accent-soft text-xs font-semibold text-ink hover:text-accent inline-flex items-center gap-1 transition-colors"
                          aria-label={`مشاهدهٔ صفحهٔ ${entry.title_fa}`}
                        >
                          <ExternalLink className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
                        </Link>
                      </div>
                    </div>

                    {entry.personal_note && (
                      <div className="flex items-start gap-2 p-2.5 rounded-lg bg-subtle/60 border border-border text-xs text-ink">
                        <StickyNote className="w-3.5 h-3.5 text-accent shrink-0 mt-0.5" strokeWidth={1.75} aria-hidden="true" />
                        <p className="leading-relaxed whitespace-pre-wrap"><bdi>{entry.personal_note}</bdi></p>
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
          autoFillDates={preferences.auto_fill_reading_dates}
          onClose={() => setEditTarget(null)}
        />
      )}
    </section>
  );
}
