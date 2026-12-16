-- ============================================================================
-- Migration: 20261216050000_personal_library_books_categories_and_tags.sql
-- Personal Library Expansion — Books, Unified Categories & Personal Tags:
--   1. Creates `public.user_book_library_entries` so members can track books
--      (single-play or anthology/collection) in "کتابخانهٔ من" with reading
--      status, ownership, Solar reading dates, and personal notes.
--   2. Creates `public.user_reading_list_books` so personal categories
--      (`user_reading_lists`) can hold both plays and books.
--   3. Creates `public.user_personal_tags`, `public.user_library_entry_tags`,
--      and `public.user_book_library_tags` for strictly private personal tagging
--      of both plays and books, with owner-only RLS policies.
--   4. Adds `create_personal_tag`, `update_personal_tag`, `delete_personal_tag`,
--      and `upsert_book_library_entry` RPCs.
--   5. Updates `upsert_library_entry`, `get_my_library`, and
--      `get_account_overview` to include book entries and personal tags.
-- ============================================================================

-- ────────────────────────────────────────────────────────────────────────────
-- 1. Personal Book Library Entries
-- ────────────────────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS public.user_book_library_entries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  book_id uuid NOT NULL REFERENCES public.books(id) ON DELETE CASCADE,
  reading_status text CHECK (
    reading_status IS NULL
    OR reading_status IN ('want_to_read', 'reading', 'read', 'dropped')
  ),
  is_owned boolean NOT NULL DEFAULT false,
  personal_note text CHECK (personal_note IS NULL OR char_length(personal_note) <= 1000),
  started_at date,
  finished_at date,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, book_id),
  CONSTRAINT user_book_library_entries_dates_order_check
    CHECK (started_at IS NULL OR finished_at IS NULL OR finished_at >= started_at)
);

CREATE INDEX IF NOT EXISTS idx_user_book_library_entries_user_updated
  ON public.user_book_library_entries (user_id, updated_at DESC);

CREATE INDEX IF NOT EXISTS idx_user_book_library_entries_book_id
  ON public.user_book_library_entries (book_id);

ALTER TABLE public.user_book_library_entries ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users manage own book library entries" ON public.user_book_library_entries;
CREATE POLICY "Users manage own book library entries"
  ON public.user_book_library_entries FOR ALL TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.user_book_library_entries TO authenticated, service_role;

-- ────────────────────────────────────────────────────────────────────────────
-- 2. Personal Categories (Reading Lists) <-> Books join table
-- ────────────────────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS public.user_reading_list_books (
  list_id uuid NOT NULL REFERENCES public.user_reading_lists(id) ON DELETE CASCADE,
  book_id uuid NOT NULL REFERENCES public.books(id) ON DELETE CASCADE,
  added_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (list_id, book_id)
);

CREATE INDEX IF NOT EXISTS idx_user_reading_list_books_book_id
  ON public.user_reading_list_books (book_id);

ALTER TABLE public.user_reading_list_books ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users manage own reading list books" ON public.user_reading_list_books;
CREATE POLICY "Users manage own reading list books"
  ON public.user_reading_list_books FOR ALL TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.user_reading_lists l
      WHERE l.id = list_id AND l.user_id = auth.uid()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.user_reading_lists l
      WHERE l.id = list_id AND l.user_id = auth.uid()
    )
  );

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.user_reading_list_books TO authenticated, service_role;

-- ────────────────────────────────────────────────────────────────────────────
-- 3. Personal Tags & Join Tables (Plays & Books)
-- ────────────────────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS public.user_personal_tags (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name text NOT NULL CHECK (btrim(name) <> '' AND char_length(name) <= 50),
  name_norm text NOT NULL CHECK (btrim(name_norm) <> ''),
  color text NOT NULL DEFAULT 'accent' CHECK (
    color IN ('accent', 'success', 'warning', 'danger', 'neutral')
  ),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, name_norm)
);

CREATE INDEX IF NOT EXISTS idx_user_personal_tags_user_name_norm
  ON public.user_personal_tags (user_id, name_norm);

