#!/usr/bin/env node
/**
 * Zero-dependency unused runtime dependency, architectural boundary, and
 * dead-export hygiene checker (`scripts/check-unused-deps-and-exports.mjs`).
 *
 * Blocking checks:
 *   1. Every package in `package.json#dependencies` is referenced in production source/config.
 *   2. Architectural security & data-access boundaries hold across `src/`:
 *        - No `SUPABASE_SERVICE_ROLE_KEY` references in client `src/`
 *        - No direct client Storage `.upload(...)` on `script-samples` (must use `upload-script-sample`)
 *        - No direct legacy `rpc('search_editions', ...)` outside `src/utils/searchRpc.ts`
 *        - No `dangerouslySetInnerHTML` in production `src/`
 *
 * Advisory check (blocking when `--strict-exports` is passed):
 *   3. Value exports in `src/utils/`, `src/constants/`, `src/lib/`, and `src/schemas/`
 *      are referenced by at least one other production file.
 *
 * Usage:
 *   node scripts/check-unused-deps-and-exports.mjs [--strict-exports]
 */

import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const SOURCE_EXTS = new Set(['.ts', '.tsx', '.js', '.mjs', '.cjs', '.css', '.html']);
const IGNORE_DIRS = new Set(['node_modules', 'dist', '.git', 'backups', 'playwright-report', 'test-results']);

const EXPORT_ALLOWLIST = new Set([
  // Add `"relative/path.ts:symbolName"` entries only when intentionally exported for external/test use.
]);

function walkFiles(dir, result = []) {
  if (!fs.existsSync(dir)) return result;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (IGNORE_DIRS.has(entry.name)) continue;
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walkFiles(fullPath, result);
    } else if (SOURCE_EXTS.has(path.extname(entry.name))) {
      result.push(fullPath);
    }
  }
  return result;
}

function isTestFile(filePath) {
  return /\.(test|spec)\.[cm]?[jt]sx?$/.test(filePath) || filePath.includes(`${path.sep}test${path.sep}`);
}

