import { supabase } from '../lib/supabase';
import { sanitizeUrl } from './textUtils';

export const SCRIPT_SAMPLES_BUCKET = 'script-samples';
export const MAX_SCRIPT_SAMPLE_BYTES = 5 * 1024 * 1024; // 5 MB
export const SCRIPT_SAMPLE_PATH_REGEX = /^[0-9a-f-]{36}\/[0-9a-f-]{36}\.pdf$/i;

const PDF_MAGIC_HEADER = [0x25, 0x50, 0x44, 0x46, 0x2d]; // "%PDF-"
const PDF_EOF_MARKER = [0x25, 0x25, 0x45, 0x4f, 0x46]; // "%%EOF"
const PDF_EOF_TAIL_BYTES = 2048;

export interface ScriptSampleValidationResult {
  valid: boolean;
  error?: string;
}

async function readBlobBytes(blob: Blob): Promise<Uint8Array> {
  const buffer =
    typeof blob.arrayBuffer === 'function'
      ? await blob.arrayBuffer()
      : await new Response(blob).arrayBuffer();
  return new Uint8Array(buffer);
}

function containsMarker(haystack: Uint8Array, needle: readonly number[]): boolean {
  const maxStart = haystack.byteLength - needle.length;
  outer: for (let i = 0; i <= maxStart; i += 1) {
    for (let j = 0; j < needle.length; j += 1) {
      if (haystack[i + j] !== needle[j]) continue outer;
    }
    return true;
  }
  return false;
}

/**
 * Validate a candidate PDF script sample on the client before upload:
 * - Non-empty file <= 5 MB
 * - `.pdf` extension and `application/pdf` MIME type
 * - `%PDF-1.x` / `%PDF-2.x` header at offset 0 and `%%EOF` trailer near end
 *   (mirrored server-side by the `upload-script-sample` Edge Function)
 */
export async function validateScriptSampleFile(file: File): Promise<ScriptSampleValidationResult> {
  if (!file) {
    return { valid: false, error: 'فایلی انتخاب نشده است.' };
  }

  const lowerName = (file.name || '').trim().toLowerCase();
  if (!lowerName.endsWith('.pdf')) {
    return { valid: false, error: 'فقط فایل با پسوند PDF مجاز است.' };
  }

  if (file.type && file.type.toLowerCase() !== 'application/pdf') {
    return { valid: false, error: 'فرمت فایل باید PDF معتبر (application/pdf) باشد.' };
  }

  if (file.size <= 0) {
    return { valid: false, error: 'فایل انتخاب‌شده خالی است.' };
  }

  if (file.size > MAX_SCRIPT_SAMPLE_BYTES) {
    return { valid: false, error: 'حجم فایل نمونهٔ متن نباید بیشتر از ۵ مگابایت باشد.' };
  }

  try {
    const headerBytes = await readBlobBytes(file.slice(0, 8));
    if (headerBytes.length < 8) {
      return { valid: false, error: 'فایل انتخاب‌شده ساختار PDF معتبر ندارد.' };
    }
    for (let i = 0; i < PDF_MAGIC_HEADER.length; i += 1) {
      if (headerBytes[i] !== PDF_MAGIC_HEADER[i]) {
        return { valid: false, error: 'محتوای فایل با استاندارد PDF مطابقت ندارد.' };
      }
    }
    const major = headerBytes[5];
    const dot = headerBytes[6];
    const minor = headerBytes[7];
    if ((major !== 0x31 && major !== 0x32) || dot !== 0x2e || minor < 0x30 || minor > 0x39) {
      return { valid: false, error: 'محتوای فایل با استاندارد PDF مطابقت ندارد.' };
    }

    const tailStart = Math.max(0, file.size - PDF_EOF_TAIL_BYTES);
    const tailBytes = await readBlobBytes(file.slice(tailStart, file.size));
    if (!containsMarker(tailBytes, PDF_EOF_MARKER)) {
      return { valid: false, error: 'فایل انتخاب‌شده ساختار PDF معتبر ندارد.' };
    }
  } catch {
    return { valid: false, error: 'خواندن و بررسی فایل PDF ممکن نشد.' };
  }

  return { valid: true };
}

