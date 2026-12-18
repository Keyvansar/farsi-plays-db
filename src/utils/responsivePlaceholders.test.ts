import { describe, it, expect } from 'vitest';
import {
  encodePlaceholderTiers,
  fitPlaceholderText,
  generatePlaceholderCandidates,
} from './responsivePlaceholders';

// Deterministic mock measurer: 7px per char at normal font size, 6px per char at compact (12px)
const mockMeasure = (text: string, compact: boolean) => text.length * (compact ? 6 : 7);

describe('responsivePlaceholders', () => {
  describe('generatePlaceholderCandidates', () => {
    it('strips parenthetical hints and trims Persian comma/یا lists progressively', () => {
      const full = 'جست‌وجوی عنوان، نام اصلی، نویسنده، مترجم یا ناشر…';
      const candidates = generatePlaceholderCandidates(full);

      expect(candidates[0]).toBe(full);
      expect(candidates).toContain('جست‌وجوی عنوان، نام اصلی، نویسنده، مترجم…');
      expect(candidates).toContain('جست‌وجوی عنوان، نام اصلی، نویسنده…');
      expect(candidates).toContain('جست‌وجوی عنوان، نام اصلی…');
      expect(candidates).toContain('جست‌وجوی عنوان…');
    });

    it('drops parenthetical examples before shortening further', () => {
      const full = 'عنوان استاندارد برچسب (مثلاً: ناتورالیسم، تئاتر مستند...)';
      const candidates = generatePlaceholderCandidates(full);

      expect(candidates).toContain('عنوان استاندارد برچسب');
    });

    it('drops em-dash suffixes cleanly', () => {
      const full = 'مثلاً پردهٔ اول (صحنه‌های ۱ و ۲) — نسخهٔ بازنگری ۱۴۰۴';
      const candidates = generatePlaceholderCandidates(full);

      expect(candidates).toContain('مثلاً پردهٔ اول');
    });

    it('prioritizes explicit tiers right after full text', () => {
      const full = 'جست‌وجوی نمایشنامه، نویسنده، مترجم، کارگردان یا ناشر…';
      const candidates = generatePlaceholderCandidates(full, [
        'جست‌وجوی نمایشنامه، نویسنده…',
        'جست‌وجوی سریع…',
      ]);

      expect(candidates[0]).toBe(full);
      expect(candidates[1]).toBe('جست‌وجوی نمایشنامه، نویسنده…');
      expect(candidates[2]).toBe('جست‌وجوی سریع…');
    });
  });

  describe('fitPlaceholderText', () => {
    it('keeps the full placeholder at normal size when the field is wide enough', () => {
      const full = 'جست‌وجوی عنوان، نام اصلی، نویسنده، مترجم یا ناشر…';
      const fitted = fitPlaceholderText(full, 420, mockMeasure);

      expect(fitted).toEqual({ text: full, compact: false });
    });

    it('uses compact font size to preserve the full placeholder when it barely overflows', () => {
      const full = 'جست‌وجوی عنوان، نام اصلی، نویسنده، مترجم یا ناشر…'; // 49 chars -> 343px normal, 294px compact
      const fitted = fitPlaceholderText(full, 300, mockMeasure);

      expect(fitted).toEqual({ text: full, compact: true });
    });

    it('steps down cleanly to shorter list tiers as field width shrinks on mobile', () => {
      const full = 'جست‌وجوی عنوان، نام اصلی، نویسنده، مترجم یا ناشر…';
      const fitted = fitPlaceholderText(full, 180, mockMeasure);

      expect(mockMeasure(fitted.text, fitted.compact)).toBeLessThanOrEqual(180);
      expect(fitted.text).toBe('جست‌وجوی عنوان، نام اصلی…');
    });

    it('uses explicit tiers when provided and falls back cleanly on very narrow inputs', () => {
      const full = 'جست‌وجوی نمایشنامه، نویسنده، مترجم، کارگردان یا ناشر…';
      const tiers = ['جست‌وجوی نمایشنامه، نویسنده…', 'جست‌وجوی سریع…'];

      const medium = fitPlaceholderText(full, 200, mockMeasure, tiers);
      expect(medium.text).toBe('جست‌وجوی نمایشنامه، نویسنده…');

      const narrow = fitPlaceholderText(full, 100, mockMeasure, tiers);
      expect(narrow.text).toBe('جست‌وجوی سریع…');
    });

    it('character-trims long unbroken URLs cleanly with ellipsis on ultra-narrow inputs', () => {
      const url = 'https://fa.wikipedia.org/wiki/Bahram_Beyzaie';
      const fitted = fitPlaceholderText(url, 90, mockMeasure);

      expect(fitted.compact).toBe(true);
      expect(fitted.text.endsWith('…')).toBe(true);
      expect(mockMeasure(fitted.text, true)).toBeLessThanOrEqual(90);
    });

    it('encodes tiers as JSON string', () => {
      expect(encodePlaceholderTiers(['الف', 'ب'])).toBe('["الف","ب"]');
    });
  });
});
