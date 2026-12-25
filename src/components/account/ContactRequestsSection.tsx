import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import {
  CheckCircle2,
  Clock,
  Handshake,
  Inbox,
  Mail,
  RotateCcw,
  Send,
  XCircle,
} from 'lucide-react';
import { toast } from 'sonner';
import { useMyContactRequests } from '../../hooks/useUserAccount';
import {
  isAccountMigrationMissingError,
  respondPersonContactRequest,
  updateEditionLendingStatus,
} from './accountActions';
import {
  getContactSubjectLabel,
  getPersonProfilePath,
  getPersonRoleLabel,
} from '../../constants/editionConstants';
import { formatPersianNumber } from '../../utils/bilingual';
import { invalidateAccountQueries } from '../../utils/cacheInvalidation';
import { extractErrorMessage } from '../../utils/formErrorUtils';
import { formatSafePersianLocaleDate } from '../../utils/jalaliDate';
import type { MyLibraryResponse, PersonContactRequest, PersonProfileClaim } from '../../types';

interface ContactRequestsSectionProps {
  userId: string;
  approvedClaims?: PersonProfileClaim[];
}

function ContactStatusLabel({ status }: { status: PersonContactRequest['status'] }) {
  if (status === 'responded') {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-semibold text-success">
        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" strokeWidth={2} aria-hidden="true" />
        <span>پاسخ‌داده‌شده</span>
      </span>
    );
  }
  if (status === 'declined') {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-semibold text-ink-muted">
        <XCircle className="w-3.5 h-3.5 shrink-0" strokeWidth={2} aria-hidden="true" />
        <span>ردشده</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 text-xs font-semibold text-warning">
      <Clock className="w-3.5 h-3.5 shrink-0" strokeWidth={2} aria-hidden="true" />
      <span>در انتظار پاسخ</span>
    </span>
  );
}

