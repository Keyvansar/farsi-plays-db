/**
 * Builds a strict single-host Content-Security-Policy header value from
 * VITE_SUPABASE_URL so production deploys pin only the configured Supabase
 * origin (both HTTPS and WSS) without hardcoding a project ref in netlify.toml.
 */
export function resolveSupabaseConnectSources(supabaseUrl) {
  if (typeof supabaseUrl !== 'string' || !supabaseUrl.trim()) {
    return [];
  }

  try {
    const parsed = new URL(supabaseUrl.trim());
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return [];
    }
    const httpOrigin = parsed.origin;
    const wsProtocol = parsed.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsOrigin = `${wsProtocol}//${parsed.host}`;
    return [httpOrigin, wsOrigin];
  } catch {
    return [];
  }
}

export function buildContentSecurityPolicy(supabaseUrl) {
  const supabaseSources = resolveSupabaseConnectSources(supabaseUrl);
  const connectSources = ["'self'", ...supabaseSources];
  const imgSources = ["'self'", 'data:', 'blob:'];
  if (supabaseSources[0]) {
    imgSources.push(supabaseSources[0]);
  }

  // Note: Static SPA deploys on Netlify cannot emit per-request CSP nonces for
  // runtime style tags injected by Sonner toasts without an Edge Function proxy;
  // script-src remains strictly 'self' with zero inline execution.
  return [
    "default-src 'self'",
    "script-src 'self'",
    "style-src 'self' 'unsafe-inline'",
    `img-src ${imgSources.join(' ')}`,
    "font-src 'self' data:",
    `connect-src ${connectSources.join(' ')}`,
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    "object-src 'none'",
    'upgrade-insecure-requests',
  ].join('; ');
}

export function buildNetlifyHeadersContent(supabaseUrl) {
  const csp = buildContentSecurityPolicy(supabaseUrl);
  return [
    '# Auto-generated at build time from VITE_SUPABASE_URL by vite.config.js',
    '/*',
    `  Content-Security-Policy: ${csp}`,
    '',
  ].join('\n');
}