ALTER TABLE public.user_personal_tags ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users manage own personal tags" ON public.user_personal_tags;
CREATE POLICY "Users manage own personal tags"
  ON public.user_personal_tags FOR ALL TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.user_personal_tags TO authenticated, service_role;

CREATE TABLE IF NOT EXISTS public.user_library_entry_tags (
  tag_id uuid NOT NULL REFERENCES public.user_personal_tags(id) ON DELETE CASCADE,
  edition_id uuid NOT NULL REFERENCES public.farsi_editions(id) ON DELETE CASCADE,
  added_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tag_id, edition_id)
);

CREATE INDEX IF NOT EXISTS idx_user_library_entry_tags_edition_id
  ON public.user_library_entry_tags (edition_id);

ALTER TABLE public.user_library_entry_tags ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users manage own play tags" ON public.user_library_entry_tags;
CREATE POLICY "Users manage own play tags"
  ON public.user_library_entry_tags FOR ALL TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.user_personal_tags t
      WHERE t.id = tag_id AND t.user_id = auth.uid()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.user_personal_tags t
      WHERE t.id = tag_id AND t.user_id = auth.uid()
    )
  );

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.user_library_entry_tags TO authenticated, service_role;

CREATE TABLE IF NOT EXISTS public.user_book_library_tags (
  tag_id uuid NOT NULL REFERENCES public.user_personal_tags(id) ON DELETE CASCADE,
  book_id uuid NOT NULL REFERENCES public.books(id) ON DELETE CASCADE,
  added_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tag_id, book_id)
);

CREATE INDEX IF NOT EXISTS idx_user_book_library_tags_book_id
  ON public.user_book_library_tags (book_id);

ALTER TABLE public.user_book_library_tags ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users manage own book tags" ON public.user_book_library_tags;
CREATE POLICY "Users manage own book tags"
  ON public.user_book_library_tags FOR ALL TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.user_personal_tags t
      WHERE t.id = tag_id AND t.user_id = auth.uid()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.user_personal_tags t
      WHERE t.id = tag_id AND t.user_id = auth.uid()
    )
  );

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.user_book_library_tags TO authenticated, service_role;

-- ────────────────────────────────────────────────────────────────────────────
-- 4. Personal Tag Management RPCs
-- ────────────────────────────────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION public.create_personal_tag(
  p_name text,
  p_color text DEFAULT 'accent'
)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_user_id uuid;
  v_clean_name text;
  v_norm text;
  v_color text;
  v_tag_count bigint;
  v_row public.user_personal_tags%ROWTYPE;
