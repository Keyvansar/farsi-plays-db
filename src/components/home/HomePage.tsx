import React, { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft, Check, ChevronDown, Headphones, Loader2, Search, X } from 'lucide-react';
import { toast } from 'sonner';
import { usePageMeta } from '../../hooks/usePageMeta';
import { formatPersianNumber } from '../../utils/bilingual';
import { formatJalaliDate } from '../../utils/jalaliDate';
import {
  getMenuItems,
  handleMenuPanelKeyDown,
  shouldCloseOnContainerBlur,
} from '../../utils/menuKeyboard';
import {
  buildScopedSearchPath,
  clearRecentHomeSearches,
  fetchRandomPlayId,
  hasSeenGuideWelcome,
  hasVisitedHomeBefore,
  loadRecentHomeSearches,
  markGuideWelcomeSeen,
  markVisitedHome,
  saveRecentHomeSearch,
  useHomeCatalogMeta,
  type HomeSearchScope,
  type RecentHomeSearch,
} from '../../hooks/useHomeCatalogMeta';

const InviteModal = lazy(() => import('../ui/InviteModal'));

const SCOPE_OPTIONS: Array<{
  id: HomeSearchScope;
  label: string;
  shortLabel: string;
  placeholderFull: string;
  placeholderShort: string;
}> = [
  {
    id: 'works',
    label: 'در آثار',
    shortLabel: 'آثار',
    placeholderFull: 'جست‌وجوی عنوان نمایشنامه…',
    placeholderShort: 'عنوان نمایشنامه…',
  },
  {
    id: 'people',
    label: 'در پدیدآورندگان',
    shortLabel: 'پدیدآورندگان',
    placeholderFull: 'جست‌وجوی نام نمایشنامه‌نویس، مترجم یا کارگردان…',
    placeholderShort: 'نام پدیدآورنده…',
  },
  {
    id: 'publishers',
    label: 'در ناشران',
    shortLabel: 'ناشران',
    placeholderFull: 'جست‌وجوی نام انتشارات یا ناشر نمایشنامه…',
    placeholderShort: 'نام ناشر…',
  },
];

const SAMPLE_QUERIES: Array<{ label: string; to: string }> = [
  { label: 'بهرام بیضایی', to: `/works?q=${encodeURIComponent('بهرام بیضایی')}&scope=author` },
  { label: 'فارسی تألیفی دههٔ ۱۳۵۰', to: '/works?src=fa&wymin=1350&wymax=1359&wycal=solar' },
  { label: 'تک‌نفره', to: '/works?mono=1' },
  { label: 'ترجمه', to: '/works?src=translated' },
];

const SCOPE_PREFIX_LABELS: Record<HomeSearchScope, string> = {
  works: '',
  people: 'پدیدآورنده: ',
  publishers: 'ناشر: ',
};

