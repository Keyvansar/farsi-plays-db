import React from 'react';
import {
  Check,
  Clock,
  FileCheck2,
  Mail,
  MailOpen,
  MessageSquarePlus,
  ShieldAlert,
  Trash2,
  UserCheck,
  UserPlus,
} from 'lucide-react';
import {
  formatRelativePersianTime,
  getNotificationCategoryLabel,
} from '../../utils/notifications';
import type { NotificationCategory, UserNotification } from '../../types';

function getCategoryIconWellClass(
  category: NotificationCategory,
  eventType: string,
  unread: boolean,
): string {
  if (!unread) {
    return 'bg-subtle/80 dark:bg-canvas/55 border-border text-ink-muted';
  }
  if (eventType === 'new_user_signup') {
    return 'bg-success-soft border-success/35 dark:border-success/45 text-success';
  }
  switch (category) {
    case 'contact_borrow':
    case 'person_claim':
      return 'bg-accent-soft border-accent/35 dark:border-accent/45 text-accent';
    case 'moderation_outcome':
      return 'bg-success-soft border-success/35 dark:border-success/45 text-success';
    case 'lending_reminder':
      return 'bg-warning-soft border-warning/35 dark:border-warning/45 text-warning';
    case 'moderator_queue':
      return 'bg-danger-soft border-danger/35 dark:border-danger/45 text-danger';
  }
}

function getCategoryAccentTextClass(category: NotificationCategory, eventType: string): string {
  if (eventType === 'new_user_signup') {
    return 'text-success';
  }
  switch (category) {
    case 'contact_borrow':
    case 'person_claim':
      return 'text-accent';
    case 'moderation_outcome':
      return 'text-success';
    case 'lending_reminder':
      return 'text-warning';
    case 'moderator_queue':
      return 'text-danger';
  }
}

function CategoryIcon({
  category,
  eventType,
  unread,
}: {
  category: NotificationCategory;
  eventType: string;
  unread: boolean;
}) {
  const baseClass = 'w-4 h-4 shrink-0 transition-transform duration-150 group-hover:scale-105';
  const strokeWidth = unread ? 2 : 1.65;
  if (eventType === 'site_feedback_submitted' || eventType === 'site_feedback_updated') {
    return <MessageSquarePlus className={baseClass} strokeWidth={strokeWidth} aria-hidden="true" />;
  }
  if (eventType === 'new_user_signup') {
    return <UserPlus className={baseClass} strokeWidth={strokeWidth} aria-hidden="true" />;
  }
  switch (category) {
    case 'contact_borrow':
      return <Mail className={baseClass} strokeWidth={strokeWidth} aria-hidden="true" />;
    case 'moderation_outcome':
      return <FileCheck2 className={baseClass} strokeWidth={strokeWidth} aria-hidden="true" />;
    case 'person_claim':
      return <UserCheck className={baseClass} strokeWidth={strokeWidth} aria-hidden="true" />;
    case 'lending_reminder':
      return <Clock className={baseClass} strokeWidth={strokeWidth} aria-hidden="true" />;
    case 'moderator_queue':
      return <ShieldAlert className={baseClass} strokeWidth={strokeWidth} aria-hidden="true" />;
  }
}

export interface NotificationRowProps {
  notification: UserNotification;
  compact?: boolean;
  isBusy?: boolean;
  onOpen: (notification: UserNotification) => void;
  onToggleRead: (notification: UserNotification) => void;
  onDelete?: (notification: UserNotification) => void;
}

