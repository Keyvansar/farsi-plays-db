import { describe, expect, it } from 'vitest';
import { GUIDE_CHAPTERS, TOTAL_GUIDE_STEPS } from './guidePlayback';
import {
  GUIDE_NARRATION_STEPS,
  formatGuideSpeedLabel,
  formatPersianTime,
  getNextGuideStepId,
  getStepNarration,
  isManifestPopulated,
  resolveGuideAssetUrl,
  resolveStepAudioSrc,
} from './guideNarration';

describe('guideNarration', () => {
  it('maps every guide step 1-to-1 with non-empty Persian caption and TTS text', () => {
    const allStepIds = GUIDE_CHAPTERS.flatMap((chapter) => chapter.steps.map((step) => step.id));
    expect(allStepIds).toHaveLength(TOTAL_GUIDE_STEPS);
    expect(GUIDE_NARRATION_STEPS).toHaveLength(TOTAL_GUIDE_STEPS);

    for (const stepId of allStepIds) {
      const entry = getStepNarration(stepId);
      expect(entry, `Missing narration for ${stepId}`).not.toBeNull();
      expect(entry!.caption.trim().length).toBeGreaterThan(20);
      expect(entry!.ttsText.trim().length).toBeGreaterThan(20);
      expect(entry!.estimatedSeconds).toBeGreaterThanOrEqual(8);
    }
  });

  it('uses the revised Persian wording in Step 2 and Step 15', () => {
    const step2 = getStepNarration('search-filters');
    expect(step2?.caption).toContain('محدودتر کنید');
    expect(step2?.caption).toContain('کارت واحد');

    const step15 = getStepNarration('contribute-phase3');
    expect(step15?.caption).toContain('اجرانشدهٔ خود را');
    expect(step15?.caption).toContain('توضیحات تکمیلی، خلاصه یا صفحات و فایل نمونهٔ PDF');
    expect(step15?.ttsText).toContain('فایل نمونهٔ پی‌دی‌اف');
  });

  it('resolves next step IDs across steps and chapter boundaries', () => {
    expect(getNextGuideStepId(0, 0)).toBe('search-filters');
    expect(getNextGuideStepId(0, 2)).toBe('details-card');
    expect(getNextGuideStepId(3, 2)).toBe('contribute-phase1');
    expect(getNextGuideStepId(4, 2)).toBeNull();
  });

  it('resolves manifest clips and detects empty vs populated manifests safely', () => {
    const emptyManifest = { version: 1, steps: {} };
    expect(isManifestPopulated(emptyManifest)).toBe(false);
    expect(resolveStepAudioSrc(emptyManifest, 'search-query')).toBeNull();

    const populated = {
      version: 1,
      steps: {
        'search-query': { src: '/audio/guide/search-query.mp3', durationMs: 11200 },
      },
    };
    expect(isManifestPopulated(populated)).toBe(true);
    expect(resolveStepAudioSrc(populated, 'search-query')).toBe('/audio/guide/search-query.mp3');
    expect(
      resolveStepAudioSrc(populated, 'search-query', 'https://cdn.example.com/media/')
    ).toBe('https://cdn.example.com/media/audio/guide/search-query.mp3');
    expect(resolveStepAudioSrc(populated, 'missing-step')).toBeNull();

    expect(resolveGuideAssetUrl('/audio/guide/manifest.json', '')).toBe('/audio/guide/manifest.json');
    expect(
      resolveGuideAssetUrl('audio/guide/manifest.json', 'https://cdn.example.com///')
    ).toBe('https://cdn.example.com/audio/guide/manifest.json');
    expect(
      resolveGuideAssetUrl('https://other.cdn.example/clip.mp3', 'https://cdn.example.com')
    ).toBe('https://other.cdn.example/clip.mp3');
  });

  it('formats Persian playback speeds and mm:ss timestamps cleanly', () => {
    expect(formatGuideSpeedLabel(0.9)).toBe('۰٫۹×');
    expect(formatGuideSpeedLabel(1)).toBe('۱×');
    expect(formatGuideSpeedLabel(1.25)).toBe('۱٫۲۵×');

    expect(formatPersianTime(0)).toBe('۰:۰۰');
    expect(formatPersianTime(9)).toBe('۰:۰۹');
    expect(formatPersianTime(75)).toBe('۱:۱۵');
    expect(formatPersianTime(-5)).toBe('۰:۰۰');
  });
});
