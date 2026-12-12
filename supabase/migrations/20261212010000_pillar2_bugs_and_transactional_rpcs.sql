-- ============================================================================
-- Migration: 20261212010000_pillar2_bugs_and_transactional_rpcs.sql
-- Pillar 2 Bug Fixes & Transactional Integrity:
--   2.3 Persist cast_total in create_collection_book, extract_plays_from_book,
--       and approve_pending_submission + backfill existing rows
--   2.4 Add transactional create_edition_direct & update_edition_direct RPCs
--       so moderator creates/edits cannot orphan works or wipe external links
--   2.5 Mark moderator-created and approved tags with is_approved = true +
--       backfill tags already attached to verified editions
--   2.8 Include external_references.title in get_book_detail
-- ============================================================================

-- ────────────────────────────────────────────────────────────────────────────
-- 2.3 Backfill missing cast_total where gender cast counts exist
-- ────────────────────────────────────────────────────────────────────────────

UPDATE public.farsi_editions
SET cast_total = COALESCE(cast_men, 0) + COALESCE(cast_women, 0) + COALESCE(cast_nonspecific, 0)
WHERE cast_total IS NULL
  AND (cast_men IS NOT NULL OR cast_women IS NOT NULL OR cast_nonspecific IS NOT NULL);

-- ────────────────────────────────────────────────────────────────────────────
-- 2.5 Backfill moderator/verified tags so sidebar search_tags finds them
-- ────────────────────────────────────────────────────────────────────────────

UPDATE public.taxonomy t
SET is_approved = true
WHERE t.is_approved = false
  AND EXISTS (
    SELECT 1
    FROM public.edition_tags et
    INNER JOIN public.farsi_editions fe ON fe.id = et.farsi_edition_id
    WHERE et.taxonomy_id = t.id
      AND fe.is_verified = true
  );

-- ────────────────────────────────────────────────────────────────────────────
-- 2.3a Fix cast_total in create_collection_book
-- ────────────────────────────────────────────────────────────────────────────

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
  v_cast_men     integer;
  v_cast_women   integer;
  v_cast_nonsp   integer;
  v_cast_total   integer;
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
    v_total_pages, true, v_pub_status, 'print'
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

    v_cast_men := NULLIF(v_play->>'cast_men', '')::integer;
    v_cast_women := NULLIF(v_play->>'cast_women', '')::integer;
    v_cast_nonsp := NULLIF(v_play->>'cast_nonspecific', '')::integer;
    v_cast_total := COALESCE(
      NULLIF(v_play->>'cast_total', '')::integer,
      CASE
        WHEN v_cast_men IS NOT NULL OR v_cast_women IS NOT NULL OR v_cast_nonsp IS NOT NULL
        THEN COALESCE(v_cast_men, 0) + COALESCE(v_cast_women, 0) + COALESCE(v_cast_nonsp, 0)
        ELSE NULL
      END
    );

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
      cast_men, cast_women, cast_nonspecific, cast_total, synopsis, is_verified
    ) VALUES (
      v_work_id, v_book_id,
      public.normalize_farsi_text(v_play->>'title_fa'),
      v_translators,
      v_pub_status,
      v_publisher,
      true,
      v_book_title,
      v_pos,
      NULLIF(btrim(v_play->>'page_range'), ''),
      v_year_solar, v_year_greg, v_isbn,
      v_orig_year, v_orig_cal,
      NULLIF(v_play->>'page_count', '')::integer,
      v_cast_men, v_cast_women, v_cast_nonsp, v_cast_total,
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

-- ────────────────────────────────────────────────────────────────────────────
-- 2.3b Fix cast_total in extract_plays_from_book
-- ────────────────────────────────────────────────────────────────────────────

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
  v_cast_men       integer;
  v_cast_women     integer;
  v_cast_nonsp     integer;
  v_cast_total     integer;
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
      v_src_ed.page_count, true, COALESCE(v_src_ed.publication_status, 'published'), 'print'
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

    v_cast_men := NULLIF(v_play->>'cast_men', '')::integer;
    v_cast_women := NULLIF(v_play->>'cast_women', '')::integer;
    v_cast_nonsp := NULLIF(v_play->>'cast_nonspecific', '')::integer;
    v_cast_total := COALESCE(
      NULLIF(v_play->>'cast_total', '')::integer,
      CASE
        WHEN v_cast_men IS NOT NULL OR v_cast_women IS NOT NULL OR v_cast_nonsp IS NOT NULL
        THEN COALESCE(v_cast_men, 0) + COALESCE(v_cast_women, 0) + COALESCE(v_cast_nonsp, 0)
        ELSE NULL
      END
    );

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
      cast_men, cast_women, cast_nonspecific, cast_total, synopsis, is_verified
    ) VALUES (
      v_work_id, v_book_id,
      public.normalize_farsi_text(v_play->>'title_fa'),
      v_translators,
      COALESCE(v_book.publication_status, 'published'),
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
      v_cast_men, v_cast_women, v_cast_nonsp, v_cast_total,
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

  IF p_replace_edition_id IS NOT NULL AND v_first_ed_id IS NOT NULL THEN
    UPDATE public.external_references
    SET farsi_edition_id = v_first_ed_id
    WHERE farsi_edition_id = p_replace_edition_id;

    DELETE FROM public.farsi_editions WHERE id = p_replace_edition_id;

    IF v_old_work_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.farsi_editions WHERE work_id = v_old_work_id) THEN
      DELETE FROM public.works WHERE id = v_old_work_id;
    END IF;
  END IF;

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

-- ────────────────────────────────────────────────────────────────────────────
-- 2.3c + 2.5 Update approve_pending_submission: cast_total fallback + is_approved = true on tags
-- ────────────────────────────────────────────────────────────────────────────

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
  v_old_json         JSONB;
  v_new_json         JSONB;
  v_cast_men         INTEGER;
  v_cast_women       INTEGER;
  v_cast_nonsp       INTEGER;
  v_cast_total       INTEGER;
