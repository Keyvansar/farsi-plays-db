import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  canonicalizePublisher as tsCanonicalizePublisher,
  normalizeFarsi as tsNormalizeFarsi,
  normalizeFarsiCompactKey as tsNormalizeFarsiCompactKey,
  normalizeFarsiSearchKey as tsNormalizeFarsiSearchKey,
  normalizePublisherKey as tsNormalizePublisherKey,
  standardizePersianSpelling as tsStandardizePersianSpelling,
} from '../../src/utils/textUtils';
import {
  assertSafeApplyTarget,
  detectLinkedProjectRef,
  KNOWN_PRODUCTION_PROJECT_REF,
  parseSupabaseCliJson,
} from './catalog-import.mjs';
import {
  canonicalizePublisher,
  normalizeFarsi,
  normalizeFarsiCompactKey,
  normalizeFarsiSearchKey,
  normalizeIsbn,
  normalizePublisherKey,
  parseNamesArray,
  standardizePersianSpelling,
  trigramSimilarity,
} from './normalize.mjs';
import { planImportBatch, sqlLiteral, sqlWorkLocator } from './planner.mjs';
import { parseBatchInput } from './schema.mjs';

const NORMALIZE_SAMPLES = [
  'موسسه فرهنگی و هنری انتشارات قطره',
  'خانه ی برناردا آلبا',
  'خانه‌ی عروسک',
  'خانۀ خرس‌ها',
  'جستجو و گفتگو دربارهٔ تاتر',
  'مساله مسوول هیات و رییس',
  'تاییدیه تاثیرگذار مولفان تالیفات',
  'کتاب‌خانه نمایش‌نامه فیلم‌نامه روز‌نامه',
  'زندگینامه‌نویسی',
  'يادداشت كوتاه مدرسة هنر',
  'اجرا‌نشده در تئاتر',
  'لطفا مثلا دقیقا حتما',
  'به خانه که رسید نه چه سه',
  'روشنگران و مطالعات زبان',
  'شرکت انتشارات علمی فرهنگی',
  'هنوز/قطره',
  'نشر نو',
  'افکار و نشر تجربه',
  'کتاب‌خانه ابن سینا',
  'سورهٔ مهر',
  'اندیشه سازان',
  'فرزان',
  'نیلا',
  'بیدگل',
  'چشمه',
  'سازمان نشر هنر شیراز',
];

function makeSnapshot() {
  return {
    works: [
      {
        id: 'w-1',
        original_title: 'Death of a Salesman',
        title_en: 'Death of a Salesman',
        source_language: 'en',
        playwright_fa: ['آرتور میلر'],
        playwright_latin: ['Arthur Miller'],
        alternative_titles: ['مرگ یک دست‌فروش'],
        written_year: 1949,
        written_year_calendar: 'gregorian',
      },
      {
        id: 'w-2',
        original_title: null,
        title_en: null,
        source_language: 'fa',
        playwright_fa: ['بهرام بیضایی'],
        playwright_latin: ['Bahram Beyzaie'],
        alternative_titles: [],
        written_year: null,
        written_year_calendar: null,
      },
    ],
    books: [
      {
        id: 'b-1',
        title_fa: 'مرگ فروشنده',
        publisher: 'نشر قطره',
        isbn: '9789643411234',
        publication_year_solar: 1388,
        total_page_count: 160,
        is_collection: false,
      },
    ],
    farsi_editions: [
      {
        id: 'e-1',
        work_id: 'w-1',
        book_id: 'b-1',
        title_fa: 'مرگ فروشنده',
        translator_fa: ['عطاالله نوریان'],
        translator_latin: [],
        publisher: 'نشر قطره',
        isbn: '9789643411234',
        publication_year_solar: 1388,
        page_count: 160,
        synopsis: null,
        cast_men: 8,
        cast_women: 5,
        cast_nonspecific: 0,
        cast_total: 13,
        duration_minutes: null,
        is_verified: true,
        is_in_collection: false,
      },
      {
        id: 'e-2',
        work_id: 'w-2',
        book_id: 'b-2',
        title_fa: 'مرگ یزدگرد',
        translator_fa: [],
        translator_latin: [],
        publisher: 'انتشارات روشنگران و مطالعات زنان',
        isbn: '9789646751000',
        publication_year_solar: 1378,
        page_count: 96,
        synopsis: 'خلاصه تاییدشده توسط ویراستار',
        cast_men: null,
        cast_women: null,
        cast_nonspecific: null,
        cast_total: null,
        duration_minutes: null,
        is_verified: true,
        is_in_collection: false,
      },
    ],
    taxonomy: [
      { id: 't-1', label_fa: 'تراژدی', category: 'genre', is_approved: true },
      { id: 't-2', label_fa: 'تاریخی', category: 'theme', is_approved: true },
      { id: 't-3', label_fa: 'برچسب تاییدنشده', category: 'theme', is_approved: false },
      { id: 't-4', label_fa: 'اقتباس', category: 'user_tag', is_approved: true },
    ],
    edition_tags: [{ farsi_edition_id: 'e-1', taxonomy_id: 't-1' }],
    external_references: [
      { farsi_edition_id: 'e-1', url: 'https://example.com/existing-ref', ref_type: 'article' },
    ],
    person_profiles: [
      {
        person_name: 'بهرام بیضایی',
        person_name_norm: 'بهرام بیضایی',
        role: 'playwright',
        bio: 'زندگی‌نامه موجود',
        birth_year: '1317',
        death_year: null,
        nationality: null,
        latin_name: 'Bahram Beyzaie',
        wikipedia_url: null,
        website_url: null,
        awards: null,
        aliases: [],
      },
    ],
    publisher_profiles: [
      {
        publisher_name: 'نشر قطره',
        publisher_name_norm: 'نشر قطره',
        description: 'ناشر تخصصی تئاتر',
        city: 'تهران',
        founded_year: '1367',
        website_url: null,
      },
    ],
    productions: [],
  };
}

