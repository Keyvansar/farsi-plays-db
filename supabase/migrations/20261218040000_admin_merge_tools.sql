-- Admin merge tools migration:
-- Strict admin-only SECURITY DEFINER RPCs for searching and safely merging
-- duplicate plays/editions, books, and people with full FK migration and audit logging.
--
-- Security invariants:
--   - All RPCs require auth.uid() IS NOT NULL AND public.get_user_role() = 'admin'.
--   - Search patterns escape LIKE wildcards via public._admin_escape_like.
--   - Self-merges are rejected; every successful merge logs to public.admin_audit_log.

-- 1. Search candidate records for merging (edition | book | person)
CREATE OR REPLACE FUNCTION public.admin_search_merge_candidates(
  p_kind  text,
  p_query text DEFAULT NULL,
  p_limit integer DEFAULT 20
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_caller_id uuid := auth.uid();
  v_limit     integer := LEAST(GREATEST(COALESCE(p_limit, 20), 1), 50);
  v_kind      text := lower(btrim(COALESCE(p_kind, '')));
  v_query     text := NULLIF(btrim(COALESCE(p_query, '')), '');
  v_pattern   text;
  v_norm_key  text;
  v_items     jsonb := '[]'::jsonb;
BEGIN
  IF v_caller_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  IF public.get_user_role() <> 'admin'::public.user_role_enum THEN
    RAISE EXCEPTION 'Admin privileges required';
  END IF;

  IF v_query IS NOT NULL THEN
    v_pattern := '%' || public._admin_escape_like(v_query) || '%';
    v_norm_key := public.normalize_farsi_search_key(v_query);
  END IF;

  IF v_kind = 'edition' THEN
    SELECT COALESCE(jsonb_agg(row_to_json(q)), '[]'::jsonb)
    INTO v_items
    FROM (
      SELECT
        e.id::text AS id,
        e.title_fa AS title,
        concat_ws(
          ' · ',
          NULLIF(array_to_string(w.playwright_fa, '، '), ''),
          NULLIF(btrim(COALESCE(e.publisher, '')), ''),
          e.publication_year_solar::text
        ) AS subtitle,
        COALESCE(e.isbn, '') AS meta,
        (SELECT COUNT(*)::int FROM public.productions p WHERE p.farsi_edition_id = e.id) AS related_count,
        e.is_verified,
        '/play/' || e.id::text AS href
      FROM public.farsi_editions e
      JOIN public.works w ON w.id = e.work_id
      WHERE v_query IS NULL
        OR e.title_fa ILIKE v_pattern ESCAPE E'\\'
        OR public.normalize_farsi_search_key(e.title_fa) LIKE '%' || public._admin_escape_like(v_norm_key) || '%' ESCAPE E'\\'
        OR COALESCE(e.publisher, '') ILIKE v_pattern ESCAPE E'\\'
        OR COALESCE(e.isbn, '') ILIKE v_pattern ESCAPE E'\\'
        OR array_to_string(w.playwright_fa, ' ') ILIKE v_pattern ESCAPE E'\\'
        OR COALESCE(w.original_title, '') ILIKE v_pattern ESCAPE E'\\'
      ORDER BY e.is_verified DESC, e.created_at DESC
      LIMIT v_limit
    ) q;

  ELSIF v_kind = 'book' THEN
    SELECT COALESCE(jsonb_agg(row_to_json(q)), '[]'::jsonb)
    INTO v_items
    FROM (
      SELECT
        b.id::text AS id,
        b.title_fa AS title,
        concat_ws(
          ' · ',
          NULLIF(btrim(COALESCE(b.publisher, '')), ''),
          b.publication_year_solar::text
        ) AS subtitle,
        COALESCE(b.isbn, '') AS meta,
        (SELECT COUNT(*)::int FROM public.farsi_editions e WHERE e.book_id = b.id) AS related_count,
        false AS is_verified,
        '/book/' || b.id::text AS href
      FROM public.books b
      WHERE v_query IS NULL
        OR b.title_fa ILIKE v_pattern ESCAPE E'\\'
        OR public.normalize_farsi_search_key(b.title_fa) LIKE '%' || public._admin_escape_like(v_norm_key) || '%' ESCAPE E'\\'
        OR COALESCE(b.publisher, '') ILIKE v_pattern ESCAPE E'\\'
        OR COALESCE(b.isbn, '') ILIKE v_pattern ESCAPE E'\\'
      ORDER BY b.created_at DESC
      LIMIT v_limit
    ) q;

  ELSIF v_kind = 'person' THEN
    WITH all_names AS (
      SELECT DISTINCT btrim(n) AS person_name, 'نویسنده'::text AS role_hint
      FROM public.works w, unnest(w.playwright_fa) AS n
      WHERE btrim(COALESCE(n, '')) <> ''
      UNION
      SELECT DISTINCT btrim(n) AS person_name, 'مترجم'::text AS role_hint
      FROM public.farsi_editions e, unnest(e.translator_fa) AS n
      WHERE btrim(COALESCE(n, '')) <> ''
      UNION
      SELECT DISTINCT btrim(n) AS person_name, 'کارگردان'::text AS role_hint
      FROM public.productions p, unnest(p.director_fa) AS n
      WHERE btrim(COALESCE(n, '')) <> ''
    ),
    grouped AS (
      SELECT
        person_name,
        string_agg(DISTINCT role_hint, ' / ' ORDER BY role_hint) AS roles_label
      FROM all_names
      GROUP BY person_name
    )
    SELECT COALESCE(jsonb_agg(row_to_json(q)), '[]'::jsonb)
    INTO v_items
    FROM (
      SELECT
        g.person_name AS id,
        g.person_name AS title,
        g.roles_label AS subtitle,
        ''::text AS meta,
        (
          (SELECT COUNT(*)::int FROM public.works w WHERE g.person_name = ANY(w.playwright_fa))
          + (SELECT COUNT(*)::int FROM public.farsi_editions e WHERE g.person_name = ANY(e.translator_fa))
          + (SELECT COUNT(*)::int FROM public.productions p WHERE g.person_name = ANY(p.director_fa))
        ) AS related_count,
        false AS is_verified,
        '/person/' || g.person_name AS href
      FROM grouped g
      WHERE v_query IS NULL
        OR g.person_name ILIKE v_pattern ESCAPE E'\\'
        OR public.normalize_farsi_search_key(g.person_name) LIKE '%' || public._admin_escape_like(v_norm_key) || '%' ESCAPE E'\\'
      ORDER BY related_count DESC, g.person_name ASC
      LIMIT v_limit
    ) q;

  ELSE
    RETURN jsonb_build_object('success', false, 'error', 'نوع نامعتبر برای جستجو.');
  END IF;

  RETURN jsonb_build_object('success', true, 'items', v_items);
END;
$function$;

REVOKE ALL ON FUNCTION public.admin_search_merge_candidates(text, text, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_search_merge_candidates(text, text, integer) TO authenticated, service_role;

-- 2. Safely merge a duplicate edition into a target edition (admin only)
CREATE OR REPLACE FUNCTION public.admin_merge_editions(
  p_source_edition_id uuid,
  p_target_edition_id uuid,
  p_reason            text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_caller_id uuid := auth.uid();
  v_source    public.farsi_editions%ROWTYPE;
  v_target    public.farsi_editions%ROWTYPE;
  v_src_work  public.works%ROWTYPE;
  v_tgt_work  public.works%ROWTYPE;
  v_reason    text := NULLIF(btrim(COALESCE(p_reason, '')), '');
  v_deleted_orphan_work boolean := false;
  v_prods_moved integer := 0;
  v_src_views   bigint := 0;
  v_remaining_editions integer := 0;
BEGIN
  IF v_caller_id IS NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'Authentication required');
  END IF;

  IF public.get_user_role() <> 'admin'::public.user_role_enum THEN
    RETURN jsonb_build_object('success', false, 'error', 'Admin privileges required');
  END IF;

  IF p_source_edition_id IS NULL OR p_target_edition_id IS NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'انتخاب مبدأ و مقصد الزامی است.');
  END IF;

  IF p_source_edition_id = p_target_edition_id THEN
    RETURN jsonb_build_object('success', false, 'error', 'مبدأ و مقصد نمی‌توانند یکسان باشند.');
  END IF;

  SELECT * INTO v_source FROM public.farsi_editions WHERE id = p_source_edition_id FOR UPDATE;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'رکورد مبدأ یافت نشد.');
  END IF;

  SELECT * INTO v_target FROM public.farsi_editions WHERE id = p_target_edition_id FOR UPDATE;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'رکورد مقصد یافت نشد.');
  END IF;

  SELECT * INTO v_src_work FROM public.works WHERE id = v_source.work_id;
  SELECT * INTO v_tgt_work FROM public.works WHERE id = v_target.work_id;

  -- Backfill empty metadata on target edition from source
  UPDATE public.farsi_editions
  SET
    publisher = COALESCE(NULLIF(btrim(publisher), ''), v_source.publisher),
    publication_year_solar = COALESCE(publication_year_solar, v_source.publication_year_solar),
    publication_year_gregorian = COALESCE(publication_year_gregorian, v_source.publication_year_gregorian),
    original_year = COALESCE(original_year, v_source.original_year),
    isbn = COALESCE(NULLIF(btrim(isbn), ''), v_source.isbn),
    page_count = COALESCE(page_count, v_source.page_count),
    cast_men = COALESCE(cast_men, v_source.cast_men),
    cast_women = COALESCE(cast_women, v_source.cast_women),
    cast_nonspecific = COALESCE(cast_nonspecific, v_source.cast_nonspecific),
    cast_total = COALESCE(cast_total, v_source.cast_total),
    synopsis = COALESCE(NULLIF(btrim(synopsis), ''), v_source.synopsis),
    collection_title = COALESCE(NULLIF(btrim(collection_title), ''), v_source.collection_title),
    is_in_collection = (is_in_collection OR v_source.is_in_collection),
    book_id = COALESCE(book_id, v_source.book_id),
    translator_fa = CASE
      WHEN COALESCE(array_length(translator_fa, 1), 0) = 0 THEN v_source.translator_fa
      ELSE translator_fa
    END,
    is_verified = (is_verified OR v_source.is_verified),
    updated_at = now()
  WHERE id = p_target_edition_id;

  -- Backfill empty metadata on target work from source work
  IF v_source.work_id <> v_target.work_id THEN
    UPDATE public.works
    SET
      original_title = COALESCE(NULLIF(btrim(original_title), ''), v_src_work.original_title),
      title_en = COALESCE(NULLIF(btrim(title_en), ''), v_src_work.title_en),
      playwright_fa = CASE
        WHEN COALESCE(array_length(playwright_fa, 1), 0) = 0 THEN v_src_work.playwright_fa
        ELSE playwright_fa
      END,
      playwright_latin = CASE
        WHEN COALESCE(array_length(playwright_latin, 1), 0) = 0 THEN v_src_work.playwright_latin
        ELSE playwright_latin
      END,
      alternative_titles = (
        SELECT COALESCE(array_agg(DISTINCT t), '{}'::text[])
        FROM unnest(COALESCE(v_tgt_work.alternative_titles, '{}'::text[]) || COALESCE(v_src_work.alternative_titles, '{}'::text[])) AS t
        WHERE btrim(COALESCE(t, '')) <> ''
      ),
      updated_at = now()
    WHERE id = v_target.work_id;
  END IF;

  -- Move tags (deduplicated)
  INSERT INTO public.edition_tags (farsi_edition_id, taxonomy_id)
  SELECT p_target_edition_id, taxonomy_id
  FROM public.edition_tags
  WHERE farsi_edition_id = p_source_edition_id
  ON CONFLICT DO NOTHING;
  DELETE FROM public.edition_tags WHERE farsi_edition_id = p_source_edition_id;

  -- Move external references (skip duplicate URLs)
  DELETE FROM public.external_references src_ref
  WHERE src_ref.farsi_edition_id = p_source_edition_id
    AND EXISTS (
      SELECT 1 FROM public.external_references tgt_ref
      WHERE tgt_ref.farsi_edition_id = p_target_edition_id
        AND tgt_ref.url = src_ref.url
    );
  UPDATE public.external_references
  SET farsi_edition_id = p_target_edition_id
  WHERE farsi_edition_id = p_source_edition_id;

  -- Move productions
  UPDATE public.productions
  SET farsi_edition_id = p_target_edition_id,
      work_id = v_target.work_id
  WHERE farsi_edition_id = p_source_edition_id;
  GET DIAGNOSTICS v_prods_moved = ROW_COUNT;

  -- Move flags, edit history, pending submissions, and contact requests
  UPDATE public.flags SET edition_id = p_target_edition_id WHERE edition_id = p_source_edition_id;
  UPDATE public.edit_history SET edition_id = p_target_edition_id WHERE edition_id = p_source_edition_id;
  UPDATE public.pending_submissions SET edition_id = p_target_edition_id WHERE edition_id = p_source_edition_id;
  UPDATE public.person_contact_requests SET edition_id = p_target_edition_id WHERE edition_id = p_source_edition_id;

  -- Move curated list items (skip duplicates)
  DELETE FROM public.curated_list_items src_cli
  WHERE src_cli.edition_id = p_source_edition_id
    AND EXISTS (
      SELECT 1 FROM public.curated_list_items tgt_cli
      WHERE tgt_cli.list_id = src_cli.list_id
        AND tgt_cli.edition_id = p_target_edition_id
    );
  UPDATE public.curated_list_items
  SET edition_id = p_target_edition_id
  WHERE edition_id = p_source_edition_id;

  -- Move user reading list items (skip duplicates)
  INSERT INTO public.user_reading_list_items (list_id, edition_id, added_at)
  SELECT list_id, p_target_edition_id, added_at
  FROM public.user_reading_list_items
  WHERE edition_id = p_source_edition_id
  ON CONFLICT DO NOTHING;
  DELETE FROM public.user_reading_list_items WHERE edition_id = p_source_edition_id;

  -- Move personal tags attached to edition
  INSERT INTO public.user_library_entry_tags (tag_id, edition_id, added_at)
  SELECT tag_id, p_target_edition_id, added_at
  FROM public.user_library_entry_tags
  WHERE edition_id = p_source_edition_id
  ON CONFLICT DO NOTHING;
  DELETE FROM public.user_library_entry_tags WHERE edition_id = p_source_edition_id;

  -- Merge user library entries (preserve ownership, status, and notes if both exist)
  UPDATE public.user_library_entries tgt
  SET
    is_owned = (tgt.is_owned OR src.is_owned),
    reading_status = COALESCE(tgt.reading_status, src.reading_status),
    personal_note = COALESCE(NULLIF(btrim(tgt.personal_note), ''), src.personal_note),
    updated_at = now()
  FROM public.user_library_entries src
  WHERE src.edition_id = p_source_edition_id
    AND tgt.edition_id = p_target_edition_id
    AND src.user_id = tgt.user_id;

  DELETE FROM public.user_library_entries src
  WHERE src.edition_id = p_source_edition_id
    AND EXISTS (
      SELECT 1 FROM public.user_library_entries tgt
      WHERE tgt.edition_id = p_target_edition_id
        AND tgt.user_id = src.user_id
    );

  UPDATE public.user_library_entries
  SET edition_id = p_target_edition_id
  WHERE edition_id = p_source_edition_id;

  -- Sum popularity views
  SELECT COALESCE(view_count, 0) INTO v_src_views
  FROM public.edition_popularity_metrics
  WHERE edition_id = p_source_edition_id;

  IF v_src_views > 0 THEN
    INSERT INTO public.edition_popularity_metrics (edition_id, view_count, updated_at)
    VALUES (p_target_edition_id, v_src_views, now())
    ON CONFLICT (edition_id) DO UPDATE
      SET view_count = public.edition_popularity_metrics.view_count + EXCLUDED.view_count,
          updated_at = now();
  END IF;
  DELETE FROM public.edition_popularity_metrics WHERE edition_id = p_source_edition_id;

  -- Recompute target open flag count
  UPDATE public.farsi_editions
  SET flag_count = (
    SELECT COUNT(*)::int FROM public.flags
    WHERE edition_id = p_target_edition_id
      AND status = 'open'::public.flag_status_enum
  )
  WHERE id = p_target_edition_id;

  -- Delete source edition
  DELETE FROM public.farsi_editions WHERE id = p_source_edition_id;

  -- Clean up orphaned source work if distinct and no editions remain
  IF v_source.work_id <> v_target.work_id THEN
    SELECT COUNT(*)::int INTO v_remaining_editions
    FROM public.farsi_editions
    WHERE work_id = v_source.work_id;

    IF v_remaining_editions = 0 THEN
      UPDATE public.productions
      SET work_id = v_target.work_id
      WHERE work_id = v_source.work_id;

      DELETE FROM public.works WHERE id = v_source.work_id;
      v_deleted_orphan_work := true;
    END IF;
  END IF;

  INSERT INTO public.admin_audit_log (
    actor_id,
    action,
    target_type,
    target_id,
    reason,
    details
  )
  VALUES (
    v_caller_id,
    'edition_merged',
    'edition',
    p_target_edition_id::text,
    v_reason,
    jsonb_build_object(
      'source_id', p_source_edition_id::text,
      'source_title', v_source.title_fa,
      'target_id', p_target_edition_id::text,
      'target_title', v_target.title_fa,
      'productions_moved', v_prods_moved,
      'deleted_orphan_work', v_deleted_orphan_work
    )
  );

  RETURN jsonb_build_object(
    'success', true,
    'source_title', v_source.title_fa,
    'target_title', v_target.title_fa,
    'productions_moved', v_prods_moved,
    'deleted_orphan_work', v_deleted_orphan_work
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.admin_merge_editions(uuid, uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_merge_editions(uuid, uuid, text) TO authenticated, service_role;

-- 3. Safely merge a duplicate book into a target book (admin only)
CREATE OR REPLACE FUNCTION public.admin_merge_books(
  p_source_book_id uuid,
  p_target_book_id uuid,
  p_reason         text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_caller_id    uuid := auth.uid();
  v_source       public.books%ROWTYPE;
  v_target       public.books%ROWTYPE;
  v_reason       text := NULLIF(btrim(COALESCE(p_reason, '')), '');
  v_editions_moved integer := 0;
BEGIN
  IF v_caller_id IS NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'Authentication required');
  END IF;

  IF public.get_user_role() <> 'admin'::public.user_role_enum THEN
    RETURN jsonb_build_object('success', false, 'error', 'Admin privileges required');
  END IF;

  IF p_source_book_id IS NULL OR p_target_book_id IS NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'انتخاب کتاب مبدأ و مقصد الزامی است.');
  END IF;

  IF p_source_book_id = p_target_book_id THEN
    RETURN jsonb_build_object('success', false, 'error', 'کتاب مبدأ و مقصد نمی‌توانند یکسان باشند.');
  END IF;

  SELECT * INTO v_source FROM public.books WHERE id = p_source_book_id FOR UPDATE;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'کتاب مبدأ یافت نشد.');
  END IF;

  SELECT * INTO v_target FROM public.books WHERE id = p_target_book_id FOR UPDATE;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'کتاب مقصد یافت نشد.');
  END IF;

  -- Backfill empty metadata on target book from source book
  UPDATE public.books
  SET
    publisher = COALESCE(NULLIF(btrim(publisher), ''), v_source.publisher),
    isbn = COALESCE(NULLIF(btrim(isbn), ''), v_source.isbn),
    publication_year_solar = COALESCE(publication_year_solar, v_source.publication_year_solar),
    publication_year_gregorian = COALESCE(publication_year_gregorian, v_source.publication_year_gregorian),
    total_page_count = COALESCE(total_page_count, v_source.total_page_count),
    format = COALESCE(NULLIF(btrim(format), ''), v_source.format),
    is_collection = (is_collection OR v_source.is_collection),
    updated_at = now()
  WHERE id = p_target_book_id;

  -- Reassign editions pointing to source book
  UPDATE public.farsi_editions
  SET book_id = p_target_book_id,
      updated_at = now()
  WHERE book_id = p_source_book_id;
  GET DIAGNOSTICS v_editions_moved = ROW_COUNT;

  -- Move reading list books (skip duplicates)
  INSERT INTO public.user_reading_list_books (list_id, book_id, added_at)
  SELECT list_id, p_target_book_id, added_at
  FROM public.user_reading_list_books
  WHERE book_id = p_source_book_id
  ON CONFLICT DO NOTHING;
  DELETE FROM public.user_reading_list_books WHERE book_id = p_source_book_id;

  -- Move personal tags attached to book
  INSERT INTO public.user_book_library_tags (tag_id, book_id, added_at)
  SELECT tag_id, p_target_book_id, added_at
  FROM public.user_book_library_tags
  WHERE book_id = p_source_book_id
  ON CONFLICT DO NOTHING;
  DELETE FROM public.user_book_library_tags WHERE book_id = p_source_book_id;

  -- Merge user book library entries
  UPDATE public.user_book_library_entries tgt
  SET
    is_owned = (tgt.is_owned OR src.is_owned),
    reading_status = COALESCE(tgt.reading_status, src.reading_status),
    personal_note = COALESCE(NULLIF(btrim(tgt.personal_note), ''), src.personal_note),
    updated_at = now()
  FROM public.user_book_library_entries src
  WHERE src.book_id = p_source_book_id
    AND tgt.book_id = p_target_book_id
    AND src.user_id = tgt.user_id;

  DELETE FROM public.user_book_library_entries src
  WHERE src.book_id = p_source_book_id
    AND EXISTS (
      SELECT 1 FROM public.user_book_library_entries tgt
      WHERE tgt.book_id = p_target_book_id
        AND tgt.user_id = src.user_id
    );

  UPDATE public.user_book_library_entries
  SET book_id = p_target_book_id
  WHERE book_id = p_source_book_id;

  DELETE FROM public.books WHERE id = p_source_book_id;

  INSERT INTO public.admin_audit_log (
    actor_id,
    action,
    target_type,
    target_id,
    reason,
    details
  )
  VALUES (
    v_caller_id,
    'book_merged',
    'book',
    p_target_book_id::text,
    v_reason,
    jsonb_build_object(
      'source_id', p_source_book_id::text,
      'source_title', v_source.title_fa,
      'target_id', p_target_book_id::text,
      'target_title', v_target.title_fa,
      'editions_moved', v_editions_moved
    )
  );

  RETURN jsonb_build_object(
    'success', true,
    'source_title', v_source.title_fa,
    'target_title', v_target.title_fa,
    'editions_moved', v_editions_moved
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.admin_merge_books(uuid, uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_merge_books(uuid, uuid, text) TO authenticated, service_role;

-- 4. Admin wrapper for rename_or_merge_person that also records into admin_audit_log
CREATE OR REPLACE FUNCTION public.admin_merge_person(
  p_source_name          text,
  p_target_name          text,
  p_keep_source_as_alias boolean DEFAULT true,
  p_reason               text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_caller_id uuid := auth.uid();
  v_src       text := NULLIF(btrim(COALESCE(p_source_name, '')), '');
  v_dst       text := NULLIF(btrim(COALESCE(p_target_name, '')), '');
  v_reason    text := NULLIF(btrim(COALESCE(p_reason, '')), '');
  v_res       json;
BEGIN
  IF v_caller_id IS NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'Authentication required');
  END IF;

  IF public.get_user_role() <> 'admin'::public.user_role_enum THEN
    RETURN jsonb_build_object('success', false, 'error', 'Admin privileges required');
  END IF;

  IF v_src IS NULL OR v_dst IS NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'نام مبدأ و مقصد الزامی است.');
  END IF;

  IF v_src = v_dst THEN
    RETURN jsonb_build_object('success', false, 'error', 'نام مبدأ و مقصد نمی‌توانند یکسان باشند.');
  END IF;

  v_res := public.rename_or_merge_person(v_src, v_dst, COALESCE(p_keep_source_as_alias, true));

  IF COALESCE((v_res->>'success')::boolean, false) = false THEN
    RETURN COALESCE(v_res::jsonb, jsonb_build_object('success', false, 'error', 'ادغام پدیدآورنده ناموفق بود.'));
  END IF;

  INSERT INTO public.admin_audit_log (
    actor_id,
    action,
    target_type,
    target_id,
    reason,
    details
  )
  VALUES (
    v_caller_id,
    'person_merged',
    'person',
    v_dst,
    v_reason,
    jsonb_build_object(
      'source_name', v_src,
      'target_name', v_dst,
      'keep_source_as_alias', COALESCE(p_keep_source_as_alias, true),
      'works_updated', v_res->'works_updated',
      'editions_updated', v_res->'editions_updated',
      'productions_updated', v_res->'productions_updated'
    )
  );

  RETURN v_res::jsonb;
END;
$function$;

REVOKE ALL ON FUNCTION public.admin_merge_person(text, text, boolean, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_merge_person(text, text, boolean, text) TO authenticated, service_role;
