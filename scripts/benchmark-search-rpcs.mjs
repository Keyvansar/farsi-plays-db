#!/usr/bin/env node
/**
 * Search RPC EXPLAIN (ANALYZE, BUFFERS) & Write-Overhead Benchmark Utility
 * (`scripts/benchmark-search-rpcs.mjs`).
 *
 * Produces concrete, reproducible PostgreSQL execution plans, latencies, buffer
 * usage, nested RPC query plans via `auto_explain` (when permitted), GIN trigram
 * index usage verification, index disk footprint, and rolled-back INSERT/UPDATE
 * write-overhead measurements for the refactored search RPCs
 * (`search_editions_json`, `search_books_json`, `search_productions_json`).
 *
 * Failure conditions (fail-closed):
 *   - Any RPC exceeds `--max-ms` (checks MAX execution time across all runs)
 *     or `--max-median-ms` (checks MEDIAN execution time across all runs).
 *   - Any required GIN trigram index probe fails to use its expected index
 *     (unless `--allow-missing-indexes` is explicitly passed for empty DBs).
 *   - When nested `auto_explain` capture succeeds on an RPC with `expectedNestedIndexes`,
 *     any missing expected GIN index inside the RPC's actual nested plan fails the run.
 *
 * Safety:
 *   - Read queries run inside `BEGIN READ ONLY; ... ROLLBACK;`.
 *   - Write-overhead probes run inside `BEGIN; ... ROLLBACK;` so zero rows are
 *     persisted even against a staging/restored clone.
 *   - Refuses to execute write-overhead probes against the live production
 *     project host (`fznjnpbomymaufuskeyt`) unless `--skip-writes` is set.
 *
 * Usage:
 *   # Local Supabase (default postgresql://postgres:postgres@127.0.0.1:54322/postgres)
 *   node scripts/benchmark-search-rpcs.mjs --runs 3 --max-median-ms 250 --max-ms 500
 *
 *   # Restored scratch or staging DB
 *   DATABASE_URL="postgresql://..." node scripts/benchmark-search-rpcs.mjs --runs 3 --max-ms 500 --out backups/drills/search-benchmark.md
 */

import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { KNOWN_PRODUCTION_PROJECT_REF } from './lib/restoreTargetGuard.mjs';

export const DEFAULT_LOCAL_DB_URL = 'postgresql://postgres:postgres@127.0.0.1:54322/postgres';

export const RPC_BENCHMARK_CASES = [
  {
    id: 'editions_broad_all',
    label: 'search_editions_json (scope=all, published_only)',
    sql: `SELECT count(*) FROM public.search_editions_json('{"search_term":"هملت","status":"published_only","search_scope":"all","page_size":20}'::jsonb)`,
    expectedNestedIndexes: [
      'idx_farsi_editions_title_search_key_trgm',
      'idx_works_playwright_fa_search_key_trgm',
    ],
  },
  {
    id: 'editions_empty_browse',
    label: 'search_editions_json (empty browse Fast Path A)',
    sql: `SELECT count(*) FROM public.search_editions_json('{"search_term":"","status":"published_only","page_size":20}'::jsonb)`,
    expectedNestedIndexes: [],
  },
  {
    id: 'editions_scope_title',
    label: 'search_editions_json (scope=title)',
    sql: `SELECT count(*) FROM public.search_editions_json('{"search_term":"باغ آلبالو","search_scope":"title","page_size":20}'::jsonb)`,
    expectedNestedIndexes: ['idx_farsi_editions_title_search_key_trgm'],
  },
  {
    id: 'editions_scope_author',
    label: 'search_editions_json (scope=author)',
    sql: `SELECT count(*) FROM public.search_editions_json('{"search_term":"چخوف","search_scope":"author","page_size":20}'::jsonb)`,
    expectedNestedIndexes: ['idx_works_playwright_fa_search_key_trgm'],
  },
  {
    id: 'editions_scope_translator',
    label: 'search_editions_json (scope=translator)',
    sql: `SELECT count(*) FROM public.search_editions_json('{"search_term":"دریابندری","search_scope":"translator","page_size":20}'::jsonb)`,
    expectedNestedIndexes: ['idx_farsi_editions_translator_fa_search_key_trgm'],
  },
  {
    id: 'editions_scope_publisher',
    label: 'search_editions_json (scope=publisher)',
    sql: `SELECT count(*) FROM public.search_editions_json('{"search_term":"نشر نی","search_scope":"publisher","page_size":20}'::jsonb)`,
    expectedNestedIndexes: ['idx_farsi_editions_publisher_search_key_trgm'],
  },
  {
    id: 'editions_scope_synopsis',
    label: 'search_editions_json (scope=synopsis)',
    sql: `SELECT count(*) FROM public.search_editions_json('{"search_term":"تئاتر","search_scope":"synopsis","page_size":20}'::jsonb)`,
    expectedNestedIndexes: ['idx_farsi_editions_synopsis_search_key_trgm'],
  },
  {
    id: 'books_broad_all',
    label: 'search_books_json (scope=all)',
    sql: `SELECT count(*) FROM public.search_books_json('{"search_term":"چخوف","search_scope":"all","page_size":20}'::jsonb)`,
    expectedNestedIndexes: ['idx_books_title_search_key_trgm'],
  },
  {
    id: 'productions_broad_all',
    label: 'search_productions_json (broad)',
    sql: `SELECT count(*) FROM public.search_productions_json('{"search_term":"تهران","page_size":20}'::jsonb)`,
    expectedNestedIndexes: [],
  },
];

