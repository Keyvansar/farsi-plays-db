import { useQuery } from '@tanstack/react-query';
import { supabase } from '../lib/supabase';
import type { CatalogStats } from '../components/stats/StatsView';

export type HomeSearchScope = 'works' | 'people' | 'publishers';

export interface RecentHomeSearch {
  term: string;
  scope: HomeSearchScope;
}

export interface LatestCatalogUpdate {
  latestCreatedAt: string | null;
  recentCount30d: number;
}

const RECENT_SEARCHES_KEY = 'fpdb_recent_searches';
const VISITED_HOME_KEY = 'fpdb_visited_home';
const GUIDE_WELCOME_SEEN_KEY = 'fpdb_guide_welcome_seen';
const MAX_RECENT_SEARCHES = 4;

function isValidScope(value: unknown): value is HomeSearchScope {
  return value === 'works' || value === 'people' || value === 'publishers';
}

export function loadRecentHomeSearches(): RecentHomeSearch[] {
  try {
    const raw = window.localStorage.getItem(RECENT_SEARCHES_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const normalized: RecentHomeSearch[] = [];
    for (const item of parsed) {
      if (typeof item === 'string') {
        const clean = item.trim();
        if (clean) normalized.push({ term: clean, scope: 'works' });
      } else if (item && typeof item === 'object') {
        const candidate = item as { term?: unknown; scope?: unknown };
        const clean = typeof candidate.term === 'string' ? candidate.term.trim() : '';
        if (clean) {
          normalized.push({
            term: clean,
            scope: isValidScope(candidate.scope) ? candidate.scope : 'works',
          });
        }
      }
      if (normalized.length >= MAX_RECENT_SEARCHES) break;
    }
    return normalized;
  } catch {
    return [];
  }
}

export function saveRecentHomeSearch(entry: RecentHomeSearch): RecentHomeSearch[] {
  const cleanTerm = entry.term.trim();
  if (!cleanTerm) return loadRecentHomeSearches();

  const existing = loadRecentHomeSearches();
  const next: RecentHomeSearch[] = [
    { term: cleanTerm, scope: entry.scope },
    ...existing.filter(
      (item) => !(item.term === cleanTerm && item.scope === entry.scope)
    ),
  ].slice(0, MAX_RECENT_SEARCHES);

  try {
    window.localStorage.setItem(RECENT_SEARCHES_KEY, JSON.stringify(next));
    window.localStorage.setItem(VISITED_HOME_KEY, '1');
  } catch {
    // Ignore storage errors in private browsing mode
  }
  return next;
}

export function clearRecentHomeSearches(): void {
  try {
    window.localStorage.removeItem(RECENT_SEARCHES_KEY);
  } catch {
    // Ignore storage errors
  }
}

export function hasVisitedHomeBefore(): boolean {
  try {
    return window.localStorage.getItem(VISITED_HOME_KEY) === '1';
  } catch {
    return false;
  }
}

export function markVisitedHome(): void {
  try {
    window.localStorage.setItem(VISITED_HOME_KEY, '1');
  } catch {
    // Ignore storage errors
  }
}

export function hasSeenGuideWelcome(): boolean {
  try {
    return window.localStorage.getItem(GUIDE_WELCOME_SEEN_KEY) === '1';
  } catch {
    return false;
  }
}

export function markGuideWelcomeSeen(): void {
  try {
    window.localStorage.setItem(GUIDE_WELCOME_SEEN_KEY, '1');
  } catch {
    // Ignore storage errors
  }
}

export function buildScopedSearchPath(scope: HomeSearchScope, term: string): string {
  const clean = term.trim();
  const basePath =
    scope === 'people'
      ? '/people'
      : scope === 'publishers'
        ? '/publishers'
        : '/works';

  if (!clean) return basePath;
  const params = new URLSearchParams({ q: clean });
  if (scope === 'works') {
    params.set('scope', 'title');
  }
  return `${basePath}?${params.toString()}`;
}

export async function fetchHomeCatalogStats(): Promise<CatalogStats | null> {
  if (!supabase || typeof supabase.rpc !== 'function') return null;
  const { data, error } = await supabase.rpc('get_catalog_stats');
  if (error || !data) return null;
  return data as CatalogStats;
}

export async function fetchLatestCatalogUpdate(): Promise<LatestCatalogUpdate> {
  if (!supabase || typeof supabase.from !== 'function') {
    return { latestCreatedAt: null, recentCount30d: 0 };
  }

  const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();

  const [latestRes, recentCountRes] = await Promise.all([
    Promise.resolve(
      supabase
        .from('farsi_editions')
        .select('created_at')
        .order('created_at', { ascending: false })
        .limit(1)
    ).catch(() => ({ data: null, error: null })),
    Promise.resolve(
      supabase
        .from('farsi_editions')
        .select('id', { count: 'exact', head: true })
        .gte('created_at', thirtyDaysAgo)
    ).catch(() => ({ count: null, error: null })),
  ]);

  const rows = (latestRes?.data as Array<{ created_at?: string | null }> | null) || [];
  const latestCreatedAt = rows[0]?.created_at ?? null;
  const recentCount30d =
    typeof recentCountRes?.count === 'number' && Number.isFinite(recentCountRes.count)
      ? recentCountRes.count
      : 0;

  return { latestCreatedAt, recentCount30d };
}

export async function fetchRandomPlayId(): Promise<string | null> {
  if (!supabase || typeof supabase.from !== 'function') return null;

  const { count, error: countError } = await supabase
    .from('farsi_editions')
    .select('id', { count: 'exact', head: true });

  if (countError || !count || count <= 0) {
    return null;
  }

  const randomIndex = Math.floor(Math.random() * count);
  const { data, error } = await supabase
    .from('farsi_editions')
    .select('id')
    .order('id', { ascending: true })
    .range(randomIndex, randomIndex)
    .maybeSingle();

  if (error) throw error;
  const pickedId = (data as { id?: string } | null)?.id ?? null;
  if (pickedId) return pickedId;

  const { data: fallback } = await supabase
    .from('farsi_editions')
    .select('id')
    .limit(1)
    .maybeSingle();

  return (fallback as { id?: string } | null)?.id ?? null;
}

export function useHomeCatalogMeta() {
  const statsQuery = useQuery<CatalogStats | null>({
    queryKey: ['catalog_stats'],
    queryFn: fetchHomeCatalogStats,
    staleTime: 5 * 60 * 1000,
    retry: 1,
  });

  const latestUpdateQuery = useQuery<LatestCatalogUpdate>({
    queryKey: ['home_latest_update'],
    queryFn: fetchLatestCatalogUpdate,
    staleTime: 5 * 60 * 1000,
    retry: 1,
  });

  return {
    stats: statsQuery.data ?? null,
    statsLoading: statsQuery.isLoading,
    latestUpdate: latestUpdateQuery.data ?? null,
  };
}
