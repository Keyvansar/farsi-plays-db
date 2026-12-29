import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bell,
  CheckCheck,
  Plus,
  RotateCcw,
  Settings,
  Shield,
  SlidersHorizontal,
} from 'lucide-react';
import { toast } from 'sonner';
import NotificationRow from './NotificationRow';
import {
  DEFAULT_NOTIFICATION_PREFERENCES,
  NOTIFICATION_CATEGORIES,
  formatUnreadBadgeCount,
  getNotificationCategoryLabel,
} from '../../utils/notifications';
import { formatPersianNumber } from '../../utils/bilingual';
import type {
  NotificationCategory,
  NotificationPreferences,
  UserNotification,
} from '../../types';

function createInitialMockNotifications(): UserNotification[] {
  const now = Date.now();
  const mins = (m: number) => new Date(now - m * 60_000).toISOString();
  const hours = (h: number) => new Date(now - h * 3_600_000).toISOString();
  const days = (d: number) => new Date(now - d * 86_400_000).toISOString();

  return [
    {
      id: 'mock-1',
      user_id: 'preview-user',
      category: 'contact_borrow',
      event_type: 'borrow_request_received',
      title: 'درخواست جدید برای امانت «مرگ یزدگرد»',
      body: 'نیما حسینی (گروه تئاتر دانشگاه تهران) برای امانت نسخهٔ چاپی نشر روشنگران پیام فرستاده است.',
      action_url: '/account?tab=contacts',
      entity_type: 'person_contact_request',
      entity_id: 'cr-101',
      metadata: {},
      is_read: false,
      read_at: null,
      created_at: mins(4),
    },
    {
      id: 'mock-2',
      user_id: 'preview-user',
      category: 'lending_reminder',
      event_type: 'lending_overdue',
      title: 'گذشتن موعد بازگشت «شب هزارویکم»',
      body: '۲ روز از موعد بازگشت این نسخه (امانت نزد سارا) گذشته است. در صورت تحویل، وضعیت بازگشت را ثبت کنید.',
      action_url: '/library?tab=lending',
      entity_type: 'user_library_entry',
      entity_id: 'le-202',
      metadata: {},
      is_read: false,
      read_at: null,
      created_at: mins(38),
    },
    {
      id: 'mock-3',
      user_id: 'preview-user',
      category: 'moderator_queue',
      event_type: 'moderator_new_submission',
      title: 'مورد جدید در صف بررسی: «در انتظار گودو»',
      body: 'یک پیشنهاد ویرایش برای مشخصات چاپ اول (نشر نیلا) توسط یکی از کاربران ثبت شد.',
      action_url: '/moderate',
      entity_type: 'pending_submission',
      entity_id: 'sub-303',
      metadata: {},
      is_read: false,
      read_at: null,
      created_at: hours(2),
    },
    {
      id: 'mock-4',
      user_id: 'preview-user',
      category: 'moderation_outcome',
      event_type: 'submission_approved',
      title: 'ثبت نمایشنامهٔ «پهلوان اکبر می‌میرد» تأیید شد',
      body: 'مشارکت شما پس از بررسی کارشناسان در بانک اطلاعات منتشر شد و در پروفایل شما قابل مشاهده است.',
      action_url: '/account?tab=contributions',
      entity_type: 'pending_submission',
      entity_id: 'sub-404',
      metadata: {},
      is_read: true,
      read_at: hours(4),
      created_at: hours(6),
    },
    {
      id: 'mock-5',
      user_id: 'preview-user',
      category: 'person_claim',
      event_type: 'person_claim_approved',
      title: 'اتصال پروفایل هنری شما تأیید شد',
      body: 'درخواست اتصال حساب کاربری شما به صفحهٔ «مریم رضایی (کارگردان)» با موفقیت تأیید شد.',
      action_url: '/account?tab=profile',
      entity_type: 'person_profile_claim',
      entity_id: 'claim-505',
      metadata: {},
      is_read: true,
      read_at: days(1),
      created_at: days(1),
    },
    {
      id: 'mock-6',
      user_id: 'preview-user',
      category: 'contact_borrow',
      event_type: 'contact_request_responded',
      title: 'پاسخ به درخواست امانت «باغ آلبالو»',
      body: 'آرش ناصری پاسخ داد: «شنبه بعدازظهر حوالی تئاتر شهر می‌توانم نسخه را تحویل بدهم.»',
      action_url: '/account?tab=contacts',
      entity_type: 'person_contact_request',
      entity_id: 'cr-606',
      metadata: {},
      is_read: true,
      read_at: days(2),
      created_at: days(3),
    },
  ];
}

