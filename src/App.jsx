// ===== IMPORTS & DEPENDENCIES =====
import React, { useState, useEffect, lazy, Suspense } from 'react';
import { BrowserRouter, Routes, Route, Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { Toaster, toast } from 'sonner';
import {
  ClipboardCheck,
  LogIn,
  LogOut,
  Moon,
  PlusCircle,
  Search,
  Sun,
  User,
  Users,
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
const SubmitView = lazy(() => import('./components/SubmitView'));
const ModerationView = lazy(() => import('./components/ModerationView'));
const AccountView = lazy(() => import('./components/AccountView'));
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
  const [user, setUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(Boolean(supabase));
  const [theme, setTheme] = useState(() => getPreferredTheme());
  const { canModerate, isLoading: roleLoading } = useUserRole(user);
  const location = useLocation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  // Profile Setup State
  const [setupName, setSetupName] = useState('');
  const [setupPassword, setSetupPassword] = useState('');
  const [setupPasswordConfirm, setSetupPasswordConfirm] = useState('');
  const [isUpdatingProfile, setIsUpdatingProfile] = useState(false);
  const [profileSetupError, setProfileSetupError] = useState('');

  // ===== LIFECYCLE & AUTHENTICATION =====
  useEffect(() => {
    if (!supabase) {
      setAuthLoading(false);
      return;
    }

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

  // ===== PROFILE SETUP HANDLER =====
  const handleProfileSetup = async (e) => {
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

  const needsProfileSetup = Boolean(
    user && !user.user_metadata?.display_name && location.pathname !== '/reset-password'
  );
  const isActive = (path) => location.pathname === path;
  const isPeopleActive =
    location.pathname.startsWith('/people') ||
    location.pathname.startsWith('/playwright') ||
    location.pathname.startsWith('/translator');

  const navLinkClass = (active) =>
    `inline-flex items-center gap-1.5 min-h-[40px] ps-2.5 pe-3 py-1.5 rounded-lg text-sm font-medium transition-colors duration-150 ${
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
      <header className="sticky top-0 z-30 bg-elevated border-b border-border">
        {user && (
          <div className="h-0.5 w-full bg-success" aria-hidden="true" />
        )}
        <div className="max-w-7xl mx-auto px-4 sm:px-6 min-h-[60px] py-2 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
          {/* Brand */}
          <Link
            to="/"
            className="inline-flex items-center text-ink hover:text-accent transition-colors duration-150 shrink-0"
          >
            <span className="font-bold text-base tracking-normal">
              بانک اطلاعات نمایشنامه‌های فارسی
            </span>
          </Link>

          {/* Primary Navigation (4-5 flat destinations) */}
          <nav aria-label="ناوبری اصلی" className="flex items-center gap-1 flex-wrap">
            <Link
              to="/"
              aria-current={isActive('/') ? 'page' : undefined}
              className={navLinkClass(isActive('/'))}
            >
              <Search className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
              <span>جست‌وجو</span>
            </Link>

            <Link
              to="/people"
              aria-current={isPeopleActive ? 'page' : undefined}
              className={navLinkClass(isPeopleActive)}
            >
              <Users className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
              <span>نویسندگان و مترجمان</span>
            </Link>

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
                className={`inline-flex items-center gap-1.5 min-h-[40px] ps-2.5 pe-3 py-1.5 rounded-lg text-sm font-medium transition-colors duration-150 ${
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

          {/* Utilities anchored at inline-end */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleToggleTheme}
              aria-label={theme === 'dark' ? 'تغییر به حالت روشن' : 'تغییر به حالت تاریک'}
              title={theme === 'dark' ? 'حالت روشن' : 'حالت تاریک'}
              className="w-10 h-10 inline-flex items-center justify-center rounded-lg border border-border bg-surface text-ink-muted hover:text-ink hover:border-border-strong transition-colors duration-150 cursor-pointer"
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
                className={`inline-flex items-center gap-1.5 min-h-[40px] ps-3 pe-3.5 py-1.5 rounded-lg text-sm font-semibold transition-colors duration-150 ${
                  isActive('/login')
                    ? 'bg-accent text-accent-fg'
                    : 'border border-border bg-surface text-ink hover:border-border-strong'
                }`}
              >
                <LogIn className="w-4 h-4 shrink-0 icon-mirror" strokeWidth={1.75} aria-hidden="true" />
                <span>ورود همکاران</span>
              </Link>
            ) : (
              <div className="flex items-center gap-1.5">
                <Link
                  to="/account"
                  aria-current={isActive('/account') ? 'page' : undefined}
                  className={navLinkClass(isActive('/account'))}
                >
                  <User className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                  <span className="max-w-[120px] truncate">
                    <bdi>{user.user_metadata?.display_name || user.email?.split('@')[0] || 'حساب کاربری'}</bdi>
                  </span>
                </Link>
                <button
                  type="button"
                  onClick={handleSignOut}
                  aria-label="خروج از حساب کاربری"
                  title="خروج"
                  className="inline-flex items-center gap-1 min-h-[40px] px-2.5 py-1.5 rounded-lg text-sm font-medium bg-danger-soft text-danger hover:opacity-90 transition-opacity duration-150 cursor-pointer"
                >
                  <LogOut className="w-4 h-4 shrink-0 icon-mirror" strokeWidth={1.75} aria-hidden="true" />
                  <span className="hidden sm:inline">خروج</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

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
            <Route path="/playwright/:name" element={<ErrorBoundary><PersonProfileView role="playwright" user={user} canModerate={canModerate} /></ErrorBoundary>} />
            <Route path="/translator/:name" element={<ErrorBoundary><PersonProfileView role="translator" user={user} canModerate={canModerate} /></ErrorBoundary>} />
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
              path="/account"
              element={
                authLoading ? (
                  <RouteLoader />
                ) : user ? (
                  <ErrorBoundary><AccountView user={user} /></ErrorBoundary>
                ) : (
                  <Navigate to="/" replace />
                )
              }
            />
            <Route path="/reset-password" element={<ErrorBoundary><ResetPasswordView /></ErrorBoundary>} />
            <Route path="/login" element={<ErrorBoundary><LoginForm /></ErrorBoundary>} />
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
