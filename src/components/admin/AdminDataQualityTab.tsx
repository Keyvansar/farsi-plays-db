import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, ExternalLink, Merge, RefreshCw } from 'lucide-react';
import { formatPersianNumber } from '../../utils/bilingual';
import {
  getSafeInternalHref,
  type AdminDataQualitySummary,
  type AdminDuplicateGroup,
  type AdminSampleIssueItem,
} from './adminActions';

interface AdminDataQualityTabProps {
  data?: AdminDataQualitySummary;
  loading: boolean;
  isError: boolean;
  onRefetch: () => void;
  onStartMerge?: (group: AdminDuplicateGroup) => void;
}

type IssueFilter = 'all' | AdminSampleIssueItem['issue_type'];

const ISSUE_FILTER_LABELS: Record<IssueFilter, string> = {
  all: 'همه نمونه‌ها',
  suspicious_isbn: 'شابک نامعتبر',
  missing_pub_year: 'بدون سال چاپ',
  missing_original_title: 'بدون عنوان اصلی',
  missing_book_publisher: 'کتاب بدون ناشر',
};

const ISSUE_TYPE_LABELS: Record<AdminSampleIssueItem['issue_type'], { label: string; textClass: string }> = {
  suspicious_isbn: { label: 'شابک نامعتبر', textClass: 'text-danger' },
  missing_pub_year: { label: 'بدون سال چاپ', textClass: 'text-warning' },
  missing_original_title: { label: 'بدون عنوان اصلی', textClass: 'text-accent' },
  missing_book_publisher: { label: 'کتاب بدون ناشر', textClass: 'text-warning' },
};

function formatPercent(part: number, total: number): string {
  if (total <= 0) return '۰٪';
  const pct = Math.min(100, Math.round((part / total) * 100));
  return `${formatPersianNumber(pct)}٪`;
}

function DataQualitySkeleton() {
  return (
    <div role="status" aria-live="polite" className="space-y-6">
      <div className="h-20 rounded-xl border border-border bg-subtle/60 animate-pulse" />
      <div className="space-y-2.5">
        {[1, 2, 3, 4, 5].map((i) => (
          <div key={i} className="h-12 rounded-lg bg-subtle/60 animate-pulse" />
        ))}
      </div>
      <span className="sr-only">در حال بارگذاری گزارش کیفیت داده…</span>
    </div>
  );
}

