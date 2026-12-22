import React, { useState } from 'react';
import { RefreshCw, Search, Shield } from 'lucide-react';
import { toast } from 'sonner';
import { formatPersianNumber } from '../../utils/bilingual';
import { extractErrorMessage } from '../../utils/formErrorUtils';
import Modal from '../ui/Modal';
import {
  ASSIGNABLE_ROLES,
  ROLE_LABELS_FA,
  ROLE_TEXT_CLASSES,
  setAdminUserRole,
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
  onSearchChange: (val: string) => void;
  onRoleFilterChange: (val: string) => void;
  onRefetch: () => void;
  onRoleUpdated: () => void;
}

const ROLE_FILTER_ITEMS = [
  { key: 'all', label: 'همه' },
  { key: 'admin', label: 'مدیران' },
  { key: 'moderator', label: 'ناظران' },
  { key: 'contributor', label: 'مشارکت‌کنندگان' },
];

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
  onSearchChange,
  onRoleFilterChange,
  onRefetch,
  onRoleUpdated,
}: AdminUsersTabProps) {
  const [editingUser, setEditingUser] = useState<AdminUserRow | null>(null);
  const [selectedRole, setSelectedRole] = useState<AssignableRole>('contributor');
  const [reason, setReason] = useState('');
  const [saving, setSaving] = useState(false);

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

  const counts = data?.counts;
  const users = data?.users || [];

  return (
    <div className="space-y-4">
      {/* Search & role segmented filter */}
      <div className="flex flex-col md:flex-row md:items-center gap-3">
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
            placeholder="جستجو بر اساس نام، ایمیل یا شهر…"
            aria-label="جستجو در کاربران"
            className="w-full min-h-[40px] ps-9 pe-3 py-1.5 rounded-lg border border-border-strong bg-canvas text-sm text-ink placeholder:text-ink-muted focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/25"
          />
        </div>

        <div
          className="flex items-center gap-1 p-1 bg-subtle rounded-lg overflow-x-auto shrink-0"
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
                className={`min-h-[40px] px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap transition-colors cursor-pointer tabular-nums ${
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
        <div className="border border-border rounded-xl bg-surface overflow-x-auto">
          <table className="w-full text-start border-collapse min-w-[680px]">
            <thead>
              <tr className="border-b border-border bg-subtle/40 text-xs font-semibold text-ink-muted">
                <th className="py-3 px-4 text-start">کاربر</th>
                <th className="py-3 px-3 text-start">نقش</th>
                <th className="py-3 px-3 text-start">مشارکت‌ها</th>
                <th className="py-3 px-3 text-start">عضویت</th>
                <th className="py-3 px-3 text-start">آخرین ورود</th>
                <th className="py-3 px-4 text-end">اقدام</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border text-sm">
              {users.map((u) => {
                const isSelf = u.user_id === currentUserId;
                return (
                  <tr key={u.user_id} className="hover:bg-subtle/35 transition-colors">
                    <td className="py-3 px-4">
                      <div className="font-semibold text-ink flex items-center gap-1.5">
                        <bdi>{u.display_name}</bdi>
                        {isSelf && (
                          <span className="text-xs font-normal text-ink-muted">(شما)</span>
                        )}
                      </div>
                      <div className="text-xs text-ink-muted break-all">
                        <bdi dir="ltr">{u.email}</bdi>
                        {u.city && (
                          <>
                            <span aria-hidden="true" className="mx-1.5 text-border-strong">·</span>
                            <span>{u.city}</span>
                          </>
                        )}
                      </div>
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap">
                      <span className={`text-xs ${ROLE_TEXT_CLASSES[u.role] || 'text-ink-muted'}`}>
                        {ROLE_LABELS_FA[u.role] || u.role}
                      </span>
                    </td>
                    <td className="py-3 px-3 text-xs text-ink-muted tabular-nums whitespace-nowrap">
                      <span>{formatPersianNumber(u.submissions_total)} درخواست</span>
                      <span aria-hidden="true" className="mx-1.5 text-border-strong">·</span>
                      <span>{formatPersianNumber(u.edits_total)} ویرایش</span>
                      {u.approved_claims > 0 && (
                        <>
                          <span aria-hidden="true" className="mx-1.5 text-border-strong">·</span>
                          <span className="text-success font-medium">
                            {formatPersianNumber(u.approved_claims)} پروفایل متصل
                          </span>
                        </>
                      )}
                    </td>
                    <td className="py-3 px-3 text-xs text-ink-muted tabular-nums whitespace-nowrap">
                      {u.created_at ? new Date(u.created_at).toLocaleDateString('fa-IR') : '—'}
                    </td>
                    <td className="py-3 px-3 text-xs text-ink-muted tabular-nums whitespace-nowrap">
                      {u.last_sign_in_at ? new Date(u.last_sign_in_at).toLocaleDateString('fa-IR') : '—'}
                    </td>
                    <td className="py-3 px-4 text-end whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => openRoleModal(u)}
                        className="min-h-[40px] px-3.5 py-1.5 rounded-lg border border-border-strong bg-surface text-xs font-semibold text-ink hover:border-accent hover:text-accent inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Shield className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
                        <span>تغییر نقش</span>
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {data && users.length > 0 && (
        <p className="text-xs text-ink-muted tabular-nums">
          نمایش {formatPersianNumber(users.length)} از {formatPersianNumber(data.total)} کاربر
        </p>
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
              <p>
                ایمیل: <bdi dir="ltr" className="text-ink font-medium">{editingUser.email}</bdi>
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
                  برای جلوگیری از قفل‌شدن صفحهٔ مدیریت، کاهش نقش خودتان غیرفعال است.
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
    </div>
  );
}
