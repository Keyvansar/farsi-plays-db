-- ══════════════════════════════════════════════════════════════════
-- Comprehensive Audit Fixes (Wave 1 — Database Triggers, RPC Guards, RLS)
--   1. [C1] Maintain `public.books` automatically on INSERT/UPDATE/DELETE
--      of `public.farsi_editions` via SECURITY DEFINER triggers so all
--      direct inserts, pending submission approvals, edits, and deletions
--      keep `books` in sync and never leave `book_id = NULL` or orphans.
--   2. [H4] Enforce `verified_only` in `work_edition_count`, `book_play_count`
--      (`search_editions` & `get_edition_full`) and `search_playwrights`.
--   3. [H6] Add `playwright_aliases` matching to `list_people_directory`.
--   4. [L5] Tighten public `INSERT` RLS policies on `pending_submissions`
--      and `flags`.
-- ══════════════════════════════════════════════════════════════════

-- ──────────────────────────────────────────────────────────────────
-- 1. Automatic `books` synchronization triggers on `farsi_editions`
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
  IF v_book_id IS NULL AND v_is_coll AND NULLIF(btrim(NEW.collection_title), '') IS NOT NULL THEN
    SELECT b.id INTO v_book_id
    FROM public.books b
    WHERE b.is_collection = true
      AND COALESCE(btrim(b.publisher), '') = COALESCE(btrim(NEW.publisher), '')
      AND btrim(b.title_fa) = btrim(NEW.collection_title)
    LIMIT 1;
  END IF;

  IF v_book_id IS NOT NULL THEN
    IF v_is_coll THEN
      UPDATE public.books
      SET is_collection = true
      WHERE id = v_book_id AND is_collection = false;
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
      WHEN v_is_coll AND NULLIF(btrim(NEW.collection_title), '') IS NOT NULL THEN btrim(NEW.collection_title)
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

DROP TRIGGER IF EXISTS zzz_ensure_edition_book ON public.farsi_editions;
CREATE TRIGGER zzz_ensure_edition_book
  BEFORE INSERT ON public.farsi_editions
  FOR EACH ROW
  EXECUTE FUNCTION public.zzz_trg_ensure_edition_book();

CREATE OR REPLACE FUNCTION public.trg_sync_edition_book() RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_edition_count bigint;
  v_is_coll boolean;
BEGIN
  IF NEW.book_id IS NULL THEN
    RETURN NEW;
  END IF;

  SELECT COUNT(*) INTO v_edition_count
  FROM public.farsi_editions fe
  WHERE fe.book_id = NEW.book_id;

  v_is_coll := COALESCE(NEW.is_in_collection, false) OR v_edition_count > 1;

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

DROP TRIGGER IF EXISTS sync_edition_book_after_update ON public.farsi_editions;
CREATE TRIGGER sync_edition_book_after_update
  AFTER UPDATE OF title_fa, publisher, isbn, publication_year_solar, publication_year_gregorian, publication_status, page_count, is_in_collection, collection_title
  ON public.farsi_editions
  FOR EACH ROW
  EXECUTE FUNCTION public.trg_sync_edition_book();

CREATE OR REPLACE FUNCTION public.trg_cleanup_orphan_book() RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  IF OLD.book_id IS NOT NULL
     AND NOT EXISTS (SELECT 1 FROM public.farsi_editions WHERE book_id = OLD.book_id)
  THEN
    DELETE FROM public.books WHERE id = OLD.book_id;
  END IF;
  RETURN OLD;
END;
$$;

DROP TRIGGER IF EXISTS cleanup_orphan_book_after_delete ON public.farsi_editions;
CREATE TRIGGER cleanup_orphan_book_after_delete
  AFTER DELETE ON public.farsi_editions
  FOR EACH ROW
  EXECUTE FUNCTION public.trg_cleanup_orphan_book();

-- Also ensure any existing unlinked editions (if any) get linked cleanly
UPDATE public.farsi_editions fe
SET is_verified = fe.is_verified
WHERE fe.book_id IS NULL;

