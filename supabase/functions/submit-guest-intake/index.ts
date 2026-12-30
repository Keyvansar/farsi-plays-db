// Supabase Edge Function: submit-guest-intake
// Accepts anonymous guest submissions & error reports, enforces salted per-IP
// rate limiting (plus an emergency global ceiling, kill switch, and duplicate
// suppression), and persists validated rows into `public.pending_submissions`.

import { createClient } from 'npm:@supabase/supabase-js@2.112.0';
import {
  createSubmitGuestIntakeHandler,
  type GuestIntakeAdminClient,
} from './handler.ts';

function buildAdminClient(supabaseUrl: string, serviceRoleKey: string): GuestIntakeAdminClient {
  const client = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  return {
    async isGuestSubmissionsEnabled() {
      const { data, error } = await client
        .from('app_settings')
        .select('value')
        .eq('key', 'guest_submissions_enabled')
        .maybeSingle();
      if (error) {
        return { enabled: false, error };
      }
      // Default to true when the setting row does not exist yet (matches SQL _get_app_setting_bool)
      const enabled = data ? data.value !== false : true;
      return { enabled, error: null };
    },

    async checkThrottle({ bucketKey, maxHits, windowSeconds }) {
      const { data, error } = await client.rpc('check_guest_intake_throttle', {
        p_bucket_key: bucketKey,
        p_max_hits: maxHits,
        p_window_seconds: windowSeconds,
      });
      return {
        allowed: typeof data === 'boolean' ? data : null,
        error,
      };
    },

    async hasRecentDuplicate({ actionType, editionId, fieldName, payload, windowSeconds }) {
      const cutoff = new Date(Date.now() - windowSeconds * 1000).toISOString();
      let query = client
        .from('pending_submissions')
        .select('id, payload')
        .is('submitted_by', null)
        .eq('action_type', actionType)
        .gte('submitted_at', cutoff)
        .limit(20);

      if (editionId === null) {
        query = query.is('edition_id', null);
      } else {
        query = query.eq('edition_id', editionId);
      }

      if (fieldName === null) {
        query = query.is('field_name', null);
      } else {
        query = query.eq('field_name', fieldName);
      }

      const { data, error } = await query;
      if (error) {
        return { duplicate: false, error };
      }

      const targetSerialized = canonicalJson(payload);
      const duplicate = Array.isArray(data)
        ? data.some((row) => canonicalJson(row.payload) === targetSerialized)
        : false;
      return { duplicate, error: null };
    },

    async insertGuestSubmission({ actionType, editionId, fieldName, payload }) {
      const { error } = await client.from('pending_submissions').insert({
        action_type: actionType,
        edition_id: editionId,
        field_name: fieldName,
        submitted_by: null,
        status: 'pending',
        payload,
      });
      return { error };
    },

    async hasRecentFeedbackDuplicate({ category, title, description, windowSeconds }) {
      const cutoff = new Date(Date.now() - windowSeconds * 1000).toISOString();
      const { data, error } = await client
        .from('site_feedback')
        .select('id, title, description')
        .is('user_id', null)
        .eq('category', category)
        .gte('created_at', cutoff)
        .limit(20);
      if (error) {
        return { duplicate: false, error };
      }
      const normTitle = title.trim().toLowerCase();
      const normDesc = description.trim().toLowerCase();
      const duplicate = Array.isArray(data)
        ? data.some(
            (row) =>
              String(row.title ?? '').trim().toLowerCase() === normTitle &&
              String(row.description ?? '').trim().toLowerCase() === normDesc,
          )
        : false;
      return { duplicate, error: null };
    },

    async insertGuestFeedback({ category, title, description, pagePath, guestContact }) {
      const { error } = await client.from('site_feedback').insert({
        category,
        title,
        description,
        page_path: pagePath,
        guest_contact: guestContact,
        user_id: null,
      });
      return { error };
    },
  };
}

function canonicalJson(value: unknown): string {
  if (value === null || typeof value !== 'object') {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return `[${value.map((item) => canonicalJson(item)).join(',')}]`;
  }
  const entries = Object.entries(value as Record<string, unknown>).sort(([a], [b]) =>
    a.localeCompare(b),
  );
  return `{${entries.map(([k, v]) => `${JSON.stringify(k)}:${canonicalJson(v)}`).join(',')}}`;
}

const handler = createSubmitGuestIntakeHandler({
  createAdminClient: buildAdminClient,
});

Deno.serve((req, info) => {
  const remoteAddr =
    info.remoteAddr && info.remoteAddr.transport === 'tcp'
      ? { hostname: info.remoteAddr.hostname }
      : null;
  return handler(req, { remoteAddr });
});
