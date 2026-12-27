import { describe, it, expect, vi, beforeEach } from 'vitest';

const mockInvoke = vi.fn();
const mockStorageUpload = vi.fn();

vi.mock('../lib/supabase', () => ({
  supabase: {
    functions: {
      invoke: (...args: unknown[]) => mockInvoke(...args),
    },
    storage: {
      from: () => ({
        upload: (...args: unknown[]) => mockStorageUpload(...args),
      }),
    },
  },
}));

import {
  MAX_SCRIPT_SAMPLE_BYTES,
  SCRIPT_SAMPLE_PATH_REGEX,
  fetchSignedScriptSampleUrl,
  formatFileSizeKb,
  hasValidScriptSamplePath,
  uploadScriptSamplePdf,
  validateScriptSampleFile,
} from './scriptSampleUpload';

describe('scriptSampleUpload', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('accepts a valid PDF file with %PDF- magic bytes under 5 MB', async () => {
    const pdfBytes = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x37, 0x0a]);
    const file = new File([pdfBytes], 'sample-act1.pdf', { type: 'application/pdf' });

    const res = await validateScriptSampleFile(file);
    expect(res.valid).toBe(true);
    expect(res.error).toBeUndefined();
  });

  it('rejects a spoofed .pdf file that lacks %PDF- magic bytes', async () => {
    const htmlBytes = new TextEncoder().encode('<html><body><script>alert(1)</script></body></html>');
    const file = new File([htmlBytes], 'fake.pdf', { type: 'application/pdf' });

    const res = await validateScriptSampleFile(file);
    expect(res.valid).toBe(false);
    expect(res.error).toContain('PDF');
  });

  it('rejects non-PDF extensions and wrong MIME types', async () => {
    const pdfBytes = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d]);
    const wrongExt = new File([pdfBytes], 'script.docx', { type: 'application/pdf' });
    expect((await validateScriptSampleFile(wrongExt)).valid).toBe(false);

    const wrongMime = new File([pdfBytes], 'script.pdf', { type: 'text/html' });
    expect((await validateScriptSampleFile(wrongMime)).valid).toBe(false);
  });

  it('rejects files larger than 5 MB', async () => {
    const oversized = new Uint8Array(MAX_SCRIPT_SAMPLE_BYTES + 10);
    oversized.set([0x25, 0x50, 0x44, 0x46, 0x2d], 0);
    const file = new File([oversized], 'huge.pdf', { type: 'application/pdf' });

    const res = await validateScriptSampleFile(file);
    expect(res.valid).toBe(false);
    expect(res.error).toContain('۵ مگابایت');
  });

  it('matches only canonical owner-folder UUID PDF storage paths', () => {
    const validPath =
      '11111111-1111-4111-8111-111111111111/22222222-2222-4222-8222-222222222222.pdf';
    expect(SCRIPT_SAMPLE_PATH_REGEX.test(validPath)).toBe(true);
    expect(hasValidScriptSamplePath(validPath)).toBe(true);
    expect(hasValidScriptSamplePath('../secret/file.pdf')).toBe(false);
    expect(hasValidScriptSamplePath('user/file.html')).toBe(false);
    expect(hasValidScriptSamplePath(null)).toBe(false);
  });

  it('fetches a validated short-lived signed URL via get-script-sample-url and rejects unsafe URLs', async () => {
    const editionId = '11111111-1111-4111-8111-111111111111';

    await expect(fetchSignedScriptSampleUrl('not-a-uuid')).rejects.toThrow();

    mockInvoke.mockResolvedValueOnce({
      data: { ok: true, signed_url: 'javascript:alert(1)' },
      error: null,
    });
    await expect(fetchSignedScriptSampleUrl(editionId)).rejects.toThrow();

    mockInvoke.mockResolvedValueOnce({
      data: { ok: false, error: 'Script sample not available' },
      error: null,
    });
    await expect(fetchSignedScriptSampleUrl(editionId)).rejects.toThrow('Script sample not available');

    const signedHttps =
      'https://fznjnpbomymaufuskeyt.supabase.co/storage/v1/object/sign/script-samples/a/b.pdf?token=abc';
    mockInvoke.mockResolvedValueOnce({
      data: { ok: true, signed_url: signedHttps, expires_in: 300 },
      error: null,
    });
    await expect(fetchSignedScriptSampleUrl(editionId)).resolves.toBe(signedHttps);
    expect(mockInvoke).toHaveBeenCalledWith('get-script-sample-url', {
      body: { edition_id: editionId },
    });
  });

  it('formats file sizes cleanly in KB and MB', () => {
    expect(formatFileSizeKb(51200)).toContain('کیلوبایت');
    expect(formatFileSizeKb(2 * 1024 * 1024)).toContain('مگابایت');
  });

  it('uploads via upload-script-sample Edge Function first and never falls back on 4xx validation rejections', async () => {
    const userId = '11111111-1111-4111-8111-111111111111';
    const expectedPath = `${userId}/22222222-2222-4222-8222-222222222222.pdf`;
    const pdfBytes = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x37]);
    const file = new File([pdfBytes], 'sample.pdf', { type: 'application/pdf' });

    mockInvoke.mockResolvedValueOnce({
      data: { ok: true, path: expectedPath, size: pdfBytes.byteLength },
      error: null,
    });
    const uploadedPath = await uploadScriptSamplePdf(file, userId);
    expect(uploadedPath).toBe(expectedPath);
    expect(mockInvoke).toHaveBeenCalledWith(
      'upload-script-sample',
      expect.objectContaining({ body: expect.any(FormData) }),
    );
    expect(mockStorageUpload).not.toHaveBeenCalled();

    // Server-side 415 rejection must surface immediately without falling back to Storage
    mockInvoke.mockResolvedValueOnce({
      data: { ok: false, error: 'محتوای فایل با استاندارد PDF مطابقت ندارد.' },
      error: { name: 'FunctionsHttpError', message: 'Edge Function returned 415', context: { status: 415 } },
    });
    await expect(uploadScriptSamplePdf(file, userId)).rejects.toThrow('PDF');
    expect(mockStorageUpload).not.toHaveBeenCalled();

    // Missing/undeployed 404 Edge Function transparently falls back to owner-scoped Storage upload
    mockInvoke.mockResolvedValueOnce({
      data: null,
      error: { name: 'FunctionsHttpError', message: 'Not Found', context: { status: 404 } },
    });
    mockStorageUpload.mockResolvedValueOnce({ error: null });
    const fallbackPath = await uploadScriptSamplePdf(file, userId);
    expect(SCRIPT_SAMPLE_PATH_REGEX.test(fallbackPath)).toBe(true);
    expect(fallbackPath.startsWith(`${userId}/`)).toBe(true);
    expect(mockStorageUpload).toHaveBeenCalledTimes(1);
  });
});
