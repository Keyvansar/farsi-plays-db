-- ============================================================================
-- Migration: 20261229010000_user_notifications_system.sql
-- Purpose:
--   Realtime Persian Notification System + Lending Return Due Date Reminders:
--     1. public.user_notifications (strict RLS, Realtime publication, dedupe)
--     2. public.user_notification_preferences (per-category + realtime toasts)
--     3. Optional lending_due_at column on public.user_library_entries +
--        updated reset trigger, get_my_library(), and set_edition_lending_status()
--     4. Internal notification helpers (_enqueue_user_notification,
--        _notify_active_moderators)
--     5. Database triggers covering:
--          - Contact & borrow requests (incoming + response/decline)
--          - Submission & edit moderation outcomes + moderator queue alerts
--          - Person profile claim decisions + moderator queue alerts
--          - Auto-hidden flagged editions -> moderator queue alerts
--     6. Authenticated RPCs:
--          - sync_lending_due_notifications()
--          - get_my_notifications()
--          - mark_notification_read()
--          - mark_all_notifications_read()
--          - delete_notification()
--          - get_notification_preferences()
--          - update_notification_preferences()
-- ============================================================================

-- ────────────────────────────────────────────────────────────────────────────
-- 1. Notification Tables & Strict RLS / Privileges
-- ────────────────────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS public.user_notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  category text NOT NULL
    CHECK (category IN (
      'contact_borrow',
      'moderation_outcome',
      'person_claim',
      'moderator_queue',
      'lending_reminder'
    )),
  event_type text NOT NULL
    CHECK (btrim(event_type) <> '' AND char_length(event_type) <= 64),
  title text NOT NULL
    CHECK (btrim(title) <> '' AND char_length(title) <= 200),
  body text
    CHECK (body IS NULL OR char_length(body) <= 600),
  action_url text
    CHECK (
      action_url IS NULL
      OR (btrim(action_url) ~ '^/[a-zA-Z0-9/_?&=%.-]*$' AND char_length(action_url) <= 300)
    ),
  entity_type text
    CHECK (entity_type IS NULL OR char_length(entity_type) <= 64),
  entity_id uuid,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  dedupe_key text
    CHECK (dedupe_key IS NULL OR char_length(dedupe_key) <= 200),
  is_read boolean NOT NULL DEFAULT false,
  read_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_user_notifications_user_created
  ON public.user_notifications (user_id, created_at DESC, id DESC);

CREATE INDEX IF NOT EXISTS idx_user_notifications_user_unread
  ON public.user_notifications (user_id, created_at DESC)
  WHERE is_read = false;

CREATE UNIQUE INDEX IF NOT EXISTS idx_user_notifications_user_dedupe
  ON public.user_notifications (user_id, dedupe_key)
  WHERE dedupe_key IS NOT NULL;

ALTER TABLE public.user_notifications ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.user_notifications FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.user_notifications TO authenticated;
GRANT ALL ON TABLE public.user_notifications TO service_role;

DROP POLICY IF EXISTS "Users view own notifications" ON public.user_notifications;
CREATE POLICY "Users view own notifications"
  ON public.user_notifications
  FOR SELECT
  TO authenticated
  USING ((SELECT auth.uid()) = user_id);

