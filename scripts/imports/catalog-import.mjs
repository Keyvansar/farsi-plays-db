#!/usr/bin/env node
/**
 * Bulk Catalog Data-Import CLI (`scripts/imports/catalog-import.mjs`).
 *
 * Implements the full contract in `docs/data-import-pipeline.md`:
 *   - Default `--dry-run` mode (explicit `--apply` required to write)
 *   - Idempotent normalized-key upserts (zero hardcoded UUIDs in matching)
 *   - Provenance manifest (`batch_id`, `source_name`, `source_url`, `imported_at`, `input_sha256`)
 *   - Near-duplicate detection (`pg_trgm >= 0.7`) routed to `ambiguous.json`
 *   - `COALESCE` fill-empty-only by default; explicit `--overwrite-fields=...` allowlist
 *   - Structured JSON + Markdown reports in gitignored `backups/imports/<batch-id>/`
 *   - Anonymized live snapshot export (never selects contributor PII columns)
 *
 * Usage:
 *   node scripts/imports/catalog-import.mjs --export-snapshot backups/imports/catalog-snapshot.json
 *   node scripts/imports/catalog-import.mjs --in batch.json [--snapshot path] [--dry-run | --apply]
 *     [--batch-id id] [--source-name name] [--source-url url]
 *     [--overwrite-fields f1,f2] [--near-match-threshold 0.7] [--out-dir dir]
 */

import { execFileSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { planImportBatch } from './planner.mjs';
import { parseBatchInput } from './schema.mjs';

const DEFAULT_SNAPSHOT_PATH = 'backups/imports/catalog-snapshot.json';

function printHelp() {
  console.log(`
Bulk Catalog Import CLI (docs/data-import-pipeline.md)

Commands / Flags:
  --export-snapshot <path>       Export anonymized live catalog snapshot (no PII) and exit
  --in <path>                    Input batch file (.json manifest or .jsonl records)
  --snapshot <path>              Use local snapshot JSON instead of querying linked Supabase DB
  --dry-run                      Preview plan & write reports without modifying DB (default)
  --apply                        Apply generated plan.sql to linked Supabase DB via CLI
  --batch-id <id>                Batch ID override (required for .jsonl)
  --source-name <name>           Source name override (required for .jsonl)
  --source-url <url>             Optional source URL override
  --record-type <type>           Default record_type for .jsonl rows without one
  --overwrite-fields <a,b,c>     Allowlisted columns permitted to overwrite non-null DB values
  --near-match-threshold <0..1>  pg_trgm threshold for flagging ambiguous near-matches (default 0.7)
  --farsi-only-productions       Reject translated/non-Farsi entries in staged_unpublished & productions
  --accept-distinct              Treat pg_trgm near-matches as human-verified distinct works (insert instead of flagging)
  --allow-production             Required safety confirmation when applying writes to the live production project
  --out-dir <dir>                Output directory (default backups/imports/<batch-id>)
  --help, -h                     Show this help message
`.trim());
}

function parseArgs(argv) {
  const opts = {
    in: '',
    snapshot: '',
    exportSnapshot: '',
    dryRun: true,
    apply: false,
    batchId: '',
    sourceName: '',
    sourceUrl: '',
    recordType: '',
    overwriteFields: [],
    nearMatchThreshold: 0.7,
    farsiOnlyProductions: false,
    acceptDistinct: false,
    allowProduction: false,
    outDir: '',
    help: false,
  };

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--help' || arg === '-h') {
      opts.help = true;
      continue;
    }
    if (arg === '--dry-run') {
      opts.dryRun = true;
      opts.apply = false;
      continue;
    }
    if (arg === '--apply') {
      opts.apply = true;
      opts.dryRun = false;
      continue;
    }
    if (arg === '--farsi-only-productions') {
      opts.farsiOnlyProductions = true;
      continue;
    }
    if (arg === '--accept-distinct') {
      opts.acceptDistinct = true;
      continue;
    }
    if (arg === '--allow-production') {
      opts.allowProduction = true;
      continue;
    }
    const next = () => {
      const val = argv[++i];
      if (!val || val.startsWith('--')) {
        throw new Error(`Missing value for flag ${arg}`);
      }
      return val;
    };
    if (arg === '--in') opts.in = next();
    else if (arg === '--snapshot') opts.snapshot = next();
    else if (arg === '--export-snapshot') opts.exportSnapshot = next();
    else if (arg === '--batch-id') opts.batchId = next();
    else if (arg === '--source-name') opts.sourceName = next();
    else if (arg === '--source-url') opts.sourceUrl = next();
    else if (arg === '--record-type') opts.recordType = next();
    else if (arg === '--overwrite-fields') {
      opts.overwriteFields = next()
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
    } else if (arg === '--near-match-threshold') {
      const num = Number(next());
      if (!Number.isFinite(num) || num < 0 || num > 1) {
        throw new Error('--near-match-threshold must be a number between 0 and 1');
      }
      opts.nearMatchThreshold = num;
    } else if (arg === '--out-dir') opts.outDir = next();
    else {
      throw new Error(`Unknown flag: ${arg}`);
    }
  }

  return opts;
}

