import React, { Suspense, useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Activity,
  BarChart3,
  BellRing,
  CalendarCheck,
  ClipboardCheck,
  History,
  ListChecks,
  Merge,
  MessageSquarePlus,
  RefreshCw,
  SlidersHorizontal,
  Users,
} from 'lucide-react';
import type { User as SupabaseUser } from '@supabase/supabase-js';
import { usePageMeta } from '../hooks/usePageMeta';
import { PUBLIC_APP_SETTINGS_QUERY_KEY } from '../hooks/usePublicAppSettings';
import { formatPersianNumber, mirrorHorizontalInRTL } from '../utils/bilingual';
import {
  fetchAdminAuditLog,
  fetchAdminDataQualitySummary,
  fetchAdminOperationsHealth,
  fetchAdminSettings,
  fetchAdminSiteFeedback,
  fetchAdminUserGrowthStats,
  fetchAdminUsers,
  isAdminControlsMigrationMissingError,
  isAdminMigrationMissingError,
  isFeedbackMigrationMissingError,
  isUserGrowthMigrationMissingError,
  type AdminDuplicateGroup,
  type AdminFeedbackCategory,
  type AdminFeedbackStatus,
  type AdminUserGrowthRange,
  type AdminUserSortKey,
  type AuditLogSource,
} from './admin/adminActions';
import AdminDataQualityTab from './admin/AdminDataQualityTab';
import AdminUsersTab from './admin/AdminUsersTab';
import AdminAuditLogTab from './admin/AdminAuditLogTab';
import AdminMergeTab, { type MergeInitialDraft } from './admin/AdminMergeTab';
import AdminCuratedListsTab from './admin/AdminCuratedListsTab';
import AdminSettingsTab from './admin/AdminSettingsTab';
import AdminOperationsTab from './admin/AdminOperationsTab';
import AdminFeedbackTab from './admin/AdminFeedbackTab';

const AdminUserGrowthSection = React.lazy(() => import('./admin/AdminUserGrowthSection'));

interface AdminViewProps {
  user: SupabaseUser;
}

type AdminTabKey =
  | 'quality'
  | 'feedback'
  | 'merge'
  | 'lists'
  | 'users'
  | 'operations'
  | 'settings'
  | 'audit';

interface AdminTabItem {
  key: AdminTabKey;
  label: string;
  icon: React.ComponentType<{ className?: string; strokeWidth?: number; 'aria-hidden'?: boolean | 'true' }>;
}

const ADMIN_TABS: AdminTabItem[] = [
  { key: 'quality', label: 'کیفیت داده و سلامت', icon: Activity },
  { key: 'feedback', label: 'پیشنهادها و بازخورد', icon: MessageSquarePlus },
  { key: 'merge', label: 'ادغام تکراری‌ها', icon: Merge },
  { key: 'lists', label: 'فهرست‌های برگزیده', icon: ListChecks },
  { key: 'users', label: 'کاربران و نقش‌ها', icon: Users },
  { key: 'operations', label: 'عملیات و اعلان‌ها', icon: BellRing },
  { key: 'settings', label: 'تنظیمات و ساختار', icon: SlidersHorizontal },
  { key: 'audit', label: 'تاریخچهٔ تغییرات', icon: History },
];

const VALID_ADMIN_TAB_KEYS = new Set<AdminTabKey>(ADMIN_TABS.map((t) => t.key));
const VALID_USER_SORT_KEYS = new Set<AdminUserSortKey>(['default', 'newest', 'last_sign_in', 'activity']);
const USERS_PAGE_SIZE = 50;
const FEEDBACK_PAGE_SIZE = 30;

const DESKTOP_MEDIA_QUERY = '(min-width: 1024px)';

function useIsDesktop(): boolean {
  const [isDesktop, setIsDesktop] = useState<boolean>(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return true;
    }
    return window.matchMedia(DESKTOP_MEDIA_QUERY).matches;
  });

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return undefined;
    }
    const mql = window.matchMedia(DESKTOP_MEDIA_QUERY);
    const handleChange = (event: MediaQueryListEvent) => setIsDesktop(event.matches);
    mql.addEventListener?.('change', handleChange);
    return () => mql.removeEventListener?.('change', handleChange);
  }, []);

  return isDesktop;
}