describe('normalize.mjs parity with src/utils/textUtils.ts', () => {
  it('matches all core normalization & publisher canonicalization functions exactly', () => {
    for (const sample of NORMALIZE_SAMPLES) {
      expect(normalizeFarsi(sample)).toBe(tsNormalizeFarsi(sample));
      expect(standardizePersianSpelling(sample)).toBe(tsStandardizePersianSpelling(sample));
      expect(normalizeFarsiSearchKey(sample)).toBe(tsNormalizeFarsiSearchKey(sample));
      expect(normalizeFarsiCompactKey(sample)).toBe(tsNormalizeFarsiCompactKey(sample));
      expect(normalizePublisherKey(sample)).toBe(tsNormalizePublisherKey(sample));
      expect(canonicalizePublisher(sample)).toBe(tsCanonicalizePublisher(sample));
    }
  });

  it('normalizes ISBNs, names preserving in-word hyphens, and computes pg_trgm similarity', () => {
    expect(normalizeIsbn('۹۷۸-۹۶۴-۳۴۱-۱۲۳-۴')).toBe('9789643411234');
    expect(normalizeIsbn('0-306-40615-x')).toBe('030640615X');
    expect(normalizeIsbn('12345')).toBe('');

    expect(parseNamesArray('ژان-پل سارتر، سيمون دوبووار - ژان-پل سارتر')).toEqual([
      'ژان-پل سارتر',
      'سیمون دوبووار',
    ]);

    expect(trigramSimilarity('مرگ یزدگرد', 'مرگ یزدگرد')).toBe(1);
    expect(trigramSimilarity('مرگ یزدگرد', 'مرگ یزدگرد بزرگ')).toBeGreaterThanOrEqual(0.7);
    expect(trigramSimilarity('مرگ یزدگرد', 'باغ آلبالو')).toBeLessThan(0.3);
  });
});

