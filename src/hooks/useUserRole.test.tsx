import type { ReactNode } from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { User } from '@supabase/supabase-js';
import { fetchUserRoleFromRpc, useUserRole } from './useUserRole';

vi.mock('../lib/supabase', async () => {
  const actual = await vi.importActual<typeof import('../lib/supabase')>('../lib/supabase');
  return {
    ...actual,
    supabase: {
      rpc: vi.fn(),
      auth: {
        refreshSession: vi.fn(),
        signOut: vi.fn(),
      },
    },
  };
});

import { supabase } from '../lib/supabase';

const mockRpc = vi.mocked(supabase!.rpc);
const mockRefreshSession = vi.mocked(supabase!.auth.refreshSession);
const mockSignOut = vi.mocked(supabase!.auth.signOut);

function createWrapper() {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
      },
    },
  });

  return function Wrapper({ children }: { children: ReactNode }) {
    return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
  };
}

describe('useUserRole', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('returns guest without calling RPC when user is null', () => {
    const { result } = renderHook(() => useUserRole(null), {
      wrapper: createWrapper(),
    });

    expect(result.current.role).toBe('guest');
    expect(result.current.canModerate).toBe(false);
    expect(result.current.isAdmin).toBe(false);
    expect(result.current.isLoading).toBe(false);
    expect(mockRpc).not.toHaveBeenCalled();
  });

  it('resolves moderator role and sets canModerate=true, isAdmin=false', async () => {
    mockRpc.mockResolvedValue({ data: 'moderator', error: null } as never);

    const { result } = renderHook(() => useUserRole({ id: 'user-mod' } as User), {
      wrapper: createWrapper(),
    });

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    expect(mockRpc).toHaveBeenCalledWith('get_user_role');
    expect(result.current.role).toBe('moderator');
    expect(result.current.canModerate).toBe(true);
    expect(result.current.isAdmin).toBe(false);
  });

  it('resolves admin role and sets canModerate=true, isAdmin=true', async () => {
    mockRpc.mockResolvedValue({ data: 'admin', error: null } as never);

    const { result } = renderHook(() => useUserRole({ id: 'user-admin' } as User), {
      wrapper: createWrapper(),
    });

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    expect(result.current.role).toBe('admin');
    expect(result.current.canModerate).toBe(true);
    expect(result.current.isAdmin).toBe(true);
  });

  it('resolves contributor role and keeps canModerate=false', async () => {
    mockRpc.mockResolvedValue({ data: 'contributor', error: null } as never);

    const { result } = renderHook(() => useUserRole({ id: 'user-contrib' } as User), {
      wrapper: createWrapper(),
    });

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    expect(result.current.role).toBe('contributor');
    expect(result.current.canModerate).toBe(false);
    expect(result.current.isAdmin).toBe(false);
  });

  it('falls back to guest when RPC returns an error', async () => {
    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    mockRpc.mockResolvedValue({ data: null, error: new Error('RPC failure') } as never);

    const { result } = renderHook(() => useUserRole({ id: 'user-err' } as User), {
      wrapper: createWrapper(),
    });

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    expect(result.current.role).toBe('guest');
    expect(result.current.canModerate).toBe(false);
    expect(result.current.isAdmin).toBe(false);
    consoleSpy.mockRestore();
  });

  it('retries transient PGRST303 JWT issued at future and resolves real role without console.error', async () => {
    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    mockRpc
      .mockResolvedValueOnce({
        data: null,
        error: { code: 'PGRST303', details: null, hint: null, message: 'JWT issued at future' },
      } as never)
      .mockResolvedValueOnce({ data: 'admin', error: null } as never);

    const { result } = renderHook(() => useUserRole({ id: 'user-skew' } as User), {
      wrapper: createWrapper(),
    });

    await waitFor(
      () => {
        expect(result.current.isLoading).toBe(false);
      },
      { timeout: 4000 }
    );

    expect(mockRpc).toHaveBeenCalledTimes(2);
    expect(result.current.role).toBe('admin');
    expect(result.current.canModerate).toBe(true);
    expect(result.current.isAdmin).toBe(true);
    expect(consoleSpy).not.toHaveBeenCalled();
    consoleSpy.mockRestore();
  });

  it('refreshes the session and retries get_user_role on PGRST303 JWT expired without console.error', async () => {
    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    mockRpc
      .mockResolvedValueOnce({
        data: null,
        error: { code: 'PGRST303', details: null, hint: null, message: 'JWT expired' },
      } as never)
      .mockResolvedValueOnce({ data: 'admin', error: null } as never);
    mockRefreshSession.mockResolvedValueOnce({
      data: { session: { access_token: 'fresh-token' }, user: { id: 'user-exp' } },
      error: null,
    } as never);

    const { result } = renderHook(() => useUserRole({ id: 'user-exp' } as User), {
      wrapper: createWrapper(),
    });

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    expect(mockRefreshSession).toHaveBeenCalledTimes(1);
    expect(mockRpc).toHaveBeenCalledTimes(2);
    expect(mockSignOut).not.toHaveBeenCalled();
    expect(result.current.role).toBe('admin');
    expect(result.current.canModerate).toBe(true);
    expect(result.current.isAdmin).toBe(true);
    expect(consoleSpy).not.toHaveBeenCalled();
    consoleSpy.mockRestore();
  });

  it('clears stale local session and falls back to guest without console.error when refreshSession fails after JWT expired', async () => {
    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    mockRpc.mockResolvedValueOnce({
      data: null,
      error: { code: 'PGRST303', details: null, hint: null, message: 'JWT expired' },
    } as never);
    mockRefreshSession.mockResolvedValueOnce({
      data: { session: null, user: null },
      error: new Error('Invalid Refresh Token'),
    } as never);
    mockSignOut.mockResolvedValueOnce({ error: null } as never);

    const { result } = renderHook(() => useUserRole({ id: 'user-dead' } as User), {
      wrapper: createWrapper(),
    });

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    expect(mockRefreshSession).toHaveBeenCalledTimes(1);
    expect(mockSignOut).toHaveBeenCalledWith({ scope: 'local' });
    expect(result.current.role).toBe('guest');
    expect(consoleSpy).not.toHaveBeenCalled();
    consoleSpy.mockRestore();
  });

  it('retries transient Failed to fetch network errors and resolves the real role without console.error', async () => {
    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    mockRpc
      .mockResolvedValueOnce({
        data: null,
        error: {
          message: 'TypeError: Failed to fetch',
          details: 'TypeError: Failed to fetch',
          hint: '',
          code: '',
        },
      } as never)
      .mockResolvedValueOnce({ data: 'moderator', error: null } as never);

    const role = await fetchUserRoleFromRpc('user-net', {
      networkRetryDelaysMs: [1, 1],
    });

    expect(mockRpc).toHaveBeenCalledTimes(2);
    expect(role).toBe('moderator');
    expect(consoleSpy).not.toHaveBeenCalled();
    consoleSpy.mockRestore();
  });

  it('throws on persistent Failed to fetch errors instead of caching guest or logging console.error', async () => {
    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    mockRpc.mockResolvedValue({
      data: null,
      error: {
        message: 'TypeError: Failed to fetch',
        details: 'TypeError: Failed to fetch',
        hint: '',
        code: '',
      },
    } as never);

    await expect(
      fetchUserRoleFromRpc('user-offline', { networkRetryDelaysMs: [1, 1] })
    ).rejects.toMatchObject({ message: 'TypeError: Failed to fetch' });

    expect(mockRpc).toHaveBeenCalledTimes(3);
    expect(consoleSpy).not.toHaveBeenCalled();
    consoleSpy.mockRestore();
  });
});
