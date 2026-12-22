import { useQuery } from '@tanstack/react-query';
import { fetchHomeCatalogStats } from './useHomeCatalogMeta';
import { defaultFilters, fetchSearchResults } from './useSearch';
import { fetchBooksPage, getBookDetail } from './useSearchBooks';
import { fetchCuratedLists, fetchCuratedListDetail, type CuratedList } from '../utils/curatedLists';
import { fetchWorkEditionsForComparison, type ComparisonEditionRow } from '../utils/workEditions';
import {
  fetchPersonEditions,
  fetchUnifiedPersonProfile,
} from '../components/people/personProfileQueries';
import type { CatalogStats } from '../components/stats/StatsView';
import type { Book, Edition, UnifiedPersonProfile } from '../types';

export interface GuideCreatorWork {
  id: string;
  title: string;
  role: 'playwright' | 'translator' | 'director';
  roleLabel: string;
  meta: string;
  to: string;
}

export interface GuideCreatorShowcase {
  name: string;
  rolesSummary: string;
  counts: {
    all: number;
    playwright: number;
    translator: number;
    director: number;
  };
  works: GuideCreatorWork[];
}

export interface GuideExploreCollection {
  id: string;
  kind: 'publisher' | 'list';
  title: string;
  count: number;
  to: string;
  plays: Array<{
    id: string;
    title: string;
    subtitle: string;
    to: string;
  }>;
}

export interface GuideCatalogData {
  searchPool: Edition[];
  sampleQueries: string[];
  featuredWork: {
    edition: Edition;
    editions: ComparisonEditionRow[];
  } | null;
  featuredAnthology: Book | null;
  featuredCreator: GuideCreatorShowcase | null;
  exploreCollections: GuideExploreCollection[];
  stats: CatalogStats | null;
  libraryPlay: Edition | null;
  lendingPlay: Edition | null;
  phase1Play: Edition | null;
  phase2Play: Edition | null;
  phase2IsStagedUnpublished: boolean;
  phase3Play: Edition | null;
}

function dedupeEditions(editions: Edition[]): Edition[] {
  const seen = new Set<string>();
  const out: Edition[] = [];
  for (const ed of editions) {
    if (!ed?.id || seen.has(ed.id)) continue;
    seen.add(ed.id);
    out.push(ed);
  }
  return out;
}

function formatEditionAuthor(ed: Edition): string {
  const names = ed.works?.playwright_fa?.filter(Boolean) ?? [];
  return names.join('، ');
}

function formatEditionSubtitle(ed: Edition): string {
  const parts: string[] = [];
  const author = formatEditionAuthor(ed);
  if (author) parts.push(author);
  const translator = ed.translator_fa?.filter(Boolean).join('، ');
  if (translator) parts.push(`ترجمهٔ ${translator}`);
  if (ed.publisher) parts.push(ed.publisher);
  return parts.join(' · ');
}

