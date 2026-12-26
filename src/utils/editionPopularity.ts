import { supabase } from '../lib/supabase';

const recordedEditionIds = new Set<string>();

/**
 * Records a lightweight view/open interaction for a public edition at most once
 * per browser session for signed-in users only. Anonymous traffic is ignored so
 * unauthenticated visitors cannot inflate edition popularity counts.
 */
export function recordEditionInteraction(
  editionId: string | null | undefined,
  isAuthenticated = false
): void {
  if (!isAuthenticated || !editionId || recordedEditionIds.has(editionId)) return;
  if (!supabase || typeof supabase.rpc !== 'function') return;

  recordedEditionIds.add(editionId);

  try {
    const result = supabase.rpc('record_edition_interaction', {
      p_edition_id: editionId,
    });
    void Promise.resolve(result).catch(() => {
      // Non-blocking aggregate metric
    });
  } catch {
    // Non-blocking aggregate metric
  }
}
