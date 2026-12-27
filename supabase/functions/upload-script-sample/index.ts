// Supabase Edge Function: upload-script-sample
// Authenticates the uploader, enforces a strict 5 MB streaming body cap and
// server-side `%PDF-` magic-byte check, then writes the file into the private
// `script-samples` bucket under the caller's canonical `{userId}/{uuid}.pdf` path.

import { createClient } from 'npm:@supabase/supabase-js@2.112.0';
import {
  createUploadScriptSampleHandler,
  type UploadScriptSampleAdminClient,
} from './handler.ts';

function buildAdminClient(
  supabaseUrl: string,
  serviceRoleKey: string,
): UploadScriptSampleAdminClient {
  const client = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  return {
    async isUserSuspended(userId) {
      const { data, error } = await client.rpc('is_user_suspended', {
        p_user_id: userId,
      });
      return {
        suspended: data === true,
        error,
      };
    },

    async uploadPdf(objectPath, bytes) {
      const { error } = await client.storage.from('script-samples').upload(objectPath, bytes, {
        contentType: 'application/pdf',
        cacheControl: '3600',
        upsert: false,
      });
      return { error };
    },
  };
}

const handler = createUploadScriptSampleHandler({
  createCallerClient: (supabaseUrl, supabaseAnonKey, authHeader) =>
    createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } },
      auth: { persistSession: false, autoRefreshToken: false },
    }),
  createAdminClient: buildAdminClient,
});

Deno.serve(handler);
