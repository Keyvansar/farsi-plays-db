import {
  isAccountMigrationMissingError,
  requireSupabase,
} from '../account/accountActionHelpers';
import { DEFAULT_NOTIFICATION_PREFERENCES } from '../../utils/notifications';
import type {
  NotificationCategory,
  NotificationPreferences,
  NotificationsPageResponse,
  UserNotification,
} from '../../types';

export { isAccountMigrationMissingError as isNotificationsMigrationMissingError };

const VALID_CATEGORIES = new Set<NotificationCategory>([
  'contact_borrow',
  'moderation_outcome',
  'person_claim',
  'moderator_queue',
  'lending_reminder',
]);

export function normalizeNotificationRow(raw: unknown): UserNotification | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const id = typeof r.id === 'string' ? r.id : '';
  const userId = typeof r.user_id === 'string' ? r.user_id : '';
  const title = typeof r.title === 'string' ? r.title : '';
  const rawCategory = typeof r.category === 'string' ? r.category : '';
  if (!id || !userId || !title || !VALID_CATEGORIES.has(rawCategory as NotificationCategory)) {
    return null;
  }

  return {
    id,
    user_id: userId,
    category: rawCategory as NotificationCategory,
    event_type: typeof r.event_type === 'string' ? r.event_type : 'general',
    title,
    body: typeof r.body === 'string' ? r.body : null,
    action_url: typeof r.action_url === 'string' ? r.action_url : null,
    entity_type: typeof r.entity_type === 'string' ? r.entity_type : null,
    entity_id: typeof r.entity_id === 'string' ? r.entity_id : null,
    metadata:
      r.metadata && typeof r.metadata === 'object' && !Array.isArray(r.metadata)
        ? (r.metadata as Record<string, unknown>)
        : {},
    is_read: Boolean(r.is_read),
    read_at: typeof r.read_at === 'string' ? r.read_at : null,
    created_at: typeof r.created_at === 'string' ? r.created_at : new Date().toISOString(),
  };
}

function normalizePreferences(raw: unknown): NotificationPreferences {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_NOTIFICATION_PREFERENCES };
  const p = raw as Record<string, unknown>;
  return {
    contact_borrow: typeof p.contact_borrow === 'boolean' ? p.contact_borrow : true,
    moderation_outcome: typeof p.moderation_outcome === 'boolean' ? p.moderation_outcome : true,
    person_claim: typeof p.person_claim === 'boolean' ? p.person_claim : true,
    moderator_queue: typeof p.moderator_queue === 'boolean' ? p.moderator_queue : true,
    lending_reminder: typeof p.lending_reminder === 'boolean' ? p.lending_reminder : true,
    realtime_toasts: typeof p.realtime_toasts === 'boolean' ? p.realtime_toasts : true,
    updated_at: typeof p.updated_at === 'string' ? p.updated_at : null,
  };
}

export async function fetchMyNotifications(params?: {
  limit?: number;
  offset?: number;
  category?: NotificationCategory | null;
  unreadOnly?: boolean;
}): Promise<NotificationsPageResponse> {
  const client = requireSupabase();
  const { data, error } = await client.rpc('get_my_notifications', {
    p_limit: params?.limit ?? 20,
    p_offset: params?.offset ?? 0,
    p_category: params?.category ?? null,
    p_unread_only: Boolean(params?.unreadOnly),
  });
  if (error) throw error;

  const res = data as {
    success?: boolean;
    error?: string;
    items?: unknown[];
    unread_count?: number;
    scoped_unread_count?: number;
    total_count?: number;
    has_more?: boolean;
  } | null;

  if (!res?.success) {
    throw new Error(res?.error || 'خطا در دریافت اعلان‌ها');
  }

  const items = Array.isArray(res.items)
    ? res.items
        .map((row) => normalizeNotificationRow(row))
        .filter((row): row is UserNotification => row !== null)
    : [];

  return {
    success: true,
    items,
    unread_count: Number(res.unread_count) || 0,
    ...(typeof res.scoped_unread_count === 'number'
      ? { scoped_unread_count: Number(res.scoped_unread_count) || 0 }
      : {}),
    total_count: Number(res.total_count) || 0,
    has_more: Boolean(res.has_more),
  };
}