function formatLatestDate(iso: string | null | undefined): string | null {
  if (!iso) return null;
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return null;
  try {
    return parsed.toLocaleDateString('fa-IR', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
  } catch {
    return formatJalaliDate(iso, 'long') || null;
  }
}

export interface HomePageProps {
  onOpenFeedback?: () => void;
}

export default function HomePage({ onOpenFeedback }: HomePageProps = {}) {
  const location = useLocation();
  const navigate = useNavigate();
  const inputRef = useRef<HTMLInputElement | null>(null);
  const scopeMenuRef = useRef<HTMLDivElement | null>(null);
  const scopeTriggerRef = useRef<HTMLButtonElement | null>(null);
  const scopeListRef = useRef<HTMLDivElement | null>(null);
  const pendingScopeFocusRef = useRef<'first' | 'last' | null>(null);

  const [query, setQuery] = useState('');
  const [scope, setScope] = useState<HomeSearchScope>('works');
  const [scopeMenuOpen, setScopeMenuOpen] = useState(false);
  const [recentSearches, setRecentSearches] = useState<RecentHomeSearch[]>(() =>
    loadRecentHomeSearches()
  );
  const [visitedBefore] = useState<boolean>(() => hasVisitedHomeBefore());
  const [guideWelcomeDismissed, setGuideWelcomeDismissed] = useState<boolean>(() =>
    hasSeenGuideWelcome()
  );
  const [loadingRandom, setLoadingRandom] = useState(false);
  const [inviteOpen, setInviteOpen] = useState(false);

  const { stats, statsLoading, latestUpdate } = useHomeCatalogMeta();

  usePageMeta({
    description:
      'آرشیو آزاد و قابل جست‌وجوی نمایشنامه‌های فارسی؛ برای پژوهشگران، دانشجویان و دراماتورژها.',
  });

  useEffect(() => {
    markVisitedHome();
  }, []);

  // Press "/" anywhere on the landing page to focus the main search bar directly
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== '/' || event.ctrlKey || event.metaKey || event.altKey) return;
      const target = event.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || target?.isContentEditable) {
        return;
      }
      event.preventDefault();
      inputRef.current?.focus();
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Close inline scope selector on click outside or Escape, and honor pending Arrow-key focus
  useEffect(() => {
    if (!scopeMenuOpen) {
      pendingScopeFocusRef.current = null;
      return;
    }

    if (pendingScopeFocusRef.current) {
      const targetPos = pendingScopeFocusRef.current;
      pendingScopeFocusRef.current = null;
      const items = getMenuItems(scopeListRef.current);
      if (items.length > 0) {
        (targetPos === 'last' ? items[items.length - 1] : items[0])?.focus();
      }
    }

    const handlePointerDown = (event: MouseEvent | TouchEvent) => {
      if (scopeMenuRef.current && !scopeMenuRef.current.contains(event.target as Node)) {
        setScopeMenuOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        setScopeMenuOpen(false);
        scopeTriggerRef.current?.focus();
      }
    };

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('touchstart', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown, true);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('touchstart', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown, true);
    };
  }, [scopeMenuOpen]);

  // Preserve legacy bookmarked/shared catalog URLs like /?q=... or /?pw=... by redirecting cleanly to /works
  const legacyParams = new URLSearchParams(location.search);
  const hasLegacyCatalogQuery = Array.from(legacyParams.keys()).length > 0;
  if (hasLegacyCatalogQuery) {
    return <Navigate to={`/works${location.search}`} replace />;
  }

  const activeScopeMeta =
    SCOPE_OPTIONS.find((item) => item.id === scope) || SCOPE_OPTIONS[0];
  const isReturningUser = recentSearches.length > 0 || visitedBefore;
  const hasQuery = query.trim().length > 0;

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = query.trim();
    if (trimmed) {
      const updated = saveRecentHomeSearch({ term: trimmed, scope });
      setRecentSearches(updated);
    }
    navigate(buildScopedSearchPath(scope, trimmed));
  };

  const handleClearRecent = () => {
    clearRecentHomeSearches();
    setRecentSearches([]);
  };

  const handleOpenRandomPlay = async () => {
    if (loadingRandom) return;
    setLoadingRandom(true);
    try {
      const playId = await fetchRandomPlayId();
      if (!playId) {
        toast.error('نمایشنامه‌ای برای نمایش تصادفی در دسترس نبود.');
        return;
      }
      navigate(`/play/${playId}`);
    } catch (err) {
      console.error('Error fetching random play:', err);
      toast.error('خطا در دریافت نمایشنامهٔ تصادفی.');
    } finally {
      setLoadingRandom(false);
    }
  };

  const totals = stats?.totals;
  const creatorsCount = totals
    ? Number(totals.playwrights || 0) + Number(totals.translators || 0)
    : 0;
  const formattedLatestDate = formatLatestDate(latestUpdate?.latestCreatedAt);
  const recentCount30d = latestUpdate?.recentCount30d ?? 0;

  return (
    <main
      dir="rtl"
      className="min-h-[calc(100dvh-9.5rem)] flex flex-col items-center justify-center py-10 sm:py-16"
    >
      <div className="w-full max-w-[680px] mx-auto">
        {/* Quiet Reading-Room Title */}
        <header className="text-center mb-8 sm:mb-10">
          <h1 className="text-2xl sm:text-[2.15rem] font-extrabold text-ink tracking-tight text-balance leading-tight">
            بانک اطلاعات نمایشنامه‌های فارسی
          </h1>

          <p className="mt-3 text-sm sm:text-base text-ink-muted leading-relaxed text-balance">
            {isReturningUser
              ? 'آرشیو آزاد و قابل جست‌وجو برای پژوهشگران، دانشجویان و فعالان تئاتری'
              : 'آرشیو آزاد و قابل جست‌وجوی نمایشنامه‌های فارسی؛ برای پژوهشگران، دانشجویان و دراماتورژها'}
          </p>
        </header>

        {/* Primary Card Catalog Search Box with Inline Scope Menu */}
        <form onSubmit={handleSubmit} role="search" aria-label="جست‌وجو در پایگاه" className="w-full">
          <div className="relative flex items-center rounded-xl border border-border bg-surface shadow-[0_1px_2px_oklch(0.19_0.009_225/0.04)] focus-within:border-accent/65 focus-within:ring-2 focus-within:ring-accent/12 transition-[border-color,box-shadow] duration-150">
            <Search
              className="w-4 h-4 text-ink-muted shrink-0 ms-3.5 pointer-events-none"
              strokeWidth={1.75}
              aria-hidden="true"
            />

            {/* Compact Scope Dropdown Inside Search Bar */}
            <div
              ref={scopeMenuRef}
              className="relative shrink-0 ms-1"
              onBlur={(event) => {
                if (
                  scopeMenuOpen &&
                  shouldCloseOnContainerBlur(scopeMenuRef.current, event.relatedTarget)
                ) {
                  setScopeMenuOpen(false);
                }
              }}
            >
              <button
                ref={scopeTriggerRef}
                type="button"
                onClick={() => setScopeMenuOpen((prev) => !prev)}
                onKeyDown={(event) => {
                  if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
                    event.preventDefault();
                    const targetPos = event.key === 'ArrowUp' ? 'last' : 'first';
                    if (!scopeMenuOpen) {
                      pendingScopeFocusRef.current = targetPos;
                      setScopeMenuOpen(true);
                    } else {
                      const items = getMenuItems(scopeListRef.current);
                      if (items.length > 0) {
                        (targetPos === 'last' ? items[items.length - 1] : items[0])?.focus();
                      }
                    }
                  }
                }}
                aria-haspopup="listbox"
                aria-expanded={scopeMenuOpen}
                aria-controls="home-search-scope-listbox"
                aria-label={`دامنهٔ جست‌وجو: ${activeScopeMeta.label}`}
                className="inline-flex items-center gap-1 min-h-[44px] sm:min-h-[36px] px-2.5 sm:px-2 py-1 rounded-lg text-xs font-medium text-ink-muted hover:text-ink hover:bg-subtle/75 transition-colors duration-150 cursor-pointer whitespace-nowrap"
              >
                <span>{activeScopeMeta.shortLabel}</span>
                <ChevronDown
                  className={`w-3.5 h-3.5 text-ink-muted transition-transform duration-150 ${
                    scopeMenuOpen ? 'rotate-180' : ''
                  }`}
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
              </button>

              {scopeMenuOpen && (
                <div
                  ref={scopeListRef}
                  id="home-search-scope-listbox"
                  role="listbox"
                  tabIndex={-1}
                  aria-label="دامنهٔ جست‌وجو"
                  onKeyDown={(event) => handleMenuPanelKeyDown(event, scopeListRef.current)}
                  className="absolute start-0 top-full mt-2 w-44 rounded-xl border border-border bg-overlay shadow-lg py-1 z-30"
                >
                  {SCOPE_OPTIONS.map((item) => {
                    const active = scope === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        role="option"
                        aria-selected={active}
                        onClick={() => {
                          setScope(item.id);
                          setScopeMenuOpen(false);
                          inputRef.current?.focus();
                        }}
                        className={`w-full min-h-[44px] sm:min-h-[40px] px-3 py-1.5 flex items-center justify-between gap-2 text-start text-xs transition-colors duration-150 cursor-pointer ${
                          active
                            ? 'bg-accent-soft/60 dark:bg-accent-soft/85 text-accent font-semibold'
                            : 'text-ink hover:bg-subtle dark:hover:bg-canvas/55 font-medium'
                        }`}
                      >
                        <span>{item.label}</span>
                        {active && (
                          <Check className="w-3.5 h-3.5 shrink-0" strokeWidth={2} aria-hidden="true" />
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <span className="h-5 w-px bg-border/80 mx-1 shrink-0" aria-hidden="true" />

            <input
              ref={inputRef}
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={activeScopeMeta.placeholderFull}
              data-placeholder-full={activeScopeMeta.placeholderFull}
              data-placeholder-short={activeScopeMeta.placeholderShort}
              aria-label={activeScopeMeta.placeholderFull}
              className="flex-1 min-w-0 bg-transparent py-3.5 ps-2 pe-3 sm:pe-2 text-sm sm:text-[15px] text-ink placeholder:text-ink-muted focus:outline-none"
            />

            {hasQuery ? (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setQuery('');
                    inputRef.current?.focus();
                  }}
                  aria-label="پاک کردن عبارت جست‌وجو"
                  className="min-w-[44px] min-h-[44px] sm:min-w-[40px] sm:min-h-[40px] inline-flex items-center justify-center rounded-lg text-ink-muted hover:text-ink hover:bg-subtle transition-colors cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
                </button>
                <button
                  type="submit"
                  className="m-1.5 min-h-[44px] sm:min-h-[40px] px-4 py-1.5 rounded-lg bg-accent hover:bg-accent-hover text-accent-fg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors duration-150 cursor-pointer"
                >
                  جست‌وجو
                </button>
              </>
            ) : (
              <kbd
                title="برای فوکوس سریع کلید / را بزنید"
                className="hidden sm:inline-flex items-center justify-center w-7 h-7 me-3 rounded-md border border-border/80 bg-subtle/50 dark:bg-canvas/65 text-xs font-mono text-ink-muted select-none shrink-0"
              >
                /
              </kbd>
            )}
          </div>
        </form>

        {/* Contextual Queries (Samples or Recent) + Quiet Random Play Link */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-2.5 text-xs">
          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            {recentSearches.length > 0 ? (
              <>
                <span className="text-ink-muted">جست‌وجوهای اخیر:</span>
                {recentSearches.map((item) => (
                  <Link
                    key={`${item.scope}:${item.term}`}
                    to={buildScopedSearchPath(item.scope, item.term)}
                    className="inline-flex items-center min-h-[44px] sm:min-h-[34px] px-3 sm:px-2.5 py-1.5 sm:py-1 rounded-md border border-border/80 bg-surface dark:bg-elevated text-ink-muted hover:border-border-strong hover:text-ink transition-colors duration-150 whitespace-nowrap"
                  >
                    <bdi>
                      {SCOPE_PREFIX_LABELS[item.scope]}
                      {item.term}
                    </bdi>
                  </Link>
                ))}
                <button
                  type="button"
                  onClick={handleClearRecent}
                  className="inline-flex items-center min-h-[44px] sm:min-h-[34px] px-2 sm:px-1.5 py-1 text-ink-muted hover:text-danger transition-colors cursor-pointer whitespace-nowrap"
                >
                  پاک کردن
                </button>
              </>
            ) : (
              <>
                <span className="text-ink-muted">نمونه جست‌وجو:</span>
                {SAMPLE_QUERIES.map((chip) => (
                  <Link
                    key={chip.label}
                    to={chip.to}
                    className="inline-flex items-center min-h-[44px] sm:min-h-[34px] px-3 sm:px-2.5 py-1.5 sm:py-1 rounded-md border border-border/80 bg-surface dark:bg-elevated text-ink-muted hover:border-border-strong hover:text-ink transition-colors duration-150 whitespace-nowrap"
                  >
                    {chip.label}
                  </Link>
                ))}
              </>
            )}
          </div>

          <button
            type="button"
            onClick={handleOpenRandomPlay}
            disabled={loadingRandom}
            className="inline-flex items-center gap-1.5 min-h-[44px] sm:min-h-[34px] text-ink-muted hover:text-accent underline underline-offset-4 decoration-border-strong hover:decoration-accent transition-colors whitespace-nowrap cursor-pointer disabled:opacity-60"
          >
            {loadingRandom && (
              <Loader2 className="w-3.5 h-3.5 animate-spin" strokeWidth={1.75} aria-hidden="true" />
            )}
            <span>{loadingRandom ? 'در حال انتخاب…' : 'یک نمایشنامهٔ تصادفی'}</span>
          </button>
        </div>

        {/* Dismissible First-Visit Welcome Strip to the Interactive Audio Guide */}
        {!guideWelcomeDismissed && recentSearches.length === 0 && (
          <aside
            aria-label="معرفی راهنمای استفاده از پایگاه"
            className="mt-7 rounded-xl border border-accent/30 dark:border-accent/40 bg-accent-soft/45 dark:bg-accent-soft/75 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
          >
            <div className="flex items-start sm:items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-lg bg-surface dark:bg-elevated border border-accent/25 dark:border-accent/35 text-accent flex items-center justify-center shrink-0">
                <Headphones className="w-4 h-4" strokeWidth={1.8} aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <div className="text-xs font-bold text-ink">
                  تازه وارد پایگاه شده‌اید؟
                </div>
                <p className="text-xs text-ink-muted leading-5 mt-0.5">
                  در ۳ دقیقه با راهنمای تعاملی و روایت صوتی فارسی، امکانات جست‌وجو، مقایسه و
                  کتابخانه را ببینید.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0 self-end sm:self-center">
              <Link
                to="/guide"
                onClick={() => {
                  markGuideWelcomeSeen();
                  setGuideWelcomeDismissed(true);
                }}
                className="inline-flex items-center gap-1.5 min-h-[44px] sm:min-h-[40px] px-3.5 py-1.5 rounded-lg bg-accent hover:bg-accent-hover text-accent-fg text-xs font-semibold transition-colors whitespace-nowrap"
              >
                <span>شروع راهنما</span>
                <ArrowLeft className="w-3.5 h-3.5" strokeWidth={1.9} aria-hidden="true" />
              </Link>
              <button
                type="button"
                onClick={() => {
                  markGuideWelcomeSeen();
                  setGuideWelcomeDismissed(true);
                }}
                aria-label="بستن پیام راهنما"
                className="min-w-[44px] min-h-[44px] sm:min-w-[40px] sm:min-h-[40px] inline-flex items-center justify-center rounded-lg text-ink-muted hover:text-ink hover:bg-surface/80 dark:hover:bg-elevated/80 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" strokeWidth={1.8} aria-hidden="true" />
              </button>
            </div>
          </aside>
        )}

        {/* Quiet Metadata Footer Below Hairline Divider */}
        <footer className="mt-12 sm:mt-16 pt-7 border-t border-border/70 text-center space-y-2.5">
          {formattedLatestDate && (
            <p className="text-xs text-ink-muted leading-relaxed tabular-nums flex flex-col sm:flex-row items-center justify-center gap-y-1 sm:gap-x-1.5">
              <span className="whitespace-nowrap">
                <span>آخرین به‌روزرسانی: </span>
                <time dateTime={latestUpdate?.latestCreatedAt || undefined} className="text-ink font-medium">
                  {formattedLatestDate}
                </time>
              </span>
              {recentCount30d > 0 && (
                <>
                  <span aria-hidden="true" className="hidden sm:inline text-border-strong">·</span>
                  <span className="whitespace-nowrap text-ink-muted">
                    افزودن {formatPersianNumber(recentCount30d)} نمایشنامه در ۳۰ روز گذشته
                  </span>
                </>
              )}
            </p>
          )}

          <div className="min-h-[20px] flex items-center justify-center">
            {statsLoading ? (
              <div
                aria-hidden="true"
                className="h-3.5 w-52 rounded bg-subtle animate-pulse"
              />
            ) : totals ? (
              <p className="text-xs text-ink-muted tabular-nums flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1">
                <span className="whitespace-nowrap">{formatPersianNumber(totals.editions)} نمایشنامه</span>
                <span aria-hidden="true" className="text-border-strong">·</span>
                <span className="whitespace-nowrap">{formatPersianNumber(creatorsCount)} پدیدآورنده</span>
                <span aria-hidden="true" className="text-border-strong">·</span>
                <span className="whitespace-nowrap">{formatPersianNumber(totals.publishers)} ناشر</span>
              </p>
            ) : null}
          </div>

          <div className="pt-1 flex flex-wrap items-center justify-center gap-x-2.5 sm:gap-x-3 gap-y-0.5 text-xs text-ink-muted">
            <Link
              to="/guide"
              className="inline-flex items-center min-h-[44px] sm:min-h-[32px] py-1 px-1.5 hover:text-accent transition-colors whitespace-nowrap"
            >
              راهنمای استفاده
            </Link>
            <span aria-hidden="true" className="hidden sm:inline text-border-strong">·</span>
            <button
              type="button"
              onClick={() => setInviteOpen(true)}
              className="inline-flex items-center min-h-[44px] sm:min-h-[32px] py-1 px-1.5 hover:text-accent transition-colors whitespace-nowrap cursor-pointer"
            >
              دعوت دوستان
            </button>
            {onOpenFeedback && (
              <>
                <span aria-hidden="true" className="hidden sm:inline text-border-strong">·</span>
                <button
                  type="button"
                  onClick={onOpenFeedback}
                  className="inline-flex items-center min-h-[44px] sm:min-h-[32px] py-1 px-1.5 hover:text-accent transition-colors whitespace-nowrap cursor-pointer"
                >
                  پیشنهاد و بازخورد
                </button>
              </>
            )}
            <span aria-hidden="true" className="hidden sm:inline text-border-strong">·</span>
            <Link
              to="/stats"
              className="inline-flex items-center min-h-[44px] sm:min-h-[32px] py-1 px-1.5 hover:text-accent transition-colors whitespace-nowrap"
            >
              آمار و گاه‌شمار
            </Link>
            <span aria-hidden="true" className="hidden sm:inline text-border-strong">·</span>
            <Link
              to="/about"
              className="inline-flex items-center min-h-[44px] sm:min-h-[32px] py-1 px-1.5 hover:text-accent transition-colors whitespace-nowrap"
            >
              دربارهٔ پایگاه و راهنمای مشارکت
            </Link>
          </div>
        </footer>
      </div>

      {inviteOpen && (
        <Suspense fallback={null}>
          <InviteModal defaultTarget="home" onClose={() => setInviteOpen(false)} />
        </Suspense>
      )}
    </main>
  );
}
