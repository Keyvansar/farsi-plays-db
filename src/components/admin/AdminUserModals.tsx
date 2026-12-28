import React, { useState } from 'react';
import { toast } from 'sonner';
import { extractErrorMessage } from '../../utils/formErrorUtils';
import Modal from '../ui/Modal';
import {
  ASSIGNABLE_ROLES,
  inviteAdminUser,
  ROLE_LABELS_FA,
  ROLE_TEXT_CLASSES,
  setAdminUserRole,
  setAdminUserSuspension,
  type AdminUserRow,
  type AssignableRole,
} from './adminActions';

export type SuspensionDuration = 'permanent' | '24h' | '7d' | '30d';

const DURATION_OPTIONS: Array<{ key: SuspensionDuration; label: string }> = [
  { key: '24h', label: '۲۴ ساعت' },
  { key: '7d', label: '۷ روز' },
  { key: '30d', label: '۳۰ روز' },
  { key: 'permanent', label: 'دائمی (تا رفع دستی)' },
];

function computeExpiresAtIso(duration: SuspensionDuration): string | null {
  const now = Date.now();
  if (duration === '24h') return new Date(now + 24 * 60 * 60 * 1000).toISOString();
  if (duration === '7d') return new Date(now + 7 * 24 * 60 * 60 * 1000).toISOString();
  if (duration === '30d') return new Date(now + 30 * 24 * 60 * 60 * 1000).toISOString();
  return null;
}

interface AdminRoleChangeModalProps {
  user: AdminUserRow;
  currentUserId: string;
  onClose: () => void;
  onUpdated: () => void;
}

