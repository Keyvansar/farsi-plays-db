#!/usr/bin/env node
/**
 * Search RPC EXPLAIN (ANALYZE, BUFFERS) & Write-Overhead Benchmark Utility
 * (`scripts/benchmark-search-rpcs.mjs`).
 *
 * Produces concrete, reproducible PostgreSQL execution plans, latencies, buffer
 * usage, GIN trigram index usage verification, index disk footprint, and
 * rolled-back INSERT/UPDATE write-overhead measurements for the refactored
 * search RPCs (`search_editions_json`, `search_books_json`,
 * `search_productions_json`).
 *
 * Safety:
 *   - Read queries run inside `BEGIN READ ONLY; ... ROLLBACK;`.
 *   - Write-overhead probes run inside `BEGIN; ... ROLLBACK;` so zero rows are
 *     persisted even against a staging/restored clone.
 *   - Refuses to execute the write-overhead probe against the live production
 *     project host (`fznjnpbomymaufuskeyt`) unless `--skip-writes` is set.
 *
 * Usage:
 *   # Local Supabase (default postgresql://postgres:postgres@127.0.0.1:54322/postgres)
 *   node scripts/benchmark-search-rpcs.mjs --runs 3 --max-ms 500
 *
 *   # Restored scratch or staging DB
 *   DATABASE_URL="postgresql://..." node scripts/benchmark-search-rpcs.mjs --runs 3 --out backups/drills/search-benchmark.md
 */

