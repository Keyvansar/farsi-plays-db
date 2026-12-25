import { describe, it, expect } from 'vitest';
import {
  MIN_UNPRODUCED_SYNOPSIS_LENGTH,
  unproducedPlaySchema,
} from './unproducedPlaySchema';

const VALID_SYNOPSIS =
  'داستان دو خواهر در یک خانهٔ قدیمی در بندرعباس که در آستانهٔ فروش خانه با رازهای خانوادگی روبه‌رو می‌شوند.';

describe('unproducedPlaySchema', () => {
  it('accepts a valid Persian unproduced play with mandatory synopsis and optional sample metadata', () => {
    const parsed = unproducedPlaySchema.safeParse({
      title_fa: 'خانهٔ رو به دریا',
      playwright_fa: 'سارا محمدی',
      source_language: 'fa',
      original_year: '۱۴۰۴',
      original_year_calendar: 'solar',
      cast_women: '۲',
      cast_men: '۱',
      cast_total: '۳',
      duration_minutes: '۶۵',
      cast_age_groups: ['young_adult', 'middle_aged'],
      synopsis: VALID_SYNOPSIS,
      script_sample_page_count: '۱۲',
      script_sample_note: 'پردهٔ اول — نسخهٔ بازنگری‌شده',
      allow_contact_requests: true,
      tags: ['درام خانوادگی'],
    });

    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.allow_contact_requests).toBe(true);
      expect(parsed.data.synopsis.length).toBeGreaterThanOrEqual(MIN_UNPRODUCED_SYNOPSIS_LENGTH);
    }
  });

  it('rejects a synopsis shorter than 40 characters', () => {
    const parsed = unproducedPlaySchema.safeParse({
      title_fa: 'خانهٔ رو به دریا',
      playwright_fa: 'سارا محمدی',
      source_language: 'fa',
      synopsis: 'خلاصهٔ بسیار کوتاه',
    });

    expect(parsed.success).toBe(false);
    if (!parsed.success) {
      expect(parsed.error.issues.some((i) => i.path.includes('synopsis'))).toBe(true);
    }
  });

  it('requires translator_fa when source_language is not Farsi', () => {
    const parsed = unproducedPlaySchema.safeParse({
      title_fa: 'اتاق انتظار',
      playwright_fa: 'نویسنده خارجی',
      source_language: 'en',
      translator_fa: '',
      synopsis: VALID_SYNOPSIS,
    });

    expect(parsed.success).toBe(false);
    if (!parsed.success) {
      expect(parsed.error.issues.some((i) => i.path.includes('translator_fa'))).toBe(true);
    }
  });

  it('rejects script_sample_page_count outside 1..50 and script_sample_note over 300 chars', () => {
    const badPages = unproducedPlaySchema.safeParse({
      title_fa: 'خانهٔ رو به دریا',
      playwright_fa: 'سارا محمدی',
      source_language: 'fa',
      synopsis: VALID_SYNOPSIS,
      script_sample_page_count: '85',
    });
    expect(badPages.success).toBe(false);

    const badNote = unproducedPlaySchema.safeParse({
      title_fa: 'خانهٔ رو به دریا',
      playwright_fa: 'سارا محمدی',
      source_language: 'fa',
      synopsis: VALID_SYNOPSIS,
      script_sample_note: 'آ'.repeat(305),
    });
    expect(badNote.success).toBe(false);
  });

  it('rejects overly long title_fa and synopsis over 5000 characters', () => {
    expect(
      unproducedPlaySchema.safeParse({
        title_fa: 'ش'.repeat(301),
        playwright_fa: 'سارا محمدی',
        source_language: 'fa',
        synopsis: VALID_SYNOPSIS,
      }).success
    ).toBe(false);

    expect(
      unproducedPlaySchema.safeParse({
        title_fa: 'خانهٔ رو به دریا',
        playwright_fa: 'سارا محمدی',
        source_language: 'fa',
        synopsis: 'ش'.repeat(5001),
      }).success
    ).toBe(false);
  });
});
