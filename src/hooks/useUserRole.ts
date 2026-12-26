import { useQuery } from '@tanstack/react-query';
import { supabase } from '../lib/supabase';
import type { UserRole } from '../types';

const USER_ROLE_QUERY_KEY = (userId?: string | null) => ['user_role', userId] as const;

const VALID_ROLES: readonly UserRole[] = ['guest', 'contributor', 'moderator', 'admin'];
const ROLE_CLOCK_SKEW_RETRY_DELAYS_MS = [1200, 2200];

function getErrorCodeAndMessage(error: unknown): { code: string; message: string } {
  if (!error || typeof error !== 'object') return { code: '', message: '' };
  const record = error as { code?: unknown; message?: unknown };
  const code = typeof record.code === 'string' ? record.code : '';
  const message = typeof record.message === 'string' ? record.message.toLowerCase() : '';
  return { code, message };
}

function isJwtFutureSkewError(error: unknown): boolean {
  const { code, message } = getErrorCodeAndMessage(error);
  return code === 'PGRST303' && message.includes('future');
}

function isJwtExpiredError(error: unknown): boolean {
  const { code, message } = getErrorCodeAndMessage(error);
  return code === 'PGRST303' && message.includes('expired');
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function fetchUserRoleFromRpc(userId?: string | null): Promise<UserRole> {
  if (!userId || !supabase) return 'guest';

  let hasAttemptedRefresh = false;

  for (let attempt = 0; attempt <= ROLE_CLOCK_SKEW_RETRY_DELAYS_MS.length; attempt += 1) {
    const { data, error } = await supabase.rpc('get_user_role');
    if (!error) {
      if (typeof data === 'string' && VALID_ROLES.includes(data as UserRole)) {
        return data as UserRole;
      }
      return 'guest';
    }

    if (isJwtExpiredError(error)) {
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

    if (isJwtFutureSkewError(error)) {
      if (attempt < ROLE_CLOCK_SKEW_RETRY_DELAYS_MS.length) {
        await sleep(ROLE_CLOCK_SKEW_RETRY_DELAYS_MS[attempt]);
        continue;
      }
      // Throw instead of caching 'guest' for 5 minutes when clock skew persists
      throw error;
    }

    console.error('Error fetching user role:', error);
    return 'guest';
  }

  return 'guest';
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
    queryFn: () => fetchUserRoleFromRpc(userId),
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
