import narrationScriptJson from '../data/guideNarrationScript.json';
import { formatPersianNumber } from './bilingual';
import { GUIDE_CHAPTERS, type GuideChapterId } from './guidePlayback';

export type GuidePlaybackSpeed = 0.9 | 1 | 1.25;

export const GUIDE_PLAYBACK_SPEEDS: readonly GuidePlaybackSpeed[] = [0.9, 1, 1.25] as const;

export const GUIDE_AUDIO_ADVANCE_DELAY_MS = 450;

const DEFAULT_GUIDE_AUDIO_BASE_URL =
  typeof import.meta.env?.VITE_GUIDE_AUDIO_BASE_URL === 'string'
    ? import.meta.env.VITE_GUIDE_AUDIO_BASE_URL
    : '';

export function resolveGuideAssetUrl(
  assetPath: string,
  baseUrl: string = DEFAULT_GUIDE_AUDIO_BASE_URL
): string {
  const trimmedPath = assetPath.trim();
  if (!trimmedPath) return '';
  if (/^https?:\/\//i.test(trimmedPath)) return trimmedPath;
  const trimmedBase = baseUrl.trim().replace(/\/+$/, '');
  if (!trimmedBase) return trimmedPath;
  const normalizedPath = trimmedPath.startsWith('/') ? trimmedPath : `/${trimmedPath}`;
  return `${trimmedBase}${normalizedPath}`;
}

export const GUIDE_AUDIO_MANIFEST_URL = resolveGuideAssetUrl('/audio/guide/manifest.json');

export interface GuideStepNarration {
  id: string;
  chapterId: GuideChapterId;
  estimatedSeconds: number;
  caption: string;
  ttsText: string;
}

export interface GuideAudioClipEntry {
  src: string;
  durationMs?: number;
  source?: 'tts' | 'human';
}

export interface GuideAudioManifest {
  version: number;
  voice?: string | null;
  generatedAt?: string | null;
  steps: Record<string, GuideAudioClipEntry>;
}

const SPEED_STORAGE_KEY = 'farsi-plays:guide:playback-speed';
const CAPTIONS_STORAGE_KEY = 'farsi-plays:guide:show-captions';

export const GUIDE_NARRATION_STEPS: readonly GuideStepNarration[] =
  narrationScriptJson.steps as GuideStepNarration[];

const NARRATION_BY_STEP_ID = new Map<string, GuideStepNarration>(
  GUIDE_NARRATION_STEPS.map((entry) => [entry.id, entry])
);

export function getStepNarration(stepId: string): GuideStepNarration | null {
  return NARRATION_BY_STEP_ID.get(stepId) ?? null;
}

export function getNextGuideStepId(chapterIndex: number, stepIndex: number): string | null {
  const currentChapter = GUIDE_CHAPTERS[chapterIndex];
  if (!currentChapter) return null;

  if (stepIndex < currentChapter.steps.length - 1) {
    return currentChapter.steps[stepIndex + 1]?.id ?? null;
  }

  const nextChapter = GUIDE_CHAPTERS[chapterIndex + 1];
  return nextChapter?.steps[0]?.id ?? null;
}

export function resolveStepAudioSrc(
  manifest: GuideAudioManifest | null,
  stepId: string,
  baseUrl: string = DEFAULT_GUIDE_AUDIO_BASE_URL
): string | null {
  const entry = manifest?.steps?.[stepId];
  if (!entry || typeof entry.src !== 'string' || !entry.src.trim()) {
    return null;
  }
  return resolveGuideAssetUrl(entry.src, baseUrl);
}

export function isManifestPopulated(manifest: GuideAudioManifest | null): boolean {
  if (!manifest?.steps) return false;
  return Object.values(manifest.steps).some(
    (entry) => Boolean(entry && typeof entry.src === 'string' && entry.src.trim())
  );
}

export function formatGuideSpeedLabel(speed: GuidePlaybackSpeed): string {
  switch (speed) {
    case 0.9:
      return '۰٫۹×';
    case 1.25:
      return '۱٫۲۵×';
    case 1:
    default:
      return '۱×';
  }
}

export function formatPersianTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '۰:۰۰';
  const totalSec = Math.floor(seconds);
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  const paddedSecs = secs < 10 ? `0${secs}` : `${secs}`;
  return `${formatPersianNumber(mins)}:${paddedSecs.replace(/\d/g, (d) => formatPersianNumber(Number(d)))}`;
}

export function readStoredPlaybackSpeed(): GuidePlaybackSpeed {
  if (typeof window === 'undefined') return 1;
  try {
    const raw = window.localStorage.getItem(SPEED_STORAGE_KEY);
    if (!raw) return 1;
    const parsed = Number(raw);
    if (parsed === 0.9 || parsed === 1 || parsed === 1.25) {
      return parsed;
    }
  } catch {
    // Ignore storage access errors (private browsing / iframe restrictions)
  }
  return 1;
}

export function writeStoredPlaybackSpeed(speed: GuidePlaybackSpeed): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(SPEED_STORAGE_KEY, String(speed));
  } catch {
    // Ignore storage errors
  }
}

export function readStoredShowCaptions(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    const raw = window.localStorage.getItem(CAPTIONS_STORAGE_KEY);
    if (raw === '0' || raw === 'false') return false;
    if (raw === '1' || raw === 'true') return true;
  } catch {
    // Ignore storage errors
  }
  return true;
}

export function writeStoredShowCaptions(show: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(CAPTIONS_STORAGE_KEY, show ? '1' : '0');
  } catch {
    // Ignore storage errors
  }
}