describe('schema.mjs parseBatchInput', () => {
  it('rejects forbidden contributor PII keys anywhere in JSON or JSONL', () => {
    const jsonRes = parseBatchInput(
      JSON.stringify({
        batch_id: '2026-12-pii-test',
        source_name: 'Test',
        edition_enrichments: [
          {
            match: { title_fa: 'مرگ فروشنده', playwright_fa: ['آرتور میلر'] },
            fields: { synopsis: 'خلاصه', submitter_email: 'user@example.com' },
          },
        ],
      }),
      'pii.json'
    );
    expect(jsonRes.ok).toBe(false);
    expect(jsonRes.errors.join(' ')).toMatch(/PII/i);

    const jsonlRes = parseBatchInput(
      JSON.stringify({
        record_type: 'catalog_entry',
        title_fa: 'تست',
        playwright_fa: ['نویسنده'],
        submitted_by: '00000000-0000-4000-8000-000000000001',
      }),
      'pii.jsonl',
      { batchId: '2026-12-jsonl-pii', sourceName: 'Test' }
    );
    expect(jsonlRes.ok).toBe(false);
    expect(jsonlRes.errors.join(' ')).toMatch(/PII/i);
  });

  it('parses valid JSONL records and canonicalizes Persian spelling & publishers', () => {
    const jsonl = [
      JSON.stringify({
        record_type: 'publisher_profile',
        publisher_name: 'روشنگران و مطالعات زبان',
        website_url: 'https://roshangaran.ir',
      }),
      JSON.stringify({
        record_type: 'person_profile',
        person_name: 'يوسف باپيری',
        role: 'director',
        birth_year: '۱۳۶۴',
      }),
    ].join('\n');

    const res = parseBatchInput(jsonl, 'test.jsonl', {
      batchId: '2026-12-jsonl-ok',
      sourceName: 'Manual Test',
    });
    expect(res.ok).toBe(true);
    expect(res.batch.publisher_profiles[0].publisher_name).toBe('انتشارات روشنگران و مطالعات زنان');
    expect(res.batch.person_profiles[0].person_name).toBe('یوسف باپیری');
    expect(res.batch.person_profiles[0].birth_year).toBe('1364');
  });

  it('rejects invalid URLs, out-of-range years, and unsupported person roles', () => {
    const res = parseBatchInput(
      JSON.stringify({
        batch_id: '2026-12-invalid',
        source_name: 'Test',
        person_profiles: [
          {
            person_name: 'نام تست',
            role: 'actor',
            wikipedia_url: 'javascript:alert(1)',
          },
        ],
        catalog_entries: [
          {
            title_fa: 'تست',
            playwright_fa: ['نویسنده'],
            publication_year_solar: 999,
          },
        ],
      }),
      'invalid.json'
    );
    expect(res.ok).toBe(false);
    expect(res.errors.length).toBeGreaterThanOrEqual(3);
  });
});

