import { describe, it, expect } from 'vitest';
import {
  buildEnrichmentSql,
  deduplicateMarcRecords,
  extractAuthorSurnames,
  extractDramaOnlineRecord,
  isAuthorSurnameMatch,
  matchMarcToWorks,
  normalizeAuthorName,
  normalizeEnglishTitle,
  parseCastBreakdown,
  parseDurationMinutes,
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
  it('parses binary ISO-2709 MARC records and extracts DramaOnline fields including cast and duration', () => {
    const buf = buildSyntheticMarcRecord([
      { tag: '008', val: '241107t20182018enk     o     000|d|eng|d' },
      { tag: '100', sub: { a: ['Naylor, Henry,'], e: ['author.'] } },
      { tag: '245', sub: { a: ['The Collector :'], b: ['a play /'] } },
      { tag: '264', sub: { c: ['2018.'] } },
      {
        tag: '520',
        sub: { a: ['A gripping one-act play (75 minutes) for 2 women and 1 man set in Iraq.'] },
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
    expect(record.parsed_cast).toEqual({
      cast_men: 1,
      cast_women: 2,
      cast_nonspecific: null,
      cast_total: 3,
    });
    expect(record.parsed_duration_minutes).toBe(75);
    expect(record.doi_url).toBe('https://doi.org/10.5040/9781784604417');
  });

  it('normalizes author names, surnames, and English titles cleanly', () => {
    expect(normalizeAuthorName('Shakespeare, William, 1564-1616.')).toBe('William Shakespeare');
    expect(normalizeEnglishTitle('The Seagull: A Comedy')).toBe('the seagull a comedy');
    expect(normalizeEnglishTitle('The Seagull', { stripLeadingArticle: true })).toBe('seagull');
    expect(extractAuthorSurnames('García Lorca, Federico, 1898-1936.')).toContain('lorca');
    expect(isAuthorSurnameMatch('Anton Pavlovich Chekhov', ['Anton Chekhov'])).toBe(true);
    expect(isAuthorSurnameMatch('August Strindberg', ['Florian Zeller'])).toBe(false);
  });

  it('parses structured numeric cast breakdowns accurately', () => {
    expect(parseCastBreakdown('A dark comedy for 3m, 2w.')).toEqual({
      cast_men: 3,
      cast_women: 2,
      cast_nonspecific: null,
      cast_total: 5,
    });
    expect(parseCastBreakdown('A blistering one-woman play set in London.')).toEqual({
      cast_men: 0,
      cast_women: 1,
      cast_nonspecific: null,
      cast_total: 1,
    });
    expect(parseCastBreakdown('An intimate two-hander about memory.')).toEqual({
      cast_men: null,
      cast_women: null,
      cast_nonspecific: 2,
      cast_total: 2,
    });
    expect(parseCastBreakdown('Running time 90 minutes, cast of 7.')).toEqual({
      cast_men: null,
      cast_women: null,
      cast_nonspecific: null,
      cast_total: 7,
    });
  });

  it('parses concrete duration minutes without guessing vague act labels', () => {
    expect(parseDurationMinutes('Approximate running time: 95 minutes.')).toBe(95);
    expect(parseDurationMinutes('Runs 1 hour and 45 mins without interval.')).toBe(105);
    expect(parseDurationMinutes('Duration: 1.5 hours.')).toBe(90);
    expect(parseDurationMinutes('A classic one-act drama.')).toBeNull();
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
    expect(matches[0].author_verified).toBe(false);
    expect(matches[0].approved).toBe(false); // non-exact & unverified requires editorial approval
    expect(matches[0].missing_fields).toEqual(['synopsis', 'duration_minutes']);
    expect(matches[0].enrichment.original_year).toBeNull();
  });

  it('matches non-English original_title works via work.title_en and verifies author surname', () => {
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
    expect(matches[0].author_verified).toBe(true);
    expect(matches[0].approved).toBe(true);
    expect(matches[0].matched_via_title).toBe('The Government Inspector');
    expect(matches[0].playwright_latin).toEqual(['Nikolai Gogol']);
  });

  it('rejects homonym false positives and selects the author-verified MARC record', () => {
    const marcRecords = [
      {
        title_en: 'The Father',
        author_en: 'August Strindberg',
        original_year: 1887,
        synopsis_en: 'Strindberg naturalistic tragedy.',
        subjects_en: [],
        notes_en: null,
        doi_url: null,
        source_file: 'strindberg.mrc',
      },
      {
        title_en: 'The Father',
        author_en: 'Florian Zeller',
        original_year: 2012,
        synopsis_en: 'Zeller play about dementia for 3 men and 3 women (90 minutes).',
        subjects_en: [],
        notes_en: null,
        doi_url: null,
        source_file: 'zeller.mrc',
      },
    ];

    const worksWithEditions = [
      {
        id: 'work-zeller',
        original_title: 'Le Père',
        title_en: 'The Father',
        playwright_fa: ['فلوریان زلر'],
        playwright_latin: ['Florian Zeller'],
        farsi_editions: [
          {
            id: 'ed-zeller',
            title_fa: 'پدر',
            original_year: null,
            synopsis: null,
            duration_minutes: null,
          },
        ],
      },
      {
        id: 'work-other',
        original_title: 'The Father',
        title_en: 'The Father',
        playwright_fa: ['نویسندهٔ دیگر'],
        playwright_latin: ['Unknown Playwright'],
        farsi_editions: [
          {
            id: 'ed-other',
            title_fa: 'پدر',
            original_year: null,
            synopsis: null,
            duration_minutes: null,
          },
        ],
      },
    ];

    const matches = matchMarcToWorks(marcRecords, worksWithEditions);
    expect(matches).toHaveLength(1);
    expect(matches[0].edition_id).toBe('ed-zeller');
    expect(matches[0].marc.author_en).toBe('Florian Zeller');
    expect(matches[0].author_verified).toBe(true);
    expect(matches[0].approved).toBe(true);
    expect(matches[0].enrichment.cast_men).toBe(3);
    expect(matches[0].enrichment.cast_women).toBe(3);
    expect(matches[0].enrichment.cast_total).toBe(6);
    expect(matches[0].enrichment.duration_minutes).toBe(90);
  });

  it('builds safe, idempotent, non-destructive enrichment SQL', () => {
    const validUuid = '11111111-2222-3333-4444-555555555555';
    const { sql, statementCount } = buildEnrichmentSql(
      [
        {
          approved: true,
          edition_id: validUuid,
          title_fa: 'پدر',
          enrichment: {
            synopsis_fa: "داستان مردی به نام 'آندره'.",
            original_year: 2012,
            duration_minutes: 90,
            cast_men: 3,
            cast_women: 3,
            cast_total: 6,
            dramaonline_url: 'https://doi.org/10.5040/example',
          },
        },
        {
          approved: false,
          edition_id: '22222222-2222-3333-4444-555555555555',
          title_fa: 'تأییدنشده',
          enrichment: { original_year: 2000 },
        },
        {
          approved: true,
          edition_id: 'not-a-uuid',
          title_fa: 'نامعتبر',
          enrichment: { original_year: 2000 },
        },
      ],
      { includeDoi: true }
    );

    expect(statementCount).toBe(2);
    expect(sql).toContain("''آندره''");
    expect(sql).toContain('COALESCE(original_year, 2012)');
    expect(sql).toContain('COALESCE(duration_minutes, 90)');
    expect(sql).toContain('cast_men IS NULL AND cast_women IS NULL AND cast_nonspecific IS NULL AND cast_total IS NULL');
    expect(sql).not.toContain('cast_unknown');
    expect(sql).toContain('INSERT INTO public.external_references');
    expect(sql).not.toContain('22222222-2222-3333-4444-555555555555');
    expect(sql).not.toContain('not-a-uuid');
  });

  it('sanitizes newline characters in SQL comments and ignores out-of-range years', () => {
    const validUuid = '33333333-2222-3333-4444-555555555555';
    const { sql, statementCount } = buildEnrichmentSql([
      {
        approved: true,
        edition_id: validUuid,
        title_fa: "عنوان\nDROP TABLE public.works;--",
        enrichment: {
          original_year: 0,
          duration_minutes: 85,
        },
      },
    ]);

    expect(statementCount).toBe(1);
    expect(sql).toContain('-- عنوان DROP TABLE public.works;--');
    expect(sql).not.toContain('\nDROP TABLE');
    expect(sql).not.toContain('original_year');
    expect(sql).toContain('COALESCE(duration_minutes, 85)');
  });
});
