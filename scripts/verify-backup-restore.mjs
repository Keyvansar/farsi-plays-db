#!/usr/bin/env node
/**
 * Backup-restore verification script (`scripts/verify-backup-restore.mjs`).
 *
 * Verifies that a restored scratch/staging Supabase database has:
 *   1. All core catalog tables readable via PostgREST with expected non-empty counts
 *   2. Working `get_catalog_stats` and `search_editions_json` RPCs
 *   3. Real RLS verification on ALL private tables (`pending_submissions`,
 *      `user_library_entries`, `person_contact_requests`):
 *        - Distinguishes genuine PostgreSQL privilege/RLS denials (`42501`)
 *          from JWT/authentication failures (`PGRST301`) and unexpected DB/network
 *          errors (both of which FAIL verification).
 *        - When `RESTORE_TARGET_SERVICE_ROLE_KEY` is provided (recommended),
 *          verifies non-empty private rows via privileged client AND seeds/cleans
 *          temporary sentinel rows for any empty private table so every checked
 *          table is proven to hold real private data that `anon` cannot read.
 *        - With `--require-rls-proof`, EVERY private table must have verified
 *          privileged rows (> 0) and zero anonymous leakage; empty or unprovable
 *          tables FAIL the check rather than downgrading to warnings.
 *        - Verifies the `script-samples` Storage bucket exists with `public=false`.
 *
 * Usage:
 *   RESTORE_TARGET_URL="http://127.0.0.1:54321" \
 *   RESTORE_TARGET_ANON_KEY="..." \
 *   RESTORE_TARGET_SERVICE_ROLE_KEY="..." \
 *   node scripts/verify-backup-restore.mjs [--min-editions 1] [--require-rls-proof] [--json]
 */

import { createClient } from '@supabase/supabase-js';
import crypto from 'node:crypto';
import { pathToFileURL } from 'node:url';
import {
  assertSafeRestoreTargetUrl,
  parseAllowedProjectRefs,
} from './lib/restoreTargetGuard.mjs';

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

/**
 * Returns true ONLY for explicit PostgreSQL privilege / RLS denials (`42501`).
 * PostgREST authentication/JWT errors such as `PGRST301` ("JWT invalid") are
 * explicitly NOT permission denials and must fail verification.
 */
export function isExplicitRlsOrPermissionError(error) {
  if (!error) return false;
  const code = String(error.code || '').toUpperCase();
  const msg = String(error.message || '');
  if (code === 'PGRST301' || /\b(?:jwt|jws|unauthorized|invalid token)\b/i.test(msg)) {
    return false;
  }
  return (
    code === '42501' ||
    /permission denied|row-level security|insufficient_privilege/i.test(msg)
  );
}

export function parseCliArgs(argv) {
  let minEditions = 1;
  let jsonOnly = false;
  let requireRlsProof = false;
  const allowedProjectRefs = [];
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
    } else if (arg === '--allow-target-ref') {
      const ref = argv[++i] || '';
      if (!ref || ref.startsWith('--')) {
        throw new Error('Missing value for --allow-target-ref');
      }
      allowedProjectRefs.push(ref);
    } else if (arg === '--help' || arg === '-h') {
      return { help: true, minEditions, jsonOnly, requireRlsProof, allowedProjectRefs };
    } else {
      throw new Error(`Unknown flag: ${arg}`);
    }
  }
  return { help: false, minEditions, jsonOnly, requireRlsProof, allowedProjectRefs };
}

async function queryPrivilegedCount(adminClient, table) {
  const { count, error } = await adminClient
    .from(table)
    .select('*', { count: 'exact', head: true });
  if (error) {
    return { count: null, error };
  }
  return { count: typeof count === 'number' ? count : 0, error: null };
}

/**
 * Execute verification checks against injected `anonClient` and optional
 * privileged `adminClient` (service_role on the isolated scratch restore).
 */