BEGIN
  v_user_id := auth.uid();
  IF v_user_id IS NULL THEN
    RETURN json_build_object('success', false, 'error', 'Authentication required');
  END IF;

  v_clean_name := btrim(regexp_replace(COALESCE(public.normalize_farsi_text(p_name), ''), '^#+', ''));
  IF v_clean_name IS NULL OR v_clean_name = '' THEN
    RETURN json_build_object('success', false, 'error', 'نام برچسب الزامی است.');
  END IF;

  IF char_length(v_clean_name) > 50 THEN
    RETURN json_build_object('success', false, 'error', 'نام برچسب حداکثر ۵۰ کاراکتر می‌تواند باشد.');
  END IF;

  v_color := COALESCE(NULLIF(btrim(p_color), ''), 'accent');
  IF v_color NOT IN ('accent', 'success', 'warning', 'danger', 'neutral') THEN
    v_color := 'accent';
  END IF;

  v_norm := lower(v_clean_name);

  IF EXISTS (
    SELECT 1 FROM public.user_personal_tags
    WHERE user_id = v_user_id AND name_norm = v_norm
  ) THEN
    RETURN json_build_object('success', false, 'error', 'برچسبی با این نام قبلاً ساخته شده است.');
  END IF;

  SELECT COUNT(*) INTO v_tag_count
  FROM public.user_personal_tags
  WHERE user_id = v_user_id;

  IF v_tag_count >= 100 THEN
    RETURN json_build_object('success', false, 'error', 'حداکثر می‌توانید ۱۰۰ برچسب شخصی بسازید.');
  END IF;

  INSERT INTO public.user_personal_tags (user_id, name, name_norm, color)
  VALUES (v_user_id, v_clean_name, v_norm, v_color)
  RETURNING * INTO v_row;

  RETURN json_build_object(
    'success', true,
    'tag', json_build_object(
      'id', v_row.id,
      'name', v_row.name,
      'color', v_row.color,
      'created_at', v_row.created_at,
      'updated_at', v_row.updated_at,
      'play_count', 0,
      'book_count', 0,
      'item_count', 0
    )
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.create_personal_tag(text, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.create_personal_tag(text, text) FROM anon;
GRANT EXECUTE ON FUNCTION public.create_personal_tag(text, text) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.update_personal_tag(
  p_tag_id uuid,
  p_name text,
  p_color text DEFAULT 'accent'
)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_user_id uuid;
  v_clean_name text;
  v_norm text;
  v_color text;
  v_row public.user_personal_tags%ROWTYPE;
BEGIN
  v_user_id := auth.uid();
  IF v_user_id IS NULL THEN
    RETURN json_build_object('success', false, 'error', 'Authentication required');
  END IF;

  SELECT * INTO v_row
  FROM public.user_personal_tags
  WHERE id = p_tag_id
  FOR UPDATE;

  IF NOT FOUND OR v_row.user_id <> v_user_id THEN
    RETURN json_build_object('success', false, 'error', 'برچسب مورد نظر یافت نشد.');
  END IF;

  v_clean_name := btrim(regexp_replace(COALESCE(public.normalize_farsi_text(p_name), ''), '^#+', ''));
  IF v_clean_name IS NULL OR v_clean_name = '' THEN
    RETURN json_build_object('success', false, 'error', 'نام برچسب الزامی است.');
  END IF;

  IF char_length(v_clean_name) > 50 THEN
    RETURN json_build_object('success', false, 'error', 'نام برچسب حداکثر ۵۰ کاراکتر می‌تواند باشد.');
  END IF;

  v_color := COALESCE(NULLIF(btrim(p_color), ''), v_row.color, 'accent');
  IF v_color NOT IN ('accent', 'success', 'warning', 'danger', 'neutral') THEN
    v_color := 'accent';
  END IF;

  v_norm := lower(v_clean_name);

  IF EXISTS (
    SELECT 1 FROM public.user_personal_tags
    WHERE user_id = v_user_id AND name_norm = v_norm AND id <> p_tag_id
  ) THEN
    RETURN json_build_object('success', false, 'error', 'برچسب دیگری با این نام وجود دارد.');
  END IF;

  UPDATE public.user_personal_tags
  SET
    name = v_clean_name,
    name_norm = v_norm,
    color = v_color,
    updated_at = now()
  WHERE id = p_tag_id AND user_id = v_user_id;

  RETURN json_build_object(
    'success', true,
    'id', p_tag_id,
    'name', v_clean_name,
    'color', v_color
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.update_personal_tag(uuid, text, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.update_personal_tag(uuid, text, text) FROM anon;
GRANT EXECUTE ON FUNCTION public.update_personal_tag(uuid, text, text) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.delete_personal_tag(
  p_tag_id uuid
)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_user_id uuid;
BEGIN
  v_user_id := auth.uid();
  IF v_user_id IS NULL THEN
    RETURN json_build_object('success', false, 'error', 'Authentication required');
  END IF;

  DELETE FROM public.user_personal_tags
  WHERE id = p_tag_id AND user_id = v_user_id;

  RETURN json_build_object('success', true, 'id', p_tag_id);
END;
$function$;

REVOKE ALL ON FUNCTION public.delete_personal_tag(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.delete_personal_tag(uuid) FROM anon;
GRANT EXECUTE ON FUNCTION public.delete_personal_tag(uuid) TO authenticated, service_role;

-- ────────────────────────────────────────────────────────────────────────────
-- 5. Update upsert_library_entry (Plays) to also sync p_tag_ids
-- ────────────────────────────────────────────────────────────────────────────

DROP FUNCTION IF EXISTS public.upsert_library_entry(uuid, text, boolean, text, uuid[], date, date, boolean);

CREATE OR REPLACE FUNCTION public.upsert_library_entry(
  p_edition_id uuid,
  p_reading_status text DEFAULT NULL,
  p_is_owned boolean DEFAULT false,
  p_personal_note text DEFAULT NULL,
  p_list_ids uuid[] DEFAULT NULL,
  p_started_at date DEFAULT NULL,
  p_finished_at date DEFAULT NULL,
  p_update_dates boolean DEFAULT false,
  p_tag_ids uuid[] DEFAULT NULL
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
  v_owned boolean;
  v_valid_list_ids uuid[];
  v_valid_tag_ids uuid[];
  v_list_id uuid;
  v_tag_id uuid;
  v_existing_started date;
  v_existing_finished date;
  v_started_at date;
  v_finished_at date;
BEGIN
  v_user_id := auth.uid();
  IF v_user_id IS NULL THEN
    RETURN json_build_object('success', false, 'error', 'Authentication required');
  END IF;

  IF NOT EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = p_edition_id) THEN
    RETURN json_build_object('success', false, 'error', 'نمایشنامه مورد نظر یافت نشد.');
  END IF;

  v_status := NULLIF(btrim(COALESCE(p_reading_status, '')), '');
  IF v_status IS NOT NULL AND v_status NOT IN ('want_to_read', 'reading', 'read', 'dropped') THEN
    RETURN json_build_object('success', false, 'error', 'وضعیت خوانش نامعتبر است.');
  END IF;

  v_owned := COALESCE(p_is_owned, false);
  v_note := NULLIF(btrim(COALESCE(p_personal_note, '')), '');
  IF v_note IS NOT NULL AND char_length(v_note) > 1000 THEN
    RETURN json_build_object('success', false, 'error', 'یادداشت شخصی حداکثر ۱۰۰۰ کاراکتر می‌تواند باشد.');
  END IF;

  SELECT le.started_at, le.finished_at
  INTO v_existing_started, v_existing_finished
  FROM public.user_library_entries le
  WHERE le.user_id = v_user_id AND le.edition_id = p_edition_id;

  IF COALESCE(p_update_dates, false) THEN
    v_started_at := p_started_at;
    v_finished_at := p_finished_at;
  ELSE
    v_started_at := v_existing_started;
    v_finished_at := v_existing_finished;
  END IF;

  IF v_started_at IS NOT NULL AND v_finished_at IS NOT NULL AND v_finished_at < v_started_at THEN
    RETURN json_build_object(
      'success', false,
      'error', 'تاریخ پایان مطالعه نمی‌تواند پیش از تاریخ شروع باشد.'
    );
  END IF;

  -- Sync personal categories / reading lists if caller provided p_list_ids
  IF p_list_ids IS NOT NULL THEN
    SELECT COALESCE(array_agg(l.id), '{}'::uuid[]) INTO v_valid_list_ids
    FROM public.user_reading_lists l
    WHERE l.user_id = v_user_id AND l.id = ANY(p_list_ids);

    DELETE FROM public.user_reading_list_items rli
    USING public.user_reading_lists rl
    WHERE rli.list_id = rl.id
      AND rl.user_id = v_user_id
      AND rli.edition_id = p_edition_id
      AND NOT (rli.list_id = ANY(v_valid_list_ids));

    FOREACH v_list_id IN ARRAY v_valid_list_ids LOOP
      INSERT INTO public.user_reading_list_items (list_id, edition_id)
      VALUES (v_list_id, p_edition_id)
      ON CONFLICT DO NOTHING;
    END LOOP;
  ELSE
    SELECT COALESCE(array_agg(rli.list_id), '{}'::uuid[]) INTO v_valid_list_ids
    FROM public.user_reading_list_items rli
    INNER JOIN public.user_reading_lists rl ON rl.id = rli.list_id
    WHERE rl.user_id = v_user_id AND rli.edition_id = p_edition_id;
  END IF;

  -- Sync personal tags if caller provided p_tag_ids
  IF p_tag_ids IS NOT NULL THEN
    SELECT COALESCE(array_agg(t.id), '{}'::uuid[]) INTO v_valid_tag_ids
    FROM public.user_personal_tags t
    WHERE t.user_id = v_user_id AND t.id = ANY(p_tag_ids);

    DELETE FROM public.user_library_entry_tags let
    USING public.user_personal_tags pt
    WHERE let.tag_id = pt.id
      AND pt.user_id = v_user_id
      AND let.edition_id = p_edition_id
      AND NOT (let.tag_id = ANY(v_valid_tag_ids));

    FOREACH v_tag_id IN ARRAY v_valid_tag_ids LOOP
      INSERT INTO public.user_library_entry_tags (tag_id, edition_id)
      VALUES (v_tag_id, p_edition_id)
      ON CONFLICT DO NOTHING;
    END LOOP;
  ELSE
    SELECT COALESCE(array_agg(let.tag_id), '{}'::uuid[]) INTO v_valid_tag_ids
    FROM public.user_library_entry_tags let
    INNER JOIN public.user_personal_tags pt ON pt.id = let.tag_id
    WHERE pt.user_id = v_user_id AND let.edition_id = p_edition_id;
  END IF;

  -- If completely empty (no status, not owned, no note, no lists, no tags, no dates), remove entry cleanly
  IF v_status IS NULL
     AND v_owned = false
     AND v_note IS NULL
     AND cardinality(v_valid_list_ids) = 0
     AND cardinality(v_valid_tag_ids) = 0
     AND v_started_at IS NULL
     AND v_finished_at IS NULL THEN
    DELETE FROM public.user_library_entries
    WHERE user_id = v_user_id AND edition_id = p_edition_id;

    RETURN json_build_object('success', true, 'removed', true, 'edition_id', p_edition_id);
  END IF;

  INSERT INTO public.user_library_entries (
    user_id, edition_id, reading_status, is_owned, personal_note,
    started_at, finished_at, updated_at
  )
  VALUES (
    v_user_id, p_edition_id, v_status, v_owned, v_note,
    v_started_at, v_finished_at, now()
  )
  ON CONFLICT (user_id, edition_id)
  DO UPDATE SET
    reading_status = EXCLUDED.reading_status,
    is_owned = EXCLUDED.is_owned,
    personal_note = EXCLUDED.personal_note,
    started_at = EXCLUDED.started_at,
    finished_at = EXCLUDED.finished_at,
    updated_at = now();

  RETURN json_build_object(
    'success', true,
    'removed', false,
    'edition_id', p_edition_id,
    'reading_status', v_status,
    'is_owned', v_owned,
    'started_at', v_started_at,
    'finished_at', v_finished_at,
    'list_ids', v_valid_list_ids,
    'tag_ids', v_valid_tag_ids
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.upsert_library_entry(uuid, text, boolean, text, uuid[], date, date, boolean, uuid[]) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.upsert_library_entry(uuid, text, boolean, text, uuid[], date, date, boolean, uuid[]) FROM anon;
GRANT EXECUTE ON FUNCTION public.upsert_library_entry(uuid, text, boolean, text, uuid[], date, date, boolean, uuid[]) TO authenticated, service_role;

-- ────────────────────────────────────────────────────────────────────────────
-- 6. New RPC: upsert_book_library_entry (Books)
-- ────────────────────────────────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION public.upsert_book_library_entry(
  p_book_id uuid,
  p_reading_status text DEFAULT NULL,
  p_is_owned boolean DEFAULT false,
  p_personal_note text DEFAULT NULL,
  p_list_ids uuid[] DEFAULT NULL,
  p_started_at date DEFAULT NULL,
  p_finished_at date DEFAULT NULL,
  p_update_dates boolean DEFAULT false,
  p_tag_ids uuid[] DEFAULT NULL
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
  v_owned boolean;
  v_valid_list_ids uuid[];
  v_valid_tag_ids uuid[];
  v_list_id uuid;
  v_tag_id uuid;
  v_existing_started date;
  v_existing_finished date;
  v_started_at date;
  v_finished_at date;
BEGIN
  v_user_id := auth.uid();
  IF v_user_id IS NULL THEN
    RETURN json_build_object('success', false, 'error', 'Authentication required');
  END IF;

  IF NOT EXISTS (SELECT 1 FROM public.books WHERE id = p_book_id) THEN
    RETURN json_build_object('success', false, 'error', 'کتاب مورد نظر یافت نشد.');
  END IF;

  v_status := NULLIF(btrim(COALESCE(p_reading_status, '')), '');
  IF v_status IS NOT NULL AND v_status NOT IN ('want_to_read', 'reading', 'read', 'dropped') THEN
    RETURN json_build_object('success', false, 'error', 'وضعیت خوانش نامعتبر است.');
  END IF;

  v_owned := COALESCE(p_is_owned, false);
  v_note := NULLIF(btrim(COALESCE(p_personal_note, '')), '');
  IF v_note IS NOT NULL AND char_length(v_note) > 1000 THEN
    RETURN json_build_object('success', false, 'error', 'یادداشت شخصی حداکثر ۱۰۰۰ کاراکتر می‌تواند باشد.');
  END IF;

  SELECT ble.started_at, ble.finished_at
  INTO v_existing_started, v_existing_finished
  FROM public.user_book_library_entries ble
  WHERE ble.user_id = v_user_id AND ble.book_id = p_book_id;

  IF COALESCE(p_update_dates, false) THEN
    v_started_at := p_started_at;
    v_finished_at := p_finished_at;
  ELSE
    v_started_at := v_existing_started;
    v_finished_at := v_existing_finished;
  END IF;

  IF v_started_at IS NOT NULL AND v_finished_at IS NOT NULL AND v_finished_at < v_started_at THEN
    RETURN json_build_object(
      'success', false,
      'error', 'تاریخ پایان مطالعه نمی‌تواند پیش از تاریخ شروع باشد.'
    );
  END IF;

  -- Sync personal categories / lists for this book
  IF p_list_ids IS NOT NULL THEN
    SELECT COALESCE(array_agg(l.id), '{}'::uuid[]) INTO v_valid_list_ids
    FROM public.user_reading_lists l
    WHERE l.user_id = v_user_id AND l.id = ANY(p_list_ids);

    DELETE FROM public.user_reading_list_books rlb
    USING public.user_reading_lists rl
    WHERE rlb.list_id = rl.id
      AND rl.user_id = v_user_id
      AND rlb.book_id = p_book_id
      AND NOT (rlb.list_id = ANY(v_valid_list_ids));

    FOREACH v_list_id IN ARRAY v_valid_list_ids LOOP
      INSERT INTO public.user_reading_list_books (list_id, book_id)
      VALUES (v_list_id, p_book_id)
      ON CONFLICT DO NOTHING;
    END LOOP;
  ELSE
    SELECT COALESCE(array_agg(rlb.list_id), '{}'::uuid[]) INTO v_valid_list_ids
    FROM public.user_reading_list_books rlb
    INNER JOIN public.user_reading_lists rl ON rl.id = rlb.list_id
    WHERE rl.user_id = v_user_id AND rlb.book_id = p_book_id;
  END IF;

  -- Sync personal tags for this book
  IF p_tag_ids IS NOT NULL THEN
    SELECT COALESCE(array_agg(t.id), '{}'::uuid[]) INTO v_valid_tag_ids
    FROM public.user_personal_tags t
    WHERE t.user_id = v_user_id AND t.id = ANY(p_tag_ids);

    DELETE FROM public.user_book_library_tags blt
    USING public.user_personal_tags pt
    WHERE blt.tag_id = pt.id
      AND pt.user_id = v_user_id
      AND blt.book_id = p_book_id
      AND NOT (blt.tag_id = ANY(v_valid_tag_ids));

    FOREACH v_tag_id IN ARRAY v_valid_tag_ids LOOP
      INSERT INTO public.user_book_library_tags (tag_id, book_id)
      VALUES (v_tag_id, p_book_id)
      ON CONFLICT DO NOTHING;
    END LOOP;
  ELSE
    SELECT COALESCE(array_agg(blt.tag_id), '{}'::uuid[]) INTO v_valid_tag_ids
    FROM public.user_book_library_tags blt
    INNER JOIN public.user_personal_tags pt ON pt.id = blt.tag_id
    WHERE pt.user_id = v_user_id AND blt.book_id = p_book_id;
  END IF;

  -- Remove completely empty book entry cleanly
  IF v_status IS NULL
     AND v_owned = false
     AND v_note IS NULL
     AND cardinality(v_valid_list_ids) = 0
     AND cardinality(v_valid_tag_ids) = 0
     AND v_started_at IS NULL
     AND v_finished_at IS NULL THEN
    DELETE FROM public.user_book_library_entries
    WHERE user_id = v_user_id AND book_id = p_book_id;

    RETURN json_build_object('success', true, 'removed', true, 'book_id', p_book_id);
  END IF;

  INSERT INTO public.user_book_library_entries (
    user_id, book_id, reading_status, is_owned, personal_note,
    started_at, finished_at, updated_at
  )
  VALUES (
    v_user_id, p_book_id, v_status, v_owned, v_note,
    v_started_at, v_finished_at, now()
  )
  ON CONFLICT (user_id, book_id)
  DO UPDATE SET
    reading_status = EXCLUDED.reading_status,
    is_owned = EXCLUDED.is_owned,
    personal_note = EXCLUDED.personal_note,
    started_at = EXCLUDED.started_at,
    finished_at = EXCLUDED.finished_at,
    updated_at = now();

  RETURN json_build_object(
    'success', true,
    'removed', false,
    'book_id', p_book_id,
    'reading_status', v_status,
    'is_owned', v_owned,
    'started_at', v_started_at,
    'finished_at', v_finished_at,
    'list_ids', v_valid_list_ids,
    'tag_ids', v_valid_tag_ids
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.upsert_book_library_entry(uuid, text, boolean, text, uuid[], date, date, boolean, uuid[]) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.upsert_book_library_entry(uuid, text, boolean, text, uuid[], date, date, boolean, uuid[]) FROM anon;
GRANT EXECUTE ON FUNCTION public.upsert_book_library_entry(uuid, text, boolean, text, uuid[], date, date, boolean, uuid[]) TO authenticated, service_role;

-- ────────────────────────────────────────────────────────────────────────────
-- 7. Update get_my_library to return categories (plays+books), tags,
--    play entries (with tag_ids), and book entries (with list_ids & tag_ids)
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
-- 8. Update get_account_overview to include books_count & tags_count
-- ────────────────────────────────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION public.get_account_overview()
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_user_id uuid;
  v_profile json;
  v_library_stats json;
  v_saved_searches_count bigint;
  v_contrib_stats json;
  v_claims json;
  v_pending_incoming_contacts bigint;
  v_outgoing_contacts_count bigint;
BEGIN
  v_user_id := auth.uid();
  IF v_user_id IS NULL THEN
    RETURN json_build_object('success', false, 'error', 'Authentication required');
  END IF;

  SELECT row_to_json(p) INTO v_profile
  FROM (
    SELECT
      user_id, display_name, theater_roles, city, bio,
      website_url, social_url, theme_preference, default_view_mode,
      default_group_by_work, default_page_size,
      accept_contact_requests, contact_guidance,
      auto_fill_reading_dates, show_reading_stats_publicly,
      updated_at
    FROM public.user_profiles
    WHERE user_id = v_user_id
  ) p;

  SELECT json_build_object(
    'total', COUNT(*) + (SELECT COUNT(*) FROM public.user_book_library_entries WHERE user_id = v_user_id),
    'plays_count', COUNT(*),
    'books_count', (SELECT COUNT(*) FROM public.user_book_library_entries WHERE user_id = v_user_id),
    'owned', COUNT(*) FILTER (WHERE is_owned = true)
      + (SELECT COUNT(*) FROM public.user_book_library_entries WHERE user_id = v_user_id AND is_owned = true),
    'want_to_read', COUNT(*) FILTER (WHERE reading_status = 'want_to_read')
      + (SELECT COUNT(*) FROM public.user_book_library_entries WHERE user_id = v_user_id AND reading_status = 'want_to_read'),
    'reading', COUNT(*) FILTER (WHERE reading_status = 'reading')
      + (SELECT COUNT(*) FROM public.user_book_library_entries WHERE user_id = v_user_id AND reading_status = 'reading'),
    'read', COUNT(*) FILTER (WHERE reading_status = 'read')
      + (SELECT COUNT(*) FROM public.user_book_library_entries WHERE user_id = v_user_id AND reading_status = 'read'),
    'dropped', COUNT(*) FILTER (WHERE reading_status = 'dropped')
      + (SELECT COUNT(*) FROM public.user_book_library_entries WHERE user_id = v_user_id AND reading_status = 'dropped'),
    'lists_count', (SELECT COUNT(*) FROM public.user_reading_lists WHERE user_id = v_user_id),
    'tags_count', (SELECT COUNT(*) FROM public.user_personal_tags WHERE user_id = v_user_id)
  ) INTO v_library_stats
  FROM public.user_library_entries
  WHERE user_id = v_user_id;

  SELECT COUNT(*) INTO v_saved_searches_count
  FROM public.user_saved_searches
  WHERE user_id = v_user_id;

  SELECT json_build_object(
    'submissions_total', (SELECT COUNT(*) FROM public.pending_submissions WHERE submitted_by = v_user_id),
    'submissions_approved', (SELECT COUNT(*) FROM public.pending_submissions WHERE submitted_by = v_user_id AND status = 'approved'),
    'submissions_pending', (SELECT COUNT(*) FROM public.pending_submissions WHERE submitted_by = v_user_id AND status = 'pending'),
    'submissions_rejected', (SELECT COUNT(*) FROM public.pending_submissions WHERE submitted_by = v_user_id AND status = 'rejected'),
    'staged_plays', (SELECT COUNT(*) FROM public.farsi_editions WHERE submitted_by = v_user_id AND publication_status = 'staged_unpublished'),
    'direct_edits', (SELECT COUNT(*) FROM public.edit_history WHERE changed_by = v_user_id)
  ) INTO v_contrib_stats;

  SELECT COALESCE(json_agg(c ORDER BY c.created_at DESC), '[]'::json) INTO v_claims
  FROM (
    SELECT id, person_name, person_name_norm, role, verification_note, verification_url,
           status, review_notes, reviewed_at, created_at
    FROM public.person_profile_claims
    WHERE user_id = v_user_id
  ) c;

  SELECT COUNT(*) INTO v_pending_incoming_contacts
  FROM public.person_contact_requests
  WHERE target_user_id = v_user_id AND status = 'pending';

  SELECT COUNT(*) INTO v_outgoing_contacts_count
  FROM public.person_contact_requests
  WHERE requester_user_id = v_user_id;

  RETURN json_build_object(
    'success', true,
    'profile', v_profile,
    'library', v_library_stats,
    'saved_searches_count', COALESCE(v_saved_searches_count, 0),
    'contributions', v_contrib_stats,
    'claims', v_claims,
    'contacts', json_build_object(
      'pending_incoming', COALESCE(v_pending_incoming_contacts, 0),
      'outgoing_total', COALESCE(v_outgoing_contacts_count, 0)
    )
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.get_account_overview() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.get_account_overview() FROM anon;
GRANT EXECUTE ON FUNCTION public.get_account_overview() TO authenticated, service_role;
