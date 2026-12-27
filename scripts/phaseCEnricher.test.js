import { describe, expect, it } from 'vitest';
import {
  buildConcordSearchUrl,
  buildDpsSearchUrl,
  buildPhaseCSql,
  canReusePhaseCCacheEntry,
  extractConcordAlgoliaConfig,
  extractConcordAlgoliaHit,
  extractConcordSearchResults,
  extractConcordShowMetadata,
  extractDpsPlayMetadata,
  extractDpsSearchResults,
  parseConcordDurationApproximation,
  parseDetailedCastFromText,
  parseDurationMinutesFromText,
} from './lib/phaseCEnricher.mjs';

describe('phaseCEnricher', () => {
  it('builds properly encoded Concord and DPS search URLs', () => {
    expect(buildConcordSearchUrl('Waiting for Godot')).toBe(
      'https://www.concordtheatricals.com/search?q=Waiting%20for%20Godot'
    );
    expect(buildDpsSearchUrl('Death of a Salesman')).toBe(
      'https://www.dramatists.com/search/advanced?title=Death%20of%20a%20Salesman'
    );
  });

  it('parses detailed cast breakdowns including flexible roles, reverse order, single gender, and total-only', () => {
    expect(parseDetailedCastFromText('Casting: 5M, 2W, 1 any')).toEqual({
      cast_men: 5,
      cast_women: 2,
      cast_nonspecific: 1,
      cast_total: 8,
      cast_raw: '5M, 2W, 1 any',
    });

    expect(parseDetailedCastFromText('Cast: 2W, 4M')).toEqual({
      cast_men: 4,
      cast_women: 2,
      cast_nonspecific: 0,
      cast_total: 6,
      cast_raw: '2W, 4M',
    });

    expect(parseDetailedCastFromText('Cast: 4 men, 2 women, 2 flexible')).toEqual({
      cast_men: 4,
      cast_women: 2,
      cast_nonspecific: 2,
      cast_total: 8,
      cast_raw: '4 men, 2 women, 2 flexible',
    });

    expect(parseDetailedCastFromText('Casting: 3 women')).toEqual({
      cast_men: 0,
      cast_women: 3,
      cast_nonspecific: 0,
      cast_total: 3,
      cast_raw: 'Casting: 3 women',
    });

    expect(parseDetailedCastFromText('Cast Size: 7')).toEqual({
      cast_men: null,
      cast_women: null,
      cast_nonspecific: null,
      cast_total: 7,
      cast_raw: 'Cast Size: 7',
    });

    expect(parseDetailedCastFromText('Performed by 5 actors on a bare stage.')).toEqual({
      cast_men: null,
      cast_women: null,
      cast_nonspecific: null,
      cast_total: 5,
      cast_raw: '5 actors',
    });

    // Avoid false positives on units / CSS values
    expect(parseDetailedCastFromText('margin: 5m; padding: 2min; width: 4px')).toEqual({
      cast_men: null,
      cast_women: null,
      cast_nonspecific: null,
      cast_total: null,
      cast_raw: null,
    });
  });

  it('parses duration in minutes including decimal hours, narrow ranges, and bounds guards', () => {
    expect(parseDurationMinutesFromText('Running time: 110 minutes.')).toEqual({
      duration_minutes: 110,
      duration_raw: '110 minutes',
    });
    expect(parseDurationMinutesFromText('Duration: 2 hours 15 minutes.')).toEqual({
      duration_minutes: 135,
      duration_raw: '2 hours 15 minutes',
    });
    expect(parseDurationMinutesFromText('Approximately 1.5 hours')).toEqual({
      duration_minutes: 90,
      duration_raw: '1.5 hours',
    });
    expect(parseDurationMinutesFromText('Run Time: 90–110 minutes')).toEqual({
      duration_minutes: 100,
      duration_raw: '90–110 minutes',
    });
    // Out-of-bounds or overly wide range should return null
    expect(parseDurationMinutesFromText('Takes 5 minutes to set up')).toEqual({
      duration_minutes: null,
      duration_raw: null,
    });
    expect(parseDurationMinutesFromText('Running time: 60-150 minutes')).toEqual({
      duration_minutes: null,
      duration_raw: null,
    });
    expect(parseDurationMinutesFromText('Epic marathon of 600 minutes')).toEqual({
      duration_minutes: null,
      duration_raw: null,
    });
  });

  it('extracts Concord search results and verifies show metadata from JSON-LD + HTML', () => {
    const searchHtml = `
      <div>
        <a href="/p/44606/death-of-a-salesman">Death of a Salesman</a>
        <a href="/p/44606/death-of-a-salesman">Duplicate Link</a>
        <a href="https://www.concordtheatricals.com/p/12345/all-my-sons">All My Sons</a>
      </div>
    `;
    const hits = extractConcordSearchResults(searchHtml);
    expect(hits).toHaveLength(2);
    expect(hits[0]).toEqual({
      id: '44606',
      url: 'https://www.concordtheatricals.com/p/44606/death-of-a-salesman',
      title: 'Death of a Salesman',
    });

    const detailHtml = `
      <html>
        <head>
          <script type="application/ld+json">
            {
              "@context": "https://schema.org",
              "@type": "Product",
              "name": "Death of a Salesman",
              "author": { "@type": "Person", "name": "Arthur Miller" }
            }
          </script>
        </head>
        <body>
          <h1>Death of a Salesman</h1>
          <div>Cast Size: 8M, 5W</div>
          <div>Duration: Approximately 2 hours 30 minutes</div>
        </body>
      </html>
    `;
    const matched = extractConcordShowMetadata(detailHtml, hits[0].url, {
      targetTitle: 'Death of a Salesman',
      targetAuthors: ['Arthur Miller'],
    });
    expect(matched).toMatchObject({
      source: 'concord',
      verification: 'author_verified',
      cast_men: 8,
      cast_women: 5,
      cast_nonspecific: 0,
      cast_total: 13,
      duration_minutes: 150,
    });

    // Rejects mismatched author
    expect(
      extractConcordShowMetadata(detailHtml, hits[0].url, {
        targetTitle: 'Death of a Salesman',
        targetAuthors: ['Samuel Beckett'],
      })
    ).toBeNull();
  });

  it('extracts DPS search results and verifies play metadata', () => {
    const searchHtml = `
      <a href="/play/887/antigone">Antigone</a>
      <a href="https://www.dramatists.com/title/buried-child">Buried Child</a>
    `;
    const hits = extractDpsSearchResults(searchHtml);
    expect(hits).toHaveLength(2);
    expect(hits[0].url).toBe('https://www.dramatists.com/play/887/antigone');

    const detailHtml = `
      <html>
        <head><meta property="og:title" content="Buried Child - Dramatists Play Service" /></head>
        <body>
          <h1>Buried Child</h1>
          <p>By Sam Shepard</p>
          <div>Casting: 5 men, 2 women</div>
          <div>Running Time: 120 minutes</div>
        </body>
      </html>
    `;
    const ok = extractDpsPlayMetadata(detailHtml, hits[1].url, {
      targetTitle: 'Buried Child',
      targetAuthors: ['Sam Shepard'],
    });
    expect(ok).toMatchObject({
      source: 'dps',
      verification: 'author_verified',
      cast_men: 5,
      cast_women: 2,
      cast_nonspecific: 0,
      cast_total: 7,
      duration_minutes: 120,
    });

    expect(
      extractDpsPlayMetadata(detailHtml, hits[1].url, {
        targetTitle: 'Buried Child',
        targetAuthors: ['Eugene O\'Neill'],
      })
    ).toBeNull();
  });

  it('builds safe, idempotent, fill-empty-only Phase C SQL', () => {
    const {
      sql,
      statementCount,
      castUpdates,
      durationUpdates,
      externalRefsInserts,
      skippedUnverifiedCount,
      manualApprovedCount,
    } = buildPhaseCSql([
      {
        approved: true,
        verification: 'author_verified',
        work_id: '11111111-1111-4111-8111-111111111111',
        edition_ids: ['22222222-2222-4222-8222-222222222222'],
        title_en: 'Death of a Salesman',
        cast_men: 8,
        cast_women: 5,
        cast_nonspecific: 0,
        cast_total: 13,
        duration_minutes: 150,
        references: [
          {
            ref_type: 'article',
            title: 'Death of a Salesman (Concord Theatricals)',
            url: 'https://www.concordtheatricals.com/p/44606/death-of-a-salesman',
          },
        ],
      },
      {
        // Total-only cast record
        approved: true,
        verification: 'author_text_verified',
        work_id: '33333333-3333-4333-8333-333333333333',
        edition_ids: ['44444444-4444-4444-8444-444444444444'],
        title_en: 'Waiting for Godot',
        cast_men: null,
        cast_women: null,
        cast_nonspecific: null,
        cast_total: 5,
        duration_minutes: null,
        references: [],
      },
      {
        // Unapproved record must be skipped
        approved: false,
        verification: 'author_verified',
        work_id: '55555555-5555-4555-8555-555555555555',
        edition_ids: ['66666666-6666-4666-8666-666666666666'],
        cast_total: 4,
        duration_minutes: 90,
      },
      {
        // Inconsistent breakdown sum must be skipped completely (no cast update emitted)
        approved: true,
        verification: 'author_verified',
        work_id: '77777777-7777-4777-8777-777777777777',
        edition_ids: ['88888888-8888-4888-8888-888888888888'],
        cast_men: 2,
        cast_women: 2,
        cast_nonspecific: 0,
        cast_total: 9,
        duration_minutes: 999, // out of range
      },
    ]);

    expect(castUpdates).toBe(2);
    expect(durationUpdates).toBe(1);
    expect(externalRefsInserts).toBe(1);
    expect(statementCount).toBe(4);
    expect(skippedUnverifiedCount).toBe(0);
    expect(manualApprovedCount).toBe(0);
    expect(sql).toContain('BEGIN;');
    expect(sql).toContain(
      "SET cast_men = 8, cast_women = 5, cast_nonspecific = 0, cast_total = 13 WHERE id = '22222222-2222-4222-8222-222222222222' AND work_id = '11111111-1111-4111-8111-111111111111' AND cast_total IS NULL AND cast_men IS NULL AND cast_women IS NULL AND cast_nonspecific IS NULL;"
    );
    expect(sql).toContain(
      "SET cast_total = 5 WHERE id = '44444444-4444-4444-8444-444444444444' AND work_id = '33333333-3333-4333-8333-333333333333' AND cast_total IS NULL AND cast_men IS NULL AND cast_women IS NULL AND cast_nonspecific IS NULL;"
    );
    expect(sql).toContain(
      "SET duration_minutes = COALESCE(duration_minutes, 150) WHERE id = '22222222-2222-4222-8222-222222222222' AND work_id = '11111111-1111-4111-8111-111111111111' AND duration_minutes IS NULL;"
    );
    expect(sql).toContain(
      "WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '22222222-2222-4222-8222-222222222222' AND work_id = '11111111-1111-4111-8111-111111111111')"
    );
    expect(sql).toContain('AND NOT EXISTS');
    expect(sql).not.toContain('999');
    expect(sql).not.toContain('88888888-8888-4888-8888-888888888888');
    expect(sql).not.toContain('66666666-6666-4666-8666-666666666666');
    expect(sql).toContain('COMMIT;');
  });

  it('requires author verification or complete manual_review audit metadata and persists audit rows in buildPhaseCSql', () => {
    const res = buildPhaseCSql([
      {
        // Manually flipped approved: true on title_only with NO manual_review -> MUST be rejected
        approved: true,
        verification: 'title_only',
        work_id: '11111111-1111-4111-8111-111111111111',
        edition_ids: ['22222222-2222-4222-8222-222222222222'],
        cast_total: 6,
      },
      {
        // Invalid calendar date (non-leap Feb 29) -> MUST be rejected
        approved: true,
        verification: 'title_only',
        manual_review: {
          reviewer: 'Keyvan',
          reviewed_at: '2026-02-29T12:00:00Z',
          reason: 'Matched Concord catalog page against Persian colophon',
        },
        work_id: '33333333-3333-4333-8333-333333333333',
        edition_ids: ['44444444-4444-4444-8444-444444444444'],
        cast_total: 4,
      },
      {
        // Invalid timezone offset (+25:00) -> MUST be rejected
        approved: true,
        verification: 'title_only',
        manual_review: {
          reviewer: 'Keyvan',
          reviewed_at: '2026-12-26T10:00:00+25:00',
          reason: 'Matched Concord catalog page against Persian colophon',
        },
        work_id: '77777777-7777-4777-8777-777777777777',
        edition_ids: ['88888888-8888-4888-8888-888888888888'],
        cast_total: 4,
      },
      {
        // Valid auditable manual_review -> MUST emit sanitized comment + persistent audit INSERT
        approved: true,
        verification: 'title_only',
        needs_review: true,
        manual_review: {
          reviewer: 'Keyvan',
          reviewed_at: '2026-12-26T15:30:00+03:30',
          reason: 'Matched Concord catalog page against Persian colophon',
        },
        work_id: '55555555-5555-4555-8555-555555555555',
        edition_ids: ['66666666-6666-4666-8666-666666666666'],
        cast_total: 7,
        duration_minutes: 105,
        references: [
          {
            ref_type: 'article',
            title: 'Antigone (Concord Theatricals)',
            url: 'https://www.concordtheatricals.com/p/1000/antigone',
          },
        ],
      },
    ]);

    expect(res.skippedUnverifiedCount).toBe(3);
    expect(res.manualApprovedCount).toBe(1);
    expect(res.manualReviewAuditInserts).toBe(1);
    expect(res.castUpdates).toBe(1);
    expect(res.durationUpdates).toBe(1);
    expect(res.externalRefsInserts).toBe(1);
    expect(res.statementCount).toBe(4);
    expect(res.sql).not.toContain('11111111-1111-4111-8111-111111111111');
    expect(res.sql).not.toContain('33333333-3333-4333-8333-333333333333');
    expect(res.sql).not.toContain('77777777-7777-4777-8777-777777777777');
    expect(res.sql).toContain(
      '-- MANUAL REVIEW: work_id=55555555-5555-4555-8555-555555555555 reviewer=Keyvan reviewed_at=2026-12-26T15:30:00+03:30 reason=Matched Concord catalog page against Persian colophon'
    );
    expect(res.sql).toContain(
      "INSERT INTO public.enrichment_manual_reviews (work_id, phase, verification, reviewer, reviewer_user_id, reviewed_at, reason, source_url) SELECT '55555555-5555-4555-8555-555555555555', 'phase_c', 'title_only', 'Keyvan', NULL, '2026-12-26T15:30:00+03:30'::timestamptz, 'Matched Concord catalog page against Persian colophon', 'https://www.concordtheatricals.com/p/1000/antigone' WHERE EXISTS (SELECT 1 FROM public.works WHERE id = '55555555-5555-4555-8555-555555555555') ON CONFLICT DO NOTHING;"
    );
  });

  it('bypasses Phase C cache for --retry-from, cached needs_review entries, and updated work title/author metadata', () => {
    const baseWork = {
      id: '11111111-1111-4111-8111-111111111111',
      title_en: 'Antigone',
      playwright_latin: ['Jean Anouilh'],
    };

    const cachedApproved = {
      approved: true,
      needs_review: false,
      verification: 'author_verified',
      title_en: 'Antigone',
      playwright_latin: ['Jean Anouilh'],
      errors: [],
    };

    const cachedNeedsReview = {
      approved: false,
      needs_review: true,
      verification: 'title_only',
      title_en: 'Antigone',
      playwright_latin: [],
      errors: [],
    };

    // Valid cached approved entry with unchanged metadata is reusable
    expect(canReusePhaseCCacheEntry(cachedApproved, baseWork)).toBe(true);

    // Retry bypass (--retry-from) MUST always bypass the cache
    expect(canReusePhaseCCacheEntry(cachedApproved, baseWork, { forceBypass: true })).toBe(false);

    // Cached needs_review result MUST NOT be reused (even with no fetch errors or unchanged empty authors)
    expect(
      canReusePhaseCCacheEntry(cachedNeedsReview, {
        ...baseWork,
        playwright_latin: [],
      })
    ).toBe(false);
    expect(canReusePhaseCCacheEntry(cachedNeedsReview, baseWork)).toBe(false);

    // Corrected author name in DB MUST invalidate stale cache entry
    expect(
      canReusePhaseCCacheEntry(cachedApproved, {
        ...baseWork,
        playwright_latin: ['Sophocles'],
      })
    ).toBe(false);

    // Corrected title in DB MUST invalidate stale cache entry
    expect(
      canReusePhaseCCacheEntry(cachedApproved, {
        ...baseWork,
        title_en: 'Antigone (Anouilh)',
      })
    ).toBe(false);

    // Cached entry with fetch errors is never reused
    expect(
      canReusePhaseCCacheEntry({ ...cachedApproved, errors: ['Algolia HTTP 503'] }, baseWork)
    ).toBe(false);
  });

  it('extracts Concord Algolia config and parses structured CastSize + durations safely', () => {
    const html = `
      <script>
        window.__cfg = {"url":"https:\\/\\/www.concordtheatricals.com","algoliaAppId":"ABC123","algoliaSearchKey":"readonly_key","algoliaIndexProducts":"production_us_products_perform"};
      </script>
    `;
    expect(extractConcordAlgoliaConfig(html)).toEqual({
      appId: 'ABC123',
      searchKey: 'readonly_key',
      indexProducts: 'production_us_products_perform',
    });

    expect(parseConcordDurationApproximation('120 minutes (2 hours)')).toEqual({
      duration_minutes: 120,
      duration_raw: '120 minutes (2 hours)',
    });
    expect(parseConcordDurationApproximation('More than 120 minutes (2 hours)')).toEqual({
      duration_minutes: null,
      duration_raw: 'More than 120 minutes (2 hours)',
    });

    const bernarda = extractConcordAlgoliaHit(
      {
        objectID: '14549',
        SeName: 'the-house-of-bernarda-alba-mann-trans',
        Name: 'The House of Bernarda Alba (Mann, trans.)',
        PublicImprint: 'Dramatists Play Service',
        TitleAuthors: [{ FullName: 'Emily Mann' }, { FullName: 'Federico García Lorca' }],
        TitleCasting: '12w, 1g',
        TitleAttributeDisplayModel: {
          Type: 'Play',
          DurationApproximations: '120 minutes (2 hours)',
          CastSize: { Men: null, Boys: null, Women: 12, Girls: 1, TotalCastSize: 13 },
        },
      },
      { targetTitle: 'The House of Bernarda Alba', targetAuthors: ['Federico Garcia Lorca'] }
    );
    expect(bernarda).toMatchObject({
      source: 'concord',
      imprint: 'Dramatists Play Service',
      url: 'https://www.concordtheatricals.com/p/14549/the-house-of-bernarda-alba-mann-trans',
      cast_men: 0,
      cast_women: 13,
      cast_nonspecific: 0,
      cast_total: 13,
      duration_minutes: 120,
    });

    const godot = extractConcordAlgoliaHit(
      {
        objectID: '98125',
        SeName: 'waiting-for-godot',
        Name: 'Waiting for Godot',
        PublicImprint: 'Dramatists Play Service',
        TitleAuthors: [{ FullName: 'Samuel Beckett' }],
        TitleCasting: '4m, 1b',
        TitleAttributeDisplayModel: {
          Type: 'Play',
          DurationApproximations: 'More than 120 minutes (2 hours)',
          CastSize: { Men: 4, Boys: 1, Women: null, Girls: null, TotalCastSize: 5 },
        },
      },
      { targetTitle: 'Waiting for Godot', targetAuthors: ['Samuel Beckett'] }
    );
    expect(godot).toMatchObject({
      cast_men: 5,
      cast_women: 0,
      cast_nonspecific: 0,
      cast_total: 5,
      duration_minutes: null,
      duration_raw: 'More than 120 minutes (2 hours)',
    });

    // Rejects wrong author
    expect(
      extractConcordAlgoliaHit(
        {
          objectID: '999',
          SeName: 'antigone',
          Name: 'Antigone',
          TitleAuthors: [{ FullName: 'Jean Anouilh' }],
          TitleAttributeDisplayModel: { Type: 'Play' },
        },
        { targetTitle: 'Antigone', targetAuthors: ['Sophocles'] }
      )
    ).toBeNull();

    // Missing targetAuthors must return verification: 'title_only' (never 'author_verified')
    const missingAuthorHit = extractConcordAlgoliaHit(
      {
        objectID: '1000',
        SeName: 'antigone',
        Name: 'Antigone',
        TitleAuthors: [{ FullName: 'Jean Anouilh' }],
        TitleAttributeDisplayModel: {
          Type: 'Play',
          CastSize: { Men: 4, Boys: 0, Women: 3, Girls: 0, TotalCastSize: 7 },
        },
      },
      { targetTitle: 'Antigone', targetAuthors: [] }
    );
    expect(missingAuthorHit).toMatchObject({
      source: 'concord',
      verification: 'title_only',
      cast_total: 7,
    });
  });
});
