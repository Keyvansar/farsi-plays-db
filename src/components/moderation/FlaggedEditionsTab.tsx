import {
  AlertTriangle,
  ExternalLink,
  EyeOff,
  RefreshCw,
  ShieldCheck,
  Theater,
  Trash2,
} from 'lucide-react';
import { joinNamesFromArray } from '../../utils/textUtils';
import { formatPersianNumber, formatPersianYear } from '../../utils/bilingual';
import { getFlagTypeLabel, getPublicationStatusLabel } from '../../constants/editionConstants';
import type { FlaggedEditionItem } from '../../types';

export interface FlaggedEditionsTabProps {
  flaggedEditions: FlaggedEditionItem[];
  loading: boolean;
  isError: boolean;
  onRefetch: () => void;
  moderatingEditionId: string | null;
  confirmDeleteEditionId: string | null;
  onRequestDeleteConfirm: (editionId: string) => void;
  onCancelDeleteConfirm: () => void;
  onModerate: (editionId: string, action: 'verify_restore' | 'keep_hidden' | 'delete') => void;
}

export default function FlaggedEditionsTab({
  flaggedEditions,
  loading,
  isError,
  onRefetch,
  moderatingEditionId,
  confirmDeleteEditionId,
  onRequestDeleteConfirm,
  onCancelDeleteConfirm,
  onModerate,
}: FlaggedEditionsTabProps) {
  if (loading) {
    return (
      <div role="status" aria-live="polite" className="space-y-3">
        {[1, 2].map((i) => (
          <div key={i} className="h-28 rounded-xl border border-border bg-subtle/60 animate-pulse" />
        ))}
        <span className="sr-only">در حال بارگذاری اجراهای گزارش‌شده و تأییدنشده…</span>
      </div>
    );
  }

  if (isError) {
    return (
      <div role="alert" className="p-6 rounded-xl border border-danger/30 dark:border-danger/45 bg-danger-soft/50 text-center space-y-3">
        <p className="text-sm text-danger font-medium">خطا در دریافت فهرست اجراهای گزارش‌شده.</p>
        <button
          type="button"
          onClick={onRefetch}
          className="inline-flex items-center gap-2 min-h-[44px] sm:min-h-[38px] px-4 py-1.5 rounded-lg bg-accent text-accent-fg text-xs font-semibold cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
          <span>تلاش مجدد</span>
        </button>
      </div>
    );
  }

  if (flaggedEditions.length === 0) {
    return (
      <div className="text-center py-12 text-sm text-ink-muted border border-dashed border-border-strong rounded-xl">
        اثر گزارش‌شده یا تأییدنشده‌ای در صف بررسی نیست.
      </div>
    );
  }

  return (
    <div className="divide-y divide-border border border-border rounded-xl bg-surface overflow-hidden">
      {flaggedEditions.map((item) => {
        const isBusy = moderatingEditionId === item.edition_id;
        const isConfirmingDelete = confirmDeleteEditionId === item.edition_id;

        return (
          <article key={item.edition_id} className="p-4 sm:p-5 space-y-3">
            {/* Unboxed editorial metadata kicker */}
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs tabular-nums">
                  {item.is_auto_hidden ? (
                    <span className="inline-flex items-center gap-1 text-danger font-semibold">
                      <EyeOff className="w-3.5 h-3.5 shrink-0" strokeWidth={2} aria-hidden="true" />
                      <span>مخفی‌شده خودکار</span>
                    </span>
                  ) : !item.is_verified ? (
                    <span className="inline-flex items-center gap-1 text-warning font-semibold">
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0" strokeWidth={2} aria-hidden="true" />
                      <span>تأییدنشده</span>
                    </span>
                  ) : null}

                  {item.publication_status && (
                    <>
                      {(item.is_auto_hidden || !item.is_verified) && (
                        <span aria-hidden="true" className="text-border-strong">·</span>
                      )}
                      <span className="text-ink-muted font-medium">
                        {getPublicationStatusLabel(item.publication_status)}
                      </span>
                    </>
                  )}

                  {item.distinct_flagger_count > 0 && (
                    <>
                      <span aria-hidden="true" className="text-border-strong">·</span>
                      <span className="text-danger font-semibold">
                        {formatPersianNumber(item.distinct_flagger_count)} گزارش‌دهنده
                      </span>
                    </>
                  )}
                </div>

                <h3 className="text-base font-bold text-ink leading-snug">
                  <bdi>{item.title_fa}</bdi>
                </h3>
                <p className="text-xs text-ink-muted">
                  نویسنده: <bdi className="text-ink font-medium">{joinNamesFromArray(item.playwright_fa) || 'نامشخص'}</bdi>
                </p>
                {item.premiere && (
                  <p className="text-xs text-ink-muted inline-flex items-center gap-1.5 flex-wrap tabular-nums">
                    <Theater className="w-3.5 h-3.5 text-accent shrink-0" strokeWidth={1.75} aria-hidden="true" />
                    <span>
                      {[
                        item.premiere.director_fa?.length
                          ? `کارگردان: ${joinNamesFromArray(item.premiere.director_fa)}`
                          : null,
                        item.premiere.venue,
                        item.premiere.city,
                        item.premiere.year_solar ? formatPersianYear(item.premiere.year_solar) : null,
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </span>
                  </p>
                )}
              </div>

              <span className="text-xs text-ink-muted tabular-nums shrink-0">
                {new Date(item.created_at).toLocaleDateString('fa-IR')}
              </span>
            </div>

            {item.open_flags && item.open_flags.length > 0 && (
              <div className="pt-2.5 border-t border-border/70 space-y-1.5">
                <p className="text-xs font-semibold text-danger tabular-nums">
                  گزارش‌های باز ({formatPersianNumber(item.open_flags.length)})
                </p>
                <ul className="divide-y divide-border/60 text-xs">
                  {item.open_flags.map((fl) => (
                    <li
                      key={fl.id}
                      className="py-2 flex flex-wrap justify-between gap-2 text-ink"
                    >
                      <div>
                        <span className="font-semibold text-danger">
                          {getFlagTypeLabel(fl.flag_type)}:
                        </span>{' '}
                        <span>{fl.description || 'بدون توضیح'}</span>
                      </div>
                      <span className="text-ink-muted tabular-nums shrink-0">
                        {new Date(fl.created_at).toLocaleDateString('fa-IR')}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div className="pt-2 flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={isBusy}
                onClick={() => onModerate(item.edition_id, 'verify_restore')}
                className="min-h-[44px] sm:min-h-[38px] px-3.5 py-1.5 rounded-lg bg-success text-accent-fg text-xs font-semibold hover:opacity-90 disabled:opacity-50 inline-flex items-center gap-1.5 cursor-pointer"
              >
                <ShieldCheck className="w-3.5 h-3.5" strokeWidth={2} aria-hidden="true" />
                <span>تأیید و انتشار</span>
              </button>

              <button
                type="button"
                disabled={isBusy}
                onClick={() => onModerate(item.edition_id, 'keep_hidden')}
                className="min-h-[44px] sm:min-h-[38px] px-3.5 py-1.5 rounded-lg bg-surface dark:bg-elevated border border-border-strong text-ink text-xs font-medium hover:bg-subtle disabled:opacity-50 inline-flex items-center gap-1.5 cursor-pointer"
              >
                <EyeOff className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
                <span>مخفی نگه‌داشتن</span>
              </button>

              <a
                href={`/play/${item.edition_id}`}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[44px] sm:min-h-[38px] px-3 py-1.5 rounded-lg text-accent text-xs font-medium hover:underline inline-flex items-center gap-1"
              >
                <ExternalLink className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
                <span>صفحهٔ اثر</span>
              </a>

              {isConfirmingDelete ? (
                <div className="flex flex-wrap items-center gap-2 ms-auto">
                  <span className="text-xs text-danger font-semibold">حذف دائمی؟</span>
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => onModerate(item.edition_id, 'delete')}
                    className="min-h-[44px] sm:min-h-[34px] px-3 py-1 rounded-lg bg-danger text-accent-fg text-xs font-semibold cursor-pointer"
                  >
                    بله، حذف شود
                  </button>
                  <button
                    type="button"
                    onClick={onCancelDeleteConfirm}
                    className="min-h-[44px] sm:min-h-[34px] px-3 py-1 rounded-lg border border-border-strong bg-surface dark:bg-elevated text-xs text-ink-muted hover:text-ink cursor-pointer"
                  >
                    انصراف
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => onRequestDeleteConfirm(item.edition_id)}
                  className="min-h-[44px] sm:min-h-[38px] px-3 py-1.5 rounded-lg bg-surface dark:bg-elevated text-danger border border-danger/30 dark:border-danger/45 hover:bg-danger-soft text-xs font-semibold disabled:opacity-50 inline-flex items-center gap-1.5 ms-auto cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
                  <span>حذف</span>
                </button>
              )}
            </div>
          </article>
        );
      })}
    </div>
  );
}
