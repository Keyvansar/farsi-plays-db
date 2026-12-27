import { describe, expect, it } from 'vitest';
import {
  formatCastSummary,
  getEditionCurrentFieldValue,
  initCastBreakdownDraft,
  resolveCastBreakdown,
  updateCastBreakdownField,
  validateSuggestFieldValue,
} from './editSuggestHelpers';
import { getMissingPlayFields } from './missingPlayFields';
import type { Edition } from '../../types';

function makeEdition(overrides: Partial<Edition> = {}): Edition {
  return {
    id: 'ed-1',
    work_id: 'w-1',
    title_fa: 'آروم‌آروم قدم بردار',
    publisher: null,
    publication_status: 'published',
    publication_year_solar: null,
    publication_year_gregorian: null,
    original_year: null,
    original_year_calendar: null,
    page_count: null,
    isbn: null,
    synopsis: null,
    cast_men: null,
    cast_women: null,
    cast_nonspecific: null,
    cast_total: null,
    duration_minutes: null,
    cast_age_groups: [],
    is_in_collection: false,
    collection_title: null,
    translator_fa: [],
    is_verified: true,
    flag_count: 0,
    works: {
      id: 'w-1',
      original_title: null,
      playwright_fa: ['بهرام بیضایی'],
      source_language: 'fa',
      alternative_titles: [],
    },
    edition_tags: [],
    external_references: [],
    ...overrides,
  };
}

describe('Cast breakdown suggestion helpers', () => {
  it('auto-computes total as gender counts are entered (including Persian digits)', () => {
    let draft = initCastBreakdownDraft(makeEdition());
    expect(draft).toEqual({
      men: '',
      women: '',
      nonspecific: '',
      total: '',
      totalManuallyEdited: false,
    });

    draft = updateCastBreakdownField(draft, 'men', '۲');
    expect(draft.total).toBe('2');

    draft = updateCastBreakdownField(draft, 'women', '۳');
    expect(draft.total).toBe('5');

    draft = updateCastBreakdownField(draft, 'nonspecific', '1');
    expect(draft.total).toBe('6');

    const resolved = resolveCastBreakdown(draft);
    expect(resolved.valid).toBe(true);
    expect(resolved.warning).toBeUndefined();
    expect(resolved.payload).toEqual({
      cast_men: 2,
      cast_women: 3,
      cast_nonspecific: 1,
      cast_total: 6,
    });
  });

  it('supports total-only entry when gender breakdown is unknown', () => {
    let draft = initCastBreakdownDraft(makeEdition());
    draft = updateCastBreakdownField(draft, 'total', '۴');

    const resolved = resolveCastBreakdown(draft);
    expect(resolved.valid).toBe(true);
    expect(resolved.warning).toBeUndefined();
    expect(resolved.payload).toEqual({
      cast_men: null,
      cast_women: null,
      cast_nonspecific: null,
      cast_total: 4,
    });
  });

  it('warns on manual total mismatch while still allowing valid submission', () => {
    let draft = initCastBreakdownDraft(makeEdition());
    draft = updateCastBreakdownField(draft, 'men', '2');
    draft = updateCastBreakdownField(draft, 'women', '2');
    draft = updateCastBreakdownField(draft, 'total', '6');

    const resolved = resolveCastBreakdown(draft);
    expect(resolved.valid).toBe(true);
    expect(resolved.warning).toContain('۶');
    expect(resolved.warning).toContain('۴');
    expect(resolved.payload).toEqual({
      cast_men: 2,
      cast_women: 2,
      cast_nonspecific: null,
      cast_total: 6,
    });

    // Clearing manual total resumes auto-sum from breakdown
    draft = updateCastBreakdownField(draft, 'total', '');
    expect(draft.total).toBe('4');
    expect(draft.totalManuallyEdited).toBe(false);
  });

  it('rejects empty, zero-total, negative, or non-numeric cast inputs', () => {
    expect(resolveCastBreakdown(initCastBreakdownDraft(makeEdition())).valid).toBe(false);

    let zeroDraft = initCastBreakdownDraft(makeEdition());
    zeroDraft = updateCastBreakdownField(zeroDraft, 'men', '0');
    expect(resolveCastBreakdown(zeroDraft).valid).toBe(false);

    let badDraft = initCastBreakdownDraft(makeEdition());
    badDraft = updateCastBreakdownField(badDraft, 'women', '-2');
    expect(resolveCastBreakdown(badDraft).valid).toBe(false);

    let alphaDraft = initCastBreakdownDraft(makeEdition());
    alphaDraft = updateCastBreakdownField(alphaDraft, 'total', 'پنج');
    expect(resolveCastBreakdown(alphaDraft).valid).toBe(false);
  });

  it('formats cast summary cleanly with and without gender breakdown', () => {
    expect(
      formatCastSummary({ cast_total: 5, cast_men: 2, cast_women: 3, cast_nonspecific: null })
    ).toBe('۵ نفر (۲ مرد، ۳ زن)');

    expect(
      formatCastSummary({ cast_total: 4, cast_men: null, cast_women: null, cast_nonspecific: null })
    ).toBe('۴ نفر');

    expect(
      getEditionCurrentFieldValue(
        makeEdition({ cast_total: 5, cast_men: 2, cast_women: 2, cast_nonspecific: 1 }),
        'cast_total'
      )
    ).toBe('۵ نفر (۲ مرد، ۲ زن، ۱ نامشخص)');
  });
});

