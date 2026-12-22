import { useCallback, useEffect, useRef, useState } from 'react';
import {
  GUIDE_AUDIO_ADVANCE_DELAY_MS,
  GUIDE_AUDIO_MANIFEST_URL,
  type GuideAudioManifest,
  type GuidePlaybackSpeed,
  isManifestPopulated,
  readStoredPlaybackSpeed,
  readStoredShowCaptions,
  resolveStepAudioSrc,
  writeStoredPlaybackSpeed,
  writeStoredShowCaptions,
} from '../utils/guideNarration';

export type GuideAudioStatus = 'idle' | 'loading' | 'playing' | 'paused' | 'unavailable';

export interface UseGuideNarrationOptions {
  activeStepId: string;
  nextStepId: string | null;
  isGuidePlaying: boolean;
  isGuideCompleted: boolean;
  catalogReady: boolean;
  prefersReducedMotion: boolean;
  resetCounter: number;
  onAudioStepComplete: () => void;
  onRequestGuidePlay: () => void;
}

export interface UseGuideNarrationResult {
  audioEnabled: boolean;
  audioStatus: GuideAudioStatus;
  isAudioMaster: boolean;
  hasAnyAudio: boolean;
  hasStepAudio: boolean;
  manifestLoaded: boolean;
  currentTime: number;
  duration: number;
  progressPercent: number;
  speed: GuidePlaybackSpeed;
  showCaptions: boolean;
  toggleAudio: () => void;
  setSpeed: (speed: GuidePlaybackSpeed) => void;
  toggleCaptions: () => void;
  replayCurrentStep: () => void;
}

