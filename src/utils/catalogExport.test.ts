import { describe, expect, it } from 'vitest';
import {
  EXPORT_MAX_ROWS,
  buildExportFilename,
  buildJsonExportPayload,
  editionToExportRow,
  escapeCsvCell,
  serializeToCsv,
} from './catalogExport';
import { defaultFilters } from '../hooks/useSearch';
import type { Edition } from '../types';

const sampleEdition: Edition = {
  id: 'ed-1',
  work_id: 'w-1',
  title_fa: 'مرگ یزدگرد',
  publisher: 'انتشارات روشنگران و مطالعات زنان',
  publication_status: 'published',
  publication_year_solar: 1358,
  publication_year_gregorian: null,
  original_year: 1358,
  original_year_calendar: 'solar',
  page_count: 88,
  isbn: '978-964-5512-00-0',
  synopsis: 'در آسیابی متروک، «آسیابان» از سرنوشت شاه سخن می‌گوید.',
  cast_men: 4,
  cast_women: 2,
  cast_nonspecific: 0,
  cast_total: 6,
  duration_minutes: 90,
  cast_age_groups: ['young_adult', 'middle_aged'],
  is_in_collection: false,
  collection_title: null,
  translator_fa: [],
  translator_latin: [],
  is_verified: true,
  flag_count: 0,
  work_edition_count: 3,
  matched_edition_count: 2,
  works: {
    id: 'w-1',
    original_title: null,
    title_en: 'Death of Yazdgerd',
    playwright_fa: ['بهرام بیضایی'],
    playwright_latin: ['Bahram Beyzaie'],
    source_language: 'fa',
    alternative_titles: [],
  },
  edition_tags: [
    { taxonomy_id: 't-1', taxonomy: { id: 't-1', label_fa: 'تراژدی' } },
  ],
  external_references: [{ url: 'https://example.com/play', ref_type: 'ebook' }],
};

describe('catalogExport', () => {
  it('neutralizes spreadsheet formula-injection prefixes and escapes RFC 4180 quotes/commas', () => {
    expect(escapeCsvCell('=SUM(A1:A5)')).toBe("'=SUM(A1:A5)");
    expect(escapeCsvCell('+1+1')).toBe("'+1+1");
    expect(escapeCsvCell('-cmd|"/C calc"')).toBe(`"'-cmd|""/C calc"""`);
    expect(escapeCsvCell('@IMPORT("evil")')).toBe(`"'@IMPORT(""evil"")"`);
    expect(escapeCsvCell('\t=1+1')).toBe("'\t=1+1");
    expect(escapeCsvCell(' =SUM(A1:A5)')).toBe("' =SUM(A1:A5)");
    expect(escapeCsvCell('\n+1+1')).toBe(`"'\n+1+1"`);
    expect(escapeCsvCell('سلام, دنیا')).toBe('"سلام, دنیا"');
    expect(escapeCsvCell(1358)).toBe('1358');
    expect(escapeCsvCell(null)).toBe('');
  });

  it('prepends UTF-8 BOM and uses CRLF line endings for Excel compatibility', () => {
    const csv = serializeToCsv(
      [
        { key: 'title_fa', label: 'عنوان' },
        { key: 'year', label: 'سال' },
      ],
      [{ title_fa: 'مرگ یزدگرد', year: 1358 }]
    );

    expect(csv.startsWith('\uFEFF')).toBe(true);
    expect(csv).toBe('\uFEFFعنوان,سال\r\nمرگ یزدگرد,1358\r\n');
  });

  it('maps editions cleanly including work_edition_count, matched_edition_count, and written year', () => {
    const row = editionToExportRow(sampleEdition);
    expect(row.title_fa).toBe('مرگ یزدگرد');
    expect(row.playwright_fa).toBe('بهرام بیضایی');
    expect(row.playwright_latin).toBe('Bahram Beyzaie');
    expect(row.written_year).toBe('1358 ش');
    expect(row.work_edition_count).toBe(3);
    expect(row.matched_edition_count).toBe(2);
    expect(row.tags).toBe('تراژدی');
    expect(row.is_verified).toBe('بله');
  });

  it('wraps JSON exports in a structured research envelope with truncation metadata', () => {
    const envelope = buildJsonExportPayload({
      viewMode: 'editions',
      groupByWork: true,
      searchTerm: 'بیضایی',
      searchScope: 'author',
      filters: { ...defaultFilters, monologueOnly: true },
      sortBy: 'newest',
      totalMatching: 1500,
      items: [sampleEdition],
      exportedAt: '2026-12-14T20:00:00.000Z',
    });

    expect(envelope.grouped_by_work).toBe(true);
    expect(envelope.max_rows_cap).toBe(EXPORT_MAX_ROWS);
    expect(envelope.truncated).toBe(true);
    expect(envelope.exported_count).toBe(1);
    expect(envelope.filters).toEqual({ monologueOnly: true });
    expect(envelope.items).toHaveLength(1);
  });

  it('generates clean view-aware filenames', () => {
    const d = new Date('2026-12-14T12:00:00Z');
    expect(buildExportFilename('editions', false, 'csv', d)).toBe('farsi-plays-plays-2026-12-14.csv');
    expect(buildExportFilename('editions', true, 'json', d)).toBe('farsi-plays-works-2026-12-14.json');
    expect(buildExportFilename('books', false, 'csv', d)).toBe('farsi-plays-books-2026-12-14.csv');
    expect(buildExportFilename('productions', false, 'json', d)).toBe('farsi-plays-productions-2026-12-14.json');
  });
});