async function fetchFeaturedCreator(
  stats: CatalogStats | null,
  fallbackPlay: Edition | null
): Promise<GuideCreatorShowcase | null> {
  const topPlaywrights = (stats?.top_playwrights ?? []).map((p) => p.label).filter(Boolean);
  const topTranslators = (stats?.top_translators ?? []).map((t) => t.label).filter(Boolean);

  // Build a deduplicated candidate pool of real top creators from the live database,
  // prioritizing anyone appearing in both lists, then top translators & top playwrights.
  const translatorSet = new Set(topTranslators);
  const overlap = topPlaywrights.filter((name) => translatorSet.has(name));
  const candidatePool = Array.from(
    new Set([
      ...overlap,
      ...topTranslators.slice(0, 5),
      ...topPlaywrights.slice(0, 5),
      ...(fallbackPlay?.works?.playwright_fa?.[0] ? [fallbackPlay.works.playwright_fa[0]] : []),
    ])
  ).slice(0, 8);

  if (candidatePool.length === 0) return null;

  // Probe unified profiles in parallel to pick a real creator with >= 2 roles in the DB
  const profiles = await Promise.all(
    candidatePool.map((name) =>
      fetchUnifiedPersonProfile(name)
        .then((profile) => ({ name, profile }))
        .catch(() => ({ name, profile: null as UnifiedPersonProfile | null }))
    )
  );

  const countRoles = (p: UnifiedPersonProfile | null): number => {
    if (!p?.counts) return 0;
    let roles = 0;
    if (p.counts.playwright_editions > 0) roles += 1;
    if (p.counts.translator_editions > 0) roles += 1;
    if (p.counts.director_productions > 0) roles += 1;
    return roles;
  };

  const bestEntry =
    profiles.find((entry) => countRoles(entry.profile) >= 3) ||
    profiles.find((entry) => countRoles(entry.profile) >= 2) ||
    profiles.find((entry) => countRoles(entry.profile) >= 1) ||
    profiles[0];

  const candidateName = bestEntry.name;
  const unified = bestEntry.profile;
  const canonicalName = unified?.canonical_person_name || unified?.person_name || candidateName;

  const [pwRes, trRes] = await Promise.all([
    fetchPersonEditions('playwright', canonicalName, 'newest').catch(() => ({
      results: [] as Edition[],
      totalCount: 0,
    })),
    fetchPersonEditions('translator', canonicalName, 'newest').catch(() => ({
      results: [] as Edition[],
      totalCount: 0,
    })),
  ]);

  const dedupeByWork = (list: Edition[]): Edition[] => {
    const seen = new Set<string>();
    const out: Edition[] = [];
    for (const ed of list) {
      const key = ed.work_id || ed.title_fa;
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(ed);
    }
    return out;
  };

  const works: GuideCreatorWork[] = [];

  for (const ed of dedupeByWork(pwRes.results).slice(0, 2)) {
    works.push({
      id: `pw-${ed.id}`,
      title: ed.title_fa,
      role: 'playwright',
      roleLabel: 'نمایشنامه‌نویس',
      meta: [ed.publisher, ed.publication_year_solar ? String(ed.publication_year_solar) : null]
        .filter(Boolean)
        .join(' · '),
      to: `/play/${ed.id}`,
    });
  }

  for (const ed of dedupeByWork(trRes.results).slice(0, 2)) {
    works.push({
      id: `tr-${ed.id}`,
      title: ed.title_fa,
      role: 'translator',
      roleLabel: 'مترجم',
      meta: [formatEditionAuthor(ed), ed.publisher].filter(Boolean).join(' · '),
      to: `/play/${ed.id}`,
    });
  }

  const directed = unified?.directed_productions ?? [];
  for (const prod of directed.slice(0, 2)) {
    const title = prod.title_fa || 'اجرای صحنه‌ای';
    works.push({
      id: `dir-${prod.id}`,
      title,
      role: 'director',
      roleLabel: 'کارگردان',
      meta: [prod.venue, prod.city, prod.year_solar ? String(prod.year_solar) : null]
        .filter(Boolean)
        .join(' · '),
      to: prod.edition_id ? `/play/${prod.edition_id}` : `/person/${encodeURIComponent(canonicalName)}`,
    });
  }

  const playwrightCount = unified?.counts?.playwright_editions ?? pwRes.totalCount;
  const translatorCount = unified?.counts?.translator_editions ?? trRes.totalCount;
  const directorCount = unified?.counts?.director_productions ?? directed.length;

  const activeRoles: string[] = [];
  if (playwrightCount > 0) activeRoles.push('نمایشنامه‌نویس');
  if (translatorCount > 0) activeRoles.push('مترجم');
  if (directorCount > 0) activeRoles.push('کارگردان');

  return {
    name: canonicalName,
    rolesSummary: activeRoles.join(' · ') || 'پدیدآورنده',
    counts: {
      all: playwrightCount + translatorCount + directorCount,
      playwright: playwrightCount,
      translator: translatorCount,
      director: directorCount,
    },
    works,
  };
}