import { execFileSync } from 'node:child_process';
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
  },
  {
    id: 'editions_empty_browse',
    label: 'search_editions_json (empty browse Fast Path A)',
    sql: `SELECT count(*) FROM public.search_editions_json('{"search_term":"","status":"published_only","page_size":20}'::jsonb)`,
  },
  {
    id: 'editions_scope_title',
    label: 'search_editions_json (scope=title)',
    sql: `SELECT count(*) FROM public.search_editions_json('{"search_term":"باغ آلبالو","search_scope":"title","page_size":20}'::jsonb)`,
  },
  {
    id: 'editions_scope_author',
    label: 'search_editions_json (scope=author)',
    sql: `SELECT count(*) FROM public.search_editions_json('{"search_term":"چخوف","search_scope":"author","page_size":20}'::jsonb)`,
  },
  {
    id: 'editions_scope_translator',
    label: 'search_editions_json (scope=translator)',
    sql: `SELECT count(*) FROM public.search_editions_json('{"search_term":"دریابندری","search_scope":"translator","page_size":20}'::jsonb)`,
  },
  {
    id: 'editions_scope_publisher',
    label: 'search_editions_json (scope=publisher)',
    sql: `SELECT count(*) FROM public.search_editions_json('{"search_term":"نشر نی","search_scope":"publisher","page_size":20}'::jsonb)`,
  },
  {
    id: 'editions_scope_synopsis',
    label: 'search_editions_json (scope=synopsis)',
    sql: `SELECT count(*) FROM public.search_editions_json('{"search_term":"تئاتر","search_scope":"synopsis","page_size":20}'::jsonb)`,
  },
  {
    id: 'books_broad_all',
    label: 'search_books_json (scope=all)',
    sql: `SELECT count(*) FROM public.search_books_json('{"search_term":"چخوف","search_scope":"all","page_size":20}'::jsonb)`,
  },
  {
    id: 'productions_broad_all',
    label: 'search_productions_json (broad)',
    sql: `SELECT count(*) FROM public.search_productions_json('{"search_term":"تهران","page_size":20}'::jsonb)`,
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
    skipWrites: false,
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

function runPsql(dbUrl, sql) {
  return execFileSync(
    'psql',
    [dbUrl, '-v', 'ON_ERROR_STOP=1', '-X', '-q', '-t', '-A', '-c', sql],
    { encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 },
  ).trim();
}

function runExplainReadOnly(dbUrl, querySql) {
  const wrapped = `BEGIN READ ONLY; EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON) ${querySql}; ROLLBACK;`;
  const raw = runPsql(dbUrl, wrapped);
  // psql with BEGIN/ROLLBACK + -q prints only the JSON array from EXPLAIN
  const startIdx = raw.indexOf('[');
  const endIdx = raw.lastIndexOf(']');
  if (startIdx < 0 || endIdx < startIdx) {
    throw new Error(`Could not locate EXPLAIN JSON array in psql output: ${raw.slice(0, 200)}`);
  }
  return parseExplainJson(raw.slice(startIdx, endIdx + 1));
}

function runRolledBackWriteProbe(dbUrl, label, writeSql) {
  const wrapped = `BEGIN; EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON) ${writeSql}; ROLLBACK;`;
  const raw = runPsql(dbUrl, wrapped);
  const startIdx = raw.indexOf('[');
  const endIdx = raw.lastIndexOf(']');
  if (startIdx < 0 || endIdx < startIdx) {
    throw new Error(`Could not locate EXPLAIN JSON for write probe "${label}"`);
  }
  return parseExplainJson(raw.slice(startIdx, endIdx + 1));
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
  const raw = runPsql(dbUrl, sql);
  if (!raw || raw === 'null') return [];
  return JSON.parse(raw);
}

export function formatBenchmarkMarkdown(report) {
  const lines = [
    `## Search RPC Performance & Index Verification (${report.ok ? 'PASS' : 'FAIL'})`,
    `- **Measured at:** ${report.measuredAt}`,
    `- **Runs per query:** ${report.runs} (median reported)`,
    report.maxMs !== null ? `- **SLA budget:** <= ${report.maxMs} ms` : '- **SLA budget:** informational',
    '',
    '### Search RPC End-to-End Latency (`EXPLAIN (ANALYZE, BUFFERS)`)',
    '| Case | Median Exec (ms) | Max Exec (ms) | Planning (ms) | Shared Hit | Shared Read | Status |',
    '| --- | ---: | ---: | ---: | ---: | ---: | --- |',
    ...report.rpcResults.map((r) => {
      const status =
        report.maxMs !== null && r.medianExecutionMs > report.maxMs ? 'OVER_BUDGET' : 'OK';
      return `| \`${r.id}\` (${r.label}) | ${r.medianExecutionMs.toFixed(2)} | ${r.maxExecutionMs.toFixed(2)} | ${r.medianPlanningMs.toFixed(2)} | ${r.sharedHitBlocks} | ${r.sharedReadBlocks} | ${status} |`;
    }),
    '',
    '### Direct GIN Trigram Index Plan Verification',
    '| Probe | Expected Index | Indexes Used | Exec (ms) | Index Hit |',
    '| --- | --- | --- | ---: | --- |',
    ...report.indexProbes.map(
      (p) =>
        `| \`${p.id}\` | \`${p.expectedIndex}\` | ${p.indexesUsed.length ? p.indexesUsed.map((x) => `\`${x}\``).join(', ') : '_(seq scan)_'} | ${p.executionTimeMs.toFixed(2)} | ${p.matchedExpectedIndex ? 'YES' : 'NO'} |`,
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

  if (report.failures.length > 0) {
    lines.push('', '### Failures', ...report.failures.map((f) => `- ${f}`));
  }

  return lines.join('\n');
}

function main() {
  const opts = parseCliArgs(process.argv.slice(2));
  if (opts.help) {
    console.log(
      'Usage: [DATABASE_URL=...] node scripts/benchmark-search-rpcs.mjs [--db-url <url>] [--runs N] [--max-ms N] [--skip-writes] [--out <file.md>] [--json]',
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

  const failures = [];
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
    const medianExecutionMs = computeMedian(execTimes);
    const maxExecutionMs = Math.max(...execTimes);
    const medianPlanningMs = computeMedian(planTimes);
    rpcResults.push({
      id: testCase.id,
      label: testCase.label,
      medianExecutionMs,
      maxExecutionMs,
      medianPlanningMs,
      sharedHitBlocks: lastPlan.sharedHitBlocks,
      sharedReadBlocks: lastPlan.sharedReadBlocks,
    });
    if (opts.maxMs !== null && medianExecutionMs > opts.maxMs) {
      failures.push(
        `RPC "${testCase.id}" median execution time (${medianExecutionMs.toFixed(2)} ms) exceeded --max-ms budget (${opts.maxMs} ms)`,
      );
    }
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

  const report = {
    ok: failures.length === 0,
    measuredAt: new Date().toISOString(),
    runs: opts.runs,
    maxMs: opts.maxMs,
    rpcResults,
    indexProbes,
    writeProbes,
    trgmIndexes,
    failures,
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
