-- ============================================================================
-- Migration: 20261230010000_site_feedback_and_feature_requests.sql
-- Purpose:
--   1. Create `public.site_feedback` table for feature requests, bug reports,
--      and general ideas from signed-in members and rate-limited guests.
--   2. Enforce strict RLS (admin-only direct reads, no direct client writes).
--   3. Add `public._notify_active_admins()` and an AFTER INSERT trigger to
--      notify active admins when new feedback is submitted.
--   4. Add authenticated member submission RPC (`public.submit_site_feedback`)
--      with suspension checks, advisory-locked per-user rate limiting, and
--      duplicate suppression.
--   5. Add strict admin-only triage RPCs (`public.admin_list_site_feedback`,
--      `public.admin_update_site_feedback`, `public.admin_delete_site_feedback`)
--      with audit logging and member status-update notifications.
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.site_feedback (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  category       text NOT NULL
                   CHECK (category IN ('feature_request', 'bug_report', 'general_idea')),
  title          text NOT NULL
                   CHECK (char_length(btrim(title)) BETWEEN 4 AND 120),
  description    text NOT NULL
                   CHECK (char_length(btrim(description)) BETWEEN 10 AND 2000),
  page_path      text
                   CHECK (
                     page_path IS NULL
                     OR (char_length(page_path) <= 300 AND page_path ~ '^/([^/][a-zA-Z0-9/_?&=%+.-]*)?$')
                   ),
  status         text NOT NULL DEFAULT 'new'
                   CHECK (status IN ('new', 'reviewing', 'planned', 'done', 'declined')),
  user_id        uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  guest_contact  text
                   CHECK (guest_contact IS NULL OR char_length(btrim(guest_contact)) <= 160),
  admin_reply    text
                   CHECK (admin_reply IS NULL OR char_length(btrim(admin_reply)) <= 1000),
  internal_notes text
                   CHECK (internal_notes IS NULL OR char_length(btrim(internal_notes)) <= 1000),
  reviewed_by    uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  reviewed_at    timestamptz,
  created_at     timestamptz NOT NULL DEFAULT now(),
  updated_at     timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_site_feedback_status_created
  ON public.site_feedback (status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_site_feedback_created
  ON public.site_feedback (created_at DESC);

CREATE INDEX IF NOT EXISTS idx_site_feedback_user_created
  ON public.site_feedback (user_id, created_at DESC)
  WHERE user_id IS NOT NULL;

ALTER TABLE public.site_feedback ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.site_feedback FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.site_feedback TO service_role;

DROP POLICY IF EXISTS "Admins can read site_feedback" ON public.site_feedback;
CREATE POLICY "Admins can read site_feedback"
  ON public.site_feedback
  FOR SELECT
  TO authenticated
  USING (
    public.get_user_role() = 'admin'::public.user_role_enum
    AND NOT public.is_user_suspended(auth.uid())
  );

-- ============================================================================
-- Helper: notify all active, non-suspended admin accounts
-- ============================================================================
CREATE OR REPLACE FUNCTION public._notify_active_admins(
  p_exclude_user_id uuid,
  p_event_type text,
  p_title text,
  p_body text DEFAULT NULL,
  p_action_url text DEFAULT '/admin?tab=feedback',
  p_entity_type text DEFAULT NULL,
  p_entity_id uuid DEFAULT NULL,
  p_metadata jsonb DEFAULT '{}'::jsonb,
  p_dedupe_prefix text DEFAULT NULL
)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_admin_id uuid;
  v_count integer := 0;
  v_inserted_id uuid;
BEGIN
  FOR v_admin_id IN
    SELECT ur.user_id
    FROM public.user_roles ur
    INNER JOIN auth.users u ON u.id = ur.user_id
    WHERE ur.role = 'admin'::public.user_role_enum
      AND ur.user_id IS DISTINCT FROM p_exclude_user_id
      AND NOT EXISTS (
        SELECT 1
        FROM public.user_suspensions s
        WHERE s.user_id = ur.user_id
          AND (s.expires_at IS NULL OR s.expires_at > now())
      )
  LOOP
    v_inserted_id := public._enqueue_user_notification(
      v_admin_id,
      'moderator_queue',
      p_event_type,
      p_title,
      p_body,
      p_action_url,
      p_entity_type,
      p_entity_id,
      p_metadata,
      CASE
        WHEN p_dedupe_prefix IS NOT NULL AND btrim(p_dedupe_prefix) <> ''
        THEN p_dedupe_prefix || ':' || v_admin_id::text
        ELSE NULL
      END
    );
    IF v_inserted_id IS NOT NULL THEN
      v_count := v_count + 1;
    END IF;
  END LOOP;

  RETURN v_count;
END;
$function$;

REVOKE ALL ON FUNCTION public._notify_active_admins(uuid, text, text, text, text, text, uuid, jsonb, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public._notify_active_admins(uuid, text, text, text, text, text, uuid, jsonb, text) FROM anon, authenticated;
GRANT EXECUTE ON FUNCTION public._notify_active_admins(uuid, text, text, text, text, text, uuid, jsonb, text) TO service_role;

-- ============================================================================
-- Trigger: notify active admins whenever new feedback is inserted
-- ============================================================================
CREATE OR REPLACE FUNCTION public._trg_notify_site_feedback_insert()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_category_label text;
  v_title text;
  v_body text;
BEGIN
  v_category_label := CASE NEW.category
    WHEN 'feature_request' THEN 'پیشنهاد قابلیت جدید'
    WHEN 'bug_report' THEN 'گزارش خطا'
    ELSE 'ایده و نظر عمومی'
  END;

  v_title := v_category_label || ': ' || left(NEW.title, 120);
  v_body := left(NEW.description, 220);

  PERFORM public._notify_active_admins(
    NEW.user_id,
    'site_feedback_submitted',
    v_title,
    v_body,
    '/admin?tab=feedback',
    'site_feedback',
    NEW.id,
    jsonb_build_object(
      'category', NEW.category,
      'is_guest', NEW.user_id IS NULL,
      'page_path', NEW.page_path
    ),
    'site_feedback:new:' || NEW.id::text
  );

  RETURN NEW;
END;
$function$;

REVOKE ALL ON FUNCTION public._trg_notify_site_feedback_insert() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_notify_site_feedback_insert ON public.site_feedback;
CREATE TRIGGER trg_notify_site_feedback_insert
  AFTER INSERT ON public.site_feedback
  FOR EACH ROW
  EXECUTE FUNCTION public._trg_notify_site_feedback_insert();

-- ============================================================================
-- RPC 1: Authenticated member feedback submission (rate-limited + validated)
-- ============================================================================
CREATE OR REPLACE FUNCTION public.submit_site_feedback(
  p_category text,
  p_title text,
  p_description text,
  p_page_path text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_user_id uuid := auth.uid();
  v_category text := btrim(COALESCE(p_category, ''));
  v_title text := btrim(COALESCE(p_title, ''));
  v_description text := btrim(COALESCE(p_description, ''));
  v_page_path text := NULLIF(btrim(COALESCE(p_page_path, '')), '');
  v_recent_count integer := 0;
  v_has_duplicate boolean := false;
  v_id uuid;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'برای ثبت بازخورد با حساب کاربری باید وارد شوید.';
  END IF;

  IF public.is_user_suspended(v_user_id) THEN
    RAISE EXCEPTION 'حساب کاربری شما موقتاً محدود شده و امکان ثبت بازخورد ندارد.';
  END IF;

  IF v_category NOT IN ('feature_request', 'bug_report', 'general_idea') THEN
    RAISE EXCEPTION 'دسته‌بندی بازخورد معتبر نیست.';
  END IF;

  IF char_length(v_title) < 4 OR char_length(v_title) > 120 THEN
    RAISE EXCEPTION 'عنوان باید بین ۴ تا ۱۲۰ نویسه باشد.';
  END IF;

  IF char_length(v_description) < 10 OR char_length(v_description) > 2000 THEN
    RAISE EXCEPTION 'توضیحات باید بین ۱۰ تا ۲۰۰۰ نویسه باشد.';
  END IF;

  IF v_page_path IS NOT NULL THEN
    IF char_length(v_page_path) > 300 OR v_page_path !~ '^/([^/][a-zA-Z0-9/_?&=%+.-]*)?$' THEN
      v_page_path := NULL;
    END IF;
  END IF;

  -- Serialize per-user checks to prevent concurrent rate-limit bypass
  PERFORM pg_advisory_xact_lock(hashtext('site_feedback_user:' || v_user_id::text));

  SELECT count(*)::integer
  INTO v_recent_count
  FROM public.site_feedback sf
  WHERE sf.user_id = v_user_id
    AND sf.created_at >= now() - interval '1 hour';

  IF v_recent_count >= 5 THEN
    RAISE EXCEPTION 'تعداد بازخوردهای ثبت‌شدهٔ شما در یک ساعت گذشته به سقف مجاز رسیده است. لطفاً کمی بعد دوباره تلاش کنید.';
  END IF;

  SELECT EXISTS (
    SELECT 1
    FROM public.site_feedback sf
    WHERE sf.user_id = v_user_id
      AND sf.category = v_category
      AND lower(sf.title) = lower(v_title)
      AND lower(sf.description) = lower(v_description)
      AND sf.created_at >= now() - interval '2 minutes'
  )
  INTO v_has_duplicate;

  IF v_has_duplicate THEN
    RAISE EXCEPTION 'این بازخورد لحظاتی پیش ثبت شده است.';
  END IF;

  INSERT INTO public.site_feedback (
    category,
    title,
    description,
    page_path,
    user_id
  )
  VALUES (
    v_category,
    v_title,
    v_description,
    v_page_path,
    v_user_id
  )
  RETURNING id INTO v_id;

  RETURN jsonb_build_object(
    'success', true,
    'id', v_id
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.submit_site_feedback(text, text, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.submit_site_feedback(text, text, text, text) TO authenticated, service_role;

-- ============================================================================
-- RPC 2: Admin list & filter site feedback
-- ============================================================================
CREATE OR REPLACE FUNCTION public.admin_list_site_feedback(
  p_status text DEFAULT 'all',
  p_category text DEFAULT 'all',
  p_search text DEFAULT NULL,
  p_limit integer DEFAULT 50,
  p_offset integer DEFAULT 0
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_caller_id uuid := auth.uid();
  v_status text := NULLIF(btrim(COALESCE(p_status, 'all')), '');
  v_category text := NULLIF(btrim(COALESCE(p_category, 'all')), '');
  v_search text := NULLIF(btrim(COALESCE(p_search, '')), '');
  v_limit integer := LEAST(GREATEST(COALESCE(p_limit, 50), 1), 200);
  v_offset integer := GREATEST(COALESCE(p_offset, 0), 0);
  v_pattern text;
  v_total bigint := 0;
  v_counts jsonb := '{}'::jsonb;
  v_items jsonb := '[]'::jsonb;
BEGIN
  IF v_caller_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  IF public.get_user_role() <> 'admin'::public.user_role_enum
     OR public.is_user_suspended(v_caller_id) THEN
    RAISE EXCEPTION 'Admin privileges required';
  END IF;

  IF v_status IS NOT NULL AND v_status <> 'all'
     AND v_status NOT IN ('new', 'reviewing', 'planned', 'done', 'declined') THEN
    v_status := 'all';
  END IF;

  IF v_category IS NOT NULL AND v_category <> 'all'
     AND v_category NOT IN ('feature_request', 'bug_report', 'general_idea') THEN
    v_category := 'all';
  END IF;

  IF v_search IS NOT NULL THEN
    v_pattern := '%' || public._admin_escape_like(v_search) || '%';
  END IF;

  SELECT jsonb_build_object(
    'total', count(*)::integer,
    'new', count(*) FILTER (WHERE status = 'new')::integer,
    'reviewing', count(*) FILTER (WHERE status = 'reviewing')::integer,
    'planned', count(*) FILTER (WHERE status = 'planned')::integer,
    'done', count(*) FILTER (WHERE status = 'done')::integer,
    'declined', count(*) FILTER (WHERE status = 'declined')::integer
  )
  INTO v_counts
  FROM public.site_feedback;

  WITH filtered AS (
    SELECT
      sf.id,
      sf.category,
      sf.title,
      sf.description,
      sf.page_path,
      sf.status,
      sf.user_id,
      COALESCE(NULLIF(btrim(p.display_name), ''), split_part(COALESCE(u.email, ''), '@', 1), '') AS submitter_name,
      COALESCE(u.email, '') AS submitter_email,
      sf.guest_contact,
      sf.admin_reply,
      sf.internal_notes,
      sf.reviewed_by,
      COALESCE(NULLIF(btrim(rp.display_name), ''), split_part(COALESCE(ru.email, ''), '@', 1), '') AS reviewer_name,
      sf.reviewed_at,
      sf.created_at,
      sf.updated_at
    FROM public.site_feedback sf
    LEFT JOIN public.user_profiles p ON p.user_id = sf.user_id
    LEFT JOIN auth.users u ON u.id = sf.user_id
    LEFT JOIN public.user_profiles rp ON rp.user_id = sf.reviewed_by
    LEFT JOIN auth.users ru ON ru.id = sf.reviewed_by
    WHERE (v_status IS NULL OR v_status = 'all' OR sf.status = v_status)
      AND (v_category IS NULL OR v_category = 'all' OR sf.category = v_category)
      AND (
        v_pattern IS NULL
        OR sf.title ILIKE v_pattern ESCAPE E'\\'
        OR sf.description ILIKE v_pattern ESCAPE E'\\'
        OR COALESCE(sf.guest_contact, '') ILIKE v_pattern ESCAPE E'\\'
        OR COALESCE(sf.page_path, '') ILIKE v_pattern ESCAPE E'\\'
        OR COALESCE(p.display_name, '') ILIKE v_pattern ESCAPE E'\\'
        OR COALESCE(u.email, '') ILIKE v_pattern ESCAPE E'\\'
      )
  )
  SELECT
    (SELECT count(*) FROM filtered),
    COALESCE(
      (
        SELECT jsonb_agg(
          jsonb_build_object(
            'id', f.id,
            'category', f.category,
            'title', f.title,
            'description', f.description,
            'page_path', f.page_path,
            'status', f.status,
            'user_id', f.user_id,
            'submitter_name', f.submitter_name,
            'submitter_email', f.submitter_email,
            'guest_contact', f.guest_contact,
            'admin_reply', f.admin_reply,
            'internal_notes', f.internal_notes,
            'reviewed_by', f.reviewed_by,
            'reviewer_name', f.reviewer_name,
            'reviewed_at', f.reviewed_at,
            'created_at', f.created_at,
            'updated_at', f.updated_at
          )
          ORDER BY f.created_at DESC
        )
        FROM (
          SELECT *
          FROM filtered
          ORDER BY created_at DESC
          LIMIT v_limit
          OFFSET v_offset
        ) f
      ),
      '[]'::jsonb
    )
  INTO v_total, v_items;

  RETURN jsonb_build_object(
    'success', true,
    'total', v_total,
    'counts', v_counts,
    'items', v_items
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.admin_list_site_feedback(text, text, text, integer, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_list_site_feedback(text, text, text, integer, integer) TO authenticated, service_role;

-- ============================================================================
-- RPC 3: Admin triage update (status, reply, internal notes + notification)
-- ============================================================================
CREATE OR REPLACE FUNCTION public.admin_update_site_feedback(
  p_id uuid,
  p_status text,
  p_admin_reply text DEFAULT NULL,
  p_internal_notes text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_caller_id uuid := auth.uid();
  v_status text := btrim(COALESCE(p_status, ''));
  v_reply text := NULLIF(btrim(COALESCE(p_admin_reply, '')), '');
  v_notes text := NULLIF(btrim(COALESCE(p_internal_notes, '')), '');
  v_existing public.site_feedback%ROWTYPE;
  v_status_label text;
  v_notif_title text;
  v_notif_body text;
  v_notified_id uuid;
  v_should_notify boolean := false;
BEGIN
  IF v_caller_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  IF public.get_user_role() <> 'admin'::public.user_role_enum
     OR public.is_user_suspended(v_caller_id) THEN
    RAISE EXCEPTION 'Admin privileges required';
  END IF;

  IF p_id IS NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'شناسهٔ بازخورد نامعتبر است.');
  END IF;

  IF v_status NOT IN ('new', 'reviewing', 'planned', 'done', 'declined') THEN
    RETURN jsonb_build_object('success', false, 'error', 'وضعیت انتخاب‌شده معتبر نیست.');
  END IF;

  IF v_reply IS NOT NULL AND char_length(v_reply) > 1000 THEN
    RETURN jsonb_build_object('success', false, 'error', 'پاسخ به کاربر نباید بیش از ۱۰۰۰ نویسه باشد.');
  END IF;

  IF v_notes IS NOT NULL AND char_length(v_notes) > 1000 THEN
    RETURN jsonb_build_object('success', false, 'error', 'یادداشت داخلی نباید بیش از ۱۰۰۰ نویسه باشد.');
  END IF;

  SELECT *
  INTO v_existing
  FROM public.site_feedback
  WHERE id = p_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'بازخورد مورد نظر یافت نشد.');
  END IF;

  UPDATE public.site_feedback
  SET
    status = v_status,
    admin_reply = v_reply,
    internal_notes = v_notes,
    reviewed_by = v_caller_id,
    reviewed_at = now(),
    updated_at = now()
  WHERE id = p_id;

  v_should_notify := (
    v_existing.user_id IS NOT NULL
    AND v_existing.user_id IS DISTINCT FROM v_caller_id
    AND (
      v_existing.status IS DISTINCT FROM v_status
      OR (v_reply IS NOT NULL AND v_existing.admin_reply IS DISTINCT FROM v_reply)
    )
  );

  IF v_should_notify THEN
    v_status_label := CASE v_status
      WHEN 'new' THEN 'جدید'
      WHEN 'reviewing' THEN 'در حال بررسی'
      WHEN 'planned' THEN 'برنامه‌ریزی‌شده'
      WHEN 'done' THEN 'انجام‌شده'
      WHEN 'declined' THEN 'ردشده'
      ELSE v_status
    END;

    v_notif_title := 'به‌روزرسانی وضعیت بازخورد: ' || left(v_existing.title, 110);
    v_notif_body := CASE
      WHEN v_reply IS NOT NULL THEN 'وضعیت: ' || v_status_label || ' — ' || left(v_reply, 420)
      ELSE 'وضعیت بازخورد شما به «' || v_status_label || '» تغییر یافت.'
    END;

    v_notified_id := public._enqueue_user_notification(
      v_existing.user_id,
      'moderation_outcome',
      'site_feedback_updated',
      v_notif_title,
      v_notif_body,
      '/account?tab=notifications',
      'site_feedback',
      v_existing.id,
      jsonb_build_object(
        'status', v_status,
        'category', v_existing.category,
        'has_reply', v_reply IS NOT NULL
      ),
      NULL
    );
  END IF;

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
    'site_feedback_updated',
    'site_feedback',
    p_id::text,
    v_reply,
    jsonb_build_object(
      'title', v_existing.title,
      'category', v_existing.category,
      'old_status', v_existing.status,
      'new_status', v_status,
      'has_reply', v_reply IS NOT NULL
    )
  );

  RETURN jsonb_build_object(
    'success', true,
    'id', p_id,
    'status', v_status,
    'notified_user', v_notified_id IS NOT NULL
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.admin_update_site_feedback(uuid, text, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_update_site_feedback(uuid, text, text, text) TO authenticated, service_role;

-- ============================================================================
-- RPC 4: Admin delete site feedback (spam/abuse cleanup)
-- ============================================================================
CREATE OR REPLACE FUNCTION public.admin_delete_site_feedback(
  p_id uuid,
  p_reason text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_caller_id uuid := auth.uid();
  v_reason text := NULLIF(btrim(COALESCE(p_reason, '')), '');
  v_existing public.site_feedback%ROWTYPE;
BEGIN
  IF v_caller_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  IF public.get_user_role() <> 'admin'::public.user_role_enum
     OR public.is_user_suspended(v_caller_id) THEN
    RAISE EXCEPTION 'Admin privileges required';
  END IF;

  IF p_id IS NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'شناسهٔ بازخورد نامعتبر است.');
  END IF;

  SELECT *
  INTO v_existing
  FROM public.site_feedback
  WHERE id = p_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'بازخورد مورد نظر یافت نشد.');
  END IF;

  DELETE FROM public.site_feedback
  WHERE id = p_id;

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
    'site_feedback_deleted',
    'site_feedback',
    p_id::text,
    v_reason,
    jsonb_build_object(
      'title', v_existing.title,
      'category', v_existing.category,
      'old_status', v_existing.status
    )
  );

  RETURN jsonb_build_object(
    'success', true,
    'id', p_id
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.admin_delete_site_feedback(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_delete_site_feedback(uuid, text) TO authenticated, service_role;