export default function ContactRequestsSection({
  userId,
  approvedClaims = [],
}: ContactRequestsSectionProps) {
  const queryClient = useQueryClient();
  const hasVerifiedProfile = approvedClaims.length > 0;
  const [selectedSubTab, setSelectedSubTab] = useState<'incoming' | 'outgoing' | null>(null);
  const [replyingId, setReplyingId] = useState<string | null>(null);
  const [responseMessage, setResponseMessage] = useState('');
  const [sharedContact, setSharedContact] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [markingLentId, setMarkingLentId] = useState<string | null>(null);
  const [markedLentEditionIds, setMarkedLentEditionIds] = useState<Set<string>>(() => new Set());

  const { data, isLoading, isError, error, refetch } = useMyContactRequests(userId, true);

  const incoming = data?.incoming || [];
  const outgoing = data?.outgoing || [];
  const subTab: 'incoming' | 'outgoing' =
    selectedSubTab ?? (hasVerifiedProfile || incoming.length > 0 ? 'incoming' : 'outgoing');
  const setSubTab = (tab: 'incoming' | 'outgoing') => setSelectedSubTab(tab);
  const pendingIncomingCount = incoming.filter((r) => r.status === 'pending').length;

  const handleOpenReply = (req: PersonContactRequest) => {
    setReplyingId(req.id);
    setResponseMessage(req.response_message || '');
    setSharedContact(req.shared_contact || '');
  };

  const handleRespond = async (
    requestId: string,
    status: 'responded' | 'declined'
  ) => {
    if (status === 'responded' && !responseMessage.trim() && !sharedContact.trim()) {
      toast.error('لطفاً پیام پاسخ یا اطلاعات تماس را وارد کنید.');
      return;
    }

    setBusyId(requestId);
    try {
      await respondPersonContactRequest({
        requestId,
        status,
        responseMessage: status === 'responded' ? responseMessage.trim() : responseMessage.trim() || undefined,
        sharedContact: status === 'responded' ? sharedContact.trim() || undefined : undefined,
      });
      invalidateAccountQueries(queryClient);
      toast.success(status === 'responded' ? 'پاسخ شما ارسال شد.' : 'درخواست رد شد.');
      setReplyingId(null);
      setResponseMessage('');
      setSharedContact('');
    } catch (err) {
      toast.error(extractErrorMessage(err, 'خطا در ثبت پاسخ'));
    } finally {
      setBusyId(null);
    }
  };

  const cachedLibrary = queryClient.getQueryData<MyLibraryResponse>(['my_library', userId]);
  const isEditionMarkedLent = (editionId: number | string | null | undefined) => {
    if (!editionId) return false;
    const key = String(editionId);
    if (markedLentEditionIds.has(key)) return true;
    const entry = cachedLibrary?.entries?.find((e) => String(e.edition_id) === key);
    return entry?.lending_status === 'lent';
  };

  const handleMarkAsLent = async (req: PersonContactRequest) => {
    if (!req.edition_id || markingLentId) return;
    setMarkingLentId(req.id);
    try {
      await updateEditionLendingStatus({
        editionId: req.edition_id,
        lendingStatus: 'lent',
      });
      setMarkedLentEditionIds((prev) => {
        const next = new Set(prev);
        next.add(String(req.edition_id));
        return next;
      });
      invalidateAccountQueries(queryClient);
      toast.success('وضعیت نسخه به «امانت‌داده‌شده» تغییر کرد.');
    } catch (err) {
      toast.error(extractErrorMessage(err, 'خطا در تغییر وضعیت امانت نسخه'));
    } finally {
      setMarkingLentId(null);
    }
  };

  const handleTabKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault();
      setSubTab(subTab === 'incoming' ? 'outgoing' : 'incoming');
    }
  };

  return (
    <section className="surface-card rounded-xl p-6 space-y-5" aria-labelledby="contact-requests-heading">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id="contact-requests-heading" className="text-lg font-bold text-ink">
            درخواست‌های تماس و امانت
          </h2>
          <p className="text-xs text-ink-muted mt-0.5 leading-relaxed">
            مدیریت درخواست‌های ارتباط با نویسندگان و مترجمان و درخواست‌های امانت نسخه، بدون انتشار عمومی اطلاعات تماس.
          </p>
        </div>

        {!hasVerifiedProfile && (
          <Link
            to="/account?tab=profile"
            className="inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 rounded-lg bg-accent-soft text-accent text-xs font-semibold hover:opacity-90 transition-opacity whitespace-nowrap shrink-0"
          >
            <span>اتصال به صفحهٔ نویسنده / مترجم</span>
          </Link>
        )}
      </div>

      {/* Sub-tabs */}
      <div
        role="tablist"
        tabIndex={-1}
        aria-label="بخش‌های درخواست تماس"
        onKeyDown={handleTabKeyDown}
        className="grid grid-cols-2 gap-1.5 p-1 bg-subtle rounded-xl border border-border"
      >
        <button
          type="button"
          role="tab"
          aria-selected={subTab === 'incoming'}
          onClick={() => setSubTab('incoming')}
          className={`min-h-[38px] min-w-0 px-2.5 sm:px-3 py-1.5 rounded-lg text-xs sm:text-sm font-semibold inline-flex flex-wrap items-center justify-center gap-x-1.5 gap-y-0.5 text-center leading-snug transition-colors cursor-pointer tabular-nums ${
            subTab === 'incoming'
              ? 'bg-surface text-accent shadow-sm'
              : 'text-ink-muted hover:text-ink'
          }`}
        >
          <Inbox className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
          <span>درخواست‌های دریافتی</span>
          {!isLoading && (
            <span className="text-xs opacity-80">
              ({formatPersianNumber(incoming.length)}
              {pendingIncomingCount > 0 ? ` · ${formatPersianNumber(pendingIncomingCount)} جدید` : ''})
            </span>
          )}
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={subTab === 'outgoing'}
          onClick={() => setSubTab('outgoing')}
          className={`min-h-[38px] min-w-0 px-2.5 sm:px-3 py-1.5 rounded-lg text-xs sm:text-sm font-semibold inline-flex flex-wrap items-center justify-center gap-x-1.5 gap-y-0.5 text-center leading-snug transition-colors cursor-pointer tabular-nums ${
            subTab === 'outgoing'
              ? 'bg-surface text-accent shadow-sm'
              : 'text-ink-muted hover:text-ink'
          }`}
        >
          <Send className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
          <span>درخواست‌های ارسالی من</span>
          {!isLoading && (
            <span className="text-xs opacity-80">({formatPersianNumber(outgoing.length)})</span>
          )}
        </button>
      </div>

      {/* Content */}
      {isLoading ? (
        <div className="space-y-3 animate-pulse" role="status" aria-live="polite">
          <div className="h-24 rounded-xl bg-subtle" />
          <div className="h-24 rounded-xl bg-subtle" />
        </div>
      ) : isError ? (
        isAccountMigrationMissingError(error) ? (
          <div className="p-4 rounded-xl bg-subtle border border-border text-xs text-ink-muted leading-relaxed">
            بخش درخواست‌های تماس و امانت پس از اعمال مایگریشن جدید پایگاه داده فعال می‌شود.
          </div>
        ) : (
          <div
            role="alert"
            className="p-4 rounded-xl bg-danger-soft/70 border border-danger/25 flex items-center justify-between gap-3 text-xs text-danger"
          >
            <span>{extractErrorMessage(error, 'خطا در دریافت درخواست‌های تماس و امانت')}</span>
            <button
              type="button"
              onClick={() => refetch()}
              className="inline-flex items-center gap-1 font-semibold text-accent hover:underline cursor-pointer shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
              <span>تلاش مجدد</span>
            </button>
          </div>
        )
      ) : subTab === 'incoming' ? (
        incoming.length === 0 ? (
          <div className="py-10 text-center space-y-2">
            <Mail className="w-8 h-8 text-ink-muted/60 mx-auto" strokeWidth={1.5} aria-hidden="true" />
            <p className="text-sm font-medium text-ink">
              {hasVerifiedProfile
                ? 'هنوز درخواست تماسی برای صفحهٔ شما ارسال نشده است.'
                : 'درخواست دریافتی ندارید.'}
            </p>
            <p className="text-xs text-ink-muted max-w-md mx-auto leading-relaxed">
              {hasVerifiedProfile
                ? 'می‌توانید در بخش «تنظیمات و امنیت» پذیرش درخواست تماس را تنظیم کنید یا در کتابخانهٔ شخصی، وضعیت نسخه‌های خود را روی «موجود برای امانت» بگذارید.'
                : 'برای دریافت درخواست امانت، در کتابخانهٔ شخصی وضعیت یک نسخه را روی «موجود برای امانت» بگذارید. نویسندگان و مترجمان نیز می‌توانند از تب «پروفایل و اتصال به آثار» حساب خود را متصل کنند.'}
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-border">
            {incoming.map((req) => {
              const isReplying = replyingId === req.id;
              const isBusy = busyId === req.id;
              return (
                <li key={req.id} className="py-4 first:pt-1 last:pb-1 space-y-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm font-bold text-ink">
                          <bdi>{req.requester_name}</bdi>
                        </span>
                        {req.requester_group && (
                          <span className="text-xs text-ink-muted">
                            · <bdi>{req.requester_group}</bdi>
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-ink-muted tabular-nums flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                        <span>{getContactSubjectLabel(req.subject_type)}</span>
                        <span aria-hidden="true">·</span>
                        {req.subject_type === 'borrow_copy' ? (
                          req.edition_title ? (
                            req.edition_id ? (
                              <span>
                                نسخه:{' '}
                                <Link
                                  to={`/play/${req.edition_id}`}
                                  className="font-semibold text-accent hover:underline"
                                >
                                  <bdi>{req.edition_title}</bdi>
                                </Link>
                              </span>
                            ) : (
                              <span>نسخه: {req.edition_title}</span>
                            )
                          ) : (
                            <span>امانت نسخهٔ چاپی</span>
                          )
                        ) : (
                          <span>برای صفحهٔ {req.person_name}</span>
                        )}
                        {req.subject_type !== 'borrow_copy' && req.edition_title && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>اثر: {req.edition_title}</span>
                          </>
                        )}
                        <span aria-hidden="true">·</span>
                        <span>{formatSafePersianLocaleDate(req.created_at)}</span>
                      </p>
                    </div>
                    <ContactStatusLabel status={req.status} />
                  </div>

                  <p className="text-sm text-ink leading-relaxed whitespace-pre-line min-w-0 [overflow-wrap:anywhere]">
                    {req.message}
                  </p>

                  {req.requester_contact && (
                    <p className="text-xs text-ink-muted min-w-0 [overflow-wrap:anywhere]">
                      <span className="font-semibold text-ink me-1">راه ارتباطی درخواست‌کننده:</span>
                      <bdi dir="auto">{req.requester_contact}</bdi>
                    </p>
                  )}

                  {req.status === 'pending' && !isReplying && (
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => handleOpenReply(req)}
                        disabled={isBusy}
                        className="min-h-[36px] px-3.5 py-1.5 rounded-lg bg-accent text-accent-fg text-xs font-semibold hover:opacity-95 transition-opacity cursor-pointer disabled:opacity-50"
                      >
                        {req.subject_type === 'borrow_copy'
                          ? 'پاسخ به درخواست امانت'
                          : 'پاسخ و ارسال راه ارتباطی'}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRespond(req.id, 'declined')}
                        disabled={isBusy}
                        className="min-h-[36px] px-3.5 py-1.5 rounded-lg border border-border-strong bg-surface text-xs font-semibold text-ink-muted hover:text-danger hover:border-danger transition-colors cursor-pointer disabled:opacity-50"
                      >
                        رد درخواست
                      </button>
                    </div>
                  )}

                  {isReplying && (
                    <div className="p-4 rounded-xl bg-subtle border border-border space-y-3">
                      <div>
                        <label
                          htmlFor={`reply-msg-${req.id}`}
                          className="block text-xs font-semibold text-ink mb-1"
                        >
                          پیام پاسخ شما
                        </label>
                        <textarea
                          id={`reply-msg-${req.id}`}
                          rows={3}
                          maxLength={2000}
                          value={responseMessage}
                          onChange={(e) => setResponseMessage(e.target.value)}
                          placeholder="پاسخ خود را بنویسید…"
                          className="w-full px-3 py-2 rounded-lg border border-border-strong bg-surface text-sm text-ink focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/25"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor={`reply-contact-${req.id}`}
                          className="block text-xs font-semibold text-ink mb-1"
                        >
                          اطلاعات تماس برای اشتراک‌گذاری با این کاربر (اختیاری)
                        </label>
                        <input
                          id={`reply-contact-${req.id}`}
                          type="text"
                          dir="auto"
                          maxLength={200}
                          value={sharedContact}
                          onChange={(e) => setSharedContact(e.target.value)}
                          placeholder="ایمیل، شماره یا شناسهٔ ارتباطی دلخواه شما"
                          className="w-full min-h-[38px] px-3 py-1.5 rounded-lg border border-border-strong bg-surface text-sm text-ink focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/25"
                        />
                        <p className="text-xs text-ink-muted mt-1">
                          این مقدار فقط برای همین درخواست‌کننده نمایش داده می‌شود.
                        </p>
                      </div>

                      <div className="flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setReplyingId(null)}
                          disabled={isBusy}
                          className="min-h-[36px] px-3 py-1.5 rounded-lg border border-border-strong bg-surface text-xs font-medium text-ink hover:bg-subtle cursor-pointer"
                        >
                          انصراف
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRespond(req.id, 'responded')}
                          disabled={isBusy}
                          className="min-h-[36px] px-4 py-1.5 rounded-lg bg-accent text-accent-fg text-xs font-semibold hover:opacity-95 cursor-pointer disabled:opacity-50"
                        >
                          {isBusy ? 'در حال ثبت…' : 'ارسال پاسخ'}
                        </button>
                      </div>
                    </div>
                  )}

                  {req.status !== 'pending' && (req.response_message || req.shared_contact) && (
                    <div className="p-3 rounded-lg bg-subtle border border-border text-xs space-y-1 min-w-0">
                      {req.response_message && (
                        <p className="text-ink leading-relaxed whitespace-pre-line min-w-0 [overflow-wrap:anywhere]">
                          <span className="font-semibold text-ink-muted me-1">پاسخ شما:</span>
                          {req.response_message}
                        </p>
                      )}
                      {req.shared_contact && (
                        <p className="text-ink min-w-0 [overflow-wrap:anywhere]">
                          <span className="font-semibold text-ink-muted me-1">اطلاعات تماس ارسال‌شده:</span>
                          <bdi dir="auto">{req.shared_contact}</bdi>
                        </p>
                      )}
                    </div>
                  )}
                  {req.status === 'responded' &&
                    req.subject_type === 'borrow_copy' &&
                    req.edition_id && (
                      <div className="flex flex-wrap items-center gap-2 pt-0.5">
                        {isEditionMarkedLent(req.edition_id) ? (
                          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs">
                            <span className="inline-flex items-center gap-1.5 font-semibold text-warning">
                              <Handshake className="w-3.5 h-3.5 shrink-0" strokeWidth={2} aria-hidden="true" />
                              <span>ثبت شد: امانت‌داده‌شده</span>
                            </span>
                            <Link
                              to="/library?tab=lending"
                              className="font-semibold text-accent hover:underline"
                            >
                              مدیریت در داشبورد امانت‌ها
                            </Link>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => void handleMarkAsLent(req)}
                            disabled={markingLentId === req.id}
                            className="min-h-[34px] px-3 py-1.5 rounded-lg border border-border-strong bg-surface hover:border-warning hover:text-warning text-xs font-semibold text-ink inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
                          >
                            <Handshake className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                            <span>
                              {markingLentId === req.id
                                ? 'در حال ثبت…'
                                : 'علامت به‌عنوان امانت‌داده‌شده'}
                            </span>
                          </button>
                        )}
                      </div>
                    )}
                </li>
              );
            })}
          </ul>
        )
      ) : outgoing.length === 0 ? (
        <div className="py-10 text-center space-y-2">
          <Send className="w-8 h-8 text-ink-muted/60 mx-auto" strokeWidth={1.5} aria-hidden="true" />
          <p className="text-sm font-medium text-ink">هنوز درخواست تماس یا امانتی ارسال نکرده‌اید.</p>
          <p className="text-xs text-ink-muted max-w-md mx-auto leading-relaxed">
            در صفحهٔ نویسندگان و مترجمان تأییدشده می‌توانید «درخواست تماس» بفرستید و در صفحهٔ نمایشنامه‌های دارای نسخهٔ قابل امانت، درخواست امانت ثبت کنید.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5 pt-1">
            <Link
              to="/people"
              className="inline-block text-xs font-semibold text-accent hover:underline"
            >
              مرور فهرست نویسندگان و مترجمان
            </Link>
            <Link
              to="/"
              className="inline-block text-xs font-semibold text-accent hover:underline"
            >
              جست‌وجو در کاتالوگ نمایشنامه‌ها
            </Link>
          </div>
        </div>
      ) : (
        <ul className="divide-y divide-border">
          {outgoing.map((req) => {
            const isBorrow = req.person_role === 'holder' || req.subject_type === 'borrow_copy';
            const targetPath = isBorrow
              ? req.edition_id
                ? `/play/${req.edition_id}`
                : null
              : getPersonProfilePath(req.person_name);
            const headingLabel = isBorrow
              ? req.edition_title || req.person_name
              : req.person_name;
            return (
              <li key={req.id} className="py-4 first:pt-1 last:pb-1 space-y-2.5">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      {targetPath ? (
                        <Link
                          to={targetPath}
                          className="text-sm font-bold text-ink hover:text-accent transition-colors"
                        >
                          <bdi>{headingLabel}</bdi>
                        </Link>
                      ) : (
                        <span className="text-sm font-bold text-ink">
                          <bdi>{headingLabel}</bdi>
                        </span>
                      )}
                      <span className="text-xs text-ink-muted">
                        ·{' '}
                        {isBorrow
                          ? `${getPersonRoleLabel('holder')}: ${req.person_name}`
                          : getPersonRoleLabel(req.person_role)}
                      </span>
                    </div>
                    <p className="text-xs text-ink-muted tabular-nums">
                      {[
                        getContactSubjectLabel(req.subject_type),
                        !isBorrow && req.edition_title ? `اثر: ${req.edition_title}` : null,
                        formatSafePersianLocaleDate(req.created_at),
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </p>
                  </div>
                  <ContactStatusLabel status={req.status} />
                </div>

                <p className="text-xs text-ink-muted leading-relaxed whitespace-pre-line min-w-0 [overflow-wrap:anywhere]">
                  {req.message}
                </p>

                {req.status === 'responded' && (req.response_message || req.shared_contact) && (
                  <div className="p-3.5 rounded-xl bg-accent-soft/45 border border-accent/25 text-xs space-y-1.5 min-w-0">
                    {req.response_message && (
                      <p className="text-ink leading-relaxed whitespace-pre-line min-w-0 [overflow-wrap:anywhere]">
                        <span className="font-semibold text-accent me-1">پاسخ:</span>
                        {req.response_message}
                      </p>
                    )}
                    {req.shared_contact && (
                      <p className="text-ink font-medium min-w-0 [overflow-wrap:anywhere]">
                        <span className="font-semibold text-accent me-1">راه ارتباطی ارسالی:</span>
                        <bdi dir="auto" className="select-all">
                          {req.shared_contact}
                        </bdi>
                      </p>
                    )}
                  </div>
                )}

                {req.status === 'declined' && req.response_message && (
                  <div className="p-3 rounded-lg bg-subtle border border-border text-xs text-ink-muted whitespace-pre-line min-w-0 [overflow-wrap:anywhere]">
                    <span className="font-semibold text-ink me-1">توضیح:</span>
                    {req.response_message}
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