async function fetchExploreCollections(
  stats: CatalogStats | null,
  curatedLists: CuratedList[],
  monologues: Edition[],
  smallCast: Edition[]
): Promise<GuideExploreCollection[]> {
  const collections: GuideExploreCollection[] = [];

  // 1. Real top publisher catalog
  const topPub = stats?.top_publishers?.[0];
  if (topPub?.label) {
    const pubRes = await fetchSearchResults({
      searchTerm: '',
      searchScope: 'all',
      filters: { ...defaultFilters, publishers: [topPub.label] },
      page: 1,
      pageSize: 4,
      sortBy: 'newest',
      groupByWork: true,
    }).catch(() => ({ results: [] as Edition[], totalCount: 0 }));

    if (pubRes.results.length > 0) {
      collections.push({
        id: `pub-${topPub.label}`,
        kind: 'publisher',
        title: `کاتالوگ ${topPub.label}`,
        count: topPub.count || pubRes.totalCount,
        to: `/publishers/${encodeURIComponent(topPub.label)}`,
        plays: pubRes.results.slice(0, 3).map((ed) => ({
          id: ed.id,
          title: ed.title_fa,
          subtitle: formatEditionSubtitle(ed),
          to: `/play/${ed.id}`,
        })),
      });
    }
  }

  // 2. Real curated lists from the database
  const pickedLists = curatedLists.slice(0, 2);
  for (const list of pickedLists) {
    let previewPlays: Array<{ id: string; title: string; subtitle: string; to: string }> = [];
    let count = list.item_count;

    if (list.list_type === 'editorial') {
      const detail = await fetchCuratedListDetail(list.slug).catch(() => null);
      const items = detail?.items ?? [];
      if (items.length > 0) {
        count = items.length;
        previewPlays = items.slice(0, 3).map((item) => ({
          id: item.edition.id,
          title: item.edition.title_fa,
          subtitle: formatEditionSubtitle(item.edition),
          to: `/play/${item.edition.id}`,
        }));
      }
    } else {
      const fp = list.filter_params || {};
      const listFilters = {
        ...defaultFilters,
        sourceType: fp.src || 'all',
        monologueOnly: fp.mono === '1',
        castMin: fp.cmin || '',
        castMax: fp.cmax || '',
        yearMin: fp.ymin || '',
        yearMax: fp.ymax || '',
        writtenYearMin: fp.wymin || '',
        writtenYearMax: fp.wymax || '',
        writtenYearCalendar: fp.wycal || 'gregorian',
        multipleEditionsOnly: fp.multi === '1',
        hasProductions: fp.prod === '1',
      };
      const res = await fetchSearchResults({
        searchTerm: fp.q || '',
        searchScope: fp.scope || 'all',
        filters: listFilters,
        page: 1,
        pageSize: 3,
        sortBy: fp.sort || 'newest',
        groupByWork: fp.grouped !== '0',
      }).catch(() => ({ results: [] as Edition[], totalCount: 0 }));

      count = res.totalCount || count;
      previewPlays = res.results.slice(0, 3).map((ed) => ({
        id: ed.id,
        title: ed.title_fa,
        subtitle: formatEditionSubtitle(ed),
        to: `/play/${ed.id}`,
      }));
    }

    if (previewPlays.length === 0) {
      const fallback = list.filter_params?.mono === '1' ? monologues : smallCast;
      previewPlays = fallback.slice(0, 3).map((ed) => ({
        id: ed.id,
        title: ed.title_fa,
        subtitle: formatEditionSubtitle(ed),
        to: `/play/${ed.id}`,
      }));
    }

    if (previewPlays.length > 0) {
      collections.push({
        id: `list-${list.slug}`,
        kind: 'list',
        title: list.title,
        count,
        to: `/lists/${list.slug}`,
        plays: previewPlays,
      });
    }
  }

  return collections;
}

