-- ══════════════════════════════════════════════════════════════════
-- Separate Solar Hijri vs Gregorian writing years explicitly via
-- `works.written_year_calendar` and `farsi_editions.original_year_calendar`.
-- Values: 'solar' (خورشیدی / ه‍.ش) | 'gregorian' (میلادی / پیش از میلاد when year < 0).
-- ══════════════════════════════════════════════════════════════════

ALTER TABLE public.works
  ADD COLUMN IF NOT EXISTS written_year_calendar text;

ALTER TABLE public.works
  DROP CONSTRAINT IF EXISTS works_written_year_calendar_check;

ALTER TABLE public.works
  ADD CONSTRAINT works_written_year_calendar_check
  CHECK (written_year_calendar IS NULL OR written_year_calendar IN ('solar', 'gregorian'));

ALTER TABLE public.farsi_editions
  ADD COLUMN IF NOT EXISTS original_year_calendar text;

ALTER TABLE public.farsi_editions
  DROP CONSTRAINT IF EXISTS farsi_editions_original_year_calendar_check;

ALTER TABLE public.farsi_editions
  ADD CONSTRAINT farsi_editions_original_year_calendar_check
  CHECK (original_year_calendar IS NULL OR original_year_calendar IN ('solar', 'gregorian'));

-- Backfill calendar explicitly on existing rows
UPDATE public.works
SET written_year_calendar = CASE
  WHEN source_language = 'fa' AND written_year BETWEEN 1000 AND 1550 THEN 'solar'
  ELSE 'gregorian'
END
WHERE written_year IS NOT NULL
  AND written_year_calendar IS NULL;

UPDATE public.farsi_editions fe
SET original_year_calendar = w.written_year_calendar
FROM public.works w
WHERE fe.work_id = w.id
  AND w.written_year_calendar IS NOT NULL
  AND fe.original_year_calendar IS DISTINCT FROM w.written_year_calendar;

-- Update bidirectional sync triggers to keep calendar synced too
CREATE OR REPLACE FUNCTION public.trg_sync_work_written_year_to_editions() RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  IF NEW.written_year IS DISTINCT FROM OLD.written_year
     OR NEW.written_year_calendar IS DISTINCT FROM OLD.written_year_calendar
  THEN
    UPDATE public.farsi_editions
    SET
      original_year = NEW.written_year,
      original_year_calendar = CASE
        WHEN NEW.written_year IS NULL THEN NULL
        ELSE COALESCE(NEW.written_year_calendar, CASE WHEN NEW.source_language = 'fa' AND NEW.written_year BETWEEN 1000 AND 1550 THEN 'solar' ELSE 'gregorian' END)
      END
    WHERE work_id = NEW.id
      AND (
        original_year IS DISTINCT FROM NEW.written_year
        OR original_year_calendar IS DISTINCT FROM NEW.written_year_calendar
      );
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS sync_work_written_year_to_editions ON public.works;
CREATE TRIGGER sync_work_written_year_to_editions
  AFTER UPDATE OF written_year, written_year_calendar ON public.works
  FOR EACH ROW
  EXECUTE FUNCTION public.trg_sync_work_written_year_to_editions();

CREATE OR REPLACE FUNCTION public.trg_sync_edition_original_year_to_work() RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_work_year integer;
  v_work_cal text;
  v_work_lang text;
  v_effective_cal text;