export const INDEX_PROBE_CASES = [
  {
    id: 'gin_editions_title',
    expectedIndex: 'idx_farsi_editions_title_search_key_trgm',
    sql: `SELECT id FROM public.farsi_editions WHERE public.normalize_farsi_search_key(title_fa) ILIKE '%هملت%'`,
  },
  {
    id: 'gin_editions_synopsis',
    expectedIndex: 'idx_farsi_editions_synopsis_search_key_trgm',
    sql: `SELECT id FROM public.farsi_editions WHERE synopsis IS NOT NULL AND synopsis <> '' AND public.normalize_farsi_search_key(synopsis) ILIKE '%تئاتر%'`,
  },
  {
    id: 'gin_editions_translator_fa',
    expectedIndex: 'idx_farsi_editions_translator_fa_search_key_trgm',
    sql: `SELECT id FROM public.farsi_editions WHERE cardinality(translator_fa) > 0 AND public.normalize_farsi_array_search_key(translator_fa) ILIKE '%دریابندری%'`,
  },
  {
    id: 'gin_works_playwright_fa',
    expectedIndex: 'idx_works_playwright_fa_search_key_trgm',
    sql: `SELECT id FROM public.works WHERE cardinality(playwright_fa) > 0 AND public.normalize_farsi_array_search_key(playwright_fa) ILIKE '%چخوف%'`,
  },
  {
    id: 'gin_books_title',
    expectedIndex: 'idx_books_title_search_key_trgm',
    sql: `SELECT id FROM public.books WHERE public.normalize_farsi_search_key(title_fa) ILIKE '%هملت%'`,
  },
];

export function parseCliArgs(argv) {
  const opts = {
    dbUrl: '',
    runs: 3,
    maxMs: null,
    maxMedianMs: null,
    skipWrites: false,
    allowMissingIndexes: false,
    outFile: '',
    jsonOnly: false,
    help: false,
  };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--help' || arg === '-h') {
      opts.help = true;
    } else if (arg === '--skip-writes') {
      opts.skipWrites = true;
    } else if (arg === '--allow-missing-indexes') {
      opts.allowMissingIndexes = true;
    } else if (arg === '--json') {
      opts.jsonOnly = true;
    } else if (arg === '--db-url') {
      opts.dbUrl = argv[++i] || '';
      if (!opts.dbUrl) throw new Error('Missing value for --db-url');
    } else if (arg === '--runs') {
      const val = Number(argv[++i]);
      if (!Number.isInteger(val) || val < 1 || val > 25) {
        throw new Error('--runs must be an integer between 1 and 25');
      }
      opts.runs = val;
    } else if (arg === '--max-ms') {
      const val = Number(argv[++i]);
      if (!Number.isFinite(val) || val <= 0) {
        throw new Error('--max-ms must be a positive number');
      }
      opts.maxMs = val;
    } else if (arg === '--max-median-ms') {
      const val = Number(argv[++i]);
      if (!Number.isFinite(val) || val <= 0) {
        throw new Error('--max-median-ms must be a positive number');
      }
      opts.maxMedianMs = val;
    } else if (arg === '--out') {
      opts.outFile = argv[++i] || '';
      if (!opts.outFile) throw new Error('Missing value for --out');
    } else {
      throw new Error(`Unknown flag: ${arg}`);
    }
  }
  return opts;
}