BEGIN
  v_user_id := auth.uid();
  IF v_user_id IS NULL THEN
    RETURN json_build_object('success', false, 'error', 'Authentication required');
  END IF;

  v_caller_role := public.get_user_role();
  IF v_caller_role NOT IN ('moderator'::public.user_role_enum, 'admin'::public.user_role_enum) THEN
    RETURN json_build_object('success', false, 'error', 'Insufficient permissions');
  END IF;

  SELECT * INTO v_submission
  FROM public.pending_submissions
  WHERE id = submission_id AND status = 'pending'::public.submission_status_enum
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN json_build_object('success', false, 'error', 'Submission not found or already processed');
  END IF;

  v_payload := v_submission.payload;
  v_action_type := v_submission.action_type::TEXT;
  v_edition_id := v_submission.edition_id;
  v_field_name := v_submission.field_name;
  v_new_value_text := v_payload->>'new_value';

  v_allowed_fields := ARRAY[
    'title_fa', 'translator_fa', 'publication_status', 'publisher',
    'is_in_collection', 'collection_title', 'publication_year_solar',
    'publication_year_gregorian', 'original_year', 'original_year_calendar',
    'isbn', 'page_count',
    'cast_men', 'cast_women', 'cast_nonspecific', 'cast_total',
    'duration_minutes', 'cast_age_groups', 'synopsis', 'is_verified',
    'original_title', 'title_en', 'playwright_fa', 'playwright_latin',
    'source_language', 'alternative_titles'
  ];

  IF v_action_type = 'new_submission' THEN
    IF COALESCE(v_payload->>'submission_kind', '') = 'collection' THEN
      v_col_res := public.create_collection_book(v_payload->'book', v_payload->'plays');
      IF NOT COALESCE((v_col_res->>'success')::boolean, false) THEN
        RETURN v_col_res;
      END IF;
      UPDATE public.pending_submissions
      SET status = 'approved'::public.submission_status_enum, reviewed_by = v_user_id, reviewed_at = NOW()
      WHERE id = submission_id;
      RETURN v_col_res;
    END IF;

    v_existing_work_id := NULLIF(v_payload->>'existing_work_id', '')::UUID;

    IF v_existing_work_id IS NOT NULL AND EXISTS (SELECT 1 FROM public.works WHERE id = v_existing_work_id) THEN
      v_work_id := v_existing_work_id;
    ELSE
      INSERT INTO public.works (original_title, title_en, source_language, playwright_fa, playwright_latin, alternative_titles)
      VALUES (
        v_payload->>'original_title',
        v_payload->>'title_en',
        COALESCE(v_payload->>'source_language', 'fa'),
        COALESCE((SELECT array_agg(x) FROM jsonb_array_elements_text(v_payload->'playwright_fa') AS x), '{}'::text[]),
        CASE
          WHEN v_payload ? 'playwright_latin' AND jsonb_typeof(v_payload->'playwright_latin') = 'array'
          THEN COALESCE((SELECT array_agg(x) FROM jsonb_array_elements_text(v_payload->'playwright_latin') AS x), '{}'::text[])
          ELSE NULL
        END,
        CASE
          WHEN v_payload ? 'alternative_titles' AND jsonb_typeof(v_payload->'alternative_titles') = 'array'
          THEN COALESCE((SELECT array_agg(x) FROM jsonb_array_elements_text(v_payload->'alternative_titles') AS x), '{}'::text[])
          ELSE '{}'::text[]
        END
      )
      RETURNING id INTO v_work_id;
    END IF;

    v_cal_val := NULLIF(btrim(COALESCE(v_payload->>'original_year_calendar', '')), '');
    IF v_cal_val IS NOT NULL AND v_cal_val NOT IN ('solar', 'gregorian') THEN
      v_cal_val := NULL;
    END IF;

    v_cast_men := NULLIF(v_payload->>'cast_men', '')::INTEGER;
    v_cast_women := NULLIF(v_payload->>'cast_women', '')::INTEGER;
    v_cast_nonsp := NULLIF(v_payload->>'cast_nonspecific', '')::INTEGER;
    v_cast_total := COALESCE(
      NULLIF(v_payload->>'cast_total', '')::INTEGER,
      CASE
        WHEN v_cast_men IS NOT NULL OR v_cast_women IS NOT NULL OR v_cast_nonsp IS NOT NULL
        THEN COALESCE(v_cast_men, 0) + COALESCE(v_cast_women, 0) + COALESCE(v_cast_nonsp, 0)
        ELSE NULL
      END
    );

    INSERT INTO public.farsi_editions (
      work_id, title_fa, translator_fa, publication_status, publisher,
      is_in_collection, collection_title, publication_year_solar,
      publication_year_gregorian, original_year, original_year_calendar, isbn, page_count,
      cast_men, cast_women, cast_nonspecific, cast_total, duration_minutes, cast_age_groups,
      synopsis, submitter_name, submitter_email, is_verified
    ) VALUES (
      v_work_id,
      v_payload->>'title_fa',
      COALESCE((SELECT array_agg(x) FROM jsonb_array_elements_text(v_payload->'translator_fa') AS x), '{}'::text[]),
      COALESCE(NULLIF(btrim(v_payload->>'publication_status'), ''), 'published'),
      v_payload->>'publisher',
      COALESCE((v_payload->>'is_in_collection')::BOOLEAN, false),
      v_payload->>'collection_title',
      NULLIF(v_payload->>'publication_year_solar', '')::INTEGER,
      NULLIF(v_payload->>'publication_year_gregorian', '')::INTEGER,
      NULLIF(v_payload->>'original_year', '')::INTEGER,
      v_cal_val,
      v_payload->>'isbn',
      NULLIF(v_payload->>'page_count', '')::INTEGER,
      v_cast_men,
      v_cast_women,
      v_cast_nonsp,
      v_cast_total,
      NULLIF(v_payload->>'duration_minutes', '')::INTEGER,
      CASE
        WHEN v_payload ? 'cast_age_groups' AND jsonb_typeof(v_payload->'cast_age_groups') = 'array'
        THEN COALESCE((SELECT array_agg(x) FROM jsonb_array_elements_text(v_payload->'cast_age_groups') AS x), '{}'::text[])
        ELSE '{}'::text[]
      END,
      v_payload->>'synopsis',
      v_payload->>'submitter_name',
      NULL,
      true
    ) RETURNING id INTO v_edition_id;

    IF v_payload ? 'external_references' AND jsonb_typeof(v_payload->'external_references') = 'array' THEN
      FOR v_ref_record IN SELECT * FROM jsonb_to_recordset(v_payload->'external_references') AS x(url text, ref_type text, title text) LOOP
        IF v_ref_record.url IS NOT NULL AND btrim(v_ref_record.url) ~ '^https?://' THEN
          INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
          VALUES (
            v_edition_id,
            btrim(v_ref_record.url),
            COALESCE(NULLIF(btrim(v_ref_record.ref_type), ''), 'other'),
            NULLIF(btrim(COALESCE(v_ref_record.title, '')), '')
          );
        END IF;
      END LOOP;
    END IF;

    IF v_payload ? 'tags' AND jsonb_typeof(v_payload->'tags') = 'array' THEN
      FOR v_tag_label IN SELECT jsonb_array_elements_text(v_payload->'tags') LOOP
        IF v_tag_label IS NOT NULL AND btrim(v_tag_label) != '' THEN
          SELECT id INTO v_taxonomy_id FROM public.taxonomy WHERE label_fa = btrim(v_tag_label) LIMIT 1;
          IF v_taxonomy_id IS NULL THEN
            INSERT INTO public.taxonomy (label_fa, category, is_approved)
            VALUES (btrim(v_tag_label), 'user_tag', true)
            RETURNING id INTO v_taxonomy_id;
          ELSE
            UPDATE public.taxonomy SET is_approved = true WHERE id = v_taxonomy_id AND is_approved = false;
          END IF;
          INSERT INTO public.edition_tags (farsi_edition_id, taxonomy_id)
          VALUES (v_edition_id, v_taxonomy_id)
          ON CONFLICT DO NOTHING;
        END IF;
      END LOOP;
    END IF;

  ELSIF v_action_type IN ('edit_suggestion', 'direct_edit') THEN
    IF v_edition_id IS NULL THEN
      RETURN json_build_object('success', false, 'error', 'Missing edition_id');
    END IF;

    IF NOT EXISTS (SELECT 1 FROM public.farsi_editions WHERE id = v_edition_id) THEN
      RETURN json_build_object('success', false, 'error', 'Target edition not found');
    END IF;

    IF v_field_name = 'tags' THEN
      IF v_payload ? 'new_value' AND jsonb_typeof(v_payload->'new_value') = 'array' THEN
        SELECT COALESCE(jsonb_agg(t.label_fa ORDER BY t.label_fa), '[]'::jsonb)
        INTO v_old_json
        FROM public.edition_tags et
        INNER JOIN public.taxonomy t ON t.id = et.taxonomy_id
        WHERE et.farsi_edition_id = v_edition_id;

        DELETE FROM public.edition_tags WHERE farsi_edition_id = v_edition_id;
        FOR v_tag_label IN SELECT jsonb_array_elements_text(v_payload->'new_value') LOOP
          IF v_tag_label IS NOT NULL AND btrim(v_tag_label) != '' THEN
            SELECT id INTO v_taxonomy_id FROM public.taxonomy WHERE label_fa = btrim(v_tag_label) LIMIT 1;
            IF v_taxonomy_id IS NULL THEN
              INSERT INTO public.taxonomy (label_fa, category, is_approved)
              VALUES (btrim(v_tag_label), 'user_tag', true)
              RETURNING id INTO v_taxonomy_id;
            ELSE
              UPDATE public.taxonomy SET is_approved = true WHERE id = v_taxonomy_id AND is_approved = false;
            END IF;
            INSERT INTO public.edition_tags (farsi_edition_id, taxonomy_id)
            VALUES (v_edition_id, v_taxonomy_id)
            ON CONFLICT DO NOTHING;
          END IF;
        END LOOP;

        INSERT INTO public.edit_history (edition_id, field_name, old_value, new_value, changed_by, submission_id)
        VALUES (v_edition_id, 'tags', v_old_json, v_payload->'new_value', v_user_id, submission_id);
      END IF;

    ELSIF v_field_name = 'external_references' THEN
      IF v_payload ? 'new_value' AND jsonb_typeof(v_payload->'new_value') = 'array' THEN
        SELECT COALESCE(jsonb_agg(jsonb_build_object('url', er.url, 'ref_type', er.ref_type, 'title', er.title)), '[]'::jsonb)
        INTO v_old_json
        FROM public.external_references er
        WHERE er.farsi_edition_id = v_edition_id;

        DELETE FROM public.external_references WHERE farsi_edition_id = v_edition_id;
        FOR v_ref_record IN SELECT * FROM jsonb_to_recordset(v_payload->'new_value') AS x(url text, ref_type text, title text) LOOP
          IF v_ref_record.url IS NOT NULL AND btrim(v_ref_record.url) ~ '^https?://' THEN
            INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
            VALUES (
              v_edition_id,
              btrim(v_ref_record.url),
              COALESCE(NULLIF(btrim(v_ref_record.ref_type), ''), 'other'),
              NULLIF(btrim(COALESCE(v_ref_record.title, '')), '')
            );
          END IF;
        END LOOP;

        SELECT COALESCE(jsonb_agg(jsonb_build_object('url', er.url, 'ref_type', er.ref_type, 'title', er.title)), '[]'::jsonb)
        INTO v_new_json
        FROM public.external_references er
        WHERE er.farsi_edition_id = v_edition_id;

        INSERT INTO public.edit_history (edition_id, field_name, old_value, new_value, changed_by, submission_id)
        VALUES (v_edition_id, 'external_references', v_old_json, v_new_json, v_user_id, submission_id);
      END IF;

    ELSIF v_field_name IS NOT NULL AND v_field_name = ANY(v_allowed_fields) THEN
      IF v_field_name IN ('original_title', 'title_en', 'playwright_fa', 'playwright_latin', 'source_language', 'alternative_titles') THEN
        SELECT work_id INTO v_work_id FROM public.farsi_editions WHERE id = v_edition_id;
        IF v_work_id IS NULL THEN
          RETURN json_build_object('success', false, 'error', 'Parent work not found');
        END IF;

        v_sql := format('SELECT %I::TEXT FROM public.works WHERE id = $1', v_field_name);
        EXECUTE v_sql INTO v_old_value USING v_work_id;

        IF v_field_name IN ('playwright_fa', 'playwright_latin', 'alternative_titles') THEN
          IF jsonb_typeof(v_payload->'new_value') = 'array' THEN
            v_sql := format('UPDATE public.works SET %I = $1 WHERE id = $2', v_field_name);
            EXECUTE v_sql
              USING (
                SELECT COALESCE(array_agg(btrim(x)), '{}'::text[])
                FROM jsonb_array_elements_text(v_payload->'new_value') AS x
                WHERE btrim(x) <> ''
              ), v_work_id;
          ELSE
            v_sql := format(
              'UPDATE public.works SET %I = COALESCE((SELECT array_agg(btrim(val)) FROM unnest(regexp_split_to_array(COALESCE($1, ''''), ''[,،]'')) AS val WHERE btrim(val) <> ''''), ''{}''::TEXT[]) WHERE id = $2',
              v_field_name
            );
            EXECUTE v_sql USING v_new_value_text, v_work_id;
          END IF;
        ELSE
          v_sql := format('UPDATE public.works SET %I = NULLIF(btrim($1), '''') WHERE id = $2', v_field_name);
          EXECUTE v_sql USING v_new_value_text, v_work_id;
        END IF;

      ELSE
        v_sql := format('SELECT %I::TEXT FROM public.farsi_editions WHERE id = $1', v_field_name);
        EXECUTE v_sql INTO v_old_value USING v_edition_id;

        IF v_field_name IN ('publication_year_solar', 'publication_year_gregorian', 'original_year', 'page_count', 'cast_men', 'cast_women', 'cast_nonspecific', 'cast_total', 'duration_minutes') THEN
          v_sql := format('UPDATE public.farsi_editions SET %I = NULLIF($1, '''')::INTEGER WHERE id = $2', v_field_name);
          EXECUTE v_sql USING v_new_value_text, v_edition_id;

        ELSIF v_field_name = 'original_year_calendar' THEN
          v_cal_val := NULLIF(btrim(COALESCE(v_new_value_text, '')), '');
          IF v_cal_val IS NOT NULL AND v_cal_val NOT IN ('solar', 'gregorian') THEN
            RETURN json_build_object('success', false, 'error', 'Invalid calendar value');
          END IF;
          UPDATE public.farsi_editions SET original_year_calendar = v_cal_val WHERE id = v_edition_id;
          SELECT work_id INTO v_work_id FROM public.farsi_editions WHERE id = v_edition_id;
          IF v_work_id IS NOT NULL THEN
            UPDATE public.works SET written_year_calendar = v_cal_val WHERE id = v_work_id;
          END IF;

        ELSIF v_field_name IN ('is_in_collection', 'is_verified') THEN
          v_sql := format('UPDATE public.farsi_editions SET %I = ($1)::BOOLEAN WHERE id = $2', v_field_name);
          EXECUTE v_sql USING v_new_value_text, v_edition_id;

        ELSIF v_field_name = 'publication_status' THEN
          UPDATE public.farsi_editions SET publication_status = v_new_value_text WHERE id = v_edition_id;

        ELSIF v_field_name IN ('translator_fa', 'cast_age_groups') THEN
          IF jsonb_typeof(v_payload->'new_value') = 'array' THEN
            v_sql := format('UPDATE public.farsi_editions SET %I = $1 WHERE id = $2', v_field_name);
            EXECUTE v_sql
              USING (
                SELECT COALESCE(array_agg(btrim(x)), '{}'::text[])
                FROM jsonb_array_elements_text(v_payload->'new_value') AS x
                WHERE btrim(x) <> ''
              ), v_edition_id;
          ELSE
            v_sql := format(
              'UPDATE public.farsi_editions SET %I = COALESCE((SELECT array_agg(btrim(val)) FROM unnest(regexp_split_to_array(COALESCE($1, ''''), ''[,،]'')) AS val WHERE btrim(val) <> ''''), ''{}''::TEXT[]) WHERE id = $2',
              v_field_name
            );
            EXECUTE v_sql USING v_new_value_text, v_edition_id;
          END IF;

        ELSE
          v_sql := format('UPDATE public.farsi_editions SET %I = $1 WHERE id = $2', v_field_name);
          EXECUTE v_sql USING v_new_value_text, v_edition_id;
        END IF;
      END IF;

      INSERT INTO public.edit_history (edition_id, field_name, old_value, new_value, changed_by, submission_id)
      VALUES (v_edition_id, v_field_name, to_jsonb(v_old_value), COALESCE(v_payload->'new_value', to_jsonb(v_new_value_text)), v_user_id, submission_id);

    ELSE
      RETURN json_build_object('success', false, 'error', format('Unauthorized field: %s', COALESCE(v_field_name, 'NULL')));
    END IF;

  ELSIF v_action_type = 'delete_suggestion' THEN
    IF v_edition_id IS NULL THEN
      RETURN json_build_object('success', false, 'error', 'Missing edition_id');
    END IF;

    IF v_caller_role = 'admin'::public.user_role_enum THEN
      DELETE FROM public.farsi_editions WHERE id = v_edition_id;
      DELETE FROM public.works WHERE id NOT IN (SELECT DISTINCT work_id FROM public.farsi_editions);
    ELSE
      UPDATE public.farsi_editions SET is_verified = false WHERE id = v_edition_id;
    END IF;

  ELSIF v_action_type = 'flag' THEN
    IF v_edition_id IS NULL THEN
      RETURN json_build_object('success', false, 'error', 'Missing edition_id');
    END IF;

    INSERT INTO public.flags (edition_id, user_id, flag_type, description, field_name, current_value)
    VALUES (
      v_edition_id,
      v_submission.submitted_by,
      COALESCE((v_payload->>'flag_type')::public.flag_type_enum, 'other'::public.flag_type_enum),
      v_payload->>'description',
      v_payload->>'field_name',
      v_payload->'current_value'
    );
    UPDATE public.farsi_editions SET flag_count = COALESCE(flag_count, 0) + 1 WHERE id = v_edition_id;
  END IF;

  UPDATE public.pending_submissions
  SET status = 'approved'::public.submission_status_enum, reviewed_by = v_user_id, reviewed_at = NOW()
  WHERE id = submission_id;

  RETURN json_build_object('success', true, 'action_type', v_action_type, 'edition_id', v_edition_id);
