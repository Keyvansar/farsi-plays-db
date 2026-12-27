import fs from 'node:fs';
import path from 'node:path';
import { describe, it, expect } from 'vitest';

function extractFunctionBlock(sql, fnName) {
  const regex = new RegExp(
    `CREATE\\s+OR\\s+REPLACE\\s+FUNCTION\\s+public\\.${fnName}\\s*\\([\\s\\S]*?\\$function\\$;`,
    'i'
  );
  const match = sql.match(regex);
  if (!match) {
    throw new Error(`Could not find function public.${fnName} in SQL`);
  }
  return match[0];
}

function extractReturnColumns(fnSql) {
  const match = fnSql.match(/RETURNS\s+TABLE\s*\(([\s\S]*?)\)\s*LANGUAGE/i);
  if (!match) {
    throw new Error('Could not extract RETURNS TABLE (...) block');
  }
  return match[1]
    .split(',')
    .map((line) => line.replace(/--.*$/, '').trim().replace(/\s+/g, ' '))
    .filter(Boolean);
}

function extractForwardedJsonKeys(wrapperSql) {
  const matches = [...wrapperSql.matchAll(/'([a-z0-9_]+)'\s*,/g)];
  return [...new Set(matches.map((m) => m[1]))];
}

describe('search RPC SQL old-vs-new contract parity', () => {
  const wrapperMigration = fs.readFileSync(
    path.resolve(
      process.cwd(),
      'supabase/migrations/20261226030000_refactor_search_and_moderation_rpcs.sql'
    ),
    'utf8'
  );
  const sharedMigration = fs.readFileSync(
    path.resolve(
      process.cwd(),
      'supabase/migrations/20261227040000_share_search_rpc_filtering.sql'
    ),
    'utf8'
  );
  const optimizedMigration = fs.readFileSync(
    path.resolve(
      process.cwd(),
      'supabase/migrations/20261227050000_optimize_shared_search_rpc_filtering.sql'
    ),
    'utf8'
  );

  it.each([
    ['search_editions', 'search_editions_json'],
    ['search_books', 'search_books_json'],
    ['search_productions', 'search_productions_json'],
  ])(
    'keeps identical RETURNS TABLE schema between legacy %s and refactored %s',
    (legacyFn, jsonFn) => {
      const legacyBlock = extractFunctionBlock(wrapperMigration, legacyFn);
      const jsonBlock = extractFunctionBlock(optimizedMigration, jsonFn);

      expect(extractReturnColumns(jsonBlock)).toEqual(extractReturnColumns(legacyBlock));
    }
  );

  it.each([
    ['search_editions', 'search_editions_json'],
    ['search_books', 'search_books_json'],
    ['search_productions', 'search_productions_json'],
  ])(
    'parses every filter key forwarded by legacy %s in shared parser, filter helper, or %s',
    (legacyFn, jsonFn) => {
      const legacyBlock = extractFunctionBlock(wrapperMigration, legacyFn);
      const jsonBlock = extractFunctionBlock(optimizedMigration, jsonFn);
      const commonParserBlock = extractFunctionBlock(
        sharedMigration,
        '_search_parse_common_filters'
      );
      const filterEditionsBlock = extractFunctionBlock(
        optimizedMigration,
        '_search_filter_editions'
      );
      const combinedReader = `${commonParserBlock}\n${filterEditionsBlock}\n${jsonBlock}`;

      const forwardedKeys = extractForwardedJsonKeys(legacyBlock);
      expect(forwardedKeys.length).toBeGreaterThanOrEqual(15);

      for (const key of forwardedKeys) {
        expect(combinedReader).toContain(`'${key}'`);
      }
    }
  );

  it('delegates all three single-jsonb search RPCs to the shared set-returning _search_filter_editions helper', () => {
    const modeByFn = [
      ['search_editions_json', 'editions'],
      ['search_books_json', 'books'],
      ['search_productions_json', 'productions'],
    ];
    for (const [fnName, mode] of modeByFn) {
      const fnBlock = extractFunctionBlock(optimizedMigration, fnName);
      expect(fnBlock).toContain('public._search_parse_common_filters(');
      expect(fnBlock).toContain(`public._search_filter_editions('${mode}'`);
    }
  });

  it('locks down all shared internal _search_* helpers to service_role only', () => {
    const helperSources = [
      ['_search_parse_term', sharedMigration],
      ['_search_parse_common_filters', sharedMigration],
      ['_search_is_edition_visible', sharedMigration],
      ['_search_matches_cast_duration', sharedMigration],
      ['_search_matches_catalog_text', sharedMigration],
      ['_search_matches_production_text', sharedMigration],
      ['_search_matches_text', optimizedMigration],
      ['_search_matches_text_array', optimizedMigration],
      ['_search_filter_editions', optimizedMigration],
    ];

    for (const [helper, sourceSql] of helperSources) {
      const fnBlock = extractFunctionBlock(sourceSql, helper);
      expect(fnBlock).toMatch(/SET\s+search_path\s+TO\s+'public'/i);
      expect(sourceSql).toMatch(
        new RegExp(
          `REVOKE\\s+ALL\\s+ON\\s+FUNCTION\\s+public\\.${helper}\\([\\s\\S]*?FROM\\s+PUBLIC,\\s*anon,\\s*authenticated;`,
          'i'
        )
      );
      expect(sourceSql).toMatch(
        new RegExp(
          `GRANT\\s+EXECUTE\\s+ON\\s+FUNCTION\\s+public\\.${helper}\\([\\s\\S]*?TO\\s+service_role;`,
          'i'
        )
      );
    }
  });
});
