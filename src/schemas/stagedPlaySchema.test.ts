import { describe, it, expect } from 'vitest';
import { productionItemSchema, stagedPlaySchema } from './stagedPlaySchema';
import { buildStagedPlayPayload } from '../components/submit/submitActions';

describe('stagedPlaySchema & productionItemSchema', () => {
  const validProduction = {
    director_fa: 'محمد رحمانیان',
    venue: 'تئاتر شهر — تالار چهارسو',
    city: 'تهران',
    year_solar: '۱۴۰۲',
    year_gregorian: '',
    theater_group: 'گروه پرچین',
    festival: 'جشنواره تئاتر فجر',
    source_url: 'https://www.tiwall.com/p/example',
    notes: 'اجرای نخست',
    is_premiere: true,
  };

  const validStagedPlay = {
    title_fa: 'نمایشنامهٔ نمونه اجراشده',
    playwright_fa: 'نویسندهٔ نمونه',
    source_language: 'fa',
    translator_fa: '',
    productions: [validProduction],
  };

  it('accepts a valid staged unpublished play with premiere and revival productions', () => {
    const parsed = stagedPlaySchema.safeParse({
      ...validStagedPlay,
      productions: [
        validProduction,
        {
          director_fa: 'کارگردان دوم',
          city: 'شیراز',
          venue: '',
          year_solar: '1403',
        },
      ],
    });
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.productions).toHaveLength(2);
    }
  });

  it('rejects a production missing director_fa', () => {
    const parsed = productionItemSchema.safeParse({
      ...validProduction,
      director_fa: ' ',
    });
    expect(parsed.success).toBe(false);
  });

  it('rejects a production missing all of venue, city, and year_solar', () => {
    const parsed = productionItemSchema.safeParse({
      director_fa: 'کارگردان معتبر',
      venue: '',
      city: '',
      year_solar: '',
    });
    expect(parsed.success).toBe(false);
  });

  it('rejects unsafe javascript: source_url', () => {
    const parsed = productionItemSchema.safeParse({
      ...validProduction,
      source_url: 'javascript:alert(1)',
    });
    expect(parsed.success).toBe(false);
  });

  it('requires translator_fa when source_language is not fa', () => {
    const parsed = stagedPlaySchema.safeParse({
      ...validStagedPlay,
      source_language: 'en',
      translator_fa: '',
    });
    expect(parsed.success).toBe(false);
  });

  it('builds normalized payload with Persian digits, cast_fa, crew credits, and premiere flagged on first item', () => {
    const parsed = stagedPlaySchema.parse({
      ...validStagedPlay,
      cast_men: '۲',
      cast_women: '۱',
      cast_total: '۳',
      duration_minutes: '۷۵',
      productions: [
        {
          ...validProduction,
          cast_fa: 'مهین صدری، الهام کردا, سعید چنگیزیان',
          crew: [
            { role: 'طراح صحنه', name: 'منوچهر شجاع' },
            { role: 'طراح نور', name: '   ' },
            { role: 'آهنگساز', name: 'انکیدو دارش' },
          ],
        },
      ],
    });

    const payload = buildStagedPlayPayload(parsed);
    expect(payload.play.title_fa).toBe('نمایشنامهٔ نمونه اجراشده');
    expect(payload.play.playwright_fa).toEqual(['نویسندهٔ نمونه']);
    expect(payload.play.cast_total).toBe(3);
    expect(payload.play.duration_minutes).toBe(75);
    expect(payload.play.cast_age_groups).toEqual([]);
    expect(payload.productions).toHaveLength(1);
    expect(payload.productions[0].year_solar).toBe(1402);
    expect(payload.productions[0].is_premiere).toBe(true);
    expect(payload.productions[0].director_fa).toEqual(['محمد رحمانیان']);
    expect(payload.productions[0].cast_fa).toEqual([
      'مهین صدری',
      'الهام کردا',
      'سعید چنگیزیان',
    ]);
    expect(payload.productions[0].crew).toEqual([
      { role: 'طراح صحنه', name: 'منوچهر شجاع' },
      { role: 'آهنگساز', name: 'انکیدو دارش' },
    ]);
  });

  it('rejects overly long title_fa, synopsis, and director_fa', () => {
    expect(
      stagedPlaySchema.safeParse({ ...validStagedPlay, title_fa: 'ت'.repeat(301) }).success
    ).toBe(false);
    expect(
      stagedPlaySchema.safeParse({ ...validStagedPlay, synopsis: 'خ'.repeat(5001) }).success
    ).toBe(false);
    expect(
      productionItemSchema.safeParse({ ...validProduction, director_fa: 'ک'.repeat(301) }).success
    ).toBe(false);
  });
});
