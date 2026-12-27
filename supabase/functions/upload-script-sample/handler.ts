// Pure, runtime-agnostic request handler for upload-script-sample Edge Function.
// Enforces server-side authentication, suspension checks, streaming 5 MB size
// limits, `.pdf` naming, and actual `%PDF-` magic-byte inspection before
// storing into the caller's private `{userId}/{uuid}.pdf` bucket path.
// Tested natively under Deno in CI and under Vitest locally.

import {
  defaultGetEnv,
  getCorsHeaders,
  jsonResponse,
  readBodyBytesWithLimit,
  UUID_RE,
  type EnvGetter,
} from '../_shared/http.ts';

export const MAX_SCRIPT_SAMPLE_BYTES = 5 * 1024 * 1024; // 5 MB
export const MAX_MULTIPART_OVERHEAD_BYTES = 65_536; // 64 KB multipart boundary/header headroom
const PDF_MAGIC_HEADER = [0x25, 0x50, 0x44, 0x46, 0x2d] as const; // "%PDF-"

export interface UploadScriptSampleCallerClient {
  auth: {
    getUser: () => Promise<{
      data: { user: { id: string } | null };
      error?: { message?: string } | null;
    }>;
  };
}

export interface UploadScriptSampleAdminClient {
  isUserSuspended: (
    userId: string,
  ) => Promise<{ suspended: boolean; error: { message?: string } | null }>;
  uploadPdf: (
    objectPath: string,
    bytes: Uint8Array,
  ) => Promise<{ error: { message?: string } | null }>;
}

export interface UploadScriptSampleDeps {
  getEnv?: EnvGetter;
  createCallerClient: (
    supabaseUrl: string,
    supabaseAnonKey: string,
    authHeader: string,
  ) => UploadScriptSampleCallerClient;
  createAdminClient: (
    supabaseUrl: string,
    serviceRoleKey: string,
  ) => UploadScriptSampleAdminClient;
  generateUuid?: () => string;
  logError?: (message: string, detail?: unknown) => void;
}

export function hasPdfMagicHeader(bytes: Uint8Array): boolean {
  if (!bytes || bytes.byteLength < PDF_MAGIC_HEADER.length) return false;
  for (let i = 0; i < PDF_MAGIC_HEADER.length; i += 1) {
    if (bytes[i] !== PDF_MAGIC_HEADER[i]) return false;
  }
  return true;
}

const CRLF_CRLF = new Uint8Array([0x0d, 0x0a, 0x0d, 0x0a]);
const LF_LF = new Uint8Array([0x0a, 0x0a]);

function indexOfBytes(haystack: Uint8Array, needle: Uint8Array, fromIndex = 0): number {
  if (needle.byteLength === 0 || haystack.byteLength < needle.byteLength) return -1;
  const maxStart = haystack.byteLength - needle.byteLength;
  outer: for (let i = Math.max(0, fromIndex); i <= maxStart; i += 1) {
    for (let j = 0; j < needle.byteLength; j += 1) {
      if (haystack[i + j] !== needle[j]) continue outer;
    }
    return i;
  }
  return -1;
}

export interface ParsedMultipartFile {
  fileName: string;
  mimeType: string;
  bytes: Uint8Array;
}

/**
 * Binary-safe, runtime-agnostic RFC 2046/7578 multipart/form-data extractor.
 * Extracts the first part matching `fieldName` directly from bounded raw bytes
 * without relying on runtime-specific `Request.formData()` / `jsdom` interop.
 */
