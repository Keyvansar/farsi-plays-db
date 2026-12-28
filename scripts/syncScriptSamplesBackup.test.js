import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  KNOWN_PRODUCTION_PROJECT_REF,
  assertSafeObjectPath,
  assertSafeRestoreTargetUrl,
  exportScriptSamplesBackup,
  fetchAllScriptSampleReferences,
  parseCliArgs,
  restoreScriptSamplesBackup,
  sha256Hex,
  validateRestoreManifest,
} from './sync-script-samples-backup.mjs';

/**
 * Mock Supabase Storage + PostgREST client that enforces PostgREST's default
 * 1,000-row response cap unless `.order(...).range(from, to)` is used properly.
 */
function createMockStorageClient({
  supabaseUrl = 'http://127.0.0.1:54321',
  bucketPublic = false,
  objects = new Map(),
  editionRefs = [],
  postgrestMaxRows = 1000,
} = {}) {
  const uploadLog = [];
  const rangeCalls = [];
  const orderCalls = [];

  return {
    supabaseUrl,
    getUploadLog: () => [...uploadLog],
    getRangeCalls: () => [...rangeCalls],
    getOrderCalls: () => [...orderCalls],
    from(table) {
      if (table !== 'farsi_editions') throw new Error(`Unexpected table ${table}`);
      return {
        select() {
          return {
            not() {
              const sorted = [...editionRefs].sort((a, b) => String(a.id).localeCompare(String(b.id)));
              return {
                order(col, opts) {
                  orderCalls.push({ col, opts });
                  return {
                    range(from, to) {
                      rangeCalls.push({ from, to });
                      const cappedTo = Math.min(to, from + postgrestMaxRows - 1);
                      return Promise.resolve({
                        data: sorted.slice(from, cappedTo + 1),
                        error: null,
                      });
                    },
                  };
                },
              };
            },
          };
        },
      };
    },
    storage: {
      getBucket() {
        return Promise.resolve({
          data: { id: 'script-samples', public: bucketPublic },
          error: null,
        });
      },
      from() {
        return {
          list(prefix, opts = {}) {
            const entries = new Map();
            const normPrefix = prefix ? `${prefix}/` : '';
            for (const key of objects.keys()) {
              if (!key.startsWith(normPrefix)) continue;
              const rest = key.slice(normPrefix.length);
              const slashIdx = rest.indexOf('/');
              if (slashIdx >= 0) {
                const folder = rest.slice(0, slashIdx);
                entries.set(folder, { name: folder, id: null });
              } else {
                entries.set(rest, { name: rest, id: `id-${key}` });
              }
            }
            const sorted = Array.from(entries.values()).sort((a, b) => a.name.localeCompare(b.name));
            const offset = opts.offset ?? 0;
            const limit = opts.limit ?? 100;
            return Promise.resolve({ data: sorted.slice(offset, offset + limit), error: null });
          },
          download(objectPath) {
            const buf = objects.get(objectPath);
            if (!buf) {
              return Promise.resolve({ data: null, error: { message: 'Object not found' } });
            }
            return Promise.resolve({
              data: {
                arrayBuffer: async () =>
                  buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength),
              },
              error: null,
            });
          },
          upload(objectPath, bytes) {
            uploadLog.push(objectPath);
            objects.set(objectPath, Buffer.from(bytes));
            return Promise.resolve({ data: { path: objectPath }, error: null });
          },
        };
      },
    },
  };
}

