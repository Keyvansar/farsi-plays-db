import { describe, expect, it } from 'vitest';
import {
  GUIDE_CHAPTERS,
  TOTAL_GUIDE_STEPS,
  createInitialGuideState,
  getChapterIdByIndex,
  getGlobalStepPosition,
  guidePlaybackReducer,
  resolveChapterIndexFromQuery,
} from './guidePlayback';

describe('guidePlayback', () => {
  it('resolves valid chapter query params and defaults invalid ones to 0', () => {
    expect(resolveChapterIndexFromQuery('search')).toBe(0);
    expect(resolveChapterIndexFromQuery('details')).toBe(1);
    expect(resolveChapterIndexFromQuery('EXPLORE')).toBe(2);
    expect(resolveChapterIndexFromQuery('library')).toBe(3);
    expect(resolveChapterIndexFromQuery('contribute')).toBe(4);
    expect(resolveChapterIndexFromQuery('unknown')).toBe(0);
    expect(resolveChapterIndexFromQuery(null)).toBe(0);
  });

  it('respects prefersReducedMotion on initial state', () => {
    const standard = createInitialGuideState({ initialChapterIndex: 1, prefersReducedMotion: false });
    expect(standard.isPlaying).toBe(true);
    expect(standard.chapterIndex).toBe(1);
    expect(standard.stepIndex).toBe(0);

    const reduced = createInitialGuideState({ initialChapterIndex: 1, prefersReducedMotion: true });
    expect(reduced.isPlaying).toBe(false);
  });

  it('advances smoothly across steps and chapters and stops gracefully at the end', () => {
    let state = createInitialGuideState({ initialChapterIndex: 0, prefersReducedMotion: false });

    // Advance through all 15 steps
    for (let i = 0; i < TOTAL_GUIDE_STEPS - 1; i += 1) {
      state = guidePlaybackReducer(state, { type: 'NEXT_STEP', autoAdvance: true });
      expect(state.isCompleted).toBe(false);
    }

    expect(state.chapterIndex).toBe(GUIDE_CHAPTERS.length - 1);
    expect(state.stepIndex).toBe(2);

    // One more NEXT_STEP completes the walkthrough cleanly
    state = guidePlaybackReducer(state, { type: 'NEXT_STEP', autoAdvance: true });
    expect(state.isCompleted).toBe(true);
    expect(state.isPlaying).toBe(false);

    // Toggling play after completion restarts cleanly from Chapter 0 Step 0
    state = guidePlaybackReducer(state, { type: 'TOGGLE_PLAY' });
    expect(state.isCompleted).toBe(false);
    expect(state.isPlaying).toBe(true);
    expect(state.chapterIndex).toBe(0);
    expect(state.stepIndex).toBe(0);
  });

  it('navigates backwards across chapter boundaries and stays clamped at start', () => {
    let state = createInitialGuideState({ initialChapterIndex: 2, prefersReducedMotion: true });
    state = guidePlaybackReducer(state, { type: 'PREV_STEP' });
    expect(state.chapterIndex).toBe(1);
    expect(state.stepIndex).toBe(2);

    const atStart = createInitialGuideState({ initialChapterIndex: 0, prefersReducedMotion: true });
    const clamped = guidePlaybackReducer(atStart, { type: 'PREV_STEP' });
    expect(clamped.chapterIndex).toBe(0);
    expect(clamped.stepIndex).toBe(0);
  });

  it('pauses and marks user interaction when user interacts inside a stage', () => {
    const state = createInitialGuideState({ initialChapterIndex: 0, prefersReducedMotion: false });
    const paused = guidePlaybackReducer(state, { type: 'PAUSE', byUserInteraction: true });
    expect(paused.isPlaying).toBe(false);
    expect(paused.hasUserInteracted).toBe(true);
  });

  it('computes accurate global step progress and chapter ids', () => {
    expect(getGlobalStepPosition(0, 0)).toEqual({ current: 1, total: 15, percent: 7 });
    expect(getGlobalStepPosition(2, 1)).toEqual({ current: 8, total: 15, percent: 53 });
    expect(getGlobalStepPosition(4, 2)).toEqual({ current: 15, total: 15, percent: 100 });
    expect(getChapterIdByIndex(3)).toBe('library');
  });
});
