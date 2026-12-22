import { describe, it, expect } from 'vitest';
import {
  buildContentSecurityPolicy,
  buildNetlifyHeadersContent,
  resolveSupabaseConnectSources,
} from './netlifyHeaders.mjs';

describe('build-time Netlify CSP headers generator', () => {
  it('pins exact https and wss origins from VITE_SUPABASE_URL', () => {
    const sources = resolveSupabaseConnectSources('https://abc123.supabase.co/rest/v1');
    expect(sources).toEqual(['https://abc123.supabase.co', 'wss://abc123.supabase.co']);

    const csp = buildContentSecurityPolicy('https://abc123.supabase.co');
    expect(csp).toContain("connect-src 'self' https://abc123.supabase.co wss://abc123.supabase.co;");
    expect(csp).toContain("img-src 'self' data: blob: https://abc123.supabase.co;");
    expect(csp).not.toContain('img-src \'self\' data: https:');
    expect(csp).not.toContain('*.supabase.co');
  });

  it('supports local http Supabase URLs with ws protocol', () => {
    expect(resolveSupabaseConnectSources('http://127.0.0.1:54321')).toEqual([
      'http://127.0.0.1:54321',
      'ws://127.0.0.1:54321',
    ]);
  });

  it('fails closed to self-only connect-src when VITE_SUPABASE_URL is missing or invalid', () => {
    expect(buildContentSecurityPolicy('')).toContain("connect-src 'self';");
    expect(buildContentSecurityPolicy('')).toContain("img-src 'self' data: blob:;");
    expect(buildContentSecurityPolicy('javascript:alert(1)')).toContain("connect-src 'self';");
    expect(buildContentSecurityPolicy('not a url')).toContain("connect-src 'self';");
  });

  it('emits valid Netlify _headers syntax', () => {
    const content = buildNetlifyHeadersContent('https://projref.supabase.co');
    expect(content).toContain('/*\n  Content-Security-Policy: ');
    expect(content).toContain('https://projref.supabase.co wss://projref.supabase.co');
  });
});
