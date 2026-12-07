-- ══════════════════════════════════════════════════════════════════
-- Audit #2 Follow-up Fixes (DB Triggers, Search RPCs, Flag RLS)
--   1. [C1 / High #2] Fix dead backfill in 20261207030000, enforce
--      `is_collection = true` + clear ambiguous page count / set
--      collection title when a single-play book upgrades via ISBN
--      match, and support book re-linking on edition UPDATE.
--   2. [Medium #3] Enforce `verified_only` guard in `search_translators`.
--   3. [Medium #8 / M5] Update `search_duplicates` to include
--      `duration_minutes`, `cast_age_groups`, verification filtering,
--      and grant execute to `anon` for contributor duplicate checks.
--   4. [Medium #7] Require `status::text = 'open'` in `"Anyone flag"`
--      public INSERT policy on `public.flags`.
-- ══════════════════════════════════════════════════════════════════

-- ──────────────────────────────────────────────────────────────────
-- 1. Upgraded `books` synchronization triggers + genuine backfill
-- ──────────────────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.zzz_trg_ensure_edition_book() RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_book_id uuid;
  v_norm_isbn text;
  v_is_coll boolean;
  v_book_title text;
  v_next_pos smallint;
  v_existing_count bigint;
  v_existing_single_pages integer;
BEGIN
  IF NEW.book_id IS NOT NULL THEN
    RETURN NEW;
  END IF;

  v_is_coll := COALESCE(NEW.is_in_collection, false);
  v_norm_isbn := NULLIF(lower(regexp_replace(COALESCE(NEW.isbn, ''), '[^0-9xX]', '', 'g')), '');

  -- 1) Match by normalized ISBN if provided
  IF v_norm_isbn IS NOT NULL THEN
    SELECT b.id INTO v_book_id
    FROM public.books b
    WHERE b.isbn IS NOT NULL
      AND lower(regexp_replace(b.isbn, '[^0-9xX]', '', 'g')) = v_norm_isbn
    LIMIT 1;
  END IF;

  -- 2) Else if collection, match by (is_collection, publisher, title_fa)
  IF v_book_id IS NULL AND v_is_coll AND NULLIF(btrim(COALESCE(NEW.collection_title, '')), '') IS NOT NULL THEN
    SELECT b.id INTO v_book_id
    FROM public.books b
    WHERE b.is_collection = true
      AND COALESCE(btrim(b.publisher), '') = COALESCE(btrim(NEW.publisher), '')
      AND btrim(b.title_fa) = btrim(NEW.collection_title)
    LIMIT 1;
  END IF;

  IF v_book_id IS NOT NULL THEN
    SELECT COUNT(*), MAX(fe.page_count)
    INTO v_existing_count, v_existing_single_pages
    FROM public.farsi_editions fe
    WHERE fe.book_id = v_book_id;

    IF v_is_coll OR v_existing_count >= 1 THEN
      UPDATE public.books b
      SET
        is_collection = true,
        title_fa = CASE
          WHEN b.is_collection = false
               AND NULLIF(btrim(COALESCE(NEW.collection_title, '')), '') IS NOT NULL
            THEN btrim(NEW.collection_title)
          ELSE b.title_fa
        END,
        total_page_count = CASE
          WHEN b.is_collection = false
               AND v_existing_count = 1
               AND v_existing_single_pages IS NOT NULL
               AND b.total_page_count = v_existing_single_pages
            THEN NULL
          ELSE b.total_page_count
        END
      WHERE b.id = v_book_id;
    END IF;

    IF NEW.position_in_book IS NULL THEN
      SELECT (COALESCE(MAX(fe.position_in_book), 0) + 1)::smallint
      INTO v_next_pos
      FROM public.farsi_editions fe
      WHERE fe.book_id = v_book_id;
      NEW.position_in_book := v_next_pos;
    END IF;

    NEW.book_id := v_book_id;
  ELSE
    v_book_title := CASE
      WHEN v_is_coll AND NULLIF(btrim(COALESCE(NEW.collection_title, '')), '') IS NOT NULL THEN btrim(NEW.collection_title)
      ELSE NEW.title_fa
    END;

    INSERT INTO public.books (
      title_fa,
      publisher,
      isbn,
      publication_year_solar,
      publication_year_gregorian,
      total_page_count,
      is_collection,
      publication_status
    ) VALUES (
      v_book_title,
      NEW.publisher,
      NULLIF(btrim(COALESCE(NEW.isbn, '')), ''),
      NEW.publication_year_solar,
      NEW.publication_year_gregorian,
      CASE WHEN v_is_coll THEN NULL ELSE NEW.page_count END,
      v_is_coll,
      COALESCE(NEW.publication_status, 'published')
    )
    RETURNING id INTO v_book_id;

    NEW.book_id := v_book_id;
    NEW.position_in_book := COALESCE(NEW.position_in_book, 1::smallint);
  END IF;

  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.trg_sync_edition_book() RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_edition_count bigint;
  v_is_coll boolean;
  v_norm_isbn text;
  v_target_book_id uuid;
  v_target_count bigint;
  v_target_single_pages integer;
BEGIN
  IF NEW.book_id IS NULL THEN
    RETURN NEW;
  END IF;

  v_is_coll := COALESCE(NEW.is_in_collection, false);
  v_norm_isbn := NULLIF(lower(regexp_replace(COALESCE(NEW.isbn, ''), '[^0-9xX]', '', 'g')), '');

  -- Check if edited ISBN now matches another existing book
  IF NEW.isbn IS DISTINCT FROM OLD.isbn AND v_norm_isbn IS NOT NULL THEN
    SELECT b.id INTO v_target_book_id
    FROM public.books b
    WHERE b.id <> NEW.book_id
      AND b.isbn IS NOT NULL
      AND lower(regexp_replace(b.isbn, '[^0-9xX]', '', 'g')) = v_norm_isbn
    LIMIT 1;
  END IF;

  -- Check if edited collection metadata now matches another existing collection book
  IF v_target_book_id IS NULL
     AND v_is_coll
     AND NULLIF(btrim(COALESCE(NEW.collection_title, '')), '') IS NOT NULL
     AND (
       NEW.collection_title IS DISTINCT FROM OLD.collection_title
       OR NEW.publisher IS DISTINCT FROM OLD.publisher
       OR NEW.is_in_collection IS DISTINCT FROM OLD.is_in_collection
     )
  THEN
    SELECT b.id INTO v_target_book_id
    FROM public.books b
    WHERE b.id <> NEW.book_id
      AND b.is_collection = true
      AND COALESCE(btrim(b.publisher), '') = COALESCE(btrim(NEW.publisher), '')
      AND btrim(b.title_fa) = btrim(NEW.collection_title)
    LIMIT 1;
  END IF;

  IF v_target_book_id IS NOT NULL THEN
    SELECT COUNT(*), MAX(fe.page_count)
    INTO v_target_count, v_target_single_pages
    FROM public.farsi_editions fe
    WHERE fe.book_id = v_target_book_id;

    UPDATE public.books b
    SET
      is_collection = true,
      title_fa = CASE
        WHEN b.is_collection = false
             AND NULLIF(btrim(COALESCE(NEW.collection_title, '')), '') IS NOT NULL
          THEN btrim(NEW.collection_title)
        ELSE b.title_fa
      END,
      total_page_count = CASE
        WHEN b.is_collection = false
             AND v_target_count = 1
             AND v_target_single_pages IS NOT NULL
             AND b.total_page_count = v_target_single_pages
          THEN NULL
        ELSE b.total_page_count
      END
    WHERE b.id = v_target_book_id;

    -- Updating `book_id` does not re-fire `sync_edition_book_after_update` because `book_id` is outside its UPDATE OF list
    UPDATE public.farsi_editions
    SET book_id = v_target_book_id
    WHERE id = NEW.id;

    IF OLD.book_id IS NOT NULL
       AND OLD.book_id <> v_target_book_id
       AND NOT EXISTS (SELECT 1 FROM public.farsi_editions WHERE book_id = OLD.book_id)
    THEN
      DELETE FROM public.books WHERE id = OLD.book_id;
    END IF;

    RETURN NEW;
  END IF;

  SELECT COUNT(*) INTO v_edition_count
  FROM public.farsi_editions fe
  WHERE fe.book_id = NEW.book_id;

  v_is_coll := v_is_coll OR v_edition_count > 1;

  IF v_edition_count <= 1 THEN
    UPDATE public.books
    SET
      title_fa = CASE
        WHEN v_is_coll AND NULLIF(btrim(COALESCE(NEW.collection_title, '')), '') IS NOT NULL
          THEN btrim(NEW.collection_title)
        ELSE NEW.title_fa
      END,
      publisher = NEW.publisher,
      isbn = NULLIF(btrim(COALESCE(NEW.isbn, '')), ''),
      publication_year_solar = NEW.publication_year_solar,
      publication_year_gregorian = NEW.publication_year_gregorian,
      publication_status = COALESCE(NEW.publication_status, publication_status),
      is_collection = v_is_coll,
      total_page_count = CASE
        WHEN v_is_coll THEN total_page_count
        ELSE NEW.page_count
      END
    WHERE id = NEW.book_id;
  ELSE
    UPDATE public.books
    SET
      title_fa = CASE
        WHEN NEW.collection_title IS DISTINCT FROM OLD.collection_title
             AND NULLIF(btrim(COALESCE(NEW.collection_title, '')), '') IS NOT NULL
          THEN btrim(NEW.collection_title)
        ELSE title_fa
      END,
      publisher = CASE
        WHEN NEW.publisher IS DISTINCT FROM OLD.publisher THEN NEW.publisher
        ELSE publisher
      END,
      isbn = CASE
        WHEN NEW.isbn IS DISTINCT FROM OLD.isbn THEN NULLIF(btrim(COALESCE(NEW.isbn, '')), '')
        ELSE isbn
      END,
      publication_year_solar = CASE
        WHEN NEW.publication_year_solar IS DISTINCT FROM OLD.publication_year_solar THEN NEW.publication_year_solar
        ELSE publication_year_solar
      END,
      publication_year_gregorian = CASE
        WHEN NEW.publication_year_gregorian IS DISTINCT FROM OLD.publication_year_gregorian THEN NEW.publication_year_gregorian
        ELSE publication_year_gregorian
      END,
      is_collection = true
    WHERE id = NEW.book_id;
  END IF;

  RETURN NEW;
END;
$$;

-- Genuine idempotent backfill for any pre-existing edition with `book_id IS NULL`
DO $$
DECLARE
  rec record;
  v_book_id uuid;
  v_norm_isbn text;
  v_is_coll boolean;
  v_book_title text;
  v_next_pos smallint;
  v_existing_count bigint;
  v_existing_single_pages integer;
BEGIN
  FOR rec IN
    SELECT * FROM public.farsi_editions
    WHERE book_id IS NULL
    ORDER BY created_at, id
  LOOP
    v_book_id := NULL;
    v_is_coll := COALESCE(rec.is_in_collection, false);
    v_norm_isbn := NULLIF(lower(regexp_replace(COALESCE(rec.isbn, ''), '[^0-9xX]', '', 'g')), '');

    IF v_norm_isbn IS NOT NULL THEN
      SELECT b.id INTO v_book_id
      FROM public.books b
      WHERE b.isbn IS NOT NULL
        AND lower(regexp_replace(b.isbn, '[^0-9xX]', '', 'g')) = v_norm_isbn
      LIMIT 1;
    END IF;

    IF v_book_id IS NULL AND v_is_coll AND NULLIF(btrim(COALESCE(rec.collection_title, '')), '') IS NOT NULL THEN
      SELECT b.id INTO v_book_id
      FROM public.books b
      WHERE b.is_collection = true
        AND COALESCE(btrim(b.publisher), '') = COALESCE(btrim(rec.publisher), '')
        AND btrim(b.title_fa) = btrim(rec.collection_title)
      LIMIT 1;
    END IF;

    IF v_book_id IS NOT NULL THEN
      SELECT COUNT(*), MAX(fe.page_count)
      INTO v_existing_count, v_existing_single_pages
      FROM public.farsi_editions fe
      WHERE fe.book_id = v_book_id;

      IF v_is_coll OR v_existing_count >= 1 THEN
        UPDATE public.books b
        SET
          is_collection = true,
          title_fa = CASE
            WHEN b.is_collection = false
                 AND NULLIF(btrim(COALESCE(rec.collection_title, '')), '') IS NOT NULL
              THEN btrim(rec.collection_title)
            ELSE b.title_fa
          END,
          total_page_count = CASE
            WHEN b.is_collection = false
                 AND v_existing_count = 1
                 AND v_existing_single_pages IS NOT NULL
                 AND b.total_page_count = v_existing_single_pages
              THEN NULL
            ELSE b.total_page_count
          END
        WHERE b.id = v_book_id;
      END IF;

      SELECT COALESCE(rec.position_in_book, (COALESCE(MAX(fe.position_in_book), 0) + 1)::smallint)
      INTO v_next_pos
      FROM public.farsi_editions fe
      WHERE fe.book_id = v_book_id;
    ELSE
      v_book_title := CASE
        WHEN v_is_coll AND NULLIF(btrim(COALESCE(rec.collection_title, '')), '') IS NOT NULL THEN btrim(rec.collection_title)
        ELSE rec.title_fa
      END;

      INSERT INTO public.books (
        title_fa,
        publisher,
        isbn,
        publication_year_solar,
        publication_year_gregorian,
        total_page_count,
        is_collection,
        publication_status
      ) VALUES (
        v_book_title,
        rec.publisher,
        NULLIF(btrim(COALESCE(rec.isbn, '')), ''),
        rec.publication_year_solar,
        rec.publication_year_gregorian,
        CASE WHEN v_is_coll THEN NULL ELSE rec.page_count END,
        v_is_coll,
        COALESCE(rec.publication_status, 'published')
      )
      RETURNING id INTO v_book_id;

      v_next_pos := COALESCE(rec.position_in_book, 1::smallint);
    END IF;

    UPDATE public.farsi_editions
    SET
      book_id = v_book_id,
      position_in_book = v_next_pos
    WHERE id = rec.id;
  END LOOP;
END;
$$;

-- ──────────────────────────────────────────────────────────────────
-- 2. [Medium #3] Enforce `verified_only` guard in `search_translators`
-- ──────────────────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.search_translators (
  search_term text    DEFAULT ''::text,
  limit_val   integer DEFAULT 50
)
  RETURNS TABLE (
    name text
  )
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path TO 'public'
AS $function$
DECLARE
  v_is_mod boolean;
BEGIN
  v_is_mod := public.get_user_role() IN ('moderator'::public.user_role_enum, 'admin'::public.user_role_enum);

  RETURN QUERY
  SELECT DISTINCT tr::TEXT AS name
  FROM public.farsi_editions fe, LATERAL unnest(fe.translator_fa) AS tr
  WHERE (v_is_mod OR fe.is_verified = true)
    AND (
      search_term = '' OR
      tr ILIKE search_term || '%' OR
      tr ILIKE '% ' || search_term || '%'
    )
  ORDER BY tr
  LIMIT limit_val;
END;
$function$;

GRANT EXECUTE ON FUNCTION public.search_translators(text, integer) TO anon, authenticated, service_role;

-- ──────────────────────────────────────────────────────────────────
-- 3. [Medium #8 / M5] Update `search_duplicates` for all title fields
-- ──────────────────────────────────────────────────────────────────
DROP FUNCTION IF EXISTS public.search_duplicates(text);

CREATE FUNCTION public.search_duplicates (
  title_query text
)
RETURNS TABLE (
  id uuid,
  title_fa text,
  publisher text,
  publication_status text,
  publication_year_solar integer,
  publication_year_gregorian integer,
  original_year integer,
  page_count integer,
  isbn text,
  synopsis text,
  cast_men integer,
  cast_women integer,
  cast_nonspecific integer,
  cast_total integer,
  duration_minutes integer,
  cast_age_groups text[],
  is_in_collection boolean,
  collection_title text,
  translator_fa text[],
  work_id uuid,
  work_playwright_fa text[],
  work_playwright_latin text[],
  work_original_title text,
  work_title_en text,
  work_source_language text,
  work_alternative_titles text[],
  edition_tags json,
  external_references json,
  created_at timestamp with time zone
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_is_mod boolean;
  v_trimmed text;
  v_norm text;
BEGIN
  v_is_mod := public.get_user_role() IN ('moderator'::public.user_role_enum, 'admin'::public.user_role_enum);
  v_trimmed := btrim(COALESCE(title_query, ''));
  v_norm := normalize_farsi_text(v_trimmed);

  IF v_trimmed = '' THEN
    RETURN;
  END IF;

  RETURN QUERY
  SELECT
    fe.id,
    fe.title_fa,
    fe.publisher,
    fe.publication_status,
    fe.publication_year_solar,
    fe.publication_year_gregorian,
    fe.original_year,
    fe.page_count,
    fe.isbn,
    fe.synopsis,
    fe.cast_men,
    fe.cast_women,
    fe.cast_nonspecific,
    fe.cast_total,
    fe.duration_minutes,
    COALESCE(fe.cast_age_groups, '{}'::text[]) AS cast_age_groups,
    fe.is_in_collection,
    fe.collection_title,
    fe.translator_fa,
    w.id AS work_id,
    w.playwright_fa AS work_playwright_fa,
    COALESCE(w.playwright_latin, '{}'::text[]) AS work_playwright_latin,
    w.original_title AS work_original_title,
    w.title_en AS work_title_en,
    w.source_language AS work_source_language,
    w.alternative_titles AS work_alternative_titles,
    (
      SELECT json_agg(json_build_object(
        'taxonomy_id', et.taxonomy_id,
        'taxonomy', json_build_object('id', t.id, 'label_fa', t.label_fa)
      ))
      FROM edition_tags et
      INNER JOIN taxonomy t ON t.id = et.taxonomy_id
      WHERE et.farsi_edition_id = fe.id
    ) AS edition_tags,
    (
      SELECT json_agg(json_build_object(
        'id', er.id,
        'url', er.url,
        'ref_type', er.ref_type
      ))
      FROM external_references er
      WHERE er.farsi_edition_id = fe.id
    ) AS external_references,
    fe.created_at AS created_at
  FROM farsi_editions fe
  INNER JOIN works w ON w.id = fe.work_id
  WHERE (v_is_mod OR fe.is_verified = true)
    AND (
      normalize_farsi_text(fe.title_fa) ILIKE '%' || v_norm || '%'
      OR COALESCE(w.original_title, '') ILIKE '%' || v_trimmed || '%'
      OR COALESCE(w.title_en, '') ILIKE '%' || v_trimmed || '%'
      OR EXISTS (
        SELECT 1 FROM unnest(COALESCE(w.alternative_titles, '{}'::text[])) AS alt
        WHERE normalize_farsi_text(alt) ILIKE '%' || v_norm || '%'
           OR alt ILIKE '%' || v_trimmed || '%'
      )
    )
  ORDER BY fe.created_at DESC
  LIMIT 3;
END;
$function$;

GRANT EXECUTE ON FUNCTION public.search_duplicates(text) TO anon, authenticated, service_role;

-- ──────────────────────────────────────────────────────────────────
-- 4. [Medium #7] Require `status::text = 'open'` on `"Anyone flag"`
-- ──────────────────────────────────────────────────────────────────
DROP POLICY IF EXISTS "Anyone flag" ON public.flags;
CREATE POLICY "Anyone flag" ON public.flags
  FOR INSERT
  TO PUBLIC
  WITH CHECK (
    status::text = 'open'
    AND resolved_by IS NULL
    AND resolved_at IS NULL
    AND (user_id IS NULL OR user_id = auth.uid())
  );
