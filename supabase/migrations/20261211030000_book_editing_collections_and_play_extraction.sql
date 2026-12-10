-- Migration: Book editing, collection book submission (auto-creating individual play cards),
-- converting play <-> collection book, extracting plays from books, and collection_split flag type.

-- 1. Add 'collection_split' to flag_type_enum for regular user reports
ALTER TYPE public.flag_type_enum ADD VALUE IF NOT EXISTS 'collection_split';

-- 2. Atomic RPC: Create a collection book with N independent play editions
CREATE OR REPLACE FUNCTION public.create_collection_book(
  p_book jsonb,
  p_plays jsonb
)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_user_id      uuid;
  v_role         user_role_enum;
  v_book_title   text;
  v_publisher    text;
  v_pub_status   text;
  v_isbn         text;
  v_year_solar   integer;
  v_year_greg    integer;
  v_total_pages  integer;
  v_book_id      uuid;
  v_play         jsonb;
  v_pos          integer := 0;
  v_work_id      uuid;
  v_edition_id   uuid;
  v_edition_ids  uuid[] := '{}';
  v_authors      text[];
  v_latin        text[];
  v_translators  text[];
  v_lang         text;
  v_orig_year    integer;
  v_orig_cal     text;
  v_ref          record;
  v_first_ed_id  uuid;
