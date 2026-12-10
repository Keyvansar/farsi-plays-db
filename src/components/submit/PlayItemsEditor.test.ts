import { describe, expect, it } from 'vitest';
import {
  createEmptyPlayDraft,
  serializePlayDraftsForRpc,
  validatePlayDrafts,
} from './playDraftHelpers';

describe('PlayItemsEditor helpers', () => {
  it('validates that at least one play title, playwright, and foreign translator are provided', () => {
    const empty = createEmptyPlayDraft();
    expect(validatePlayDrafts([empty])).toContain('حداقل یک نمایشنامه');

    const missingAuthor = { ...createEmptyPlayDraft(), title_fa: 'آسید کاظم' };
    expect(validatePlayDrafts([missingAuthor])).toContain('نام نویسنده');

    const foreignNoTranslator = {
      ...createEmptyPlayDraft({ source_language: 'en' }),
      title_fa: 'رویای آمریکایی',
      playwright_fa: 'ادوارد آلبی',
    };
    expect(validatePlayDrafts([foreignNoTranslator])).toContain('نام مترجم');

    const validForeign = { ...foreignNoTranslator, translator_fa: 'ناهید طباطبایی' };
    expect(validatePlayDrafts([validForeign])).toBeNull();
  });

  it('serializes Farsi digits, calendars, and lists cleanly for RPC', () => {
    const drafts = [
      {
        ...createEmptyPlayDraft({ source_language: 'fa' }),
        title_fa: 'آسید کاظم',
        playwright_fa: 'محمود استادمحمد',
        original_year: '۱۳۵۰',
        original_year_calendar: 'solar' as const,
        page_range: '۷ تا ۶۴',
      },
      {
        ...createEmptyPlayDraft({ source_language: 'el' }),
        title_fa: 'آنتیگون',
        playwright_fa: 'سوفوکل',
        translator_fa: 'نجف دریابندری',
        original_year: '۴۴۱',
        original_year_calendar: 'bce' as const,
      },
    ];

    const serialized = serializePlayDraftsForRpc(drafts);
    expect(serialized).toHaveLength(2);
    expect(serialized[0].original_year).toBe(1350);
    expect(serialized[0].original_year_calendar).toBe('solar');
    expect(serialized[0].translator_fa).toEqual([]);
    expect(serialized[1].original_year).toBe(-441);
    expect(serialized[1].original_year_calendar).toBe('gregorian');
    expect(serialized[1].translator_fa).toEqual(['نجف دریابندری']);
  });
});
