import { useMemo } from 'react';
import { useQuery, useQueryClient, keepPreviousData } from '@tanstack/react-query';
import {
  useLibraryEntryMap,
  usePersonContactStatus,
  usePublicReadingProfile,
} from '../../hooks/useUserAccount';
import { computeLibraryAnalytics } from '../../utils/libraryAnalytics';
import {
  fetchLegacyPersonBioProfile,
  fetchPersonEditions,
  fetchUnifiedPersonProfile,
} from './personProfileQueries';
import { getPersonRoleLabel } from '../../constants/editionConstants';
import { formatPersianNumber, formatPersianYear } from '../../utils/bilingual';
import { normalizeFarsi, sanitizeUrl } from '../../utils/textUtils';
import { invalidateCatalogQueries, invalidateModerationQueries } from '../../utils/cacheInvalidation';
import type {
  Edition,
  PersonProfile,
  PersonRole,
  SortOption,
} from '../../types';

export type ProfileRoleTab = 'all' | PersonRole;

export interface UsePersonProfileDataOptions {
  personName: string;
  resolvedInitialRole: ProfileRoleTab;
  selectedRoleTab: ProfileRoleTab;
  sortBy: SortOption;
  userId?: string;
  canModerate: boolean;
}

export function usePersonProfileData({
  personName,
  resolvedInitialRole,
  selectedRoleTab,
  sortBy,
  userId,
  canModerate,
}: UsePersonProfileDataOptions) {
  const queryClient = useQueryClient();
  const personNorm = normalizeFarsi(personName);

  // 1. Unified profile RPC (gracefully returns null if migration hasn't been pushed yet)
  const unifiedQuery = useQuery({
    queryKey: ['person_unified_profile', personNorm],
    queryFn: () => fetchUnifiedPersonProfile(personName),
    enabled: Boolean(personName),
    staleTime: 30 * 1000,
  });

  const unifiedData = unifiedQuery.data ?? null;
  const unifiedLoaded = !unifiedQuery.isLoading;
  const canonicalPersonName =
    unifiedData?.canonical_person_name || unifiedData?.person_name || personName;
  const canonicalNorm = normalizeFarsi(canonicalPersonName);
  const resolvedFromAlias = unifiedData?.resolved_from_alias || null;

  // 2. Fetch playwright & translator editions (parallel so both roles work even pre-migration)
  const shouldFetchPlaywright =
    Boolean(canonicalPersonName) &&
    (unifiedData === null ||
      unifiedData.counts.playwright_editions > 0 ||
      resolvedInitialRole === 'playwright');

  const shouldFetchTranslator =
    Boolean(canonicalPersonName) &&
    (unifiedData === null ||
      unifiedData.counts.translator_editions > 0 ||
      resolvedInitialRole === 'translator');

  const playwrightQuery = useQuery({
    queryKey: ['person_profile', 'playwright', canonicalNorm, sortBy],
    queryFn: () => fetchPersonEditions('playwright', canonicalPersonName, sortBy),
    enabled: shouldFetchPlaywright,
    placeholderData: keepPreviousData,
    staleTime: 30 * 1000,
  });

  const translatorQuery = useQuery({
    queryKey: ['person_profile', 'translator', canonicalNorm, sortBy],
    queryFn: () => fetchPersonEditions('translator', canonicalPersonName, sortBy),
    enabled: shouldFetchTranslator,
    placeholderData: keepPreviousData,
    staleTime: 30 * 1000,
  });

  // 3. Fallback bio & contact status if unified RPC is unavailable (pre-migration)
  const legacyBioQuery = useQuery({
    queryKey: ['person_bio_profile', 'unified', canonicalNorm],
    queryFn: () => fetchLegacyPersonBioProfile(canonicalPersonName),
    enabled: Boolean(canonicalPersonName) && unifiedLoaded && unifiedData === null,
    staleTime: 60 * 1000,
  });

  const fallbackContactQuery = usePersonContactStatus(
    canonicalPersonName,
    resolvedInitialRole === 'all' ? 'playwright' : resolvedInitialRole,
    Boolean(canonicalPersonName) && unifiedLoaded && unifiedData === null
  );

  const {
    entryMap: libraryEntryMap,
    lists: libraryLists,
    tags: libraryTags,
    preferences: libraryPreferences,
  } = useLibraryEntryMap(userId);

  const playwrightResults = useMemo(
    () => playwrightQuery.data?.results || [],
    [playwrightQuery.data]
  );
  const translatorResults = useMemo(
    () => translatorQuery.data?.results || [],
    [translatorQuery.data]
  );
  const directedProductions = useMemo(
    () => unifiedData?.directed_productions || [],
    [unifiedData]
  );

  const bioProfile: PersonProfile | null = unifiedData?.bio_profile ?? legacyBioQuery.data ?? null;
  const contactStatus = unifiedData?.contact_status ?? fallbackContactQuery.data ?? null;
  const isVerifiedSelfOwner = Boolean(
    !canModerate && (unifiedData?.can_self_edit || contactStatus?.is_self)
  );
  const canEditDirectly = Boolean(canModerate || isVerifiedSelfOwner);
  const canSuggestProfileEdit = Boolean(userId && !canEditDirectly);

  const publicReadingQuery = usePublicReadingProfile(
    { personName: canonicalPersonName },
    Boolean(canonicalPersonName) && Boolean(contactStatus?.is_claimed)
  );

  const publicReadingSummary = useMemo(() => {
    const res = publicReadingQuery.data;
    if (!res?.is_public || !res.reader) return null;
    const allTime = computeLibraryAnalytics(res.entries || [], res.goals || [], 'all');
    const thisYear = computeLibraryAnalytics(
      res.entries || [],
      res.goals || [],
      allTime.currentSolarYear
    );
    return {
      userId: res.reader.user_id,
      allTime,
      thisYear,
    };
  }, [publicReadingQuery.data]);

  // Determine all active roles this person holds across the catalog
  const activeRoles = useMemo<PersonRole[]>(() => {
    const roles: PersonRole[] = [];
    const hasPw =
      playwrightResults.length > 0 ||
      Boolean(unifiedData?.roles?.includes('playwright')) ||
      (unifiedData?.counts?.playwright_editions ?? 0) > 0;
    const hasTr =
      translatorResults.length > 0 ||
      Boolean(unifiedData?.roles?.includes('translator')) ||
      (unifiedData?.counts?.translator_editions ?? 0) > 0;
    const hasDir =
      directedProductions.length > 0 ||
      Boolean(unifiedData?.roles?.includes('director')) ||
      (unifiedData?.counts?.director_productions ?? 0) > 0;

    if (hasPw) roles.push('playwright');
    if (hasTr) roles.push('translator');
    if (hasDir) roles.push('director');

    if (roles.length === 0 && resolvedInitialRole !== 'all') {
      roles.push(resolvedInitialRole);
    }
    return roles;
  }, [
    playwrightResults.length,
    translatorResults.length,
    directedProductions.length,
    unifiedData,
    resolvedInitialRole,
  ]);

  const activeRolesLabel = useMemo(() => {
    if (activeRoles.length === 0) return 'پدیدآورنده';
    return activeRoles.map((r) => getPersonRoleLabel(r)).join(' · ');
  }, [activeRoles]);

  // Effective tab: if the user landed on a specific role URL that has no items while other roles do, fall back cleanly to 'all'
  const effectiveRoleTab: ProfileRoleTab = useMemo(() => {
    if (selectedRoleTab === 'all') return 'all';
    if (activeRoles.length === 0) return selectedRoleTab;
    if (activeRoles.includes(selectedRoleTab)) return selectedRoleTab;
    return activeRoles.length > 1 ? 'all' : activeRoles[0];
  }, [selectedRoleTab, activeRoles]);

  // Combined deduplicated editions for 'all' view
  const combinedEditions = useMemo<Edition[]>(() => {
    const map = new Map<string, Edition>();
    for (const ed of playwrightResults) {
      map.set(ed.id, ed);
    }
    for (const ed of translatorResults) {
      if (!map.has(ed.id)) {
        map.set(ed.id, ed);
      }
    }
    return [...map.values()];
  }, [playwrightResults, translatorResults]);

  const activeEditions = useMemo<Edition[]>(() => {
    if (effectiveRoleTab === 'playwright') return playwrightResults;
    if (effectiveRoleTab === 'translator') return translatorResults;
    if (effectiveRoleTab === 'director') return [];
    return combinedEditions;
  }, [effectiveRoleTab, playwrightResults, translatorResults, combinedEditions]);

  const showEditionsSection =
    effectiveRoleTab === 'playwright' ||
    effectiveRoleTab === 'translator' ||
    (effectiveRoleTab === 'all' &&
      (combinedEditions.length > 0 || directedProductions.length === 0));

  const showDirectedSection =
    (effectiveRoleTab === 'director' || effectiveRoleTab === 'all') &&
    directedProductions.length > 0;

  const isLoading =
    unifiedQuery.isLoading ||
    (shouldFetchPlaywright && playwrightQuery.isLoading) ||
    (shouldFetchTranslator && translatorQuery.isLoading);

  const error = playwrightQuery.error || translatorQuery.error || unifiedQuery.error;

  const primaryRoleForActions: PersonRole =
    contactStatus?.claimed_role || activeRoles[0] || 'playwright';

  const latinNames = useMemo(() => {
    const set = new Set<string>(unifiedData?.latin_names || []);
    for (const ed of playwrightResults) {
      const list = ed.works?.playwright_fa || [];
      const lats = ed.works?.playwright_latin || [];
      const idx = list.findIndex((p) => normalizeFarsi(p) === canonicalNorm);
      if (idx !== -1 && lats[idx]) set.add(lats[idx]);
      else if (list.length === 1 && lats[0]) set.add(lats[0]);
    }
    for (const ed of translatorResults) {
      const list = ed.translator_fa || [];
      const lats = ed.translator_latin || [];
      const idx = list.findIndex((p) => normalizeFarsi(p) === canonicalNorm);
      if (idx !== -1 && lats[idx]) set.add(lats[idx]);
      else if (list.length === 1 && lats[0]) set.add(lats[0]);
    }
    return [...set];
  }, [unifiedData?.latin_names, playwrightResults, translatorResults, canonicalNorm]);

  const displayLatinName =
    bioProfile?.latin_name || (latinNames.length > 0 ? latinNames.join(', ') : '');
  const formatLifespanYear = (raw: string | number | null | undefined): string => {
    if (raw === null || raw === undefined) return '';
    if (typeof raw === 'number') return formatPersianYear(raw);
    const trimmed = String(raw).trim();
    if (!trimmed) return '';
    return trimmed.replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[Number(d)] ?? d);
  };

  const formattedBirthYear = formatLifespanYear(bioProfile?.birth_year);
  const formattedDeathYear = formatLifespanYear(bioProfile?.death_year);
  const lifespanText =
    formattedBirthYear || formattedDeathYear
      ? formattedDeathYear
        ? `${formattedBirthYear || '؟'} – ${formattedDeathYear}`
        : `تولد: ${formattedBirthYear}`
      : null;

  const safeWikiUrl = bioProfile?.wikipedia_url
    ? sanitizeUrl(bioProfile.wikipedia_url)
    : 'about:blank';
  const safeWebsiteUrl = bioProfile?.website_url
    ? sanitizeUrl(bioProfile.website_url)
    : 'about:blank';
  const safeSocialLinks = Array.isArray(bioProfile?.social_links)
    ? bioProfile.social_links
        .map((item) => ({
          label: item.label?.trim() || 'پیوند',
          url: sanitizeUrl(item.url || ''),
        }))
        .filter((item) => item.url !== 'about:blank')
    : [];
  const personAliases = Array.isArray(bioProfile?.aliases)
    ? bioProfile.aliases.filter((a) => a.trim())
    : [];
  const hasBioContent = Boolean(
    bioProfile?.bio ||
      lifespanText ||
      bioProfile?.nationality ||
      bioProfile?.awards ||
      personAliases.length > 0 ||
      safeWikiUrl !== 'about:blank' ||
      safeWebsiteUrl !== 'about:blank' ||
      safeSocialLinks.length > 0
  );

  const playwrightWorksCount = useMemo(
    () =>
      Math.max(
        new Set(playwrightResults.map((r) => r.work_id).filter(Boolean)).size,
        unifiedData?.counts?.playwright_works || 0
      ),
    [playwrightResults, unifiedData?.counts?.playwright_works]
  );

  const playwrightEditionsCount = Math.max(
    playwrightResults.length,
    unifiedData?.counts?.playwright_editions || 0
  );
  const translatorEditionsCount = Math.max(
    translatorResults.length,
    unifiedData?.counts?.translator_editions || 0
  );
  const directorProductionsCount = Math.max(
    directedProductions.length,
    unifiedData?.counts?.director_productions || 0
  );

  // Header summary counts across all roles (zero-pill typographic strip)
  const headerStats = useMemo(() => {
    const parts: string[] = [];
    if (playwrightEditionsCount > 0) {
      parts.push(
        playwrightWorksCount > 0 && playwrightWorksCount !== playwrightEditionsCount
          ? `${formatPersianNumber(playwrightWorksCount)} نمایشنامه تألیفی (${formatPersianNumber(playwrightEditionsCount)} نسخه)`
          : `${formatPersianNumber(playwrightEditionsCount)} نمایشنامه تألیفی`
      );
    }
    if (translatorEditionsCount > 0) {
      parts.push(`${formatPersianNumber(translatorEditionsCount)} ترجمه`);
    }
    if (directorProductionsCount > 0) {
      parts.push(`${formatPersianNumber(directorProductionsCount)} کارگردانی`);
    }
    return parts;
  }, [
    playwrightWorksCount,
    playwrightEditionsCount,
    translatorEditionsCount,
    directorProductionsCount,
  ]);

  const roleTabCounts = useMemo(
    () => ({
      all: combinedEditions.length + directedProductions.length,
      playwright: playwrightEditionsCount,
      translator: translatorEditionsCount,
      director: directorProductionsCount,
    }),
    [
      combinedEditions.length,
      directedProductions.length,
      playwrightEditionsCount,
      translatorEditionsCount,
      directorProductionsCount,
    ]
  );

  const mergeCounts = useMemo(
    () => ({
      playwrightWorks: playwrightWorksCount,
      translatorEditions: translatorEditionsCount,
      directorProductions: directorProductionsCount,
    }),
    [playwrightWorksCount, translatorEditionsCount, directorProductionsCount]
  );

  const defaultLinkWorkRole: 'playwright' | 'translator' =
    effectiveRoleTab === 'translator' ||
    (effectiveRoleTab === 'all' &&
      !activeRoles.includes('playwright') &&
      activeRoles.includes('translator'))
      ? 'translator'
      : 'playwright';

  const advancedSearchUrl = useMemo(() => {
    if (effectiveRoleTab === 'translator') return `/works?tr=${encodeURIComponent(canonicalPersonName)}`;
    if (effectiveRoleTab === 'director') {
      return `/works?view=productions&dir=${encodeURIComponent(canonicalPersonName)}`;
    }
    if (effectiveRoleTab === 'playwright') return `/works?pw=${encodeURIComponent(canonicalPersonName)}`;
    if (activeRoles.includes('playwright')) return `/works?pw=${encodeURIComponent(canonicalPersonName)}`;
    if (activeRoles.includes('translator')) return `/works?tr=${encodeURIComponent(canonicalPersonName)}`;
    if (activeRoles.includes('director')) {
      return `/works?view=productions&dir=${encodeURIComponent(canonicalPersonName)}`;
    }
    return `/works?q=${encodeURIComponent(canonicalPersonName)}`;
  }, [effectiveRoleTab, activeRoles, canonicalPersonName]);

  const quickSubmitUrl = useMemo(() => {
    const params = new URLSearchParams();
    params.set('person', canonicalPersonName);
    const primaryLatin = (bioProfile?.latin_name || latinNames[0] || '').trim();
    if (primaryLatin) params.set('personLatin', primaryLatin);
    params.set('personRole', defaultLinkWorkRole);
    return `/submit?${params.toString()}`;
  }, [canonicalPersonName, bioProfile?.latin_name, latinNames, defaultLinkWorkRole]);

  const refreshProfile = () => {
    invalidateCatalogQueries(queryClient);
    invalidateModerationQueries(queryClient);
    queryClient.invalidateQueries({ queryKey: ['person_unified_profile'] });
    queryClient.invalidateQueries({ queryKey: ['person_bio_profile'] });
    queryClient.invalidateQueries({ queryKey: ['person_profile'] });
  };

  const handleRefetchAll = () => {
    void unifiedQuery.refetch();
    if (shouldFetchPlaywright) void playwrightQuery.refetch();
    if (shouldFetchTranslator) void translatorQuery.refetch();
  };

  return {
    canonicalPersonName,
    resolvedFromAlias,
    playwrightResults,
    translatorResults,
    directedProductions,
    combinedEditions,
    activeEditions,
    showEditionsSection,
    showDirectedSection,
    bioProfile,
    contactStatus,
    isVerifiedSelfOwner,
    canEditDirectly,
    canSuggestProfileEdit,
    publicReadingSummary,
    activeRoles,
    activeRolesLabel,
    effectiveRoleTab,
    roleTabCounts,
    mergeCounts,
    defaultLinkWorkRole,
    isLoading,
    error,
    primaryRoleForActions,
    latinNames,
    displayLatinName,
    lifespanText,
    safeWikiUrl,
    safeWebsiteUrl,
    safeSocialLinks,
    personAliases,
    hasBioContent,
    headerStats,
    advancedSearchUrl,
    quickSubmitUrl,
    libraryEntryMap,
    libraryLists,
    libraryTags,
    libraryPreferences,
    refreshProfile,
    handleRefetchAll,
  };
}
