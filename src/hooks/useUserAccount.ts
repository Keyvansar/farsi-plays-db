import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  fetchAccountOverview,
  fetchEditionContactStatus,
  fetchEditionHolders,
  fetchMyContactRequests,
  fetchMyEditHistory,
  fetchMyLibrary,
  fetchMySavedSearches,
  fetchPersonContactStatus,
  fetchPublicReadingProfile,
  isAccountMigrationMissingError,
} from '../components/account/accountActions';
import type { UserBookLibraryEntry, UserLibraryEntry } from '../types';

export function useAccountOverview(userId?: string | null) {
  return useQuery({
    queryKey: ['account_overview', userId],
    queryFn: fetchAccountOverview,
    enabled: Boolean(userId),
    staleTime: 30 * 1000,
    retry: (count, err) => !isAccountMigrationMissingError(err) && count < 1,
  });
}

export function useMyLibrary(userId?: string | null) {
  return useQuery({
    queryKey: ['my_library', userId],
    queryFn: fetchMyLibrary,
    enabled: Boolean(userId),
    staleTime: 30 * 1000,
    retry: (count, err) => !isAccountMigrationMissingError(err) && count < 1,
  });
}

/**
 * Lightweight lookup maps (edition_id -> UserLibraryEntry, book_id -> UserBookLibraryEntry)
 * plus personal categories & tags shared across catalog cards, modals, and detail pages.
 */
export function useLibraryEntryMap(userId?: string | null) {
  const query = useMyLibrary(userId);
  const entryMap = useMemo(() => {
    const map = new Map<string, UserLibraryEntry>();
    for (const entry of query.data?.entries || []) {
      map.set(entry.edition_id, entry);
    }
    return map;
  }, [query.data]);

  const bookEntryMap = useMemo(() => {
    const map = new Map<string, UserBookLibraryEntry>();
    for (const entry of query.data?.book_entries || []) {
      map.set(entry.book_id, entry);
    }
    return map;
  }, [query.data]);

  return {
    entryMap,
    bookEntryMap,
    lists: query.data?.lists || [],
    tags: query.data?.tags || [],
    goals: query.data?.goals || [],
    preferences: query.data?.preferences || {
      auto_fill_reading_dates: true,
      show_reading_stats_publicly: false,
    },
    isLoading: query.isLoading,
    isMigrationMissing: query.isError && isAccountMigrationMissingError(query.error),
  };
}

export function useMySavedSearches(userId?: string | null) {
  return useQuery({
    queryKey: ['my_saved_searches', userId],
    queryFn: fetchMySavedSearches,
    enabled: Boolean(userId),
    staleTime: 30 * 1000,
    retry: (count, err) => !isAccountMigrationMissingError(err) && count < 1,
  });
}

export function useMyEditHistory(userId?: string | null, enabled = true) {
  return useQuery({
    queryKey: ['my_edit_history', userId],
    queryFn: () => fetchMyEditHistory(50, 0),
    enabled: Boolean(userId) && enabled,
    staleTime: 30 * 1000,
    retry: (count, err) => !isAccountMigrationMissingError(err) && count < 1,
  });
}

export function useMyContactRequests(userId?: string | null, enabled = true) {
  return useQuery({
    queryKey: ['my_contact_requests', userId],
    queryFn: fetchMyContactRequests,
    enabled: Boolean(userId) && enabled,
    staleTime: 20 * 1000,
    retry: (count, err) => !isAccountMigrationMissingError(err) && count < 1,
  });
}

export function usePersonContactStatus(
  personName: string,
  role?: 'playwright' | 'translator' | 'director' | null,
  enabled = true
) {
  return useQuery({
    queryKey: ['person_contact_status', role || 'unified', personName],
    queryFn: () => fetchPersonContactStatus(personName, role),
    enabled: Boolean(personName) && enabled,
    staleTime: 60 * 1000,
    retry: false,
  });
}

export function useEditionContactStatus(editionId?: string | null, enabled = true) {
  return useQuery({
    queryKey: ['edition_contact_status', editionId],
    queryFn: () => fetchEditionContactStatus(editionId || ''),
    enabled: Boolean(editionId) && enabled,
    staleTime: 60 * 1000,
    retry: false,
  });
}

export function useEditionHolders(editionId?: string | null, userId?: string | null, enabled = true) {
  return useQuery({
    queryKey: ['edition_holders', editionId, userId || 'anon'],
    queryFn: () => fetchEditionHolders(editionId || ''),
    enabled: Boolean(editionId) && enabled,
    staleTime: 30 * 1000,
    retry: false,
  });
}

export function usePublicReadingProfile(
  params: { userId?: string | null; personName?: string | null },
  enabled = true
) {
  const keyPart = params.userId
    ? `user:${params.userId}`
    : params.personName
      ? `person:${params.personName}`
      : 'none';
  return useQuery({
    queryKey: ['public_reading_profile', keyPart],
    queryFn: () => fetchPublicReadingProfile(params),
    enabled: enabled && Boolean(params.userId || params.personName),
    staleTime: 60 * 1000,
    retry: false,
  });
}
