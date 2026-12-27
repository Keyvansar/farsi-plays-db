#!/usr/bin/env node
/**
 * Zero-dependency unused runtime dependency & dead-export check
 * (`scripts/check-unused-deps-and-exports.mjs`).
 *
 * 1. Verifies every package listed in `package.json#dependencies` is imported
 *    or referenced in application source/config files.
 * 2. Verifies value exports in `src/utils/` and `src/constants/` (non-test files)
 *    are referenced by at least one other production file (preventing silent
 *    dead-code accumulation).
 *
 * Usage:
 *   node scripts/check-unused-deps-and-exports.mjs [--strict-exports]
 */

import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const SOURCE_EXTS = new Set(['.ts', '.tsx', '.js', '.mjs', '.cjs', '.css', '.html']);
const IGNORE_DIRS = new Set(['node_modules', 'dist', '.git', 'backups', 'playwright-report', 'test-results']);

// Legitimate barrel/helper exports intentionally kept for tests or public API ergonomics.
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
  ].filter((f) => fs.existsSync(f) && !isTestFile(f));

  const corpus = candidateFiles.map((f) => fs.readFileSync(f, 'utf8')).join('\n');
  const unused = [];

  for (const dep of deps) {
    // Match ES import/export, dynamic import(), CSS @import, or require()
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

export function findUnusedUtilityExports(rootDir, options = {}) {
  const allowlist = options.allowlist ?? EXPORT_ALLOWLIST;
  const targetDirs = [
    path.join(rootDir, 'src', 'utils'),
    path.join(rootDir, 'src', 'constants'),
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
  const unusedExports = findUnusedUtilityExports(rootDir);

  if (unusedDeps.length > 0) {
    console.error('❌ Unused runtime dependencies in package.json:');
    for (const dep of unusedDeps) {
      console.error(`  - ${dep}`);
    }
  } else {
    console.log('✅ All runtime dependencies in package.json are referenced in production source.');
  }

  if (unusedExports.length > 0) {
    const prefix = strictExports ? '❌' : '⚠️';
    console.log(
      `${prefix} Found ${unusedExports.length} unreferenced utility/constant export(s) outside test files:`,
    );
    for (const item of unusedExports) {
      console.log(`  - ${item.file}:${item.symbol}`);
    }
  } else {
    console.log('✅ All utility and constant exports are referenced across production code.');
  }

  if (unusedDeps.length > 0 || (strictExports && unusedExports.length > 0)) {
    process.exit(1);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main();
}
