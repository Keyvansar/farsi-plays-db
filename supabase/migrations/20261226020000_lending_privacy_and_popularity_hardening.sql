-- ============================================================================
-- Migration: 20261226020000_lending_privacy_and_popularity_hardening.sql
-- Purpose:
--   1. Split public.user_library_entries.lending_note into:
--        - lending_terms (public to signed-in members ONLY on 'available' copies, <= 300 chars)
--        - borrower_note (strictly owner-private, NEVER selected by public RPCs, <= 200 chars,
--          auto-cleared when status becomes 'available' or 'private')
--      Migrate existing 'lent' notes to borrower_note and scrub borrower-like text
--      from existing 'available' notes before dropping the ambiguous lending_note column.
--   2. Restrict public.get_edition_holders(uuid) so anonymous guests receive ONLY
--      aggregate copy counts (available_count, lent_count, holders: [], requires_auth: true),
--      while authenticated members receive display_name, city, and lending_terms
--      (only when lending_status = 'available', never borrower_note).
--   3. Restrict public.record_edition_interaction(uuid) to authenticated, non-suspended
--      users only and revoke EXECUTE from anon to prevent anonymous popularity gaming.
-- ============================================================================

-- ────────────────────────────────────────────────────────────────────────────
-- 1. Split lending_note into lending_terms (public) and borrower_note (private)
-- ────────────────────────────────────────────────────────────────────────────

ALTER TABLE public.user_library_entries
  ADD COLUMN IF NOT EXISTS lending_terms text,
  ADD COLUMN IF NOT EXISTS borrower_note text;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conrelid = 'public.user_library_entries'::regclass
      AND conname = 'user_library_entries_lending_terms_len_check'
  ) THEN
    ALTER TABLE public.user_library_entries
      ADD CONSTRAINT user_library_entries_lending_terms_len_check
      CHECK (lending_terms IS NULL OR char_length(lending_terms) <= 300);
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conrelid = 'public.user_library_entries'::regclass
      AND conname = 'user_library_entries_borrower_note_len_check'
  ) THEN
    ALTER TABLE public.user_library_entries
      ADD CONSTRAINT user_library_entries_borrower_note_len_check
      CHECK (borrower_note IS NULL OR char_length(borrower_note) <= 200);
  END IF;
END $$;

-- Migrate legacy lending_note values safely before updating trigger & dropping column
DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'user_library_entries'
      AND column_name = 'lending_note'
  ) THEN
    -- Notes on currently lent copies are treated as private borrower notes
    UPDATE public.user_library_entries
    SET borrower_note = COALESCE(
          borrower_note,
          NULLIF(left(btrim(lending_note), 200), '')
        ),
        lending_terms = NULL
    WHERE lending_status = 'lent'
      AND lending_note IS NOT NULL
      AND btrim(lending_note) <> '';

    -- Notes on available copies move to lending_terms ONLY if they do not look
    -- like leftover private borrower notes (e.g. "نزد سارا", "بازگشت تا ...")
    UPDATE public.user_library_entries
    SET lending_terms = COALESCE(
          lending_terms,
          CASE
            WHEN lending_note ~* '(نزد|بازگشت|برگشت|تحویل\s+داده|امانت\s+(نزد|به|دست)|دستِ?\s+)'
            THEN NULL
            ELSE NULLIF(left(btrim(lending_note), 300), '')
          END
        ),
        borrower_note = NULL
    WHERE lending_status = 'available'
      AND lending_note IS NOT NULL
      AND btrim(lending_note) <> '';

    -- Private or unowned rows always keep both fields NULL
    UPDATE public.user_library_entries
    SET lending_terms = NULL,
        borrower_note = NULL
    WHERE COALESCE(is_owned, false) = false
       OR lending_status = 'private';
  END IF;
END $$;

-- Update BEFORE trigger so unowned/private resets both fields and returning to
-- 'available' ALWAYS clears private borrower_note at the database layer.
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
  ELSIF NEW.lending_status IS NULL OR NEW.lending_status NOT IN ('private', 'available', 'lent') THEN
    NEW.lending_status := 'private';
  END IF;

  IF NEW.lending_status = 'private' THEN
    NEW.lending_terms := NULL;
    NEW.borrower_note := NULL;
  ELSIF NEW.lending_status = 'available' THEN
    NEW.borrower_note := NULL;
  END IF;

  RETURN NEW;
END;
$function$;

ALTER TABLE public.user_library_entries
  DROP CONSTRAINT IF EXISTS user_library_entries_lending_note_len_check;

ALTER TABLE public.user_library_entries
  DROP COLUMN IF EXISTS lending_note;

