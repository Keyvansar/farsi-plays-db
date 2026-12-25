// Supabase Edge Function: admin-user-ops
// Performs privileged Supabase Auth Admin operations for verified admins:
//   - invite_moderator: invites a new moderator/contributor via Auth Admin API
//   - revoke_sessions: terminates active refresh sessions for a suspended user

import { createClient } from 'npm:@supabase/supabase-js@2.112.0';
import {
  createAdminUserOpsHandler,
  type AdminUserOpsAdminClient,
} from './handler.ts';

function buildAdminClient(supabaseUrl: string, serviceRoleKey: string): AdminUserOpsAdminClient {
  const client = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  return {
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

    async isUserSuspended(userId) {
      const { data, error } = await client.rpc('is_user_suspended', {
        p_user_id: userId,
      });
      return {
        suspended: data === true,
        error,
      };
    },

    async inviteUserByEmail({ email, displayName, redirectTo }) {
      const options: { data?: Record<string, unknown>; redirectTo?: string } = {};
      if (displayName) {
        options.data = { display_name: displayName };
      }
      if (redirectTo) {
        options.redirectTo = redirectTo;
      }
      const { data, error } = await client.auth.admin.inviteUserByEmail(email, options);
      return {
        userId: data?.user?.id ?? null,
        error,
      };
    },

    async assignInvitedRole({ userId, role, grantedBy }) {
      const { error } = await client.from('user_roles').upsert(
        {
          user_id: userId,
          role,
          granted_by: grantedBy,
          granted_at: new Date().toISOString(),
        },
        { onConflict: 'user_id' },
      );
      return { error };
    },

    async signOutUserGlobally(userId, banDuration) {
      const { error } = await client.auth.admin.updateUserById(userId, {
        ban_duration: banDuration,
      });
      return { error };
    },

    async writeAuditLog({ actorId, action, targetType, targetId, reason, details }) {
      await client.from('admin_audit_log').insert({
        actor_id: actorId,
        action,
        target_type: targetType,
        target_id: targetId,
        reason,
        details,
      });
    },
  };
}

const handler = createAdminUserOpsHandler({
  createCallerClient: (supabaseUrl, supabaseAnonKey, authHeader) =>
    createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } },
      auth: { persistSession: false, autoRefreshToken: false },
    }),
  createAdminClient: buildAdminClient,
});

Deno.serve(handler);
