import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  ANONYMIZED_EDITIONS,
  ANONYMIZED_EXTERNAL_REFERENCES,
  ANONYMIZED_PERSON_PROFILES,
  ANONYMIZED_WORKS,
} from '../src/test/fixtures/anonymizedCatalog';

const ROOT_DIR = path.resolve(import.meta.dirname, '..');

function collectFiles(dir, results = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (
      entry.name === 'node_modules' ||
      entry.name === 'dist' ||
      entry.name === '.git' ||
      entry.name === '.playwright-cli' ||
      entry.name === '.aistudio' ||
      entry.name === 'playwright-report' ||
      entry.name === 'test-results'
    ) {
      continue;
    }
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      collectFiles(fullPath, results);
    } else {
      results.push(path.relative(ROOT_DIR, fullPath));
    }
  }
  return results;
}

describe('repository data hygiene', () => {
  it('does not include a backups/ directory or raw CSV/debug HTML exports in the repository', () => {
    expect(fs.existsSync(path.join(ROOT_DIR, 'backups'))).toBe(false);

    const files = collectFiles(ROOT_DIR);
    const rawCsvExports = files.filter((f) => f.endsWith('.csv'));
    const debugHtmlExports = files.filter(
      (f) => f.endsWith('.html') && f !== 'index.html',
    );

    expect(rawCsvExports).toEqual([]);
    expect(debugHtmlExports).toEqual([]);
  });

  it('ignores backups/, CSV exports, and HTML debug exports in .gitignore', () => {
    const gitignore = fs.readFileSync(path.join(ROOT_DIR, '.gitignore'), 'utf8');
    const lines = gitignore.split(/\r?\n/).map((line) => line.trim());

    expect(lines).toContain('backups/');
    expect(lines).toContain('*.csv');
    expect(lines).toContain('*-debug.html');
    expect(lines).toContain('*_0_hits.html');
    expect(lines).toContain('*_0_cards.html');
    expect(lines).toContain('*_js_shell.html');
    expect(lines).toContain('public/assets/aistudio/');
    expect(lines).toContain('supabase/.temp/');
  });

  it('maintains a single canonical JS lockfile (bun.lock) and excludes supabase/.temp/', () => {
    expect(fs.existsSync(path.join(ROOT_DIR, 'bun.lock'))).toBe(true);
    expect(fs.existsSync(path.join(ROOT_DIR, 'package-lock.json'))).toBe(false);
    expect(fs.existsSync(path.join(ROOT_DIR, 'supabase', '.temp', 'cli-latest'))).toBe(false);
  });

  it('provides anonymized test fixtures using only example.com contacts and synthetic IDs', () => {
    expect(ANONYMIZED_WORKS.length).toBeGreaterThan(0);
    expect(ANONYMIZED_EDITIONS.length).toBeGreaterThan(0);
    expect(ANONYMIZED_PERSON_PROFILES.length).toBeGreaterThan(0);
    expect(ANONYMIZED_EXTERNAL_REFERENCES.length).toBeGreaterThan(0);

    for (const edition of ANONYMIZED_EDITIONS) {
      expect(edition.submitter_email).toMatch(/@example\.com$/);
      expect(edition.id).toMatch(/^00000000-0000-4000-8000-/);
      expect(edition.submitted_by).toMatch(/^00000000-0000-4000-8000-/);
    }

    for (const ref of ANONYMIZED_EXTERNAL_REFERENCES) {
      expect(ref.url.startsWith('https://example.com/')).toBe(true);
    }
  });
});
