import { describe, it, expect, vi } from 'vitest';
import type { SupabaseClient } from '@supabase/supabase-js';
import { submitPendingSubmission } from './submissionIntake';

function makeMockClient() {
  const insert = vi.fn().mockResolvedValue({ error: null });
  const from = vi.fn(() => ({ insert }));
  const invoke = vi.fn().mockResolvedValue({ data: { ok: true }, error: null });
  return {
    client: {
      from,
      functions: { invoke },
    } as unknown as SupabaseClient,
    from,
    insert,
    invoke,
  };
}

describe('submitPendingSubmission', () => {
  it('writes directly to pending_submissions for signed-in users', async () => {
    const { client, from, insert, invoke } = makeMockClient();

    await submitPendingSubmission(client, {
      action_type: 'edit_suggestion',
      edition_id: '11111111-1111-4111-8111-111111111111',
      field_name: 'publisher',
      submitted_by: 'user-123',
      payload: { new_value: 'نشر نی' },
    });

    expect(from).toHaveBeenCalledWith('pending_submissions');
    expect(insert).toHaveBeenCalledWith({
      action_type: 'edit_suggestion',
      edition_id: '11111111-1111-4111-8111-111111111111',
      field_name: 'publisher',
      submitted_by: 'user-123',
      payload: { new_value: 'نشر نی' },
    });
    expect(invoke).not.toHaveBeenCalled();
  });

  it('routes anonymous guests through the submit-guest-intake Edge Function', async () => {
    const { client, from, invoke } = makeMockClient();

    await submitPendingSubmission(client, {
      action_type: 'flag',
      edition_id: '11111111-1111-4111-8111-111111111111',
      field_name: 'flag',
      submitted_by: null,
      payload: { flag_type: 'wrong_info', description: 'اشتباه چاپی' },
    });

    expect(from).not.toHaveBeenCalled();
    expect(invoke).toHaveBeenCalledWith('submit-guest-intake', {
      body: {
        action_type: 'flag',
        edition_id: '11111111-1111-4111-8111-111111111111',
        field_name: 'flag',
        payload: { flag_type: 'wrong_info', description: 'اشتباه چاپی' },
      },
    });
  });

  it('extracts Persian error message from FunctionsHttpError context response on 429/403', async () => {
    const { client, invoke } = makeMockClient();
    const errorResponse = new Response(
      JSON.stringify({
        ok: false,
        reason: 'ip_rate_limited',
        error: 'تعداد درخواست‌های شما از حد مجاز گذشته است.',
      }),
      { status: 429, headers: { 'Content-Type': 'application/json' } },
    );

    invoke.mockResolvedValueOnce({
      data: null,
      error: { message: 'Edge Function returned a non-2xx status code', context: errorResponse },
    });

    await expect(
      submitPendingSubmission(client, {
        action_type: 'new_submission',
        submitted_by: null,
        payload: { title_fa: 'مرگ یزدگرد' },
      }),
    ).rejects.toThrow('تعداد درخواست‌های شما از حد مجاز گذشته است.');
  });
});
