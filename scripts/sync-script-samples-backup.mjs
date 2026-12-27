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

export const SCRIPT_SAMPLES_BUCKET = 'script-samples';
const SAFE_OBJECT_PATH_RE = /^[A-Za-z0-9][A-Za-z0-9._/-]*$/;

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
    } else if (arg === '--help' || arg === '-h') {
      return { help: true, mode, outDir, inDir };
    } else {
      throw new Error(`Unknown flag: ${arg}`);
    }
  }
  return { help: false, mode, outDir, inDir };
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

/**
 * Export all `script-samples` binaries + active DB references into `outDir`
 * with SHA-256 checksums and restrictive permissions (`0700`/`0600`).
 */
export async function exportScriptSamplesBackup(sourceAdminClient, outDir) {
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

  const { data: refRows, error: refErr } = await sourceAdminClient
    .from('farsi_editions')
    .select('id, script_sample_path, script_sample_size_bytes')
    .not('script_sample_path', 'is', null);
  if (refErr) {
    throw new Error(`Failed querying farsi_editions.script_sample_path: ${refErr.message}`);
  }
  const referencedPaths = new Set(
    (refRows || [])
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
 * verifying SHA-256 both before upload and after downloading back from target.
 */
export async function restoreScriptSamplesBackup(targetAdminClient, inDir) {
  const resolvedIn = path.resolve(inDir);
  const manifestPath = path.join(resolvedIn, 'storage-manifest.json');
  if (!fs.existsSync(manifestPath)) {
    throw new Error(`Manifest not found: ${manifestPath}`);
  }

  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  if (!manifest || manifest.bucket !== SCRIPT_SAMPLES_BUCKET || !Array.isArray(manifest.objects)) {
    throw new Error('Invalid storage-manifest.json format');
  }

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

  const storageBucket = targetAdminClient.storage.from(SCRIPT_SAMPLES_BUCKET);
  const restored = [];

  for (const entry of manifest.objects) {
    const safePath = assertSafeObjectPath(entry.path);
    const localFile = path.join(resolvedIn, 'objects', ...safePath.split('/'));
    if (!fs.existsSync(localFile)) {
      throw new Error(`Backup binary missing on disk: ${localFile}`);
    }

    const localBytes = fs.readFileSync(localFile);
    const localSha = sha256Hex(localBytes);
    if (localSha !== entry.sha256 || localBytes.byteLength !== entry.size_bytes) {
      throw new Error(
        `Local backup checksum mismatch for "${safePath}" (expected ${entry.sha256}, got ${localSha})`,
      );
    }

    const { error: uploadErr } = await storageBucket.upload(safePath, localBytes, {
      contentType: entry.content_type || 'application/pdf',
      upsert: true,
    });
    if (uploadErr) {
      throw new Error(`Failed uploading "${safePath}" to target Storage: ${uploadErr.message}`);
    }

    // Round-trip checksum verification from target Storage API
    const { data: roundTrip, error: rtErr } = await storageBucket.download(safePath);
    if (rtErr || !roundTrip) {
      throw new Error(`Post-restore download failed for "${safePath}": ${rtErr?.message || 'empty'}`);
    }
    const remoteBytes = await blobLikeToBuffer(roundTrip);
    const remoteSha = sha256Hex(remoteBytes);
    if (remoteSha !== entry.sha256 || remoteBytes.byteLength !== entry.size_bytes) {
      throw new Error(
        `Post-restore checksum mismatch for "${safePath}" (expected ${entry.sha256}, got ${remoteSha})`,
      );
    }

    restored.push({ path: safePath, size_bytes: remoteBytes.byteLength, sha256: remoteSha });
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
        '  RESTORE_TARGET_URL=... RESTORE_TARGET_SERVICE_ROLE_KEY=... node scripts/sync-script-samples-backup.mjs --restore --in-dir <dir>',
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
    const client = createClient(url, key, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const result = await restoreScriptSamplesBackup(client, opts.inDir);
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
