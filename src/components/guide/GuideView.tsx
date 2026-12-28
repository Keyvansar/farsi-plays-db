import React, { Suspense, lazy, useCallback, useEffect, useReducer, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Captions,
  ChevronLeft,
  ChevronRight,
  Headphones,
  MousePointerClick,
  Pause,
  Play,
  RotateCcw,
  Share2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { usePageMeta } from '../../hooks/usePageMeta';
import { useGuideCatalogData } from '../../hooks/useGuideCatalogData';
import { useGuideNarration } from '../../hooks/useGuideNarration';
import { markGuideWelcomeSeen } from '../../hooks/useHomeCatalogMeta';
import { formatPersianNumber } from '../../utils/bilingual';
import {
  GUIDE_PLAYBACK_SPEEDS,
  formatGuideSpeedLabel,
  formatPersianTime,
  getNextGuideStepId,
  getStepNarration,
} from '../../utils/guideNarration';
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

const InviteModal = lazy(() => import('../ui/InviteModal'));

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
  const [inviteOpen, setInviteOpen] = useState(false);
  const chapterTabRefs = useRef<Array<HTMLButtonElement | null>>([]);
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
  const activeNarration = getStepNarration(activeStep.id);
  const nextStepId = getNextGuideStepId(state.chapterIndex, state.stepIndex);
  const globalPos = getGlobalStepPosition(state.chapterIndex, state.stepIndex);

  usePageMeta({
    title: 'راهنمای استفاده از پایگاه',
    description:
      'راهنمای تعاملی و صوتی گام‌به‌گام برای جست‌وجوی نمایشنامه‌ها، مقایسهٔ نسخه‌ها، کتابخانهٔ شخصی، امانت کتاب و مشارکت در سه فاز بانک اطلاعات نمایشنامه‌های فارسی.',
  });

  useEffect(() => {
    markGuideWelcomeSeen();
  }, []);

  const handleAudioStepComplete = useCallback(() => {
    dispatch({ type: 'NEXT_STEP', autoAdvance: true });
  }, []);

  const handleRequestGuidePlay = useCallback(() => {
    dispatch({ type: 'PLAY' });
  }, []);

  const narration = useGuideNarration({
    activeStepId: activeStep.id,
    nextStepId,
    isGuidePlaying: state.isPlaying,
    isGuideCompleted: state.isCompleted,
    catalogReady: Boolean(catalogData),
    prefersReducedMotion,
    resetCounter: state.resetCounter,
    onAudioStepComplete: handleAudioStepComplete,
    onRequestGuidePlay: handleRequestGuidePlay,
  });

  const handleReplayCurrentStep = useCallback(() => {
    dispatch({ type: 'SELECT_STEP', stepIndex: state.stepIndex, pause: false });
    if (!prefersReducedMotion && !state.isPlaying) {
      dispatch({ type: 'PLAY' });
    }
    narration.replayCurrentStep();
  }, [state.stepIndex, state.isPlaying, prefersReducedMotion, narration]);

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

  // Timer auto-advance runs ONLY when audio narration is not the active master clock.
  // When audio is active, the <audio> element's `ended` event advances the guide so speech is never cut off.
  const isTimerRunning =
    Boolean(catalogData) &&
    state.isPlaying &&
    !stageHovered &&
    !prefersReducedMotion &&
    !narration.isAudioMaster;

  useEffect(() => {
    if (!isTimerRunning) return;
    const timer = window.setTimeout(() => {
      dispatch({ type: 'NEXT_STEP', autoAdvance: true });
    }, activeStep.durationMs);
    return () => window.clearTimeout(timer);
  }, [
    isTimerRunning,
    state.chapterIndex,
    state.stepIndex,
    state.resetCounter,
    activeStep.durationMs,
  ]);

  // RTL-aware global keyboard navigation (only when focus is outside interactive controls):
  // ArrowLeft = next step, ArrowRight = prev step, Space = Play/Pause, 1-5 = chapters, M = audio toggle, R = replay step
  useEffect(() => {
    if (inviteOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target) {
        if (
          target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable ||
          target.closest('button, a[href], [role="tab"], [role="button"], dialog[open]')
        ) {
          return;
        }
      }

      if (event.metaKey || event.ctrlKey || event.altKey) return;

      const lowerKey = event.key.toLowerCase();

      if (event.key === 'ArrowLeft') {
        event.preventDefault();
        dispatch({ type: 'NEXT_STEP' });
      } else if (event.key === 'ArrowRight') {
        event.preventDefault();
        dispatch({ type: 'PREV_STEP' });
      } else if (event.key === ' ') {
        event.preventDefault();
        if (!prefersReducedMotion) {
          dispatch({ type: 'TOGGLE_PLAY' });
        }
      } else if (lowerKey === 'm' || event.key === 'ئ') {
        event.preventDefault();
        narration.toggleAudio();
      } else if (lowerKey === 'r' || event.key === 'ق') {
        event.preventDefault();
        handleReplayCurrentStep();
      } else if (event.key >= '1' && event.key <= '5') {
        const idx = Number(event.key) - 1;
        dispatch({ type: 'SELECT_CHAPTER', chapterIndex: idx });
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [inviteOpen, prefersReducedMotion, narration, handleReplayCurrentStep]);

  const handleChapterTabKeyDown = useCallback(
    (event: React.KeyboardEvent<HTMLButtonElement>, currentIndex: number) => {
      const total = GUIDE_CHAPTERS.length;
      let nextIndex: number | null = null;

      // In RTL, ArrowLeft advances to the next chapter tab and ArrowRight moves to the previous chapter tab
      if (event.key === 'ArrowLeft') {
        nextIndex = (currentIndex + 1) % total;
      } else if (event.key === 'ArrowRight') {
        nextIndex = (currentIndex - 1 + total) % total;
      } else if (event.key === 'Home') {
        nextIndex = 0;
      } else if (event.key === 'End') {
        nextIndex = total - 1;
      }

      if (nextIndex === null) return;
      event.preventDefault();
      event.stopPropagation();
      dispatch({ type: 'SELECT_CHAPTER', chapterIndex: nextIndex });
      chapterTabRefs.current[nextIndex]?.focus();
    },
    [],
  );

  const handleUserStageInteract = useCallback(() => {
    dispatch({ type: 'PAUSE', byUserInteraction: true });
  }, []);

  const isAtVeryStart = state.chapterIndex === 0 && state.stepIndex === 0;
  const isAtVeryEnd =
    state.chapterIndex === GUIDE_CHAPTERS.length - 1 &&
    state.stepIndex === activeChapter.steps.length - 1;

  const isSpeaking = narration.isAudioMaster && narration.audioStatus === 'playing';
  const showUnavailableNotice =
    narration.audioEnabled && narration.manifestLoaded && !narration.hasStepAudio;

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
            className="inline-flex items-center justify-center min-h-[44px] sm:min-h-[38px] px-4 py-1.5 rounded-lg bg-accent hover:bg-accent-hover text-accent-fg text-xs font-semibold transition-colors cursor-pointer"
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
            className="inline-flex items-center gap-1.5 min-h-[44px] sm:min-h-[36px] text-xs font-medium text-ink-muted hover:text-accent transition-colors"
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
              در پنج فصل کوتاه، قابل آزمایش و همراه با روایت صوتی فارسی ببینید چطور نمایشنامه‌ها را
              جست‌وجو کنید، نسخه‌ها را بسنجید، کتابخانهٔ شخصی بسازید و در تکمیل آرشیو مشارکت کنید.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={narration.toggleAudio}
              aria-pressed={narration.audioEnabled}
              className={`inline-flex items-center gap-2 min-h-[44px] sm:min-h-[40px] px-3.5 py-2 rounded-xl border text-xs font-semibold transition-colors cursor-pointer ${
                narration.audioEnabled
                  ? 'border-accent bg-accent-soft text-accent hover:border-accent-hover'
                  : 'border-accent bg-accent hover:bg-accent-hover text-accent-fg'
              }`}
            >
              {narration.audioEnabled ? (
                isSpeaking && !prefersReducedMotion ? (
                  <span
                    className="inline-flex items-end gap-[2px] h-3.5 w-3.5 justify-center"
                    aria-hidden="true"
                  >
                    <span className="guide-voice-bar w-[2px] h-full rounded-full bg-current" />
                    <span className="guide-voice-bar w-[2px] h-full rounded-full bg-current" />
                    <span className="guide-voice-bar w-[2px] h-full rounded-full bg-current" />
                  </span>
                ) : (
                  <VolumeX className="w-3.5 h-3.5" strokeWidth={2} aria-hidden="true" />
                )
              ) : (
                <Volume2 className="w-3.5 h-3.5" strokeWidth={2} aria-hidden="true" />
              )}
              <span>{narration.audioEnabled ? 'قطع صدای راهنما' : 'پخش با صدا'}</span>
            </button>

            <button
              type="button"
              onClick={() => dispatch({ type: 'TOGGLE_PLAY' })}
              disabled={prefersReducedMotion}
              title={
                prefersReducedMotion
                  ? 'حالت کاهش حرکت سیستم فعال است؛ می‌توانید گام‌ها را دستی ورق بزنید.'
                  : undefined
              }
              className="inline-flex items-center gap-1.5 min-h-[44px] sm:min-h-[40px] px-3.5 py-2 rounded-xl border border-border-strong bg-surface dark:bg-elevated hover:border-accent hover:text-accent text-xs font-semibold text-ink transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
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

            <button
              type="button"
              onClick={() => setInviteOpen(true)}
              className="inline-flex items-center gap-1.5 min-h-[44px] sm:min-h-[40px] px-3.5 py-2 rounded-xl border border-border bg-surface dark:bg-elevated hover:border-accent hover:text-accent text-xs font-semibold text-ink-muted transition-colors cursor-pointer"
            >
              <Share2 className="w-3.5 h-3.5" strokeWidth={1.85} aria-hidden="true" />
              <span>دعوت دوستان</span>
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
                ref={(el) => {
                  chapterTabRefs.current[idx] = el;
                }}
                type="button"
                role="tab"
                aria-selected={isSelected}
                aria-controls={`guide-panel-${chapter.id}`}
                id={`guide-tab-${chapter.id}`}
                tabIndex={isSelected ? 0 : -1}
                onClick={() => dispatch({ type: 'SELECT_CHAPTER', chapterIndex: idx })}
                onKeyDown={(event) => handleChapterTabKeyDown(event, idx)}
                className={`snap-start shrink-0 flex-1 min-w-[148px] sm:min-w-[164px] min-h-[56px] px-3.5 py-2.5 rounded-xl border text-right transition-colors duration-150 cursor-pointer ${
                  isSelected
                    ? 'border-accent bg-surface dark:bg-elevated text-ink shadow-[var(--shadow-card)]'
                    : 'border-border bg-subtle/50 dark:bg-surface/80 text-ink-muted hover:border-border-strong hover:bg-surface dark:hover:bg-elevated/70 hover:text-ink'
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-xs tabular-nums">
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

        {/* Razor-Thin Continuous Overall Progress Bar (GPU-composited scaleX) */}
        <div className="h-1 w-full rounded-full bg-subtle dark:bg-surface overflow-hidden" aria-hidden="true">
          <div
            className="h-full w-full bg-accent origin-right will-change-transform transition-transform duration-300 ease-out"
            style={{ transform: `scaleX(${globalPos.percent / 100})` }}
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
          {/* Active Step Auto-Advance Thin Bar (GPU-composited scaleX: 60fps audio-driven or CSS timer) */}
          <div className="h-[3px] w-full bg-subtle/80 dark:bg-canvas/90 overflow-hidden" aria-hidden="true">
            {narration.isAudioMaster ? (
              <div
                className="h-full w-full bg-accent origin-right will-change-transform"
                style={{ transform: `scaleX(${narration.progressPercent / 100})` }}
              />
            ) : isTimerRunning ? (
              <div
                key={`prog-${state.chapterIndex}-${state.stepIndex}-${state.resetCounter}`}
                className="guide-step-progress h-full w-full bg-accent"
                style={{ animationDuration: `${activeStep.durationMs}ms` }}
              />
            ) : (
              <div
                className="h-full w-full bg-accent/55 origin-right transition-transform duration-200"
                style={{ transform: `scaleX(${state.isCompleted ? 1 : 0})` }}
              />
            )}
          </div>

          {/* Stage Top Chrome */}
          <div className="px-4 sm:px-5 py-3 border-b border-border bg-elevated/75 dark:bg-elevated/90 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 min-w-0">
              <span className="font-bold text-accent tabular-nums">{activeChapter.indexLabel}</span>
              <span aria-hidden="true" className="text-border-strong">·</span>
              <span className="font-bold text-ink truncate">{activeChapter.title}</span>
            </div>

            <div className="flex flex-wrap items-center gap-2 text-ink-muted shrink-0">
              <span className="hidden sm:inline-flex items-center gap-1 text-xs me-1">
                <MousePointerClick className="w-3.5 h-3.5 text-accent" strokeWidth={1.75} aria-hidden="true" />
                <span>قابل کلیک و آزمایش</span>
              </span>

              {/* Speed Selector (0.9x / 1x / 1.25x) */}
              <div
                role="group"
                aria-label="سرعت پخش روایت صوتی"
                className="inline-flex items-center rounded-lg border border-border bg-subtle/65 dark:bg-canvas/75 p-0.5"
              >
                {GUIDE_PLAYBACK_SPEEDS.map((spd) => {
                  const active = narration.speed === spd;
                  return (
                    <button
                      key={spd}
                      type="button"
                      aria-pressed={active}
                      onClick={() => narration.setSpeed(spd)}
                      className={`min-h-[36px] sm:min-h-[28px] px-2.5 sm:px-2 py-0.5 rounded-md text-xs font-semibold tabular-nums transition-colors cursor-pointer ${
                        active
                          ? 'bg-accent text-accent-fg'
                          : 'text-ink-muted hover:text-ink'
                      }`}
                    >
                      {formatGuideSpeedLabel(spd)}
                    </button>
                  );
                })}
              </div>

              {/* Captions Toggle */}
              <button
                type="button"
                onClick={narration.toggleCaptions}
                aria-pressed={narration.showCaptions}
                className={`inline-flex items-center gap-1 min-h-[40px] sm:min-h-[32px] px-2.5 sm:px-2 py-1 rounded-md border text-xs font-medium transition-colors cursor-pointer ${
                  narration.showCaptions
                    ? 'border-accent/50 bg-accent-soft/75 dark:bg-accent-soft text-accent'
                    : 'border-border bg-surface dark:bg-canvas/60 text-ink-muted hover:text-ink'
                }`}
              >
                <Captions className="w-3.5 h-3.5" strokeWidth={1.8} aria-hidden="true" />
                <span>زیرنویس</span>
              </button>

              {/* Replay Current Step */}
              <button
                type="button"
                onClick={handleReplayCurrentStep}
                className="inline-flex items-center gap-1 min-h-[40px] sm:min-h-[32px] px-2.5 sm:px-2 py-1 rounded-md hover:bg-subtle dark:hover:bg-canvas/60 hover:text-ink transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" strokeWidth={1.8} aria-hidden="true" />
                <span>تکرار گام</span>
              </button>
            </div>
          </div>

          {/* Interactive Stage Canvas */}
          <div className="guide-stage-tray p-4 sm:p-6 min-h-[370px] sm:min-h-[410px] flex flex-col justify-between gap-4">
            <div className="my-auto">{renderActiveStage()}</div>
          </div>

          {/* Synced Persian Narration Caption Strip (stable outer container; only text crossfades) */}
          {narration.showCaptions && activeNarration && (
            <div className="border-t border-border/80 bg-elevated/85 dark:bg-elevated/95 px-4 sm:px-5 py-3 space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-ink-muted">
                <div className="inline-flex items-center gap-1.5 font-semibold">
                  <Headphones
                    className={`w-3.5 h-3.5 ${narration.audioEnabled ? 'text-accent' : 'text-ink-muted'}`}
                    strokeWidth={1.8}
                    aria-hidden="true"
                  />
                  <span className={narration.audioEnabled ? 'text-accent' : 'text-ink-muted'}>
                    {isSpeaking
                      ? 'در حال پخش روایت فارسی'
                      : narration.audioEnabled && narration.hasStepAudio
                        ? 'روایت فارسی (متوقف)'
                        : 'متن روایت این گام'}
                  </span>
                </div>

                {narration.isAudioMaster && narration.duration > 0 ? (
                  <span className="tabular-nums font-medium text-ink-muted" dir="ltr">
                    {formatPersianTime(narration.currentTime)} / {formatPersianTime(narration.duration)}
                  </span>
                ) : showUnavailableNotice ? (
                  <span className="text-warning font-medium">
                    فایل صوتی این گام هنوز بارگذاری نشده · پخش با زمان‌بندی و زیرنویس ادامه دارد
                  </span>
                ) : (
                  <span className="tabular-nums text-ink-muted">
                    حدود {formatPersianNumber(activeNarration.estimatedSeconds)} ثانیه
                  </span>
                )}
              </div>

              <p
                key={`caption-text-${activeStep.id}`}
                className="guide-item-enter text-xs sm:text-[13px] text-ink leading-7"
              >
                {activeNarration.caption}
              </p>
            </div>
          )}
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
                      className={`w-full text-right p-3 rounded-xl border transition-colors duration-150 cursor-pointer flex items-start gap-2.5 ${
                        isCurrent
                          ? 'border-accent bg-accent-soft/55 dark:bg-accent-soft/75'
                          : 'border-border/80 bg-subtle/40 dark:bg-canvas/55 hover:border-border-strong dark:hover:bg-subtle/45'
                      }`}
                    >
                      <span
                        aria-hidden="true"
                        className={`w-6 h-6 rounded-full text-xs font-bold flex items-center justify-center shrink-0 tabular-nums mt-0.5 transition-colors duration-150 ${
                          isCurrent
                            ? 'bg-accent text-accent-fg'
                            : 'bg-subtle dark:bg-elevated text-ink-muted'
                        }`}
                      >
                        {step.numberLabel}
                      </span>
                      <span className="block min-w-0 flex-1">
                        <span
                          className={`block text-xs sm:text-sm leading-snug transition-colors duration-150 ${
                            isCurrent ? 'font-bold text-ink' : 'font-semibold text-ink-muted'
                          }`}
                        >
                          {step.title}
                        </span>
                        <span className="block collapsible-panel" data-open={isCurrent ? 'true' : 'false'}>
                          <span className="block collapsible-panel-inner">
                            <span className="block collapsible-panel-body pt-1 text-xs text-ink-muted leading-6">
                              {step.description}
                            </span>
                          </span>
                        </span>
                      </span>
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
                className="inline-flex items-center gap-1 min-h-[44px] sm:min-h-[40px] px-3.5 sm:px-3 py-2 rounded-xl border border-border bg-surface dark:bg-elevated hover:border-border-strong text-xs font-semibold text-ink transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
              >
                <ChevronRight className="w-4 h-4" strokeWidth={1.9} aria-hidden="true" />
                <span>گام قبلی</span>
              </button>

              <button
                type="button"
                onClick={() => dispatch({ type: 'NEXT_STEP' })}
                className="inline-flex items-center gap-1 min-h-[44px] sm:min-h-[40px] px-4 sm:px-3.5 py-2 rounded-xl bg-accent hover:bg-accent-hover text-accent-fg text-xs font-semibold transition-colors cursor-pointer"
              >
                <span>{isAtVeryEnd ? 'پایان راهنما' : 'گام بعدی'}</span>
                <ChevronLeft className="w-4 h-4" strokeWidth={1.9} aria-hidden="true" />
              </button>
            </div>

            {state.isCompleted && (
              <div className="guide-item-enter p-3 rounded-xl border border-success/40 dark:border-success/55 bg-success-soft/70 flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-success">
                  همهٔ پنج فصل راهنما مرور شد.
                </span>
                <div className="flex items-center gap-3 shrink-0">
                  <button
                    type="button"
                    onClick={() => setInviteOpen(true)}
                    className="inline-flex items-center min-h-[44px] sm:min-h-[32px] text-accent font-semibold underline underline-offset-4 hover:text-accent-hover cursor-pointer"
                  >
                    معرفی به دوستان
                  </button>
                  <button
                    type="button"
                    onClick={() => dispatch({ type: 'REPLAY_ALL' })}
                    className="inline-flex items-center min-h-[44px] sm:min-h-[32px] text-ink font-semibold underline underline-offset-4 hover:text-accent cursor-pointer"
                  >
                    مرور دوباره
                  </button>
                </div>
              </div>
            )}

            {/* Direct Live Route CTA */}
            <div className="pt-2 border-t border-border/80 flex flex-wrap items-center gap-2">
              <Link
                to={activeChapter.ctaTo}
                className="flex-1 inline-flex items-center justify-center gap-2 min-h-[44px] sm:min-h-[42px] px-4 py-2 rounded-xl border border-border-strong bg-surface dark:bg-elevated hover:border-accent hover:text-accent text-xs sm:text-sm font-semibold text-ink transition-colors whitespace-nowrap"
              >
                <span>{activeChapter.ctaLabel}</span>
                <ArrowLeft className="w-4 h-4 shrink-0" strokeWidth={1.8} aria-hidden="true" />
              </Link>

              {activeChapter.secondaryCtaTo && activeChapter.secondaryCtaLabel && (
                <Link
                  to={activeChapter.secondaryCtaTo}
                  className="inline-flex items-center justify-center min-h-[44px] sm:min-h-[42px] px-3.5 py-2 rounded-xl border border-border bg-subtle/60 dark:bg-canvas/60 hover:border-border-strong text-xs font-medium text-ink-muted hover:text-ink transition-colors whitespace-nowrap"
                >
                  {activeChapter.secondaryCtaLabel}
                </Link>
              )}
            </div>
          </div>

          {/* Quiet Keyboard Shortcut Note (Desktop Only) */}
          <p className="hidden lg:block px-1 text-xs text-ink-muted leading-6">
            میان‌بر صفحه‌کلید: جهت‌نما برای گام قبلی و بعدی · فاصله برای پخش و توقف · کلید M برای
            صدا · کلید R برای تکرار گام · کلیدهای ۱ تا ۵ برای انتخاب فصل.
          </p>
        </aside>
      </section>

      {inviteOpen && (
        <Suspense fallback={null}>
          <InviteModal defaultTarget="guide" onClose={() => setInviteOpen(false)} />
        </Suspense>
      )}
    </main>
  );
}
