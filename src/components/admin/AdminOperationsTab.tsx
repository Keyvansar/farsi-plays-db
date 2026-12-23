import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ExternalLink,
  Eye,
  Flag,
  MailWarning,
  RefreshCw,
  RotateCcw,
} from 'lucide-react';
import { toast } from 'sonner';
import { formatPersianNumber } from '../../utils/bilingual';
import { extractErrorMessage } from '../../utils/formErrorUtils';
import Modal from '../ui/Modal';
import {
  getSafeInternalHref,
  isAdminControlsMigrationMissingError,
  restoreAutoHiddenEdition,
  retryContactNotification,
  type AdminAutoHiddenEditionItem,
  type AdminOperationsHealthResponse,
} from './adminActions';

interface AdminOperationsTabProps {
  data?: AdminOperationsHealthResponse;
  loading: boolean;
  isError: boolean;
  error?: unknown;
  onRefetch: () => void;
  onActionCompleted: () => void;
}

const SUBJECT_LABELS_FA: Record<string, string> = {
  read_script: 'درخواست مطالعهٔ متن',
  stage_rights: 'درخواست مجوز اجرا',
  contact_info: 'درخواست راه ارتباطی',
  collaboration: 'پیشنهاد همکاری',
  borrow_copy: 'درخواست امانت نسخهٔ چاپی',
};

const PUB_STATUS_LABELS_FA: Record<string, string> = {
  published: 'چاپی',
  staged_unpublished: 'اجراشدهٔ چاپ‌نشده',
  unproduced: 'اجرانشده',
};