describe('sync-script-samples-backup.mjs', () => {
  it('enforces fail-closed destination safety checks and always rejects production', async () => {
    const prodUrl = `https://${KNOWN_PRODUCTION_PROJECT_REF}.supabase.co`;

    // Production is unconditionally rejected — even if passed in allowlist
    expect(() => assertSafeRestoreTargetUrl(prodUrl)).toThrow(/live production project/i);
    expect(() =>
      assertSafeRestoreTargetUrl(prodUrl, {
        allowedProjectRefs: [KNOWN_PRODUCTION_PROJECT_REF],
      }),
    ).toThrow(/live production project/i);

    // Unapproved remote Supabase or non-localhost destinations fail closed by default
    expect(() => assertSafeRestoreTargetUrl('https://scratchproj1234.supabase.co')).toThrow(
      /unapproved remote Supabase project/i,
    );
    expect(() => assertSafeRestoreTargetUrl('https://example.com')).toThrow(
      /unapproved remote restore destination/i,
    );
    expect(() => assertSafeRestoreTargetUrl('')).toThrow(/required/i);
    expect(() => assertSafeRestoreTargetUrl('not-a-url')).toThrow(/Invalid restore destination/i);

    // Localhost loopback targets are allowed without extra flags
    expect(assertSafeRestoreTargetUrl('http://127.0.0.1:54321').kind).toBe('localhost');
    expect(assertSafeRestoreTargetUrl('http://localhost:54321').kind).toBe('localhost');
    expect(assertSafeRestoreTargetUrl('http://[::1]:54321').kind).toBe('localhost');

    // Explicitly approved non-production staging ref is allowed
    expect(
      assertSafeRestoreTargetUrl('https://scratchproj1234.supabase.co', {
        allowedProjectRefs: ['scratchproj1234'],
      }),
    ).toEqual({
      origin: 'https://scratchproj1234.supabase.co',
      kind: 'approved_staging',
      projectRef: 'scratchproj1234',
    });

    // End-to-end restoreScriptSamplesBackup rejects production target before any upload
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'fpdb-storage-prod-guard-'));
    try {
      const pdfBytes = Buffer.from('%PDF-1.7\n1 0 obj\n<<>>\nendobj\n%%EOF\n', 'utf8');
      const samplePath = 'user-1/sample.pdf';
      const sourceClient = createMockStorageClient({
        objects: new Map([[samplePath, pdfBytes]]),
        editionRefs: [{ id: 'ed-1', script_sample_path: samplePath, script_sample_size_bytes: pdfBytes.byteLength }],
      });
      await exportScriptSamplesBackup(sourceClient, tmpDir);

      const prodTarget = createMockStorageClient({ supabaseUrl: prodUrl });
      await expect(restoreScriptSamplesBackup(prodTarget, tmpDir)).rejects.toThrow(
        /live production project/i,
      );
      expect(prodTarget.getUploadLog()).toEqual([]);

      const unapprovedRemote = createMockStorageClient({
        supabaseUrl: 'https://unknownproj9999.supabase.co',
      });
      await expect(restoreScriptSamplesBackup(unapprovedRemote, tmpDir)).rejects.toThrow(
        /unapproved remote Supabase project/i,
      );
      expect(unapprovedRemote.getUploadLog()).toEqual([]);

      // Approved staging project succeeds
      const approvedStaging = createMockStorageClient({
        supabaseUrl: 'https://scratchproj1234.supabase.co',
      });
      const res = await restoreScriptSamplesBackup(approvedStaging, tmpDir, {
        allowedProjectRefs: ['scratchproj1234'],
      });
      expect(res.ok).toBe(true);
      expect(res.verified_count).toBe(1);
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it('paginates farsi_editions beyond 1,000 references with stable ordering and detects missing objects on later pages', async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'fpdb-storage-paginated-'));
    try {
      const totalRefs = 1050;
      const pdfBytes = Buffer.from('%PDF-1.7\npaginated\n%%EOF\n', 'utf8');
      const objects = new Map();
      const editionRefs = [];

      for (let i = 1; i <= totalRefs; i += 1) {
        const padded = String(i).padStart(4, '0');
        const samplePath = `batch/ed-${padded}.pdf`;
        editionRefs.push({
          id: `ed-${padded}`,
          script_sample_path: samplePath,
          script_sample_size_bytes: pdfBytes.byteLength,
        });
        objects.set(samplePath, pdfBytes);
      }

      // 1. All 1,050 references present across 2 pages -> full export succeeds
      const fullSource = createMockStorageClient({ objects, editionRefs, postgrestMaxRows: 1000 });
      const refs = await fetchAllScriptSampleReferences(fullSource, 1000);
      expect(refs).toHaveLength(totalRefs);
      expect(fullSource.getOrderCalls()).toEqual([
        { col: 'id', opts: { ascending: true } },
        { col: 'id', opts: { ascending: true } },
      ]);
      expect(fullSource.getRangeCalls()).toEqual([
        { from: 0, to: 999 },
        { from: 1000, to: 1999 },
      ]);

      const manifest = await exportScriptSamplesBackup(fullSource, tmpDir);
      expect(manifest.object_count).toBe(totalRefs);
      expect(manifest.referenced_edition_count).toBe(totalRefs);
      expect(manifest.missing_referenced).toEqual([]);

      // 2. Delete object #1025 (on page 2 beyond row 1,000) -> export MUST detect it and fail loudly
      const objectsWithLateMissing = new Map(objects);
      const missingLatePath = 'batch/ed-1025.pdf';
      objectsWithLateMissing.delete(missingLatePath);

      const missingLateSource = createMockStorageClient({
        objects: objectsWithLateMissing,
        editionRefs,
        postgrestMaxRows: 1000,
      });
      const tmpDirMissing = path.join(tmpDir, 'missing-late');
      await expect(exportScriptSamplesBackup(missingLateSource, tmpDirMissing)).rejects.toThrow(
        new RegExp(`missing referenced script sample.*${missingLatePath}`),
      );
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it('exports binaries with SHA-256 manifest, restores via Storage API, and verifies round-trip checksums', async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'fpdb-storage-sync-'));
    try {
      const pdfBytes = Buffer.from('%PDF-1.7\n1 0 obj\n<<>>\nendobj\n%%EOF\n', 'utf8');
      const samplePath = 'user-1/11111111-1111-4111-8111-111111111111.pdf';
      const sourceClient = createMockStorageClient({
        objects: new Map([[samplePath, pdfBytes]]),
        editionRefs: [
          {
            id: 'ed-1',
            script_sample_path: samplePath,
            script_sample_size_bytes: pdfBytes.byteLength,
          },
        ],
      });

      const manifest = await exportScriptSamplesBackup(sourceClient, tmpDir);
      expect(manifest.object_count).toBe(1);
      expect(manifest.objects[0]).toMatchObject({
        path: samplePath,
        size_bytes: pdfBytes.byteLength,
        sha256: sha256Hex(pdfBytes),
        referenced_by_edition: true,
      });

      const targetObjects = new Map();
      const targetClient = createMockStorageClient({
        objects: targetObjects,
        editionRefs: [
          {
            id: 'ed-1',
            script_sample_path: samplePath,
            script_sample_size_bytes: pdfBytes.byteLength,
          },
        ],
      });
      const restoreRes = await restoreScriptSamplesBackup(targetClient, tmpDir);
      expect(restoreRes.ok).toBe(true);
      expect(restoreRes.verified_count).toBe(1);
      expect(targetObjects.get(samplePath)?.equals(pdfBytes)).toBe(true);
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it('validates manifest completeness before any upload (object_count, duplicates, missing_referenced, untracked files, target DB refs)', async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'fpdb-storage-manifest-'));
    try {
      const pdfA = Buffer.from('%PDF-1.7\nfile-a\n%%EOF\n', 'utf8');
      const pdfB = Buffer.from('%PDF-1.7\nfile-b\n%%EOF\n', 'utf8');
      const pathA = 'user-1/a.pdf';
      const pathB = 'user-1/b.pdf';

      const sourceClient = createMockStorageClient({
        objects: new Map([
          [pathA, pdfA],
          [pathB, pdfB],
        ]),
        editionRefs: [
          { id: 'ed-1', script_sample_path: pathA, script_sample_size_bytes: pdfA.byteLength },
          { id: 'ed-2', script_sample_path: pathB, script_sample_size_bytes: pdfB.byteLength },
        ],
      });
      const validManifest = await exportScriptSamplesBackup(sourceClient, tmpDir);
      const manifestPath = path.join(tmpDir, 'storage-manifest.json');

      const writeManifest = (m) => fs.writeFileSync(manifestPath, JSON.stringify(m, null, 2));

      // 1. Truncated objects array with original object_count
      writeManifest({ ...validManifest, objects: [validManifest.objects[0]] });
      const target1 = createMockStorageClient();
      await expect(restoreScriptSamplesBackup(target1, tmpDir)).rejects.toThrow(/object_count/i);
      expect(target1.getUploadLog()).toEqual([]);

      // 2. Duplicate object paths
      writeManifest({
        ...validManifest,
        objects: [validManifest.objects[0], validManifest.objects[0]],
      });
      const target2 = createMockStorageClient();
      await expect(restoreScriptSamplesBackup(target2, tmpDir)).rejects.toThrow(/duplicate object path/i);
      expect(target2.getUploadLog()).toEqual([]);

      // 3. Non-empty missing_referenced
      writeManifest({
        ...validManifest,
        missing_referenced: [{ path: 'user-1/missing.pdf', error: 'Object not found' }],
      });
      const target3 = createMockStorageClient();
      await expect(restoreScriptSamplesBackup(target3, tmpDir)).rejects.toThrow(
        /missing referenced object/i,
      );
      expect(target3.getUploadLog()).toEqual([]);

      // 4. Truncated manifest where object_count & referenced_edition_count were also edited,
      //    leaving untracked file b.pdf on disk under objects/
      writeManifest({
        ...validManifest,
        object_count: 1,
        referenced_edition_count: 1,
        objects: [validManifest.objects[0]],
      });
      const target4 = createMockStorageClient();
      await expect(restoreScriptSamplesBackup(target4, tmpDir)).rejects.toThrow(
        /local backup file\(s\) under objects\/ are missing from storage-manifest\.json/i,
      );
      expect(target4.getUploadLog()).toEqual([]);

      // 5. Restore valid manifest, but target DB references an additional path absent from manifest
      writeManifest(validManifest);
      const target5 = createMockStorageClient({
        editionRefs: [
          { id: 'ed-1', script_sample_path: pathA, script_sample_size_bytes: pdfA.byteLength },
          { id: 'ed-2', script_sample_path: pathB, script_sample_size_bytes: pdfB.byteLength },
          { id: 'ed-3', script_sample_path: 'user-1/c.pdf', script_sample_size_bytes: 42 },
        ],
      });
      await expect(restoreScriptSamplesBackup(target5, tmpDir)).rejects.toThrow(
        /referenced by target farsi_editions are missing from storage-manifest\.json/i,
      );
      expect(target5.getUploadLog()).toEqual([]);

      // 6. Direct validateRestoreManifest check on referenced_edition_count mismatch
      expect(() =>
        validateRestoreManifest({ ...validManifest, referenced_edition_count: 1 }, tmpDir),
      ).toThrow(/referenced_edition_count/i);
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it('rejects corrupted local backup files, public target buckets, missing referenced objects, and unsafe paths', async () => {
    expect(() => assertSafeObjectPath('../etc/passwd')).toThrow(/unsafe Storage object path/i);
    expect(() => assertSafeObjectPath('/leading-slash.pdf')).toThrow(/unsafe Storage object path/i);
    expect(
      parseCliArgs(['--restore', '--in-dir', 'backups/x', '--allow-target-ref', 'stagingref123']),
    ).toEqual({
      help: false,
      mode: 'restore',
      outDir: '',
      inDir: 'backups/x',
      allowedProjectRefs: ['stagingref123'],
    });

    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'fpdb-storage-err-'));
    try {
      // Missing referenced PDF fails export
      const missingClient = createMockStorageClient({
        objects: new Map(),
        editionRefs: [{ id: 'ed-1', script_sample_path: 'user-1/missing.pdf', script_sample_size_bytes: 10 }],
      });
      await expect(exportScriptSamplesBackup(missingClient, tmpDir)).rejects.toThrow(
        /missing referenced script sample/i,
      );

      // Export valid file, then tamper with local copy before restore
      const pdfBytes = Buffer.from('%PDF-1.7\nvalid\n%%EOF\n', 'utf8');
      const okPath = 'user-1/ok.pdf';
      const okClient = createMockStorageClient({
        objects: new Map([[okPath, pdfBytes]]),
        editionRefs: [{ id: 'ed-1', script_sample_path: okPath, script_sample_size_bytes: pdfBytes.byteLength }],
      });
      await exportScriptSamplesBackup(okClient, tmpDir);

      // Public target bucket is rejected
      const publicTarget = createMockStorageClient({ bucketPublic: true });
      await expect(restoreScriptSamplesBackup(publicTarget, tmpDir)).rejects.toThrow(
        /public bucket/i,
      );

      // Corrupted local binary fails checksum verification before upload
      fs.writeFileSync(path.join(tmpDir, 'objects', 'user-1', 'ok.pdf'), Buffer.from('corrupted'));
      const privateTarget = createMockStorageClient({ bucketPublic: false });
      await expect(restoreScriptSamplesBackup(privateTarget, tmpDir)).rejects.toThrow(
        /checksum mismatch/i,
      );
      expect(privateTarget.getUploadLog()).toEqual([]);
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });
});