export default function AdminDataQualityTab({
  data,
  loading,
  isError,
  onRefetch,
  onStartMerge,
}: AdminDataQualityTabProps) {
  const [issueFilter, setIssueFilter] = useState<IssueFilter>('all');

  const gapRows = useMemo(() => {
    if (!data) return [];
    const editionTotal = Math.max(data.totals.editions, 1);
    const bookTotal = Math.max(data.totals.books, 1);
    const workTotal = Math.max(data.totals.works, 1);

    return [
      {
        key: 'books_suspicious_isbn',
        label: 'کتاب‌های با شابک نامعتبر یا مشکوک',
        count: data.gaps.books_suspicious_isbn,
        total: data.totals.books,
        ratio: data.gaps.books_suspicious_isbn / bookTotal,
        tone: data.gaps.books_suspicious_isbn > 0 ? 'danger' : 'ok',
        filter: 'suspicious_isbn' as IssueFilter,
      },
      {
        key: 'editions_missing_pub_year',
        label: 'نسخه‌های منتشرشده بدون سال چاپ',
        count: data.gaps.editions_missing_pub_year,
        total: data.totals.editions,
        ratio: data.gaps.editions_missing_pub_year / editionTotal,
        tone: data.gaps.editions_missing_pub_year > 0 ? 'warning' : 'ok',
        filter: 'missing_pub_year' as IssueFilter,
      },
      {
        key: 'editions_missing_publisher',
        label: 'نسخه‌های منتشرشده بدون ناشر',
        count: data.gaps.editions_missing_publisher,
        total: data.totals.editions,
        ratio: data.gaps.editions_missing_publisher / editionTotal,
        tone: data.gaps.editions_missing_publisher > 0 ? 'warning' : 'ok',
        filter: null,
      },
      {
        key: 'works_missing_original_title',
        label: 'آثار ترجمه‌شده بدون عنوان اصلی',
        count: data.gaps.works_missing_original_title,
        total: data.totals.works,
        ratio: data.gaps.works_missing_original_title / workTotal,
        tone: data.gaps.works_missing_original_title > 0 ? 'accent' : 'ok',
        filter: 'missing_original_title' as IssueFilter,
      },
      {
        key: 'books_missing_publisher',
        label: 'کتاب‌های منتشرشده بدون ناشر',
        count: data.gaps.books_missing_publisher,
        total: data.totals.books,
        ratio: data.gaps.books_missing_publisher / bookTotal,
        tone: data.gaps.books_missing_publisher > 0 ? 'warning' : 'ok',
        filter: 'missing_book_publisher' as IssueFilter,
      },
      {
        key: 'books_missing_isbn',
        label: 'کتاب‌های منتشرشده بدون شابک',
        count: data.gaps.books_missing_isbn,
        total: data.totals.books,
        ratio: data.gaps.books_missing_isbn / bookTotal,
        tone: 'neutral',
        filter: null,
      },
      {
        key: 'editions_missing_page_count',
        label: 'نسخه‌های منتشرشده بدون تعداد صفحات',
        count: data.gaps.editions_missing_page_count,
        total: data.totals.editions,
        ratio: data.gaps.editions_missing_page_count / editionTotal,
        tone: 'neutral',
        filter: null,
      },
      {
        key: 'editions_missing_synopsis',
        label: 'نسخه‌های بدون خلاصه یا معرفی',
        count: data.gaps.editions_missing_synopsis,
        total: data.totals.editions,
        ratio: data.gaps.editions_missing_synopsis / editionTotal,
        tone: 'neutral',
        filter: null,
      },
      {
        key: 'editions_unverified',
        label: 'نسخه‌های تأییدنشده',
        count: data.gaps.editions_unverified,
        total: data.totals.editions,
        ratio: data.gaps.editions_unverified / editionTotal,
        tone: 'neutral',
        filter: null,
      },
    ];
  }, [data]);

  const filteredSamples = useMemo(() => {
    const list = data?.sample_issues || [];
    if (issueFilter === 'all') return list;
    return list.filter((item) => item.issue_type === issueFilter);
  }, [data?.sample_issues, issueFilter]);

  if (loading) return <DataQualitySkeleton />;

  if (isError || !data) {
    return (
      <div role="alert" className="border border-border rounded-xl p-6 text-center space-y-3">
        <p className="text-sm font-medium text-danger">
          خطا در دریافت گزارش کیفیت داده و سلامت بانک.
        </p>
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

  const hasQueueAlert = data.queue.pending_older_than_7d > 0 || data.queue.auto_hidden_editions > 0;

  return (
    <div className="space-y-8">
      {/* Hairline-divided catalog totals strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-px bg-border border border-border rounded-xl overflow-hidden">
        <div className="bg-surface p-4 space-y-1">
          <p className="text-xs text-ink-muted">آثار / نمایشنامه‌ها</p>
          <p className="text-xl font-bold text-ink tabular-nums">
            {formatPersianNumber(data.totals.works)}
          </p>
          <p className="text-xs text-ink-muted tabular-nums">
            {formatPersianNumber(data.totals.editions)} نسخه
          </p>
        </div>
        <div className="bg-surface p-4 space-y-1">
          <p className="text-xs text-ink-muted">کتاب‌ها و مجموعه‌ها</p>
          <p className="text-xl font-bold text-ink tabular-nums">
            {formatPersianNumber(data.totals.books)}
          </p>
          <p className="text-xs text-ink-muted tabular-nums">
            {formatPersianNumber(data.totals.productions)} اجرای ثبت‌شده
          </p>
        </div>
        <div className="bg-surface p-4 space-y-1">
          <p className="text-xs text-ink-muted">اعضای ثبت‌نام‌شده</p>
          <p className="text-xl font-bold text-ink tabular-nums">
            {formatPersianNumber(data.totals.users)}
          </p>
          <p className="text-xs text-ink-muted tabular-nums">
            {formatPersianNumber(data.totals.admins)} مدیر · {formatPersianNumber(data.totals.moderators)} ناظر
          </p>
        </div>
        <div className="bg-surface p-4 space-y-1">
          <p className="text-xs text-ink-muted">صف بررسی فعلی</p>
          <p className={`text-xl font-bold tabular-nums ${data.queue.pending_submissions > 0 ? 'text-accent' : 'text-ink'}`}>
            {formatPersianNumber(data.queue.pending_submissions)}
          </p>
          <p className="text-xs text-ink-muted tabular-nums">
            {formatPersianNumber(data.queue.open_flags)} گزارش خطا · {formatPersianNumber(data.queue.pending_claims)} اتصال
          </p>
        </div>
      </div>

      {/* Queue aging notice */}
      {hasQueueAlert && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border border-warning/35 bg-warning-soft/35 rounded-xl p-4">
          <div className="flex items-start gap-2.5 text-sm text-ink">
            <AlertTriangle className="w-4 h-4 text-warning shrink-0 mt-0.5" strokeWidth={2} aria-hidden="true" />
            <div className="space-y-0.5">
              <p className="font-semibold">موارد نیازمند توجه در صف بررسی</p>
              <p className="text-xs text-ink-muted tabular-nums">
                {data.queue.pending_older_than_7d > 0 && (
                  <span>
                    {formatPersianNumber(data.queue.pending_older_than_7d)} درخواست بیش از ۷ روز معطل مانده است
                  </span>
                )}
                {data.queue.pending_older_than_7d > 0 && data.queue.auto_hidden_editions > 0 && (
                  <span aria-hidden="true"> · </span>
                )}
                {data.queue.auto_hidden_editions > 0 && (
                  <span>
                    {formatPersianNumber(data.queue.auto_hidden_editions)} اثر به‌صورت خودکار مخفی شده است
                  </span>
                )}
              </p>
            </div>
          </div>

          <Link
            to="/moderate"
            className="min-h-[40px] px-4 py-2 rounded-lg bg-surface border border-border-strong text-xs font-semibold text-ink hover:border-accent hover:text-accent inline-flex items-center justify-center whitespace-nowrap shrink-0"
          >
            رفتن به کارتابل بررسی
          </Link>
        </div>
      )}

      {/* Data completeness breakdown */}
      <section className="space-y-3" aria-labelledby="admin-gaps-heading">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h3 id="admin-gaps-heading" className="text-base font-bold text-ink">
            شاخص‌های نقص و کیفیت داده
          </h3>
          {data.queue.oldest_pending_at && (
            <span className="text-xs text-ink-muted tabular-nums">
              قدیمی‌ترین درخواست باز: {new Date(data.queue.oldest_pending_at).toLocaleDateString('fa-IR')}
            </span>
          )}
        </div>

        <div className="divide-y divide-border border border-border rounded-xl bg-surface overflow-hidden">
          {gapRows.map((row) => {
            const barColor =
              row.tone === 'danger'
                ? 'bg-danger'
                : row.tone === 'warning'
                  ? 'bg-warning'
                  : row.tone === 'accent'
                    ? 'bg-accent'
                    : row.tone === 'ok'
                      ? 'bg-success'
                      : 'bg-border-strong';

            const countColor =
              row.tone === 'danger'
                ? 'text-danger'
                : row.tone === 'warning'
                  ? 'text-warning'
                  : row.tone === 'ok'
                    ? 'text-success'
                    : 'text-ink';

            return (
              <div
                key={row.key}
                className="px-4 py-3 flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4"
              >
                <div className="flex-1 min-w-0">
                  <p className="text-sm text-ink">{row.label}</p>
                  <div className="mt-1.5 h-1.5 w-full max-w-md rounded-full bg-subtle overflow-hidden">
                    <div
                      className={`h-full rounded-full ${barColor}`}
                      style={{ width: `${Math.min(100, Math.max(row.count > 0 ? 2 : 0, Math.round(row.ratio * 100)))}%` }}
                    />
                  </div>
                </div>

                <div className="flex items-center gap-3 shrink-0 tabular-nums">
                  <span className={`text-sm font-bold ${countColor}`}>
                    {formatPersianNumber(row.count)}
                  </span>
                  <span className="text-xs text-ink-muted w-10 text-end">
                    {formatPercent(row.count, row.total)}
                  </span>
                  {row.filter ? (
                    <button
                      type="button"
                      onClick={() => setIssueFilter(row.filter!)}
                      className="min-h-[40px] px-2.5 py-1.5 rounded-lg text-xs font-medium text-accent hover:bg-accent-soft/50 hover:underline whitespace-nowrap cursor-pointer inline-flex items-center"
                    >
                      مشاهده نمونه
                    </button>
                  ) : (
                    <span className="w-20 hidden sm:inline-block" aria-hidden="true" />
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Actionable sample incomplete records */}
      <section className="space-y-3" aria-labelledby="admin-samples-heading">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <h3 id="admin-samples-heading" className="text-base font-bold text-ink">
            نمونه رکوردهای نیازمند اصلاح
          </h3>
          <div
            className="flex items-center gap-1 p-1 bg-subtle rounded-lg overflow-x-auto max-w-full"
            role="group"
            aria-label="فیلتر نوع نقص"
          >
            {(Object.keys(ISSUE_FILTER_LABELS) as IssueFilter[]).map((key) => {
              const active = issueFilter === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setIssueFilter(key)}
                  aria-pressed={active}
                  className={`min-h-[40px] px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    active ? 'bg-surface text-ink font-semibold shadow-sm' : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  {ISSUE_FILTER_LABELS[key]}
                </button>
              );
            })}
          </div>
        </div>

        {filteredSamples.length === 0 ? (
          <div className="text-center py-8 px-4 text-sm text-ink-muted border border-dashed border-border-strong rounded-xl">
            در این دسته موردی برای نمایش وجود ندارد.
          </div>
        ) : (
          <div className="divide-y divide-border border border-border rounded-xl bg-surface overflow-hidden">
            {filteredSamples.map((item) => {
              const meta = ISSUE_TYPE_LABELS[item.issue_type];
              const safeHref = getSafeInternalHref(item.href);
              return (
                <div
                  key={`${item.issue_type}-${item.record_id}`}
                  className="px-4 py-3 flex flex-wrap items-center justify-between gap-2 hover:bg-subtle/35 transition-colors"
                >
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                      <span className={`text-xs font-semibold ${meta.textClass}`}>
                        {meta.label}
                      </span>
                      <span aria-hidden="true" className="text-border-strong text-xs">·</span>
                      <span className="text-sm font-semibold text-ink break-words">
                        <bdi>{item.title}</bdi>
                      </span>
                    </div>
                    {item.detail && (
                      <p className="text-xs text-ink-muted tabular-nums break-all">
                        <bdi className="break-all">{item.detail}</bdi>
                      </p>
                    )}
                  </div>

                  {safeHref && (
                    <Link
                      to={safeHref}
                      className="min-h-[40px] px-2.5 rounded-lg text-xs font-semibold text-accent hover:bg-accent-soft/50 hover:underline inline-flex items-center gap-1 whitespace-nowrap shrink-0"
                    >
                      <span>بررسی رکورد</span>
                      <ExternalLink className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
                    </Link>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Potential duplicates */}
      <section className="space-y-3" aria-labelledby="admin-dups-heading">
        <div className="flex items-baseline justify-between gap-2">
          <h3 id="admin-dups-heading" className="text-base font-bold text-ink">
            موارد تکراری احتمالی
          </h3>
          <span className="text-xs text-ink-muted tabular-nums">
            {formatPersianNumber(data.duplicates.length)} گروه
          </span>
        </div>

        {data.duplicates.length === 0 ? (
          <div className="text-center py-8 px-4 text-sm text-ink-muted border border-dashed border-border-strong rounded-xl">
            هیچ شابک یا جفت عنوان/نویسندهٔ تکراری شناسایی نشد.
          </div>
        ) : (
          <div className="divide-y divide-border border border-border rounded-xl bg-surface overflow-hidden">
            {data.duplicates.map((group) => (
              <div key={`${group.kind}-${group.match_key}`} className="p-4 space-y-2">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 min-w-0">
                    <span className="text-xs font-semibold text-warning shrink-0">
                      {group.kind === 'book_isbn' ? 'شابک مشترک کتاب' : 'عنوان و نویسندهٔ یکسان'}
                    </span>
                    <span aria-hidden="true" className="text-border-strong text-xs">·</span>
                    <span className="text-sm font-bold text-ink break-words">
                      <bdi>{group.label}</bdi>
                    </span>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <span className="text-xs text-ink-muted tabular-nums">
                      {formatPersianNumber(group.item_count)} رکورد
                    </span>
                    {onStartMerge && group.items.length >= 2 && (
                      <button
                        type="button"
                        onClick={() => onStartMerge(group)}
                        className="min-h-[40px] px-2.5 rounded-lg text-xs font-semibold text-accent hover:bg-accent-soft/50 hover:underline inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
                      >
                        <Merge className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
                        <span>ادغام این گروه</span>
                      </button>
                    )}
                  </div>
                </div>

                <ul className="space-y-1 ps-1">
                  {group.items.map((item) => {
                    const safeHref = getSafeInternalHref(item.href);
                    return (
                      <li key={item.id} className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="text-ink-muted min-w-0">
                          <span className="text-ink font-medium"><bdi>{item.title}</bdi></span>
                          {item.subtitle && (
                            <>
                              <span aria-hidden="true" className="mx-1.5 text-border-strong">·</span>
                              <span className="tabular-nums">{item.subtitle}</span>
                            </>
                          )}
                        </span>
                        {safeHref && (
                          <Link
                            to={safeHref}
                            className="min-h-[40px] px-2.5 rounded-lg text-accent hover:bg-accent-soft/50 hover:underline font-medium whitespace-nowrap shrink-0 inline-flex items-center"
                          >
                            باز کردن
                          </Link>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
