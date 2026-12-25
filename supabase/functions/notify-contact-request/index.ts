// Supabase Edge Function: notify-contact-request
// Sends a privacy-preserving RTL Persian email notification to the target
// playwright/translator/director/holder when a new contact/borrow request is submitted.
// The recipient's email address is looked up strictly server-side and is NEVER
// exposed to the requester or returned in the HTTP response.

import { createClient } from 'npm:@supabase/supabase-js@2.112.0';
import {
  createNotifyContactRequestHandler,
  type ContactRequestRow,
  type NotifyAdminClient,
} from './handler.ts';

function buildAdminClient(supabaseUrl: string, serviceRoleKey: string): NotifyAdminClient {
  const client = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  return {
    async checkThrottle({ callerId, maxHits, windowSeconds }) {
      const { data, error } = await client.rpc('check_contact_notify_throttle', {
        p_caller_id: callerId,
        p_max_hits: maxHits,
        p_window_seconds: windowSeconds,
      });
      return { data, error };
    },

    async getOwnedContactRequest(requestId, requesterUserId) {
      const { data, error } = await client
        .from('person_contact_requests')
        .select(
          'id, requester_user_id, target_user_id, person_name, subject_type, requester_name, requester_group, requester_contact, message, edition_id, status, email_notified_at, email_notification_status, email_notification_attempts, email_notification_updated_at',
        )
        .eq('id', requestId)
        .eq('requester_user_id', requesterUserId)
        .maybeSingle();
      return { data: (data as ContactRequestRow | null) ?? null, error };
    },

    async getTargetUserEmail(targetUserId) {
      const { data, error } = await client.auth.admin.getUserById(targetUserId);
      return {
        email: data?.user?.email?.trim() || '',
        error,
      };
    },

    async claimNotificationDelivery({
      requestId,
      requesterUserId,
      expectedStatus,
      expectedUpdatedAt,
      nextAttempts,
      claimTimestamp,
    }) {
      let query = client
        .from('person_contact_requests')
        .update({
          email_notification_status: 'sending',
          email_notification_attempts: nextAttempts,
          email_notification_updated_at: claimTimestamp,
        })
        .eq('id', requestId)
        .eq('requester_user_id', requesterUserId)
        .eq('email_notification_status', expectedStatus);

      if (expectedStatus === 'sending' && expectedUpdatedAt) {
        query = query.eq('email_notification_updated_at', expectedUpdatedAt);
      }

      const { data, error } = await query.select('id').maybeSingle();
      return { claimed: Boolean(data), error };
    },

    async getEditionTitle(editionId) {
      const { data } = await client
        .from('farsi_editions')
        .select('title_fa')
        .eq('id', editionId)
        .maybeSingle();
      return typeof data?.title_fa === 'string' ? data.title_fa : '';
    },

    async recordAmbiguousError({ requestId, errorMessage, updatedAt }) {
      await client
        .from('person_contact_requests')
        .update({
          email_notification_last_error: errorMessage,
          email_notification_updated_at: updatedAt,
        })
        .eq('id', requestId)
        .eq('email_notification_status', 'sending');
    },

    async recordProviderFailure({ requestId, nextStatus, errorMessage, updatedAt }) {
      await client
        .from('person_contact_requests')
        .update({
          email_notification_status: nextStatus,
          email_notification_last_error: errorMessage,
          email_notification_updated_at: updatedAt,
        })
        .eq('id', requestId)
        .eq('email_notification_status', 'sending');
    },

    async markNotificationSent({ requestId, sentAt, providerId }) {
      await client
        .from('person_contact_requests')
        .update({
          email_notified_at: sentAt,
          email_notification_status: 'sent',
          email_notification_provider_id: providerId,
          email_notification_last_error: null,
          email_notification_updated_at: sentAt,
        })
        .eq('id', requestId);
    },

    async isUserSuspended(userId) {
      const { data, error } = await client.rpc('is_user_suspended', {
        p_user_id: userId,
      });
      return {
        suspended: data === true,
        error,
      };
    },

    async isRelayPaused() {
      const { data, error } = await client
        .from('app_settings')
        .select('value')
        .eq('key', 'contact_relay_paused')
        .maybeSingle();
      return {
        paused: data?.value === true,
        error,
      };
    },

    async isCallerAdmin(userId) {
      const { data, error } = await client
        .from('user_roles')
        .select('role')
        .eq('user_id', userId)
        .maybeSingle();
      return {
        isAdmin: data?.role === 'admin',
        error,
      };
    },

    async getContactRequestById(requestId) {
      const { data, error } = await client
        .from('person_contact_requests')
        .select(
          'id, requester_user_id, target_user_id, person_name, subject_type, requester_name, requester_group, requester_contact, message, edition_id, status, email_notified_at, email_notification_status, email_notification_attempts, email_notification_updated_at',
        )
        .eq('id', requestId)
        .maybeSingle();
      return { data: (data as ContactRequestRow | null) ?? null, error };
    },
  };
}

const handler = createNotifyContactRequestHandler({
  createCallerClient: (supabaseUrl, supabaseAnonKey, authHeader) =>
    createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } },
      auth: { persistSession: false, autoRefreshToken: false },
    }),
  createAdminClient: buildAdminClient,
});

Deno.serve(handler);
