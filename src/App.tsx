// ===== IMPORTS & DEPENDENCIES =====
import React, { useState, useEffect, useCallback, useRef, Suspense } from 'react';
import { BrowserRouter, Routes, Route, Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { Toaster } from 'sonner';
import type { User as SupabaseUser } from '@supabase/supabase-js';
import { supabase, initializationError } from './lib/supabase';
import { clearAuthDependentQueries } from './utils/cacheInvalidation';
import { resolveSafeRedirectTarget } from './utils/authRedirect';
import { lazyWithRetry } from './utils/lazyWithRetry';
import { applyTheme, getPreferredTheme, subscribeToSystemTheme, syncThemeColorMeta } from './utils/theme';
import { installResponsivePlaceholders } from './utils/responsivePlaceholders';
import { useUserRole } from './hooks/useUserRole';
import { useNotificationRealtime } from './hooks/useNotifications';
import ErrorBoundary from './components/ui/ErrorBoundary';
import AppHeader from './components/layout/AppHeader';
import SiteAnnouncementBanner from './components/layout/SiteAnnouncementBanner';
import AppFooter from './components/layout/AppFooter';
import ProfileSetupGate from './components/layout/ProfileSetupGate';
import HomePage from './components/home/HomePage';

// ===== LAZY IMPORTS (loaded on demand with chunk-failure retry & recovery) =====
const SearchView = lazyWithRetry(() => import('./components/search/SearchView'), 'SearchView');
const CuratedListsView = lazyWithRetry(() => import('./components/lists/CuratedListsView'), 'CuratedListsView');
const CuratedListDetailView = lazyWithRetry(() => import('./components/lists/CuratedListDetailView'), 'CuratedListDetailView');
const AboutView = lazyWithRetry(() => import('./components/about/AboutView'), 'AboutView');
const GuideView = lazyWithRetry(() => import('./components/guide/GuideView'), 'GuideView');
const PeopleDirectoryView = lazyWithRetry(() => import('./components/people/PeopleDirectoryView'), 'PeopleDirectoryView');
const PersonProfileView = lazyWithRetry(() => import('./components/people/PersonProfileView'), 'PersonProfileView');
const PublishersDirectoryView = lazyWithRetry(() => import('./components/publishers/PublishersDirectoryView'), 'PublishersDirectoryView');
const PublisherProfileView = lazyWithRetry(() => import('./components/publishers/PublisherProfileView'), 'PublisherProfileView');
const PlayPageView = lazyWithRetry(() => import('./components/search/PlayPageView'), 'PlayPageView');
const BookPageView = lazyWithRetry(() => import('./components/search/BookPageView'), 'BookPageView');
const StatsView = lazyWithRetry(() => import('./components/stats/StatsView'), 'StatsView');
const SubmitView = lazyWithRetry(() => import('./components/SubmitView'), 'SubmitView');
const ModerationView = lazyWithRetry(() => import('./components/ModerationView'), 'ModerationView');
const AdminView = lazyWithRetry(() => import('./components/AdminView'), 'AdminView');
const AccountView = lazyWithRetry(() => import('./components/AccountView'), 'AccountView');
const LibraryPageView = lazyWithRetry(() => import('./components/account/LibraryPageView'), 'LibraryPageView');
const PublicReaderProfileView = lazyWithRetry(() => import('./components/account/PublicReaderProfileView'), 'PublicReaderProfileView');
const ResetPasswordView = lazyWithRetry(() => import('./components/ResetPasswordView'), 'ResetPasswordView');
const LoginForm = lazyWithRetry(() => import('./components/LoginForm'), 'LoginForm');
const QuickSearchModal = lazyWithRetry(() => import('./components/search/QuickSearchModal'), 'QuickSearchModal');
const FeedbackModal = lazyWithRetry(() => import('./components/ui/FeedbackModal'), 'FeedbackModal');
const FirstPrintReviewTab = lazyWithRetry(() => import('./components/moderation/FirstPrintReviewTab'), 'FirstPrintReviewTab');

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
  const { canModerate, isAdmin, isLoading: roleLoading } = useUserRole(user);
  const location = useLocation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [quickSearchOpen, setQuickSearchOpen] = useState(false);
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const pathnameRef = useRef(location.pathname);

  useEffect(() => {
    pathnameRef.current = location.pathname;
  }, [location.pathname]);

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
      } else if (event === 'SIGNED_IN' || event === 'USER_UPDATED') {
        clearAuthDependentQueries(queryClient);
      } else if (event === 'TOKEN_REFRESHED') {
        void queryClient.invalidateQueries({ queryKey: ['user_role'] });
      }
      const currentPath = pathnameRef.current;
      if (
        !session?.user &&
        (currentPath === '/moderate' ||
          currentPath === '/admin' ||
          currentPath === '/account' ||
          currentPath === '/library' ||
          currentPath === '/first-print-review')
      ) {
        navigate('/');
      }
    });

    return () => {
      isMounted = false;
      subscription?.unsubscribe?.();
    };
  }, [navigate, queryClient]);

  const handleSignOut = useCallback(async () => {
    try {
      await supabase?.auth.signOut();
    } finally {
      queryClient.clear();
    }
  }, [queryClient]);

  useEffect(() => {
    syncThemeColorMeta(theme);
  }, [theme]);

  useEffect(() => subscribeToSystemTheme(setTheme), []);

  useEffect(() => installResponsivePlaceholders(), []);

  const handleToggleTheme = useCallback(() => {
    setTheme((prev) => {
      const next = prev === 'dark' ? 'light' : 'dark';
      applyTheme(next, true);
      return next;
    });
  }, []);

  const handleOpenQuickSearch = useCallback(() => {
    setQuickSearchOpen(true);
  }, []);

  const handleOpenFeedback = useCallback(() => {
    setFeedbackOpen(true);
  }, []);

  const handleNavigateNotification = useCallback(
    (path: string) => {
      navigate(path);
    },
    [navigate],
  );

  useNotificationRealtime(user?.id, handleNavigateNotification);

  const displayName = typeof user?.user_metadata?.display_name === 'string'
    ? user.user_metadata.display_name.trim()
    : '';
  const hasCompletedProfileSetup = Boolean(
    user?.user_metadata?.profile_setup_completed || displayName
  );
  const needsProfileSetup = Boolean(
    user && !hasCompletedProfileSetup && location.pathname !== '/reset-password'
  );

  return (
    <div className="min-h-screen flex flex-col bg-canvas text-ink font-sans">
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

      {needsProfileSetup && <ProfileSetupGate onSignOut={handleSignOut} />}

      <AppHeader
        user={user}
        canModerate={canModerate}
        isAdmin={isAdmin}
        displayName={displayName}
        theme={theme}
        onToggleTheme={handleToggleTheme}
        onOpenQuickSearch={handleOpenQuickSearch}
        onOpenFeedback={handleOpenFeedback}
        onSignOut={handleSignOut}
      />

      <SiteAnnouncementBanner />

      {/* PAGE CONTENT (Opens directly on the characteristic artifact) */}
      <div id="main-content" tabIndex={-1} className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 py-6 focus:outline-none">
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
            <Route path="/" element={<ErrorBoundary boundaryName="HomePage" resetKeys={[location.pathname, location.search]}><HomePage onOpenFeedback={handleOpenFeedback} /></ErrorBoundary>} />
            <Route path="/works" element={<ErrorBoundary boundaryName="SearchView" resetKeys={[location.pathname, location.search]}><SearchView user={user} canModerate={canModerate} /></ErrorBoundary>} />
            <Route path="/lists" element={<ErrorBoundary boundaryName="CuratedListsView" resetKeys={[location.pathname, location.search]}><CuratedListsView user={user} canModerate={canModerate} /></ErrorBoundary>} />
            <Route path="/lists/:slug" element={<ErrorBoundary boundaryName="CuratedListDetailView" resetKeys={[location.pathname, location.search]}><CuratedListDetailView user={user} canModerate={canModerate} /></ErrorBoundary>} />
            <Route path="/about" element={<ErrorBoundary boundaryName="AboutView" resetKeys={[location.pathname, location.search]}><AboutView /></ErrorBoundary>} />
            <Route path="/guide" element={<ErrorBoundary boundaryName="GuideView" resetKeys={[location.pathname, location.search]}><GuideView /></ErrorBoundary>} />
            <Route path="/people" element={<ErrorBoundary boundaryName="PeopleDirectoryView" resetKeys={[location.pathname, location.search]}><PeopleDirectoryView /></ErrorBoundary>} />
            <Route path="/person/:name" element={<ErrorBoundary boundaryName="PersonProfileView" resetKeys={[location.pathname, location.search]}><PersonProfileView initialRole="all" user={user} canModerate={canModerate} /></ErrorBoundary>} />
            <Route path="/playwright/:name" element={<ErrorBoundary boundaryName="PersonProfileView" resetKeys={[location.pathname, location.search]}><PersonProfileView initialRole="playwright" user={user} canModerate={canModerate} /></ErrorBoundary>} />
            <Route path="/translator/:name" element={<ErrorBoundary boundaryName="PersonProfileView" resetKeys={[location.pathname, location.search]}><PersonProfileView initialRole="translator" user={user} canModerate={canModerate} /></ErrorBoundary>} />
            <Route path="/director/:name" element={<ErrorBoundary boundaryName="PersonProfileView" resetKeys={[location.pathname, location.search]}><PersonProfileView initialRole="director" user={user} canModerate={canModerate} /></ErrorBoundary>} />
            <Route path="/publishers" element={<ErrorBoundary boundaryName="PublishersDirectoryView" resetKeys={[location.pathname, location.search]}><PublishersDirectoryView /></ErrorBoundary>} />
            <Route path="/publishers/:name" element={<ErrorBoundary boundaryName="PublisherProfileView" resetKeys={[location.pathname, location.search]}><PublisherProfileView user={user} canModerate={canModerate} /></ErrorBoundary>} />
            <Route path="/play/:id" element={<ErrorBoundary boundaryName="PlayPageView" resetKeys={[location.pathname, location.search]}><PlayPageView user={user} canModerate={canModerate} /></ErrorBoundary>} />
            <Route path="/book/:id" element={<ErrorBoundary boundaryName="BookPageView" resetKeys={[location.pathname, location.search]}><BookPageView user={user} canModerate={canModerate} /></ErrorBoundary>} />
            <Route path="/stats" element={<ErrorBoundary boundaryName="StatsView" resetKeys={[location.pathname, location.search]}><StatsView /></ErrorBoundary>} />
            <Route path="/submit" element={<ErrorBoundary boundaryName="SubmitView" resetKeys={[location.pathname, location.search]}><SubmitView user={user} /></ErrorBoundary>} />
            <Route
              path="/moderate"
              element={
                authLoading || (user && roleLoading) ? (
                  <RouteLoader />
                ) : user && canModerate ? (
                  <ErrorBoundary boundaryName="ModerationView" resetKeys={[location.pathname, location.search]}><ModerationView /></ErrorBoundary>
                ) : (
                  <Navigate to="/" replace />
                )
              }
            />
            <Route
              path="/admin"
              element={
                authLoading || (user && roleLoading) ? (
                  <RouteLoader />
                ) : user && isAdmin ? (
                  <ErrorBoundary boundaryName="AdminView" resetKeys={[location.pathname, location.search]}><AdminView user={user} /></ErrorBoundary>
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
                  <ErrorBoundary boundaryName="LibraryPageView" resetKeys={[location.pathname, location.search]}><LibraryPageView user={user} /></ErrorBoundary>
                ) : (
                  <Navigate to="/login" state={{ from: location }} replace />
                )
              }
            />
            <Route
              path="/reader/:userId"
              element={<ErrorBoundary boundaryName="PublicReaderProfileView" resetKeys={[location.pathname, location.search]}><PublicReaderProfileView /></ErrorBoundary>}
            />
            <Route
              path="/account"
              element={
                authLoading ? (
                  <RouteLoader />
                ) : user ? (
                  <ErrorBoundary boundaryName="AccountView" resetKeys={[location.pathname, location.search]}><AccountView user={user} onThemeApplied={setTheme} /></ErrorBoundary>
                ) : (
                  <Navigate to="/login" state={{ from: location }} replace />
                )
              }
            />
            <Route path="/reset-password" element={<ErrorBoundary boundaryName="ResetPasswordView" resetKeys={[location.pathname, location.search]}><ResetPasswordView /></ErrorBoundary>} />
            <Route
              path="/first-print-review"
              element={
                authLoading || (user && roleLoading) ? (
                  <RouteLoader />
                ) : user && canModerate ? (
                  <ErrorBoundary boundaryName="FirstPrintReviewTab" resetKeys={[location.pathname, location.search]}>
                    <FirstPrintReviewTab standalone theme={theme} />
                  </ErrorBoundary>
                ) : (
                  <Navigate to="/" replace />
                )
              }
            />
            <Route
              path="/login"
              element={
                user ? (
                  <Navigate to={resolveSafeRedirectTarget(location.state, location.search, '/')} replace />
                ) : (
                  <ErrorBoundary boundaryName="LoginForm" resetKeys={[location.pathname, location.search]}><LoginForm /></ErrorBoundary>
                )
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

      <AppFooter onOpenFeedback={handleOpenFeedback} />

      {quickSearchOpen && (
        <Suspense fallback={null}>
          <QuickSearchModal onClose={() => setQuickSearchOpen(false)} />
        </Suspense>
      )}

      {feedbackOpen && (
        <Suspense fallback={null}>
          <FeedbackModal
            user={user}
            currentPath={`${location.pathname}${location.search}`}
            onClose={() => setFeedbackOpen(false)}
          />
        </Suspense>
      )}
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
