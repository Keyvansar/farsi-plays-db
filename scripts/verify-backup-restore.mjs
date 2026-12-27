#!/usr/bin/env node
/**
 * Backup-restore verification script (`scripts/verify-backup-restore.mjs`).
 *
 * Verifies that a restored scratch/staging Supabase database has:
 *   1. All core catalog tables readable via PostgREST with expected non-empty counts
 *   2. Working `get_catalog_stats` and `search_editions_json` RPCs
 *   3. Real RLS verification on private tables (`pending_submissions`,
 *      `user_library_entries`, `person_contact_requests`):
 *        - Distinguishes genuine Postgres/PostgREST permission denials (`42501`)
 *          from unexpected query/schema/network errors (which FAIL the check).
 *        - When `RESTORE_TARGET_SERVICE_ROLE_KEY` is provided (recommended),
 *          verifies non-empty private rows via privileged client AND inserts/
 *          cleans up a known private sentinel row in `pending_submissions` to
 *          prove the row exists privately yet is completely invisible to `anon`.
 *        - Verifies the `script-samples` Storage bucket exists with `public=false`.
 *
 * Usage:
 *   RESTORE_TARGET_URL="http://127.0.0.1:54321" \
 *   RESTORE_TARGET_ANON_KEY="..." \
 *   RESTORE_TARGET_SERVICE_ROLE_KEY="..." \
 *   node scripts/verify-backup-restore.mjs [--min-editions 1] [--require-rls-proof] [--json]
 */

import { createClient } from '@supabase/supabase-js';
import { pathToFileURL } from 'node:url';

export const CORE_TABLES = [
  'works',
  'books',
  'farsi_editions',
  'taxonomy',
  'person_profiles',
  'publisher_profiles',
  'productions',
];

export const PRIVATE_TABLES = [
  'pending_submissions',
  'user_library_entries',
  'person_contact_requests',
];

export function isExplicitRlsOrPermissionError(error) {
  if (!error) return false;
  const code = String(error.code || '').toUpperCase();
  const msg = String(error.message || '');
  return (
    code === '42501' ||
    code === 'PGRST301' ||
    /permission denied|row-level security|insufficient_privilege/i.test(msg)
  );
}

export function parseCliArgs(argv) {
  let minEditions = 1;
  let jsonOnly = false;
  let requireRlsProof = false;
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--json') {
      jsonOnly = true;
    } else if (arg === '--require-rls-proof') {
      requireRlsProof = true;
    } else if (arg === '--min-editions') {
      const val = Number(argv[++i]);
      if (!Number.isFinite(val) || val < 0) {
        throw new Error('--min-editions must be a non-negative integer');
      }
      minEditions = Math.floor(val);
    } else if (arg === '--help' || arg === '-h') {
      return { help: true, minEditions, jsonOnly, requireRlsProof };
    } else {
      throw new Error(`Unknown flag: ${arg}`);
    }
  }
  return { help: false, minEditions, jsonOnly, requireRlsProof };
}

/**
 * Execute verification checks against injected `anonClient` and optional
 * privileged `adminClient` (service_role on the isolated scratch restore).
 */