function escapeRegExp(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function findUnusedRuntimeDependencies(rootDir) {
  const pkgPath = path.join(rootDir, 'package.json');
  const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
  const deps = Object.keys(pkg.dependencies || {});

  const candidateFiles = [
    ...walkFiles(path.join(rootDir, 'src')),
    path.join(rootDir, 'index.html'),
    path.join(rootDir, 'vite.config.ts'),
    path.join(rootDir, 'vite.config.js'),
  ].filter((f) => fs.existsSync(f) && !isTestFile(f));

  const corpus = candidateFiles.map((f) => fs.readFileSync(f, 'utf8')).join('\n');
  const unused = [];

  for (const dep of deps) {
    const pattern = new RegExp(`['"\`]${escapeRegExp(dep)}(?:/[^'"\`]*)?['"\`]`);
    if (!pattern.test(corpus)) {
      unused.push(dep);
    }
  }
  return unused;
}

export function extractExportedValueSymbols(sourceText) {
  const symbols = new Set();
  const declRe = /^[ \t]*export\s+(?:async\s+)?(?:function|const|let|class|enum)\s+([A-Za-z_$][A-Za-z0-9_$]*)/gm;
  let match;
  while ((match = declRe.exec(sourceText)) !== null) {
    symbols.add(match[1]);
  }
  return Array.from(symbols);
}

export function findArchitecturalBoundaryViolations(rootDir) {
  const srcFiles = walkFiles(path.join(rootDir, 'src')).filter((f) => !isTestFile(f));
  const violations = [];

  for (const filePath of srcFiles) {
    const relPath = path.relative(rootDir, filePath).split(path.sep).join('/');
    const text = fs.readFileSync(filePath, 'utf8');

    if (/\b(?:VITE_)?SUPABASE_SERVICE_ROLE(?:_KEY)?\b/.test(text)) {
      violations.push({
        file: relPath,
        rule: 'no-service-role-in-client',
        message: 'Client source must never reference SUPABASE_SERVICE_ROLE_KEY',
      });
    }

    if (
      /\.from\(\s*(?:['"`]script-samples['"`]|SCRIPT_SAMPLES_BUCKET)\s*\)\s*\.upload\s*\(/.test(text)
    ) {
      violations.push({
        file: relPath,
        rule: 'no-direct-script-sample-upload',
        message: 'Script sample uploads must invoke the upload-script-sample Edge Function, not direct Storage .upload()',
      });
    }

    if (relPath !== 'src/utils/searchRpc.ts') {
      const legacySearchCalls = (text.match(/\.rpc\(\s*['"`]search_editions['"`]/g) || []).length;
      const jsonSearchCalls = (text.match(/\.rpc\(\s*['"`]search_editions_json['"`]/g) || []).length;
      if (
        legacySearchCalls > 0 &&
        (!text.includes('callJsonSearchRpc') || jsonSearchCalls < legacySearchCalls)
      ) {
        violations.push({
          file: relPath,
          rule: 'use-json-search-rpc',
          message:
            'Wrap search_editions with callJsonSearchRpc("search_editions_json", ...) instead of calling legacy search_editions directly',
        });
      }
    }

    if (/\bdangerouslySetInnerHTML\b/.test(text)) {
      violations.push({
        file: relPath,
        rule: 'no-dangerously-set-inner-html',
        message: 'Avoid dangerouslySetInnerHTML in React components',
      });
    }
  }

  return violations;
}

export function findUnusedUtilityExports(rootDir, options = {}) {
  const allowlist = options.allowlist ?? EXPORT_ALLOWLIST;
  const targetDirs = [
    path.join(rootDir, 'src', 'utils'),
    path.join(rootDir, 'src', 'constants'),
    path.join(rootDir, 'src', 'lib'),
    path.join(rootDir, 'src', 'schemas'),
  ];

  const allProdFiles = [
    ...walkFiles(path.join(rootDir, 'src')),
    ...walkFiles(path.join(rootDir, 'scripts')),
    ...walkFiles(path.join(rootDir, 'e2e')),
  ].filter((f) => !isTestFile(f));

  const fileContents = new Map(allProdFiles.map((f) => [f, fs.readFileSync(f, 'utf8')]));
  const unused = [];

  for (const dir of targetDirs) {
    const files = walkFiles(dir).filter((f) => !isTestFile(f));
    for (const filePath of files) {
      const relPath = path.relative(rootDir, filePath).split(path.sep).join('/');
      const text = fileContents.get(filePath) ?? fs.readFileSync(filePath, 'utf8');
      const symbols = extractExportedValueSymbols(text);

      for (const sym of symbols) {
        if (allowlist.has(`${relPath}:${sym}`)) continue;
        const wordRe = new RegExp(`\\b${escapeRegExp(sym)}\\b`);
        let referencedElsewhere = false;
        for (const [otherPath, otherText] of fileContents.entries()) {
          if (otherPath === filePath) continue;
          if (wordRe.test(otherText)) {
            referencedElsewhere = true;
            break;
          }
        }
        if (!referencedElsewhere) {
          unused.push({ file: relPath, symbol: sym });
        }
      }
    }
  }

  return unused;
}

function main() {
  const rootDir = process.cwd();
  const strictExports = process.argv.includes('--strict-exports');

  const unusedDeps = findUnusedRuntimeDependencies(rootDir);
  const boundaryViolations = findArchitecturalBoundaryViolations(rootDir);
  const unusedExports = findUnusedUtilityExports(rootDir);

  if (unusedDeps.length > 0) {
    console.error('❌ Unused runtime dependencies in package.json:');
    for (const dep of unusedDeps) {
      console.error(`  - ${dep}`);
    }
  } else {
    console.log('✅ All runtime dependencies in package.json are referenced in production source.');
  }

  if (boundaryViolations.length > 0) {
    console.error('❌ Architectural boundary violations detected:');
    for (const v of boundaryViolations) {
      console.error(`  - [${v.rule}] ${v.file}: ${v.message}`);
    }
  } else {
    console.log('✅ All architectural security & data-access boundary checks passed.');
  }

  if (unusedExports.length > 0) {
    const prefix = strictExports ? '❌' : '⚠️';
    console.log(
      `${prefix} Found ${unusedExports.length} unreferenced export(s) in utils/constants/lib/schemas outside test files:`,
    );
    for (const item of unusedExports) {
      console.log(`  - ${item.file}:${item.symbol}`);
    }
  } else {
    console.log('✅ All utils/constants/lib/schemas exports are referenced across production code.');
  }

  if (
    unusedDeps.length > 0 ||
    boundaryViolations.length > 0 ||
    (strictExports && unusedExports.length > 0)
  ) {
    process.exit(1);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main();
}
