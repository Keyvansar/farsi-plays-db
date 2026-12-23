-- ════════════════════════════════════════════════════════════════════════════
-- Migration: Admin Access Controls, User Suspensions, App Settings & Operations
--
-- Adds:
--   1. public.user_suspensions (admin/service-only table; users cannot self-edit)
--      + public.is_user_suspended(uuid) helper
--   2. public.app_settings (key-value config with public/admin RLS split)
--      + public.get_public_app_settings()
--      + public.admin_get_settings()
--      + public.admin_update_setting(text, jsonb, text)
--   3. Suspension + kill-switch enforcement in:
--      - public.enforce_submission_rate_limit()
--      - public.report_edition_flag() (also reads auto_hide_flag_threshold)
--      - public.submit_person_contact_request() (also reads contact_relay_paused)
--   4. Admin console RPCs:
--      - public.admin_list_users() updated with suspension fields & 'suspended' filter
--      - public.admin_set_user_suspension()
--      - public.admin_list_operations_health()
--      - public.admin_restore_auto_hidden_edition()
--      - public.admin_retry_contact_notification()
-- ════════════════════════════════════════════════════════════════════════════

-- ────────────────────────────────────────────────────────────────────────────
-- 1. User Suspensions Table (strictly admin/service writable)
-- ────────────────────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS public.user_suspensions (
  user_id      uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  reason       text,
  suspended_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  suspended_at timestamptz NOT NULL DEFAULT now(),
  expires_at   timestamptz,
  CONSTRAINT user_suspensions_reason_length_check CHECK (
    reason IS NULL OR char_length(reason) <= 500
  )
);

CREATE INDEX IF NOT EXISTS idx_user_suspensions_expires_at
  ON public.user_suspensions (expires_at);

ALTER TABLE public.user_suspensions ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.user_suspensions FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.user_suspensions TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.user_suspensions TO service_role;

DROP POLICY IF EXISTS "Users and admins can read suspensions" ON public.user_suspensions;
CREATE POLICY "Users and admins can read suspensions"
  ON public.user_suspensions
  FOR SELECT
  TO authenticated
  USING (
    (SELECT auth.uid()) = user_id
    OR (SELECT public.get_user_role()) = 'admin'::public.user_role_enum
  );

CREATE OR REPLACE FUNCTION public.is_user_suspended(p_user_id uuid DEFAULT auth.uid())
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_suspensions s
    WHERE s.user_id = COALESCE(p_user_id, auth.uid())
      AND (s.expires_at IS NULL OR s.expires_at > now())
  );
$function$;

