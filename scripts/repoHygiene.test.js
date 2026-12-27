import { execFileSync } from 'node:child_process';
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
    const relPath = path.relative(ROOT_DIR, fullPath).replace(/\\/g, '/');
    if (relPath === 'public/assets/aistudio') {
      continue;
    }
    if (entry.isDirectory()) {
      collectFiles(fullPath, results);
    } else {
      results.push(relPath);
    }
  }
  return results;
}

function getTrackedFiles() {
  if (!fs.existsSync(path.join(ROOT_DIR, '.git'))) {
    return collectFiles(ROOT_DIR);
  }
  try {
    const output = execFileSync('git', ['ls-files', '-z'], {
      cwd: ROOT_DIR,
      encoding: 'utf8',
    });
    return output
      .split('\0')
      .filter(Boolean)
      .map((f) => f.replace(/\\/g, '/'));
  } catch {
    return collectFiles(ROOT_DIR);
  }
}

describe('repository data hygiene', () => {
  it('does not include a backups/ directory or raw CSV/debug HTML exports in the repository', () => {
    const tracked = getTrackedFiles();
    const backupsTracked = tracked.filter((f) => f === 'backups' || f.startsWith('backups/'));
    const rawCsvExports = tracked.filter((f) => f.endsWith('.csv'));
    const debugHtmlExports = tracked.filter(
      (f) => f.endsWith('.html') && f !== 'index.html',
    );

    expect(backupsTracked).toEqual([]);
    expect(rawCsvExports).toEqual([]);
    expect(debugHtmlExports).toEqual([]);
  });

  it('ignores backups/, CSV exports, and HTML debug exports in .gitignore', () => {
    const gitignore = fs.readFileSync(path.join(ROOT_DIR, '.gitignore'), 'utf8');
    const lines = gitignore.split(/\r?\n/).map((line) => line.trim());

    expect(lines).toContain('.env');
    expect(lines).toContain('.env.*');
    expect(lines).toContain('!.env.example');
    expect(lines).toContain('backups/');
    expect(lines).toContain('*.csv');
    expect(lines).toContain('*-debug.html');
    expect(lines).toContain('*_0_hits.html');
    expect(lines).toContain('*_0_cards.html');
    expect(lines).toContain('*_js_shell.html');
    expect(lines).toContain('public/assets/aistudio/');
    expect(lines).toContain('.claude/');
    expect(lines).toContain('.cursor/');
    expect(lines).toContain('supabase/.temp/');
  });

  it('maintains a single canonical JS lockfile (bun.lock) and excludes supabase/.temp/', () => {
    const tracked = getTrackedFiles();
    const supabaseTempTracked = tracked.filter(
      (f) => f === 'supabase/.temp' || f.startsWith('supabase/.temp/'),
    );

    expect(fs.existsSync(path.join(ROOT_DIR, 'bun.lock'))).toBe(true);
    expect(tracked).toContain('bun.lock');
    expect(tracked).not.toContain('package-lock.json');
    expect(fs.existsSync(path.join(ROOT_DIR, 'package-lock.json'))).toBe(false);
    expect(supabaseTempTracked).toEqual([]);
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

  it('keeps native <select> chevron strokes synced with tokens.dtcg.json muted-ink tokens', () => {
    const tokens = JSON.parse(fs.readFileSync(path.join(ROOT_DIR, 'tokens.dtcg.json'), 'utf8'));
    const css = fs.readFileSync(path.join(ROOT_DIR, 'src/index.css'), 'utf8');
    const lightMuted = tokens.primitive.color.neutral['light-ink-secondary'].$value;
    const darkMuted = tokens.primitive.color.neutral['dark-ink-secondary'].$value;

    expect(css).toContain(`stroke='${lightMuted}'`);
    expect(css).toContain(`stroke='${darkMuted}'`);
  });
});
