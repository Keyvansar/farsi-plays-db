import React, { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import type { User as SupabaseUser } from '@supabase/supabase-js';
import type { LucideIcon } from 'lucide-react';
import {
  BarChart3,
  BookMarked,
  BookOpen,
  Building2,
  ChevronDown,
  ClipboardCheck,
  Library,
  LogIn,
  LogOut,
  Menu,
  Moon,
  PlusCircle,
  Search,
  Sun,
  User,
  Users,
  X,
} from 'lucide-react';

interface PrimaryNavItem {
  to: string;
  label: string;
  mobileLabel?: string;
  icon: LucideIcon;
  isActive: (pathname: string) => boolean;
  dividerBeforeDesktop?: boolean;
}

const PRIMARY_NAV_ITEMS: PrimaryNavItem[] = [
  {
    to: '/works',
    label: 'آثار',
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
    icon: Library,
    isActive: (pathname) => pathname.startsWith('/lists'),
  },
  {
    to: '/stats',
    label: 'آمار',
    mobileLabel: 'آمار کاتالوگ',
    icon: BarChart3,
    isActive: (pathname) => pathname === '/stats',
  },
  {
    to: '/submit',
    label: 'ثبت اثر',
    icon: PlusCircle,
    isActive: (pathname) => pathname === '/submit',
    dividerBeforeDesktop: true,
  },
];

interface AppHeaderProps {
  user: SupabaseUser | null;
  canModerate: boolean;
  displayName: string;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  onOpenQuickSearch: () => void;
  onSignOut: () => Promise<void>;
}

const navLinkClass = (active: boolean) =>
  `inline-flex items-center gap-1.5 min-h-[40px] ps-2.5 pe-3 py-1.5 rounded-lg text-sm font-medium whitespace-nowrap shrink-0 transition-colors duration-150 ${
    active
      ? 'bg-accent-soft text-accent font-semibold'
      : 'text-ink-muted hover:text-ink hover:bg-subtle'
  }`;

const mobileDrawerLinkClass = (active: boolean) =>
  `inline-flex items-center gap-2 min-h-[44px] ps-2.5 pe-3 py-1.5 rounded-lg text-sm font-medium whitespace-nowrap shrink-0 w-full active:scale-[0.99] ${
    active
      ? 'bg-accent-soft text-accent font-semibold'
      : 'text-ink-muted hover:text-ink hover:bg-subtle'
  }`;

export default function AppHeader({
  user,
  canModerate,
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
  const [profileMenuOpenPath, setProfileMenuOpenPath] = useState<string | null>(null);
  const profileMenuOpen = profileMenuOpenPath === location.pathname;
  const profileMenuRef = useRef<HTMLDivElement | null>(null);
  const profileButtonRef = useRef<HTMLButtonElement | null>(null);

  const closeMobileMenu = () => setMenuOpenPath(null);
  const closeProfileMenu = () => setProfileMenuOpenPath(null);
  const isActive = (path: string) => location.pathname === path;

  useEffect(() => {
    if (!mobileMenuOpen) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMenuOpenPath(null);
        menuButtonRef.current?.focus();
      }
    };

    const mediaQuery =
      typeof window !== 'undefined' && typeof window.matchMedia === 'function'
        ? window.matchMedia('(min-width: 768px)')
        : null;
    const handleBreakpointChange = (event: MediaQueryListEvent) => {
      if (event.matches) setMenuOpenPath(null);
    };

    document.addEventListener('keydown', handleKeyDown);
    mediaQuery?.addEventListener?.('change', handleBreakpointChange);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', handleKeyDown);
      mediaQuery?.removeEventListener?.('change', handleBreakpointChange);
    };
  }, [mobileMenuOpen]);

  useEffect(() => {
    if (!profileMenuOpen) return;

    const handlePointerDown = (event: MouseEvent) => {
      if (profileMenuRef.current && !profileMenuRef.current.contains(event.target as Node)) {
        setProfileMenuOpenPath(null);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setProfileMenuOpenPath(null);
        profileButtonRef.current?.focus();
      }
    };

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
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

  return (
    <>
      {/* COMPACT STICKY TOP BAR (56-64px, calmer canvas-matched surface on /) */}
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
            <span className="font-bold text-sm sm:text-base tracking-normal truncate">
              بانک اطلاعات نمایشنامه‌های فارسی
            </span>
          </Link>

          {/* Desktop Primary Navigation (driven by unified PRIMARY_NAV_ITEMS) */}
          <nav aria-label="ناوبری اصلی" className="hidden md:flex items-center gap-1">
            {PRIMARY_NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = item.isActive(location.pathname);
              return (
                <React.Fragment key={item.to}>
                  {item.dividerBeforeDesktop && (
                    <span
                      className={`h-4 w-px mx-1.5 shrink-0 ${
                        isHomePage ? 'bg-border/70' : 'bg-border'
                      }`}
                      aria-hidden="true"
                    />
                  )}
                  <Link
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
                </React.Fragment>
              );
            })}
          </nav>

          {/* Utilities anchored at inline-end: Search (hidden on /) → Theme → Profile dropdown (far left) */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {!isHomePage && (
              <button
                type="button"
                onClick={handleTopBarSearchClick}
                aria-label="جست‌وجوی سریع"
                title="جست‌وجوی سریع ( / )"
                className="w-10 h-10 inline-flex items-center justify-center rounded-lg border border-border bg-surface text-ink-muted hover:text-accent hover:border-border-strong transition-colors duration-150 cursor-pointer shrink-0"
              >
                <Search className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
              </button>
            )}

            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={theme === 'dark' ? 'تغییر به حالت روشن' : 'تغییر به حالت تاریک'}
              title={theme === 'dark' ? 'حالت روشن' : 'حالت تاریک'}
              className={`w-10 h-10 inline-flex items-center justify-center rounded-lg transition-colors duration-150 cursor-pointer shrink-0 ${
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
                className={`hidden sm:inline-flex items-center gap-1.5 min-h-[40px] ps-3 pe-3.5 py-1.5 rounded-lg text-sm font-medium whitespace-nowrap shrink-0 transition-colors duration-150 ${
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
              <div ref={profileMenuRef} className="relative hidden sm:block">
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
                  className={`inline-flex items-center gap-1.5 min-h-[40px] ps-2.5 pe-2.5 py-1.5 rounded-lg border text-sm font-medium whitespace-nowrap shrink-0 transition-colors duration-150 cursor-pointer ${
                    profileMenuOpen ||
                    isActive('/account') ||
                    isActive('/library') ||
                    isActive('/moderate')
                      ? 'bg-accent-soft border-accent/35 text-accent font-semibold'
                      : isHomePage
                        ? 'border-transparent text-ink-muted hover:text-ink hover:bg-subtle/70'
                        : 'bg-surface border-border text-ink hover:border-border-strong'
                  }`}
                >
                  <User className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                  <span className="max-w-[120px] truncate">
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

                <div
                  id="profile-dropdown-menu"
                  role="menu"
                  aria-label="منوی پروفایل"
                  data-open={profileMenuOpen ? 'true' : 'false'}
                  aria-hidden={!profileMenuOpen}
                  inert={!profileMenuOpen}
                  className="dropdown-menu-panel absolute end-0 mt-1.5 w-52 rounded-xl border border-border bg-elevated shadow-lg py-1.5 z-50"
                >
                  {canModerate && (
                    <Link
                      to="/moderate"
                      role="menuitem"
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

                  <Link
                    to="/library"
                    role="menuitem"
                    onClick={closeProfileMenu}
                    className={`flex items-center gap-2.5 px-3.5 py-2.5 text-sm font-medium transition-colors ${
                      isActive('/library')
                        ? 'bg-accent-soft text-accent font-semibold'
                        : 'text-ink hover:bg-subtle'
                    }`}
                  >
                    <BookMarked className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                    <span>کتابخانهٔ من</span>
                  </Link>

                  <Link
                    to="/account"
                    role="menuitem"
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

                  <div className="my-1 border-t border-border" role="separator" />

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      closeProfileMenu();
                      void onSignOut();
                    }}
                    className="w-full flex items-center gap-2.5 px-3.5 py-2.5 text-sm font-medium text-danger hover:bg-danger-soft transition-colors cursor-pointer text-start"
                  >
                    <LogOut className="w-4 h-4 shrink-0 icon-mirror" strokeWidth={1.75} aria-hidden="true" />
                    <span>خروج</span>
                  </button>
                </div>
              </div>
            )}

            {/* Mobile Menu Button */}
            <button
              ref={menuButtonRef}
              type="button"
              onClick={() => setMenuOpenPath((prev) => (prev === location.pathname ? null : location.pathname))}
              aria-expanded={mobileMenuOpen}
              aria-controls="mobile-nav-drawer"
              aria-label={mobileMenuOpen ? 'بستن منو' : 'باز کردن منو'}
              className="md:hidden w-10 h-10 inline-flex items-center justify-center rounded-lg border border-border bg-surface text-ink hover:border-border-strong active:scale-95 transition-[transform,color,border-color] duration-150 touch-manipulation cursor-pointer"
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

        {/* GPU-Composited Overlay Mobile Navigation Drawer (zero page reflow) */}
        <div
          id="mobile-nav-drawer"
          data-open={mobileMenuOpen ? 'true' : 'false'}
          aria-hidden={!mobileMenuOpen}
          inert={!mobileMenuOpen}
          className="md:hidden mobile-nav-drawer"
        >
          <div className="mobile-nav-drawer-sheet bg-elevated border-b border-border shadow-lg">
            <nav
              aria-label="منوی موبایل"
              className="px-4 py-3 space-y-1 max-h-[calc(100dvh-60px)] overflow-y-auto overscroll-contain"
            >
              {PRIMARY_NAV_ITEMS.map((item) => {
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
                    <Icon className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                    <span>{item.mobileLabel ?? item.label}</span>
                  </Link>
                );
              })}

              {user && canModerate && (
                <Link
                  to="/moderate"
                  onClick={closeMobileMenu}
                  aria-current={isActive('/moderate') ? 'page' : undefined}
                  className={`flex items-center gap-2 min-h-[44px] ps-2.5 pe-3 py-1.5 rounded-lg text-sm font-medium w-full active:scale-[0.99] mobile-drawer-item ${
                    isActive('/moderate') ? 'bg-success-soft text-success font-semibold' : 'text-success hover:bg-success-soft'
                  }`}
                >
                  <ClipboardCheck className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                  <span>کارتابل بررسی</span>
                </Link>
              )}

              {user && (
                <Link
                  to="/library"
                  onClick={closeMobileMenu}
                  aria-current={isActive('/library') ? 'page' : undefined}
                  className={`${mobileDrawerLinkClass(isActive('/library'))} mobile-drawer-item`}
                >
                  <BookMarked className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                  <span>کتابخانهٔ من</span>
                </Link>
              )}

              <div className="pt-2 mt-2 border-t border-border sm:hidden mobile-drawer-item">
                {!user ? (
                  <Link
                    to="/login"
                    onClick={closeMobileMenu}
                    className={mobileDrawerLinkClass(isActive('/login'))}
                  >
                    <LogIn className="w-4 h-4 shrink-0 icon-mirror" strokeWidth={1.75} aria-hidden="true" />
                    <span>ورود / ثبت‌نام</span>
                  </Link>
                ) : (
                  <div className="flex items-center gap-2">
                    <Link
                      to="/account"
                      onClick={closeMobileMenu}
                      className={`${mobileDrawerLinkClass(isActive('/account'))} flex-1 w-auto`}
                    >
                      <User className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                      <span className="truncate"><bdi>{accountLabel}</bdi></span>
                    </Link>
                    <button
                      type="button"
                      onClick={() => {
                        closeMobileMenu();
                        void onSignOut();
                      }}
                      className="inline-flex items-center gap-1 min-h-[44px] px-3 py-1.5 rounded-lg text-sm font-medium bg-danger-soft text-danger active:scale-95 transition-transform duration-150 cursor-pointer"
                    >
                      <LogOut className="w-4 h-4 shrink-0 icon-mirror" strokeWidth={1.75} aria-hidden="true" />
                      <span>خروج</span>
                    </button>
                  </div>
                )}
              </div>
            </nav>
          </div>
        </div>
      </header>

      {/* Mobile Navigation Backdrop Scrim */}
      <div
        data-testid="mobile-nav-backdrop"
        data-open={mobileMenuOpen ? 'true' : 'false'}
        aria-hidden="true"
        onClick={closeMobileMenu}
        className="md:hidden fixed inset-x-0 top-[60px] bottom-0 z-30 mobile-drawer-backdrop"
      />
    </>
  );
}
