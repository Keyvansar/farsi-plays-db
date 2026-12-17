import type { ReactNode } from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { User } from '@supabase/supabase-js';
import { useUserRole } from './useUserRole';

vi.mock('../lib/supabase', () => ({
  supabase: {
    rpc: vi.fn(),
  },
}));

import { supabase } from '../lib/supabase';

const mockRpc = vi.mocked(supabase!.rpc);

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
});
