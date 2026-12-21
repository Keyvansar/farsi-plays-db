import React, { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import type { User as SupabaseUser } from '@supabase/supabase-js';
import type { LucideIcon } from 'lucide-react';
import CuratedListsIcon from '../ui/CuratedListsIcon';
import {
  getFocusableElements,
  getMenuItems,
  handleMenuPanelKeyDown,
  shouldCloseOnContainerBlur,
  trapTabKeyInElements,
} from '../../utils/menuKeyboard';
import {
  BarChart3,
  BookMarked,
  BookOpen,
  Building2,
  ChevronDown,
  ClipboardCheck,
  Info,
  Library,
  LogIn,
  LogOut,
  Menu,
  Moon,
  PlusCircle,
  Search,
  ShieldCheck,
  Sun,
  Theater,
  User,
  Users,
  X,
} from 'lucide-react';

interface PrimaryNavItem {
  to: string;
  label: string;
  mobileLabel?: string;
  icon: LucideIcon | React.ComponentType<{ className?: string; strokeWidth?: number | string }>;
  isActive: (pathname: string) => boolean;
}

const PRIMARY_NAV_ITEMS: PrimaryNavItem[] = [
  {
    to: '/works',
    label: 'آثار',
    mobileLabel: 'آثار و نمایشنامه‌ها',
    icon: BookOpen,
    isActive: (pathname) =>
      pathname === '/works' ||
      pathname.startsWith('/play/') ||
      pathname.startsWith('/book/'),
  },
  {
    to: '/people',
    label: 'پدیدآورندگان',
    mobileLabel: 'پدیدآورندگان و هنرمندان',
    icon: Users,
    isActive: (pathname) =>
      pathname.startsWith('/people') ||
      pathname.startsWith('/person/') ||
      pathname.startsWith('/playwright/') ||
      pathname.startsWith('/translator/') ||
      pathname.startsWith('/director/'),
  },
  {
    to: '/publishers',
    label: 'ناشران',
    icon: Building2,
    isActive: (pathname) => pathname.startsWith('/publishers'),
  },
  {
    to: '/lists',
    label: 'فهرست‌ها',
    mobileLabel: 'فهرست‌های موضوعی',
    icon: CuratedListsIcon,
    isActive: (pathname) => pathname.startsWith('/lists'),
  },
];

interface AppHeaderProps {
  user: SupabaseUser | null;
  canModerate: boolean;
  isAdmin?: boolean;
  displayName: string;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  onOpenQuickSearch: () => void;
  onSignOut: () => Promise<void>;
}

const navLinkClass = (active: boolean) =>
  `inline-flex items-center gap-1.5 min-h-[38px] px-2.5 py-1.5 rounded-lg text-sm font-medium whitespace-nowrap shrink-0 transition-colors duration-150 ${
    active
      ? 'bg-accent-soft text-accent font-semibold'
      : 'text-ink-muted hover:text-ink hover:bg-subtle'
  }`;

const mobileDrawerLinkClass = (active: boolean) =>
  `inline-flex items-center gap-2.5 min-h-[42px] px-2.5 py-1.5 rounded-lg text-sm font-medium whitespace-nowrap shrink-0 w-full active:scale-[0.99] transition-colors ${
    active
      ? 'bg-accent-soft text-accent font-semibold'
      : 'text-ink hover:bg-subtle'
  }`;

export default function AppHeader({
  user,
  canModerate,
  isAdmin = false,
  displayName,
  theme,
  onToggleTheme,
  onOpenQuickSearch,
  onSignOut,
}: AppHeaderProps) {
  const location = useLocation();
  const [menuOpenPath, setMenuOpenPath] = useState<string | null>(null);
  const mobileMenuOpen = menuOpenPath === location.pathname;
  const menuButtonRef = useRef<HTMLButtonElement | null>(null);
  const mobileDrawerRef = useRef<HTMLDivElement | null>(null);
  const [profileMenuOpenPath, setProfileMenuOpenPath] = useState<string | null>(null);
  const profileMenuOpen = profileMenuOpenPath === location.pathname;
  const profileMenuRef = useRef<HTMLDivElement | null>(null);
  const profileMenuPanelRef = useRef<HTMLElement | null>(null);
  const profileButtonRef = useRef<HTMLButtonElement | null>(null);
  const pendingProfileFocusRef = useRef<'first' | 'last' | null>(null);

  const closeMobileMenu = () => setMenuOpenPath(null);
  const closeProfileMenu = () => setProfileMenuOpenPath(null);
  const isActive = (path: string) => location.pathname === path;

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
    if (!profileMenuOpen) {
      pendingProfileFocusRef.current = null;
      return;
    }

    if (pendingProfileFocusRef.current) {
      const targetPos = pendingProfileFocusRef.current;
      pendingProfileFocusRef.current = null;
      const items = getMenuItems(profileMenuPanelRef.current);
      if (items.length > 0) {
        (targetPos === 'last' ? items[items.length - 1] : items[0])?.focus();
      }
    }

    const handlePointerDown = (event: MouseEvent) => {
      if (profileMenuRef.current && !profileMenuRef.current.contains(event.target as Node)) {
        setProfileMenuOpenPath(null);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        setProfileMenuOpenPath(null);
        profileButtonRef.current?.focus();
      }
    };

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown, true);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown, true);
    };
  }, [profileMenuOpen]);

  const isHomePage = location.pathname === '/';

  useEffect(() => {
    const handleQuickSearchShortcut = (event: KeyboardEvent) => {
      const isCmdK = (event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k';
      const isSlash = event.key === '/' && !event.ctrlKey && !event.metaKey && !event.altKey;
      if (!isCmdK && !isSlash) return;

      if (isSlash) {
        // On the landing page, "/" focuses the hero Card Catalog search box directly
        if (isHomePage) return;
        const target = event.target as HTMLElement | null;
        const tag = target?.tagName?.toLowerCase();
        if (tag === 'input' || tag === 'textarea' || tag === 'select' || target?.isContentEditable) {
          return;
        }
      }

      event.preventDefault();
      setProfileMenuOpenPath(null);
      setMenuOpenPath(null);
      onOpenQuickSearch();
    };

    window.addEventListener('keydown', handleQuickSearchShortcut);
    return () => window.removeEventListener('keydown', handleQuickSearchShortcut);
  }, [isHomePage, onOpenQuickSearch]);

  const handleTopBarSearchClick = () => {
    closeMobileMenu();
    closeProfileMenu();
    onOpenQuickSearch();
  };

  const accountLabel = displayName || user?.email?.split('@')[0] || 'حساب کاربری';
  const submitActive = isActive('/submit');
  const currentViewParam = new URLSearchParams(location.search).get('view');

  return (
    <>
      {/* COMPACT STICKY TOP BAR (60px, calmer canvas-matched surface on /) */}
      <header
        className={`sticky top-0 z-40 print:hidden transition-colors duration-150 ${
          isHomePage
            ? 'bg-canvas/90 backdrop-blur-md border-b border-border/60'
            : 'app-header-bar border-b border-border'
        }`}
      >
        {user && <div className="h-0.5 w-full bg-success" aria-hidden="true" />}
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-[60px] flex items-center justify-between gap-3">
          {/* Brand */}
          <Link
            to="/"
            className="inline-flex items-center text-ink hover:text-accent transition-colors duration-150 shrink-0 min-w-0"
          >
            <span className="font-bold text-sm sm:text-base tracking-normal truncate sm:hidden">
              نمایشنامه‌های فارسی
            </span>
            <span className="font-bold text-base tracking-normal truncate hidden sm:inline">
              بانک اطلاعات نمایشنامه‌های فارسی
            </span>
          </Link>

          {/* Desktop Primary Navigation (lg+): 4 core links + hairline divider + distinct Submit CTA */}
          <nav aria-label="ناوبری اصلی" className="hidden lg:flex items-center gap-0.5">
            {PRIMARY_NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = item.isActive(location.pathname);
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  aria-current={active ? 'page' : undefined}
                  className={
                    isHomePage
                      ? 'inline-flex items-center min-h-[38px] px-2.5 py-1.5 rounded-lg text-sm font-medium whitespace-nowrap shrink-0 text-ink-muted hover:text-ink transition-colors duration-150'
                      : navLinkClass(active)
                  }
                >
                  {!isHomePage && (
                    <Icon className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                  )}
                  <span>{item.label}</span>
                </Link>
              );
            })}

            <span
              className={`h-4 w-px mx-1.5 shrink-0 ${
                isHomePage ? 'bg-border/70' : 'bg-border'
              }`}
              aria-hidden="true"
            />
            <Link
              to="/submit"
              aria-current={submitActive ? 'page' : undefined}
              className={`inline-flex items-center gap-1.5 min-h-[38px] px-2.5 py-1.5 rounded-lg text-sm whitespace-nowrap shrink-0 transition-colors duration-150 border border-transparent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
                submitActive
                  ? 'bg-accent-soft text-accent font-semibold'
                  : isHomePage
                    ? 'font-medium bg-transparent text-ink-muted hover:text-ink'
                    : 'font-medium bg-transparent text-ink-muted hover:text-ink hover:bg-subtle'
              }`}
            >
              {!isHomePage && (
                <PlusCircle className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
              )}
              <span>ثبت اثر</span>
            </Link>
          </nav>

          {/* End Utilities: Search (hidden on /) → Library shortcut (signed-in) → Theme → Profile / Login → Hamburger (<lg) */}
          <div className="flex items-center gap-1.5 shrink-0">
            {!isHomePage && (
              <button
                type="button"
                onClick={handleTopBarSearchClick}
                aria-label="جست‌وجوی سریع"
                title="جست‌وجوی سریع ( / )"
                className="w-9 h-9 inline-flex items-center justify-center rounded-lg border border-border bg-surface text-ink-muted hover:text-accent hover:border-border-strong transition-colors duration-150 cursor-pointer shrink-0"
              >
                <Search className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
              </button>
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
              className={`w-9 h-9 inline-flex items-center justify-center rounded-lg transition-colors duration-150 cursor-pointer shrink-0 ${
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
              <div
                ref={profileMenuRef}
                className="relative hidden sm:block"
                onBlur={(event) => {
                  if (
                    profileMenuOpen &&
                    shouldCloseOnContainerBlur(profileMenuRef.current, event.relatedTarget)
                  ) {
                    setProfileMenuOpenPath(null);
                  }
                }}
              >
                <button
                  ref={profileButtonRef}
                  type="button"
                  aria-haspopup="menu"
                  aria-expanded={profileMenuOpen}
                  aria-controls="profile-dropdown-menu"
                  aria-label="منوی حساب کاربری"
                  onClick={() =>
                    setProfileMenuOpenPath((prev) =>
                      prev === location.pathname ? null : location.pathname,
                    )
                  }
                  onKeyDown={(event) => {
                    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
                      event.preventDefault();
                      const targetPos = event.key === 'ArrowUp' ? 'last' : 'first';
                      if (!profileMenuOpen) {
                        pendingProfileFocusRef.current = targetPos;
                        setProfileMenuOpenPath(location.pathname);
                      } else {
                        const items = getMenuItems(profileMenuPanelRef.current);
                        if (items.length > 0) {
                          (targetPos === 'last' ? items[items.length - 1] : items[0])?.focus();
                        }
                      }
                    }
                  }}
                  className={`inline-flex items-center gap-1.5 min-h-[38px] px-2.5 py-1.5 rounded-lg border text-sm font-medium whitespace-nowrap shrink-0 transition-colors duration-150 cursor-pointer ${
                    profileMenuOpen ||
                    isActive('/account') ||
                    isActive('/moderate') ||
                    isActive('/admin')
                      ? 'bg-accent-soft border-accent/35 text-accent font-semibold'
                      : isHomePage
                        ? 'border-transparent text-ink-muted hover:text-ink hover:bg-subtle/70'
                        : 'bg-surface border-border text-ink hover:border-border-strong'
                  }`}
                >
                  <User className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                  <span className="max-w-[110px] truncate">
                    <bdi>{accountLabel}</bdi>
                  </span>
                  <ChevronDown
                    className={`w-3.5 h-3.5 text-ink-muted shrink-0 transition-transform duration-150 ${
                      profileMenuOpen ? 'rotate-180' : ''
                    }`}
                    strokeWidth={2}
                    aria-hidden="true"
                  />
                </button>

                <nav
                  ref={profileMenuPanelRef}
                  id="profile-dropdown-menu"
                  aria-label="منوی پروفایل"
                  data-open={profileMenuOpen ? 'true' : 'false'}
                  aria-hidden={!profileMenuOpen}
                  inert={!profileMenuOpen}
                  onKeyDown={(event) => handleMenuPanelKeyDown(event, profileMenuPanelRef.current)}
                  onMouseDown={(event) => {
                    if (!(event.target instanceof HTMLElement) || !event.target.closest('a, button')) {
                      event.preventDefault();
                    }
                  }}
                  className="dropdown-menu-panel absolute end-0 mt-1.5 w-52 rounded-xl border border-border bg-elevated shadow-lg py-1.5 z-50"
                >
                  <Link
                    to="/library"
                    onClick={closeProfileMenu}
                    className={`flex items-center gap-2.5 px-3.5 py-2.5 text-sm font-medium transition-colors ${
                      isActive('/library')
                        ? 'bg-accent-soft text-accent font-semibold'
                        : 'text-ink hover:bg-subtle'
                    }`}
                  >
                    <Library className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                    <span>کتابخانهٔ من</span>
                  </Link>

                  <Link
                    to="/account"
                    onClick={closeProfileMenu}
                    className={`flex items-center gap-2.5 px-3.5 py-2.5 text-sm font-medium transition-colors ${
                      isActive('/account')
                        ? 'bg-accent-soft text-accent font-semibold'
                        : 'text-ink hover:bg-subtle'
                    }`}
                  >
                    <User className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                    <span>حساب کاربری</span>
                  </Link>

                  {(canModerate || isAdmin) && (
                    <>
                      <div className="my-1 border-t border-border" aria-hidden="true" />
                      <p className="px-3.5 pt-1 pb-0.5 text-[11px] font-semibold text-ink-muted">
                        {isAdmin ? 'مدیریت و نظارت' : 'نظارت'}
                      </p>

                      {canModerate && (
                        <Link
                          to="/moderate"
                          onClick={closeProfileMenu}
                          className={`flex items-center gap-2.5 px-3.5 py-2.5 text-sm font-medium transition-colors ${
                            isActive('/moderate')
                              ? 'bg-success-soft text-success font-semibold'
                              : 'text-success hover:bg-success-soft/70'
                          }`}
                        >
                          <ClipboardCheck className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                          <span>کارتابل بررسی</span>
                        </Link>
                      )}

                      {isAdmin && (
                        <Link
                          to="/admin"
                          onClick={closeProfileMenu}
                          className={`flex items-center gap-2.5 px-3.5 py-2.5 text-sm font-medium transition-colors ${
                            isActive('/admin')
                              ? 'bg-accent-soft text-accent font-semibold'
                              : 'text-accent hover:bg-accent-soft/70'
                          }`}
                        >
                          <ShieldCheck className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                          <span>مدیریت سیستم</span>
                        </Link>
                      )}
                    </>
                  )}

                  <div className="my-1 border-t border-border" aria-hidden="true" />

                  <button
                    type="button"
                    onClick={() => {
                      closeProfileMenu();
                      void onSignOut();
                    }}
                    className="w-full flex items-center gap-2.5 px-3.5 py-2.5 text-sm font-medium text-danger hover:bg-danger-soft transition-colors cursor-pointer text-start"
                  >
                    <LogOut className="w-4 h-4 shrink-0 icon-mirror" strokeWidth={1.75} aria-hidden="true" />
                    <span>خروج</span>
                  </button>
                </nav>
              </div>
            )}

            {/* Mobile & Tablet Menu Button (below lg) */}
            <button
              ref={menuButtonRef}
              type="button"
              onClick={() => setMenuOpenPath((prev) => (prev === location.pathname ? null : location.pathname))}
              aria-expanded={mobileMenuOpen}
              aria-controls="mobile-nav-drawer"
              aria-label={mobileMenuOpen ? 'بستن منو' : 'باز کردن منو'}
              className="lg:hidden w-9 h-9 inline-flex items-center justify-center rounded-lg border border-border bg-surface text-ink hover:border-border-strong active:scale-95 transition-[transform,color,border-color] duration-150 touch-manipulation cursor-pointer"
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

        {/* Grouped GPU-Composited Overlay Drawer for Tablet & Mobile (below lg) */}
        <div
          ref={mobileDrawerRef}
          id="mobile-nav-drawer"
          data-open={mobileMenuOpen ? 'true' : 'false'}
          aria-hidden={!mobileMenuOpen}
          inert={!mobileMenuOpen}
          className="lg:hidden mobile-nav-drawer"
        >
          <div className="mobile-nav-drawer-sheet bg-elevated border-b border-border shadow-lg">
            <nav
              aria-label="منوی موبایل"
              className="px-4 py-3.5 space-y-4 max-h-[calc(100dvh-60px)] overflow-y-auto overscroll-contain"
            >
              {/* Explore group */}
              <div className="space-y-1">
                <p className="px-2.5 text-[11px] font-bold text-ink-muted">کاوش</p>

                <Link
                  to="/works"
                  onClick={closeMobileMenu}
                  aria-current={
                    (location.pathname === '/works' && !currentViewParam) ||
                    location.pathname.startsWith('/play/') ||
                    location.pathname.startsWith('/book/')
                      ? 'page'
                      : undefined
                  }
                  className={`${mobileDrawerLinkClass(
                    (location.pathname === '/works' && !currentViewParam) ||
                      location.pathname.startsWith('/play/') ||
                      location.pathname.startsWith('/book/'),
                  )} mobile-drawer-item`}
                >
                  <BookOpen className="w-4 h-4 text-accent shrink-0" strokeWidth={1.75} aria-hidden="true" />
                  <span>آثار و نمایشنامه‌ها</span>
                </Link>

                <Link
                  to="/works?view=books"
                  onClick={closeMobileMenu}
                  className={`flex items-center gap-2.5 min-h-[40px] ps-7 pe-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors mobile-drawer-item ${
                    location.pathname === '/works' && currentViewParam === 'books'
                      ? 'bg-accent-soft text-accent font-semibold'
                      : 'text-ink-muted hover:text-ink hover:bg-subtle'
                  }`}
                >
                  <BookMarked className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                  <span>کتاب‌ها و مجموعه‌ها</span>
                </Link>

                <Link
                  to="/works?view=productions"
                  onClick={closeMobileMenu}
                  className={`flex items-center gap-2.5 min-h-[40px] ps-7 pe-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors mobile-drawer-item ${
                    location.pathname === '/works' && currentViewParam === 'productions'
                      ? 'bg-accent-soft text-accent font-semibold'
                      : 'text-ink-muted hover:text-ink hover:bg-subtle'
                  }`}
                >
                  <Theater className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                  <span>اجراهای صحنه‌ای</span>
                </Link>

                {PRIMARY_NAV_ITEMS.filter((item) => item.to !== '/works').map((item) => {
                  const Icon = item.icon;
                  const active = item.isActive(location.pathname);
                  return (
                    <Link
                      key={item.to}
                      to={item.to}
                      onClick={closeMobileMenu}
                      aria-current={active ? 'page' : undefined}
                      className={`${mobileDrawerLinkClass(active)} mobile-drawer-item`}
                    >
                      <Icon className="w-4 h-4 text-ink-muted shrink-0" strokeWidth={1.75} aria-hidden="true" />
                      <span>{item.mobileLabel ?? item.label}</span>
                    </Link>
                  );
                })}
              </div>

              {/* Personal group */}
              {user && (
                <div className="space-y-1 pt-2.5 border-t border-border">
                  <p className="px-2.5 text-[11px] font-bold text-ink-muted">شخصی</p>
                  <Link
                    to="/library"
                    onClick={closeMobileMenu}
                    aria-current={isActive('/library') ? 'page' : undefined}
                    className={`${mobileDrawerLinkClass(isActive('/library'))} mobile-drawer-item`}
                  >
                    <Library className="w-4 h-4 text-ink-muted shrink-0" strokeWidth={1.75} aria-hidden="true" />
                    <span>کتابخانهٔ من</span>
                  </Link>

                  <Link
                    to="/account"
                    onClick={closeMobileMenu}
                    aria-current={isActive('/account') ? 'page' : undefined}
                    className={`${mobileDrawerLinkClass(isActive('/account'))} mobile-drawer-item`}
                  >
                    <User className="w-4 h-4 text-ink-muted shrink-0" strokeWidth={1.75} aria-hidden="true" />
                    <span className="truncate"><bdi>{accountLabel}</bdi></span>
                  </Link>
                </div>
              )}

              {/* Moderation & Admin group */}
              {user && (canModerate || isAdmin) && (
                <div className="space-y-1 pt-2.5 border-t border-border">
                  <p className="px-2.5 text-[11px] font-bold text-ink-muted">
                    {isAdmin ? 'مدیریت و نظارت' : 'نظارت'}
                  </p>
                  {canModerate && (
                    <Link
                      to="/moderate"
                      onClick={closeMobileMenu}
                      aria-current={isActive('/moderate') ? 'page' : undefined}
                      className={`flex items-center gap-2.5 min-h-[42px] px-2.5 py-1.5 rounded-lg text-sm font-medium w-full active:scale-[0.99] transition-colors mobile-drawer-item ${
                        isActive('/moderate')
                          ? 'bg-success-soft text-success font-semibold'
                          : 'text-success hover:bg-success-soft'
                      }`}
                    >
                      <ClipboardCheck className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                      <span>کارتابل بررسی</span>
                    </Link>
                  )}

                  {isAdmin && (
                    <Link
                      to="/admin"
                      onClick={closeMobileMenu}
                      aria-current={isActive('/admin') ? 'page' : undefined}
                      className={`flex items-center gap-2.5 min-h-[42px] px-2.5 py-1.5 rounded-lg text-sm font-medium w-full active:scale-[0.99] transition-colors mobile-drawer-item ${
                        isActive('/admin')
                          ? 'bg-accent-soft text-accent font-semibold'
                          : 'text-accent hover:bg-accent-soft'
                      }`}
                    >
                      <ShieldCheck className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                      <span>مدیریت سیستم</span>
                    </Link>
                  )}
                </div>
              )}

              {/* Contribution & Info group */}
              <div className="space-y-1 pt-2.5 border-t border-border">
                <p className="px-2.5 text-[11px] font-bold text-ink-muted">مشارکت و اطلاعات</p>
                <Link
                  to="/submit"
                  onClick={closeMobileMenu}
                  aria-current={submitActive ? 'page' : undefined}
                  className={`${mobileDrawerLinkClass(submitActive)} focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent mobile-drawer-item`}
                >
                  <PlusCircle className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                  <span>ثبت اثر</span>
                </Link>

                <Link
                  to="/stats"
                  onClick={closeMobileMenu}
                  aria-current={isActive('/stats') ? 'page' : undefined}
                  className={`flex items-center gap-2.5 min-h-[42px] px-2.5 py-1.5 rounded-lg text-sm font-medium w-full transition-colors mobile-drawer-item ${
                    isActive('/stats')
                      ? 'bg-accent-soft text-accent font-semibold'
                      : 'text-ink-muted hover:text-ink hover:bg-subtle'
                  }`}
                >
                  <BarChart3 className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                  <span>آمار کاتالوگ</span>
                </Link>

                <Link
                  to="/about"
                  onClick={closeMobileMenu}
                  aria-current={isActive('/about') ? 'page' : undefined}
                  className={`flex items-center gap-2.5 min-h-[42px] px-2.5 py-1.5 rounded-lg text-sm font-medium w-full transition-colors mobile-drawer-item ${
                    isActive('/about')
                      ? 'bg-accent-soft text-accent font-semibold'
                      : 'text-ink-muted hover:text-ink hover:bg-subtle'
                  }`}
                >
                  <Info className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                  <span>دربارهٔ پایگاه</span>
                </Link>
              </div>

              {/* Mobile-only auth footer inside drawer */}
              <div className="pt-2.5 border-t border-border sm:hidden mobile-drawer-item">
                {!user ? (
                  <Link
                    to="/login"
                    onClick={closeMobileMenu}
                    className="flex items-center justify-center gap-2 min-h-[42px] px-3 py-2 rounded-lg bg-accent text-accent-fg text-sm font-semibold"
                  >
                    <LogIn className="w-4 h-4 shrink-0 icon-mirror" strokeWidth={1.75} aria-hidden="true" />
                    <span>ورود / ثبت‌نام</span>
                  </Link>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      closeMobileMenu();
                      void onSignOut();
                    }}
                    className="w-full inline-flex items-center justify-center gap-1.5 min-h-[42px] px-3 py-1.5 rounded-lg text-sm font-medium bg-danger-soft text-danger active:scale-95 transition-transform duration-150 cursor-pointer"
                  >
                    <LogOut className="w-4 h-4 shrink-0 icon-mirror" strokeWidth={1.75} aria-hidden="true" />
                    <span>خروج</span>
                  </button>
                )}
              </div>
            </nav>
          </div>
        </div>
      </header>

      {/* Mobile & Tablet Navigation Backdrop Scrim */}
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
