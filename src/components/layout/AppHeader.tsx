import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import type { User as SupabaseUser } from '@supabase/supabase-js';
import { Library, LogIn, Menu, Moon, Search, Sun, X } from 'lucide-react';
import { getFocusableElements, trapTabKeyInElements } from '../../utils/menuKeyboard';
import DesktopNavigation from './DesktopNavigation';
import ProfileMenu from './ProfileMenu';
import MobileNavigationDrawer from './MobileNavigationDrawer';
import NotificationBellPopover from '../notifications/NotificationBellPopover';

interface AppHeaderProps {
  user: SupabaseUser | null;
  canModerate: boolean;
  isAdmin?: boolean;
  displayName: string;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  onOpenQuickSearch: () => void;
  onOpenFeedback?: () => void;
  onSignOut: () => Promise<void>;
}

export default function AppHeader({
  user,
  canModerate,
  isAdmin = false,
  displayName,
  theme,
  onToggleTheme,
  onOpenQuickSearch,
  onOpenFeedback,
  onSignOut,
}: AppHeaderProps) {
  const location = useLocation();
  const routeKey = `${location.pathname}${location.search}`;
  const [menuOpenPath, setMenuOpenPath] = useState<string | null>(null);
  const mobileMenuOpen = menuOpenPath === routeKey;
  const menuButtonRef = useRef<HTMLButtonElement | null>(null);
  const mobileDrawerRef = useRef<HTMLDivElement | null>(null);
  const [profileMenuOpenPath, setProfileMenuOpenPath] = useState<string | null>(null);
  const profileMenuOpen = profileMenuOpenPath === routeKey;
  const [notificationsOpenPath, setNotificationsOpenPath] = useState<string | null>(null);
  const notificationsOpen = notificationsOpenPath === routeKey;

  const closeMobileMenu = useCallback(() => setMenuOpenPath(null), []);
  const closeProfileMenu = useCallback(() => setProfileMenuOpenPath(null), []);
  const closeNotifications = useCallback(() => setNotificationsOpenPath(null), []);
  const openProfileMenu = useCallback(() => {
    setNotificationsOpenPath(null);
    setProfileMenuOpenPath(routeKey);
  }, [routeKey]);
  const toggleProfileMenu = useCallback(() => {
    setNotificationsOpenPath(null);
    setProfileMenuOpenPath((prev) => (prev === routeKey ? null : routeKey));
  }, [routeKey]);
  const toggleNotifications = useCallback(() => {
    setProfileMenuOpenPath(null);
    setMenuOpenPath(null);
    setNotificationsOpenPath((prev) => (prev === routeKey ? null : routeKey));
  }, [routeKey]);

  const isActive = (path: string) => location.pathname === path;
  const isHomePage = location.pathname === '/';

  useEffect(() => {
    if (!mobileMenuOpen) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        setMenuOpenPath(null);
        menuButtonRef.current?.focus();
        return;
      }
      if (event.key === 'Tab') {
        const drawerItems = getFocusableElements(mobileDrawerRef.current);
        const focusable = menuButtonRef.current
          ? [menuButtonRef.current, ...drawerItems]
          : drawerItems;
        trapTabKeyInElements(event, focusable);
      }
    };

    const mediaQuery =
      typeof window !== 'undefined' && typeof window.matchMedia === 'function'
        ? window.matchMedia('(min-width: 1024px)')
        : null;
    const handleBreakpointChange = (event: MediaQueryListEvent) => {
      if (event.matches) setMenuOpenPath(null);
    };

    document.addEventListener('keydown', handleKeyDown, true);
    mediaQuery?.addEventListener?.('change', handleBreakpointChange);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', handleKeyDown, true);
      mediaQuery?.removeEventListener?.('change', handleBreakpointChange);
    };
  }, [mobileMenuOpen]);

  useEffect(() => {
    const handleQuickSearchShortcut = (event: KeyboardEvent) => {
      const isCmdK = (event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k';
      const isSlash = event.key === '/' && !event.ctrlKey && !event.metaKey && !event.altKey;
      if (!isCmdK && !isSlash) return;

      if (isSlash) {
        if (isHomePage) return;
        const target = event.target as HTMLElement | null;
        const tag = target?.tagName?.toLowerCase();
        if (tag === 'input' || tag === 'textarea' || tag === 'select' || target?.isContentEditable) {
          return;
        }
      }

      event.preventDefault();
      setProfileMenuOpenPath(null);
      setNotificationsOpenPath(null);
      setMenuOpenPath(null);
      onOpenQuickSearch();
    };

    window.addEventListener('keydown', handleQuickSearchShortcut);
    return () => window.removeEventListener('keydown', handleQuickSearchShortcut);
  }, [isHomePage, onOpenQuickSearch]);

  const handleTopBarSearchClick = () => {
    closeMobileMenu();
    closeProfileMenu();
    closeNotifications();
    onOpenQuickSearch();
  };

  const accountLabel = displayName || user?.email?.split('@')[0] || 'حساب کاربری';
  const searchParams = new URLSearchParams(location.search);
  const currentViewParam = searchParams.get('view');
  const currentTabParam = searchParams.get('tab');

  return (
    <>
      <header
        className={`sticky top-0 z-40 print:hidden transition-colors duration-150 ${
          isHomePage
            ? 'bg-canvas/90 backdrop-blur-md border-b border-border/60'
            : 'app-header-bar border-b border-border'
        }`}
      >
        {user && <div className="h-0.5 w-full bg-success" aria-hidden="true" />}
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-[60px] flex items-center justify-between gap-2 xl:gap-3">
          {/* Brand */}
          <Link
            to="/"
            className="inline-flex items-center min-h-[44px] sm:min-h-[40px] py-1.5 text-ink hover:text-accent transition-colors duration-150 min-w-0"
          >
            <span className="font-bold text-sm sm:text-base tracking-normal truncate sm:hidden lg:inline xl:hidden">
              نمایشنامه‌های فارسی
            </span>
            <span className="font-bold text-base tracking-normal truncate hidden sm:inline lg:hidden xl:inline">
              بانک اطلاعات نمایشنامه‌های فارسی
            </span>
          </Link>

          <DesktopNavigation pathname={location.pathname} isHomePage={isHomePage} />

          {/* End Utilities: Search (hidden on /) -> Library -> Theme -> Profile/Login -> Hamburger (<lg) */}
          <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
            {!isHomePage && (
              <button
                type="button"
                onClick={handleTopBarSearchClick}
                aria-label="جست‌وجوی سریع"
                title="جست‌وجوی سریع ( / )"
                className="w-11 h-11 sm:w-9 sm:h-9 inline-flex items-center justify-center rounded-lg border border-border bg-surface text-ink-muted hover:text-accent hover:border-border-strong transition-colors duration-150 cursor-pointer shrink-0"
              >
                <Search className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
              </button>
            )}

            {user && (
              <NotificationBellPopover
                userId={user.id}
                isHomePage={isHomePage}
                open={notificationsOpen}
                onClose={closeNotifications}
                onToggle={toggleNotifications}
              />
            )}

            {user && (
              <Link
                to="/library"
                aria-label="کتابخانهٔ من"
                title="کتابخانهٔ من"
                aria-current={isActive('/library') ? 'page' : undefined}
                className={`hidden sm:inline-flex w-9 h-9 items-center justify-center rounded-lg border transition-colors duration-150 shrink-0 ${
                  isActive('/library')
                    ? 'bg-accent-soft border-accent/40 text-accent'
                    : isHomePage
                      ? 'border-transparent text-ink-muted hover:text-ink hover:bg-subtle/70'
                      : 'border-border bg-surface text-ink-muted hover:text-accent hover:border-accent/45'
                }`}
              >
                <Library className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
              </Link>
            )}

            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={theme === 'dark' ? 'تغییر به حالت روشن' : 'تغییر به حالت تاریک'}
              title={theme === 'dark' ? 'حالت روشن' : 'حالت تاریک'}
              className={`w-11 h-11 sm:w-9 sm:h-9 inline-flex items-center justify-center rounded-lg transition-colors duration-150 cursor-pointer shrink-0 ${
                isHomePage
                  ? 'border border-transparent text-ink-muted hover:text-ink hover:bg-subtle/70'
                  : 'border border-border bg-surface text-ink-muted hover:text-ink hover:border-border-strong'
              }`}
            >
              {theme === 'dark' ? (
                <Sun className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
              ) : (
                <Moon className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
              )}
            </button>

            {!user ? (
              <Link
                to="/login"
                aria-current={isActive('/login') ? 'page' : undefined}
                className={`hidden sm:inline-flex items-center gap-1.5 min-h-[38px] px-3 py-1.5 rounded-lg text-sm font-medium whitespace-nowrap shrink-0 transition-colors duration-150 ${
                  isActive('/login')
                    ? 'bg-accent text-accent-fg font-semibold'
                    : isHomePage
                      ? 'text-ink-muted hover:text-ink hover:bg-subtle/70'
                      : 'border border-border bg-surface text-ink font-semibold hover:border-border-strong'
                }`}
              >
                {!isHomePage && (
                  <LogIn className="w-4 h-4 shrink-0 icon-mirror" strokeWidth={1.75} aria-hidden="true" />
                )}
                <span>ورود / ثبت‌نام</span>
              </Link>
            ) : (
              <ProfileMenu
                pathname={location.pathname}
                currentTabParam={currentTabParam}
                isHomePage={isHomePage}
                accountLabel={accountLabel}
                canModerate={canModerate}
                isAdmin={isAdmin}
                open={profileMenuOpen}
                onOpen={openProfileMenu}
                onClose={closeProfileMenu}
                onToggle={toggleProfileMenu}
                onSignOut={onSignOut}
              />
            )}

            {/* Mobile & Tablet Menu Button (below lg) */}
            <button
              ref={menuButtonRef}
              type="button"
              onClick={() => {
                setNotificationsOpenPath(null);
                setMenuOpenPath((prev) => (prev === routeKey ? null : routeKey));
              }}
              aria-expanded={mobileMenuOpen}
              aria-controls="mobile-nav-drawer"
              aria-label={mobileMenuOpen ? 'بستن منو' : 'باز کردن منو'}
              className="lg:hidden w-11 h-11 sm:w-9 sm:h-9 inline-flex items-center justify-center rounded-lg border border-border bg-surface text-ink hover:border-border-strong active:scale-95 transition-[transform,color,border-color] duration-150 touch-manipulation cursor-pointer"
            >
              <span className="relative w-5 h-5 inline-flex items-center justify-center" aria-hidden="true">
                <Menu
                  className={`w-5 h-5 absolute transition-[transform,opacity] duration-150 ${
                    mobileMenuOpen ? 'opacity-0 scale-75 rotate-45' : 'opacity-100 scale-100 rotate-0'
                  }`}
                  strokeWidth={1.75}
                />
                <X
                  className={`w-5 h-5 absolute transition-[transform,opacity] duration-150 ${
                    mobileMenuOpen ? 'opacity-100 scale-100 rotate-0' : 'opacity-0 scale-75 -rotate-45'
                  }`}
                  strokeWidth={1.75}
                />
              </span>
            </button>
          </div>
        </div>

        <MobileNavigationDrawer
          drawerRef={mobileDrawerRef}
          open={mobileMenuOpen}
          pathname={location.pathname}
          currentViewParam={currentViewParam}
          currentTabParam={currentTabParam}
          user={user}
          canModerate={canModerate}
          isAdmin={isAdmin}
          accountLabel={accountLabel}
          onClose={closeMobileMenu}
          onOpenFeedback={onOpenFeedback}
          onSignOut={onSignOut}
        />
      </header>

      <div
        data-testid="mobile-nav-backdrop"
        data-open={mobileMenuOpen ? 'true' : 'false'}
        aria-hidden="true"
        onClick={closeMobileMenu}
        className="lg:hidden fixed inset-x-0 top-[60px] bottom-0 z-30 mobile-drawer-backdrop"
      />
    </>
  );
}
