import React, { useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import {
  ArrowUpRight,
  BookCheck,
  BookOpenCheck,
  Handshake,
  Inbox,
  Library,
  ListFilter,
  Search,
} from 'lucide-react';
import { toast } from 'sonner';
import { useMyContactRequests } from '../../hooks/useUserAccount';
import { updateEditionLendingStatus } from './accountActions';
import LibraryBorrowedSection from './LibraryBorrowedSection';
import LendingCheckedOutRow from './LendingCheckedOutRow';
import LendingInventoryPanel from './LendingInventoryPanel';
import {
  computeLendingDashboard,
  filterAndSortCheckedOut,
  filterOwnedInventory,
  getEffectiveLendingStatus,
  type LendingCheckoutSort,
  type LendingInventoryFilter,
} from '../../utils/lendingDashboard';
import {
  computeBorrowedDashboard,
  loadBorrowedCopies,
  saveBorrowedCopies,
  type BorrowedCopyRecord,
} from '../../utils/borrowedCopies';
import { formatPersianNumber, mirrorHorizontalInRTL } from '../../utils/bilingual';
import { invalidateAccountQueries } from '../../utils/cacheInvalidation';
import { extractErrorMessage } from '../../utils/formErrorUtils';
import type { LendingStatus, UserLibraryEntry } from '../../types';

export type LendingDashboardSubView = 'lent' | 'borrowed';

const SUB_VIEW_ORDER: LendingDashboardSubView[] = ['lent', 'borrowed'];

export interface LibraryLendingSectionProps {
  userId: string;
  entries: UserLibraryEntry[];
  onEditEntry: (entry: UserLibraryEntry) => void;
  onSwitchToLibraryList: () => void;
  initialSubView?: LendingDashboardSubView;
  onSubViewChange?: (subView: LendingDashboardSubView) => void;
}

export default function LibraryLendingSection({
  userId,
  entries,
  onEditEntry,
  onSwitchToLibraryList,
  initialSubView = 'lent',
  onSubViewChange,
}: LibraryLendingSectionProps) {
  const queryClient = useQueryClient();
  const inventoryRef = useRef<HTMLElement | null>(null);
  const subTabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const [uncontrolledSubView, setUncontrolledSubView] =
    useState<LendingDashboardSubView>(initialSubView);
  const activeSubView = onSubViewChange ? initialSubView : uncontrolledSubView;

  const setActiveSubView = (nextSubView: LendingDashboardSubView) => {
    if (onSubViewChange) {
      onSubViewChange(nextSubView);
    } else {
      setUncontrolledSubView(nextSubView);
    }
  };

  const [borrowedState, setBorrowedState] = useState<{
    ownerId: string;
    records: BorrowedCopyRecord[];
  }>(() => ({
    ownerId: userId,
    records: loadBorrowedCopies(userId),
  }));

  const borrowedRecords =
    borrowedState.ownerId === userId ? borrowedState.records : loadBorrowedCopies(userId);

  const handleChangeBorrowedRecords = (next: BorrowedCopyRecord[]) => {
    setBorrowedState({ ownerId: userId, records: next });
    saveBorrowedCopies(userId, next);
  };

  const [checkoutSearch, setCheckoutSearch] = useState('');
  const [checkoutSort, setCheckoutSort] = useState<LendingCheckoutSort>('longest_out');
  const [inventoryFilter, setInventoryFilter] = useState<LendingInventoryFilter>('all');
  const [inventorySearch, setInventorySearch] = useState('');

  const [busyEditionId, setBusyEditionId] = useState<string | null>(null);
  const [editingNoteEditionId, setEditingNoteEditionId] = useState<string | null>(null);

  const { data: contactData, isLoading: requestsLoading } = useMyContactRequests(userId, true);

  const dashboard = useMemo(
    () =>
      computeLendingDashboard(
        entries,
        contactData?.incoming || [],
        contactData?.outgoing || []
      ),
    [entries, contactData]
  );

  const borrowedSummary = useMemo(
    () => computeBorrowedDashboard(borrowedRecords, dashboard.outgoingBorrowRequests).summary,
    [borrowedRecords, dashboard.outgoingBorrowRequests]
  );

  const handleSubTabKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>, idx: number) => {
    const dir = mirrorHorizontalInRTL(e.key, e.currentTarget);
    if (!dir) return;
    e.preventDefault();
    const total = SUB_VIEW_ORDER.length;
    const nextIdx = dir === 'next' ? (idx + 1) % total : (idx - 1 + total) % total;
    setActiveSubView(SUB_VIEW_ORDER[nextIdx]);
    subTabRefs.current[nextIdx]?.focus();
  };

  const visibleCheckedOut = useMemo(
    () => filterAndSortCheckedOut(dashboard.checkedOut, checkoutSearch, checkoutSort),
    [dashboard.checkedOut, checkoutSearch, checkoutSort]
  );

  const visibleInventory = useMemo(
    () => filterOwnedInventory(dashboard.ownedPlays, inventoryFilter, inventorySearch),
    [dashboard.ownedPlays, inventoryFilter, inventorySearch]
  );

  const inventoryCounts: Record<LendingInventoryFilter, number> = {
    all: dashboard.summary.totalOwnedCount,
    lent: dashboard.summary.checkedOutCount,
    available: dashboard.summary.availableCount,
    private: dashboard.summary.privateOwnedCount,
  };

  const handleSetLendingStatus = async (
    entry: UserLibraryEntry,
    nextStatus: LendingStatus,
    nextBorrowerNote?: string | null
  ) => {
    if (busyEditionId) return;
    const prevStatus = getEffectiveLendingStatus(entry);
    const shouldUpdateBorrowerNote = nextStatus !== 'lent' || nextBorrowerNote !== undefined;
    const resolvedBorrowerNote =
      nextStatus === 'lent'
        ? nextBorrowerNote !== undefined
          ? nextBorrowerNote
          : entry.borrower_note ?? null
        : null;

    setBusyEditionId(entry.edition_id);
    try {
      await updateEditionLendingStatus({
        editionId: entry.edition_id,
        lendingStatus: nextStatus,
        borrowerNote: resolvedBorrowerNote,
        updateLendingTerms: false,
        updateBorrowerNote: shouldUpdateBorrowerNote,
      });
      invalidateAccountQueries(queryClient);

      if (editingNoteEditionId === entry.edition_id && nextStatus !== 'lent') {
        setEditingNoteEditionId(null);
      }

      if (prevStatus === 'lent' && nextStatus === 'available') {
        toast.success(`بازگشت «${entry.title_fa}» ثبت شد و یادداشت خصوصی امانت‌گیرنده پاک شد.`);
      } else if (nextStatus === 'lent') {
        toast.success(`«${entry.title_fa}» به‌عنوان امانت‌داده‌شده ثبت شد.`);
      } else if (nextStatus === 'available') {
        toast.success(`«${entry.title_fa}» برای امانت فعال شد.`);
      } else {
        toast.success(`اشتراک‌گذاری امانت «${entry.title_fa}» غیرفعال شد.`);
      }
    } catch (err) {
      toast.error(extractErrorMessage(err, 'خطا در به‌روزرسانی وضعیت امانت نسخه'));
    } finally {
      setBusyEditionId(null);
    }
  };

  const handleSaveNote = async (entry: UserLibraryEntry, rawNote: string) => {
    if (busyEditionId) return;
    setBusyEditionId(entry.edition_id);
    try {
      await updateEditionLendingStatus({
        editionId: entry.edition_id,
        lendingStatus: getEffectiveLendingStatus(entry),
        borrowerNote: rawNote.trim() || null,
        updateLendingTerms: false,
        updateBorrowerNote: true,
      });
      invalidateAccountQueries(queryClient);
      setEditingNoteEditionId(null);
      toast.success('یادداشت خصوصی امانت‌گیرنده ذخیره شد.');
    } catch (err) {
      toast.error(extractErrorMessage(err, 'خطا در ذخیرهٔ یادداشت امانت'));
    } finally {
      setBusyEditionId(null);
    }
  };

  const jumpToInventory = (filter: LendingInventoryFilter = 'all') => {
    setInventoryFilter(filter);
    inventoryRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const { summary } = dashboard;

  return (
    <div className="space-y-5" dir="rtl">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div
          role="tablist"
          aria-label="بخش‌های داشبورد امانت"
          className="w-full sm:w-auto grid grid-cols-2 sm:inline-flex items-center rounded-xl bg-subtle dark:bg-canvas/75 border border-border p-1 gap-1"
        >
          <button
            id="lending-subtab-lent"
            ref={(el) => {
              subTabRefs.current[0] = el;
            }}
            type="button"
            role="tab"
            aria-selected={activeSubView === 'lent'}
            aria-controls="lending-subpanel-lent"
            tabIndex={activeSubView === 'lent' ? 0 : -1}
            onClick={() => setActiveSubView('lent')}
            onKeyDown={(e) => handleSubTabKeyDown(e, 0)}
            className={`min-h-[44px] sm:min-h-[38px] px-3 sm:px-4 py-1.5 rounded-lg text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 tabular-nums ${
              activeSubView === 'lent'
                ? 'bg-surface dark:bg-elevated text-ink shadow-xs'
                : 'text-ink-muted hover:text-ink'
            }`}
          >
            <Handshake
              className={`w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0 ${
                summary.checkedOutCount > 0 ? 'text-warning' : 'text-accent'
              }`}
              strokeWidth={1.75}
              aria-hidden="true"
            />
            <span>امانت‌داده‌شده</span>
            {summary.checkedOutCount > 0 && (
              <span className="text-xs font-bold text-warning">
                ({formatPersianNumber(summary.checkedOutCount)})
              </span>
            )}
          </button>

          <button
            id="lending-subtab-borrowed"
            ref={(el) => {
              subTabRefs.current[1] = el;
            }}
            type="button"
            role="tab"
            aria-selected={activeSubView === 'borrowed'}
            aria-controls="lending-subpanel-borrowed"
            tabIndex={activeSubView === 'borrowed' ? 0 : -1}
            onClick={() => setActiveSubView('borrowed')}
            onKeyDown={(e) => handleSubTabKeyDown(e, 1)}
            className={`min-h-[44px] sm:min-h-[38px] px-3 sm:px-4 py-1.5 rounded-lg text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 tabular-nums ${
              activeSubView === 'borrowed'
                ? 'bg-surface dark:bg-elevated text-ink shadow-xs'
                : 'text-ink-muted hover:text-ink'
            }`}
          >
            <BookOpenCheck
              className={`w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0 ${
                borrowedSummary.overdueCount > 0 ? 'text-danger' : 'text-accent'
              }`}
              strokeWidth={1.75}
              aria-hidden="true"
            />
            <span>امانت‌گرفته‌شده</span>
            {borrowedSummary.activeBorrowedCount > 0 && (
              <span
                className={`text-xs font-bold ${
                  borrowedSummary.overdueCount > 0 ? 'text-danger' : 'text-accent'
                }`}
              >
                ({formatPersianNumber(borrowedSummary.activeBorrowedCount)})
              </span>
            )}
          </button>
        </div>

        <p className="text-xs text-ink-muted">
          {activeSubView === 'lent'
            ? 'مدیریت نسخه‌های شخصی که به دیگران امانت داده‌اید.'
            : 'پیگیری نسخه‌هایی که از دیگران امانت گرفته‌اید و درخواست‌های ارسالی.'}
        </p>
      </div>

      {activeSubView === 'borrowed' ? (
        <div
          id="lending-subpanel-borrowed"
          role="tabpanel"
          aria-labelledby="lending-subtab-borrowed"
        >
          <LibraryBorrowedSection
            records={borrowedRecords}
            onChangeRecords={handleChangeBorrowedRecords}
            outgoingBorrowRequests={dashboard.outgoingBorrowRequests}
            requestsLoading={requestsLoading}
            libraryEntries={entries}
          />
        </div>
      ) : (
        <div
          id="lending-subpanel-lent"
          role="tabpanel"
          aria-labelledby="lending-subtab-lent"
          className="space-y-5"
        >
          <div
            className="grid grid-cols-2 lg:grid-cols-4 gap-3"
            aria-label="خلاصهٔ وضعیت امانت کتابخانه"
          >
            <div className="surface-card rounded-xl p-4 flex flex-col justify-between gap-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-ink-muted">نسخه‌های امانت‌داده‌شده</span>
                <Handshake
                  className={`w-4 h-4 shrink-0 ${
                    summary.checkedOutCount > 0 ? 'text-warning' : 'text-ink-muted'
                  }`}
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
              </div>
              <p
                className={`text-2xl font-extrabold tabular-nums ${
                  summary.checkedOutCount > 0 ? 'text-warning' : 'text-ink'
                }`}
              >
                {formatPersianNumber(summary.checkedOutCount)}
              </p>
              <p className="text-xs text-ink-muted tabular-nums">
                {summary.checkedOutCount > 0
                  ? summary.longestDaysOut > 0
                    ? `طولانی‌ترین امانت: ${formatPersianNumber(summary.longestDaysOut)} روز`
                    : 'امروز امانت داده شده'
                  : 'همهٔ نسخه‌ها نزد شماست'}
              </p>
            </div>

            <div className="surface-card rounded-xl p-4 flex flex-col justify-between gap-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-ink-muted">موجود برای امانت</span>
                <BookCheck
                  className={`w-4 h-4 shrink-0 ${
                    summary.availableCount > 0 ? 'text-success' : 'text-ink-muted'
                  }`}
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
              </div>
              <p
                className={`text-2xl font-extrabold tabular-nums ${
                  summary.availableCount > 0 ? 'text-success' : 'text-ink'
                }`}
              >
                {formatPersianNumber(summary.availableCount)}
              </p>
              <p className="text-xs text-ink-muted tabular-nums">
                {summary.totalOwnedCount > 0
                  ? `از ${formatPersianNumber(summary.totalOwnedCount)} نسخهٔ چاپی شخصی`
                  : 'آمادهٔ اشتراک‌گذاری با گروه‌ها'}
              </p>
            </div>

            <div className="surface-card rounded-xl p-4 flex flex-col justify-between gap-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-ink-muted">درخواست‌های در انتظار</span>
                <Inbox
                  className={`w-4 h-4 shrink-0 ${
                    summary.pendingIncomingBorrowCount > 0 ? 'text-accent' : 'text-ink-muted'
                  }`}
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
              </div>
              <p
                className={`text-2xl font-extrabold tabular-nums ${
                  summary.pendingIncomingBorrowCount > 0 ? 'text-accent' : 'text-ink'
                }`}
              >
                {requestsLoading ? '…' : formatPersianNumber(summary.pendingIncomingBorrowCount)}
              </p>
              <p className="text-xs text-ink-muted">
                {summary.pendingIncomingBorrowCount > 0 ? (
                  <Link
                    to="/account?tab=contacts"
                    className="font-semibold text-accent hover:underline"
                  >
                    پاسخ در صندوق درخواست‌ها
                  </Link>
                ) : (
                  'درخواست بی‌پاسخی نیست'
                )}
              </p>
            </div>

            <div className="surface-card rounded-xl p-4 flex flex-col justify-between gap-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-ink-muted">کل نسخه‌های شخصی</span>
                <Library className="w-4 h-4 text-accent shrink-0" strokeWidth={1.75} aria-hidden="true" />
              </div>
              <p className="text-2xl font-extrabold text-ink tabular-nums">
                {formatPersianNumber(summary.totalOwnedCount)}
              </p>
              <p className="text-xs text-ink-muted tabular-nums">
                خصوصی: {formatPersianNumber(summary.privateOwnedCount)} نسخه
              </p>
            </div>
          </div>

          <section
            className="surface-card rounded-xl p-4 sm:p-5 space-y-4"
            aria-labelledby="checked-out-copies-heading"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-border">
              <div>
                <h2
                  id="checked-out-copies-heading"
                  className="text-base sm:text-lg font-bold text-ink flex items-center gap-2"
                >
                  <Handshake className="w-4 h-4 text-warning shrink-0" strokeWidth={1.75} aria-hidden="true" />
                  <span>نسخه‌های امانت‌داده‌شده</span>
                  <span className="text-xs font-semibold text-ink-muted tabular-nums">
                    ({formatPersianNumber(summary.checkedOutCount)})
                  </span>
                </h2>
                <p className="text-xs text-ink-muted mt-0.5">
                  پیگیری نمایشنامه‌های چاپی که اکنون نزد دیگران است؛ پس از تحویل، با یک کلیک بازگشت نسخه را ثبت کنید.
                </p>
              </div>

              <Link
                to="/account?tab=contacts"
                className="inline-flex items-center gap-1.5 min-h-[44px] sm:min-h-[38px] px-3 py-1.5 rounded-lg border border-border-strong bg-surface dark:bg-elevated hover:border-accent hover:text-accent text-xs font-semibold text-ink transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto"
              >
                <Inbox className="w-3.5 h-3.5 text-accent shrink-0" strokeWidth={1.75} aria-hidden="true" />
                <span>صندوق درخواست‌های امانت</span>
              </Link>
            </div>

            {dashboard.checkedOut.length > 1 && (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <div className="relative flex-1 max-w-md">
                  <Search
                    className="w-4 h-4 text-ink-muted absolute top-1/2 -translate-y-1/2 start-3 pointer-events-none"
                    strokeWidth={1.75}
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={checkoutSearch}
                    onChange={(e) => setCheckoutSearch(e.target.value)}
                    placeholder="جست‌وجو در عنوان، نویسنده، نام امانت‌گیرنده یا یادداشت…"
                    aria-label="جست‌وجو در نسخه‌های امانت‌داده‌شده"
                    className="w-full min-h-[44px] sm:min-h-[40px] ps-9 pe-3 py-1.5 text-xs sm:text-sm border border-border-strong rounded-xl bg-surface dark:bg-canvas/65 text-ink placeholder:text-ink-muted focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/25"
                  />
                </div>

                <div className="inline-flex items-center gap-1.5 w-full sm:w-auto shrink-0">
                  <ListFilter className="w-3.5 h-3.5 text-ink-muted shrink-0" strokeWidth={1.75} aria-hidden="true" />
                  <select
                    aria-label="مرتب‌سازی نسخه‌های امانت‌داده‌شده"
                    value={checkoutSort}
                    onChange={(e) => setCheckoutSort(e.target.value as LendingCheckoutSort)}
                    className="flex-1 sm:flex-initial min-h-[44px] sm:min-h-[36px] ps-2.5 py-1 text-xs font-medium border border-border-strong rounded-lg bg-surface dark:bg-canvas/65 text-ink focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/25"
                  >
                    <option value="longest_out">طولانی‌ترین مدت امانت</option>
                    <option value="recent">جدیدترین امانت</option>
                    <option value="title">عنوان (الفبایی)</option>
                  </select>
                </div>
              </div>
            )}

            {dashboard.checkedOut.length === 0 ? (
              <div className="py-10 text-center space-y-3">
                <BookCheck className="w-9 h-9 mx-auto text-ink-muted/60" strokeWidth={1.5} aria-hidden="true" />
                <div className="space-y-1">
                  <p className="text-sm font-semibold text-ink">
                    در حال حاضر هیچ نسخه‌ای امانت داده نشده است
                  </p>
                  <p className="text-xs text-ink-muted max-w-md mx-auto leading-relaxed">
                    هرگاه نسخهٔ چاپی یک نمایشنامه را به هم‌گروهی، دانشجو یا پژوهشگری امانت دادید، وضعیت آن را به «امانت‌داده‌شده» تغییر دهید تا مدت امانت و یادداشت تحویل آن اینجا ثبت شود.
                  </p>
                </div>
                {summary.totalOwnedCount > 0 ? (
                  <button
                    type="button"
                    onClick={() => jumpToInventory('all')}
                    className="inline-flex items-center justify-center gap-1.5 min-h-[44px] sm:min-h-[40px] px-4 py-2 rounded-xl bg-accent text-accent-fg text-xs font-bold hover:bg-accent-hover transition-colors cursor-pointer"
                  >
                    <Handshake className="w-3.5 h-3.5 shrink-0" strokeWidth={2} aria-hidden="true" />
                    <span>ثبت امانت از میان نسخه‌های شخصی</span>
                  </button>
                ) : (
                  <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={onSwitchToLibraryList}
                      className="inline-flex items-center justify-center gap-1.5 min-h-[44px] sm:min-h-[40px] px-4 py-2 rounded-xl border border-border-strong bg-surface dark:bg-elevated hover:border-accent hover:text-accent text-xs font-semibold text-ink transition-colors cursor-pointer"
                    >
                      <span>مشاهدهٔ فهرست کتابخانه</span>
                    </button>
                    <Link
                      to="/works"
                      className="inline-flex items-center justify-center gap-1.5 min-h-[44px] sm:min-h-[40px] px-4 py-2 rounded-xl bg-accent text-accent-fg text-xs font-bold hover:bg-accent-hover transition-colors"
                    >
                      <span>جست‌وجو در کاتالوگ</span>
                    </Link>
                  </div>
                )}
              </div>
            ) : visibleCheckedOut.length === 0 ? (
              <div className="py-8 text-center space-y-3">
                <p className="text-sm text-ink-muted">
                  نسخهٔ امانت‌داده‌شده‌ای مطابق عبارت جست‌وجو یافت نشد.
                </p>
                <button
                  type="button"
                  onClick={() => setCheckoutSearch('')}
                  className="inline-flex items-center justify-center min-h-[44px] sm:min-h-[36px] px-3.5 py-1.5 rounded-lg border border-border-strong bg-surface dark:bg-elevated hover:border-accent text-xs font-semibold text-accent transition-colors cursor-pointer"
                >
                  پاک کردن جست‌وجو
                </button>
              </div>
            ) : (
              <ul className="divide-y divide-border">
                {visibleCheckedOut.map((item) => (
                  <LendingCheckedOutRow
                    key={item.entry.edition_id}
                    item={item}
                    isBusy={busyEditionId === item.entry.edition_id}
                    isEditingNote={editingNoteEditionId === item.entry.edition_id}
                    onStartEditNote={() => setEditingNoteEditionId(item.entry.edition_id)}
                    onCancelEditNote={() => setEditingNoteEditionId(null)}
                    onSaveNote={(entry, note) => void handleSaveNote(entry, note)}
                    onSetLendingStatus={(entry, status) => void handleSetLendingStatus(entry, status)}
                    onEditEntry={onEditEntry}
                  />
                ))}
              </ul>
            )}
          </section>

          {dashboard.pendingIncomingBorrowRequests.length > 0 && (
            <section
              className="surface-card rounded-xl p-4 sm:p-5 space-y-3"
              aria-labelledby="pending-borrow-requests-heading"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-border">
                <div>
                  <h2
                    id="pending-borrow-requests-heading"
                    className="text-sm sm:text-base font-bold text-ink flex items-center gap-2"
                  >
                    <Inbox className="w-4 h-4 text-accent shrink-0" strokeWidth={1.75} aria-hidden="true" />
                    <span>درخواست‌های امانتِ در انتظار پاسخ</span>
                    <span className="text-xs font-semibold text-accent tabular-nums">
                      ({formatPersianNumber(dashboard.pendingIncomingBorrowRequests.length)})
                    </span>
                  </h2>
                  <p className="text-xs text-ink-muted mt-0.5">
                    کاربران برای امانت گرفتن نسخه‌های شما پیام فرستاده‌اند؛ برای پاسخ یا رد درخواست به صندوق مراجعه کنید.
                  </p>
                </div>
                <Link
                  to="/account?tab=contacts"
                  className="inline-flex items-center gap-1 min-h-[44px] sm:min-h-[38px] px-3 py-1.5 rounded-lg bg-accent text-accent-fg text-xs font-bold hover:bg-accent-hover transition-colors whitespace-nowrap shrink-0"
                >
                  <span>پاسخ در صندوق</span>
                  <ArrowUpRight className="w-3.5 h-3.5 shrink-0 rtl:-scale-x-100" strokeWidth={2} aria-hidden="true" />
                </Link>
              </div>

              <ul className="divide-y divide-border">
                {dashboard.pendingIncomingBorrowRequests.map((req) => (
                  <li key={req.id} className="py-3 first:pt-1 last:pb-1 space-y-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs sm:text-sm">
                        <span className="font-bold text-ink">
                          <bdi>{req.requester_name}</bdi>
                        </span>
                        {req.requester_group && (
                          <span className="text-xs text-ink-muted">
                            · <bdi>{req.requester_group}</bdi>
                          </span>
                        )}
                        {req.edition_title && (
                          <span className="text-xs text-ink-muted">
                            · نسخه:{' '}
                            {req.edition_id ? (
                              <Link
                                to={`/play/${req.edition_id}`}
                                className="font-semibold text-accent hover:underline"
                              >
                                <bdi>{req.edition_title}</bdi>
                              </Link>
                            ) : (
                              <span className="font-semibold text-ink">{req.edition_title}</span>
                            )}
                          </span>
                        )}
                      </div>
                      <span className="text-xs text-ink-muted tabular-nums">
                        {new Date(req.created_at).toLocaleDateString('fa-IR')}
                      </span>
                    </div>
                    <p className="text-xs text-ink-muted line-clamp-2 leading-relaxed" title={req.message}>{req.message}</p>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <LendingInventoryPanel
            sectionRef={inventoryRef}
            totalOwnedCount={summary.totalOwnedCount}
            ownedPlays={dashboard.ownedPlays}
            visibleInventory={visibleInventory}
            inventoryFilter={inventoryFilter}
            onFilterChange={setInventoryFilter}
            inventoryCounts={inventoryCounts}
            inventorySearch={inventorySearch}
            onSearchChange={setInventorySearch}
            busyEditionId={busyEditionId}
            onSetLendingStatus={(entry, status) => void handleSetLendingStatus(entry, status)}
            onEditEntry={onEditEntry}
            onSwitchToLibraryList={onSwitchToLibraryList}
          />
        </div>
      )}
    </div>
  );
}
