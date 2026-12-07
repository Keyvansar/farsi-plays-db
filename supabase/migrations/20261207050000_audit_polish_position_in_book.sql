-- ══════════════════════════════════════════════════════════════════
-- Audit Polish: Recalculate `position_in_book` when `trg_sync_edition_book`
-- re-links an edition to another existing book.
-- ══════════════════════════════════════════════════════════════════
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
  v_next_pos smallint;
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
    SELECT COUNT(*), MAX(fe.page_count), (COALESCE(MAX(fe.position_in_book), 0) + 1)::smallint
    INTO v_target_count, v_target_single_pages, v_next_pos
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

    -- Updating `book_id` and `position_in_book` does not re-fire `sync_edition_book_after_update`
    -- because neither column is in its UPDATE OF column list
    UPDATE public.farsi_editions
    SET
      book_id = v_target_book_id,
      position_in_book = v_next_pos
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