const SIMULATED_INCOMING_POOL: Array<
  Pick<UserNotification, 'category' | 'event_type' | 'title' | 'body' | 'action_url'>
> = [
  {
    category: 'contact_borrow',
    event_type: 'borrow_request_received',
    title: 'درخواست جدید برای امانت «هملت»',
    body: 'پویا شریفی (تئاتر مستقل) برای امانت ترجمهٔ به‌آذین درخواست ارسال کرده است.',
    action_url: '/account?tab=contacts',
  },
  {
    category: 'moderation_outcome',
    event_type: 'submission_approved',
    title: 'پیشنهاد ویرایش شما روی «عروسک‌ها» تأیید شد',
    body: 'اصلاح تعداد شخصیت‌ها و سال چاپ اول در کاتالوگ اعمال شد.',
    action_url: '/account?tab=contributions',
  },
  {
    category: 'lending_reminder',
    event_type: 'lending_due_soon',
    title: 'نزدیک شدن موعد بازگشت «کالیگولا»',
    body: '۲ روز تا موعد بازگشت نسخهٔ امانت‌داده‌شده باقی مانده است.',
    action_url: '/library?tab=lending',
  },
  {
    category: 'person_claim',
    event_type: 'person_claim_approved',
    title: 'تأیید درخواست اتصال پروفایل مترجم',
    body: 'امکان دریافت پیام از گروه‌های نمایشی در صفحهٔ پروفایل شما فعال شد.',
    action_url: '/account?tab=profile',
  },
  {
    category: 'moderator_queue',
    event_type: 'moderator_flagged_edition',
    title: 'گزارش جدید برای بررسی در صف نظارت',
    body: 'کاربری گزارش تکرار رکورد برای نمایشنامهٔ «چهارصندوق» ثبت کرده است.',
    action_url: '/moderate',
  },
];