EXCEPTION
  WHEN OTHERS THEN
    RETURN json_build_object('success', false, 'error', SQLERRM);
END;
$function$;

REVOKE ALL ON FUNCTION public.approve_pending_submission(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.approve_pending_submission(uuid) FROM anon;
GRANT EXECUTE ON FUNCTION public.approve_pending_submission(uuid) TO authenticated, service_role;

-- ────────────────────────────────────────────────────────────────────────────
-- 2.8 Include external_references.title in get_book_detail
-- ────────────────────────────────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION public.get_book_detail (
  p_book_id uuid
)
RETURNS TABLE (
  book_id uuid,
  title_fa text,
  publisher text,
  isbn text,
  publication_year_solar integer,
  publication_year_gregorian integer,
  total_page_count integer,
  is_collection boolean,
  publication_status text,
  plays json,
  external_references json
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  is_mod boolean;
BEGIN
  is_mod := public.get_user_role() IN ('moderator'::public.user_role_enum, 'admin'::public.user_role_enum);

  IF NOT is_mod AND NOT EXISTS (
    SELECT 1 FROM public.farsi_editions fe WHERE fe.book_id = p_book_id AND fe.is_verified = true
  ) THEN
    RETURN;
  END IF;

  RETURN QUERY
  SELECT
    b.id AS book_id,
    b.title_fa,
    b.publisher,
    b.isbn,
    b.publication_year_solar,
    b.publication_year_gregorian,
    b.total_page_count,
    b.is_collection,
    b.publication_status,
    COALESCE(
      (
        SELECT json_agg(
          json_build_object(
            'edition_id', fe.id,
            'work_id', fe.work_id,
            'title_fa', fe.title_fa,
            'original_title', w.original_title,
            'title_en', w.title_en,
            'source_language', w.source_language,
            'playwright_fa', w.playwright_fa,
            'playwright_latin', COALESCE(w.playwright_latin, '{}'::text[]),
            'translator_fa', fe.translator_fa,
            'page_count', fe.page_count,
            'page_range', fe.page_range,
            'position_in_book', fe.position_in_book,
            'cast_total', fe.cast_total,
            'duration_minutes', fe.duration_minutes,
            'tags', COALESCE((
              SELECT array_agg(t.label_fa ORDER BY t.label_fa)
              FROM public.edition_tags et
              INNER JOIN public.taxonomy t ON t.id = et.taxonomy_id
              WHERE et.farsi_edition_id = fe.id
            ), '{}'::text[]),
            'is_verified', fe.is_verified
          )
          ORDER BY fe.position_in_book NULLS LAST, fe.title_fa
        )
        FROM public.farsi_editions fe
        INNER JOIN public.works w ON w.id = fe.work_id
        WHERE fe.book_id = b.id AND (is_mod OR fe.is_verified = true)
      ),
      '[]'::json
    ) AS plays,
    COALESCE(
      (
        SELECT json_agg(DISTINCT jsonb_build_object('url', er.url, 'ref_type', er.ref_type, 'title', er.title))
        FROM public.external_references er
        INNER JOIN public.farsi_editions fe ON fe.id = er.farsi_edition_id
        WHERE fe.book_id = b.id AND (is_mod OR fe.is_verified = true)
      ),
      '[]'::json
    ) AS external_references
  FROM public.books b
  WHERE b.id = p_book_id;
END;
$function$;

GRANT EXECUTE ON FUNCTION public.get_book_detail(uuid) TO anon, authenticated, service_role;

-- ────────────────────────────────────────────────────────────────────────────
-- 2.4a Transactional RPC: create_edition_direct (moderator/admin direct insert)
-- ────────────────────────────────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION public.create_edition_direct(
  p_payload jsonb
)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_user_id          uuid;
  v_role             user_role_enum;
  v_existing_work_id uuid;
  v_work_id          uuid;
  v_edition_id       uuid;
  v_cal_val          text;
  v_cast_men         integer;
  v_cast_women       integer;
  v_cast_nonsp       integer;
  v_cast_total       integer;
  v_tag_label        text;
  v_taxonomy_id      uuid;
  v_ref_record       record;
BEGIN
  v_user_id := auth.uid();
  IF v_user_id IS NULL THEN
    RETURN json_build_object('success', false, 'error', 'Authentication required');
  END IF;

  v_role := public.get_user_role();
  IF v_role NOT IN ('moderator'::public.user_role_enum, 'admin'::public.user_role_enum) THEN
    RETURN json_build_object('success', false, 'error', 'Insufficient permissions');
  END IF;

  v_existing_work_id := NULLIF(p_payload->>'existing_work_id', '')::uuid;

  IF v_existing_work_id IS NOT NULL AND EXISTS (SELECT 1 FROM public.works WHERE id = v_existing_work_id) THEN
    v_work_id := v_existing_work_id;
  ELSE
    INSERT INTO public.works (
      original_title, title_en, source_language, playwright_fa, playwright_latin, alternative_titles
    ) VALUES (
      NULLIF(btrim(COALESCE(p_payload->>'original_title', '')), ''),
      NULLIF(btrim(COALESCE(p_payload->>'title_en', '')), ''),
      COALESCE(NULLIF(btrim(p_payload->>'source_language'), ''), 'fa'),
      COALESCE((SELECT array_agg(btrim(x)) FROM jsonb_array_elements_text(COALESCE(p_payload->'playwright_fa', '[]'::jsonb)) AS x WHERE btrim(x) <> ''), '{}'::text[]),
      CASE
        WHEN p_payload ? 'playwright_latin' AND jsonb_typeof(p_payload->'playwright_latin') = 'array'
        THEN COALESCE((SELECT array_agg(btrim(x)) FROM jsonb_array_elements_text(p_payload->'playwright_latin') AS x WHERE btrim(x) <> ''), '{}'::text[])
        ELSE '{}'::text[]
      END,
      CASE
        WHEN p_payload ? 'alternative_titles' AND jsonb_typeof(p_payload->'alternative_titles') = 'array'
        THEN COALESCE((SELECT array_agg(btrim(x)) FROM jsonb_array_elements_text(p_payload->'alternative_titles') AS x WHERE btrim(x) <> ''), '{}'::text[])
        ELSE '{}'::text[]
      END
    ) RETURNING id INTO v_work_id;
  END IF;

  v_cal_val := NULLIF(btrim(COALESCE(p_payload->>'original_year_calendar', '')), '');
  IF v_cal_val IS NOT NULL AND v_cal_val NOT IN ('solar', 'gregorian') THEN
    v_cal_val := NULL;
  END IF;

  v_cast_men := NULLIF(p_payload->>'cast_men', '')::integer;
  v_cast_women := NULLIF(p_payload->>'cast_women', '')::integer;
  v_cast_nonsp := NULLIF(p_payload->>'cast_nonspecific', '')::integer;
  v_cast_total := COALESCE(
    NULLIF(p_payload->>'cast_total', '')::integer,
    CASE
      WHEN v_cast_men IS NOT NULL OR v_cast_women IS NOT NULL OR v_cast_nonsp IS NOT NULL
      THEN COALESCE(v_cast_men, 0) + COALESCE(v_cast_women, 0) + COALESCE(v_cast_nonsp, 0)
      ELSE NULL
    END
  );

  INSERT INTO public.farsi_editions (
    work_id, title_fa, translator_fa, publication_status, publisher,
    is_in_collection, collection_title, publication_year_solar,
    publication_year_gregorian, original_year, original_year_calendar, isbn, page_count,
    cast_men, cast_women, cast_nonspecific, cast_total, duration_minutes, cast_age_groups,
    synopsis, is_verified
  ) VALUES (
    v_work_id,
    p_payload->>'title_fa',
    COALESCE((SELECT array_agg(btrim(x)) FROM jsonb_array_elements_text(COALESCE(p_payload->'translator_fa', '[]'::jsonb)) AS x WHERE btrim(x) <> ''), '{}'::text[]),
    COALESCE(NULLIF(btrim(p_payload->>'publication_status'), ''), 'published'),
    NULLIF(btrim(COALESCE(p_payload->>'publisher', '')), ''),
    COALESCE((p_payload->>'is_in_collection')::boolean, false),
    NULLIF(btrim(COALESCE(p_payload->>'collection_title', '')), ''),
    NULLIF(p_payload->>'publication_year_solar', '')::integer,
    NULLIF(p_payload->>'publication_year_gregorian', '')::integer,
    NULLIF(p_payload->>'original_year', '')::integer,
    v_cal_val,
    NULLIF(btrim(COALESCE(p_payload->>'isbn', '')), ''),
    NULLIF(p_payload->>'page_count', '')::integer,
    v_cast_men,
    v_cast_women,
    v_cast_nonsp,
    v_cast_total,
    NULLIF(p_payload->>'duration_minutes', '')::integer,
    CASE
      WHEN p_payload ? 'cast_age_groups' AND jsonb_typeof(p_payload->'cast_age_groups') = 'array'
      THEN COALESCE((SELECT array_agg(btrim(x)) FROM jsonb_array_elements_text(p_payload->'cast_age_groups') AS x WHERE btrim(x) <> ''), '{}'::text[])
      ELSE '{}'::text[]
    END,
    NULLIF(btrim(COALESCE(p_payload->>'synopsis', '')), ''),
    true
  ) RETURNING id INTO v_edition_id;

  IF p_payload ? 'tags' AND jsonb_typeof(p_payload->'tags') = 'array' THEN
    FOR v_tag_label IN SELECT jsonb_array_elements_text(p_payload->'tags') LOOP
      IF v_tag_label IS NOT NULL AND btrim(v_tag_label) <> '' THEN
        SELECT id INTO v_taxonomy_id FROM public.taxonomy WHERE label_fa = btrim(v_tag_label) LIMIT 1;
        IF v_taxonomy_id IS NULL THEN
          INSERT INTO public.taxonomy (label_fa, category, is_approved)
          VALUES (btrim(v_tag_label), 'user_tag', true)
          RETURNING id INTO v_taxonomy_id;
        ELSE
          UPDATE public.taxonomy SET is_approved = true WHERE id = v_taxonomy_id AND is_approved = false;
        END IF;
        INSERT INTO public.edition_tags (farsi_edition_id, taxonomy_id)
        VALUES (v_edition_id, v_taxonomy_id)
        ON CONFLICT DO NOTHING;
      END IF;
    END LOOP;
  END IF;

  IF p_payload ? 'external_references' AND jsonb_typeof(p_payload->'external_references') = 'array' THEN
    FOR v_ref_record IN SELECT * FROM jsonb_to_recordset(p_payload->'external_references') AS x(url text, ref_type text, title text) LOOP
      IF v_ref_record.url IS NOT NULL AND btrim(v_ref_record.url) ~ '^https?://' THEN
        INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
        VALUES (
          v_edition_id,
          btrim(v_ref_record.url),
          COALESCE(NULLIF(btrim(v_ref_record.ref_type), ''), 'other'),
          NULLIF(btrim(COALESCE(v_ref_record.title, '')), '')
        );
      END IF;
    END LOOP;
  END IF;

  RETURN json_build_object(
    'success', true,
    'edition_id', v_edition_id,
    'work_id', v_work_id
  );
EXCEPTION WHEN OTHERS THEN
  RETURN json_build_object('success', false, 'error', SQLERRM);
END;
$function$;

REVOKE ALL ON FUNCTION public.create_edition_direct(jsonb) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.create_edition_direct(jsonb) FROM anon;
GRANT EXECUTE ON FUNCTION public.create_edition_direct(jsonb) TO authenticated, service_role;

-- ────────────────────────────────────────────────────────────────────────────
-- 2.4b Transactional RPC: update_edition_direct (atomic moderator edits)
-- ────────────────────────────────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION public.update_edition_direct(
  p_edition_id uuid,
  p_work_updates jsonb DEFAULT '{}'::jsonb,
  p_edition_updates jsonb DEFAULT '{}'::jsonb,
  p_added_tags text[] DEFAULT '{}'::text[],
  p_removed_tags text[] DEFAULT '{}'::text[],
  p_update_refs boolean DEFAULT false,
  p_refs jsonb DEFAULT '[]'::jsonb,
  p_history jsonb DEFAULT '[]'::jsonb
)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_user_id       uuid;
  v_role          user_role_enum;
  v_work_id       uuid;
  v_tag_label     text;
  v_taxonomy_id   uuid;
  v_ref_record    record;
  v_hist_item     jsonb;
  v_cal_val       text;
BEGIN
  v_user_id := auth.uid();
  IF v_user_id IS NULL THEN
    RETURN json_build_object('success', false, 'error', 'Authentication required');
  END IF;

  v_role := public.get_user_role();
  IF v_role NOT IN ('moderator'::public.user_role_enum, 'admin'::public.user_role_enum) THEN
    RETURN json_build_object('success', false, 'error', 'Insufficient permissions');
  END IF;

  SELECT work_id INTO v_work_id
  FROM public.farsi_editions
  WHERE id = p_edition_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN json_build_object('success', false, 'error', 'Target edition not found');
  END IF;

  -- 1. Apply whitelisted works updates
  IF v_work_id IS NOT NULL AND p_work_updates IS NOT NULL AND p_work_updates <> '{}'::jsonb THEN
    UPDATE public.works
    SET
      original_title = CASE
        WHEN p_work_updates ? 'original_title' THEN NULLIF(btrim(COALESCE(p_work_updates->>'original_title', '')), '')
        ELSE original_title
      END,
      title_en = CASE
        WHEN p_work_updates ? 'title_en' THEN NULLIF(btrim(COALESCE(p_work_updates->>'title_en', '')), '')
        ELSE title_en
      END,
      source_language = CASE
        WHEN p_work_updates ? 'source_language' THEN COALESCE(NULLIF(btrim(p_work_updates->>'source_language'), ''), source_language)
        ELSE source_language
      END,
      playwright_fa = CASE
        WHEN p_work_updates ? 'playwright_fa' AND jsonb_typeof(p_work_updates->'playwright_fa') = 'array'
        THEN COALESCE((SELECT array_agg(btrim(x)) FROM jsonb_array_elements_text(p_work_updates->'playwright_fa') AS x WHERE btrim(x) <> ''), '{}'::text[])
        ELSE playwright_fa
      END,
      playwright_latin = CASE
        WHEN p_work_updates ? 'playwright_latin' AND jsonb_typeof(p_work_updates->'playwright_latin') = 'array'
        THEN COALESCE((SELECT array_agg(btrim(x)) FROM jsonb_array_elements_text(p_work_updates->'playwright_latin') AS x WHERE btrim(x) <> ''), '{}'::text[])
        ELSE playwright_latin
      END,
      alternative_titles = CASE
        WHEN p_work_updates ? 'alternative_titles' AND jsonb_typeof(p_work_updates->'alternative_titles') = 'array'
        THEN COALESCE((SELECT array_agg(btrim(x)) FROM jsonb_array_elements_text(p_work_updates->'alternative_titles') AS x WHERE btrim(x) <> ''), '{}'::text[])
        ELSE alternative_titles
      END
    WHERE id = v_work_id;
  END IF;

  -- 2. Apply whitelisted farsi_editions updates
  IF p_edition_updates IS NOT NULL AND p_edition_updates <> '{}'::jsonb THEN
    IF p_edition_updates ? 'original_year_calendar' THEN
      v_cal_val := NULLIF(btrim(COALESCE(p_edition_updates->>'original_year_calendar', '')), '');
      IF v_cal_val IS NOT NULL AND v_cal_val NOT IN ('solar', 'gregorian') THEN
        RAISE EXCEPTION 'Invalid calendar value: %', v_cal_val;
      END IF;
    END IF;

    UPDATE public.farsi_editions
    SET
      title_fa = CASE WHEN p_edition_updates ? 'title_fa' THEN COALESCE(NULLIF(btrim(p_edition_updates->>'title_fa'), ''), title_fa) ELSE title_fa END,
      translator_fa = CASE
        WHEN p_edition_updates ? 'translator_fa' AND jsonb_typeof(p_edition_updates->'translator_fa') = 'array'
        THEN COALESCE((SELECT array_agg(btrim(x)) FROM jsonb_array_elements_text(p_edition_updates->'translator_fa') AS x WHERE btrim(x) <> ''), '{}'::text[])
        ELSE translator_fa
      END,
      publication_status = CASE WHEN p_edition_updates ? 'publication_status' THEN COALESCE(NULLIF(btrim(p_edition_updates->>'publication_status'), ''), publication_status) ELSE publication_status END,
      publisher = CASE WHEN p_edition_updates ? 'publisher' THEN NULLIF(btrim(COALESCE(p_edition_updates->>'publisher', '')), '') ELSE publisher END,
      is_in_collection = CASE WHEN p_edition_updates ? 'is_in_collection' THEN COALESCE((p_edition_updates->>'is_in_collection')::boolean, false) ELSE is_in_collection END,
      collection_title = CASE WHEN p_edition_updates ? 'collection_title' THEN NULLIF(btrim(COALESCE(p_edition_updates->>'collection_title', '')), '') ELSE collection_title END,
      publication_year_solar = CASE WHEN p_edition_updates ? 'publication_year_solar' THEN NULLIF(p_edition_updates->>'publication_year_solar', '')::integer ELSE publication_year_solar END,
      publication_year_gregorian = CASE WHEN p_edition_updates ? 'publication_year_gregorian' THEN NULLIF(p_edition_updates->>'publication_year_gregorian', '')::integer ELSE publication_year_gregorian END,
      original_year = CASE WHEN p_edition_updates ? 'original_year' THEN NULLIF(p_edition_updates->>'original_year', '')::integer ELSE original_year END,
      original_year_calendar = CASE WHEN p_edition_updates ? 'original_year_calendar' THEN v_cal_val ELSE original_year_calendar END,
      isbn = CASE WHEN p_edition_updates ? 'isbn' THEN NULLIF(btrim(COALESCE(p_edition_updates->>'isbn', '')), '') ELSE isbn END,
      page_count = CASE WHEN p_edition_updates ? 'page_count' THEN NULLIF(p_edition_updates->>'page_count', '')::integer ELSE page_count END,
      cast_men = CASE WHEN p_edition_updates ? 'cast_men' THEN NULLIF(p_edition_updates->>'cast_men', '')::integer ELSE cast_men END,
      cast_women = CASE WHEN p_edition_updates ? 'cast_women' THEN NULLIF(p_edition_updates->>'cast_women', '')::integer ELSE cast_women END,
      cast_nonspecific = CASE WHEN p_edition_updates ? 'cast_nonspecific' THEN NULLIF(p_edition_updates->>'cast_nonspecific', '')::integer ELSE cast_nonspecific END,
      cast_total = CASE WHEN p_edition_updates ? 'cast_total' THEN NULLIF(p_edition_updates->>'cast_total', '')::integer ELSE cast_total END,
      duration_minutes = CASE WHEN p_edition_updates ? 'duration_minutes' THEN NULLIF(p_edition_updates->>'duration_minutes', '')::integer ELSE duration_minutes END,
      cast_age_groups = CASE
        WHEN p_edition_updates ? 'cast_age_groups' AND jsonb_typeof(p_edition_updates->'cast_age_groups') = 'array'
        THEN COALESCE((SELECT array_agg(btrim(x)) FROM jsonb_array_elements_text(p_edition_updates->'cast_age_groups') AS x WHERE btrim(x) <> ''), '{}'::text[])
        ELSE cast_age_groups
      END,
      synopsis = CASE WHEN p_edition_updates ? 'synopsis' THEN NULLIF(btrim(COALESCE(p_edition_updates->>'synopsis', '')), '') ELSE synopsis END
    WHERE id = p_edition_id;
  END IF;

  -- 3. Add tags (marked is_approved = true since caller is moderator/admin)
  IF p_added_tags IS NOT NULL AND cardinality(p_added_tags) > 0 THEN
    FOREACH v_tag_label IN ARRAY p_added_tags LOOP
      IF v_tag_label IS NOT NULL AND btrim(v_tag_label) <> '' THEN
        SELECT id INTO v_taxonomy_id FROM public.taxonomy WHERE label_fa = btrim(v_tag_label) LIMIT 1;
        IF v_taxonomy_id IS NULL THEN
          INSERT INTO public.taxonomy (label_fa, category, is_approved)
          VALUES (btrim(v_tag_label), 'user_tag', true)
          RETURNING id INTO v_taxonomy_id;
        ELSE
          UPDATE public.taxonomy SET is_approved = true WHERE id = v_taxonomy_id AND is_approved = false;
        END IF;
        INSERT INTO public.edition_tags (farsi_edition_id, taxonomy_id)
        VALUES (p_edition_id, v_taxonomy_id)
        ON CONFLICT DO NOTHING;
      END IF;
    END LOOP;
  END IF;

  -- 4. Remove tags
  IF p_removed_tags IS NOT NULL AND cardinality(p_removed_tags) > 0 THEN
    DELETE FROM public.edition_tags et
    USING public.taxonomy t
    WHERE et.taxonomy_id = t.id
      AND et.farsi_edition_id = p_edition_id
      AND t.label_fa = ANY(p_removed_tags);
  END IF;

  -- 5. Atomically replace external_references (rolls back on any error)
  IF COALESCE(p_update_refs, false) THEN
    DELETE FROM public.external_references WHERE farsi_edition_id = p_edition_id;
    IF p_refs IS NOT NULL AND jsonb_typeof(p_refs) = 'array' THEN
      FOR v_ref_record IN SELECT * FROM jsonb_to_recordset(p_refs) AS x(url text, ref_type text, title text) LOOP
        IF v_ref_record.url IS NOT NULL AND btrim(v_ref_record.url) ~ '^https?://' THEN
          INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
          VALUES (
            p_edition_id,
            btrim(v_ref_record.url),
            COALESCE(NULLIF(btrim(v_ref_record.ref_type), ''), 'other'),
            NULLIF(btrim(COALESCE(v_ref_record.title, '')), '')
          );
        END IF;
      END LOOP;
    END IF;
  END IF;

  -- 6. Insert structured edit_history rows (raw JSONB values, no double-encoding)
  IF p_history IS NOT NULL AND jsonb_typeof(p_history) = 'array' THEN
    FOR v_hist_item IN SELECT * FROM jsonb_array_elements(p_history) LOOP
      IF NULLIF(btrim(COALESCE(v_hist_item->>'field_name', '')), '') IS NOT NULL THEN
        INSERT INTO public.edit_history (edition_id, field_name, old_value, new_value, changed_by)
        VALUES (
          p_edition_id,
          v_hist_item->>'field_name',
          v_hist_item->'old_value',
          v_hist_item->'new_value',
          v_user_id
        );
      END IF;
    END LOOP;
  END IF;

  RETURN json_build_object('success', true, 'edition_id', p_edition_id);
EXCEPTION WHEN OTHERS THEN
  RETURN json_build_object('success', false, 'error', SQLERRM);
END;
$function$;

REVOKE ALL ON FUNCTION public.update_edition_direct(uuid, jsonb, jsonb, text[], text[], boolean, jsonb, jsonb) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.update_edition_direct(uuid, jsonb, jsonb, text[], text[], boolean, jsonb, jsonb) FROM anon;
GRANT EXECUTE ON FUNCTION public.update_edition_direct(uuid, jsonb, jsonb, text[], text[], boolean, jsonb, jsonb) TO authenticated, service_role;
