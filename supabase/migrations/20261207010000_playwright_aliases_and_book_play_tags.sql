-- ══════════════════════════════════════════════════════════════════
-- 1. Add `works.playwright_aliases` for variant Persian spellings
--    and update search RPCs to match canonical + alias spellings.
-- 2. Include `tags` (taxonomy label_fa[]) in `search_books` and
--    `get_book_detail` plays JSON for inline play previews.
-- 3. Standardize foreign playwright Persian spellings per NLAI +
--    accurate pronunciation, preserving all variants in aliases.
-- ══════════════════════════════════════════════════════════════════

ALTER TABLE public.works
  ADD COLUMN IF NOT EXISTS playwright_aliases text[] DEFAULT '{}'::text[];

CREATE INDEX IF NOT EXISTS idx_works_playwright_aliases
  ON public.works USING gin (playwright_aliases);

-- Update trg_normalize_works to also normalize playwright_aliases
CREATE OR REPLACE FUNCTION public.trg_normalize_works() RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'public'
AS $$
BEGIN
  IF NEW.original_title IS NOT NULL THEN
    NEW.original_title := NULLIF(btrim(regexp_replace(normalize_farsi_text(NEW.original_title), ' {2,}', ' ', 'g')), '');
  END IF;
  IF NEW.title_en IS NOT NULL THEN
    NEW.title_en := NULLIF(btrim(regexp_replace(NEW.title_en, ' {2,}', ' ', 'g')), '');
  END IF;
  IF NEW.playwright_fa IS NOT NULL THEN
    NEW.playwright_fa := COALESCE(
      (SELECT array_agg(v) FROM (
        SELECT normalize_farsi_text(x) AS v FROM unnest(NEW.playwright_fa) AS x
      ) s WHERE v IS NOT NULL AND v <> ''),
      '{}'::text[]
    );
  END IF;
  IF NEW.playwright_latin IS NOT NULL THEN
    NEW.playwright_latin := COALESCE(
      (SELECT array_agg(v) FROM (
        SELECT NULLIF(btrim(regexp_replace(x, ' {2,}', ' ', 'g')), '') AS v
        FROM unnest(NEW.playwright_latin) AS x
      ) s WHERE v IS NOT NULL),
      '{}'::text[]
    );
  END IF;
  IF NEW.playwright_aliases IS NOT NULL THEN
    NEW.playwright_aliases := COALESCE(
      (SELECT array_agg(DISTINCT v) FROM (
        SELECT normalize_farsi_text(x) AS v FROM unnest(NEW.playwright_aliases) AS x
      ) s WHERE v IS NOT NULL AND v <> ''),
      '{}'::text[]
    );
  END IF;
  IF NEW.alternative_titles IS NOT NULL THEN
    NEW.alternative_titles := COALESCE(
      (SELECT array_agg(v) FROM (
        SELECT normalize_farsi_text(x) AS v FROM unnest(NEW.alternative_titles) AS x
      ) s WHERE v IS NOT NULL AND v <> ''),
      '{}'::text[]
    );
  END IF;
  RETURN NEW;
END;
$$;

-- ──────────────────────────────────────────────────────────────────
-- Update `search_playwrights` to also match `playwright_aliases`
-- and return the canonical `playwright_fa` names
-- ──────────────────────────────────────────────────────────────────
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
-- Update `search_editions` to match `playwright_aliases`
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
-- Update `search_books` & `get_book_detail` to:
--   1. Match `w.playwright_aliases` in search
--   2. Include `tags` (string[]) in each play summary JSON
-- ──────────────────────────────────────────────────────────────────
DROP FUNCTION IF EXISTS public.search_books(
  text, text, text[], text[], text, integer, integer, text, boolean, boolean, integer, integer
);

