import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bug,
  ChevronDown,
  ExternalLink,
  Lightbulb,
  Loader2,
  MessageSquarePlus,
  RefreshCw,
  Save,
  Search,
  Trash2,
} from 'lucide-react';
import { toast } from 'sonner';
import { formatPersianNumber } from '../../utils/bilingual';
import { formatJalaliDate } from '../../utils/jalaliDate';
import {
  FEEDBACK_CATEGORY_SHORT_LABELS_FA,
  FEEDBACK_NOTES_MAX,
  FEEDBACK_REPLY_MAX,
  FEEDBACK_STATUS_LABELS_FA,
  FEEDBACK_STATUS_TEXT_CLASSES,
} from '../../utils/feedbackIntake';
import {
  deleteAdminSiteFeedback,
  getSafeInternalHref,
  isFeedbackMigrationMissingError,
  updateAdminSiteFeedback,
  type AdminFeedbackCategory,
  type AdminFeedbackStatus,
  type AdminSiteFeedbackItem,
  type AdminSiteFeedbackResponse,
} from './adminActions';

export interface AdminFeedbackTabProps {
  data?: AdminSiteFeedbackResponse;
  loading: boolean;
  isError: boolean;
  error?: unknown;
  statusFilter: 'all' | AdminFeedbackStatus;
  categoryFilter: 'all' | AdminFeedbackCategory;
  searchQuery: string;
  page: number;
  pageSize: number;
  onStatusFilterChange: (status: 'all' | AdminFeedbackStatus) => void;
  onCategoryFilterChange: (category: 'all' | AdminFeedbackCategory) => void;
  onSearchChange: (val: string) => void;
  onPageChange: (page: number) => void;
  onRefetch: () => void;
  onUpdated: () => void;
}

const STATUS_FILTER_ITEMS: Array<{ key: 'all' | AdminFeedbackStatus; label: string }> = [
  { key: 'all', label: 'همه' },
  { key: 'new', label: FEEDBACK_STATUS_LABELS_FA.new },
  { key: 'reviewing', label: FEEDBACK_STATUS_LABELS_FA.reviewing },
  { key: 'planned', label: FEEDBACK_STATUS_LABELS_FA.planned },
  { key: 'done', label: FEEDBACK_STATUS_LABELS_FA.done },
  { key: 'declined', label: FEEDBACK_STATUS_LABELS_FA.declined },
];

const STATUS_SELECT_OPTIONS: AdminFeedbackStatus[] = [
  'new',
  'reviewing',
  'planned',
  'done',
  'declined',
];

const CATEGORY_FILTER_ITEMS: Array<{ key: 'all' | AdminFeedbackCategory; label: string }> = [
  { key: 'all', label: 'همهٔ دسته‌ها' },
  { key: 'feature_request', label: FEEDBACK_CATEGORY_SHORT_LABELS_FA.feature_request },
  { key: 'bug_report', label: FEEDBACK_CATEGORY_SHORT_LABELS_FA.bug_report },
  { key: 'general_idea', label: FEEDBACK_CATEGORY_SHORT_LABELS_FA.general_idea },
];

function CategoryIcon({ category }: { category: AdminFeedbackCategory }) {
  const cls = 'w-4 h-4 shrink-0 text-ink-muted';
  if (category === 'bug_report') {
    return <Bug className="w-4 h-4 shrink-0 text-danger" strokeWidth={1.75} aria-hidden="true" />;
  }
  if (category === 'feature_request') {
    return <Lightbulb className="w-4 h-4 shrink-0 text-accent" strokeWidth={1.75} aria-hidden="true" />;
  }
  return <MessageSquarePlus className={cls} strokeWidth={1.75} aria-hidden="true" />;
}

interface FeedbackRowDraft {
  status: AdminFeedbackStatus;
  adminReply: string;
  internalNotes: string;
}

