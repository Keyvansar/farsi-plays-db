import { describe, it, expect } from 'vitest';
import {
  deduplicateMarcRecords,
  extractDramaOnlineRecord,
  matchMarcToWorks,
  normalizeAuthorName,
  normalizeEnglishTitle,
  parseMarcBuffer,
} from './mrcParser.mjs';

/**
 * Helper to synthesize a valid ISO-2709 binary MARC21 record buffer for tests.
 */
function buildSyntheticMarcRecord(fields) {
  const fieldBuffers = [];
  const directoryEntries = [];
  let offset = 0;

  for (const field of fields) {
    let payload;
    if (field.val !== undefined) {
      payload = Buffer.from(`${field.val}\x1e`, 'utf8');
    } else {
      const subs = Object.entries(field.sub)
        .flatMap(([code, vals]) => vals.map((v) => `\x1f${code}${v}`))
        .join('');
      payload = Buffer.from(`  ${subs}\x1e`, 'utf8');
    }

    const lenStr = String(payload.length).padStart(4, '0');
    const offStr = String(offset).padStart(5, '0');
    directoryEntries.push(Buffer.from(`${field.tag}${lenStr}${offStr}`, 'ascii'));
    fieldBuffers.push(payload);
    offset += payload.length;
  }

  const dirBuf = Buffer.concat([...directoryEntries, Buffer.from('\x1e', 'ascii')]);
  const dataBuf = Buffer.concat([...fieldBuffers, Buffer.from('\x1d', 'ascii')]);
  const baseAddr = 24 + dirBuf.length;
  const totalLen = baseAddr + dataBuf.length;

  const leader =
    String(totalLen).padStart(5, '0') +
    'nam a22' +
    String(baseAddr).padStart(5, '0') +
    '4500   ';

  return Buffer.concat([Buffer.from(leader.slice(0, 24), 'ascii'), dirBuf, dataBuf]);
}