/**
 * Upload a validated PDF script sample exclusively through the authenticated
 * `upload-script-sample` Edge Function, which enforces confirmed email / staff
 * role, suspension status, 5 MB streaming cap, and server-side PDF verification
 * before writing `{userId}/{uuid}.pdf` to private Storage.
 *
 * Direct client Storage uploads are intentionally disabled so server-side PDF
 * validation cannot be bypassed.
 */
export async function uploadScriptSamplePdf(file: File, userId: string): Promise<string> {
  if (!supabase) {
    throw new Error('اتصال به سرور برقرار نیست.');
  }
  if (!userId || !/^[0-9a-f-]{36}$/i.test(userId)) {
    throw new Error('برای بارگذاری فایل نمونهٔ متن باید وارد حساب کاربری تأییدشده شوید.');
  }

  const validation = await validateScriptSampleFile(file);
  if (!validation.valid) {
    throw new Error(validation.error || 'فایل PDF نامعتبر است.');
  }

  if (typeof supabase.functions?.invoke !== 'function') {
    throw new Error('سرویس بارگذاری فایل نمونهٔ متن در دسترس نیست.');
  }

  const formData = new FormData();
  formData.append('file', file, file.name || 'sample.pdf');

  const { data, error: fnError } = await supabase.functions.invoke('upload-script-sample', {
    body: formData,
  });

  if (fnError) {
    const serverMsg =
      typeof (data as { error?: unknown } | null)?.error === 'string'
        ? (data as { error: string }).error
        : fnError.message;
    throw new Error(serverMsg || 'بارگذاری فایل نمونهٔ متن با خطا مواجه شد.');
  }

  const payload = data as { ok?: boolean; path?: string; error?: string } | null;
  if (payload?.ok && payload.path && SCRIPT_SAMPLE_PATH_REGEX.test(payload.path)) {
    return payload.path;
  }

  throw new Error(payload?.error || 'بارگذاری فایل نمونهٔ متن با خطا مواجه شد.');
}

/**
 * Best-effort cleanup of an uploaded PDF sample from Supabase Storage.
 */
export async function deleteScriptSamplePdf(objectPath: string | null | undefined): Promise<void> {
  if (!supabase || !objectPath || !SCRIPT_SAMPLE_PATH_REGEX.test(objectPath)) {
    return;
  }
  try {
    await supabase.storage.from(SCRIPT_SAMPLES_BUCKET).remove([objectPath]);
  } catch {
    // Best-effort cleanup only
  }
}

/**
 * Check whether a stored script sample path matches the canonical owner-scoped PDF format.
 */
export function hasValidScriptSamplePath(objectPath: string | null | undefined): boolean {
  return Boolean(objectPath && SCRIPT_SAMPLE_PATH_REGEX.test(objectPath));
}

/**
 * Request a short-lived signed HTTPS URL (5 min TTL) for a private PDF script
 * sample via the `get-script-sample-url` Edge Function, which enforces
 * `is_edition_publicly_visible()` (or owner/moderator access) server-side.
 */
export async function fetchSignedScriptSampleUrl(editionId: string): Promise<string> {
  if (!supabase) {
    throw new Error('اتصال به سرور برقرار نیست.');
  }
  const cleanId = (editionId || '').trim();
  if (!/^[0-9a-f-]{36}$/i.test(cleanId)) {
    throw new Error('شناسهٔ اثر معتبر نیست.');
  }

  const { data, error } = await supabase.functions.invoke('get-script-sample-url', {
    body: { edition_id: cleanId },
  });

  if (error) {
    throw new Error(error.message || 'دریافت لینک امن فایل PDF ممکن نشد.');
  }

  const payload = data as { ok?: boolean; signed_url?: string; error?: string } | null;
  const safe = sanitizeUrl(payload?.signed_url);
  if (!payload?.ok || !safe || safe === 'about:blank') {
    throw new Error(payload?.error || 'لینک امن فایل PDF در دسترس نیست.');
  }

  return safe;
}

export function formatFileSizeKb(bytes: number): string {
  if (bytes >= 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(1)} مگابایت`;
  }
  return `${Math.max(1, Math.round(bytes / 1024))} کیلوبایت`;
}
