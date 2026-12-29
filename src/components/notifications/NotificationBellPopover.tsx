import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Bell, CheckCheck, Loader2, RefreshCw, Settings } from 'lucide-react';
import {
  useNotificationMutations,
  useNotificationPopoverFeed,
} from '../../hooks/useNotifications';
import { isNotificationsMigrationMissingError } from './notificationActions';
import {
  formatUnreadBadgeCount,
  resolveNotificationActionUrl,
} from '../../utils/notifications';
import { formatPersianNumber } from '../../utils/bilingual';
import { shouldCloseOnContainerBlur } from '../../utils/menuKeyboard';
import NotificationRow from './NotificationRow';
import type { UserNotification } from '../../types';

export interface NotificationBellPopoverProps {
  userId: string;
  isHomePage: boolean;
  open: boolean;
  onClose: () => void;
  onToggle: () => void;
}

export default function NotificationBellPopover({
  userId,
  isHomePage,
  open,
  onClose,
  onToggle,
}: NotificationBellPopoverProps) {
  const navigate = useNavigate();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const buttonRef = useRef<HTMLButtonElement | null>(null);
  const prevUnreadCountRef = useRef<number | null>(null);
  const [filterMode, setFilterMode] = useState<'all' | 'unread'>('all');
  const [chimeCount, setChimeCount] = useState(0);

  const feedQuery = useNotificationPopoverFeed(userId);
  const { markReadMutation, markAllReadMutation } = useNotificationMutations(userId);

  const migrationMissing =
    feedQuery.isError && isNotificationsMigrationMissingError(feedQuery.error);
  const items = useMemo(() => feedQuery.data?.items || [], [feedQuery.data?.items]);
  const unreadCount = feedQuery.data?.unread_count || 0;
  const badgeText = formatUnreadBadgeCount(unreadCount);

  // Trigger a single subtle bell chime only when unreadCount increases after initial load
  useEffect(() => {
    if (feedQuery.isLoading) return;
    if (prevUnreadCountRef.current !== null && unreadCount > prevUnreadCountRef.current) {
      setChimeCount((prev) => prev + 1);
    }
    prevUnreadCountRef.current = unreadCount;
  }, [feedQuery.isLoading, unreadCount]);

  const visibleItems = useMemo(() => {
    const filtered = filterMode === 'unread' ? items.filter((item) => !item.is_read) : items;
    return filtered.slice(0, 8);
  }, [filterMode, items]);

  const { unreadVisible, readVisible, showGroupedSplit } = useMemo(() => {
    const unreadList = visibleItems.filter((item) => !item.is_read);
    const readList = visibleItems.filter((item) => item.is_read);
    return {
      unreadVisible: unreadList,
      readVisible: readList,
      showGroupedSplit:
        filterMode === 'all' && unreadList.length > 0 && readList.length > 0,
    };
  }, [filterMode, visibleItems]);

  useEffect(() => {
    if (!open) return;

    const handlePointerDown = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        onClose();
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        onClose();
        buttonRef.current?.focus();
      }
    };

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown, true);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown, true);
    };
  }, [open, onClose]);

  const handleOpenNotification = (notification: UserNotification) => {
    if (!notification.is_read) {
      markReadMutation.mutate({ id: notification.id, isRead: true });
    }
    onClose();
    navigate(resolveNotificationActionUrl(notification));
  };

  const handleToggleRead = (notification: UserNotification) => {
    markReadMutation.mutate({ id: notification.id, isRead: !notification.is_read });
  };

  const bellAriaLabel =
    unreadCount > 0
      ? `اعلان‌ها (${formatPersianNumber(unreadCount)} خوانده‌نشده)`
      : 'اعلان‌ها';

  return (
    <div
      ref={containerRef}
      className="relative"
      onBlur={(event) => {
        if (open && shouldCloseOnContainerBlur(containerRef.current, event.relatedTarget)) {
          onClose();
        }
      }}
    >
      <button
        ref={buttonRef}
        type="button"
        onClick={onToggle}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls="notifications-popover-panel"
        aria-label={bellAriaLabel}
        title={bellAriaLabel}
        className={`relative w-11 h-11 sm:w-9 sm:h-9 inline-flex items-center justify-center rounded-lg border transition-colors duration-150 active:scale-95 cursor-pointer shrink-0 ${
          open
            ? 'bg-accent-soft border-accent/40 text-accent'
            : unreadCount > 0
              ? isHomePage
                ? 'border-accent/25 bg-accent-soft/45 text-accent hover:bg-accent-soft/75'
                : 'border-accent/35 bg-surface text-accent hover:border-accent/60 hover:bg-accent-soft/40'
              : isHomePage
                ? 'border-transparent text-ink-muted hover:text-ink hover:bg-subtle/70'
                : 'border-border bg-surface text-ink-muted hover:text-accent hover:border-border-strong'
        }`}
      >
        <Bell
          key={chimeCount}
          className={`w-4 h-4 ${chimeCount > 0 ? 'notification-bell-chime' : ''}`}
          strokeWidth={unreadCount > 0 ? 2 : 1.75}
          aria-hidden="true"
        />
        {badgeText && (
          <span
            key={badgeText}
            aria-hidden="true"
            className="notification-badge-pop absolute -top-1.5 -start-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-danger text-white text-[10px] font-bold leading-none inline-flex items-center justify-center tabular-nums ring-2 ring-elevated shadow-xs"
          >
            {badgeText}
          </span>
        )}
      </button>

      <section
        id="notifications-popover-panel"
        role="dialog"
        aria-label="فهرست اعلان‌ها"
        data-open={open ? 'true' : 'false'}
        aria-hidden={!open}
        inert={!open}
        dir="rtl"
        className="dropdown-menu-panel fixed inset-x-3 top-[66px] sm:inset-x-auto sm:top-auto sm:absolute sm:end-0 sm:mt-1.5 sm:w-[400px] rounded-xl border border-border bg-elevated shadow-xl z-50 overflow-hidden"
      >
        {/* Header */}
        <div className="px-3.5 py-3 border-b border-border flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <h2 className="text-sm font-bold text-ink">اعلان‌ها</h2>
            {unreadCount > 0 && (
              <span className="text-xs font-semibold text-accent tabular-nums">
                ({formatPersianNumber(unreadCount)} خوانده‌نشده)
              </span>
            )}
          </div>

          {!migrationMissing && (
            <button
              type="button"
              disabled={unreadCount === 0 || markAllReadMutation.isPending}
              onClick={() => markAllReadMutation.mutate(null)}
              className={`min-h-[44px] sm:min-h-[34px] px-2.5 py-1 rounded-lg text-xs font-semibold inline-flex items-center gap-1 transition-all duration-150 whitespace-nowrap shrink-0 ${
                unreadCount > 0
                  ? 'text-accent hover:bg-accent-soft/75 active:scale-95 cursor-pointer disabled:opacity-50'
                  : 'text-ink-muted opacity-55 cursor-not-allowed'
              }`}
            >
              {markAllReadMutation.isPending ? (
                <Loader2 className="w-3.5 h-3.5 shrink-0 animate-spin" strokeWidth={2} aria-hidden="true" />
              ) : (
                <CheckCheck className="w-3.5 h-3.5 shrink-0" strokeWidth={2} aria-hidden="true" />
              )}
              <span>{markAllReadMutation.isPending ? 'در حال ثبت…' : 'خواندن همه'}</span>
            </button>
          )}
        </div>

        {/* Filter toggle */}
        {!migrationMissing && (
          <div className="px-3.5 py-2 border-b border-border bg-subtle/40 dark:bg-canvas/40 flex items-center justify-between gap-2">
            <div
              role="group"
              aria-label="فیلتر وضعیت اعلان‌ها"
              className="inline-flex items-center gap-1 p-0.5 rounded-lg bg-surface dark:bg-canvas/70 border border-border"
            >
              <button
                type="button"
                aria-pressed={filterMode === 'all'}
                onClick={() => setFilterMode('all')}
                className={`min-h-[44px] sm:min-h-[32px] px-2.5 py-1 rounded-md text-xs font-semibold transition-colors duration-150 cursor-pointer whitespace-nowrap ${
                  filterMode === 'all'
                    ? 'bg-accent-soft text-accent'
                    : 'text-ink-muted hover:text-ink'
                }`}
              >
                همه
              </button>
              <button
                type="button"
                aria-pressed={filterMode === 'unread'}
                onClick={() => setFilterMode('unread')}
                className={`min-h-[44px] sm:min-h-[32px] px-2.5 py-1 rounded-md text-xs font-semibold transition-colors duration-150 cursor-pointer whitespace-nowrap tabular-nums ${
                  filterMode === 'unread'
                    ? 'bg-accent-soft text-accent'
                    : 'text-ink-muted hover:text-ink'
                }`}
              >
                خوانده‌نشده
                {unreadCount > 0 ? ` (${formatPersianNumber(unreadCount)})` : ''}
              </button>
            </div>

            <Link
              to="/account?tab=notifications&view=preferences"
              onClick={onClose}
              aria-label="تنظیمات اعلان‌ها"
              title="تنظیمات اعلان‌ها"
              className="w-11 h-11 sm:w-8 sm:h-8 inline-flex items-center justify-center rounded-lg text-ink-muted hover:text-ink hover:bg-surface transition-colors duration-150"
            >
              <Settings className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
            </Link>
          </div>
        )}

        {/* Body */}
        <div className="max-h-[min(60dvh,420px)] overflow-y-auto overscroll-contain">
          {feedQuery.isLoading ? (
            <div
              className="p-3.5 space-y-2.5"
              aria-busy="true"
              aria-label="در حال بارگذاری اعلان‌ها"
            >
              {[0, 1, 2].map((idx) => (
                <div key={idx} className="flex items-start gap-2.5 py-1.5">
                  <div className="w-8 h-8 rounded-lg bg-subtle animate-pulse shrink-0" />
                  <div className="flex-1 space-y-1.5">
                    <div className="h-3.5 w-3/4 rounded bg-subtle animate-pulse" />
                    <div className="h-3 w-full rounded bg-subtle animate-pulse" />
                  </div>
                </div>
              ))}
            </div>
          ) : migrationMissing ? (
            <div className="px-4 py-8 text-center space-y-2">
              <p className="text-sm font-semibold text-ink">
                سیستم اعلان‌ها در انتظار به‌روزرسانی پایگاه داده
              </p>
              <p className="text-xs text-ink-muted leading-relaxed">
                پس از اعمال مایگریشن جدید سوپابیس، اعلان‌های لحظه‌ای به‌طور خودکار در اینجا نمایش داده می‌شوند.
              </p>
            </div>
          ) : feedQuery.isError ? (
            <div className="px-4 py-8 text-center space-y-3">
              <p className="text-xs text-danger">در دریافت اعلان‌ها خطایی رخ داد.</p>
              <button
                type="button"
                onClick={() => void feedQuery.refetch()}
                className="min-h-[36px] px-3 py-1.5 rounded-lg border border-border-strong bg-surface text-xs font-semibold text-ink hover:border-accent hover:text-accent inline-flex items-center gap-1.5 cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
                <span>تلاش مجدد</span>
              </button>
            </div>
          ) : visibleItems.length === 0 ? (
            <div className="px-4 py-10 text-center space-y-1.5">
              <p className="text-sm font-semibold text-ink">
                {filterMode === 'unread'
                  ? 'اعلان خوانده‌نشده‌ای ندارید'
                  : 'هنوز اعلانی ثبت نشده است'}
              </p>
              <p className="text-xs text-ink-muted leading-relaxed">
                پاسخ درخواست‌های تماس و امانت، نتیجهٔ بررسی مشارکت‌ها و یادآوری‌های امانت اینجا نمایش داده می‌شوند.
              </p>
            </div>
          ) : showGroupedSplit ? (
            <div key={`${open ? 'open' : 'closed'}-${filterMode}`}>
              <div className="px-3.5 py-1.5 bg-accent-soft/35 dark:bg-accent-soft/15 border-b border-border flex items-center justify-between text-[11px] font-bold text-accent tabular-nums">
                <span>خوانده‌نشده</span>
                <span>{formatPersianNumber(unreadVisible.length)}</span>
              </div>
              <ul className="notification-list-stage divide-y divide-border">
                {unreadVisible.map((notification) => (
                  <NotificationRow
                    key={notification.id}
                    notification={notification}
                    compact
                    isBusy={markReadMutation.isPending}
                    onOpen={handleOpenNotification}
                    onToggleRead={handleToggleRead}
                  />
                ))}
              </ul>

              <div className="px-3.5 py-1.5 bg-subtle/60 dark:bg-canvas/55 border-y border-border flex items-center justify-between text-[11px] font-semibold text-ink-muted tabular-nums">
                <span>خوانده‌شده</span>
                <span>{formatPersianNumber(readVisible.length)}</span>
              </div>
              <ul className="notification-list-stage divide-y divide-border">
                {readVisible.map((notification) => (
                  <NotificationRow
                    key={notification.id}
                    notification={notification}
                    compact
                    isBusy={markReadMutation.isPending}
                    onOpen={handleOpenNotification}
                    onToggleRead={handleToggleRead}
                  />
                ))}
              </ul>
            </div>
          ) : (
            <ul
              key={`${open ? 'open' : 'closed'}-${filterMode}`}
              className="notification-list-stage divide-y divide-border"
            >
              {visibleItems.map((notification) => (
                <NotificationRow
                  key={notification.id}
                  notification={notification}
                  compact
                  isBusy={markReadMutation.isPending}
                  onOpen={handleOpenNotification}
                  onToggleRead={handleToggleRead}
                />
              ))}
            </ul>
          )}
        </div>

        {/* Footer */}
        <div className="px-3.5 py-2.5 border-t border-border bg-subtle/40 dark:bg-canvas/40 flex items-center justify-between gap-2">
          <Link
            to="/account?tab=notifications"
            onClick={onClose}
            className="text-xs font-semibold text-accent hover:underline py-1"
          >
            مشاهدهٔ همهٔ اعلان‌ها
          </Link>
          <Link
            to="/account?tab=notifications&view=preferences"
            onClick={onClose}
            className="text-xs font-medium text-ink-muted hover:text-ink py-1"
          >
            مدیریت دسته‌ها
          </Link>
        </div>
      </section>
    </div>
  );
}
