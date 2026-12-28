import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  BookOpenCheck,
  CheckCircle2,
  ListFilter,
  Plus,
  Search,
  Send,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  computeBorrowedDashboard,
  createBorrowedCopyRecord,
  filterAndSortBorrowedCopies,
  type BorrowedCopyRecord,
  type BorrowedSortMode,
  type BorrowedStatusFilter,
} from '../../utils/borrowedCopies';
import { formatPersianNumber } from '../../utils/bilingual';
import { getTodayIsoDate } from '../../utils/jalaliDate';
import BorrowedCopyAddForm from './BorrowedCopyAddForm';
import BorrowedCopyRow from './BorrowedCopyRow';
import BorrowedOutgoingRequestsPanel from './BorrowedOutgoingRequestsPanel';
import type { PersonContactRequest, UserLibraryEntry } from '../../types';

export interface LibraryBorrowedSectionProps {
  records: BorrowedCopyRecord[];
  onChangeRecords: (next: BorrowedCopyRecord[]) => void;
  outgoingBorrowRequests: PersonContactRequest[];
  requestsLoading: boolean;
  libraryEntries: UserLibraryEntry[];
}

const STATUS_FILTERS: Array<{ id: BorrowedStatusFilter; label: string }> = [
  { id: 'active', label: 'در دست من' },
  { id: 'returned', label: 'بازگردانده‌شده' },
  { id: 'all', label: 'همه' },
];

