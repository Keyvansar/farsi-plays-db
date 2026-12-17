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
  return (
    <div className="space-y-4">
      {loading ? (
        <div role="status" aria-live="polite" className="text-center py-12 text-ink-muted">
          در حال بارگذاری اجراهای گزارش‌شده و تأییدنشده...
        </div>
      ) : isError ? (
        <div role="alert" className="p-6 rounded-xl border border-danger/30 bg-danger-soft text-center space-y-3">
          <p className="text-sm text-danger font-medium">خطا در دریافت فهرست اجراهای گزارش‌شده.</p>
          <button
            type="button"
            onClick={onRefetch}
            className="inline-flex items-center gap-2 min-h-[38px] px-4 py-1.5 rounded-lg bg-accent text-accent-fg text-xs font-semibold cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>تلاش مجدد</span>
          </button>
        </div>
      ) : flaggedEditions.length === 0 ? (
        <div className="text-center py-12 text-ink-muted border border-dashed border-border-strong rounded-xl">
          اثر گزارش‌شده یا تأییدنشده‌ای در صف بررسی نیست.
        </div>
      ) : (
        flaggedEditions.map((item) => {
          const isBusy = moderatingEditionId === item.edition_id;
          const isConfirmingDelete = confirmDeleteEditionId === item.edition_id;
          return (
            <article
              key={item.edition_id}
              className="border border-border rounded-xl overflow-hidden bg-surface"
            >
              <div className="p-4 bg-subtle flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    {item.is_auto_hidden ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-danger-soft border border-danger/30 text-danger text-xs font-bold">
                        <EyeOff className="w-3.5 h-3.5" strokeWidth={2} aria-hidden="true" />
                        <span>مخفی‌شده خودکار</span>
                      </span>
                    ) : !item.is_verified ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-warning-soft border border-warning/30 text-warning text-xs font-bold">
                        <AlertTriangle className="w-3.5 h-3.5" strokeWidth={2} aria-hidden="true" />
                        <span>تأییدنشده</span>
                      </span>
                    ) : null}

                    {item.publication_status && (
                      <span className="px-2 py-0.5 rounded-md bg-surface border border-border text-xs font-medium text-ink-muted">
                        {getPublicationStatusLabel(item.publication_status)}
                      </span>
                    )}

                    {item.distinct_flagger_count > 0 && (
                      <span className="px-2 py-0.5 rounded-full bg-surface border border-border text-xs font-semibold text-danger tabular-nums">
                        {formatPersianNumber(item.distinct_flagger_count)} گزارش‌دهنده
                      </span>
                    )}
                  </div>

                  <h2 className="text-base font-bold text-ink">
                    <bdi>{item.title_fa}</bdi>
                  </h2>
                  <p className="text-xs text-ink-muted">
                    نویسنده: <bdi>{joinNamesFromArray(item.playwright_fa) || 'نامشخص'}</bdi>
                  </p>
                  {item.premiere && (
                    <p className="text-xs text-ink-muted inline-flex items-center gap-1.5 flex-wrap tabular-nums">
                      <Theater className="w-3.5 h-3.5 text-accent shrink-0" strokeWidth={1.75} aria-hidden="true" />
                      {[
                        item.premiere.director_fa?.length
                          ? `کارگردان: ${joinNamesFromArray(item.premiere.director_fa)}`
                          : null,
                        item.premiere.venue,
                        item.premiere.city,
                        item.premiere.year_solar ? formatPersianYear(item.premiere.year_solar) : null,
                      ]
                        .filter(Boolean)
                        .join(' • ')}
                    </p>
                  )}
                </div>

                <span className="text-xs text-ink-muted tabular-nums shrink-0">
                  {new Date(item.created_at).toLocaleDateString('fa-IR')}
                </span>
              </div>

              {item.open_flags && item.open_flags.length > 0 && (
                <div className="p-4 border-t border-border space-y-2">
                  <p className="text-xs font-bold text-danger">
                    گزارش‌های باز ({formatPersianNumber(item.open_flags.length)}):
                  </p>
                  <ul className="space-y-1.5">
                    {item.open_flags.map((fl) => (
                      <li
                        key={fl.id}
                        className="p-2.5 rounded-lg bg-danger-soft/60 border border-danger/20 text-xs text-ink flex flex-wrap justify-between gap-2"
                      >
                        <div>
                          <span className="font-bold text-danger">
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

              <div className="p-4 border-t border-border flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => onModerate(item.edition_id, 'verify_restore')}
                  className="min-h-[40px] px-4 py-2 rounded-lg bg-success text-accent-fg text-xs font-bold hover:opacity-90 disabled:opacity-50 inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <ShieldCheck className="w-4 h-4" strokeWidth={2} aria-hidden="true" />
                  <span>تأیید و انتشار</span>
                </button>

                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => onModerate(item.edition_id, 'keep_hidden')}
                  className="min-h-[40px] px-3.5 py-2 rounded-lg bg-subtle border border-border-strong text-ink text-xs font-semibold hover:bg-border/40 disabled:opacity-50 inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <EyeOff className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
                  <span>مخفی نگه داشتن</span>
                </button>

                <a
                  href={`/play/${item.edition_id}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[40px] px-3.5 py-2 rounded-lg bg-surface border border-border-strong text-accent text-xs font-semibold hover:bg-accent-soft inline-flex items-center gap-1.5 transition-colors"
                >
                  <ExternalLink className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
                  <span>مشاهدهٔ صفحهٔ اثر</span>
                </a>

                {isConfirmingDelete ? (
                  <div className="flex items-center gap-1.5 ms-auto">
                    <span className="text-xs text-danger font-semibold">حذف دائمی؟</span>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => onModerate(item.edition_id, 'delete')}
                      className="min-h-[36px] px-3 py-1 rounded-lg bg-danger text-accent-fg text-xs font-bold cursor-pointer"
                    >
                      بله، حذف شود
                    </button>
                    <button
                      type="button"
                      onClick={onCancelDeleteConfirm}
                      className="min-h-[36px] px-2.5 py-1 rounded-lg border border-border text-xs text-ink cursor-pointer"
                    >
                      انصراف
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => onRequestDeleteConfirm(item.edition_id)}
                    className="min-h-[40px] px-3.5 py-2 rounded-lg text-danger border border-danger/30 hover:bg-danger-soft text-xs font-bold disabled:opacity-50 inline-flex items-center gap-1.5 ms-auto cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
                    <span>حذف</span>
                  </button>
                )}
              </div>
            </article>
          );
        })
      )}
    </div>
  );
}
