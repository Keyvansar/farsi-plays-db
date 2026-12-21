-- Opt-in Lending & Ownership Tracking ("کی فلان نمایشنامه رو داره؟")
-- Reuses the existing privacy-preserving person_contact_requests relay inbox.
--
-- Security model:
--   1. Default lending_status = 'private' for every library entry.
--   2. Trigger enforces is_owned = false => lending_status = 'private' & lending_note = NULL.
--   3. get_edition_holders() returns ONLY opt-in ('available' | 'lent') entries for
--      publicly visible editions, exposing an opaque holder_ref_id (entry.id) instead
--      of raw user_id, never exposing email, phone, or personal_note.
--   4. submit_borrow_request() resolves target_user_id strictly server-side from
--      holder_ref_id, requires authenticated confirmed email, rate-limits (5/24h),
--      blocks self-requests and duplicate pending requests, and writes to
--      public.person_contact_requests with person_role = 'holder' and
--      subject_type = 'borrow_copy'.

-- ────────────────────────────────────────────────────────────────────────────
-- 1. Extend public.user_library_entries with opt-in lending fields
-- ────────────────────────────────────────────────────────────────────────────

ALTER TABLE public.user_library_entries
  ADD COLUMN IF NOT EXISTS lending_status text NOT NULL DEFAULT 'private',
  ADD COLUMN IF NOT EXISTS lending_note text;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conrelid = 'public.user_library_entries'::regclass
      AND conname = 'user_library_entries_lending_status_check'
  ) THEN
    ALTER TABLE public.user_library_entries
      ADD CONSTRAINT user_library_entries_lending_status_check
      CHECK (lending_status IN ('private', 'available', 'lent'));
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conrelid = 'public.user_library_entries'::regclass
      AND conname = 'user_library_entries_lending_note_len_check'
  ) THEN
    ALTER TABLE public.user_library_entries
      ADD CONSTRAINT user_library_entries_lending_note_len_check
      CHECK (lending_note IS NULL OR char_length(lending_note) <= 300);
  END IF;
END $$;

-- Ensure unowned rows are normalized to private BEFORE checking constraint
UPDATE public.user_library_entries
SET lending_status = 'private',
    lending_note = NULL
WHERE COALESCE(is_owned, false) = false
  AND (lending_status <> 'private' OR lending_note IS NOT NULL);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conrelid = 'public.user_library_entries'::regclass
      AND conname = 'user_library_entries_lending_requires_ownership'
  ) THEN
    ALTER TABLE public.user_library_entries
      ADD CONSTRAINT user_library_entries_lending_requires_ownership
      CHECK (is_owned = true OR lending_status = 'private');
  END IF;
END $$;

-- Trigger so existing RPCs (e.g. upsert_library_entry toggling is_owned off)
-- always reset lending state safely without throwing a CHECK violation.
CREATE OR REPLACE FUNCTION public.trg_user_library_entries_reset_lending()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
  IF COALESCE(NEW.is_owned, false) = false THEN
    NEW.lending_status := 'private';
    NEW.lending_note := NULL;
  ELSIF NEW.lending_status IS NULL OR NEW.lending_status NOT IN ('private', 'available', 'lent') THEN
    NEW.lending_status := 'private';
  END IF;

  IF NEW.lending_status = 'private' THEN
    NEW.lending_note := NULL;
  END IF;

  RETURN NEW;
END;
$function$;

DROP TRIGGER IF EXISTS trg_user_library_entries_reset_lending ON public.user_library_entries;
CREATE TRIGGER trg_user_library_entries_reset_lending
  BEFORE INSERT OR UPDATE ON public.user_library_entries
  FOR EACH ROW
  EXECUTE FUNCTION public.trg_user_library_entries_reset_lending();

CREATE INDEX IF NOT EXISTS idx_user_library_entries_lending
  ON public.user_library_entries (edition_id, lending_status, updated_at DESC)
  WHERE is_owned = true AND lending_status IN ('available', 'lent');

-- ────────────────────────────────────────────────────────────────────────────
-- 2. Widen person_contact_requests CHECK constraints for borrow relay
-- ────────────────────────────────────────────────────────────────────────────

DO $$
DECLARE
  v_con record;
BEGIN
  FOR v_con IN
    SELECT conname
    FROM pg_constraint
    WHERE conrelid = 'public.person_contact_requests'::regclass
      AND contype = 'c'
      AND pg_get_constraintdef(oid) ILIKE '%person_role%'
  LOOP
    EXECUTE format('ALTER TABLE public.person_contact_requests DROP CONSTRAINT IF EXISTS %I', v_con.conname);
  END LOOP;

  ALTER TABLE public.person_contact_requests
    ADD CONSTRAINT person_contact_requests_person_role_check
    CHECK (person_role IN ('playwright', 'translator', 'director', 'holder'));
END $$;

DO $$
DECLARE
  v_con record;
