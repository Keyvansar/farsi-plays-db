import { describe, expect, it } from 'vitest';
import {
  authorMatchesTarget,
  buildPhaseBSql,
  extractOpenLibraryEnrichment,
  extractWikipediaEnEnrichment,
  normalizeLatinKey,
  parseTheatricalMetricsFromText,
  titleMatchesTarget,
} from './phaseBEnricher.mjs';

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
    });

    const nonPlay = {
      type: 'standard',
      title: 'Godot',
      extract: 'Godot is a cross-platform, free and open-source game engine.',
      content_urls: { desktop: { page: 'https://en.wikipedia.org/wiki/Godot_(game_engine)' } },
    };
    expect(extractWikipediaEnEnrichment(nonPlay, { targetTitle: 'Godot' })).toBeNull();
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

  it('builds idempotent fill-empty-only SQL', () => {
    const { sql, statementCount, worksUpdates, editionsUpdates, externalRefsInserts } = buildPhaseBSql([
      {
        approved: true,
        work_id: '11111111-1111-4111-8111-111111111111',
        edition_ids: ['22222222-2222-4222-8222-222222222222'],
        title_en: 'Waiting for Godot',
        written_year: 1953,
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
        approved: false,
        work_id: '33333333-3333-4333-8333-333333333333',
        edition_ids: ['44444444-4444-4444-8444-444444444444'],
        written_year: 1999,
      },
    ]);

    expect(worksUpdates).toBe(1);
    expect(editionsUpdates).toBe(1);
    expect(externalRefsInserts).toBe(1);
    expect(statementCount).toBe(3);
    expect(sql).toContain('BEGIN;');
    expect(sql).toContain('COALESCE(cast_total, 5)');
    expect(sql).toContain('COALESCE(duration_minutes, 120)');
    expect(sql).toContain('COALESCE(page_count, 109)');
    expect(sql).toContain('WHERE NOT EXISTS');
    expect(sql).toContain('COMMIT;');
  });
});
