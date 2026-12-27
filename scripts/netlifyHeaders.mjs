/**
 * Builds a strict single-host Content-Security-Policy header value from
 * VITE_SUPABASE_URL (and optional VITE_GUIDE_AUDIO_BASE_URL) so production
 * deploys pin only configured origins without hardcoding project refs in netlify.toml.
 */
export function resolveHttpOrigin(rawUrl) {
  if (typeof rawUrl !== 'string' || !rawUrl.trim()) {
    return null;
  }

  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return null;
    }
    return parsed.origin;
  } catch {
    return null;
  }
}

export function resolveSupabaseConnectSources(supabaseUrl) {
  const httpOrigin = resolveHttpOrigin(supabaseUrl);
  if (!httpOrigin) {
    return [];
  }

  const parsed = new URL(httpOrigin);
  const wsProtocol = parsed.protocol === 'https:' ? 'wss:' : 'ws:';
  const wsOrigin = `${wsProtocol}//${parsed.host}`;
  return [httpOrigin, wsOrigin];
}

export function buildContentSecurityPolicy(supabaseUrl, options = {}) {
  const supabaseSources = resolveSupabaseConnectSources(supabaseUrl);
  const guideAudioOrigin = resolveHttpOrigin(options?.guideAudioBaseUrl);

  const connectSources = ["'self'", ...supabaseSources];
  if (guideAudioOrigin && !connectSources.includes(guideAudioOrigin)) {
    connectSources.push(guideAudioOrigin);
  }

  const imgSources = ["'self'", 'data:', 'blob:'];
  if (supabaseSources[0]) {
    imgSources.push(supabaseSources[0]);
  }

  const mediaSources = ["'self'", 'blob:'];
  if (guideAudioOrigin && !mediaSources.includes(guideAudioOrigin)) {
    mediaSources.push(guideAudioOrigin);
  }

  // Note: Static SPA deploys on Netlify cannot emit per-request CSP nonces for
  // runtime style tags injected by Sonner toasts without an Edge Function proxy;
  // script-src remains strictly 'self' with zero inline execution.
  return [
    "default-src 'self'",
    "script-src 'self'",
    "style-src 'self' 'unsafe-inline'",
    `img-src ${imgSources.join(' ')}`,
    `media-src ${mediaSources.join(' ')}`,
    "font-src 'self' data:",
    `connect-src ${connectSources.join(' ')}`,
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    "object-src 'none'",
    'upgrade-insecure-requests',
  ].join('; ');
}

export function buildNetlifyHeadersContent(supabaseUrl, options = {}) {
  const csp = buildContentSecurityPolicy(supabaseUrl, options);
  return [
    '# Auto-generated at build time from VITE_SUPABASE_URL by vite.config.js',
    '/*',
    `  Content-Security-Policy: ${csp}`,
    '',
  ].join('\n');
}
