import { describe, expect, it } from 'vitest';
import {
  INDEX_PROBE_CASES,
  RPC_BENCHMARK_CASES,
  computeMedian,
  evaluateBenchmarkReport,
  formatBenchmarkMarkdown,
  parseAutoExplainNotices,
  parseCliArgs,
  parseExplainJson,
} from './benchmark-search-rpcs.mjs';

describe('benchmark-search-rpcs.mjs', () => {
  it('parses EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON) plans and extracts timings, buffers, and GIN index usage', () => {
    const sampleExplain = [
      {
        Plan: {
          'Node Type': 'Bitmap Heap Scan',
          'Relation Name': 'farsi_editions',
          'Actual Rows': 4,
          'Shared Hit Blocks': 42,
          'Shared Read Blocks': 3,
          'Shared Dirtied Blocks': 0,
          Plans: [
            {
              'Node Type': 'Bitmap Index Scan',
              'Index Name': 'idx_farsi_editions_title_search_key_trgm',
              'Actual Rows': 4,
              'Shared Hit Blocks': 12,
              'Shared Read Blocks': 0,
            },
          ],
        },
        'Planning Time': 0.85,
        'Execution Time': 4.12,
      },
    ];

    const metrics = parseExplainJson(JSON.stringify(sampleExplain));
    expect(metrics).toEqual({
      planningTimeMs: 0.85,
      executionTimeMs: 4.12,
      actualRows: 4,
      sharedHitBlocks: 42,
      sharedReadBlocks: 3,
      sharedDirtiedBlocks: 0,
      indexesUsed: ['idx_farsi_editions_title_search_key_trgm'],
      seqScans: [],
      nodeTypes: ['Bitmap Heap Scan', 'Bitmap Index Scan'],
    });
  });

  it('parses nested auto_explain NOTICE JSON plans emitted from inside PL/pgSQL search RPCs', () => {
    const stderrSample = `
NOTICE:  duration: 2.145 ms  plan:
{
  "Query Text": "WITH matched_works AS (...)",
  "Plan": {
    "Node Type": "HashAggregate",
    "Shared Hit Blocks": 91,
    "Shared Read Blocks": 0,
    "Plans": [
      {
        "Node Type": "Bitmap Index Scan",
        "Index Name": "idx_farsi_editions_title_search_key_trgm"
      },
      {
        "Node Type": "Bitmap Index Scan",
        "Index Name": "idx_works_playwright_fa_search_key_trgm"
      }
    ]
  }
}
NOTICE:  duration: 4.801 ms  plan:
{
  "Query Text": "SELECT count(*) FROM public.search_editions_json(...)",
  "Plan": {
    "Node Type": "Aggregate",
    "Shared Hit Blocks": 120,
    "Shared Read Blocks": 0
  }
}
`;
    const parsed = parseAutoExplainNotices(stderrSample);
    expect(parsed.nestedStatementCount).toBe(2);
    expect(parsed.indexesUsed).toEqual([
      'idx_farsi_editions_title_search_key_trgm',
      'idx_works_playwright_fa_search_key_trgm',
    ]);
    expect(parsed.seqScans).toEqual([]);
  });

  it('fails the benchmark when required direct or nested indexes are missing or when max/median budgets are breached', () => {
    // 1. Missing direct index probe fails by default
    const missingDirect = evaluateBenchmarkReport({
      rpcResults: [],
      indexProbes: [
        {
          id: 'gin_editions_title',
          expectedIndex: 'idx_farsi_editions_title_search_key_trgm',
          indexesUsed: [],
          matchedExpectedIndex: false,
        },
      ],
    });
    expect(missingDirect.ok).toBe(false);
    expect(missingDirect.failures[0]).toContain('idx_farsi_editions_title_search_key_trgm');

    // 2. --max-ms enforces MAX execution time (even if median is under budget)
    const maxBreach = evaluateBenchmarkReport({
      rpcResults: [
        {
          id: 'editions_broad_all',
          medianExecutionMs: 120,
          maxExecutionMs: 640,
          expectedNestedIndexes: ['idx_farsi_editions_title_search_key_trgm'],
          nestedPlanStatus: 'captured',
          nestedIndexesUsed: ['idx_farsi_editions_title_search_key_trgm'],
        },
      ],
      indexProbes: [],
      maxMs: 500,
      maxMedianMs: 250,
    });
    expect(maxBreach.ok).toBe(false);
    expect(maxBreach.failures.join(' ')).toContain('max execution time (640.00 ms) exceeded --max-ms');

    // 3. --max-median-ms enforces MEDIAN execution time
    const medianBreach = evaluateBenchmarkReport({
      rpcResults: [
        {
          id: 'editions_broad_all',
          medianExecutionMs: 310,
          maxExecutionMs: 340,
          expectedNestedIndexes: ['idx_farsi_editions_title_search_key_trgm'],
          nestedPlanStatus: 'captured',
          nestedIndexesUsed: ['idx_farsi_editions_title_search_key_trgm'],
        },
      ],
      indexProbes: [],
      maxMs: 500,
      maxMedianMs: 250,
    });
    expect(medianBreach.ok).toBe(false);
    expect(medianBreach.failures.join(' ')).toContain(
      'median execution time (310.00 ms) exceeded --max-median-ms',
    );

    // 4. Missing expected index inside captured nested RPC plan fails the benchmark
    const missingNested = evaluateBenchmarkReport({
      rpcResults: [
        {
          id: 'editions_scope_title',
          medianExecutionMs: 45,
          maxExecutionMs: 50,
          expectedNestedIndexes: ['idx_farsi_editions_title_search_key_trgm'],
          nestedPlanStatus: 'captured',
          nestedIndexesUsed: [],
        },
      ],
      indexProbes: [],
      maxMs: 500,
    });
    expect(missingNested.ok).toBe(false);
    expect(missingNested.failures[0]).toContain('nested execution plan did not use expected GIN index');
  });

  it('computes medians accurately and parses CLI flags safely', () => {
    expect(computeMedian([12, 4, 8])).toBe(8);
    expect(computeMedian([10, 20, 30, 40])).toBe(25);
    expect(computeMedian([])).toBe(0);

    expect(
      parseCliArgs([
        '--runs',
        '5',
        '--max-median-ms',
        '150',
        '--max-ms',
        '250',
        '--skip-writes',
        '--allow-missing-indexes',
        '--json',
      ]),
    ).toEqual({
      dbUrl: '',
      runs: 5,
      maxMedianMs: 150,
      maxMs: 250,
      skipWrites: true,
      allowMissingIndexes: true,
      outFile: '',
      jsonOnly: true,
      help: false,
    });
    expect(() => parseCliArgs(['--runs', '0'])).toThrow(/between 1 and 25/i);
    expect(() => parseCliArgs(['--max-ms', '-10'])).toThrow(/positive number/i);
    expect(() => parseCliArgs(['--max-median-ms', '0'])).toThrow(/positive number/i);
    expect(RPC_BENCHMARK_CASES.length).toBeGreaterThanOrEqual(8);
    expect(INDEX_PROBE_CASES.length).toBeGreaterThanOrEqual(5);
  });

  it('formats a complete Markdown benchmark report including nested GIN indexes, SLA budgets, write overhead, and index sizes', () => {
    const md = formatBenchmarkMarkdown({
      ok: true,
      measuredAt: '2026-12-28T00:00:00.000Z',
      runs: 3,
      maxMedianMs: 250,
      maxMs: 500,
      rpcResults: [
        {
          id: 'editions_broad_all',
          label: 'search_editions_json (scope=all, published_only)',
          expectedNestedIndexes: ['idx_farsi_editions_title_search_key_trgm'],
          medianExecutionMs: 18.4,
          maxExecutionMs: 22.1,
          medianPlanningMs: 0.9,
          sharedHitBlocks: 185,
          sharedReadBlocks: 0,
          nestedPlanStatus: 'captured',
          nestedIndexesUsed: ['idx_farsi_editions_title_search_key_trgm'],
        },
      ],
      indexProbes: [
        {
          id: 'gin_editions_title',
          expectedIndex: 'idx_farsi_editions_title_search_key_trgm',
          indexesUsed: ['idx_farsi_editions_title_search_key_trgm'],
          seqScans: [],
          executionTimeMs: 1.25,
          matchedExpectedIndex: true,
        },
      ],
      writeProbes: [
        {
          id: 'insert_work_with_trgm_indexes',
          executionTimeMs: 3.1,
          sharedHitBlocks: 45,
          sharedDirtiedBlocks: 8,
        },
      ],
      trgmIndexes: [
        {
          table_name: 'farsi_editions',
          index_name: 'idx_farsi_editions_title_search_key_trgm',
          size_bytes: 1048576,
          size_pretty: '1024 kB',
        },
      ],
      warnings: [],
      failures: [],
    });

    expect(md).toContain('Search RPC Performance & Index Verification (PASS)');
    expect(md).toContain('median <= 250 ms, max <= 500 ms');
    expect(md).toContain('editions_broad_all');
    expect(md).toContain('idx_farsi_editions_title_search_key_trgm');
    expect(md).toContain('insert_work_with_trgm_indexes');
    expect(md).toContain('1.00 MB total');
  });
});