BEGIN
  FOR v_con IN
    SELECT conname
    FROM pg_constraint
    WHERE conrelid = 'public.person_contact_requests'::regclass
      AND contype = 'c'
      AND pg_get_constraintdef(oid) ILIKE '%subject_type%'
  LOOP
    EXECUTE format('ALTER TABLE public.person_contact_requests DROP CONSTRAINT IF EXISTS %I', v_con.conname);
  END LOOP;

  ALTER TABLE public.person_contact_requests
    ADD CONSTRAINT person_contact_requests_subject_type_check
    CHECK (subject_type IN ('contact_info', 'read_script', 'stage_rights', 'collaboration', 'borrow_copy'));
END $$;

-- ────────────────────────────────────────────────────────────────────────────
-- 3. Update get_my_library() to return lending_status and lending_note
-- ────────────────────────────────────────────────────────────────────────────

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
      le.lending_note,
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

-- ────────────────────────────────────────────────────────────────────────────
-- 4. RPC: set_edition_lending_status (authenticated owner only)
-- ────────────────────────────────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION public.set_edition_lending_status(
  p_edition_id uuid,
  p_lending_status text,
  p_lending_note text DEFAULT NULL
)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_user_id uuid;
  v_status text;
  v_note text;
  v_entry public.user_library_entries%ROWTYPE;
