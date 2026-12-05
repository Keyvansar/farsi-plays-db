import { useState, useMemo, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '../lib/supabase';
import { normalizeFarsi } from '../utils/textUtils';
import type { DuplicateMatch, LockedFieldsMap } from '../types';

export type DuplicateMode = 'complete' | 'new_edition' | null;

async function fetchDuplicateMatches(titleQuery: string): Promise<DuplicateMatch[]> {
  if (!supabase) return [];

  const normalizedTitle = normalizeFarsi(titleQuery);

  const { data, error } = await supabase
    .from('farsi_editions')
    .select(`
      id,
      title_fa,
      publisher,
      publication_status,
      publication_year_solar,
      publication_year_gregorian,
      original_year,
      page_count,
      isbn,
      synopsis,
      cast_men,
      cast_women,
      cast_nonspecific,
      cast_total,
      duration_minutes,
      cast_age_groups,
      is_in_collection,
      collection_title,
      translator_fa,
      works!inner(id, playwright_fa, playwright_latin, original_title, title_en, source_language, alternative_titles),
      edition_tags(taxonomy_id, taxonomy(id, label_fa)),
      external_references(id, url, ref_type)
    `)
    .ilike('title_fa', `%${normalizedTitle}%`)
    .limit(3);

  if (error) throw error;
  return (data || []) as unknown as DuplicateMatch[];
}

export function useDuplicateDetection(watchedTitle?: string) {
  const normalizedTitle = useMemo(() => normalizeFarsi(watchedTitle || ''), [watchedTitle]);
  const shouldSearch = normalizedTitle.length >= 3 && Boolean(supabase);

  const { data: duplicateMatches = [], isFetching: isCheckingDuplicate } = useQuery({
    queryKey: ['duplicate_detection', normalizedTitle],
    queryFn: () => fetchDuplicateMatches(watchedTitle || ''),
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
