// Supabase Edge Function: get-script-sample-url
// Issues short-lived signed URLs (5 minutes) for PDF files stored in the
// private `script-samples` bucket after verifying that the edition is publicly
// visible via `public.is_edition_publicly_visible()` OR the caller is the
// edition owner or a moderator/admin.

import { createClient } from 'npm:@supabase/supabase-js@2.112.0';
import {
  createGetScriptSampleUrlHandler,
  type ScriptSampleAdminClient,
  type ScriptSampleEditionRow,
} from './handler.ts';

function buildAdminClient(supabaseUrl: string, serviceRoleKey: string): ScriptSampleAdminClient {
  const client = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  return {
    async getEditionSampleInfo(editionId) {
      const { data, error } = await client
        .from('farsi_editions')
        .select('id, script_sample_path, submitted_by')
        .eq('id', editionId)
        .maybeSingle();
      return { data: (data as ScriptSampleEditionRow | null) ?? null, error };
    },

    async isEditionPubliclyVisible(editionId) {
      const { data, error } = await client.rpc('is_edition_publicly_visible', {
        p_edition_id: editionId,
      });
      return { data, error };
    },

    async getUserRole(userId) {
      const { data, error } = await client
        .from('user_roles')
        .select('role')
        .eq('user_id', userId)
        .maybeSingle();
      return { role: typeof data?.role === 'string' ? data.role : null, error };
    },

    async createSignedSampleUrl(samplePath, ttlSeconds) {
      const { data, error } = await client.storage
        .from('script-samples')
        .createSignedUrl(samplePath, ttlSeconds);
      return { signedUrl: data?.signedUrl ?? null, error };
    },
  };
}

const handler = createGetScriptSampleUrlHandler({
  createAdminClient: buildAdminClient,
  createCallerClient: (supabaseUrl, supabaseAnonKey, bearerToken) =>
    createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: `Bearer ${bearerToken}` } },
      auth: { persistSession: false, autoRefreshToken: false },
    }),
});

Deno.serve(handler);
