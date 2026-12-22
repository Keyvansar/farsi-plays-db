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
