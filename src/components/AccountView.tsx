import React, { useEffect, useMemo } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import type { User } from '@supabase/supabase-js';
import {
  AlertCircle,
  Bell,
  BookmarkCheck,
  FileText,
  LayoutDashboard,
  Library,
  Mail,
  Settings,
  UserCheck,
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useUserRole } from '../hooks/useUserRole';
import { usePageMeta } from '../hooks/usePageMeta';
import { useAccountOverview, useMyLibrary } from '../hooks/useUserAccount';
import { useNotificationPopoverFeed } from '../hooks/useNotifications';
import { isAccountMigrationMissingError } from './account/accountActions';
import { applyThemePreference, type ThemeMode } from '../utils/theme';
import { formatPersianNumber } from '../utils/bilingual';
import AccountOverviewSection, { type AccountTabId } from './account/AccountOverviewSection';
import NotificationsSection from './account/NotificationsSection';
import PersonalLibrarySection from './account/PersonalLibrarySection';
import ContactRequestsSection from './account/ContactRequestsSection';
import SavedSearchesSection from './account/SavedSearchesSection';
import MyContributionsSection from './account/MyContributionsSection';
import ProfileAndClaimsSection from './account/ProfileAndClaimsSection';
import SettingsAndSecuritySection from './account/SettingsAndSecuritySection';

export interface AccountViewProps {
  user: User;
  onThemeApplied?: (resolved: ThemeMode) => void;
}

const VALID_TABS: AccountTabId[] = [
  'overview',
  'notifications',
  'library',
  'contacts',
  'searches',
  'contributions',
  'profile',
  'settings',
];

function isAccountTab(val: string | null): val is AccountTabId {
  return Boolean(val && VALID_TABS.includes(val as AccountTabId));
}

