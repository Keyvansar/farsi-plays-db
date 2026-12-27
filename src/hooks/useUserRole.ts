import { useQuery } from '@tanstack/react-query';
import {
  isJwtExpiredPayload,
  isJwtFutureSkewPayload,
  isTransientNetworkErrorPayload,
  supabase,
} from '../lib/supabase';
import type { UserRole } from '../types';

const USER_ROLE_QUERY_KEY = (userId?: string | null) => ['user_role', userId] as const;

const VALID_ROLES: readonly UserRole[] = ['guest', 'contributor', 'moderator', 'admin'];
const ROLE_CLOCK_SKEW_RETRY_DELAYS_MS = [1200, 2200];
const ROLE_NETWORK_RETRY_DELAYS_MS = [600, 1400];

function sleepWithAbort(ms: number, signal?: AbortSignal): Promise<void> {
  if (signal?.aborted) {
    return Promise.reject(signal.reason ?? new DOMException('Aborted', 'AbortError'));
  }
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(timer);
      reject(signal?.reason ?? new DOMException('Aborted', 'AbortError'));
    };
    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

export async function fetchUserRoleFromRpc(
  userId?: string | null,
  options: {
    signal?: AbortSignal;
    networkRetryDelaysMs?: readonly number[];
    clockSkewRetryDelaysMs?: readonly number[];
  } = {}
): Promise<UserRole> {
  if (!userId || !supabase) return 'guest';

  const {
    signal,
    networkRetryDelaysMs = ROLE_NETWORK_RETRY_DELAYS_MS,
    clockSkewRetryDelaysMs = ROLE_CLOCK_SKEW_RETRY_DELAYS_MS,
  } = options;

  let hasAttemptedRefresh = false;
  let skewAttempts = 0;
  let networkAttempts = 0;

  while (true) {
    if (signal?.aborted) {
      throw signal.reason ?? new DOMException('Aborted', 'AbortError');
    }

    let data: unknown = null;
    let error: unknown = null;
    try {
      const result = await supabase.rpc('get_user_role');
      data = result.data;
      error = result.error;
    } catch (thrown) {
      error = thrown;
    }

    if (!error) {
      if (typeof data === 'string' && VALID_ROLES.includes(data as UserRole)) {
        return data as UserRole;
      }
      return 'guest';
    }

    if (isJwtExpiredPayload(error)) {
      if (!hasAttemptedRefresh && typeof supabase.auth?.refreshSession === 'function') {
        hasAttemptedRefresh = true;
        try {
          const { data: refreshed, error: refreshError } = await supabase.auth.refreshSession();
          if (!refreshError && refreshed?.session) {
            // Retry with the freshly minted access token
            continue;
          }
        } catch {
          // Fall through to clear the unrecoverable local session
        }
      }
      if (typeof supabase.auth?.signOut === 'function') {
        void supabase.auth.signOut({ scope: 'local' }).catch(() => {});
      }
      return 'guest';
    }

    if (isJwtFutureSkewPayload(error)) {
      if (skewAttempts < clockSkewRetryDelaysMs.length) {
        const delay = clockSkewRetryDelaysMs[skewAttempts];
        skewAttempts += 1;
        await sleepWithAbort(delay, signal);
        continue;
      }
      // Throw instead of caching 'guest' for 5 minutes when clock skew persists
      throw error;
    }

    if (isTransientNetworkErrorPayload(error)) {
      if (!signal?.aborted && networkAttempts < networkRetryDelaysMs.length) {
        const delay = networkRetryDelaysMs[networkAttempts];
        networkAttempts += 1;
        await sleepWithAbort(delay, signal);
        continue;
      }
      // Throw instead of logging a noisy console.error or caching 'guest' for 5 minutes;
      // React Query will retry on reconnect / focus while UI stays safely fail-closed.
      throw error;
    }

    console.error('Error fetching user role:', error);
    return 'guest';
  }
}

export interface UseUserRoleResult {
  role: UserRole;
  canModerate: boolean;
  isAdmin: boolean;
  isLoading: boolean;
}

export function useUserRole(user?: { id?: string } | null): UseUserRoleResult {
  const userId = user?.id;
  const enabled = Boolean(userId && supabase);

  const { data, isLoading } = useQuery({
    queryKey: USER_ROLE_QUERY_KEY(userId),
    queryFn: ({ signal }) => fetchUserRoleFromRpc(userId, { signal }),
    enabled,
    staleTime: 5 * 60 * 1000,
  });

  const role: UserRole = userId ? data ?? 'guest' : 'guest';
  const canModerate = role === 'moderator' || role === 'admin';
  const isAdmin = role === 'admin';

  return {
    role,
    canModerate,
    isAdmin,
    isLoading: enabled ? isLoading : false,
  };
}
