import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronDown, ExternalLink, RefreshCw, Search } from 'lucide-react';
import { formatPersianNumber } from '../../utils/bilingual';
import { getPersonProfilePath } from '../../constants/editionConstants';
import {
  getSafeInternalHref,
  ROLE_LABELS_FA,
  type AdminAuditLogEntry,
  type AdminAuditLogResponse,
  type AuditLogSource,
} from './adminActions';

interface AdminAuditLogTabProps {
  data?: AdminAuditLogResponse;
  loading: boolean;
  isError: boolean;
  sourceFilter: AuditLogSource;
  searchQuery: string;
  onSourceFilterChange: (source: AuditLogSource) => void;
  onSearchChange: (val: string) => void;
  onRefetch: () => void;
}

const SOURCE_FILTER_ITEMS: Array<{ key: AuditLogSource; label: string }> = [
  { key: 'all', label: 'همه' },
  { key: 'admin', label: 'مدیریت و نقش‌ها' },
  { key: 'submission', label: 'بررسی درخواست‌ها' },
  { key: 'claim', label: 'اتصال پروفایل' },
  { key: 'flag', label: 'گزارش خطا' },
  { key: 'edit', label: 'تاریخچهٔ ویرایش' },
];

const SOURCE_STYLES: Record<Exclude<AuditLogSource, 'all'>, { label: string; textClass: string }> = {
  admin: { label: 'تغییر مدیریتی', textClass: 'text-danger' },
  submission: { label: 'بررسی درخواست', textClass: 'text-accent' },
  claim: { label: 'اتصال پروفایل', textClass: 'text-success' },
  flag: { label: 'رسیدگی به گزارش', textClass: 'text-warning' },
  edit: { label: 'ویرایش رکورد', textClass: 'text-ink-muted' },
};

function describeAction(entry: AdminAuditLogEntry): string {
  const details = entry.details || {};
  if (entry.source === 'admin' && entry.action_code === 'role_changed') {
    const oldRole = ROLE_LABELS_FA[String(details.old_role || '')] || String(details.old_role || '—');
    const newRole = ROLE_LABELS_FA[String(details.new_role || '')] || String(details.new_role || '—');
    return `تغییر نقش از «${oldRole}» به «${newRole}»`;
  }
  if (entry.source === 'admin' && entry.action_code === 'edition_merged') {
    return `ادغام نسخه «${String(details.source_title || 'مبدأ')}» در «${String(details.target_title || 'مقصد')}»`;
  }
  if (entry.source === 'admin' && entry.action_code === 'book_merged') {
    return `ادغام کتاب «${String(details.source_title || 'مبدأ')}» در «${String(details.target_title || 'مقصد')}»`;
  }
  if (entry.source === 'admin' && entry.action_code === 'person_merged') {
    return `ادغام پدیدآورنده «${String(details.source_name || 'مبدأ')}» در «${String(details.target_name || 'مقصد')}»`;
  }
  if (entry.source === 'admin' && entry.action_code === 'publisher_merged') {
    return `ادغام ناشر «${String(details.source_name || 'مبدأ')}» در «${String(details.target_name || 'مقصد')}»`;
  }
  if (entry.source === 'admin' && entry.action_code === 'user_suspended') {
    return 'تعلیق حساب کاربری';
  }
  if (entry.source === 'admin' && entry.action_code === 'user_unsuspended') {
    return 'رفع تعلیق حساب کاربری';
  }
  if (entry.source === 'admin' && entry.action_code === 'moderator_invited') {
    const invitedRole = ROLE_LABELS_FA[String(details.role || 'moderator')] || 'ناظر';
    return `دعوت مستقیم با نقش «${invitedRole}»`;
  }
  if (entry.source === 'admin' && entry.action_code === 'sessions_revoked') {
    return String(details.ban_duration || '') === 'none'
      ? 'رفع مسدودسازی نشست‌های کاربر'
      : 'لغو سراسری نشست‌های فعال کاربر';
  }
  if (entry.source === 'admin' && entry.action_code === 'setting_updated') {
    return `به‌روزرسانی تنظیم سامانه (${String(details.setting_key || entry.target_id || '—')})`;
  }
  if (entry.source === 'admin' && entry.action_code === 'auto_hidden_restored') {
    return `بازگردانی اثر مخفی‌شده «${String(details.edition_title || entry.target_label || 'اثر')}»`;
  }
  if (entry.source === 'admin' && entry.action_code === 'notification_retry_queued') {
    return `صف‌بندی مجدد اعلان ارتباط امن (${String(details.person_name || 'درخواست')})`;
  }
  if (entry.source === 'admin' && entry.action_code === 'site_feedback_updated') {
    const statusLabels: Record<string, string> = {
      new: 'جدید',
      reviewing: 'در حال بررسی',
      planned: 'برنامه‌ریزی‌شده',
      done: 'انجام‌شده',
      declined: 'ردشده',
    };
    const nextStatus = statusLabels[String(details.new_status || '')] || String(details.new_status || '—');
    return `به‌روزرسانی وضعیت بازخورد «${String(details.title || 'بازخورد')}» به «${nextStatus}»`;
  }
  if (entry.source === 'admin' && entry.action_code === 'site_feedback_deleted') {
    return `حذف بازخورد «${String(details.title || 'بازخورد')}»`;
  }
  if (entry.source === 'submission') {
    const status = String(details.status || '');
    const statusLabel = status === 'approved' ? 'تأیید' : status === 'rejected' ? 'رد' : status;
    const actionType = String(details.action_type || '');
    const typeMap: Record<string, string> = {
      new_submission: 'ثبت جدید',
      edit_suggestion: 'پیشنهاد ویرایش',
      direct_edit: 'ویرایش مستقیم',
      delete_suggestion: 'پیشنهاد حذف',
      flag: 'گزارش خطا',
    };
    return `${statusLabel} ${typeMap[actionType] || actionType}`;
  }
  if (entry.source === 'claim') {
    const status = String(details.status || '');
    return status === 'approved' ? 'تأیید اتصال پروفایل' : status === 'rejected' ? 'رد اتصال پروفایل' : 'بررسی اتصال پروفایل';
  }
  if (entry.source === 'flag') {
    const status = String(details.status || '');
    return status === 'resolved' ? 'بستن گزارش خطا (رفع‌شده)' : 'رد کردن گزارش خطا';
  }
  if (entry.source === 'edit') {
    return `ویرایش فیلد «${String(details.field_name || entry.notes || 'نامشخص')}»`;
  }
  return entry.action_code;
}

