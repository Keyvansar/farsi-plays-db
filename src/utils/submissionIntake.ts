import type { AppSupabaseClient } from '../lib/supabase';
import type { Json, TablesInsert } from '../types/database';

export type PendingSubmissionActionType =
  | 'new_submission'
  | 'edit_suggestion'
  | 'delete_suggestion'
  | 'flag';

export interface PendingSubmissionInput {
  action_type: PendingSubmissionActionType;
  edition_id?: string | null;
  field_name?: string | null;
  submitted_by?: string | null;
  status?: 'pending';
  payload: Record<string, unknown>;
}

interface InvokeErrorLike {
  message?: string;
  context?: {
    json?: () => Promise<unknown>;
    clone?: () => { json?: () => Promise<unknown> };
  };
}

async function extractEdgeFunctionErrorMessage(
  error: unknown,
  data: unknown,
): Promise<string> {
  if (data && typeof data === 'object' && 'error' in data && typeof (data as { error?: unknown }).error === 'string') {
    const msg = (data as { error: string }).error.trim();
    if (msg) return msg;
  }

  if (error && typeof error === 'object') {
    const errObj = error as InvokeErrorLike;
    try {
      const ctx = errObj.context;
      const readable = ctx?.clone ? ctx.clone() : ctx;
      if (readable && typeof readable.json === 'function') {
        const parsed = await readable.json();
        if (parsed && typeof parsed === 'object' && 'error' in parsed && typeof (parsed as { error?: unknown }).error === 'string') {
          const msg = (parsed as { error: string }).error.trim();
          if (msg) return msg;
        }
      }
    } catch {
      // Ignore body parse errors and fall back to error.message
    }

    if (typeof errObj.message === 'string' && errObj.message.trim()) {
      return errObj.message.trim();
    }
  }

  return 'خطا در ثبت درخواست مهمان. لطفاً لحظاتی دیگر دوباره تلاش کنید.';
}

/**
 * Persists a row into `pending_submissions`.
 * - Authenticated users write directly via PostgREST (enforced by per-user RLS,
 *   suspension triggers, and per-user rate limits).
 * - Anonymous guests are routed through the `submit-guest-intake` Edge Function
 *   so each visitor IP receives an isolated rate-limit bucket.
 */
export async function submitPendingSubmission(
  client: AppSupabaseClient,
  input: PendingSubmissionInput,
): Promise<void> {
  const submittedBy = typeof input.submitted_by === 'string' && input.submitted_by.trim()
    ? input.submitted_by.trim()
    : null;

  if (submittedBy) {
    const row: TablesInsert<'pending_submissions'> = {
      action_type: input.action_type,
      submitted_by: submittedBy,
      payload: input.payload as Json,
    };
    if (input.edition_id !== undefined) {
      row.edition_id = input.edition_id;
    }
    if (input.field_name !== undefined) {
      row.field_name = input.field_name;
    }
    if (input.status !== undefined) {
      row.status = input.status;
    }

    const { error } = await client.from('pending_submissions').insert(row);
    if (error) throw error;
    return;
  }

  const { data, error } = await client.functions.invoke('submit-guest-intake', {
    body: {
      action_type: input.action_type,
      edition_id: input.edition_id ?? null,
      field_name: input.field_name ?? null,
      payload: input.payload,
    },
  });

  if (error || (data && typeof data === 'object' && (data as { ok?: unknown }).ok === false)) {
    const message = await extractEdgeFunctionErrorMessage(error, data);
    throw new Error(message);
  }
}
