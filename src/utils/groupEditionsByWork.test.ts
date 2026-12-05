import { describe, it, expect } from 'vitest';
import { groupEditionsByWork } from './groupEditionsByWork';
import type { Edition } from '../types';

function makeEdition(overrides: Partial<Edition> = {}): Edition {
  return {
    id: 'ed-1',
    work_id: 'work-1',
    title_fa: 'مرگ و دختر',
    publisher: 'نشر نی',
    publication_status: 'published',
    publication_year_solar: 1390,
    publication_year_gregorian: null,
    original_year: 1990,
    page_count: 100,
    isbn: null,
    synopsis: null,
    cast_men: 2,
    cast_women: 1,
    cast_nonspecific: 0,
    cast_total: 3,
    is_in_collection: false,
    collection_title: null,
    translator_fa: ['محمود کیانوش'],
    is_verified: true,
    flag_count: 0,
    work_edition_count: 2,
    works: {
      id: 'work-1',
      original_title: 'Death and the Maiden',
      playwright_fa: ['آریل دورفمن'],
      source_language: 'es',
      alternative_titles: [],
    },
    ...overrides,
  };
}

describe('groupEditionsByWork', () => {
  it('groups multiple editions of the same work while preserving order', () => {
    const ed1 = makeEdition({ id: 'ed-1', work_id: 'w-1', title_fa: 'مرگ و دختر' });
    const ed2 = makeEdition({
      id: 'ed-2',
      work_id: 'w-2',
      title_fa: 'قبیله‌ها',
      work_edition_count: 1,
      works: {
        id: 'w-2',
        original_title: 'Tribes',
        playwright_fa: ['نینا رین'],
        source_language: 'en',
        alternative_titles: [],
      },
    });
    const ed3 = makeEdition({
      id: 'ed-3',
      work_id: 'w-1',
      title_fa: 'کتاب مرگ و دختر جوان',
      translator_fa: ['حشمت‌الله کامرانی'],
    });

    const groups = groupEditionsByWork([ed1, ed2, ed3]);
    expect(groups).toHaveLength(2);
    expect(groups[0].workId).toBe('w-1');
    expect(groups[0].editions).toHaveLength(2);
    expect(groups[0].editions.map((e) => e.id)).toEqual(['ed-1', 'ed-3']);
    expect(groups[1].workId).toBe('w-2');
    expect(groups[1].editions).toHaveLength(1);
  });

  it('returns empty array for empty input', () => {
    expect(groupEditionsByWork([])).toEqual([]);
  });
});
