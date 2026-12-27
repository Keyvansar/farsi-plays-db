// Pure, runtime-agnostic request handler for admin-user-ops Edge Function.
// Handles Supabase Auth Admin operations that Postgres SQL cannot perform directly:
//   1. invite_moderator — invite a new moderator or contributor by email via Auth Admin API
//   2. revoke_sessions  — globally revoke active refresh sessions for a suspended user
//
// Security guarantees:
//   - Strict JWT verification via callerClient.auth.getUser()
//   - Strict server-side admin role verification via service-role DB lookup
//   - Fail-closed CORS & no-store responses
//   - Invite role restricted to 'moderator' | 'contributor' (never 'admin' via email invite)
//   - Self-revocation blocked

import { defaultGetEnv, getCorsHeaders, jsonResponse, UUID_RE, type EnvGetter } from '../_shared/http.ts';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export type InviteRole = 'moderator' | 'contributor';

export interface AdminUserOpsCallerClient {
  auth: {
    getUser: () => Promise<{ data: { user: { id: string; email?: string | null } | null }; error: { message?: string } | null }>;
  };
}

export interface AdminUserOpsAdminClient {
  isCallerAdmin: (userId: string) => Promise<{ isAdmin: boolean; error: { message?: string } | null }>;
  isUserSuspended: (userId: string) => Promise<{ suspended: boolean; error: { message?: string } | null }>;
  inviteUserByEmail: (params: {
    email: string;
    displayName: string;
    redirectTo?: string;
  }) => Promise<{ userId: string | null; error: { message?: string } | null }>;
  assignInvitedRole: (params: {
    userId: string;
    role: InviteRole;
    grantedBy: string;
  }) => Promise<{ error: { message?: string } | null }>;
  signOutUserGlobally: (
    userId: string,
    banDuration: string,
  ) => Promise<{ error: { message?: string } | null }>;
  writeAuditLog: (params: {
    actorId: string;
    action: string;
    targetType: string;
    targetId: string;
    reason: string | null;
    details: Record<string, unknown>;
  }) => Promise<void>;
}

export interface AdminUserOpsDeps {
  getEnv?: EnvGetter;
  createCallerClient: (supabaseUrl: string, supabaseAnonKey: string, authHeader: string) => AdminUserOpsCallerClient;
  createAdminClient: (supabaseUrl: string, serviceRoleKey: string) => AdminUserOpsAdminClient;
  logError?: (message: string, detail?: unknown) => void;
}