CREATE FUNCTION public.search_books (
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
      AND (array_length(playwrights, 1) IS NULL OR w.playwright_fa && playwrights OR COALESCE(w.playwright_latin, '{}'::text[]) && playwrights OR COALESCE(w.playwright_aliases, '{}'::text[]) && playwrights)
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
          EXISTS (SELECT 1 FROM unnest(COALESCE(w.playwright_latin, '{}'::text[])) AS pl WHERE pl ILIKE search_pattern) OR
          EXISTS (SELECT 1 FROM unnest(COALESCE(w.playwright_aliases, '{}'::text[])) AS pa WHERE pa ILIKE search_pattern)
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
          EXISTS (SELECT 1 FROM unnest(COALESCE(w.playwright_aliases, '{}'::text[])) AS pa WHERE pa ILIKE search_pattern) OR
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
            'tags', COALESCE((
              SELECT array_agg(t.label_fa ORDER BY t.label_fa)
              FROM edition_tags et
              INNER JOIN taxonomy t ON t.id = et.taxonomy_id
              WHERE et.farsi_edition_id = fe.id
            ), '{}'::text[]),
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

DROP FUNCTION IF EXISTS public.get_book_detail(uuid);

CREATE FUNCTION public.get_book_detail (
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
            'tags', COALESCE((
              SELECT array_agg(t.label_fa ORDER BY t.label_fa)
              FROM edition_tags et
              INNER JOIN taxonomy t ON t.id = et.taxonomy_id
              WHERE et.farsi_edition_id = fe.id
            ), '{}'::text[]),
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

-- ──────────────────────────────────────────────────────────────────
-- 4. Standardize Foreign Playwright Names & Populate `playwright_aliases`
-- ──────────────────────────────────────────────────────────────────
DO $$
DECLARE
  m record;
BEGIN
  FOR m IN
    SELECT * FROM (VALUES
      ('تام استوپارد', 'تام استاپارد', ARRAY['تام استوپارد']::text[]),
      ('سام شپارد', 'سام شپرد', ARRAY['سام شپارد', 'سم شپرد']::text[]),
      ('سم شپرد', 'سام شپرد', ARRAY['سام شپارد', 'سم شپرد']::text[]),
      ('موریس ماترلینک', 'موریس مترلینک', ARRAY['موریس ماترلینک', 'موریس مترلینگ']::text[]),
      ('لویی کلافرت', 'لویی کالافرت', ARRAY['لویی کلافرت', 'لوئی کالافرت']::text[]),
      ('آدم رپ', 'آدام رپ', ARRAY['آدم رپ']::text[]),
      ('الن بیتس', 'آلن بیتس', ARRAY['الن بیتس']::text[]),
      ('اریک جنسون', 'اریک جنسن', ARRAY['اریک جنسون']::text[]),
      ('سایمن لوی', 'سایمون لوی', ARRAY['سایمن لوی']::text[]),
      ('آنتوان چخوف', 'آنتون چخوف', ARRAY['آنتوان چخوف']::text[]),
      ('ائوریپیدس', 'اوریپید', ARRAY['ائوریپیدس']::text[]),
      ('آلکساندر سرگییویچ پوشکین', 'الکساندر پوشکین', ARRAY['آلکساندر سرگییویچ پوشکین', 'آلکساندر پوشکین', 'الکساندر سرگییویچ پوشکین']::text[]),
      ('نیکلای واسیلیویچ گوگول', 'نیکلای گوگول', ARRAY['نیکلای واسیلیویچ گوگول']::text[]),
      ('اریک-امانوئل اشمیت', 'اریک امانوئل اشمیت', ARRAY['اریک-امانوئل اشمیت']::text[]),
      ('برنار-ماری کلتس', 'برنار ماری کلتس', ARRAY['برنار-ماری کلتس']::text[]),
      ('ژان-پیر بکری', 'ژان پیر بکری', ARRAY['ژان-پیر بکری']::text[]),
      ('ژان-لوک لاگارس', 'ژان لوک لاگارس', ARRAY['ژان-لوک لاگارس']::text[]),
      ('ژان-کلود کریر', 'ژان کلود کری‌یر', ARRAY['ژان-کلود کریر', 'ژان کلود کریر', 'ژان-کلود کاریر', 'ژان کلود کاریر']::text[]),
      ('هانری مسکونیک', 'هانری مشونیک', ARRAY['هانری مسکونیک']::text[]),
      ('نوران دیوید کالیس', 'نوران داوید کالیس', ARRAY['نوران دیوید کالیس']::text[]),
      ('یاکووس کامبانلیس', 'ایاکووس کامپانلیس', ARRAY['یاکووس کامبانلیس', 'یاکووس کامپانلیس']::text[]),
      ('استفن بلبر', 'استیون بلبر', ARRAY['استفن بلبر']::text[]),
      ('کترین واینر', 'کاترین واینر', ARRAY['کترین واینر']::text[]),
      ('سرژی بلبل', 'سرژی بلبل', ARRAY['سرخی بلبل']::text[]),
      ('ماریوو', 'ماریوو', ARRAY['پیر دو ماریوو', 'پیر ماریوو']::text[]),
      ('استیون آدلی گرگس', 'استیون آدلی گرگس', ARRAY['استیون ادلی گوایرگس']::text[])
    ) AS t(old_name, new_name, aliases)
  LOOP
    UPDATE public.works w
    SET
      playwright_fa = CASE
        WHEN m.old_name = m.new_name THEN w.playwright_fa
        ELSE array_replace(w.playwright_fa, m.old_name, m.new_name)
      END,
      playwright_aliases = COALESCE(w.playwright_aliases, '{}'::text[]) || m.aliases
    WHERE m.old_name = ANY(w.playwright_fa);
  END LOOP;
END $$;
