import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  assertSafeObjectPath,
  exportScriptSamplesBackup,
  restoreScriptSamplesBackup,
  sha256Hex,
} from './sync-script-samples-backup.mjs';

function createMockStorageClient({
  bucketPublic = false,
  objects = new Map(),
  editionRefs = [],
} = {}) {
  return {
    from(table) {
      if (table !== 'farsi_editions') throw new Error(`Unexpected table ${table}`);
      return {
        select() {
          return {
            not() {
              return Promise.resolve({ data: editionRefs, error: null });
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
          list(prefix) {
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
            return Promise.resolve({ data: Array.from(entries.values()), error: null });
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
            objects.set(objectPath, Buffer.from(bytes));
            return Promise.resolve({ data: { path: objectPath }, error: null });
          },
        };
      },
    },
  };
}

describe('sync-script-samples-backup.mjs', () => {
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
      const targetClient = createMockStorageClient({ objects: targetObjects });
      const restoreRes = await restoreScriptSamplesBackup(targetClient, tmpDir);
      expect(restoreRes.ok).toBe(true);
      expect(restoreRes.verified_count).toBe(1);
      expect(targetObjects.get(samplePath)?.equals(pdfBytes)).toBe(true);
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it('rejects corrupted local backup files, public target buckets, missing referenced objects, and unsafe paths', async () => {
    expect(() => assertSafeObjectPath('../etc/passwd')).toThrow(/unsafe Storage object path/i);
    expect(() => assertSafeObjectPath('/leading-slash.pdf')).toThrow(/unsafe Storage object path/i);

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
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });
});
