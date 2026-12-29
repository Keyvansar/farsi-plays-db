import { useEffect, useRef } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { supabase } from '../lib/supabase';
import { notificationKeys, rollbackQuerySnapshots } from '../lib/queryKeys';
import {
  deleteNotification,
  fetchMyNotifications,
  fetchNotificationPreferences,
  isNotificationsMigrationMissingError,
  markAllNotificationsRead,
  markNotificationRead,
  normalizeNotificationRow,
  syncLendingDueNotifications,
  updateNotificationPreferences,
} from '../components/notifications/notificationActions';
import {
  DEFAULT_NOTIFICATION_PREFERENCES,
  getNotificationCategoryLabel,
  resolveNotificationActionUrl,
  upsertNotificationInList,
} from '../utils/notifications';
import { formatPersianNumber } from '../utils/bilingual';
import { extractErrorMessage } from '../utils/formErrorUtils';
import type {
  NotificationCategory,
  NotificationPreferences,
  NotificationsPageResponse,
} from '../types';

const POPOVER_LIMIT = 12;

export function useNotificationPopoverFeed(userId?: string | null) {
  return useQuery({
    queryKey: notificationKeys.popover(userId),
    queryFn: () => fetchMyNotifications({ limit: POPOVER_LIMIT, offset: 0 }),
    enabled: Boolean(userId && supabase),
    staleTime: 25 * 1000,
    retry: (count, err) => !isNotificationsMigrationMissingError(err) && count < 1,
  });
}

export function useNotificationInbox(
  userId?: string | null,
  options?: {
    category?: NotificationCategory | null;
    unreadOnly?: boolean;
    limit?: number;
  },
) {
  const category = options?.category ?? null;
  const unreadOnly = Boolean(options?.unreadOnly);
  const limit = options?.limit ?? 20;

  return useQuery({
    queryKey: [...notificationKeys.feed(userId, category, unreadOnly), limit] as const,
    queryFn: () =>
      fetchMyNotifications({
        limit,
        offset: 0,
        category,
        unreadOnly,
      }),
    enabled: Boolean(userId && supabase),
    staleTime: 20 * 1000,
    retry: (count, err) => !isNotificationsMigrationMissingError(err) && count < 1,
  });
}

export function useNotificationPreferences(userId?: string | null) {
  return useQuery({
    queryKey: notificationKeys.preferences(userId),
    queryFn: fetchNotificationPreferences,
    enabled: Boolean(userId && supabase),
    staleTime: 60 * 1000,
    retry: (count, err) => !isNotificationsMigrationMissingError(err) && count < 1,
  });
}

/**
 * Keeps the authenticated user's notifications in sync via Supabase Realtime
 * Postgres Changes and triggers an idempotent lending-due reminder sync once per session.
 */