export const KNOWN_PRODUCTION_PROJECT_REF = 'fznjnpbomymaufuskeyt';

/**
 * Inspect all configured Supabase project-ref signals without silently hiding
 * disagreements between `supabase/.temp/project-ref` (used by `--linked`) and
 * environment variables.
 */
export function inspectTargetProjectRefs(cwd = process.cwd(), env = process.env) {
  const refPath = path.resolve(cwd, 'supabase', '.temp', 'project-ref');
  const fileRef = fs.existsSync(refPath) ? fs.readFileSync(refPath, 'utf8').trim() : '';
  const envRef = String(env.SUPABASE_PROJECT_REF || '').trim();
  const supaUrl = String(env.VITE_SUPABASE_URL || env.SUPABASE_URL || '').trim();
  const match = supaUrl.match(/^https:\/\/([a-z0-9]{10,})\.supabase\.co\b/i);
  const urlRef = match ? match[1] : '';
  return { fileRef, envRef, urlRef };
}

/**
 * Resolve the currently linked Supabase project ref.
 *
 * `supabase/.temp/project-ref` is authoritative because `supabase db query --linked`
 * executes exclusively against the CLI-linked project. If `SUPABASE_PROJECT_REF` or
 * `VITE_SUPABASE_URL`/`SUPABASE_URL` is also set and disagrees with the linked file
 * (or with each other), this function aborts loudly instead of silently trusting one.
 */
export function detectLinkedProjectRef(cwd = process.cwd(), env = process.env) {
  const { fileRef, envRef, urlRef } = inspectTargetProjectRefs(cwd, env);

  if (fileRef) {
    if (envRef && envRef !== fileRef) {
      throw new Error(
        `Project ref mismatch: SUPABASE_PROJECT_REF ("${envRef}") disagrees with authoritative ` +
          `supabase/.temp/project-ref ("${fileRef}"). Clear the stale env var or re-link the intended project.`,
      );
    }
    if (urlRef && urlRef !== fileRef) {
      throw new Error(
        `Project ref mismatch: SUPABASE_URL/VITE_SUPABASE_URL ("${urlRef}") disagrees with authoritative ` +
          `supabase/.temp/project-ref ("${fileRef}"). Align your env and linked project before continuing.`,
      );
    }
    return fileRef;
  }

  if (envRef && urlRef && envRef !== urlRef) {
    throw new Error(
      `Project ref mismatch: SUPABASE_PROJECT_REF ("${envRef}") disagrees with ` +
        `SUPABASE_URL/VITE_SUPABASE_URL ("${urlRef}").`,
    );
  }

  return envRef || urlRef || '';
}

/**
 * Safety rail (fail-closed): blocks `--apply` writes when:
 *   1. `SUPABASE_PROJECT_REF` or `SUPABASE_URL`/`VITE_SUPABASE_URL` disagrees with the
 *      authoritative linked project ref (`supabase/.temp/project-ref`) — always aborts.
 *   2. The authoritative linked project ref (`supabase/.temp/project-ref`) is missing
 *      or empty (cannot verify which database `supabase db query --linked` targets).
 *   3. The linked project ref matches the live production project without explicit
 *      `--allow-production` or `ALLOW_PRODUCTION_WRITES=true`.
 */
