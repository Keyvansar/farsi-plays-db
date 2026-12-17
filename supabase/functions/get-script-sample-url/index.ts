// Supabase Edge Function: get-script-sample-url
// Issues short-lived signed URLs (5 minutes) for PDF files stored in the
// private `script-samples` bucket after verifying that the edition is publicly
// visible via `public.is_edition_publicly_visible()` OR the caller is the
// edition owner or a moderator/admin.

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.4';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SAMPLE_PATH_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.pdf$/i;
const SIGNED_URL_TTL_SECONDS = 300; // 5 minutes

function getCorsHeaders(req: Request): Record<string, string> {
  const origin = req.headers.get('Origin') || '';
  const configured = (Deno.env.get('ALLOWED_ORIGINS') || Deno.env.get('APP_PUBLIC_URL') || '')
    .split(',')
    .map((s) => s.trim().replace(/\/+$/, ''))
    .filter(Boolean);

  const normalizedOrigin = origin.replace(/\/+$/, '');
  const allowLocalhost =
    Deno.env.get('ALLOW_LOCALHOST_CORS') === 'true' || configured.length === 0;
  const isLocalDev =
    allowLocalhost && /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(normalizedOrigin);

  const allowedOrigin =
    normalizedOrigin && (isLocalDev || configured.includes(normalizedOrigin))
      ? normalizedOrigin
      : '';

  const headers: Record<string, string> = {
    'Vary': 'Origin',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  };
  if (allowedOrigin) {
    headers['Access-Control-Allow-Origin'] = allowedOrigin;
  }
  return headers;
}

function jsonResponse(
  body: Record<string, unknown>,
  status: number,
  corsHeaders: Record<string, string>
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...corsHeaders,
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
}

Deno.serve(async (req: Request) => {
  const corsHeaders = getCorsHeaders(req);

  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: corsHeaders });
  }

  if (req.method !== 'POST') {
    return jsonResponse({ ok: false, error: 'Method not allowed' }, 405, corsHeaders);
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL') || '';
  const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY') || '';
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '';

  if (!supabaseUrl || !supabaseAnonKey || !serviceRoleKey) {
    return jsonResponse({ ok: false, error: 'Server environment misconfigured' }, 500, corsHeaders);
  }

  let editionId = '';
  try {
    const body = (await req.json()) as { edition_id?: unknown };
    if (typeof body?.edition_id === 'string') {
      editionId = body.edition_id.trim();
    }
  } catch {
    return jsonResponse({ ok: false, error: 'Invalid JSON body' }, 400, corsHeaders);
  }

  if (!UUID_RE.test(editionId)) {
    return jsonResponse({ ok: false, error: 'Invalid edition_id' }, 400, corsHeaders);
  }

  const adminClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  // Load edition script sample path and owner strictly server-side
  const { data: edition, error: edErr } = await adminClient
    .from('farsi_editions')
    .select('id, script_sample_path, submitted_by')
    .eq('id', editionId)
    .maybeSingle();

  if (
    edErr ||
    !edition ||
    typeof edition.script_sample_path !== 'string' ||
    !SAMPLE_PATH_RE.test(edition.script_sample_path)
  ) {
    return jsonResponse({ ok: false, error: 'Script sample not available' }, 404, corsHeaders);
  }

  // Enforce public visibility via PostgreSQL single source of truth
  const { data: isVisible, error: visErr } = await adminClient.rpc(
    'is_edition_publicly_visible',
    { p_edition_id: editionId }
  );

  let authorized = !visErr && isVisible === true;

  // If not publicly visible (e.g. unverified draft or auto-hidden), allow only
  // the verified edition owner or a moderator/admin.
  if (!authorized) {
    const authHeader = req.headers.get('Authorization') || '';
    const bearerToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';

    if (bearerToken && bearerToken !== supabaseAnonKey) {
      const callerClient = createClient(supabaseUrl, supabaseAnonKey, {
        global: { headers: { Authorization: `Bearer ${bearerToken}` } },
        auth: { persistSession: false, autoRefreshToken: false },
      });

      const {
        data: { user: caller },
      } = await callerClient.auth.getUser();

      if (caller?.id) {
        if (edition.submitted_by && caller.id === edition.submitted_by) {
          authorized = true;
        } else {
          const { data: roleRow } = await adminClient
            .from('user_roles')
            .select('role')
            .eq('user_id', caller.id)
            .maybeSingle();
          if (roleRow?.role === 'moderator' || roleRow?.role === 'admin') {
            authorized = true;
          }
        }
      }
    }
  }

  if (!authorized) {
    return jsonResponse({ ok: false, error: 'Script sample not available' }, 404, corsHeaders);
  }

  const { data: signedData, error: signErr } = await adminClient.storage
    .from('script-samples')
    .createSignedUrl(edition.script_sample_path, SIGNED_URL_TTL_SECONDS);

  if (signErr || !signedData?.signedUrl) {
    console.error('Failed to sign script sample URL:', signErr?.message || 'unknown');
    return jsonResponse({ ok: false, error: 'Unable to sign script sample URL' }, 502, corsHeaders);
  }

  return jsonResponse(
    {
      ok: true,
      signed_url: signedData.signedUrl,
      expires_in: SIGNED_URL_TTL_SECONDS,
    },
    200,
    corsHeaders
  );
});
