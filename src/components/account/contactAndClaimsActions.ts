import { isValidHttpUrl, normalizeFarsi } from '../../utils/textUtils';
import { isAccountMigrationMissingError, requireSupabase } from './accountActionHelpers';
import type {
  ContactRequestStatus,
  ContactSubjectType,
  EditionContactStatus,
  PersonContactRequest,
  PersonContactStatus,
  PersonProfileClaim,
  PersonRole,
} from '../../types';

// ===== PERSON PROFILE CLAIMS =====

export async function submitPersonClaim(input: {
  personName: string;
  role: PersonRole;
  verificationNote: string;
  verificationUrl?: string;
}): Promise<string> {
  const client = requireSupabase();
  const url = input.verificationUrl?.trim() || null;
  if (url && !isValidHttpUrl(url)) {
    throw new Error('لینک مرجع باید با http:// یا https:// شروع شود.');
  }

  const { data, error } = await client.rpc('submit_person_claim', {
    p_person_name: normalizeFarsi(input.personName),
    p_role: input.role,
    p_verification_note: normalizeFarsi(input.verificationNote),
    p_verification_url: url,
  });
  if (error) throw error;
  const res = data as { success?: boolean; claim_id?: string; error?: string } | null;
  if (!res?.success || !res.claim_id) {
    throw new Error(res?.error || 'خطا در ثبت درخواست اتصال');
  }
  return res.claim_id;
}

export async function fetchPersonClaimsForModeration(): Promise<PersonProfileClaim[]> {
  const client = requireSupabase();
  const { data, error } = await client.rpc('get_person_claims_for_moderation');
  if (error) throw error;
  const res = data as { success?: boolean; claims?: PersonProfileClaim[]; error?: string } | null;
  if (!res?.success) {
    throw new Error(res?.error || 'خطا در دریافت درخواست‌های اتصال');
  }
  return Array.isArray(res.claims) ? res.claims : [];
}

export async function reviewPersonClaim(input: {
  claimId: string;
  decision: 'approved' | 'rejected';
  reviewNotes?: string;
}): Promise<void> {
  const client = requireSupabase();
  const { data, error } = await client.rpc('review_person_claim', {
    p_claim_id: input.claimId,
    p_decision: input.decision,
    p_review_notes: normalizeFarsi(input.reviewNotes) || null,
  });
  if (error) throw error;
  const res = data as { success?: boolean; error?: string } | null;
  if (!res?.success) {
    throw new Error(res?.error || 'خطا در ثبت نتیجهٔ بررسی');
  }
}

export async function deletePersonClaim(claimId: string): Promise<void> {
  const client = requireSupabase();
  const { data, error } = await client.rpc('delete_my_person_claim', {
    p_claim_id: claimId,
  });

  if (error) {
    if (isAccountMigrationMissingError(error)) {
      const { error: directErr, count } = await client
        .from('person_profile_claims')
        .delete({ count: 'exact' })
        .eq('id', claimId);
      if (directErr) {
        throw new Error(
          'حذف اتصال حساب نیازمند اعمال آخرین مایگریشن پایگاه داده است.'
        );
      }
      if (count === 0) {
        throw new Error(
          'امکان حذف این اتصال در نسخهٔ فعلی پایگاه داده وجود ندارد؛ لطفاً آخرین مایگریشن را اعمال کنید.'
        );
      }
      return;
    }
    throw error;
  }

  const res = data as { success?: boolean; error?: string } | null;
  if (!res?.success) {
    throw new Error(res?.error || 'خطا در حذف اتصال حساب');
  }
}

// ===== PRIVACY-PRESERVING CONTACT REQUESTS =====

export async function fetchPersonContactStatus(
  personName: string,
  role?: PersonRole | null
): Promise<PersonContactStatus> {
  const client = requireSupabase();
  const { data, error } = await client.rpc('get_person_contact_status', {
    p_person_name: personName,
    p_role: role || 'playwright',
  });
  if (error) {
    if (isAccountMigrationMissingError(error)) {
      return { is_claimed: false, accepts_contact: false, contact_guidance: null, is_self: false };
    }
    throw error;
  }
  const res = data as PersonContactStatus | null;
  return {
    is_claimed: Boolean(res?.is_claimed),
    accepts_contact: Boolean(res?.accepts_contact),
    contact_guidance: res?.contact_guidance || null,
    is_self: Boolean(res?.is_self),
    claimed_role: res?.claimed_role ?? null,
  };
}