export function assertSafeApplyTarget({
  allowProduction = false,
  linkedRef,
  productionRef = (process.env.PRODUCTION_SUPABASE_REF || KNOWN_PRODUCTION_PROJECT_REF).trim(),
  cwd = process.cwd(),
  env = process.env,
} = {}) {
  const { fileRef, envRef, urlRef } = inspectTargetProjectRefs(cwd, env);
  const usingExplicitRef = linkedRef !== undefined;
  const authoritativeRef = usingExplicitRef ? String(linkedRef || '').trim() : fileRef;

  if (authoritativeRef) {
    if (envRef && envRef !== authoritativeRef) {
      throw new Error(
        `Refusing to --apply due to project ref mismatch: SUPABASE_PROJECT_REF ("${envRef}") ` +
          `disagrees with authoritative linked project ("${authoritativeRef}").`,
      );
    }
    if (urlRef && urlRef !== authoritativeRef) {
      throw new Error(
        `Refusing to --apply due to project ref mismatch: SUPABASE_URL/VITE_SUPABASE_URL ("${urlRef}") ` +
          `disagrees with authoritative linked project ("${authoritativeRef}").`,
      );
    }
  }

  const envConfirmed = String(env.ALLOW_PRODUCTION_WRITES || '').toLowerCase() === 'true';

  if (!authoritativeRef) {
    if (usingExplicitRef && (allowProduction || envConfirmed)) return;
    const hint = usingExplicitRef
      ? 'neither supabase/.temp/project-ref nor an explicit target ref was verified'
      : 'supabase/.temp/project-ref is missing or empty (supabase db query --linked requires an explicitly linked project)';
    throw new Error(
      `Refusing to --apply because the target Supabase project ref could not be verified (${hint}). ` +
        'Run `supabase link --project-ref <ref>` for your intended staging/local project before applying.',
    );
  }

  if (allowProduction || envConfirmed) return;

  if (productionRef && authoritativeRef === productionRef) {
    throw new Error(
      `Refusing to --apply against production Supabase project "${authoritativeRef}" without explicit confirmation. ` +
        `Target a staging/local DB or pass --allow-production (or ALLOW_PRODUCTION_WRITES=true) after reviewing the dry-run report.`,
    );
  }
}

/**
 * Parse JSON envelope returned by `bunx supabase db query --linked`.
 * Ignores leading login status lines and trailing CLI update notices.
 */
export function parseSupabaseCliJson(stdout) {
  const text = String(stdout || '');
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start === -1 || end === -1 || end <= start) {
    throw new Error(`Unable to locate JSON envelope in Supabase CLI output: ${text.slice(0, 300)}`);
  }
  const parsed = JSON.parse(text.slice(start, end + 1));
  if (!parsed || !Array.isArray(parsed.rows)) {
    throw new Error('Supabase CLI JSON envelope did not contain a rows[] array');
  }
  return parsed.rows;
}

function runSupabaseSqlFile(filePath) {
  const localBin = path.resolve(process.cwd(), 'node_modules', 'supabase', 'bin', 'supabase.js');
  const args = ['db', 'query', '--linked', '-f', filePath];
  let stdout;
  if (fs.existsSync(localBin)) {
    stdout = execFileSync(process.execPath, [localBin, ...args], {
      encoding: 'utf8',
      maxBuffer: 64 * 1024 * 1024,
      stdio: ['ignore', 'pipe', 'pipe'],
    });
  } else {
    stdout = execFileSync('bunx', ['supabase', ...args], {
      encoding: 'utf8',
      maxBuffer: 64 * 1024 * 1024,
      stdio: ['ignore', 'pipe', 'pipe'],
    });
  }
  return parseSupabaseCliJson(stdout);
}

function runSupabaseSql(sql) {
  const tmpFile = path.join(os.tmpdir(), `farsi-plays-query-${process.pid}-${Date.now()}.sql`);
  fs.writeFileSync(tmpFile, sql, 'utf8');
  try {
    return runSupabaseSqlFile(tmpFile);
  } finally {
    fs.rmSync(tmpFile, { force: true });
  }
}

/**
 * Fetch an anonymized catalog snapshot from linked Supabase DB.
 * Explicitly excludes contributor PII (`submitter_name`, `submitter_email`, `submitted_by`).
 */
