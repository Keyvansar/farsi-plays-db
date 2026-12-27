import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '../types/database';

export type AppSupabaseClient = SupabaseClient<Database>;

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY;

const CLOCK_SKEW_RETRY_DELAYS_MS = [1200, 2200, 3500];

function getPostgrestErrorCodeAndMessage(payload: unknown): { code: string; message: string } {
  if (!payload || typeof payload !== 'object') return { code: '', message: '' };
  const record = payload as { code?: unknown; message?: unknown };
  const code = typeof record.code === 'string' ? record.code : '';
  const message = typeof record.message === 'string' ? record.message.toLowerCase() : '';
  return { code, message };
}

export function isJwtFutureSkewPayload(payload: unknown): boolean {
  const { code, message } = getPostgrestErrorCodeAndMessage(payload);
  return code === 'PGRST303' && message.includes('future');
}

export function isJwtExpiredPayload(payload: unknown): boolean {
  const { code, message } = getPostgrestErrorCodeAndMessage(payload);
  return code === 'PGRST303' && message.includes('expired');
}

export function isTransientNetworkErrorPayload(payload: unknown): boolean {
  if (payload instanceof DOMException && payload.name === 'AbortError') {
    return true;
  }
  const { code, message } = getPostgrestErrorCodeAndMessage(payload);
  if (code) return false;
  return (
    message.includes('failed to fetch') ||
    message.includes('networkerror') ||
    message.includes('network request failed') ||
    message.includes('load failed') ||
    message.includes('fetch failed') ||
    message.includes('the operation was aborted') ||
    message.includes('signal is aborted')
  );
}

function waitWithAbort(ms: number, signal?: AbortSignal | null): Promise<void> {
  if (signal?.aborted) {
    return Promise.reject(signal.reason ?? new DOMException('Aborted', 'AbortError'));
  }
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(timer);
      reject(signal?.reason ?? new DOMException('Aborted', 'AbortError'));
    };
    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

/**
 * Wraps fetch to transparently retry transient PostgREST PGRST303 ("JWT issued at future")
 * responses caused by small clock skew between GoTrue auth and PostgREST servers right after
 * sign-in or token refresh.
 */
export function createClockSkewRetryFetch(
  baseFetch: typeof fetch = fetch,
  retryDelaysMs: readonly number[] = CLOCK_SKEW_RETRY_DELAYS_MS
): typeof fetch {
  return async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const canRetry = !(input instanceof Request) || input.body === null;
    let attempt = 0;

    while (true) {
      const response = await baseFetch(input, init);
      if (!canRetry || response.status !== 401 || attempt >= retryDelaysMs.length) {
        return response;
      }

      const contentType = response.headers.get('content-type') || '';
      if (!contentType.toLowerCase().includes('json')) {
        return response;
      }

      let body: unknown = null;
      try {
        body = await response.clone().json();
      } catch {
        return response;
      }

      if (!isJwtFutureSkewPayload(body)) {
        return response;
      }

      const delayMs = retryDelaysMs[attempt];
      attempt += 1;
      await waitWithAbort(delayMs, init?.signal);
    }
  };
}

export const SUPABASE_AUTH_OPTIONS = {
  flowType: 'pkce' as const,
  detectSessionInUrl: true,
};

export let initializationError: string | null = null;
export let supabase: AppSupabaseClient | null = null;

if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
  initializationError = 'کلیدهای اتصال به پایگاه داده یافت نشدند.';
} else {
  try {
    supabase = createClient<Database>(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: SUPABASE_AUTH_OPTIONS,
      global: {
        fetch: createClockSkewRetryFetch(),
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    initializationError = 'خطا در مقداردهی اولیه سوپابیس: ' + message;
  }
}