export function computeMedian(values) {
  if (!Array.isArray(values) || values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 1) return sorted[mid];
  return (sorted[mid - 1] + sorted[mid]) / 2;
}

function collectPlanNodes(node, acc) {
  if (!node || typeof node !== 'object') return;
  acc.nodeTypes.add(String(node['Node Type'] || ''));
  if (node['Index Name']) {
    acc.indexesUsed.add(String(node['Index Name']));
  }
  if (node['Node Type'] === 'Seq Scan' && node['Relation Name']) {
    acc.seqScans.add(String(node['Relation Name']));
  }
  if (Array.isArray(node.Plans)) {
    for (const child of node.Plans) {
      collectPlanNodes(child, acc);
    }
  }
}

/**
 * Parse raw JSON output from `EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON)` and
 * extract timing, root buffer counters (cumulative across child nodes & PL/pgSQL),
 * index names used, and sequential scans.
 */
export function parseExplainJson(rawJsonText) {
  const parsed = typeof rawJsonText === 'string' ? JSON.parse(rawJsonText) : rawJsonText;
  const entry = Array.isArray(parsed) ? parsed[0] : parsed;
  if (!entry || typeof entry !== 'object' || !entry.Plan) {
    throw new Error('Unexpected EXPLAIN (FORMAT JSON) payload: missing root Plan');
  }

  const root = entry.Plan;
  const acc = {
    nodeTypes: new Set(),
    indexesUsed: new Set(),
    seqScans: new Set(),
  };
  collectPlanNodes(root, acc);

  return {
    planningTimeMs: Number(entry['Planning Time'] ?? 0),
    executionTimeMs: Number(entry['Execution Time'] ?? 0),
    actualRows: Number(root['Actual Rows'] ?? 0),
    sharedHitBlocks: Number(root['Shared Hit Blocks'] ?? 0),
    sharedReadBlocks: Number(root['Shared Read Blocks'] ?? 0),
    sharedDirtiedBlocks: Number(root['Shared Dirtied Blocks'] ?? 0),
    indexesUsed: Array.from(acc.indexesUsed).sort(),
    seqScans: Array.from(acc.seqScans).sort(),
    nodeTypes: Array.from(acc.nodeTypes).filter(Boolean).sort(),
  };
}

/**
 * Parse PostgreSQL `auto_explain` JSON plans emitted via `NOTICE:` lines on stderr
 * (`auto_explain.log_format = json`, `auto_explain.log_level = notice`,
 * `auto_explain.log_nested_statements = on`).
 */
export function parseAutoExplainNotices(stderrText) {
  const text = String(stderrText || '');
  const plans = [];
  const headerRe = /NOTICE:\s+duration:\s+([0-9.]+)\s+ms\s+plan:\s*/g;
  let match;

  while ((match = headerRe.exec(text)) !== null) {
    const durationMs = Number(match[1]);
    let idx = text.indexOf('{', headerRe.lastIndex);
    if (idx < 0) break;

    let depth = 0;
    let inString = false;
    let escaped = false;
    let endIdx = -1;

    for (let i = idx; i < text.length; i += 1) {
      const ch = text[i];
      if (inString) {
        if (escaped) {
          escaped = false;
        } else if (ch === '\\') {
          escaped = true;
        } else if (ch === '"') {
          inString = false;
        }
      } else if (ch === '"') {
        inString = true;
      } else if (ch === '{') {
        depth += 1;
      } else if (ch === '}') {
        depth -= 1;
        if (depth === 0) {
          endIdx = i;
          break;
        }
      }
    }

    if (endIdx < 0) break;
    const rawObj = text.slice(idx, endIdx + 1);
    try {
      const obj = JSON.parse(rawObj);
      if (obj && obj.Plan) {
        const acc = {
          nodeTypes: new Set(),
          indexesUsed: new Set(),
          seqScans: new Set(),
        };
        collectPlanNodes(obj.Plan, acc);
        plans.push({
          durationMs,
          queryText: String(obj['Query Text'] || '').trim(),
          indexesUsed: Array.from(acc.indexesUsed).sort(),
          seqScans: Array.from(acc.seqScans).sort(),
          nodeTypes: Array.from(acc.nodeTypes).filter(Boolean).sort(),
          sharedHitBlocks: Number(obj.Plan['Shared Hit Blocks'] ?? 0),
          sharedReadBlocks: Number(obj.Plan['Shared Read Blocks'] ?? 0),
        });
      }
    } catch {
      // Skip malformed fragments without aborting remaining notices
    }
    headerRe.lastIndex = endIdx + 1;
  }

  const allIndexesUsed = Array.from(new Set(plans.flatMap((p) => p.indexesUsed))).sort();
  const allSeqScans = Array.from(new Set(plans.flatMap((p) => p.seqScans))).sort();

  return {
    nestedStatementCount: plans.length,
    indexesUsed: allIndexesUsed,
    seqScans: allSeqScans,
    plans,
  };
}

