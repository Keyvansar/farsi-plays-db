import React, { useMemo, useState } from 'react';
import {
  Ban,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  RotateCcw,
  Search,
  Shield,
  UserPlus,
} from 'lucide-react';
import { toast } from 'sonner';
import { formatPersianNumber } from '../../utils/bilingual';
import { extractErrorMessage } from '../../utils/formErrorUtils';
import { formatSafePersianLocaleDate } from '../../utils/jalaliDate';
import Modal from '../ui/Modal';
import {
  ASSIGNABLE_ROLES,
  inviteAdminUser,
  ROLE_LABELS_FA,
  ROLE_TEXT_CLASSES,
  setAdminUserRole,
  setAdminUserSuspension,
  type AdminUserRow,
  type AdminUsersResponse,
  type AssignableRole,
} from './adminActions';

interface AdminUsersTabProps {
  currentUserId: string;
  data?: AdminUsersResponse;
  loading: boolean;
  isError: boolean;
  searchQuery: string;
  roleFilter: string;
  page?: number;
  pageSize?: number;
  onSearchChange: (val: string) => void;
  onRoleFilterChange: (val: string) => void;
  onPageChange?: (page: number) => void;
  onRefetch: () => void;
  onRoleUpdated: () => void;
}

type UserSortKey = 'default' | 'newest' | 'last_sign_in' | 'activity';
type SuspensionDuration = 'permanent' | '24h' | '7d' | '30d';

const ROLE_FILTER_ITEMS = [
  { key: 'all', label: 'همه' },
  { key: 'admin', label: 'مدیران' },
  { key: 'moderator', label: 'ناظران' },
  { key: 'contributor', label: 'مشارکت‌کنندگان' },
  { key: 'suspended', label: 'معلق‌شده‌ها' },
];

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

function UsersSkeleton() {
  return (
    <div role="status" aria-live="polite" className="divide-y divide-border border border-border rounded-xl bg-surface overflow-hidden">
      {[1, 2, 3, 4, 5].map((i) => (
        <div key={i} className="p-4 flex items-center justify-between gap-4">
          <div className="space-y-2 flex-1">
            <div className="h-4 w-44 rounded bg-subtle animate-pulse" />
            <div className="h-3 w-64 rounded bg-subtle animate-pulse" />
          </div>
          <div className="h-8 w-20 rounded-lg bg-subtle animate-pulse" />
        </div>
      ))}
      <span className="sr-only">در حال بارگذاری فهرست کاربران…</span>
    </div>
  );
}