export default function AdminView({ user }: AdminViewProps) {
  const isDesktop = useIsDesktop();
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();

  usePageMeta({
    title: 'مدیریت سیستم',
    description: 'پنل مدیریت کیفیت داده، پیشنهادها و بازخوردها، ادغام تکراری‌ها، کاربران و تاریخچهٔ تغییرات.',
  });

  const rawTabParam = searchParams.get('tab');
  const activeTab: AdminTabKey =
    rawTabParam && VALID_ADMIN_TAB_KEYS.has(rawTabParam as AdminTabKey)
      ? (rawTabParam as AdminTabKey)
      : 'quality';

  const rawSortParam = searchParams.get('sort');
  const userSort: AdminUserSortKey =
    rawSortParam && VALID_USER_SORT_KEYS.has(rawSortParam as AdminUserSortKey)
      ? (rawSortParam as AdminUserSortKey)
      : 'default';

  const setActiveTab = (nextTab: AdminTabKey, nextUserSort?: AdminUserSortKey) => {
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        if (nextTab === 'quality') {
          next.delete('tab');
        } else {
          next.set('tab', nextTab);
        }
        if (nextTab !== 'users') {
          next.delete('sort');
        } else if (nextUserSort !== undefined) {
          if (nextUserSort === 'default') next.delete('sort');
          else next.set('sort', nextUserSort);
        }
        return next;
      },
      { replace: false },
    );
  };

  const [mergeDraft, setMergeDraft] = useState<{ key: number; draft: MergeInitialDraft } | null>(null);
  const [userSearch, setUserSearch] = useState('');
  const [userRoleFilter, setUserRoleFilter] = useState('all');
  const [userPage, setUserPage] = useState(1);
  const [userGrowthRange, setUserGrowthRange] = useState<AdminUserGrowthRange>('30d');
  const [feedbackStatusFilter, setFeedbackStatusFilter] = useState<'all' | AdminFeedbackStatus>('all');
  const [feedbackCategoryFilter, setFeedbackCategoryFilter] = useState<'all' | AdminFeedbackCategory>('all');
  const [feedbackSearch, setFeedbackSearch] = useState('');
  const [feedbackPage, setFeedbackPage] = useState(1);
  const [auditSourceFilter, setAuditSourceFilter] = useState<AuditLogSource>('all');
  const [auditSearch, setAuditSearch] = useState('');
  const mainRef = useRef<HTMLElement | null>(null);
  const tabButtonRefs = useRef<Partial<Record<AdminTabKey, HTMLButtonElement | null>>>({});

  const handleUserSearchChange = (val: string) => {
    setUserSearch(val);
    setUserPage(1);
  };

  const handleUserRoleFilterChange = (val: string) => {
    setUserRoleFilter(val);
    setUserPage(1);
  };

  const handleUserSortChange = (val: AdminUserSortKey) => {
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        next.set('tab', 'users');
        if (val === 'default') next.delete('sort');
        else next.set('sort', val);
        return next;
      },
      { replace: true },
    );
    setUserPage(1);
  };

  const handleOpenRecentSignups = () => {
    setUserRoleFilter('all');
    setUserSearch('');
    setUserPage(1);
    setActiveTab('users', 'newest');
  };

  const handleFeedbackStatusFilterChange = (val: 'all' | AdminFeedbackStatus) => {
    setFeedbackStatusFilter(val);
    setFeedbackPage(1);
  };

  const handleFeedbackCategoryFilterChange = (val: 'all' | AdminFeedbackCategory) => {
    setFeedbackCategoryFilter(val);
    setFeedbackPage(1);
  };

  const handleFeedbackSearchChange = (val: string) => {
    setFeedbackSearch(val);
    setFeedbackPage(1);
  };

  const handleStartMergeFromGroup = (group: AdminDuplicateGroup) => {
    const kind = group.kind === 'book_isbn' ? 'book' : 'edition';
    const first = group.items[0];
    const second = group.items[1];
    setMergeDraft({
      key: Date.now(),
      draft: {
        kind,
        source: second
          ? {
              id: second.id,
              title: second.title,
              subtitle: second.subtitle,
              meta: '',
              related_count: 0,
              is_verified: false,
              href: second.href,
            }
          : null,
        target: first
          ? {
              id: first.id,
              title: first.title,
              subtitle: first.subtitle,
              meta: '',
              related_count: 0,
              is_verified: false,
              href: first.href,
            }
          : null,
      },
    });
    setActiveTab('merge');
    if (typeof window !== 'undefined' && typeof mainRef.current?.scrollIntoView === 'function') {
      mainRef.current.scrollIntoView({ behavior: 'auto', block: 'start' });
    }
  };

  const qualityQuery = useQuery({
    queryKey: ['admin', 'data_quality'],
    queryFn: fetchAdminDataQualitySummary,
    retry: (count, err) => !isAdminMigrationMissingError(err) && count < 1,
  });

  const usersQuery = useQuery({
    queryKey: ['admin', 'users', userSearch, userRoleFilter, userSort, userPage],
    queryFn: () =>
      fetchAdminUsers({
        search: userSearch,
        role: userRoleFilter,
        sort: userSort,
        limit: USERS_PAGE_SIZE,
        offset: (userPage - 1) * USERS_PAGE_SIZE,
      }),
    enabled: activeTab === 'users',
    retry: (count, err) => !isAdminMigrationMissingError(err) && count < 1,
  });

  const settingsQuery = useQuery({
    queryKey: ['admin', 'settings'],
    queryFn: fetchAdminSettings,
    enabled: activeTab === 'settings',
    retry: (count, err) => !isAdminControlsMigrationMissingError(err) && count < 1,
  });

  const operationsQuery = useQuery({
    queryKey: ['admin', 'operations'],
    queryFn: () => fetchAdminOperationsHealth(40),
    enabled: activeTab === 'operations',
    retry: (count, err) => !isAdminControlsMigrationMissingError(err) && count < 1,
  });

  const feedbackSummaryQuery = useQuery({
    queryKey: ['admin', 'feedback', 'summary'],
    queryFn: () => fetchAdminSiteFeedback({ limit: 1, offset: 0 }),
    enabled: activeTab !== 'feedback',
    retry: (count, err) => !isFeedbackMigrationMissingError(err) && count < 1,
  });

  const feedbackQuery = useQuery({
    queryKey: [
      'admin',
      'feedback',
      feedbackStatusFilter,
      feedbackCategoryFilter,
      feedbackSearch,
      feedbackPage,
    ],
    queryFn: () =>
      fetchAdminSiteFeedback({
        status: feedbackStatusFilter,
        category: feedbackCategoryFilter,
        search: feedbackSearch,
        limit: FEEDBACK_PAGE_SIZE,
        offset: (feedbackPage - 1) * FEEDBACK_PAGE_SIZE,
      }),
    enabled: activeTab === 'feedback',
    retry: (count, err) => !isFeedbackMigrationMissingError(err) && count < 1,
  });

  const auditQuery = useQuery({
    queryKey: ['admin', 'audit_log', auditSourceFilter, auditSearch],
    queryFn: () => fetchAdminAuditLog({ source: auditSourceFilter, search: auditSearch }),
    enabled: activeTab === 'audit',
    retry: (count, err) => !isAdminMigrationMissingError(err) && count < 1,
  });

  const userGrowthQuery = useQuery({
    queryKey: ['admin', 'user_growth', userGrowthRange],
    queryFn: () => fetchAdminUserGrowthStats(userGrowthRange),
    enabled: activeTab === 'quality' || activeTab === 'users',
    retry: (count, err) => !isUserGrowthMigrationMissingError(err) && count < 1,
  });

  const migrationMissing =
    isAdminMigrationMissingError(qualityQuery.error) ||
    isAdminMigrationMissingError(usersQuery.error) ||
    isAdminMigrationMissingError(auditQuery.error);

  const isRefreshing =
    qualityQuery.isFetching ||
    userGrowthQuery.isFetching ||
    feedbackSummaryQuery.isFetching ||
    feedbackQuery.isFetching ||
    usersQuery.isFetching ||
    settingsQuery.isFetching ||
    operationsQuery.isFetching ||
    auditQuery.isFetching;

  const handleRefreshAll = () => {
    void Promise.all([
      qualityQuery.refetch(),
      activeTab === 'quality' || activeTab === 'users' ? userGrowthQuery.refetch() : Promise.resolve(),
      activeTab !== 'feedback' ? feedbackSummaryQuery.refetch() : Promise.resolve(),
      activeTab === 'feedback' ? feedbackQuery.refetch() : Promise.resolve(),
      activeTab === 'users' ? usersQuery.refetch() : Promise.resolve(),
      activeTab === 'settings' ? settingsQuery.refetch() : Promise.resolve(),
      activeTab === 'operations' ? operationsQuery.refetch() : Promise.resolve(),
      activeTab === 'audit' ? auditQuery.refetch() : Promise.resolve(),
    ]);
  };

  const handleRoleUpdated = () => {
    void queryClient.invalidateQueries({ queryKey: ['admin', 'users'] });
    void queryClient.invalidateQueries({ queryKey: ['admin', 'user_growth'] });
    void queryClient.invalidateQueries({ queryKey: ['admin', 'audit_log'] });
    void queryClient.invalidateQueries({ queryKey: ['admin', 'data_quality'] });
  };

  const handleSettingUpdated = () => {
    void queryClient.invalidateQueries({ queryKey: ['admin', 'settings'] });
    void queryClient.invalidateQueries({ queryKey: ['admin', 'audit_log'] });
    void queryClient.invalidateQueries({ queryKey: PUBLIC_APP_SETTINGS_QUERY_KEY });
  };

  const handleOperationsUpdated = () => {
    void queryClient.invalidateQueries({ queryKey: ['admin', 'operations'] });
    void queryClient.invalidateQueries({ queryKey: ['admin', 'data_quality'] });
    void queryClient.invalidateQueries({ queryKey: ['admin', 'audit_log'] });
  };

  const handleFeedbackUpdated = () => {
    void queryClient.invalidateQueries({ queryKey: ['admin', 'feedback'] });
    void queryClient.invalidateQueries({ queryKey: ['admin', 'audit_log'] });
  };

  const handleTabKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>, key: AdminTabKey) => {
    const idx = ADMIN_TABS.findIndex((t) => t.key === key);
    if (idx === -1) return;

    let nextIdx: number | null = null;
    if (e.key === 'Home') {
      nextIdx = 0;
    } else if (e.key === 'End') {
      nextIdx = ADMIN_TABS.length - 1;
    } else if (e.key === 'ArrowDown') {
      nextIdx = (idx + 1) % ADMIN_TABS.length;
    } else if (e.key === 'ArrowUp') {
      nextIdx = (idx - 1 + ADMIN_TABS.length) % ADMIN_TABS.length;
    } else {
      const dir = mirrorHorizontalInRTL(e.key, e.currentTarget);
      if (dir === 'next') nextIdx = (idx + 1) % ADMIN_TABS.length;
      else if (dir === 'prev') nextIdx = (idx - 1 + ADMIN_TABS.length) % ADMIN_TABS.length;
    }

    if (nextIdx !== null) {
      e.preventDefault();
      const nextKey = ADMIN_TABS[nextIdx].key;
      setActiveTab(nextKey);
      tabButtonRefs.current[nextKey]?.focus();
    }
  };

  const activeTabMeta = ADMIN_TABS.find((t) => t.key === activeTab) || ADMIN_TABS[0];
  const totals = qualityQuery.data?.totals;
  const queue = qualityQuery.data?.queue;
  const gaps = qualityQuery.data?.gaps;
  const newFeedbackCount =
    feedbackQuery.data?.counts?.new ?? feedbackSummaryQuery.data?.counts?.new ?? 0;
  const recentSignupsCount =
    usersQuery.data?.counts?.recent_7d ?? totals?.users_last_7d ?? 0;

  const renderTabButton = (tab: AdminTabItem, layout: 'sidebar' | 'mobile') => {
    const isSelected = activeTab === tab.key;
    const Icon = tab.icon;
    const showNewFeedbackCount = tab.key === 'feedback' && newFeedbackCount > 0;
    const showRecentSignupsCount = tab.key === 'users' && recentSignupsCount > 0;

    if (layout === 'mobile') {
      return (
        <button
          key={tab.key}
          ref={(el) => {
            tabButtonRefs.current[tab.key] = el;
          }}
          id={`admin-tab-${tab.key}`}
          type="button"
          role="tab"
          aria-selected={isSelected}
          aria-controls={`admin-panel-${tab.key}`}
          tabIndex={isSelected ? 0 : -1}
          onClick={() => setActiveTab(tab.key)}
          onKeyDown={(e) => handleTabKeyDown(e, tab.key)}
          className={`min-h-[40px] px-3.5 py-2 rounded-lg text-xs sm:text-sm font-medium whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
            isSelected
              ? 'bg-accent text-accent-fg'
              : 'bg-subtle text-ink-muted hover:text-ink'
          }`}
        >
          <Icon className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
          <span>{tab.label}</span>
          {showNewFeedbackCount && (
            <span
              className={`tabular-nums text-[11px] font-bold ${
                isSelected ? 'text-accent-fg/95' : 'text-accent'
              }`}
            >
              ({formatPersianNumber(newFeedbackCount)})
            </span>
          )}
          {showRecentSignupsCount && (
            <span
              title={`${formatPersianNumber(recentSignupsCount)} عضویت جدید در ۷ روز اخیر`}
              className={`tabular-nums text-[11px] font-bold ${
                isSelected ? 'text-accent-fg/95' : 'text-success'
              }`}
            >
              (+{formatPersianNumber(recentSignupsCount)})
            </span>
          )}
        </button>
      );
    }

    return (
      <button
        key={tab.key}
        ref={(el) => {
          tabButtonRefs.current[tab.key] = el;
        }}
        id={`admin-tab-${tab.key}`}
        type="button"
        role="tab"
        aria-selected={isSelected}
        aria-controls={`admin-panel-${tab.key}`}
        tabIndex={isSelected ? 0 : -1}
        onClick={() => setActiveTab(tab.key)}
        onKeyDown={(e) => handleTabKeyDown(e, tab.key)}
        className={`w-full min-h-[40px] px-3 py-2 rounded-lg text-sm font-medium flex items-center justify-between gap-2 text-start transition-colors cursor-pointer whitespace-nowrap ${
          isSelected
            ? 'bg-accent-soft text-accent font-semibold'
            : 'text-ink-muted hover:text-ink hover:bg-subtle'
        }`}
      >
        <span className="flex items-center gap-2 min-w-0">
          <Icon className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
          <span className="truncate">{tab.label}</span>
        </span>
        {showNewFeedbackCount && (
          <span className="tabular-nums text-xs font-bold text-accent shrink-0">
            {formatPersianNumber(newFeedbackCount)}
          </span>
        )}
        {showRecentSignupsCount && (
          <span
            title={`${formatPersianNumber(recentSignupsCount)} عضویت جدید در ۷ روز اخیر`}
            className="tabular-nums text-xs font-bold text-success shrink-0"
          >
            +{formatPersianNumber(recentSignupsCount)}
          </span>
        )}
      </button>
    );
  };

  return (
    <main ref={mainRef} className="surface-card rounded-xl p-4 sm:p-6 space-y-6 overflow-x-clip" dir="rtl">
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-border pb-5">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold text-ink text-balance">مدیریت سیستم</h1>
          <p className="text-sm text-ink-muted">
            پایش کیفیت داده، مدیریت نقش کاربران و پیگیری تاریخچهٔ تغییرات
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-4 text-xs text-ink-muted tabular-nums">
          {totals && queue && gaps && (
            <div className="flex items-center gap-x-3 gap-y-1 flex-wrap">
              <span className="inline-flex items-baseline gap-1.5">
                <span>
                  کاربران: <strong className="text-ink font-semibold">{formatPersianNumber(totals.users)}</strong>
                </span>
                {recentSignupsCount > 0 && (
                  <button
                    type="button"
                    onClick={handleOpenRecentSignups}
                    className="text-success font-semibold hover:underline cursor-pointer whitespace-nowrap"
                    title="مشاهدهٔ تازه‌واردها در تب کاربران"
                  >
                    (+{formatPersianNumber(recentSignupsCount)} این هفته)
                  </button>
                )}
              </span>
              <span aria-hidden="true" className="text-border-strong">·</span>
              <span>
                صف باز: <strong className="text-ink font-semibold">{formatPersianNumber(queue.pending_submissions)}</strong>
              </span>
              <span aria-hidden="true" className="text-border-strong">·</span>
              <span>
                شابک مشکوک:{' '}
                <strong className={gaps.books_suspicious_isbn > 0 ? 'text-danger font-semibold' : 'text-ink font-semibold'}>
                  {formatPersianNumber(gaps.books_suspicious_isbn)}
                </strong>
              </span>
            </div>
          )}

          <button
            type="button"
            onClick={handleRefreshAll}
            disabled={isRefreshing}
            className="min-h-[40px] px-3.5 py-2 rounded-lg border border-border-strong bg-surface text-ink text-xs font-semibold hover:border-accent hover:text-accent disabled:opacity-60 inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`}
              strokeWidth={1.75}
              aria-hidden="true"
            />
            <span>به‌روزرسانی</span>
          </button>
        </div>
      </header>

      {migrationMissing ? (
        <section
          role="alert"
          className="border border-warning/40 bg-warning-soft/30 rounded-xl p-6 space-y-3"
        >
          <h2 className="text-base font-bold text-ink">
            مهاجرت دیتابیس صفحهٔ مدیریت هنوز اجرا نشده است
          </h2>
          <p className="text-sm text-ink-muted leading-relaxed">
            برای فعال شدن مدیریت کاربران، گزارش کیفیت داده و تاریخچهٔ تغییرات، فایل SQL زیر را روی Supabase اجرا کنید و سپس صفحه را دوباره بارگذاری نمایید:
          </p>
          <code
            dir="ltr"
            className="block w-fit max-w-full overflow-x-auto break-all px-3 py-1.5 rounded-lg bg-surface border border-border text-xs text-ink font-mono"
          >
            supabase/migrations/20261218030000_admin_console_rpcs.sql
          </code>
        </section>
      ) : (
        <>
          {!isDesktop && (
            <div
              role="tablist"
              aria-label="بخش‌های مدیریت سیستم"
              className="flex sm:flex-wrap gap-2 overflow-x-auto sm:overflow-x-visible pb-2 sm:pb-0 -mx-1 px-1 sm:mx-0 sm:px-0"
            >
              {ADMIN_TABS.map((tab) => renderTabButton(tab, 'mobile'))}
            </div>
          )}

          <div
            className={`grid gap-6 items-start ${
              isDesktop ? 'grid-cols-1 lg:grid-cols-[216px_minmax(0,1fr)]' : 'grid-cols-1'
            }`}
          >
            {isDesktop && (
              <aside className="sticky top-20 space-y-5" aria-label="ناوبری مدیریت سیستم">
                <div role="tablist" aria-orientation="vertical" aria-label="بخش‌های مدیریت" className="space-y-1">
                  <p className="px-3 pb-1 text-xs font-semibold text-ink-muted">مدیریت اصلی</p>
                  {ADMIN_TABS.map((tab) => renderTabButton(tab, 'sidebar'))}
                </div>

                <div className="border-t border-border pt-4 space-y-1">
                  <p className="px-3 pb-1 text-xs font-semibold text-ink-muted">دسترسی سریع</p>
                  <Link
                    to="/moderate"
                    className="w-full min-h-[40px] px-3 py-2 rounded-lg text-sm font-medium text-ink-muted hover:text-ink hover:bg-subtle flex items-center gap-2 whitespace-nowrap"
                  >
                    <ClipboardCheck className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                    <span>کارتابل بررسی</span>
                  </Link>
                  <Link
                    to="/first-print-review"
                    className="w-full min-h-[40px] px-3 py-2 rounded-lg text-sm font-medium text-ink-muted hover:text-ink hover:bg-subtle flex items-center gap-2 whitespace-nowrap"
                  >
                    <CalendarCheck className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                    <span>بررسی سال چاپ اول</span>
                  </Link>
                  <Link
                    to="/stats"
                    className="w-full min-h-[40px] px-3 py-2 rounded-lg text-sm font-medium text-ink-muted hover:text-ink hover:bg-subtle flex items-center gap-2 whitespace-nowrap"
                  >
                    <BarChart3 className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                    <span>آمار عمومی کاتالوگ</span>
                  </Link>
                </div>
              </aside>
            )}

            <section
              id={`admin-panel-${activeTab}`}
              role="tabpanel"
              aria-labelledby={`admin-tab-${activeTab}`}
              className="min-w-0 space-y-4"
            >
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2 className="text-lg font-bold text-ink">{activeTabMeta.label}</h2>
              </div>

              {activeTab === 'quality' ? (
                <div className="space-y-8">
                  <Suspense
                    fallback={
                      <div className="h-72 rounded-xl border border-border bg-subtle/40 animate-pulse" />
                    }
                  >
                    <AdminUserGrowthSection
                      data={userGrowthQuery.data}
                      range={userGrowthRange}
                      loading={userGrowthQuery.isLoading}
                      isError={userGrowthQuery.isError}
                      error={userGrowthQuery.error}
                      compact
                      onRangeChange={setUserGrowthRange}
                      onRefetch={() => void userGrowthQuery.refetch()}
                      onOpenUsersTab={handleOpenRecentSignups}
                    />
                  </Suspense>
                  <div className="border-t border-border pt-6 space-y-4">
                    <h3 className="text-base font-bold text-ink">وضعیت کاتالوگ و کیفیت داده</h3>
                    <AdminDataQualityTab
                      data={qualityQuery.data}
                      loading={qualityQuery.isLoading}
                      isError={qualityQuery.isError}
                      onRefetch={() => void qualityQuery.refetch()}
                      onStartMerge={handleStartMergeFromGroup}
                    />
                  </div>
                </div>
              ) : activeTab === 'feedback' ? (
                <AdminFeedbackTab
                  data={feedbackQuery.data}
                  loading={feedbackQuery.isLoading}
                  isError={feedbackQuery.isError}
                  error={feedbackQuery.error}
                  statusFilter={feedbackStatusFilter}
                  categoryFilter={feedbackCategoryFilter}
                  searchQuery={feedbackSearch}
                  page={feedbackPage}
                  pageSize={FEEDBACK_PAGE_SIZE}
                  onStatusFilterChange={handleFeedbackStatusFilterChange}
                  onCategoryFilterChange={handleFeedbackCategoryFilterChange}
                  onSearchChange={handleFeedbackSearchChange}
                  onPageChange={setFeedbackPage}
                  onRefetch={() => void feedbackQuery.refetch()}
                  onUpdated={handleFeedbackUpdated}
                />
              ) : activeTab === 'merge' ? (
                <AdminMergeTab
                  key={mergeDraft?.key ?? 'default'}
                  initialDraft={mergeDraft?.draft ?? null}
                  onMerged={() => {
                    void qualityQuery.refetch();
                  }}
                />
              ) : activeTab === 'lists' ? (
                <AdminCuratedListsTab userId={user.id} />
              ) : activeTab === 'users' ? (
                <div className="space-y-8">
                  <Suspense
                    fallback={
                      <div className="h-72 rounded-xl border border-border bg-subtle/40 animate-pulse" />
                    }
                  >
                    <AdminUserGrowthSection
                      data={userGrowthQuery.data}
                      range={userGrowthRange}
                      loading={userGrowthQuery.isLoading}
                      isError={userGrowthQuery.isError}
                      error={userGrowthQuery.error}
                      onRangeChange={setUserGrowthRange}
                      onRefetch={() => void userGrowthQuery.refetch()}
                    />
                  </Suspense>
                  <div className="border-t border-border pt-6 space-y-4">
                    <h3 className="text-base font-bold text-ink">فهرست کاربران</h3>
                    <AdminUsersTab
                      currentUserId={user.id}
                      data={usersQuery.data}
                      loading={usersQuery.isLoading}
                      isError={usersQuery.isError}
                      searchQuery={userSearch}
                      roleFilter={userRoleFilter}
                      sortBy={userSort}
                      page={userPage}
                      pageSize={USERS_PAGE_SIZE}
                      onSearchChange={handleUserSearchChange}
                      onRoleFilterChange={handleUserRoleFilterChange}
                      onSortChange={handleUserSortChange}
                      onPageChange={setUserPage}
                      onRefetch={() => void usersQuery.refetch()}
                      onRoleUpdated={handleRoleUpdated}
                    />
                  </div>
                </div>
              ) : activeTab === 'operations' ? (
                <AdminOperationsTab
                  data={operationsQuery.data}
                  loading={operationsQuery.isLoading}
                  isError={operationsQuery.isError}
                  error={operationsQuery.error}
                  onRefetch={() => void operationsQuery.refetch()}
                  onActionCompleted={handleOperationsUpdated}
                />
              ) : activeTab === 'settings' ? (
                <AdminSettingsTab
                  data={settingsQuery.data}
                  loading={settingsQuery.isLoading}
                  isError={settingsQuery.isError}
                  error={settingsQuery.error}
                  onRefetch={() => void settingsQuery.refetch()}
                  onSettingUpdated={handleSettingUpdated}
                />
              ) : (
                <AdminAuditLogTab
                  data={auditQuery.data}
                  loading={auditQuery.isLoading}
                  isError={auditQuery.isError}
                  sourceFilter={auditSourceFilter}
                  searchQuery={auditSearch}
                  onSourceFilterChange={setAuditSourceFilter}
                  onSearchChange={setAuditSearch}
                  onRefetch={() => void auditQuery.refetch()}
                />
              )}
            </section>
          </div>

          {!isDesktop && (
            <nav
              aria-label="دسترسی سریع مدیریت"
              className="border-t border-border pt-4 flex flex-wrap items-center gap-2"
            >
              <span className="text-xs font-semibold text-ink-muted w-full sm:w-auto sm:me-1">
                دسترسی سریع:
              </span>
              <Link
                to="/moderate"
                className="min-h-[38px] px-3 py-1.5 rounded-lg border border-border bg-subtle/50 text-xs font-medium text-ink hover:border-accent hover:text-accent inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <ClipboardCheck className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                <span>کارتابل بررسی</span>
              </Link>
              <Link
                to="/first-print-review"
                className="min-h-[38px] px-3 py-1.5 rounded-lg border border-border bg-subtle/50 text-xs font-medium text-ink hover:border-accent hover:text-accent inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <CalendarCheck className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                <span>بررسی سال چاپ اول</span>
              </Link>
              <Link
                to="/stats"
                className="min-h-[38px] px-3 py-1.5 rounded-lg border border-border bg-subtle/50 text-xs font-medium text-ink hover:border-accent hover:text-accent inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <BarChart3 className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                <span>آمار عمومی کاتالوگ</span>
              </Link>
            </nav>
          )}
        </>
      )}
    </main>
  );
}