BEGIN
  v_user_id := auth.uid();
  IF v_user_id IS NULL THEN
    RETURN json_build_object('success', false, 'error', 'Authentication required');
  END IF;

  v_role := public.get_user_role();
  IF v_role NOT IN ('moderator', 'admin') THEN
    RETURN json_build_object('success', false, 'error', 'Insufficient permissions');
  END IF;

  v_book_title := public.normalize_farsi_text(p_book->>'title_fa');
  IF v_book_title IS NULL OR v_book_title = '' THEN
    RETURN json_build_object('success', false, 'error', 'عنوان کتاب مجموعه الزامی است');
  END IF;

  IF p_plays IS NULL OR jsonb_typeof(p_plays) <> 'array' OR jsonb_array_length(p_plays) < 1 THEN
    RETURN json_build_object('success', false, 'error', 'حداقل یک نمایشنامه باید وارد شود');
  END IF;

  v_publisher := public.canonicalize_publisher_name(p_book->>'publisher');
  v_pub_status := COALESCE(NULLIF(btrim(p_book->>'publication_status'), ''), 'published');
  v_isbn := NULLIF(btrim(p_book->>'isbn'), '');
  v_year_solar := NULLIF(p_book->>'publication_year_solar', '')::integer;
  v_year_greg := NULLIF(p_book->>'publication_year_gregorian', '')::integer;
  v_total_pages := NULLIF(p_book->>'total_page_count', '')::integer;

  INSERT INTO public.books (
    title_fa, publisher, isbn, publication_year_solar, publication_year_gregorian,
    total_page_count, is_collection, publication_status, format
  ) VALUES (
    v_book_title, v_publisher, v_isbn, v_year_solar, v_year_greg,
    v_total_pages, true, v_pub_status::publication_status_enum, 'print'
  ) RETURNING id INTO v_book_id;

  FOR v_play IN SELECT * FROM jsonb_array_elements(p_plays)
  LOOP
    v_pos := v_pos + 1;

    IF NULLIF(public.normalize_farsi_text(v_play->>'title_fa'), '') IS NULL THEN
      CONTINUE;
    END IF;

    SELECT COALESCE(array_agg(x), '{}'::text[]) INTO v_authors
    FROM jsonb_array_elements_text(COALESCE(v_play->'playwright_fa', '[]'::jsonb)) AS x
    WHERE btrim(x) <> '';

    SELECT COALESCE(array_agg(x), '{}'::text[]) INTO v_latin
    FROM jsonb_array_elements_text(COALESCE(v_play->'playwright_latin', '[]'::jsonb)) AS x
    WHERE btrim(x) <> '';

    SELECT COALESCE(array_agg(x), '{}'::text[]) INTO v_translators
    FROM jsonb_array_elements_text(COALESCE(v_play->'translator_fa', '[]'::jsonb)) AS x
    WHERE btrim(x) <> '';

    v_lang := COALESCE(NULLIF(btrim(v_play->>'source_language'), ''), 'fa');
    v_orig_year := NULLIF(v_play->>'original_year', '')::integer;
    v_orig_cal := NULLIF(btrim(v_play->>'original_year_calendar'), '');
    IF v_orig_year IS NOT NULL AND v_orig_cal IS NULL THEN
      v_orig_cal := CASE WHEN v_lang = 'fa' AND v_orig_year >= 1000 AND v_orig_year <= 1550 THEN 'solar' ELSE 'gregorian' END;
    END IF;

    v_work_id := NULLIF(v_play->>'existing_work_id', '')::uuid;
    IF v_work_id IS NULL OR NOT EXISTS (SELECT 1 FROM public.works WHERE id = v_work_id) THEN
      INSERT INTO public.works (
        original_title, title_en, source_language, playwright_fa, playwright_latin,
        written_year, written_year_calendar
      ) VALUES (
        NULLIF(btrim(v_play->>'original_title'), ''),
        NULLIF(btrim(v_play->>'title_en'), ''),
        v_lang,
        v_authors,
        CASE WHEN cardinality(v_latin) > 0 THEN v_latin ELSE NULL END,
        v_orig_year,
        v_orig_cal
      ) RETURNING id INTO v_work_id;
    END IF;

    INSERT INTO public.farsi_editions (
      work_id, book_id, title_fa, translator_fa, publication_status, publisher,
      is_in_collection, collection_title, position_in_book, page_range,
      publication_year_solar, publication_year_gregorian, isbn,
      original_year, original_year_calendar, page_count,
      cast_men, cast_women, cast_nonspecific, synopsis, is_verified
    ) VALUES (
      v_work_id, v_book_id,
      public.normalize_farsi_text(v_play->>'title_fa'),
      v_translators,
      v_pub_status::publication_status_enum,
      v_publisher,
      true,
      v_book_title,
      v_pos,
      NULLIF(btrim(v_play->>'page_range'), ''),
      v_year_solar, v_year_greg, v_isbn,
      v_orig_year, v_orig_cal,
      NULLIF(v_play->>'page_count', '')::integer,
      NULLIF(v_play->>'cast_men', '')::integer,
      NULLIF(v_play->>'cast_women', '')::integer,
      NULLIF(v_play->>'cast_nonspecific', '')::integer,
      NULLIF(public.normalize_farsi_text(v_play->>'synopsis'), ''),
      true
    ) RETURNING id INTO v_edition_id;

    v_edition_ids := array_append(v_edition_ids, v_edition_id);
    IF v_first_ed_id IS NULL THEN
      v_first_ed_id := v_edition_id;
    END IF;
  END LOOP;

  IF cardinality(v_edition_ids) = 0 THEN
    RAISE EXCEPTION 'هیچ نمایشنامهٔ معتبری وارد نشد';
  END IF;

  -- Attach book-level external references to the first edition (surfaced in book detail)
  IF v_first_ed_id IS NOT NULL AND p_book ? 'external_references' AND jsonb_typeof(p_book->'external_references') = 'array' THEN
    FOR v_ref IN
      SELECT * FROM jsonb_to_recordset(p_book->'external_references') AS x(url text, ref_type text, title text)
    LOOP
      IF v_ref.url IS NOT NULL AND btrim(v_ref.url) ~ '^https?://' THEN
        INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
        VALUES (v_first_ed_id, btrim(v_ref.url), COALESCE(NULLIF(v_ref.ref_type, ''), 'other'), NULLIF(btrim(v_ref.title), ''));
      END IF;
    END LOOP;
  END IF;

  RETURN json_build_object(
    'success', true,
    'book_id', v_book_id,
    'edition_ids', v_edition_ids,
    'play_count', cardinality(v_edition_ids)
  );
EXCEPTION WHEN OTHERS THEN
  RETURN json_build_object('success', false, 'error', SQLERRM);
END;
$function$;

REVOKE ALL ON FUNCTION public.create_collection_book(jsonb, jsonb) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.create_collection_book(jsonb, jsonb) FROM anon;
GRANT EXECUTE ON FUNCTION public.create_collection_book(jsonb, jsonb) TO authenticated, service_role;

-- 3. Atomic RPC: Update book details & optionally sync publisher/isbn/year/collection flag to its editions
CREATE OR REPLACE FUNCTION public.update_book_details(
  p_book_id uuid,
  p_updates jsonb,
  p_sync_editions boolean DEFAULT true
)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_user_id       uuid;
  v_role          user_role_enum;
  v_book          record;
  v_title         text;
  v_publisher     text;
  v_isbn          text;
  v_year_solar    integer;
  v_year_greg     integer;
  v_total_pages   integer;
  v_pub_status    text;
  v_is_collection boolean;
  v_ed_count      integer;
