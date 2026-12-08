import { useState, useMemo, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '../lib/supabase';
import { normalizeFarsi } from '../utils/textUtils';
import { useDebouncedValue } from './useDebouncedValue';
import type { DuplicateMatch, LockedFieldsMap } from '../types';

export type DuplicateMode = 'complete' | 'new_edition' | null;

async function fetchDuplicateMatches(titleQuery: string): Promise<DuplicateMatch[]> {
  if (!supabase) return [];

  const normalizedTitle = normalizeFarsi(titleQuery);
  if (!normalizedTitle) return [];

  const { data, error } = await supabase.rpc('search_duplicates', {
    title_query: normalizedTitle,
  });

  if (error) throw error;

  return ((data || []) as Array<Record<string, unknown>>).map((row) => ({
    id: row.id as string,
    title_fa: row.title_fa as string,
    publisher: (row.publisher as string | null) ?? null,
    publication_status: (row.publication_status as string) || 'published',
    publication_year_solar: (row.publication_year_solar as number | null) ?? null,
    publication_year_gregorian: (row.publication_year_gregorian as number | null) ?? null,
    original_year: (row.original_year as number | null) ?? null,
    original_year_calendar: (row.original_year_calendar as DuplicateMatch['original_year_calendar']) ?? null,
    page_count: (row.page_count as number | null) ?? null,
    isbn: (row.isbn as string | null) ?? null,
    synopsis: (row.synopsis as string | null) ?? null,
    cast_men: (row.cast_men as number | null) ?? null,
    cast_women: (row.cast_women as number | null) ?? null,
    cast_nonspecific: (row.cast_nonspecific as number | null) ?? null,
    cast_total: (row.cast_total as number | null) ?? null,
    duration_minutes: (row.duration_minutes as number | null) ?? null,
    cast_age_groups: (row.cast_age_groups as string[]) || [],
    is_in_collection: Boolean(row.is_in_collection),
    collection_title: (row.collection_title as string | null) ?? null,
    translator_fa: (row.translator_fa as string[]) || [],
    work_id: row.work_id as string,
    works: {
      id: row.work_id as string,
      playwright_fa: (row.work_playwright_fa as string[]) || [],
      playwright_latin: (row.work_playwright_latin as string[]) || [],
      original_title: (row.work_original_title as string | null) ?? null,
      title_en: (row.work_title_en as string | null) ?? null,
      source_language: (row.work_source_language as string) || 'fa',
      alternative_titles: (row.work_alternative_titles as string[]) || [],
    },
    edition_tags: (row.edition_tags as DuplicateMatch['edition_tags']) || [],
    external_references: (row.external_references as DuplicateMatch['external_references']) || [],
  }));
}

export function useDuplicateDetection(watchedTitle?: string) {
  const normalizedTitle = useMemo(() => normalizeFarsi(watchedTitle || ''), [watchedTitle]);
  const debouncedTitle = useDebouncedValue(normalizedTitle, 350);
  const shouldSearch = debouncedTitle.length >= 3 && Boolean(supabase);

  const { data: duplicateMatches = [], isFetching: isCheckingDuplicate } = useQuery({
    queryKey: ['duplicate_detection', debouncedTitle],
    queryFn: () => fetchDuplicateMatches(debouncedTitle),
    enabled: shouldSearch,
    staleTime: 5 * 60 * 1000,
    placeholderData: [],
  });

  const [selectedMergeTarget, setSelectedMergeTarget] = useState<DuplicateMatch | null>(null);
  const [isCompletingDuplicate, setIsCompletingDuplicate] = useState<boolean>(false);
  const [isNewEdition, setIsNewEdition] = useState<boolean>(false);
  const [lockedFields, setLockedFields] = useState<LockedFieldsMap>({});

  useEffect(() => {
    if (!shouldSearch) {
      setSelectedMergeTarget(null);
      setIsCompletingDuplicate(false);
      setIsNewEdition(false);
      setLockedFields({});
      return;
    }

    if (selectedMergeTarget) {
      const stillPresent = duplicateMatches.some((m) => m.id === selectedMergeTarget.id);
      if (!stillPresent) {
        setSelectedMergeTarget(null);
        setIsCompletingDuplicate(false);
        setIsNewEdition(false);
        setLockedFields({});
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [duplicateMatches, shouldSearch]);

  const handleModeChange = (mode: DuplicateMode) => {
    if (mode === 'complete') {
      setIsCompletingDuplicate(true);
      setIsNewEdition(false);
    } else if (mode === 'new_edition') {
      setIsCompletingDuplicate(false);
      setIsNewEdition(true);
    } else {
      setIsCompletingDuplicate(false);
      setIsNewEdition(false);
      setLockedFields({});
    }
  };

  const handleSelectMatch = (match: DuplicateMatch | null) => {
    setSelectedMergeTarget(match);
    if (!match) {
      setIsCompletingDuplicate(false);
      setIsNewEdition(false);
      setLockedFields({});
    }
  };

  const resetDuplicateState = () => {
    setSelectedMergeTarget(null);
    setIsCompletingDuplicate(false);
    setIsNewEdition(false);
    setLockedFields({});
  };

  return {
    duplicateMatches,
    selectedMergeTarget,
    isCompletingDuplicate,
    isNewEdition,
    isCheckingDuplicate,
    lockedFields,
    setLockedFields,
    handleSelectMatch,
    handleModeChange,
    resetDuplicateState,
  };
}