export function parseMultipartFile(
  bodyBytes: Uint8Array,
  contentTypeHeader: string,
  fieldName = 'file',
): { ok: true; file: ParsedMultipartFile } | { ok: false; reason: 'invalid_multipart' | 'missing_file' } {
  const boundaryMatch = contentTypeHeader.match(/boundary=(?:"([^"]+)"|([^;\s]+))/i);
  const boundary = (boundaryMatch?.[1] || boundaryMatch?.[2] || '').trim();
  if (!boundary) {
    return { ok: false, reason: 'invalid_multipart' };
  }

  const encoder = new TextEncoder();
  const decoder = new TextDecoder('utf-8', { fatal: false });
  const delimiter = encoder.encode(`--${boundary}`);

  let pos = indexOfBytes(bodyBytes, delimiter, 0);
  if (pos === -1) {
    return { ok: false, reason: 'invalid_multipart' };
  }

  let sawPart = false;
  while (pos !== -1) {
    let partStart = pos + delimiter.byteLength;
    // Closing delimiter `--boundary--`
    if (
      partStart + 1 < bodyBytes.byteLength &&
      bodyBytes[partStart] === 0x2d &&
      bodyBytes[partStart + 1] === 0x2d
    ) {
      break;
    }

    // Skip single CRLF or LF after boundary line
    if (
      partStart + 1 < bodyBytes.byteLength &&
      bodyBytes[partStart] === 0x0d &&
      bodyBytes[partStart + 1] === 0x0a
    ) {
      partStart += 2;
    } else if (partStart < bodyBytes.byteLength && bodyBytes[partStart] === 0x0a) {
      partStart += 1;
    } else {
      return { ok: false, reason: 'invalid_multipart' };
    }

    const nextPos = indexOfBytes(bodyBytes, delimiter, partStart);
    if (nextPos === -1) {
      return { ok: false, reason: 'invalid_multipart' };
    }

    sawPart = true;

    // Locate header/body separator within this part
    let sepLen = 4;
    let sepIndex = indexOfBytes(bodyBytes, CRLF_CRLF, partStart);
    if (sepIndex === -1 || sepIndex >= nextPos) {
      sepLen = 2;
      sepIndex = indexOfBytes(bodyBytes, LF_LF, partStart);
    }
    if (sepIndex === -1 || sepIndex >= nextPos) {
      return { ok: false, reason: 'invalid_multipart' };
    }

    const headerText = decoder.decode(bodyBytes.subarray(partStart, sepIndex));
    const headerLines = headerText.split(/\r?\n/);

    let disposition = '';
    let partMime = '';
    for (const line of headerLines) {
      const colonIdx = line.indexOf(':');
      if (colonIdx === -1) continue;
      const key = line.slice(0, colonIdx).trim().toLowerCase();
      const value = line.slice(colonIdx + 1).trim();
      if (key === 'content-disposition') disposition = value;
      else if (key === 'content-type') partMime = value.split(';')[0].trim().toLowerCase();
    }

    const nameMatch = disposition.match(/\bname=(?:"([^"]*)"|([^;\s]+))/i);
    const partName = nameMatch?.[1] ?? nameMatch?.[2] ?? '';

    if (partName === fieldName) {
      const extFilenameMatch = disposition.match(/\bfilename\*=UTF-8''([^;\s]+)/i);
      const plainFilenameMatch = disposition.match(/\bfilename=(?:"([^"]*)"|([^;\s]+))/i);
      let decodedName = plainFilenameMatch?.[1] ?? plainFilenameMatch?.[2] ?? '';
      if (extFilenameMatch?.[1]) {
        try {
          decodedName = decodeURIComponent(extFilenameMatch[1]);
        } catch {
          // Keep fallback plain filename if percent-encoding is malformed
        }
      }

      const bodyStart = sepIndex + sepLen;
      let bodyEnd = nextPos;
      // Strip the single boundary-preceding CRLF or LF per RFC 2046
      if (
        bodyEnd - bodyStart >= 2 &&
        bodyBytes[bodyEnd - 2] === 0x0d &&
        bodyBytes[bodyEnd - 1] === 0x0a
      ) {
        bodyEnd -= 2;
      } else if (bodyEnd - bodyStart >= 1 && bodyBytes[bodyEnd - 1] === 0x0a) {
        bodyEnd -= 1;
      }

      return {
        ok: true,
        file: {
          fileName: decodedName.trim(),
          mimeType: partMime,
          bytes: bodyBytes.subarray(bodyStart, bodyEnd),
        },
      };
    }

    pos = nextPos;
  }

  return { ok: false, reason: sawPart ? 'missing_file' : 'invalid_multipart' };
}

function defaultGenerateUuid(): string {
  return crypto.randomUUID().toLowerCase();
}

