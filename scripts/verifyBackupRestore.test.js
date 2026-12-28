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
  supportAuthAdmin = true,
} = {}) {
  const activeSentinels = new Map(); // table -> Set<id>
  const cleanedTables = new Set();
  const createdUsers = [];
  const deletedUsers = [];
  let idSeq = 0;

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
    ...(supportAuthAdmin
      ? {
          auth: {
            admin: {
              createUser() {
                const uid = `sentinel-user-${createdUsers.length + 1}`;
                createdUsers.push(uid);
                return Promise.resolve({ data: { user: { id: uid } }, error: null });
              },
              deleteUser(uid) {
                deletedUsers.push(uid);
                return Promise.resolve({ data: {}, error: null });
              },
            },
          },
        }
      : {}),
    from(table) {
      return {
        insert() {
          idSeq += 1;
          const id = `sentinel-${table}-${idSeq}`;
          if (!activeSentinels.has(table)) activeSentinels.set(table, new Set());
          activeSentinels.get(table).add(id);
          return {
            select() {
              return {
                single() {
                  return Promise.resolve({ data: { id }, error: null });
                },
              };
            },
          };
        },
        select(_cols, opts) {
          if (opts?.head) {
            const extra = activeSentinels.get(table)?.size ?? 0;
            return Promise.resolve({
              count: (counts[table] ?? 0) + extra,
              error: null,
            });
          }
          return {
            limit() {
              if (table === 'farsi_editions' && (counts.farsi_editions ?? 0) > 0) {
                return Promise.resolve({ data: [{ id: 'ed-1' }], error: null });
              }
              return Promise.resolve({ data: [], error: null });
            },
            eq(_col, val) {
              const found = activeSentinels.get(table)?.has(val);
              return Promise.resolve({
                data: found ? [{ id: val }] : [],
                error: null,
              });
            },
          };
        },
        delete() {
          return {
            eq(_col, val) {
              activeSentinels.get(table)?.delete(val);
              cleanedTables.add(table);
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
    getCleanedTables: () => Array.from(cleanedTables).sort(),
    getCreatedUsers: () => [...createdUsers],
    getDeletedUsers: () => [...deletedUsers],
  };
}

describe('verify-backup-restore.mjs', () => {
  it('proves private-table RLS across all 3 private tables, seeds empty tables via ephemeral users, and cleans up', async () => {
    const {
      anonClient,
      adminClient,
      getCleanedTables,
      getCreatedUsers,
      getDeletedUsers,
    } = createMockClients({
      counts: {
        works: 1200,
        books: 1100,
        farsi_editions: 2400,
        taxonomy: 80,
        person_profiles: 350,
        publisher_profiles: 140,
        productions: 120,
        pending_submissions: 0,
        user_library_entries: 0,
        person_contact_requests: 0,
      },
    });
    const report = await verifyRestoredDatabase(anonClient, {
      minEditions: 2000,
      adminClient,
      requireRlsProof: true,
    });
    expect(report.ok).toBe(true);
    expect(report.failures).toEqual([]);
    expect(report.rlsChecks.pending_submissions).toContain('verified_blocked (privileged_rows=1)');
    expect(report.rlsChecks.user_library_entries).toContain('verified_blocked (privileged_rows=1)');
    expect(report.rlsChecks.person_contact_requests).toContain('verified_blocked (privileged_rows=1)');
    expect(report.storageCheck).toBe('verified_private (public=false)');
    expect(getCleanedTables()).toEqual([
      'pending_submissions',
      'person_contact_requests',
      'user_library_entries',
    ]);
    expect(getCreatedUsers()).toHaveLength(2);
    expect(getDeletedUsers()).toEqual(getCreatedUsers());

    const md = formatDrillSummaryMarkdown(report);
    expect(md).toContain('Backup-Restore Verification Summary (PASS)');
    expect(md).toContain('verified_private (public=false)');
  });

  it('rejects PostgREST PGRST301 JWT errors instead of mistaking them for RLS denials', async () => {
    expect(isExplicitRlsOrPermissionError({ code: 'PGRST301', message: 'JWT invalid' })).toBe(false);
    expect(isExplicitRlsOrPermissionError({ code: '42501', message: 'permission denied' })).toBe(true);
    expect(isExplicitRlsOrPermissionError({ code: '42P01', message: 'relation does not exist' })).toBe(false);

    const { anonClient, adminClient } = createMockClients({
      privateErrors: {
        pending_submissions: { code: 'PGRST301', message: 'JWSInvalidSignature' },
      },
    });
    const report = await verifyRestoredDatabase(anonClient, {
      minEditions: 100,
      adminClient,
      requireRlsProof: true,
    });
    expect(report.ok).toBe(false);
    expect(report.rlsChecks.pending_submissions).toContain('AUTH_OR_QUERY_ERROR');
    expect(report.failures.join(' ')).toContain('PGRST301');
  });

  it('fails under --require-rls-proof when any private table has 0 rows and cannot be seeded', async () => {
    const { anonClient, adminClient } = createMockClients({
      counts: {
        works: 1200,
        books: 1100,
        farsi_editions: 2400,
        taxonomy: 80,
        person_profiles: 350,
        publisher_profiles: 140,
        productions: 120,
        pending_submissions: 0,
        user_library_entries: 0,
        person_contact_requests: 0,
      },
      supportAuthAdmin: false,
    });
    const report = await verifyRestoredDatabase(anonClient, {
      minEditions: 100,
      adminClient,
      requireRlsProof: true,
    });
    expect(report.ok).toBe(false);
    expect(report.failures.join(' ')).toContain('user_library_entries');
    expect(report.failures.join(' ')).toContain('person_contact_requests');
  });

  it('fails when editions fall below threshold, private tables leak, or --require-rls-proof lacks service key', async () => {
    const { anonClient } = createMockClients({
      counts: {
        works: 10,
        books: 5,
        farsi_editions: 50,
        taxonomy: 2,
        person_profiles: 1,
        publisher_profiles: 1,
        productions: 0,
      },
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

  it('parses CLI flags cleanly, rejects invalid --min-editions, and blocks production targets', async () => {
    expect(
      parseCliArgs([
        '--min-editions',
        '1500',
        '--require-rls-proof',
        '--allow-target-ref',
        'stagingproj123',
        '--json',
      ]),
    ).toEqual({
      help: false,
      minEditions: 1500,
      requireRlsProof: true,
      jsonOnly: true,
      allowedProjectRefs: ['stagingproj123'],
    });
    expect(() => parseCliArgs(['--min-editions', '-5'])).toThrow(/non-negative/);

    const { anonClient, adminClient } = createMockClients();
    await expect(
      verifyRestoredDatabase(anonClient, {
        adminClient,
        targetUrl: 'https://fznjnpbomymaufuskeyt.supabase.co',
      }),
    ).rejects.toThrow(/live production project/i);
  });
});
