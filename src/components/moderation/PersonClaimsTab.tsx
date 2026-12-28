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
  if (loading) {
    return (
      <div role="status" aria-live="polite" className="space-y-3">
        {[1, 2].map((i) => (
          <div key={i} className="h-32 rounded-xl border border-border bg-subtle/60 animate-pulse" />
        ))}
        <span className="sr-only">در حال بارگذاری درخواست‌های اتصال پروفایل…</span>
      </div>
    );
  }

  if (isError) {
    if (isAccountMigrationMissingError(errorObj)) {
      return (
        <div className="p-5 rounded-xl bg-subtle/60 dark:bg-canvas/55 border border-border text-xs text-ink-muted text-center">
          بخش بررسی درخواست‌های اتصال پروفایل پس از اعمال مایگریشن جدید پایگاه داده فعال می‌شود.
        </div>
      );
    }
    return (
      <div role="alert" className="p-6 rounded-xl border border-danger/30 dark:border-danger/45 bg-danger-soft/50 text-center space-y-3">
        <p className="text-sm text-danger font-medium">خطا در دریافت درخواست‌های اتصال پروفایل.</p>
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

  if (personClaims.length === 0) {
    return (
      <div className="text-center py-12 text-sm text-ink-muted border border-dashed border-border-strong rounded-xl">
        درخواست اتصال پروفایلی در صف بررسی نیست.
      </div>
    );
  }

  return (
    <div className="divide-y divide-border border border-border rounded-xl bg-surface overflow-hidden">
      {personClaims.map((claim) => {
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
          <article key={claim.id} className="p-4 sm:p-5 space-y-3">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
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
                  <span aria-hidden="true" className="text-border-strong text-xs">·</span>
                  <span className="text-xs text-ink-muted">{claimRoleLabel}</span>
                </div>
                <p className="text-xs text-ink-muted tabular-nums">
                  درخواست‌کننده:{' '}
                  <strong className="text-ink font-medium">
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
                className="inline-flex items-center gap-1 text-xs font-medium text-accent hover:underline min-w-0 [overflow-wrap:anywhere]"
              >
                <ExternalLink className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                <bdi dir="ltr">{claim.verification_url}</bdi>
              </a>
            )}

            <div className="pt-1 flex flex-col sm:flex-row sm:items-center gap-2.5">
              <input
                id={`claim-review-note-${claim.id}`}
                type="text"
                value={noteVal}
                onChange={(e) => onNoteChange(claim.id, e.target.value)}
                aria-label="یادداشت ویراستار"
                placeholder="یادداشت ویراستار (اختیاری)…"
                className="flex-1 min-h-[44px] sm:min-h-[38px] px-3 py-1.5 rounded-lg border border-border-strong bg-canvas dark:bg-canvas/70 text-xs text-ink placeholder:text-ink-muted focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/25"
              />

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => onReview(claim.id, 'approved', noteVal.trim() || undefined)}
                  className="flex-1 sm:flex-none min-h-[44px] sm:min-h-[38px] px-3.5 py-1.5 rounded-lg bg-success text-accent-fg text-xs font-semibold hover:opacity-90 disabled:opacity-50 inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5" strokeWidth={2.25} aria-hidden="true" />
                  <span>تأیید اتصال</span>
                </button>
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => onReview(claim.id, 'rejected', noteVal.trim() || undefined)}
                  className="flex-1 sm:flex-none min-h-[44px] sm:min-h-[38px] px-3.5 py-1.5 rounded-lg border border-danger/30 dark:border-danger/45 bg-surface dark:bg-elevated text-danger text-xs font-semibold hover:bg-danger-soft disabled:opacity-50 inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" strokeWidth={2.25} aria-hidden="true" />
                  <span>رد درخواست</span>
                </button>
              </div>
            </div>
          </article>
        );
      })}
    </div>
  );
}
