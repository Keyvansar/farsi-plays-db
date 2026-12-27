import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  extractExportedValueSymbols,
  findArchitecturalBoundaryViolations,
  findUnusedRuntimeDependencies,
  findUnusedUtilityExports,
} from './check-unused-deps-and-exports.mjs';

describe('check-unused-deps-and-exports.mjs', () => {
  it('extracts exported value declarations cleanly', () => {
    const src = `
      export const FOO = 1;
      export function bar() {}
      export async function baz() {}
      export type IgnoredType = string;
      export interface IgnoredIface { a: number }
      export class HelperClass {}
    `;
    expect(extractExportedValueSymbols(src)).toEqual(['FOO', 'bar', 'baz', 'HelperClass']);
  });

  it('detects unused runtime dependencies, dead exports, and architectural boundary violations', () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'fpdb-unused-check-'));
    try {
      fs.mkdirSync(path.join(tmp, 'src', 'utils'), { recursive: true });
      fs.mkdirSync(path.join(tmp, 'src', 'constants'), { recursive: true });
      fs.writeFileSync(
        path.join(tmp, 'package.json'),
        JSON.stringify({
          dependencies: {
            react: '^19.0.0',
            'ghost-unused-pkg': '^1.0.0',
          },
        }),
      );
      fs.writeFileSync(
        path.join(tmp, 'src', 'utils', 'math.ts'),
        'export const usedHelper = () => 1;\nexport const orphanHelper = () => 2;\n',
      );
      fs.writeFileSync(
        path.join(tmp, 'src', 'App.tsx'),
        [
          "import React from 'react';",
          "import { usedHelper } from './utils/math';",
          "const badKey = import.meta.env.SUPABASE_SERVICE_ROLE_KEY;",
          "supabase.storage.from('script-samples').upload('a/b.pdf', file);",
          "supabase.rpc('search_editions', {});",
          'export default () => ({ a: usedHelper(), badKey });',
        ].join('\n'),
      );

      expect(findUnusedRuntimeDependencies(tmp)).toEqual(['ghost-unused-pkg']);
      expect(findUnusedUtilityExports(tmp)).toEqual([
        { file: 'src/utils/math.ts', symbol: 'orphanHelper' },
      ]);
      const rules = findArchitecturalBoundaryViolations(tmp).map((v) => v.rule).sort();
      expect(rules).toEqual([
        'no-direct-script-sample-upload',
        'no-service-role-in-client',
        'use-json-search-rpc',
      ]);
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });

  it('confirms the live repository has zero unused runtime dependencies and zero boundary violations', () => {
    expect(findUnusedRuntimeDependencies(process.cwd())).toEqual([]);
    expect(findArchitecturalBoundaryViolations(process.cwd())).toEqual([]);
  });
});
