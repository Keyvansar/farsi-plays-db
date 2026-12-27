import { describe, it, expect, beforeEach, vi } from 'vitest';
import {
  callJsonSearchRpc,
  isMissingRpcFunctionError,
  resetSearchRpcFallbackCache,
} from './searchRpc';

describe('searchRpc', () => {
  beforeEach(() => {
    resetSearchRpcFallbackCache();
  });

  it('detects PostgREST and PostgreSQL missing-function errors', () => {
    expect(isMissingRpcFunctionError({ code: 'PGRST202', message: 'Not found' })).toBe(true);
    expect(isMissingRpcFunctionError({ code: '42883', message: 'undefined_function' })).toBe(true);
    expect(
      isMissingRpcFunctionError({
        code: 'PGRST000',
        message: 'Could not find the function public.search_editions_json(p_filters)',
      })
    ).toBe(true);
    expect(isMissingRpcFunctionError({ code: '42501', message: 'permission denied' })).toBe(false);
    expect(isMissingRpcFunctionError(null)).toBe(false);
  });

  it('returns the jsonb RPC response directly when available', async () => {
    const callJson = vi.fn().mockResolvedValue({ data: [{ id: '1' }], error: null });
    const callLegacy = vi.fn().mockResolvedValue({ data: [{ id: 'legacy' }], error: null });

    const res = await callJsonSearchRpc('search_editions_json', callJson, callLegacy);

    expect(res).toEqual({ data: [{ id: '1' }], error: null });
    expect(callJson).toHaveBeenCalledTimes(1);
    expect(callLegacy).not.toHaveBeenCalled();
  });

  it('falls back to legacy RPC on PGRST202 and caches fallback for subsequent calls', async () => {
    const callJson = vi.fn().mockResolvedValue({
      data: null,
      error: { code: 'PGRST202', message: 'Could not find the function' },
    });
    const callLegacy = vi.fn().mockResolvedValue({ data: [{ id: 'legacy-1' }], error: null });

    const first = await callJsonSearchRpc('search_books_json', callJson, callLegacy);
    const second = await callJsonSearchRpc('search_books_json', callJson, callLegacy);

    expect(first).toEqual({ data: [{ id: 'legacy-1' }], error: null });
    expect(second).toEqual({ data: [{ id: 'legacy-1' }], error: null });
    expect(callJson).toHaveBeenCalledTimes(1);
    expect(callLegacy).toHaveBeenCalledTimes(2);
  });

  it('propagates non-missing database errors without calling legacy RPC', async () => {
    const dbError = { code: '57014', message: 'statement timeout' };
    const callJson = vi.fn().mockResolvedValue({ data: null, error: dbError });
    const callLegacy = vi.fn().mockResolvedValue({ data: [], error: null });

    const res = await callJsonSearchRpc('search_productions_json', callJson, callLegacy);

    expect(res).toEqual({ data: null, error: dbError });
    expect(callJson).toHaveBeenCalledTimes(1);
    expect(callLegacy).not.toHaveBeenCalled();
  });
});

