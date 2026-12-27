import { describe, it, expect } from 'vitest';
import {
  buildContentSecurityPolicy,
  buildNetlifyHeadersContent,
  resolveHttpOrigin,
  resolveSupabaseConnectSources,
} from './netlifyHeaders.mjs';

describe('build-time Netlify CSP headers generator', () => {
  it('pins exact https and wss origins from VITE_SUPABASE_URL', () => {
    const sources = resolveSupabaseConnectSources('https://abc123.supabase.co/rest/v1');
    expect(sources).toEqual(['https://abc123.supabase.co', 'wss://abc123.supabase.co']);

    const csp = buildContentSecurityPolicy('https://abc123.supabase.co');
    expect(csp).toContain("connect-src 'self' https://abc123.supabase.co wss://abc123.supabase.co;");
    expect(csp).toContain("img-src 'self' data: blob: https://abc123.supabase.co;");
    expect(csp).toContain("media-src 'self' blob:;");
    expect(csp).not.toContain("img-src 'self' data: https:");
    expect(csp).not.toContain('*.supabase.co');
  });

  it('adds VITE_GUIDE_AUDIO_BASE_URL origin to media-src and connect-src without duplicating Supabase origin', () => {
    expect(resolveHttpOrigin('https://cdn.example.org/audio/guide')).toBe('https://cdn.example.org');

    const csp = buildContentSecurityPolicy('https://abc123.supabase.co', {
      guideAudioBaseUrl: 'https://cdn.example.org/guide-assets/',
    });
    expect(csp).toContain("media-src 'self' blob: https://cdn.example.org;");
    expect(csp).toContain(
      "connect-src 'self' https://abc123.supabase.co wss://abc123.supabase.co https://cdn.example.org;",
    );

    const sameOriginCsp = buildContentSecurityPolicy('https://abc123.supabase.co', {
      guideAudioBaseUrl: 'https://abc123.supabase.co/storage/v1/object/public/guide',
    });
    expect(sameOriginCsp).toContain("media-src 'self' blob: https://abc123.supabase.co;");
    expect(sameOriginCsp).toContain(
      "connect-src 'self' https://abc123.supabase.co wss://abc123.supabase.co;",
    );
  });

  it('supports local http Supabase URLs with ws protocol', () => {
    expect(resolveSupabaseConnectSources('http://127.0.0.1:54321')).toEqual([
      'http://127.0.0.1:54321',
      'ws://127.0.0.1:54321',
    ]);
  });

  it('fails closed when VITE_SUPABASE_URL or VITE_GUIDE_AUDIO_BASE_URL is missing or invalid', () => {
    expect(buildContentSecurityPolicy('')).toContain("connect-src 'self';");
    expect(buildContentSecurityPolicy('')).toContain("img-src 'self' data: blob:;");
    expect(buildContentSecurityPolicy('')).toContain("media-src 'self' blob:;");
    expect(buildContentSecurityPolicy('javascript:alert(1)')).toContain("connect-src 'self';");
    expect(buildContentSecurityPolicy('not a url')).toContain("connect-src 'self';");
    expect(
      buildContentSecurityPolicy('https://abc123.supabase.co', {
        guideAudioBaseUrl: 'javascript:alert(1)',
      }),
    ).toContain("media-src 'self' blob:;");
  });

  it('emits valid Netlify _headers syntax with guide audio CDN origin when provided', () => {
    const content = buildNetlifyHeadersContent('https://projref.supabase.co', {
      guideAudioBaseUrl: 'https://media.example.org/audio',
    });
    expect(content).toContain('/*\n  Content-Security-Policy: ');
    expect(content).toContain('https://projref.supabase.co wss://projref.supabase.co https://media.example.org');
    expect(content).toContain("media-src 'self' blob: https://media.example.org;");
  });
});