export default function NotificationsPreviewView() {
  const [items, setItems] = useState<UserNotification[]>(() => createInitialMockNotifications());
  const [popoverOpen, setPopoverOpen] = useState(true);
  const [popoverFilter, setPopoverFilter] = useState<'all' | 'unread'>('all');
  const [inboxSubView, setInboxSubView] = useState<'inbox' | 'preferences'>('inbox');
  const [inboxCategory, setInboxCategory] = useState<NotificationCategory | null>(null);
  const [inboxUnreadOnly, setInboxUnreadOnly] = useState(false);
  const [canModerate, setCanModerate] = useState(true);
  const [preferences, setPreferences] = useState<NotificationPreferences>({
    ...DEFAULT_NOTIFICATION_PREFERENCES,
  });
  const [chimeCount, setChimeCount] = useState(0);
  const simCursorRef = useRef(0);
  const prevUnreadRef = useRef<number | null>(null);

  const visibleItemsByRole = useMemo(
    () => items.filter((item) => canModerate || item.category !== 'moderator_queue'),
    [canModerate, items],
  );

  const unreadCount = useMemo(
    () => visibleItemsByRole.filter((item) => !item.is_read).length,
    [visibleItemsByRole],
  );
  const badgeText = formatUnreadBadgeCount(unreadCount);

  useEffect(() => {
    if (prevUnreadRef.current !== null && unreadCount > prevUnreadRef.current) {
      setChimeCount((prev) => prev + 1);
    }
    prevUnreadRef.current = unreadCount;
  }, [unreadCount]);

  const popoverVisibleItems = useMemo(() => {
    const filtered =
      popoverFilter === 'unread'
        ? visibleItemsByRole.filter((item) => !item.is_read)
        : visibleItemsByRole;
    return filtered.slice(0, 8);
  }, [popoverFilter, visibleItemsByRole]);

  const { unreadVisible, readVisible, showGroupedSplit } = useMemo(() => {
    const unreadList = popoverVisibleItems.filter((item) => !item.is_read);
    const readList = popoverVisibleItems.filter((item) => item.is_read);
    return {
      unreadVisible: unreadList,
      readVisible: readList,
      showGroupedSplit:
        popoverFilter === 'all' && unreadList.length > 0 && readList.length > 0,
    };
  }, [popoverFilter, popoverVisibleItems]);

  const visibleCategories = useMemo(
    () => NOTIFICATION_CATEGORIES.filter((cat) => !cat.moderatorOnly || canModerate),
    [canModerate],
  );

  const inboxItems = useMemo(
    () =>
      visibleItemsByRole.filter((item) => {
        if (inboxCategory && item.category !== inboxCategory) return false;
        if (inboxUnreadOnly && item.is_read) return false;
        return true;
      }),
    [inboxCategory, inboxUnreadOnly, visibleItemsByRole],
  );

  const handleToggleRead = (notification: UserNotification) => {
    setItems((prev) =>
      prev.map((item) =>
        item.id === notification.id
          ? {
              ...item,
              is_read: !item.is_read,
              read_at: !item.is_read ? new Date().toISOString() : null,
            }
          : item,
      ),
    );
  };

  const handleOpenNotification = (notification: UserNotification) => {
    if (!notification.is_read) {
      handleToggleRead(notification);
    }
    toast.info(notification.title, {
      description: `مسیر مقصد در نسخهٔ واقعی: ${notification.action_url || '/account?tab=notifications'}`,
    });
  };

  const handleDeleteNotification = (notification: UserNotification) => {
    setItems((prev) => prev.filter((item) => item.id !== notification.id));
    toast.success('اعلان از نمونهٔ پیش‌نمایش حذف شد.');
  };

  const handleMarkAllRead = (category?: NotificationCategory | null) => {
    const nowIso = new Date().toISOString();
    let updatedCount = 0;
    setItems((prev) =>
      prev.map((item) => {
        if (category && item.category !== category) return item;
        if (item.is_read) return item;
        updatedCount += 1;
        return { ...item, is_read: true, read_at: nowIso };
      }),
    );
    if (updatedCount > 0) {
      toast.success(
        category
          ? `همهٔ اعلان‌های دستهٔ «${getNotificationCategoryLabel(category)}» به‌عنوان خوانده‌شده ثبت شدند.`
          : `${formatPersianNumber(updatedCount)} اعلان به‌عنوان خوانده‌شده علامت‌گذاری شد.`,
      );
    }
  };

  const handleSimulateIncoming = () => {
    // Find next enabled category from the pool
    let chosen = SIMULATED_INCOMING_POOL[simCursorRef.current % SIMULATED_INCOMING_POOL.length];
    for (let offset = 0; offset < SIMULATED_INCOMING_POOL.length; offset += 1) {
      const candidate =
        SIMULATED_INCOMING_POOL[(simCursorRef.current + offset) % SIMULATED_INCOMING_POOL.length];
      const allowedByRole = canModerate || candidate.category !== 'moderator_queue';
      const allowedByPref = preferences[candidate.category];
      if (allowedByRole && allowedByPref) {
        chosen = candidate;
        simCursorRef.current = (simCursorRef.current + offset + 1) % SIMULATED_INCOMING_POOL.length;
        break;
      }
      if (offset === SIMULATED_INCOMING_POOL.length - 1) {
        toast.info('همهٔ دسته‌های اعلان در تنظیمات غیرفعال شده‌اند.');
        return;
      }
    }

    const incoming: UserNotification = {
      id: `mock-live-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      user_id: 'preview-user',
      category: chosen.category,
      event_type: chosen.event_type,
      title: chosen.title,
      body: chosen.body,
      action_url: chosen.action_url,
      entity_type: 'mock_event',
      entity_id: null,
      metadata: {},
      is_read: false,
      read_at: null,
      created_at: new Date().toISOString(),
    };

    setItems((prev) => [incoming, ...prev]);

    if (preferences.realtime_toasts) {
      toast.info(incoming.title, {
        description: incoming.body || getNotificationCategoryLabel(incoming.category),
        action: {
          label: 'مشاهده',
          onClick: () => {
            setPopoverOpen(true);
            setPopoverFilter('all');
          },
        },
      });
    }
  };

  const handleReset = () => {
    setItems(createInitialMockNotifications());
    setPopoverOpen(true);
    setPopoverFilter('all');
    setInboxCategory(null);
    setInboxUnreadOnly(false);
    setPreferences({ ...DEFAULT_NOTIFICATION_PREFERENCES });
    toast.success('نمونهٔ اعلان‌ها بازنشانی شد.');
  };

  return (
    <main className="space-y-6 pb-10" dir="rtl">
      {/* Header & Simulator Controls */}
      <section className="surface-card rounded-xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <p className="text-xs font-semibold text-accent">
              صفحهٔ آزمایشی و پیش‌نمایش رابط کاربری
            </p>
            <h1 className="text-xl sm:text-2xl font-bold text-ink">
              پیش‌نمایش تعاملی سیستم اعلان‌ها
            </h1>
            <p className="text-xs sm:text-sm text-ink-muted leading-relaxed max-w-2xl">
              در این صفحه می‌توانید انیمیشن زنگوله، تفکیک اعلان‌های خوانده‌نشده و خوانده‌شده، دریافت پیام لحظه‌ای و تنظیمات دسته‌بندی را بدون نیاز به ورود یا پایگاه داده آزمایش کنید.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleSimulateIncoming}
              className="min-h-[44px] sm:min-h-[40px] px-4 py-2 rounded-xl bg-accent text-accent-fg hover:bg-accent-hover active:scale-95 text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 transition-all duration-150 cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-4 h-4 shrink-0" strokeWidth={2.2} aria-hidden="true" />
              <span>شبیه‌سازی اعلان جدید</span>
            </button>

            <button
              type="button"
              onClick={() => handleMarkAllRead(null)}
              disabled={unreadCount === 0}
              className="min-h-[44px] sm:min-h-[40px] px-3.5 py-2 rounded-xl border border-border-strong bg-surface dark:bg-elevated hover:border-accent hover:text-accent text-xs sm:text-sm font-semibold text-ink inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
            >
              <CheckCheck className="w-4 h-4 shrink-0" strokeWidth={2} aria-hidden="true" />
              <span>خواندن همه</span>
            </button>

            <button
              type="button"
              onClick={handleReset}
              className="min-h-[44px] sm:min-h-[40px] px-3.5 py-2 rounded-xl border border-border-strong bg-surface dark:bg-elevated hover:border-accent hover:text-accent text-xs sm:text-sm font-semibold text-ink inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5 shrink-0" strokeWidth={2} aria-hidden="true" />
              <span>بازنشانی</span>
            </button>
          </div>
        </div>

        <div className="pt-3 border-t border-border flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-ink-muted tabular-nums">
            <span>
              کل اعلان‌های نمونه:{' '}
              <strong className="font-semibold text-ink">
                {formatPersianNumber(visibleItemsByRole.length)}
              </strong>
            </span>
            <span aria-hidden="true">·</span>
            <span>
              خوانده‌نشده:{' '}
              <strong className="font-semibold text-accent">
                {formatPersianNumber(unreadCount)}
              </strong>
            </span>
            <span aria-hidden="true">·</span>
            <span>
              پیام لحظه‌ای:{' '}
              <strong className="font-semibold text-ink">
                {preferences.realtime_toasts ? 'فعال' : 'غیرفعال'}
              </strong>
            </span>
          </div>

          <div className="flex items-center gap-4">
            <label className="inline-flex items-center gap-2 cursor-pointer text-ink font-medium">
              <Shield className="w-3.5 h-3.5 text-accent shrink-0" strokeWidth={1.75} aria-hidden="true" />
              <span>نمایش دستهٔ «صف نظارت» (ویژهٔ مدیران)</span>
              <input
                type="checkbox"
                checked={canModerate}
                onChange={(e) => {
                  const next = e.target.checked;
                  setCanModerate(next);
                  if (!next && inboxCategory === 'moderator_queue') {
                    setInboxCategory(null);
                  }
                }}
                className="w-4 h-4 rounded accent-accent cursor-pointer"
              />
            </label>

            <Link
              to="/"
              className="text-xs font-semibold text-accent hover:underline whitespace-nowrap"
            >
              بازگشت به خانه
            </Link>
          </div>
        </div>
      </section>

      {/* Main Split Showcase: Navbar Popover Stage + Full Account Inbox */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Column 1: Simulated Navbar & Live Notification Bell Popover */}
        <section className="lg:col-span-5 space-y-3" aria-labelledby="preview-popover-heading">
          <div className="flex items-center justify-between gap-2">
            <h2 id="preview-popover-heading" className="text-sm font-bold text-ink">
              ۱. پاپ‌آپ زنگوله در نوار بالا
            </h2>
            <button
              type="button"
              onClick={() => setPopoverOpen((prev) => !prev)}
              className="text-xs font-semibold text-accent hover:underline cursor-pointer"
            >
              {popoverOpen ? 'بستن پاپ‌آپ' : 'باز کردن پاپ‌آپ'}
            </button>
          </div>

          {/* Simulated header bar */}
          <div className="rounded-xl border border-border bg-elevated px-4 py-3 flex items-center justify-between gap-3">
            <span className="text-sm font-bold text-ink truncate">
              بانک اطلاعات نمایشنامه‌های فارسی
            </span>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setPopoverOpen((prev) => !prev)}
                aria-haspopup="dialog"
                aria-expanded={popoverOpen}
                aria-label={
                  unreadCount > 0
                    ? `اعلان‌ها (${formatPersianNumber(unreadCount)} خوانده‌نشده)`
                    : 'اعلان‌ها'
                }
                className={`relative w-10 h-10 inline-flex items-center justify-center rounded-lg border transition-colors duration-150 active:scale-95 cursor-pointer shrink-0 ${
                  popoverOpen
                    ? 'bg-accent-soft border-accent/40 text-accent'
                    : unreadCount > 0
                      ? 'border-accent/35 bg-surface text-accent hover:border-accent/60 hover:bg-accent-soft/40'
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
              <span className="text-xs font-medium text-ink-muted px-2.5 py-1.5 rounded-lg border border-border bg-surface">
                مریم رضایی
              </span>
            </div>
          </div>

          {/* Live Popover Panel (staged inline so it stays fully visible in the preview) */}
          <div className="relative min-h-[460px]">
            <section
              role="dialog"
              aria-label="پیش‌نمایش پاپ‌آپ اعلان‌ها"
              data-open={popoverOpen ? 'true' : 'false'}
              aria-hidden={!popoverOpen}
              inert={!popoverOpen}
              className="dropdown-menu-panel w-full rounded-xl border border-border bg-elevated shadow-xl overflow-hidden"
            >
              {/* Popover Header */}
              <div className="px-3.5 py-3 border-b border-border flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <h3 className="text-sm font-bold text-ink">اعلان‌ها</h3>
                  {unreadCount > 0 && (
                    <span className="text-xs font-semibold text-accent tabular-nums">
                      ({formatPersianNumber(unreadCount)} خوانده‌نشده)
                    </span>
                  )}
                </div>

                <button
                  type="button"
                  disabled={unreadCount === 0}
                  onClick={() => handleMarkAllRead(null)}
                  className={`min-h-[34px] px-2.5 py-1 rounded-lg text-xs font-semibold inline-flex items-center gap-1 transition-all duration-150 whitespace-nowrap shrink-0 ${
                    unreadCount > 0
                      ? 'text-accent hover:bg-accent-soft/75 active:scale-95 cursor-pointer'
                      : 'text-ink-muted opacity-55 cursor-not-allowed'
                  }`}
                >
                  <CheckCheck className="w-3.5 h-3.5 shrink-0" strokeWidth={2} aria-hidden="true" />
                  <span>خواندن همه</span>
                </button>
              </div>

              {/* Popover Filter Bar */}
              <div className="px-3.5 py-2 border-b border-border bg-subtle/40 dark:bg-canvas/40 flex items-center justify-between gap-2">
                <div
                  role="group"
                  aria-label="فیلتر وضعیت پاپ‌آپ"
                  className="inline-flex items-center gap-1 p-0.5 rounded-lg bg-surface dark:bg-canvas/70 border border-border"
                >
                  <button
                    type="button"
                    aria-pressed={popoverFilter === 'all'}
                    onClick={() => setPopoverFilter('all')}
                    className={`min-h-[32px] px-2.5 py-1 rounded-md text-xs font-semibold transition-colors duration-150 cursor-pointer whitespace-nowrap ${
                      popoverFilter === 'all'
                        ? 'bg-accent-soft text-accent'
                        : 'text-ink-muted hover:text-ink'
                    }`}
                  >
                    همه
                  </button>
                  <button
                    type="button"
                    aria-pressed={popoverFilter === 'unread'}
                    onClick={() => setPopoverFilter('unread')}
                    className={`min-h-[32px] px-2.5 py-1 rounded-md text-xs font-semibold transition-colors duration-150 cursor-pointer whitespace-nowrap tabular-nums ${
                      popoverFilter === 'unread'
                        ? 'bg-accent-soft text-accent'
                        : 'text-ink-muted hover:text-ink'
                    }`}
                  >
                    خوانده‌نشده
                    {unreadCount > 0 ? ` (${formatPersianNumber(unreadCount)})` : ''}
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => setInboxSubView('preferences')}
                  aria-label="تنظیمات اعلان‌ها"
                  title="تنظیمات اعلان‌ها"
                  className="w-8 h-8 inline-flex items-center justify-center rounded-lg text-ink-muted hover:text-ink hover:bg-surface transition-colors duration-150 cursor-pointer"
                >
                  <Settings className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
                </button>
              </div>

              {/* Popover Body */}
              <div className="max-h-[420px] overflow-y-auto overscroll-contain">
                {popoverVisibleItems.length === 0 ? (
                  <div className="px-4 py-10 text-center space-y-1.5">
                    <p className="text-sm font-semibold text-ink">
                      {popoverFilter === 'unread'
                        ? 'اعلان خوانده‌نشده‌ای ندارید'
                        : 'هنوز اعلانی ثبت نشده است'}
                    </p>
                    <p className="text-xs text-ink-muted leading-relaxed">
                      دکمهٔ «شبیه‌سازی اعلان جدید» را بزنید تا انیمیشن زنگوله و دریافت زنده را ببینید.
                    </p>
                  </div>
                ) : showGroupedSplit ? (
                  <div key={`${popoverOpen ? 'open' : 'closed'}-${popoverFilter}`}>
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
                          onOpen={handleOpenNotification}
                          onToggleRead={handleToggleRead}
                        />
                      ))}
                    </ul>
                  </div>
                ) : (
                  <ul
                    key={`${popoverOpen ? 'open' : 'closed'}-${popoverFilter}`}
                    className="notification-list-stage divide-y divide-border"
                  >
                    {popoverVisibleItems.map((notification) => (
                      <NotificationRow
                        key={notification.id}
                        notification={notification}
                        compact
                        onOpen={handleOpenNotification}
                        onToggleRead={handleToggleRead}
                      />
                    ))}
                  </ul>
                )}
              </div>

              {/* Popover Footer */}
              <div className="px-3.5 py-2.5 border-t border-border bg-subtle/40 dark:bg-canvas/40 flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setInboxSubView('inbox')}
                  className="text-xs font-semibold text-accent hover:underline py-1 cursor-pointer"
                >
                  مشاهدهٔ همهٔ اعلان‌ها
                </button>
                <button
                  type="button"
                  onClick={() => setInboxSubView('preferences')}
                  className="text-xs font-medium text-ink-muted hover:text-ink py-1 cursor-pointer"
                >
                  مدیریت دسته‌ها
                </button>
              </div>
            </section>
          </div>
        </section>

        {/* Column 2: Full Account Notifications Tab & Preferences */}
        <section className="lg:col-span-7 space-y-3" aria-labelledby="preview-inbox-heading">
          <div className="flex items-center justify-between gap-2">
            <h2 id="preview-inbox-heading" className="text-sm font-bold text-ink">
              ۲. تب کامل اعلان‌ها و تنظیمات در حساب کاربری
            </h2>

            <div
              role="tablist"
              aria-label="بخش‌های پیش‌نمایش حساب کاربری"
              className="inline-flex items-center gap-1 p-0.5 rounded-lg bg-subtle dark:bg-canvas/75 border border-border"
            >
              <button
                type="button"
                role="tab"
                aria-selected={inboxSubView === 'inbox'}
                onClick={() => setInboxSubView('inbox')}
                className={`min-h-[34px] px-3 py-1 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                  inboxSubView === 'inbox'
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
                aria-selected={inboxSubView === 'preferences'}
                onClick={() => setInboxSubView('preferences')}
                className={`min-h-[34px] px-3 py-1 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                  inboxSubView === 'preferences'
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

          {inboxSubView === 'inbox' ? (
            <div className="surface-card rounded-xl overflow-hidden">
              <div className="p-4 border-b border-border flex flex-wrap items-center justify-between gap-2.5">
                <div
                  role="group"
                  aria-label="فیلتر دستهٔ اعلان‌ها"
                  className="flex items-center gap-1 p-1 rounded-xl bg-subtle dark:bg-canvas/75 border border-border overflow-x-auto max-w-full"
                >
                  <button
                    type="button"
                    aria-pressed={inboxCategory === null}
                    onClick={() => setInboxCategory(null)}
                    className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                      inboxCategory === null
                        ? 'bg-surface dark:bg-elevated text-ink shadow-xs'
                        : 'text-ink-muted hover:text-ink'
                    }`}
                  >
                    همه
                  </button>
                  {visibleCategories.map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      aria-pressed={inboxCategory === cat.id}
                      onClick={() => setInboxCategory(cat.id)}
                      className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                        inboxCategory === cat.id
                          ? 'bg-surface dark:bg-elevated text-ink shadow-xs'
                          : 'text-ink-muted hover:text-ink'
                      }`}
                    >
                      {cat.shortLabel}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-2 flex-wrap">
                  <div
                    role="group"
                    aria-label="فیلتر خوانده‌شده"
                    className="inline-flex items-center gap-1 p-0.5 rounded-lg bg-subtle dark:bg-canvas/75 border border-border"
                  >
                    <button
                      type="button"
                      aria-pressed={!inboxUnreadOnly}
                      onClick={() => setInboxUnreadOnly(false)}
                      className={`min-h-[32px] px-2.5 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                        !inboxUnreadOnly
                          ? 'bg-surface dark:bg-elevated text-ink shadow-xs'
                          : 'text-ink-muted hover:text-ink'
                      }`}
                    >
                      همه
                    </button>
                    <button
                      type="button"
                      aria-pressed={inboxUnreadOnly}
                      onClick={() => setInboxUnreadOnly(true)}
                      className={`min-h-[32px] px-2.5 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                        inboxUnreadOnly
                          ? 'bg-surface dark:bg-elevated text-accent shadow-xs'
                          : 'text-ink-muted hover:text-ink'
                      }`}
                    >
                      خوانده‌نشده
                    </button>
                  </div>

                  {(() => {
                    const hasUnreadInInboxScope = inboxCategory
                      ? visibleItemsByRole.some(
                          (item) => !item.is_read && item.category === inboxCategory,
                        )
                      : unreadCount > 0;
                    const bulkLabel = inboxCategory
                      ? `خواندن همه در «${getNotificationCategoryLabel(inboxCategory)}»`
                      : 'علامت‌گذاری همه به‌عنوان خوانده‌شده';
                    return (
                      <button
                        type="button"
                        disabled={!hasUnreadInInboxScope}
                        onClick={() => handleMarkAllRead(inboxCategory)}
                        className={`min-h-[34px] px-3 py-1.5 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 transition-all duration-150 whitespace-nowrap ${
                          hasUnreadInInboxScope
                            ? 'border-border-strong bg-surface dark:bg-elevated hover:border-accent hover:text-accent active:scale-95 text-ink cursor-pointer'
                            : 'border-border bg-subtle/50 dark:bg-canvas/40 text-ink-muted opacity-60 cursor-not-allowed'
                        }`}
                      >
                        <CheckCheck className="w-3.5 h-3.5 shrink-0" strokeWidth={2} aria-hidden="true" />
                        <span>{bulkLabel}</span>
                      </button>
                    );
                  })()}
                </div>
              </div>

              {inboxItems.length === 0 ? (
                <div className="px-4 py-12 text-center space-y-2">
                  <p className="text-sm font-semibold text-ink">
                    اعلانی با این فیلتر یافت نشد
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setInboxCategory(null);
                      setInboxUnreadOnly(false);
                    }}
                    className="min-h-[36px] px-4 py-1.5 rounded-lg border border-border-strong bg-surface hover:border-accent text-xs font-semibold text-accent transition-colors cursor-pointer"
                  >
                    نمایش همهٔ اعلان‌ها
                  </button>
                </div>
              ) : (
                <ul className="divide-y divide-border">
                  {inboxItems.map((notification) => (
                    <NotificationRow
                      key={notification.id}
                      notification={notification}
                      onOpen={handleOpenNotification}
                      onToggleRead={handleToggleRead}
                      onDelete={handleDeleteNotification}
                    />
                  ))}
                </ul>
              )}
            </div>
          ) : (
            <div className="surface-card rounded-xl p-5 space-y-5">
              <div>
                <h3 className="text-base font-bold text-ink">
                  تنظیمات دریافت اعلان بر اساس دسته
                </h3>
                <p className="text-xs text-ink-muted mt-0.5 leading-relaxed">
                  هر دسته‌ای را خاموش کنید، هنگام زدن دکمهٔ «شبیه‌سازی اعلان جدید» از آن دسته اعلانی تولید نمی‌شود.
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
                        onClick={() =>
                          setPreferences((prev) => ({
                            ...prev,
                            [cat.id]: !prev[cat.id],
                          }))
                        }
                        className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center shrink-0 rounded-lg cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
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

                <div className="py-3.5 last:pb-0 flex items-center justify-between gap-4">
                  <div className="min-w-0 space-y-0.5">
                    <p className="text-sm font-semibold text-ink">
                      نمایش پیام لحظه‌ای هنگام مرور
                    </p>
                    <p className="text-xs text-ink-muted leading-relaxed">
                      هنگام شبیه‌سازی اعلان جدید، یک پیام کوتاه در پایین صفحه همراه با دکمهٔ مشاهده نمایش داده شود.
                    </p>
                  </div>

                  <button
                    type="button"
                    role="switch"
                    aria-checked={preferences.realtime_toasts}
                    aria-label="نمایش پیام لحظه‌ای هنگام مرور"
                    onClick={() =>
                      setPreferences((prev) => ({
                        ...prev,
                        realtime_toasts: !prev.realtime_toasts,
                      }))
                    }
                    className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center shrink-0 rounded-lg cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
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
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
