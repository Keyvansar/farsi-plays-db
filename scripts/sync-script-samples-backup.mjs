#!/usr/bin/env node
/**
 * Storage binary backup, restore, and SHA-256 verification utility for the
 * private `script-samples` bucket (`scripts/sync-script-samples-backup.mjs`).
 *
 * Why this exists:
 *   `supabase db dump` captures PostgreSQL tables, not binary PDFs in Supabase
 *   Storage. Re-uploading backed-up binaries through the Storage API cleanly
 *   recreates `storage.objects` metadata alongside the object payload without
 *   fighting internal Storage schema triggers or leaving unused SQL dumps behind.
 *
 * Destination safety (fail-closed):
 *   `--restore` ALWAYS rejects the live production project (`fznjnpbomymaufuskeyt`)
 *   and any unapproved remote host. Localhost/127.0.0.1 is permitted by default;
 *   isolated scratch/staging Supabase refs must be explicitly approved via
 *   `--allow-target-ref <ref>` or `RESTORE_ALLOWED_PROJECT_REFS=<ref>`.
 *
 * Usage:
 *   # Export all `script-samples` binaries + SHA-256 manifest (restrictive 0600/0700 perms)
 *   SOURCE_SUPABASE_URL="https://<project>.supabase.co" \
 *   SOURCE_SERVICE_ROLE_KEY="<source-service-role-key>" \
 *   node scripts/sync-script-samples-backup.mjs --export --out-dir backups/drills/storage-20261227
 *
 *   # Restore into an isolated scratch/staging target + verify SHA-256 round-trip
 *   RESTORE_TARGET_URL="http://127.0.0.1:54321" \
 *   RESTORE_TARGET_SERVICE_ROLE_KEY="<scratch-service-role-key>" \
 *   node scripts/sync-script-samples-backup.mjs --restore --in-dir backups/drills/storage-20261227
 */

import { createClient } from '@supabase/supabase-js';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import {
  KNOWN_PRODUCTION_PROJECT_REF,
  assertSafeRestoreTargetUrl,
  parseAllowedProjectRefs,
} from './lib/restoreTargetGuard.mjs';

export { KNOWN_PRODUCTION_PROJECT_REF, assertSafeRestoreTargetUrl, parseAllowedProjectRefs };

export const SCRIPT_SAMPLES_BUCKET = 'script-samples';
export const DEFAULT_REFERENCE_PAGE_SIZE = 1000;
const SAFE_OBJECT_PATH_RE = /^[A-Za-z0-9][A-Za-z0-9._/-]*$/;
const SHA256_HEX_RE = /^[a-f0-9]{64}$/i;

export function sha256Hex(bytes) {
  return crypto.createHash('sha256').update(bytes).digest('hex');
}

export function assertSafeObjectPath(objectPath) {
  const clean = String(objectPath || '').trim();
  if (
    !clean ||
    clean.startsWith('/') ||
    clean.includes('..') ||
    clean.includes('\\') ||
    !SAFE_OBJECT_PATH_RE.test(clean)
  ) {
    throw new Error(`Refusing unsafe Storage object path: "${objectPath}"`);
  }
  return clean;
}

export function parseCliArgs(argv) {
  let mode = '';
  let outDir = '';
  let inDir = '';
  const allowedProjectRefs = [];
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--export') {
      mode = 'export';
    } else if (arg === '--restore') {
      mode = 'restore';
    } else if (arg === '--out-dir') {
      outDir = argv[++i] || '';
    } else if (arg === '--in-dir') {
      inDir = argv[++i] || '';
    } else if (arg === '--allow-target-ref') {
      const ref = argv[++i] || '';
      if (!ref || ref.startsWith('--')) {
        throw new Error('Missing value for --allow-target-ref');
      }
      allowedProjectRefs.push(ref);
    } else if (arg === '--help' || arg === '-h') {
      return { help: true, mode, outDir, inDir, allowedProjectRefs };
    } else {
      throw new Error(`Unknown flag: ${arg}`);
    }
  }
  return { help: false, mode, outDir, inDir, allowedProjectRefs };
}

async function blobLikeToBuffer(blobLike) {
  if (Buffer.isBuffer(blobLike)) return blobLike;
  if (blobLike instanceof Uint8Array) return Buffer.from(blobLike);
  if (blobLike && typeof blobLike.arrayBuffer === 'function') {
    const ab = await blobLike.arrayBuffer();
    return Buffer.from(ab);
  }
  throw new Error('Storage download returned an unsupported payload type');
}

