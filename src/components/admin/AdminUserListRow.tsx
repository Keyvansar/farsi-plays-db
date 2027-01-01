import { Ban, RotateCcw, Shield } from 'lucide-react';
import { formatPersianNumber } from '../../utils/bilingual';
import { formatSafePersianLocaleDate } from '../../utils/jalaliDate';
import {
  ROLE_LABELS_FA,
  ROLE_TEXT_CLASSES,
  type AdminUserRow,
} from './adminActions';

interface AdminUserListRowProps {
  user: AdminUserRow;
  currentUserId: string;
  onEditRole: (user: AdminUserRow) => void;
  onToggleSuspend: (user: AdminUserRow) => void;
}

export default function AdminUserListRow({
  user: u,
  currentUserId,
  onEditRole,
  onToggleSuspend,
}: AdminUserListRowProps) {
  const isSelf = u.user_id === currentUserId;
  const isSuspended = Boolean(u.is_suspended);
  const canSuspend = !isSelf && u.role !== 'admin';
  const hasEmailConfirmationInfo =
    typeof u.is_email_confirmed === 'boolean' || u.email_confirmed_at !== undefined;
  const isEmailConfirmed =
    typeof u.is_email_confirmed === 'boolean'
      ? u.is_email_confirmed
      : Boolean(u.email_confirmed_at);
  const isInvitedPending = Boolean(u.invited_at) && !u.last_sign_in_at;
  const joinedLabel = formatSafePersianLocaleDate(u.created_at);
  const lastSignInLabel = formatSafePersianLocaleDate(u.last_sign_in_at);

  return (
    <li
      className={`px-4 py-3.5 grid grid-cols-1 lg:grid-cols-[minmax(0,1.55fr)_minmax(96px,auto)_minmax(0,1fr)_minmax(132px,auto)_auto] items-start lg:items-center gap-2.5 lg:gap-3 hover:bg-subtle/35 transition-colors ${
        isSuspended ? 'bg-danger-soft/20' : ''
      }`}
    >
      {/* Identity */}
      <div className="min-w-0 space-y-0.5">
        <div className="flex items-center justify-between gap-2 lg:block">
          <div className="font-semibold text-ink flex items-center gap-1.5 flex-wrap min-w-0">
            <bdi className="break-words">{u.display_name}</bdi>
            {isSelf && (
              <span className="text-xs font-normal text-ink-muted shrink-0">(شما)</span>
            )}
            {isSuspended && (
              <span className="text-xs font-semibold text-danger shrink-0">
                · معلق‌شده
              </span>
            )}
          </div>

          <span
            className={`lg:hidden text-xs whitespace-nowrap shrink-0 ${
              ROLE_TEXT_CLASSES[u.role] || 'text-ink-muted'
            }`}
          >
            {ROLE_LABELS_FA[u.role] || u.role}
          </span>
        </div>

        <div className="text-xs text-ink-muted flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5 min-w-0">
          <bdi dir="ltr" className="min-w-0 [overflow-wrap:anywhere]">
            {u.email}
          </bdi>
          {u.city && (
            <>
              <span aria-hidden="true" className="text-border-strong">·</span>
              <span>{u.city}</span>
            </>
          )}
          {hasEmailConfirmationInfo && (
            <>
              <span aria-hidden="true" className="text-border-strong">·</span>
              <span
                className={
                  isEmailConfirmed
                    ? 'text-success font-medium whitespace-nowrap'
                    : 'text-warning font-medium whitespace-nowrap'
                }
              >
                {isEmailConfirmed ? 'ایمیل تأییدشده' : 'در انتظار تأیید ایمیل'}
              </span>
            </>
          )}
          {isInvitedPending && (
            <>
              <span aria-hidden="true" className="text-border-strong">·</span>
              <span className="text-accent font-medium whitespace-nowrap">دعوت‌شده</span>
            </>
          )}
        </div>

        {isSuspended && (u.suspended_reason || u.suspended_expires_at) && (
          <div className="text-xs text-danger/90 mt-1 flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5 min-w-0 [overflow-wrap:anywhere]">
            {u.suspended_reason && <span>دلیل: {u.suspended_reason}</span>}
            {u.suspended_expires_at && (
              <span className="tabular-nums shrink-0">
                (تا {formatSafePersianLocaleDate(u.suspended_expires_at)})
              </span>
            )}
          </div>
        )}
      </div>

      {/* Role (desktop column) */}
      <div className="hidden lg:block whitespace-nowrap">
        <span className={`text-xs ${ROLE_TEXT_CLASSES[u.role] || 'text-ink-muted'}`}>
          {ROLE_LABELS_FA[u.role] || u.role}
        </span>
      </div>

      {/* Activity */}
      <div className="text-xs text-ink-muted tabular-nums flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5 min-w-0">
        <span className="whitespace-nowrap">
          {formatPersianNumber(u.submissions_total)} درخواست
        </span>
        <span aria-hidden="true" className="text-border-strong">·</span>
        <span className="whitespace-nowrap">
          {formatPersianNumber(u.edits_total)} ویرایش
        </span>
        {u.approved_claims > 0 && (
          <>
            <span aria-hidden="true" className="text-border-strong">·</span>
            <span className="text-success font-medium whitespace-nowrap">
              {formatPersianNumber(u.approved_claims)} پروفایل متصل
            </span>
          </>
        )}
      </div>

      {/* Dates (compact 2-line on desktop, inline on mobile/tablet) */}
      <div className="text-xs text-ink-muted tabular-nums flex flex-wrap lg:flex-col gap-x-2.5 gap-y-0.5">
        <span className="whitespace-nowrap">
          <span className="text-ink-muted/80">عضویت: </span>
          {joinedLabel}
        </span>
        <span className="whitespace-nowrap">
          <span className="text-ink-muted/80">ورود: </span>
          {lastSignInLabel}
        </span>
      </div>

      {/* Actions */}
      <div className="flex flex-wrap items-center gap-1.5 lg:justify-end pt-1 lg:pt-0">
        <button
          type="button"
          onClick={() => onEditRole(u)}
          className="min-h-[38px] px-2.5 py-1.5 rounded-lg border border-border-strong bg-surface text-xs font-semibold text-ink hover:border-accent hover:text-accent inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
        >
          <Shield className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
          <span>تغییر نقش</span>
        </button>

        {canSuspend && (
          <button
            type="button"
            onClick={() => onToggleSuspend(u)}
            className={`min-h-[38px] px-2.5 py-1.5 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
              isSuspended
                ? 'border-success/40 bg-success-soft/40 text-success hover:bg-success-soft/70'
                : 'border-border-strong bg-surface text-danger hover:border-danger hover:bg-danger-soft/40'
            }`}
          >
            {isSuspended ? (
              <>
                <RotateCcw className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                <span>رفع تعلیق</span>
              </>
            ) : (
              <>
                <Ban className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                <span>تعلیق</span>
              </>
            )}
          </button>
        )}
      </div>
    </li>
  );
}