describe('mrcParser', () => {
  it('parses binary ISO-2709 MARC records and extracts DramaOnline fields', () => {
    const buf = buildSyntheticMarcRecord([
      { tag: '008', val: '241107t20182018enk     o     000|d|eng|d' },
      { tag: '100', sub: { a: ['Naylor, Henry,'], e: ['author.'] } },
      { tag: '245', sub: { a: ['The Collector :'], b: ['a play /'] } },
      { tag: '264', sub: { c: ['2018.'] } },
      {
        tag: '520',
        sub: { a: ['A gripping one-act play for 2 women and 1 man set in Iraq.'] },
      },
      { tag: '650', sub: { a: ['English drama', 'Iraq War, 2003-2011.'] } },
      { tag: '655', sub: { a: ['Drama.', 'Political plays.'] } },
      { tag: '856', sub: { u: ['https://doi.org/10.5040/9781784604417'] } },
    ]);

    const parsed = parseMarcBuffer(buf);
    expect(parsed).toHaveLength(1);

    const record = extractDramaOnlineRecord(parsed[0], 'sample.mrc');
    expect(record.title_en).toBe('The Collector');
    expect(record.subtitle_en).toBe('a play');
    expect(record.author_en).toBe('Henry Naylor');
    expect(record.original_year).toBe(2018);
    expect(record.synopsis_en).toContain('one-act play');
    expect(record.subjects_en).toEqual(['Iraq War, 2003-2011', 'Political plays']);
    expect(record.cast_hint).toContain('2 women');
    expect(record.duration_hint).toBe('one-act');
    expect(record.doi_url).toBe('https://doi.org/10.5040/9781784604417');
  });

  it('normalizes author names and English titles cleanly', () => {
    expect(normalizeAuthorName('Shakespeare, William, 1564-1616.')).toBe('William Shakespeare');
    expect(normalizeEnglishTitle('The Seagull: A Comedy')).toBe('the seagull a comedy');
    expect(normalizeEnglishTitle('The Seagull', { stripLeadingArticle: true })).toBe('seagull');
  });

  it('deduplicates regional copies keeping the richest record', () => {
    const deduped = deduplicateMarcRecords([
      {
        title_en: 'Hamlet',
        author_en: 'William Shakespeare',
        original_year: 1603,
        synopsis_en: null,
        subjects_en: [],
        notes_en: null,
        doi_url: null,
        source_file: 'ROW.mrc',
      },
      {
        title_en: 'Hamlet',
        author_en: 'William Shakespeare',
        original_year: 1603,
        synopsis_en: 'The tragedy of the Prince of Denmark.',
        subjects_en: ['Tragedies'],
        notes_en: null,
        doi_url: 'https://doi.org/10.5040/example',
        source_file: 'US-CA.mrc',
      },
    ]);

    expect(deduped).toHaveLength(1);
    expect(deduped[0].synopsis_en).toBe('The tragedy of the Prince of Denmark.');
    expect(deduped[0].source_file).toBe('US-CA.mrc');
  });

  it('matches strictly against existing DB works and only lists empty fields', () => {
    const marcRecords = [
      {
        title_en: 'The Collector',
        author_en: 'Henry Naylor',
        original_year: 2018,
        synopsis_en: 'An intense play.',
        subjects_en: ['War'],
        notes_en: null,
        doi_url: 'https://doi.org/10.5040/1',
        cast_hint: null,
        duration_hint: 'one-act',
        source_file: 'nhb.mrc',
      },
      {
        title_en: 'Unmatched New Play',
        author_en: 'Someone Else',
        original_year: 2022,
        synopsis_en: 'Should never be proposed as a new insert.',
        subjects_en: [],
        notes_en: null,
        doi_url: null,
        cast_hint: null,
        duration_hint: null,
        source_file: 'nhb.mrc',
      },
    ];

    const worksWithEditions = [
      {
        id: 'work-1',
        original_title: 'Collector',
        playwright_fa: ['هنری نیلور'],
        farsi_editions: [
          {
            id: 'ed-1',
            title_fa: 'کلکسیونر',
            original_year: 2018, // already filled -> must NOT be in missing_fields
            synopsis: null, // empty -> should be in missing_fields
            duration_minutes: null,
          },
        ],
      },
    ];

    const matches = matchMarcToWorks(marcRecords, worksWithEditions);
    expect(matches).toHaveLength(1);
    expect(matches[0].edition_id).toBe('ed-1');
    expect(matches[0].match_confidence).toBe('article_normalized');
    expect(matches[0].approved).toBe(false); // non-exact requires editorial approval
    expect(matches[0].missing_fields).toEqual(['synopsis', 'duration_minutes']);
    expect(matches[0].enrichment.original_year).toBeNull();
  });

  it('matches non-English original_title works via work.title_en', () => {
    const marcRecords = [
      {
        title_en: 'The Government Inspector',
        author_en: 'Nikolai Gogol',
        original_year: 2014,
        synopsis_en: 'A satirical comedy of mistaken identity.',
        subjects_en: [],
        notes_en: null,
        doi_url: null,
        cast_hint: null,
        duration_hint: null,
        source_file: 'nhb.mrc',
      },
    ];

    const worksWithEditions = [
      {
        id: 'work-gogol',
        original_title: 'Ревизор',
        title_en: 'The Government Inspector',
        playwright_fa: ['نیکلای واسیلیویچ گوگول'],
        playwright_latin: ['Nikolai Gogol'],
        farsi_editions: [
          {
            id: 'ed-gogol',
            title_fa: 'بازرس',
            original_year: null,
            synopsis: null,
            duration_minutes: null,
          },
        ],
      },
    ];

    const matches = matchMarcToWorks(marcRecords, worksWithEditions);
    expect(matches).toHaveLength(1);
    expect(matches[0].match_confidence).toBe('exact');
    expect(matches[0].matched_via_title).toBe('The Government Inspector');
    expect(matches[0].playwright_latin).toEqual(['Nikolai Gogol']);
  });
});