REVOKE ALL ON FUNCTION public.is_user_suspended(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_user_suspended(uuid) TO authenticated, service_role;

-- ────────────────────────────────────────────────────────────────────────────
-- 2. Application Settings Table & Access Helpers
-- ────────────────────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS public.app_settings (
  key         text PRIMARY KEY,
  value       jsonb NOT NULL DEFAULT '{}'::jsonb,
  is_public   boolean NOT NULL DEFAULT false,
  description text,
  updated_by  uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  updated_at  timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.app_settings ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.app_settings FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.app_settings TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.app_settings TO service_role;

DROP POLICY IF EXISTS "Public settings and admin settings readable" ON public.app_settings;
CREATE POLICY "Public settings and admin settings readable"
  ON public.app_settings
  FOR SELECT
  TO anon, authenticated
  USING (
    is_public = true
    OR (SELECT public.get_user_role()) = 'admin'::public.user_role_enum
  );

INSERT INTO public.app_settings (key, value, is_public, description)
VALUES
  (
    'guest_submissions_enabled',
    'true'::jsonb,
    true,
    'اجازهٔ ثبت اثر و پیشنهاد ویرایش توسط کاربران مهمان بدون ورود به حساب'
  ),
  (
    'contact_relay_paused',
    'false'::jsonb,
    true,
    'توقف موقت ارسال درخواست‌ها و ایمیل‌های ارتباط امن در شرایط اضطراری'
  ),
  (
    'auto_hide_flag_threshold',
    '3'::jsonb,
    false,
    'حداقل تعداد گزارش از حساب‌های معتبر برای مخفی‌سازی خودکار آثار تأییدنشده'
  ),
  (
    'site_banner',
    jsonb_build_object(
      'enabled', false,
      'tone', 'info',
      'message', '',
      'link_label', '',
      'link_url', '',
      'expires_at', NULL
    ),
    true,
    'نوار اطلاع‌رسانی یا نگهداری سراسری در بالای سامانه'
  )
ON CONFLICT (key) DO NOTHING;

-- Internal typed helpers for settings (not exposed to clients directly)
CREATE OR REPLACE FUNCTION public._get_app_setting_bool(p_key text, p_default boolean)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
  SELECT COALESCE(
    (
      SELECT CASE
        WHEN jsonb_typeof(s.value) = 'boolean' THEN (s.value)::boolean
        ELSE p_default
      END
      FROM public.app_settings s
      WHERE s.key = p_key
    ),
    p_default
  );
$function$;

REVOKE ALL ON FUNCTION public._get_app_setting_bool(text, boolean) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public._get_app_setting_bool(text, boolean) TO service_role;

CREATE OR REPLACE FUNCTION public._get_app_setting_int(p_key text, p_default integer, p_min integer, p_max integer)
RETURNS integer
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
  SELECT LEAST(
    GREATEST(
      COALESCE(
        (
          SELECT CASE
            WHEN jsonb_typeof(s.value) = 'number' THEN ((s.value)::text)::integer
            ELSE p_default
          END
          FROM public.app_settings s
          WHERE s.key = p_key
        ),
        p_default
      ),
      p_min
    ),
    p_max
  );
$function$;

REVOKE ALL ON FUNCTION public._get_app_setting_int(text, integer, integer, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public._get_app_setting_int(text, integer, integer, integer) TO service_role;

-- Public read RPC for client UI (site banner, guest submission toggle, contact relay status)
CREATE OR REPLACE FUNCTION public.get_public_app_settings()
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_result jsonb := '{}'::jsonb;
BEGIN
  SELECT COALESCE(jsonb_object_agg(s.key, s.value), '{}'::jsonb)
  INTO v_result
  FROM public.app_settings s
  WHERE s.is_public = true;

  RETURN v_result;
END;
$function$;

REVOKE ALL ON FUNCTION public.get_public_app_settings() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_public_app_settings() TO anon, authenticated, service_role;

-- Admin read RPC for all settings
CREATE OR REPLACE FUNCTION public.admin_get_settings()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_caller_id uuid := auth.uid();
  v_items     jsonb := '[]'::jsonb;
BEGIN
  IF v_caller_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  IF public.get_user_role() <> 'admin'::public.user_role_enum THEN
    RAISE EXCEPTION 'Admin privileges required';
  END IF;

  SELECT COALESCE(
    jsonb_agg(
      jsonb_build_object(
        'key', s.key,
        'value', s.value,
        'is_public', s.is_public,
        'description', s.description,
        'updated_at', s.updated_at,
        'updated_by', s.updated_by
      )
      ORDER BY s.key ASC
    ),
    '[]'::jsonb
  )
  INTO v_items
  FROM public.app_settings s;

  RETURN jsonb_build_object(
    'success', true,
    'settings', v_items
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.admin_get_settings() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_get_settings() TO authenticated, service_role;

-- Admin update RPC with strict key/value validation and audit logging
CREATE OR REPLACE FUNCTION public.admin_update_setting(
  p_key    text,
  p_value  jsonb,
  p_reason text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_caller_id  uuid := auth.uid();
  v_key        text := btrim(COALESCE(p_key, ''));
  v_reason     text := NULLIF(btrim(COALESCE(p_reason, '')), '');
  v_old_value  jsonb;
  v_clean_val  jsonb;
  v_int_val    integer;
  v_tone       text;
  v_msg        text;
  v_link_label text;
  v_link_url   text;
  v_expires    text;
  v_expires_ts timestamptz;
BEGIN
  IF v_caller_id IS NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'Authentication required');
  END IF;

  IF public.get_user_role() <> 'admin'::public.user_role_enum THEN
    RETURN jsonb_build_object('success', false, 'error', 'Admin privileges required');
  END IF;

  IF p_value IS NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'مقدار تنظیم الزامی است.');
  END IF;

  IF v_key IN ('guest_submissions_enabled', 'contact_relay_paused') THEN
    IF jsonb_typeof(p_value) <> 'boolean' THEN
      RETURN jsonb_build_object('success', false, 'error', 'مقدار این تنظیم باید بولین (فعال/غیرفعال) باشد.');
    END IF;
    v_clean_val := p_value;

  ELSIF v_key = 'auto_hide_flag_threshold' THEN
    IF jsonb_typeof(p_value) <> 'number' THEN
      RETURN jsonb_build_object('success', false, 'error', 'آستانهٔ مخفی‌سازی باید عدد صحیح باشد.');
    END IF;
    BEGIN
      v_int_val := (p_value::text)::integer;
    EXCEPTION WHEN OTHERS THEN
      RETURN jsonb_build_object('success', false, 'error', 'آستانهٔ مخفی‌سازی باید عدد صحیح باشد.');
    END;
    IF v_int_val < 1 OR v_int_val > 20 THEN
      RETURN jsonb_build_object('success', false, 'error', 'آستانهٔ مخفی‌سازی باید بین ۱ تا ۲۰ باشد.');
    END IF;
    v_clean_val := to_jsonb(v_int_val);

  ELSIF v_key = 'site_banner' THEN
    IF jsonb_typeof(p_value) <> 'object' THEN
      RETURN jsonb_build_object('success', false, 'error', 'ساختار اعلان سراسری نامعتبر است.');
    END IF;
    v_tone := COALESCE(NULLIF(btrim(p_value->>'tone'), ''), 'info');
    IF v_tone NOT IN ('info', 'warning', 'success') THEN
      RETURN jsonb_build_object('success', false, 'error', 'نوع اعلان باید info، warning یا success باشد.');
    END IF;
    v_msg := btrim(COALESCE(p_value->>'message', ''));
    IF char_length(v_msg) > 400 THEN
      RETURN jsonb_build_object('success', false, 'error', 'متن اعلان نمی‌تواند بیش از ۴۰۰ کاراکتر باشد.');
    END IF;
    v_link_label := btrim(COALESCE(p_value->>'link_label', ''));
    IF char_length(v_link_label) > 80 THEN
      RETURN jsonb_build_object('success', false, 'error', 'عنوان لینک اعلان نمی‌تواند بیش از ۸۰ کاراکتر باشد.');
    END IF;
    v_link_url := btrim(COALESCE(p_value->>'link_url', ''));
    IF v_link_url <> '' AND NOT (
      (v_link_url ~ '^/[^/]' OR v_link_url = '/')
      OR v_link_url ~* '^https?://'
    ) THEN
      RETURN jsonb_build_object('success', false, 'error', 'نشانی لینک اعلان باید مسیر داخلی معتبر یا http/https باشد.');
    END IF;
    v_expires := NULLIF(btrim(COALESCE(p_value->>'expires_at', '')), '');
    IF v_expires IS NOT NULL THEN
      BEGIN
        v_expires_ts := v_expires::timestamptz;
      EXCEPTION WHEN OTHERS THEN
        RETURN jsonb_build_object('success', false, 'error', 'تاریخ انقضای اعلان نامعتبر است.');
      END;
    ELSE
      v_expires_ts := NULL;
    END IF;

    v_clean_val := jsonb_build_object(
      'enabled', COALESCE((p_value->>'enabled')::boolean, false),
      'tone', v_tone,
      'message', v_msg,
      'link_label', v_link_label,
      'link_url', v_link_url,
      'expires_at', v_expires_ts
    );

  ELSE
    RETURN jsonb_build_object('success', false, 'error', 'کلید تنظیم مجاز نیست.');
  END IF;

  SELECT value INTO v_old_value
  FROM public.app_settings
  WHERE key = v_key;

  UPDATE public.app_settings
  SET value = v_clean_val,
      updated_by = v_caller_id,
      updated_at = now()
  WHERE key = v_key;

  INSERT INTO public.admin_audit_log (
    actor_id,
    action,
    target_type,
    target_id,
    reason,
    details
  )
  VALUES (
    v_caller_id,
    'setting_updated',
    'setting',
    v_key,
    v_reason,
    jsonb_build_object(
      'setting_key', v_key,
      'old_value', v_old_value,
      'new_value', v_clean_val
    )
  );

  RETURN jsonb_build_object(
    'success', true,
    'key', v_key,
    'value', v_clean_val
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.admin_update_setting(text, jsonb, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_update_setting(text, jsonb, text) TO authenticated, service_role;

-- ────────────────────────────────────────────────────────────────────────────
-- 3. Enforce Suspensions & Kill Switches in Write Triggers / RPCs
-- ────────────────────────────────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION public.enforce_submission_rate_limit()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_recent_count integer;
  v_dup_exists boolean;
BEGIN
  -- Exempt direct DB/migration connections (no PostgREST JWT context),
  -- service_role API calls, and authenticated moderators/admins.
  IF (COALESCE(current_setting('request.jwt.claims', true), '') = '' OR auth.role() = 'service_role')
     OR public.get_user_role() IN ('moderator'::public.user_role_enum, 'admin'::public.user_role_enum)
  THEN
    RETURN NEW;
  END IF;

  IF TG_TABLE_NAME = 'pending_submissions' THEN
    -- Block suspended authenticated accounts immediately
    IF NEW.submitted_by IS NOT NULL AND public.is_user_suspended(NEW.submitted_by) THEN
      RAISE EXCEPTION 'حساب کاربری شما موقتاً معلق شده است و امکان ثبت درخواست وجود ندارد.'
        USING ERRCODE = 'P0001';
    END IF;

    -- Cap JSONB payload size to 64 KB to prevent storage exhaustion
    IF pg_column_size(NEW.payload) > 65536 THEN
      RAISE EXCEPTION 'Submission payload exceeds maximum allowed size.'
        USING ERRCODE = 'P0001';
    END IF;

    IF NEW.submitted_by IS NOT NULL THEN
      PERFORM pg_advisory_xact_lock(
        hashtextextended('rate_limit:pending_submissions:user:' || NEW.submitted_by::text, 0)
      );

      SELECT COUNT(*) INTO v_recent_count
      FROM public.pending_submissions
      WHERE submitted_by = NEW.submitted_by
        AND submitted_at >= NOW() - INTERVAL '10 minutes';

      IF v_recent_count >= 30 THEN
        RAISE EXCEPTION 'Too many submissions. Please wait a few minutes before trying again.'
          USING ERRCODE = 'P0001';
      END IF;

      SELECT EXISTS (
        SELECT 1
        FROM public.pending_submissions
        WHERE submitted_by = NEW.submitted_by
          AND action_type = NEW.action_type
          AND edition_id IS NOT DISTINCT FROM NEW.edition_id
          AND field_name IS NOT DISTINCT FROM NEW.field_name
          AND payload = NEW.payload
          AND submitted_at >= NOW() - INTERVAL '60 seconds'
      ) INTO v_dup_exists;

      IF v_dup_exists THEN
        RAISE EXCEPTION 'Duplicate submission detected. Please wait before resubmitting.'
          USING ERRCODE = 'P0001';
      END IF;
    ELSE
      -- Respect admin kill switch for anonymous guest submissions
      IF NOT public._get_app_setting_bool('guest_submissions_enabled', true) THEN
        RAISE EXCEPTION 'ثبت اثر توسط مهمان موقتاً غیرفعال است. لطفاً وارد حساب کاربری خود شوید.'
          USING ERRCODE = 'P0001';
      END IF;

      PERFORM pg_advisory_xact_lock(
        hashtextextended('rate_limit:pending_submissions:guest', 0)
      );

      SELECT COUNT(*) INTO v_recent_count
      FROM public.pending_submissions
      WHERE submitted_by IS NULL
        AND submitted_at >= NOW() - INTERVAL '5 minutes';

      IF v_recent_count >= 40 THEN
        RAISE EXCEPTION 'Too many guest submissions right now. Please wait a moment or sign in.'
          USING ERRCODE = 'P0001';
      END IF;

      SELECT EXISTS (
        SELECT 1
        FROM public.pending_submissions
        WHERE submitted_by IS NULL
          AND action_type = NEW.action_type
          AND edition_id IS NOT DISTINCT FROM NEW.edition_id
          AND field_name IS NOT DISTINCT FROM NEW.field_name
          AND payload = NEW.payload
          AND submitted_at >= NOW() - INTERVAL '60 seconds'
      ) INTO v_dup_exists;

      IF v_dup_exists THEN
        RAISE EXCEPTION 'Duplicate submission detected. Please wait before resubmitting.'
          USING ERRCODE = 'P0001';
      END IF;
    END IF;

  ELSIF TG_TABLE_NAME = 'flags' THEN
    IF NEW.user_id IS NOT NULL AND public.is_user_suspended(NEW.user_id) THEN
      RAISE EXCEPTION 'حساب کاربری شما موقتاً معلق شده است و امکان ارسال گزارش وجود ندارد.'
        USING ERRCODE = 'P0001';
    END IF;

    IF NEW.user_id IS NOT NULL THEN
      PERFORM pg_advisory_xact_lock(
        hashtextextended('rate_limit:flags:user:' || NEW.user_id::text, 0)
      );

      SELECT COUNT(*) INTO v_recent_count
      FROM public.flags
      WHERE user_id = NEW.user_id
        AND created_at >= NOW() - INTERVAL '10 minutes';

      IF v_recent_count >= 15 THEN
        RAISE EXCEPTION 'Too many reports submitted. Please wait a few minutes before trying again.'
          USING ERRCODE = 'P0001';
      END IF;
    ELSE
      PERFORM pg_advisory_xact_lock(
        hashtextextended('rate_limit:flags:guest', 0)
      );

      SELECT COUNT(*) INTO v_recent_count
      FROM public.flags
      WHERE user_id IS NULL
        AND created_at >= NOW() - INTERVAL '5 minutes';

      IF v_recent_count >= 20 THEN
        RAISE EXCEPTION 'Too many guest reports right now. Please wait a moment or sign in.'
          USING ERRCODE = 'P0001';
      END IF;

      SELECT EXISTS (
        SELECT 1
        FROM public.flags
        WHERE user_id IS NULL
          AND edition_id = NEW.edition_id
          AND flag_type IS NOT DISTINCT FROM NEW.flag_type
          AND description IS NOT DISTINCT FROM NEW.description
          AND created_at >= NOW() - INTERVAL '60 seconds'
      ) INTO v_dup_exists;

      IF v_dup_exists THEN
        RAISE EXCEPTION 'Duplicate report detected. Please wait before resubmitting.'
          USING ERRCODE = 'P0001';
      END IF;
    END IF;
  END IF;

  RETURN NEW;
END;
$function$;

-- Update report_edition_flag: enforce suspension + configurable auto-hide threshold (preserving 24h sybil resistance)
CREATE OR REPLACE FUNCTION public.report_edition_flag(
  p_edition_id uuid,
  p_flag_type text DEFAULT 'inaccurate',
  p_description text DEFAULT NULL
)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_user_id      uuid;
  v_flag_type    public.flag_type_enum;
  v_desc         text;
  v_edition      record;
  v_already      boolean;
  v_distinct_cnt integer;
  v_trusted_cnt  integer;
  v_total_open   integer;
  v_threshold    integer;
  v_auto_hidden  boolean := false;
BEGIN
  v_user_id := auth.uid();
  IF v_user_id IS NULL THEN
    RETURN json_build_object('success', false, 'error', 'برای گزارش مشکل باید وارد حساب کاربری شوید.');
  END IF;

  IF public.is_user_suspended(v_user_id) THEN
    RETURN json_build_object('success', false, 'error', 'حساب کاربری شما موقتاً معلق شده است و امکان ارسال گزارش وجود ندارد.');
  END IF;

  IF NOT public.is_email_confirmed() THEN
    RETURN json_build_object('success', false, 'error', 'برای ثبت گزارش ابتدا ایمیل حساب خود را تأیید کنید.');
  END IF;

  IF p_edition_id IS NULL THEN
    RETURN json_build_object('success', false, 'error', 'شناسهٔ اثر نامعتبر است.');
  END IF;

  BEGIN
    v_flag_type := COALESCE(NULLIF(btrim(p_flag_type), ''), 'inaccurate')::public.flag_type_enum;
  EXCEPTION WHEN invalid_text_representation THEN
    v_flag_type := 'inaccurate'::public.flag_type_enum;
  END;

  v_desc := NULLIF(btrim(COALESCE(p_description, '')), '');
  IF v_desc IS NOT NULL AND char_length(v_desc) > 1000 THEN
    v_desc := left(v_desc, 1000);
  END IF;

  SELECT id, publication_status, is_verified, is_auto_hidden
  INTO v_edition
  FROM public.farsi_editions
  WHERE id = p_edition_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN json_build_object('success', false, 'error', 'اثر مورد نظر یافت نشد.');
  END IF;

  SELECT EXISTS (
    SELECT 1 FROM public.flags
    WHERE edition_id = p_edition_id
      AND user_id = v_user_id
      AND status = 'open'::public.flag_status_enum
  ) INTO v_already;

  IF NOT v_already THEN
    INSERT INTO public.flags (edition_id, flag_type, description, status, user_id)
    VALUES (p_edition_id, v_flag_type, v_desc, 'open'::public.flag_status_enum, v_user_id);
  END IF;

  -- Count all open flags (for moderation visibility) and distinct trusted flags
  -- (moderators/admins OR email-confirmed accounts created at least 24 hours ago)
  -- so brand-new throwaway accounts cannot trigger sybil auto-hiding.
  SELECT
    COUNT(*) FILTER (WHERE f.status = 'open'::public.flag_status_enum),
    COUNT(DISTINCT f.user_id) FILTER (
      WHERE f.status = 'open'::public.flag_status_enum
        AND f.user_id IS NOT NULL
    ),
    COUNT(DISTINCT f.user_id) FILTER (
      WHERE f.status = 'open'::public.flag_status_enum
        AND f.user_id IS NOT NULL
        AND (
          EXISTS (
            SELECT 1
            FROM public.user_roles ur
            WHERE ur.user_id = f.user_id
              AND ur.role IN ('moderator'::public.user_role_enum, 'admin'::public.user_role_enum)
          )
          OR (
            u.email_confirmed_at IS NOT NULL
            AND u.created_at <= NOW() - INTERVAL '24 hours'
          )
        )
    )
  INTO v_total_open, v_distinct_cnt, v_trusted_cnt
  FROM public.flags f
  LEFT JOIN auth.users u ON u.id = f.user_id
  WHERE f.edition_id = p_edition_id;

  v_threshold := public._get_app_setting_int('auto_hide_flag_threshold', 3, 1, 20);
  v_auto_hidden := COALESCE(v_edition.is_auto_hidden, false);

  IF v_edition.is_verified = false
     AND v_edition.publication_status IN ('staged_unpublished', 'unproduced')
     AND v_trusted_cnt >= v_threshold
     AND NOT v_auto_hidden
  THEN
    UPDATE public.farsi_editions
    SET is_auto_hidden = true,
        auto_hidden_at = NOW(),
        flag_count = v_total_open
    WHERE id = p_edition_id;
    v_auto_hidden := true;
  ELSE
    UPDATE public.farsi_editions
    SET flag_count = v_total_open
    WHERE id = p_edition_id;
  END IF;

  RETURN json_build_object(
    'success', true,
    'already_flagged', v_already,
    'distinct_flag_count', v_distinct_cnt,
    'trusted_flag_count', v_trusted_cnt,
    'auto_hidden', v_auto_hidden
  );
EXCEPTION
  WHEN OTHERS THEN
    RAISE WARNING 'report_edition_flag failed: % (SQLSTATE %)', SQLERRM, SQLSTATE;
    RETURN json_build_object('success', false, 'error', 'خطای داخلی در ثبت گزارش رخ داد. لطفاً دوباره تلاش کنید.');
END;
$function$;

REVOKE ALL ON FUNCTION public.report_edition_flag(uuid, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.report_edition_flag(uuid, text, text) TO authenticated, service_role;

-- Update submit_person_contact_request: enforce suspension + contact_relay_paused kill switch
CREATE OR REPLACE FUNCTION public.submit_person_contact_request(
  p_person_name text,
  p_person_role text,
  p_subject_type text,
  p_message text,
  p_requester_name text,
  p_requester_group text DEFAULT NULL,
  p_requester_contact text DEFAULT NULL,
  p_edition_id uuid DEFAULT NULL
)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_user_id       uuid;
  v_norm          text;
  v_role          text;
  v_subject       text;
  v_msg           text;
  v_req_name      text;
  v_target        record;
  v_target_uid    uuid;
  v_target_name   text;
  v_recent_count  integer;
  v_request_id    uuid;
BEGIN
  v_user_id := auth.uid();
  IF v_user_id IS NULL THEN
    RETURN json_build_object('success', false, 'error', 'برای ارسال درخواست تماس باید وارد حساب کاربری شوید.');
  END IF;

  IF public.is_user_suspended(v_user_id) THEN
    RETURN json_build_object('success', false, 'error', 'حساب کاربری شما موقتاً معلق شده است و امکان ارسال درخواست تماس وجود ندارد.');
  END IF;

  IF public._get_app_setting_bool('contact_relay_paused', false) THEN
    RETURN json_build_object('success', false, 'error', 'ارسال درخواست‌های ارتباط امن موقتاً متوقف شده است. لطفاً کمی بعد دوباره تلاش کنید.');
  END IF;

  IF NOT public.is_email_confirmed() THEN
    RETURN json_build_object('success', false, 'error', 'برای ارسال درخواست تماس ابتدا ایمیل خود را تأیید کنید.');
  END IF;

  v_norm := public.normalize_farsi_text(COALESCE(p_person_name, ''));
  v_role := lower(btrim(COALESCE(p_person_role, '')));
  v_subject := lower(btrim(COALESCE(p_subject_type, '')));
  v_msg := btrim(COALESCE(p_message, ''));
  v_req_name := btrim(COALESCE(public.normalize_farsi_text(p_requester_name), ''));

  IF v_role NOT IN ('playwright', 'translator', 'director') THEN
    RETURN json_build_object('success', false, 'error', 'نقش مخاطب نامعتبر است.');
  END IF;

  IF v_subject NOT IN ('contact_info', 'read_script', 'stage_rights', 'collaboration') THEN
    RETURN json_build_object('success', false, 'error', 'موضوع درخواست نامعتبر است.');
  END IF;

  IF char_length(v_req_name) < 2 THEN
    RETURN json_build_object('success', false, 'error', 'لطفاً نام خود را وارد کنید.');
  END IF;

  IF char_length(v_msg) < 10 OR char_length(v_msg) > 2000 THEN
    RETURN json_build_object('success', false, 'error', 'متن پیام باید بین ۱۰ تا ۲۰۰۰ کاراکتر باشد.');
  END IF;

  SELECT
    pc.user_id,
    pc.person_name,
    COALESCE(up.accept_contact_requests, false) AS accepts_contact
  INTO v_target
  FROM public.person_profile_claims pc
  LEFT JOIN public.user_profiles up ON up.user_id = pc.user_id
  WHERE pc.person_name_norm = v_norm
    AND pc.status = 'approved'
  ORDER BY
    CASE WHEN pc.role = v_role THEN 0 ELSE 1 END,
    pc.reviewed_at DESC NULLS LAST
  LIMIT 1;

  IF FOUND AND v_target.accepts_contact THEN
    v_target_uid := v_target.user_id;
    v_target_name := v_target.person_name;
  ELSIF p_edition_id IS NOT NULL THEN
    SELECT
      e.submitted_by AS user_id,
      COALESCE(w.playwright_fa[1], NULLIF(btrim(COALESCE(p_person_name, '')), ''), 'نمایشنامه‌نویس') AS person_name,
      (COALESCE(e.allow_contact_requests, true) AND COALESCE(up.accept_contact_requests, true)) AS accepts_contact
    INTO v_target
    FROM public.farsi_editions e
    INNER JOIN public.works w ON w.id = e.work_id
    LEFT JOIN public.user_profiles up ON up.user_id = e.submitted_by
    WHERE e.id = p_edition_id
      AND e.publication_status = 'unproduced'
      AND e.submitted_by IS NOT NULL
      AND public.is_edition_publicly_visible(e.id);

    IF FOUND AND v_target.accepts_contact THEN
      v_target_uid := v_target.user_id;
      v_target_name := v_target.person_name;
      v_norm := COALESCE(NULLIF(public.normalize_farsi_text(v_target_name), ''), v_norm);
    END IF;
  END IF;

  IF v_target_uid IS NULL THEN
    RETURN json_build_object('success', false, 'error', 'امکان ارسال درخواست تماس برای این صفحه فعال نیست.');
  END IF;

  IF v_target_uid = v_user_id THEN
    RETURN json_build_object('success', false, 'error', 'نمی‌توانید به حساب کاربری خودتان درخواست تماس ارسال کنید.');
  END IF;

  PERFORM pg_advisory_xact_lock(
    hashtextextended('rate_limit:contact_request:user:' || v_user_id::text, 0)
  );

  SELECT COUNT(*) INTO v_recent_count
  FROM public.person_contact_requests
  WHERE requester_user_id = v_user_id
    AND created_at > now() - INTERVAL '24 hours';
  IF v_recent_count >= 5 THEN
    RETURN json_build_object('success', false, 'error', 'سقف ارسال درخواست تماس در ۲۴ ساعت گذشته تکمیل شده است.');
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.person_contact_requests
    WHERE requester_user_id = v_user_id
      AND target_user_id = v_target_uid
      AND status = 'pending'
  ) THEN
    RETURN json_build_object('success', false, 'error', 'شما هم‌اکنون یک درخواست در انتظار پاسخ برای این شخص دارید.');
  END IF;

  INSERT INTO public.person_contact_requests (
    target_user_id,
    person_name,
    person_name_norm,
    person_role,
    requester_user_id,
    requester_name,
    requester_group,
    requester_contact,
    subject_type,
    message,
    edition_id
  )
  VALUES (
    v_target_uid,
    v_target_name,
    v_norm,
    v_role,
    v_user_id,
    left(v_req_name, 160),
    NULLIF(left(btrim(COALESCE(p_requester_group, '')), 200), ''),
    NULLIF(left(btrim(COALESCE(p_requester_contact, '')), 200), ''),
    v_subject,
    v_msg,
    p_edition_id
  )
  RETURNING id INTO v_request_id;

  RETURN json_build_object(
    'success', true,
    'request_id', v_request_id
  );
EXCEPTION
  WHEN OTHERS THEN
    RAISE WARNING 'submit_person_contact_request failed: % (SQLSTATE %)', SQLERRM, SQLSTATE;
    RETURN json_build_object('success', false, 'error', 'خطای داخلی در ارسال درخواست رخ داد. لطفاً دوباره تلاش کنید.');
END;
$function$;

REVOKE ALL ON FUNCTION public.submit_person_contact_request(text, text, text, text, text, text, text, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.submit_person_contact_request(text, text, text, text, text, text, text, uuid) TO authenticated, service_role;

-- ────────────────────────────────────────────────────────────────────────────
-- 4. Upgrade admin_list_users + Add Suspension & Operations RPCs
-- ────────────────────────────────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION public.admin_list_users(
  p_search text DEFAULT NULL,
  p_role   text DEFAULT NULL,
  p_limit  integer DEFAULT 100,
  p_offset integer DEFAULT 0
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_caller_id uuid := auth.uid();
  v_limit     integer := LEAST(GREATEST(COALESCE(p_limit, 100), 1), 250);
  v_offset    integer := GREATEST(COALESCE(p_offset, 0), 0);
  v_role      text := NULLIF(btrim(COALESCE(p_role, '')), '');
  v_search    text := NULLIF(btrim(COALESCE(p_search, '')), '');
  v_pattern   text;
  v_total     bigint := 0;
  v_users     jsonb := '[]'::jsonb;
  v_counts    jsonb := '{}'::jsonb;
BEGIN
  IF v_caller_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  IF public.get_user_role() <> 'admin'::public.user_role_enum THEN
    RAISE EXCEPTION 'Admin privileges required';
  END IF;

  IF v_search IS NOT NULL THEN
    v_pattern := '%' || public._admin_escape_like(v_search) || '%';
  END IF;

  WITH base_users AS (
    SELECT
      u.id AS user_id,
      u.email::text AS email,
      COALESCE(
        NULLIF(btrim(up.display_name), ''),
        NULLIF(btrim(u.raw_user_meta_data->>'display_name'), ''),
        split_part(COALESCE(u.email::text, ''), '@', 1)
      ) AS display_name,
      COALESCE(ur.role::text, 'contributor') AS role,
      ur.granted_at AS role_granted_at,
      u.created_at,
      u.last_sign_in_at,
      COALESCE(up.city, '') AS city,
      COALESCE(sub_counts.submissions_total, 0) AS submissions_total,
      COALESCE(sub_counts.submissions_pending, 0) AS submissions_pending,
      COALESCE(edit_counts.edits_total, 0) AS edits_total,
      COALESCE(claim_counts.approved_claims, 0) AS approved_claims,
      (us.user_id IS NOT NULL AND (us.expires_at IS NULL OR us.expires_at > now())) AS is_suspended,
      CASE
        WHEN us.user_id IS NOT NULL AND (us.expires_at IS NULL OR us.expires_at > now())
        THEN us.suspended_at ELSE NULL
      END AS suspended_at,
      CASE
        WHEN us.user_id IS NOT NULL AND (us.expires_at IS NULL OR us.expires_at > now())
        THEN us.reason ELSE NULL
      END AS suspended_reason,
      CASE
        WHEN us.user_id IS NOT NULL AND (us.expires_at IS NULL OR us.expires_at > now())
        THEN us.expires_at ELSE NULL
      END AS suspended_expires_at
    FROM auth.users u
    LEFT JOIN public.user_roles ur ON ur.user_id = u.id
    LEFT JOIN public.user_profiles up ON up.user_id = u.id
    LEFT JOIN public.user_suspensions us ON us.user_id = u.id
    LEFT JOIN (
      SELECT
        submitted_by,
        COUNT(*) AS submissions_total,
        COUNT(*) FILTER (WHERE status = 'pending'::public.submission_status_enum) AS submissions_pending
      FROM public.pending_submissions
      WHERE submitted_by IS NOT NULL
      GROUP BY submitted_by
    ) sub_counts ON sub_counts.submitted_by = u.id
    LEFT JOIN (
      SELECT changed_by, COUNT(*) AS edits_total
      FROM public.edit_history
      WHERE changed_by IS NOT NULL
      GROUP BY changed_by
    ) edit_counts ON edit_counts.changed_by = u.id
    LEFT JOIN (
      SELECT user_id, COUNT(*) AS approved_claims
      FROM public.person_profile_claims
      WHERE status = 'approved'
      GROUP BY user_id
    ) claim_counts ON claim_counts.user_id = u.id
  ),
  filtered AS (
    SELECT *
    FROM base_users
    WHERE (
      v_role IS NULL
      OR v_role = 'all'
      OR (v_role = 'suspended' AND is_suspended = true)
      OR (v_role <> 'suspended' AND role = v_role)
    )
      AND (
        v_pattern IS NULL
        OR display_name ILIKE v_pattern ESCAPE E'\\'
        OR email ILIKE v_pattern ESCAPE E'\\'
        OR city ILIKE v_pattern ESCAPE E'\\'
      )
  )
  SELECT
    (SELECT COUNT(*) FROM filtered),
    COALESCE(
      (
        SELECT jsonb_agg(row_to_json(paged) ORDER BY
          CASE paged.role
            WHEN 'admin' THEN 1
            WHEN 'moderator' THEN 2
            ELSE 3
          END,
          paged.created_at DESC
        )
        FROM (
          SELECT *
          FROM filtered
          ORDER BY
            CASE role
              WHEN 'admin' THEN 1
              WHEN 'moderator' THEN 2
              ELSE 3
            END,
            created_at DESC
          LIMIT v_limit
          OFFSET v_offset
        ) paged
      ),
      '[]'::jsonb
    )
  INTO v_total, v_users;

  SELECT jsonb_build_object(
    'total', COUNT(*),
    'admin', COUNT(*) FILTER (WHERE COALESCE(ur.role::text, 'contributor') = 'admin'),
    'moderator', COUNT(*) FILTER (WHERE COALESCE(ur.role::text, 'contributor') = 'moderator'),
    'contributor', COUNT(*) FILTER (WHERE COALESCE(ur.role::text, 'contributor') NOT IN ('admin', 'moderator')),
    'suspended', COUNT(*) FILTER (WHERE us.user_id IS NOT NULL AND (us.expires_at IS NULL OR us.expires_at > now()))
  )
  INTO v_counts
  FROM auth.users u
  LEFT JOIN public.user_roles ur ON ur.user_id = u.id
  LEFT JOIN public.user_suspensions us ON us.user_id = u.id;

  RETURN jsonb_build_object(
    'success', true,
    'total', v_total,
    'counts', v_counts,
    'users', v_users
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.admin_list_users(text, text, integer, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_list_users(text, text, integer, integer) TO authenticated, service_role;

-- Suspend or restore a user account (admin only; cannot suspend self or admins)
CREATE OR REPLACE FUNCTION public.admin_set_user_suspension(
  p_target_user_id uuid,
  p_suspend        boolean,
  p_reason         text DEFAULT NULL,
  p_expires_at     timestamptz DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_caller_id    uuid := auth.uid();
  v_target_email text;
  v_target_role  public.user_role_enum;
  v_reason       text := NULLIF(left(btrim(COALESCE(p_reason, '')), 500), '');
BEGIN
  IF v_caller_id IS NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'Authentication required');
  END IF;

  IF public.get_user_role() <> 'admin'::public.user_role_enum THEN
    RETURN jsonb_build_object('success', false, 'error', 'Admin privileges required');
  END IF;

  IF p_target_user_id IS NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'شناسهٔ کاربر الزامی است.');
  END IF;

  IF v_caller_id = p_target_user_id THEN
    RETURN jsonb_build_object('success', false, 'error', 'نمی‌توانید حساب کاربری خودتان را معلق کنید.');
  END IF;

  SELECT email::text INTO v_target_email
  FROM auth.users
  WHERE id = p_target_user_id;

  IF v_target_email IS NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'کاربر مورد نظر یافت نشد.');
  END IF;

  SELECT COALESCE(role, 'contributor'::public.user_role_enum) INTO v_target_role
  FROM public.user_roles
  WHERE user_id = p_target_user_id;
  v_target_role := COALESCE(v_target_role, 'contributor'::public.user_role_enum);

  IF COALESCE(p_suspend, false) = true THEN
    IF v_target_role = 'admin'::public.user_role_enum THEN
      RETURN jsonb_build_object('success', false, 'error', 'برای تعلیق مدیر ابتدا نقش او را کاهش دهید.');
    END IF;

    IF p_expires_at IS NOT NULL AND p_expires_at <= now() THEN
      RETURN jsonb_build_object('success', false, 'error', 'تاریخ پایان تعلیق باید در آینده باشد.');
    END IF;

    INSERT INTO public.user_suspensions (user_id, reason, suspended_by, suspended_at, expires_at)
    VALUES (p_target_user_id, v_reason, v_caller_id, now(), p_expires_at)
    ON CONFLICT (user_id) DO UPDATE
      SET reason = EXCLUDED.reason,
          suspended_by = EXCLUDED.suspended_by,
          suspended_at = EXCLUDED.suspended_at,
          expires_at = EXCLUDED.expires_at;

    INSERT INTO public.admin_audit_log (
      actor_id,
      action,
      target_type,
      target_id,
      reason,
      details
    )
    VALUES (
      v_caller_id,
      'user_suspended',
      'user',
      p_target_user_id::text,
      v_reason,
      jsonb_build_object(
        'target_email', v_target_email,
        'expires_at', p_expires_at
      )
    );

    RETURN jsonb_build_object(
      'success', true,
      'suspended', true,
      'expires_at', p_expires_at
    );
  ELSE
    DELETE FROM public.user_suspensions
    WHERE user_id = p_target_user_id;

    INSERT INTO public.admin_audit_log (
      actor_id,
      action,
      target_type,
      target_id,
      reason,
      details
    )
    VALUES (
      v_caller_id,
      'user_unsuspended',
      'user',
      p_target_user_id::text,
      v_reason,
      jsonb_build_object('target_email', v_target_email)
    );

    RETURN jsonb_build_object(
      'success', true,
      'suspended', false
    );
  END IF;
END;
$function$;

REVOKE ALL ON FUNCTION public.admin_set_user_suspension(uuid, boolean, text, timestamptz) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_set_user_suspension(uuid, boolean, text, timestamptz) TO authenticated, service_role;

-- Privacy-preserving Operations & Delivery Health summary (admin only)
-- Never exposes private message text or requester contact details.
CREATE OR REPLACE FUNCTION public.admin_list_operations_health(
  p_limit integer DEFAULT 40
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_caller_id     uuid := auth.uid();
  v_limit         integer := LEAST(GREATEST(COALESCE(p_limit, 40), 1), 100);
  v_delivery      jsonb;
  v_failed        jsonb;
  v_auto_hidden   jsonb;
  v_top_flagged   jsonb;
BEGIN
  IF v_caller_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  IF public.get_user_role() <> 'admin'::public.user_role_enum THEN
    RAISE EXCEPTION 'Admin privileges required';
  END IF;

  SELECT jsonb_build_object(
    'pending', COUNT(*) FILTER (WHERE email_notification_status = 'pending'),
    'sending', COUNT(*) FILTER (WHERE email_notification_status = 'sending'),
    'failed', COUNT(*) FILTER (WHERE email_notification_status = 'failed'),
    'sent_24h', COUNT(*) FILTER (
      WHERE email_notification_status = 'sent'
        AND email_notified_at >= now() - interval '24 hours'
    )
  )
  INTO v_delivery
  FROM public.person_contact_requests;

  SELECT COALESCE(
    jsonb_agg(row_to_json(q) ORDER BY q.updated_at DESC),
    '[]'::jsonb
  )
  INTO v_failed
  FROM (
    SELECT
      r.id,
      r.person_name,
      r.subject_type,
      r.email_notification_status AS status,
      r.email_notification_attempts AS attempts,
      r.email_notification_last_error AS last_error,
      COALESCE(r.email_notification_updated_at, r.created_at) AS updated_at,
      r.created_at
    FROM public.person_contact_requests r
    WHERE r.email_notification_status = 'failed'
       OR (
         r.email_notification_status = 'sending'
         AND COALESCE(r.email_notification_updated_at, r.created_at) <= now() - interval '2 minutes'
       )
    ORDER BY COALESCE(r.email_notification_updated_at, r.created_at) DESC
    LIMIT v_limit
  ) q;

  SELECT COALESCE(
    jsonb_agg(row_to_json(h) ORDER BY h.auto_hidden_at DESC NULLS LAST),
    '[]'::jsonb
  )
  INTO v_auto_hidden
  FROM (
    SELECT
      e.id,
      e.title_fa,
      e.publication_status,
      COALESCE(e.flag_count, 0) AS flag_count,
      e.auto_hidden_at,
      COALESCE(
        NULLIF(btrim(up.display_name), ''),
        NULLIF(btrim(u.raw_user_meta_data->>'display_name'), ''),
        split_part(COALESCE(u.email::text, ''), '@', 1),
        'نامشخص'
      ) AS submitter_name,
      '/play/' || e.id::text AS href
    FROM public.farsi_editions e
    LEFT JOIN auth.users u ON u.id = e.submitted_by
    LEFT JOIN public.user_profiles up ON up.user_id = e.submitted_by
    WHERE e.is_auto_hidden = true
    ORDER BY e.auto_hidden_at DESC NULLS LAST
    LIMIT v_limit
  ) h;

  SELECT COALESCE(
    jsonb_agg(row_to_json(tf) ORDER BY tf.open_flags DESC, tf.latest_flag_at DESC),
    '[]'::jsonb
  )
  INTO v_top_flagged
  FROM (
    SELECT
      e.id,
      e.title_fa,
      e.publication_status,
      COALESCE(e.is_auto_hidden, false) AS is_auto_hidden,
      COUNT(*)::int AS open_flags,
      COUNT(DISTINCT f.user_id)::int AS distinct_reporters,
      MAX(f.created_at) AS latest_flag_at,
      '/play/' || e.id::text AS href
    FROM public.flags f
    JOIN public.farsi_editions e ON e.id = f.edition_id
    WHERE f.status = 'open'::public.flag_status_enum
    GROUP BY e.id, e.title_fa, e.publication_status, e.is_auto_hidden
    ORDER BY COUNT(*) DESC, MAX(f.created_at) DESC
    LIMIT v_limit
  ) tf;

  RETURN jsonb_build_object(
    'success', true,
    'delivery_counts', v_delivery,
    'failed_notifications', v_failed,
    'auto_hidden_editions', v_auto_hidden,
    'top_flagged_editions', v_top_flagged
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.admin_list_operations_health(integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_list_operations_health(integer) TO authenticated, service_role;

-- Restore an auto-hidden edition to public visibility (admin only, audited)
CREATE OR REPLACE FUNCTION public.admin_restore_auto_hidden_edition(
  p_edition_id    uuid,
  p_dismiss_flags boolean DEFAULT true,
  p_reason        text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_caller_id uuid := auth.uid();
  v_edition   record;
  v_dismissed integer := 0;
  v_reason    text := NULLIF(left(btrim(COALESCE(p_reason, '')), 500), '');
BEGIN
  IF v_caller_id IS NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'Authentication required');
  END IF;

  IF public.get_user_role() <> 'admin'::public.user_role_enum THEN
    RETURN jsonb_build_object('success', false, 'error', 'Admin privileges required');
  END IF;

  SELECT id, title_fa, is_auto_hidden
  INTO v_edition
  FROM public.farsi_editions
  WHERE id = p_edition_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'اثر مورد نظر یافت نشد.');
  END IF;

  IF COALESCE(p_dismiss_flags, true) THEN
    UPDATE public.flags
    SET status = 'dismissed'::public.flag_status_enum,
        resolved_by = v_caller_id,
        resolved_at = now()
    WHERE edition_id = p_edition_id
      AND status = 'open'::public.flag_status_enum;
    GET DIAGNOSTICS v_dismissed = ROW_COUNT;
  END IF;

  UPDATE public.farsi_editions
  SET is_auto_hidden = false,
      auto_hidden_at = NULL,
      flag_count = (
        SELECT COUNT(*) FROM public.flags
        WHERE edition_id = p_edition_id
          AND status = 'open'::public.flag_status_enum
      )
  WHERE id = p_edition_id;

  INSERT INTO public.admin_audit_log (
    actor_id,
    action,
    target_type,
    target_id,
    reason,
    details
  )
  VALUES (
    v_caller_id,
    'auto_hidden_restored',
    'edition',
    p_edition_id::text,
    v_reason,
    jsonb_build_object(
      'edition_title', v_edition.title_fa,
      'dismissed_flags', v_dismissed
    )
  );

  RETURN jsonb_build_object(
    'success', true,
    'dismissed_flags', v_dismissed
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.admin_restore_auto_hidden_edition(uuid, boolean, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_restore_auto_hidden_edition(uuid, boolean, text) TO authenticated, service_role;

-- Reset a failed or stale contact-relay notification so it can be retried cleanly (admin only, audited)
CREATE OR REPLACE FUNCTION public.admin_retry_contact_notification(
  p_request_id uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_caller_id uuid := auth.uid();
  v_row       record;
BEGIN
  IF v_caller_id IS NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'Authentication required');
  END IF;

  IF public.get_user_role() <> 'admin'::public.user_role_enum THEN
    RETURN jsonb_build_object('success', false, 'error', 'Admin privileges required');
  END IF;

  SELECT id, person_name, email_notification_status
  INTO v_row
  FROM public.person_contact_requests
  WHERE id = p_request_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'درخواست مورد نظر یافت نشد.');
  END IF;

  IF v_row.email_notification_status = 'sent' THEN
    RETURN jsonb_build_object('success', false, 'error', 'اعلان این درخواست پیش‌تر با موفقیت ارسال شده است.');
  END IF;

  UPDATE public.person_contact_requests
  SET email_notification_status = 'pending',
      email_notification_attempts = 0,
      email_notification_last_error = NULL,
      email_notification_updated_at = now()
  WHERE id = p_request_id;

  INSERT INTO public.admin_audit_log (
    actor_id,
    action,
    target_type,
    target_id,
    details
  )
  VALUES (
    v_caller_id,
    'notification_retry_queued',
    'contact_request',
    p_request_id::text,
    jsonb_build_object(
      'person_name', v_row.person_name,
      'previous_status', v_row.email_notification_status
    )
  );

  RETURN jsonb_build_object(
    'success', true,
    'request_id', p_request_id
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.admin_retry_contact_notification(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_retry_contact_notification(uuid) TO authenticated, service_role;
