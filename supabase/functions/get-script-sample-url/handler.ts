// Pure, runtime-agnostic request handler for get-script-sample-url Edge Function.
// Tested natively under Deno in CI and under Vitest locally.

import {
  defaultGetEnv,
  getCorsHeaders,
  jsonResponse,
  readJsonObjectWithLimit,
  UUID_RE,
  type EnvGetter,
} from '../_shared/http.ts';

export const SAMPLE_PATH_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.pdf$/i;
export const SIGNED_URL_TTL_SECONDS = 300; // 5 minutes
export const MAX_SCRIPT_SAMPLE_URL_BODY_BYTES = 4_096;

export interface ScriptSampleEditionRow {
  id: string;
  script_sample_path: string | null;
  submitted_by: string | null;
}

export interface ScriptSampleCallerClient {
  auth: {
    getUser: () => Promise<{ data: { user: { id: string } | null }; error?: { message?: string } | null }>;
  };
}

export interface ScriptSampleAdminClient {
  getEditionSampleInfo: (
    editionId: string,
  ) => Promise<{ data: ScriptSampleEditionRow | null; error: { message?: string } | null }>;
  isEditionPubliclyVisible: (
    editionId: string,
  ) => Promise<{ data: unknown; error: { message?: string } | null }>;
  getUserRole: (
    userId: string,
  ) => Promise<{ role: string | null; error: { message?: string } | null }>;
  createSignedSampleUrl: (
    samplePath: string,
    ttlSeconds: number,
  ) => Promise<{ signedUrl: string | null; error: { message?: string } | null }>;
}

export interface GetScriptSampleUrlDeps {
  getEnv?: EnvGetter;
  createAdminClient: (supabaseUrl: string, serviceRoleKey: string) => ScriptSampleAdminClient;
  createCallerClient: (
    supabaseUrl: string,
    supabaseAnonKey: string,
    bearerToken: string,
  ) => ScriptSampleCallerClient;
  logError?: (message: string, detail?: unknown) => void;
}

export function createGetScriptSampleUrlHandler(deps: GetScriptSampleUrlDeps) {
  const getEnv = deps.getEnv ?? defaultGetEnv;
  const logError = deps.logError ?? ((msg, detail) => console.error(msg, detail));

  return async (req: Request): Promise<Response> => {
    const corsHeaders = getCorsHeaders(req, getEnv);

    if (req.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: corsHeaders });
    }

    if (req.method !== 'POST') {
      return jsonResponse({ ok: false, error: 'Method not allowed' }, 405, corsHeaders);
    }

    const supabaseUrl = getEnv('SUPABASE_URL') || '';
    const supabaseAnonKey = getEnv('SUPABASE_ANON_KEY') || '';
    const serviceRoleKey = getEnv('SUPABASE_SERVICE_ROLE_KEY') || '';

    if (!supabaseUrl || !supabaseAnonKey || !serviceRoleKey) {
      return jsonResponse({ ok: false, error: 'Server environment misconfigured' }, 500, corsHeaders);
    }

    const bodyRes = await readJsonObjectWithLimit(
      req,
      MAX_SCRIPT_SAMPLE_URL_BODY_BYTES,
      corsHeaders,
    );
    if (!bodyRes.ok) {
      return bodyRes.response;
    }
    const editionId = typeof bodyRes.data.edition_id === 'string' ? bodyRes.data.edition_id.trim() : '';

    if (!UUID_RE.test(editionId)) {
      return jsonResponse({ ok: false, error: 'Invalid edition_id' }, 400, corsHeaders);
    }

    const adminClient = deps.createAdminClient(supabaseUrl, serviceRoleKey);

    // Load edition script sample path and owner strictly server-side
    const { data: edition, error: edErr } = await adminClient.getEditionSampleInfo(editionId);

    if (
      edErr ||
      !edition ||
      typeof edition.script_sample_path !== 'string' ||
      !SAMPLE_PATH_RE.test(edition.script_sample_path)
    ) {
      return jsonResponse({ ok: false, error: 'Script sample not available' }, 404, corsHeaders);
    }

    // Enforce public visibility via PostgreSQL single source of truth
    const { data: isVisible, error: visErr } = await adminClient.isEditionPubliclyVisible(editionId);
    let authorized = !visErr && isVisible === true;

    // If not publicly visible (e.g. unverified draft or auto-hidden), allow only
    // the verified edition owner or a moderator/admin.
    if (!authorized) {
      const authHeader = req.headers.get('Authorization') || '';
      const bearerToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';

      if (bearerToken && bearerToken !== supabaseAnonKey) {
        const callerClient = deps.createCallerClient(supabaseUrl, supabaseAnonKey, bearerToken);
        const {
          data: { user: caller },
        } = await callerClient.auth.getUser();

        if (caller?.id) {
          if (edition.submitted_by && caller.id === edition.submitted_by) {
            authorized = true;
          } else {
            const { role } = await adminClient.getUserRole(caller.id);
            if (role === 'moderator' || role === 'admin') {
              authorized = true;
            }
          }
        }
      }
    }

    if (!authorized) {
      return jsonResponse({ ok: false, error: 'Script sample not available' }, 404, corsHeaders);
    }

    const { signedUrl, error: signErr } = await adminClient.createSignedSampleUrl(
      edition.script_sample_path,
      SIGNED_URL_TTL_SECONDS,
    );

    if (signErr || !signedUrl) {
      logError('Failed to sign script sample URL:', signErr?.message || 'unknown');
      return jsonResponse({ ok: false, error: 'Unable to sign script sample URL' }, 502, corsHeaders);
    }

    return jsonResponse(
      {
        ok: true,
        signed_url: signedUrl,
        expires_in: SIGNED_URL_TTL_SECONDS,
      },
      200,
      corsHeaders,
    );
  };
}