export function createAdminUserOpsHandler(deps: AdminUserOpsDeps) {
  const getEnv = deps.getEnv ?? defaultGetEnv;
  const logError = deps.logError ?? ((msg, detail) => {
    if (detail !== undefined) {
      console.error(msg, detail);
    } else {
      console.error(msg);
    }
  });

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
    const authHeader = req.headers.get('Authorization') || '';

    if (!supabaseUrl || !supabaseAnonKey || !serviceRoleKey) {
      return jsonResponse({ ok: false, error: 'Server environment misconfigured' }, 500, corsHeaders);
    }

    if (!authHeader.startsWith('Bearer ')) {
      return jsonResponse({ ok: false, error: 'Missing authorization token' }, 401, corsHeaders);
    }

    // Verify caller JWT strictly via Supabase Auth
    const callerClient = deps.createCallerClient(supabaseUrl, supabaseAnonKey, authHeader);
    const {
      data: { user: caller },
      error: authError,
    } = await callerClient.auth.getUser();

    if (authError || !caller) {
      return jsonResponse({ ok: false, error: 'Invalid or expired session' }, 401, corsHeaders);
    }

    const adminClient = deps.createAdminClient(supabaseUrl, serviceRoleKey);
    const { isAdmin, error: roleError } = await adminClient.isCallerAdmin(caller.id);

    if (roleError) {
      logError('Failed verifying admin role in admin-user-ops:', roleError.message);
      return jsonResponse({ ok: false, error: 'Authorization check failed' }, 503, corsHeaders);
    }

    if (!isAdmin) {
      return jsonResponse({ ok: false, error: 'Admin privileges required' }, 403, corsHeaders);
    }

    const { suspended, error: suspError } = await adminClient.isUserSuspended(caller.id);
    if (suspError || typeof suspended !== 'boolean') {
      logError(
        'Failed verifying caller suspension status in admin-user-ops:',
        suspError?.message || 'unexpected_non_boolean_response',
      );
      return jsonResponse({ ok: false, error: 'Authorization check failed' }, 503, corsHeaders);
    }
    if (suspended) {
      return jsonResponse({ ok: false, error: 'حساب کاربری شما موقتاً معلق شده است.' }, 403, corsHeaders);
    }

    let body: Record<string, unknown>;
    try {
      const parsed = await req.json();
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        return jsonResponse({ ok: false, error: 'Invalid JSON body' }, 400, corsHeaders);
      }
      body = parsed as Record<string, unknown>;
    } catch {
      return jsonResponse({ ok: false, error: 'Invalid JSON body' }, 400, corsHeaders);
    }

    const action = typeof body.action === 'string' ? body.action.trim() : '';

    if (action === 'invite_moderator') {
      const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
      if (!email || email.length > 254 || !EMAIL_RE.test(email)) {
        return jsonResponse({ ok: false, error: 'نشانی ایمیل معتبر نیست.' }, 400, corsHeaders);
      }

      const rawRole = typeof body.role === 'string' ? body.role.trim() : 'moderator';
      if (rawRole !== 'moderator' && rawRole !== 'contributor') {
        return jsonResponse(
          { ok: false, error: 'دعوت مستقیم فقط برای نقش ناظر یا مشارکت‌کننده مجاز است.' },
          400,
          corsHeaders,
        );
      }
      const targetRole: InviteRole = rawRole;

      const displayName =
        typeof body.display_name === 'string' ? body.display_name.trim().slice(0, 120) : '';
      const reason =
        typeof body.reason === 'string' && body.reason.trim()
          ? body.reason.trim().slice(0, 500)
          : null;

      const appPublicUrl = (getEnv('APP_PUBLIC_URL') || '').trim().replace(/\/+$/, '');
      const redirectTo = appPublicUrl ? `${appPublicUrl}/reset-password` : undefined;

      const { userId, error: inviteErr } = await adminClient.inviteUserByEmail({
        email,
        displayName,
        redirectTo,
      });

      if (inviteErr || !userId) {
        const msg = inviteErr?.message || 'ارسال دعوت‌نامه ناموفق بود.';
        const isConflict = /already been registered|already exists/i.test(msg);
        return jsonResponse(
          {
            ok: false,
            error: isConflict
              ? 'کاربری با این ایمیل از قبل ثبت‌نام کرده است. می‌توانید نقش او را از فهرست کاربران تغییر دهید.'
              : 'ارسال دعوت‌نامه ناموفق بود. لطفاً تنظیمات ایمیل سامانه را بررسی کنید.',
          },
          isConflict ? 409 : 502,
          corsHeaders,
        );
      }

      const { error: roleAssignErr } = await adminClient.assignInvitedRole({
        userId,
        role: targetRole,
        grantedBy: caller.id,
      });

      if (roleAssignErr) {
        logError('Failed assigning role after invite:', roleAssignErr.message);

        await adminClient.writeAuditLog({
          actorId: caller.id,
          action: 'moderator_invited',
          targetType: 'user',
          targetId: userId,
          reason,
          details: {
            target_email: email,
            role: targetRole,
            display_name: displayName || null,
            role_assigned: false,
            role_error: roleAssignErr.message || 'unknown',
          },
        });

        return jsonResponse(
          {
            ok: false,
            user_id: userId,
            email,
            role: targetRole,
            role_assigned: false,
            error:
              'دعوت‌نامه ارسال شد اما تخصیص نقش با خطا مواجه شد. لطفاً نقش کاربر را از فهرست کاربران به صورت دستی بررسی و تنظیم کنید.',
          },
          502,
          corsHeaders,
        );
      }

      await adminClient.writeAuditLog({
        actorId: caller.id,
        action: 'moderator_invited',
        targetType: 'user',
        targetId: userId,
        reason,
        details: {
          target_email: email,
          role: targetRole,
          display_name: displayName || null,
          role_assigned: true,
        },
      });

      return jsonResponse(
        {
          ok: true,
          user_id: userId,
          email,
          role: targetRole,
          role_assigned: true,
        },
        200,
        corsHeaders,
      );
    }

    if (action === 'revoke_sessions') {
      const targetUserId =
        typeof body.target_user_id === 'string' ? body.target_user_id.trim() : '';
      if (!UUID_RE.test(targetUserId)) {
        return jsonResponse({ ok: false, error: 'شناسهٔ کاربر نامعتبر است.' }, 400, corsHeaders);
      }

      if (targetUserId === caller.id) {
        return jsonResponse(
          { ok: false, error: 'نمی‌توانید نشست‌های فعال خودتان را از این مسیر لغو کنید.' },
          400,
          corsHeaders,
        );
      }

      const { isAdmin: targetIsAdmin, error: targetRoleErr } = await adminClient.isCallerAdmin(targetUserId);
      if (targetRoleErr) {
        logError('Failed verifying target role in admin-user-ops:', targetRoleErr.message);
        return jsonResponse({ ok: false, error: 'Authorization check failed' }, 503, corsHeaders);
      }
      if (targetIsAdmin) {
        return jsonResponse(
          { ok: false, error: 'برای تعلیق مدیر دیگر، ابتدا نقش او را تغییر دهید.' },
          400,
          corsHeaders,
        );
      }

      const rawBanDuration =
        typeof body.ban_duration === 'string' && body.ban_duration.trim()
          ? body.ban_duration.trim()
          : '876000h';
      if (rawBanDuration !== 'none' && !/^\d{1,6}[smh]$/.test(rawBanDuration)) {
        return jsonResponse({ ok: false, error: 'مدت تعلیق نامعتبر است.' }, 400, corsHeaders);
      }

      const reason =
        typeof body.reason === 'string' && body.reason.trim()
          ? body.reason.trim().slice(0, 500)
          : null;

      const { error: signOutErr } = await adminClient.signOutUserGlobally(targetUserId, rawBanDuration);
      if (signOutErr) {
        logError('Failed revoking user sessions:', signOutErr.message);
        return jsonResponse({ ok: false, error: 'لغو نشست‌های فعال کاربر ناموفق بود.' }, 502, corsHeaders);
      }

      await adminClient.writeAuditLog({
        actorId: caller.id,
        action: 'sessions_revoked',
        targetType: 'user',
        targetId: targetUserId,
        reason,
        details: {
          ban_duration: rawBanDuration,
        },
      });

      return jsonResponse(
        { ok: true, revoked: true, target_user_id: targetUserId, ban_duration: rawBanDuration },
        200,
        corsHeaders,
      );
    }

    return jsonResponse({ ok: false, error: 'Unsupported action' }, 400, corsHeaders);
  };
}
