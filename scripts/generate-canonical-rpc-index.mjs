#!/usr/bin/env node
/**
 * Scans supabase/migrations/*.sql in chronological order and generates
 * docs/canonical-rpcs.md indexing the latest active definition and redefinition
 * count for every public SQL function/RPC.
 *
 * Usage:
 *   node scripts/generate-canonical-rpc-index.mjs
 *   node scripts/generate-canonical-rpc-index.mjs --check
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');
const MIGRATIONS_DIR = path.join(ROOT, 'supabase', 'migrations');
const OUTPUT_FILE = path.join(ROOT, 'docs', 'canonical-rpcs.md');

const files = fs
  .readdirSync(MIGRATIONS_DIR)
  .filter((f) => f.endsWith('.sql'))
  .sort();

/** @type {Map<string, { name: string; count: number; firstFile: string; latestFile: string; droppedIn: string | null; securityDefiner: boolean }>} */
const functions = new Map();

for (const file of files) {
  const sql = fs.readFileSync(path.join(MIGRATIONS_DIR, file), 'utf8');

  // Track drops so we know if a legacy RPC was removed
  for (const match of sql.matchAll(/DROP\s+FUNCTION\s+(?:IF\s+EXISTS\s+)?(?:public\.)?([a-z0-9_]+)\s*\(/gi)) {
    const name = match[1].toLowerCase();
    const existing = functions.get(name);
    if (existing) {
      existing.droppedIn = file;
    }
  }

  // Track creates/replaces
  const createRegex =
    /CREATE\s+(?:OR\s+REPLACE\s+)?FUNCTION\s+(?:public\.)?([a-z0-9_]+)\s*\([\s\S]*?(?:LANGUAGE\s+[a-z0-9_]+[\s\S]*?AS\s+\$|\$\$)/gi;
  for (const match of sql.matchAll(createRegex)) {
    const name = match[1].toLowerCase();
    const header = match[0];
    const isSecDef = /SECURITY\s+DEFINER/i.test(header);
    const existing = functions.get(name);
    if (existing) {
      existing.count += 1;
      existing.latestFile = file;
      existing.droppedIn = null;
      existing.securityDefiner = isSecDef;
    } else {
      functions.set(name, {
        name,
        count: 1,
        firstFile: file,
        latestFile: file,
        droppedIn: null,
        securityDefiner: isSecDef,
      });
    }
  }
}

const active = [...functions.values()]
  .filter((fn) => fn.droppedIn === null)
  .sort((a, b) => a.name.localeCompare(b.name));

const highChurn = [...active]
  .filter((fn) => fn.count >= 4)
  .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));

const lines = [
  '# Canonical PostgreSQL Functions & RPC Index',
  '',
  '> Auto-generated from `supabase/migrations/*.sql` by `node scripts/generate-canonical-rpc-index.mjs`.',
  '> Use this index to locate the **latest active definition** of any RPC or trigger function without grepping across all migrations.',
  '',
  `- **Total migrations scanned:** ${files.length}`,
  `- **Active \`public.*\` functions:** ${active.length}`,
  `- **SECURITY DEFINER functions:** ${active.filter((f) => f.securityDefiner).length}`,
  '',
  '## Most Frequently Redefined Functions (High-Churn Reference)',
  '',
  '| Function | Redefinitions | Canonical (Latest) Migration | Security |',
  '| :--- | ---: | :--- | :--- |',
  ...highChurn.map(
    (f) =>
      `| \`public.${f.name}\` | ${f.count} | \`supabase/migrations/${f.latestFile}\` | ${f.securityDefiner ? 'SECURITY DEFINER' : 'INVOKER'} |`,
  ),
  '',
  '## Complete Active Function Directory',
  '',
  '| Function | Definitions | First Defined | Canonical (Latest) Migration | Security |',
  '| :--- | ---: | :--- | :--- | :--- |',
  ...active.map(
    (f) =>
      `| \`public.${f.name}\` | ${f.count} | \`${f.firstFile}\` | \`supabase/migrations/${f.latestFile}\` | ${f.securityDefiner ? 'SECURITY DEFINER' : 'INVOKER'} |`,
  ),
  '',
];

const content = lines.join('\n');

if (process.argv.includes('--check')) {
  const existing = fs.existsSync(OUTPUT_FILE) ? fs.readFileSync(OUTPUT_FILE, 'utf8') : '';
  if (existing.replace(/\r\n/g, '\n') !== content) {
    console.error('docs/canonical-rpcs.md is out of date. Run: node scripts/generate-canonical-rpc-index.mjs');
    process.exit(1);
  }
  console.log(`Canonical RPC index is up to date (${active.length} active functions across ${files.length} migrations).`);
} else {
  fs.writeFileSync(OUTPUT_FILE, content, 'utf8');
  console.log(`Generated docs/canonical-rpcs.md (${active.length} active functions across ${files.length} migrations).`);
}
