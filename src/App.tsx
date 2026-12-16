// ===== IMPORTS & DEPENDENCIES =====
import React, { useState, useEffect, useRef, lazy, Suspense } from 'react';
import { BrowserRouter, Routes, Route, Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { Toaster, toast } from 'sonner';
import type { User as SupabaseUser } from '@supabase/supabase-js';
import {
  BarChart3,
  BookMarked,
  BookOpen,
  Building2,
  ClipboardCheck,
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
import { supabase, initializationError } from './lib/supabase';
import { normalizeFarsi } from './utils/textUtils';
import { applyTheme, getPreferredTheme } from './utils/theme';
import { useUserRole } from './hooks/useUserRole';
import ErrorBoundary from './components/ui/ErrorBoundary';
import Modal from './components/ui/Modal';

// ===== LAZY IMPORTS (loaded on demand) =====
const SearchView = lazy(() => import('./components/search/SearchView'));
const PeopleDirectoryView = lazy(() => import('./components/people/PeopleDirectoryView'));
const PersonProfileView = lazy(() => import('./components/people/PersonProfileView'));
const PublishersDirectoryView = lazy(() => import('./components/publishers/PublishersDirectoryView'));
const PublisherProfileView = lazy(() => import('./components/publishers/PublisherProfileView'));
const PlayPageView = lazy(() => import('./components/search/PlayPageView'));
const BookPageView = lazy(() => import('./components/search/BookPageView'));
const StatsView = lazy(() => import('./components/stats/StatsView'));
const SubmitView = lazy(() => import('./components/SubmitView'));
const ModerationView = lazy(() => import('./components/ModerationView'));
const AccountView = lazy(() => import('./components/AccountView'));
const LibraryPageView = lazy(() => import('./components/account/LibraryPageView'));
const ResetPasswordView = lazy(() => import('./components/ResetPasswordView'));
const LoginForm = lazy(() => import('./components/LoginForm'));

// ===== ROUTE LOADING FALLBACK =====
function RouteLoader() {
  return (
    <div className="flex items-center justify-center py-20" role="status" aria-live="polite">
      <div className="flex flex-col items-center gap-3">
        <div className="w-9 h-9 border-3 border-border border-t-accent rounded-full animate-spin" />
        <p className="text-sm text-ink-muted">در حال بارگذاری…</p>
      </div>
    </div>
  );
}

// ===== MAIN CONTENT COMPONENT =====
function AppContent() {
  const [user, setUser] = useState<SupabaseUser | null>(null);
  const [authLoading, setAuthLoading] = useState(Boolean(supabase));
  const [theme, setTheme] = useState<'light' | 'dark'>(() => getPreferredTheme());
  const { canModerate, isLoading: roleLoading } = useUserRole(user);
  const location = useLocation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  // Profile Setup State
  const [setupName, setSetupName] = useState('');
  const [setupPassword, setSetupPassword] = useState('');
  const [setupPasswordConfirm, setSetupPasswordConfirm] = useState('');
  const [isUpdatingProfile, setIsUpdatingProfile] = useState(false);
  const [menuOpenPath, setMenuOpenPath] = useState<string | null>(null);
  const mobileMenuOpen = menuOpenPath === location.pathname;
  const menuButtonRef = useRef<HTMLButtonElement | null>(null);
  const [profileSetupError, setProfileSetupError] = useState('');

  const closeMobileMenu = () => setMenuOpenPath(null);

  useEffect(() => {
    if (!mobileMenuOpen) return;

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
      document.removeEventListener('keydown', handleKeyDown);
      mediaQuery?.removeEventListener?.('change', handleBreakpointChange);
    };
  }, [mobileMenuOpen]);

  // ===== LIFECYCLE & AUTHENTICATION =====
  useEffect(() => {
    if (!supabase) return;

    let isMounted = true;
    supabase.auth.getSession()
      .then(({ data: { session } }) => {
        if (!isMounted) return;
        setUser(session?.user ?? null);
        setAuthLoading(false);
      })
      .catch(() => {
        if (!isMounted) return;
        setAuthLoading(false);
      });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (!isMounted) return;
      setUser(session?.user ?? null);
      setAuthLoading(false);
      if (event === 'SIGNED_OUT') {
        queryClient.clear();
      }
      if (!session?.user && window.location.pathname === '/moderate') {
        navigate('/');
      }
    });

    return () => {
      isMounted = false;
      subscription?.unsubscribe?.();
    };
  }, [navigate, queryClient]);

  const handleSignOut = async () => {
    try {
      await supabase?.auth.signOut();
    } finally {
      queryClient.clear();
    }
  };

  const handleToggleTheme = () => {
    const next = theme === 'dark' ? 'light' : 'dark';
    setTheme(next);
    applyTheme(next, true);
  };

  const handleTopBarSearchClick = () => {
    closeMobileMenu();
    if (location.pathname === '/') {
      window.dispatchEvent(new CustomEvent('catalog:focus-search'));
    } else {
      navigate('/?focus=search');
    }
  };

  // ===== PROFILE SETUP HANDLER =====
  const handleProfileSetup = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setProfileSetupError('');

    const normalizedName = normalizeFarsi(setupName);

    if (normalizedName.length < 3) {
      setProfileSetupError('لطفاً نام و نام خانوادگی خود را به‌صورت کامل وارد کنید.');
      return;
    }

    if (setupPassword.length < 6) {
      setProfileSetupError('رمز عبور باید حداقل ۶ کاراکتر باشد.');
      return;
    }

    if (setupPassword !== setupPasswordConfirm) {
      setProfileSetupError('رمز عبور و تکرار آن مطابقت ندارند.');
      return;
    }

    setIsUpdatingProfile(true);

    try {
      if (!supabase) {
        throw new Error('Supabase client unavailable');
      }

      const { error: updateError } = await supabase.auth.updateUser({
        password: setupPassword,
        data: { display_name: normalizedName },
      });
      if (updateError) throw updateError;

      toast.success('اطلاعات با موفقیت ذخیره شد. به سامانه خوش آمدید!');
    } catch (err) {
      console.error('Error during profile setup:', err);
      const errorMsg = 'خطا در ثبت اطلاعات. لطفاً دوباره تلاش کنید.';
      setProfileSetupError(errorMsg);
      toast.error(errorMsg);
    } finally {
      setIsUpdatingProfile(false);
    }
  };

  const displayName = typeof user?.user_metadata?.display_name === 'string'
    ? user.user_metadata.display_name
    : '';
  const needsProfileSetup = Boolean(
    user && !displayName && location.pathname !== '/reset-password'
  );
  const isActive = (path: string) => location.pathname === path;
  const isPeopleActive =
    location.pathname.startsWith('/people') ||
    location.pathname.startsWith('/person/') ||
    location.pathname.startsWith('/playwright/') ||
    location.pathname.startsWith('/translator/') ||
    location.pathname.startsWith('/director/');
  const isPublishersActive = location.pathname.startsWith('/publishers');

  const navLinkClass = (active: boolean) =>
    `inline-flex items-center gap-1.5 min-h-[40px] ps-2.5 pe-3 py-1.5 rounded-lg text-sm font-medium whitespace-nowrap shrink-0 transition-colors duration-150 ${
      active
        ? 'bg-accent-soft text-accent font-semibold'
        : 'text-ink-muted hover:text-ink hover:bg-subtle'
    }`;

  return (
    <div className="min-h-screen bg-canvas text-ink font-sans">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:inset-s-4 focus:z-50 focus:px-4 focus:py-2 focus:rounded-lg focus:bg-accent focus:text-accent-fg focus:text-sm focus:font-semibold"
      >
        پرش به محتوای اصلی
      </a>

      <Toaster
        dir="rtl"
        theme={theme}
        position="bottom-center"
        richColors
        closeButton
        toastOptions={{
          style: { fontFamily: 'var(--font-sans)' },
        }}
      />

      {/* MANDATORY PROFILE SETUP GATE */}
      {needsProfileSetup && (
        <Modal
          onClose={() => {}}
          title="تکمیل حساب کاربری"
          subtitle="نام شما در سوابق ثبت و ویرایش آثار نمایش داده خواهد شد."
          maxWidth="max-w-md"
          hideClose
        >
          <div className="p-6">
            {profileSetupError && (
              <div
                role="alert"
                className="p-3 mb-4 bg-danger-soft text-danger rounded-lg text-sm border border-border"
              >
                {profileSetupError}
              </div>
            )}
            <form onSubmit={handleProfileSetup} className="space-y-4">
              <div>
                <label htmlFor="setup-name" className="block text-sm font-semibold text-ink mb-1.5">
                  نام و نام خانوادگی <span className="text-danger">*</span>
                </label>
                <input
                  id="setup-name"
                  type="text"
                  autoComplete="name"
                  required
                  value={setupName}
                  onChange={(e) => setSetupName(e.target.value)}
                  className="w-full px-3.5 py-2.5 border border-border-strong rounded-lg bg-surface text-ink focus:border-accent transition-colors"
                  placeholder="مثال: بهرام بیضایی"
                />
              </div>

              <div>
                <label htmlFor="setup-password" className="block text-sm font-semibold text-ink mb-1.5">
                  تنظیم رمز عبور <span className="text-danger">*</span>
                </label>
                <input
                  id="setup-password"
                  type="password"
                  autoComplete="new-password"
                  required
                  minLength={6}
                  value={setupPassword}
                  onChange={(e) => setSetupPassword(e.target.value)}
                  className="w-full px-3.5 py-2.5 border border-border-strong rounded-lg bg-surface text-ink focus:border-accent transition-colors"
                  placeholder="حداقل ۶ کاراکتر"
                  dir="ltr"
                />
              </div>

              <div>
                <label htmlFor="setup-password-confirm" className="block text-sm font-semibold text-ink mb-1.5">
                  تکرار رمز عبور <span className="text-danger">*</span>
                </label>
                <input
                  id="setup-password-confirm"
                  type="password"
                  autoComplete="new-password"
                  required
                  minLength={6}
                  value={setupPasswordConfirm}
                  onChange={(e) => setSetupPasswordConfirm(e.target.value)}
                  className="w-full px-3.5 py-2.5 border border-border-strong rounded-lg bg-surface text-ink focus:border-accent transition-colors"
                  placeholder="تکرار رمز عبور"
                  dir="ltr"
                />
              </div>

              <button
                type="submit"
                disabled={isUpdatingProfile}
                aria-busy={isUpdatingProfile}
                className="w-full min-h-[44px] py-2.5 bg-accent hover:bg-accent-hover text-accent-fg font-semibold rounded-lg transition-colors duration-150 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
              >
                {isUpdatingProfile ? 'در حال ثبت…' : 'ذخیره و ورود به سامانه'}
              </button>
            </form>
          </div>
        </Modal>
      )}

      {/* COMPACT STICKY TOP BAR (56-64px, Tier-2 Elevated Surface) */}
      <header className="sticky top-0 z-40 bg-elevated border-b border-border">
        {user && (
          <div className="h-0.5 w-full bg-success" aria-hidden="true" />
        )}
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

          {/* Desktop Primary Navigation */}
          <nav aria-label="ناوبری اصلی" className="hidden md:flex items-center gap-1">
            <Link
              to="/"
              aria-current={isActive('/') ? 'page' : undefined}
              className={navLinkClass(isActive('/'))}
            >
              <BookOpen className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
              <span>آثار</span>
            </Link>

            <Link
              to="/people"
              aria-current={isPeopleActive ? 'page' : undefined}
              className={navLinkClass(isPeopleActive)}
            >
              <Users className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
              <span>پدیدآورندگان</span>
            </Link>

            <Link
              to="/publishers"
              aria-current={isPublishersActive ? 'page' : undefined}
              className={navLinkClass(isPublishersActive)}
            >
              <Building2 className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
              <span>ناشران</span>
            </Link>

            <Link
              to="/stats"
              aria-current={isActive('/stats') ? 'page' : undefined}
              className={navLinkClass(isActive('/stats'))}
            >
              <BarChart3 className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
              <span>آمار</span>
            </Link>

            <span className="h-5 w-px bg-border mx-1 shrink-0" aria-hidden="true" />

            <Link
              to="/submit"
              aria-current={isActive('/submit') ? 'page' : undefined}
              className={navLinkClass(isActive('/submit'))}
            >
              <PlusCircle className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
              <span>ثبت اثر جدید</span>
            </Link>

            {user && canModerate && (
              <Link
                to="/moderate"
                aria-current={isActive('/moderate') ? 'page' : undefined}
                className={`inline-flex items-center gap-1.5 min-h-[40px] ps-2.5 pe-3 py-1.5 rounded-lg text-sm font-medium whitespace-nowrap shrink-0 transition-colors duration-150 ${
                  isActive('/moderate')
                    ? 'bg-success-soft text-success font-semibold'
                    : 'text-success hover:bg-success-soft'
                }`}
              >
                <ClipboardCheck className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                <span>کارتابل بررسی</span>
              </Link>
            )}
          </nav>

          {/* Utilities anchored at inline-end: Search → Library → Account/Login → Theme → Logout */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={handleTopBarSearchClick}
              aria-label="جست‌وجو در آثار"
              title="جست‌وجو در آثار ( / )"
              className="w-10 h-10 inline-flex items-center justify-center rounded-lg border border-border bg-surface text-ink-muted hover:text-accent hover:border-border-strong transition-colors duration-150 cursor-pointer shrink-0"
            >
              <Search className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
            </button>

            {!user ? (
              <Link
                to="/login"
                aria-current={isActive('/login') ? 'page' : undefined}
                className={`hidden sm:inline-flex items-center gap-1.5 min-h-[40px] ps-3 pe-3.5 py-1.5 rounded-lg text-sm font-semibold whitespace-nowrap shrink-0 transition-colors duration-150 ${
                  isActive('/login')
                    ? 'bg-accent text-accent-fg'
                    : 'border border-border bg-surface text-ink hover:border-border-strong'
                }`}
              >
                <LogIn className="w-4 h-4 shrink-0 icon-mirror" strokeWidth={1.75} aria-hidden="true" />
                <span>ورود / ثبت‌نام</span>
              </Link>
            ) : (
              <div className="hidden sm:flex items-center gap-1.5">
                <Link
                  to="/library"
                  aria-current={isActive('/library') ? 'page' : undefined}
                  title="کتابخانهٔ من"
                  className={navLinkClass(isActive('/library'))}
                >
                  <BookMarked className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                  <span className="hidden xl:inline">کتابخانهٔ من</span>
                </Link>
                <Link
                  to="/account"
                  aria-current={isActive('/account') ? 'page' : undefined}
                  className={navLinkClass(isActive('/account'))}
                >
                  <User className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                  <span className="max-w-[120px] truncate">
                    <bdi>{displayName || user.email?.split('@')[0] || 'حساب کاربری'}</bdi>
                  </span>
                </Link>
              </div>
            )}

            <button
              type="button"
              onClick={handleToggleTheme}
              aria-label={theme === 'dark' ? 'تغییر به حالت روشن' : 'تغییر به حالت تاریک'}
              title={theme === 'dark' ? 'حالت روشن' : 'حالت تاریک'}
              className="w-10 h-10 inline-flex items-center justify-center rounded-lg border border-border bg-surface text-ink-muted hover:text-ink hover:border-border-strong transition-colors duration-150 cursor-pointer shrink-0"
            >
              {theme === 'dark' ? (
                <Sun className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
              ) : (
                <Moon className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
              )}
            </button>

            {user && (
              <button
                type="button"
                onClick={handleSignOut}
                aria-label="خروج از حساب کاربری"
                title="خروج"
                className="hidden sm:inline-flex items-center gap-1 min-h-[40px] px-2.5 py-1.5 rounded-lg text-sm font-medium whitespace-nowrap shrink-0 bg-danger-soft text-danger hover:opacity-90 transition-opacity duration-150 cursor-pointer"
              >
                <LogOut className="w-4 h-4 shrink-0 icon-mirror" strokeWidth={1.75} aria-hidden="true" />
                <span className="hidden lg:inline">خروج</span>
              </button>
            )}

            {/* Mobile Menu Button */}
            <button
              ref={menuButtonRef}
              type="button"
              onClick={() => setMenuOpenPath((prev) => (prev === location.pathname ? null : location.pathname))}
              aria-expanded={mobileMenuOpen}
              aria-controls="mobile-nav-drawer"
              aria-label={mobileMenuOpen ? 'بستن منو' : 'باز کردن منو'}
              className="md:hidden w-10 h-10 inline-flex items-center justify-center rounded-lg border border-border bg-surface text-ink hover:border-border-strong transition-colors duration-150 cursor-pointer"
            >
              <span className="relative w-5 h-5 inline-flex items-center justify-center" aria-hidden="true">
                <Menu
                  className={`w-5 h-5 absolute transition-all duration-200 ${
                    mobileMenuOpen ? 'opacity-0 scale-75 rotate-90' : 'opacity-100 scale-100 rotate-0'
                  }`}
                  strokeWidth={1.75}
                />
                <X
                  className={`w-5 h-5 absolute transition-all duration-200 ${
                    mobileMenuOpen ? 'opacity-100 scale-100 rotate-0' : 'opacity-0 scale-75 -rotate-90'
                  }`}
                  strokeWidth={1.75}
                />
              </span>
            </button>
          </div>
        </div>

        {/* Collapsible Mobile Navigation Drawer */}
        <div
          id="mobile-nav-drawer"
          data-open={mobileMenuOpen ? 'true' : 'false'}
          aria-hidden={!mobileMenuOpen}
          inert={!mobileMenuOpen}
          className="md:hidden collapsible-panel bg-elevated"
        >
          <div className="collapsible-panel-inner">
            <nav
              aria-label="منوی موبایل"
              className="collapsible-panel-body border-t border-border px-4 py-3 space-y-1 max-h-[calc(100dvh-60px)] overflow-y-auto"
            >
              <Link
                to="/"
                onClick={closeMobileMenu}
                aria-current={isActive('/') ? 'page' : undefined}
                className={`${navLinkClass(isActive('/'))} min-h-[44px] w-full mobile-drawer-item`}
              >
                <BookOpen className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                <span>آثار</span>
              </Link>
              <Link
                to="/people"
                onClick={closeMobileMenu}
                aria-current={isPeopleActive ? 'page' : undefined}
                className={`${navLinkClass(isPeopleActive)} min-h-[44px] w-full mobile-drawer-item`}
              >
                <Users className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                <span>پدیدآورندگان و هنرمندان</span>
              </Link>
              <Link
                to="/publishers"
                onClick={closeMobileMenu}
                aria-current={isPublishersActive ? 'page' : undefined}
                className={`${navLinkClass(isPublishersActive)} min-h-[44px] w-full mobile-drawer-item`}
              >
                <Building2 className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                <span>ناشران</span>
              </Link>
              <Link
                to="/stats"
                onClick={closeMobileMenu}
                aria-current={isActive('/stats') ? 'page' : undefined}
                className={`${navLinkClass(isActive('/stats'))} min-h-[44px] w-full mobile-drawer-item`}
              >
                <BarChart3 className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                <span>آمار کاتالوگ</span>
              </Link>
              <Link
                to="/submit"
                onClick={closeMobileMenu}
                aria-current={isActive('/submit') ? 'page' : undefined}
                className={`${navLinkClass(isActive('/submit'))} min-h-[44px] w-full mobile-drawer-item`}
              >
                <PlusCircle className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                <span>ثبت اثر جدید</span>
              </Link>
              {user && (
                <Link
                  to="/library"
                  onClick={closeMobileMenu}
                  aria-current={isActive('/library') ? 'page' : undefined}
                  className={`${navLinkClass(isActive('/library'))} min-h-[44px] w-full mobile-drawer-item`}
                >
                  <BookMarked className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                  <span>کتابخانهٔ من</span>
                </Link>
              )}
              {user && canModerate && (
                <Link
                  to="/moderate"
                  onClick={closeMobileMenu}
                  aria-current={isActive('/moderate') ? 'page' : undefined}
                  className={`flex items-center gap-1.5 min-h-[44px] ps-2.5 pe-3 py-1.5 rounded-lg text-sm font-medium w-full mobile-drawer-item transition-colors duration-150 ${
                    isActive('/moderate') ? 'bg-success-soft text-success font-semibold' : 'text-success hover:bg-success-soft'
                  }`}
                >
                  <ClipboardCheck className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                  <span>کارتابل بررسی</span>
                </Link>
              )}
              <div className="pt-2 mt-2 border-t border-border sm:hidden mobile-drawer-item">
                {!user ? (
                  <Link
                    to="/login"
                    onClick={closeMobileMenu}
                    className={`${navLinkClass(isActive('/login'))} min-h-[44px] w-full`}
                  >
                    <LogIn className="w-4 h-4 shrink-0 icon-mirror" strokeWidth={1.75} aria-hidden="true" />
                    <span>ورود / ثبت‌نام</span>
                  </Link>
                ) : (
                  <div className="flex items-center gap-2">
                    <Link
                      to="/account"
                      onClick={closeMobileMenu}
                      className={`${navLinkClass(isActive('/account'))} min-h-[44px] flex-1`}
                    >
                      <User className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                      <span className="truncate"><bdi>{displayName || user.email?.split('@')[0] || 'حساب کاربری'}</bdi></span>
                    </Link>
                    <button
                      type="button"
                      onClick={() => {
                        closeMobileMenu();
                        void handleSignOut();
                      }}
                      className="inline-flex items-center gap-1 min-h-[44px] px-3 py-1.5 rounded-lg text-sm font-medium bg-danger-soft text-danger cursor-pointer"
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
        className="md:hidden fixed inset-x-0 top-[60px] bottom-0 z-30 bg-black/30 backdrop-blur-[1px] mobile-drawer-backdrop"
      />

      {/* PAGE CONTENT (Opens directly on the characteristic artifact) */}
      <div id="main-content" className="max-w-7xl mx-auto px-4 sm:px-6 py-6">
        {initializationError && (
          <div
            role="alert"
            className="p-4 mb-6 rounded-xl text-sm bg-danger-soft text-danger border border-border"
          >
            {initializationError}
          </div>
        )}

        <Suspense fallback={<RouteLoader />}>
          <Routes>
            <Route path="/" element={<ErrorBoundary><SearchView user={user} canModerate={canModerate} /></ErrorBoundary>} />
            <Route path="/people" element={<ErrorBoundary><PeopleDirectoryView /></ErrorBoundary>} />
            <Route path="/person/:name" element={<ErrorBoundary><PersonProfileView initialRole="all" user={user} canModerate={canModerate} /></ErrorBoundary>} />
            <Route path="/playwright/:name" element={<ErrorBoundary><PersonProfileView initialRole="playwright" user={user} canModerate={canModerate} /></ErrorBoundary>} />
            <Route path="/translator/:name" element={<ErrorBoundary><PersonProfileView initialRole="translator" user={user} canModerate={canModerate} /></ErrorBoundary>} />
            <Route path="/director/:name" element={<ErrorBoundary><PersonProfileView initialRole="director" user={user} canModerate={canModerate} /></ErrorBoundary>} />
            <Route path="/publishers" element={<ErrorBoundary><PublishersDirectoryView /></ErrorBoundary>} />
            <Route path="/publishers/:name" element={<ErrorBoundary><PublisherProfileView user={user} canModerate={canModerate} /></ErrorBoundary>} />
            <Route path="/play/:id" element={<ErrorBoundary><PlayPageView user={user} canModerate={canModerate} /></ErrorBoundary>} />
            <Route path="/book/:id" element={<ErrorBoundary><BookPageView user={user} canModerate={canModerate} /></ErrorBoundary>} />
            <Route path="/stats" element={<ErrorBoundary><StatsView /></ErrorBoundary>} />
            <Route path="/submit" element={<ErrorBoundary><SubmitView user={user} /></ErrorBoundary>} />
            <Route
              path="/moderate"
              element={
                authLoading || (user && roleLoading) ? (
                  <RouteLoader />
                ) : user && canModerate ? (
                  <ErrorBoundary><ModerationView /></ErrorBoundary>
                ) : (
                  <Navigate to="/" replace />
                )
              }
            />
            <Route
              path="/library"
              element={
                authLoading ? (
                  <RouteLoader />
                ) : user ? (
                  <ErrorBoundary><LibraryPageView user={user} /></ErrorBoundary>
                ) : (
                  <Navigate to="/login" replace />
                )
              }
            />
            <Route
              path="/account"
              element={
                authLoading ? (
                  <RouteLoader />
                ) : user ? (
                  <ErrorBoundary><AccountView user={user} onThemeApplied={setTheme} /></ErrorBoundary>
                ) : (
                  <Navigate to="/" replace />
                )
              }
            />
            <Route path="/reset-password" element={<ErrorBoundary><ResetPasswordView /></ErrorBoundary>} />
            <Route
              path="/login"
              element={
                user ? <Navigate to="/" replace /> : <ErrorBoundary><LoginForm /></ErrorBoundary>
              }
            />
            <Route
              path="*"
              element={
                <main className="max-w-lg mx-auto py-16 text-center space-y-4" dir="rtl">
                  <h1 className="text-2xl font-bold text-ink">صفحه یافت نشد</h1>
                  <p className="text-sm text-ink-muted">
                    نشانی واردشده وجود ندارد یا جابه‌جا شده است.
                  </p>
                  <Link
                    to="/"
                    className="inline-flex items-center justify-center min-h-[42px] px-5 py-2.5 rounded-xl bg-accent text-accent-fg text-sm font-bold hover:bg-accent-hover transition-colors"
                  >
                    بازگشت به صفحه اصلی
                  </Link>
                </main>
              }
            />
          </Routes>
        </Suspense>
      </div>
    </div>
  );
}

// ===== MAIN APP EXPORT =====
export default function App() {
  return (
    <BrowserRouter>
      <AppContent />
    </BrowserRouter>
  );
}