export function useNotificationRealtime(
  userId: string | null | undefined,
  onNavigate?: (path: string) => void,
) {
  const queryClient = useQueryClient();
  const seenToastIdsRef = useRef<Set<string>>(new Set());
  const syncedLendingForUserRef = useRef<string | null>(null);
  const onNavigateRef = useRef(onNavigate);

  useEffect(() => {
    onNavigateRef.current = onNavigate;
  }, [onNavigate]);

  // Hydrate notification preferences and run idempotent lending reminder sync once per signed-in user
  useEffect(() => {
    seenToastIdsRef.current.clear();
    if (!userId || !supabase) {
      syncedLendingForUserRef.current = null;
      return;
    }

    void queryClient
      .prefetchQuery({
        queryKey: notificationKeys.preferences(userId),
        queryFn: fetchNotificationPreferences,
        staleTime: 60 * 1000,
      })
      .catch(() => {
        // Silently degrade if migration has not yet been applied
      });

    if (syncedLendingForUserRef.current === userId) return;
    syncedLendingForUserRef.current = userId;

    void syncLendingDueNotifications()
      .then((createdCount) => {
        if (createdCount > 0) {
          void queryClient.invalidateQueries({ queryKey: notificationKeys.all });
        }
      })
      .catch(() => {
        // Silently degrade if migration has not yet been applied
      });
  }, [queryClient, userId]);

  // Subscribe to Supabase Realtime Postgres Changes scoped strictly to userId
  useEffect(() => {
    if (!userId || !supabase) return;
    const client = supabase;
    const channelName = `user-notifications-${userId}`;

    const channel = client
      .channel(channelName)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'user_notifications',
          filter: `user_id=eq.${userId}`,
        },
        (payload) => {
          const incoming = normalizeNotificationRow(payload.new);
          if (!incoming) return;

          // Idempotent optimistic insert into popover cache
          queryClient.setQueryData<NotificationsPageResponse>(
            notificationKeys.popover(userId),
            (prev) => {
              if (!prev) return prev;
              const alreadyExists = prev.items.some((item) => item.id === incoming.id);
              if (alreadyExists) return prev;
              return {
                ...prev,
                items: upsertNotificationInList(prev.items, incoming, POPOVER_LIMIT),
                unread_count: prev.unread_count + (incoming.is_read ? 0 : 1),
                total_count: prev.total_count + 1,
              };
            },
          );

          void queryClient.invalidateQueries({
            queryKey: notificationKeys.all,
            refetchType: 'active',
          });

          const prefs =
            queryClient.getQueryData<NotificationPreferences>(
              notificationKeys.preferences(userId),
            ) ?? DEFAULT_NOTIFICATION_PREFERENCES;

          if (prefs.realtime_toasts && !incoming.is_read && !seenToastIdsRef.current.has(incoming.id)) {
            seenToastIdsRef.current.add(incoming.id);
            const targetPath = resolveNotificationActionUrl(incoming);
            toast(incoming.title, {
              description: incoming.body || undefined,
              action: onNavigateRef.current
                ? {
                    label: 'مشاهده',
                    onClick: () => {
                      void markNotificationRead(incoming.id, true)
                        .then(() => {
                          void queryClient.invalidateQueries({ queryKey: notificationKeys.all });
                        })
                        .catch(() => {
                          // Best-effort mark read when opening from live toast
                        });
                      onNavigateRef.current?.(targetPath);
                    },
                  }
                : undefined,
            });
          }
        },
      )
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'user_notifications',
          filter: `user_id=eq.${userId}`,
        },
        () => {
          void queryClient.invalidateQueries({
            queryKey: notificationKeys.all,
            refetchType: 'active',
          });
        },
      )
      .on(
        'postgres_changes',
        {
          event: 'DELETE',
          schema: 'public',
          table: 'user_notifications',
          filter: `user_id=eq.${userId}`,
        },
        () => {
          void queryClient.invalidateQueries({
            queryKey: notificationKeys.all,
            refetchType: 'active',
          });
        },
      )
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') {
          void queryClient.invalidateQueries({
            queryKey: notificationKeys.popover(userId),
          });
        }
      });

    return () => {
      void client.removeChannel(channel);
    };
  }, [queryClient, userId]);
}

function updateNotificationPagesOptimistically(
  queryClient: ReturnType<typeof useQueryClient>,
  updater: (
    page: NotificationsPageResponse,
    key: readonly unknown[],
  ) => NotificationsPageResponse,
) {
  const snapshots: Array<[readonly unknown[], unknown]> = [];
  const matching = queryClient.getQueriesData<NotificationsPageResponse>({
    queryKey: notificationKeys.all,
  });
  for (const [key, data] of matching) {
    if (!data || !Array.isArray(data.items)) continue;
    snapshots.push([key, data]);
    queryClient.setQueryData<NotificationsPageResponse>(key, updater(data, key));
  }
  return snapshots;
}

function isUnreadOnlyFeedKey(key: readonly unknown[]): boolean {
  return key[0] === 'notifications' && key[1] === 'feed' && key[4] === true;
}