export function AdminRoleChangeModal({
  user,
  currentUserId,
  onClose,
  onUpdated,
}: AdminRoleChangeModalProps) {
  const [selectedRole, setSelectedRole] = useState<AssignableRole>(user.role);
  const [reason, setReason] = useState('');
  const [saving, setSaving] = useState(false);

  const handleClose = () => {
    if (saving) return;
    onClose();
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (selectedRole === user.role) {
      handleClose();
      return;
    }

    setSaving(true);
    try {
      await setAdminUserRole({
        targetUserId: user.user_id,
        newRole: selectedRole,
        reason,
      });
      toast.success(
        `نقش «${user.display_name}» به «${ROLE_LABELS_FA[selectedRole]}» تغییر یافت.`,
      );
      onClose();
      onUpdated();
    } catch (err) {
      toast.error(extractErrorMessage(err, 'خطا در تغییر نقش کاربر'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal onClose={handleClose} title={`تغییر نقش: ${user.display_name}`} maxWidth="max-w-md">
      <form onSubmit={handleSubmit} className="p-6 space-y-4">
        <div className="text-xs text-ink-muted space-y-0.5">
          <p className="break-words">
            ایمیل:{' '}
            <bdi dir="ltr" className="text-ink font-medium [overflow-wrap:anywhere]">
              {user.email}
            </bdi>
          </p>
          <p>
            نقش فعلی:{' '}
            <span className={ROLE_TEXT_CLASSES[user.role] || 'text-ink'}>
              {ROLE_LABELS_FA[user.role] || user.role}
            </span>
          </p>
        </div>

        <fieldset className="space-y-2">
          <legend className="text-sm font-medium text-ink">نقش جدید</legend>
          <div className="space-y-2">
            {ASSIGNABLE_ROLES.map((r) => {
              const isSelfDemotion = user.user_id === currentUserId && r !== 'admin';
              return (
                <label
                  key={r}
                  htmlFor={`admin-target-role-${r}`}
                  aria-label={ROLE_LABELS_FA[r]}
                  className={`flex items-start gap-2.5 p-3 rounded-lg border transition-colors ${
                    selectedRole === r
                      ? 'border-accent bg-accent-soft/25'
                      : 'border-border hover:bg-subtle/40'
                  } ${isSelfDemotion ? 'opacity-55 cursor-not-allowed' : 'cursor-pointer'}`}
                >
                  <input
                    id={`admin-target-role-${r}`}
                    type="radio"
                    name="admin-target-role"
                    value={r}
                    checked={selectedRole === r}
                    disabled={isSelfDemotion}
                    onChange={() => setSelectedRole(r)}
                    className="mt-1 accent-accent"
                  />
                  <span className="text-xs space-y-0.5">
                    <span className="block font-semibold text-ink">{ROLE_LABELS_FA[r]}</span>
                    <span className="block text-ink-muted">
                      {r === 'admin'
                        ? 'دسترسی کامل به صفحهٔ مدیریت، تغییر نقش کاربران و کارتابل بررسی.'
                        : r === 'moderator'
                          ? 'دسترسی به کارتابل بررسی، تأیید/رد درخواست‌ها و مدیریت برچسب‌ها.'
                          : 'کاربر عادی با امکان ثبت و پیشنهاد ویرایش آثار.'}
                    </span>
                  </span>
                </label>
              );
            })}
          </div>
          {user.user_id === currentUserId && (
            <p className="text-xs text-ink-muted">
              برای جلوگیری از قفل شدن صفحهٔ مدیریت، کاهش نقش خودتان غیرفعال است.
            </p>
          )}
        </fieldset>

        <div>
          <label htmlFor="admin-role-reason" className="block text-sm font-medium text-ink mb-1.5">
            دلیل تغییر (اختیاری، ثبت در تاریخچه)
          </label>
          <textarea
            id="admin-role-reason"
            rows={2}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="مثلاً: همکاری فعال در ویرایش و بررسی آثار…"
            className="w-full px-3 py-2 border border-border-strong rounded-lg bg-canvas text-ink text-sm focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/25"
          />
        </div>

        <div className="flex items-center gap-2 pt-1">
          <button
            type="submit"
            disabled={saving || selectedRole === user.role}
            className="flex-1 min-h-[42px] px-4 py-2 bg-accent hover:bg-accent-hover text-accent-fg rounded-lg text-sm font-semibold disabled:opacity-50 cursor-pointer"
          >
            {saving ? 'در حال ذخیره…' : 'ذخیره نقش جدید'}
          </button>
          <button
            type="button"
            onClick={handleClose}
            disabled={saving}
            className="min-h-[42px] px-4 py-2 bg-subtle text-ink rounded-lg text-sm font-medium hover:opacity-90 disabled:opacity-50 cursor-pointer"
          >
            انصراف
          </button>
        </div>
      </form>
    </Modal>
  );
}

interface AdminSuspendUserModalProps {
  user: AdminUserRow;
  onClose: () => void;
  onUpdated: () => void;
}

export function AdminSuspendUserModal({
  user,
  onClose,
  onUpdated,
}: AdminSuspendUserModalProps) {
  const [suspendDuration, setSuspendDuration] = useState<SuspensionDuration>('7d');
  const [suspendReason, setSuspendReason] = useState('');
  const [saving, setSaving] = useState(false);

  const handleClose = () => {
    if (saving) return;
    onClose();
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const willSuspend = !user.is_suspended;

    setSaving(true);
    try {
      const res = await setAdminUserSuspension({
        targetUserId: user.user_id,
        suspend: willSuspend,
        reason: suspendReason,
        expiresAt: willSuspend ? computeExpiresAtIso(suspendDuration) : null,
      });
      if (willSuspend) {
        toast.success(
          res.sessionsRevoked
            ? `حساب «${user.display_name}» معلق شد و نشست‌های فعال آن لغو گردید.`
            : `حساب «${user.display_name}» معلق شد.`,
        );
      } else {
        toast.success(`تعلیق حساب «${user.display_name}» برداشته شد.`);
      }
      onClose();
      onUpdated();
    } catch (err) {
      toast.error(extractErrorMessage(err, 'خطا در تغییر وضعیت تعلیق کاربر'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      onClose={handleClose}
      title={
        user.is_suspended
          ? `رفع تعلیق: ${user.display_name}`
          : `تعلیق حساب: ${user.display_name}`
      }
      maxWidth="max-w-md"
    >
      <form onSubmit={handleSubmit} className="p-6 space-y-4">
        <p className="text-xs text-ink-muted leading-6">
          {user.is_suspended ? (
            <>
              با رفع تعلیق، کاربر <bdi className="text-ink font-semibold">{user.display_name}</bdi>{' '}
              دوباره می‌تواند اثر ثبت کند، گزارش خطا بفرستد و درخواست تماس ارسال کند.
            </>
          ) : (
            <>
              با تعلیق این حساب (
              <bdi dir="ltr" className="text-ink font-medium [overflow-wrap:anywhere]">
                {user.email}
              </bdi>
              )، امکان ثبت درخواست، گزارش خطا و ارتباط امن مسدود شده و نشست‌های فعال آن لغو می‌شوند.
            </>
          )}
        </p>

        {!user.is_suspended && (
          <fieldset className="space-y-2">
            <legend className="text-sm font-medium text-ink">مدت تعلیق</legend>
            <div className="grid grid-cols-2 gap-2">
              {DURATION_OPTIONS.map((opt) => (
                <label
                  key={opt.key}
                  htmlFor={`suspend-duration-${opt.key}`}
                  className={`flex items-center gap-2 p-2.5 rounded-lg border text-xs font-medium cursor-pointer transition-colors ${
                    suspendDuration === opt.key
                      ? 'border-danger bg-danger-soft/30 text-ink'
                      : 'border-border hover:bg-subtle/40 text-ink-muted'
                  }`}
                >
                  <input
                    id={`suspend-duration-${opt.key}`}
                    type="radio"
                    name="suspend-duration"
                    value={opt.key}
                    checked={suspendDuration === opt.key}
                    onChange={() => setSuspendDuration(opt.key)}
                    className="accent-danger"
                  />
                  <span>{opt.label}</span>
                </label>
              ))}
            </div>
          </fieldset>
        )}

        <div>
          <label htmlFor="admin-suspend-reason" className="block text-sm font-medium text-ink mb-1.5">
            دلیل (ثبت در تاریخچهٔ مدیریت)
          </label>
          <textarea
            id="admin-suspend-reason"
            rows={2}
            value={suspendReason}
            onChange={(e) => setSuspendReason(e.target.value)}
            placeholder={
              user.is_suspended
                ? 'مثلاً: بررسی انجام شد و دسترسی بازیابی گردید…'
                : 'مثلاً: ارسال هرزنامه یا گزارش‌های نادرست مکرر…'
            }
            className="w-full px-3 py-2 border border-border-strong rounded-lg bg-canvas text-ink text-sm focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/25"
          />
        </div>

        <div className="flex items-center gap-2 pt-1">
          <button
            type="submit"
            disabled={saving}
            className={`flex-1 min-h-[42px] px-4 py-2 rounded-lg text-sm font-semibold disabled:opacity-50 cursor-pointer ${
              user.is_suspended
                ? 'bg-accent hover:bg-accent-hover text-accent-fg'
                : 'bg-danger hover:opacity-90 text-accent-fg'
            }`}
          >
            {saving
              ? 'در حال اعمال…'
              : user.is_suspended
                ? 'تأیید رفع تعلیق'
                : 'تأیید تعلیق حساب'}
          </button>
          <button
            type="button"
            onClick={handleClose}
            disabled={saving}
            className="min-h-[42px] px-4 py-2 bg-subtle text-ink rounded-lg text-sm font-medium hover:opacity-90 disabled:opacity-50 cursor-pointer"
          >
            انصراف
          </button>
        </div>
      </form>
    </Modal>
  );
}

interface AdminInviteUserModalProps {
  onClose: () => void;
  onInvited: () => void;
}

export function AdminInviteUserModal({ onClose, onInvited }: AdminInviteUserModalProps) {
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteDisplayName, setInviteDisplayName] = useState('');
  const [inviteRole, setInviteRole] = useState<'moderator' | 'contributor'>('moderator');
  const [inviteReason, setInviteReason] = useState('');
  const [sendingInvite, setSendingInvite] = useState(false);

  const handleClose = () => {
    if (sendingInvite) return;
    onClose();
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!inviteEmail.trim()) {
      toast.error('وارد کردن نشانی ایمیل الزامی است.');
      return;
    }

    setSendingInvite(true);
    try {
      await inviteAdminUser({
        email: inviteEmail,
        displayName: inviteDisplayName,
        role: inviteRole,
        reason: inviteReason,
      });
      toast.success(
        `دعوت‌نامه با نقش «${ROLE_LABELS_FA[inviteRole]}» به ${inviteEmail.trim()} ارسال شد.`,
      );
      onClose();
      onInvited();
    } catch (err) {
      toast.error(extractErrorMessage(err, 'ارسال دعوت‌نامه ناموفق بود.'));
    } finally {
      setSendingInvite(false);
    }
  };

  return (
    <Modal onClose={handleClose} title="دعوت مستقیم ناظر یا همکار جدید" maxWidth="max-w-md">
      <form onSubmit={handleSubmit} className="p-6 space-y-4">
        <p className="text-xs text-ink-muted leading-6">
          دعوت‌نامهٔ امن از طریق ایمیل برای کاربر ارسال می‌شود و پس از پذیرش، نقش انتخاب‌شده به‌صورت خودکار برای حساب او فعال خواهد شد.
        </p>

        <div>
          <label htmlFor="admin-invite-email" className="block text-sm font-medium text-ink mb-1.5">
            نشانی ایمیل *
          </label>
          <input
            id="admin-invite-email"
            type="email"
            dir="ltr"
            required
            value={inviteEmail}
            onChange={(e) => setInviteEmail(e.target.value)}
            placeholder="moderator@example.com"
            className="w-full min-h-[40px] px-3 py-2 border border-border-strong rounded-lg bg-canvas text-ink text-sm focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/25"
          />
        </div>

        <div>
          <label htmlFor="admin-invite-name" className="block text-sm font-medium text-ink mb-1.5">
            نام نمایشی (اختیاری)
          </label>
          <input
            id="admin-invite-name"
            type="text"
            value={inviteDisplayName}
            onChange={(e) => setInviteDisplayName(e.target.value)}
            placeholder="مثلاً: مریم کریمی"
            className="w-full min-h-[40px] px-3 py-2 border border-border-strong rounded-lg bg-canvas text-ink text-sm focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/25"
          />
        </div>

        <fieldset className="space-y-2">
          <legend className="text-sm font-medium text-ink">نقش دعوت‌شده</legend>
          <div className="grid grid-cols-2 gap-2">
            {(['moderator', 'contributor'] as const).map((r) => (
              <label
                key={r}
                htmlFor={`admin-invite-role-${r}`}
                className={`flex items-center gap-2 p-2.5 rounded-lg border text-xs font-semibold cursor-pointer transition-colors ${
                  inviteRole === r
                    ? 'border-accent bg-accent-soft/25 text-ink'
                    : 'border-border hover:bg-subtle/40 text-ink-muted'
                }`}
              >
                <input
                  id={`admin-invite-role-${r}`}
                  type="radio"
                  name="admin-invite-role"
                  value={r}
                  checked={inviteRole === r}
                  onChange={() => setInviteRole(r)}
                  className="accent-accent"
                />
                <span>{ROLE_LABELS_FA[r]}</span>
              </label>
            ))}
          </div>
          <p className="text-xs text-ink-muted">
            ارتقا به نقش «مدیر» برای امنیت بیشتر فقط پس از عضویت کاربر از جدول کاربران انجام می‌شود.
          </p>
        </fieldset>

        <div>
          <label htmlFor="admin-invite-reason" className="block text-sm font-medium text-ink mb-1.5">
            یادداشت داخلی (اختیاری، ثبت در تاریخچه)
          </label>
          <textarea
            id="admin-invite-reason"
            rows={2}
            value={inviteReason}
            onChange={(e) => setInviteReason(e.target.value)}
            placeholder="مثلاً: دعوت برای بررسی آثار معاصر…"
            className="w-full px-3 py-2 border border-border-strong rounded-lg bg-canvas text-ink text-sm focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/25"
          />
        </div>

        <div className="flex items-center gap-2 pt-1">
          <button
            type="submit"
            disabled={sendingInvite || !inviteEmail.trim()}
            className="flex-1 min-h-[42px] px-4 py-2 bg-accent hover:bg-accent-hover text-accent-fg rounded-lg text-sm font-semibold disabled:opacity-50 cursor-pointer"
          >
            {sendingInvite ? 'در حال ارسال دعوت‌نامه…' : 'ارسال دعوت‌نامه'}
          </button>
          <button
            type="button"
            onClick={handleClose}
            disabled={sendingInvite}
            className="min-h-[42px] px-4 py-2 bg-subtle text-ink rounded-lg text-sm font-medium hover:opacity-90 disabled:opacity-50 cursor-pointer"
          >
            انصراف
          </button>
        </div>
      </form>
    </Modal>
  );
}