-- Enable Supabase Realtime Postgres Changes on user_notifications
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime')
     AND NOT EXISTS (
       SELECT 1
       FROM pg_publication_tables
       WHERE pubname = 'supabase_realtime'
         AND schemaname = 'public'
         AND tablename = 'user_notifications'
     ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.user_notifications;
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS public.user_notification_preferences (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  contact_borrow boolean NOT NULL DEFAULT true,
  moderation_outcome boolean NOT NULL DEFAULT true,
  person_claim boolean NOT NULL DEFAULT true,
  moderator_queue boolean NOT NULL DEFAULT true,
  lending_reminder boolean NOT NULL DEFAULT true,
  realtime_toasts boolean NOT NULL DEFAULT true,
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.user_notification_preferences ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.user_notification_preferences FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.user_notification_preferences TO authenticated;
GRANT ALL ON TABLE public.user_notification_preferences TO service_role;

DROP POLICY IF EXISTS "Users view own notification preferences" ON public.user_notification_preferences;
CREATE POLICY "Users view own notification preferences"
  ON public.user_notification_preferences
  FOR SELECT
  TO authenticated
  USING ((SELECT auth.uid()) = user_id);

-- ────────────────────────────────────────────────────────────────────────────
-- 2. Extend public.user_library_entries with optional lending_due_at date
-- ────────────────────────────────────────────────────────────────────────────

ALTER TABLE public.user_library_entries
  ADD COLUMN IF NOT EXISTS lending_due_at date;

CREATE INDEX IF NOT EXISTS idx_user_library_entries_lent_due
  ON public.user_library_entries (user_id, lending_due_at)
  WHERE is_owned = true AND lending_status = 'lent';

CREATE OR REPLACE FUNCTION public.trg_user_library_entries_reset_lending()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
  IF COALESCE(NEW.is_owned, false) = false THEN
    NEW.lending_status := 'private';
    NEW.lending_terms := NULL;
    NEW.borrower_note := NULL;
    NEW.legacy_lending_note := NULL;
    NEW.lending_due_at := NULL;
  ELSIF NEW.lending_status IS NULL OR NEW.lending_status NOT IN ('private', 'available', 'lent') THEN
    NEW.lending_status := 'private';
  END IF;

  IF NEW.lending_status = 'private' THEN
    NEW.lending_terms := NULL;
    NEW.borrower_note := NULL;
    NEW.legacy_lending_note := NULL;
    NEW.lending_due_at := NULL;
  ELSIF NEW.lending_status = 'available' THEN
    NEW.borrower_note := NULL;
    NEW.lending_due_at := NULL;
  END IF;

  RETURN NEW;
END;
$function$;

REVOKE ALL ON FUNCTION public.trg_user_library_entries_reset_lending() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.trg_user_library_entries_reset_lending() TO authenticated, service_role;

-- Update get_my_library() to include owner-private lending_due_at
CREATE OR REPLACE FUNCTION public.get_my_library()
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_user_id uuid;
  v_entries json;
  v_book_entries json;
  v_lists json;
  v_tags json;
  v_goals json;
  v_auto_fill boolean := true;
  v_show_public boolean := false;
BEGIN
  v_user_id := auth.uid();
  IF v_user_id IS NULL THEN
    RETURN json_build_object('success', false, 'error', 'Authentication required');
  END IF;

  SELECT
    COALESCE(up.auto_fill_reading_dates, true),
    COALESCE(up.show_reading_stats_publicly, false)
  INTO v_auto_fill, v_show_public
  FROM public.user_profiles up
  WHERE up.user_id = v_user_id;

  SELECT COALESCE(json_agg(l ORDER BY l.created_at ASC), '[]'::json) INTO v_lists
  FROM (
    SELECT
      rl.id,
      rl.name,
      rl.description,
      rl.created_at,
      rl.updated_at,
      (SELECT COUNT(*) FROM public.user_reading_list_items rli WHERE rli.list_id = rl.id) AS play_count,
      (SELECT COUNT(*) FROM public.user_reading_list_books rlb WHERE rlb.list_id = rl.id) AS book_count,
      (
        (SELECT COUNT(*) FROM public.user_reading_list_items rli WHERE rli.list_id = rl.id)
        + (SELECT COUNT(*) FROM public.user_reading_list_books rlb WHERE rlb.list_id = rl.id)
      ) AS item_count
    FROM public.user_reading_lists rl
    WHERE rl.user_id = v_user_id
  ) l;

  SELECT COALESCE(json_agg(t ORDER BY t.name ASC), '[]'::json) INTO v_tags
  FROM (
    SELECT
      pt.id,
      pt.name,
      pt.color,
      pt.created_at,
      pt.updated_at,
      (SELECT COUNT(*) FROM public.user_library_entry_tags let WHERE let.tag_id = pt.id) AS play_count,
      (SELECT COUNT(*) FROM public.user_book_library_tags blt WHERE blt.tag_id = pt.id) AS book_count,
      (
        (SELECT COUNT(*) FROM public.user_library_entry_tags let WHERE let.tag_id = pt.id)
        + (SELECT COUNT(*) FROM public.user_book_library_tags blt WHERE blt.tag_id = pt.id)
      ) AS item_count
    FROM public.user_personal_tags pt
    WHERE pt.user_id = v_user_id
  ) t;

  SELECT COALESCE(json_agg(g ORDER BY g.solar_year DESC), '[]'::json) INTO v_goals
  FROM (
    SELECT
      rg.solar_year,
      rg.target_plays,
      rg.target_pages,
      rg.updated_at
    FROM public.user_reading_goals rg
    WHERE rg.user_id = v_user_id
  ) g;

  SELECT COALESCE(json_agg(row_data ORDER BY row_data.updated_at DESC), '[]'::json) INTO v_entries
  FROM (
    SELECT
      le.id,
      le.edition_id,
      le.reading_status,
      le.is_owned,
      le.lending_status,
      le.lending_terms,
      le.borrower_note,
      le.legacy_lending_note,
      le.lending_due_at,
      le.personal_note,
      le.started_at,
      le.finished_at,
      le.created_at,
      le.updated_at,
      fe.title_fa,
      fe.publisher,
      fe.publication_year_solar,
      fe.publication_year_gregorian,
      fe.publication_status,
      fe.translator_fa,
      fe.page_count,
      fe.cast_total,
      fe.duration_minutes,
      w.playwright_fa,
      w.original_title,
      w.source_language,
      COALESCE(
        (
          SELECT array_agg(rli.list_id)
          FROM public.user_reading_list_items rli
          INNER JOIN public.user_reading_lists rl ON rl.id = rli.list_id
          WHERE rli.edition_id = le.edition_id AND rl.user_id = v_user_id
        ),
        '{}'::uuid[]
      ) AS list_ids,
      COALESCE(
        (
          SELECT array_agg(let.tag_id)
          FROM public.user_library_entry_tags let
          INNER JOIN public.user_personal_tags pt ON pt.id = let.tag_id
          WHERE let.edition_id = le.edition_id AND pt.user_id = v_user_id
        ),
        '{}'::uuid[]
      ) AS tag_ids
    FROM public.user_library_entries le
    INNER JOIN public.farsi_editions fe ON fe.id = le.edition_id
    LEFT JOIN public.works w ON w.id = fe.work_id
    WHERE le.user_id = v_user_id
  ) row_data;

  SELECT COALESCE(json_agg(book_row ORDER BY book_row.updated_at DESC), '[]'::json) INTO v_book_entries
  FROM (
    SELECT
      ble.id,
      ble.book_id,
      ble.reading_status,
      ble.is_owned,
      ble.personal_note,
      ble.started_at,
      ble.finished_at,
      ble.created_at,
      ble.updated_at,
      b.title_fa,
      b.publisher,
      b.isbn,
      b.publication_year_solar,
      b.publication_year_gregorian,
      b.publication_status,
      b.total_page_count,
      b.is_collection,
      COALESCE(
        (
          SELECT COUNT(*)::integer
          FROM public.farsi_editions fe
          WHERE fe.book_id = b.id
        ),
        0
      ) AS play_count,
      COALESCE(
        (
          SELECT array_agg(DISTINCT p_name)
          FROM public.farsi_editions fe
          INNER JOIN public.works w ON w.id = fe.work_id
          CROSS JOIN LATERAL unnest(COALESCE(w.playwright_fa, '{}'::text[])) AS p_name
          WHERE fe.book_id = b.id AND NULLIF(btrim(p_name), '') IS NOT NULL
        ),
        '{}'::text[]
      ) AS playwrights_fa,
      COALESCE(
        (
          SELECT array_agg(DISTINCT t_name)
          FROM public.farsi_editions fe
          CROSS JOIN LATERAL unnest(COALESCE(fe.translator_fa, '{}'::text[])) AS t_name
          WHERE fe.book_id = b.id AND NULLIF(btrim(t_name), '') IS NOT NULL
        ),
        '{}'::text[]
      ) AS translators_fa,
      COALESCE(
        (
          SELECT array_agg(rlb.list_id)
          FROM public.user_reading_list_books rlb
          INNER JOIN public.user_reading_lists rl ON rl.id = rlb.list_id
          WHERE rlb.book_id = ble.book_id AND rl.user_id = v_user_id
        ),
        '{}'::uuid[]
      ) AS list_ids,
      COALESCE(
        (
          SELECT array_agg(blt.tag_id)
          FROM public.user_book_library_tags blt
          INNER JOIN public.user_personal_tags pt ON pt.id = blt.tag_id
          WHERE blt.book_id = ble.book_id AND pt.user_id = v_user_id
        ),
        '{}'::uuid[]
      ) AS tag_ids
    FROM public.user_book_library_entries ble
    INNER JOIN public.books b ON b.id = ble.book_id
    WHERE ble.user_id = v_user_id
  ) book_row;

  RETURN json_build_object(
    'success', true,
    'lists', v_lists,
    'tags', v_tags,
    'entries', v_entries,
    'book_entries', v_book_entries,
    'goals', v_goals,
    'preferences', json_build_object(
      'auto_fill_reading_dates', COALESCE(v_auto_fill, true),
      'show_reading_stats_publicly', COALESCE(v_show_public, false)
    )
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.get_my_library() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.get_my_library() FROM anon;
GRANT EXECUTE ON FUNCTION public.get_my_library() TO authenticated, service_role;

-- Replace set_edition_lending_status to support optional lending_due_at
DROP FUNCTION IF EXISTS public.set_edition_lending_status(uuid, text, text, text, boolean, boolean);

CREATE OR REPLACE FUNCTION public.set_edition_lending_status(
  p_edition_id uuid,
  p_lending_status text,
  p_lending_terms text DEFAULT NULL,
  p_borrower_note text DEFAULT NULL,
  p_update_lending_terms boolean DEFAULT false,
  p_update_borrower_note boolean DEFAULT false,
  p_lending_due_at date DEFAULT NULL,
  p_update_lending_due_at boolean DEFAULT false
)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_user_id uuid;
  v_status text;
  v_terms text;
  v_borrower_note text;
  v_legacy_note text;
  v_due_at date;
  v_entry public.user_library_entries%ROWTYPE;
BEGIN
  v_user_id := auth.uid();
  IF v_user_id IS NULL THEN
    RETURN json_build_object('success', false, 'error', 'برای تغییر وضعیت امانت باید وارد حساب کاربری شوید.');
  END IF;

  IF public.is_user_suspended(v_user_id) THEN
    RETURN json_build_object('success', false, 'error', 'حساب کاربری شما به طور موقت محدود شده است.');
  END IF;

  IF p_edition_id IS NULL THEN
    RETURN json_build_object('success', false, 'error', 'شناسهٔ نمایشنامه نامعتبر است.');
  END IF;

  v_status := lower(btrim(COALESCE(p_lending_status, 'private')));
  IF v_status NOT IN ('private', 'available', 'lent') THEN
    RETURN json_build_object('success', false, 'error', 'وضعیت امانت نامعتبر است.');
  END IF;

  SELECT *
  INTO v_entry
  FROM public.user_library_entries
  WHERE user_id = v_user_id
    AND edition_id = p_edition_id
  FOR UPDATE;

  IF NOT FOUND THEN
    IF v_status = 'private' THEN
      RETURN json_build_object(
        'success', true,
        'edition_id', p_edition_id,
        'lending_status', 'private',
        'lending_terms', NULL,
        'borrower_note', NULL,
        'legacy_lending_note', NULL,
        'lending_due_at', NULL
      );
    END IF;

    RETURN json_build_object(
      'success', false,
      'error', 'برای فعال‌سازی امانت، ابتدا این نمایشنامه را با گزینهٔ «دارم» در کتابخانه ثبت کنید.'
    );
  END IF;

  IF v_status IN ('available', 'lent') AND COALESCE(v_entry.is_owned, false) = false THEN
    RETURN json_build_object(
      'success', false,
      'error', 'برای فعال‌سازی امانت، ابتدا گزینهٔ «دارم» را فعال کنید.'
    );
  END IF;

  IF v_status = 'private' THEN
    v_terms := NULL;
    v_borrower_note := NULL;
    v_legacy_note := NULL;
    v_due_at := NULL;
  ELSE
    IF COALESCE(p_update_lending_terms, false) THEN
      v_terms := NULLIF(btrim(COALESCE(public.normalize_farsi_text(p_lending_terms), '')), '');
      IF v_terms IS NOT NULL AND char_length(v_terms) > 300 THEN
        RETURN json_build_object('success', false, 'error', 'شرایط امانت نمی‌تواند بیش از ۳۰۰ کاراکتر باشد.');
      END IF;
      v_legacy_note := NULL;
    ELSE
      v_terms := v_entry.lending_terms;
      v_legacy_note := v_entry.legacy_lending_note;
    END IF;

    IF v_status = 'available' THEN
      v_borrower_note := NULL;
      v_due_at := NULL;
    ELSE
      IF COALESCE(p_update_borrower_note, false) THEN
        v_borrower_note := NULLIF(btrim(COALESCE(public.normalize_farsi_text(p_borrower_note), '')), '');
        IF v_borrower_note IS NOT NULL AND char_length(v_borrower_note) > 200 THEN
          RETURN json_build_object('success', false, 'error', 'یادداشت خصوصی امانت‌گیرنده نمی‌تواند بیش از ۲۰۰ کاراکتر باشد.');
        END IF;
      ELSE
        v_borrower_note := v_entry.borrower_note;
      END IF;

      IF COALESCE(p_update_lending_due_at, false) THEN
        v_due_at := p_lending_due_at;
      ELSE
        v_due_at := v_entry.lending_due_at;
      END IF;
    END IF;
  END IF;

  UPDATE public.user_library_entries
  SET lending_status = v_status,
      lending_terms = v_terms,
      borrower_note = v_borrower_note,
      legacy_lending_note = v_legacy_note,
      lending_due_at = v_due_at,
      updated_at = now()
  WHERE id = v_entry.id
    AND user_id = v_user_id;

  RETURN json_build_object(
    'success', true,
    'edition_id', p_edition_id,
    'lending_status', v_status,
    'lending_terms', v_terms,
    'borrower_note', v_borrower_note,
    'legacy_lending_note', v_legacy_note,
    'lending_due_at', v_due_at
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.set_edition_lending_status(uuid, text, text, text, boolean, boolean, date, boolean) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.set_edition_lending_status(uuid, text, text, text, boolean, boolean, date, boolean) FROM anon;
GRANT EXECUTE ON FUNCTION public.set_edition_lending_status(uuid, text, text, text, boolean, boolean, date, boolean) TO authenticated, service_role;

-- ────────────────────────────────────────────────────────────────────────────
-- 3. Internal Notification Enqueue & Fan-Out Helpers (service_role / triggers)
-- ────────────────────────────────────────────────────────────────────────────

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

-- ────────────────────────────────────────────────────────────────────────────
-- 4. Database Triggers for Automatic Notification Generation
-- ────────────────────────────────────────────────────────────────────────────

-- 4a. Contact & Borrow Requests (person_contact_requests)
CREATE OR REPLACE FUNCTION public.trg_notify_contact_request()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_edition_title text;
  v_is_borrow boolean;
  v_title text;
  v_body text;
BEGIN
  v_is_borrow := (NEW.subject_type = 'borrow_copy');

  IF NEW.edition_id IS NOT NULL THEN
    SELECT fe.title_fa INTO v_edition_title
    FROM public.farsi_editions fe
    WHERE fe.id = NEW.edition_id;
  END IF;

  IF TG_OP = 'INSERT' THEN
    IF v_is_borrow THEN
      v_title := 'درخواست جدید امانت نسخه';
      v_body := COALESCE(NEW.requester_name, 'کاربر عضو')
        || CASE WHEN v_edition_title IS NOT NULL THEN ' برای نمایشنامهٔ «' || v_edition_title || '»' ELSE '' END
        || ' درخواست امانت ارسال کرده است.';
    ELSE
      v_title := 'درخواست تماس جدید دریافت شد';
      v_body := COALESCE(NEW.requester_name, 'کاربر عضو')
        || CASE WHEN v_edition_title IS NOT NULL THEN ' دربارهٔ «' || v_edition_title || '»' ELSE '' END
        || ' پیام تماس ارسال کرده است.';
    END IF;

    PERFORM public._enqueue_user_notification(
      NEW.target_user_id,
      'contact_borrow',
      CASE WHEN v_is_borrow THEN 'borrow_request_received' ELSE 'contact_request_received' END,
      v_title,
      v_body,
      '/account?tab=contacts',
      'contact_request',
      NEW.id,
      jsonb_build_object(
        'subject_type', NEW.subject_type,
        'edition_id', NEW.edition_id,
        'edition_title', v_edition_title,
        'requester_name', NEW.requester_name
      ),
      'contact_req_in:' || NEW.id::text
    );
  ELSIF TG_OP = 'UPDATE' AND OLD.status = 'pending' AND NEW.status IN ('responded', 'declined') THEN
    IF NEW.status = 'responded' THEN
      v_title := CASE
        WHEN v_is_borrow THEN 'پاسخ به درخواست امانت شما'
        ELSE 'پاسخ به درخواست تماس شما'
      END;
      v_body := COALESCE(NEW.person_name, 'طرف مقابل')
        || CASE WHEN v_edition_title IS NOT NULL THEN ' دربارهٔ «' || v_edition_title || '»' ELSE '' END
        || ' به درخواست شما پاسخ داد.';
    ELSE
      v_title := CASE
        WHEN v_is_borrow THEN 'درخواست امانت شما پذیرفته نشد'
        ELSE 'درخواست تماس شما رد شد'
      END;
      v_body := COALESCE(NEW.person_name, 'طرف مقابل')
        || CASE WHEN v_edition_title IS NOT NULL THEN ' دربارهٔ «' || v_edition_title || '»' ELSE '' END
        || ' در حال حاضر امکان پذیرش درخواست را نداشت.';
    END IF;

    PERFORM public._enqueue_user_notification(
      NEW.requester_user_id,
      'contact_borrow',
      CASE
        WHEN v_is_borrow AND NEW.status = 'responded' THEN 'borrow_request_responded'
        WHEN v_is_borrow AND NEW.status = 'declined' THEN 'borrow_request_declined'
        WHEN NEW.status = 'responded' THEN 'contact_request_responded'
        ELSE 'contact_request_declined'
      END,
      v_title,
      v_body,
      '/account?tab=contacts',
      'contact_request',
      NEW.id,
      jsonb_build_object(
        'subject_type', NEW.subject_type,
        'status', NEW.status,
        'edition_id', NEW.edition_id,
        'edition_title', v_edition_title
      ),
      'contact_req_res:' || NEW.id::text || ':' || NEW.status
    );
  END IF;

  RETURN NEW;
END;
$function$;

DROP TRIGGER IF EXISTS trg_notify_contact_request ON public.person_contact_requests;
CREATE TRIGGER trg_notify_contact_request
  AFTER INSERT OR UPDATE OF status ON public.person_contact_requests
  FOR EACH ROW
  EXECUTE FUNCTION public.trg_notify_contact_request();

-- 4b. Pending Submissions (moderator queue alerts + contributor outcomes)
CREATE OR REPLACE FUNCTION public.trg_notify_pending_submission()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_label text;
  v_action_label text;
  v_title text;
  v_body text;
BEGIN
  v_label := NULLIF(btrim(COALESCE(
    NEW.payload->>'title_fa',
    NEW.payload->>'person_name',
    NEW.payload->>'book_title_fa',
    ''
  )), '');

  IF v_label IS NULL AND NEW.edition_id IS NOT NULL THEN
    SELECT fe.title_fa INTO v_label
    FROM public.farsi_editions fe
    WHERE fe.id = NEW.edition_id;
  END IF;

  v_action_label := CASE NEW.action_type::text
    WHEN 'new_submission' THEN 'ثبت اثر جدید'
    WHEN 'edit_suggestion' THEN 'پیشنهاد ویرایش'
    WHEN 'delete_suggestion' THEN 'پیشنهاد حذف'
    WHEN 'flag' THEN 'گزارش خطا'
    ELSE 'مشارکت جدید'
  END;

  IF TG_OP = 'INSERT' AND NEW.status = 'pending'::public.submission_status_enum THEN
    v_title := 'مورد جدید در صف بررسی: ' || v_action_label;
    v_body := CASE
      WHEN v_label IS NOT NULL THEN 'مربوط به «' || v_label || '» در انتظار بررسی ناظران است.'
      ELSE 'یک ' || v_action_label || ' جدید در کارتابل بررسی ثبت شد.'
    END;

    PERFORM public._notify_active_moderators(
      NEW.submitted_by,
      'moderation_submission_queued',
      v_title,
      v_body,
      '/moderate',
      'pending_submission',
      NEW.id,
      jsonb_build_object(
        'action_type', NEW.action_type::text,
        'edition_id', NEW.edition_id,
        'label', v_label
      ),
      'mod_queue_sub:' || NEW.id::text
    );
  ELSIF TG_OP = 'UPDATE'
        AND OLD.status = 'pending'::public.submission_status_enum
        AND NEW.status IN ('approved'::public.submission_status_enum, 'rejected'::public.submission_status_enum)
        AND NEW.submitted_by IS NOT NULL
        AND NEW.submitted_by IS DISTINCT FROM NEW.reviewed_by THEN
    IF NEW.status = 'approved'::public.submission_status_enum THEN
      v_title := v_action_label || ' شما تأیید شد';
      v_body := CASE
        WHEN v_label IS NOT NULL THEN 'مشارکت شما دربارهٔ «' || v_label || '» پس از بررسی ناظران تأیید و اعمال شد.'
        ELSE 'مشارکت ارسالی شما پس از بررسی ناظران تأیید شد.'
      END;
    ELSE
      v_title := v_action_label || ' شما رد شد';
      v_body := CASE
        WHEN NULLIF(btrim(COALESCE(NEW.review_notes, '')), '') IS NOT NULL
        THEN 'یادداشت ناظر: ' || left(btrim(NEW.review_notes), 300)
        WHEN v_label IS NOT NULL
        THEN 'مشارکت شما دربارهٔ «' || v_label || '» در این مرحله تأیید نشد.'
        ELSE 'مشارکت ارسالی شما در این مرحله تأیید نشد.'
      END;
    END IF;

    PERFORM public._enqueue_user_notification(
      NEW.submitted_by,
      'moderation_outcome',
      CASE
        WHEN NEW.status = 'approved'::public.submission_status_enum THEN 'submission_approved'
        ELSE 'submission_rejected'
      END,
      v_title,
      v_body,
      '/account?tab=contributions',
      'pending_submission',
      NEW.id,
      jsonb_build_object(
        'action_type', NEW.action_type::text,
        'status', NEW.status::text,
        'edition_id', NEW.edition_id,
        'label', v_label
      ),
      'sub_outcome:' || NEW.id::text || ':' || NEW.status::text
    );
  END IF;

  RETURN NEW;
END;
$function$;

DROP TRIGGER IF EXISTS trg_notify_pending_submission ON public.pending_submissions;
CREATE TRIGGER trg_notify_pending_submission
  AFTER INSERT OR UPDATE OF status ON public.pending_submissions
  FOR EACH ROW
  EXECUTE FUNCTION public.trg_notify_pending_submission();

-- 4c. Person Profile Claims (moderator queue alerts + claimant decision)
CREATE OR REPLACE FUNCTION public.trg_notify_person_claim()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_role_label text;
  v_title text;
  v_body text;
BEGIN
  v_role_label := CASE NEW.role
    WHEN 'playwright' THEN 'نمایشنامه‌نویس'
    WHEN 'translator' THEN 'مترجم'
    WHEN 'director' THEN 'کارگردان'
    ELSE 'پروفایل هنری'
  END;

  IF TG_OP = 'INSERT' AND NEW.status = 'pending' THEN
    v_title := 'درخواست جدید اتصال پروفایل هنری';
    v_body := 'درخواست اتصال به صفحهٔ «' || NEW.person_name || '» (' || v_role_label || ') در صف بررسی ثبت شد.';

    PERFORM public._notify_active_moderators(
      NEW.user_id,
      'person_claim_queued',
      v_title,
      v_body,
      '/moderate',
      'person_claim',
      NEW.id,
      jsonb_build_object(
        'person_name', NEW.person_name,
        'role', NEW.role
      ),
      'mod_queue_claim:' || NEW.id::text
    );
  ELSIF TG_OP = 'UPDATE'
        AND OLD.status = 'pending'
        AND NEW.status IN ('approved', 'rejected')
        AND NEW.user_id IS DISTINCT FROM NEW.reviewed_by THEN
    IF NEW.status = 'approved' THEN
      v_title := 'اتصال به پروفایل «' || NEW.person_name || '» تأیید شد';
      v_body := 'حساب کاربری شما اکنون به‌عنوان ' || v_role_label || ' به صفحهٔ «' || NEW.person_name || '» متصل است.';
    ELSE
      v_title := 'درخواست اتصال به «' || NEW.person_name || '» تأیید نشد';
      v_body := CASE
        WHEN NULLIF(btrim(COALESCE(NEW.review_notes, '')), '') IS NOT NULL
        THEN 'یادداشت ناظر: ' || left(btrim(NEW.review_notes), 300)
        ELSE 'درخواست اتصال شما به صفحهٔ «' || NEW.person_name || '» در این مرحله تأیید نشد.'
      END;
    END IF;

    PERFORM public._enqueue_user_notification(
      NEW.user_id,
      'person_claim',
      CASE WHEN NEW.status = 'approved' THEN 'person_claim_approved' ELSE 'person_claim_rejected' END,
      v_title,
      v_body,
      '/account?tab=profile',
      'person_claim',
      NEW.id,
      jsonb_build_object(
        'person_name', NEW.person_name,
        'role', NEW.role,
        'status', NEW.status
      ),
      'person_claim_outcome:' || NEW.id::text || ':' || NEW.status
    );
  END IF;

  RETURN NEW;
END;
$function$;

DROP TRIGGER IF EXISTS trg_notify_person_claim ON public.person_profile_claims;
CREATE TRIGGER trg_notify_person_claim
  AFTER INSERT OR UPDATE OF status ON public.person_profile_claims
  FOR EACH ROW
  EXECUTE FUNCTION public.trg_notify_person_claim();

-- 4d. Flagged / Auto-Hidden Editions (moderator queue alert)
CREATE OR REPLACE FUNCTION public.trg_notify_edition_auto_hidden()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
  IF COALESCE(OLD.is_auto_hidden, false) = false AND NEW.is_auto_hidden = true THEN
    PERFORM public._notify_active_moderators(
      NULL,
      'edition_auto_hidden',
      'اثر به‌طور خودکار پنهان شد',
      'نمایشنامهٔ «' || COALESCE(NEW.title_fa, 'بدون عنوان') || '» پس از گزارش‌های کاربران نیازمند بررسی ناظران است.',
      '/moderate',
      'farsi_edition',
      NEW.id,
      jsonb_build_object(
        'edition_id', NEW.id,
        'title_fa', NEW.title_fa,
        'flag_count', COALESCE(NEW.flag_count, 0)
      ),
      'mod_queue_autohide:' || NEW.id::text || ':' || to_char(COALESCE(NEW.auto_hidden_at, now()), 'YYYYMMDDHH24')
    );
  END IF;

  RETURN NEW;
END;
$function$;

DROP TRIGGER IF EXISTS trg_notify_edition_auto_hidden ON public.farsi_editions;
CREATE TRIGGER trg_notify_edition_auto_hidden
  AFTER UPDATE OF is_auto_hidden ON public.farsi_editions
  FOR EACH ROW
  EXECUTE FUNCTION public.trg_notify_edition_auto_hidden();

-- ────────────────────────────────────────────────────────────────────────────
-- 5. Authenticated Notification RPCs
-- ────────────────────────────────────────────────────────────────────────────

-- 5a. Sync Lending Due-Soon / Overdue / Long-Open Reminders (idempotent)
CREATE OR REPLACE FUNCTION public.sync_lending_due_notifications()
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_user_id uuid;
  v_rec record;
  v_created integer := 0;
  v_inserted_id uuid;
  v_days_diff integer;
  v_title text;
  v_body text;
  v_event text;
  v_dedupe text;
BEGIN
  v_user_id := auth.uid();
  IF v_user_id IS NULL THEN
    RETURN json_build_object('success', false, 'error', 'Authentication required');
  END IF;

  FOR v_rec IN
    SELECT
      le.id,
      le.edition_id,
      le.lending_due_at,
      le.updated_at,
      fe.title_fa
    FROM public.user_library_entries le
    INNER JOIN public.farsi_editions fe ON fe.id = le.edition_id
    WHERE le.user_id = v_user_id
      AND le.is_owned = true
      AND le.lending_status = 'lent'
  LOOP
    v_event := NULL;
    v_dedupe := NULL;

    IF v_rec.lending_due_at IS NOT NULL THEN
      v_days_diff := (v_rec.lending_due_at - CURRENT_DATE);
      IF v_days_diff < 0 THEN
        v_event := 'lending_overdue';
        v_title := 'موعد بازگشت امانت گذشته است';
        v_body := 'تاریخ بازگشت نسخهٔ امانت‌داده‌شدهٔ «' || v_rec.title_fa || '» گذشته است. در صورت بازگشت، وضعیت آن را در کتابخانه به‌روزرسانی کنید.';
        v_dedupe := 'lending_overdue:' || v_rec.edition_id::text || ':' || v_rec.lending_due_at::text;
      ELSIF v_days_diff <= 3 THEN
        v_event := 'lending_due_soon';
        v_title := 'موعد بازگشت امانت نزدیک است';
        v_body := 'موعد بازگشت نسخهٔ امانت‌داده‌شدهٔ «' || v_rec.title_fa || '» طی چند روز آینده فرا می‌رسد.';
        v_dedupe := 'lending_due_soon:' || v_rec.edition_id::text || ':' || v_rec.lending_due_at::text;
      END IF;
    ELSIF v_rec.updated_at <= now() - INTERVAL '30 days' THEN
      v_event := 'lending_long_open';
      v_title := 'یادآوری پیگیری نسخهٔ امانت‌داده‌شده';
      v_body := 'بیش از ۳۰ روز است که وضعیت نمایشنامهٔ «' || v_rec.title_fa || '» روی «امانت‌داده‌شده» قرار دارد.';
      v_dedupe := 'lending_long_open:' || v_rec.edition_id::text || ':' || to_char(v_rec.updated_at, 'YYYY-MM-DD');
    END IF;

    IF v_event IS NOT NULL THEN
      v_inserted_id := public._enqueue_user_notification(
        v_user_id,
        'lending_reminder',
        v_event,
        v_title,
        v_body,
        '/library?tab=lending',
        'library_entry',
        v_rec.edition_id,
        jsonb_build_object(
          'edition_id', v_rec.edition_id,
          'title_fa', v_rec.title_fa,
          'lending_due_at', v_rec.lending_due_at
        ),
        v_dedupe
      );
      IF v_inserted_id IS NOT NULL THEN
        v_created := v_created + 1;
      END IF;
    END IF;
  END LOOP;

  RETURN json_build_object('success', true, 'created_count', v_created);
END;
$function$;

REVOKE ALL ON FUNCTION public.sync_lending_due_notifications() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.sync_lending_due_notifications() FROM anon;
GRANT EXECUTE ON FUNCTION public.sync_lending_due_notifications() TO authenticated, service_role;

-- 5b. Get Notification Preferences
CREATE OR REPLACE FUNCTION public.get_notification_preferences()
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_user_id uuid;
  v_pref public.user_notification_preferences%ROWTYPE;
BEGIN
  v_user_id := auth.uid();
  IF v_user_id IS NULL THEN
    RETURN json_build_object('success', false, 'error', 'Authentication required');
  END IF;

  SELECT * INTO v_pref
  FROM public.user_notification_preferences
  WHERE user_id = v_user_id;

  RETURN json_build_object(
    'success', true,
    'preferences', json_build_object(
      'contact_borrow', COALESCE(v_pref.contact_borrow, true),
      'moderation_outcome', COALESCE(v_pref.moderation_outcome, true),
      'person_claim', COALESCE(v_pref.person_claim, true),
      'moderator_queue', COALESCE(v_pref.moderator_queue, true),
      'lending_reminder', COALESCE(v_pref.lending_reminder, true),
      'realtime_toasts', COALESCE(v_pref.realtime_toasts, true),
      'updated_at', v_pref.updated_at
    )
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.get_notification_preferences() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.get_notification_preferences() FROM anon;
GRANT EXECUTE ON FUNCTION public.get_notification_preferences() TO authenticated, service_role;

-- 5c. Update Notification Preferences
CREATE OR REPLACE FUNCTION public.update_notification_preferences(
  p_contact_borrow boolean DEFAULT NULL,
  p_moderation_outcome boolean DEFAULT NULL,
  p_person_claim boolean DEFAULT NULL,
  p_moderator_queue boolean DEFAULT NULL,
  p_lending_reminder boolean DEFAULT NULL,
  p_realtime_toasts boolean DEFAULT NULL
)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_user_id uuid;
  v_pref public.user_notification_preferences%ROWTYPE;
BEGIN
  v_user_id := auth.uid();
  IF v_user_id IS NULL THEN
    RETURN json_build_object('success', false, 'error', 'برای تغییر تنظیمات اعلان باید وارد حساب کاربری شوید.');
  END IF;

  INSERT INTO public.user_notification_preferences (
    user_id,
    contact_borrow,
    moderation_outcome,
    person_claim,
    moderator_queue,
    lending_reminder,
    realtime_toasts,
    updated_at
  )
  VALUES (
    v_user_id,
    COALESCE(p_contact_borrow, true),
    COALESCE(p_moderation_outcome, true),
    COALESCE(p_person_claim, true),
    COALESCE(p_moderator_queue, true),
    COALESCE(p_lending_reminder, true),
    COALESCE(p_realtime_toasts, true),
    now()
  )
  ON CONFLICT (user_id) DO UPDATE SET
    contact_borrow = COALESCE(p_contact_borrow, public.user_notification_preferences.contact_borrow),
    moderation_outcome = COALESCE(p_moderation_outcome, public.user_notification_preferences.moderation_outcome),
    person_claim = COALESCE(p_person_claim, public.user_notification_preferences.person_claim),
    moderator_queue = COALESCE(p_moderator_queue, public.user_notification_preferences.moderator_queue),
    lending_reminder = COALESCE(p_lending_reminder, public.user_notification_preferences.lending_reminder),
    realtime_toasts = COALESCE(p_realtime_toasts, public.user_notification_preferences.realtime_toasts),
    updated_at = now()
  RETURNING * INTO v_pref;

  RETURN json_build_object(
    'success', true,
    'preferences', json_build_object(
      'contact_borrow', v_pref.contact_borrow,
      'moderation_outcome', v_pref.moderation_outcome,
      'person_claim', v_pref.person_claim,
      'moderator_queue', v_pref.moderator_queue,
      'lending_reminder', v_pref.lending_reminder,
      'realtime_toasts', v_pref.realtime_toasts,
      'updated_at', v_pref.updated_at
    )
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.update_notification_preferences(boolean, boolean, boolean, boolean, boolean, boolean) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.update_notification_preferences(boolean, boolean, boolean, boolean, boolean, boolean) FROM anon;
GRANT EXECUTE ON FUNCTION public.update_notification_preferences(boolean, boolean, boolean, boolean, boolean, boolean) TO authenticated, service_role;

-- 5d. Get My Notifications (paginated + category/unread filter + unread count)
CREATE OR REPLACE FUNCTION public.get_my_notifications(
  p_limit integer DEFAULT 20,
  p_offset integer DEFAULT 0,
  p_category text DEFAULT NULL,
  p_unread_only boolean DEFAULT false
)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_user_id uuid;
  v_limit integer;
  v_offset integer;
  v_category text;
  v_items json;
  v_unread_count integer;
  v_scoped_unread_count integer;
  v_total_count integer;
BEGIN
  v_user_id := auth.uid();
  IF v_user_id IS NULL THEN
    RETURN json_build_object('success', false, 'error', 'Authentication required');
  END IF;

  v_limit := LEAST(GREATEST(COALESCE(p_limit, 20), 1), 100);
  v_offset := GREATEST(COALESCE(p_offset, 0), 0);
  v_category := NULLIF(btrim(COALESCE(p_category, '')), '');

  IF v_category IS NOT NULL AND v_category NOT IN (
    'contact_borrow',
    'moderation_outcome',
    'person_claim',
    'moderator_queue',
    'lending_reminder'
  ) THEN
    RETURN json_build_object('success', false, 'error', 'دستهٔ اعلان نامعتبر است.');
  END IF;

  SELECT COUNT(*)::integer INTO v_unread_count
  FROM public.user_notifications n
  WHERE n.user_id = v_user_id
    AND n.is_read = false;

  IF v_category IS NULL THEN
    v_scoped_unread_count := v_unread_count;
  ELSE
    SELECT COUNT(*)::integer INTO v_scoped_unread_count
    FROM public.user_notifications n
    WHERE n.user_id = v_user_id
      AND n.is_read = false
      AND n.category = v_category;
  END IF;

  SELECT COUNT(*)::integer INTO v_total_count
  FROM public.user_notifications n
  WHERE n.user_id = v_user_id
    AND (v_category IS NULL OR n.category = v_category)
    AND (NOT COALESCE(p_unread_only, false) OR n.is_read = false);

  SELECT COALESCE(json_agg(row_data), '[]'::json) INTO v_items
  FROM (
    SELECT
      n.id,
      n.user_id,
      n.category,
      n.event_type,
      n.title,
      n.body,
      n.action_url,
      n.entity_type,
      n.entity_id,
      n.metadata,
      n.is_read,
      n.read_at,
      n.created_at
    FROM public.user_notifications n
    WHERE n.user_id = v_user_id
      AND (v_category IS NULL OR n.category = v_category)
      AND (NOT COALESCE(p_unread_only, false) OR n.is_read = false)
    ORDER BY n.created_at DESC, n.id DESC
    LIMIT v_limit
    OFFSET v_offset
  ) row_data;

  RETURN json_build_object(
    'success', true,
    'items', v_items,
    'unread_count', COALESCE(v_unread_count, 0),
    'scoped_unread_count', COALESCE(v_scoped_unread_count, 0),
    'total_count', COALESCE(v_total_count, 0),
    'has_more', (v_offset + v_limit) < COALESCE(v_total_count, 0)
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.get_my_notifications(integer, integer, text, boolean) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.get_my_notifications(integer, integer, text, boolean) FROM anon;
GRANT EXECUTE ON FUNCTION public.get_my_notifications(integer, integer, text, boolean) TO authenticated, service_role;

-- 5e. Mark Single Notification Read/Unread
CREATE OR REPLACE FUNCTION public.mark_notification_read(
  p_notification_id uuid,
  p_is_read boolean DEFAULT true
)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_user_id uuid;
  v_is_read boolean := COALESCE(p_is_read, true);
  v_read_at timestamptz;
  v_unread_count integer;
BEGIN
  v_user_id := auth.uid();
  IF v_user_id IS NULL THEN
    RETURN json_build_object('success', false, 'error', 'Authentication required');
  END IF;

  IF p_notification_id IS NULL THEN
    RETURN json_build_object('success', false, 'error', 'شناسهٔ اعلان نامعتبر است.');
  END IF;

  UPDATE public.user_notifications
  SET is_read = v_is_read,
      read_at = CASE WHEN v_is_read THEN COALESCE(read_at, now()) ELSE NULL END
  WHERE id = p_notification_id
    AND user_id = v_user_id
  RETURNING read_at INTO v_read_at;

  IF NOT FOUND THEN
    RETURN json_build_object('success', false, 'error', 'اعلان مورد نظر یافت نشد.');
  END IF;

  SELECT COUNT(*)::integer INTO v_unread_count
  FROM public.user_notifications
  WHERE user_id = v_user_id
    AND is_read = false;

  RETURN json_build_object(
    'success', true,
    'notification_id', p_notification_id,
    'is_read', v_is_read,
    'read_at', v_read_at,
    'unread_count', COALESCE(v_unread_count, 0)
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.mark_notification_read(uuid, boolean) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.mark_notification_read(uuid, boolean) FROM anon;
GRANT EXECUTE ON FUNCTION public.mark_notification_read(uuid, boolean) TO authenticated, service_role;

-- 5f. Mark All Notifications Read (optionally scoped to a single category)
CREATE OR REPLACE FUNCTION public.mark_all_notifications_read(
  p_category text DEFAULT NULL
)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_user_id uuid;
  v_category text;
  v_updated integer;
  v_unread_count integer;
BEGIN
  v_user_id := auth.uid();
  IF v_user_id IS NULL THEN
    RETURN json_build_object('success', false, 'error', 'Authentication required');
  END IF;

  v_category := NULLIF(btrim(COALESCE(p_category, '')), '');
  IF v_category IS NOT NULL AND v_category NOT IN (
    'contact_borrow',
    'moderation_outcome',
    'person_claim',
    'moderator_queue',
    'lending_reminder'
  ) THEN
    RETURN json_build_object('success', false, 'error', 'دستهٔ اعلان نامعتبر است.');
  END IF;

  UPDATE public.user_notifications
  SET is_read = true,
      read_at = COALESCE(read_at, now())
  WHERE user_id = v_user_id
    AND is_read = false
    AND (v_category IS NULL OR category = v_category);

  GET DIAGNOSTICS v_updated = ROW_COUNT;

  SELECT COUNT(*)::integer INTO v_unread_count
  FROM public.user_notifications
  WHERE user_id = v_user_id
    AND is_read = false;

  RETURN json_build_object(
    'success', true,
    'updated_count', COALESCE(v_updated, 0),
    'unread_count', COALESCE(v_unread_count, 0)
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.mark_all_notifications_read(text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.mark_all_notifications_read(text) FROM anon;
GRANT EXECUTE ON FUNCTION public.mark_all_notifications_read(text) TO authenticated, service_role;

-- 5g. Delete Single Notification
CREATE OR REPLACE FUNCTION public.delete_notification(
  p_notification_id uuid
)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_user_id uuid;
  v_deleted boolean := false;
  v_unread_count integer;
BEGIN
  v_user_id := auth.uid();
  IF v_user_id IS NULL THEN
    RETURN json_build_object('success', false, 'error', 'Authentication required');
  END IF;

  IF p_notification_id IS NULL THEN
    RETURN json_build_object('success', false, 'error', 'شناسهٔ اعلان نامعتبر است.');
  END IF;

  DELETE FROM public.user_notifications
  WHERE id = p_notification_id
    AND user_id = v_user_id;

  v_deleted := FOUND;

  SELECT COUNT(*)::integer INTO v_unread_count
  FROM public.user_notifications
  WHERE user_id = v_user_id
    AND is_read = false;

  RETURN json_build_object(
    'success', true,
    'deleted', v_deleted,
    'unread_count', COALESCE(v_unread_count, 0)
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.delete_notification(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.delete_notification(uuid) FROM anon;
GRANT EXECUTE ON FUNCTION public.delete_notification(uuid) TO authenticated, service_role;
