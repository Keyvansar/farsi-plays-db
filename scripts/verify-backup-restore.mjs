#!/usr/bin/env node
/**
 * Read-only backup-restore verification script (`scripts/verify-backup-restore.mjs`).
 *
 * Verifies that a restored scratch/staging Supabase database has:
 *   1. All core catalog tables readable via PostgREST with expected non-empty counts
 *   2. Working `get_catalog_stats` RPC
 *   3. Working `search_editions_json` RPC returning paginated results
 *   4. RLS protection active (anonymous client cannot read `pending_submissions`
 *      or `user_library_entries`)
 *
 * Usage:
 *   RESTORE_TARGET_URL="http://127.0.0.1:54321" \
 *   RESTORE_TARGET_ANON_KEY="..." \
 *   node scripts/verify-backup-restore.mjs [--min-editions 1] [--json]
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

export function parseCliArgs(argv) {
  let minEditions = 1;
  let jsonOnly = false;
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--json') {
      jsonOnly = true;
    } else if (arg === '--min-editions') {
      const val = Number(argv[++i]);
      if (!Number.isFinite(val) || val < 0) {
        throw new Error('--min-editions must be a non-negative integer');
      }
      minEditions = Math.floor(val);
    } else if (arg === '--help' || arg === '-h') {
      return { help: true, minEditions, jsonOnly };
    } else {
      throw new Error(`Unknown flag: ${arg}`);
    }
  }
  return { help: false, minEditions, jsonOnly };
}

/**
 * Execute read-only verification checks against an injected Supabase client.
 */
export async function verifyRestoredDatabase(client, options = {}) {
  const minEditions = options.minEditions ?? 1;
  const startedAt = Date.now();
  const tableCounts = {};
  const failures = [];

  for (const table of CORE_TABLES) {
    const { count, error } = await client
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
  const { data: statsData, error: statsErr } = await client.rpc('get_catalog_stats');
  if (statsErr) {
    failures.push(`RPC get_catalog_stats failed: ${statsErr.message}`);
  } else {
    statsOk = true;
    statsSample = statsData;
  }

  // Verify JSON search RPC
  let searchOk = false;
  let searchRowCount = 0;
  const { data: searchData, error: searchErr } = await client.rpc('search_editions_json', {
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

  // Verify RLS still blocks anonymous access to private tables
  const rlsChecks = {};
  for (const privateTable of PRIVATE_TABLES) {
    const { data, error } = await client.from(privateTable).select('id').limit(1);
    const leakedRows = !error && Array.isArray(data) ? data.length : 0;
    rlsChecks[privateTable] = leakedRows === 0 ? 'blocked' : 'LEAKED';
    if (leakedRows > 0) {
      failures.push(`RLS regression: anonymous client read ${leakedRows} row(s) from "${privateTable}"`);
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
    '### RPC & RLS Checks',
    `- \`get_catalog_stats\`: ${report.rpcChecks.get_catalog_stats}`,
    `- \`search_editions_json\`: ${report.rpcChecks.search_editions_json}`,
    ...Object.entries(report.rlsChecks).map(
      ([table, status]) => `- Anonymous RLS check on \`${table}\`: **${status}**`,
    ),
  ];

  if (report.failures.length > 0) {
    lines.push('', '### Failures', ...report.failures.map((f) => `- ${f}`));
  }

  return lines.join('\n');
}

async function main() {
  const opts = parseCliArgs(process.argv.slice(2));
  if (opts.help) {
    console.log(
      'Usage: RESTORE_TARGET_URL=... RESTORE_TARGET_ANON_KEY=... node scripts/verify-backup-restore.mjs [--min-editions N] [--json]',
    );
    return;
  }

  const targetUrl = (process.env.RESTORE_TARGET_URL || '').trim();
  const anonKey = (process.env.RESTORE_TARGET_ANON_KEY || '').trim();
  if (!targetUrl || !anonKey) {
    console.error(
      'Error: RESTORE_TARGET_URL and RESTORE_TARGET_ANON_KEY environment variables are required.',
    );
    process.exit(2);
  }

  const client = createClient(targetUrl, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const report = await verifyRestoredDatabase(client, { minEditions: opts.minEditions });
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
