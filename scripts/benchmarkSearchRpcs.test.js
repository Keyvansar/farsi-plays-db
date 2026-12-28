import { describe, expect, it } from 'vitest';
import {
  INDEX_PROBE_CASES,
  RPC_BENCHMARK_CASES,
  computeMedian,
  formatBenchmarkMarkdown,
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

  it('computes medians accurately and parses CLI flags safely', () => {
    expect(computeMedian([12, 4, 8])).toBe(8);
    expect(computeMedian([10, 20, 30, 40])).toBe(25);
    expect(computeMedian([])).toBe(0);

    expect(parseCliArgs(['--runs', '5', '--max-ms', '250', '--skip-writes', '--json'])).toEqual({
      dbUrl: '',
      runs: 5,
      maxMs: 250,
      skipWrites: true,
      outFile: '',
      jsonOnly: true,
      help: false,
    });
    expect(() => parseCliArgs(['--runs', '0'])).toThrow(/between 1 and 25/i);
    expect(() => parseCliArgs(['--max-ms', '-10'])).toThrow(/positive number/i);
    expect(RPC_BENCHMARK_CASES.length).toBeGreaterThanOrEqual(8);
    expect(INDEX_PROBE_CASES.length).toBeGreaterThanOrEqual(5);
  });

  it('formats a complete Markdown benchmark report including SLA status, GIN probes, write overhead, and index sizes', () => {
    const md = formatBenchmarkMarkdown({
      ok: true,
      measuredAt: '2026-12-28T00:00:00.000Z',
      runs: 3,
      maxMs: 500,
      rpcResults: [
        {
          id: 'editions_broad_all',
          label: 'search_editions_json (scope=all, published_only)',
          medianExecutionMs: 18.4,
          maxExecutionMs: 22.1,
          medianPlanningMs: 0.9,
          sharedHitBlocks: 185,
          sharedReadBlocks: 0,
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
      failures: [],
    });

    expect(md).toContain('Search RPC Performance & Index Verification (PASS)');
    expect(md).toContain('editions_broad_all');
    expect(md).toContain('idx_farsi_editions_title_search_key_trgm');
    expect(md).toContain('insert_work_with_trgm_indexes');
    expect(md).toContain('1.00 MB total');
  });
});
