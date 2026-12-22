import type { QueryClient } from '@tanstack/react-query';
import {
  ACCOUNT_ROOT_KEYS,
  CATALOG_ROOT_KEYS,
  MODERATION_ROOT_KEYS,
  clearAuthDependentQueries,
} from '../lib/queryKeys';

export { clearAuthDependentQueries };

export function invalidateCatalogQueries(queryClient: QueryClient): void {
  for (const queryKey of CATALOG_ROOT_KEYS) {
    queryClient.invalidateQueries({ queryKey });
  }
}

export function invalidateModerationQueries(queryClient: QueryClient): void {
  for (const queryKey of MODERATION_ROOT_KEYS) {
    queryClient.invalidateQueries({ queryKey });
  }
}

export function invalidateAccountQueries(queryClient: QueryClient): void {
  for (const queryKey of ACCOUNT_ROOT_KEYS) {
    queryClient.invalidateQueries({ queryKey });
  }
}
