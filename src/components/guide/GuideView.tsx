import React, { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  MousePointerClick,
  Pause,
  Play,
  RotateCcw,
} from 'lucide-react';
import { usePageMeta } from '../../hooks/usePageMeta';
import { useGuideCatalogData } from '../../hooks/useGuideCatalogData';
import { formatPersianNumber } from '../../utils/bilingual';
import {
  GUIDE_CHAPTERS,
  createInitialGuideState,
  getChapterIdByIndex,
  getGlobalStepPosition,
  guidePlaybackReducer,
  resolveChapterIndexFromQuery,
} from '../../utils/guidePlayback';
import SearchGuideStage from './stages/SearchGuideStage';
import DetailsGuideStage from './stages/DetailsGuideStage';
import ExploreGuideStage from './stages/ExploreGuideStage';
import LibraryGuideStage from './stages/LibraryGuideStage';
import ContributeGuideStage from './stages/ContributeGuideStage';

function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState<boolean>(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return false;
    }
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  });

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = (event: MediaQueryListEvent) => setReduced(event.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  return reduced;
}

export default function GuideView() {
  const [searchParams, setSearchParams] = useSearchParams();
  const prefersReducedMotion = usePrefersReducedMotion();
  const [stageHovered, setStageHovered] = useState(false);
  const { data: catalogData, isLoading: catalogLoading, isError: catalogError, refetch } =
    useGuideCatalogData();

  const initialChapterIndex = resolveChapterIndexFromQuery(searchParams.get('chapter'));

  const [state, dispatch] = useReducer(
    guidePlaybackReducer,
    { initialChapterIndex, prefersReducedMotion },
    createInitialGuideState
  );

  const activeChapter = GUIDE_CHAPTERS[state.chapterIndex];
  const activeStep = activeChapter.steps[state.stepIndex];
  const globalPos = getGlobalStepPosition(state.chapterIndex, state.stepIndex);

  usePageMeta({
    title: 'راهنمای استفاده از پایگاه',
    description:
      'راهنمای تعاملی و گام‌به‌گام برای جستجوی نمایشنامه‌ها، مقایسهٔ نسخه‌ها، کتابخانهٔ شخصی، امانت کتاب و مشارکت در سه فاز بانک اطلاعات نمایشنامه‌های فارسی.',
  });

  // Pause automatically if system reduced-motion turns on
  useEffect(() => {
    if (prefersReducedMotion && state.isPlaying) {
      dispatch({ type: 'PAUSE' });
    }
  }, [prefersReducedMotion, state.isPlaying]);

  // Keep ?chapter= query param in sync when chapter changes
  const prevChapterIdRef = useRef(activeChapter.id);
  useEffect(() => {
    const currentId = getChapterIdByIndex(state.chapterIndex);
    if (prevChapterIdRef.current !== currentId) {
      prevChapterIdRef.current = currentId;
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          next.set('chapter', currentId);
          return next;
        },
        { replace: true }
      );
    }
  }, [state.chapterIndex, setSearchParams]);

  // Auto-advance timer (pauses cleanly while loading, hovered, paused, completed, or reduced-motion)
  const isActivelyRunning =
    Boolean(catalogData) && state.isPlaying && !stageHovered && !prefersReducedMotion;

  useEffect(() => {
    if (!isActivelyRunning) return;
    const timer = window.setTimeout(() => {
      dispatch({ type: 'NEXT_STEP', autoAdvance: true });
    }, activeStep.durationMs);
    return () => window.clearTimeout(timer);
  }, [
    isActivelyRunning,
    state.chapterIndex,
    state.stepIndex,
    state.resetCounter,
    activeStep.durationMs,
  ]);

  // RTL-aware keyboard navigation (ArrowLeft = next in RTL, ArrowRight = prev in RTL, Space = Play/Pause, 1-5 = chapters)
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }

      if (event.metaKey || event.ctrlKey || event.altKey) return;

      if (event.key === 'ArrowLeft') {
        event.preventDefault();
        dispatch({ type: 'NEXT_STEP' });
      } else if (event.key === 'ArrowRight') {
        event.preventDefault();
        dispatch({ type: 'PREV_STEP' });
      } else if (event.key === ' ' && target?.tagName !== 'BUTTON' && target?.tagName !== 'A') {
        event.preventDefault();
        if (!prefersReducedMotion) {
          dispatch({ type: 'TOGGLE_PLAY' });
        }
      } else if (event.key >= '1' && event.key <= '5') {
        const idx = Number(event.key) - 1;
        dispatch({ type: 'SELECT_CHAPTER', chapterIndex: idx });
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [prefersReducedMotion]);

  const handleUserStageInteract = useCallback(() => {
    dispatch({ type: 'PAUSE', byUserInteraction: true });
  }, []);

  const isAtVeryStart = state.chapterIndex === 0 && state.stepIndex === 0;
  const isAtVeryEnd =
    state.chapterIndex === GUIDE_CHAPTERS.length - 1 &&
    state.stepIndex === activeChapter.steps.length - 1;

  const renderActiveStage = () => {
    if (catalogLoading) {
      return (
        <div className="space-y-3" role="status" aria-live="polite">
          <div className="h-14 rounded-xl bg-subtle/80 animate-pulse" />
          <div className="h-20 rounded-xl bg-subtle/60 animate-pulse" />
          <div className="h-20 rounded-xl bg-subtle/60 animate-pulse" />
          <p className="text-center text-xs text-ink-muted pt-1">
            در حال دریافت آثار زنده از کاتالوگ پایگاه…
          </p>
        </div>
      );
    }

    if (catalogError || !catalogData) {
      return (
        <div className="rounded-xl border border-border bg-surface p-6 text-center space-y-3">
          <p className="text-xs text-ink-muted">
            امکان دریافت اطلاعات زنده از کاتالوگ وجود نداشت.
          </p>
          <button
            type="button"
            onClick={() => void refetch()}
            className="inline-flex items-center justify-center min-h-[38px] px-4 py-1.5 rounded-lg bg-accent hover:bg-accent-hover text-accent-fg text-xs font-semibold transition-colors cursor-pointer"
          >
            تلاش دوباره
          </button>
        </div>
      );
    }

    const stageKey = `${activeChapter.id}-${state.stepIndex}-${state.resetCounter}`;
    const stageProps = {
      stepIndex: state.stepIndex,
      resetCounter: state.resetCounter,
      prefersReducedMotion,
      onUserInteract: handleUserStageInteract,
      catalogData,
    };

    switch (activeChapter.id) {
      case 'search':
        return <SearchGuideStage key={stageKey} {...stageProps} />;
      case 'details':
        return <DetailsGuideStage key={stageKey} {...stageProps} />;
      case 'explore':
        return <ExploreGuideStage key={stageKey} {...stageProps} />;
      case 'library':
        return <LibraryGuideStage key={stageKey} {...stageProps} />;
      case 'contribute':
        return <ContributeGuideStage key={stageKey} {...stageProps} />;
      default:
        return <SearchGuideStage key={stageKey} {...stageProps} />;
    }
  };

  return (
    <main dir="rtl" className="py-2 sm:py-5 space-y-6">
      {/* Editorial Opening Strip */}
      <header className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-muted hover:text-accent transition-colors"
          >
            <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
            <span>بازگشت به صفحهٔ نخست</span>
          </Link>

          <div className="text-xs text-ink-muted tabular-nums">
            فصل {activeChapter.indexLabel} از ۰۵
            <span aria-hidden="true" className="mx-2 text-border-strong">·</span>
            گام {formatPersianNumber(globalPos.current)} از {formatPersianNumber(globalPos.total)}
          </div>
        </div>

        <div className="flex flex-col md:flex-row md:items-end justify-between gap-3">
          <div className="space-y-1.5 max-w-2xl">
            <h1 className="text-2xl sm:text-3xl font-extrabold text-ink tracking-tight text-balance">
              راهنمای تعاملی استفاده از پایگاه
            </h1>
            <p className="text-sm text-ink-muted leading-7">
              در پنج فصل کوتاه و قابل آزمایش ببینید چطور نمایشنامه‌ها را جستجو کنید، نسخه‌ها را
              بسنجید، کتابخانهٔ شخصی بسازید و در تکمیل آرشیو مشارکت کنید.
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => dispatch({ type: 'TOGGLE_PLAY' })}
              disabled={prefersReducedMotion}
              title={
                prefersReducedMotion
                  ? 'حالت کاهش حرکت سیستم فعال است؛ می‌توانید گام‌ها را دستی ورق بزنید.'
                  : undefined
              }
              className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-2 rounded-xl border border-border-strong bg-surface hover:border-accent hover:text-accent text-xs font-semibold text-ink transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {state.isPlaying ? (
                <>
                  <Pause className="w-3.5 h-3.5" strokeWidth={2} aria-hidden="true" />
                  <span>توقف پخش</span>
                </>
              ) : (
                <>
                  <Play className="w-3.5 h-3.5" strokeWidth={2} aria-hidden="true" />
                  <span>{state.isCompleted ? 'پخش دوباره از ابتدا' : 'پخش خودکار'}</span>
                </>
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Exhibition Chapter Rail */}
      <section aria-label="فصل‌های راهنما" className="space-y-2.5">
        <div
          role="tablist"
          aria-label="فصل‌های راهنمای استفاده"
          className="flex items-stretch gap-2 overflow-x-auto pb-1 snap-x snap-mandatory"
        >
          {GUIDE_CHAPTERS.map((chapter, idx) => {
            const isSelected = idx === state.chapterIndex;
            const isPast = idx < state.chapterIndex;
            return (
              <button
                key={chapter.id}
                type="button"
                role="tab"
                aria-selected={isSelected}
                aria-controls={`guide-panel-${chapter.id}`}
                id={`guide-tab-${chapter.id}`}
                onClick={() => dispatch({ type: 'SELECT_CHAPTER', chapterIndex: idx })}
                className={`snap-start shrink-0 flex-1 min-w-[148px] sm:min-w-[164px] min-h-[56px] px-3.5 py-2.5 rounded-xl border text-right transition-colors cursor-pointer ${
                  isSelected
                    ? 'border-accent bg-surface text-ink shadow-[var(--shadow-card)]'
                    : 'border-border bg-elevated/60 text-ink-muted hover:border-border-strong hover:text-ink'
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-[11px] tabular-nums">
                  <span className={isSelected ? 'text-accent font-bold' : 'text-ink-muted'}>
                    {chapter.indexLabel}
                  </span>
                  <span className="text-ink-muted">
                    {isPast ? 'مرور شده' : isSelected ? `گام ${activeStep.numberLabel} از ۳` : '۳ گام'}
                  </span>
                </div>
                <div
                  className={`mt-1 text-xs sm:text-sm truncate ${
                    isSelected ? 'font-bold text-ink' : 'font-medium'
                  }`}
                >
                  {chapter.shortTitle}
                </div>
              </button>
            );
          })}
        </div>

        {/* Razor-Thin Continuous Overall Progress Bar */}
        <div className="h-1 w-full rounded-full bg-subtle overflow-hidden" aria-hidden="true">
          <div
            className="h-full bg-accent transition-[width] duration-300 ease-out"
            style={{ width: `${globalPos.percent}%` }}
          />
        </div>
      </section>

      {/* Live region for polite screen-reader updates */}
      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {`فصل ${activeChapter.indexLabel}: ${activeChapter.title} — گام ${activeStep.numberLabel}: ${activeStep.title}`}
      </div>

      {/* Two-Zone Main Showcase: RTL right = Concept & Action Deck, RTL left = Live Animated Stage */}
      <section
        id={`guide-panel-${activeChapter.id}`}
        role="tabpanel"
        aria-labelledby={`guide-tab-${activeChapter.id}`}
        className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start"
      >
        {/* Interactive Animated Demo Stage (top on mobile, RTL inline-end / left on desktop) */}
        <div
          onMouseEnter={() => setStageHovered(true)}
          onMouseLeave={() => setStageHovered(false)}
          className="order-1 lg:order-2 lg:col-span-7 xl:col-span-8 surface-card rounded-2xl overflow-hidden"
        >
          {/* Active Step Auto-Advance Thin Bar */}
          <div className="h-[3px] w-full bg-subtle/80 overflow-hidden" aria-hidden="true">
            {isActivelyRunning ? (
              <div
                key={`prog-${state.chapterIndex}-${state.stepIndex}-${state.resetCounter}`}
                className="guide-step-progress h-full w-full bg-accent"
                style={{ animationDuration: `${activeStep.durationMs}ms` }}
              />
            ) : (
              <div
                className="h-full bg-accent/55 transition-opacity duration-200"
                style={{ width: state.isCompleted ? '100%' : '0%' }}
              />
            )}
          </div>

          {/* Stage Top Chrome */}
          <div className="px-4 sm:px-5 py-3 border-b border-border bg-elevated/70 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 min-w-0">
              <span className="font-bold text-accent tabular-nums">{activeChapter.indexLabel}</span>
              <span aria-hidden="true" className="text-border-strong">·</span>
              <span className="font-bold text-ink truncate">{activeChapter.title}</span>
            </div>

            <div className="flex items-center gap-3 text-ink-muted shrink-0">
              <span className="inline-flex items-center gap-1 text-[11px]">
                <MousePointerClick className="w-3.5 h-3.5 text-accent" strokeWidth={1.75} aria-hidden="true" />
                <span>قابل کلیک و آزمایش</span>
              </span>
              <button
                type="button"
                onClick={() => dispatch({ type: 'RESET_CHAPTER' })}
                className="inline-flex items-center gap-1 min-h-[32px] px-2 py-1 rounded-md hover:bg-subtle hover:text-ink transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" strokeWidth={1.8} aria-hidden="true" />
                <span>بازنشانی</span>
              </button>
            </div>
          </div>

          {/* Interactive Stage Canvas */}
          <div className="p-4 sm:p-6 bg-canvas/55 min-h-[360px] sm:min-h-[410px] flex flex-col justify-between gap-4">
            <div className="my-auto">{renderActiveStage()}</div>

            {/* Quiet Status Bar Below Stage */}
            <div className="pt-3 border-t border-border/60 flex flex-wrap items-center justify-between gap-2 text-[11px] text-ink-muted">
              <span>مخاطب این بخش: {activeChapter.audience}</span>
              {state.hasUserInteracted && !state.isPlaying && !prefersReducedMotion ? (
                <button
                  type="button"
                  onClick={() => dispatch({ type: 'PLAY' })}
                  className="text-accent font-semibold hover:underline cursor-pointer"
                >
                  پخش خودکار متوقف شد · ادامهٔ پخش
                </button>
              ) : stageHovered && state.isPlaying && !prefersReducedMotion ? (
                <span>مکث موقت هنگام بررسی پیش‌نمایش</span>
              ) : (
                <span>آثار و آمار زنده از کاتالوگ واقعی پایگاه</span>
              )}
            </div>
          </div>
        </div>

        {/* Concept & Action Deck (RTL inline-start / right on desktop, below stage on mobile) */}
        <aside className="order-2 lg:order-1 lg:col-span-5 xl:col-span-4 space-y-4">
          <div className="surface-card rounded-2xl p-4 sm:p-5 space-y-4">
            <div className="space-y-1">
              <div className="text-xs font-semibold text-accent">
                فصل {activeChapter.indexLabel} · {activeChapter.shortTitle}
              </div>
              <h2 className="text-lg font-extrabold text-ink leading-snug">
                {activeChapter.title}
              </h2>
              <p className="text-xs text-ink-muted leading-6">{activeChapter.summary}</p>
            </div>

            {/* 3 Clickable Micro-Step Cards */}
            <ol className="space-y-2">
              {activeChapter.steps.map((step, idx) => {
                const isCurrent = idx === state.stepIndex;
                return (
                  <li key={step.id}>
                    <button
                      type="button"
                      aria-current={isCurrent ? 'step' : undefined}
                      onClick={() =>
                        dispatch({ type: 'SELECT_STEP', stepIndex: idx, pause: false })
                      }
                      className={`w-full text-right p-3 rounded-xl border transition-colors cursor-pointer ${
                        isCurrent
                          ? 'border-accent bg-accent-soft/55'
                          : 'border-border/80 bg-elevated/40 hover:border-border-strong'
                      }`}
                    >
                      <div className="flex items-start gap-2.5">
                        <span
                          className={`w-6 h-6 rounded-full text-xs font-bold flex items-center justify-center shrink-0 tabular-nums mt-0.5 ${
                            isCurrent
                              ? 'bg-accent text-accent-fg'
                              : 'bg-subtle text-ink-muted'
                          }`}
                        >
                          {step.numberLabel}
                        </span>
                        <div className="min-w-0 space-y-1">
                          <div
                            className={`text-xs sm:text-sm leading-snug ${
                              isCurrent ? 'font-bold text-ink' : 'font-semibold text-ink-muted'
                            }`}
                          >
                            {step.title}
                          </div>
                          {isCurrent && (
                            <p className="text-xs text-ink-muted leading-6">
                              {step.description}
                            </p>
                          )}
                        </div>
                      </div>
                    </button>
                  </li>
                );
              })}
            </ol>

            {/* Playback Controls */}
            <div className="pt-2 border-t border-border/80 flex items-center justify-between gap-2">
              <button
                type="button"
                disabled={isAtVeryStart}
                onClick={() => dispatch({ type: 'PREV_STEP' })}
                className="inline-flex items-center gap-1 min-h-[40px] px-3 py-2 rounded-xl border border-border bg-surface hover:border-border-strong text-xs font-semibold text-ink transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
              >
                <ChevronRight className="w-4 h-4" strokeWidth={1.9} aria-hidden="true" />
                <span>گام قبلی</span>
              </button>

              <button
                type="button"
                onClick={() => dispatch({ type: 'NEXT_STEP' })}
                className="inline-flex items-center gap-1 min-h-[40px] px-3.5 py-2 rounded-xl bg-accent hover:bg-accent-hover text-accent-fg text-xs font-semibold transition-colors cursor-pointer"
              >
                <span>{isAtVeryEnd ? 'پایان راهنما' : 'گام بعدی'}</span>
                <ChevronLeft className="w-4 h-4" strokeWidth={1.9} aria-hidden="true" />
              </button>
            </div>

            {state.isCompleted && (
              <div className="guide-item-enter p-3 rounded-xl border border-success/40 bg-success-soft/70 flex items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-success">
                  همهٔ پنج فصل راهنما مرور شد.
                </span>
                <button
                  type="button"
                  onClick={() => dispatch({ type: 'REPLAY_ALL' })}
                  className="text-ink font-semibold underline underline-offset-4 hover:text-accent cursor-pointer shrink-0"
                >
                  مرور دوباره
                </button>
              </div>
            )}

            {/* Direct Live Route CTA */}
            <div className="pt-2 border-t border-border/80 flex flex-wrap items-center gap-2">
              <Link
                to={activeChapter.ctaTo}
                className="flex-1 inline-flex items-center justify-center gap-2 min-h-[42px] px-4 py-2 rounded-xl border border-border-strong bg-surface hover:border-accent hover:text-accent text-xs sm:text-sm font-semibold text-ink transition-colors whitespace-nowrap"
              >
                <span>{activeChapter.ctaLabel}</span>
                <ArrowLeft className="w-4 h-4 shrink-0" strokeWidth={1.8} aria-hidden="true" />
              </Link>

              {activeChapter.secondaryCtaTo && activeChapter.secondaryCtaLabel && (
                <Link
                  to={activeChapter.secondaryCtaTo}
                  className="inline-flex items-center justify-center min-h-[42px] px-3.5 py-2 rounded-xl border border-border bg-subtle/60 hover:border-border-strong text-xs font-medium text-ink-muted hover:text-ink transition-colors whitespace-nowrap"
                >
                  {activeChapter.secondaryCtaLabel}
                </Link>
              )}
            </div>
          </div>

          {/* Quiet Keyboard Shortcut Note (Desktop Only) */}
          <p className="hidden lg:block px-1 text-[11px] text-ink-muted leading-6">
            میان‌بر صفحه‌کلید: کلیدهای جهت‌نما برای گام قبلی و بعدی · کلید فاصله برای پخش و توقف ·
            کلیدهای ۱ تا ۵ برای انتخاب سریع فصل.
          </p>
        </aside>
      </section>
    </main>
  );
}
