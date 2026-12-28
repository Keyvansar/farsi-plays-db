import { describe, it, expect } from 'vitest';
import {
  buildTheaterTimelineData,
  parseDecadeStartYear,
  THEATER_TIMELINE_ERAS,
} from './theaterTimeline';
import type { Edition } from '../types';

describe('theaterTimeline helper', () => {
  it('parses decade start years from min_year or Persian/ASCII labels', () => {
    expect(parseDecadeStartYear({ label: 'دههٔ 1350', min_year: 1350 })).toBe(1350);
    expect(parseDecadeStartYear({ label: 'دههٔ ۱۳۸۰' })).toBe(1380);
    expect(parseDecadeStartYear({ label: 'بدون سال' })).toBeNull();
  });

  it('aggregates written decades, publication decades, and catalog stagings into historical eras', () => {
    const sampleEditions: Edition[] = [
      {
        id: 'ed-1',
        work_id: 'w-1',
        title_fa: 'مرگ یزدگرد',
        publisher: null,
        publication_status: 'staged_unpublished',
        publication_year_solar: null,
        publication_year_gregorian: null,
        original_year: 1358,
        original_year_calendar: 'solar',
        page_count: null,
        isbn: null,
        synopsis: null,
        cast_men: null,
        cast_women: null,
        cast_nonspecific: null,
        cast_total: null,
        duration_minutes: null,
        is_in_collection: false,
        collection_title: null,
        translator_fa: [],
        translator_latin: [],
        is_verified: true,
        flag_count: 0,
        premiere_year_solar: 1358,
        works: {
          id: 'w-1',
          playwright_fa: ['بهرام بیضایی'],
          playwright_latin: ['Bahram Beyzaie'],
          original_title: null,
          title_en: null,
          source_language: 'fa',
          alternative_titles: [],
        },
        productions: [
          {
            id: 'prod-1',
            work_id: 'w-1',
            farsi_edition_id: 'ed-1',
            year_solar: 1358,
            year_gregorian: null,
            director_fa: ['بهرام بیضایی'],
            city: 'تهران',
            venue: 'تئاتر شهر',
            theater_group: null,
            festival: null,
            source_url: null,
            notes: null,
            is_premiere: true,
            is_verified: true,
          },
          {
            id: 'prod-2',
            work_id: 'w-1',
            farsi_edition_id: 'ed-1',
            year_solar: 1396,
            year_gregorian: null,
            director_fa: ['کارگردان معاصر'],
            city: 'شیراز',
            venue: 'تالار حافظ',
            theater_group: null,
            festival: 'فجر',
            source_url: null,
            notes: null,
            is_premiere: false,
            is_verified: true,
          },
        ],
      },
    ];

    const timeline = buildTheaterTimelineData({
      writtenSolarDecades: [
        { label: 'دههٔ 1350', count: 24, min_year: 1350, max_year: 1359 },
        { label: 'دههٔ 1390', count: 60, min_year: 1390, max_year: 1399 },
      ],
      publicationDecades: [
        { label: 'دههٔ 1350', count: 40, min_year: 1350, max_year: 1359 },
        { label: 'دههٔ 1390', count: 210, min_year: 1390, max_year: 1399 },
      ],
      stagedEditions: sampleEditions,
    });

    expect(timeline.eras).toHaveLength(THEATER_TIMELINE_ERAS.length);
    expect(timeline.defaultEraId).toBe('golden_age');

    const golden = timeline.eras.find((e) => e.id === 'golden_age');
    expect(golden?.writtenCount).toBe(24);
    expect(golden?.publishedCount).toBe(40);
    expect(golden?.writtenHref).toBe('/works?grouped=1&wycal=solar&wymin=1340&wymax=1357');
    expect(golden?.productionsHref).toBe('/works?view=productions&ymin=1340&ymax=1357');

    const postRev = timeline.eras.find((e) => e.id === 'post_revolution');
    expect(postRev?.stagedCount).toBe(1);
    expect(postRev?.stagings[0].titleFa).toBe('مرگ یزدگرد');
    expect(postRev?.stagings[0].venue).toBe('تئاتر شهر');

    const contemporary = timeline.eras.find((e) => e.id === 'contemporary');
    expect(contemporary?.stagedCount).toBe(1);
    expect(contemporary?.publishedCount).toBe(210);
    expect(timeline.totalStagedSolar).toBe(2);
  });
});
