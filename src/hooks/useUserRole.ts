import { useQuery } from '@tanstack/react-query';
import { supabase } from '../lib/supabase';
import type { UserRole } from '../types';

export const USER_ROLE_QUERY_KEY = (userId?: string | null) => ['user_role', userId] as const;

const VALID_ROLES: readonly UserRole[] = ['guest', 'contributor', 'moderator', 'admin'];

async function fetchUserRoleFromRpc(userId?: string | null): Promise<UserRole> {
  if (!userId || !supabase) return 'guest';

  const { data, error } = await supabase.rpc('get_user_role');
  if (error) {
    console.error('Error fetching user role:', error);
    return 'guest';
  }

  if (typeof data === 'string' && VALID_ROLES.includes(data as UserRole)) {
    return data as UserRole;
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
