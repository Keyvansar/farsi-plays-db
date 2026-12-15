import React, { Suspense, lazy, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  ExternalLink,
  FileText,
  Pencil,
  RotateCcw,
  Theater,
  XCircle,
} from 'lucide-react';
import { toast } from 'sonner';
import { fetchMyContributions, getEditionFull } from '../submit/submitActions';
import { formatPersianNumber, formatPersianYear } from '../../utils/bilingual';
import { joinNamesFromArray } from '../../utils/textUtils';
import { invalidateCatalogQueries, invalidateModerationQueries } from '../../utils/cacheInvalidation';
import type { Edition, MyContributionSubmission } from '../../types';

const OwnerStagedPlayEditModal = lazy(() => import('../search/OwnerStagedPlayEditModal'));

function getSubmissionTypeLabel(item: MyContributionSubmission): string {
  const payload = item.payload || {};
  const kind = typeof payload.submission_kind === 'string' ? payload.submission_kind : '';
  if (item.action_type === 'new_submission') {
    if (kind === 'collection') return 'ثبت کتاب مجموعه';
    if (kind === 'staged_play') return 'ثبت نمایشنامهٔ اجراشده';
    return 'ثبت اثر جدید';
  }
  if (item.action_type === 'edit_suggestion') {
    if (kind === 'book_edit') return 'پیشنهاد ویرایش کتاب';
    return 'پیشنهاد ویرایش';
  }
  if (item.action_type === 'flag') return 'گزارش خطا';
  if (item.action_type === 'delete_suggestion') return 'درخواست حذف';
  return 'مشارکت';
}

function getSubmissionTitle(item: MyContributionSubmission): string {
  if (item.edition_title) return item.edition_title;
  const payload = item.payload || {};
  if (typeof payload.book_title === 'string' && payload.book_title) return payload.book_title;
  if (typeof payload.title_fa === 'string' && payload.title_fa) return payload.title_fa;
  const playObj = payload.play as Record<string, unknown> | undefined;
  if (playObj && typeof playObj.title_fa === 'string' && playObj.title_fa) return playObj.title_fa;
  return 'اثر بدون عنوان';
}

function getSubmissionLink(item: MyContributionSubmission): string | null {
  const payload = item.payload || {};
  if (payload.submission_kind === 'book_edit' && typeof payload.book_id === 'string' && payload.book_id) {
    return `/book/${payload.book_id}`;
  }
  if (item.edition_id) {
    return `/play/${item.edition_id}`;
  }
  return null;
}

function StatusIndicator({ status }: { status: string }) {
  if (status === 'approved') {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-semibold text-success">
        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" strokeWidth={2} aria-hidden="true" />
        <span>تأییدشده</span>
      </span>
    );
  }
  if (status === 'rejected') {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-semibold text-danger">
        <XCircle className="w-3.5 h-3.5 shrink-0" strokeWidth={2} aria-hidden="true" />
        <span>ردشده</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 text-xs font-semibold text-warning">
      <Clock className="w-3.5 h-3.5 shrink-0" strokeWidth={2} aria-hidden="true" />
      <span>در انتظار بررسی</span>
    </span>
  );
}

interface MyContributionsSectionProps {
  user: { id?: string } | null;
}