/**
 * Paginate `farsi_editions.script_sample_path` using deterministic ordering
 * (`id ASC`) and `.range()` so catalogs with > 1,000 script-sample references
 * are never silently truncated by PostgREST's default 1,000-row limit.
 */
export async function fetchAllScriptSampleReferences(
  adminClient,
  pageSize = DEFAULT_REFERENCE_PAGE_SIZE,
) {
  if (!Number.isInteger(pageSize) || pageSize < 1) {
    throw new Error(`Invalid pagination pageSize: ${pageSize}`);
  }

  const rows = [];
  let offset = 0;

  while (true) {
    const { data, error } = await adminClient
      .from('farsi_editions')
      .select('id, script_sample_path, script_sample_size_bytes')
      .not('script_sample_path', 'is', null)
      .order('id', { ascending: true })
      .range(offset, offset + pageSize - 1);

    if (error) {
      throw new Error(`Failed querying farsi_editions.script_sample_path: ${error.message}`);
    }

    const page = Array.isArray(data) ? data : [];
    rows.push(...page);
    if (page.length < pageSize) {
      break;
    }
    offset += pageSize;
  }

  return rows;
}

/** Recursively list all object paths inside `script-samples`. */
export async function listBucketObjectPaths(storageBucket, prefix = '') {
  const paths = [];
  const limit = 100;
  let offset = 0;

  while (true) {
    const { data, error } = await storageBucket.list(prefix, {
      limit,
      offset,
      sortBy: { column: 'name', order: 'asc' },
    });
    if (error) {
      throw new Error(`Failed listing Storage prefix "${prefix}": ${error.message}`);
    }
    const items = Array.isArray(data) ? data : [];
    for (const item of items) {
      if (!item?.name) continue;
      const fullPath = prefix ? `${prefix}/${item.name}` : item.name;
      // Supabase Storage returns folders with `id === null` (or no metadata)
      const isFolder = item.id === null || item.id === undefined;
      if (isFolder) {
        const nested = await listBucketObjectPaths(storageBucket, fullPath);
        paths.push(...nested);
      } else {
        paths.push(assertSafeObjectPath(fullPath));
      }
    }
    if (items.length < limit) break;
    offset += limit;
  }

  return paths.sort();
}

/** Recursively list all relative file paths present under `objectsDir`. */
function listLocalFilesRelative(baseDir, currentDir = baseDir) {
  if (!fs.existsSync(currentDir)) return [];
  const found = [];
  for (const entry of fs.readdirSync(currentDir, { withFileTypes: true })) {
    const abs = path.join(currentDir, entry.name);
    if (entry.isDirectory()) {
      found.push(...listLocalFilesRelative(baseDir, abs));
    } else if (entry.isFile()) {
      const rel = path.relative(baseDir, abs).split(path.sep).join('/');
      found.push(rel);
    }
  }
  return found.sort();
}

/**
 * Validate manifest structural consistency and completeness before touching
 * target Storage:
 *  - Correct bucket name and objects array
 *  - `missing_referenced` must be an empty array
 *  - `object_count` must equal `objects.length`
 *  - `referenced_edition_count` must match the number of entries with `referenced_by_edition: true`
 *  - Every entry path must be safe and unique, with valid `sha256` and `size_bytes`
 *  - Every file in `objects/` on disk must be represented in `manifest.objects`
 *    (rejects truncated manifests leaving orphaned backup files behind)
 *  - Every manifest entry must exist on disk with matching `size_bytes` and `sha256`
 */
