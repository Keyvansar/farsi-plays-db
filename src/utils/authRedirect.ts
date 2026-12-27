export interface RedirectLocationLike {
  pathname?: unknown;
  search?: unknown;
  hash?: unknown;
}

function isSafeInternalPath(candidate: string): boolean {
  if (!candidate || !candidate.startsWith('/')) return false;
  if (candidate.startsWith('//') || candidate.startsWith('/\\')) return false;
  if (/[\r\n\0]/.test(candidate)) return false;
  const pathOnly = candidate.split(/[?#]/, 1)[0];
  if (pathOnly === '/login' || pathOnly === '/reset-password') return false;
  return true;
}

function extractFromState(state: unknown): string {
  if (!state || typeof state !== 'object' || !('from' in state)) {
    return '';
  }
  const from = (state as { from?: unknown }).from;
  if (typeof from === 'string') {
    return from.trim();
  }
  if (from && typeof from === 'object') {
    const loc = from as RedirectLocationLike;
    const pathname = typeof loc.pathname === 'string' ? loc.pathname : '';
    const search = typeof loc.search === 'string' ? loc.search : '';
    const hash = typeof loc.hash === 'string' ? loc.hash : '';
    return `${pathname}${search}${hash}`.trim();
  }
  return '';
}

/**
 * Resolves a validated internal post-login redirect target from router state
 * (`location.state.from`) or the `?next=` query parameter, rejecting external
 * origins, protocol-relative URLs, and auth-loop paths.
 */
export function resolveSafeRedirectTarget(
  state: unknown,
  search: string,
  fallback = '/submit',
): string {
  const stateCandidate = extractFromState(state);
  if (isSafeInternalPath(stateCandidate)) {
    return stateCandidate;
  }

  if (search) {
    try {
      const nextParam = new URLSearchParams(search).get('next')?.trim() || '';
      if (isSafeInternalPath(nextParam)) {
        return nextParam;
      }
    } catch {
      // Fall through to default target
    }
  }

  return fallback;
}
