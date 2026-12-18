-- Admin merge field selection & publisher merge migration:
--   1. public.admin_get_merge_record_details (edition | book | publisher)
--   2. Upgrade public.admin_search_merge_candidates to support 'publisher'
--   3. Upgrade public.admin_merge_editions with optional p_field_choices jsonb
--   4. Upgrade public.admin_merge_books with optional p_field_choices jsonb
--   5. Add public.admin_merge_publishers with p_field_choices jsonb and audit log
--
-- Security invariants:
--   - All RPCs require auth.uid() IS NOT NULL AND public.get_user_role() = 'admin'.
--   - Field overrides are strictly allowlisted via CASE expressions (no dynamic SQL).
--   - Existing 3-arg calls to admin_merge_editions/books keep working via defaults.

-- 1. Fetch comparable fields of a record for side-by-side merge selection
CREATE OR REPLACE FUNCTION public.admin_get_merge_record_details(
  p_kind text,
  p_id   text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_caller_id uuid := auth.uid();
  v_kind      text := lower(btrim(COALESCE(p_kind, '')));
  v_id        text := NULLIF(btrim(COALESCE(p_id, '')), '');
  v_fields    jsonb := '{}'::jsonb;
  v_ed        public.farsi_editions%ROWTYPE;
  v_work      public.works%ROWTYPE;
  v_book      public.books%ROWTYPE;
  v_pub       public.publisher_profiles%ROWTYPE;
  v_pub_norm  text;
BEGIN
  IF v_caller_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  IF public.get_user_role() <> 'admin'::public.user_role_enum THEN
    RAISE EXCEPTION 'Admin privileges required';
  END IF;

  IF v_id IS NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'شناسهٔ رکورد نامعتبر است.');
  END IF;

  IF v_kind = 'edition' THEN
    SELECT * INTO v_ed FROM public.farsi_editions WHERE id = v_id::uuid;
    IF NOT FOUND THEN
      RETURN jsonb_build_object('success', false, 'error', 'نسخه یافت نشد.');
    END IF;
    SELECT * INTO v_work FROM public.works WHERE id = v_ed.work_id;

    v_fields := jsonb_build_object(
      'title_fa', v_ed.title_fa,
      'original_title', v_work.original_title,
      'title_en', v_work.title_en,
      'playwright_fa', v_work.playwright_fa,
      'playwright_latin', v_work.playwright_latin,
      'source_language', v_work.source_language,
      'translator_fa', v_ed.translator_fa,
      'publisher', v_ed.publisher,
      'publication_status', v_ed.publication_status,
      'publication_year_solar', v_ed.publication_year_solar,
      'publication_year_gregorian', v_ed.publication_year_gregorian,
      'original_year', v_ed.original_year,
      'isbn', v_ed.isbn,
      'page_count', v_ed.page_count,
      'cast_men', v_ed.cast_men,
      'cast_women', v_ed.cast_women,
      'cast_nonspecific', v_ed.cast_nonspecific,
      'cast_total', v_ed.cast_total,
      'collection_title', v_ed.collection_title,
      'synopsis', v_ed.synopsis
    );

  ELSIF v_kind = 'book' THEN
    SELECT * INTO v_book FROM public.books WHERE id = v_id::uuid;
    IF NOT FOUND THEN
      RETURN jsonb_build_object('success', false, 'error', 'کتاب یافت نشد.');
    END IF;

    v_fields := jsonb_build_object(
      'title_fa', v_book.title_fa,
      'publisher', v_book.publisher,
      'isbn', v_book.isbn,
      'publication_year_solar', v_book.publication_year_solar,
      'publication_year_gregorian', v_book.publication_year_gregorian,
      'total_page_count', v_book.total_page_count,
      'publication_status', v_book.publication_status,
      'format', v_book.format,
      'is_collection', v_book.is_collection
    );

  ELSIF v_kind = 'publisher' THEN
    v_pub_norm := public.normalize_farsi_search_key(v_id);
    SELECT * INTO v_pub
    FROM public.publisher_profiles
    WHERE publisher_name_norm = v_pub_norm
       OR lower(btrim(publisher_name)) = lower(v_id)
    LIMIT 1;

    v_fields := jsonb_build_object(
      'publisher_name', v_id,
      'description', v_pub.description,
      'city', v_pub.city,
      'founded_year', v_pub.founded_year,
      'website_url', v_pub.website_url
    );

  ELSE
    RETURN jsonb_build_object('success', false, 'error', 'نوع رکورد نامعتبر است.');
  END IF;

  RETURN jsonb_build_object(
    'success', true,
    'kind', v_kind,
    'id', v_id,
    'fields', v_fields
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.admin_get_merge_record_details(text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_get_merge_record_details(text, text) TO authenticated, service_role;

-- 2. Upgrade admin_search_merge_candidates to include 'publisher'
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

  ELSIF v_kind = 'publisher' THEN
    WITH all_pubs AS (
      SELECT DISTINCT btrim(publisher) AS pub_name
      FROM public.farsi_editions
      WHERE NULLIF(btrim(COALESCE(publisher, '')), '') IS NOT NULL
      UNION
      SELECT DISTINCT btrim(publisher) AS pub_name
      FROM public.books
      WHERE NULLIF(btrim(COALESCE(publisher, '')), '') IS NOT NULL
      UNION
      SELECT DISTINCT btrim(publisher_name) AS pub_name
      FROM public.publisher_profiles
      WHERE NULLIF(btrim(COALESCE(publisher_name, '')), '') IS NOT NULL
    )
    SELECT COALESCE(jsonb_agg(row_to_json(q)), '[]'::jsonb)
    INTO v_items
    FROM (
      SELECT
        ap.pub_name AS id,
        ap.pub_name AS title,
        COALESCE(pp.city, '') AS subtitle,
        ''::text AS meta,
        (
          (SELECT COUNT(*)::int FROM public.farsi_editions e WHERE btrim(e.publisher) = ap.pub_name)
          + (SELECT COUNT(*)::int FROM public.books b WHERE btrim(b.publisher) = ap.pub_name)
        ) AS related_count,
        false AS is_verified,
        '/publishers/' || ap.pub_name AS href
      FROM all_pubs ap
      LEFT JOIN public.publisher_profiles pp
        ON pp.publisher_name_norm = public.normalize_farsi_search_key(ap.pub_name)
      WHERE v_query IS NULL
        OR ap.pub_name ILIKE v_pattern ESCAPE E'\\'
        OR public.normalize_farsi_search_key(ap.pub_name) LIKE '%' || public._admin_escape_like(v_norm_key) || '%' ESCAPE E'\\'
      ORDER BY related_count DESC, ap.pub_name ASC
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

-- 3. Upgrade admin_merge_editions with per-field choices
DROP FUNCTION IF EXISTS public.admin_merge_editions(uuid, uuid, text);

CREATE OR REPLACE FUNCTION public.admin_merge_editions(
  p_source_edition_id uuid,
  p_target_edition_id uuid,
  p_reason            text DEFAULT NULL,
  p_field_choices     jsonb DEFAULT '{}'::jsonb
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
  v_choices   jsonb := COALESCE(p_field_choices, '{}'::jsonb);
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

  -- Apply per-field selections (explicit 'source' overrides target; otherwise keep non-empty target with source backfill)
  UPDATE public.farsi_editions
  SET
    title_fa = CASE
      WHEN v_choices->>'title_fa' = 'source' AND NULLIF(btrim(v_source.title_fa), '') IS NOT NULL THEN v_source.title_fa
      ELSE title_fa
    END,
    publisher = CASE
      WHEN v_choices->>'publisher' = 'source' THEN v_source.publisher
      WHEN v_choices->>'publisher' = 'target' THEN publisher
      ELSE COALESCE(NULLIF(btrim(publisher), ''), v_source.publisher)
    END,
    publication_status = CASE
      WHEN v_choices->>'publication_status' = 'source' THEN COALESCE(v_source.publication_status, publication_status)
      ELSE publication_status
    END,
    publication_year_solar = CASE
      WHEN v_choices->>'publication_year_solar' = 'source' THEN v_source.publication_year_solar
      WHEN v_choices->>'publication_year_solar' = 'target' THEN publication_year_solar
      ELSE COALESCE(publication_year_solar, v_source.publication_year_solar)
    END,
    publication_year_gregorian = CASE
      WHEN v_choices->>'publication_year_gregorian' = 'source' THEN v_source.publication_year_gregorian
      WHEN v_choices->>'publication_year_gregorian' = 'target' THEN publication_year_gregorian
      ELSE COALESCE(publication_year_gregorian, v_source.publication_year_gregorian)
    END,
    original_year = CASE
      WHEN v_choices->>'original_year' = 'source' THEN v_source.original_year
      WHEN v_choices->>'original_year' = 'target' THEN original_year
      ELSE COALESCE(original_year, v_source.original_year)
    END,
    isbn = CASE
      WHEN v_choices->>'isbn' = 'source' THEN v_source.isbn
      WHEN v_choices->>'isbn' = 'target' THEN isbn
      ELSE COALESCE(NULLIF(btrim(isbn), ''), v_source.isbn)
    END,
    page_count = CASE
      WHEN v_choices->>'page_count' = 'source' THEN v_source.page_count
      WHEN v_choices->>'page_count' = 'target' THEN page_count
      ELSE COALESCE(page_count, v_source.page_count)
    END,
    cast_men = CASE
      WHEN v_choices->>'cast_men' = 'source' THEN v_source.cast_men
      WHEN v_choices->>'cast_men' = 'target' THEN cast_men
      ELSE COALESCE(cast_men, v_source.cast_men)
    END,
    cast_women = CASE
      WHEN v_choices->>'cast_women' = 'source' THEN v_source.cast_women
      WHEN v_choices->>'cast_women' = 'target' THEN cast_women
      ELSE COALESCE(cast_women, v_source.cast_women)
    END,
    cast_nonspecific = CASE
      WHEN v_choices->>'cast_nonspecific' = 'source' THEN v_source.cast_nonspecific
      WHEN v_choices->>'cast_nonspecific' = 'target' THEN cast_nonspecific
      ELSE COALESCE(cast_nonspecific, v_source.cast_nonspecific)
    END,
    cast_total = CASE
      WHEN v_choices->>'cast_total' = 'source' THEN v_source.cast_total
      WHEN v_choices->>'cast_total' = 'target' THEN cast_total
      ELSE COALESCE(cast_total, v_source.cast_total)
    END,
    synopsis = CASE
      WHEN v_choices->>'synopsis' = 'source' THEN v_source.synopsis
      WHEN v_choices->>'synopsis' = 'target' THEN synopsis
      ELSE COALESCE(NULLIF(btrim(synopsis), ''), v_source.synopsis)
    END,
    collection_title = CASE
      WHEN v_choices->>'collection_title' = 'source' THEN v_source.collection_title
      WHEN v_choices->>'collection_title' = 'target' THEN collection_title
      ELSE COALESCE(NULLIF(btrim(collection_title), ''), v_source.collection_title)
    END,
    is_in_collection = (is_in_collection OR v_source.is_in_collection),
    book_id = COALESCE(book_id, v_source.book_id),
    translator_fa = CASE
      WHEN v_choices->>'translator_fa' = 'source' THEN v_source.translator_fa
      WHEN v_choices->>'translator_fa' = 'target' THEN translator_fa
      WHEN COALESCE(array_length(translator_fa, 1), 0) = 0 THEN v_source.translator_fa
      ELSE translator_fa
    END,
    is_verified = (is_verified OR v_source.is_verified),
    updated_at = now()
  WHERE id = p_target_edition_id;

  -- Apply per-field selections on target work row
  IF v_source.work_id <> v_target.work_id THEN
    UPDATE public.works
    SET
      original_title = CASE
        WHEN v_choices->>'original_title' = 'source' THEN v_src_work.original_title
        WHEN v_choices->>'original_title' = 'target' THEN original_title
        ELSE COALESCE(NULLIF(btrim(original_title), ''), v_src_work.original_title)
      END,
      title_en = CASE
        WHEN v_choices->>'title_en' = 'source' THEN v_src_work.title_en
        WHEN v_choices->>'title_en' = 'target' THEN title_en
        ELSE COALESCE(NULLIF(btrim(title_en), ''), v_src_work.title_en)
      END,
      source_language = CASE
        WHEN v_choices->>'source_language' = 'source' THEN COALESCE(v_src_work.source_language, source_language)
        ELSE source_language
      END,
      playwright_fa = CASE
        WHEN v_choices->>'playwright_fa' = 'source' THEN v_src_work.playwright_fa
        WHEN v_choices->>'playwright_fa' = 'target' THEN playwright_fa
        WHEN COALESCE(array_length(playwright_fa, 1), 0) = 0 THEN v_src_work.playwright_fa
        ELSE playwright_fa
      END,
      playwright_latin = CASE
        WHEN v_choices->>'playwright_latin' = 'source' THEN v_src_work.playwright_latin
        WHEN v_choices->>'playwright_latin' = 'target' THEN playwright_latin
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

  INSERT INTO public.edition_tags (farsi_edition_id, taxonomy_id)
  SELECT p_target_edition_id, taxonomy_id
  FROM public.edition_tags
  WHERE farsi_edition_id = p_source_edition_id
  ON CONFLICT DO NOTHING;
  DELETE FROM public.edition_tags WHERE farsi_edition_id = p_source_edition_id;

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

  UPDATE public.productions
  SET farsi_edition_id = p_target_edition_id,
      work_id = v_target.work_id
  WHERE farsi_edition_id = p_source_edition_id;
  GET DIAGNOSTICS v_prods_moved = ROW_COUNT;

  UPDATE public.flags SET edition_id = p_target_edition_id WHERE edition_id = p_source_edition_id;
  UPDATE public.edit_history SET edition_id = p_target_edition_id WHERE edition_id = p_source_edition_id;
  UPDATE public.pending_submissions SET edition_id = p_target_edition_id WHERE edition_id = p_source_edition_id;
  UPDATE public.person_contact_requests SET edition_id = p_target_edition_id WHERE edition_id = p_source_edition_id;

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

  INSERT INTO public.user_reading_list_items (list_id, edition_id, added_at)
  SELECT list_id, p_target_edition_id, added_at
  FROM public.user_reading_list_items
  WHERE edition_id = p_source_edition_id
  ON CONFLICT DO NOTHING;
  DELETE FROM public.user_reading_list_items WHERE edition_id = p_source_edition_id;

  INSERT INTO public.user_library_entry_tags (tag_id, edition_id, added_at)
  SELECT tag_id, p_target_edition_id, added_at
  FROM public.user_library_entry_tags
  WHERE edition_id = p_source_edition_id
  ON CONFLICT DO NOTHING;
  DELETE FROM public.user_library_entry_tags WHERE edition_id = p_source_edition_id;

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

  UPDATE public.farsi_editions
  SET flag_count = (
    SELECT COUNT(*)::int FROM public.flags
    WHERE edition_id = p_target_edition_id
      AND status = 'open'::public.flag_status_enum
  )
  WHERE id = p_target_edition_id;

  DELETE FROM public.farsi_editions WHERE id = p_source_edition_id;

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
    actor_id, action, target_type, target_id, reason, details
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
      'deleted_orphan_work', v_deleted_orphan_work,
      'field_choices', v_choices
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

REVOKE ALL ON FUNCTION public.admin_merge_editions(uuid, uuid, text, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_merge_editions(uuid, uuid, text, jsonb) TO authenticated, service_role;

-- 4. Upgrade admin_merge_books with per-field choices
DROP FUNCTION IF EXISTS public.admin_merge_books(uuid, uuid, text);

CREATE OR REPLACE FUNCTION public.admin_merge_books(
  p_source_book_id uuid,
  p_target_book_id uuid,
  p_reason         text DEFAULT NULL,
  p_field_choices  jsonb DEFAULT '{}'::jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_caller_id      uuid := auth.uid();
  v_source         public.books%ROWTYPE;
  v_target         public.books%ROWTYPE;
  v_reason         text := NULLIF(btrim(COALESCE(p_reason, '')), '');
  v_choices        jsonb := COALESCE(p_field_choices, '{}'::jsonb);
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

  UPDATE public.books
  SET
    title_fa = CASE
      WHEN v_choices->>'title_fa' = 'source' AND NULLIF(btrim(v_source.title_fa), '') IS NOT NULL THEN v_source.title_fa
      ELSE title_fa
    END,
    publisher = CASE
      WHEN v_choices->>'publisher' = 'source' THEN v_source.publisher
      WHEN v_choices->>'publisher' = 'target' THEN publisher
      ELSE COALESCE(NULLIF(btrim(publisher), ''), v_source.publisher)
    END,
    isbn = CASE
      WHEN v_choices->>'isbn' = 'source' THEN v_source.isbn
      WHEN v_choices->>'isbn' = 'target' THEN isbn
      ELSE COALESCE(NULLIF(btrim(isbn), ''), v_source.isbn)
    END,
    publication_year_solar = CASE
      WHEN v_choices->>'publication_year_solar' = 'source' THEN v_source.publication_year_solar
      WHEN v_choices->>'publication_year_solar' = 'target' THEN publication_year_solar
      ELSE COALESCE(publication_year_solar, v_source.publication_year_solar)
    END,
    publication_year_gregorian = CASE
      WHEN v_choices->>'publication_year_gregorian' = 'source' THEN v_source.publication_year_gregorian
      WHEN v_choices->>'publication_year_gregorian' = 'target' THEN publication_year_gregorian
      ELSE COALESCE(publication_year_gregorian, v_source.publication_year_gregorian)
    END,
    total_page_count = CASE
      WHEN v_choices->>'total_page_count' = 'source' THEN v_source.total_page_count
      WHEN v_choices->>'total_page_count' = 'target' THEN total_page_count
      ELSE COALESCE(total_page_count, v_source.total_page_count)
    END,
    publication_status = CASE
      WHEN v_choices->>'publication_status' = 'source' THEN COALESCE(v_source.publication_status, publication_status)
      ELSE publication_status
    END,
    format = CASE
      WHEN v_choices->>'format' = 'source' THEN v_source.format
      WHEN v_choices->>'format' = 'target' THEN format
      ELSE COALESCE(NULLIF(btrim(format), ''), v_source.format)
    END,
    is_collection = CASE
      WHEN v_choices->>'is_collection' = 'source' THEN v_source.is_collection
      WHEN v_choices->>'is_collection' = 'target' THEN is_collection
      ELSE (is_collection OR v_source.is_collection)
    END,
    updated_at = now()
  WHERE id = p_target_book_id;

  UPDATE public.farsi_editions
  SET book_id = p_target_book_id,
      updated_at = now()
  WHERE book_id = p_source_book_id;
  GET DIAGNOSTICS v_editions_moved = ROW_COUNT;

  INSERT INTO public.user_reading_list_books (list_id, book_id, added_at)
  SELECT list_id, p_target_book_id, added_at
  FROM public.user_reading_list_books
  WHERE book_id = p_source_book_id
  ON CONFLICT DO NOTHING;
  DELETE FROM public.user_reading_list_books WHERE book_id = p_source_book_id;

  INSERT INTO public.user_book_library_tags (tag_id, book_id, added_at)
  SELECT tag_id, p_target_book_id, added_at
  FROM public.user_book_library_tags
  WHERE book_id = p_source_book_id
  ON CONFLICT DO NOTHING;
  DELETE FROM public.user_book_library_tags WHERE book_id = p_source_book_id;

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
    actor_id, action, target_type, target_id, reason, details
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
      'editions_moved', v_editions_moved,
      'field_choices', v_choices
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

REVOKE ALL ON FUNCTION public.admin_merge_books(uuid, uuid, text, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_merge_books(uuid, uuid, text, jsonb) TO authenticated, service_role;

-- 5. Merge / standardize duplicate publishers across editions, books, and publisher_profiles
CREATE OR REPLACE FUNCTION public.admin_merge_publishers(
  p_source_name   text,
  p_target_name   text,
  p_field_choices jsonb DEFAULT '{}'::jsonb,
  p_reason        text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_caller_id      uuid := auth.uid();
  v_src            text := NULLIF(btrim(COALESCE(p_source_name, '')), '');
  v_dst            text := NULLIF(btrim(COALESCE(p_target_name, '')), '');
  v_reason         text := NULLIF(btrim(COALESCE(p_reason, '')), '');
  v_choices        jsonb := COALESCE(p_field_choices, '{}'::jsonb);
  v_src_norm       text;
  v_dst_norm       text;
  v_src_profile    public.publisher_profiles%ROWTYPE;
  v_dst_profile    public.publisher_profiles%ROWTYPE;
  v_has_src_prof   boolean := false;
  v_has_dst_prof   boolean := false;
  v_editions_moved integer := 0;
  v_books_moved    integer := 0;
BEGIN
  IF v_caller_id IS NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'Authentication required');
  END IF;

  IF public.get_user_role() <> 'admin'::public.user_role_enum THEN
    RETURN jsonb_build_object('success', false, 'error', 'Admin privileges required');
  END IF;

  IF v_src IS NULL OR v_dst IS NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'نام ناشر مبدأ و مقصد الزامی است.');
  END IF;

  IF v_src = v_dst THEN
    RETURN jsonb_build_object('success', false, 'error', 'نام ناشر مبدأ و مقصد نمی‌توانند یکسان باشند.');
  END IF;

  v_src_norm := public.normalize_farsi_search_key(v_src);
  v_dst_norm := public.normalize_farsi_search_key(v_dst);

  UPDATE public.farsi_editions
  SET publisher = v_dst,
      updated_at = now()
  WHERE btrim(COALESCE(publisher, '')) = v_src;
  GET DIAGNOSTICS v_editions_moved = ROW_COUNT;

  UPDATE public.books
  SET publisher = v_dst,
      updated_at = now()
  WHERE btrim(COALESCE(publisher, '')) = v_src;
  GET DIAGNOSTICS v_books_moved = ROW_COUNT;

  SELECT * INTO v_src_profile
  FROM public.publisher_profiles
  WHERE publisher_name_norm = v_src_norm
     OR lower(btrim(publisher_name)) = lower(v_src)
  LIMIT 1;
  v_has_src_prof := FOUND;

  SELECT * INTO v_dst_profile
  FROM public.publisher_profiles
  WHERE publisher_name_norm = v_dst_norm
     OR lower(btrim(publisher_name)) = lower(v_dst)
  LIMIT 1;
  v_has_dst_prof := FOUND;

  IF v_has_src_prof OR v_has_dst_prof THEN
    INSERT INTO public.publisher_profiles (
      publisher_name,
      publisher_name_norm,
      description,
      city,
      founded_year,
      website_url,
      updated_at,
      updated_by
    )
    VALUES (
      v_dst,
      v_dst_norm,
      CASE
        WHEN v_choices->>'description' = 'source' THEN v_src_profile.description
        WHEN v_choices->>'description' = 'target' THEN v_dst_profile.description
        ELSE COALESCE(NULLIF(btrim(v_dst_profile.description), ''), v_src_profile.description)
      END,
      CASE
        WHEN v_choices->>'city' = 'source' THEN v_src_profile.city
        WHEN v_choices->>'city' = 'target' THEN v_dst_profile.city
        ELSE COALESCE(NULLIF(btrim(v_dst_profile.city), ''), v_src_profile.city)
      END,
      CASE
        WHEN v_choices->>'founded_year' = 'source' THEN v_src_profile.founded_year
        WHEN v_choices->>'founded_year' = 'target' THEN v_dst_profile.founded_year
        ELSE COALESCE(NULLIF(btrim(v_dst_profile.founded_year), ''), v_src_profile.founded_year)
      END,
      CASE
        WHEN v_choices->>'website_url' = 'source' THEN v_src_profile.website_url
        WHEN v_choices->>'website_url' = 'target' THEN v_dst_profile.website_url
        ELSE COALESCE(NULLIF(btrim(v_dst_profile.website_url), ''), v_src_profile.website_url)
      END,
      now(),
      v_caller_id
    )
    ON CONFLICT (publisher_name_norm) DO UPDATE
      SET publisher_name = EXCLUDED.publisher_name,
          description = EXCLUDED.description,
          city = EXCLUDED.city,
          founded_year = EXCLUDED.founded_year,
          website_url = EXCLUDED.website_url,
          updated_at = EXCLUDED.updated_at,
          updated_by = EXCLUDED.updated_by;

    IF v_has_src_prof AND v_src_norm <> v_dst_norm THEN
      DELETE FROM public.publisher_profiles WHERE id = v_src_profile.id;
    END IF;
  END IF;

  INSERT INTO public.admin_audit_log (
    actor_id, action, target_type, target_id, reason, details
  )
  VALUES (
    v_caller_id,
    'publisher_merged',
    'publisher',
    v_dst,
    v_reason,
    jsonb_build_object(
      'source_name', v_src,
      'target_name', v_dst,
      'editions_updated', v_editions_moved,
      'books_updated', v_books_moved,
      'field_choices', v_choices
    )
  );

  RETURN jsonb_build_object(
    'success', true,
    'source_title', v_src,
    'target_title', v_dst,
    'editions_updated', v_editions_moved,
    'books_updated', v_books_moved
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.admin_merge_publishers(text, text, jsonb, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_merge_publishers(text, text, jsonb, text) TO authenticated, service_role;