export function validateRestoreManifest(manifest, resolvedInDir) {
  if (!manifest || typeof manifest !== 'object') {
    throw new Error('Invalid storage-manifest.json format: expected JSON object');
  }
  if (manifest.bucket !== SCRIPT_SAMPLES_BUCKET) {
    throw new Error(
      `Invalid storage-manifest.json bucket "${manifest.bucket}" (expected "${SCRIPT_SAMPLES_BUCKET}")`,
    );
  }
  if (!Array.isArray(manifest.objects)) {
    throw new Error('Invalid storage-manifest.json format: "objects" must be an array');
  }
  if (!Array.isArray(manifest.missing_referenced)) {
    throw new Error(
      'Invalid storage-manifest.json format: "missing_referenced" must be an array',
    );
  }
  if (manifest.missing_referenced.length > 0) {
    const missingPaths = manifest.missing_referenced
      .map((item) => (typeof item === 'string' ? item : item?.path || 'unknown'))
      .join(', ');
    throw new Error(
      `Refusing to restore incomplete backup: manifest records ${manifest.missing_referenced.length} missing referenced object(s) (${missingPaths})`,
    );
  }
  if (!Number.isInteger(manifest.object_count) || manifest.object_count < 0) {
    throw new Error(
      `Invalid storage-manifest.json: "object_count" must be a non-negative integer (got ${JSON.stringify(manifest.object_count)})`,
    );
  }
  if (manifest.object_count !== manifest.objects.length) {
    throw new Error(
      `Manifest completeness failure: object_count (${manifest.object_count}) does not match objects.length (${manifest.objects.length})`,
    );
  }
  if (
    !Number.isInteger(manifest.referenced_edition_count) ||
    manifest.referenced_edition_count < 0
  ) {
    throw new Error(
      `Invalid storage-manifest.json: "referenced_edition_count" must be a non-negative integer (got ${JSON.stringify(manifest.referenced_edition_count)})`,
    );
  }

  const seenPaths = new Set();
  let referencedInManifest = 0;
  const preparedEntries = [];

  for (const entry of manifest.objects) {
    if (!entry || typeof entry !== 'object') {
      throw new Error('Invalid storage-manifest.json: object entry must be an object');
    }
    const safePath = assertSafeObjectPath(entry.path);
    if (seenPaths.has(safePath)) {
      throw new Error(`Manifest integrity failure: duplicate object path "${safePath}"`);
    }
    seenPaths.add(safePath);

    if (typeof entry.sha256 !== 'string' || !SHA256_HEX_RE.test(entry.sha256)) {
      throw new Error(`Invalid sha256 digest in manifest for "${safePath}"`);
    }
    if (!Number.isInteger(entry.size_bytes) || entry.size_bytes < 0) {
      throw new Error(`Invalid size_bytes in manifest for "${safePath}"`);
    }
    if (entry.referenced_by_edition === true) {
      referencedInManifest += 1;
    }

    const localFile = path.join(resolvedInDir, 'objects', ...safePath.split('/'));
    if (!fs.existsSync(localFile)) {
      throw new Error(`Backup binary missing on disk: ${localFile}`);
    }
    const localBytes = fs.readFileSync(localFile);
    const localSha = sha256Hex(localBytes);
    if (localSha !== entry.sha256.toLowerCase() || localBytes.byteLength !== entry.size_bytes) {
      throw new Error(
        `Local backup checksum mismatch for "${safePath}" (expected ${entry.sha256}, got ${localSha})`,
      );
    }

    preparedEntries.push({
      path: safePath,
      sha256: entry.sha256.toLowerCase(),
      size_bytes: entry.size_bytes,
      content_type: entry.content_type || 'application/pdf',
      referenced_by_edition: Boolean(entry.referenced_by_edition),
      bytes: localBytes,
    });
  }

  if (referencedInManifest !== manifest.referenced_edition_count) {
    throw new Error(
      `Manifest completeness failure: referenced_edition_count (${manifest.referenced_edition_count}) does not match referenced entries in manifest (${referencedInManifest})`,
    );
  }

  // Ensure no untracked files sit inside objects/ omitted by a truncated manifest
  const objectsDir = path.join(resolvedInDir, 'objects');
  const localFiles = listLocalFilesRelative(objectsDir);
  const untracked = localFiles.filter((relPath) => !seenPaths.has(relPath));
  if (untracked.length > 0) {
    throw new Error(
      `Manifest completeness failure: ${untracked.length} local backup file(s) under objects/ are missing from storage-manifest.json (${untracked.slice(0, 5).join(', ')})`,
    );
  }

  return { seenPaths, preparedEntries };
}

/**
 * Export all `script-samples` binaries + active DB references into `outDir`
 * with SHA-256 checksums and restrictive permissions (`0700`/`0600`).
 */
