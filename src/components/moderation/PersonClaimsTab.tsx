import { Check, ExternalLink, RefreshCw, UserCheck, X } from 'lucide-react';
import { sanitizeUrl } from '../../utils/textUtils';
import { isAccountMigrationMissingError } from '../account/accountActions';
import type { PersonProfileClaim } from '../../types';

export interface PersonClaimsTabProps {
  personClaims: PersonProfileClaim[];
  loading: boolean;
  isError: boolean;
  errorObj: unknown;
  onRefetch: () => void;
  reviewingClaimId: string | null;
  claimNotesMap: Record<string, string>;
  onNoteChange: (claimId: string, value: string) => void;
  onReview: (claimId: string, decision: 'approved' | 'rejected', reviewNotes?: string) => void;
}

export default function PersonClaimsTab({
  personClaims,
  loading,
  isError,
  errorObj,
  onRefetch,
  reviewingClaimId,
  claimNotesMap,
  onNoteChange,
  onReview,
}: PersonClaimsTabProps) {
  return (
    <div className="space-y-4">
      {loading ? (
        <div role="status" aria-live="polite" className="text-center py-12 text-ink-muted">
          در حال بارگذاری درخواست‌های اتصال پروفایل…
        </div>
      ) : isError ? (
        isAccountMigrationMissingError(errorObj) ? (
          <div className="p-5 rounded-xl bg-subtle border border-border text-xs text-ink-muted text-center">
            بخش بررسی درخواست‌های اتصال پروفایل پس از اعمال مایگریشن جدید پایگاه داده فعال می‌شود.
          </div>
        ) : (
          <div role="alert" className="p-6 rounded-xl border border-danger/30 bg-danger-soft text-center space-y-3">
            <p className="text-sm text-danger font-medium">خطا در دریافت درخواست‌های اتصال پروفایل.</p>
            <button
              type="button"
              onClick={onRefetch}
              className="inline-flex items-center gap-2 min-h-[38px] px-4 py-1.5 rounded-lg bg-accent text-accent-fg text-xs font-semibold cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>تلاش مجدد</span>
            </button>
          </div>
        )
      ) : personClaims.length === 0 ? (
        <div className="text-center py-12 text-ink-muted border border-dashed border-border-strong rounded-xl">
          درخواست اتصال پروفایلی در صف بررسی نیست.
        </div>
      ) : (
        personClaims.map((claim) => {
          const isBusy = reviewingClaimId === claim.id;
          const safeUrl = claim.verification_url ? sanitizeUrl(claim.verification_url) : 'about:blank';
          const personHref = `/person/${encodeURIComponent(claim.person_name)}`;
          const claimRoleLabel =
            claim.role === 'playwright'
              ? 'نمایشنامه‌نویس'
              : claim.role === 'translator'
                ? 'مترجم'
                : 'کارگردان';
          const noteVal = claimNotesMap[claim.id] || '';
          return (
            <article
              key={claim.id}
              className="border border-border rounded-xl overflow-hidden bg-surface"
            >
              <div className="p-4 bg-subtle flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <UserCheck className="w-4 h-4 text-accent shrink-0" strokeWidth={1.75} aria-hidden="true" />
                    <a
                      href={personHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-base font-bold text-ink hover:text-accent inline-flex items-center gap-1"
                    >
                      <bdi>{claim.person_name}</bdi>
                      <ExternalLink className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
                    </a>
                    <span className="text-xs text-ink-muted">
                      · {claimRoleLabel}
                    </span>
                  </div>
                  <p className="text-xs text-ink-muted tabular-nums">
                    درخواست‌کننده:{' '}
                    <strong className="text-ink">
                      <bdi>{claim.user_display_name || 'بدون نام'}</bdi>
                    </strong>
                    {claim.user_email && (
                      <span className="ms-2" dir="ltr">
                        ({claim.user_email})
                      </span>
                    )}
                  </p>
                </div>

                <span className="text-xs text-ink-muted tabular-nums shrink-0">
                  {new Date(claim.created_at).toLocaleDateString('fa-IR')}
                </span>
              </div>

              <div className="p-4 space-y-3 border-t border-border">
                {claim.verification_note && (
                  <p className="text-sm text-ink leading-relaxed whitespace-pre-line">
                    {claim.verification_note}
                  </p>
                )}

                {safeUrl !== 'about:blank' && (
                  <a
                    href={safeUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-semibold text-accent hover:underline"
                  >
                    <ExternalLink className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                    <bdi dir="ltr">{claim.verification_url}</bdi>
                  </a>
                )}

                <div>
                  <label
                    htmlFor={`claim-review-note-${claim.id}`}
                    className="block text-xs font-medium text-ink-muted mb-1"
                  >
                    یادداشت ویراستار (اختیاری)
                  </label>
                  <input
                    id={`claim-review-note-${claim.id}`}
                    type="text"
                    value={noteVal}
                    onChange={(e) => onNoteChange(claim.id, e.target.value)}
                    placeholder="مثلاً دلیل رد یا توضیح کوتاه برای کاربر…"
                    className="w-full min-h-[38px] px-3 py-1.5 rounded-lg border border-border-strong bg-surface text-xs text-ink focus:outline-none focus:border-accent"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => onReview(claim.id, 'approved', noteVal.trim() || undefined)}
                    className="min-h-[38px] px-4 py-1.5 rounded-lg bg-success text-accent-fg text-xs font-bold hover:opacity-90 disabled:opacity-50 inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Check className="w-4 h-4" strokeWidth={2} aria-hidden="true" />
                    <span>تأیید اتصال</span>
                  </button>
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => onReview(claim.id, 'rejected', noteVal.trim() || undefined)}
                    className="min-h-[38px] px-4 py-1.5 rounded-lg border border-danger/30 bg-surface text-danger text-xs font-bold hover:bg-danger-soft disabled:opacity-50 inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <X className="w-4 h-4" strokeWidth={2} aria-hidden="true" />
                    <span>رد درخواست</span>
                  </button>
                </div>
              </div>
            </article>
          );
        })
      )}
    </div>
  );
}
