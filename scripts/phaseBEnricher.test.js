import { describe, expect, it } from 'vitest';
import {
  authorMatchesTarget,
  buildPhaseBSql,
  extractOpenLibraryEnrichment,
  extractWikipediaEnEnrichment,
  normalizeLatinKey,
  parseIsoDateOrDateTime,
  parseTheatricalMetricsFromText,
  titleMatchesTarget,
  validateManualReview,
} from './lib/phaseBEnricher.mjs';

describe('phaseBEnricher', () => {
  it('normalizes latin keys with accents and punctuation', () => {
    expect(normalizeLatinKey('En attendant Godot: Pièce!')).toBe('en attendant godot piece');
  });

  it('matches titles cleanly including subtitle stripping', () => {
    expect(titleMatchesTarget('Waiting for Godot: A Tragicomedy in Two Acts', 'Waiting for Godot')).toBe(true);
    expect(titleMatchesTarget('The Cherry Orchard', 'Cherry Orchard')).toBe(true);
    expect(titleMatchesTarget('Hamlet Prince of Denmark Something Else Entirely', 'Hamlet')).toBe(false);
  });

  it('verifies author match with exact name or initial + surname', () => {
    expect(authorMatchesTarget(['Samuel Beckett'], ['S. Beckett'])).toBe(true);
    expect(authorMatchesTarget(['Anton Chekhov'], ['Anton Chekhov'])).toBe(true);
    expect(authorMatchesTarget(['John Smith'], ['Jane Doe'])).toBe(false);
  });

  it('extracts valid Open Library enrichment and rejects wrong author', () => {
    const doc = {
      key: '/works/OL123W',
      title: 'Waiting for Godot',
      author_name: ['Samuel Beckett'],
      first_publish_year: 1953,
      number_of_pages_median: 109,
    };
    const ok = extractOpenLibraryEnrichment(doc, {
      targetTitle: 'Waiting for Godot',
      targetAuthors: ['Samuel Beckett'],
    });
    expect(ok).toEqual({
      source: 'open_library',
      title: 'Waiting for Godot',
      first_publish_year: 1953,
      page_count: 109,
      url: 'https://openlibrary.org/works/OL123W',
      verification: 'author_verified',
    });

    // Missing targetAuthors must be marked title_only (never author_verified)
    expect(
      extractOpenLibraryEnrichment(doc, {
        targetTitle: 'Waiting for Godot',
        targetAuthors: [],
      })
    ).toMatchObject({
      source: 'open_library',
      verification: 'title_only',
    });

    expect(
      extractOpenLibraryEnrichment(doc, {
        targetTitle: 'Waiting for Godot',
        targetAuthors: ['Arthur Miller'],
      })
    ).toBeNull();
  });

  it('extracts Wikipedia EN summary only when it describes a play/drama', () => {
    const playSummary = {
      type: 'standard',
      title: 'Waiting for Godot',
      extract: 'Waiting for Godot is a play by Samuel Beckett in which two characters wait endlessly.',
      content_urls: { desktop: { page: 'https://en.wikipedia.org/wiki/Waiting_for_Godot' } },
    };
    expect(extractWikipediaEnEnrichment(playSummary, { targetTitle: 'Waiting for Godot' })).toMatchObject({
      source: 'wikipedia_en',
      url: 'https://en.wikipedia.org/wiki/Waiting_for_Godot',
      verification: 'title_only',
    });

    const nonPlay = {
      type: 'standard',
      title: 'Godot',
      extract: 'Godot is a cross-platform, free and open-source game engine.',
      content_urls: { desktop: { page: 'https://en.wikipedia.org/wiki/Godot_(game_engine)' } },
    };
    expect(extractWikipediaEnEnrichment(nonPlay, { targetTitle: 'Godot' })).toBeNull();

    const wrongAuthorPlay = {
      type: 'standard',
      title: 'Antigone (Anouilh play)',
      extract: 'Antigone is a tragedy by Jean Anouilh inspired by Greek myth.',
      content_urls: { desktop: { page: 'https://en.wikipedia.org/wiki/Antigone_(Anouilh_play)' } },
    };
    expect(
      extractWikipediaEnEnrichment(wrongAuthorPlay, {
        targetTitle: 'Antigone',
        targetAuthors: ['Sophocles'],
      })
    ).toBeNull();
    expect(
      extractWikipediaEnEnrichment(wrongAuthorPlay, {
        targetTitle: 'Antigone',
        targetAuthors: ['Jean Anouilh'],
      })
    ).toMatchObject({ source: 'wikipedia_en', verification: 'author_verified' });
  });

  it('parses cast counts and duration from theatrical text', () => {
    expect(parseTheatricalMetricsFromText('Cast: 5M, 2W. Running time: 110 minutes.')).toEqual({
      cast_total: 7,
      duration_minutes: 110,
    });
    expect(parseTheatricalMetricsFromText('Total Cast: 4. Duration: 2 hours 15 minutes.')).toEqual({
      cast_total: 4,
      duration_minutes: 135,
    });
    expect(parseTheatricalMetricsFromText('No metrics here')).toEqual({
      cast_total: null,
      duration_minutes: null,
    });
  });

  it('builds idempotent fill-empty-only SQL with year bounds, calendar support, and EXISTS guard', () => {
    const {
      sql,
      statementCount,
      worksUpdates,
      editionsUpdates,
      externalRefsInserts,
      skippedUnverifiedCount,
      manualApprovedCount,
    } = buildPhaseBSql([
      {
        approved: true,
        verification: 'author_verified',
        work_id: '11111111-1111-4111-8111-111111111111',
        edition_ids: ['22222222-2222-4222-8222-222222222222'],
        title_en: 'Waiting for Godot',
        written_year: 1953,
        written_year_calendar: 'gregorian',
        cast_total: 5,
        duration_minutes: 120,
        page_count: 109,
        references: [
          {
            ref_type: 'article',
            title: 'Waiting for Godot (Wikipedia)',
            url: 'https://en.wikipedia.org/wiki/Waiting_for_Godot',
          },
        ],
      },
      {
        approved: true,
        verification: 'author_verified',
        work_id: '55555555-5555-4555-8555-555555555555',
        edition_ids: ['66666666-6666-4666-8666-666666666666'],
        written_year: 1380,
        written_year_calendar: 'solar',
      },
      {
        approved: true,
        verification: 'author_verified',
        work_id: '77777777-7777-4777-8777-777777777777',
        edition_ids: ['88888888-8888-4888-8888-888888888888'],
        written_year: -1500, // out of DB CHECK range (-1000..2200)
      },
      {
        approved: false,
        verification: 'author_verified',
        work_id: '33333333-3333-4333-8333-333333333333',
        edition_ids: ['44444444-4444-4444-8444-444444444444'],
        written_year: 1999,
      },
    ]);

    expect(worksUpdates).toBe(2);
    expect(editionsUpdates).toBe(1);
    expect(externalRefsInserts).toBe(1);
    expect(statementCount).toBe(4);
    expect(skippedUnverifiedCount).toBe(0);
    expect(manualApprovedCount).toBe(0);
    expect(sql).toContain('BEGIN;');
    expect(sql).toContain("'solar'");
    expect(sql).not.toContain('-1500');
    expect(sql).toContain('COALESCE(cast_total, 5)');
    expect(sql).toContain('COALESCE(duration_minutes, 120)');
    expect(sql).toContain('COALESCE(page_count, 109)');
    expect(sql).toContain(
      "WHERE id = '22222222-2222-4222-8222-222222222222' AND work_id = '11111111-1111-4111-8111-111111111111' AND ("
    );
    expect(sql).toContain(
      "WHERE EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = '22222222-2222-4222-8222-222222222222' AND work_id = '11111111-1111-4111-8111-111111111111')"
    );
    expect(sql).toContain('AND NOT EXISTS');
    expect(sql).toContain('COMMIT;');
  });

  it('validates real Gregorian calendar dates, clock times, and timezone offsets strictly', () => {
    // Valid dates, leap days, datetimes, and real IANA UTC offsets
    expect(parseIsoDateOrDateTime('2026-12-26')).toEqual({
      raw: '2026-12-26',
      iso: '2026-12-26T00:00:00Z',
    });
    expect(parseIsoDateOrDateTime('2024-02-29')).toEqual({
      raw: '2024-02-29',
      iso: '2024-02-29T00:00:00Z',
    });
    expect(parseIsoDateOrDateTime('2000-02-29T23:59:59Z')).toEqual({
      raw: '2000-02-29T23:59:59Z',
      iso: '2000-02-29T23:59:59Z',
    });
    expect(parseIsoDateOrDateTime('2026-12-26T14:30:05.125+03:30')).toEqual({
      raw: '2026-12-26T14:30:05.125+03:30',
      iso: '2026-12-26T14:30:05.125+03:30',
    });
    expect(parseIsoDateOrDateTime('2026-12-26 08:15+0330')).toEqual({
      raw: '2026-12-26 08:15+0330',
      iso: '2026-12-26T08:15:00+03:30',
    });
    expect(parseIsoDateOrDateTime('2026-12-26T12:00:00+14:00')).toEqual({
      raw: '2026-12-26T12:00:00+14:00',
      iso: '2026-12-26T12:00:00+14:00',
    });
    expect(parseIsoDateOrDateTime('2026-12-26T12:00:00-12:00')).toEqual({
      raw: '2026-12-26T12:00:00-12:00',
      iso: '2026-12-26T12:00:00-12:00',
    });

    // Invalid months
    expect(parseIsoDateOrDateTime('2026-00-10')).toBeNull();
    expect(parseIsoDateOrDateTime('2026-13-01')).toBeNull();
    expect(parseIsoDateOrDateTime('2026-99-99')).toBeNull();

    // Invalid calendar days (including non-leap Feb 29 and 30-day months)
    expect(parseIsoDateOrDateTime('2026-01-00')).toBeNull();
    expect(parseIsoDateOrDateTime('2026-01-32')).toBeNull();
    expect(parseIsoDateOrDateTime('2026-04-31')).toBeNull();
    expect(parseIsoDateOrDateTime('2026-02-29')).toBeNull();
    expect(parseIsoDateOrDateTime('1900-02-29')).toBeNull();

    // Invalid clock hours, minutes, and seconds
    expect(parseIsoDateOrDateTime('2026-12-26T24:00:00Z')).toBeNull();
    expect(parseIsoDateOrDateTime('2026-12-26T25:10:00Z')).toBeNull();
    expect(parseIsoDateOrDateTime('2026-12-26T12:60:00Z')).toBeNull();
    expect(parseIsoDateOrDateTime('2026-12-26T12:00:60Z')).toBeNull();

    // Invalid timezone offsets (hours out of range or minutes >= 60)
    expect(parseIsoDateOrDateTime('2026-12-26T12:00:00+25:00')).toBeNull();
    expect(parseIsoDateOrDateTime('2026-12-26T12:00:00+15:00')).toBeNull();
    expect(parseIsoDateOrDateTime('2026-12-26T12:00:00+14:30')).toBeNull();
    expect(parseIsoDateOrDateTime('2026-12-26T12:00:00-13:00')).toBeNull();
    expect(parseIsoDateOrDateTime('2026-12-26T12:00:00-12:30')).toBeNull();
    expect(parseIsoDateOrDateTime('2026-12-26T12:00:00+03:60')).toBeNull();
    expect(parseIsoDateOrDateTime('2026-12-26T12:00:00+05:99')).toBeNull();

    // Invalid optional manual_review fields (bad UUID or non-http URL)
    expect(
      validateManualReview({
        reviewer: 'Keyvan',
        reviewer_user_id: 'not-a-uuid',
        reviewed_at: '2026-12-26',
        reason: 'Verified against print edition',
      })
    ).toBeNull();
    expect(
      validateManualReview({
        reviewer: 'Keyvan',
        reviewed_at: '2026-12-26',
        reason: 'Verified against print edition',
        source_url: 'javascript:alert(1)',
      })
    ).toBeNull();
  });

  it('rejects unverified approved records unless auditable manual_review metadata is provided and persists review audit rows', () => {
    const res = buildPhaseBSql([
      {
        // Flipped approved: true on title_only without manual_review -> MUST be skipped
        approved: true,
        verification: 'title_only',
        work_id: '11111111-1111-4111-8111-111111111111',
        edition_ids: ['22222222-2222-4222-8222-222222222222'],
        written_year: 1960,
      },
      {
        // Invalid calendar date (2026-99-99) -> MUST be skipped
        approved: true,
        verification: 'title_only',
        manual_review: { reviewer: 'Keyvan', reviewed_at: '2026-99-99', reason: 'Verified against print edition' },
        work_id: '33333333-3333-4333-8333-333333333333',
        edition_ids: ['44444444-4444-4444-8444-444444444444'],
        written_year: 1961,
      },
      {
        // Valid auditable manual_review -> MUST emit sanitized comment + persistent audit log INSERT
        approved: true,
        verification: 'title_only',
        needs_review: true,
        manual_review: {
          reviewer: 'Keyvan\nDROP TABLE works;',
          reviewer_user_id: '99999999-9999-4999-8999-999999999999',
          reviewed_at: '2026-12-26',
          reason: 'Confirmed playwright against printed bibliography',
        },
        work_id: '55555555-5555-4555-8555-555555555555',
        edition_ids: ['66666666-6666-4666-8666-666666666666'],
        written_year: 1962,
        references: [
          {
            ref_type: 'article',
            title: 'Waiting for Godot (Open Library)',
            url: 'https://openlibrary.org/works/OL123W',
          },
        ],
      },
    ]);

    expect(res.skippedUnverifiedCount).toBe(2);
    expect(res.manualApprovedCount).toBe(1);
    expect(res.manualReviewAuditInserts).toBe(1);
    expect(res.worksUpdates).toBe(1);
    expect(res.externalRefsInserts).toBe(1);
    expect(res.statementCount).toBe(3);
    expect(res.sql).not.toContain('11111111-1111-4111-8111-111111111111');
    expect(res.sql).not.toContain('33333333-3333-4333-8333-333333333333');
    expect(res.sql).toContain(
      '-- MANUAL REVIEW: work_id=55555555-5555-4555-8555-555555555555 reviewer=Keyvan DROP TABLE works; reviewed_at=2026-12-26 reason=Confirmed playwright against printed bibliography'
    );
    expect(res.sql).toContain(
      "INSERT INTO public.enrichment_manual_reviews (work_id, phase, verification, reviewer, reviewer_user_id, reviewed_at, reason, source_url) SELECT '55555555-5555-4555-8555-555555555555', 'phase_b', 'title_only', 'Keyvan DROP TABLE works;', '99999999-9999-4999-8999-999999999999'::uuid, '2026-12-26T00:00:00Z'::timestamptz, 'Confirmed playwright against printed bibliography', 'https://openlibrary.org/works/OL123W' WHERE EXISTS (SELECT 1 FROM public.works WHERE id = '55555555-5555-4555-8555-555555555555') ON CONFLICT DO NOTHING;"
    );
    expect(res.sql).toContain('COALESCE(written_year, 1962)');
  });
});
