import React, { useId, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import {
  BadgeCheck,
  CheckCircle2,
  Clock,
  ExternalLink,
  Trash2,
  Unlink,
  UserCheck,
  XCircle,
} from 'lucide-react';
import { toast } from 'sonner';
import { getPersonProfilePath, getPersonRoleLabel } from '../../constants/editionConstants';
import { usePersonSuggestions } from '../../hooks/usePersonSuggestions';
import { deletePersonClaim, submitPersonClaim } from './accountActions';
import { invalidateAccountQueries, invalidateModerationQueries } from '../../utils/cacheInvalidation';
import { extractErrorMessage } from '../../utils/formErrorUtils';
import { isValidHttpUrl } from '../../utils/textUtils';
import type { AccountOverviewResponse, PersonProfileClaim, PersonRole } from '../../types';

interface PersonClaimsPanelProps {
  userId: string;
  claims: PersonProfileClaim[];
  initialClaimPerson?: string;
  initialClaimRole?: PersonRole;
}

function ClaimStatusBadge({ status }: { status: PersonProfileClaim['status'] }) {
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

export default function PersonClaimsPanel({
  userId,
  claims,
  initialClaimPerson = '',
  initialClaimRole = 'playwright',
}: PersonClaimsPanelProps) {
  const queryClient = useQueryClient();
  const personListId = useId();

  const [claimRole, setClaimRole] = useState<PersonRole>(initialClaimRole);
  const [claimPersonName, setClaimPersonName] = useState(initialClaimPerson);
  const [claimNote, setClaimNote] = useState('');
  const [claimUrl, setClaimUrl] = useState('');
  const [submittingClaim, setSubmittingClaim] = useState(false);
  const [confirmDeleteClaimId, setConfirmDeleteClaimId] = useState<string | null>(null);
  const [deletingClaimId, setDeletingClaimId] = useState<string | null>(null);

  const personSuggestions = usePersonSuggestions(claimRole);

  const claimSyncKey = `${initialClaimPerson}|${initialClaimRole}`;
  const [prevClaimSyncKey, setPrevClaimSyncKey] = useState(claimSyncKey);
  if (prevClaimSyncKey !== claimSyncKey) {
    setPrevClaimSyncKey(claimSyncKey);
    if (initialClaimPerson) setClaimPersonName(initialClaimPerson);
    if (initialClaimRole) setClaimRole(initialClaimRole);
  }

  const handleSubmitClaim = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = claimPersonName.trim();
    const cleanNote = claimNote.trim();
    const cleanUrl = claimUrl.trim();

    if (cleanName.length < 2) {
      toast.error('لطفاً نام دقیق نویسنده یا مترجم را وارد کنید.');
      return;
    }
    if (cleanNote.length < 10) {
      toast.error('توضیح احراز هویت باید دست‌کم ۱۰ کاراکتر باشد.');
      return;
    }
    if (cleanUrl && !isValidHttpUrl(cleanUrl)) {
      toast.error('لینک مرجع باید با http:// یا https:// شروع شود.');
      return;
    }

    setSubmittingClaim(true);
    try {
      await submitPersonClaim({
        personName: cleanName,
        role: claimRole,
        verificationNote: cleanNote,
        verificationUrl: cleanUrl || undefined,
      });
      invalidateAccountQueries(queryClient);
      invalidateModerationQueries(queryClient);
      toast.success('درخواست اتصال حساب ثبت شد و برای بررسی ویراستاران ارسال گردید.');
      setClaimPersonName('');
      setClaimNote('');
      setClaimUrl('');
    } catch (err) {
      toast.error(extractErrorMessage(err, 'خطا در ثبت درخواست اتصال'));
    } finally {
      setSubmittingClaim(false);
    }
  };

  const handleDeleteClaim = async (claim: PersonProfileClaim) => {
    setDeletingClaimId(claim.id);
    try {
      await deletePersonClaim(claim.id);
      queryClient.setQueryData<AccountOverviewResponse | undefined>(
        ['account_overview', userId],
        (prev) =>
          prev
            ? { ...prev, claims: (prev.claims || []).filter((c) => c.id !== claim.id) }
            : prev
      );
      setConfirmDeleteClaimId(null);
      invalidateAccountQueries(queryClient);
      invalidateModerationQueries(queryClient);
      queryClient.invalidateQueries({ queryKey: ['person_profile'] });
      toast.success(
        claim.status === 'approved'
          ? `اتصال حساب به صفحهٔ «${claim.person_name}» قطع شد.`
          : `درخواست اتصال به صفحهٔ «${claim.person_name}» حذف شد.`
      );
    } catch (err) {
      toast.error(extractErrorMessage(err, 'خطا در حذف اتصال حساب'));
    } finally {
      setDeletingClaimId(null);
    }
  };

  return (
    <section className="surface-card rounded-xl p-6 space-y-5" aria-labelledby="person-claim-heading">
      <div>
        <h2 id="person-claim-heading" className="text-lg font-bold text-ink flex items-center gap-2">
          <BadgeCheck className="w-5 h-5 text-accent shrink-0" strokeWidth={1.75} aria-hidden="true" />
          <span>اتصال حساب به صفحهٔ پدیدآورنده (نویسنده، مترجم یا کارگردان)</span>
        </h2>
        <p className="text-xs text-ink-muted mt-1 leading-relaxed">
          اگر نمایشنامه، ترجمه یا کارگردانی شما در پایگاه ثبت شده است، با یک‌بار تأیید اتصال حساب به صفحهٔ یکپارچهٔ خود، تمام نقش‌های شما تحت آن نام متصل می‌شوند و می‌توانید درخواست‌های تماس مخاطبان را دریافت کنید.
        </p>
      </div>

      {claims.length > 0 && (
        <div className="space-y-2">
          <h3 className="text-xs font-semibold text-ink-muted">درخواست‌ها و اتصال‌های ثبت‌شدهٔ شما</h3>
          <ul className="divide-y divide-border rounded-xl border border-border bg-subtle/40 px-4">
            {claims.map((claim) => {
              const personPath = getPersonProfilePath(claim.person_name);
              const isConfirming = confirmDeleteClaimId === claim.id;
              const isDeleting = deletingClaimId === claim.id;
              const actionLabel =
                claim.status === 'approved'
                  ? 'قطع اتصال'
                  : claim.status === 'pending'
                    ? 'لغو درخواست'
                    : 'حذف';

              return (
                <li key={claim.id} className="py-3 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 flex-wrap">
                      <Link
                        to={personPath}
                        className="text-sm font-bold text-ink hover:text-accent inline-flex items-center gap-1"
                      >
                        <bdi>{claim.person_name}</bdi>
                        <ExternalLink className="w-3 h-3" strokeWidth={1.75} aria-hidden="true" />
                      </Link>
                      <span className="text-xs text-ink-muted tabular-nums">
                        · {getPersonRoleLabel(claim.role)} ·{' '}
                        {new Date(claim.created_at).toLocaleDateString('fa-IR')}
                      </span>
                    </div>

                    <div className="flex items-center gap-3 flex-wrap">
                      <ClaimStatusBadge status={claim.status} />

                      {!isConfirming ? (
                        <button
                          type="button"
                          disabled={deletingClaimId !== null}
                          onClick={() => setConfirmDeleteClaimId(claim.id)}
                          aria-label={`${actionLabel} ${claim.person_name}`}
                          className="min-h-[32px] px-2.5 py-1 rounded-lg border border-border bg-surface hover:border-danger hover:text-danger hover:bg-danger-soft/50 text-xs font-medium text-ink-muted inline-flex items-center gap-1 transition-colors cursor-pointer disabled:opacity-50"
                        >
                          {claim.status === 'approved' ? (
                            <Unlink className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                          ) : (
                            <Trash2 className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                          )}
                          <span>{actionLabel}</span>
                        </button>
                      ) : (
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-xs font-medium text-danger">
                            {claim.status === 'approved' ? 'اتصال قطع شود؟' : 'حذف شود؟'}
                          </span>
                          <button
                            type="button"
                            disabled={isDeleting}
                            onClick={() => {
                              void handleDeleteClaim(claim);
                            }}
                            className="min-h-[30px] px-2.5 py-1 rounded-lg bg-danger text-accent-fg text-xs font-semibold hover:opacity-95 transition-opacity cursor-pointer disabled:opacity-50"
                          >
                            {isDeleting
                              ? 'در حال حذف…'
                              : claim.status === 'approved'
                                ? 'تأیید قطع اتصال'
                                : 'تأیید حذف'}
                          </button>
                          <button
                            type="button"
                            disabled={isDeleting}
                            onClick={() => setConfirmDeleteClaimId(null)}
                            className="min-h-[30px] px-2.5 py-1 rounded-lg border border-border-strong bg-surface text-xs font-medium text-ink hover:bg-subtle transition-colors cursor-pointer disabled:opacity-50"
                          >
                            انصراف
                          </button>
                        </div>
                      )}
                    </div>
                  </div>

                  {claim.review_notes && (
                    <p className="text-xs text-ink-muted">
                      <span className="font-semibold text-ink me-1">یادداشت ویراستار:</span>
                      {claim.review_notes}
                    </p>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      )}

      <form onSubmit={handleSubmitClaim} className="space-y-4 pt-2 border-t border-border">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
          <div>
            <label htmlFor="claim-role" className="block text-xs font-semibold text-ink mb-1.5">
              نقش اصلی در پایگاه
            </label>
            <select
              id="claim-role"
              value={claimRole}
              onChange={(e) => setClaimRole(e.target.value as PersonRole)}
              className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-border-strong bg-surface text-sm text-ink focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/25"
            >
              <option value="playwright">نمایشنامه‌نویس</option>
              <option value="translator">مترجم</option>
              <option value="director">کارگردان</option>
            </select>
          </div>

          <div className="sm:col-span-2">
            <label htmlFor="claim-person-name" className="block text-xs font-semibold text-ink mb-1.5">
              نام دقیق در پایگاه <span className="text-danger">*</span>
            </label>
            <input
              id="claim-person-name"
              type="text"
              required
              list={personListId}
              value={claimPersonName}
              onChange={(e) => setClaimPersonName(e.target.value)}
              placeholder="جست‌وجو یا تایپ نام دقیق نویسنده، مترجم یا کارگردان…"
              className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-border-strong bg-surface text-sm text-ink focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/25"
            />
            <datalist id={personListId}>
              {personSuggestions.map((name) => (
                <option key={name} value={name}>{name}</option>
              ))}
            </datalist>
          </div>
        </div>

        <div>
          <label htmlFor="claim-note" className="block text-xs font-semibold text-ink mb-1.5">
            توضیح برای احراز هویت <span className="text-danger">*</span>
          </label>
          <textarea
            id="claim-note"
            required
            rows={3}
            maxLength={1000}
            value={claimNote}
            onChange={(e) => setClaimNote(e.target.value)}
            placeholder="مثلاً معرفی آثار منتشرشده یا راهی که ویراستاران می‌توانند هویت شما را تأیید کنند…"
            className="w-full px-3 py-2.5 rounded-xl border border-border-strong bg-surface text-sm text-ink focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/25 resize-y"
          />
        </div>

        <div>
          <label htmlFor="claim-url" className="block text-xs font-semibold text-ink mb-1.5">
            لینک مرجع یا صفحهٔ رسمی (اختیاری)
          </label>
          <input
            id="claim-url"
            type="url"
            dir="ltr"
            value={claimUrl}
            onChange={(e) => setClaimUrl(e.target.value)}
            placeholder="https://..."
            className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-border-strong bg-surface text-sm text-ink text-left focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/25"
          />
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={submittingClaim}
            className="min-h-[40px] px-5 py-2 rounded-xl bg-accent text-accent-fg text-sm font-semibold inline-flex items-center gap-2 hover:opacity-95 transition-opacity cursor-pointer disabled:opacity-50"
          >
            <UserCheck className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
            <span>{submittingClaim ? 'در حال ثبت…' : 'ثبت درخواست اتصال'}</span>
          </button>
        </div>
      </form>
    </section>
  );
}