export default function AdminOperationsTab({
  data,
  loading,
  isError,
  error,
  onRefetch,
  onActionCompleted,
}: AdminOperationsTabProps) {
  const [retryingId, setRetryingId] = useState<string | null>(null);
  const [restoringEdition, setRestoringEdition] = useState<AdminAutoHiddenEditionItem | null>(null);
  const [dismissFlags, setDismissFlags] = useState(true);
  const [restoreReason, setRestoreReason] = useState('');
  const [restoring, setRestoring] = useState(false);

  const handleRetryNotification = async (requestId: string) => {
    setRetryingId(requestId);
    try {
      const res = await retryContactNotification(requestId);
      if (res.dispatched) {
        toast.success('ایمیل اعلان دوباره با موفقیت ارسال شد.');
      } else {
        toast.success('اعلان برای ارسال مجدد در صف قرار گرفت.');
      }
      onActionCompleted();
    } catch (err) {
      toast.error(extractErrorMessage(err, 'ارسال مجدد اعلان ناموفق بود.'));
    } finally {
      setRetryingId(null);
    }
  };

  const handleConfirmRestore = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!restoringEdition) return;
    setRestoring(true);
    try {
      const res = await restoreAutoHiddenEdition({
        editionId: restoringEdition.id,
        dismissFlags,
        reason: restoreReason,
      });
      toast.success(
        res.dismissed_flags
          ? `اثر «${restoringEdition.title_fa}» به نمایش عمومی بازگشت و ${formatPersianNumber(res.dismissed_flags)} گزارش باز بسته شد.`
          : `اثر «${restoringEdition.title_fa}» به نمایش عمومی بازگشت.`
      );
      setRestoringEdition(null);
      setRestoreReason('');
      setDismissFlags(true);
      onActionCompleted();
    } catch (err) {
      toast.error(extractErrorMessage(err, 'بازگردانی اثر انجام نشد.'));
    } finally {
      setRestoring(false);
    }
  };

  if (loading) {
    return (
      <div role="status" aria-live="polite" className="space-y-4">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-20 rounded-xl bg-subtle/60 animate-pulse" />
          ))}
        </div>
        <div className="h-44 rounded-xl bg-subtle/60 animate-pulse" />
        <span className="sr-only">در حال بارگذاری وضعیت عملیات و اعلان‌ها…</span>
      </div>
    );
  }

  if (isAdminControlsMigrationMissingError(error)) {
    return (
      <div
        role="alert"
        className="border border-warning/40 bg-warning-soft/30 rounded-xl p-6 space-y-2.5"
      >
        <h3 className="text-sm font-bold text-ink">
          مهاجرت پایش عملیات و اعلان‌ها هنوز اجرا نشده است
        </h3>
        <p className="text-xs text-ink-muted leading-6">
          برای فعال‌شدن پایش ارسال ایمیل‌ها و مدیریت آثار مخفی‌شده، فایل مهاجرت زیر را روی Supabase اجرا کنید:
        </p>
        <code dir="ltr" className="block w-fit px-3 py-1.5 rounded-lg bg-surface border border-border text-xs font-mono text-ink">
          supabase/migrations/20261223020000_admin_controls_and_settings.sql
        </code>
      </div>
    );
  }

  if (isError || !data) {
    return (
      <div role="alert" className="border border-border rounded-xl p-6 text-center space-y-3">
        <p className="text-sm font-medium text-danger">خطا در دریافت وضعیت عملیات و اعلان‌ها.</p>
        <button
          type="button"
          onClick={onRefetch}
          className="inline-flex items-center gap-1.5 min-h-[40px] px-4 py-2 rounded-lg border border-border-strong bg-surface text-xs font-semibold text-ink hover:border-accent hover:text-accent cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
          <span>تلاش مجدد</span>
        </button>
      </div>
    );
  }

  const { delivery_counts, failed_notifications, auto_hidden_editions, top_flagged_editions } = data;

  return (
    <div className="space-y-6">
      {/* Delivery Health KPI Strip */}
      <section className="space-y-3">
        <div className="flex items-center gap-2">
          <MailWarning className="w-4 h-4 text-accent shrink-0" strokeWidth={1.8} aria-hidden="true" />
          <h3 className="text-sm font-bold text-ink">پایش ارسال ایمیل‌های ارتباط امن</h3>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 tabular-nums">
          <div className="border border-border rounded-xl bg-surface p-4 space-y-1">
            <p className="text-xs text-ink-muted">ارسال‌شده (۲۴ ساعت اخیر)</p>
            <p className="text-2xl font-extrabold text-success">{formatPersianNumber(delivery_counts.sent_24h)}</p>
          </div>
          <div className="border border-border rounded-xl bg-surface p-4 space-y-1">
            <p className="text-xs text-ink-muted">در صف ارسال</p>
            <p className="text-2xl font-extrabold text-ink">{formatPersianNumber(delivery_counts.pending)}</p>
          </div>
          <div className="border border-border rounded-xl bg-surface p-4 space-y-1">
            <p className="text-xs text-ink-muted">در حال ارسال</p>
            <p className="text-2xl font-extrabold text-warning">{formatPersianNumber(delivery_counts.sending)}</p>
          </div>
          <div className="border border-border rounded-xl bg-surface p-4 space-y-1">
            <p className="text-xs text-ink-muted">ناموفق</p>
            <p className={`text-2xl font-extrabold ${delivery_counts.failed > 0 ? 'text-danger' : 'text-ink'}`}>
              {formatPersianNumber(delivery_counts.failed)}
            </p>
          </div>
        </div>

        {/* Failed / Stuck Deliveries */}
        <div className="border border-border rounded-xl bg-surface overflow-hidden">
          <div className="px-4 py-3 border-b border-border bg-subtle/40 flex items-center justify-between gap-2">
            <p className="text-xs font-semibold text-ink">
              اعلان‌های ناموفق یا متوقف‌شده ({formatPersianNumber(failed_notifications.length)})
            </p>
            <span className="text-[11px] text-ink-muted">
              متن پیام‌های خصوصی کاربران برای حفظ حریم خصوصی نمایش داده نمی‌شود
            </span>
          </div>

          {failed_notifications.length === 0 ? (
            <p className="p-6 text-center text-xs text-ink-muted">
              هیچ اعلان ناموفق یا معوقی در صف وجود ندارد.
            </p>
          ) : (
            <ul className="divide-y divide-border">
              {failed_notifications.map((item) => (
                <li
                  key={item.id}
                  className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-semibold text-ink">
                        مخاطب: <bdi>{item.person_name || 'نامشخص'}</bdi>
                      </span>
                      <span aria-hidden="true" className="text-border-strong">·</span>
                      <span className="text-ink-muted">
                        {SUBJECT_LABELS_FA[item.subject_type] || item.subject_type}
                      </span>
                      <span aria-hidden="true" className="text-border-strong">·</span>
                      <span className={item.status === 'failed' ? 'text-danger font-semibold' : 'text-warning font-semibold'}>
                        {item.status === 'failed' ? 'ناموفق' : 'معوق در ارسال'} ({formatPersianNumber(item.attempts)} تلاش)
                      </span>
                    </div>
                    {item.last_error && (
                      <p dir="ltr" className="text-[11px] font-mono text-danger/90 break-all">
                        {item.last_error}
                      </p>
                    )}
                    <p className="text-[11px] text-ink-muted tabular-nums">
                      آخرین به‌روزرسانی: {new Date(item.updated_at).toLocaleString('fa-IR')}
                    </p>
                  </div>

                  <button
                    type="button"
                    disabled={retryingId === item.id}
                    onClick={() => void handleRetryNotification(item.id)}
                    className="min-h-[38px] px-3.5 py-1.5 rounded-lg border border-border-strong bg-surface text-xs font-semibold text-ink hover:border-accent hover:text-accent disabled:opacity-50 inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                  >
                    <RotateCcw
                      className={`w-3.5 h-3.5 ${retryingId === item.id ? 'animate-spin' : ''}`}
                      aria-hidden="true"
                    />
                    <span>{retryingId === item.id ? 'در حال ارسال…' : 'تلاش مجدد ارسال'}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      {/* Auto-Hidden Editions Oversight */}
      <section className="space-y-3">
        <div className="flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 text-warning shrink-0" strokeWidth={1.8} aria-hidden="true" />
          <h3 className="text-sm font-bold text-ink">
            آثار مخفی‌شده به‌صورت خودکار ({formatPersianNumber(auto_hidden_editions.length)})
          </h3>
        </div>

        <div className="border border-border rounded-xl bg-surface overflow-hidden">
          {auto_hidden_editions.length === 0 ? (
            <p className="p-6 text-center text-xs text-ink-muted">
              هیچ اثری در حال حاضر به‌صورت خودکار مخفی نشده است.
            </p>
          ) : (
            <ul className="divide-y divide-border">
              {auto_hidden_editions.map((ed) => {
                const safeHref = getSafeInternalHref(ed.href);
                return (
                  <li
                    key={ed.id}
                    className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        {safeHref ? (
                          <Link
                            to={safeHref}
                            className="text-sm font-bold text-ink hover:text-accent inline-flex items-center gap-1"
                          >
                            <bdi>{ed.title_fa}</bdi>
                            <ExternalLink className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          </Link>
                        ) : (
                          <span className="text-sm font-bold text-ink">
                            <bdi>{ed.title_fa}</bdi>
                          </span>
                        )}
                        <span className="text-xs text-ink-muted">
                          ({PUB_STATUS_LABELS_FA[ed.publication_status] || ed.publication_status})
                        </span>
                      </div>
                      <p className="text-xs text-ink-muted tabular-nums">
                        {formatPersianNumber(ed.flag_count)} گزارش باز
                        <span aria-hidden="true" className="mx-1.5 text-border-strong">·</span>
                        ثبت‌کننده: <bdi>{ed.submitter_name}</bdi>
                        {ed.auto_hidden_at && (
                          <>
                            <span aria-hidden="true" className="mx-1.5 text-border-strong">·</span>
                            مخفی‌شده در {new Date(ed.auto_hidden_at).toLocaleDateString('fa-IR')}
                          </>
                        )}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setRestoringEdition(ed);
                        setDismissFlags(true);
                        setRestoreReason('');
                      }}
                      className="min-h-[38px] px-3.5 py-1.5 rounded-lg border border-success/40 bg-success-soft/40 text-success text-xs font-semibold hover:bg-success-soft/70 inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                    >
                      <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>بازگردانی به نمایش عمومی</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </section>

      {/* Top Open-Flagged Editions */}
      <section className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Flag className="w-4 h-4 text-danger shrink-0" strokeWidth={1.8} aria-hidden="true" />
            <h3 className="text-sm font-bold text-ink">
              آثار دارای گزارش باز ({formatPersianNumber(top_flagged_editions.length)})
            </h3>
          </div>
          <Link
            to="/moderate"
            className="text-xs font-semibold text-accent hover:underline"
          >
            مشاهده در کارتابل بررسی
          </Link>
        </div>

        <div className="border border-border rounded-xl bg-surface overflow-hidden">
          {top_flagged_editions.length === 0 ? (
            <p className="p-6 text-center text-xs text-ink-muted">
              هیچ گزارش خطای بازی ثبت نشده است.
            </p>
          ) : (
            <ul className="divide-y divide-border">
              {top_flagged_editions.map((item) => {
                const safeHref = getSafeInternalHref(item.href);
                return (
                  <li
                    key={item.id}
                    className="px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs"
                  >
                    <div className="flex flex-wrap items-center gap-2 min-w-0">
                      {safeHref ? (
                        <Link
                          to={safeHref}
                          className="font-semibold text-ink hover:text-accent inline-flex items-center gap-1"
                        >
                          <bdi>{item.title_fa}</bdi>
                          <ExternalLink className="w-3 h-3 shrink-0" aria-hidden="true" />
                        </Link>
                      ) : (
                        <span className="font-semibold text-ink">{item.title_fa}</span>
                      )}
                      {item.is_auto_hidden && (
                        <span className="text-danger font-semibold">(مخفی‌شده)</span>
                      )}
                    </div>
                    <div className="text-ink-muted tabular-nums">
                      <strong className="text-danger">{formatPersianNumber(item.open_flags)}</strong> گزارش
                      <span aria-hidden="true" className="mx-1.5 text-border-strong">·</span>
                      {formatPersianNumber(item.distinct_reporters)} گزارش‌دهنده
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </section>

      {/* Restore Auto-Hidden Modal */}
      {restoringEdition && (
        <Modal
          onClose={() => !restoring && setRestoringEdition(null)}
          title={`بازگردانی اثر: ${restoringEdition.title_fa}`}
          maxWidth="max-w-md"
        >
          <form onSubmit={handleConfirmRestore} className="p-6 space-y-4">
            <p className="text-xs text-ink-muted leading-6">
              با تأیید این اقدام، اثر دوباره در فهرست عمومی کاتالوگ نمایش داده می‌شود و این تغییر در تاریخچهٔ مدیریت ثبت خواهد شد.
            </p>

            <label className="flex items-start gap-2 text-xs text-ink cursor-pointer">
              <input
                type="checkbox"
                checked={dismissFlags}
                onChange={(e) => setDismissFlags(e.target.checked)}
                className="mt-0.5 accent-accent"
              />
              <span>بستن و رد کردن گزارش‌های باز فعلی این اثر هم‌زمان با بازگردانی</span>
            </label>

            <div>
              <label htmlFor="admin-restore-reason" className="block text-sm font-medium text-ink mb-1.5">
                دلیل بازگردانی (اختیاری)
              </label>
              <textarea
                id="admin-restore-reason"
                rows={2}
                value={restoreReason}
                onChange={(e) => setRestoreReason(e.target.value)}
                placeholder="مثلاً: گزارش‌ها بررسی شد و اطلاعات اثر معتبر است…"
                className="w-full px-3 py-2 border border-border-strong rounded-lg bg-canvas text-ink text-sm focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/25"
              />
            </div>

            <div className="flex items-center gap-2 pt-1">
              <button
                type="submit"
                disabled={restoring}
                className="flex-1 min-h-[42px] px-4 py-2 bg-accent hover:bg-accent-hover text-accent-fg rounded-lg text-sm font-semibold disabled:opacity-50 cursor-pointer"
              >
                {restoring ? 'در حال بازگردانی…' : 'تأیید بازگردانی'}
              </button>
              <button
                type="button"
                disabled={restoring}
                onClick={() => setRestoringEdition(null)}
                className="min-h-[42px] px-4 py-2 bg-subtle text-ink rounded-lg text-sm font-medium hover:opacity-90 disabled:opacity-50 cursor-pointer"
              >
                انصراف
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
