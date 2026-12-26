import React, { Suspense, lazy, useState } from 'react';
import { Link, useInRouterContext } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { Clock, Handshake, Lock, MapPin, ShieldCheck } from 'lucide-react';
import { useEditionHolders, useMyContactRequests } from '../../hooks/useUserAccount';
import { getLendingStatusLabel } from '../../constants/editionConstants';
import { formatPersianNumber } from '../../utils/bilingual';
import type { AccountOverviewResponse, Edition, EditionHolder } from '../../types';

const BorrowRequestModal = lazy(() => import('./BorrowRequestModal'));

interface PlayHoldersSectionProps {
  edition: Pick<Edition, 'id' | 'title_fa'>;
  user?: { id?: string; email?: string; email_confirmed_at?: string | null } | null;
  onManageLibrary?: () => void;
}

export default function PlayHoldersSection({
  edition,
  user = null,
  onManageLibrary,
}: PlayHoldersSectionProps) {
  const inRouter = useInRouterContext();
  const queryClient = useQueryClient();
  const [selectedHolder, setSelectedHolder] = useState<EditionHolder | null>(null);
  const { data: holdersData } = useEditionHolders(
    edition.id,
    user?.id ?? null,
    Boolean(edition.id)
  );

  const holders = holdersData?.holders ?? [];
  const availableCount = holdersData?.available_count ?? 0;
  const lentCount = holdersData?.lent_count ?? 0;
  const totalCount = availableCount + lentCount;
  const isGuestView = Boolean(holdersData?.requires_auth || !user?.id);

  const { data: contactRequests } = useMyContactRequests(
    user?.id ?? null,
    Boolean(user?.id && holders.some((h) => !h.is_self && h.lending_status === 'available'))
  );

  if (totalCount === 0 && holders.length === 0) {
    return null;
  }

  // Signed-out visitors see aggregate availability counts + sign-in CTA only (zero member PII)
  if (isGuestView) {
    return (
      <section
        className="pt-4 border-t border-border space-y-3"
        aria-labelledby="play-holders-heading"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3
            id="play-holders-heading"
            className="text-sm font-bold text-ink flex items-center gap-2"
          >
            <Handshake className="w-4 h-4 text-accent shrink-0" strokeWidth={1.75} aria-hidden="true" />
            <span>
              {availableCount > 0 ? 'نسخه‌های در دسترس برای امانت' : 'نسخه‌های ثبت‌شده برای امانت'}
            </span>
          </h3>
        </div>

        <div className="rounded-xl border border-border bg-subtle/40 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1 min-w-0">
            <p className="text-sm font-semibold text-ink tabular-nums">
              {formatPersianNumber(totalCount)} نسخه از این نمایشنامه برای امانت ثبت شده
              {availableCount > 0
                ? ` (${formatPersianNumber(availableCount)} نسخه موجود)`
                : ' (همگی فعلاً در دست امانت)'}
            </p>
            <p className="text-xs text-ink-muted leading-relaxed flex items-center gap-1.5">
              <Lock className="w-3.5 h-3.5 shrink-0 text-ink-muted" strokeWidth={1.75} aria-hidden="true" />
              <span>
                برای حفظ حریم خصوصی اعضا، نام نمایشی، شهر و شرایط امانت دارندگان فقط به کاربران واردشده نمایش داده می‌شود.
              </span>
            </p>
          </div>

          {inRouter && (
            <Link
              to="/login"
              className="inline-flex items-center justify-center gap-1.5 min-h-[40px] sm:min-h-[38px] px-4 py-2 rounded-lg bg-accent text-accent-fg hover:bg-accent-hover text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
            >
              <span>ورود برای مشاهدهٔ دارندگان</span>
            </Link>
          )}
        </div>
      </section>
    );
  }

  const isEmailConfirmed = Boolean(user?.id && user?.email_confirmed_at);
  const hasPendingBorrowForEdition = Boolean(
    contactRequests?.outgoing?.some(
      (req) =>
        req.subject_type === 'borrow_copy' &&
        req.edition_id === edition.id &&
        req.status === 'pending'
    )
  );
  const cachedOverview = user?.id
    ? queryClient.getQueryData<AccountOverviewResponse | null>(['account_overview', user.id])
    : null;
  const defaultRequesterName = cachedOverview?.profile?.display_name?.trim() || '';

  return (
    <section
      className="pt-4 border-t border-border space-y-3"
      aria-labelledby="play-holders-heading"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3
          id="play-holders-heading"
          className="text-sm font-bold text-ink flex items-center gap-2"
        >
          <Handshake className="w-4 h-4 text-accent shrink-0" strokeWidth={1.75} aria-hidden="true" />
          <span>
            {availableCount > 0 ? 'نسخه‌های در دسترس برای امانت' : 'نسخه‌های ثبت‌شده برای امانت'}
          </span>
          <span className="text-xs font-medium text-ink-muted tabular-nums">
            · {formatPersianNumber(holders.length)} دارنده
            {availableCount > 0 ? ` (${formatPersianNumber(availableCount)} موجود)` : ''}
          </span>
        </h3>
      </div>

      <ul className="divide-y divide-border rounded-xl border border-border bg-subtle/40 px-4">
        {holders.map((holder) => {
          const isAvailable = holder.lending_status === 'available';
          return (
            <li
              key={holder.holder_ref_id}
              className="py-3 flex flex-wrap items-start justify-between gap-3"
            >
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-sm">
                  <span className="font-semibold text-ink">
                    <bdi>{holder.display_name}</bdi>
                  </span>
                  {holder.city && (
                    <span className="inline-flex items-center gap-1 text-xs text-ink-muted">
                      <MapPin className="w-3 h-3 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                      <bdi>{holder.city}</bdi>
                    </span>
                  )}
                  <span
                    className={`text-xs font-semibold ${
                      isAvailable ? 'text-success' : 'text-warning'
                    }`}
                  >
                    · {getLendingStatusLabel(holder.lending_status)}
                  </span>
                  {holder.is_self && (
                    <span className="text-xs text-accent font-medium">· نسخهٔ شما</span>
                  )}
                </div>

                {isAvailable && holder.lending_terms && (
                  <p className="text-xs text-ink-muted leading-relaxed">
                    <bdi>{holder.lending_terms}</bdi>
                  </p>
                )}
              </div>

              <div className="shrink-0">
                {holder.is_self ? (
                  onManageLibrary ? (
                    <button
                      type="button"
                      onClick={onManageLibrary}
                      className="inline-flex items-center min-h-[36px] px-3 py-1.5 rounded-lg border border-border-strong bg-surface hover:border-accent hover:text-accent text-xs font-semibold text-ink transition-colors cursor-pointer"
                    >
                      مدیریت وضعیت امانت
                    </button>
                  ) : inRouter ? (
                    <Link
                      to="/library"
                      className="inline-flex items-center min-h-[36px] px-3 py-1.5 rounded-lg border border-border-strong bg-surface hover:border-accent hover:text-accent text-xs font-semibold text-ink transition-colors"
                    >
                      مدیریت در کتابخانه
                    </Link>
                  ) : null
                ) : !isAvailable ? (
                  <span className="inline-flex items-center min-h-[36px] px-3 py-1.5 text-xs font-medium text-ink-muted">
                    فعلاً در دست امانت
                  </span>
                ) : hasPendingBorrowForEdition ? (
                  inRouter ? (
                    <Link
                      to="/account?tab=contacts"
                      className="inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 rounded-lg border border-warning/30 bg-warning-soft/60 text-warning text-xs font-semibold hover:opacity-90 transition-opacity"
                    >
                      <Clock className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                      <span>درخواست ارسال شده</span>
                    </Link>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 rounded-lg border border-warning/30 bg-warning-soft/60 text-warning text-xs font-semibold">
                      <Clock className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                      <span>درخواست ارسال شده</span>
                    </span>
                  )
                ) : isEmailConfirmed ? (
                  <button
                    type="button"
                    onClick={() => setSelectedHolder(holder)}
                    className="inline-flex items-center gap-1.5 min-h-[36px] px-3.5 py-1.5 rounded-lg bg-accent text-accent-fg hover:bg-accent-hover text-xs font-semibold transition-colors cursor-pointer"
                  >
                    <Handshake className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                    <span>درخواست امانت</span>
                  </button>
                ) : user?.id ? (
                  inRouter ? (
                    <Link
                      to="/account?tab=settings"
                      className="inline-flex items-center min-h-[36px] px-3 py-1.5 rounded-lg bg-warning-soft/70 text-warning text-xs font-medium hover:underline"
                    >
                      تأیید ایمیل برای درخواست امانت
                    </Link>
                  ) : (
                    <span className="inline-flex items-center min-h-[36px] px-3 py-1.5 rounded-lg bg-warning-soft/70 text-warning text-xs font-medium">
                      نیازمند تأیید ایمیل
                    </span>
                  )
                ) : inRouter ? (
                  <Link
                    to="/login"
                    className="inline-flex items-center min-h-[36px] px-3.5 py-1.5 rounded-lg border border-accent/35 bg-accent-soft/50 hover:bg-accent-soft text-accent text-xs font-semibold transition-colors"
                  >
                    ورود برای درخواست امانت
                  </Link>
                ) : null}
              </div>
            </li>
          );
        })}
      </ul>

      <p className="text-xs text-ink-muted flex items-center gap-1.5">
        <ShieldCheck className="w-3.5 h-3.5 text-success shrink-0" strokeWidth={1.75} aria-hidden="true" />
        <span>فقط اعضایی که گزینهٔ اشتراک‌گذاری را فعال کرده‌اند اینجا دیده می‌شوند؛ ایمیل و شمارهٔ تماس هرگز نمایش داده نمی‌شود.</span>
      </p>

      <Suspense fallback={null}>
        {selectedHolder && (
          <BorrowRequestModal
            holder={selectedHolder}
            editionTitle={edition.title_fa}
            defaultRequesterName={defaultRequesterName}
            defaultRequesterEmail={user?.email || ''}
            onClose={() => setSelectedHolder(null)}
          />
        )}
      </Suspense>
    </section>
  );
}