/**
 * Evaluate benchmark results against latency thresholds (`maxMs` on MAX
 * execution time, `maxMedianMs` on MEDIAN execution time), required direct
 * index probes, and captured nested RPC plans.
 */
export function evaluateBenchmarkReport({
  rpcResults,
  indexProbes,
  maxMs = null,
  maxMedianMs = null,
  allowMissingIndexes = false,
}) {
  const failures = [];
  const warnings = [];

  for (const r of rpcResults) {
    if (maxMedianMs !== null && r.medianExecutionMs > maxMedianMs) {
      failures.push(
        `RPC "${r.id}" median execution time (${r.medianExecutionMs.toFixed(2)} ms) exceeded --max-median-ms budget (${maxMedianMs} ms)`,
      );
    }
    if (maxMs !== null && r.maxExecutionMs > maxMs) {
      failures.push(
        `RPC "${r.id}" max execution time (${r.maxExecutionMs.toFixed(2)} ms) exceeded --max-ms budget (${maxMs} ms)`,
      );
    }

    const expectedNested = Array.isArray(r.expectedNestedIndexes) ? r.expectedNestedIndexes : [];
    if (expectedNested.length > 0) {
      if (r.nestedPlanStatus === 'captured') {
        const missingNested = expectedNested.filter(
          (idxName) => !(r.nestedIndexesUsed || []).includes(idxName),
        );
        if (missingNested.length > 0 && !allowMissingIndexes) {
          failures.push(
            `RPC "${r.id}" nested execution plan did not use expected GIN index(es): ${missingNested.join(', ')} (used: ${(r.nestedIndexesUsed || []).join(', ') || 'none'})`,
          );
        }
      } else if (r.nestedPlanStatus === 'unavailable_non_superuser') {
        warnings.push(
          `RPC "${r.id}" nested plan capture via auto_explain was skipped (requires superuser, e.g. local supabase start DB).`,
        );
      }
    }
  }

  for (const p of indexProbes) {
    if (!p.matchedExpectedIndex) {
      const msg = `Index probe "${p.id}" did not use expected index "${p.expectedIndex}" (used: ${p.indexesUsed.join(', ') || 'seq scan'})`;
      if (allowMissingIndexes) {
        warnings.push(msg);
      } else {
        failures.push(msg);
      }
    }
  }

  return {
    ok: failures.length === 0,
    failures,
    warnings,
  };
}

function runPsqlFull(dbUrl, sql) {
  const res = spawnSync(
    'psql',
    [dbUrl, '-v', 'ON_ERROR_STOP=1', '-X', '-q', '-t', '-A', '-f', '-'],
    { input: `${sql}\n`, encoding: 'utf8', maxBuffer: 32 * 1024 * 1024 },
  );
  if (res.error) {
    throw res.error;
  }
  if (res.status !== 0) {
    throw new Error((res.stderr || res.stdout || `psql exited with status ${res.status}`).trim());
  }
  return {
    stdout: String(res.stdout || '').trim(),
    stderr: String(res.stderr || '').trim(),
  };
}

function runExplainReadOnly(dbUrl, querySql) {
  const wrapped = `BEGIN READ ONLY;\nEXPLAIN (ANALYZE, BUFFERS, FORMAT JSON) ${querySql};\nROLLBACK;`;
  const { stdout } = runPsqlFull(dbUrl, wrapped);
  const startIdx = stdout.indexOf('[');
  const endIdx = stdout.lastIndexOf(']');
  if (startIdx < 0 || endIdx < startIdx) {
    throw new Error(`Could not locate EXPLAIN JSON array in psql output: ${stdout.slice(0, 200)}`);
  }
  return parseExplainJson(stdout.slice(startIdx, endIdx + 1));
}

