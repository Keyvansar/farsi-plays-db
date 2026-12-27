// Shared HTTP, CORS, and validation utilities for Supabase Edge Functions.

export const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type EnvGetter = (key: string) => string | undefined;

export const defaultGetEnv: EnvGetter = (key: string): string | undefined => {
  const denoGlobal = (globalThis as { Deno?: { env?: { get?: (k: string) => string | undefined } } }).Deno;
  if (denoGlobal?.env?.get) {
    return denoGlobal.env.get(key);
  }
  return undefined;
};

export function getCorsHeaders(
  req: Request,
  getEnv: EnvGetter = defaultGetEnv,
): Record<string, string> {
  const origin = req.headers.get('Origin') || '';
  const configured = (getEnv('ALLOWED_ORIGINS') || getEnv('APP_PUBLIC_URL') || '')
    .split(',')
    .map((s) => s.trim().replace(/\/+$/, ''))
    .filter(Boolean);

  const normalizedOrigin = origin.replace(/\/+$/, '');
  // Fail closed in production: localhost/127.0.0.1 origins require explicit opt-in
  // via ALLOW_LOCALHOST_CORS=true rather than defaulting open when ALLOWED_ORIGINS is unset.
  const allowLocalhost = getEnv('ALLOW_LOCALHOST_CORS') === 'true';
  const isLocalDev =
    allowLocalhost && /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(normalizedOrigin);

  const allowedOrigin =
    normalizedOrigin && (isLocalDev || configured.includes(normalizedOrigin))
      ? normalizedOrigin
      : '';

  const headers: Record<string, string> = {
    Vary: 'Origin',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  };
  if (allowedOrigin) {
    headers['Access-Control-Allow-Origin'] = allowedOrigin;
  }
  return headers;
}

export function jsonResponse(
  body: Record<string, unknown>,
  status: number,
  corsHeaders: Record<string, string>,
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...corsHeaders,
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
}

export type BoundedBytesResult =
  | { ok: true; bytes: Uint8Array }
  | { ok: false; reason: 'too_large' | 'read_error' };

/**
 * Reads an incoming Request body into a Uint8Array while enforcing a strict
 * byte ceiling BEFORE parsing:
 *   1. Checks `Content-Length` upfront when declared.
 *   2. Independently enforces `maxBytes` while streaming chunks so chunked or
 *      spoofed-length requests cannot exhaust Edge Function memory.
 */
export async function readBodyBytesWithLimit(
  req: Request,
  maxBytes: number,
): Promise<BoundedBytesResult> {
  const rawLength = req.headers.get('content-length');
  if (rawLength !== null && rawLength.trim() !== '') {
    const declared = Number(rawLength);
    if (Number.isFinite(declared) && declared > maxBytes) {
      return { ok: false, reason: 'too_large' };
    }
  }

  try {
    if (req.body && typeof req.body.getReader === 'function') {
      const reader = req.body.getReader();
      const chunks: Uint8Array[] = [];
      let total = 0;

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        if (!value || value.byteLength === 0) continue;
        total += value.byteLength;
        if (total > maxBytes) {
          await reader.cancel().catch(() => {});
          return { ok: false, reason: 'too_large' };
        }
        chunks.push(value);
      }

      const merged = new Uint8Array(total);
      let offset = 0;
      for (const chunk of chunks) {
        merged.set(chunk, offset);
        offset += chunk.byteLength;
      }
      return { ok: true, bytes: merged };
    }

    const buffer = await req.arrayBuffer();
    if (buffer.byteLength > maxBytes) {
      return { ok: false, reason: 'too_large' };
    }
    return { ok: true, bytes: new Uint8Array(buffer) };
  } catch {
    return { ok: false, reason: 'read_error' };
  }
}

export type BoundedJsonResult =
  | { ok: true; data: Record<string, unknown> }
  | { ok: false; response: Response };

/**
 * Reads and parses a JSON object request body with a hard streaming byte limit
 * applied prior to `JSON.parse()`.
 */
export async function readJsonObjectWithLimit(
  req: Request,
  maxBytes: number,
  corsHeaders: Record<string, string>,
  options?: {
    tooLargeError?: string;
    invalidJsonError?: string;
  },
): Promise<BoundedJsonResult> {
  const tooLargeError = options?.tooLargeError ?? 'Request body too large';
  const invalidJsonError = options?.invalidJsonError ?? 'Invalid JSON body';

  const bodyResult = await readBodyBytesWithLimit(req, maxBytes);
  if (!bodyResult.ok) {
    if (bodyResult.reason === 'too_large') {
      return {
        ok: false,
        response: jsonResponse({ ok: false, error: tooLargeError }, 413, corsHeaders),
      };
    }
    return {
      ok: false,
      response: jsonResponse({ ok: false, error: invalidJsonError }, 400, corsHeaders),
    };
  }

  let parsed: unknown;
  try {
    const text = new TextDecoder('utf-8', { fatal: false }).decode(bodyResult.bytes);
    parsed = JSON.parse(text);
  } catch {
    return {
      ok: false,
      response: jsonResponse({ ok: false, error: invalidJsonError }, 400, corsHeaders),
    };
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return {
      ok: false,
      response: jsonResponse({ ok: false, error: invalidJsonError }, 400, corsHeaders),
    };
  }

  return { ok: true, data: parsed as Record<string, unknown> };
}

