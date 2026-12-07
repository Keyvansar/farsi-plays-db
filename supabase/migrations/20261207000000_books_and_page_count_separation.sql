-- ══════════════════════════════════════════════════════════════════
-- Books vs. Plays Separation & Unambiguous Page Count Architecture
--   1. Create `public.books` with explicit `total_page_count` (book pages)
--      separate from `farsi_editions.page_count` (individual play pages).
--   2. Link `farsi_editions.book_id -> books.id`, plus `position_in_book`
--      and `page_range`.
--   3. Backfill `books` from existing `farsi_editions` and disambiguate
--      collection total pages vs. individual play pages.
--   4. Update `get_edition_full` & `search_editions` to return book fields.
--   5. Add `search_books` & `get_book_detail` RPCs.
-- ══════════════════════════════════════════════════════════════════

CREATE TABLE IF NOT EXISTS public.books (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title_fa text NOT NULL,
  publisher text,
  isbn text,
  publication_year_solar integer,
  publication_year_gregorian integer,
  total_page_count integer CHECK (total_page_count IS NULL OR total_page_count > 0),
  is_collection boolean NOT NULL DEFAULT false,
  publication_status text NOT NULL DEFAULT 'published',
  format text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

COMMENT ON TABLE public.books IS
  'Physical or digital book containers. A book contains one play (single-play book) or multiple plays (collection/anthology).';
COMMENT ON COLUMN public.books.total_page_count IS
  'Total page count of the physical book (distinct from farsi_editions.page_count which is an individual play''s own page count).';

CREATE INDEX IF NOT EXISTS idx_books_publisher ON public.books USING btree (publisher);
CREATE INDEX IF NOT EXISTS idx_books_isbn ON public.books USING btree (isbn);
CREATE INDEX IF NOT EXISTS idx_books_title_fa ON public.books USING btree (title_fa);
CREATE INDEX IF NOT EXISTS idx_books_is_collection ON public.books USING btree (is_collection);

-- Normalization trigger for books
CREATE OR REPLACE FUNCTION public.trg_normalize_books() RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'public'
AS $$
BEGIN
  NEW.title_fa := COALESCE(normalize_farsi_text(NEW.title_fa), btrim(NEW.title_fa));
  NEW.publisher := normalize_farsi_text(NEW.publisher);
  IF NEW.isbn IS NOT NULL THEN
    NEW.isbn := NULLIF(btrim(NEW.isbn), '');
  END IF;
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS normalize_books_before_write ON public.books;
CREATE TRIGGER normalize_books_before_write
  BEFORE INSERT OR UPDATE ON public.books
  FOR EACH ROW
  EXECUTE FUNCTION public.trg_normalize_books();

-- Add book link & play-in-book location columns to farsi_editions BEFORE policies reference book_id
ALTER TABLE public.farsi_editions
  ADD COLUMN IF NOT EXISTS book_id uuid REFERENCES public.books(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS position_in_book smallint,
  ADD COLUMN IF NOT EXISTS page_range text;

COMMENT ON COLUMN public.farsi_editions.page_count IS
  'Page count of this individual play alone. For plays inside a collection where only the whole book''s page count is known, this is NULL and books.total_page_count holds the book''s total pages.';
COMMENT ON COLUMN public.farsi_editions.page_range IS
  'Optional page span of this play inside a collection book (e.g. 15-64).';
COMMENT ON COLUMN public.farsi_editions.position_in_book IS
  '1-based order of this play within its parent book.';

CREATE INDEX IF NOT EXISTS idx_farsi_editions_book_id
  ON public.farsi_editions USING btree (book_id);

-- Row Level Security for books
ALTER TABLE public.books ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Books are publicly viewable" ON public.books;
CREATE POLICY "Books are publicly viewable"
  ON public.books
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.farsi_editions fe
      WHERE fe.book_id = books.id AND fe.is_verified = true
    )
    OR get_user_role() IN ('moderator'::user_role_enum, 'admin'::user_role_enum)
  );

DROP POLICY IF EXISTS "Moderators can manage books" ON public.books;
CREATE POLICY "Moderators can manage books"
  ON public.books
  FOR ALL
  USING (get_user_role() IN ('moderator'::user_role_enum, 'admin'::user_role_enum))
  WITH CHECK (get_user_role() IN ('moderator'::user_role_enum, 'admin'::user_role_enum));

-- ──────────────────────────────────────────────────────────────────
-- 2. Backfill `books` from existing `farsi_editions` & disambiguate page_count
-- ──────────────────────────────────────────────────────────────────
DO $$
DECLARE
  rec record;
  new_book_id uuid;
  computed_total_pages integer;
  should_clear_play_pages boolean;