BEGIN
  v_user_id := auth.uid();
  IF v_user_id IS NULL THEN
    RETURN json_build_object('success', false, 'error', 'Authentication required');
  END IF;

  v_role := public.get_user_role();
  IF v_role NOT IN ('moderator', 'admin') THEN
    RETURN json_build_object('success', false, 'error', 'Insufficient permissions');
  END IF;

  SELECT * INTO v_book FROM public.books WHERE id = p_book_id;
  IF NOT FOUND THEN
    RETURN json_build_object('success', false, 'error', 'کتاب یافت نشد');
  END IF;

  SELECT COUNT(*)::integer INTO v_ed_count FROM public.farsi_editions WHERE book_id = p_book_id;

  v_title := COALESCE(NULLIF(public.normalize_farsi_text(p_updates->>'title_fa'), ''), v_book.title_fa);
  v_publisher := CASE
    WHEN p_updates ? 'publisher' THEN public.canonicalize_publisher_name(p_updates->>'publisher')
    ELSE v_book.publisher
  END;
  v_isbn := CASE
    WHEN p_updates ? 'isbn' THEN NULLIF(btrim(p_updates->>'isbn'), '')
    ELSE v_book.isbn
  END;
  v_year_solar := CASE
    WHEN p_updates ? 'publication_year_solar' THEN NULLIF(p_updates->>'publication_year_solar', '')::integer
    ELSE v_book.publication_year_solar
  END;
  v_year_greg := CASE
    WHEN p_updates ? 'publication_year_gregorian' THEN NULLIF(p_updates->>'publication_year_gregorian', '')::integer
    ELSE v_book.publication_year_gregorian
  END;
  v_total_pages := CASE
    WHEN p_updates ? 'total_page_count' THEN NULLIF(p_updates->>'total_page_count', '')::integer
    ELSE v_book.total_page_count
  END;
  v_pub_status := CASE
    WHEN p_updates ? 'publication_status' AND NULLIF(btrim(p_updates->>'publication_status'), '') IS NOT NULL
      THEN btrim(p_updates->>'publication_status')
    ELSE v_book.publication_status::text
  END;
  v_is_collection := CASE
    WHEN p_updates ? 'is_collection' THEN (p_updates->>'is_collection')::boolean
    ELSE v_book.is_collection
  END;

  -- Prevent setting is_collection=false when book actually contains 2+ plays
  IF v_is_collection = false AND v_ed_count >= 2 THEN
    RETURN json_build_object('success', false, 'error', 'این کتاب شامل چند نمایشنامه است و نمی‌تواند به تک‌نمایشنامه تبدیل شود');
  END IF;

  UPDATE public.books SET
    title_fa = v_title,
    publisher = v_publisher,
    isbn = v_isbn,
    publication_year_solar = v_year_solar,
    publication_year_gregorian = v_year_greg,
    total_page_count = v_total_pages,
    publication_status = v_pub_status::publication_status_enum,
    is_collection = v_is_collection,
    updated_at = now()
  WHERE id = p_book_id;

  IF p_sync_editions THEN
    UPDATE public.farsi_editions SET
      publisher = v_publisher,
      isbn = v_isbn,
      publication_year_solar = v_year_solar,
      publication_year_gregorian = v_year_greg,
      publication_status = v_pub_status::publication_status_enum,
      is_in_collection = v_is_collection,
      collection_title = CASE WHEN v_is_collection THEN v_title ELSE NULL END,
      page_count = CASE WHEN NOT v_is_collection AND v_ed_count = 1 AND v_total_pages IS NOT NULL THEN v_total_pages ELSE page_count END
    WHERE book_id = p_book_id;
  END IF;

  RETURN json_build_object('success', true, 'book_id', p_book_id);
EXCEPTION WHEN OTHERS THEN
  RETURN json_build_object('success', false, 'error', SQLERRM);
END;
$function$;

REVOKE ALL ON FUNCTION public.update_book_details(uuid, jsonb, boolean) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.update_book_details(uuid, jsonb, boolean) FROM anon;
GRANT EXECUTE ON FUNCTION public.update_book_details(uuid, jsonb, boolean) TO authenticated, service_role;

-- 4. Atomic RPC: Extract individual plays from an existing book or convert a single edition into a collection book
CREATE OR REPLACE FUNCTION public.extract_plays_from_book(
  p_book_id uuid,
  p_replace_edition_id uuid,
  p_book_title text,
  p_plays jsonb
)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_user_id        uuid;
  v_role           user_role_enum;
  v_book_id        uuid := p_book_id;
  v_book           record;
  v_src_ed         record;
  v_resolved_title text;
  v_play           jsonb;
  v_pos            integer;
  v_work_id        uuid;
  v_edition_id     uuid;
  v_edition_ids    uuid[] := '{}';
  v_first_ed_id    uuid;
  v_authors        text[];
  v_latin          text[];
  v_translators    text[];
  v_lang           text;
  v_orig_year      integer;
  v_orig_cal       text;
  v_old_work_id    uuid;