export async function verifyRestoredDatabase(anonClient, options = {}) {
  const minEditions = options.minEditions ?? 1;
  const adminClient = options.adminClient ?? null;
  const requireRlsProof = Boolean(options.requireRlsProof);
  const startedAt = Date.now();
  const tableCounts = {};
  const failures = [];
  const warnings = [];

  for (const table of CORE_TABLES) {
    const { count, error } = await anonClient
      .from(table)
      .select('*', { count: 'exact', head: true });
    if (error) {
      failures.push(`Core table "${table}" query failed: ${error.message}`);
      tableCounts[table] = null;
    } else {
      tableCounts[table] = typeof count === 'number' ? count : 0;
    }
  }

  if ((tableCounts.farsi_editions ?? 0) < minEditions) {
    failures.push(
      `farsi_editions count (${tableCounts.farsi_editions ?? 0}) is below required minimum (${minEditions})`,
    );
  }
  if ((tableCounts.works ?? 0) < 1) {
    failures.push(`works table is empty (${tableCounts.works ?? 0})`);
  }

  // Verify core catalog stats RPC
  let statsOk = false;
  let statsSample = null;
  const { data: statsData, error: statsErr } = await anonClient.rpc('get_catalog_stats');
  if (statsErr) {
    failures.push(`RPC get_catalog_stats failed: ${statsErr.message}`);
  } else {
    statsOk = true;
    statsSample = statsData;
  }

  // Verify JSON search RPC
  let searchOk = false;
  let searchRowCount = 0;
  const { data: searchData, error: searchErr } = await anonClient.rpc('search_editions_json', {
    p_filters: { limit: 5, offset: 0 },
  });
  if (searchErr) {
    failures.push(`RPC search_editions_json failed: ${searchErr.message}`);
  } else if (!Array.isArray(searchData)) {
    failures.push('RPC search_editions_json did not return an array');
  } else {
    searchOk = true;
    searchRowCount = searchData.length;
    if (minEditions > 0 && searchRowCount === 0) {
      failures.push('RPC search_editions_json returned 0 rows on a non-empty restore');
    }
  }

  // Verify RLS on private tables using known sentinel data + strict error distinction
  const rlsChecks = {};
  let sentinelId = null;

  try {
    if (adminClient) {
      // Seed a known private sentinel row in pending_submissions so RLS proof
      // never passes trivially on an empty table.
      const { data: inserted, error: seedErr } = await adminClient
        .from('pending_submissions')
        .insert({
          action_type: 'new_submission',
          payload: {
            __restore_drill_sentinel__: true,
            title_fa: 'رکورد آزمایشی بازیابی بکاپ',
          },
        })
        .select('id')
        .single();

      if (seedErr || !inserted?.id) {
        failures.push(
          `Failed seeding private RLS sentinel row via service_role: ${seedErr?.message || 'missing id'}`,
        );
      } else {
        sentinelId = inserted.id;
        // Confirm privileged client can actually read back the sentinel row
        const { data: privSentinel, error: privReadErr } = await adminClient
          .from('pending_submissions')
          .select('id')
          .eq('id', sentinelId);
        if (privReadErr || !Array.isArray(privSentinel) || privSentinel.length !== 1) {
          failures.push(
            `Privileged verification failed to read back private sentinel row: ${privReadErr?.message || 'not found'}`,
          );
        }
      }
    } else if (requireRlsProof) {
      failures.push(
        'Cannot prove private-table RLS without RESTORE_TARGET_SERVICE_ROLE_KEY (--require-rls-proof is enabled)',
      );
    } else {
      warnings.push(
        'RESTORE_TARGET_SERVICE_ROLE_KEY not provided: private-table RLS checks cannot distinguish empty tables from enforced RLS.',
      );
    }

    for (const privateTable of PRIVATE_TABLES) {
      let privilegedCount = null;
      if (adminClient) {
        const { count, error: countErr } = await adminClient
          .from(privateTable)
          .select('*', { count: 'exact', head: true });
        if (countErr) {
          failures.push(`Privileged count on "${privateTable}" failed: ${countErr.message}`);
        } else {
          privilegedCount = typeof count === 'number' ? count : 0;
        }
      }

      const { data: anonData, error: anonErr } = await anonClient
        .from(privateTable)
        .select('id')
        .limit(1);

      if (anonErr) {
        if (isExplicitRlsOrPermissionError(anonErr)) {
          rlsChecks[privateTable] =
            privilegedCount !== null && privilegedCount > 0
              ? `verified_permission_denied (privileged_rows=${privilegedCount})`
              : 'permission_denied';
        } else {
          rlsChecks[privateTable] = `QUERY_ERROR (${anonErr.message})`;
          failures.push(
            `Unexpected query error while checking anonymous access to "${privateTable}" (not an RLS denial): ${anonErr.message}`,
          );
        }
        continue;
      }

      const leakedRows = Array.isArray(anonData) ? anonData.length : 0;
      if (leakedRows > 0) {
        rlsChecks[privateTable] = `LEAKED (${leakedRows} row(s))`;
        failures.push(
          `RLS regression: anonymous client read ${leakedRows} row(s) from "${privateTable}"`,
        );
      } else if (privilegedCount !== null && privilegedCount > 0) {
        rlsChecks[privateTable] = `verified_blocked (privileged_rows=${privilegedCount})`;
      } else if (adminClient) {
        rlsChecks[privateTable] = 'unverified_empty_table (privileged_rows=0)';
        warnings.push(
          `Private table "${privateTable}" has 0 rows in the restored DB; seed a private test record or run tests/db/rls-authorization.test.mjs for full proof.`,
        );
      } else {
        rlsChecks[privateTable] = 'unverified_no_service_key (anon_rows=0)';
      }
    }
  } finally {
    if (adminClient && sentinelId) {
      await adminClient.from('pending_submissions').delete().eq('id', sentinelId).catch(() => {});
    }
  }

  // Verify private Storage bucket configuration when adminClient is available
  let storageCheck = 'skipped_no_service_key';
  if (adminClient?.storage?.getBucket) {
    const { data: bucket, error: bucketErr } = await adminClient.storage.getBucket('script-samples');
    if (bucketErr || !bucket) {
      storageCheck = `FAILED (${bucketErr?.message || 'bucket missing'})`;
      failures.push(
        `Private Storage bucket "script-samples" missing or unreadable: ${bucketErr?.message || 'not found'}`,
      );
    } else if (bucket.public !== false) {
      storageCheck = 'FAILED (bucket is public!)';
      failures.push('Security regression: Storage bucket "script-samples" has public=true');
    } else {
      storageCheck = 'verified_private (public=false)';
    }
  }

  return {
    ok: failures.length === 0,
    checkedAt: new Date().toISOString(),
    durationMs: Date.now() - startedAt,
    minEditions,
    tableCounts,
    rpcChecks: {
      get_catalog_stats: statsOk ? 'ok' : 'failed',
      search_editions_json: searchOk ? `ok (${searchRowCount} sample rows)` : 'failed',
    },
    statsSample,
    rlsChecks,
    storageCheck,
    warnings,
    failures,
  };
}