export function useGuideNarration({
  activeStepId,
  nextStepId,
  isGuidePlaying,
  isGuideCompleted,
  catalogReady,
  prefersReducedMotion,
  resetCounter,
  onAudioStepComplete,
  onRequestGuidePlay,
}: UseGuideNarrationOptions): UseGuideNarrationResult {
  const [manifest, setManifest] = useState<GuideAudioManifest | null>(null);
  const [manifestLoaded, setManifestLoaded] = useState(false);
  const [audioEnabled, setAudioEnabled] = useState(false);
  const [audioStatus, setAudioStatus] = useState<GuideAudioStatus>('idle');
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [speed, setSpeedState] = useState<GuidePlaybackSpeed>(readStoredPlaybackSpeed);
  const [showCaptions, setShowCaptionsState] = useState<boolean>(readStoredShowCaptions);
  const [replayCounter, setReplayCounter] = useState(0);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const preloadRef = useRef<HTMLAudioElement | null>(null);
  const loadedSrcRef = useRef<string | null>(null);
  const loadedStepKeyRef = useRef<string>('');
  const advanceTimerRef = useRef<number | null>(null);

  const latestStateRef = useRef({
    audioEnabled,
    isGuidePlaying,
    prefersReducedMotion,
    onAudioStepComplete,
  });

  useEffect(() => {
    latestStateRef.current = {
      audioEnabled,
      isGuidePlaying,
      prefersReducedMotion,
      onAudioStepComplete,
    };
  }, [audioEnabled, isGuidePlaying, prefersReducedMotion, onAudioStepComplete]);

  const clearAdvanceTimer = useCallback(() => {
    if (advanceTimerRef.current !== null) {
      window.clearTimeout(advanceTimerRef.current);
      advanceTimerRef.current = null;
    }
  }, []);

  // Load static audio manifest once
  useEffect(() => {
    let cancelled = false;

    fetch(GUIDE_AUDIO_MANIFEST_URL, { cache: 'no-cache' })
      .then((res) => (res.ok ? (res.json() as Promise<GuideAudioManifest>) : null))
      .then((data) => {
        if (cancelled) return;
        if (data && typeof data === 'object' && data.steps && typeof data.steps === 'object') {
          setManifest(data);
        }
        setManifestLoaded(true);
      })
      .catch(() => {
        if (!cancelled) {
          setManifestLoaded(true);
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const activeAudioSrc = resolveStepAudioSrc(manifest, activeStepId);
  const nextAudioSrc = nextStepId ? resolveStepAudioSrc(manifest, nextStepId) : null;
  const hasAnyAudio = isManifestPopulated(manifest);
  const hasStepAudio = Boolean(activeAudioSrc) && failedSrc !== activeAudioSrc;
  const isAudioMaster =
    audioEnabled && hasStepAudio && catalogReady && !isGuideCompleted;

  // Lazily instantiate one persistent HTMLAudioElement so user-gesture autoplay stays unlocked across steps
  const ensureAudioElement = useCallback((): HTMLAudioElement | null => {
    if (typeof window === 'undefined' || typeof Audio === 'undefined') return null;
    if (audioRef.current) return audioRef.current;

    const el = new Audio();
    el.preload = 'auto';
    audioRef.current = el;

    el.addEventListener('loadstart', () => {
      setAudioStatus('loading');
    });

    el.addEventListener('loadedmetadata', () => {
      if (Number.isFinite(el.duration) && el.duration > 0) {
        setDuration(el.duration);
      }
      setCurrentTime(el.currentTime || 0);
    });

    el.addEventListener('playing', () => {
      setAudioStatus('playing');
    });

    el.addEventListener('waiting', () => {
      setAudioStatus('loading');
    });

    el.addEventListener('pause', () => {
      if (!el.ended) {
        setAudioStatus((prev) => (prev === 'unavailable' ? prev : 'paused'));
      }
    });

    el.addEventListener('timeupdate', () => {
      setCurrentTime(el.currentTime || 0);
      if (Number.isFinite(el.duration) && el.duration > 0) {
        setDuration(el.duration);
      }
    });

    el.addEventListener('ended', () => {
      if (Number.isFinite(el.duration) && el.duration > 0) {
        setCurrentTime(el.duration);
      }
      setAudioStatus('paused');

      const latest = latestStateRef.current;
      if (latest.audioEnabled && latest.isGuidePlaying && !latest.prefersReducedMotion) {
        clearAdvanceTimer();
        advanceTimerRef.current = window.setTimeout(() => {
          advanceTimerRef.current = null;
          latestStateRef.current.onAudioStepComplete();
        }, GUIDE_AUDIO_ADVANCE_DELAY_MS);
      }
    });

    el.addEventListener('error', () => {
      clearAdvanceTimer();
      setFailedSrc(loadedSrcRef.current);
      setAudioStatus('unavailable');
    });

    return el;
  }, [clearAdvanceTimer]);

  // Cleanup audio elements on unmount
  useEffect(() => {
    return () => {
      clearAdvanceTimer();
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current.removeAttribute('src');
        audioRef.current.load();
        audioRef.current = null;
      }
      if (preloadRef.current) {
        preloadRef.current.removeAttribute('src');
        preloadRef.current.load();
        preloadRef.current = null;
      }
    };
  }, [clearAdvanceTimer]);

  // Smooth 60fps progress interpolation while audio is actively playing (timeupdate only fires ~4Hz)
  useEffect(() => {
    if (audioStatus !== 'playing' || prefersReducedMotion || typeof window === 'undefined') {
      return;
    }

    let rafId = 0;
    const tick = () => {
      const el = audioRef.current;
      if (el && !el.paused && !el.ended) {
        setCurrentTime(el.currentTime || 0);
        if (Number.isFinite(el.duration) && el.duration > 0) {
          setDuration(el.duration);
        }
        rafId = window.requestAnimationFrame(tick);
      }
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [audioStatus, prefersReducedMotion]);

  // Sync playback rate immediately
  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.playbackRate = speed;
    }
  }, [speed]);

  // Preload next step clip in background for gapless transitions
  useEffect(() => {
    if (!audioEnabled || !nextAudioSrc || typeof window === 'undefined' || typeof Audio === 'undefined') {
      return;
    }
    if (!preloadRef.current) {
      preloadRef.current = new Audio();
      preloadRef.current.preload = 'auto';
    }
    if (preloadRef.current.getAttribute('src') !== nextAudioSrc) {
      preloadRef.current.src = nextAudioSrc;
      preloadRef.current.load();
    }
  }, [audioEnabled, nextAudioSrc]);

  // Master sync effect: coordinate active audio element with step & play/pause state
  useEffect(() => {
    clearAdvanceTimer();

    const el = audioRef.current;
    if (!audioEnabled || !catalogReady) {
      if (el && !el.paused) {
        el.pause();
      }
      return;
    }

    if (!activeAudioSrc || failedSrc === activeAudioSrc) {
      if (el && !el.paused) {
        el.pause();
      }
      return;
    }

    const audio = ensureAudioElement();
    if (!audio) return;

    const stepKey = `${activeStepId}:${resetCounter}:${replayCounter}`;
    const isNewStepOrReplay = loadedStepKeyRef.current !== stepKey;

    if (isNewStepOrReplay) {
      loadedStepKeyRef.current = stepKey;
      loadedSrcRef.current = activeAudioSrc;
      if (audio.getAttribute('src') !== activeAudioSrc) {
        audio.src = activeAudioSrc;
      }
      audio.currentTime = 0;
    }

    audio.playbackRate = speed;

    const shouldPlay =
      !isGuideCompleted && (isGuidePlaying || (prefersReducedMotion && isNewStepOrReplay));

    if (shouldPlay) {
      const playPromise = audio.play();
      if (playPromise && typeof playPromise.catch === 'function') {
        playPromise.catch(() => {
          setAudioStatus('paused');
        });
      }
    } else if (!audio.paused) {
      audio.pause();
    }
  }, [
    audioEnabled,
    activeStepId,
    activeAudioSrc,
    failedSrc,
    catalogReady,
    isGuidePlaying,
    isGuideCompleted,
    prefersReducedMotion,
    resetCounter,
    replayCounter,
    speed,
    ensureAudioElement,
    clearAdvanceTimer,
  ]);

  const toggleAudio = useCallback(() => {
    clearAdvanceTimer();

    if (audioEnabled) {
      setAudioEnabled(false);
      if (audioRef.current) {
        audioRef.current.pause();
      }
      setAudioStatus('idle');
      return;
    }

    // Turning narration ON inside user click gesture
    setAudioEnabled(true);
    setShowCaptionsState(true);
    writeStoredShowCaptions(true);

    if (!prefersReducedMotion && (!isGuidePlaying || isGuideCompleted)) {
      onRequestGuidePlay();
    }

    if (!activeAudioSrc) {
      setAudioStatus('unavailable');
      return;
    }

    const audio = ensureAudioElement();
    if (!audio) return;

    const stepKey = `${activeStepId}:${resetCounter}:${replayCounter}`;
    loadedStepKeyRef.current = stepKey;
    loadedSrcRef.current = activeAudioSrc;
    if (audio.getAttribute('src') !== activeAudioSrc) {
      audio.src = activeAudioSrc;
    }
    if (isGuideCompleted || audio.ended) {
      audio.currentTime = 0;
    }
    audio.playbackRate = speed;

    const playPromise = audio.play();
    if (playPromise && typeof playPromise.catch === 'function') {
      playPromise.catch(() => {
        setAudioStatus('paused');
      });
    }
  }, [
    audioEnabled,
    activeAudioSrc,
    activeStepId,
    isGuidePlaying,
    isGuideCompleted,
    prefersReducedMotion,
    resetCounter,
    replayCounter,
    speed,
    ensureAudioElement,
    clearAdvanceTimer,
    onRequestGuidePlay,
  ]);

  const setSpeed = useCallback((nextSpeed: GuidePlaybackSpeed) => {
    setSpeedState(nextSpeed);
    writeStoredPlaybackSpeed(nextSpeed);
    if (audioRef.current) {
      audioRef.current.playbackRate = nextSpeed;
    }
  }, []);

  const toggleCaptions = useCallback(() => {
    setShowCaptionsState((prev) => {
      const next = !prev;
      writeStoredShowCaptions(next);
      return next;
    });
  }, []);

  const replayCurrentStep = useCallback(() => {
    clearAdvanceTimer();
    setCurrentTime(0);
    setReplayCounter((c) => c + 1);

    if (!audioEnabled || !activeAudioSrc) return;

    const audio = ensureAudioElement();
    if (!audio) return;

    loadedSrcRef.current = activeAudioSrc;
    if (audio.getAttribute('src') !== activeAudioSrc) {
      audio.src = activeAudioSrc;
    }
    audio.currentTime = 0;
    audio.playbackRate = speed;
    const playPromise = audio.play();
    if (playPromise && typeof playPromise.catch === 'function') {
      playPromise.catch(() => {
        setAudioStatus('paused');
      });
    }
  }, [audioEnabled, activeAudioSrc, speed, ensureAudioElement, clearAdvanceTimer]);

  const effectiveDuration =
    duration > 0
      ? duration
      : (manifest?.steps?.[activeStepId]?.durationMs ?? 0) / 1000;

  const progressPercent =
    isAudioMaster && effectiveDuration > 0
      ? Math.min(100, Math.max(0, (currentTime / effectiveDuration) * 100))
      : 0;

  return {
    audioEnabled,
    audioStatus: audioEnabled && !hasStepAudio ? 'unavailable' : audioStatus,
    isAudioMaster,
    hasAnyAudio,
    hasStepAudio,
    manifestLoaded,
    currentTime: isAudioMaster ? currentTime : 0,
    duration: isAudioMaster ? effectiveDuration : 0,
    progressPercent,
    speed,
    showCaptions,
    toggleAudio,
    setSpeed,
    toggleCaptions,
    replayCurrentStep,
  };
}