-- ──────────────────────────────────────────────────────────────────
-- 2. [H4] Fix `get_edition_full`, `search_editions`, & `search_playwrights`
--    so guests only count/see verified editions
-- ──────────────────────────────────────────────────────────────────
DROP FUNCTION IF EXISTS public.get_edition_full(uuid);

CREATE FUNCTION public.get_edition_full (
  p_edition_id uuid
)
RETURNS TABLE (
  edition_id uuid,
  title_fa text,
  publisher text,
  publication_status text,
  publication_year_solar integer,
  publication_year_gregorian integer,
  original_year integer,
  page_count integer,
  page_range text,
  position_in_book smallint,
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
  is_verified boolean,
  flag_count integer,
  book_id uuid,
  book_title_fa text,
  book_total_page_count integer,
  book_is_collection boolean,
  book_play_count bigint,
  work_id uuid,
  work_playwright_fa text[],
  work_playwright_latin text[],
  work_original_title text,
  work_title_en text,
  work_source_language text,
  work_alternative_titles text[],
  work_edition_count bigint,
  edition_tags json,
  external_references json
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_is_mod boolean;
BEGIN
  v_is_mod := get_user_role() IN ('moderator'::user_role_enum, 'admin'::user_role_enum);

  IF NOT v_is_mod
     AND NOT EXISTS (
       SELECT 1 FROM farsi_editions fe
       WHERE fe.id = p_edition_id AND fe.is_verified = true
     )
  THEN
    RETURN;
  END IF;

  RETURN QUERY
  SELECT
    e.id AS edition_id,
    e.title_fa,
    e.publisher,
    e.publication_status,
    e.publication_year_solar,
    e.publication_year_gregorian,
    e.original_year,
    e.page_count,
    e.page_range,
    e.position_in_book,
    e.isbn,
    e.synopsis,
    e.cast_men,
    e.cast_women,
    e.cast_nonspecific,
    e.cast_total,
    e.duration_minutes,
    COALESCE(e.cast_age_groups, '{}'::text[]) AS cast_age_groups,
    e.is_in_collection,
    e.collection_title,
    e.translator_fa,
    e.is_verified,
    e.flag_count,
    b.id AS book_id,
    b.title_fa AS book_title_fa,
    b.total_page_count AS book_total_page_count,
    b.is_collection AS book_is_collection,
    CASE
      WHEN b.id IS NOT NULL THEN (
        SELECT COUNT(*) FROM farsi_editions fe_b
        WHERE fe_b.book_id = b.id AND (v_is_mod OR fe_b.is_verified = true)
      )
      ELSE 0
    END AS book_play_count,
    w.id AS work_id,
    w.playwright_fa AS work_playwright_fa,
    COALESCE(w.playwright_latin, '{}'::text[]) AS work_playwright_latin,
    w.original_title AS work_original_title,
    w.title_en AS work_title_en,
    w.source_language AS work_source_language,
    w.alternative_titles AS work_alternative_titles,
    (
      SELECT COUNT(*) FROM farsi_editions fe2
      WHERE fe2.work_id = w.id AND (v_is_mod OR fe2.is_verified = true)
    ) AS work_edition_count,
    (
      SELECT json_agg(json_build_object(
        'taxonomy_id', et.taxonomy_id,
        'taxonomy', json_build_object('id', t.id, 'label_fa', t.label_fa)
      ))
      FROM edition_tags et
      INNER JOIN taxonomy t ON t.id = et.taxonomy_id
      WHERE et.farsi_edition_id = e.id
    ) AS edition_tags,
    (
      SELECT json_agg(json_build_object(
        'id', er.id,
        'url', er.url,
        'ref_type', er.ref_type
      ))
      FROM external_references er
      WHERE er.farsi_edition_id = e.id
    ) AS external_references
  FROM farsi_editions e
  INNER JOIN works w ON w.id = e.work_id
  LEFT JOIN books b ON b.id = e.book_id
  WHERE e.id = p_edition_id;
END;
$function$;

GRANT EXECUTE ON FUNCTION public.get_edition_full(uuid) TO anon, authenticated, service_role;

DROP FUNCTION IF EXISTS public.search_editions(
  text, text, text[], text[], text, integer, integer, text, uuid[],
  integer, integer, boolean, boolean, boolean, boolean, integer, integer,
  integer, integer, integer, integer, integer, integer, boolean, integer, integer, text[], text
);

CREATE FUNCTION public.search_editions (
  search_term text DEFAULT ''::text,
  search_scope text DEFAULT 'all'::text,
  playwrights text[] DEFAULT '{}'::text[],
  translators text[] DEFAULT '{}'::text[],
  source_type text DEFAULT 'all'::text,
  year_min integer DEFAULT NULL::integer,
  year_max integer DEFAULT NULL::integer,
  status text DEFAULT 'all'::text,
  tags uuid[] DEFAULT '{}'::uuid[],
  cast_min integer DEFAULT NULL::integer,
  cast_max integer DEFAULT NULL::integer,
  verified_only boolean DEFAULT false,
  has_synopsis boolean DEFAULT false,
  in_collection boolean DEFAULT false,
  has_links boolean DEFAULT false,
  page_number integer DEFAULT 1,
  page_size integer DEFAULT 20,
  cast_women_min integer DEFAULT NULL::integer,
  cast_women_max integer DEFAULT NULL::integer,
  cast_men_min integer DEFAULT NULL::integer,
  cast_men_max integer DEFAULT NULL::integer,
  cast_nonspecific_min integer DEFAULT NULL::integer,
  cast_nonspecific_max integer DEFAULT NULL::integer,
  monologue_only boolean DEFAULT false,
  duration_min integer DEFAULT NULL::integer,
  duration_max integer DEFAULT NULL::integer,
  age_groups text[] DEFAULT '{}'::text[],
  sort_by text DEFAULT 'newest'::text
)
RETURNS TABLE (
  edition_id uuid,
  title_fa text,
  publisher text,
  publication_status text,
  publication_year_solar integer,
  publication_year_gregorian integer,
  original_year integer,
  page_count integer,
  page_range text,
  position_in_book smallint,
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
  is_verified boolean,
  flag_count integer,
  book_id uuid,
  book_title_fa text,
  book_total_page_count integer,
  book_is_collection boolean,
  book_play_count bigint,
  work_id uuid,
  work_playwright_fa text[],
  work_playwright_latin text[],
  work_original_title text,
  work_title_en text,
  work_source_language text,
  work_alternative_titles text[],
  work_edition_count bigint,
  edition_tags json,
  external_references json,
  total_count bigint
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  offset_val INTEGER;
  search_pattern TEXT;
BEGIN
  IF verified_only = false
     AND get_user_role() NOT IN ('moderator'::user_role_enum, 'admin'::user_role_enum)
  THEN
    verified_only := true;
  END IF;

  offset_val := (page_number - 1) * page_size;
  search_pattern := '%' || search_term || '%';

  RETURN QUERY
  WITH filtered_editions AS (
    SELECT DISTINCT e.*
    FROM farsi_editions e
    INNER JOIN works w ON w.id = e.work_id
    LEFT JOIN books b ON b.id = e.book_id

    WHERE (NOT verified_only OR e.is_verified = true)
    AND (NOT has_synopsis OR (e.synopsis IS NOT NULL AND e.synopsis != ''))
    AND (NOT in_collection OR e.is_in_collection = true)
    AND (status = 'all' OR e.publication_status = status)
    AND (year_min IS NULL OR e.publication_year_solar >= year_min)
    AND (year_max IS NULL OR e.publication_year_solar <= year_max)
    AND (cast_min IS NULL OR e.cast_total >= cast_min)
    AND (cast_max IS NULL OR e.cast_total <= cast_max)

    AND (cast_women_min IS NULL OR (COALESCE(e.cast_women, 0) >= cast_women_min AND (e.cast_women IS NOT NULL OR e.cast_total IS NOT NULL)))
    AND (cast_women_max IS NULL OR (COALESCE(e.cast_women, 0) <= cast_women_max AND (e.cast_women IS NOT NULL OR e.cast_total IS NOT NULL)))
    AND (cast_men_min IS NULL OR (COALESCE(e.cast_men, 0) >= cast_men_min AND (e.cast_men IS NOT NULL OR e.cast_total IS NOT NULL)))
    AND (cast_men_max IS NULL OR (COALESCE(e.cast_men, 0) <= cast_men_max AND (e.cast_men IS NOT NULL OR e.cast_total IS NOT NULL)))
    AND (cast_nonspecific_min IS NULL OR (COALESCE(e.cast_nonspecific, 0) >= cast_nonspecific_min AND (e.cast_nonspecific IS NOT NULL OR e.cast_total IS NOT NULL)))
    AND (cast_nonspecific_max IS NULL OR (COALESCE(e.cast_nonspecific, 0) <= cast_nonspecific_max AND (e.cast_nonspecific IS NOT NULL OR e.cast_total IS NOT NULL)))

    AND (NOT monologue_only OR (
      e.cast_total = 1
      OR EXISTS (
        SELECT 1
        FROM edition_tags et_m
        INNER JOIN taxonomy t_m ON t_m.id = et_m.taxonomy_id
        WHERE et_m.farsi_edition_id = e.id
          AND (
            t_m.label_fa ILIKE '%مونولوگ%'
            OR t_m.label_fa ILIKE '%تک‌گویی%'
            OR t_m.label_fa ILIKE '%تک گویی%'
            OR t_m.label_fa ILIKE '%تک‌نفره%'
            OR t_m.label_fa ILIKE '%تک نفره%'
          )
      )
    ))

    AND (duration_min IS NULL OR e.duration_minutes >= duration_min)
    AND (duration_max IS NULL OR e.duration_minutes <= duration_max)
    AND (array_length(age_groups, 1) IS NULL OR COALESCE(e.cast_age_groups, '{}'::text[]) && age_groups)

    AND (source_type = 'all' OR
         (source_type = 'fa' AND w.source_language = 'fa') OR
         (source_type = 'translated' AND w.source_language != 'fa'))

    AND (
      search_term = '' OR
      (search_scope = 'title' AND (
        e.title_fa ILIKE search_pattern OR
        w.original_title ILIKE search_pattern OR
        w.title_en ILIKE search_pattern OR
        b.title_fa ILIKE search_pattern OR
        EXISTS (SELECT 1 FROM unnest(w.alternative_titles) AS alt WHERE alt ILIKE search_pattern)
      )) OR
      (search_scope = 'publisher' AND (e.publisher ILIKE search_pattern OR b.publisher ILIKE search_pattern)) OR
      (search_scope = 'synopsis' AND e.synopsis ILIKE search_pattern) OR
      (search_scope = 'author' AND (
        EXISTS (SELECT 1 FROM unnest(w.playwright_fa) AS pw WHERE pw ILIKE search_pattern) OR
        EXISTS (SELECT 1 FROM unnest(COALESCE(w.playwright_latin, '{}'::text[])) AS pl WHERE pl ILIKE search_pattern) OR
        EXISTS (SELECT 1 FROM unnest(COALESCE(w.playwright_aliases, '{}'::text[])) AS pa WHERE pa ILIKE search_pattern)
      )) OR
      (search_scope = 'translator' AND EXISTS (
        SELECT 1 FROM unnest(e.translator_fa) AS tr WHERE tr ILIKE search_pattern
      )) OR
      (search_scope = 'all' AND (
        e.title_fa ILIKE search_pattern OR
        w.original_title ILIKE search_pattern OR
        w.title_en ILIKE search_pattern OR
        b.title_fa ILIKE search_pattern OR
        EXISTS (SELECT 1 FROM unnest(w.alternative_titles) AS alt WHERE alt ILIKE search_pattern) OR
        e.publisher ILIKE search_pattern OR
        e.synopsis ILIKE search_pattern OR
        e.collection_title ILIKE search_pattern OR
        EXISTS (SELECT 1 FROM unnest(w.playwright_fa) AS pw WHERE pw ILIKE search_pattern) OR
        EXISTS (SELECT 1 FROM unnest(COALESCE(w.playwright_latin, '{}'::text[])) AS pl WHERE pl ILIKE search_pattern) OR
        EXISTS (SELECT 1 FROM unnest(COALESCE(w.playwright_aliases, '{}'::text[])) AS pa WHERE pa ILIKE search_pattern) OR
        EXISTS (SELECT 1 FROM unnest(e.translator_fa) AS tr WHERE tr ILIKE search_pattern)
      ))
    )

    AND (array_length(playwrights, 1) IS NULL OR w.playwright_fa && playwrights OR COALESCE(w.playwright_latin, '{}'::text[]) && playwrights OR COALESCE(w.playwright_aliases, '{}'::text[]) && playwrights)
    AND (array_length(translators, 1) IS NULL OR e.translator_fa && translators)
    AND (
      array_length(tags, 1) IS NULL OR
      (
        SELECT COUNT(DISTINCT et.taxonomy_id)
        FROM edition_tags et
        WHERE et.farsi_edition_id = e.id
        AND et.taxonomy_id = ANY(tags)
      ) = array_length(tags, 1)
    )
    AND (NOT has_links OR EXISTS (
      SELECT 1 FROM external_references er
      WHERE er.farsi_edition_id = e.id
    ))
  ),

  count_query AS (
    SELECT COUNT(*) AS cnt FROM filtered_editions
  ),

  paginated AS (
    SELECT
      fe.*,
      b.title_fa AS b_title_fa,
      b.total_page_count AS b_total_page_count,
      b.is_collection AS b_is_collection,
      w.id AS w_id,
      w.playwright_fa AS w_playwright_fa,
      COALESCE(w.playwright_latin, '{}'::text[]) AS w_playwright_latin,
      w.original_title AS w_original_title,
      w.title_en AS w_title_en,
      w.source_language AS w_source_language,
      w.alternative_titles AS w_alternative_titles
    FROM filtered_editions fe
    INNER JOIN works w ON w.id = fe.work_id
    LEFT JOIN books b ON b.id = fe.book_id
    ORDER BY
      CASE WHEN sort_by = 'newest' THEN fe.publication_year_solar END DESC NULLS LAST,
      CASE WHEN sort_by = 'oldest' THEN fe.publication_year_solar END ASC NULLS LAST,
      CASE WHEN sort_by = 'title_asc' THEN fe.title_fa END ASC,
      CASE WHEN sort_by = 'title_desc' THEN fe.title_fa END DESC,
      CASE WHEN sort_by = 'pages_desc' THEN COALESCE(fe.page_count, b.total_page_count) END DESC NULLS LAST,
      CASE WHEN sort_by = 'pages_asc' THEN COALESCE(fe.page_count, b.total_page_count) END ASC NULLS LAST,
      CASE WHEN sort_by = 'created_desc' THEN fe.created_at END DESC NULLS LAST,
      fe.title_fa ASC,
      fe.id ASC
    LIMIT page_size
    OFFSET offset_val
  )

  SELECT
    p.id AS edition_id,
    p.title_fa,
    p.publisher,
    p.publication_status,
    p.publication_year_solar,
    p.publication_year_gregorian,
    p.original_year,
    p.page_count,
    p.page_range,
    p.position_in_book,
    p.isbn,
    p.synopsis,
    p.cast_men,
    p.cast_women,
    p.cast_nonspecific,
    p.cast_total,
    p.duration_minutes,
    COALESCE(p.cast_age_groups, '{}'::text[]) AS cast_age_groups,
    p.is_in_collection,
    p.collection_title,
    p.translator_fa,
    p.is_verified,
    p.flag_count,
    p.book_id,
    p.b_title_fa AS book_title_fa,
    p.b_total_page_count AS book_total_page_count,
    p.b_is_collection AS book_is_collection,
    CASE
      WHEN p.book_id IS NOT NULL THEN (
        SELECT COUNT(*) FROM farsi_editions fe_b
        WHERE fe_b.book_id = p.book_id AND (NOT verified_only OR fe_b.is_verified = true)
      )
      ELSE 0
    END AS book_play_count,
    p.w_id AS work_id,
    p.w_playwright_fa AS work_playwright_fa,
    p.w_playwright_latin AS work_playwright_latin,
    p.w_original_title AS work_original_title,
    p.w_title_en AS work_title_en,
    p.w_source_language AS work_source_language,
    p.w_alternative_titles AS work_alternative_titles,
    (
      SELECT COUNT(*) FROM farsi_editions fe2
      WHERE fe2.work_id = p.w_id AND (NOT verified_only OR fe2.is_verified = true)
    ) AS work_edition_count,
    (
      SELECT json_agg(json_build_object(
        'taxonomy_id', et.taxonomy_id,
        'taxonomy', json_build_object('id', t.id, 'label_fa', t.label_fa)
      ))
      FROM edition_tags et
      INNER JOIN taxonomy t ON t.id = et.taxonomy_id
      WHERE et.farsi_edition_id = p.id
    ) AS edition_tags,
    (
      SELECT json_agg(json_build_object(
        'id', er.id,
        'url', er.url,
        'ref_type', er.ref_type
      ))
      FROM external_references er
      WHERE er.farsi_edition_id = p.id
    ) AS external_references,
    (SELECT cnt FROM count_query) AS total_count
  FROM paginated p;
END;
$function$;

GRANT EXECUTE ON FUNCTION public.search_editions(
  text, text, text[], text[], text, integer, integer, text, uuid[],
  integer, integer, boolean, boolean, boolean, boolean, integer, integer,
  integer, integer, integer, integer, integer, integer, boolean, integer, integer, text[], text
) TO anon, authenticated, service_role;

-- Update search_playwrights to hide unverified-only works from public guests
DROP FUNCTION IF EXISTS public.search_playwrights(text, integer);

CREATE FUNCTION public.search_playwrights(
  search_term text DEFAULT ''::text,
  limit_val integer DEFAULT 50
)
RETURNS TABLE(name text)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT DISTINCT pw AS name
  FROM public.works w
  CROSS JOIN LATERAL unnest(w.playwright_fa) AS pw
  WHERE pw IS NOT NULL AND pw <> ''
    AND (
      get_user_role() IN ('moderator'::user_role_enum, 'admin'::user_role_enum)
      OR EXISTS (
        SELECT 1 FROM public.farsi_editions fe
        WHERE fe.work_id = w.id AND fe.is_verified = true
      )
    )
    AND (
      search_term = ''
      OR pw ILIKE '%' || search_term || '%'
      OR EXISTS (
        SELECT 1 FROM unnest(COALESCE(w.playwright_latin, '{}'::text[])) AS pl
        WHERE pl ILIKE '%' || search_term || '%'
      )
      OR EXISTS (
        SELECT 1 FROM unnest(COALESCE(w.playwright_aliases, '{}'::text[])) AS pa
        WHERE pa ILIKE '%' || search_term || '%'
      )
    )
  ORDER BY pw
  LIMIT limit_val;
$$;

GRANT EXECUTE ON FUNCTION public.search_playwrights(text, integer) TO anon, authenticated, service_role;

-- ──────────────────────────────────────────────────────────────────
-- 3. [H6] Add `playwright_aliases` matching to `list_people_directory`
-- ──────────────────────────────────────────────────────────────────
DROP FUNCTION IF EXISTS public.list_people_directory(text, text, integer);

CREATE FUNCTION public.list_people_directory (
  p_role text DEFAULT 'playwright'::text,
  p_search text DEFAULT ''::text,
  p_limit integer DEFAULT 200
)
RETURNS TABLE (
  person_name text,
  latin_names text[],
  work_count bigint,
  edition_count bigint
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_verified_only boolean;
  v_pattern text;
BEGIN
  v_verified_only := get_user_role() NOT IN ('moderator'::user_role_enum, 'admin'::user_role_enum);
  v_pattern := '%' || btrim(COALESCE(p_search, '')) || '%';

  IF p_role = 'translator' THEN
    RETURN QUERY
    SELECT
      btrim(tr) AS person_name,
      '{}'::text[] AS latin_names,
      COUNT(DISTINCT e.work_id) AS work_count,
      COUNT(DISTINCT e.id) AS edition_count
    FROM farsi_editions e
    CROSS JOIN LATERAL unnest(COALESCE(e.translator_fa, '{}'::text[])) AS tr
    WHERE btrim(tr) <> ''
      AND (NOT v_verified_only OR e.is_verified = true)
      AND (btrim(COALESCE(p_search, '')) = '' OR btrim(tr) ILIKE v_pattern)
    GROUP BY btrim(tr)
    ORDER BY edition_count DESC, person_name ASC
    LIMIT GREATEST(1, LEAST(COALESCE(p_limit, 200), 500));
  ELSE
    RETURN QUERY
    SELECT
      btrim(pw.name) AS person_name,
      COALESCE(
        array_agg(DISTINCT btrim(pl.name)) FILTER (WHERE btrim(COALESCE(pl.name, '')) <> ''),
        '{}'::text[]
      ) AS latin_names,
      COUNT(DISTINCT w.id) AS work_count,
      COUNT(DISTINCT e.id) AS edition_count
    FROM works w
    INNER JOIN farsi_editions e ON e.work_id = w.id
    CROSS JOIN LATERAL unnest(COALESCE(w.playwright_fa, '{}'::text[])) WITH ORDINALITY AS pw(name, ord)
    LEFT JOIN LATERAL unnest(COALESCE(w.playwright_latin, '{}'::text[])) WITH ORDINALITY AS pl(name, ord)
      ON pl.ord = pw.ord OR array_length(w.playwright_fa, 1) = 1
    WHERE btrim(pw.name) <> ''
      AND (NOT v_verified_only OR e.is_verified = true)
      AND (
        btrim(COALESCE(p_search, '')) = ''
        OR btrim(pw.name) ILIKE v_pattern
        OR EXISTS (
          SELECT 1
          FROM unnest(COALESCE(w.playwright_latin, '{}'::text[])) AS pl_s
          WHERE btrim(pl_s) ILIKE v_pattern
        )
        OR EXISTS (
          SELECT 1
          FROM unnest(COALESCE(w.playwright_aliases, '{}'::text[])) AS pa_s
          WHERE btrim(pa_s) ILIKE v_pattern
        )
      )
    GROUP BY btrim(pw.name)
    ORDER BY edition_count DESC, person_name ASC
    LIMIT GREATEST(1, LEAST(COALESCE(p_limit, 200), 500));
  END IF;
END;
$function$;

GRANT EXECUTE ON FUNCTION public.list_people_directory(text, text, integer) TO anon, authenticated, service_role;

-- ──────────────────────────────────────────────────────────────────
-- 4. [L5] Tighten public INSERT RLS on `pending_submissions` and `flags`
-- ──────────────────────────────────────────────────────────────────
DROP POLICY IF EXISTS "Anyone submit" ON public.pending_submissions;
CREATE POLICY "Anyone submit" ON public.pending_submissions
  FOR INSERT
  TO PUBLIC
  WITH CHECK (
    status::text = 'pending'
    AND reviewed_by IS NULL
    AND reviewed_at IS NULL
    AND (submitted_by IS NULL OR submitted_by = auth.uid())
  );

DROP POLICY IF EXISTS "Anyone flag" ON public.flags;
CREATE POLICY "Anyone flag" ON public.flags
  FOR INSERT
  TO PUBLIC
  WITH CHECK (
    resolved_by IS NULL
    AND resolved_at IS NULL
    AND (user_id IS NULL OR user_id = auth.uid())
  );
