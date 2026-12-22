import type { FieldErrors } from 'react-hook-form';

export interface FormErrorItem {
  fieldId: string;
  message: string;
}

function extractFirstMessage(node: unknown): string | null {
  if (!node || typeof node !== 'object') return null;
  if ('message' in node && typeof (node as { message?: unknown }).message === 'string') {
    const msg = (node as { message: string }).message.trim();
    if (msg) return msg;
  }
  if (Array.isArray(node)) {
    for (const entry of node) {
      const found = extractFirstMessage(entry);
      if (found) return found;
    }
    return null;
  }
  for (const val of Object.values(node as Record<string, unknown>)) {
    const found = extractFirstMessage(val);
    if (found) return found;
  }
  return null;
}

/**
 * Flatten react-hook-form FieldErrors into deduplicated fieldId/message items
 * suitable for GOV.UK-style error summary links.
 */
export function extractFormErrorItems(
  errors: FieldErrors,
  idMap: Record<string, string> = {}
): FormErrorItem[] {
  const items: FormErrorItem[] = [];
  const seen = new Set<string>();

  for (const [key, value] of Object.entries(errors)) {
    const message = extractFirstMessage(value);
    if (!message) continue;
    const fieldId = idMap[key] || key;
    const dedupKey = `${fieldId}::${message}`;
    if (seen.has(dedupKey)) continue;
    seen.add(dedupKey);
    items.push({ fieldId, message });
  }

  return items;
}

const NETWORK_ERROR_RE =
  /^(?:TypeError:\s*)?(?:failed to fetch|load failed|networkerror\b.*|network request failed|the internet connection appears to be offline|err_network|fetch failed)/i;

const TIMEOUT_ERROR_RE =
  /(?:aborterror|the operation was aborted|request timed out|timeout|timed out)/i;

function localizeRawTransportError(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (NETWORK_ERROR_RE.test(trimmed)) {
    return 'اتصال به سرور برقرار نشد. لطفاً اتصال اینترنت خود را بررسی کنید و دوباره تلاش کنید.';
  }
  if (TIMEOUT_ERROR_RE.test(trimmed)) {
    return 'پاسخ سرور بیش از حد طول کشید. لطفاً لحظه‌ای دیگر دوباره تلاش کنید.';
  }
  return trimmed;
}

/**
 * Extract a human-readable message from standard Error instances,
 * Supabase PostgrestError / AuthError plain objects, or string errors
 * without ever falling back to "[object Object]" or leaking raw English
 * browser fetch exceptions.
 */
export function extractErrorMessage(err: unknown, fallback = 'خطای ناشناخته'): string {
  if (typeof err === 'string') {
    const localized = localizeRawTransportError(err);
    return localized || fallback;
  }

  if (err instanceof Error) {
    const localized = localizeRawTransportError(err.message);
    return localized || fallback;
  }

  if (err && typeof err === 'object') {
    const record = err as Record<string, unknown>;
    for (const key of ['message', 'error_description', 'error', 'hint', 'details'] as const) {
      const value = record[key];
      if (typeof value === 'string' && value.trim()) {
        return localizeRawTransportError(value) || fallback;
      }
    }
  }

  return fallback;
}