-- ────────────────────────────────────────────────────────────────────────────
-- 2. Update get_my_library() to return lending_terms and private borrower_note
--    strictly to the authenticated owner (auth.uid()).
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
      le.lending_terms,
      le.borrower_note,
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
-- 3. Replace set_edition_lending_status with separated lending_terms &
--    borrower_note parameters (auto-clearing borrower_note on return/private)
-- ────────────────────────────────────────────────────────────────────────────

DROP FUNCTION IF EXISTS public.set_edition_lending_status(uuid, text, text);

CREATE OR REPLACE FUNCTION public.set_edition_lending_status(
  p_edition_id uuid,
  p_lending_status text,
  p_lending_terms text DEFAULT NULL,
  p_borrower_note text DEFAULT NULL,
  p_update_lending_terms boolean DEFAULT false,
  p_update_borrower_note boolean DEFAULT false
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
        'borrower_note', NULL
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
  ELSE
    IF COALESCE(p_update_lending_terms, false) THEN
      v_terms := NULLIF(btrim(COALESCE(public.normalize_farsi_text(p_lending_terms), '')), '');
      IF v_terms IS NOT NULL AND char_length(v_terms) > 300 THEN
        RETURN json_build_object('success', false, 'error', 'شرایط امانت نمی‌تواند بیش از ۳۰۰ کاراکتر باشد.');
      END IF;
    ELSE
      v_terms := v_entry.lending_terms;
    END IF;

    IF v_status = 'available' THEN
      -- Always clear private borrower note when a copy is marked returned/available
      v_borrower_note := NULL;
    ELSIF COALESCE(p_update_borrower_note, false) THEN
      v_borrower_note := NULLIF(btrim(COALESCE(public.normalize_farsi_text(p_borrower_note), '')), '');
      IF v_borrower_note IS NOT NULL AND char_length(v_borrower_note) > 200 THEN
        RETURN json_build_object('success', false, 'error', 'یادداشت خصوصی امانت‌گیرنده نمی‌تواند بیش از ۲۰۰ کاراکتر باشد.');
      END IF;
    ELSE
      v_borrower_note := v_entry.borrower_note;
    END IF;
  END IF;

  UPDATE public.user_library_entries
  SET lending_status = v_status,
      lending_terms = v_terms,
      borrower_note = v_borrower_note,
      updated_at = now()
  WHERE id = v_entry.id
    AND user_id = v_user_id;

  RETURN json_build_object(
    'success', true,
    'edition_id', p_edition_id,
    'lending_status', v_status,
    'lending_terms', v_terms,
    'borrower_note', v_borrower_note
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.set_edition_lending_status(uuid, text, text, text, boolean, boolean) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.set_edition_lending_status(uuid, text, text, text, boolean, boolean) FROM anon;
GRANT EXECUTE ON FUNCTION public.set_edition_lending_status(uuid, text, text, text, boolean, boolean) TO authenticated, service_role;

-- ────────────────────────────────────────────────────────────────────────────
-- 4. Harden get_edition_holders(uuid):
--    - Guests (auth.uid() IS NULL) get ONLY aggregate counts + requires_auth: true
--      and holders: [] (zero display_name, city, or notes).
--    - Authenticated members get holders[] with lending_terms ONLY on 'available'
--      copies. borrower_note is NEVER selected.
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
  v_available_count integer := 0;
  v_lent_count integer := 0;
  v_holders json := '[]'::json;
BEGIN
  v_viewer_id := auth.uid();

  IF p_edition_id IS NULL OR NOT public.is_edition_publicly_visible(p_edition_id) THEN
    RETURN json_build_object(
      'success', true,
      'requires_auth', (v_viewer_id IS NULL),
      'available_count', 0,
      'lent_count', 0,
      'holders', '[]'::json
    );
  END IF;

  SELECT
    COUNT(*) FILTER (WHERE le.lending_status = 'available')::integer,
    COUNT(*) FILTER (WHERE le.lending_status = 'lent')::integer
  INTO v_available_count, v_lent_count
  FROM public.user_library_entries le
  WHERE le.edition_id = p_edition_id
    AND le.is_owned = true
    AND le.lending_status IN ('available', 'lent');

  -- Guests only receive aggregate copy counts; never expose member names, cities, or terms
  IF v_viewer_id IS NULL THEN
    RETURN json_build_object(
      'success', true,
      'requires_auth', true,
      'available_count', COALESCE(v_available_count, 0),
      'lent_count', COALESCE(v_lent_count, 0),
      'holders', '[]'::json
    );
  END IF;

  SELECT COALESCE(json_agg(h), '[]'::json) INTO v_holders
  FROM (
    SELECT
      le.id AS holder_ref_id,
      COALESCE(NULLIF(btrim(up.display_name), ''), 'کاربر عضو') AS display_name,
      NULLIF(btrim(up.city), '') AS city,
      le.lending_status,
      CASE
        WHEN le.lending_status = 'available' THEN NULLIF(btrim(le.lending_terms), '')
        ELSE NULL
      END AS lending_terms,
      (le.user_id = v_viewer_id) AS is_self,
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

  RETURN json_build_object(
    'success', true,
    'requires_auth', false,
    'available_count', COALESCE(v_available_count, 0),
    'lent_count', COALESCE(v_lent_count, 0),
    'holders', v_holders
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.get_edition_holders(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_edition_holders(uuid) TO anon, authenticated, service_role;

-- ────────────────────────────────────────────────────────────────────────────
-- 5. Restrict record_edition_interaction(uuid) to signed-in users only
-- ────────────────────────────────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION public.record_edition_interaction(
  p_edition_id uuid
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_user_id uuid;
  v_now timestamptz := now();
  v_weight integer := 1;
  v_hits integer;
  v_user_ed_key text;
  v_user_hr_key text;
BEGIN
  IF p_edition_id IS NULL THEN
    RETURN false;
  END IF;

  v_user_id := auth.uid();
  IF v_user_id IS NULL THEN
    RETURN false;
  END IF;

  IF public.is_user_suspended(v_user_id) THEN
    RETURN false;
  END IF;

  IF NOT public.is_edition_publicly_visible(p_edition_id) THEN
    RETURN false;
  END IF;

  -- Opportunistic cleanup of stale throttle windows (~5% of calls)
  IF (extract(second FROM v_now)::integer % 20) = 0 THEN
    DELETE FROM public.edition_interaction_throttle
    WHERE window_start < v_now - interval '24 hours';
  END IF;

  -- Serialize per (user, edition) and per-user hourly cap
  v_user_ed_key := 'u:' || v_user_id::text || ':' || p_edition_id::text;
  v_user_hr_key := 'u_hr:' || v_user_id::text;

  PERFORM pg_advisory_xact_lock(hashtext(v_user_ed_key));
  PERFORM pg_advisory_xact_lock(hashtext(v_user_hr_key));

  -- Deduplicate same user viewing same edition within a 6-hour rolling window
  INSERT INTO public.edition_interaction_throttle (bucket_key, window_start, hit_count)
  VALUES (v_user_ed_key, v_now, 1)
  ON CONFLICT (bucket_key) DO UPDATE SET
    window_start = CASE
      WHEN public.edition_interaction_throttle.window_start <= v_now - interval '6 hours'
      THEN v_now
      ELSE public.edition_interaction_throttle.window_start
    END,
    hit_count = CASE
      WHEN public.edition_interaction_throttle.window_start <= v_now - interval '6 hours'
      THEN 1
      ELSE public.edition_interaction_throttle.hit_count + 1
    END
  RETURNING hit_count INTO v_hits;

  IF v_hits > 1 THEN
    RETURN false;
  END IF;

  -- Cap authenticated user to 40 weighted interactions per rolling hour
  INSERT INTO public.edition_interaction_throttle (bucket_key, window_start, hit_count)
  VALUES (v_user_hr_key, v_now, 1)
  ON CONFLICT (bucket_key) DO UPDATE SET
    window_start = CASE
      WHEN public.edition_interaction_throttle.window_start <= v_now - interval '1 hour'
      THEN v_now
      ELSE public.edition_interaction_throttle.window_start
    END,
    hit_count = CASE
      WHEN public.edition_interaction_throttle.window_start <= v_now - interval '1 hour'
      THEN 1
      ELSE public.edition_interaction_throttle.hit_count + 1
    END
  RETURNING hit_count INTO v_hits;

  IF v_hits > 40 THEN
    RETURN false;
  END IF;

  v_weight := CASE WHEN public.is_email_confirmed() THEN 3 ELSE 2 END;

  INSERT INTO public.edition_popularity_metrics (edition_id, view_count, updated_at)
  VALUES (p_edition_id, v_weight, v_now)
  ON CONFLICT (edition_id)
  DO UPDATE SET
    view_count = public.edition_popularity_metrics.view_count + v_weight,
    updated_at = v_now;

  RETURN true;
END;
$function$;

REVOKE ALL ON FUNCTION public.record_edition_interaction(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.record_edition_interaction(uuid) FROM anon;
GRANT EXECUTE ON FUNCTION public.record_edition_interaction(uuid) TO authenticated, service_role;