export async function syncLendingDueNotifications(): Promise<number> {
  const client = requireSupabase();
  const { data, error } = await client.rpc('sync_lending_due_notifications');
  if (error) throw error;
  const res = data as { success?: boolean; created_count?: number } | null;
  return res?.success ? Number(res.created_count) || 0 : 0;
}

export async function markNotificationRead(
  notificationId: string,
  isRead = true,
): Promise<{ notification_id: string; is_read: boolean; read_at: string | null; unread_count: number }> {
  const client = requireSupabase();
  const { data, error } = await client.rpc('mark_notification_read', {
    p_notification_id: notificationId,
    p_is_read: isRead,
  });
  if (error) throw error;
  const res = data as {
    success?: boolean;
    error?: string;
    notification_id?: string;
    is_read?: boolean;
    read_at?: string | null;
    unread_count?: number;
  } | null;

  if (!res?.success) {
    throw new Error(res?.error || 'خطا در به‌روزرسانی وضعیت اعلان');
  }

  return {
    notification_id: res.notification_id || notificationId,
    is_read: Boolean(res.is_read),
    read_at: res.read_at ?? null,
    unread_count: Number(res.unread_count) || 0,
  };
}

export async function markAllNotificationsRead(
  category?: NotificationCategory | null,
): Promise<{ updated_count: number; unread_count: number }> {
  const client = requireSupabase();
  const { data, error } = await client.rpc('mark_all_notifications_read', {
    p_category: category ?? null,
  });
  if (error) throw error;
  const res = data as {
    success?: boolean;
    error?: string;
    updated_count?: number;
    unread_count?: number;
  } | null;

  if (!res?.success) {
    throw new Error(res?.error || 'خطا در علامت‌گذاری اعلان‌ها');
  }

  return {
    updated_count: Number(res.updated_count) || 0,
    unread_count: Number(res.unread_count) || 0,
  };
}

export async function deleteNotification(
  notificationId: string,
): Promise<{ deleted: boolean; unread_count: number }> {
  const client = requireSupabase();
  const { data, error } = await client.rpc('delete_notification', {
    p_notification_id: notificationId,
  });
  if (error) throw error;
  const res = data as {
    success?: boolean;
    error?: string;
    deleted?: boolean;
    unread_count?: number;
  } | null;

  if (!res?.success) {
    throw new Error(res?.error || 'خطا در حذف اعلان');
  }

  return {
    deleted: Boolean(res.deleted),
    unread_count: Number(res.unread_count) || 0,
  };
}

export async function fetchNotificationPreferences(): Promise<NotificationPreferences> {
  const client = requireSupabase();
  const { data, error } = await client.rpc('get_notification_preferences');
  if (error) throw error;
  const res = data as {
    success?: boolean;
    error?: string;
    preferences?: unknown;
  } | null;

  if (!res?.success) {
    throw new Error(res?.error || 'خطا در دریافت تنظیمات اعلان‌ها');
  }

  return normalizePreferences(res.preferences);
}

export async function updateNotificationPreferences(
  patch: Partial<Omit<NotificationPreferences, 'updated_at'>>,
): Promise<NotificationPreferences> {
  const client = requireSupabase();
  const { data, error } = await client.rpc('update_notification_preferences', {
    p_contact_borrow: patch.contact_borrow ?? null,
    p_moderation_outcome: patch.moderation_outcome ?? null,
    p_person_claim: patch.person_claim ?? null,
    p_moderator_queue: patch.moderator_queue ?? null,
    p_lending_reminder: patch.lending_reminder ?? null,
    p_realtime_toasts: patch.realtime_toasts ?? null,
  });
  if (error) throw error;
  const res = data as {
    success?: boolean;
    error?: string;
    preferences?: unknown;
  } | null;

  if (!res?.success) {
    throw new Error(res?.error || 'خطا در ذخیرهٔ تنظیمات اعلان‌ها');
  }

  return normalizePreferences(res.preferences);
}
