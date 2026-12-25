import { describe, it, expect } from 'vitest';
import { editionSchema } from './editionSchema';

describe('editionSchema', () => {
  const validPersianPlay = {
    title_fa: 'پاورچین',
    playwright_fa: 'بهرام بیضایی',
    source_language: 'fa',
    publication_status: 'published',
    is_in_collection: false,
    cast_unknown: false,
    tags: [],
    external_references: [],
  };

  it('passes for a valid Persian play without a translator', () => {
    const result = editionSchema.safeParse(validPersianPlay);
    expect(result.success).toBe(true);
  });

  it('fails if title_fa is missing or too short', () => {
    const invalid = { ...validPersianPlay, title_fa: 'a' };
    const result = editionSchema.safeParse(invalid);
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0].path).toContain('title_fa');
    }
  });

  it('accepts valid 2-character Persian titles and optional translator_latin', () => {
    const result = editionSchema.safeParse({
      ...validPersianPlay,
      title_fa: 'شب',
      source_language: 'en',
      translator_fa: 'نجف دریابندری',
      translator_latin: 'Najaf Daryabandari',
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.translator_latin).toBe('Najaf Daryabandari');
    }
  });

  it('fails if playwright_fa is missing or too short', () => {
    const invalid = { ...validPersianPlay, playwright_fa: 'a' };
    const result = editionSchema.safeParse(invalid);
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0].path).toContain('playwright_fa');
    }
  });

  it('rejects whitespace-only title_fa and playwright_fa', () => {
    expect(editionSchema.safeParse({ ...validPersianPlay, title_fa: '     ' }).success).toBe(false);
    expect(editionSchema.safeParse({ ...validPersianPlay, playwright_fa: '   ' }).success).toBe(false);
  });

  describe('translator_fa validation (refine logic)', () => {
    it('requires translator_fa if source_language is NOT "fa"', () => {
      const translatedPlay = { ...validPersianPlay, source_language: 'en', translator_fa: '' };
      const result = editionSchema.safeParse(translatedPlay);
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0].message).toBe('نام مترجم برای آثار ترجمه‌شده الزامی است');
      }
    });

    it('passes if source_language is NOT "fa" but translator_fa is provided', () => {
      const translatedPlay = {
        ...validPersianPlay,
        source_language: 'en',
        translator_fa: 'نجف دریابندری',
      };
      const result = editionSchema.safeParse(translatedPlay);
      expect(result.success).toBe(true);
    });

    it('passes if source_language is "fa" even if translator_fa is empty', () => {
      const nativePlay = { ...validPersianPlay, source_language: 'fa', translator_fa: '' };
      const result = editionSchema.safeParse(nativePlay);
      expect(result.success).toBe(true);
    });

    it('accepts alternative_titles as optional field', () => {
      const withAltTitles = {
        ...validPersianPlay,
        alternative_titles: 'ادیپوس شهریار، اودیپ',
      };
      const result = editionSchema.safeParse(withAltTitles);
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.alternative_titles).toBe('ادیپوس شهریار، اودیپ');
      }
    });
  });

  it('validates external_references URL format', () => {
    const invalidLinks = {
      ...validPersianPlay,
      external_references: [{ url: 'not-a-url', ref_type: 'other' }],
    };
    const result = editionSchema.safeParse(invalidLinks);
    expect(result.success).toBe(false);
  });

  it('accepts valid positive duration_minutes and cast_age_groups', () => {
    const valid = {
      ...validPersianPlay,
      duration_minutes: '75',
      cast_age_groups: ['young_adult', 'middle_aged'],
    };
    const result = editionSchema.safeParse(valid);
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.duration_minutes).toBe('75');
      expect(result.data.cast_age_groups).toEqual(['young_adult', 'middle_aged']);
    }
  });

  it('rejects non-positive or non-numeric duration_minutes', () => {
    expect(editionSchema.safeParse({ ...validPersianPlay, duration_minutes: '0' }).success).toBe(false);
    expect(editionSchema.safeParse({ ...validPersianPlay, duration_minutes: '-10' }).success).toBe(false);
    expect(editionSchema.safeParse({ ...validPersianPlay, duration_minutes: 'abc' }).success).toBe(false);
  });

  it('accepts Persian digits in duration_minutes and page_count, and rejects non-HTTP(S) URLs', () => {
    expect(
      editionSchema.safeParse({ ...validPersianPlay, duration_minutes: '۷۵', page_count: '۱۲۰' }).success
    ).toBe(true);
    expect(
      editionSchema.safeParse({
        ...validPersianPlay,
        external_references: [{ url: 'javascript:alert(1)', ref_type: 'other' }],
      }).success
    ).toBe(false);
  });

  it('rejects overly long title_fa, synopsis, and too many tags', () => {
    expect(
      editionSchema.safeParse({ ...validPersianPlay, title_fa: 'الف'.repeat(301) }).success
    ).toBe(false);
    expect(
      editionSchema.safeParse({ ...validPersianPlay, synopsis: 'ب'.repeat(5001) }).success
    ).toBe(false);
    expect(
      editionSchema.safeParse({
        ...validPersianPlay,
        tags: Array.from({ length: 31 }, (_, i) => `برچسب ${i}`),
      }).success
    ).toBe(false);
  });
});
