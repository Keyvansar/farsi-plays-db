import { describe, it, expect } from 'vitest';
import {
  classifyError,
  formatReportForClipboard,
  getSanitizedCurrentUrl,
  sanitizeUrlForErrorReport,
} from './errorReporting';

describe('errorReporting URL sanitization & classification', () => {
  it('strips sensitive auth/recovery query params and hash fragments while keeping benign filters', () => {
    const input =
      'https://farsiplays.org/reset-password?code=pkce-secret&token_hash=hash123&type=recovery&access_token=abc&refresh_token=def&next=%2Flibrary#access_token=frag';
    expect(sanitizeUrlForErrorReport(input)).toBe(
      'https://farsiplays.org/reset-password?next=%2Flibrary',
    );
  });

  it('strips sensitive params case-insensitively and omits trailing question mark when empty', () => {
    const input = 'https://farsiplays.org/login?CODE=secret&Token_Hash=abc&TYPE=signup';
    expect(sanitizeUrlForErrorReport(input)).toBe('https://farsiplays.org/login');
  });

  it('preserves catalog search and filter query parameters', () => {
    const input = 'https://farsiplays.org/works?q=beyzaie&lang=fa&page=2';
    expect(sanitizeUrlForErrorReport(input)).toBe(
      'https://farsiplays.org/works?q=beyzaie&lang=fa&page=2',
    );
  });

  it('returns empty string for invalid URLs', () => {
    expect(sanitizeUrlForErrorReport('')).toBe('');
    expect(sanitizeUrlForErrorReport('not-a-valid-url')).toBe('');
  });

  it('sanitizes window.location in getSanitizedCurrentUrl', () => {
    window.history.replaceState(
      {},
      '',
      '/reset-password?code=secret-code&token_hash=secret-hash&type=recovery&tab=1#access_token=xyz',
    );
    const sanitized = getSanitizedCurrentUrl();
    expect(sanitized).toContain('/reset-password?tab=1');
    expect(sanitized).not.toContain('secret-code');
    expect(sanitized).not.toContain('secret-hash');
    expect(sanitized).not.toContain('type=recovery');
    expect(sanitized).not.toContain('access_token');
    window.history.replaceState({}, '', '/');
  });

  it('classifies chunk, network, and runtime errors accurately', () => {
    expect(classifyError(new Error('Failed to fetch dynamically imported module'))).toBe('chunk');
    expect(classifyError(new TypeError('Failed to fetch'))).toBe('network');
    expect(classifyError(new Error('Unexpected null pointer'))).toBe('runtime');
  });

  it('formats error reports for clipboard without crashing on optional fields', () => {
    const text = formatReportForClipboard({
      errorId: 'ERR-20261226-ABCD',
      boundary: 'Root',
      category: 'runtime',
      timestamp: '2026-12-26T00:00:00.000Z',
      name: 'Error',
      message: 'Boom',
      url: 'https://farsiplays.org/works',
      online: true,
      userAgent: 'TestAgent',
      viewport: '1440x900',
    });
    expect(text).toContain('Error ID: ERR-20261226-ABCD');
    expect(text).toContain('URL: https://farsiplays.org/works');
  });
});