export async function fetchGuideCatalogData(): Promise<GuideCatalogData> {
  const [
    stats,
    multiRes,
    smallCastRes,
    monologueRes,
    booksRes,
    curatedRes,
    stagedUnpubRes,
    withProdsRes,
    unproducedRes,
  ] = await Promise.all([
    fetchHomeCatalogStats().catch(() => null),
    fetchSearchResults({
      searchTerm: '',
      searchScope: 'all',
      filters: { ...defaultFilters, multipleEditionsOnly: true },
      page: 1,
      pageSize: 8,
      sortBy: 'newest',
      groupByWork: true,
    }).catch(() => ({ results: [] as Edition[], totalCount: 0 })),
    fetchSearchResults({
      searchTerm: '',
      searchScope: 'all',
      filters: { ...defaultFilters, castMax: '5' },
      page: 1,
      pageSize: 6,
      sortBy: 'newest',
      groupByWork: true,
    }).catch(() => ({ results: [] as Edition[], totalCount: 0 })),
    fetchSearchResults({
      searchTerm: '',
      searchScope: 'all',
      filters: { ...defaultFilters, monologueOnly: true },
      page: 1,
      pageSize: 4,
      sortBy: 'newest',
      groupByWork: true,
    }).catch(() => ({ results: [] as Edition[], totalCount: 0 })),
    fetchBooksPage({
      searchTerm: '',
      searchScope: 'all',
      filters: { ...defaultFilters, inCollection: true },
      page: 1,
      pageSize: 5,
      sortBy: 'newest',
    }).catch(() => ({ books: [] as Book[], totalCount: 0 })),
    fetchCuratedLists(false).catch(() => ({ lists: [] as CuratedList[], isFallback: true })),
    fetchSearchResults({
      searchTerm: '',
      searchScope: 'all',
      filters: { ...defaultFilters, status: 'staged_unpublished' },
      page: 1,
      pageSize: 3,
      sortBy: 'newest',
      groupByWork: false,
    }).catch(() => ({ results: [] as Edition[], totalCount: 0 })),
    fetchSearchResults({
      searchTerm: '',
      searchScope: 'all',
      filters: { ...defaultFilters, hasProductions: true },
      page: 1,
      pageSize: 3,
      sortBy: 'newest',
      groupByWork: false,
    }).catch(() => ({ results: [] as Edition[], totalCount: 0 })),
    fetchSearchResults({
      searchTerm: '',
      searchScope: 'all',
      filters: { ...defaultFilters, status: 'unproduced' },
      page: 1,
      pageSize: 3,
      sortBy: 'newest',
      groupByWork: false,
    }).catch(() => ({ results: [] as Edition[], totalCount: 0 })),
  ]);

  const searchPool = dedupeEditions([
    ...smallCastRes.results.slice(0, 3),
    ...multiRes.results.slice(0, 3),
    ...monologueRes.results.slice(0, 2),
  ]).slice(0, 6);

  // Pick a real multi-edition work with the richest metadata for Chapter 2
  const bestMulti =
    multiRes.results.find(
      (ed) =>
        (ed.work_edition_count ?? 0) >= 2 &&
        (ed.cast_total ?? 0) > 0 &&
        Boolean(ed.works?.playwright_fa?.length)
    ) ||
    multiRes.results[0] ||
    searchPool[0] ||
    null;

  // Pick a real anthology book with >= 2 plays
  const candidateBook =
    booksRes.books.find((b) => (b.play_count ?? 0) >= 2) || booksRes.books[0] || null;

  const [workEditions, fullBook, featuredCreator, exploreCollections] = await Promise.all([
    bestMulti?.work_id
      ? fetchWorkEditionsForComparison(bestMulti.work_id, {
          work: bestMulti.works,
          titleHint: bestMulti.title_fa,
        }).catch(() => [] as ComparisonEditionRow[])
      : Promise.resolve([] as ComparisonEditionRow[]),
    candidateBook?.id
      ? (candidateBook.plays && candidateBook.plays.length > 0
          ? Promise.resolve(candidateBook)
          : getBookDetail(candidateBook.id).catch(() => candidateBook))
      : Promise.resolve(null),
    fetchFeaturedCreator(stats, searchPool[0] || null),
    fetchExploreCollections(
      stats,
      curatedRes.lists,
      monologueRes.results,
      smallCastRes.results
    ),
  ]);

  // Build 3 authentic sample search queries strictly from the fetched records
  const queryCandidates: string[] = [];
  const firstAuthor = searchPool.find((ed) => ed.works?.playwright_fa?.[0])?.works?.playwright_fa?.[0];
  if (firstAuthor) queryCandidates.push(firstAuthor);
  if (bestMulti?.title_fa && !queryCandidates.includes(bestMulti.title_fa)) {
    queryCandidates.push(bestMulti.title_fa);
  }
  const monoTitle = monologueRes.results[0]?.title_fa;
  if (monoTitle && !queryCandidates.includes(monoTitle)) {
    queryCandidates.push(monoTitle);
  }
  for (const ed of searchPool) {
    if (queryCandidates.length >= 3) break;
    if (ed.title_fa && !queryCandidates.includes(ed.title_fa)) {
      queryCandidates.push(ed.title_fa);
    }
  }

  const publishedPool = searchPool.filter((ed) => ed.publication_status === 'published');
  const libraryPlay = publishedPool[0] || searchPool[0] || null;
  const lendingPlay =
    publishedPool.find((ed) => ed.id !== libraryPlay?.id) ||
    bestMulti ||
    libraryPlay;
  const phase1Play =
    publishedPool.find((ed) => ed.id !== libraryPlay?.id && ed.id !== lendingPlay?.id) ||
    lendingPlay ||
    libraryPlay;

  const hasStagedUnpub = stagedUnpubRes.results.length > 0;
  const phase2Play = hasStagedUnpub
    ? stagedUnpubRes.results[0]
    : withProdsRes.results[0] || null;

  const phase3Play = unproducedRes.results[0] || null;

  return {
    searchPool,
    sampleQueries: queryCandidates.slice(0, 3),
    featuredWork: bestMulti
      ? {
          edition: bestMulti,
          editions: workEditions,
        }
      : null,
    featuredAnthology: fullBook,
    featuredCreator,
    exploreCollections,
    stats,
    libraryPlay,
    lendingPlay,
    phase1Play,
    phase2Play,
    phase2IsStagedUnpublished: hasStagedUnpub,
    phase3Play,
  };
}

export function useGuideCatalogData() {
  return useQuery({
    queryKey: ['guide_catalog_showcase'],
    queryFn: fetchGuideCatalogData,
    staleTime: 10 * 60 * 1000,
    gcTime: 30 * 60 * 1000,
    retry: 1,
  });
}