BEGIN
  FOR rec IN
    WITH grouped AS (
      SELECT
        CASE
          WHEN e.isbn IS NOT NULL AND btrim(e.isbn) <> '' THEN
            'isbn:' || lower(regexp_replace(e.isbn, '[^0-9xX]', '', 'g'))
          WHEN e.is_in_collection = true AND e.collection_title IS NOT NULL AND btrim(e.collection_title) <> '' THEN
            'coll:' || COALESCE(btrim(e.publisher), '') || '||' || btrim(e.collection_title)
          ELSE
            'ed:' || e.id::text
        END AS group_key,
        e.id AS edition_id,
        e.title_fa,
        e.publisher,
        e.isbn,
        e.publication_year_solar,
        e.publication_year_gregorian,
        e.page_count,
        e.is_in_collection,
        e.collection_title,
        e.publication_status,
        e.created_at
      FROM public.farsi_editions e
      WHERE e.book_id IS NULL
    )
    SELECT
      group_key,
      array_agg(edition_id ORDER BY created_at, edition_id) AS edition_ids,
      COALESCE(
        MAX(CASE WHEN is_in_collection AND collection_title IS NOT NULL THEN collection_title END),
        MIN(title_fa)
      ) AS book_title,
      MAX(publisher) AS publisher,
      MAX(NULLIF(btrim(isbn), '')) AS isbn,
      MAX(publication_year_solar) AS pub_year_solar,
      MAX(publication_year_gregorian) AS pub_year_gregorian,
      (bool_or(is_in_collection) OR count(*) > 1) AS is_collection,
      MAX(publication_status) AS publication_status,
      count(*) AS play_count,
      count(DISTINCT page_count) FILTER (WHERE page_count IS NOT NULL) AS distinct_page_counts,
      MAX(page_count) AS max_page_count,
      MIN(page_count) AS min_page_count
    FROM grouped
    GROUP BY group_key
  LOOP
    should_clear_play_pages := false;

    IF NOT rec.is_collection THEN
      -- Single-play book: total_page_count equals the play's page_count
      computed_total_pages := rec.max_page_count;
    ELSIF rec.isbn = '978-622-06-0303-0' THEN
      -- Special known Nashr-e Ney book: «بچه و این‌جا کجاست؟» (89 total pages; individual plays 55 & 32)
      computed_total_pages := 89;
      should_clear_play_pages := false;
    ELSIF rec.play_count > 1 AND rec.distinct_page_counts = 1 AND rec.max_page_count IS NOT NULL THEN
      -- Every play in this collection had the book's total page count copied onto it:
      -- move that number cleanly to books.total_page_count and clear farsi_editions.page_count.
      computed_total_pages := rec.max_page_count;
      should_clear_play_pages := true;
    ELSE
      -- Older collection where individual plays have their own distinct page counts;
      -- total book pages (including frontmatter) is unknown, so keep individual play counts intact.
      computed_total_pages := NULL;
    END IF;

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
      rec.book_title,
      rec.publisher,
      rec.isbn,
      rec.pub_year_solar,
      rec.pub_year_gregorian,
      computed_total_pages,
      rec.is_collection,
      COALESCE(rec.publication_status, 'published')
    )
    RETURNING id INTO new_book_id;

    UPDATE public.farsi_editions fe
    SET
      book_id = new_book_id,
      position_in_book = idx.pos::smallint,
      page_count = CASE WHEN should_clear_play_pages THEN NULL ELSE fe.page_count END
    FROM unnest(rec.edition_ids) WITH ORDINALITY AS idx(ed_id, pos)
    WHERE fe.id = idx.ed_id;
  END LOOP;
END $$;

-- ──────────────────────────────────────────────────────────────────
-- 3. Update `get_edition_full` to include book fields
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
BEGIN
  IF get_user_role() NOT IN ('moderator'::user_role_enum, 'admin'::user_role_enum)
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
    CASE WHEN b.id IS NOT NULL THEN (SELECT COUNT(*) FROM farsi_editions fe_b WHERE fe_b.book_id = b.id) ELSE 0 END AS book_play_count,
    w.id AS work_id,
    w.playwright_fa AS work_playwright_fa,
    COALESCE(w.playwright_latin, '{}'::text[]) AS work_playwright_latin,
    w.original_title AS work_original_title,
    w.title_en AS work_title_en,
    w.source_language AS work_source_language,
    w.alternative_titles AS work_alternative_titles,
    (SELECT COUNT(*) FROM farsi_editions fe2 WHERE fe2.work_id = w.id) AS work_edition_count,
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

