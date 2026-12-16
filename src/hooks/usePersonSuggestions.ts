import { useEffect, useMemo, useState } from 'react';
import { supabase } from '../lib/supabase';
import { useDebouncedValue } from './useDebouncedValue';
import { normalizeFarsi } from '../utils/textUtils';

export type PersonRole = 'playwright' | 'translator' | 'director';

export interface ResolvedPersonLatin {
  person_name: string;
  latin_name: string | null;
}

const SUGGESTIONS_TTL_MS = 5 * 60 * 1000;
const EMPTY_NAMES: string[] = [];

interface SuggestionsCacheEntry {
  names: string[];
  fetchedAt: number;
}

const suggestionsCache: Partial<Record<PersonRole, SuggestionsCacheEntry>> = {};
const latinResolutionCache = new Map<string, string | null>();

function parseDistinctNormalizedNames(rawInput: string | null | undefined): string[] {
  if (!rawInput) return EMPTY_NAMES;
  const seen = new Set<string>();
  const out: string[] = [];
  for (const part of rawInput.split(/[,،]/)) {
    const clean = normalizeFarsi(part);
    if (!clean || seen.has(clean)) continue;
    seen.add(clean);
    out.push(clean);
    if (out.length >= 20) break;
  }
  return out;
}

/**
 * Fetches existing canonical playwright, translator, or director names for datalist autocomplete.
 * Uses a lightweight module cache instead of React Query so forms stay resilient
 * even when rendered outside QueryClientProvider in isolated tests.
 */
export function usePersonSuggestions(role: PersonRole): string[] {
  const [, setTick] = useState(0);

  useEffect(() => {
    const existing = suggestionsCache[role];
    if (existing && Date.now() - existing.fetchedAt < SUGGESTIONS_TTL_MS) {
      return;
    }

    if (!supabase || typeof supabase.rpc !== 'function') {
      return;
    }

    let cancelled = false;

    void (async () => {
      try {
        if (role === 'director') {
          const { data, error } = await supabase.rpc('list_people_directory', {
            p_role: 'director',
            p_search: '',
            p_limit: 2000,
          });
          if (cancelled || error || !Array.isArray(data)) return;
          const list = (data as Array<{ person_name?: string | null }>)
            .map((row) => row?.person_name)
            .filter((n): n is string => Boolean(n && n.trim()));
          suggestionsCache[role] = { names: list, fetchedAt: Date.now() };
          setTick((t) => t + 1);
          return;
        }

        const rpcName = role === 'translator' ? 'search_translators' : 'search_playwrights';
        const { data, error } = await supabase.rpc(rpcName, {
          search_term: '',
          limit_val: 2000,
        });
        if (cancelled || error || !Array.isArray(data)) return;
        const list = (data as Array<{ name?: string | null }>)
          .map((row) => row?.name)
          .filter((n): n is string => Boolean(n && n.trim()));
        suggestionsCache[role] = { names: list, fetchedAt: Date.now() };
        setTick((t) => t + 1);
      } catch {
        // Non-critical autocomplete helper; ignore transient lookup errors
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [role]);

  return suggestionsCache[role]?.names ?? EMPTY_NAMES;
}

/**
 * Resolves known Latin names for a comma-separated Farsi person name input
 * via the `resolve_person_latin_names` RPC (backed by person_profiles, works, and farsi_editions).
 */
export function useResolvedLatinNames(
  rawInput: string | null | undefined,
  role: PersonRole
): {
  resolved: ResolvedPersonLatin[];
  matchedLatin: string[];
  latinJoined: string;
} {
  const debouncedInput = useDebouncedValue(rawInput || '', 350);
  const parsedNames = useMemo(
    () => parseDistinctNormalizedNames(debouncedInput),
    [debouncedInput]
  );
  const namesKey = parsedNames.join('\u0000');

  const [cacheTick, setCacheTick] = useState(0);

  useEffect(() => {
    if (parsedNames.length === 0) return;

    const missing = parsedNames.filter(
      (personName) => !latinResolutionCache.has(`${role}:${personName}`)
    );

    if (missing.length === 0 || !supabase || typeof supabase.rpc !== 'function') {
      return;
    }

    let cancelled = false;

    void (async () => {
      try {
        const { data, error } = await supabase.rpc('resolve_person_latin_names', {
          p_names: missing,
          p_role: role,
        });
        if (cancelled || error) return;

        const returnedMap = new Map<string, string | null>();
        if (Array.isArray(data)) {
          for (const row of data as Array<{ person_name?: string; latin_name?: string | null }>) {
            if (row?.person_name) {
              returnedMap.set(row.person_name, row.latin_name?.trim() || null);
            }
          }
        }

        for (const name of missing) {
          latinResolutionCache.set(`${role}:${name}`, returnedMap.get(name) ?? null);
        }

        setCacheTick((t) => t + 1);
      } catch {
        // Non-critical live preview; database trigger still auto-links on save
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [namesKey, parsedNames, role]);

  const resolved = useMemo<ResolvedPersonLatin[]>(() => {
    void cacheTick;
    return parsedNames.map((personName) => ({
      person_name: personName,
      latin_name: latinResolutionCache.get(`${role}:${personName}`) ?? null,
    }));
  }, [cacheTick, parsedNames, role]);

  const matchedLatin = useMemo(() => {
    const seen = new Set<string>();
    const out: string[] = [];
    for (const item of resolved) {
      const val = item.latin_name?.trim();
      if (!val) continue;
      const key = val.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(val);
    }
    return out;
  }, [resolved]);

  const latinJoined = useMemo(() => matchedLatin.join(', '), [matchedLatin]);

  return { resolved, matchedLatin, latinJoined };
}