BEGIN
  v_user_id := auth.uid();
  IF v_user_id IS NULL THEN
    RETURN json_build_object('success', false, 'error', 'Authentication required');
  END IF;

  v_role := public.get_user_role();
  IF v_role NOT IN ('moderator', 'admin') THEN
    RETURN json_build_object('success', false, 'error', 'Insufficient permissions');
  END IF;

  IF p_plays IS NULL OR jsonb_typeof(p_plays) <> 'array' OR jsonb_array_length(p_plays) < 1 THEN
    RETURN json_build_object('success', false, 'error', 'حداقل یک نمایشنامه باید وارد شود');
  END IF;

  IF p_replace_edition_id IS NOT NULL THEN
    SELECT * INTO v_src_ed FROM public.farsi_editions WHERE id = p_replace_edition_id;
    IF NOT FOUND THEN
      RETURN json_build_object('success', false, 'error', 'ویرایش مبدا یافت نشد');
    END IF;
    v_old_work_id := v_src_ed.work_id;
    IF v_book_id IS NULL THEN
      v_book_id := v_src_ed.book_id;
    END IF;
  END IF;

  -- Create a book row if the source edition did not have one yet
  IF v_book_id IS NULL THEN
    IF v_src_ed IS NULL THEN
      RETURN json_build_object('success', false, 'error', 'شناسه کتاب یا ویرایش الزامی است');
    END IF;
    v_resolved_title := COALESCE(NULLIF(public.normalize_farsi_text(p_book_title), ''), v_src_ed.collection_title, v_src_ed.title_fa);
    INSERT INTO public.books (
      title_fa, publisher, isbn, publication_year_solar, publication_year_gregorian,
      total_page_count, is_collection, publication_status, format
    ) VALUES (
      v_resolved_title, v_src_ed.publisher, v_src_ed.isbn,
      v_src_ed.publication_year_solar, v_src_ed.publication_year_gregorian,
      v_src_ed.page_count, true, COALESCE(v_src_ed.publication_status, 'published'::publication_status_enum), 'print'
    ) RETURNING id INTO v_book_id;
  ELSE
    SELECT * INTO v_book FROM public.books WHERE id = v_book_id;
    IF NOT FOUND THEN
      RETURN json_build_object('success', false, 'error', 'کتاب یافت نشد');
    END IF;
    v_resolved_title := COALESCE(NULLIF(public.normalize_farsi_text(p_book_title), ''), v_book.title_fa);
    UPDATE public.books SET
      title_fa = v_resolved_title,
      is_collection = true,
      updated_at = now()
    WHERE id = v_book_id;
  END IF;

  SELECT * INTO v_book FROM public.books WHERE id = v_book_id;

  -- Start position after any existing editions (excluding the one being replaced)
  SELECT COALESCE(MAX(position_in_book), 0)::integer INTO v_pos
  FROM public.farsi_editions
  WHERE book_id = v_book_id
    AND (p_replace_edition_id IS NULL OR id <> p_replace_edition_id);

  FOR v_play IN SELECT * FROM jsonb_array_elements(p_plays)
  LOOP
    IF NULLIF(public.normalize_farsi_text(v_play->>'title_fa'), '') IS NULL THEN
      CONTINUE;
    END IF;
    v_pos := v_pos + 1;

    SELECT COALESCE(array_agg(x), '{}'::text[]) INTO v_authors
    FROM jsonb_array_elements_text(COALESCE(v_play->'playwright_fa', '[]'::jsonb)) AS x
    WHERE btrim(x) <> '';

    SELECT COALESCE(array_agg(x), '{}'::text[]) INTO v_latin
    FROM jsonb_array_elements_text(COALESCE(v_play->'playwright_latin', '[]'::jsonb)) AS x
    WHERE btrim(x) <> '';

    SELECT COALESCE(array_agg(x), '{}'::text[]) INTO v_translators
    FROM jsonb_array_elements_text(COALESCE(v_play->'translator_fa', '[]'::jsonb)) AS x
    WHERE btrim(x) <> '';

    v_lang := COALESCE(NULLIF(btrim(v_play->>'source_language'), ''), 'fa');
    v_orig_year := NULLIF(v_play->>'original_year', '')::integer;
    v_orig_cal := NULLIF(btrim(v_play->>'original_year_calendar'), '');
    IF v_orig_year IS NOT NULL AND v_orig_cal IS NULL THEN
      v_orig_cal := CASE WHEN v_lang = 'fa' AND v_orig_year >= 1000 AND v_orig_year <= 1550 THEN 'solar' ELSE 'gregorian' END;
    END IF;

    INSERT INTO public.works (
      original_title, title_en, source_language, playwright_fa, playwright_latin,
      written_year, written_year_calendar
    ) VALUES (
      NULLIF(btrim(v_play->>'original_title'), ''),
      NULLIF(btrim(v_play->>'title_en'), ''),
      v_lang,
      v_authors,
      CASE WHEN cardinality(v_latin) > 0 THEN v_latin ELSE NULL END,
      v_orig_year,
      v_orig_cal
    ) RETURNING id INTO v_work_id;

    INSERT INTO public.farsi_editions (
      work_id, book_id, title_fa, translator_fa, publication_status, publisher,
      is_in_collection, collection_title, position_in_book, page_range,
      publication_year_solar, publication_year_gregorian, isbn,
      original_year, original_year_calendar, page_count,
      cast_men, cast_women, cast_nonspecific, synopsis, is_verified
    ) VALUES (
      v_work_id, v_book_id,
      public.normalize_farsi_text(v_play->>'title_fa'),
      v_translators,
      COALESCE(v_book.publication_status, 'published'::publication_status_enum),
      v_book.publisher,
      true,
      v_resolved_title,
      v_pos,
      NULLIF(btrim(v_play->>'page_range'), ''),
      v_book.publication_year_solar,
      v_book.publication_year_gregorian,
      v_book.isbn,
      v_orig_year, v_orig_cal,
      NULLIF(v_play->>'page_count', '')::integer,
      NULLIF(v_play->>'cast_men', '')::integer,
      NULLIF(v_play->>'cast_women', '')::integer,
      NULLIF(v_play->>'cast_nonspecific', '')::integer,
      NULLIF(public.normalize_farsi_text(v_play->>'synopsis'), ''),
      true
    ) RETURNING id INTO v_edition_id;

    v_edition_ids := array_append(v_edition_ids, v_edition_id);
    IF v_first_ed_id IS NULL THEN
      v_first_ed_id := v_edition_id;
    END IF;
  END LOOP;

  IF cardinality(v_edition_ids) = 0 THEN
    RAISE EXCEPTION 'هیچ نمایشنامهٔ معتبری وارد نشد';
  END IF;

  -- Replace old aggregate edition: preserve its external_references on the first extracted play, then remove duplicate
  IF p_replace_edition_id IS NOT NULL AND v_first_ed_id IS NOT NULL THEN
    UPDATE public.external_references
    SET farsi_edition_id = v_first_ed_id
    WHERE farsi_edition_id = p_replace_edition_id;

    DELETE FROM public.farsi_editions WHERE id = p_replace_edition_id;

    IF v_old_work_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.farsi_editions WHERE work_id = v_old_work_id) THEN
      DELETE FROM public.works WHERE id = v_old_work_id;
    END IF;
  END IF;

  -- Ensure any other existing editions in this book also have is_in_collection = true
  UPDATE public.farsi_editions
  SET is_in_collection = true, collection_title = v_resolved_title
  WHERE book_id = v_book_id;

  RETURN json_build_object(
    'success', true,
    'book_id', v_book_id,
    'edition_ids', v_edition_ids,
    'play_count', cardinality(v_edition_ids)
  );