export default function AdminUsersTab({
  currentUserId,
  data,
  loading,
  isError,
  searchQuery,
  roleFilter,
  page = 1,
  pageSize = 50,
  onSearchChange,
  onRoleFilterChange,
  onPageChange,
  onRefetch,
  onRoleUpdated,
}: AdminUsersTabProps) {
  const [sortBy, setSortBy] = useState<UserSortKey>('default');

  // Role modal state
  const [editingUser, setEditingUser] = useState<AdminUserRow | null>(null);
  const [selectedRole, setSelectedRole] = useState<AssignableRole>('contributor');
  const [reason, setReason] = useState('');
  const [saving, setSaving] = useState(false);

  // Suspension modal state
  const [suspendingUser, setSuspendingUser] = useState<AdminUserRow | null>(null);
  const [suspendDuration, setSuspendDuration] = useState<SuspensionDuration>('7d');
  const [suspendReason, setSuspendReason] = useState('');
  const [savingSuspension, setSavingSuspension] = useState(false);

  // Invite modal state
  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteDisplayName, setInviteDisplayName] = useState('');
  const [inviteRole, setInviteRole] = useState<'moderator' | 'contributor'>('moderator');
  const [inviteReason, setInviteReason] = useState('');
  const [sendingInvite, setSendingInvite] = useState(false);

  const openRoleModal = (user: AdminUserRow) => {
    setEditingUser(user);
    setSelectedRole(user.role);
    setReason('');
  };

  const closeRoleModal = () => {
    if (saving) return;
    setEditingUser(null);
    setReason('');
  };

  const openSuspendModal = (user: AdminUserRow) => {
    setSuspendingUser(user);
    setSuspendDuration('7d');
    setSuspendReason('');
  };

  const closeSuspendModal = () => {
    if (savingSuspension) return;
    setSuspendingUser(null);
    setSuspendReason('');
  };

  const closeInviteModal = () => {
    if (sendingInvite) return;
    setInviteOpen(false);
    setInviteEmail('');
    setInviteDisplayName('');
    setInviteRole('moderator');
    setInviteReason('');
  };

  const handleSaveRole = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!editingUser) return;
    if (selectedRole === editingUser.role) {
      closeRoleModal();
      return;
    }

    setSaving(true);
    try {
      await setAdminUserRole({
        targetUserId: editingUser.user_id,
        newRole: selectedRole,
        reason,
      });
      toast.success(
        `نقش «${editingUser.display_name}» به «${ROLE_LABELS_FA[selectedRole]}» تغییر یافت.`
      );
      setEditingUser(null);
      setReason('');
      onRoleUpdated();
    } catch (err) {
      toast.error(extractErrorMessage(err, 'خطا در تغییر نقش کاربر'));
    } finally {
      setSaving(false);
    }
  };

  const handleSaveSuspension = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!suspendingUser) return;
    const willSuspend = !suspendingUser.is_suspended;

    setSavingSuspension(true);
    try {
      const res = await setAdminUserSuspension({
        targetUserId: suspendingUser.user_id,
        suspend: willSuspend,
        reason: suspendReason,
        expiresAt: willSuspend ? computeExpiresAtIso(suspendDuration) : null,
      });
      if (willSuspend) {
        toast.success(
          res.sessionsRevoked
            ? `حساب «${suspendingUser.display_name}» معلق شد و نشست‌های فعال آن لغو گردید.`
            : `حساب «${suspendingUser.display_name}» معلق شد.`
        );
      } else {
        toast.success(`تعلیق حساب «${suspendingUser.display_name}» برداشته شد.`);
      }
      setSuspendingUser(null);
      setSuspendReason('');
      onRoleUpdated();
    } catch (err) {
      toast.error(extractErrorMessage(err, 'خطا در تغییر وضعیت تعلیق کاربر'));
    } finally {
      setSavingSuspension(false);
    }
  };

  const handleSendInvite = async (e: React.FormEvent<HTMLFormElement>) => {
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
        `دعوت‌نامه با نقش «${ROLE_LABELS_FA[inviteRole]}» به ${inviteEmail.trim()} ارسال شد.`
      );
      setInviteOpen(false);
      setInviteEmail('');
      setInviteDisplayName('');
      setInviteRole('moderator');
      setInviteReason('');
      onRoleUpdated();
    } catch (err) {
      toast.error(extractErrorMessage(err, 'ارسال دعوت‌نامه ناموفق بود.'));
    } finally {
      setSendingInvite(false);
    }
  };

  const counts = data?.counts;
  const usersList = data?.users;
  const rawLength = usersList?.length ?? 0;
  const totalUsers = data?.total ?? rawLength;
  const totalPages = Math.max(1, Math.ceil(totalUsers / pageSize));
  const safePage = Math.min(Math.max(1, page), totalPages);
  const rangeStart = totalUsers === 0 ? 0 : (safePage - 1) * pageSize + 1;
  const rangeEnd = Math.min(totalUsers, (safePage - 1) * pageSize + rawLength);

  const users = useMemo(() => {
    const list = usersList || [];
    if (sortBy === 'default') return list;
    const copy = [...list];
    if (sortBy === 'newest') {
      copy.sort((a, b) => Date.parse(b.created_at || '') - Date.parse(a.created_at || ''));
    } else if (sortBy === 'last_sign_in') {
      copy.sort(
        (a, b) =>
          (b.last_sign_in_at ? Date.parse(b.last_sign_in_at) : 0) -
          (a.last_sign_in_at ? Date.parse(a.last_sign_in_at) : 0)
      );
    } else if (sortBy === 'activity') {
      copy.sort(
        (a, b) =>
          b.submissions_total + b.edits_total - (a.submissions_total + a.edits_total)
      );
    }
    return copy;
  }, [usersList, sortBy]);

  return (
    <div className="space-y-4">
      {/* Top bar: Search, Sort & Invite CTA */}
      <div className="flex flex-col lg:flex-row lg:items-center gap-3">
        <div className="relative flex-1 min-w-0">
          <Search
            className="w-4 h-4 text-ink-muted absolute start-3 top-1/2 -translate-y-1/2 pointer-events-none"
            strokeWidth={1.75}
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="جست‌وجو بر اساس نام، ایمیل یا شهر…"
            aria-label="جست‌وجو در کاربران"
            className="w-full min-h-[40px] ps-9 pe-3 py-1.5 rounded-lg border border-border-strong bg-canvas text-sm text-ink placeholder:text-ink-muted focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/25"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <label htmlFor="admin-users-sort" className="sr-only">
            مرتب‌سازی فهرست کاربران
          </label>
          <select
            id="admin-users-sort"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as UserSortKey)}
            className="min-h-[40px] px-3 py-1.5 rounded-lg border border-border-strong bg-canvas text-xs font-medium text-ink focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/25 cursor-pointer"
          >
            <option value="default">مرتب‌سازی: نقش و عضویت</option>
            <option value="newest">جدیدترین عضویت</option>
            <option value="last_sign_in">آخرین ورود</option>
            <option value="activity">بیشترین مشارکت</option>
          </select>

          <button
            type="button"
            onClick={() => setInviteOpen(true)}
            className="min-h-[40px] px-3.5 py-2 rounded-lg bg-accent hover:bg-accent-hover text-accent-fg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
          >
            <UserPlus className="w-3.5 h-3.5" strokeWidth={1.8} aria-hidden="true" />
            <span>دعوت ناظر جدید</span>
          </button>
        </div>
      </div>

      {/* Role & Status segmented filter */}
      <div
        className="flex items-center gap-1 p-1 bg-subtle rounded-lg overflow-x-auto"
        role="group"
        aria-label="فیلتر نقش کاربران"
      >
        {ROLE_FILTER_ITEMS.map((item) => {
          const active = roleFilter === item.key;
          const count =
            item.key === 'all'
              ? counts?.total
              : counts?.[item.key as keyof typeof counts];
          return (
            <button
              key={item.key}
              type="button"
              aria-pressed={active}
              onClick={() => onRoleFilterChange(item.key)}
              className={`min-h-[40px] px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer tabular-nums ${
                active ? 'bg-surface text-ink font-semibold shadow-sm' : 'text-ink-muted hover:text-ink'
              }`}
            >
              {item.label}
              {typeof count === 'number' && (
                <span className="ms-1 text-ink-muted">({formatPersianNumber(count)})</span>
              )}
            </button>
          );
        })}
      </div>

      {loading ? (
        <UsersSkeleton />
      ) : isError ? (
        <div role="alert" className="border border-border rounded-xl p-6 text-center space-y-3">
          <p className="text-sm font-medium text-danger">خطا در دریافت فهرست کاربران.</p>
          <button
            type="button"
            onClick={onRefetch}
            className="inline-flex items-center gap-1.5 min-h-[40px] px-4 py-2 rounded-lg border border-border-strong bg-surface text-xs font-semibold text-ink hover:border-accent hover:text-accent cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>تلاش مجدد</span>
          </button>
        </div>
      ) : users.length === 0 ? (
        <div className="text-center py-10 px-4 text-sm text-ink-muted border border-dashed border-border-strong rounded-xl space-y-2">
          <p>کاربری مطابق فیلتر فعلی پیدا نشد.</p>
          {(searchQuery.trim() || roleFilter !== 'all') && (
            <button
              type="button"
              onClick={() => {
                onSearchChange('');
                onRoleFilterChange('all');
              }}
              className="min-h-[40px] px-3 py-1.5 text-xs font-semibold text-accent hover:underline cursor-pointer"
            >
              پاک کردن فیلترها
            </button>
          )}
        </div>
      ) : (
        <div className="border border-border rounded-xl bg-surface overflow-hidden">
          <div
            className="hidden lg:grid lg:grid-cols-[minmax(0,1.55fr)_minmax(96px,auto)_minmax(0,1fr)_minmax(132px,auto)_auto] items-center gap-3 px-4 py-3 border-b border-border bg-subtle/40 text-xs font-semibold text-ink-muted"
            aria-hidden="true"
          >
            <span>کاربر</span>
            <span>نقش</span>
            <span>مشارکت‌ها</span>
            <span>عضویت / ورود</span>
            <span className="text-end">اقدام</span>
          </div>

          <ul className="divide-y divide-border text-sm">
            {users.map((u) => {
              const isSelf = u.user_id === currentUserId;
              const isSuspended = Boolean(u.is_suspended);
              const canSuspend = !isSelf && u.role !== 'admin';
              const joinedLabel = formatSafePersianLocaleDate(u.created_at);
              const lastSignInLabel = formatSafePersianLocaleDate(u.last_sign_in_at);

              return (
                <li
                  key={u.user_id}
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
                          <span className="text-[11px] font-semibold text-danger shrink-0">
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
                      <bdi dir="ltr" className="break-all">
                        {u.email}
                      </bdi>
                      {u.city && (
                        <>
                          <span aria-hidden="true" className="text-border-strong">·</span>
                          <span>{u.city}</span>
                        </>
                      )}
                    </div>

                    {isSuspended && (u.suspended_reason || u.suspended_expires_at) && (
                      <div className="text-[11px] text-danger/90 mt-1 flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5 min-w-0 [overflow-wrap:anywhere]">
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
                  <div className="text-[11px] sm:text-xs text-ink-muted tabular-nums flex flex-wrap lg:flex-col gap-x-2.5 gap-y-0.5">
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
                      onClick={() => openRoleModal(u)}
                      className="min-h-[38px] px-2.5 py-1.5 rounded-lg border border-border-strong bg-surface text-xs font-semibold text-ink hover:border-accent hover:text-accent inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <Shield className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                      <span>تغییر نقش</span>
                    </button>

                    {canSuspend && (
                      <button
                        type="button"
                        onClick={() => openSuspendModal(u)}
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
            })}
          </ul>
        </div>
      )}

      {/* Footer count + Pagination */}
      {data && users.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-ink-muted tabular-nums">
          <p>
            نمایش {formatPersianNumber(rangeStart)} تا {formatPersianNumber(rangeEnd)} از{' '}
            {formatPersianNumber(totalUsers)} کاربر
          </p>

          {onPageChange && totalPages > 1 && (
            <div className="inline-flex items-center gap-2">
              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => onPageChange(safePage - 1)}
                className="min-h-[36px] px-3 py-1 rounded-lg border border-border-strong bg-surface text-ink font-semibold hover:border-accent hover:text-accent disabled:opacity-45 disabled:cursor-not-allowed inline-flex items-center gap-1 cursor-pointer"
              >
                <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
                <span>قبلی</span>
              </button>
              <span className="px-1 font-medium text-ink">
                صفحه {formatPersianNumber(safePage)} از {formatPersianNumber(totalPages)}
              </span>
              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() => onPageChange(safePage + 1)}
                className="min-h-[36px] px-3 py-1 rounded-lg border border-border-strong bg-surface text-ink font-semibold hover:border-accent hover:text-accent disabled:opacity-45 disabled:cursor-not-allowed inline-flex items-center gap-1 cursor-pointer"
              >
                <span>بعدی</span>
                <ChevronLeft className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          )}
        </div>
      )}

      {/* Role change confirmation modal */}
      {editingUser && (
        <Modal
          onClose={closeRoleModal}
          title={`تغییر نقش: ${editingUser.display_name}`}
          maxWidth="max-w-md"
        >
          <form onSubmit={handleSaveRole} className="p-6 space-y-4">
            <div className="text-xs text-ink-muted space-y-0.5">
              <p className="break-words">
                ایمیل: <bdi dir="ltr" className="text-ink font-medium break-all">{editingUser.email}</bdi>
              </p>
              <p>
                نقش فعلی:{' '}
                <span className={ROLE_TEXT_CLASSES[editingUser.role] || 'text-ink'}>
                  {ROLE_LABELS_FA[editingUser.role] || editingUser.role}
                </span>
              </p>
            </div>

            <fieldset className="space-y-2">
              <legend className="text-sm font-medium text-ink">نقش جدید</legend>
              <div className="space-y-2">
                {ASSIGNABLE_ROLES.map((r) => {
                  const isSelfDemotion =
                    editingUser.user_id === currentUserId && r !== 'admin';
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
                        <span className="block font-semibold text-ink">
                          {ROLE_LABELS_FA[r]}
                        </span>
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
              {editingUser.user_id === currentUserId && (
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
                disabled={saving || selectedRole === editingUser.role}
                className="flex-1 min-h-[42px] px-4 py-2 bg-accent hover:bg-accent-hover text-accent-fg rounded-lg text-sm font-semibold disabled:opacity-50 cursor-pointer"
              >
                {saving ? 'در حال ذخیره…' : 'ذخیره نقش جدید'}
              </button>
              <button
                type="button"
                onClick={closeRoleModal}
                disabled={saving}
                className="min-h-[42px] px-4 py-2 bg-subtle text-ink rounded-lg text-sm font-medium hover:opacity-90 disabled:opacity-50 cursor-pointer"
              >
                انصراف
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* Suspend / Restore modal */}
      {suspendingUser && (
        <Modal
          onClose={closeSuspendModal}
          title={
            suspendingUser.is_suspended
              ? `رفع تعلیق: ${suspendingUser.display_name}`
              : `تعلیق حساب: ${suspendingUser.display_name}`
          }
          maxWidth="max-w-md"
        >
          <form onSubmit={handleSaveSuspension} className="p-6 space-y-4">
            <p className="text-xs text-ink-muted leading-6">
              {suspendingUser.is_suspended ? (
                <>
                  با رفع تعلیق، کاربر <bdi className="text-ink font-semibold">{suspendingUser.display_name}</bdi>{' '}
                  دوباره می‌تواند اثر ثبت کند، گزارش خطا بفرستد و درخواست تماس ارسال کند.
                </>
              ) : (
                <>
                  با تعلیق این حساب (<bdi dir="ltr" className="text-ink font-medium break-all">{suspendingUser.email}</bdi>)،
                  امکان ثبت درخواست، گزارش خطا و ارتباط امن مسدود شده و نشست‌های فعال آن لغو می‌شوند.
                </>
              )}
            </p>

            {!suspendingUser.is_suspended && (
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
                  suspendingUser.is_suspended
                    ? 'مثلاً: بررسی انجام شد و دسترسی بازیابی گردید…'
                    : 'مثلاً: ارسال هرزنامه یا گزارش‌های نادرست مکرر…'
                }
                className="w-full px-3 py-2 border border-border-strong rounded-lg bg-canvas text-ink text-sm focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/25"
              />
            </div>

            <div className="flex items-center gap-2 pt-1">
              <button
                type="submit"
                disabled={savingSuspension}
                className={`flex-1 min-h-[42px] px-4 py-2 rounded-lg text-sm font-semibold disabled:opacity-50 cursor-pointer ${
                  suspendingUser.is_suspended
                    ? 'bg-accent hover:bg-accent-hover text-accent-fg'
                    : 'bg-danger hover:opacity-90 text-accent-fg'
                }`}
              >
                {savingSuspension
                  ? 'در حال اعمال…'
                  : suspendingUser.is_suspended
                    ? 'تأیید رفع تعلیق'
                    : 'تأیید تعلیق حساب'}
              </button>
              <button
                type="button"
                onClick={closeSuspendModal}
                disabled={savingSuspension}
                className="min-h-[42px] px-4 py-2 bg-subtle text-ink rounded-lg text-sm font-medium hover:opacity-90 disabled:opacity-50 cursor-pointer"
              >
                انصراف
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* Direct Moderator / User Invite modal */}
      {inviteOpen && (
        <Modal
          onClose={closeInviteModal}
          title="دعوت مستقیم ناظر یا همکار جدید"
          maxWidth="max-w-md"
        >
          <form onSubmit={handleSendInvite} className="p-6 space-y-4">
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
              <p className="text-[11px] text-ink-muted">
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
                onClick={closeInviteModal}
                disabled={sendingInvite}
                className="min-h-[42px] px-4 py-2 bg-subtle text-ink rounded-lg text-sm font-medium hover:opacity-90 disabled:opacity-50 cursor-pointer"
              >
                انصراف
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