export default function LibraryBorrowedSection({
  records,
  onChangeRecords,
  outgoingBorrowRequests,
  requestsLoading,
  libraryEntries,
}: LibraryBorrowedSectionProps) {
  const [statusFilter, setStatusFilter] = useState<BorrowedStatusFilter>('active');
  const [searchTerm, setSearchTerm] = useState('');
  const [sortMode, setSortMode] = useState<BorrowedSortMode>('due_soon');
  const [showAddForm, setShowAddForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  const dashboard = useMemo(
    () => computeBorrowedDashboard(records, outgoingBorrowRequests),
    [records, outgoingBorrowRequests]
  );

  const visibleItems = useMemo(
    () => filterAndSortBorrowedCopies(dashboard.items, statusFilter, searchTerm, sortMode),
    [dashboard.items, statusFilter, searchTerm, sortMode]
  );

  const titleSuggestions = useMemo(() => {
    const seen = new Set<string>();
    const list: Array<{ title: string; editionId: string }> = [];
    for (const entry of libraryEntries) {
      const key = entry.title_fa.trim();
      if (key && !seen.has(key)) {
        seen.add(key);
        list.push({ title: key, editionId: entry.edition_id });
      }
    }
    return list;
  }, [libraryEntries]);

  const handleAddBorrowedRecord = (nextRecord: BorrowedCopyRecord) => {
    onChangeRecords([nextRecord, ...records]);
    setStatusFilter('active');
    setShowAddForm(false);
    toast.success(`«${nextRecord.title_fa}» به فهرست نسخه‌های امانت‌گرفته‌شده افزوده شد.`);
  };

  const handlePromoteRequest = (req: PersonContactRequest) => {
    const nextRecord = createBorrowedCopyRecord({
      titleFa: req.edition_title || req.person_name,
      editionId: req.edition_id || null,
      lenderName: req.person_name,
      lenderContact: req.shared_contact || null,
      borrowedAt: getTodayIsoDate(),
      dueDate: null,
      note: req.response_message ? req.response_message.slice(0, 200) : null,
      sourceRequestId: req.id,
    });

    onChangeRecords([nextRecord, ...records]);
    setStatusFilter('active');
    toast.success(`تحویل «${nextRecord.title_fa}» در داشبورد امانت‌گرفته‌شده ثبت شد.`);
  };

  const handleToggleReturned = (record: BorrowedCopyRecord) => {
    const nowIso = new Date().toISOString();
    const markingReturned = !record.returned_at;
    const next = records.map((r) =>
      r.id === record.id
        ? {
            ...r,
            returned_at: markingReturned ? getTodayIsoDate() : null,
            updated_at: nowIso,
          }
        : r
    );
    onChangeRecords(next);
    if (editingId === record.id && markingReturned) {
      setEditingId(null);
    }
    toast.success(
      markingReturned
        ? `بازگشت «${record.title_fa}» به دارنده ثبت شد.`
        : `«${record.title_fa}» دوباره به فهرست «در دست من» بازگردانده شد.`
    );
  };

  const handleSaveEdit = (
    recordId: string,
    updates: {
      lenderName: string;
      lenderContact: string | null;
      dueDate: string | null;
      note: string | null;
    }
  ) => {
    const next = records.map((r) =>
      r.id === recordId
        ? {
            ...r,
            lender_name: updates.lenderName,
            lender_contact: updates.lenderContact,
            due_date: updates.dueDate,
            note: updates.note,
            updated_at: new Date().toISOString(),
          }
        : r
    );
    onChangeRecords(next);
    setEditingId(null);
    toast.success('جزئیات امانت به‌روزرسانی شد.');
  };

  const handleDeleteRecord = (record: BorrowedCopyRecord) => {
    onChangeRecords(records.filter((r) => r.id !== record.id));
    if (editingId === record.id) setEditingId(null);
    toast.success(`«${record.title_fa}» از فهرست امانت‌گرفته‌شده حذف شد.`);
  };

  const { summary } = dashboard;
  const urgentDueCount = summary.overdueCount + summary.dueSoonCount;
  const activeOutgoingCount = summary.pendingRequestsCount + summary.respondedRequestsCount;

  const filterCounts: Record<BorrowedStatusFilter, number> = {
    active: summary.activeBorrowedCount,
    returned: summary.returnedCount,
    all: records.length,
  };

  return (
    <div className="space-y-5" dir="rtl">
      <div
        className="grid grid-cols-2 lg:grid-cols-4 gap-3"
        aria-label="خلاصهٔ وضعیت نسخه‌های امانت‌گرفته‌شده"
      >
        <div className="surface-card rounded-xl p-4 flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-ink-muted">در دست من</span>
            <BookOpenCheck
              className={`w-4 h-4 shrink-0 ${
                summary.activeBorrowedCount > 0 ? 'text-accent' : 'text-ink-muted'
              }`}
              strokeWidth={1.75}
              aria-hidden="true"
            />
          </div>
          <p
            className={`text-2xl font-extrabold tabular-nums ${
              summary.activeBorrowedCount > 0 ? 'text-accent' : 'text-ink'
            }`}
          >
            {formatPersianNumber(summary.activeBorrowedCount)}
          </p>
          <p className="text-xs text-ink-muted tabular-nums">
            {summary.activeBorrowedCount > 0
              ? summary.longestDaysHeld > 0
                ? `طولانی‌ترین نگهداری: ${formatPersianNumber(summary.longestDaysHeld)} روز`
                : 'امروز دریافت شده'
              : 'نسخه‌ای نزد شما نیست'}
          </p>
        </div>

        <div className="surface-card rounded-xl p-4 flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-ink-muted">نیاز به بازگشت</span>
            <AlertTriangle
              className={`w-4 h-4 shrink-0 ${
                summary.overdueCount > 0
                  ? 'text-danger'
                  : summary.dueSoonCount > 0
                    ? 'text-warning'
                    : 'text-ink-muted'
              }`}
              strokeWidth={1.75}
              aria-hidden="true"
            />
          </div>
          <p
            className={`text-2xl font-extrabold tabular-nums ${
              summary.overdueCount > 0
                ? 'text-danger'
                : summary.dueSoonCount > 0
                  ? 'text-warning'
                  : 'text-ink'
            }`}
          >
            {formatPersianNumber(urgentDueCount)}
          </p>
          <p className="text-xs text-ink-muted tabular-nums">
            {summary.overdueCount > 0
              ? `گذشته از موعد: ${formatPersianNumber(summary.overdueCount)} نسخه`
              : summary.dueSoonCount > 0
                ? `تا ۳ روز آینده: ${formatPersianNumber(summary.dueSoonCount)} نسخه`
                : 'همه در مهلت بازگشت هستند'}
          </p>
        </div>

        <div className="surface-card rounded-xl p-4 flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-ink-muted">درخواست‌های ارسالی</span>
            <Send
              className={`w-4 h-4 shrink-0 ${
                activeOutgoingCount > 0 ? 'text-accent' : 'text-ink-muted'
              }`}
              strokeWidth={1.75}
              aria-hidden="true"
            />
          </div>
          <p
            className={`text-2xl font-extrabold tabular-nums ${
              activeOutgoingCount > 0 ? 'text-accent' : 'text-ink'
            }`}
          >
            {requestsLoading ? '…' : formatPersianNumber(activeOutgoingCount)}
          </p>
          <p className="text-xs text-ink-muted tabular-nums">
            {requestsLoading
              ? 'در حال بررسی…'
              : activeOutgoingCount > 0
                ? `پاسخ: ${formatPersianNumber(summary.respondedRequestsCount)} · در انتظار: ${formatPersianNumber(summary.pendingRequestsCount)}`
                : 'درخواست فعالی ندارید'}
          </p>
        </div>

        <div className="surface-card rounded-xl p-4 flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-ink-muted">بازگردانده‌شده</span>
            <CheckCircle2
              className={`w-4 h-4 shrink-0 ${
                summary.returnedCount > 0 ? 'text-success' : 'text-ink-muted'
              }`}
              strokeWidth={1.75}
              aria-hidden="true"
            />
          </div>
          <p className="text-2xl font-extrabold text-ink tabular-nums">
            {formatPersianNumber(summary.returnedCount)}
          </p>
          <p className="text-xs text-ink-muted tabular-nums">
            کل سوابق ثبت‌شده: {formatPersianNumber(records.length)}
          </p>
        </div>
      </div>

      <section
        className="surface-card rounded-xl p-4 sm:p-5 space-y-4"
        aria-labelledby="borrowed-copies-heading"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-border">
          <div>
            <h2
              id="borrowed-copies-heading"
              className="text-base sm:text-lg font-bold text-ink flex items-center gap-2"
            >
              <BookOpenCheck className="w-4 h-4 text-accent shrink-0" strokeWidth={1.75} aria-hidden="true" />
              <span>نسخه‌های امانت‌گرفته‌شده</span>
              <span className="text-xs font-semibold text-ink-muted tabular-nums">
                ({formatPersianNumber(summary.activeBorrowedCount)})
              </span>
            </h2>
            <p className="text-xs text-ink-muted mt-0.5">
              پیگیری نمایشنامه‌هایی که از دوستان، گروه‌های تئاتر یا کتابخانه‌ها به امانت گرفته‌اید، همراه با موعد بازگشت.
            </p>
          </div>

          <button
            type="button"
            onClick={() => setShowAddForm((prev) => !prev)}
            className="inline-flex items-center justify-center gap-1.5 min-h-[44px] sm:min-h-[38px] px-3.5 py-1.5 rounded-xl bg-accent text-accent-fg hover:bg-accent-hover text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 self-start sm:self-auto"
          >
            <Plus className="w-3.5 h-3.5 shrink-0" strokeWidth={2} aria-hidden="true" />
            <span>{showAddForm ? 'بستن فرم ثبت' : 'ثبت امانت جدید'}</span>
          </button>
        </div>

        {showAddForm && (
          <BorrowedCopyAddForm
            libraryEntries={libraryEntries}
            titleSuggestions={titleSuggestions}
            onAdd={handleAddBorrowedRecord}
            onCancel={() => setShowAddForm(false)}
          />
        )}

        {records.length > 0 && (
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div
              role="group"
              aria-label="فیلتر وضعیت نسخه‌های امانت‌گرفته‌شده"
              className="inline-flex items-center gap-1 p-1 rounded-xl bg-subtle dark:bg-canvas/75 border border-border self-start max-w-full overflow-x-auto"
            >
              {STATUS_FILTERS.map((f) => {
                const active = statusFilter === f.id;
                return (
                  <button
                    key={f.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setStatusFilter(f.id)}
                    className={`min-h-[44px] sm:min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 tabular-nums transition-colors cursor-pointer ${
                      active
                        ? 'bg-surface dark:bg-elevated text-ink shadow-xs'
                        : 'text-ink-muted hover:text-ink'
                    }`}
                  >
                    <span>{f.label}</span>
                    <span className="ms-1 font-medium text-ink-muted">
                      ({formatPersianNumber(filterCounts[f.id])})
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 flex-1 lg:justify-end">
              <div className="relative flex-1 max-w-sm">
                <Search
                  className="w-4 h-4 text-ink-muted absolute top-1/2 -translate-y-1/2 start-3 pointer-events-none"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="جست‌وجو در عنوان، نام دارنده یا یادداشت…"
                  aria-label="جست‌وجو در نسخه‌های امانت‌گرفته‌شده"
                  className="w-full min-h-[44px] sm:min-h-[40px] ps-9 pe-3 py-1.5 text-xs sm:text-sm border border-border-strong rounded-xl bg-surface dark:bg-canvas/65 text-ink placeholder:text-ink-muted focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/25"
                />
              </div>

              <div className="inline-flex items-center gap-1.5 w-full sm:w-auto shrink-0">
                <ListFilter className="w-3.5 h-3.5 text-ink-muted shrink-0" strokeWidth={1.75} aria-hidden="true" />
                <select
                  aria-label="مرتب‌سازی نسخه‌های امانت‌گرفته‌شده"
                  value={sortMode}
                  onChange={(e) => setSortMode(e.target.value as BorrowedSortMode)}
                  className="flex-1 sm:flex-initial min-h-[44px] sm:min-h-[36px] ps-2.5 py-1 text-xs font-medium border border-border-strong rounded-lg bg-surface dark:bg-canvas/65 text-ink focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/25"
                >
                  <option value="due_soon">نزدیک‌ترین موعد بازگشت</option>
                  <option value="longest_held">طولانی‌ترین مدت نگهداری</option>
                  <option value="recent">جدیدترین دریافت</option>
                  <option value="title">عنوان (الفبایی)</option>
                </select>
              </div>
            </div>
          </div>
        )}

        {records.length === 0 ? (
          <div className="py-10 text-center space-y-3">
            <BookOpenCheck className="w-9 h-9 mx-auto text-ink-muted/60" strokeWidth={1.5} aria-hidden="true" />
            <div className="space-y-1">
              <p className="text-sm font-semibold text-ink">
                هنوز نسخهٔ امانت‌گرفته‌شده‌ای ثبت نکرده‌اید
              </p>
              <p className="text-xs text-ink-muted max-w-md mx-auto leading-relaxed">
                می‌توانید نمایشنامه‌هایی را که از هم‌گروهی‌ها یا کتابخانه‌ها گرفته‌اید دستی ثبت کنید، یا درخواست‌های پاسخ‌داده‌شده در بخش پایین را با یک کلیک به اینجا بیاورید.
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => setShowAddForm(true)}
                className="inline-flex items-center justify-center gap-1.5 min-h-[44px] sm:min-h-[40px] px-4 py-2 rounded-xl bg-accent text-accent-fg text-xs font-bold hover:bg-accent-hover transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5 shrink-0" strokeWidth={2} aria-hidden="true" />
                <span>ثبت اولین امانت‌گرفته‌شده</span>
              </button>
              <Link
                to="/works"
                className="inline-flex items-center justify-center gap-1.5 min-h-[44px] sm:min-h-[40px] px-4 py-2 rounded-xl border border-border-strong bg-surface dark:bg-elevated hover:border-accent hover:text-accent text-xs font-semibold text-ink transition-colors"
              >
                <span>جست‌وجو در کاتالوگ</span>
              </Link>
            </div>
          </div>
        ) : visibleItems.length === 0 ? (
          <div className="py-8 text-center space-y-3">
            <p className="text-sm text-ink-muted">
              موردی مطابق این فیلتر یا عبارت جست‌وجو یافت نشد.
            </p>
            <button
              type="button"
              onClick={() => {
                setStatusFilter('all');
                setSearchTerm('');
              }}
              className="inline-flex items-center justify-center min-h-[44px] sm:min-h-[36px] px-3.5 py-1.5 rounded-lg border border-border-strong bg-surface dark:bg-elevated hover:border-accent text-xs font-semibold text-accent transition-colors cursor-pointer"
            >
              نمایش همهٔ نسخه‌های امانت‌گرفته‌شده
            </button>
          </div>
        ) : (
          <ul className="divide-y divide-border">
            {visibleItems.map((item) => (
              <BorrowedCopyRow
                key={item.record.id}
                item={item}
                isEditing={editingId === item.record.id}
                onStartEdit={() => setEditingId(item.record.id)}
                onCancelEdit={() => setEditingId(null)}
                onSaveEdit={(updates) => handleSaveEdit(item.record.id, updates)}
                onToggleReturned={handleToggleReturned}
                onDelete={handleDeleteRecord}
              />
            ))}
          </ul>
        )}
      </section>

      <BorrowedOutgoingRequestsPanel
        outgoingBorrowRequests={outgoingBorrowRequests}
        loggedRequestIds={dashboard.loggedRequestIds}
        onPromoteRequest={handlePromoteRequest}
      />

      <p className="text-xs text-ink-muted leading-relaxed">
        درخواست‌های ارسالی به حساب کاربری شما متصل هستند و نسخه‌های ثبت‌شدهٔ دستی در همین مرورگر ذخیره می‌شوند.
      </p>
    </div>
  );
}