describe('planner.mjs planImportBatch', () => {
  it('enforces COALESCE fill-empty-only, normalized keys, tag approval, and idempotency', () => {
    const snapshot = makeSnapshot();
    const raw = {
      batch_id: '2026-12-plan-test',
      source_name: "Eugene O'Neill Archive",
      source_url: 'https://example.com/archive',
      publisher_profiles: [
        {
          publisher_name: 'قطره',
          description: 'توضیح جدید که نباید جایگزین شود',
          website_url: 'https://ghatreh.ir',
        },
      ],
      person_profiles: [
        {
          person_name: 'بهرام بیضایی',
          role: 'playwright',
          bio: 'بیو جدید که نباید جایگزین شود',
          nationality: 'ایرانی',
        },
      ],
      edition_enrichments: [
        {
          match: {
            title_fa: 'مرگ فروشنده',
            playwright_fa: ['آرتور میلر'],
            publisher: 'قطره',
          },
          fields: {
            synopsis: 'داستان ویلی لومن',
            duration_minutes: 135,
            cast_total: 99, // must NOT overwrite existing 13
            tags: ['تراژدی', 'تاریخی', 'برچسب تاییدنشده'],
            external_references: [
              { url: 'https://example.com/existing-ref', ref_type: 'article' },
              { url: 'https://example.com/new-ref', ref_type: 'review', title: "Critic's note" },
            ],
          },
        },
      ],
      catalog_entries: [
        {
          title_fa: 'سفر دراز روز در شب',
          playwright_fa: ['یوجین اونیل'],
          playwright_latin: ["Eugene O'Neill"],
          source_language: 'en',
          original_title: "Long Day's Journey into Night",
          publisher: 'نشر چشمه',
          tags: ['تراژدی'],
        },
        {
          title_fa: 'مرگ یزدگرد بزرگ', // near-duplicate of existing مرگ یزدگرد by بهرام بیضایی
          playwright_fa: ['بهرام بیضایی'],
          source_language: 'fa',
        },
      ],
      productions: [
        {
          match: { title_fa: 'مرگ فروشنده', playwright_fa: ['آرتور میلر'], publisher: 'نشر قطره' },
          director_fa: ['نادر برهانی‌مرند'],
          venue: 'تئاتر شهر',
          city: 'تهران',
          year_solar: 1385,
          is_premiere: true,
        },
      ],
    };

    const parsed = parseBatchInput(JSON.stringify(raw), 'test.json');
    expect(parsed.ok).toBe(true);

    const plan = planImportBatch(parsed.batch, snapshot, {
      mode: 'dry-run',
      importedAt: '2026-12-25T17:30:00Z',
    });

    // Counts
    expect(plan.summary.upserted_publishers).toBe(1);
    expect(plan.summary.upserted_people).toBe(1);
    expect(plan.summary.enriched_editions).toBe(1);
    expect(plan.summary.inserted_works).toBe(1);
    expect(plan.summary.inserted_books).toBe(1);
    expect(plan.summary.inserted_editions).toBe(1);
    expect(plan.summary.inserted_productions).toBe(1);
    expect(plan.summary.flagged_ambiguous).toBe(1);
    expect(plan.summary.overwritten_field_count).toBe(0);
    expect(plan.summary.warning_count).toBe(1); // unapproved tag skipped
    expect(plan.flaggedAmbiguous[0].incoming_title).toBe('مرگ یزدگرد بزرگ');

    // No hardcoded snapshot UUIDs appear in generated SQL
    expect(plan.sql).not.toContain("'w-1'");
    expect(plan.sql).not.toContain("'e-1'");
    expect(plan.sql).not.toContain("'b-1'");
    expect(plan.sql).not.toContain("'t-1'");

    // SQL safely escapes apostrophes
    expect(plan.sql).toContain("Eugene O''Neill");
    expect(plan.sql).toContain("Long Day''s Journey into Night");
    expect(plan.sql).toContain("Critic''s note");
    expect(sqlLiteral("It's")).toBe("'It''s'");

    // Second run against the post-apply DB snapshot is a pure no-op
    const postApply = structuredClone(snapshot);
    postApply.works.push({
      id: 'w-3',
      original_title: "Long Day's Journey into Night",
      title_en: null,
      source_language: 'en',
      playwright_fa: ['یوجین اونیل'],
      playwright_latin: ["Eugene O'Neill"],
      alternative_titles: [],
      written_year: null,
      written_year_calendar: null,
    });
    postApply.books.push({
      id: 'b-3',
      title_fa: 'سفر دراز روز در شب',
      publisher: 'نشر چشمه',
      isbn: null,
      publication_year_solar: null,
      total_page_count: null,
      is_collection: false,
    });
    postApply.farsi_editions.push({
      id: 'e-3',
      work_id: 'w-3',
      book_id: 'b-3',
      title_fa: 'سفر دراز روز در شب',
      translator_fa: [],
      translator_latin: [],
      publisher: 'نشر چشمه',
      isbn: null,
      publication_year_solar: null,
      page_count: null,
      synopsis: null,
      cast_men: null,
      cast_women: null,
      cast_nonspecific: null,
      cast_total: null,
      duration_minutes: null,
      is_verified: false,
      is_in_collection: false,
    });
    postApply.edition_tags.push({ farsi_edition_id: 'e-3', taxonomy_id: 't-1' });
    postApply.external_references.push({
      farsi_edition_id: 'e-3',
      url: 'https://example.com/archive',
      ref_type: 'other',
    });
    // Also reflect enriched rows from run 1
    postApply.publisher_profiles[0].website_url = 'https://ghatreh.ir';
    postApply.person_profiles[0].nationality = 'ایرانی';
    postApply.farsi_editions[0].synopsis = 'داستان ویلی لومن';
    postApply.farsi_editions[0].duration_minutes = 135;
    postApply.edition_tags.push({ farsi_edition_id: 'e-1', taxonomy_id: 't-2' });
    postApply.external_references.push(
      { farsi_edition_id: 'e-1', url: 'https://example.com/new-ref', ref_type: 'review' },
      { farsi_edition_id: 'e-1', url: 'https://example.com/archive', ref_type: 'other' }
    );
    postApply.productions.push({
      id: 'pr-1',
      work_id: 'w-1',
      farsi_edition_id: 'e-1',
      director_fa: ['نادر برهانی‌مرند'],
      venue: 'تئاتر شهر',
      city: 'تهران',
      year_solar: 1385,
      festival: null,
    });

    const rerun = planImportBatch(
      { ...parsed.batch, catalog_entries: [parsed.batch.catalog_entries[0]] },
      postApply,
      { mode: 'dry-run' }
    );
    expect(rerun.summary.inserted_works).toBe(0);
    expect(rerun.summary.inserted_books).toBe(0);
    expect(rerun.summary.inserted_editions).toBe(0);
    expect(rerun.summary.enriched_editions).toBe(0);
    expect(rerun.summary.upserted_people).toBe(0);
    expect(rerun.summary.upserted_publishers).toBe(0);
    expect(rerun.summary.inserted_productions).toBe(0);
    expect(rerun.statementCount).toBe(0);
  });

  it('supports explicit --overwrite-fields allowlist with audit logging and rejects disallowed fields', () => {
    const snapshot = makeSnapshot();
    const parsed = parseBatchInput(
      JSON.stringify({
        batch_id: '2026-12-overwrite-test',
        source_name: 'Editor Verified',
        edition_enrichments: [
          {
            match: { title_fa: 'مرگ یزدگرد', playwright_fa: ['بهرام بیضایی'] },
            fields: { synopsis: 'خلاصه اصلاح‌شده' },
          },
        ],
      }),
      'ow.json'
    );
    expect(parsed.ok).toBe(true);

    const plan = planImportBatch(parsed.batch, snapshot, { overwriteFields: ['synopsis'] });
    expect(plan.summary.overwritten_field_count).toBe(1);
    expect(plan.overwriteAudit[0]).toMatchObject({
      table: 'farsi_editions',
      field: 'synopsis',
      previous: 'خلاصه تاییدشده توسط ویراستار',
      incoming: 'خلاصه اصلاح‌شده',
    });
    expect(plan.markdownReport).toContain('Overwritten Non-Null Fields Audit');

    expect(() =>
      planImportBatch(parsed.batch, makeSnapshot(), { overwriteFields: ['is_verified'] })
    ).toThrow(/OVERWRITABLE_FIELDS_ALLOWLIST/);
  });

  it('flags ambiguous multiple editions when edition-specific biblio fields lack disambiguator', () => {
    const snapshot = makeSnapshot();
    snapshot.farsi_editions.push({
      ...snapshot.farsi_editions[0],
      id: 'e-1b',
      publisher: 'نشر چشمه',
      translator_fa: ['مترجم دوم'],
      isbn: null,
      page_count: null,
    });
    const parsed = parseBatchInput(
      JSON.stringify({
        batch_id: '2026-12-multi-ed',
        source_name: 'Test',
        edition_enrichments: [
          {
            match: { title_fa: 'مرگ فروشنده', playwright_fa: ['آرتور میلر'] },
            fields: { page_count: 180 },
          },
        ],
      }),
      'multi.json'
    );
    const plan = planImportBatch(parsed.batch, snapshot);
    expect(plan.summary.flagged_ambiguous).toBe(1);
    expect(plan.statementCount).toBe(0);
  });
  it('omits fe.title_fa filter for scope=work enrichments so alternate-titled sibling editions are updated and tagged', () => {
    const snapshot = makeSnapshot();
    snapshot.farsi_editions.push({
      ...snapshot.farsi_editions[0],
      id: 'e-1-alt',
      title_fa: 'مرگ یک دست‌فروش',
      publisher: 'نشر چشمه',
      translator_fa: ['مترجم دوم'],
      isbn: null,
      synopsis: null,
      cast_total: null,
    });
    const parsed = parseBatchInput(
      JSON.stringify({
        batch_id: '2026-12-work-scope',
        source_name: 'Editorial Tags',
        edition_enrichments: [
          {
            scope: 'work',
            match: {
              title_fa: 'مرگ فروشنده',
              playwright_fa: ['آرتور میلر'],
              original_title: 'Death of a Salesman',
            },
            fields: {
              synopsis: 'خلاصه مشترک اثر',
              tags: ['تاریخی'],
            },
          },
        ],
      }),
      'work-scope.json'
    );
    expect(parsed.ok).toBe(true);
    const plan = planImportBatch(parsed.batch, snapshot);
    expect(plan.summary.enriched_editions).toBe(2);
    expect(plan.summary.inserted_tags).toBe(2);
    const edUpdateSql = plan.statements.find((s) => s.startsWith('UPDATE public.farsi_editions'));
    const tagInsertSql = plan.statements.find((s) => s.startsWith('INSERT INTO public.edition_tags'));
    expect(edUpdateSql).toBeDefined();
    expect(tagInsertSql).toBeDefined();
    expect(edUpdateSql).not.toContain('public.normalize_farsi_search_key(fe.title_fa)');
    expect(tagInsertSql).not.toContain('public.normalize_farsi_search_key(fe.title_fa)');
  });

  it('scopes book lookups by publication_status for null-publisher staged_unpublished entries', () => {
    const snapshot = makeSnapshot();
    snapshot.books.push({
      id: 'b-pub',
      title_fa: 'نمایش تازه',
      publisher: null,
      isbn: null,
      publication_year_solar: null,
      total_page_count: null,
      is_collection: false,
      publication_status: 'published',
    });
    const parsed = parseBatchInput(
      JSON.stringify({
        batch_id: '2026-12-staged-book',
        source_name: 'Stage Archive',
        catalog_entries: [
          {
            title_fa: 'نمایش تازه',
            playwright_fa: ['حسین کیانی'],
            source_language: 'fa',
            publication_status: 'staged_unpublished',
          },
        ],
      }),
      'staged.json'
    );
    expect(parsed.ok).toBe(true);
    const plan = planImportBatch(parsed.batch, snapshot);
    expect(plan.summary.inserted_books).toBe(1);
    expect(plan.sql).toContain("b.publication_status = 'staged_unpublished'");
    expect(plan.sql).toContain("COALESCE(public.normalize_publisher_key(b.publisher), '') = ''");
  });

  it('rejects translated/non-Farsi entries while accepting Iranian-authored Persian adaptations when farsiOnlyProductions=true', () => {
    const snapshot = makeSnapshot();
    const parsed = parseBatchInput(
      JSON.stringify({
        batch_id: '2026-12-farsi-only',
        source_name: 'Stage 3B Test',
        catalog_entries: [
          {
            title_fa: 'نمایش ترجمه‌شده',
            playwright_fa: ['هارولد پینتر'],
            translator_fa: ['مترجم تست'],
            source_language: 'en',
            publication_status: 'staged_unpublished',
          },
          {
            title_fa: 'نمایش فارسی اصیل',
            playwright_fa: ['حسین کیانی'],
            source_language: 'fa',
            publication_status: 'staged_unpublished',
          },
          {
            title_fa: 'هملت در تهران',
            playwright_fa: ['محمد چرمشیر'],
            source_language: 'fa',
            translator_fa: [],
            publication_status: 'staged_unpublished',
            synopsis: 'اقتباس آزاد از نمایشنامه «هملت» اثر ویلیام شکسپیر',
            tags: ['اقتباس'],
          },
        ],
        productions: [
          {
            match: { title_fa: 'مرگ فروشنده', playwright_fa: ['آرتور میلر'] },
            director_fa: ['کارگردان تست'],
            year_solar: 1398,
          },
          {
            match: { title_fa: 'مرگ یزدگرد', playwright_fa: ['بهرام بیضایی'] },
            director_fa: ['بهرام بیضایی'],
            year_solar: 1358,
          },
          {
            match: { title_fa: 'هملت در تهران', playwright_fa: ['محمد چرمشیر'] },
            director_fa: ['آتیلا پسیانی'],
            year_solar: 1392,
            city: 'تهران',
          },
        ],
      }),
      'farsi-only.json'
    );
    expect(parsed.ok).toBe(true);
    const plan = planImportBatch(parsed.batch, snapshot, { farsiOnlyProductions: true });
    expect(plan.summary.rejected_non_farsi).toBe(2);
    expect(plan.summary.inserted_editions).toBe(2);
    expect(plan.summary.inserted_productions).toBe(2);
    expect(plan.markdownReport).toContain('Rejected non-Farsi/translated');
    expect(plan.sql).not.toContain('نمایش ترجمه‌شده');
    expect(plan.sql).toContain('نمایش فارسی اصیل');
    expect(plan.sql).toContain('هملت در تهران');
  });

  it('routes cross-playwright homonyms to review by default but inserts them with acceptDistinct=true', () => {
    const snapshot = makeSnapshot();
    const entry = {
      title_fa: 'هملت',
      playwright_fa: ['مصطفی رحیمی'],
      source_language: 'fa',
      publisher: 'نشر قطره',
      publication_status: 'published',
      isbn: '9789640000009',
    };
    snapshot.works.push({
      id: 'w-hamlet-shakespeare',
      original_title: 'Hamlet',
      title_en: 'Hamlet',
      source_language: 'en',
      playwright_fa: ['ویلیام شکسپیر'],
      playwright_latin: ['William Shakespeare'],
      alternative_titles: [],
    });
    snapshot.farsi_editions.push({
      id: 'e-hamlet-shakespeare',
      work_id: 'w-hamlet-shakespeare',
      book_id: null,
      title_fa: 'هملت',
      translator_fa: ['مترجم'],
      publisher: 'نشر نی',
      isbn: '9789640000108',
    });
    const parsed = parseBatchInput(
      JSON.stringify({ batch_id: '2026-12-distinct', source_name: 'Distinct Test', catalog_entries: [entry] }),
      'distinct.json'
    );
    expect(parsed.ok).toBe(true);
    const review = planImportBatch(parsed.batch, snapshot, {});
    expect(review.summary.flagged_ambiguous).toBe(1);
    expect(review.summary.inserted_works).toBe(0);
    const accepted = planImportBatch(parsed.batch, snapshot, { acceptDistinct: true });
    expect(accepted.summary.flagged_ambiguous).toBe(0);
    expect(accepted.summary.inserted_works).toBe(1);
    expect(accepted.summary.inserted_editions).toBe(1);
  });

  it('sqlWorkLocator matches playwright_latin fallback and cross-field/accented titles', () => {
    const sql = sqlWorkLocator({
      title_fa: 'کلبه والدین',
      playwright_fa: ['فرانتس کسافر کروتس'],
      playwright_latin: ['Franz Xaver Kroetz'],
      original_title: 'Conversations après un enterrement',
      title_en: 'Conversations After a Burial',
    });
    expect(sql).toContain("public.normalize_farsi_search_key(p) IN ('فرانتس کسافر کروتس')");
    expect(sql).toContain("unnest(COALESCE(w.playwright_latin, ARRAY[]::text[])) p");
    expect(sql).toContain("'franz xaver kroetz'");
    expect(sql).toContain("btrim(lower(regexp_replace(COALESCE(w.original_title, ''), '[^a-zA-Z0-9]+', ' ', 'g'))) IN ('conversations apres un enterrement', 'conversations after a burial')");
    expect(sql).toContain("btrim(lower(regexp_replace(COALESCE(w.title_en, ''), '[^a-zA-Z0-9]+', ' ', 'g'))) IN ('conversations apres un enterrement', 'conversations after a burial')");
    expect(sql).toContain("lower(btrim(COALESCE(w.original_title, ''))) IN ('conversations après un enterrement', 'conversations after a burial')");
    expect(sql).toContain("lower(btrim(COALESCE(w.title_en, ''))) IN ('conversations après un enterrement', 'conversations after a burial')");
  });

  it('sqlWorkLocator preserves non-Latin original_title matching via lower(btrim(...))', () => {
    const sql = sqlWorkLocator({
      title_fa: 'سه خواهر',
      playwright_fa: ['آنتون چخوف'],
      playwright_latin: ['Sławomir Mrożek'],
      original_title: 'Три сестры',
      title_en: 'Three Sisters',
    });
    expect(sql).toContain("lower(btrim(COALESCE(w.original_title, ''))) IN ('три сестры', 'three sisters')");
    expect(sql).toContain("lower(btrim(p)) IN ('sławomir mrożek')");
  });
});