BEGIN
  v_user_id := auth.uid();
  IF v_user_id IS NULL THEN
    RETURN json_build_object('success', false, 'error', 'برای تغییر وضعیت امانت باید وارد حساب کاربری شوید.');
  END IF;

  IF p_edition_id IS NULL THEN
    RETURN json_build_object('success', false, 'error', 'شناسهٔ نمایشنامه نامعتبر است.');
  END IF;

  v_status := lower(btrim(COALESCE(p_lending_status, 'private')));
  IF v_status NOT IN ('private', 'available', 'lent') THEN
    RETURN json_build_object('success', false, 'error', 'وضعیت امانت نامعتبر است.');
  END IF;

  IF v_status = 'private' THEN
    v_note := NULL;
  ELSE
    v_note := NULLIF(btrim(COALESCE(public.normalize_farsi_text(p_lending_note), '')), '');
    IF v_note IS NOT NULL AND char_length(v_note) > 300 THEN
      RETURN json_build_object('success', false, 'error', 'یادداشت امانت نمی‌تواند بیش از ۳۰۰ کاراکتر باشد.');
    END IF;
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
        'lending_note', NULL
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

  UPDATE public.user_library_entries
  SET lending_status = v_status,
      lending_note = v_note,
      updated_at = now()
  WHERE id = v_entry.id
    AND user_id = v_user_id;

  RETURN json_build_object(
    'success', true,
    'edition_id', p_edition_id,
    'lending_status', v_status,
    'lending_note', v_note
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.set_edition_lending_status(uuid, text, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.set_edition_lending_status(uuid, text, text) FROM anon;
GRANT EXECUTE ON FUNCTION public.set_edition_lending_status(uuid, text, text) TO authenticated, service_role;

-- ────────────────────────────────────────────────────────────────────────────
-- 5. RPC: get_edition_holders (privacy-safe opt-in holder list)
--    Uses user_library_entries.id as opaque holder_ref_id (never exposes user_id).
-- ────────────────────────────────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION public.get_edition_holders(
  p_edition_id uuid
)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_viewer_id uuid;
  v_holders json;
BEGIN
  IF p_edition_id IS NULL OR NOT public.is_edition_publicly_visible(p_edition_id) THEN
    RETURN json_build_object('success', true, 'holders', '[]'::json);
  END IF;

  v_viewer_id := auth.uid();

  SELECT COALESCE(json_agg(h), '[]'::json) INTO v_holders
  FROM (
    SELECT
      le.id AS holder_ref_id,
      COALESCE(NULLIF(btrim(up.display_name), ''), 'کاربر عضو') AS display_name,
      NULLIF(btrim(up.city), '') AS city,
      le.lending_status,
      NULLIF(btrim(le.lending_note), '') AS lending_note,
      (v_viewer_id IS NOT NULL AND le.user_id = v_viewer_id) AS is_self,
      le.updated_at
    FROM public.user_library_entries le
    LEFT JOIN public.user_profiles up ON up.user_id = le.user_id
    WHERE le.edition_id = p_edition_id
      AND le.is_owned = true
      AND le.lending_status IN ('available', 'lent')
    ORDER BY
      CASE WHEN le.lending_status = 'available' THEN 0 ELSE 1 END,
      le.updated_at DESC
    LIMIT 50
  ) h;

  RETURN json_build_object('success', true, 'holders', v_holders);
END;
$function$;

REVOKE ALL ON FUNCTION public.get_edition_holders(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_edition_holders(uuid) TO anon, authenticated, service_role;

-- ────────────────────────────────────────────────────────────────────────────
-- 6. RPC: submit_borrow_request (reuses person_contact_requests relay inbox)
-- ────────────────────────────────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION public.submit_borrow_request(
  p_holder_ref_id uuid,
  p_message text,
  p_requester_name text,
  p_requester_group text DEFAULT NULL,
  p_requester_contact text DEFAULT NULL
)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_user_id uuid;
  v_entry public.user_library_entries%ROWTYPE;
  v_holder_name text;
  v_holder_norm text;
  v_req_name text;
  v_msg text;
  v_recent_count integer;
  v_request_id uuid;
BEGIN
  v_user_id := auth.uid();
  IF v_user_id IS NULL THEN
    RETURN json_build_object('success', false, 'error', 'برای ارسال درخواست امانت باید وارد حساب کاربری شوید.');
  END IF;

  IF NOT public.is_email_confirmed() THEN
    RETURN json_build_object('success', false, 'error', 'برای ارسال درخواست امانت ابتدا ایمیل خود را تأیید کنید.');
  END IF;

  IF p_holder_ref_id IS NULL THEN
    RETURN json_build_object('success', false, 'error', 'دارندهٔ نسخه انتخاب نشده است.');
  END IF;

  v_req_name := btrim(COALESCE(public.normalize_farsi_text(p_requester_name), ''));
  v_msg := btrim(COALESCE(p_message, ''));

  IF char_length(v_req_name) < 2 THEN
    RETURN json_build_object('success', false, 'error', 'لطفاً نام خود را وارد کنید.');
  END IF;

  IF char_length(v_msg) < 10 OR char_length(v_msg) > 2000 THEN
    RETURN json_build_object('success', false, 'error', 'متن پیام باید بین ۱۰ تا ۲۰۰۰ کاراکتر باشد.');
  END IF;

  SELECT *
  INTO v_entry
  FROM public.user_library_entries
  WHERE id = p_holder_ref_id
  FOR SHARE;

  IF NOT FOUND
     OR COALESCE(v_entry.is_owned, false) = false
     OR v_entry.lending_status <> 'available'
     OR NOT public.is_edition_publicly_visible(v_entry.edition_id) THEN
    RETURN json_build_object('success', false, 'error', 'این نسخه در حال حاضر برای امانت در دسترس نیست.');
  END IF;

  IF v_entry.user_id = v_user_id THEN
    RETURN json_build_object('success', false, 'error', 'نمی‌توانید به حساب کاربری خودتان درخواست امانت ارسال کنید.');
  END IF;

  -- Rate limit: max 5 contact/borrow requests per 24 hours per user
  SELECT COUNT(*) INTO v_recent_count
  FROM public.person_contact_requests
  WHERE requester_user_id = v_user_id
    AND created_at > now() - INTERVAL '24 hours';

  IF v_recent_count >= 5 THEN
    RETURN json_build_object('success', false, 'error', 'سقف ارسال درخواست تماس و امانت در ۲۴ ساعت گذشته تکمیل شده است.');
  END IF;

  -- Prevent duplicate pending borrow request for the same holder & edition
  IF EXISTS (
    SELECT 1
    FROM public.person_contact_requests
    WHERE requester_user_id = v_user_id
      AND target_user_id = v_entry.user_id
      AND edition_id = v_entry.edition_id
      AND subject_type = 'borrow_copy'
      AND status = 'pending'
  ) THEN
    RETURN json_build_object('success', false, 'error', 'شما هم‌اکنون یک درخواست امانت در انتظار پاسخ برای این نسخه دارید.');
  END IF;

  SELECT COALESCE(NULLIF(btrim(up.display_name), ''), 'دارندهٔ نسخه')
  INTO v_holder_name
  FROM public.user_profiles up
  WHERE up.user_id = v_entry.user_id;

  IF v_holder_name IS NULL OR btrim(v_holder_name) = '' THEN
    v_holder_name := 'دارندهٔ نسخه';
  END IF;

  v_holder_norm := public.normalize_farsi_text(v_holder_name);

  INSERT INTO public.person_contact_requests (
    requester_user_id,
    target_user_id,
    person_name,
    person_name_norm,
    person_role,
    edition_id,
    subject_type,
    requester_name,
    requester_group,
    requester_contact,
    message
  )
  VALUES (
    v_user_id,
    v_entry.user_id,
    v_holder_name,
    v_holder_norm,
    'holder',
    v_entry.edition_id,
    'borrow_copy',
    v_req_name,
    NULLIF(btrim(COALESCE(p_requester_group, '')), ''),
    NULLIF(btrim(COALESCE(p_requester_contact, '')), ''),
    v_msg
  )
  RETURNING id INTO v_request_id;

  RETURN json_build_object('success', true, 'request_id', v_request_id);
END;
$function$;

REVOKE ALL ON FUNCTION public.submit_borrow_request(uuid, text, text, text, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.submit_borrow_request(uuid, text, text, text, text) FROM anon;
GRANT EXECUTE ON FUNCTION public.submit_borrow_request(uuid, text, text, text, text) TO authenticated, service_role;
