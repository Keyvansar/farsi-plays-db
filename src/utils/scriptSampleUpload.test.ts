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

const VALID_PDF_BYTES = new TextEncoder().encode('%PDF-1.7\n1 0 obj\n<<>>\nendobj\n%%EOF\n');

describe('scriptSampleUpload', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('accepts a valid PDF file with %PDF-1.x header and %%EOF trailer under 5 MB', async () => {
    const file = new File([VALID_PDF_BYTES], 'sample-act1.pdf', { type: 'application/pdf' });

    const res = await validateScriptSampleFile(file);
    expect(res.valid).toBe(true);
    expect(res.error).toBeUndefined();
  });

  it('rejects a spoofed or truncated .pdf file lacking valid header or %%EOF trailer', async () => {
    const htmlBytes = new TextEncoder().encode('<html><body><script>alert(1)</script></body></html>');
    const fakeFile = new File([htmlBytes], 'fake.pdf', { type: 'application/pdf' });
    const fakeRes = await validateScriptSampleFile(fakeFile);
    expect(fakeRes.valid).toBe(false);
    expect(fakeRes.error).toContain('PDF');

    const truncatedBytes = new TextEncoder().encode('%PDF-1.7\n<html>not a real pdf');
    const truncatedFile = new File([truncatedBytes], 'truncated.pdf', { type: 'application/pdf' });
    const truncatedRes = await validateScriptSampleFile(truncatedFile);
    expect(truncatedRes.valid).toBe(false);
  });

  it('rejects non-PDF extensions and wrong MIME types', async () => {
    const wrongExt = new File([VALID_PDF_BYTES], 'script.docx', { type: 'application/pdf' });
    expect((await validateScriptSampleFile(wrongExt)).valid).toBe(false);

    const wrongMime = new File([VALID_PDF_BYTES], 'script.pdf', { type: 'text/html' });
    expect((await validateScriptSampleFile(wrongMime)).valid).toBe(false);
  });

  it('rejects files larger than 5 MB', async () => {
    const oversized = new Uint8Array(MAX_SCRIPT_SAMPLE_BYTES + 10);
    oversized.set(VALID_PDF_BYTES, 0);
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

  it('uploads strictly through upload-script-sample Edge Function and NEVER falls back to direct Storage upload', async () => {
    const userId = '11111111-1111-4111-8111-111111111111';
    const expectedPath = `${userId}/22222222-2222-4222-8222-222222222222.pdf`;
    const file = new File([VALID_PDF_BYTES], 'sample.pdf', { type: 'application/pdf' });

    mockInvoke.mockResolvedValueOnce({
      data: { ok: true, path: expectedPath, size: VALID_PDF_BYTES.byteLength },
      error: null,
    });
    const uploadedPath = await uploadScriptSamplePdf(file, userId);
    expect(uploadedPath).toBe(expectedPath);
    expect(mockInvoke).toHaveBeenCalledWith(
      'upload-script-sample',
      expect.objectContaining({ body: expect.any(FormData) }),
    );
    expect(mockStorageUpload).not.toHaveBeenCalled();

    // Server-side 415 rejection must surface immediately without touching Storage
    mockInvoke.mockResolvedValueOnce({
      data: { ok: false, error: 'محتوای فایل با استاندارد PDF مطابقت ندارد.' },
      error: { name: 'FunctionsHttpError', message: 'Edge Function returned 415', context: { status: 415 } },
    });
    await expect(uploadScriptSamplePdf(file, userId)).rejects.toThrow('PDF');
    expect(mockStorageUpload).not.toHaveBeenCalled();

    // Even on 404 (Edge Function unavailable), client must NOT bypass to direct Storage upload
    mockInvoke.mockResolvedValueOnce({
      data: null,
      error: { name: 'FunctionsHttpError', message: 'Not Found', context: { status: 404 } },
    });
    await expect(uploadScriptSamplePdf(file, userId)).rejects.toThrow('Not Found');
    expect(mockStorageUpload).not.toHaveBeenCalled();
  });
});