EXCEPTION WHEN OTHERS THEN
  RETURN json_build_object('success', false, 'error', SQLERRM);
END;
$function$;

REVOKE ALL ON FUNCTION public.extract_plays_from_book(uuid, uuid, text, jsonb) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.extract_plays_from_book(uuid, uuid, text, jsonb) FROM anon;
GRANT EXECUTE ON FUNCTION public.extract_plays_from_book(uuid, uuid, text, jsonb) TO authenticated, service_role;

-- 5. Update approve_pending_submission to support new_submission with submission_kind = 'collection'
CREATE OR REPLACE FUNCTION public.approve_pending_submission (
  submission_id uuid
)
  RETURNS json
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path TO 'public'
  AS $function$
DECLARE
  v_submission       RECORD;
  v_payload          JSONB;
  v_action_type      TEXT;
  v_edition_id       UUID;
  v_work_id          UUID;
  v_existing_work_id UUID;
  v_field_name       TEXT;
  v_new_value_text   TEXT;
  v_old_value        TEXT;
  v_user_id          UUID;
  v_sql              TEXT;
  v_ref_record       RECORD;
  v_tag_label        TEXT;
  v_taxonomy_id      UUID;
  v_caller_role      user_role_enum;
  v_allowed_fields   TEXT[];
  v_cal_val          TEXT;
  v_col_res          JSON;