export default function MyContributionsSection({ user }: MyContributionsSectionProps) {
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState<'submissions' | 'staged'>('submissions');
  const [ownerEditTarget, setOwnerEditTarget] = useState<Edition | null>(null);
  const [loadingEditId, setLoadingEditId] = useState<string | null>(null);

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['my_contributions', user?.id],
    queryFn: fetchMyContributions,
    enabled: Boolean(user?.id),
    staleTime: 30 * 1000,
  });

  if (!user?.id) return null;

  const submissions = data?.submissions || [];
  const stagedEditions = data?.staged_editions || [];

  const handleOpenOwnerEdit = async (editionId: string) => {
    setLoadingEditId(editionId);
    try {
      const full = await getEditionFull(editionId);
      if (full) {
        setOwnerEditTarget(full);
      } else {
        toast.error('اطلاعات نمایشنامه یافت نشد.');
      }
    } catch {
      toast.error('خطا در بارگذاری اطلاعات نمایشنامه.');
    } finally {
      setLoadingEditId(null);
    }
  };

  return (
    <section className="surface-card rounded-xl p-6 space-y-5" aria-labelledby="my-contributions-heading">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 id="my-contributions-heading" className="text-lg font-bold text-ink">
            مشارکت‌های من
          </h2>
          <p className="text-xs text-ink-muted mt-0.5">
            پیگیری وضعیت درخواست‌ها، پیشنهادهای ویرایش و نمایشنامه‌های اجراشده‌ای که ثبت کرده‌اید.
          </p>
        </div>

        <Link
          to="/submit"
          className="inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 rounded-lg bg-accent-soft text-accent text-xs font-semibold hover:opacity-90 transition-opacity"
        >
          <span>ثبت اثر جدید</span>
        </Link>
      </div>

      {/* Tabs */}
      <div
        role="tablist"
        aria-label="بخش‌های مشارکت‌های من"
        className="grid grid-cols-2 gap-1.5 p-1 bg-subtle rounded-xl border border-border"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'submissions'}
          onClick={() => setActiveTab('submissions')}
          className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer tabular-nums ${
            activeTab === 'submissions'
              ? 'bg-surface text-accent shadow-sm'
              : 'text-ink-muted hover:text-ink'
          }`}
        >
          <FileText className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
          <span>درخواست‌ها و پیشنهادها</span>
          {!isLoading && (
            <span className="text-xs opacity-80">({formatPersianNumber(submissions.length)})</span>
          )}
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'staged'}
          onClick={() => setActiveTab('staged')}
          className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer tabular-nums ${
            activeTab === 'staged'
              ? 'bg-surface text-accent shadow-sm'
              : 'text-ink-muted hover:text-ink'
          }`}
        >
          <Theater className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
          <span>نمایشنامه‌های اجراشدهٔ من</span>
          {!isLoading && (
            <span className="text-xs opacity-80">({formatPersianNumber(stagedEditions.length)})</span>
          )}
        </button>
      </div>

      {/* Content */}
      {isLoading ? (
        <div className="space-y-2.5 animate-pulse" role="status" aria-live="polite">
          <div className="h-16 rounded-xl bg-subtle" />
          <div className="h-16 rounded-xl bg-subtle" />
        </div>
      ) : isError ? (
        <div
          role="alert"
          className="p-4 rounded-xl bg-danger-soft/70 border border-danger/25 flex items-center justify-between gap-3 text-xs text-danger"
        >
          <span>خطا در دریافت فهرست مشارکت‌ها.</span>
          <button
            type="button"
            onClick={() => refetch()}
            className="inline-flex items-center gap-1 font-semibold text-accent hover:underline cursor-pointer shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
            <span>تلاش مجدد</span>
          </button>
        </div>
      ) : activeTab === 'submissions' ? (
        submissions.length === 0 ? (
          <div className="py-8 text-center space-y-2">
            <p className="text-sm text-ink-muted">
              هنوز هیچ درخواست یا پیشنهاد ویرایشی ثبت نکرده‌اید.
            </p>
            <Link
              to="/submit"
              className="inline-block text-xs font-semibold text-accent hover:underline"
            >
              نخستین مشارکت خود را ثبت کنید
            </Link>
          </div>
        ) : (
          <ul className="divide-y divide-border">
            {submissions.map((item) => {
              const link = getSubmissionLink(item);
              const title = getSubmissionTitle(item);
              const fieldLabel =
                typeof item.payload?.field_label === 'string' ? item.payload.field_label : null;

              return (
                <li key={item.id} className="py-3.5 first:pt-1 last:pb-1 space-y-1.5">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm font-bold text-ink">
                          <bdi>{title}</bdi>
                        </span>
                        {link && (
                          <Link
                            to={link}
                            className="inline-flex items-center gap-1 text-xs font-medium text-accent hover:underline"
                          >
                            <span>مشاهده</span>
                            <ExternalLink className="w-3 h-3" strokeWidth={1.75} aria-hidden="true" />
                          </Link>
                        )}
                      </div>
                      <p className="text-xs text-ink-muted tabular-nums">
                        {[
                          getSubmissionTypeLabel(item),
                          fieldLabel ? `فیلد: ${fieldLabel}` : null,
                          item.submitted_at
                            ? new Date(item.submitted_at).toLocaleDateString('fa-IR')
                            : null,
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                      </p>
                    </div>

                    <div className="shrink-0">
                      <StatusIndicator status={item.status} />
                    </div>
                  </div>

                  {item.review_notes && (
                    <div className="p-2.5 rounded-lg bg-subtle border border-border text-xs text-ink">
                      <span className="font-semibold text-ink-muted me-1">یادداشت ویراستار:</span>
                      <span>{item.review_notes}</span>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )
      ) : stagedEditions.length === 0 ? (
        <div className="py-8 text-center space-y-2">
          <p className="text-sm text-ink-muted">
            هنوز نمایشنامهٔ اجراشدهٔ چاپ‌نشده‌ای با حساب خود ثبت نکرده‌اید.
          </p>
          <Link
            to="/submit"
            className="inline-block text-xs font-semibold text-accent hover:underline"
          >
            ثبت نمایشنامهٔ اجراشده
          </Link>
        </div>
      ) : (
        <ul className="divide-y divide-border">
          {stagedEditions.map((ed) => {
            const premiereBits = [
              ed.premiere?.director_fa?.length
                ? `کارگردان: ${joinNamesFromArray(ed.premiere.director_fa)}`
                : null,
              ed.premiere?.city || null,
              ed.premiere?.year_solar ? formatPersianYear(ed.premiere.year_solar) : null,
            ].filter(Boolean);

            return (
              <li key={ed.edition_id} className="py-3.5 first:pt-1 last:pb-1 space-y-2">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <Link
                        to={`/play/${ed.edition_id}`}
                        className="text-sm font-bold text-ink hover:text-accent transition-colors"
                      >
                        <bdi>{ed.title_fa}</bdi>
                      </Link>
                      {ed.is_auto_hidden ? (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-danger">
                          <AlertTriangle className="w-3.5 h-3.5" strokeWidth={2} aria-hidden="true" />
                          <span>مخفی‌شده برای بررسی</span>
                        </span>
                      ) : ed.is_verified ? (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-success">
                          <CheckCircle2 className="w-3.5 h-3.5" strokeWidth={2} aria-hidden="true" />
                          <span>تأییدشده</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-warning">
                          <Clock className="w-3.5 h-3.5" strokeWidth={2} aria-hidden="true" />
                          <span>تأییدنشده</span>
                        </span>
                      )}
                    </div>

                    <p className="text-xs text-ink-muted tabular-nums">
                      {[
                        ed.playwright_fa?.length ? joinNamesFromArray(ed.playwright_fa) : null,
                        ed.production_count > 0
                          ? `${formatPersianNumber(ed.production_count)} اجرا`
                          : null,
                        ed.created_at
                          ? new Date(ed.created_at).toLocaleDateString('fa-IR')
                          : null,
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </p>

                    {premiereBits.length > 0 && (
                      <p className="text-xs text-ink-muted tabular-nums">
                        {premiereBits.join(' · ')}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {ed.can_edit_play && (
                      <button
                        type="button"
                        disabled={loadingEditId === ed.edition_id}
                        onClick={() => handleOpenOwnerEdit(ed.edition_id)}
                        className="inline-flex items-center gap-1 min-h-[34px] px-3 py-1 rounded-lg border border-border-strong bg-surface hover:border-accent hover:text-accent text-xs font-semibold text-ink transition-colors cursor-pointer disabled:opacity-50"
                      >
                        <Pencil className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
                        <span>{loadingEditId === ed.edition_id ? '…' : 'ویرایش'}</span>
                      </button>
                    )}
                    <Link
                      to={`/play/${ed.edition_id}`}
                      className="inline-flex items-center gap-1 min-h-[34px] px-3 py-1 rounded-lg bg-subtle hover:bg-accent-soft text-xs font-semibold text-ink hover:text-accent transition-colors"
                    >
                      <span>صفحهٔ اثر</span>
                      <ExternalLink className="w-3 h-3" strokeWidth={1.75} aria-hidden="true" />
                    </Link>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <Suspense fallback={null}>
        {ownerEditTarget && (
          <OwnerStagedPlayEditModal
            edition={ownerEditTarget}
            onClose={() => setOwnerEditTarget(null)}
            onSaved={() => {
              setOwnerEditTarget(null);
              invalidateCatalogQueries(queryClient);
              invalidateModerationQueries(queryClient);
              refetch();
            }}
          />
        )}
      </Suspense>
    </section>
  );
}