export default function NotificationRow({
  notification,
  compact = false,
  isBusy = false,
  onOpen,
  onToggleRead,
  onDelete,
}: NotificationRowProps) {
  const categoryLabel = getNotificationCategoryLabel(notification.category);
  const relativeTime = formatRelativePersianTime(notification.created_at);
  const unread = !notification.is_read;

  return (
    <li
      data-unread={unread ? 'true' : 'false'}
      className={`notification-row-item notification-row-surface group flex items-start justify-between gap-2.5 ${
        compact ? 'px-3.5 py-2.5' : 'px-4 py-3.5'
      } ${
        unread
          ? 'bg-accent-soft/55 dark:bg-accent-soft/30 hover:bg-accent-soft/80 dark:hover:bg-accent-soft/45'
          : 'bg-transparent hover:bg-subtle/75 dark:hover:bg-subtle/45'
      }`}
    >
      <button
        type="button"
        onClick={() => onOpen(notification)}
        className="flex items-start gap-2.5 min-w-0 flex-1 text-start cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent rounded-lg"
      >
        <span
          className={`w-8 h-8 rounded-lg border flex items-center justify-center shrink-0 mt-0.5 transition-colors duration-180 ${getCategoryIconWellClass(
            notification.category,
            notification.event_type,
            unread,
          )}`}
        >
          <CategoryIcon
            category={notification.category}
            eventType={notification.event_type}
            unread={unread}
          />
        </span>

        <span className="min-w-0 flex-1 block space-y-0.5">
          <span className="flex items-baseline gap-1.5 flex-wrap">
            <span
              className={`text-sm leading-snug transition-colors duration-180 ${
                unread
                  ? 'font-bold text-ink'
                  : 'font-medium text-ink-muted group-hover:text-ink'
              }`}
            >
              <bdi>{notification.title}</bdi>
            </span>
            {unread && (
              <span
                className={`text-[11px] font-bold shrink-0 ${getCategoryAccentTextClass(
                  notification.category,
                  notification.event_type,
                )}`}
              >
                · جدید
              </span>
            )}
          </span>

          {notification.body && (
            <span
              className={`block text-xs leading-relaxed transition-colors duration-180 ${
                unread ? 'text-ink' : 'text-ink-muted'
              } ${compact ? 'line-clamp-2' : ''}`}
            >
              <bdi>{notification.body}</bdi>
            </span>
          )}

          <span className="flex items-center gap-1.5 text-[11px] text-ink-muted tabular-nums pt-0.5">
            <span className={unread ? 'font-semibold text-ink' : 'text-ink-muted'}>
              {categoryLabel}
            </span>
            {relativeTime && (
              <>
                <span aria-hidden="true">·</span>
                <time dateTime={notification.created_at}>{relativeTime}</time>
              </>
            )}
          </span>
        </span>
      </button>

      <div className="flex items-center gap-1 shrink-0 pt-0.5">
        <button
          type="button"
          disabled={isBusy}
          onClick={() => onToggleRead(notification)}
          aria-label={
            unread ? 'علامت‌گذاری به‌عنوان خوانده‌شده' : 'علامت‌گذاری به‌عنوان خوانده‌نشده'
          }
          title={unread ? 'علامت‌گذاری به‌عنوان خوانده‌شده' : 'بازگرداندن به خوانده‌نشده'}
          className={`w-11 h-11 sm:w-8 sm:h-8 inline-flex items-center justify-center rounded-lg transition-all duration-150 active:scale-95 cursor-pointer disabled:opacity-50 ${
            unread
              ? 'text-accent bg-surface/80 dark:bg-elevated/80 border border-accent/25 hover:bg-accent hover:text-accent-fg hover:border-accent'
              : 'text-ink-muted sm:opacity-65 sm:group-hover:opacity-100 sm:focus-visible:opacity-100 hover:text-accent hover:bg-surface dark:hover:bg-elevated'
          }`}
        >
          {unread ? (
            <Check className="w-4 h-4" strokeWidth={2.1} aria-hidden="true" />
          ) : (
            <MailOpen className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
          )}
        </button>

        {!compact && onDelete && (
          <button
            type="button"
            disabled={isBusy}
            onClick={() => onDelete(notification)}
            aria-label="حذف اعلان"
            title="حذف اعلان"
            className="w-11 h-11 sm:w-8 sm:h-8 inline-flex items-center justify-center rounded-lg text-ink-muted sm:opacity-65 sm:group-hover:opacity-100 sm:focus-visible:opacity-100 hover:text-danger hover:bg-danger-soft/60 transition-all duration-150 active:scale-95 cursor-pointer disabled:opacity-50"
          >
            <Trash2 className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
          </button>
        )}
      </div>
    </li>
  );
}