describe('iranian-stage-creators-100.json roster', () => {
  it('contains exactly 100 unique canonicalized Iranian directors and playwrights', () => {
    const raw = fs.readFileSync(
      path.resolve(import.meta.dirname, 'iranian-stage-creators-100.json'),
      'utf8'
    );
    const roster = JSON.parse(raw);
    expect(roster.total).toBe(100);
    expect(roster.exclude_translated_plays).toBe(true);
    expect(roster.creators).toHaveLength(100);

    const seenKeys = new Set();
    const seenRanks = new Set();
    for (const c of roster.creators) {
      expect(seenRanks.has(c.rank)).toBe(false);
      seenRanks.add(c.rank);
      expect(c.name_fa).toBe(standardizePersianSpelling(c.name_fa));
      const key = normalizeFarsiSearchKey(c.name_fa);
      expect(seenKeys.has(key)).toBe(false);
      seenKeys.add(key);
      expect(c.roles.length).toBeGreaterThanOrEqual(1);
      for (const r of c.roles) {
        expect(['director', 'playwright']).toContain(r);
      }
      expect(['classic_master', 'contemporary_auteur', 'active_stage_creator']).toContain(c.tier);
    }
  });
});

describe('catalog-import CLI helpers', () => {
  it('parses Supabase CLI JSON envelope ignoring login and update notices', () => {
    const noisyStdout = [
      'Initialising login role...',
      '{"boundary":"abc","rows":[{"id":1,"title":"test"}],"warning":"untrusted"}',
      'A new version of Supabase CLI is available: v3.8.0',
    ].join('\n');
    expect(parseSupabaseCliJson(noisyStdout)).toEqual([{ id: 1, title: 'test' }]);
  });

  it('blocks --apply against production unless --allow-production or ALLOW_PRODUCTION_WRITES=true is set', () => {
    expect(() =>
      assertSafeApplyTarget({
        allowProduction: false,
        linkedRef: KNOWN_PRODUCTION_PROJECT_REF,
        env: {},
      }),
    ).toThrow(/Refusing to --apply against production/);

    // Fail-closed: undetectable/empty project ref must ALSO be blocked unless explicitly confirmed
    expect(() =>
      assertSafeApplyTarget({
        allowProduction: false,
        linkedRef: '',
        env: {},
      }),
    ).toThrow(/could not be verified/);

    // Explicit flag or env confirmation permits production apply
    expect(() =>
      assertSafeApplyTarget({
        allowProduction: true,
        linkedRef: KNOWN_PRODUCTION_PROJECT_REF,
        env: {},
      }),
    ).not.toThrow();

    expect(() =>
      assertSafeApplyTarget({
        allowProduction: false,
        linkedRef: KNOWN_PRODUCTION_PROJECT_REF,
        env: { ALLOW_PRODUCTION_WRITES: 'true' },
      }),
    ).not.toThrow();

    // Non-production staging/local target is allowed without confirmation flag
    expect(() =>
      assertSafeApplyTarget({
        allowProduction: false,
        linkedRef: 'stagingprojectref1234',
        env: {},
      }),
    ).not.toThrow();

    // detectLinkedProjectRef resolves SUPABASE_PROJECT_REF and VITE_SUPABASE_URL cleanly when no linked file exists
    expect(detectLinkedProjectRef('/nonexistent', { SUPABASE_PROJECT_REF: 'abc123456789' })).toBe(
      'abc123456789',
    );
    expect(
      detectLinkedProjectRef('/nonexistent', {
        VITE_SUPABASE_URL: `https://${KNOWN_PRODUCTION_PROJECT_REF}.supabase.co`,
      }),
    ).toBe(KNOWN_PRODUCTION_PROJECT_REF);
  });

  it('treats supabase/.temp/project-ref as authoritative for --linked and aborts on env/URL mismatch', async () => {
    const os = await import('node:os');
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'fpdb-ref-guard-'));
    try {
      // Missing supabase/.temp/project-ref must fail closed on --apply even if SUPABASE_PROJECT_REF points to staging
      expect(() =>
        assertSafeApplyTarget({
          allowProduction: false,
          cwd: tmpDir,
          env: { SUPABASE_PROJECT_REF: 'stagingprojectref1234' },
        }),
      ).toThrow(/supabase\/\.temp\/project-ref is missing/);

      // Link tmpDir to production ref
      fs.mkdirSync(path.join(tmpDir, 'supabase', '.temp'), { recursive: true });
      fs.writeFileSync(
        path.join(tmpDir, 'supabase', '.temp', 'project-ref'),
        `${KNOWN_PRODUCTION_PROJECT_REF}\n`,
        'utf8',
      );

      // Authoritative file ref is returned when env is clean
      expect(detectLinkedProjectRef(tmpDir, {})).toBe(KNOWN_PRODUCTION_PROJECT_REF);

      // Stale staging SUPABASE_PROJECT_REF disagreeing with production project-ref MUST abort (never mask prod!)
      expect(() =>
        detectLinkedProjectRef(tmpDir, { SUPABASE_PROJECT_REF: 'stagingprojectref1234' }),
      ).toThrow(/Project ref mismatch/);
      expect(() =>
        assertSafeApplyTarget({
          allowProduction: false,
          cwd: tmpDir,
          env: { SUPABASE_PROJECT_REF: 'stagingprojectref1234' },
        }),
      ).toThrow(/project ref mismatch/i);
      expect(() =>
        assertSafeApplyTarget({
          allowProduction: true,
          cwd: tmpDir,
          env: { SUPABASE_PROJECT_REF: 'stagingprojectref1234' },
        }),
      ).toThrow(/project ref mismatch/i);

      // Disagreeing VITE_SUPABASE_URL also aborts
      expect(() =>
        assertSafeApplyTarget({
          allowProduction: false,
          cwd: tmpDir,
          env: { VITE_SUPABASE_URL: 'https://stagingprojectref1234.supabase.co' },
        }),
      ).toThrow(/project ref mismatch/i);

      // Matching staging link + matching env succeeds without --allow-production
      fs.writeFileSync(
        path.join(tmpDir, 'supabase', '.temp', 'project-ref'),
        'stagingprojectref1234\n',
        'utf8',
      );
      expect(() =>
        assertSafeApplyTarget({
          allowProduction: false,
          cwd: tmpDir,
          env: { SUPABASE_PROJECT_REF: 'stagingprojectref1234' },
        }),
      ).not.toThrow();
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it('rejects invalid translated_from_language matching source_language or Persian, while accepting relay languages', () => {
    const base = (entry) =>
      parseBatchInput(
        JSON.stringify({
          batch_id: '2026-12-relay-guard',
          source_name: 'Test',
          catalog_entries: [entry],
        }),
        'relay.json',
      );

    expect(
      base({
        title_fa: 'نمایش انگلیسی',
        playwright_fa: ['آرتور میلر'],
        source_language: 'en',
        translated_from_language: 'en',
      }).ok,
    ).toBe(false);

    expect(
      base({
        title_fa: 'نمایش فارسی',
        playwright_fa: ['بهرام بیضایی'],
        source_language: 'fa',
        translated_from_language: 'en',
      }).ok,
    ).toBe(false);

    expect(
      base({
        title_fa: 'نمایش یونانی',
        playwright_fa: ['سوفوکل'],
        source_language: 'el',
        translated_from_language: 'fa',
      }).ok,
    ).toBe(false);

    expect(
      base({
        title_fa: 'آنتیگونه',
        playwright_fa: ['سوفوکل'],
        source_language: 'el',
        translated_from_language: 'en',
      }).ok,
    ).toBe(true);
  });
});