export function useNotificationMutations(userId?: string | null) {
  const queryClient = useQueryClient();

  const markReadMutation = useMutation({
    mutationFn: ({ id, isRead }: { id: string; isRead: boolean }) =>
      markNotificationRead(id, isRead),
    onMutate: async ({ id, isRead }) => {
      await queryClient.cancelQueries({ queryKey: notificationKeys.all });
      const nowIso = new Date().toISOString();
      const snapshots = updateNotificationPagesOptimistically(queryClient, (page, key) => {
        const target = page.items.find((item) => item.id === id);
        const delta =
          target && target.is_read !== isRead ? (isRead ? -1 : 1) : 0;
        const removeFromUnreadFeed = isRead && isUnreadOnlyFeedKey(key);
        return {
          ...page,
          unread_count: Math.max(0, page.unread_count + delta),
          ...(typeof page.scoped_unread_count === 'number'
            ? { scoped_unread_count: Math.max(0, page.scoped_unread_count + delta) }
            : {}),
          total_count:
            removeFromUnreadFeed && target
              ? Math.max(0, page.total_count - 1)
              : page.total_count,
          items: removeFromUnreadFeed
            ? page.items.filter((item) => item.id !== id)
            : page.items.map((item) =>
                item.id === id
                  ? { ...item, is_read: isRead, read_at: isRead ? item.read_at || nowIso : null }
                  : item,
              ),
        };
      });
      return { snapshots };
    },
    onError: (err, _vars, ctx) => {
      if (ctx?.snapshots) rollbackQuerySnapshots(queryClient, ctx.snapshots);
      toast.error(extractErrorMessage(err, 'خطا در به‌روزرسانی وضعیت اعلان'));
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: notificationKeys.all });
    },
  });

  const markAllReadMutation = useMutation({
    mutationFn: (category?: NotificationCategory | null) => markAllNotificationsRead(category),
    onMutate: async (category) => {
      await queryClient.cancelQueries({ queryKey: notificationKeys.all });
      const nowIso = new Date().toISOString();
      const snapshots = updateNotificationPagesOptimistically(queryClient, (page, key) => {
        const matchesScope = (item: NotificationsPageResponse['items'][number]) =>
          !category || item.category === category;
        const markedHere = page.items.filter((item) => !item.is_read && matchesScope(item)).length;
        const removeFromUnreadFeed = isUnreadOnlyFeedKey(key);
        const keyCategory = key[0] === 'notifications' && key[1] === 'feed' ? key[3] : null;
        const clearsScopedCount = !category || keyCategory === category;
        return {
          ...page,
          unread_count: category ? Math.max(0, page.unread_count - markedHere) : 0,
          ...(typeof page.scoped_unread_count === 'number'
            ? {
                scoped_unread_count: clearsScopedCount
                  ? 0
                  : Math.max(0, page.scoped_unread_count - markedHere),
              }
            : {}),
          total_count: removeFromUnreadFeed
            ? Math.max(0, page.total_count - markedHere)
            : page.total_count,
          items: removeFromUnreadFeed
            ? page.items.filter((item) => !matchesScope(item))
            : page.items.map((item) =>
                matchesScope(item)
                  ? { ...item, is_read: true, read_at: item.read_at || nowIso }
                  : item,
              ),
        };
      });
      return { snapshots };
    },
    onError: (err, _vars, ctx) => {
      if (ctx?.snapshots) rollbackQuerySnapshots(queryClient, ctx.snapshots);
      toast.error(extractErrorMessage(err, 'خطا در خواندن همهٔ اعلان‌ها'));
    },
    onSuccess: (res, category) => {
      if (res.updated_count > 0) {
        toast.success(
          category
            ? `همهٔ اعلان‌های دستهٔ «${getNotificationCategoryLabel(category)}» به‌عنوان خوانده‌شده ثبت شدند.`
            : `${formatPersianNumber(res.updated_count)} اعلان به‌عنوان خوانده‌شده علامت‌گذاری شد.`,
        );
      }
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: notificationKeys.all });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => deleteNotification(id),
    onMutate: async (id) => {
      await queryClient.cancelQueries({ queryKey: notificationKeys.all });
      const snapshots = updateNotificationPagesOptimistically(queryClient, (page) => {
        const target = page.items.find((item) => item.id === id);
        if (!target) return page;
        const unreadDelta = target.is_read ? 0 : 1;
        return {
          ...page,
          unread_count: Math.max(0, page.unread_count - unreadDelta),
          ...(typeof page.scoped_unread_count === 'number'
            ? { scoped_unread_count: Math.max(0, page.scoped_unread_count - unreadDelta) }
            : {}),
          total_count: Math.max(0, page.total_count - 1),
          items: page.items.filter((item) => item.id !== id),
        };
      });
      return { snapshots };
    },
    onError: (err, _vars, ctx) => {
      if (ctx?.snapshots) rollbackQuerySnapshots(queryClient, ctx.snapshots);
      toast.error(extractErrorMessage(err, 'خطا در حذف اعلان'));
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: notificationKeys.all });
    },
  });

  const updatePreferencesMutation = useMutation({
    mutationFn: (patch: Partial<Omit<NotificationPreferences, 'updated_at'>>) =>
      updateNotificationPreferences(patch),
    onMutate: async (patch) => {
      const prefKey = notificationKeys.preferences(userId);
      await queryClient.cancelQueries({ queryKey: prefKey });
      const prev = queryClient.getQueryData<NotificationPreferences>(prefKey);
      queryClient.setQueryData<NotificationPreferences>(prefKey, {
        ...(prev ?? DEFAULT_NOTIFICATION_PREFERENCES),
        ...patch,
      });
      return { prev, prefKey };
    },
    onError: (err, _vars, ctx) => {
      if (ctx?.prev) {
        queryClient.setQueryData(ctx.prefKey, ctx.prev);
      }
      toast.error(extractErrorMessage(err, 'خطا در ذخیرهٔ تنظیمات اعلان'));
    },
    onSuccess: (next) => {
      queryClient.setQueryData(notificationKeys.preferences(userId), next);
    },
  });

  return {
    markReadMutation,
    markAllReadMutation,
    deleteMutation,
    updatePreferencesMutation,
  };
}
