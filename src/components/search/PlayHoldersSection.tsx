import React, { Suspense, lazy, useState } from 'react';
import { Link, useInRouterContext } from 'react-router-dom';
import { Handshake, MapPin, ShieldCheck } from 'lucide-react';
import { useEditionHolders } from '../../hooks/useUserAccount';
import { getLendingStatusLabel } from '../../constants/editionConstants';
import { formatPersianNumber } from '../../utils/bilingual';
import type { Edition, EditionHolder } from '../../types';

const BorrowRequestModal = lazy(() => import('./BorrowRequestModal'));

interface PlayHoldersSectionProps {
  edition: Pick<Edition, 'id' | 'title_fa'>;
  user?: { id?: string; email?: string; email_confirmed_at?: string | null } | null;
}

export default function PlayHoldersSection({
  edition,
  user = null,
}: PlayHoldersSectionProps) {
  const inRouter = useInRouterContext();
  const [selectedHolder, setSelectedHolder] = useState<EditionHolder | null>(null);
  const { data: holders = [] } = useEditionHolders(edition.id, user?.id ?? null, Boolean(edition.id));

  if (holders.length === 0) {
    return null;
  }

  const availableCount = holders.filter((h) => h.lending_status === 'available').length;
  const isEmailConfirmed = Boolean(user?.id && user?.email_confirmed_at);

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
          <span>نسخه‌های در دسترس برای امانت</span>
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

                {holder.lending_note && (
                  <p className="text-xs text-ink-muted leading-relaxed">
                    <bdi>{holder.lending_note}</bdi>
                  </p>
                )}
              </div>

              <div className="shrink-0">
                {holder.is_self ? (
                  inRouter ? (
                    <Link
                      to="/library"
                      className="inline-flex items-center min-h-[36px] px-3 py-1.5 rounded-lg border border-border-strong bg-surface hover:border-accent hover:text-accent text-xs font-semibold text-ink transition-colors"
                    >
                      مدیریت در کتابخانه
                    </Link>
                  ) : null
                ) : !isAvailable ? (
                  <span className="inline-flex items-center min-h-[36px] px-3 py-1.5 rounded-lg bg-subtle text-xs font-medium text-ink-muted">
                    فعلاً امانت داده شده
                  </span>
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
                  <span className="inline-flex items-center min-h-[36px] px-3 py-1.5 rounded-lg bg-warning-soft/70 text-warning text-xs font-medium">
                    نیازمند تأیید ایمیل
                  </span>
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

      <p className="text-[11px] text-ink-muted flex items-center gap-1.5">
        <ShieldCheck className="w-3.5 h-3.5 text-success shrink-0" strokeWidth={1.75} aria-hidden="true" />
        <span>فقط اعضایی که گزینهٔ اشتراک‌گذاری را فعال کرده‌اند اینجا دیده می‌شوند؛ ایمیل و شمارهٔ تماس هرگز نمایش داده نمی‌شود.</span>
      </p>

      <Suspense fallback={null}>
        {selectedHolder && (
          <BorrowRequestModal
            holder={selectedHolder}
            editionTitle={edition.title_fa}
            defaultRequesterEmail={user?.email || ''}
            onClose={() => setSelectedHolder(null)}
          />
        )}
      </Suspense>
    </section>
  );
}