BEGIN
  v_user_id := auth.uid();
  IF v_user_id IS NULL THEN
    RETURN json_build_object('success', false, 'error', 'Authentication required');
  END IF;

  v_caller_role := get_user_role();
  IF v_caller_role NOT IN ('moderator', 'admin') THEN
    RETURN json_build_object('success', false, 'error', 'Insufficient permissions');
  END IF;

  SELECT * INTO v_submission FROM pending_submissions WHERE id = submission_id AND status = 'pending';
  IF NOT FOUND THEN
    RETURN json_build_object('success', false, 'error', 'Submission not found or already processed');
  END IF;

  v_payload := v_submission.payload;
  v_action_type := v_submission.action_type::TEXT;
  v_edition_id := v_submission.edition_id;
  v_field_name := v_submission.field_name;
  v_new_value_text := v_payload->>'new_value';

  -- SECURITY: Whitelist of allowed fields for edits
  v_allowed_fields := ARRAY[
    'title_fa', 'translator_fa', 'publication_status', 'publisher',
    'is_in_collection', 'collection_title', 'publication_year_solar',
    'publication_year_gregorian', 'original_year', 'original_year_calendar',
    'isbn', 'page_count',
    'cast_men', 'cast_women', 'cast_nonspecific', 'cast_total',
    'duration_minutes', 'cast_age_groups', 'synopsis',
    'original_title', 'title_en', 'playwright_fa', 'playwright_latin',
    'source_language', 'alternative_titles'
  ];

  IF v_action_type = 'new_submission' THEN
    -- Handle collection book submission (auto-creates book + N independent play editions)
    IF COALESCE(v_payload->>'submission_kind', '') = 'collection' THEN
      v_col_res := public.create_collection_book(v_payload->'book', v_payload->'plays');
      IF NOT COALESCE((v_col_res->>'success')::boolean, false) THEN
        RETURN v_col_res;
      END IF;
      UPDATE pending_submissions
      SET status = 'approved', reviewed_by = v_user_id, reviewed_at = NOW()
      WHERE id = submission_id;
      RETURN v_col_res;
    END IF;

    v_existing_work_id := NULLIF(v_payload->>'existing_work_id', '')::UUID;

    IF v_existing_work_id IS NOT NULL AND EXISTS (SELECT 1 FROM works WHERE id = v_existing_work_id) THEN
      v_work_id := v_existing_work_id;
    ELSE
      INSERT INTO works (original_title, title_en, source_language, playwright_fa, playwright_latin, alternative_titles)
      VALUES (
        v_payload->>'original_title',
        v_payload->>'title_en',
        COALESCE(v_payload->>'source_language', 'fa'),
        COALESCE((SELECT array_agg(x) FROM jsonb_array_elements_text(v_payload->'playwright_fa') AS x), '{}'),
        CASE
          WHEN v_payload ? 'playwright_latin' AND jsonb_typeof(v_payload->'playwright_latin') = 'array'
          THEN COALESCE((SELECT array_agg(x) FROM jsonb_array_elements_text(v_payload->'playwright_latin') AS x), '{}')
          ELSE NULL
        END,
        CASE
          WHEN v_payload ? 'alternative_titles' AND jsonb_typeof(v_payload->'alternative_titles') = 'array'
          THEN COALESCE((SELECT array_agg(x) FROM jsonb_array_elements_text(v_payload->'alternative_titles') AS x), '{}')
          ELSE '{}'::text[]
        END
      )
      RETURNING id INTO v_work_id;
    END IF;

    INSERT INTO farsi_editions (
      work_id, title_fa, translator_fa, publication_status, publisher,
      is_in_collection, collection_title, publication_year_solar,
      publication_year_gregorian, original_year, original_year_calendar, isbn, page_count,
      cast_men, cast_women, cast_nonspecific, duration_minutes, cast_age_groups,
      synopsis, submitter_name, submitter_email, is_verified
    ) VALUES (
      v_work_id,
      v_payload->>'title_fa',
      COALESCE((SELECT array_agg(x) FROM jsonb_array_elements_text(v_payload->'translator_fa') AS x), '{}'),
      COALESCE((v_payload->>'publication_status')::publication_status_enum, 'published'),
      v_payload->>'publisher',
      COALESCE((v_payload->>'is_in_collection')::BOOLEAN, false),
      v_payload->>'collection_title',
      NULLIF(v_payload->>'publication_year_solar', '')::INTEGER,
      NULLIF(v_payload->>'publication_year_gregorian', '')::INTEGER,
      NULLIF(v_payload->>'original_year', '')::INTEGER,
      NULLIF(v_payload->>'original_year_calendar', ''),
      v_payload->>'isbn',
      NULLIF(v_payload->>'page_count', '')::INTEGER,
      NULLIF(v_payload->>'cast_men', '')::INTEGER,
      NULLIF(v_payload->>'cast_women', '')::INTEGER,
      NULLIF(v_payload->>'cast_nonspecific', '')::INTEGER,
      NULLIF(v_payload->>'duration_minutes', '')::INTEGER,
      CASE
        WHEN v_payload ? 'cast_age_groups' AND jsonb_typeof(v_payload->'cast_age_groups') = 'array'
        THEN COALESCE((SELECT array_agg(x) FROM jsonb_array_elements_text(v_payload->'cast_age_groups') AS x), '{}')
        ELSE '{}'::text[]
      END,
      v_payload->>'synopsis',
      v_payload->>'submitter_name',
      v_payload->>'submitter_email',
      true
    ) RETURNING id INTO v_edition_id;

    IF v_payload ? 'external_references' AND jsonb_typeof(v_payload->'external_references') = 'array' THEN
      FOR v_ref_record IN SELECT * FROM jsonb_to_recordset(v_payload->'external_references') AS x(url text, ref_type text, title text) LOOP
        IF v_ref_record.url IS NOT NULL AND trim(v_ref_record.url) != '' THEN
          INSERT INTO external_references (farsi_edition_id, url, ref_type, title)
          VALUES (v_edition_id, trim(v_ref_record.url), COALESCE(v_ref_record.ref_type, 'other'), NULLIF(btrim(v_ref_record.title), ''));
        END IF;
      END LOOP;
    END IF;

    IF v_payload ? 'tags' AND jsonb_typeof(v_payload->'tags') = 'array' THEN
      FOR v_tag_label IN SELECT jsonb_array_elements_text(v_payload->'tags') LOOP
        IF v_tag_label IS NOT NULL AND trim(v_tag_label) != '' THEN
          SELECT id INTO v_taxonomy_id FROM taxonomy WHERE label_fa = trim(v_tag_label);
          IF v_taxonomy_id IS NULL THEN
            INSERT INTO taxonomy (label_fa, category) VALUES (trim(v_tag_label), 'theme') RETURNING id INTO v_taxonomy_id;
          END IF;
          INSERT INTO edition_tags (farsi_edition_id, taxonomy_id) VALUES (v_edition_id, v_taxonomy_id) ON CONFLICT DO NOTHING;
        END IF;
      END LOOP;
    END IF;

  ELSIF v_action_type = 'edit_suggestion' THEN
    IF v_field_name = 'tags' THEN
      IF v_payload ? 'new_value' AND jsonb_typeof(v_payload->'new_value') = 'array' THEN
        DELETE FROM edition_tags WHERE farsi_edition_id = v_edition_id;
        FOR v_tag_label IN SELECT jsonb_array_elements_text(v_payload->'new_value') LOOP
          IF v_tag_label IS NOT NULL AND trim(v_tag_label) != '' THEN
            SELECT id INTO v_taxonomy_id FROM taxonomy WHERE label_fa = trim(v_tag_label);
            IF v_taxonomy_id IS NULL THEN
              INSERT INTO taxonomy (label_fa, category) VALUES (trim(v_tag_label), 'theme') RETURNING id INTO v_taxonomy_id;
            END IF;
            INSERT INTO edition_tags (farsi_edition_id, taxonomy_id) VALUES (v_edition_id, v_taxonomy_id) ON CONFLICT DO NOTHING;
          END IF;
        END LOOP;
      END IF;

    ELSIF v_field_name = 'external_references' THEN
      IF v_payload ? 'new_value' AND jsonb_typeof(v_payload->'new_value') = 'array' THEN
        DELETE FROM external_references WHERE farsi_edition_id = v_edition_id;
        FOR v_ref_record IN SELECT * FROM jsonb_to_recordset(v_payload->'new_value') AS x(url text, ref_type text, title text) LOOP
          IF v_ref_record.url IS NOT NULL AND trim(v_ref_record.url) != '' THEN
            INSERT INTO external_references (farsi_edition_id, url, ref_type, title)
            VALUES (v_edition_id, trim(v_ref_record.url), COALESCE(v_ref_record.ref_type, 'other'), NULLIF(btrim(v_ref_record.title), ''));
          END IF;
        END LOOP;
      END IF;

    ELSIF v_field_name = ANY(v_allowed_fields) THEN
      IF v_field_name IN ('original_title', 'title_en', 'playwright_fa', 'playwright_latin', 'source_language', 'alternative_titles') THEN
        SELECT work_id INTO v_work_id FROM farsi_editions WHERE id = v_edition_id;
        IF v_work_id IS NOT NULL THEN
          IF v_field_name IN ('playwright_fa', 'playwright_latin', 'alternative_titles') THEN
            IF jsonb_typeof(v_payload->'new_value') = 'array' THEN
              v_sql := format('UPDATE works SET %I = $1 WHERE id = $2', v_field_name);
              EXECUTE v_sql USING (SELECT COALESCE(array_agg(x), '{}'::text[]) FROM jsonb_array_elements_text(v_payload->'new_value') AS x), v_work_id;
            ELSE
              v_sql := format('UPDATE works SET %I = string_to_array($1, $2) WHERE id = $3', v_field_name);
              EXECUTE v_sql USING v_new_value_text, ',', v_work_id;
            END IF;
          ELSE
            v_sql := format('UPDATE works SET %I = $1 WHERE id = $2', v_field_name);
            EXECUTE v_sql USING v_new_value_text, v_work_id;
          END IF;
        END IF;

      ELSIF v_field_name IN ('publication_year_solar', 'publication_year_gregorian', 'original_year', 'page_count', 'cast_men', 'cast_women', 'cast_nonspecific', 'cast_total', 'duration_minutes') THEN
        v_sql := format('UPDATE farsi_editions SET %I = NULLIF($1, '''')::INTEGER WHERE id = $2', v_field_name);
        EXECUTE v_sql USING v_new_value_text, v_edition_id;

      ELSIF v_field_name = 'original_year_calendar' THEN
        v_cal_val := NULLIF(btrim(v_new_value_text), '');
        IF v_cal_val IN ('solar', 'gregorian') THEN
          UPDATE farsi_editions SET original_year_calendar = v_cal_val WHERE id = v_edition_id;
          SELECT work_id INTO v_work_id FROM farsi_editions WHERE id = v_edition_id;
          IF v_work_id IS NOT NULL THEN
            UPDATE works SET written_year_calendar = v_cal_val WHERE id = v_work_id;
          END IF;
        END IF;

      ELSIF v_field_name = 'is_in_collection' THEN
        UPDATE farsi_editions SET is_in_collection = (v_new_value_text::BOOLEAN) WHERE id = v_edition_id;

      ELSIF v_field_name = 'publication_status' THEN
        UPDATE farsi_editions SET publication_status = v_new_value_text::publication_status_enum WHERE id = v_edition_id;

      ELSIF v_field_name IN ('translator_fa', 'cast_age_groups') THEN
        IF jsonb_typeof(v_payload->'new_value') = 'array' THEN
          v_sql := format('UPDATE farsi_editions SET %I = $1 WHERE id = $2', v_field_name);
          EXECUTE v_sql USING (SELECT COALESCE(array_agg(x), '{}'::text[]) FROM jsonb_array_elements_text(v_payload->'new_value') AS x), v_edition_id;
        ELSE
          v_sql := format('UPDATE farsi_editions SET %I = string_to_array($1, $2) WHERE id = $3', v_field_name);
          EXECUTE v_sql USING v_new_value_text, ',', v_edition_id;
        END IF;

      ELSE
        v_sql := format('UPDATE farsi_editions SET %I = $1 WHERE id = $2', v_field_name);
        EXECUTE v_sql USING v_new_value_text, v_edition_id;
      END IF;
    ELSE
      RETURN json_build_object('success', false, 'error', format('Unauthorized field: %s', v_field_name));
    END IF;

  ELSIF v_action_type = 'delete_suggestion' THEN
    DELETE FROM farsi_editions WHERE id = v_edition_id;

  ELSIF v_action_type = 'flag' THEN
    INSERT INTO flags (edition_id, user_id, flag_type, description, field_name, current_value)
    VALUES (v_edition_id, v_submission.submitted_by, COALESCE((v_payload->>'flag_type')::flag_type_enum, 'other'), v_payload->>'description', v_payload->>'field_name', v_payload->'current_value');
  END IF;

  UPDATE pending_submissions
  SET status = 'approved', reviewed_by = v_user_id, reviewed_at = NOW()
  WHERE id = submission_id;

  RETURN json_build_object('success', true, 'edition_id', v_edition_id);
END;
$function$;

REVOKE ALL ON FUNCTION public.approve_pending_submission(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.approve_pending_submission(uuid) FROM anon;
GRANT EXECUTE ON FUNCTION public.approve_pending_submission(uuid) TO authenticated, service_role;