export default function AccountView({ user, onThemeApplied }: AccountViewProps) {
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();

  const rawTab = searchParams.get('tab');
  const activeTab: AccountTabId = isAccountTab(rawTab) ? rawTab : 'overview';

  usePageMeta({
    title: 'حساب کاربری',
    description: 'مدیریت کتابخانهٔ شخصی، درخواست‌های تماس و امانت، جست‌وجوهای ذخیره‌شده و تنظیمات حساب.',
  });

  const claimPersonParam = searchParams.get('claimPerson') || '';
  const rawClaimRole = searchParams.get('claimRole');
  const claimRoleParam: 'playwright' | 'translator' | 'director' =
    rawClaimRole === 'translator' || rawClaimRole === 'director' ? rawClaimRole : 'playwright';

  const { role: userRole, canModerate, isLoading: roleLoading } = useUserRole(user);
  const overviewQuery = useAccountOverview(user.id);
  const libraryQuery = useMyLibrary(user.id);
  const notificationsFeedQuery = useNotificationPopoverFeed(user.id);

  const overview = overviewQuery.data || null;
  const migrationMissing =
    overviewQuery.isError && isAccountMigrationMissingError(overviewQuery.error);

  const approvedClaims = useMemo(
    () => (overview?.claims || []).filter((c) => c.status === 'approved'),
    [overview?.claims]
  );

  const pendingIncomingContacts = overview?.contacts?.pending_incoming || 0;
  const unreadNotificationsCount = notificationsFeedQuery.data?.unread_count || 0;

  // Sync saved theme preference once loaded from Supabase
  const savedThemePref = overview?.profile?.theme_preference;
  useEffect(() => {
    if (!savedThemePref) return;
    const resolved = applyThemePreference(savedThemePref);
    onThemeApplied?.(resolved);
  }, [savedThemePref, onThemeApplied]);

  const setActiveTab = (tab: AccountTabId) => {
    const next = new URLSearchParams(searchParams);
    if (tab === 'overview') {
      next.delete('tab');
    } else {
      next.set('tab', tab);
    }
    if (tab !== 'profile') {
      next.delete('claimPerson');
      next.delete('claimRole');
    }
    if (tab !== 'notifications') {
      next.delete('view');
    }
    setSearchParams(next, { replace: false });
  };

  const handleSignOut = async () => {
    try {
      await supabase?.auth.signOut();
    } finally {
      queryClient.clear();
    }
  };

  const navItems: Array<{
    id: AccountTabId;
    label: string;
    icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
    count?: number;
  }> = [
    { id: 'overview', label: 'نمای کلی', icon: LayoutDashboard },
    {
      id: 'notifications',
      label: 'اعلان‌ها',
      icon: Bell,
      count: unreadNotificationsCount > 0 ? unreadNotificationsCount : undefined,
    },
    {
      id: 'library',
      label: 'کتابخانهٔ من',
      icon: Library,
      count: overview?.library?.total,
    },
    {
      id: 'contacts',
      label: 'درخواست‌های تماس و امانت',
      icon: Mail,
      count: pendingIncomingContacts > 0 ? pendingIncomingContacts : undefined,
    },
    {
      id: 'searches',
      label: 'جست‌وجوهای ذخیره‌شده',
      icon: BookmarkCheck,
      count: overview?.saved_searches_count,
    },
    { id: 'contributions', label: 'مشارکت‌ها و ویرایش‌ها', icon: FileText },
    { id: 'profile', label: 'پروفایل و اتصال به آثار', icon: UserCheck },
    { id: 'settings', label: 'تنظیمات و امنیت', icon: Settings },
  ];

  const handleTabStripKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const idx = VALID_TABS.indexOf(activeTab);
    if (idx === -1) return;
    // RTL mirroring: ArrowLeft moves to next tab, ArrowRight moves to previous tab
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      setActiveTab(VALID_TABS[(idx + 1) % VALID_TABS.length]);
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      setActiveTab(VALID_TABS[(idx - 1 + VALID_TABS.length) % VALID_TABS.length]);
    }
  };

  return (
    <main className="max-w-6xl mx-auto space-y-5" dir="rtl">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-ink">حساب کاربری</h1>
          <p className="text-xs text-ink-muted mt-0.5">
            مدیریت کتابخانهٔ شخصی، درخواست‌های تماس و امانت، جست‌وجوهای ذخیره‌شده، مشارکت‌ها و تنظیمات حساب.
          </p>
        </div>

        <Link
          to="/library"
          className="inline-flex items-center gap-1.5 min-h-[44px] sm:min-h-[38px] px-3.5 py-1.5 rounded-lg border border-border-strong bg-surface hover:border-accent hover:text-accent text-xs font-semibold text-ink transition-colors whitespace-nowrap shrink-0"
        >
          <Library className="w-4 h-4 text-accent" strokeWidth={1.75} aria-hidden="true" />
          <span>صفحهٔ اختصاصی کتابخانه</span>
        </Link>
      </div>

      {migrationMissing && (
        <div
          role="status"
          className="p-4 rounded-xl bg-subtle border border-border flex items-start gap-2.5 text-xs text-ink-muted leading-relaxed"
        >
          <AlertCircle className="w-4 h-4 text-warning shrink-0 mt-0.5" strokeWidth={1.75} aria-hidden="true" />
          <span>
            جدول‌های جدید بخش کاربری (کتابخانهٔ شخصی، جست‌وجوهای ذخیره‌شده، درخواست‌های تماس و امانت و پروفایل حرفه‌ای) هنوز روی پایگاه دادهٔ متصل اعمال نشده‌اند. پس از اجرای مایگریشن جدید سوپابیس، تمام این بخش‌ها به‌صورت خودکار فعال می‌شوند.
          </span>
        </div>
      )}

      {/* Mobile horizontal scrollable tab bar */}
      <div
        role="tablist"
        tabIndex={-1}
        aria-label="بخش‌های حساب کاربری"
        onKeyDown={handleTabStripKeyDown}
        className="lg:hidden flex items-center gap-1.5 p-1 bg-subtle dark:bg-canvas/75 rounded-xl border border-border overflow-x-auto snap-x snap-mandatory scroll-px-2"
      >
        {navItems.map((item) => {
          const Icon = item.icon;
          const selected = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={selected}
              onClick={() => setActiveTab(item.id)}
              className={`snap-start min-h-[44px] px-3.5 py-2 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 tabular-nums ${
                selected
                  ? 'bg-surface dark:bg-elevated text-accent shadow-sm'
                  : 'text-ink-muted hover:text-ink'
              }`}
            >
              <Icon className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} />
              <span>{item.label}</span>
              {typeof item.count === 'number' && item.count > 0 && (
                <span className={selected ? 'text-xs text-accent' : 'text-xs text-ink-muted'}>
                  ({formatPersianNumber(item.count)})
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Desktop 2-column layout: 248px right sidebar + main workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-[248px_minmax(0,1fr)] gap-6 items-start">
        <aside className="hidden lg:block sticky top-[76px]" aria-label="ناوبری حساب کاربری">
          <div
            role="tablist"
            tabIndex={-1}
            aria-orientation="vertical"
            aria-label="بخش‌های حساب کاربری"
            onKeyDown={handleTabStripKeyDown}
            className="surface-card rounded-xl p-2 space-y-1"
          >
            {navItems.map((item) => {
              const Icon = item.icon;
              const selected = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => setActiveTab(item.id)}
                  className={`w-full min-h-[42px] px-3 py-2 rounded-lg text-sm font-medium flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                    selected
                      ? 'bg-accent-soft text-accent font-semibold'
                      : 'text-ink-muted hover:text-ink hover:bg-subtle'
                  }`}
                >
                  <span className="inline-flex items-center gap-2.5 min-w-0">
                    <Icon className="w-4 h-4 shrink-0" strokeWidth={1.75} />
                    <span className="truncate">{item.label}</span>
                  </span>
                  {typeof item.count === 'number' && item.count > 0 && (
                    <span
                      className={`text-xs tabular-nums shrink-0 ${
                        item.id === 'contacts' || item.id === 'notifications'
                          ? 'font-bold text-accent'
                          : 'text-ink-muted'
                      }`}
                    >
                      {formatPersianNumber(item.count)}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </aside>

        <div className="min-w-0">
          {activeTab === 'overview' && (
            <AccountOverviewSection
              user={user}
              userRole={userRole}
              roleLoading={roleLoading}
              overview={overview}
              recentLibraryEntries={libraryQuery.data?.entries || []}
              approvedClaims={approvedClaims}
              onNavigateTab={setActiveTab}
            />
          )}

          {activeTab === 'notifications' && (
            <NotificationsSection userId={user.id} canModerate={canModerate} />
          )}

          {activeTab === 'library' && (
            <PersonalLibrarySection userId={user.id} compactHeader />
          )}

          {activeTab === 'contacts' && (
            <ContactRequestsSection userId={user.id} approvedClaims={approvedClaims} />
          )}

          {activeTab === 'searches' && <SavedSearchesSection userId={user.id} />}

          {activeTab === 'contributions' && (
            <MyContributionsSection
              user={user}
              contributionStats={overview?.contributions || null}
            />
          )}

          {activeTab === 'profile' && (
            <ProfileAndClaimsSection
              user={user}
              profile={overview?.profile || null}
              claims={overview?.claims || []}
              initialClaimPerson={claimPersonParam}
              initialClaimRole={claimRoleParam}
            />
          )}

          {activeTab === 'settings' && (
            <SettingsAndSecuritySection
              user={user}
              profile={overview?.profile || null}
              approvedClaims={approvedClaims}
              onThemeApplied={onThemeApplied}
              onSignOut={handleSignOut}
            />
          )}
        </div>
      </div>
    </main>
  );
}