export async function exportScriptSamplesBackup(sourceAdminClient, outDir, options = {}) {
  const pageSize = options.pageSize ?? DEFAULT_REFERENCE_PAGE_SIZE;
  const resolvedOut = path.resolve(outDir);
  const objectsDir = path.join(resolvedOut, 'objects');
  fs.mkdirSync(objectsDir, { recursive: true, mode: 0o700 });

  const { data: bucket, error: bucketErr } = await sourceAdminClient.storage.getBucket(
    SCRIPT_SAMPLES_BUCKET,
  );
  if (bucketErr || !bucket) {
    throw new Error(
      `Source bucket "${SCRIPT_SAMPLES_BUCKET}" not found or unreadable: ${bucketErr?.message || 'missing'}`,
    );
  }

  const refRows = await fetchAllScriptSampleReferences(sourceAdminClient, pageSize);
  const referencedPaths = new Set(
    refRows
      .map((r) => String(r.script_sample_path || '').trim())
      .filter(Boolean)
      .map(assertSafeObjectPath),
  );

  const storageBucket = sourceAdminClient.storage.from(SCRIPT_SAMPLES_BUCKET);
  const listedPaths = await listBucketObjectPaths(storageBucket);
  const allPaths = Array.from(new Set([...listedPaths, ...referencedPaths])).sort();

  const exportedObjects = [];
  const missingReferenced = [];

  for (const objectPath of allPaths) {
    const { data: downloaded, error: dlErr } = await storageBucket.download(objectPath);
    if (dlErr || !downloaded) {
      if (referencedPaths.has(objectPath)) {
        missingReferenced.push({ path: objectPath, error: dlErr?.message || 'not found' });
        continue;
      }
      throw new Error(`Failed downloading "${objectPath}": ${dlErr?.message || 'empty payload'}`);
    }

    const bytes = await blobLikeToBuffer(downloaded);
    const digest = sha256Hex(bytes);
    const localFile = path.join(objectsDir, ...objectPath.split('/'));
    fs.mkdirSync(path.dirname(localFile), { recursive: true, mode: 0o700 });
    fs.writeFileSync(localFile, bytes, { mode: 0o600 });

    exportedObjects.push({
      path: objectPath,
      size_bytes: bytes.byteLength,
      sha256: digest,
      content_type: 'application/pdf',
      referenced_by_edition: referencedPaths.has(objectPath),
    });
  }

  const manifest = {
    bucket: SCRIPT_SAMPLES_BUCKET,
    exported_at: new Date().toISOString(),
    bucket_public: Boolean(bucket.public),
    object_count: exportedObjects.length,
    referenced_edition_count: referencedPaths.size,
    missing_referenced: missingReferenced,
    objects: exportedObjects,
  };

  const manifestPath = path.join(resolvedOut, 'storage-manifest.json');
  fs.writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`, { mode: 0o600 });

  if (missingReferenced.length > 0) {
    throw new Error(
      `Export completed with ${missingReferenced.length} missing referenced script sample(s): ${missingReferenced
        .map((m) => m.path)
        .join(', ')}`,
    );
  }

  return manifest;
}

/**
 * Restore all binaries from `inDir/storage-manifest.json` into the target
 * Supabase Storage bucket via Storage API (recreating `storage.objects` rows),
 * verifying destination safety, manifest completeness, pre-upload local
 * checksums, target DB reference coverage, and post-upload SHA-256 round-trip.
 */
export async function restoreScriptSamplesBackup(targetAdminClient, inDir, options = {}) {
  // 1. Fail-closed destination safety check BEFORE reading or uploading anything
  const targetUrl = String(options.targetUrl || targetAdminClient?.supabaseUrl || '').trim();
  assertSafeRestoreTargetUrl(targetUrl, {
    allowedProjectRefs: options.allowedProjectRefs || [],
  });

  // 2. Validate manifest completeness and pre-flight verify ALL local files on disk
  const resolvedIn = path.resolve(inDir);
  const manifestPath = path.join(resolvedIn, 'storage-manifest.json');
  if (!fs.existsSync(manifestPath)) {
    throw new Error(`Manifest not found: ${manifestPath}`);
  }

  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  const { seenPaths, preparedEntries } = validateRestoreManifest(manifest, resolvedIn);

  // 3. Verify target bucket exists and is private
  const { data: bucket, error: bucketErr } = await targetAdminClient.storage.getBucket(
    SCRIPT_SAMPLES_BUCKET,
  );
  if (bucketErr || !bucket) {
    throw new Error(
      `Target bucket "${SCRIPT_SAMPLES_BUCKET}" missing (run supabase db reset first): ${bucketErr?.message || 'not found'}`,
    );
  }
  if (bucket.public !== false) {
    throw new Error(
      `Refusing to restore into public bucket "${SCRIPT_SAMPLES_BUCKET}" (expected public=false)`,
    );
  }

  // 4. Verify every active DB reference in the restored target database is present in the manifest
  if (typeof targetAdminClient.from === 'function') {
    const pageSize = options.pageSize ?? DEFAULT_REFERENCE_PAGE_SIZE;
    const targetRefRows = await fetchAllScriptSampleReferences(targetAdminClient, pageSize);
    const targetReferencedPaths = Array.from(
      new Set(
        targetRefRows
          .map((r) => String(r.script_sample_path || '').trim())
          .filter(Boolean)
          .map(assertSafeObjectPath),
      ),
    ).sort();

    const missingFromManifest = targetReferencedPaths.filter((p) => !seenPaths.has(p));
    if (missingFromManifest.length > 0) {
      throw new Error(
        `Manifest completeness failure: ${missingFromManifest.length} object(s) referenced by target farsi_editions are missing from storage-manifest.json (${missingFromManifest.slice(0, 5).join(', ')})`,
      );
    }
  }

  // 5. Upload each verified object and confirm post-upload SHA-256 round-trip
  const storageBucket = targetAdminClient.storage.from(SCRIPT_SAMPLES_BUCKET);
  const restored = [];

  for (const entry of preparedEntries) {
    const { error: uploadErr } = await storageBucket.upload(entry.path, entry.bytes, {
      contentType: entry.content_type,
      upsert: true,
    });
    if (uploadErr) {
      throw new Error(`Failed uploading "${entry.path}" to target Storage: ${uploadErr.message}`);
    }

    const { data: roundTrip, error: rtErr } = await storageBucket.download(entry.path);
    if (rtErr || !roundTrip) {
      throw new Error(`Post-restore download failed for "${entry.path}": ${rtErr?.message || 'empty'}`);
    }
    const remoteBytes = await blobLikeToBuffer(roundTrip);
    const remoteSha = sha256Hex(remoteBytes);
    if (remoteSha !== entry.sha256 || remoteBytes.byteLength !== entry.size_bytes) {
      throw new Error(
        `Post-restore checksum mismatch for "${entry.path}" (expected ${entry.sha256}, got ${remoteSha})`,
      );
    }

    restored.push({ path: entry.path, size_bytes: remoteBytes.byteLength, sha256: remoteSha });
  }

  return {
    ok: true,
    bucket: SCRIPT_SAMPLES_BUCKET,
    verified_count: restored.length,
    restored,
  };
}

async function main() {
  const opts = parseCliArgs(process.argv.slice(2));
  if (opts.help || !opts.mode) {
    console.log(
      [
        'Usage:',
        '  SOURCE_SUPABASE_URL=... SOURCE_SERVICE_ROLE_KEY=... node scripts/sync-script-samples-backup.mjs --export --out-dir <dir>',
        '  RESTORE_TARGET_URL=... RESTORE_TARGET_SERVICE_ROLE_KEY=... node scripts/sync-script-samples-backup.mjs --restore --in-dir <dir> [--allow-target-ref <ref>]',
      ].join('\n'),
    );
    return;
  }

  if (opts.mode === 'export') {
    if (!opts.outDir) throw new Error('--out-dir is required with --export');
    const url = (process.env.SOURCE_SUPABASE_URL || '').trim();
    const key = (process.env.SOURCE_SERVICE_ROLE_KEY || '').trim();
    if (!url || !key) {
      throw new Error('SOURCE_SUPABASE_URL and SOURCE_SERVICE_ROLE_KEY are required for --export');
    }
    const client = createClient(url, key, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const manifest = await exportScriptSamplesBackup(client, opts.outDir);
    console.log(
      `Exported ${manifest.object_count} script-sample object(s) (${manifest.referenced_edition_count} referenced by editions) to ${opts.outDir}`,
    );
    return;
  }

  if (opts.mode === 'restore') {
    if (!opts.inDir) throw new Error('--in-dir is required with --restore');
    const url = (process.env.RESTORE_TARGET_URL || '').trim();
    const key = (process.env.RESTORE_TARGET_SERVICE_ROLE_KEY || '').trim();
    if (!url || !key) {
      throw new Error(
        'RESTORE_TARGET_URL and RESTORE_TARGET_SERVICE_ROLE_KEY are required for --restore',
      );
    }
    const allowedProjectRefs = parseAllowedProjectRefs([
      ...parseAllowedProjectRefs(process.env.RESTORE_ALLOWED_PROJECT_REFS || ''),
      ...opts.allowedProjectRefs,
    ]);
    // Fail closed BEFORE constructing any client or touching Storage
    assertSafeRestoreTargetUrl(url, { allowedProjectRefs });

    const client = createClient(url, key, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const result = await restoreScriptSamplesBackup(client, opts.inDir, {
      targetUrl: url,
      allowedProjectRefs,
    });
    console.log(
      `Restored and SHA-256 verified ${result.verified_count} script-sample object(s) in bucket "${result.bucket}".`,
    );
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((err) => {
    console.error(
      `sync-script-samples-backup failed: ${err instanceof Error ? err.message : String(err)}`,
    );
    process.exit(1);
  });
}
