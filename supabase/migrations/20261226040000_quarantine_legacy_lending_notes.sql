-- ============================================================================
-- Migration: 20261226040000_quarantine_legacy_lending_notes.sql
-- Purpose:
--   Replace the heuristic regex legacy-note migration with a strict privacy
--   quarantine:
--     1. Add an owner-private `legacy_lending_note` column on
--        `public.user_library_entries` (never selected by `get_edition_holders`
--        or any public/member-facing RPC).
--     2. Move any existing `available` `lending_terms` values into
--        `legacy_lending_note` and set `lending_terms = NULL` so ambiguous
--        pre-split notes are hidden from other members until the owner
--        explicitly reviews and re-publishes or discards them.
--     3. Return `legacy_lending_note` strictly to the owner inside
--        `get_my_library()`, and automatically clear it whenever the owner
--        saves explicit `lending_terms`, marks the copy private, or unowns it.
-- ============================================================================

ALTER TABLE public.user_library_entries
  ADD COLUMN IF NOT EXISTS legacy_lending_note text;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conrelid = 'public.user_library_entries'::regclass
      AND conname = 'user_library_entries_legacy_lending_note_len_check'
  ) THEN
    ALTER TABLE public.user_library_entries
      ADD CONSTRAINT user_library_entries_legacy_lending_note_len_check
      CHECK (legacy_lending_note IS NULL OR char_length(legacy_lending_note) <= 300);
  END IF;
END $$;

-- Quarantine pre-existing available lending_terms into owner-private storage
UPDATE public.user_library_entries
SET legacy_lending_note = COALESCE(
      legacy_lending_note,
      NULLIF(left(btrim(lending_terms), 300), '')
    ),
    lending_terms = NULL
WHERE lending_status = 'available'
  AND lending_terms IS NOT NULL
  AND btrim(lending_terms) <> ''
  AND legacy_lending_note IS NULL;

-- Ensure reset trigger also clears legacy_lending_note on unowned/private rows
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
  ELSIF NEW.lending_status IS NULL OR NEW.lending_status NOT IN ('private', 'available', 'lent') THEN
    NEW.lending_status := 'private';
  END IF;

  IF NEW.lending_status = 'private' THEN
    NEW.lending_terms := NULL;
    NEW.borrower_note := NULL;
    NEW.legacy_lending_note := NULL;
  ELSIF NEW.lending_status = 'available' THEN
    NEW.borrower_note := NULL;
  END IF;

  RETURN NEW;
END;
$function$;

REVOKE ALL ON FUNCTION public.trg_user_library_entries_reset_lending() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.trg_user_library_entries_reset_lending() TO authenticated, service_role;

-- Expose legacy_lending_note strictly to the authenticated owner in get_my_library()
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

-- Update set_edition_lending_status to clear legacy_lending_note once owner
-- explicitly updates/clears lending_terms or switches the copy to private.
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
  v_legacy_note text;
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
        'legacy_lending_note', NULL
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
  ELSE
    IF COALESCE(p_update_lending_terms, false) THEN
      v_terms := NULLIF(btrim(COALESCE(public.normalize_farsi_text(p_lending_terms), '')), '');
      IF v_terms IS NOT NULL AND char_length(v_terms) > 300 THEN
        RETURN json_build_object('success', false, 'error', 'شرایط امانت نمی‌تواند بیش از ۳۰۰ کاراکتر باشد.');
      END IF;
      -- Owner explicitly saved or cleared public lending terms -> quarantine resolved
      v_legacy_note := NULL;
    ELSE
      v_terms := v_entry.lending_terms;
      v_legacy_note := v_entry.legacy_lending_note;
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
      legacy_lending_note = v_legacy_note,
      updated_at = now()
  WHERE id = v_entry.id
    AND user_id = v_user_id;

  RETURN json_build_object(
    'success', true,
    'edition_id', p_edition_id,
    'lending_status', v_status,
    'lending_terms', v_terms,
    'borrower_note', v_borrower_note,
    'legacy_lending_note', v_legacy_note
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.set_edition_lending_status(uuid, text, text, text, boolean, boolean) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.set_edition_lending_status(uuid, text, text, text, boolean, boolean) FROM anon;
GRANT EXECUTE ON FUNCTION public.set_edition_lending_status(uuid, text, text, text, boolean, boolean) TO authenticated, service_role;
