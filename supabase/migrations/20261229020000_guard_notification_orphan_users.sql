-- ============================================================================
-- Migration: 20261229020000_guard_notification_orphan_users.sql
-- Purpose:
--   Prevent FK violations on public.user_notifications_user_id_fkey when
--   public.user_roles (or any trigger source table) contains orphaned user_id
--   values that no longer exist in auth.users:
--     1. public._enqueue_user_notification(): return NULL if p_user_id is missing
--        from auth.users.
--     2. public._notify_active_moderators(): INNER JOIN auth.users so orphaned
--        moderator/admin role rows are skipped.
-- ============================================================================

CREATE OR REPLACE FUNCTION public._enqueue_user_notification(
  p_user_id uuid,
  p_category text,
  p_event_type text,
  p_title text,
  p_body text DEFAULT NULL,
  p_action_url text DEFAULT NULL,
  p_entity_type text DEFAULT NULL,
  p_entity_id uuid DEFAULT NULL,
  p_metadata jsonb DEFAULT '{}'::jsonb,
  p_dedupe_key text DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_enabled boolean := true;
  v_title text;
  v_body text;
  v_action_url text;
  v_dedupe_key text;
  v_notification_id uuid;
BEGIN
  IF p_user_id IS NULL THEN
    RETURN NULL;
  END IF;

  -- Skip orphaned user references (deleted auth.users rows) so notification
  -- triggers never break submissions, claims, contact requests, or auto-hide.
  IF NOT EXISTS (SELECT 1 FROM auth.users u WHERE u.id = p_user_id) THEN
    RETURN NULL;
  END IF;

  IF p_category NOT IN (
    'contact_borrow',
    'moderation_outcome',
    'person_claim',
    'moderator_queue',
    'lending_reminder'
  ) THEN
    RETURN NULL;
  END IF;

  v_title := left(btrim(COALESCE(p_title, '')), 200);
  IF v_title = '' THEN
    RETURN NULL;
  END IF;

  v_body := NULLIF(left(btrim(COALESCE(p_body, '')), 600), '');
  v_dedupe_key := NULLIF(left(btrim(COALESCE(p_dedupe_key, '')), 200), '');

  v_action_url := NULLIF(btrim(COALESCE(p_action_url, '')), '');
  IF v_action_url IS NOT NULL
     AND (char_length(v_action_url) > 300 OR v_action_url !~ '^/[a-zA-Z0-9/_?&=%.-]*$') THEN
    v_action_url := NULL;
  END IF;

  SELECT
    CASE p_category
      WHEN 'contact_borrow' THEN COALESCE(pref.contact_borrow, true)
      WHEN 'moderation_outcome' THEN COALESCE(pref.moderation_outcome, true)
      WHEN 'person_claim' THEN COALESCE(pref.person_claim, true)
      WHEN 'moderator_queue' THEN COALESCE(pref.moderator_queue, true)
      WHEN 'lending_reminder' THEN COALESCE(pref.lending_reminder, true)
      ELSE true
    END
  INTO v_enabled
  FROM public.user_notification_preferences pref
  WHERE pref.user_id = p_user_id;

  IF NOT COALESCE(v_enabled, true) THEN
    RETURN NULL;
  END IF;

  INSERT INTO public.user_notifications (
    user_id,
    category,
    event_type,
    title,
    body,
    action_url,
    entity_type,
    entity_id,
    metadata,
    dedupe_key
  )
  VALUES (
    p_user_id,
    p_category,
    left(btrim(COALESCE(p_event_type, 'general')), 64),
    v_title,
    v_body,
    v_action_url,
    NULLIF(left(btrim(COALESCE(p_entity_type, '')), 64), ''),
    p_entity_id,
    COALESCE(p_metadata, '{}'::jsonb),
    v_dedupe_key
  )
  ON CONFLICT (user_id, dedupe_key) WHERE dedupe_key IS NOT NULL DO NOTHING
  RETURNING id INTO v_notification_id;

  RETURN v_notification_id;
END;
$function$;

REVOKE ALL ON FUNCTION public._enqueue_user_notification(uuid, text, text, text, text, text, text, uuid, jsonb, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public._enqueue_user_notification(uuid, text, text, text, text, text, text, uuid, jsonb, text) FROM anon, authenticated;
GRANT EXECUTE ON FUNCTION public._enqueue_user_notification(uuid, text, text, text, text, text, text, uuid, jsonb, text) TO service_role;

CREATE OR REPLACE FUNCTION public._notify_active_moderators(
  p_exclude_user_id uuid,
  p_event_type text,
  p_title text,
  p_body text DEFAULT NULL,
  p_action_url text DEFAULT '/moderate',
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
  v_mod_id uuid;
  v_count integer := 0;
  v_inserted_id uuid;
BEGIN
  FOR v_mod_id IN
    SELECT ur.user_id
    FROM public.user_roles ur
    INNER JOIN auth.users u ON u.id = ur.user_id
    WHERE ur.role IN ('moderator'::public.user_role_enum, 'admin'::public.user_role_enum)
      AND ur.user_id IS DISTINCT FROM p_exclude_user_id
      AND NOT EXISTS (
        SELECT 1
        FROM public.user_suspensions s
        WHERE s.user_id = ur.user_id
          AND (s.expires_at IS NULL OR s.expires_at > now())
      )
  LOOP
    v_inserted_id := public._enqueue_user_notification(
      v_mod_id,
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
        THEN p_dedupe_prefix || ':' || v_mod_id::text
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

REVOKE ALL ON FUNCTION public._notify_active_moderators(uuid, text, text, text, text, text, uuid, jsonb, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public._notify_active_moderators(uuid, text, text, text, text, text, uuid, jsonb, text) FROM anon, authenticated;
GRANT EXECUTE ON FUNCTION public._notify_active_moderators(uuid, text, text, text, text, text, uuid, jsonb, text) TO service_role;
