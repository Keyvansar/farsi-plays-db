export type JsonSearchRpcName =
  | 'search_editions_json'
  | 'search_books_json'
  | 'search_productions_json';

export interface RpcErrorLike {
  code?: string | null;
  message?: string | null;
  details?: string | null;
  hint?: string | null;
}

export interface RpcResponseLike<T> {
  data: T | null;
  error: RpcErrorLike | null;
}

const legacyFallbackRpcNames = new Set<JsonSearchRpcName>();

export function isMissingRpcFunctionError(error: RpcErrorLike | null | undefined): boolean {
  if (!error) return false;
  const code = (error.code || '').toUpperCase();
  if (code === 'PGRST202' || code === '42883') return true;
  const message = (error.message || '').toLowerCase();
  return (
    message.includes('could not find the function') ||
    (message.includes('function') && message.includes('does not exist'))
  );
}

export function resetSearchRpcFallbackCache(): void {
  legacyFallbackRpcNames.clear();
}

/**
 * Calls a refactored single-jsonb search RPC (e.g. `search_editions_json`) and
 * transparently falls back to its backward-compatible wrapper RPC if the newer
 * migration has not been applied to the remote database yet.
 */
export async function callJsonSearchRpc<TResult>(
  jsonRpcName: JsonSearchRpcName,
  callJson: () => PromiseLike<RpcResponseLike<TResult>>,
  callLegacy: () => PromiseLike<RpcResponseLike<TResult>>
): Promise<RpcResponseLike<TResult>> {
  if (legacyFallbackRpcNames.has(jsonRpcName)) {
    return await callLegacy();
  }

  const jsonResult = await callJson();
  if (jsonResult.error && isMissingRpcFunctionError(jsonResult.error)) {
    legacyFallbackRpcNames.add(jsonRpcName);
    return await callLegacy();
  }

  return jsonResult;
}
