import { useState } from 'react';
import { ChevronLeft, ChevronRight, RefreshCw, Search, UserPlus } from 'lucide-react';
import { formatPersianNumber } from '../../utils/bilingual';
import type { AdminUserRow, AdminUserSortKey, AdminUsersResponse } from './adminActions';
import AdminUserListRow from './AdminUserListRow';
import {
  AdminInviteUserModal,
  AdminRoleChangeModal,
  AdminSuspendUserModal,
} from './AdminUserModals';

interface AdminUsersTabProps {
  currentUserId: string;
  data?: AdminUsersResponse;
  loading: boolean;
  isError: boolean;
  searchQuery: string;
  roleFilter: string;
  sortBy?: AdminUserSortKey;
  page?: number;
  pageSize?: number;
  onSearchChange: (val: string) => void;
  onRoleFilterChange: (val: string) => void;
  onSortChange?: (val: AdminUserSortKey) => void;
  onPageChange?: (page: number) => void;
  onRefetch: () => void;
  onRoleUpdated: () => void;
}

const ROLE_FILTER_ITEMS = [
  { key: 'all', label: 'همه' },
  { key: 'admin', label: 'مدیران' },
  { key: 'moderator', label: 'ناظران' },
  { key: 'contributor', label: 'مشارکت‌کنندگان' },
  { key: 'unverified', label: 'تأییدنشده' },
  { key: 'suspended', label: 'معلق‌شده‌ها' },
];

export const ADMIN_USERS_GRID_COLS =
  '@[820px]:grid-cols-[minmax(0,1.75fr)_88px_minmax(132px,0.9fr)_136px_196px]';

function UsersSkeleton() {
  return (
    <div
      role="status"
      aria-live="polite"
      className="@container divide-y divide-border border border-border rounded-xl bg-surface overflow-hidden"
    >
      {[1, 2, 3, 4, 5].map((i) => (
        <div
          key={i}
          className={`px-4 py-3.5 grid grid-cols-1 ${ADMIN_USERS_GRID_COLS} items-center gap-3`}
        >
          <div className="space-y-2 min-w-0">
            <div className="h-4 w-36 rounded bg-subtle animate-pulse" />
            <div className="h-3 w-48 rounded bg-subtle animate-pulse" />
          </div>
          <div className="hidden @[820px]:block h-3.5 w-14 rounded bg-subtle animate-pulse" />
          <div className="hidden @[820px]:block h-3.5 w-28 rounded bg-subtle animate-pulse" />
          <div className="hidden @[820px]:block space-y-1.5">
            <div className="h-3 w-24 rounded bg-subtle animate-pulse" />
            <div className="h-3 w-20 rounded bg-subtle animate-pulse" />
          </div>
          <div className="flex items-center gap-1.5">
            <div className="h-9 w-24 rounded-lg bg-subtle animate-pulse" />
            <div className="h-9 w-16 rounded-lg bg-subtle animate-pulse" />
          </div>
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
  sortBy = 'default',
  page = 1,
  pageSize = 50,
  onSearchChange,
  onRoleFilterChange,
  onSortChange,
  onPageChange,
  onRefetch,
  onRoleUpdated,
}: AdminUsersTabProps) {
  const [editingUser, setEditingUser] = useState<AdminUserRow | null>(null);
  const [suspendingUser, setSuspendingUser] = useState<AdminUserRow | null>(null);
  const [inviteOpen, setInviteOpen] = useState(false);

  const counts = data?.counts;
  const users = data?.users || [];
  const rawLength = users.length;
  const totalUsers = data?.total ?? rawLength;
  const totalPages = Math.max(1, Math.ceil(totalUsers / pageSize));
  const safePage = Math.min(Math.max(1, page), totalPages);
  const rangeStart = totalUsers === 0 ? 0 : (safePage - 1) * pageSize + 1;
  const rangeEnd = Math.min(totalUsers, (safePage - 1) * pageSize + rawLength);
  const recent7d = counts?.recent_7d ?? 0;
  const recent24h = counts?.recent_24h ?? 0;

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
            onChange={(e) => onSortChange?.(e.target.value as AdminUserSortKey)}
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
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          className="inline-flex items-center gap-1 p-1 bg-subtle rounded-lg overflow-x-auto max-w-full"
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

        {/* Quiet inline sign-up activity summary */}
        {recent7d > 0 && (
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-ink-muted tabular-nums">
            <span>
              عضویت‌های تازه:{' '}
              <strong className="text-success font-semibold">
                {formatPersianNumber(recent7d)} کاربر
              </strong>{' '}
              در ۷ روز اخیر
            </span>
            {recent24h > 0 && (
              <>
                <span aria-hidden="true" className="text-ink-muted">·</span>
                <span>{formatPersianNumber(recent24h)} در ۲۴ ساعت اخیر</span>
              </>
            )}
            {sortBy !== 'newest' && onSortChange && (
              <>
                <span aria-hidden="true" className="text-ink-muted">·</span>
                <button
                  type="button"
                  onClick={() => onSortChange('newest')}
                  className="text-accent font-semibold hover:underline cursor-pointer whitespace-nowrap"
                >
                  مرتب‌سازی بر اساس جدیدترین‌ها
                </button>
              </>
            )}
          </div>
        )}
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
        <div className="@container border border-border rounded-xl bg-surface overflow-hidden">
          <div
            className={`hidden @[820px]:grid ${ADMIN_USERS_GRID_COLS} items-center gap-3 px-4 py-3 border-b border-border bg-subtle/40 text-xs font-semibold text-ink-muted`}
            aria-hidden="true"
          >
            <span>کاربر</span>
            <span>نقش</span>
            <span>مشارکت‌ها</span>
            <span>عضویت / ورود</span>
            <span>اقدام</span>
          </div>

          <ul className="divide-y divide-border text-sm">
            {users.map((u) => (
              <AdminUserListRow
                key={u.user_id}
                user={u}
                currentUserId={currentUserId}
                gridColsClass={ADMIN_USERS_GRID_COLS}
                onEditRole={setEditingUser}
                onToggleSuspend={setSuspendingUser}
              />
            ))}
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

      {editingUser && (
        <AdminRoleChangeModal
          key={editingUser.user_id}
          user={editingUser}
          currentUserId={currentUserId}
          onClose={() => setEditingUser(null)}
          onUpdated={onRoleUpdated}
        />
      )}

      {suspendingUser && (
        <AdminSuspendUserModal
          key={suspendingUser.user_id}
          user={suspendingUser}
          onClose={() => setSuspendingUser(null)}
          onUpdated={onRoleUpdated}
        />
      )}

      {inviteOpen && (
        <AdminInviteUserModal
          onClose={() => setInviteOpen(false)}
          onInvited={onRoleUpdated}
        />
      )}
    </div>
  );
}