export async function verifyRestoredDatabase(anonClient, options = {}) {
  const minEditions = options.minEditions ?? 1;
  const adminClient = options.adminClient ?? null;
  const requireRlsProof = Boolean(options.requireRlsProof);
  const resolvedTargetUrl = String(
    options.targetUrl || adminClient?.supabaseUrl || anonClient?.supabaseUrl || '',
  ).trim();
  if (resolvedTargetUrl) {
    assertSafeRestoreTargetUrl(resolvedTargetUrl, {
      allowedProjectRefs: options.allowedProjectRefs || [],
    });
  }
  const startedAt = Date.now();
  const tableCounts = {};
  const privilegedTableCounts = {};
  const failures = [];
  const warnings = [];

  for (const table of CORE_TABLES) {
    // Select `id` (not `*`) because column-level privacy revokes `anon` SELECT
    // on private columns of core tables (e.g. `farsi_editions.submitter_email`).
    const { count, error } = await anonClient
      .from(table)
      .select('id', { count: 'exact', head: true });
    if (error) {
      failures.push(`Core table "${table}" query failed: ${error.message || error.code || 'unknown error'}`);
      tableCounts[table] = null;
    } else {
      tableCounts[table] = typeof count === 'number' ? count : 0;
    }

    if (adminClient) {
      const priv = await queryPrivilegedCount(adminClient, table);
      if (priv.error) {
        failures.push(`Privileged core table "${table}" query failed: ${priv.error.message || priv.error.code || 'unknown error'}`);
        privilegedTableCounts[table] = null;
      } else {
        privilegedTableCounts[table] = priv.count;
      }
    }
  }

  const verifiedEditionsCount = adminClient
    ? (privilegedTableCounts.farsi_editions ?? 0)
    : (tableCounts.farsi_editions ?? 0);
  if (verifiedEditionsCount < minEditions) {
    failures.push(
      `farsi_editions count (${verifiedEditionsCount}) is below required minimum (${minEditions})`,
    );
  }
  const verifiedWorksCount = adminClient
    ? (privilegedTableCounts.works ?? 0)
    : (tableCounts.works ?? 0);
  if (verifiedWorksCount < 1) {
    failures.push(`works table is empty (${verifiedWorksCount})`);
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

  // Verify RLS on EVERY private table using known sentinel data + strict error distinction
  const rlsChecks = {};
  const seededRows = []; // Array of { table, id }
  const createdAuthUserIds = [];

  const ensureEphemeralAuthUsers = async (neededCount) => {
    if (!adminClient?.auth?.admin?.createUser) return [];
    while (createdAuthUserIds.length < neededCount) {
      const suffix = crypto.randomBytes(6).toString('hex');
      const { data: userData, error: userErr } = await adminClient.auth.admin.createUser({
        email: `restore-drill-sentinel-${createdAuthUserIds.length + 1}-${suffix}@example.invalid`,
        password: `Drill-${crypto.randomBytes(16).toString('hex')}!`,
        email_confirm: true,
      });
      if (userErr || !userData?.user?.id) {
        failures.push(
          `Failed creating ephemeral auth user for private-table RLS sentinel: ${userErr?.message || 'missing user id'}`,
        );
        return [];
      }
      createdAuthUserIds.push(userData.user.id);
    }
    return createdAuthUserIds.slice(0, neededCount);
  };

  try {
    if (adminClient) {
      // 1. Always seed a known sentinel row in pending_submissions so RLS proof
      //    verifies active privileged write/readback + anonymous invisibility.
      const { data: insertedPending, error: seedPendingErr } = await adminClient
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

      if (seedPendingErr || !insertedPending?.id) {
        failures.push(
          `Failed seeding private RLS sentinel row in "pending_submissions": ${seedPendingErr?.message || 'missing id'}`,
        );
      } else {
        seededRows.push({ table: 'pending_submissions', id: insertedPending.id });
        const { data: privSentinel, error: privReadErr } = await adminClient
          .from('pending_submissions')
          .select('id')
          .eq('id', insertedPending.id);
        if (privReadErr || !Array.isArray(privSentinel) || privSentinel.length !== 1) {
          failures.push(
            `Privileged verification failed to read back "pending_submissions" sentinel row: ${privReadErr?.message || 'not found'}`,
          );
        }
      }

      // 2. Check existing counts on user_library_entries and person_contact_requests;
      //    when either is empty and auth.admin is available, seed ephemeral sentinel rows
      //    so strict RLS proof covers every private table without skipping empty ones.
      const libPre = await queryPrivilegedCount(adminClient, 'user_library_entries');
      const contactPre = await queryPrivilegedCount(adminClient, 'person_contact_requests');

      const needsLibSentinel = libPre.error === null && libPre.count === 0;
      const needsContactSentinel = contactPre.error === null && contactPre.count === 0;

      if ((needsLibSentinel || needsContactSentinel) && adminClient.auth?.admin?.createUser) {
        const users = await ensureEphemeralAuthUsers(needsContactSentinel ? 2 : 1);

        if (needsLibSentinel && users.length >= 1) {
          const { data: sampleEds, error: edErr } = await adminClient
            .from('farsi_editions')
            .select('id')
            .limit(1);
          const sampleEditionId = Array.isArray(sampleEds) ? sampleEds[0]?.id : null;
          if (edErr || !sampleEditionId) {
            if (requireRlsProof) {
              failures.push(
                `Cannot seed "user_library_entries" sentinel because no farsi_editions row was readable: ${edErr?.message || 'empty'}`,
              );
            }
          } else {
            const { data: insertedLib, error: seedLibErr } = await adminClient
              .from('user_library_entries')
              .insert({
                user_id: users[0],
                edition_id: sampleEditionId,
                reading_status: 'read',
                is_owned: true,
                personal_note: 'یادداشت آزمایشی بازیابی بکاپ',
              })
              .select('id')
              .single();

            if (seedLibErr || !insertedLib?.id) {
              failures.push(
                `Failed seeding private RLS sentinel row in "user_library_entries": ${seedLibErr?.message || 'missing id'}`,
              );
            } else {
              seededRows.push({ table: 'user_library_entries', id: insertedLib.id });
            }
          }
        }

        if (needsContactSentinel && users.length >= 2) {
          const { data: insertedContact, error: seedContactErr } = await adminClient
            .from('person_contact_requests')
            .insert({
              requester_user_id: users[0],
              target_user_id: users[1],
              person_name: 'نویسنده آزمایشی بکاپ',
              person_name_norm: 'نویسنده آزمایشی بکاپ',
              person_role: 'playwright',
              subject_type: 'read_script',
              requester_name: 'کاربر آزمایشی بکاپ',
              message: 'پیام آزمایشی برای راستی‌آزمایی امنیت بازیابی بکاپ.',
            })
            .select('id')
            .single();

          if (seedContactErr || !insertedContact?.id) {
            failures.push(
              `Failed seeding private RLS sentinel row in "person_contact_requests": ${seedContactErr?.message || 'missing id'}`,
            );
          } else {
            seededRows.push({ table: 'person_contact_requests', id: insertedContact.id });
          }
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
        const { count, error: countErr } = await queryPrivilegedCount(adminClient, privateTable);
        if (countErr) {
          failures.push(`Privileged count on "${privateTable}" failed: ${countErr.message}`);
        } else {
          privilegedCount = count;
        }
      }

      const { data: anonData, error: anonErr } = await anonClient
        .from(privateTable)
        .select('id')
        .limit(1);

      if (anonErr) {
        if (isExplicitRlsOrPermissionError(anonErr)) {
          if (requireRlsProof && (privilegedCount === null || privilegedCount < 1)) {
            rlsChecks[privateTable] = 'UNPROVEN_EMPTY_TABLE (permission_denied_with_0_rows)';
            failures.push(
              `Cannot prove RLS on "${privateTable}" because it has 0 privileged rows (--require-rls-proof requires known private records in every checked table).`,
            );
          } else {
            rlsChecks[privateTable] =
              privilegedCount !== null && privilegedCount > 0
                ? `verified_permission_denied (privileged_rows=${privilegedCount})`
                : 'permission_denied';
          }
        } else {
          rlsChecks[privateTable] = `AUTH_OR_QUERY_ERROR (${anonErr.code || 'ERR'}: ${anonErr.message})`;
          failures.push(
            `Unexpected authentication or query error while checking anonymous access to "${privateTable}" (not an RLS denial): [${anonErr.code || 'ERR'}] ${anonErr.message}`,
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
        if (requireRlsProof) {
          failures.push(
            `Cannot prove RLS on "${privateTable}" because it has 0 privileged rows (--require-rls-proof requires known private records in every checked table).`,
          );
        } else {
          warnings.push(
            `Private table "${privateTable}" has 0 rows in the restored DB; seed a private test record or run tests/db/rls-authorization.test.mjs for full proof.`,
          );
        }
      } else {
        rlsChecks[privateTable] = 'unverified_no_service_key (anon_rows=0)';
      }
    }
  } finally {
    if (adminClient) {
      for (const row of seededRows.reverse()) {
        try {
          await adminClient.from(row.table).delete().eq('id', row.id);
        } catch {
          // Best-effort sentinel cleanup
        }
      }
      if (adminClient.auth?.admin?.deleteUser) {
        for (const uid of createdAuthUserIds) {
          try {
            await adminClient.auth.admin.deleteUser(uid);
          } catch {
            // Best-effort ephemeral auth user cleanup
          }
        }
      }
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
    privilegedTableCounts,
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
  const hasPrivCounts =
    report.privilegedTableCounts && Object.keys(report.privilegedTableCounts).length > 0;
  const lines = [
    `## Backup-Restore Verification Summary (${report.ok ? 'PASS' : 'FAIL'})`,
    `- **Checked at:** ${report.checkedAt}`,
    `- **Duration:** ${report.durationMs} ms`,
    `- **Minimum editions threshold:** ${report.minEditions}`,
    '',
    '### Core Table Counts',
    hasPrivCounts
      ? '| Table | Anon-Visible Rows | Total Restored Rows |'
      : '| Table | Visible Rows |',
    hasPrivCounts ? '| --- | ---: | ---: |' : '| --- | ---: |',
    ...Object.entries(report.tableCounts).map(([table, count]) => {
      const anonVal = count === null ? 'ERROR' : count;
      if (!hasPrivCounts) return `| \`${table}\` | ${anonVal} |`;
      const privCount = report.privilegedTableCounts[table];
      const privVal = privCount === null || privCount === undefined ? 'ERROR' : privCount;
      return `| \`${table}\` | ${anonVal} | ${privVal} |`;
    }),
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
      'Usage: RESTORE_TARGET_URL=... RESTORE_TARGET_ANON_KEY=... [RESTORE_TARGET_SERVICE_ROLE_KEY=...] node scripts/verify-backup-restore.mjs [--min-editions N] [--require-rls-proof] [--allow-target-ref <ref>] [--json]',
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

  const allowedProjectRefs = parseAllowedProjectRefs([
    ...parseAllowedProjectRefs(process.env.RESTORE_ALLOWED_PROJECT_REFS || ''),
    ...opts.allowedProjectRefs,
  ]);
  assertSafeRestoreTargetUrl(targetUrl, { allowedProjectRefs });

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
    targetUrl,
    allowedProjectRefs,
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
