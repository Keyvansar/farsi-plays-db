import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { BookOpenCheck, CheckCircle2, Clock, Inbox, Send } from 'lucide-react';
import { formatPersianNumber } from '../../utils/bilingual';
import type { PersonContactRequest } from '../../types';

type RequestStatusFilter = 'all' | 'responded' | 'pending' | 'declined';

function RequestStatusText({ status }: { status: PersonContactRequest['status'] }) {
  if (status === 'responded') {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-semibold text-success whitespace-nowrap">
        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" strokeWidth={2} aria-hidden="true" />
        <span>پاسخ‌داده‌شده</span>
      </span>
    );
  }
  if (status === 'declined') {
    return (
      <span className="text-xs font-semibold text-ink-muted whitespace-nowrap">ردشده</span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 text-xs font-semibold text-warning whitespace-nowrap">
      <Clock className="w-3.5 h-3.5 shrink-0" strokeWidth={2} aria-hidden="true" />
      <span>در انتظار پاسخ</span>
    </span>
  );
}

export interface BorrowedOutgoingRequestsPanelProps {
  outgoingBorrowRequests: PersonContactRequest[];
  loggedRequestIds: Set<string>;
  onPromoteRequest: (req: PersonContactRequest) => void;
}

export default function BorrowedOutgoingRequestsPanel({
  outgoingBorrowRequests,
  loggedRequestIds,
  onPromoteRequest,
}: BorrowedOutgoingRequestsPanelProps) {
  const [requestFilter, setRequestFilter] = useState<RequestStatusFilter>('all');

  const visibleOutgoingRequests = useMemo(() => {
    if (requestFilter === 'all') return outgoingBorrowRequests;
    return outgoingBorrowRequests.filter((r) => r.status === requestFilter);
  }, [outgoingBorrowRequests, requestFilter]);

  return (
    <section
      className="surface-card rounded-xl p-4 sm:p-5 space-y-4"
      aria-labelledby="outgoing-borrow-requests-heading"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-border">
        <div>
          <h2
            id="outgoing-borrow-requests-heading"
            className="text-base font-bold text-ink flex items-center gap-2"
          >
            <Send className="w-4 h-4 text-accent shrink-0" strokeWidth={1.75} aria-hidden="true" />
            <span>درخواست‌های امانت ارسالی شما</span>
            <span className="text-xs font-semibold text-ink-muted tabular-nums">
              ({formatPersianNumber(outgoingBorrowRequests.length)})
            </span>
          </h2>
          <p className="text-xs text-ink-muted mt-0.5">
            نسخه‌هایی که از سایر اعضای پایگاه درخواست کرده‌اید؛ پس از هماهنگی و تحویل، با یک کلیک به فهرست بالا بیفزایید.
          </p>
        </div>

        <Link
          to="/account?tab=contacts"
          className="inline-flex items-center gap-1.5 min-h-[44px] sm:min-h-[38px] px-3 py-1.5 rounded-lg border border-border-strong bg-surface dark:bg-elevated hover:border-accent hover:text-accent text-xs font-semibold text-ink transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto"
        >
          <Inbox className="w-3.5 h-3.5 text-accent shrink-0" strokeWidth={1.75} aria-hidden="true" />
          <span>صندوق درخواست‌ها</span>
        </Link>
      </div>

      {outgoingBorrowRequests.length > 1 && (
        <div
          role="group"
          aria-label="فیلتر وضعیت درخواست‌های ارسالی"
          className="flex items-center gap-1 p-1 rounded-xl bg-subtle dark:bg-canvas/75 border border-border overflow-x-auto w-fit max-w-full"
        >
          {(
            [
              { id: 'all', label: 'همه' },
              { id: 'responded', label: 'پاسخ‌داده‌شده' },
              { id: 'pending', label: 'در انتظار پاسخ' },
              { id: 'declined', label: 'ردشده' },
            ] as const
          ).map((opt) => {
            const active = requestFilter === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                aria-pressed={active}
                onClick={() => setRequestFilter(opt.id)}
                className={`min-h-[44px] sm:min-h-[34px] px-3 py-1 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  active
                    ? 'bg-surface dark:bg-elevated text-ink shadow-xs'
                    : 'text-ink-muted hover:text-ink'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      )}

      {outgoingBorrowRequests.length === 0 ? (
        <div className="py-8 text-center space-y-2.5">
          <p className="text-sm font-medium text-ink">
            هنوز درخواست امانتی برای اعضای پایگاه ارسال نکرده‌اید
          </p>
          <p className="text-xs text-ink-muted max-w-md mx-auto leading-relaxed">
            در صفحهٔ نمایشنامه‌هایی که اعضای پایگاه آن‌ها را «موجود برای امانت» ثبت کرده‌اند، می‌توانید بدون انتشار عمومی اطلاعات تماس، درخواست امانت بفرستید.
          </p>
          <Link
            to="/works"
            className="inline-flex items-center gap-1.5 min-h-[44px] sm:min-h-[38px] px-4 py-1.5 rounded-xl border border-border-strong bg-surface dark:bg-elevated hover:border-accent hover:text-accent text-xs font-semibold text-ink transition-colors"
          >
            <span>جست‌وجو در کاتالوگ نمایشنامه‌ها</span>
          </Link>
        </div>
      ) : visibleOutgoingRequests.length === 0 ? (
        <p className="py-6 text-center text-xs text-ink-muted">
          درخواستی با این وضعیت وجود ندارد.
        </p>
      ) : (
        <ul className="divide-y divide-border">
          {visibleOutgoingRequests.map((req) => {
            const alreadyLogged = loggedRequestIds.has(req.id);
            return (
              <li key={req.id} className="py-3.5 first:pt-1 last:pb-1 space-y-2">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-sm">
                      {req.edition_id ? (
                        <Link
                          to={`/play/${req.edition_id}`}
                          className="font-bold text-ink hover:text-accent transition-colors"
                        >
                          <bdi>{req.edition_title || req.person_name}</bdi>
                        </Link>
                      ) : (
                        <span className="font-bold text-ink">
                          <bdi>{req.edition_title || req.person_name}</bdi>
                        </span>
                      )}
                      <span className="text-xs text-ink-muted">
                        · دارنده: <bdi>{req.person_name}</bdi>
                      </span>
                      <span className="text-xs text-ink-muted tabular-nums">
                        · {new Date(req.created_at).toLocaleDateString('fa-IR')}
                      </span>
                    </div>
                    <p className="text-xs text-ink-muted line-clamp-2 leading-relaxed" title={req.message}>
                      {req.message}
                    </p>
                  </div>
                  <RequestStatusText status={req.status} />
                </div>

                {req.status === 'responded' && (req.response_message || req.shared_contact) && (
                  <div className="p-3 rounded-lg bg-subtle/60 dark:bg-canvas/55 border border-border text-xs space-y-1">
                    {req.response_message && (
                      <p className="text-ink leading-relaxed">
                        <span className="font-semibold text-ink-muted me-1">پاسخ دارنده:</span>
                        {req.response_message}
                      </p>
                    )}
                    {req.shared_contact && (
                      <p className="text-ink font-medium">
                        <span className="font-semibold text-accent me-1">راه ارتباطی دارنده:</span>
                        <bdi dir="auto" className="select-all">
                          {req.shared_contact}
                        </bdi>
                      </p>
                    )}
                  </div>
                )}

                {req.status === 'responded' && (
                  <div className="pt-0.5">
                    {alreadyLogged ? (
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-success">
                        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" strokeWidth={2} aria-hidden="true" />
                        <span>در فهرست نسخه‌های امانت‌گرفته‌شده ثبت شده است</span>
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onPromoteRequest(req)}
                        className="min-h-[44px] sm:min-h-[34px] px-3 py-1.5 rounded-lg border border-border-strong bg-surface dark:bg-elevated hover:border-accent hover:text-accent text-xs font-semibold text-ink inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                      >
                        <BookOpenCheck className="w-3.5 h-3.5 text-accent shrink-0" strokeWidth={1.75} aria-hidden="true" />
                        <span>ثبت به‌عنوان تحویل‌گرفته‌شده</span>
                      </button>
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