export function formatDrillSummaryMarkdown(report) {
  const lines = [
    `## Backup-Restore Verification Summary (${report.ok ? 'PASS' : 'FAIL'})`,
    `- **Checked at:** ${report.checkedAt}`,
    `- **Duration:** ${report.durationMs} ms`,
    `- **Minimum editions threshold:** ${report.minEditions}`,
    '',
    '### Core Table Counts',
    '| Table | Visible Rows |',
    '| --- | ---: |',
    ...Object.entries(report.tableCounts).map(
      ([table, count]) => `| \`${table}\` | ${count === null ? 'ERROR' : count} |`,
    ),
    '',
    '### RPC, RLS & Storage Checks',
    `- \`get_catalog_stats\`: ${report.rpcChecks.get_catalog_stats}`,
    `- \`search_editions_json\`: ${report.rpcChecks.search_editions_json}`,
    `- Private Storage \`script-samples\`: **${report.storageCheck}**`,
    ...Object.entries(report.rlsChecks).map(
      ([table, status]) => `- Anonymous RLS check on \`${table}\`: **${status}**`,
    ),
  ];

  if (report.warnings.length > 0) {
    lines.push('', '### Warnings', ...report.warnings.map((w) => `- ${w}`));
  }

  if (report.failures.length > 0) {
    lines.push('', '### Failures', ...report.failures.map((f) => `- ${f}`));
  }

  return lines.join('\n');
}

async function main() {
  const opts = parseCliArgs(process.argv.slice(2));
  if (opts.help) {
    console.log(
      'Usage: RESTORE_TARGET_URL=... RESTORE_TARGET_ANON_KEY=... [RESTORE_TARGET_SERVICE_ROLE_KEY=...] node scripts/verify-backup-restore.mjs [--min-editions N] [--require-rls-proof] [--json]',
    );
    return;
  }

  const targetUrl = (process.env.RESTORE_TARGET_URL || '').trim();
  const anonKey = (process.env.RESTORE_TARGET_ANON_KEY || '').trim();
  const serviceRoleKey = (process.env.RESTORE_TARGET_SERVICE_ROLE_KEY || '').trim();
  if (!targetUrl || !anonKey) {
    console.error(
      'Error: RESTORE_TARGET_URL and RESTORE_TARGET_ANON_KEY environment variables are required.',
    );
    process.exit(2);
  }

  const anonClient = createClient(targetUrl, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const adminClient = serviceRoleKey
    ? createClient(targetUrl, serviceRoleKey, {
        auth: { persistSession: false, autoRefreshToken: false },
      })
    : null;

  const report = await verifyRestoredDatabase(anonClient, {
    minEditions: opts.minEditions,
    adminClient,
    requireRlsProof: opts.requireRlsProof,
  });
  if (opts.jsonOnly) {
    console.log(JSON.stringify(report, null, 2));
  } else {
    console.log(formatDrillSummaryMarkdown(report));
  }

  if (!report.ok) {
    process.exit(1);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((err) => {
    console.error(`verify-backup-restore failed: ${err instanceof Error ? err.message : String(err)}`);
    process.exit(1);
  });
}