function captureNestedRpcPlan(dbUrl, querySql) {
  const wrapped = [
    'BEGIN READ ONLY;',
    "LOAD 'auto_explain';",
    "SET LOCAL client_min_messages = 'notice';",
    'SET LOCAL auto_explain.log_min_duration = 0;',
    'SET LOCAL auto_explain.log_analyze = on;',
    'SET LOCAL auto_explain.log_buffers = on;',
    'SET LOCAL auto_explain.log_nested_statements = on;',
    'SET LOCAL auto_explain.log_format = json;',
    "SET LOCAL auto_explain.log_level = 'notice';",
    `${querySql};`,
    'ROLLBACK;',
  ].join('\n');
  try {
    const { stderr } = runPsqlFull(dbUrl, wrapped);
    const parsed = parseAutoExplainNotices(stderr);
    return {
      status: 'captured',
      ...parsed,
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (/permission denied|must be superuser|access to library .* is not allowed/i.test(msg)) {
      return {
        status: 'unavailable_non_superuser',
        nestedStatementCount: 0,
        indexesUsed: [],
        seqScans: [],
        plans: [],
      };
    }
    throw err;
  }
}

function runRolledBackWriteProbe(dbUrl, label, writeSql) {
  const wrapped = `BEGIN; EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON) ${writeSql}; ROLLBACK;`;
  const { stdout } = runPsqlFull(dbUrl, wrapped);
  const startIdx = stdout.indexOf('[');
  const endIdx = stdout.lastIndexOf(']');
  if (startIdx < 0 || endIdx < startIdx) {
    throw new Error(`Could not locate EXPLAIN JSON for write probe "${label}"`);
  }
  return parseExplainJson(stdout.slice(startIdx, endIdx + 1));
}

function queryTrgmIndexSizes(dbUrl) {
  const sql = `
    SELECT json_agg(row_to_json(t))
    FROM (
      SELECT
        c.relname AS table_name,
        i.relname AS index_name,
        pg_relation_size(i.oid) AS size_bytes,
        pg_size_pretty(pg_relation_size(i.oid)) AS size_pretty
      FROM pg_index x
      JOIN pg_class c ON c.oid = x.indrelid
      JOIN pg_class i ON i.oid = x.indexrelid
      JOIN pg_namespace n ON n.oid = c.relnamespace
      WHERE n.nspname = 'public'
        AND i.relname LIKE '%trgm%'
      ORDER BY pg_relation_size(i.oid) DESC, i.relname ASC
    ) t;
  `;
  const { stdout } = runPsqlFull(dbUrl, sql);
  if (!stdout || stdout === 'null') return [];
  return JSON.parse(stdout);
}

export function formatBenchmarkMarkdown(report) {
  const budgetNotes = [];
  if (report.maxMedianMs !== null && report.maxMedianMs !== undefined) {
    budgetNotes.push(`median <= ${report.maxMedianMs} ms`);
  }
  if (report.maxMs !== null && report.maxMs !== undefined) {
    budgetNotes.push(`max <= ${report.maxMs} ms`);
  }

  const lines = [
    `## Search RPC Performance & Index Verification (${report.ok ? 'PASS' : 'FAIL'})`,
    `- **Measured at:** ${report.measuredAt}`,
    `- **Runs per query:** ${report.runs}`,
    `- **Latency budgets:** ${budgetNotes.length ? budgetNotes.join(', ') : 'informational'}`,
    '',
    '### Search RPC End-to-End Latency & Nested Plan Verification (`EXPLAIN (ANALYZE, BUFFERS)` + `auto_explain`)',
    '| Case | Median (ms) | Max (ms) | Planning (ms) | Shared Hit | Shared Read | Nested GIN Indexes Used | Status |',
    '| --- | ---: | ---: | ---: | ---: | ---: | --- | --- |',
    ...report.rpcResults.map((r) => {
      const overMedian =
        report.maxMedianMs !== null &&
        report.maxMedianMs !== undefined &&
        r.medianExecutionMs > report.maxMedianMs;
      const overMax =
        report.maxMs !== null && report.maxMs !== undefined && r.maxExecutionMs > report.maxMs;
      const expectedNested = Array.isArray(r.expectedNestedIndexes) ? r.expectedNestedIndexes : [];
      const missingNested =
        r.nestedPlanStatus === 'captured' &&
        expectedNested.some((idx) => !(r.nestedIndexesUsed || []).includes(idx));
      const status = overMedian || overMax ? 'OVER_BUDGET' : missingNested ? 'MISSING_INDEX' : 'OK';
      const nestedSummary =
        r.nestedPlanStatus === 'captured'
          ? (r.nestedIndexesUsed || []).length > 0
            ? r.nestedIndexesUsed.map((x) => `\`${x}\``).join(', ')
            : '_(none)_'
          : r.nestedPlanStatus === 'unavailable_non_superuser'
            ? '_(auto_explain requires superuser)_'
            : '_(not captured)_';
      return `| \`${r.id}\` (${r.label}) | ${r.medianExecutionMs.toFixed(2)} | ${r.maxExecutionMs.toFixed(2)} | ${r.medianPlanningMs.toFixed(2)} | ${r.sharedHitBlocks} | ${r.sharedReadBlocks} | ${nestedSummary} | ${status} |`;
    }),
    '',
    '### Direct GIN Trigram Index Plan Verification',
    '| Probe | Expected Index | Indexes Used | Exec (ms) | Index Hit |',
    '| --- | --- | --- | ---: | --- |',
    ...report.indexProbes.map(
      (p) =>
        `| \`${p.id}\` | \`${p.expectedIndex}\` | ${p.indexesUsed.length ? p.indexesUsed.map((x) => `\`${x}\``).join(', ') : '_(seq scan)_'} | ${p.executionTimeMs.toFixed(2)} | ${p.matchedExpectedIndex ? 'YES' : 'NO (FAIL)'} |`,
    ),
  ];

  if (report.writeProbes.length > 0) {
    lines.push(
      '',
      '### Write-Overhead Probes (Rolled Back — Zero Data Mutated)',
      '| Probe | Exec (ms) | Shared Hit | Shared Dirtied |',
      '| --- | ---: | ---: | ---: |',
      ...report.writeProbes.map(
        (w) =>
          `| \`${w.id}\` | ${w.executionTimeMs.toFixed(2)} | ${w.sharedHitBlocks} | ${w.sharedDirtiedBlocks} |`,
      ),
    );
  }

  if (report.trgmIndexes.length > 0) {
    const totalBytes = report.trgmIndexes.reduce((sum, idx) => sum + Number(idx.size_bytes || 0), 0);
    lines.push(
      '',
      `### Trigram GIN Index Footprint (${report.trgmIndexes.length} indexes, ${(totalBytes / (1024 * 1024)).toFixed(2)} MB total)`,
      '| Table | Index | Size |',
      '| --- | --- | ---: |',
      ...report.trgmIndexes.map(
        (idx) => `| \`${idx.table_name}\` | \`${idx.index_name}\` | ${idx.size_pretty} |`,
      ),
    );
  }

  if (Array.isArray(report.warnings) && report.warnings.length > 0) {
    lines.push('', '### Warnings', ...report.warnings.map((w) => `- ${w}`));
  }

  if (report.failures.length > 0) {
    lines.push('', '### Failures', ...report.failures.map((f) => `- ${f}`));
  }

  return lines.join('\n');
}

