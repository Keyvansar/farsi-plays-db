import { supabase } from '../lib/supabase';

const recordedEditionIds = new Set<string>();

/**
 * Records a lightweight anonymous view/open interaction for a public edition
 * at most once per browser session. Errors (including pre-migration DBs or
 * mocked test clients) are intentionally swallowed so UI flows are never blocked.
 */
export function recordEditionInteraction(editionId: string | null | undefined): void {
  if (!editionId || recordedEditionIds.has(editionId)) return;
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
