import { formatPersianNumber } from './bilingual';
import { formatJalaliDate, parseIsoDateParts } from './jalaliDate';
import type { NotificationCategory, NotificationPreferences, UserNotification } from '../types';

export interface NotificationCategoryMeta {
  id: NotificationCategory;
  label: string;
  shortLabel: string;
  description: string;
  moderatorOnly?: boolean;
}

export const NOTIFICATION_CATEGORIES: readonly NotificationCategoryMeta[] = [
  {
    id: 'contact_borrow',
    label: 'تماس و امانت',
    shortLabel: 'تماس و امانت',
    description: 'درخواست‌های جدید تماس یا امانت نسخه و پاسخ به درخواست‌های ارسالی شما.',
  },
  {
    id: 'moderation_outcome',
    label: 'بررسی مشارکت‌ها',
    shortLabel: 'مشارکت‌ها',
    description: 'نتیجهٔ تأیید یا رد نمایشنامه‌ها، پیشنهادهای ویرایش و گزارش‌های خطای ارسالی شما.',
  },
  {
    id: 'person_claim',
    label: 'اتصال پروفایل',
    shortLabel: 'پروفایل هنری',
    description: 'تأیید یا رد درخواست اتصال حساب شما به صفحهٔ نمایشنامه‌نویس، مترجم یا کارگردان.',
  },
  {
    id: 'lending_reminder',
    label: 'یادآوری امانت',
    shortLabel: 'امانت‌ها',
    description: 'یادآوری نزدیک شدن یا گذشتن موعد بازگشت نسخه‌های امانت‌داده‌شده در کتابخانهٔ شما.',
  },
  {
    id: 'moderator_queue',
    label: 'صف نظارت',
    shortLabel: 'صف نظارت',
    description: 'ثبت مورد جدید در کارتابل بررسی، عضویت کاربران تازه، پیشنهادها و بازخوردها، درخواست‌های اتصال پروفایل و آثار پنهان‌شده.',
    moderatorOnly: true,
  },
] as const;

export const DEFAULT_NOTIFICATION_PREFERENCES: NotificationPreferences = {
  contact_borrow: true,
  moderation_outcome: true,
  person_claim: true,
  moderator_queue: true,
  lending_reminder: true,
  realtime_toasts: true,
  updated_at: null,
};

const CATEGORY_MAP = new Map<NotificationCategory, NotificationCategoryMeta>(
  NOTIFICATION_CATEGORIES.map((item) => [item.id, item]),
);

const SAFE_INTERNAL_PATH_RE = /^\/[a-zA-Z0-9/_?&=%.-]*$/;

export function isSafeNotificationPath(path: string | null | undefined): path is string {
  if (!path) return false;
  const trimmed = path.trim();
  if (!trimmed || trimmed.startsWith('//') || trimmed.length > 300) return false;
  return SAFE_INTERNAL_PATH_RE.test(trimmed);
}

export function resolveNotificationActionUrl(notification: Pick<UserNotification, 'action_url' | 'category'>): string {
  if (isSafeNotificationPath(notification.action_url)) {
    return notification.action_url.trim();
  }
  switch (notification.category) {
    case 'contact_borrow':
      return '/account?tab=contacts';
    case 'moderation_outcome':
      return '/account?tab=contributions';
    case 'person_claim':
      return '/account?tab=profile';
    case 'moderator_queue':
      return '/moderate';
    case 'lending_reminder':
      return '/library?tab=lending';
    default:
      return '/account?tab=notifications';
  }
}

export function getNotificationCategoryLabel(category: NotificationCategory): string {
  return CATEGORY_MAP.get(category)?.label || 'اعلان';
}

export function formatUnreadBadgeCount(count: number): string {
  if (!Number.isFinite(count) || count <= 0) return '';
  if (count > 99) return '+۹۹';
  return formatPersianNumber(Math.floor(count), { grouping: false });
}

export function formatRelativePersianTime(iso: string | null | undefined, now = new Date()): string {
  if (!iso) return '';
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return '';

  const diffSeconds = Math.floor((now.getTime() - parsed.getTime()) / 1000);
  if (diffSeconds < 60) return 'لحظاتی پیش';

  const diffMinutes = Math.floor(diffSeconds / 60);
  if (diffMinutes < 60) {
    return `${formatPersianNumber(diffMinutes, { grouping: false })} دقیقه پیش`;
  }

  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) {
    return `${formatPersianNumber(diffHours, { grouping: false })} ساعت پیش`;
  }

  const diffDays = Math.floor(diffHours / 24);
  if (diffDays === 1) return 'دیروز';
  if (diffDays < 7) {
    return `${formatPersianNumber(diffDays, { grouping: false })} روز پیش`;
  }

  return formatJalaliDate(iso, 'short') || '';
}

export type LendingDueState =
  | { kind: 'none' }
  | { kind: 'overdue'; daysOverdue: number; label: string }
  | { kind: 'due_soon'; daysRemaining: number; label: string }
  | { kind: 'scheduled'; daysRemaining: number; label: string };

export function getLendingDueState(
  lendingDueAt: string | null | undefined,
  now = new Date(),
): LendingDueState {
  const parts = parseIsoDateParts(lendingDueAt);
  if (!parts) return { kind: 'none' };

  const dueUtc = Date.UTC(parts.gy, parts.gm - 1, parts.gd);
  const todayUtc = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  const diffDays = Math.round((dueUtc - todayUtc) / 86_400_000);
  const jalaliShort = formatJalaliDate(lendingDueAt, 'short');

  if (diffDays < 0) {
    const overdue = Math.abs(diffDays);
    return {
      kind: 'overdue',
      daysOverdue: overdue,
      label: `${formatPersianNumber(overdue, { grouping: false })} روز گذشته از موعد (${jalaliShort})`,
    };
  }
  if (diffDays === 0) {
    return {
      kind: 'due_soon',
      daysRemaining: 0,
      label: `موعد بازگشت امروز (${jalaliShort})`,
    };
  }
  if (diffDays <= 3) {
    return {
      kind: 'due_soon',
      daysRemaining: diffDays,
      label: `${formatPersianNumber(diffDays, { grouping: false })} روز تا موعد بازگشت (${jalaliShort})`,
    };
  }
  return {
    kind: 'scheduled',
    daysRemaining: diffDays,
    label: `موعد بازگشت: ${jalaliShort}`,
  };
}

/**
 * Idempotent upsert of an incoming Realtime notification into an ordered list.
 */
export function upsertNotificationInList(
  items: UserNotification[],
  incoming: UserNotification,
  maxItems?: number,
): UserNotification[] {
  const existingIdx = items.findIndex((item) => item.id === incoming.id);
  let next: UserNotification[];
  if (existingIdx >= 0) {
    next = [...items];
    next[existingIdx] = incoming;
  } else {
    next = [incoming, ...items];
  }
  next.sort((a, b) => {
    const timeDiff = new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
    if (timeDiff !== 0) return timeDiff;
    return b.id.localeCompare(a.id);
  });
  return typeof maxItems === 'number' ? next.slice(0, maxItems) : next;
}
