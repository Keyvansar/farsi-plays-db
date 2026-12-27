import { describe, it, expect, vi } from 'vitest';
import {
  createClockSkewRetryFetch,
  isJwtExpiredPayload,
  isJwtFutureSkewPayload,
  isTransientNetworkErrorPayload,
  SUPABASE_AUTH_OPTIONS,
} from './supabase';

describe('supabase auth configuration', () => {
  it('enforces PKCE auth flow with URL session detection', () => {
    expect(SUPABASE_AUTH_OPTIONS).toEqual({
      flowType: 'pkce',
      detectSessionInUrl: true,
    });
  });
});

describe('supabase clock-skew retry fetch', () => {
  it('identifies PostgREST PGRST303 JWT issued at future payloads only', () => {
    expect(
      isJwtFutureSkewPayload({
        code: 'PGRST303',
        details: null,
        hint: null,
        message: 'JWT issued at future',
      })
    ).toBe(true);

    expect(
      isJwtFutureSkewPayload({
        code: 'PGRST303',
        message: 'JWT expired',
      })
    ).toBe(false);

    expect(isJwtFutureSkewPayload({ code: '42501', message: 'permission denied' })).toBe(false);
    expect(isJwtFutureSkewPayload(null)).toBe(false);
  });

  it('identifies PostgREST PGRST303 JWT expired payloads only', () => {
    expect(
      isJwtExpiredPayload({
        code: 'PGRST303',
        message: 'JWT expired',
      })
    ).toBe(true);

    expect(
      isJwtExpiredPayload({
        code: 'PGRST303',
        message: 'JWT issued at future',
      })
    ).toBe(false);

    expect(isJwtExpiredPayload({ code: '42501', message: 'JWT expired' })).toBe(false);
    expect(isJwtExpiredPayload(undefined)).toBe(false);
  });

  it('identifies transient network fetch errors without matching PostgREST server error codes', () => {
    expect(
      isTransientNetworkErrorPayload({
        message: 'TypeError: Failed to fetch',
        details: 'TypeError: Failed to fetch',
        hint: '',
        code: '',
      })
    ).toBe(true);
    expect(isTransientNetworkErrorPayload(new TypeError('Failed to fetch'))).toBe(true);
    expect(isTransientNetworkErrorPayload(new DOMException('Aborted', 'AbortError'))).toBe(true);
    expect(isTransientNetworkErrorPayload({ code: '42501', message: 'Failed to fetch' })).toBe(false);
    expect(isTransientNetworkErrorPayload(new Error('RPC failure'))).toBe(false);
  });

  it('retries 401 PGRST303 JWT issued at future and returns subsequent 200 response', async () => {
    const baseFetch = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            code: 'PGRST303',
            details: null,
            hint: null,
            message: 'JWT issued at future',
          }),
          { status: 401, headers: { 'content-type': 'application/json' } }
        )
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify('admin'), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        })
      );

    const wrappedFetch = createClockSkewRetryFetch(baseFetch, [1, 1]);
    const res = await wrappedFetch('https://example.supabase.co/rest/v1/rpc/get_user_role', {
      method: 'POST',
    });

    expect(baseFetch).toHaveBeenCalledTimes(2);
    expect(res.status).toBe(200);
    expect(await res.json()).toBe('admin');
  });

  it('does not retry non-future 401 responses like expired JWT', async () => {
    const baseFetch = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(JSON.stringify({ code: 'PGRST303', message: 'JWT expired' }), {
        status: 401,
        headers: { 'content-type': 'application/json' },
      })
    );

    const wrappedFetch = createClockSkewRetryFetch(baseFetch, [1, 1]);
    const res = await wrappedFetch('https://example.supabase.co/rest/v1/rpc/get_user_role');

    expect(baseFetch).toHaveBeenCalledTimes(1);
    expect(res.status).toBe(401);
  });
});