-- ──────────────────────────────────────────────────────────────────
-- 4. Update `search_editions` to return book fields
-- ──────────────────────────────────────────────────────────────────
DROP FUNCTION IF EXISTS public.search_editions(
  text, text, text[], text[], text, integer, integer, text, uuid[],
  integer, integer, boolean, boolean, boolean, boolean, integer, integer,
  integer, integer, integer, integer, integer, integer, boolean, integer, integer, text[]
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
  age_groups text[] DEFAULT '{}'::text[]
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
        EXISTS (SELECT 1 FROM unnest(COALESCE(w.playwright_latin, '{}'::text[])) AS pl WHERE pl ILIKE search_pattern)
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
        EXISTS (SELECT 1 FROM unnest(e.translator_fa) AS tr WHERE tr ILIKE search_pattern)
      ))
    )

    AND (array_length(playwrights, 1) IS NULL OR w.playwright_fa && playwrights OR COALESCE(w.playwright_latin, '{}'::text[]) && playwrights)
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
    ORDER BY fe.publication_year_solar DESC NULLS LAST, fe.created_at DESC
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
    CASE WHEN p.book_id IS NOT NULL THEN (SELECT COUNT(*) FROM farsi_editions fe_b WHERE fe_b.book_id = p.book_id) ELSE 0 END AS book_play_count,
    p.w_id AS work_id,
    p.w_playwright_fa AS work_playwright_fa,
    p.w_playwright_latin AS work_playwright_latin,
    p.w_original_title AS work_original_title,
    p.w_title_en AS work_title_en,
    p.w_source_language AS work_source_language,
    p.w_alternative_titles AS work_alternative_titles,
    (SELECT COUNT(*) FROM farsi_editions fe2 WHERE fe2.work_id = p.w_id) AS work_edition_count,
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
  integer, integer, integer, integer, integer, integer, boolean, integer, integer, text[]
) TO anon, authenticated, service_role;

