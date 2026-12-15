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

/**
 * Extract a human-readable message from standard Error instances,
 * Supabase PostgrestError / AuthError plain objects, or string errors
 * without ever falling back to "[object Object]".
 */
export function extractErrorMessage(err: unknown, fallback = 'خطای ناشناخته'): string {
  if (typeof err === 'string') {
    const trimmed = err.trim();
    return trimmed || fallback;
  }

  if (err instanceof Error) {
    const trimmed = err.message.trim();
    return trimmed || fallback;
  }

  if (err && typeof err === 'object') {
    const record = err as Record<string, unknown>;
    for (const key of ['message', 'error_description', 'error', 'hint', 'details'] as const) {
      const value = record[key];
      if (typeof value === 'string' && value.trim()) {
        return value.trim();
      }
    }
  }

  return fallback;
}

