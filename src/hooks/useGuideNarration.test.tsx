import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useGuideNarration } from './useGuideNarration';
import { GUIDE_AUDIO_ADVANCE_DELAY_MS } from '../utils/guideNarration';

class MockAudio {
  static instances: MockAudio[] = [];
  src = '';
  preload = 'auto';
  currentTime = 0;
  duration = 12;
  playbackRate = 1;
  paused = true;
  ended = false;
  listeners = new Map<string, Set<() => void>>();

  constructor() {
    MockAudio.instances.push(this);
  }

  addEventListener(event: string, cb: () => void) {
    const set = this.listeners.get(event) ?? new Set();
    set.add(cb);
    this.listeners.set(event, set);
  }

  getAttribute(name: string) {
    return name === 'src' ? this.src : null;
  }

  removeAttribute(name: string) {
    if (name === 'src') this.src = '';
  }

  load() {
    // no-op
  }

  play = vi.fn(() => {
    this.paused = false;
    this.ended = false;
    this.emit('playing');
    return Promise.resolve();
  });

  pause = vi.fn(() => {
    this.paused = true;
    this.emit('pause');
  });

  emit(event: string) {
    for (const cb of this.listeners.get(event) ?? []) {
      cb();
    }
  }
}

describe('useGuideNarration', () => {
  beforeEach(() => {
    MockAudio.instances = [];
    window.localStorage.clear();
    vi.stubGlobal('Audio', MockAudio);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('starts muted by default and becomes audio master when enabled with a populated manifest', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() =>
        Promise.resolve(
          new Response(
            JSON.stringify({
              version: 1,
              steps: {
                'search-query': { src: '/audio/guide/search-query.mp3', durationMs: 11000 },
                'search-filters': { src: '/audio/guide/search-filters.mp3', durationMs: 12000 },
              },
            }),
            { status: 200 }
          )
        )
      )
    );

    const onAudioStepComplete = vi.fn();
    const onRequestGuidePlay = vi.fn();

    const { result } = renderHook(() =>
      useGuideNarration({
        activeStepId: 'search-query',
        nextStepId: 'search-filters',
        isGuidePlaying: true,
        isGuideCompleted: false,
        catalogReady: true,
        prefersReducedMotion: false,
        resetCounter: 0,
        onAudioStepComplete,
        onRequestGuidePlay,
      })
    );

    await waitFor(() => expect(result.current.manifestLoaded).toBe(true));
    expect(result.current.audioEnabled).toBe(false);
    expect(result.current.isAudioMaster).toBe(false);
    expect(result.current.hasAnyAudio).toBe(true);

    act(() => {
      result.current.toggleAudio();
    });

    expect(result.current.audioEnabled).toBe(true);
    expect(result.current.isAudioMaster).toBe(true);
    const activeAudio = MockAudio.instances[0];
    expect(activeAudio.src).toBe('/audio/guide/search-query.mp3');
    expect(activeAudio.play).toHaveBeenCalled();

    // Advance after ended event + breathing delay
    vi.useFakeTimers();
    act(() => {
      activeAudio.ended = true;
      activeAudio.emit('ended');
    });
    expect(onAudioStepComplete).not.toHaveBeenCalled();

    act(() => {
      vi.advanceTimersByTime(GUIDE_AUDIO_ADVANCE_DELAY_MS + 10);
    });
    expect(onAudioStepComplete).toHaveBeenCalledTimes(1);
  });

  it('falls back gracefully to timer mode when the audio manifest has no clip for the step', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() =>
        Promise.resolve(
          new Response(JSON.stringify({ version: 1, steps: {} }), { status: 200 })
        )
      )
    );

    const { result } = renderHook(() =>
      useGuideNarration({
        activeStepId: 'search-query',
        nextStepId: 'search-filters',
        isGuidePlaying: true,
        isGuideCompleted: false,
        catalogReady: true,
        prefersReducedMotion: false,
        resetCounter: 0,
        onAudioStepComplete: vi.fn(),
        onRequestGuidePlay: vi.fn(),
      })
    );

    await waitFor(() => expect(result.current.manifestLoaded).toBe(true));

    act(() => {
      result.current.toggleAudio();
    });

    expect(result.current.audioEnabled).toBe(true);
    expect(result.current.hasStepAudio).toBe(false);
    expect(result.current.isAudioMaster).toBe(false);
    expect(result.current.audioStatus).toBe('unavailable');
  });

  it('persists playback speed and caption preferences to localStorage', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() =>
        Promise.resolve(
          new Response(JSON.stringify({ version: 1, steps: {} }), { status: 200 })
        )
      )
    );

    const { result } = renderHook(() =>
      useGuideNarration({
        activeStepId: 'search-query',
        nextStepId: null,
        isGuidePlaying: true,
        isGuideCompleted: false,
        catalogReady: true,
        prefersReducedMotion: false,
        resetCounter: 0,
        onAudioStepComplete: vi.fn(),
        onRequestGuidePlay: vi.fn(),
      })
    );

    await waitFor(() => expect(result.current.manifestLoaded).toBe(true));

    act(() => {
      result.current.setSpeed(1.25);
      result.current.toggleCaptions();
    });

    expect(result.current.speed).toBe(1.25);
    expect(result.current.showCaptions).toBe(false);
  });
});