function fetchLiveSnapshot() {
  const queries = {
    works: `SELECT id, original_title, title_en, source_language, playwright_fa, playwright_latin, alternative_titles, written_year, written_year_calendar FROM public.works ORDER BY id;`,
    books: `SELECT id, title_fa, publisher, isbn, publication_year_solar, total_page_count, is_collection, publication_status FROM public.books ORDER BY id;`,
    farsi_editions: `SELECT id, work_id, book_id, title_fa, translator_fa, translator_latin, publisher, isbn, publication_year_solar, page_count, synopsis, cast_men, cast_women, cast_nonspecific, cast_total, duration_minutes, is_verified, is_in_collection FROM public.farsi_editions ORDER BY id;`,
    taxonomy: `SELECT id, label_fa, category, is_approved FROM public.taxonomy ORDER BY label_fa;`,
    edition_tags: `SELECT farsi_edition_id, taxonomy_id FROM public.edition_tags ORDER BY farsi_edition_id, taxonomy_id;`,
    external_references: `SELECT farsi_edition_id, url, ref_type FROM public.external_references ORDER BY farsi_edition_id, url;`,
    person_profiles: `SELECT person_name, person_name_norm, role, bio, birth_year, death_year, nationality, latin_name, wikipedia_url, website_url, awards, aliases FROM public.person_profiles ORDER BY person_name_norm, role;`,
    publisher_profiles: `SELECT publisher_name, publisher_name_norm, description, city, founded_year, website_url FROM public.publisher_profiles ORDER BY publisher_name_norm;`,
    productions: `SELECT id, work_id, farsi_edition_id, director_fa, venue, city, year_solar, festival FROM public.productions ORDER BY id;`,
  };

  const snapshot = { exported_at: new Date().toISOString() };
  for (const [table, sql] of Object.entries(queries)) {
    snapshot[table] = runSupabaseSql(sql);
    console.log(`Fetched ${table}: ${snapshot[table].length} row(s)`);
  }
  return snapshot;
}

/**
 * Execute statements safely via Supabase CLI, chunking if the combined SQL exceeds 150 KB.
 */
function executePlanSql(statements, outDir, batchId) {
  const MAX_CHUNK_BYTES = 150_000;
  const fullSqlPath = path.join(outDir, 'plan.sql');
  const fullBytes = fs.statSync(fullSqlPath).size;

  if (fullBytes <= MAX_CHUNK_BYTES) {
    runSupabaseSqlFile(fullSqlPath);
    return 1;
  }

  const chunksDir = path.join(outDir, 'chunks');
  fs.mkdirSync(chunksDir, { recursive: true });
  const chunks = [];
  let current = [];
  let currentBytes = 0;

  for (const stmt of statements) {
    const bytes = Buffer.byteLength(stmt, 'utf8') + 2;
    if (current.length > 0 && currentBytes + bytes > MAX_CHUNK_BYTES) {
      chunks.push(current);
      current = [];
      currentBytes = 0;
    }
    current.push(stmt);
    currentBytes += bytes;
  }
  if (current.length > 0) chunks.push(current);

  for (let i = 0; i < chunks.length; i++) {
    const chunkPath = path.join(chunksDir, `chunk-${String(i + 1).padStart(3, '0')}.sql`);
    const content = [
      `-- batch_id: ${batchId} | chunk ${i + 1}/${chunks.length}`,
      'BEGIN;',
      ...chunks[i],
      'COMMIT;',
      '',
    ].join('\n');
    fs.writeFileSync(chunkPath, content, 'utf8');
    console.log(`Applying chunk ${i + 1}/${chunks.length} (${chunks[i].length} statement(s))...`);
    runSupabaseSqlFile(chunkPath);
  }
  return chunks.length;
}

