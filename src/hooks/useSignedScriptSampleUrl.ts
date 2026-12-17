import { useQuery } from '@tanstack/react-query';
import {
  fetchSignedScriptSampleUrl,
  hasValidScriptSamplePath,
} from '../utils/scriptSampleUpload';

const SIGNED_URL_STALE_MS = 4 * 60 * 1000; // Refresh before 5-minute Edge Function TTL expires

/**
 * Fetches and caches a short-lived signed URL for an edition's private PDF
 * script sample. Returns null/loading/error states so UI components can render
 * standard accessible anchor links without popup blockers.
 */
export function useSignedScriptSampleUrl(
  editionId: string | null | undefined,
  scriptSamplePath: string | null | undefined,
  enabled = true
) {
  const hasSample = hasValidScriptSamplePath(scriptSamplePath);
  const canFetch = Boolean(enabled && editionId && hasSample);

  const query = useQuery({
    queryKey: ['script_sample_signed_url', editionId, scriptSamplePath],
    queryFn: () => fetchSignedScriptSampleUrl(editionId!),
    enabled: canFetch,
    staleTime: SIGNED_URL_STALE_MS,
    gcTime: SIGNED_URL_STALE_MS,
    retry: false,
    refetchOnWindowFocus: false,
  });

  return {
    hasSample,
    signedUrl: query.data ?? null,
    isLoading: canFetch && query.isLoading,
    isError: canFetch && query.isError,
    refetch: query.refetch,
  };
}
