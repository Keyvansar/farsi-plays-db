import { supabase } from '../lib/supabase';
import { sanitizeUrl } from './textUtils';

export const SCRIPT_SAMPLES_BUCKET = 'script-samples';
export const MAX_SCRIPT_SAMPLE_BYTES = 5 * 1024 * 1024; // 5 MB
export const SCRIPT_SAMPLE_PATH_REGEX = /^[0-9a-f-]{36}\/[0-9a-f-]{36}\.pdf$/i;

const PDF_MAGIC_HEADER = [0x25, 0x50, 0x44, 0x46, 0x2d]; // "%PDF-"

export interface ScriptSampleValidationResult {
  valid: boolean;
  error?: string;
}

/**
 * Validate a candidate PDF script sample on the client before upload:
 * - Non-empty file <= 5 MB
 * - `.pdf` extension and `application/pdf` MIME type
 * - Magic-byte `%PDF-` signature at offset 0 (blocks spoofed extensions/MIME)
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
    const headerSlice = file.slice(0, 5);
    const buffer =
      typeof headerSlice.arrayBuffer === 'function'
        ? await headerSlice.arrayBuffer()
        : await new Response(headerSlice).arrayBuffer();
    const bytes = new Uint8Array(buffer);
    if (bytes.length < PDF_MAGIC_HEADER.length) {
      return { valid: false, error: 'فایل انتخاب‌شده ساختار PDF معتبر ندارد.' };
    }
    for (let i = 0; i < PDF_MAGIC_HEADER.length; i += 1) {
      if (bytes[i] !== PDF_MAGIC_HEADER[i]) {
        return { valid: false, error: 'محتوای فایل با استاندارد PDF مطابقت ندارد.' };
      }
    }
  } catch {
    return { valid: false, error: 'خواندن و بررسی فایل PDF ممکن نشد.' };
  }

  return { valid: true };
}

function generateUuidV4(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID().toLowerCase();
  }
  if (typeof crypto === 'undefined' || typeof crypto.getRandomValues !== 'function') {
    throw new Error('مرورگر از تولید شناسهٔ امن پشتیبانی نمی‌کند.');
  }
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

function isEdgeFunctionUnavailableError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const err = error as { name?: string; message?: string; context?: { status?: number } };
  const status = err.context?.status;
  if (status === 404) return true;
  if (typeof status === 'number' && status >= 400 && status < 500) return false;
  const name = (err.name || '').toLowerCase();
  const msg = (err.message || '').toLowerCase();
  return (
    name === 'functionsfetcherror' ||
    msg.includes('failed to send a request to the edge function') ||
    msg.includes('function not found') ||
    msg.includes('not found')
  );
}

/**
 * Upload a validated PDF script sample to owner-scoped Supabase Storage path:
 * `{userId}/{uuid}.pdf`.
 *
 * Prefers the authenticated `upload-script-sample` Edge Function so `%PDF-`
 * magic bytes and size limits are enforced server-side before hitting Storage.
 * Falls back to direct owner-scoped Storage upload ONLY if the Edge Function
 * has not been deployed to the target environment yet.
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

  if (typeof supabase.functions?.invoke === 'function') {
    const formData = new FormData();
    formData.append('file', file, file.name || 'sample.pdf');

    const { data, error: fnError } = await supabase.functions.invoke('upload-script-sample', {
      body: formData,
    });

    if (!fnError) {
      const payload = data as { ok?: boolean; path?: string; error?: string } | null;
      if (payload?.ok && payload.path && SCRIPT_SAMPLE_PATH_REGEX.test(payload.path)) {
        return payload.path;
      }
      throw new Error(payload?.error || 'بارگذاری فایل نمونهٔ متن با خطا مواجه شد.');
    }

    if (!isEdgeFunctionUnavailableError(fnError)) {
      const serverMsg =
        typeof (data as { error?: unknown } | null)?.error === 'string'
          ? (data as { error: string }).error
          : fnError.message;
      throw new Error(serverMsg || 'بارگذاری فایل نمونهٔ متن با خطا مواجه شد.');
    }
  }

  const objectPath = `${userId.toLowerCase()}/${generateUuidV4()}.pdf`;
  const { error } = await supabase.storage
    .from(SCRIPT_SAMPLES_BUCKET)
    .upload(objectPath, file, {
      contentType: 'application/pdf',
      cacheControl: '3600',
      upsert: false,
    });

  if (error) {
    throw new Error(error.message || 'بارگذاری فایل نمونهٔ متن با خطا مواجه شد.');
  }

  return objectPath;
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