export function createUploadScriptSampleHandler(deps: UploadScriptSampleDeps) {
  const getEnv = deps.getEnv ?? defaultGetEnv;
  const generateUuid = deps.generateUuid ?? defaultGenerateUuid;
  const logError = deps.logError ?? ((msg, detail) => console.error(msg, detail));

  return async (req: Request): Promise<Response> => {
    const corsHeaders = getCorsHeaders(req, getEnv);

    if (req.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: corsHeaders });
    }

    if (req.method !== 'POST') {
      return jsonResponse({ ok: false, error: 'Method not allowed' }, 405, corsHeaders);
    }

    const supabaseUrl = getEnv('SUPABASE_URL') || '';
    const supabaseAnonKey = getEnv('SUPABASE_ANON_KEY') || '';
    const serviceRoleKey = getEnv('SUPABASE_SERVICE_ROLE_KEY') || '';
    const authHeader = req.headers.get('Authorization') || '';

    if (!supabaseUrl || !supabaseAnonKey || !serviceRoleKey) {
      return jsonResponse(
        { ok: false, error: 'Server environment misconfigured' },
        500,
        corsHeaders,
      );
    }

    if (!authHeader.startsWith('Bearer ')) {
      return jsonResponse({ ok: false, error: 'Missing authorization token' }, 401, corsHeaders);
    }

    const callerClient = deps.createCallerClient(supabaseUrl, supabaseAnonKey, authHeader);
    const {
      data: { user: caller },
      error: authError,
    } = await callerClient.auth.getUser();

    if (authError || !caller?.id || !UUID_RE.test(caller.id)) {
      return jsonResponse({ ok: false, error: 'Invalid or expired session' }, 401, corsHeaders);
    }

    const adminClient = deps.createAdminClient(supabaseUrl, serviceRoleKey);
    const { suspended, error: suspErr } = await adminClient.isUserSuspended(caller.id);
    if (suspErr || typeof suspended !== 'boolean') {
      logError(
        'Failed verifying caller suspension status in upload-script-sample:',
        suspErr?.message || 'unexpected_non_boolean_response',
      );
      return jsonResponse({ ok: false, error: 'Authorization check failed' }, 503, corsHeaders);
    }
    if (suspended) {
      return jsonResponse(
        { ok: false, error: 'حساب کاربری شما موقتاً معلق شده است.' },
        403,
        corsHeaders,
      );
    }

    const rawContentType = req.headers.get('content-type') || '';
    const contentType = rawContentType.toLowerCase();
    const isMultipart = contentType.includes('multipart/form-data');
    const isRawPdf = contentType.includes('application/pdf');

    if (!isMultipart && !isRawPdf) {
      return jsonResponse(
        { ok: false, error: 'فرمت درخواست باید فایل PDF معتبر (application/pdf) باشد.' },
        415,
        corsHeaders,
      );
    }

    const maxBodyBytes = isMultipart
      ? MAX_SCRIPT_SAMPLE_BYTES + MAX_MULTIPART_OVERHEAD_BYTES
      : MAX_SCRIPT_SAMPLE_BYTES;

    const rawResult = await readBodyBytesWithLimit(req, maxBodyBytes);
    if (!rawResult.ok) {
      if (rawResult.reason === 'too_large') {
        return jsonResponse(
          { ok: false, error: 'حجم فایل نمونهٔ متن نباید بیشتر از ۵ مگابایت باشد.' },
          413,
          corsHeaders,
        );
      }
      return jsonResponse({ ok: false, error: 'خواندن فایل بارگذاری‌شده ممکن نشد.' }, 400, corsHeaders);
    }

    let pdfBytes: Uint8Array;
    let fileName = '';
    let declaredMime = '';

    if (isMultipart) {
      const parsed = parseMultipartFile(rawResult.bytes, rawContentType, 'file');
      if (!parsed.ok) {
        return jsonResponse(
          {
            ok: false,
            error:
              parsed.reason === 'missing_file'
                ? 'فایلی انتخاب نشده است.'
                : 'ساختار درخواست بارگذاری نامعتبر است.',
          },
          400,
          corsHeaders,
        );
      }
      fileName = parsed.file.fileName;
      declaredMime = parsed.file.mimeType;
      pdfBytes = parsed.file.bytes;
    } else {
      pdfBytes = rawResult.bytes;
      fileName = (req.headers.get('x-file-name') || 'sample.pdf').trim();
      declaredMime = 'application/pdf';
    }

    if (fileName && !fileName.toLowerCase().endsWith('.pdf')) {
      return jsonResponse(
        { ok: false, error: 'فقط فایل با پسوند PDF مجاز است.' },
        415,
        corsHeaders,
      );
    }

    if (declaredMime && declaredMime !== 'application/pdf') {
      return jsonResponse(
        { ok: false, error: 'فرمت فایل باید PDF معتبر (application/pdf) باشد.' },
        415,
        corsHeaders,
      );
    }

    if (pdfBytes.byteLength <= 0) {
      return jsonResponse({ ok: false, error: 'فایل انتخاب‌شده خالی است.' }, 400, corsHeaders);
    }

    if (pdfBytes.byteLength > MAX_SCRIPT_SAMPLE_BYTES) {
      return jsonResponse(
        { ok: false, error: 'حجم فایل نمونهٔ متن نباید بیشتر از ۵ مگابایت باشد.' },
        413,
        corsHeaders,
      );
    }

    // Server-side `%PDF-` magic-byte verification (blocks spoofed extensions/MIME types)
    if (!hasPdfMagicHeader(pdfBytes)) {
      return jsonResponse(
        { ok: false, error: 'محتوای فایل با استاندارد PDF مطابقت ندارد.' },
        415,
        corsHeaders,
      );
    }

    const fileId = generateUuid().toLowerCase();
    if (!UUID_RE.test(fileId)) {
      return jsonResponse({ ok: false, error: 'Unable to allocate file identifier' }, 500, corsHeaders);
    }

    const objectPath = `${caller.id.toLowerCase()}/${fileId}.pdf`;
    const { error: uploadErr } = await adminClient.uploadPdf(objectPath, pdfBytes);
    if (uploadErr) {
      logError('Failed storing verified PDF in upload-script-sample:', uploadErr.message);
      return jsonResponse(
        { ok: false, error: 'بارگذاری فایل نمونهٔ متن با خطا مواجه شد.' },
        502,
        corsHeaders,
      );
    }

    return jsonResponse(
      {
        ok: true,
        path: objectPath,
        size: pdfBytes.byteLength,
      },
      200,
      corsHeaders,
    );
  };
}