export default function AdminFeedbackTab({
  data,
  loading,
  isError,
  error,
  statusFilter,
  categoryFilter,
  searchQuery,
  page,
  pageSize,
  onStatusFilterChange,
  onCategoryFilterChange,
  onSearchChange,
  onPageChange,
  onRefetch,
  onUpdated,
}: AdminFeedbackTabProps) {
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [drafts, setDrafts] = useState<Record<string, FeedbackRowDraft>>({});
  const [savingId, setSavingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  if (isError && isFeedbackMigrationMissingError(error)) {
    return (
      <section
        role="alert"
        className="border border-warning/40 bg-warning-soft/30 rounded-xl p-5 space-y-2.5"
      >
        <h3 className="text-sm font-bold text-ink">
          مهاجرت دیتابیس بخش پیشنهادها و بازخورد هنوز اجرا نشده است
        </h3>
        <p className="text-xs text-ink-muted leading-relaxed">
          برای فعال‌سازی جدول بازخورد کاربران و مدیریت آن‌ها، فایل مهاجرت جدید را روی Supabase
          اعمال کنید و سپس این بخش را دوباره بارگذاری نمایید:
        </p>
        <code
          dir="ltr"
          className="block w-fit max-w-full overflow-x-auto break-all px-3 py-1.5 rounded-lg bg-surface border border-border text-xs text-ink font-mono"
        >
          supabase/migrations/20261230010000_site_feedback_and_feature_requests.sql
        </code>
      </section>
    );
  }

  const counts = data?.counts ?? {
    total: 0,
    new: 0,
    reviewing: 0,
    planned: 0,
    done: 0,
    declined: 0,
  };
  const items = data?.items ?? [];
  const total = data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  const getDraft = (item: AdminSiteFeedbackItem): FeedbackRowDraft =>
    drafts[item.id] ?? {
      status: item.status,
      adminReply: item.admin_reply ?? '',
      internalNotes: item.internal_notes ?? '',
    };

  const setItemDraft = (item: AdminSiteFeedbackItem, patch: Partial<FeedbackRowDraft>) => {
    setDrafts((prev) => {
      const current = prev[item.id] ?? {
        status: item.status,
        adminReply: item.admin_reply ?? '',
        internalNotes: item.internal_notes ?? '',
      };
      return {
        ...prev,
        [item.id]: { ...current, ...patch },
      };
    });
  };

  const handleToggleExpand = (item: AdminSiteFeedbackItem) => {
    setConfirmDeleteId(null);
    setExpandedId((prev) => (prev === item.id ? null : item.id));
  };

  const handleSave = async (item: AdminSiteFeedbackItem) => {
    if (savingId) return;
    const draft = getDraft(item);
    setSavingId(item.id);
    try {
      const res = await updateAdminSiteFeedback({
        id: item.id,
        status: draft.status,
        adminReply: draft.adminReply,
        internalNotes: draft.internalNotes,
      });
      setDrafts((prev) => {
        const next = { ...prev };
        delete next[item.id];
        return next;
      });
      toast.success(
        res.notified_user
          ? 'وضعیت بازخورد ذخیره شد و اعلان به کاربر ارسال گردید.'
          : 'وضعیت بازخورد با موفقیت ذخیره شد.',
      );
      onUpdated();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'ذخیرهٔ وضعیت بازخورد ناموفق بود.');
    } finally {
      setSavingId(null);
    }
  };

  const handleDelete = async (item: AdminSiteFeedbackItem) => {
    if (deletingId) return;
    setDeletingId(item.id);
    try {
      await deleteAdminSiteFeedback({ id: item.id });
      setConfirmDeleteId(null);
      setExpandedId((prev) => (prev === item.id ? null : prev));
      toast.success('بازخورد حذف شد.');
      onUpdated();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'حذف بازخورد ناموفق بود.');
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="space-y-4">
      {/* Status filter strip */}
      <div className="flex flex-wrap items-center gap-1.5 border-b border-border pb-3">
        {STATUS_FILTER_ITEMS.map((item) => {
          const active = statusFilter === item.key;
          const count = item.key === 'all' ? counts.total : counts[item.key];
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => onStatusFilterChange(item.key)}
              className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                active
                  ? 'bg-accent text-accent-fg font-semibold'
                  : 'bg-subtle text-ink-muted hover:text-ink'
              }`}
            >
              <span>{item.label}</span>
              <span
                className={`tabular-nums text-[11px] ${
                  active ? 'text-accent-fg/90' : 'text-ink-muted'
                }`}
              >
                ({formatPersianNumber(count)})
              </span>
            </button>
          );
        })}
      </div>

      {/* Category & search toolbar */}
      <div className="flex flex-col sm:flex-row gap-2.5">
        <div className="relative flex-1 min-w-0">
          <Search
            className="w-4 h-4 text-ink-muted absolute start-3 top-1/2 -translate-y-1/2 pointer-events-none"
            strokeWidth={1.75}
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="جست‌وجو در عنوان، توضیحات، نام کاربر یا آدرس صفحه…"
            aria-label="جست‌وجو در بازخوردها"
            className="w-full min-h-[42px] ps-9 pe-3 py-2 rounded-lg border border-border bg-surface text-sm text-ink placeholder:text-ink-muted focus:outline-none focus:border-accent"
          />
        </div>

        <select
          value={categoryFilter}
          onChange={(e) => onCategoryFilterChange(e.target.value as 'all' | AdminFeedbackCategory)}
          aria-label="فیلتر دسته‌بندی بازخورد"
          className="min-h-[42px] px-3 py-2 rounded-lg border border-border bg-surface text-sm text-ink focus:outline-none focus:border-accent cursor-pointer"
        >
          {CATEGORY_FILTER_ITEMS.map((opt) => (
            <option key={opt.key} value={opt.key}>
              {opt.label}
            </option>
          ))}
        </select>
      </div>

      {/* List area */}
      {loading ? (
        <div className="space-y-2.5" role="status" aria-label="در حال بارگذاری بازخوردها">
          {[0, 1, 2, 3].map((idx) => (
            <div
              key={idx}
              className="rounded-xl border border-border bg-surface p-4 space-y-2 animate-pulse"
            >
              <div className="h-4 w-2/5 rounded bg-subtle" />
              <div className="h-3 w-3/5 rounded bg-subtle" />
            </div>
          ))}
        </div>
      ) : isError ? (
        <div
          role="alert"
          className="rounded-xl border border-danger/35 bg-danger-soft/40 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <p className="text-sm text-danger">خطا در دریافت فهرست پیشنهادها و بازخوردها.</p>
          <button
            type="button"
            onClick={onRefetch}
            className="min-h-[40px] px-3.5 py-1.5 rounded-lg border border-border-strong bg-surface text-xs font-semibold text-ink hover:border-accent hover:text-accent inline-flex items-center gap-1.5 cursor-pointer self-start sm:self-auto"
          >
            <RefreshCw className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
            <span>تلاش مجدد</span>
          </button>
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-xl border border-border bg-subtle/35 py-12 px-4 text-center space-y-1.5">
          <p className="text-sm font-semibold text-ink">موردی برای نمایش وجود ندارد</p>
          <p className="text-xs text-ink-muted">
            {searchQuery.trim() || statusFilter !== 'all' || categoryFilter !== 'all'
              ? 'فیلترها را تغییر دهید یا عبارت جست‌وجو را پاک کنید.'
              : 'هنوز هیچ پیشنهاد یا بازخوردی ثبت نشده است.'}
          </p>
        </div>
      ) : (
        <ul className="divide-y divide-border rounded-xl border border-border bg-surface overflow-hidden">
          {items.map((item) => {
            const isExpanded = expandedId === item.id;
            const draft = getDraft(item);
            const isDirty =
              draft.status !== item.status ||
              draft.adminReply.trim() !== (item.admin_reply ?? '').trim() ||
              draft.internalNotes.trim() !== (item.internal_notes ?? '').trim();
            const safePathHref = getSafeInternalHref(item.page_path);
            const formattedDate = formatJalaliDate(item.created_at, 'long') || item.created_at;
            const submitterLabel = item.user_id
              ? item.submitter_name || item.submitter_email || 'کاربر عضو'
              : 'کاربر مهمان';

            return (
              <li key={item.id} className="bg-surface">
                <button
                  type="button"
                  onClick={() => handleToggleExpand(item)}
                  aria-expanded={isExpanded}
                  className="w-full px-4 py-3.5 flex items-start justify-between gap-3 text-start hover:bg-subtle/50 transition-colors cursor-pointer"
                >
                  <div className="flex items-start gap-2.5 min-w-0 flex-1">
                    <span className="mt-0.5">
                      <CategoryIcon category={item.category} />
                    </span>
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                        <span className="text-sm font-bold text-ink leading-snug">
                          <bdi>{item.title}</bdi>
                        </span>
                        <span
                          className={`text-xs shrink-0 ${FEEDBACK_STATUS_TEXT_CLASSES[item.status]}`}
                        >
                          {FEEDBACK_STATUS_LABELS_FA[item.status]}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-ink-muted tabular-nums">
                        <span>{FEEDBACK_CATEGORY_SHORT_LABELS_FA[item.category]}</span>
                        <span aria-hidden="true" className="text-border-strong">·</span>
                        <span>
                          <bdi>{submitterLabel}</bdi>
                        </span>
                        {!item.user_id && item.guest_contact && (
                          <>
                            <span aria-hidden="true" className="text-border-strong">·</span>
                            <span dir="ltr" className="font-mono text-[11px]">
                              <bdi>{item.guest_contact}</bdi>
                            </span>
                          </>
                        )}
                        <span aria-hidden="true" className="text-border-strong">·</span>
                        <time dateTime={item.created_at}>{formattedDate}</time>
                        {item.page_path && (
                          <>
                            <span aria-hidden="true" className="text-border-strong">·</span>
                            <span dir="ltr" className="font-mono text-[11px] truncate max-w-[180px]">
                              <bdi>{item.page_path}</bdi>
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  <ChevronDown
                    className={`w-4 h-4 text-ink-muted shrink-0 mt-1 transition-transform duration-150 ${
                      isExpanded ? 'rotate-180' : ''
                    }`}
                    strokeWidth={1.75}
                    aria-hidden="true"
                  />
                </button>

                {isExpanded && (
                  <div className="px-4 pb-4 pt-1 border-t border-border/70 bg-subtle/25 space-y-4">
                    {/* Full description & context */}
                    <div className="space-y-2 pt-2">
                      <p className="text-sm text-ink leading-relaxed whitespace-pre-wrap break-words">
                        <bdi>{item.description}</bdi>
                      </p>

                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink-muted">
                        {item.user_id && item.submitter_email && (
                          <span>
                            ایمیل عضو:{' '}
                            <span dir="ltr" className="font-mono text-ink">
                              <bdi>{item.submitter_email}</bdi>
                            </span>
                          </span>
                        )}
                        {!item.user_id && item.guest_contact && (
                          <span>
                            تماس مهمان:{' '}
                            <span dir="ltr" className="font-mono text-ink">
                              <bdi>{item.guest_contact}</bdi>
                            </span>
                          </span>
                        )}
                        {safePathHref && (
                          <Link
                            to={safePathHref}
                            className="inline-flex items-center gap-1 text-accent hover:underline"
                          >
                            <span dir="ltr" className="font-mono text-[11px]">
                              <bdi>{item.page_path}</bdi>
                            </span>
                            <ExternalLink className="w-3 h-3 shrink-0" strokeWidth={1.8} aria-hidden="true" />
                          </Link>
                        )}
                        {item.reviewed_at && item.reviewer_name && (
                          <span className="tabular-nums">
                            آخرین بررسی توسط <bdi>{item.reviewer_name}</bdi> در{' '}
                            {formatJalaliDate(item.reviewed_at, 'long') || item.reviewed_at}
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Triage form */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2 border-t border-border/70">
                      <div className="space-y-1.5 md:col-span-2">
                        <label
                          htmlFor={`feedback-status-${item.id}`}
                          className="block text-xs font-semibold text-ink"
                        >
                          وضعیت بررسی
                        </label>
                        <select
                          id={`feedback-status-${item.id}`}
                          value={draft.status}
                          onChange={(e) =>
                            setItemDraft(item, { status: e.target.value as AdminFeedbackStatus })
                          }
                          disabled={savingId === item.id}
                          className="w-full sm:w-64 min-h-[42px] px-3 py-2 rounded-lg border border-border bg-surface text-sm text-ink focus:outline-none focus:border-accent cursor-pointer"
                        >
                          {STATUS_SELECT_OPTIONS.map((st) => (
                            <option key={st} value={st}>
                              {FEEDBACK_STATUS_LABELS_FA[st]}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="space-y-1.5">
                        <div className="flex items-baseline justify-between gap-2">
                          <label
                            htmlFor={`feedback-reply-${item.id}`}
                            className="block text-xs font-semibold text-ink"
                          >
                            پاسخ به کاربر{' '}
                            <span className="text-ink-muted font-normal">
                              {item.user_id
                                ? '(در اعلانِ کاربر نمایش داده می‌شود)'
                                : '(کاربر مهمان اعلان درون‌سایتی ندارد)'}
                            </span>
                          </label>
                          <span className="text-[11px] text-ink-muted tabular-nums shrink-0">
                            {formatPersianNumber(draft.adminReply.trim().length)} از{' '}
                            {formatPersianNumber(FEEDBACK_REPLY_MAX)}
                          </span>
                        </div>
                        <textarea
                          id={`feedback-reply-${item.id}`}
                          rows={3}
                          maxLength={FEEDBACK_REPLY_MAX}
                          value={draft.adminReply}
                          onChange={(e) => setItemDraft(item, { adminReply: e.target.value })}
                          disabled={savingId === item.id}
                          placeholder="پاسخ کوتاه یا توضیح نتیجهٔ بررسی برای ارسال به کاربر…"
                          className="w-full px-3 py-2 rounded-lg border border-border bg-surface text-xs text-ink leading-relaxed placeholder:text-ink-muted focus:outline-none focus:border-accent resize-y"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <div className="flex items-baseline justify-between gap-2">
                          <label
                            htmlFor={`feedback-notes-${item.id}`}
                            className="block text-xs font-semibold text-ink"
                          >
                            یادداشت داخلی مدیران{' '}
                            <span className="text-ink-muted font-normal">(فقط مدیران می‌بینند)</span>
                          </label>
                          <span className="text-[11px] text-ink-muted tabular-nums shrink-0">
                            {formatPersianNumber(draft.internalNotes.trim().length)} از{' '}
                            {formatPersianNumber(FEEDBACK_NOTES_MAX)}
                          </span>
                        </div>
                        <textarea
                          id={`feedback-notes-${item.id}`}
                          rows={3}
                          maxLength={FEEDBACK_NOTES_MAX}
                          value={draft.internalNotes}
                          onChange={(e) => setItemDraft(item, { internalNotes: e.target.value })}
                          disabled={savingId === item.id}
                          placeholder="یادداشت فنی، لینک تسک یا اولویت داخلی…"
                          className="w-full px-3 py-2 rounded-lg border border-border bg-surface text-xs text-ink leading-relaxed placeholder:text-ink-muted focus:outline-none focus:border-accent resize-y"
                        />
                      </div>
                    </div>

                    {/* Row action footer */}
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <div>
                        {confirmDeleteId === item.id ? (
                          <div className="flex items-center gap-2">
                            <span className="text-xs text-danger font-medium">حذف دائمی شود؟</span>
                            <button
                              type="button"
                              disabled={deletingId === item.id}
                              onClick={() => void handleDelete(item)}
                              className="min-h-[38px] px-3 py-1.5 rounded-lg bg-danger-soft text-danger border border-danger/45 text-xs font-semibold hover:bg-danger-soft/80 disabled:opacity-60 inline-flex items-center gap-1.5 cursor-pointer"
                            >
                              {deletingId === item.id && (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                              )}
                              <span>تأیید حذف</span>
                            </button>
                            <button
                              type="button"
                              disabled={deletingId === item.id}
                              onClick={() => setConfirmDeleteId(null)}
                              className="min-h-[38px] px-3 py-1.5 rounded-lg border border-border bg-surface text-xs text-ink-muted hover:text-ink cursor-pointer"
                            >
                              انصراف
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(item.id)}
                            className="min-h-[38px] px-2.5 py-1.5 rounded-lg text-xs text-ink-muted hover:text-danger hover:bg-danger-soft/50 inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
                            <span>حذف</span>
                          </button>
                        )}
                      </div>

                      <button
                        type="button"
                        disabled={!isDirty || savingId === item.id}
                        onClick={() => void handleSave(item)}
                        className="min-h-[40px] px-4 py-2 rounded-lg bg-accent hover:bg-accent-hover text-accent-fg text-xs font-semibold disabled:opacity-50 inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                      >
                        {savingId === item.id ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                        ) : (
                          <Save className="w-3.5 h-3.5" strokeWidth={1.8} aria-hidden="true" />
                        )}
                        <span>ذخیرهٔ تغییرات</span>
                      </button>
                    </div>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between gap-2 pt-2 text-xs text-ink-muted tabular-nums">
          <span>
            صفحهٔ {formatPersianNumber(page)} از {formatPersianNumber(totalPages)} (
            {formatPersianNumber(total)} مورد)
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => onPageChange(page - 1)}
              className="min-h-[38px] px-3 py-1.5 rounded-lg border border-border bg-surface text-ink hover:border-accent hover:text-accent disabled:opacity-45 cursor-pointer"
            >
              قبلی
            </button>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => onPageChange(page + 1)}
              className="min-h-[38px] px-3 py-1.5 rounded-lg border border-border bg-surface text-ink hover:border-accent hover:text-accent disabled:opacity-45 cursor-pointer"
            >
              بعدی
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