export async function fetchEditionContactStatus(
  editionId: string
): Promise<EditionContactStatus> {
  const client = requireSupabase();
  const { data, error } = await client.rpc('get_edition_contact_status', {
    p_edition_id: editionId,
  });
  if (error) {
    if (isAccountMigrationMissingError(error)) {
      return {
        can_contact: false,
        source: null,
        person_name: null,
        person_role: 'playwright',
        contact_guidance: null,
        is_self: false,
      };
    }
    throw error;
  }
  const res = data as EditionContactStatus | null;
  return {
    can_contact: Boolean(res?.can_contact),
    source:
      res?.source === 'claimed_person' || res?.source === 'unproduced_owner'
        ? res.source
        : null,
    person_name: res?.person_name || null,
    person_role: res?.person_role || 'playwright',
    contact_guidance: res?.contact_guidance || null,
    is_self: Boolean(res?.is_self),
  };
}

export async function submitPersonContactRequest(input: {
  personName: string;
  personRole: PersonRole;
  subjectType: ContactSubjectType;
  message: string;
  requesterName: string;
  requesterGroup?: string;
  requesterContact?: string;
  editionId?: string | null;
}): Promise<string> {
  const client = requireSupabase();
  const { data, error } = await client.rpc('submit_person_contact_request', {
    p_person_name: input.personName,
    p_person_role: input.personRole,
    p_subject_type: input.subjectType,
    p_message: normalizeFarsi(input.message),
    p_requester_name: normalizeFarsi(input.requesterName),
    p_requester_group: normalizeFarsi(input.requesterGroup) || null,
    p_requester_contact: input.requesterContact?.trim() || null,
    p_edition_id: input.editionId || null,
  });
  if (error) throw error;
  const res = data as { success?: boolean; request_id?: string; error?: string } | null;
  if (!res?.success || !res.request_id) {
    throw new Error(res?.error || 'خطا در ارسال درخواست تماس');
  }

  // Best-effort email notification relay via Supabase Edge Function (non-blocking)
  if (typeof client.functions?.invoke === 'function') {
    void client.functions
      .invoke('notify-contact-request', {
        body: { request_id: res.request_id },
      })
      .catch(() => {
        // In-app contact request is already persisted; email notification is best-effort
      });
  }

  return res.request_id;
}

export async function fetchMyContactRequests(): Promise<{
  incoming: PersonContactRequest[];
  outgoing: PersonContactRequest[];
}> {
  const client = requireSupabase();
  const { data, error } = await client.rpc('get_my_contact_requests');
  if (error) throw error;
  const res = data as {
    success?: boolean;
    incoming?: PersonContactRequest[];
    outgoing?: PersonContactRequest[];
    error?: string;
  } | null;
  if (!res?.success) {
    throw new Error(res?.error || 'خطا در دریافت درخواست‌های تماس و امانت');
  }
  return {
    incoming: Array.isArray(res.incoming) ? res.incoming : [],
    outgoing: Array.isArray(res.outgoing) ? res.outgoing : [],
  };
}

export async function respondPersonContactRequest(input: {
  requestId: string;
  status: Extract<ContactRequestStatus, 'responded' | 'declined'>;
  responseMessage?: string;
  sharedContact?: string;
}): Promise<void> {
  const client = requireSupabase();
  const { data, error } = await client.rpc('respond_person_contact_request', {
    p_request_id: input.requestId,
    p_status: input.status,
    p_response_message: normalizeFarsi(input.responseMessage) || null,
    p_shared_contact: input.sharedContact?.trim() || null,
  });
  if (error) throw error;
  const res = data as { success?: boolean; error?: string } | null;
  if (!res?.success) {
    throw new Error(res?.error || 'خطا در ثبت پاسخ درخواست تماس');
  }
}

export async function submitBorrowRequest(input: {
  holderRefId: string;
  message: string;
  requesterName: string;
  requesterGroup?: string;
  requesterContact?: string;
}): Promise<string> {
  const client = requireSupabase();
  const { data, error } = await client.rpc('submit_borrow_request', {
    p_holder_ref_id: input.holderRefId,
    p_message: normalizeFarsi(input.message),
    p_requester_name: normalizeFarsi(input.requesterName),
    p_requester_group: normalizeFarsi(input.requesterGroup) || null,
    p_requester_contact: input.requesterContact?.trim() || null,
  });
  if (error) {
    if (isAccountMigrationMissingError(error)) {
      throw new Error(
        'ارسال درخواست امانت نیازمند اعمال آخرین مایگریشن پایگاه داده (20261221010000) است.'
      );
    }
    throw error;
  }
  const res = data as { success?: boolean; request_id?: string; error?: string } | null;
  if (!res?.success || !res.request_id) {
    throw new Error(res?.error || 'خطا در ارسال درخواست امانت');
  }

  // Best-effort email notification relay via Supabase Edge Function (non-blocking)
  if (typeof client.functions?.invoke === 'function') {
    void client.functions
      .invoke('notify-contact-request', {
        body: { request_id: res.request_id },
      })
      .catch(() => {
        // In-app request is already persisted; email notification is best-effort
      });
  }

  return res.request_id;
}