function formatAuditValue(val: unknown): string {
  if (val === null || val === undefined || val === '') return '(خالی)';
  if (Array.isArray(val)) return val.length ? val.map(String).join('، ') : '(خالی)';
  if (typeof val === 'object') return JSON.stringify(val);
  return String(val);
}

function AuditSkeleton() {
  return (
    <div role="status" aria-live="polite" className="divide-y divide-border border border-border rounded-xl bg-surface overflow-hidden">
      {[1, 2, 3, 4, 5].map((i) => (
        <div key={i} className="p-4 space-y-2">
          <div className="h-4 w-56 rounded bg-subtle animate-pulse" />
          <div className="h-3 w-80 max-w-full rounded bg-subtle animate-pulse" />
        </div>
      ))}
      <span className="sr-only">در حال بارگذاری تاریخچهٔ تغییرات…</span>
    </div>
  );
}

export default function AdminAuditLogTab({
  data,
  loading,
  isError,
  sourceFilter,
  searchQuery,
  onSourceFilterChange,
  onSearchChange,
  onRefetch,
}: AdminAuditLogTabProps) {
  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set());

  const toggleExpand = (id: string) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const entries = data?.entries || [];

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3">
        <div className="relative">
          <Search
            className="w-4 h-4 text-ink-muted absolute start-3 top-1/2 -translate-y-1/2 pointer-events-none"
            strokeWidth={1.75}
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="جست‌وجو در نام اقدام‌کننده، اثر یا یادداشت…"
            aria-label="جست‌وجو در تاریخچهٔ تغییرات"
            className="w-full min-h-[40px] ps-9 pe-3 py-1.5 rounded-lg border border-border-strong bg-canvas text-sm text-ink placeholder:text-ink-muted focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/25"
          />
        </div>

        <div
          className="flex items-center gap-1 p-1 bg-subtle rounded-lg overflow-x-auto"
          role="group"
          aria-label="فیلتر منبع رخداد"
        >
          {SOURCE_FILTER_ITEMS.map((item) => {
            const active = sourceFilter === item.key;
            return (
              <button
                key={item.key}
                type="button"
                aria-pressed={active}
                onClick={() => onSourceFilterChange(item.key)}
                className={`min-h-[40px] px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  active ? 'bg-surface text-ink font-semibold shadow-sm' : 'text-ink-muted hover:text-ink'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>
      </div>

      {loading ? (
        <AuditSkeleton />
      ) : isError ? (
        <div role="alert" className="border border-border rounded-xl p-6 text-center space-y-3">
          <p className="text-sm font-medium text-danger">خطا در دریافت تاریخچهٔ تغییرات.</p>
          <button
            type="button"
            onClick={onRefetch}
            className="inline-flex items-center gap-1.5 min-h-[40px] px-4 py-2 rounded-lg border border-border-strong bg-surface text-xs font-semibold text-ink hover:border-accent hover:text-accent cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>تلاش مجدد</span>
          </button>
        </div>
      ) : entries.length === 0 ? (
        <div className="text-center py-10 px-4 text-sm text-ink-muted border border-dashed border-border-strong rounded-xl">
          رخدادی مطابق فیلتر فعلی ثبت نشده است.
        </div>
      ) : (
        <div className="divide-y divide-border border border-border rounded-xl bg-surface overflow-hidden">
          {entries.map((entry) => {
            const meta = SOURCE_STYLES[entry.source];
            const isExpanded = expandedIds.has(entry.event_id);
            const hasDiff =
              entry.source === 'edit' &&
              (entry.details?.old_value !== undefined || entry.details?.new_value !== undefined);
            const targetHref =
              entry.source === 'claim'
                ? getPersonProfilePath(entry.target_label)
                : getSafeInternalHref(entry.target_href);

            return (
              <article key={entry.event_id} className="p-4 space-y-2 hover:bg-subtle/30 transition-colors">
                <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-1">
                  <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 min-w-0">
                    <span className={`text-xs font-semibold shrink-0 ${meta.textClass}`}>
                      {meta.label}
                    </span>
                    <span aria-hidden="true" className="text-border-strong text-xs">·</span>
                    <span className="text-sm font-semibold text-ink break-words">{describeAction(entry)}</span>
                    <span aria-hidden="true" className="text-border-strong text-xs">·</span>
                    <span className="text-sm text-ink-muted min-w-0 max-w-full [overflow-wrap:anywhere]">
                      <bdi className="[overflow-wrap:anywhere]">{entry.target_label}</bdi>
                    </span>
                  </div>

                  <time
                    dateTime={entry.event_at}
                    className="text-xs text-ink-muted tabular-nums shrink-0"
                  >
                    {new Date(entry.event_at).toLocaleString('fa-IR')}
                  </time>
                </div>

                {hasDiff && (
                  <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1 text-xs tabular-nums">
                    <span className="text-ink-muted line-through decoration-danger/60 break-words">
                      {formatAuditValue(entry.details.old_value)}
                    </span>
                    <span aria-hidden="true" className="text-border-strong">←</span>
                    <span className="text-success font-semibold break-words">
                      {formatAuditValue(entry.details.new_value)}
                    </span>
                  </div>
                )}

                {entry.notes && entry.source !== 'edit' && (
                  <p className="text-xs text-ink-muted break-words">
                    یادداشت: <span className="text-ink">{entry.notes}</span>
                  </p>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 text-xs pt-0.5">
                  <span className="text-ink-muted min-w-0 break-words">
                    انجام‌دهنده:{' '}
                    <span className="text-ink font-medium"><bdi>{entry.actor_name}</bdi></span>
                    {entry.actor_email && (
                      <>
                        <span aria-hidden="true" className="mx-1.5 text-border-strong">·</span>
                        <bdi dir="ltr" className="text-ink-muted [overflow-wrap:anywhere]">{entry.actor_email}</bdi>
                      </>
                    )}
                  </span>

                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => toggleExpand(entry.event_id)}
                      aria-expanded={isExpanded}
                      className="text-ink-muted hover:text-ink font-medium inline-flex items-center gap-1 cursor-pointer"
                    >
                      <span>{isExpanded ? 'بستن جزئیات' : 'جزئیات'}</span>
                      <ChevronDown
                        className={`w-3.5 h-3.5 transition-transform duration-150 ${isExpanded ? 'rotate-180' : ''}`}
                        aria-hidden="true"
                      />
                    </button>
                    {targetHref && (
                      <Link
                        to={targetHref}
                        className="text-accent font-medium hover:underline inline-flex items-center gap-1 whitespace-nowrap"
                      >
                        <span>مشاهده</span>
                        <ExternalLink className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
                      </Link>
                    )}
                  </div>
                </div>

                {isExpanded && (
                  <pre
                    dir="ltr"
                    className="mt-2 p-3 rounded-lg bg-subtle text-xs text-ink-muted whitespace-pre-wrap [overflow-wrap:anywhere] leading-relaxed"
                  >
                    {JSON.stringify(
                      {
                        action: entry.action_code,
                        target_type: entry.target_type,
                        target_id: entry.target_id,
                        details: entry.details,
                      },
                      null,
                      2
                    )}
                  </pre>
                )}
              </article>
            );
          })}
        </div>
      )}

      {data && entries.length > 0 && (
        <p className="text-xs text-ink-muted tabular-nums">
          نمایش {formatPersianNumber(entries.length)} از {formatPersianNumber(data.total)} رخداد
        </p>
      )}
    </div>
  );
}
