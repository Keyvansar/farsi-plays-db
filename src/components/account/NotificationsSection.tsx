import React, { useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  Bell,
  CheckCheck,
  Loader2,
  RefreshCw,
  SlidersHorizontal,
} from 'lucide-react';
import {
  useNotificationInbox,
  useNotificationMutations,
  useNotificationPreferences,
} from '../../hooks/useNotifications';
import { isNotificationsMigrationMissingError } from '../notifications/notificationActions';
import NotificationRow from '../notifications/NotificationRow';
import {
  DEFAULT_NOTIFICATION_PREFERENCES,
  NOTIFICATION_CATEGORIES,
  getNotificationCategoryLabel,
  resolveNotificationActionUrl,
} from '../../utils/notifications';
import { formatPersianNumber } from '../../utils/bilingual';
import type { NotificationCategory, NotificationPreferences, UserNotification } from '../../types';

export interface NotificationsSectionProps {
  userId: string;
  canModerate: boolean;
}

const PAGE_STEP = 20;

export default function NotificationsSection({
  userId,
  canModerate,
}: NotificationsSectionProps) {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const subView = searchParams.get('view') === 'preferences' ? 'preferences' : 'inbox';

  const [selectedCategory, setSelectedCategory] = useState<NotificationCategory | null>(null);
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [limit, setLimit] = useState(PAGE_STEP);

  const visibleCategories = useMemo(
    () => NOTIFICATION_CATEGORIES.filter((cat) => !cat.moderatorOnly || canModerate),
    [canModerate],
  );

  const inboxQuery = useNotificationInbox(userId, {
    category: selectedCategory,
    unreadOnly,
    limit,
  });
  const prefsQuery = useNotificationPreferences(userId);
  const {
    markReadMutation,
    markAllReadMutation,
    deleteMutation,
    updatePreferencesMutation,
  } = useNotificationMutations(userId);

  const migrationMissing =
    (inboxQuery.isError && isNotificationsMigrationMissingError(inboxQuery.error)) ||
    (prefsQuery.isError && isNotificationsMigrationMissingError(prefsQuery.error));

  const items = inboxQuery.data?.items || [];
  const unreadCount = inboxQuery.data?.unread_count || 0;
  const totalCount = inboxQuery.data?.total_count || 0;
  const hasMore = Boolean(inboxQuery.data?.has_more);
  const preferences: NotificationPreferences = prefsQuery.data ?? DEFAULT_NOTIFICATION_PREFERENCES;
  const scopedUnreadCount =
    typeof inboxQuery.data?.scoped_unread_count === 'number'
      ? inboxQuery.data.scoped_unread_count
      : selectedCategory
        ? items.filter((item) => !item.is_read).length
        : unreadCount;
  const hasUnreadInScope = scopedUnreadCount > 0;
  const markAllLabel = selectedCategory
    ? `خواندن همه در «${getNotificationCategoryLabel(selectedCategory)}»`
    : 'علامت‌گذاری همه به‌عنوان خوانده‌شده';

  const setSubView = (nextView: 'inbox' | 'preferences') => {
    const next = new URLSearchParams(searchParams);
    next.set('tab', 'notifications');
    if (nextView === 'preferences') {
      next.set('view', 'preferences');
    } else {
      next.delete('view');
    }
    setSearchParams(next, { replace: true });
  };

  const handleOpenNotification = (notification: UserNotification) => {
    if (!notification.is_read) {
      markReadMutation.mutate({ id: notification.id, isRead: true });
    }
    navigate(resolveNotificationActionUrl(notification));
  };

  const handleTogglePreference = (
    key: keyof Omit<NotificationPreferences, 'updated_at'>,
  ) => {
    updatePreferencesMutation.mutate({
      [key]: !preferences[key],
    });
  };

  return (
    <div className="space-y-5" dir="rtl">
      {/* Header & sub-view switcher */}
      <section className="surface-card rounded-xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-ink flex items-center gap-2">
              <Bell className="w-5 h-5 text-accent shrink-0" strokeWidth={1.75} aria-hidden="true" />
              <span>اعلان‌ها</span>
              {unreadCount > 0 && !migrationMissing && (
                <span className="text-xs font-semibold text-accent tabular-nums">
                  ({formatPersianNumber(unreadCount)} خوانده‌نشده)
                </span>
              )}
            </h2>
            <p className="text-xs text-ink-muted mt-0.5 leading-relaxed">
              پیگیری لحظه‌ای درخواست‌های تماس و امانت، نتیجهٔ بررسی مشارکت‌ها، اتصال پروفایل و یادآوری‌های کتابخانه.
            </p>
          </div>

          <div
            role="tablist"
            aria-label="بخش‌های اعلان‌ها"
            className="inline-flex items-center gap-1 p-1 rounded-xl bg-subtle dark:bg-canvas/75 border border-border self-start sm:self-auto"
          >
            <button
              type="button"
              role="tab"
              aria-selected={subView === 'inbox'}
              onClick={() => setSubView('inbox')}
              className={`min-h-[44px] sm:min-h-[36px] px-3.5 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                subView === 'inbox'
                  ? 'bg-surface dark:bg-elevated text-accent shadow-xs'
                  : 'text-ink-muted hover:text-ink'
              }`}
            >
              <Bell className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
              <span>صندوق اعلان‌ها</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={subView === 'preferences'}
              onClick={() => setSubView('preferences')}
              className={`min-h-[44px] sm:min-h-[36px] px-3.5 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                subView === 'preferences'
                  ? 'bg-surface dark:bg-elevated text-accent shadow-xs'
                  : 'text-ink-muted hover:text-ink'
              }`}
            >
              <SlidersHorizontal
                className="w-3.5 h-3.5 shrink-0"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              <span>تنظیمات دسته‌ها</span>
            </button>
          </div>
        </div>

        {migrationMissing && (
          <div
            role="status"
            className="p-3.5 rounded-xl bg-subtle border border-border flex items-start gap-2.5 text-xs text-ink-muted leading-relaxed"
          >
            <AlertCircle
              className="w-4 h-4 text-warning shrink-0 mt-0.5"
              strokeWidth={1.75}
              aria-hidden="true"
            />
            <span>
              جدول‌ها و توابع سیستم اعلان‌ها هنوز روی پایگاه دادهٔ متصل اعمال نشده‌اند. پس از اجرای مایگریشن جدید سوپابیس، اعلان‌های لحظه‌ای و تنظیمات دسته‌بندی به‌طور خودکار فعال می‌شوند.
            </span>
          </div>
        )}
      </section>

      {subView === 'inbox' ? (
        <section className="surface-card rounded-xl overflow-hidden" aria-label="صندوق اعلان‌ها">
          {/* Filters & bulk action toolbar */}
          <div className="p-4 border-b border-border space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <div
                role="group"
                aria-label="فیلتر دستهٔ اعلان‌ها"
                className="flex items-center gap-1 p-1 rounded-xl bg-subtle dark:bg-canvas/75 border border-border overflow-x-auto max-w-full"
              >
                <button
                  type="button"
                  aria-pressed={selectedCategory === null}
                  onClick={() => {
                    setSelectedCategory(null);
                    setLimit(PAGE_STEP);
                  }}
                  className={`min-h-[44px] sm:min-h-[34px] px-3 py-1 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    selectedCategory === null
                      ? 'bg-surface dark:bg-elevated text-ink shadow-xs'
                      : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  همه
                </button>
                {visibleCategories.map((cat) => {
                  const active = selectedCategory === cat.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => {
                        setSelectedCategory(cat.id);
                        setLimit(PAGE_STEP);
                      }}
                      className={`min-h-[44px] sm:min-h-[34px] px-3 py-1 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                        active
                          ? 'bg-surface dark:bg-elevated text-ink shadow-xs'
                          : 'text-ink-muted hover:text-ink'
                      }`}
                    >
                      {cat.shortLabel}
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                <div
                  role="group"
                  aria-label="فیلتر خوانده‌شده و خوانده‌نشده"
                  className="inline-flex items-center gap-1 p-0.5 rounded-lg bg-subtle dark:bg-canvas/75 border border-border"
                >
                  <button
                    type="button"
                    aria-pressed={!unreadOnly}
                    onClick={() => {
                      setUnreadOnly(false);
                      setLimit(PAGE_STEP);
                    }}
                    className={`min-h-[44px] sm:min-h-[32px] px-2.5 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                      !unreadOnly
                        ? 'bg-surface dark:bg-elevated text-ink shadow-xs'
                        : 'text-ink-muted hover:text-ink'
                    }`}
                  >
                    همه
                  </button>
                  <button
                    type="button"
                    aria-pressed={unreadOnly}
                    onClick={() => {
                      setUnreadOnly(true);
                      setLimit(PAGE_STEP);
                    }}
                    className={`min-h-[44px] sm:min-h-[32px] px-2.5 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                      unreadOnly
                        ? 'bg-surface dark:bg-elevated text-accent shadow-xs'
                        : 'text-ink-muted hover:text-ink'
                    }`}
                  >
                    خوانده‌نشده
                  </button>
                </div>

                {!migrationMissing && (
                  <button
                    type="button"
                    disabled={!hasUnreadInScope || markAllReadMutation.isPending}
                    onClick={() => markAllReadMutation.mutate(selectedCategory)}
                    className={`min-h-[44px] sm:min-h-[34px] px-3 py-1.5 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 transition-all duration-150 whitespace-nowrap ${
                      hasUnreadInScope
                        ? 'border-border-strong bg-surface dark:bg-elevated hover:border-accent hover:text-accent active:scale-95 text-ink cursor-pointer disabled:opacity-50'
                        : 'border-border bg-subtle/50 dark:bg-canvas/40 text-ink-muted opacity-60 cursor-not-allowed'
                    }`}
                  >
                    {markAllReadMutation.isPending ? (
                      <Loader2
                        className="w-3.5 h-3.5 shrink-0 animate-spin"
                        strokeWidth={2}
                        aria-hidden="true"
                      />
                    ) : (
                      <CheckCheck
                        className="w-3.5 h-3.5 shrink-0"
                        strokeWidth={2}
                        aria-hidden="true"
                      />
                    )}
                    <span>{markAllReadMutation.isPending ? 'در حال ثبت…' : markAllLabel}</span>
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Notification list states */}
          {inboxQuery.isLoading ? (
            <div className="p-4 space-y-3" aria-busy="true" aria-label="در حال بارگذاری اعلان‌ها">
              {[0, 1, 2, 3].map((idx) => (
                <div key={idx} className="flex items-start gap-3 py-2">
                  <div className="w-8 h-8 rounded-lg bg-subtle animate-pulse shrink-0" />
                  <div className="flex-1 space-y-2">
                    <div className="h-4 w-2/3 rounded bg-subtle animate-pulse" />
                    <div className="h-3 w-full rounded bg-subtle animate-pulse" />
                    <div className="h-3 w-1/3 rounded bg-subtle animate-pulse" />
                  </div>
                </div>
              ))}
            </div>
          ) : inboxQuery.isError && !migrationMissing ? (
            <div className="px-4 py-12 text-center space-y-3">
              <p className="text-sm text-danger">در دریافت فهرست اعلان‌ها خطایی رخ داد.</p>
              <button
                type="button"
                onClick={() => void inboxQuery.refetch()}
                className="min-h-[44px] sm:min-h-[38px] px-4 py-2 rounded-xl border border-border-strong bg-surface hover:border-accent hover:text-accent text-xs font-semibold text-ink inline-flex items-center gap-1.5 cursor-pointer"
              >
                <RefreshCw className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
                <span>تلاش مجدد</span>
              </button>
            </div>
          ) : items.length === 0 ? (
            <div className="px-4 py-12 text-center space-y-2.5">
              <p className="text-sm font-semibold text-ink">
                {unreadOnly || selectedCategory
                  ? 'اعلانی با این فیلتر یافت نشد'
                  : 'صندوق اعلان‌های شما خالی است'}
              </p>
              <p className="text-xs text-ink-muted max-w-md mx-auto leading-relaxed">
                هر زمان درخواست تماس یا امانت دریافت کنید، مشارکت‌های شما بررسی شوند یا موعد بازگشت یک نسخهٔ امانت‌داده‌شده نزدیک شود، اعلان آن اینجا ثبت می‌شود.
              </p>
              {(unreadOnly || selectedCategory) && (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedCategory(null);
                    setUnreadOnly(false);
                  }}
                  className="min-h-[44px] sm:min-h-[36px] px-4 py-1.5 rounded-lg border border-border-strong bg-surface hover:border-accent text-xs font-semibold text-accent transition-colors cursor-pointer"
                >
                  نمایش همهٔ اعلان‌ها
                </button>
              )}
            </div>
          ) : (
            <>
              <ul className="divide-y divide-border">
                {items.map((notification) => (
                  <NotificationRow
                    key={notification.id}
                    notification={notification}
                    isBusy={markReadMutation.isPending || deleteMutation.isPending}
                    onOpen={handleOpenNotification}
                    onToggleRead={(item) =>
                      markReadMutation.mutate({ id: item.id, isRead: !item.is_read })
                    }
                    onDelete={(item) => deleteMutation.mutate(item.id)}
                  />
                ))}
              </ul>

              {hasMore && (
                <div className="p-4 border-t border-border flex items-center justify-between gap-3 bg-subtle/30">
                  <span className="text-xs text-ink-muted tabular-nums">
                    نمایش {formatPersianNumber(items.length)} از {formatPersianNumber(totalCount)} اعلان
                  </span>
                  <button
                    type="button"
                    disabled={inboxQuery.isFetching}
                    onClick={() => setLimit((prev) => prev + PAGE_STEP)}
                    className="min-h-[44px] sm:min-h-[36px] px-4 py-1.5 rounded-lg border border-border-strong bg-surface hover:border-accent hover:text-accent text-xs font-semibold text-ink transition-colors cursor-pointer disabled:opacity-50"
                  >
                    {inboxQuery.isFetching ? 'در حال بارگذاری…' : 'بارگذاری اعلان‌های بیشتر'}
                  </button>
                </div>
              )}
            </>
          )}
        </section>
      ) : (
        <section
          className="surface-card rounded-xl p-5 sm:p-6 space-y-5"
          aria-labelledby="notification-prefs-heading"
        >
          <div>
            <h3 id="notification-prefs-heading" className="text-base font-bold text-ink">
              تنظیمات دریافت اعلان بر اساس دسته
            </h3>
            <p className="text-xs text-ink-muted mt-0.5 leading-relaxed">
              انتخاب کنید کدام رویدادها برای حساب شما اعلان تولید کنند. تغییرات به‌صورت آنی ذخیره می‌شوند.
            </p>
          </div>

          <div className="divide-y divide-border">
            {visibleCategories.map((cat) => {
              const checked = preferences[cat.id];
              return (
                <div
                  key={cat.id}
                  className="py-3.5 first:pt-0 last:pb-0 flex items-center justify-between gap-4"
                >
                  <div className="min-w-0 space-y-0.5">
                    <p className="text-sm font-semibold text-ink">{cat.label}</p>
                    <p className="text-xs text-ink-muted leading-relaxed">{cat.description}</p>
                  </div>

                  <button
                    type="button"
                    role="switch"
                    aria-checked={checked}
                    aria-label={cat.label}
                    disabled={migrationMissing || updatePreferencesMutation.isPending}
                    onClick={() => handleTogglePreference(cat.id)}
                    className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center shrink-0 rounded-lg cursor-pointer disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                  >
                    <span
                      dir="ltr"
                      aria-hidden="true"
                      className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors duration-150 ${
                        checked ? 'bg-accent' : 'bg-border-strong'
                      }`}
                    >
                      <span
                        className={`inline-block h-4 w-4 rounded-full bg-surface shadow-xs transition-transform duration-150 ${
                          checked ? 'translate-x-6' : 'translate-x-1'
                        }`}
                      />
                    </span>
                  </button>
                </div>
              );
            })}

            {/* Live in-app toast toggle */}
            <div className="py-3.5 last:pb-0 flex items-center justify-between gap-4">
              <div className="min-w-0 space-y-0.5">
                <p className="text-sm font-semibold text-ink">نمایش پیام لحظه‌ای هنگام مرور</p>
                <p className="text-xs text-ink-muted leading-relaxed">
                  هنگام دریافت اعلان جدید به‌صورت زنده، یک پیام کوتاه در پایین صفحه همراه با دکمهٔ مشاهده نمایش داده شود.
                </p>
              </div>

              <button
                type="button"
                role="switch"
                aria-checked={preferences.realtime_toasts}
                aria-label="نمایش پیام لحظه‌ای هنگام مرور"
                disabled={migrationMissing || updatePreferencesMutation.isPending}
                onClick={() => handleTogglePreference('realtime_toasts')}
                className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center shrink-0 rounded-lg cursor-pointer disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
              >
                <span
                  dir="ltr"
                  aria-hidden="true"
                  className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors duration-150 ${
                    preferences.realtime_toasts ? 'bg-accent' : 'bg-border-strong'
                  }`}
                >
                  <span
                    className={`inline-block h-4 w-4 rounded-full bg-surface shadow-xs transition-transform duration-150 ${
                      preferences.realtime_toasts ? 'translate-x-6' : 'translate-x-1'
                    }`}
                  />
                </span>
              </button>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
