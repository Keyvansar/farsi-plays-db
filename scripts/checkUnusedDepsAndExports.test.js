import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  extractExportedValueSymbols,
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

  it('detects unused runtime dependencies and dead utility exports in an isolated project tree', () => {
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
        "import React from 'react';\nimport { usedHelper } from './utils/math';\nexport default () => usedHelper();\n",
      );

      expect(findUnusedRuntimeDependencies(tmp)).toEqual(['ghost-unused-pkg']);
      expect(findUnusedUtilityExports(tmp)).toEqual([
        { file: 'src/utils/math.ts', symbol: 'orphanHelper' },
      ]);
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });

  it('confirms the live repository has zero unused runtime dependencies', () => {
    expect(findUnusedRuntimeDependencies(process.cwd())).toEqual([]);
  });
});