function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.help) {
    printHelp();
    return;
  }

  if (opts.exportSnapshot) {
    const outPath = path.resolve(process.cwd(), opts.exportSnapshot);
    fs.mkdirSync(path.dirname(outPath), { recursive: true });
    console.log('Exporting anonymized live catalog snapshot...');
    const snapshot = fetchLiveSnapshot();
    fs.writeFileSync(outPath, JSON.stringify(snapshot, null, 2), 'utf8');
    console.log(`Saved snapshot to ${opts.exportSnapshot}`);
    return;
  }

  if (!opts.in) {
    printHelp();
    process.exitCode = 1;
    return;
  }

  const inPath = path.resolve(process.cwd(), opts.in);
  if (!fs.existsSync(inPath)) {
    throw new Error(`Input batch file not found: ${inPath}`);
  }

  const rawText = fs.readFileSync(inPath, 'utf8');
  const inputSha256 = crypto.createHash('sha256').update(rawText, 'utf8').digest('hex');

  const parsed = parseBatchInput(rawText, inPath, {
    batchId: opts.batchId || undefined,
    sourceName: opts.sourceName || undefined,
    sourceUrl: opts.sourceUrl || undefined,
    recordType: opts.recordType || undefined,
  });

  if (!parsed.ok) {
    console.error('Batch validation failed:');
    for (const err of parsed.errors) {
      console.error(`  - ${err}`);
    }
    process.exitCode = 1;
    return;
  }

  const batch = parsed.batch;
  const snapshotPath = opts.snapshot
    ? path.resolve(process.cwd(), opts.snapshot)
    : path.resolve(process.cwd(), DEFAULT_SNAPSHOT_PATH);

  let snapshot;
  if (opts.snapshot || fs.existsSync(snapshotPath)) {
    if (!fs.existsSync(snapshotPath)) {
      throw new Error(`Snapshot file not found: ${snapshotPath}`);
    }
    snapshot = JSON.parse(fs.readFileSync(snapshotPath, 'utf8'));
    console.log(`Loaded snapshot from ${path.relative(process.cwd(), snapshotPath)}`);
  } else {
    console.log('No local snapshot provided; fetching live anonymized snapshot...');
    snapshot = fetchLiveSnapshot();
  }

  const plan = planImportBatch(batch, snapshot, {
    overwriteFields: opts.overwriteFields,
    nearMatchThreshold: opts.nearMatchThreshold,
    farsiOnlyProductions: opts.farsiOnlyProductions,
    acceptDistinct: opts.acceptDistinct,
    mode: opts.apply ? 'apply' : 'dry-run',
    inputSha256,
  });

  const outDir = path.resolve(
    process.cwd(),
    opts.outDir || path.join('backups', 'imports', batch.batch_id)
  );
  fs.mkdirSync(outDir, { recursive: true });

  fs.writeFileSync(path.join(outDir, 'manifest.json'), JSON.stringify(plan.manifest, null, 2), 'utf8');
  fs.writeFileSync(path.join(outDir, 'report.json'), JSON.stringify(plan.summary, null, 2), 'utf8');
  fs.writeFileSync(path.join(outDir, 'report.md'), plan.markdownReport, 'utf8');
  fs.writeFileSync(path.join(outDir, 'ambiguous.json'), JSON.stringify(plan.flaggedAmbiguous, null, 2), 'utf8');
  fs.writeFileSync(path.join(outDir, 'plan.sql'), plan.sql, 'utf8');

  console.log(`\nBatch: ${batch.batch_id} | mode=${opts.apply ? 'apply' : 'dry-run'} | statements=${plan.statementCount}`);
  console.log(JSON.stringify(plan.summary, null, 2));
  console.log(`Artifacts written to ${path.relative(process.cwd(), outDir)}`);

  if (!opts.apply) {
    console.log('\nDry-run complete. No database changes were made. Re-run with --apply to execute plan.sql.');
    return;
  }

  if (plan.statementCount === 0) {
    console.log('\nNothing to apply (0 SQL statements — idempotent no-op).');
    return;
  }

  assertSafeApplyTarget({ allowProduction: opts.allowProduction });

  const chunkCount = executePlanSql(plan.statements, outDir, batch.batch_id);
  plan.manifest.applied_at = new Date().toISOString();
  plan.manifest.chunks_applied = chunkCount;
  fs.writeFileSync(path.join(outDir, 'manifest.json'), JSON.stringify(plan.manifest, null, 2), 'utf8');
  console.log(`\nApplied ${plan.statementCount} statement(s) across ${chunkCount} transaction chunk(s).`);
}

// Only run CLI when executed directly
if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'))) {
  try {
    main();
  } catch (err) {
    console.error(err?.message || err);
    process.exit(1);
  }
}