function main() {
  const opts = parseCliArgs(process.argv.slice(2));
  if (opts.help) {
    console.log(
      'Usage: [DATABASE_URL=...] node scripts/benchmark-search-rpcs.mjs [--db-url <url>] [--runs N] [--max-median-ms N] [--max-ms N] [--skip-writes] [--allow-missing-indexes] [--out <file.md>] [--json]',
    );
    return;
  }

  const dbUrl = (opts.dbUrl || process.env.DATABASE_URL || DEFAULT_LOCAL_DB_URL).trim();
  const isProductionTarget = dbUrl.toLowerCase().includes(KNOWN_PRODUCTION_PROJECT_REF);
  if (isProductionTarget && !opts.skipWrites) {
    throw new Error(
      `Refusing to run write-overhead probes against production project "${KNOWN_PRODUCTION_PROJECT_REF}". Target a local/staging DB or pass --skip-writes for read-only benchmarking.`,
    );
  }

  const rpcResults = [];

  for (const testCase of RPC_BENCHMARK_CASES) {
    const execTimes = [];
    const planTimes = [];
    let lastPlan = null;
    for (let run = 0; run < opts.runs; run += 1) {
      lastPlan = runExplainReadOnly(dbUrl, testCase.sql);
      execTimes.push(lastPlan.executionTimeMs);
      planTimes.push(lastPlan.planningTimeMs);
    }
    const nested = captureNestedRpcPlan(dbUrl, testCase.sql);
    rpcResults.push({
      id: testCase.id,
      label: testCase.label,
      expectedNestedIndexes: testCase.expectedNestedIndexes || [],
      medianExecutionMs: computeMedian(execTimes),
      maxExecutionMs: Math.max(...execTimes),
      medianPlanningMs: computeMedian(planTimes),
      sharedHitBlocks: lastPlan.sharedHitBlocks,
      sharedReadBlocks: lastPlan.sharedReadBlocks,
      nestedPlanStatus: nested.status,
      nestedStatementCount: nested.nestedStatementCount,
      nestedIndexesUsed: nested.indexesUsed,
      nestedSeqScans: nested.seqScans,
    });
  }

  const indexProbes = INDEX_PROBE_CASES.map((probe) => {
    const plan = runExplainReadOnly(dbUrl, probe.sql);
    const matchedExpectedIndex = plan.indexesUsed.includes(probe.expectedIndex);
    return {
      id: probe.id,
      expectedIndex: probe.expectedIndex,
      indexesUsed: plan.indexesUsed,
      seqScans: plan.seqScans,
      executionTimeMs: plan.executionTimeMs,
      matchedExpectedIndex,
    };
  });

  const writeProbes = [];
  if (!opts.skipWrites) {
    const writeCases = [
      {
        id: 'insert_work_with_trgm_indexes',
        sql: `INSERT INTO public.works (original_title, title_en, source_language, playwright_fa, playwright_latin, playwright_aliases, alternative_titles) VALUES ('نمایش آزمایشی بنچمارک', 'Benchmark Play', 'fa', ARRAY['نویسنده بنچمارک'], ARRAY['Benchmark Author'], ARRAY['مستعار بنچمارک'], ARRAY['عنوان دوم بنچمارک'])`,
      },
      {
        id: 'insert_book_with_trgm_indexes',
        sql: `INSERT INTO public.books (title_fa, publisher, isbn, publication_year_solar, total_page_count, is_collection, publication_status) VALUES ('کتاب آزمایشی بنچمارک', 'نشر بنچمارک', '978-600-0000-001-1', 1403, 120, false, 'published')`,
      },
    ];
    for (const wc of writeCases) {
      const plan = runRolledBackWriteProbe(dbUrl, wc.id, wc.sql);
      writeProbes.push({
        id: wc.id,
        executionTimeMs: plan.executionTimeMs,
        sharedHitBlocks: plan.sharedHitBlocks,
        sharedDirtiedBlocks: plan.sharedDirtiedBlocks,
      });
    }
  }

  const trgmIndexes = queryTrgmIndexSizes(dbUrl);
  const evaluation = evaluateBenchmarkReport({
    rpcResults,
    indexProbes,
    maxMs: opts.maxMs,
    maxMedianMs: opts.maxMedianMs,
    allowMissingIndexes: opts.allowMissingIndexes,
  });

  const report = {
    ok: evaluation.ok,
    measuredAt: new Date().toISOString(),
    runs: opts.runs,
    maxMs: opts.maxMs,
    maxMedianMs: opts.maxMedianMs,
    rpcResults,
    indexProbes,
    writeProbes,
    trgmIndexes,
    warnings: evaluation.warnings,
    failures: evaluation.failures,
  };

  const md = formatBenchmarkMarkdown(report);
  if (opts.outFile) {
    const resolvedOut = path.resolve(opts.outFile);
    fs.mkdirSync(path.dirname(resolvedOut), { recursive: true });
    fs.writeFileSync(resolvedOut, `${md}\n`, 'utf8');
  }

  if (opts.jsonOnly) {
    console.log(JSON.stringify(report, null, 2));
  } else {
    console.log(md);
  }

  if (!report.ok) {
    process.exit(1);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    main();
  } catch (err) {
    console.error(
      `benchmark-search-rpcs failed: ${err instanceof Error ? err.message : String(err)}`,
    );
    process.exit(1);
  }
}