-- ──────────────────────────────────────────────────────────────────
-- 5. New RPCs: `search_books` & `get_book_detail`
-- ──────────────────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.search_books (
  search_term text DEFAULT ''::text,
  search_scope text DEFAULT 'all'::text,
  playwrights text[] DEFAULT '{}'::text[],
  translators text[] DEFAULT '{}'::text[],
  source_type text DEFAULT 'all'::text,
  year_min integer DEFAULT NULL::integer,
  year_max integer DEFAULT NULL::integer,
  status text DEFAULT 'all'::text,
  collection_only boolean DEFAULT false,
  verified_only boolean DEFAULT false,
  page_number integer DEFAULT 1,
  page_size integer DEFAULT 20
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
  play_count bigint,
  playwrights_fa text[],
  translators_fa text[],
  plays json,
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
  WITH matching_books AS (
    SELECT DISTINCT b.*
    FROM books b
    INNER JOIN farsi_editions e ON e.book_id = b.id
    INNER JOIN works w ON w.id = e.work_id
    WHERE (NOT verified_only OR e.is_verified = true)
      AND (NOT collection_only OR b.is_collection = true)
      AND (status = 'all' OR b.publication_status = status)
      AND (year_min IS NULL OR b.publication_year_solar >= year_min)
      AND (year_max IS NULL OR b.publication_year_solar <= year_max)
      AND (source_type = 'all' OR
           (source_type = 'fa' AND w.source_language = 'fa') OR
           (source_type = 'translated' AND w.source_language != 'fa'))
      AND (array_length(playwrights, 1) IS NULL OR w.playwright_fa && playwrights OR COALESCE(w.playwright_latin, '{}'::text[]) && playwrights)
      AND (array_length(translators, 1) IS NULL OR e.translator_fa && translators)
      AND (
        search_term = '' OR
        (search_scope = 'title' AND (
          b.title_fa ILIKE search_pattern OR
          e.title_fa ILIKE search_pattern OR
          w.original_title ILIKE search_pattern OR
          w.title_en ILIKE search_pattern
        )) OR
        (search_scope = 'publisher' AND b.publisher ILIKE search_pattern) OR
        (search_scope = 'author' AND (
          EXISTS (SELECT 1 FROM unnest(w.playwright_fa) AS pw WHERE pw ILIKE search_pattern) OR
          EXISTS (SELECT 1 FROM unnest(COALESCE(w.playwright_latin, '{}'::text[])) AS pl WHERE pl ILIKE search_pattern)
        )) OR
        (search_scope = 'translator' AND EXISTS (
          SELECT 1 FROM unnest(e.translator_fa) AS tr WHERE tr ILIKE search_pattern
        )) OR
        (search_scope = 'synopsis' AND e.synopsis ILIKE search_pattern) OR
        (search_scope = 'all' AND (
          b.title_fa ILIKE search_pattern OR
          b.publisher ILIKE search_pattern OR
          b.isbn ILIKE search_pattern OR
          e.title_fa ILIKE search_pattern OR
          w.original_title ILIKE search_pattern OR
          w.title_en ILIKE search_pattern OR
          EXISTS (SELECT 1 FROM unnest(w.playwright_fa) AS pw WHERE pw ILIKE search_pattern) OR
          EXISTS (SELECT 1 FROM unnest(COALESCE(w.playwright_latin, '{}'::text[])) AS pl WHERE pl ILIKE search_pattern) OR
          EXISTS (SELECT 1 FROM unnest(e.translator_fa) AS tr WHERE tr ILIKE search_pattern)
        ))
      )
  ),
  count_q AS (
    SELECT COUNT(*) AS cnt FROM matching_books
  ),
  paginated AS (
    SELECT mb.*
    FROM matching_books mb
    ORDER BY mb.is_collection DESC, mb.publication_year_solar DESC NULLS LAST, mb.created_at DESC
    LIMIT page_size
    OFFSET offset_val
  )
  SELECT
    p.id AS book_id,
    p.title_fa,
    p.publisher,
    p.isbn,
    p.publication_year_solar,
    p.publication_year_gregorian,
    p.total_page_count,
    p.is_collection,
    p.publication_status,
    (SELECT COUNT(*) FROM farsi_editions fe WHERE fe.book_id = p.id AND (NOT verified_only OR fe.is_verified = true)) AS play_count,
    COALESCE(
      (
        SELECT array_agg(DISTINCT pw)
        FROM farsi_editions fe
        INNER JOIN works w ON w.id = fe.work_id
        CROSS JOIN LATERAL unnest(w.playwright_fa) AS pw
        WHERE fe.book_id = p.id AND (NOT verified_only OR fe.is_verified = true)
      ),
      '{}'::text[]
    ) AS playwrights_fa,
    COALESCE(
      (
        SELECT array_agg(DISTINCT tr)
        FROM farsi_editions fe
        CROSS JOIN LATERAL unnest(fe.translator_fa) AS tr
        WHERE fe.book_id = p.id AND (NOT verified_only OR fe.is_verified = true)
      ),
      '{}'::text[]
    ) AS translators_fa,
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
            'translator_fa', fe.translator_fa,
            'page_count', fe.page_count,
            'page_range', fe.page_range,
            'position_in_book', fe.position_in_book,
            'cast_total', fe.cast_total,
            'is_verified', fe.is_verified
          )
          ORDER BY fe.position_in_book NULLS LAST, fe.title_fa
        )
        FROM farsi_editions fe
        INNER JOIN works w ON w.id = fe.work_id
        WHERE fe.book_id = p.id AND (NOT verified_only OR fe.is_verified = true)
      ),
      '[]'::json
    ) AS plays,
    (SELECT cnt FROM count_q) AS total_count
  FROM paginated p;
END;
$function$;

GRANT EXECUTE ON FUNCTION public.search_books(
  text, text, text[], text[], text, integer, integer, text, boolean, boolean, integer, integer
) TO anon, authenticated, service_role;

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
  is_mod := get_user_role() IN ('moderator'::user_role_enum, 'admin'::user_role_enum);

  IF NOT is_mod AND NOT EXISTS (
    SELECT 1 FROM farsi_editions fe WHERE fe.book_id = p_book_id AND fe.is_verified = true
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
            'is_verified', fe.is_verified
          )
          ORDER BY fe.position_in_book NULLS LAST, fe.title_fa
        )
        FROM farsi_editions fe
        INNER JOIN works w ON w.id = fe.work_id
        WHERE fe.book_id = b.id AND (is_mod OR fe.is_verified = true)
      ),
      '[]'::json
    ) AS plays,
    COALESCE(
      (
        SELECT json_agg(DISTINCT jsonb_build_object('url', er.url, 'ref_type', er.ref_type))
        FROM external_references er
        INNER JOIN farsi_editions fe ON fe.id = er.farsi_edition_id
        WHERE fe.book_id = b.id AND (is_mod OR fe.is_verified = true)
      ),
      '[]'::json
    ) AS external_references
  FROM books b
  WHERE b.id = p_book_id;
END;
$function$;

GRANT EXECUTE ON FUNCTION public.get_book_detail(uuid) TO anon, authenticated, service_role;