describe('Suggest field validators', () => {
  it('validates ISBN-10 and ISBN-13 with hyphens and Persian digits', () => {
    expect(validateSuggestFieldValue('isbn', '۹۷۸-۹۶۴-۳۶۲-۰۰۰-۰')).toEqual({
      valid: true,
      normalizedValue: '978-964-362-000-0',
    });
    expect(validateSuggestFieldValue('isbn', '0-19-853453-x')).toEqual({
      valid: true,
      normalizedValue: '0-19-853453-X',
    });
    expect(validateSuggestFieldValue('isbn', '12345').valid).toBe(false);
  });

  it('validates solar year, gregorian year, page count, and duration bounds', () => {
    expect(validateSuggestFieldValue('publication_year_solar', '۱۳۸۴')).toEqual({
      valid: true,
      normalizedValue: '1384',
    });
    expect(validateSuggestFieldValue('publication_year_solar', '1999').valid).toBe(false);

    expect(validateSuggestFieldValue('publication_year_gregorian', '۱۹۹۸')).toEqual({
      valid: true,
      normalizedValue: '1998',
    });
    expect(validateSuggestFieldValue('publication_year_gregorian', '1384').valid).toBe(false);

    expect(validateSuggestFieldValue('page_count', '۹۶')).toEqual({
      valid: true,
      normalizedValue: '96',
    });
    expect(validateSuggestFieldValue('page_count', '0').valid).toBe(false);

    expect(validateSuggestFieldValue('duration_minutes', '۷۵')).toEqual({
      valid: true,
      normalizedValue: '75',
    });
    expect(validateSuggestFieldValue('duration_minutes', '2000').valid).toBe(false);
  });

  it('normalizes original_year with BCE calendar properly', () => {
    expect(validateSuggestFieldValue('original_year', '۴۴۱', 'bce')).toEqual({
      valid: true,
      normalizedValue: '-441',
      normalizedCalendar: 'gregorian',
    });
    expect(validateSuggestFieldValue('original_year', '۱۳۴۶', 'solar')).toEqual({
      valid: true,
      normalizedValue: '1346',
      normalizedCalendar: 'solar',
    });
  });
});

describe('getMissingPlayFields', () => {
  it('omits cast_age_groups for staged_unpublished plays while keeping it for published/unproduced', () => {
    const stagedMissing = getMissingPlayFields(
      makeEdition({ publication_status: 'staged_unpublished' })
    ).map((f) => f.key);
    expect(stagedMissing).not.toContain('cast_age_groups');
    expect(stagedMissing).toContain('cast_total');

    const publishedMissing = getMissingPlayFields(
      makeEdition({ publication_status: 'published' })
    ).map((f) => f.key);
    expect(publishedMissing).toContain('cast_age_groups');
  });
});
