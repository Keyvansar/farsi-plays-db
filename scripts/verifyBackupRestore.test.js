import { describe, expect, it } from 'vitest';
import {
  formatDrillSummaryMarkdown,
  parseCliArgs,
  verifyRestoredDatabase,
} from './verify-backup-restore.mjs';

function createMockSupabase({
  counts = {
    works: 1200,
    books: 1100,
    farsi_editions: 2400,
    taxonomy: 80,
    person_profiles: 350,
    publisher_profiles: 140,
    productions: 120,
  },
  privateLeaks = {},
  searchRows = [{ edition_id: 'e-1' }, { edition_id: 'e-2' }],
  statsError = null,
} = {}) {
  return {
    from(table) {
      return {
        select(_cols, opts) {
          if (opts?.head) {
            return Promise.resolve({
              count: counts[table] ?? 0,
              error: null,
            });
          }
          return {
            limit() {
              const leaked = privateLeaks[table] ?? [];
              return Promise.resolve({
                data: leaked,
                error: null,
              });
            },
          };
        },
      };
    },
    rpc(fnName) {
      if (fnName === 'get_catalog_stats') {
        return Promise.resolve({
          data: statsError ? null : { total_editions: counts.farsi_editions },
          error: statsError,
        });
      }
      if (fnName === 'search_editions_json') {
        return Promise.resolve({ data: searchRows, error: null });
      }
      return Promise.resolve({ data: null, error: { message: `Unknown RPC ${fnName}` } });
    },
  };
}

describe('verify-backup-restore.mjs', () => {
  it('passes on a healthy restored database and formats a Markdown summary', async () => {
    const client = createMockSupabase();
    const report = await verifyRestoredDatabase(client, { minEditions: 2000 });
    expect(report.ok).toBe(true);
    expect(report.failures).toEqual([]);
    expect(report.tableCounts.farsi_editions).toBe(2400);
    expect(report.rlsChecks.pending_submissions).toBe('blocked');

    const md = formatDrillSummaryMarkdown(report);
    expect(md).toContain('Backup-Restore Verification Summary (PASS)');
    expect(md).toContain('`farsi_editions` | 2400');
  });

  it('fails when editions fall below threshold, RPC fails, or private tables leak to anon', async () => {
    const client = createMockSupabase({
      counts: { works: 10, books: 5, farsi_editions: 50, taxonomy: 2, person_profiles: 1, publisher_profiles: 1, productions: 0 },
      privateLeaks: { pending_submissions: [{ id: 'leaked-1' }] },
      statsError: { message: 'function not found' },
    });
    const report = await verifyRestoredDatabase(client, { minEditions: 500 });
    expect(report.ok).toBe(false);
    expect(report.failures.join(' ')).toContain('below required minimum');
    expect(report.failures.join(' ')).toContain('get_catalog_stats');
    expect(report.failures.join(' ')).toContain('RLS regression');
    expect(report.rlsChecks.pending_submissions).toBe('LEAKED');
  });

  it('parses CLI flags cleanly and rejects invalid --min-editions', () => {
    expect(parseCliArgs(['--min-editions', '1500', '--json'])).toEqual({
      help: false,
      minEditions: 1500,
      jsonOnly: true,
    });
    expect(() => parseCliArgs(['--min-editions', '-5'])).toThrow(/non-negative/);
  });
});
