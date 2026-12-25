-- ============================================================================
-- Migration: 20261224020000_scope_is_user_suspended_privacy.sql
-- Purpose:
--   Prevent ordinary authenticated users from probing arbitrary user UUIDs via
--   public.is_user_suspended(p_user_id).
--
--   - Self-checks (p_user_id IS NULL or p_user_id = auth.uid()) remain allowed.
--   - service_role (Edge Functions) and active non-suspended admins may still
--     inspect any user's suspension status.
--   - Cross-user lookups by ordinary authenticated users (including moderators
--     and suspended admins) raise SQLSTATE 42501.
-- ============================================================================

CREATE OR REPLACE FUNCTION public.is_user_suspended(p_user_id uuid DEFAULT auth.uid())
RETURNS boolean
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_caller_id       uuid := auth.uid();
  v_caller_role     text := auth.role();
  v_target_id       uuid := COALESCE(p_user_id, v_caller_id);
  v_is_active_admin boolean := false;
BEGIN
  IF v_target_id IS NULL THEN
    RETURN false;
  END IF;

  IF v_caller_role = 'authenticated' AND v_target_id IS DISTINCT FROM v_caller_id THEN
    SELECT
      EXISTS (
        SELECT 1
        FROM public.user_roles ur
        WHERE ur.user_id = v_caller_id
          AND ur.role = 'admin'::public.user_role_enum
      )
      AND NOT EXISTS (
        SELECT 1
        FROM public.user_suspensions s
        WHERE s.user_id = v_caller_id
          AND (s.expires_at IS NULL OR s.expires_at > now())
      )
    INTO v_is_active_admin;

    IF NOT v_is_active_admin THEN
      RAISE EXCEPTION 'دسترسی به وضعیت تعلیق سایر کاربران مجاز نیست.'
        USING ERRCODE = '42501';
    END IF;
  END IF;

  RETURN EXISTS (
    SELECT 1
    FROM public.user_suspensions s
    WHERE s.user_id = v_target_id
      AND (s.expires_at IS NULL OR s.expires_at > now())
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.is_user_suspended(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_user_suspended(uuid) TO authenticated, service_role;