BEGIN
  IF NEW.work_id IS NOT NULL THEN
    SELECT written_year, written_year_calendar, source_language
    INTO v_work_year, v_work_cal, v_work_lang
    FROM public.works
    WHERE id = NEW.work_id;
  END IF;

  IF NEW.original_year IS NOT NULL THEN
    v_effective_cal := CASE
      WHEN NEW.original_year < 0 THEN 'gregorian'
      WHEN NEW.original_year_calendar IN ('solar', 'gregorian') THEN NEW.original_year_calendar
      WHEN v_work_lang = 'fa' AND NEW.original_year BETWEEN 1000 AND 1550 THEN 'solar'
      ELSE 'gregorian'
    END;
    NEW.original_year_calendar := v_effective_cal;
  ELSE
    NEW.original_year_calendar := NULL;
  END IF;

  IF TG_OP = 'INSERT' THEN
    IF NEW.original_year IS NULL AND v_work_year IS NOT NULL THEN
      NEW.original_year := v_work_year;
      NEW.original_year_calendar := v_work_cal;
    ELSIF NEW.original_year IS NOT NULL AND NEW.work_id IS NOT NULL THEN
      UPDATE public.works
      SET
        written_year = NEW.original_year,
        written_year_calendar = NEW.original_year_calendar
      WHERE id = NEW.work_id
        AND written_year IS NULL;
    END IF;
    RETURN NEW;
  END IF;

  IF TG_OP = 'UPDATE'
     AND (NEW.original_year IS DISTINCT FROM OLD.original_year OR NEW.original_year_calendar IS DISTINCT FROM OLD.original_year_calendar)
     AND NEW.work_id IS NOT NULL
  THEN
    UPDATE public.works
    SET
      written_year = NEW.original_year,
      written_year_calendar = NEW.original_year_calendar
    WHERE id = NEW.work_id
      AND (
        written_year IS DISTINCT FROM NEW.original_year
        OR written_year_calendar IS DISTINCT FROM NEW.original_year_calendar
      );
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS sync_edition_original_year_to_work ON public.farsi_editions;
CREATE TRIGGER sync_edition_original_year_to_work
  BEFORE INSERT OR UPDATE OF original_year, original_year_calendar ON public.farsi_editions
  FOR EACH ROW
  EXECUTE FUNCTION public.trg_sync_edition_original_year_to_work();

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
  original_year_calendar text,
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
    COALESCE(e.original_year, w.written_year) AS original_year,
    COALESCE(e.original_year_calendar, w.written_year_calendar) AS original_year_calendar,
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
  original_year_calendar text,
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
      w.alternative_titles AS w_alternative_titles,
      w.written_year AS w_written_year,
      w.written_year_calendar AS w_written_year_calendar
    FROM filtered_editions fe
    INNER JOIN works w ON w.id = fe.work_id
    LEFT JOIN books b ON b.id = fe.book_id
    ORDER BY
      CASE WHEN sort_by = 'newest' THEN fe.publication_year_solar END DESC NULLS LAST,
      CASE WHEN sort_by = 'oldest' THEN fe.publication_year_solar END ASC NULLS LAST,
      CASE WHEN sort_by = 'written_year_desc' THEN
        CASE
          WHEN COALESCE(fe.original_year, w.written_year) IS NULL THEN NULL
          WHEN COALESCE(fe.original_year_calendar, w.written_year_calendar) = 'solar'
            THEN COALESCE(fe.original_year, w.written_year) + 621
          ELSE COALESCE(fe.original_year, w.written_year)
        END
      END DESC NULLS LAST,
      CASE WHEN sort_by = 'written_year_asc' THEN
        CASE
          WHEN COALESCE(fe.original_year, w.written_year) IS NULL THEN NULL
          WHEN COALESCE(fe.original_year_calendar, w.written_year_calendar) = 'solar'
            THEN COALESCE(fe.original_year, w.written_year) + 621
          ELSE COALESCE(fe.original_year, w.written_year)
        END
      END ASC NULLS LAST,
      CASE WHEN sort_by = 'title_asc' THEN fe.title_fa END ASC,
      CASE WHEN sort_by = 'title_desc' THEN fe.title_fa END DESC,
      CASE WHEN sort_by = 'pages_desc' THEN COALESCE(fe.page_count, b.total_page_count) END DESC NULLS LAST,
      CASE WHEN sort_by = 'pages_asc' THEN COALESCE(fe.page_count, b.total_page_count) END ASC NULLS LAST,
      CASE WHEN sort_by = 'created_desc' THEN fe.created_at END DESC NULLS LAST,
      CASE WHEN sort_by = 'created_asc' THEN fe.created_at END ASC NULLS LAST,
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
    COALESCE(p.original_year, p.w_written_year) AS original_year,
    COALESCE(p.original_year_calendar, p.w_written_year_calendar) AS original_year_calendar,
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

DROP FUNCTION IF EXISTS public.search_books(
  text, text, text[], text[], text, integer, integer, text, boolean, boolean, integer, integer, text
);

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
  page_size integer DEFAULT 20,
  sort_by text DEFAULT 'newest'::text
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
    ORDER BY
      CASE WHEN sort_by = 'newest' THEN mb.publication_year_solar END DESC NULLS LAST,
      CASE WHEN sort_by = 'oldest' THEN mb.publication_year_solar END ASC NULLS LAST,
      CASE WHEN sort_by = 'written_year_desc' THEN (
        SELECT MAX(
          CASE
            WHEN COALESCE(fe_wy.original_year, w_wy.written_year) IS NULL THEN NULL
            WHEN COALESCE(fe_wy.original_year_calendar, w_wy.written_year_calendar) = 'solar'
              THEN COALESCE(fe_wy.original_year, w_wy.written_year) + 621
            ELSE COALESCE(fe_wy.original_year, w_wy.written_year)
          END
        )
        FROM farsi_editions fe_wy
        INNER JOIN works w_wy ON w_wy.id = fe_wy.work_id
        WHERE fe_wy.book_id = mb.id AND (NOT verified_only OR fe_wy.is_verified = true)
      ) END DESC NULLS LAST,
      CASE WHEN sort_by = 'written_year_asc' THEN (
        SELECT MIN(
          CASE
            WHEN COALESCE(fe_wy.original_year, w_wy.written_year) IS NULL THEN NULL
            WHEN COALESCE(fe_wy.original_year_calendar, w_wy.written_year_calendar) = 'solar'
              THEN COALESCE(fe_wy.original_year, w_wy.written_year) + 621
            ELSE COALESCE(fe_wy.original_year, w_wy.written_year)
          END
        )
        FROM farsi_editions fe_wy
        INNER JOIN works w_wy ON w_wy.id = fe_wy.work_id
        WHERE fe_wy.book_id = mb.id AND (NOT verified_only OR fe_wy.is_verified = true)
      ) END ASC NULLS LAST,
      CASE WHEN sort_by = 'title_asc' THEN mb.title_fa END ASC,
      CASE WHEN sort_by = 'title_desc' THEN mb.title_fa END DESC,
      CASE WHEN sort_by = 'pages_desc' THEN mb.total_page_count END DESC NULLS LAST,
      CASE WHEN sort_by = 'pages_asc' THEN mb.total_page_count END ASC NULLS LAST,
      CASE WHEN sort_by = 'created_desc' THEN mb.created_at END DESC NULLS LAST,
      CASE WHEN sort_by = 'created_asc' THEN mb.created_at END ASC NULLS LAST,
      mb.title_fa ASC,
      mb.id ASC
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
  text, text, text[], text[], text, integer, integer, text, boolean, boolean, integer, integer, text
) TO anon, authenticated, service_role;
