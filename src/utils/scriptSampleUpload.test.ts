import { describe, it, expect } from 'vitest';
import {
  MAX_SCRIPT_SAMPLE_BYTES,
  SCRIPT_SAMPLE_PATH_REGEX,
  formatFileSizeKb,
  validateScriptSampleFile,
} from './scriptSampleUpload';

describe('scriptSampleUpload', () => {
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
    expect(
      SCRIPT_SAMPLE_PATH_REGEX.test(
        '11111111-1111-4111-8111-111111111111/22222222-2222-4222-8222-222222222222.pdf'
      )
    ).toBe(true);
    expect(SCRIPT_SAMPLE_PATH_REGEX.test('../secret/file.pdf')).toBe(false);
    expect(SCRIPT_SAMPLE_PATH_REGEX.test('user/file.html')).toBe(false);
  });

  it('formats file sizes cleanly in KB and MB', () => {
    expect(formatFileSizeKb(51200)).toContain('کیلوبایت');
    expect(formatFileSizeKb(2 * 1024 * 1024)).toContain('مگابایت');
  });
});
