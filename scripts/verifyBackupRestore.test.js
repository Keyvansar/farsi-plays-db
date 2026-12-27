import { describe, expect, it } from 'vitest';
import {
  formatDrillSummaryMarkdown,
  isExplicitRlsOrPermissionError,
  parseCliArgs,
  verifyRestoredDatabase,
} from './verify-backup-restore.mjs';

function createMockClients({
  counts = {
    works: 1200,
    books: 1100,
    farsi_editions: 2400,
    taxonomy: 80,
    person_profiles: 350,
    publisher_profiles: 140,
    productions: 120,
    pending_submissions: 0,
    user_library_entries: 4,
    person_contact_requests: 2,
  },
  privateLeaks = {},
  privateErrors = {},
  searchRows = [{ edition_id: 'e-1' }, { edition_id: 'e-2' }],
  statsError = null,
  bucketPublic = false,
} = {}) {
  let sentinelExists = false;
  let sentinelCleaned = false;

  const anonClient = {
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
              if (privateErrors[table]) {
                return Promise.resolve({ data: null, error: privateErrors[table] });
              }
              const leaked = privateLeaks[table] ?? [];
              return Promise.resolve({ data: leaked, error: null });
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

  const adminClient = {
    from(table) {
      return {
        insert() {
          sentinelExists = true;
          return {
            select() {
              return {
                single() {
                  return Promise.resolve({ data: { id: 'sentinel-uuid-1' }, error: null });
                },
              };
            },
          };
        },
        select(_cols, opts) {
          if (opts?.head) {
            const extra = table === 'pending_submissions' && sentinelExists ? 1 : 0;
            return Promise.resolve({
              count: (counts[table] ?? 0) + extra,
              error: null,
            });
          }
          return {
            eq() {
              return Promise.resolve({
                data: sentinelExists ? [{ id: 'sentinel-uuid-1' }] : [],
                error: null,
              });
            },
          };
        },
        delete() {
          return {
            eq() {
              sentinelExists = false;
              sentinelCleaned = true;
              return Promise.resolve({ error: null });
            },
          };
        },
      };
    },
    storage: {
      getBucket() {
        return Promise.resolve({ data: { id: 'script-samples', public: bucketPublic }, error: null });
      },
    },
  };

  return {
    anonClient,
    adminClient,
    wasSentinelCleaned: () => sentinelCleaned,
  };
}

describe('verify-backup-restore.mjs', () => {
  it('proves private-table RLS with a seeded sentinel row, verifies private storage, and cleans up', async () => {
    const { anonClient, adminClient, wasSentinelCleaned } = createMockClients();
    const report = await verifyRestoredDatabase(anonClient, {
      minEditions: 2000,
      adminClient,
      requireRlsProof: true,
    });
    expect(report.ok).toBe(true);
    expect(report.failures).toEqual([]);
    expect(report.rlsChecks.pending_submissions).toContain('verified_blocked (privileged_rows=1)');
    expect(report.rlsChecks.user_library_entries).toContain('verified_blocked (privileged_rows=4)');
    expect(report.storageCheck).toBe('verified_private (public=false)');
    expect(wasSentinelCleaned()).toBe(true);

    const md = formatDrillSummaryMarkdown(report);
    expect(md).toContain('Backup-Restore Verification Summary (PASS)');
    expect(md).toContain('verified_private (public=false)');
  });

  it('fails when an anonymous query hits an unexpected DB error instead of a real RLS denial', async () => {
    const { anonClient, adminClient } = createMockClients({
      privateErrors: {
        pending_submissions: { code: '42P01', message: 'relation "pending_submissions" does not exist' },
      },
    });
    const report = await verifyRestoredDatabase(anonClient, { minEditions: 100, adminClient });
    expect(report.ok).toBe(false);
    expect(report.failures.join(' ')).toContain('Unexpected query error');
    expect(isExplicitRlsOrPermissionError({ code: '42501', message: 'permission denied' })).toBe(true);
    expect(isExplicitRlsOrPermissionError({ code: '42P01', message: 'relation does not exist' })).toBe(false);
  });

  it('fails when editions fall below threshold, private tables leak, or --require-rls-proof lacks service key', async () => {
    const { anonClient } = createMockClients({
      counts: { works: 10, books: 5, farsi_editions: 50, taxonomy: 2, person_profiles: 1, publisher_profiles: 1, productions: 0 },
      privateLeaks: { pending_submissions: [{ id: 'leaked-1' }] },
      statsError: { message: 'function not found' },
    });
    const report = await verifyRestoredDatabase(anonClient, {
      minEditions: 500,
      requireRlsProof: true,
    });
    expect(report.ok).toBe(false);
    expect(report.failures.join(' ')).toContain('below required minimum');
    expect(report.failures.join(' ')).toContain('get_catalog_stats');
    expect(report.failures.join(' ')).toContain('RLS regression');
    expect(report.failures.join(' ')).toContain('RESTORE_TARGET_SERVICE_ROLE_KEY');
  });

  it('parses CLI flags cleanly and rejects invalid --min-editions', () => {
    expect(parseCliArgs(['--min-editions', '1500', '--require-rls-proof', '--json'])).toEqual({
      help: false,
      minEditions: 1500,
      requireRlsProof: true,
      jsonOnly: true,
    });
    expect(() => parseCliArgs(['--min-editions', '-5'])).toThrow(/non-negative/);
  });
});
