-- ============================================================================
-- Canonical Date Synchronization & Unified Written-Year Timeline
-- 1. Adds deterministic calendar-resolution & canonical CE year helpers
--    (to_canonical_year_ce / resolve_year_calendar)
-- 2. Adds indexed canonical columns works.written_year_ce and
--    farsi_editions.original_year_ce while preserving original display years
-- 3. Sanitizes inconsistent calendar metadata and backfills canonical years
--    + bidirectional solar/gregorian publication & production year sync
-- 4. Installs BEFORE INSERT/UPDATE triggers on works, farsi_editions, books,
--    and productions to keep canonical and dual-calendar fields synchronized
-- 5. Updates search_editions, search_books, search_productions, and
--    get_catalog_stats to filter, sort, and bucket on the canonical timeline
-- ============================================================================

-- ────────────────────────────────────────────────────────────────────────────
-- 1. Pure Calendar Resolution & Canonical Year Helpers
-- ────────────────────────────────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION public.resolve_year_calendar(
  p_year integer,
  p_calendar text,
  p_source_language text DEFAULT NULL::text
)
RETURNS text
LANGUAGE plpgsql
IMMUTABLE
SET search_path TO 'public'
AS $function$
DECLARE
  v_cal  text;
  v_lang text;
BEGIN
  IF p_year IS NULL THEN
    RETURN NULL;
  END IF;

  -- Negative years are always BCE (Gregorian/astronomical timeline)
  IF p_year < 0 THEN
    RETURN 'gregorian';
  END IF;

  -- Solar Hijri is currently in the 1400s; years >= 1600 are Gregorian
  IF p_year >= 1600 THEN
    RETURN 'gregorian';
  END IF;

  v_cal := lower(btrim(COALESCE(p_calendar, '')));
  IF v_cal = 'solar' THEN
    RETURN 'solar';
  ELSIF v_cal = 'gregorian' THEN
    RETURN 'gregorian';
  END IF;

  v_lang := lower(btrim(COALESCE(p_source_language, '')));
  IF v_lang = 'fa' AND p_year BETWEEN 1000 AND 1550 THEN
    RETURN 'solar';
  END IF;

  RETURN 'gregorian';
END;
$function$;

REVOKE ALL ON FUNCTION public.resolve_year_calendar(integer, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.resolve_year_calendar(integer, text, text) TO anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.to_canonical_year_ce(
  p_year integer,
  p_calendar text,
  p_source_language text DEFAULT NULL::text
)
RETURNS integer
LANGUAGE plpgsql
IMMUTABLE
SET search_path TO 'public'
AS $function$
DECLARE
  v_cal text;
BEGIN
  IF p_year IS NULL THEN
    RETURN NULL;
  END IF;

  v_cal := public.resolve_year_calendar(p_year, p_calendar, p_source_language);
  IF v_cal = 'solar' THEN
    RETURN p_year + 621;
  END IF;

  RETURN p_year;
END;
$function$;

REVOKE ALL ON FUNCTION public.to_canonical_year_ce(integer, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.to_canonical_year_ce(integer, text, text) TO anon, authenticated, service_role;

-- ────────────────────────────────────────────────────────────────────────────
-- 2. Add Indexed Canonical Columns
-- ────────────────────────────────────────────────────────────────────────────

ALTER TABLE public.works
  ADD COLUMN IF NOT EXISTS written_year_ce integer;

ALTER TABLE public.farsi_editions
  ADD COLUMN IF NOT EXISTS original_year_ce integer;

COMMENT ON COLUMN public.works.written_year_ce IS
  'Canonical CE/BCE written year for unified cross-calendar sorting, filtering, and analytics (negative for BCE; solar years converted via +621). Display uses written_year + written_year_calendar.';

COMMENT ON COLUMN public.farsi_editions.original_year_ce IS
  'Canonical CE/BCE written year override on edition level, synchronized automatically from original_year + original_year_calendar.';

-- ────────────────────────────────────────────────────────────────────────────
-- 3. One-Time Sanitization & Backfill
-- ────────────────────────────────────────────────────────────────────────────

-- 3a. Works: fix missing/invalid calendar tags & compute written_year_ce
UPDATE public.works w
SET
  written_year_calendar = CASE
    WHEN w.written_year IS NULL THEN NULL
    ELSE public.resolve_year_calendar(w.written_year, w.written_year_calendar, w.source_language)
  END,
  written_year_ce = public.to_canonical_year_ce(w.written_year, w.written_year_calendar, w.source_language)
WHERE
  (w.written_year IS NOT NULL AND (
    w.written_year_calendar IS DISTINCT FROM public.resolve_year_calendar(w.written_year, w.written_year_calendar, w.source_language)
    OR w.written_year_ce IS DISTINCT FROM public.to_canonical_year_ce(w.written_year, w.written_year_calendar, w.source_language)
  ))
  OR (w.written_year IS NULL AND (w.written_year_calendar IS NOT NULL OR w.written_year_ce IS NOT NULL));

-- 3b. Farsi Editions: fix original_year_calendar, compute original_year_ce,
--     and backfill missing solar/gregorian publication year counterparts
UPDATE public.farsi_editions e
SET
  original_year_calendar = CASE
    WHEN e.original_year IS NULL THEN NULL
    ELSE public.resolve_year_calendar(e.original_year, e.original_year_calendar, w.source_language)
  END,
  original_year_ce = public.to_canonical_year_ce(e.original_year, e.original_year_calendar, w.source_language),
  publication_year_gregorian = CASE
    WHEN e.publication_year_gregorian IS NULL AND e.publication_year_solar BETWEEN 1000 AND 1550
      THEN e.publication_year_solar + 621
    ELSE e.publication_year_gregorian
  END,
  publication_year_solar = CASE
    WHEN e.publication_year_solar IS NULL AND e.publication_year_gregorian BETWEEN 1622 AND 2200
      THEN e.publication_year_gregorian - 621
    ELSE e.publication_year_solar
  END
FROM public.works w
WHERE w.id = e.work_id
  AND (
    (e.original_year IS NOT NULL AND (
      e.original_year_calendar IS DISTINCT FROM public.resolve_year_calendar(e.original_year, e.original_year_calendar, w.source_language)
      OR e.original_year_ce IS DISTINCT FROM public.to_canonical_year_ce(e.original_year, e.original_year_calendar, w.source_language)
    ))
    OR (e.original_year IS NULL AND (e.original_year_calendar IS NOT NULL OR e.original_year_ce IS NOT NULL))
    OR (e.publication_year_gregorian IS NULL AND e.publication_year_solar BETWEEN 1000 AND 1550)
    OR (e.publication_year_solar IS NULL AND e.publication_year_gregorian BETWEEN 1622 AND 2200)
  );

-- 3c. Books: backfill missing solar/gregorian publication year counterparts
UPDATE public.books b
SET
  publication_year_gregorian = CASE
    WHEN b.publication_year_gregorian IS NULL AND b.publication_year_solar BETWEEN 1000 AND 1550
      THEN b.publication_year_solar + 621
    ELSE b.publication_year_gregorian
  END,
  publication_year_solar = CASE
    WHEN b.publication_year_solar IS NULL AND b.publication_year_gregorian BETWEEN 1622 AND 2200
      THEN b.publication_year_gregorian - 621
    ELSE b.publication_year_solar
  END
WHERE
  (b.publication_year_gregorian IS NULL AND b.publication_year_solar BETWEEN 1000 AND 1550)
  OR (b.publication_year_solar IS NULL AND b.publication_year_gregorian BETWEEN 1622 AND 2200);

-- 3d. Productions: backfill missing solar/gregorian year counterparts
UPDATE public.productions pr
SET
  year_gregorian = CASE
    WHEN pr.year_gregorian IS NULL AND pr.year_solar BETWEEN 1000 AND 1550
      THEN pr.year_solar + 621
    ELSE pr.year_gregorian
  END,
  year_solar = CASE
    WHEN pr.year_solar IS NULL AND pr.year_gregorian BETWEEN 1622 AND 2200
      THEN pr.year_gregorian - 621
    ELSE pr.year_solar
  END
WHERE
  (pr.year_gregorian IS NULL AND pr.year_solar BETWEEN 1000 AND 1550)
  OR (pr.year_solar IS NULL AND pr.year_gregorian BETWEEN 1622 AND 2200);

-- ────────────────────────────────────────────────────────────────────────────
-- 4. Automatic Synchronization Triggers
-- ────────────────────────────────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION public.sync_works_canonical_dates()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'public'
AS $function$
BEGIN
  IF NEW.written_year IS NULL THEN
    NEW.written_year_calendar := NULL;
    NEW.written_year_ce := NULL;
  ELSE
    NEW.written_year_calendar := public.resolve_year_calendar(
      NEW.written_year,
      NEW.written_year_calendar,
      NEW.source_language
    );
    NEW.written_year_ce := public.to_canonical_year_ce(
      NEW.written_year,
      NEW.written_year_calendar,
      NEW.source_language
    );
  END IF;
  RETURN NEW;
END;
$function$;

DROP TRIGGER IF EXISTS trg_works_sync_canonical_dates ON public.works;
CREATE TRIGGER trg_works_sync_canonical_dates
BEFORE INSERT OR UPDATE OF written_year, written_year_calendar, source_language
ON public.works
FOR EACH ROW
EXECUTE FUNCTION public.sync_works_canonical_dates();

CREATE OR REPLACE FUNCTION public.sync_farsi_editions_canonical_dates()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'public'
AS $function$
DECLARE
  v_source_lang text;
BEGIN
  -- 1) Written / original year canonicalization
  IF NEW.original_year IS NULL THEN
    NEW.original_year_calendar := NULL;
    NEW.original_year_ce := NULL;
  ELSE
    IF NEW.original_year_calendar IS NULL AND NEW.work_id IS NOT NULL THEN
      SELECT w.source_language INTO v_source_lang
      FROM public.works w
      WHERE w.id = NEW.work_id;
    END IF;
    NEW.original_year_calendar := public.resolve_year_calendar(
      NEW.original_year,
      NEW.original_year_calendar,
      v_source_lang
    );
    NEW.original_year_ce := public.to_canonical_year_ce(
      NEW.original_year,
      NEW.original_year_calendar,
      v_source_lang
    );
  END IF;

  -- 2) Publication year bidirectional sync (preserves explicit dual-calendar pairs)
  IF TG_OP = 'INSERT' THEN
    IF NEW.publication_year_gregorian IS NULL AND NEW.publication_year_solar BETWEEN 1000 AND 1550 THEN
      NEW.publication_year_gregorian := NEW.publication_year_solar + 621;
    ELSIF NEW.publication_year_solar IS NULL AND NEW.publication_year_gregorian BETWEEN 1622 AND 2200 THEN
      NEW.publication_year_solar := NEW.publication_year_gregorian - 621;
    END IF;
  ELSE
    IF NEW.publication_year_solar IS DISTINCT FROM OLD.publication_year_solar
       AND NEW.publication_year_gregorian IS NOT DISTINCT FROM OLD.publication_year_gregorian
    THEN
      IF NEW.publication_year_solar BETWEEN 1000 AND 1550 THEN
        NEW.publication_year_gregorian := NEW.publication_year_solar + 621;
      ELSIF NEW.publication_year_solar IS NULL THEN
        NEW.publication_year_gregorian := NULL;
      END IF;
    ELSIF NEW.publication_year_gregorian IS DISTINCT FROM OLD.publication_year_gregorian
       AND NEW.publication_year_solar IS NOT DISTINCT FROM OLD.publication_year_solar
    THEN
      IF NEW.publication_year_gregorian BETWEEN 1622 AND 2200 THEN
        NEW.publication_year_solar := NEW.publication_year_gregorian - 621;
      ELSIF NEW.publication_year_gregorian IS NULL THEN
        NEW.publication_year_solar := NULL;
      END IF;
    ELSE
      IF NEW.publication_year_gregorian IS NULL AND NEW.publication_year_solar BETWEEN 1000 AND 1550 THEN
        NEW.publication_year_gregorian := NEW.publication_year_solar + 621;
      ELSIF NEW.publication_year_solar IS NULL AND NEW.publication_year_gregorian BETWEEN 1622 AND 2200 THEN
        NEW.publication_year_solar := NEW.publication_year_gregorian - 621;
      END IF;
    END IF;
  END IF;

  RETURN NEW;
END;
$function$;

DROP TRIGGER IF EXISTS trg_farsi_editions_sync_canonical_dates ON public.farsi_editions;
CREATE TRIGGER trg_farsi_editions_sync_canonical_dates
BEFORE INSERT OR UPDATE OF original_year, original_year_calendar, publication_year_solar, publication_year_gregorian, work_id
ON public.farsi_editions
FOR EACH ROW
EXECUTE FUNCTION public.sync_farsi_editions_canonical_dates();

CREATE OR REPLACE FUNCTION public.sync_books_canonical_dates()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'public'
AS $function$
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NEW.publication_year_gregorian IS NULL AND NEW.publication_year_solar BETWEEN 1000 AND 1550 THEN
      NEW.publication_year_gregorian := NEW.publication_year_solar + 621;
    ELSIF NEW.publication_year_solar IS NULL AND NEW.publication_year_gregorian BETWEEN 1622 AND 2200 THEN
      NEW.publication_year_solar := NEW.publication_year_gregorian - 621;
    END IF;
  ELSE
    IF NEW.publication_year_solar IS DISTINCT FROM OLD.publication_year_solar
       AND NEW.publication_year_gregorian IS NOT DISTINCT FROM OLD.publication_year_gregorian
    THEN
      IF NEW.publication_year_solar BETWEEN 1000 AND 1550 THEN
        NEW.publication_year_gregorian := NEW.publication_year_solar + 621;
      ELSIF NEW.publication_year_solar IS NULL THEN
        NEW.publication_year_gregorian := NULL;
      END IF;
    ELSIF NEW.publication_year_gregorian IS DISTINCT FROM OLD.publication_year_gregorian
       AND NEW.publication_year_solar IS NOT DISTINCT FROM OLD.publication_year_solar
    THEN
      IF NEW.publication_year_gregorian BETWEEN 1622 AND 2200 THEN
        NEW.publication_year_solar := NEW.publication_year_gregorian - 621;
      ELSIF NEW.publication_year_gregorian IS NULL THEN
        NEW.publication_year_solar := NULL;
      END IF;
    ELSE
      IF NEW.publication_year_gregorian IS NULL AND NEW.publication_year_solar BETWEEN 1000 AND 1550 THEN
        NEW.publication_year_gregorian := NEW.publication_year_solar + 621;
      ELSIF NEW.publication_year_solar IS NULL AND NEW.publication_year_gregorian BETWEEN 1622 AND 2200 THEN
        NEW.publication_year_solar := NEW.publication_year_gregorian - 621;
      END IF;
    END IF;
  END IF;

  RETURN NEW;
END;
$function$;

DROP TRIGGER IF EXISTS trg_books_sync_canonical_dates ON public.books;
CREATE TRIGGER trg_books_sync_canonical_dates
BEFORE INSERT OR UPDATE OF publication_year_solar, publication_year_gregorian
ON public.books
FOR EACH ROW
EXECUTE FUNCTION public.sync_books_canonical_dates();

CREATE OR REPLACE FUNCTION public.sync_productions_canonical_dates()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'public'
AS $function$
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NEW.year_gregorian IS NULL AND NEW.year_solar BETWEEN 1000 AND 1550 THEN
      NEW.year_gregorian := NEW.year_solar + 621;
    ELSIF NEW.year_solar IS NULL AND NEW.year_gregorian BETWEEN 1622 AND 2200 THEN
      NEW.year_solar := NEW.year_gregorian - 621;
    END IF;
  ELSE
    IF NEW.year_solar IS DISTINCT FROM OLD.year_solar
       AND NEW.year_gregorian IS NOT DISTINCT FROM OLD.year_gregorian
    THEN
      IF NEW.year_solar BETWEEN 1000 AND 1550 THEN
        NEW.year_gregorian := NEW.year_solar + 621;
      ELSIF NEW.year_solar IS NULL THEN
        NEW.year_gregorian := NULL;
      END IF;
    ELSIF NEW.year_gregorian IS DISTINCT FROM OLD.year_gregorian
       AND NEW.year_solar IS NOT DISTINCT FROM OLD.year_solar
    THEN
      IF NEW.year_gregorian BETWEEN 1622 AND 2200 THEN
        NEW.year_solar := NEW.year_gregorian - 621;
      ELSIF NEW.year_gregorian IS NULL THEN
        NEW.year_solar := NULL;
      END IF;
    ELSE
      IF NEW.year_gregorian IS NULL AND NEW.year_solar BETWEEN 1000 AND 1550 THEN
        NEW.year_gregorian := NEW.year_solar + 621;
      ELSIF NEW.year_solar IS NULL AND NEW.year_gregorian BETWEEN 1622 AND 2200 THEN
        NEW.year_solar := NEW.year_gregorian - 621;
      END IF;
    END IF;
  END IF;

  RETURN NEW;
END;
$function$;

DROP TRIGGER IF EXISTS trg_productions_sync_canonical_dates ON public.productions;
CREATE TRIGGER trg_productions_sync_canonical_dates
BEFORE INSERT OR UPDATE OF year_solar, year_gregorian
ON public.productions
FOR EACH ROW
EXECUTE FUNCTION public.sync_productions_canonical_dates();

-- ────────────────────────────────────────────────────────────────────────────
-- 5. Indexes on Canonical & Dual-Calendar Date Columns
-- ────────────────────────────────────────────────────────────────────────────

CREATE INDEX IF NOT EXISTS idx_works_written_year_ce
  ON public.works (written_year_ce)
  WHERE written_year_ce IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_farsi_editions_original_year_ce
  ON public.farsi_editions (original_year_ce)
  WHERE original_year_ce IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_farsi_editions_pub_year_greg
  ON public.farsi_editions (publication_year_gregorian)
  WHERE publication_year_gregorian IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_books_pub_year_greg
  ON public.books (publication_year_gregorian)
  WHERE publication_year_gregorian IS NOT NULL;

-- ────────────────────────────────────────────────────────────────────────────
-- 6. Update search_editions to use canonical written_year_ce / original_year_ce
-- ────────────────────────────────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION public.search_editions (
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
  sort_by text DEFAULT 'newest'::text,
  group_by_work boolean DEFAULT false,
  written_year_min integer DEFAULT NULL::integer,
  written_year_max integer DEFAULT NULL::integer,
  written_year_calendar text DEFAULT 'gregorian'::text,
  publishers text[] DEFAULT '{}'::text[],
  source_language text DEFAULT 'all'::text,
  page_count_min integer DEFAULT NULL::integer,
  page_count_max integer DEFAULT NULL::integer,
  multiple_editions_only boolean DEFAULT false,
  has_productions boolean DEFAULT false,
  relay_translation_only boolean DEFAULT false,
  translated_from_language_filter text DEFAULT 'all'::text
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
  translator_latin text[],
  translated_from_language text,
  is_verified boolean,
  is_auto_hidden boolean,
  flag_count integer,
  script_sample_path text,
  script_sample_page_count integer,
  script_sample_note text,
  allow_contact_requests boolean,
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
  matched_edition_count bigint,
  edition_tags json,
  external_references json,
  productions json,
  total_count bigint
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_is_mod            boolean;
  v_term              TEXT;
  v_key               TEXT;
  v_compact_key       TEXT;
  v_pub_key           TEXT;
  v_scope             TEXT;
  v_status            TEXT;
  v_source_type       TEXT;
  v_source_language   TEXT;
  v_translated_from_language TEXT;
  v_page              INTEGER;
  v_size              INTEGER;
  offset_val          INTEGER;
  search_pattern      TEXT;
  key_pattern         TEXT;
  compact_key_pattern TEXT;
  pub_key_pattern     TEXT;
  v_playwrights       TEXT[];
  v_translators       TEXT[];
  v_publishers        TEXT[];
  v_publisher_keys    TEXT[];
  v_wy_cal            TEXT;
  v_wy_min_greg       INTEGER;
  v_wy_max_greg       INTEGER;
BEGIN
  v_is_mod := public.get_user_role() IN ('moderator'::public.user_role_enum, 'admin'::public.user_role_enum);

  v_term := COALESCE(public.normalize_farsi_text(search_term), '');
  v_key := COALESCE(public.normalize_farsi_search_key(search_term), '');
  v_compact_key := COALESCE(public.normalize_farsi_compact_key(search_term), '');
  v_pub_key := COALESCE(public.normalize_publisher_key(search_term), '');
  v_scope := COALESCE(NULLIF(btrim(search_scope), ''), 'all');
  v_status := COALESCE(NULLIF(btrim(status), ''), 'all');
  v_source_type := COALESCE(NULLIF(btrim(source_type), ''), 'all');
  v_source_language := lower(COALESCE(NULLIF(btrim(source_language), ''), 'all'));
  v_translated_from_language := lower(COALESCE(NULLIF(btrim(translated_from_language_filter), ''), 'all'));
  v_page := GREATEST(1, LEAST(COALESCE(page_number, 1), 10000));
  v_size := GREATEST(1, LEAST(COALESCE(page_size, 20), 100));
  offset_val := (v_page - 1) * v_size;
  search_pattern := '%' || public.escape_like_pattern(v_term) || '%';
  key_pattern := '%' || public.escape_like_pattern(v_key) || '%';
  compact_key_pattern := '%' || public.escape_like_pattern(v_compact_key) || '%';
  pub_key_pattern := '%' || public.escape_like_pattern(v_pub_key) || '%';

  v_wy_cal := CASE WHEN lower(btrim(COALESCE(written_year_calendar, ''))) = 'solar' THEN 'solar' ELSE 'gregorian' END;
  v_wy_min_greg := public.to_canonical_year_ce(written_year_min, v_wy_cal, NULL);
  v_wy_max_greg := public.to_canonical_year_ce(written_year_max, v_wy_cal, NULL);

  v_playwrights := COALESCE(
    ARRAY(
      SELECT DISTINCT n
      FROM unnest(COALESCE(playwrights, '{}'::text[])) AS x,
           LATERAL (SELECT COALESCE(public.normalize_farsi_text(x), '') AS n) s
      WHERE n <> ''
    ),
    '{}'::text[]
  );

  v_translators := COALESCE(
    ARRAY(
      SELECT DISTINCT n
      FROM unnest(COALESCE(translators, '{}'::text[])) AS x,
           LATERAL (SELECT COALESCE(public.normalize_farsi_text(x), '') AS n) s
      WHERE n <> ''
    ),
    '{}'::text[]
  );

  v_publishers := COALESCE(
    ARRAY(
      SELECT DISTINCT n
      FROM unnest(COALESCE(publishers, '{}'::text[])) AS x,
           LATERAL (SELECT COALESCE(public.normalize_farsi_text(x), '') AS n) s
      WHERE n <> ''
    ),
    '{}'::text[]
  );

  v_publisher_keys := COALESCE(
    ARRAY(
      SELECT DISTINCT k
      FROM unnest(COALESCE(publishers, '{}'::text[])) AS x,
           LATERAL (SELECT COALESCE(public.normalize_publisher_key(x), '') AS k) s
      WHERE k <> ''
    ),
    '{}'::text[]
  );

  RETURN QUERY
  WITH filtered_editions AS (
    SELECT DISTINCT
      e.*,
      (
        SELECT pr.year_solar
        FROM public.productions pr
        WHERE pr.farsi_edition_id = e.id
          AND (v_is_mod OR COALESCE(pr.is_auto_hidden, false) = false)
        ORDER BY pr.is_premiere DESC, pr.year_solar ASC NULLS LAST, pr.created_at ASC
        LIMIT 1
      ) AS premiere_year_solar
    FROM public.farsi_editions e
    INNER JOIN public.works w ON w.id = e.work_id
    LEFT JOIN public.books b ON b.id = e.book_id

    WHERE (
      (NOT COALESCE(verified_only, false) AND v_is_mod)
      OR e.is_verified = true
      OR (
        NOT COALESCE(verified_only, false)
        AND (e.publication_status = 'staged_unpublished' OR e.publication_status = 'unproduced')
        AND e.submitted_by IS NOT NULL
        AND COALESCE(e.is_auto_hidden, false) = false
      )
    )
    AND (NOT COALESCE(has_synopsis, false) OR (e.synopsis IS NOT NULL AND e.synopsis != ''))
    AND (NOT COALESCE(in_collection, false) OR e.is_in_collection = true)
    AND (
      v_status = 'all'
      OR (v_status = 'published_only' AND COALESCE(e.publication_status, 'published') NOT IN ('staged_unpublished', 'unproduced'))
      OR e.publication_status = v_status
    )
    AND (
      year_min IS NULL
      OR e.publication_year_solar >= year_min
      OR (
        e.publication_status = 'staged_unpublished'
        AND EXISTS (
          SELECT 1 FROM public.productions pr_y
          WHERE pr_y.farsi_edition_id = e.id
            AND (v_is_mod OR COALESCE(pr_y.is_auto_hidden, false) = false)
            AND pr_y.year_solar >= year_min
        )
      )
    )
    AND (
      year_max IS NULL
      OR e.publication_year_solar <= year_max
      OR (
        e.publication_status = 'staged_unpublished'
        AND EXISTS (
          SELECT 1 FROM public.productions pr_y
          WHERE pr_y.farsi_edition_id = e.id
            AND (v_is_mod OR COALESCE(pr_y.is_auto_hidden, false) = false)
            AND pr_y.year_solar <= year_max
        )
      )
    )
    AND (
      v_wy_min_greg IS NULL
      OR COALESCE(e.original_year_ce, w.written_year_ce) >= v_wy_min_greg
    )
    AND (
      v_wy_max_greg IS NULL
      OR COALESCE(e.original_year_ce, w.written_year_ce) <= v_wy_max_greg
    )
    AND (
      page_count_min IS NULL
      OR COALESCE(e.page_count, CASE WHEN NOT COALESCE(b.is_collection, false) THEN b.total_page_count ELSE NULL END) >= page_count_min
    )
    AND (
      page_count_max IS NULL
      OR COALESCE(e.page_count, CASE WHEN NOT COALESCE(b.is_collection, false) THEN b.total_page_count ELSE NULL END) <= page_count_max
    )
    AND (cast_min IS NULL OR e.cast_total >= cast_min)
    AND (cast_max IS NULL OR e.cast_total <= cast_max)

    AND (cast_women_min IS NULL OR (COALESCE(e.cast_women, 0) >= cast_women_min AND (e.cast_women IS NOT NULL OR e.cast_total IS NOT NULL)))
    AND (cast_women_max IS NULL OR (COALESCE(e.cast_women, 0) <= cast_women_max AND (e.cast_women IS NOT NULL OR e.cast_total IS NOT NULL)))
    AND (cast_men_min IS NULL OR (COALESCE(e.cast_men, 0) >= cast_men_min AND (e.cast_men IS NOT NULL OR e.cast_total IS NOT NULL)))
    AND (cast_men_max IS NULL OR (COALESCE(e.cast_men, 0) <= cast_men_max AND (e.cast_men IS NOT NULL OR e.cast_total IS NOT NULL)))
    AND (cast_nonspecific_min IS NULL OR (COALESCE(e.cast_nonspecific, 0) >= cast_nonspecific_min AND (e.cast_nonspecific IS NOT NULL OR e.cast_total IS NOT NULL)))
    AND (cast_nonspecific_max IS NULL OR (COALESCE(e.cast_nonspecific, 0) <= cast_nonspecific_max AND (e.cast_nonspecific IS NOT NULL OR e.cast_total IS NOT NULL)))

    AND (NOT COALESCE(monologue_only, false) OR (
      e.cast_total = 1
      OR EXISTS (
        SELECT 1
        FROM public.edition_tags et_m
        INNER JOIN public.taxonomy t_m ON t_m.id = et_m.taxonomy_id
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

    AND (v_source_type = 'all' OR
         (v_source_type = 'fa' AND w.source_language = 'fa') OR
         (v_source_type = 'translated' AND w.source_language != 'fa'))
    AND (v_source_language = 'all' OR lower(COALESCE(w.source_language, '')) = v_source_language)
    AND (NOT COALESCE(relay_translation_only, false) OR e.translated_from_language IS NOT NULL)
    AND (v_translated_from_language = 'all' OR lower(COALESCE(e.translated_from_language, '')) = v_translated_from_language)

    AND (
      v_term = '' OR
      (v_scope = 'title' AND (
        e.title_fa ILIKE search_pattern ESCAPE '\' OR
        COALESCE(public.normalize_farsi_search_key(e.title_fa), '') ILIKE key_pattern ESCAPE '\' OR
        (char_length(v_compact_key) >= 3 AND COALESCE(public.normalize_farsi_compact_key(e.title_fa), '') ILIKE compact_key_pattern ESCAPE '\') OR
        w.original_title ILIKE search_pattern ESCAPE '\' OR
        COALESCE(public.normalize_farsi_search_key(w.original_title), '') ILIKE key_pattern ESCAPE '\' OR
        (char_length(v_compact_key) >= 3 AND COALESCE(public.normalize_farsi_compact_key(w.original_title), '') ILIKE compact_key_pattern ESCAPE '\') OR
        w.title_en ILIKE search_pattern ESCAPE '\' OR
        b.title_fa ILIKE search_pattern ESCAPE '\' OR
        COALESCE(public.normalize_farsi_search_key(b.title_fa), '') ILIKE key_pattern ESCAPE '\' OR
        (char_length(v_compact_key) >= 3 AND COALESCE(public.normalize_farsi_compact_key(b.title_fa), '') ILIKE compact_key_pattern ESCAPE '\') OR
        EXISTS (
          SELECT 1 FROM unnest(w.alternative_titles) AS alt
          WHERE alt ILIKE search_pattern ESCAPE '\'
             OR COALESCE(public.normalize_farsi_search_key(alt), '') ILIKE key_pattern ESCAPE '\'
             OR (char_length(v_compact_key) >= 3 AND COALESCE(public.normalize_farsi_compact_key(alt), '') ILIKE compact_key_pattern ESCAPE '\')
        )
      )) OR
      (v_scope = 'publisher' AND (
        e.publisher ILIKE search_pattern ESCAPE '\' OR
        b.publisher ILIKE search_pattern ESCAPE '\' OR
        COALESCE(public.normalize_farsi_search_key(e.publisher), '') ILIKE key_pattern ESCAPE '\' OR
        (char_length(v_compact_key) >= 3 AND COALESCE(public.normalize_farsi_compact_key(e.publisher), '') ILIKE compact_key_pattern ESCAPE '\') OR
        (char_length(v_compact_key) >= 3 AND COALESCE(public.normalize_farsi_compact_key(b.publisher), '') ILIKE compact_key_pattern ESCAPE '\') OR
        (v_pub_key <> '' AND (
          COALESCE(public.normalize_publisher_key(e.publisher), '') ILIKE pub_key_pattern ESCAPE '\' OR
          COALESCE(public.normalize_publisher_key(b.publisher), '') ILIKE pub_key_pattern ESCAPE '\'
        ))
      )) OR
      (v_scope = 'synopsis' AND (
        COALESCE(public.normalize_farsi_text(e.synopsis), '') ILIKE search_pattern ESCAPE '\' OR
        COALESCE(public.normalize_farsi_search_key(e.synopsis), '') ILIKE key_pattern ESCAPE '\' OR
        (char_length(v_compact_key) >= 3 AND COALESCE(public.normalize_farsi_compact_key(e.synopsis), '') ILIKE compact_key_pattern ESCAPE '\')
      )) OR
      (v_scope = 'author' AND (
        EXISTS (
          SELECT 1 FROM unnest(w.playwright_fa) AS pw
          WHERE pw ILIKE search_pattern ESCAPE '\'
             OR COALESCE(public.normalize_farsi_search_key(pw), '') ILIKE key_pattern ESCAPE '\'
             OR (char_length(v_compact_key) >= 3 AND COALESCE(public.normalize_farsi_compact_key(pw), '') ILIKE compact_key_pattern ESCAPE '\')
        ) OR
        EXISTS (SELECT 1 FROM unnest(COALESCE(w.playwright_latin, '{}'::text[])) AS pl WHERE pl ILIKE search_pattern ESCAPE '\') OR
        EXISTS (
          SELECT 1 FROM unnest(COALESCE(w.playwright_aliases, '{}'::text[])) AS pa
          WHERE pa ILIKE search_pattern ESCAPE '\'
             OR COALESCE(public.normalize_farsi_search_key(pa), '') ILIKE key_pattern ESCAPE '\'
             OR (char_length(v_compact_key) >= 3 AND COALESCE(public.normalize_farsi_compact_key(pa), '') ILIKE compact_key_pattern ESCAPE '\')
        )
      )) OR
      (v_scope = 'translator' AND (
        EXISTS (
          SELECT 1 FROM unnest(e.translator_fa) AS tr
          WHERE tr ILIKE search_pattern ESCAPE '\'
             OR COALESCE(public.normalize_farsi_search_key(tr), '') ILIKE key_pattern ESCAPE '\'
             OR (char_length(v_compact_key) >= 3 AND COALESCE(public.normalize_farsi_compact_key(tr), '') ILIKE compact_key_pattern ESCAPE '\')
        ) OR
        EXISTS (
          SELECT 1 FROM unnest(COALESCE(e.translator_latin, '{}'::text[])) AS tl
          WHERE tl ILIKE search_pattern ESCAPE '\'
        )
      )) OR
      (v_scope = 'all' AND (
        e.title_fa ILIKE search_pattern ESCAPE '\' OR
        COALESCE(public.normalize_farsi_search_key(e.title_fa), '') ILIKE key_pattern ESCAPE '\' OR
        (char_length(v_compact_key) >= 3 AND COALESCE(public.normalize_farsi_compact_key(e.title_fa), '') ILIKE compact_key_pattern ESCAPE '\') OR
        w.original_title ILIKE search_pattern ESCAPE '\' OR
        COALESCE(public.normalize_farsi_search_key(w.original_title), '') ILIKE key_pattern ESCAPE '\' OR
        (char_length(v_compact_key) >= 3 AND COALESCE(public.normalize_farsi_compact_key(w.original_title), '') ILIKE compact_key_pattern ESCAPE '\') OR
        w.title_en ILIKE search_pattern ESCAPE '\' OR
        b.title_fa ILIKE search_pattern ESCAPE '\' OR
        COALESCE(public.normalize_farsi_search_key(b.title_fa), '') ILIKE key_pattern ESCAPE '\' OR
        (char_length(v_compact_key) >= 3 AND COALESCE(public.normalize_farsi_compact_key(b.title_fa), '') ILIKE compact_key_pattern ESCAPE '\') OR
        EXISTS (
          SELECT 1 FROM unnest(w.alternative_titles) AS alt
          WHERE alt ILIKE search_pattern ESCAPE '\'
             OR COALESCE(public.normalize_farsi_search_key(alt), '') ILIKE key_pattern ESCAPE '\'
             OR (char_length(v_compact_key) >= 3 AND COALESCE(public.normalize_farsi_compact_key(alt), '') ILIKE compact_key_pattern ESCAPE '\')
        ) OR
        e.publisher ILIKE search_pattern ESCAPE '\' OR
        COALESCE(public.normalize_farsi_search_key(e.publisher), '') ILIKE key_pattern ESCAPE '\' OR
        (char_length(v_compact_key) >= 3 AND COALESCE(public.normalize_farsi_compact_key(e.publisher), '') ILIKE compact_key_pattern ESCAPE '\') OR
        (v_pub_key <> '' AND COALESCE(public.normalize_publisher_key(e.publisher), '') ILIKE pub_key_pattern ESCAPE '\') OR
        COALESCE(public.normalize_farsi_text(e.synopsis), '') ILIKE search_pattern ESCAPE '\' OR
        COALESCE(public.normalize_farsi_search_key(e.synopsis), '') ILIKE key_pattern ESCAPE '\' OR
        (char_length(v_compact_key) >= 3 AND COALESCE(public.normalize_farsi_compact_key(e.synopsis), '') ILIKE compact_key_pattern ESCAPE '\') OR
        e.collection_title ILIKE search_pattern ESCAPE '\' OR
        COALESCE(public.normalize_farsi_search_key(e.collection_title), '') ILIKE key_pattern ESCAPE '\' OR
        (char_length(v_compact_key) >= 3 AND COALESCE(public.normalize_farsi_compact_key(e.collection_title), '') ILIKE compact_key_pattern ESCAPE '\') OR
        EXISTS (
          SELECT 1 FROM unnest(w.playwright_fa) AS pw
          WHERE pw ILIKE search_pattern ESCAPE '\'
             OR COALESCE(public.normalize_farsi_search_key(pw), '') ILIKE key_pattern ESCAPE '\'
             OR (char_length(v_compact_key) >= 3 AND COALESCE(public.normalize_farsi_compact_key(pw), '') ILIKE compact_key_pattern ESCAPE '\')
        ) OR
        EXISTS (SELECT 1 FROM unnest(COALESCE(w.playwright_latin, '{}'::text[])) AS pl WHERE pl ILIKE search_pattern ESCAPE '\') OR
        EXISTS (
          SELECT 1 FROM unnest(COALESCE(w.playwright_aliases, '{}'::text[])) AS pa
          WHERE pa ILIKE search_pattern ESCAPE '\'
             OR COALESCE(public.normalize_farsi_search_key(pa), '') ILIKE key_pattern ESCAPE '\'
             OR (char_length(v_compact_key) >= 3 AND COALESCE(public.normalize_farsi_compact_key(pa), '') ILIKE compact_key_pattern ESCAPE '\')
        ) OR
        EXISTS (
          SELECT 1 FROM unnest(e.translator_fa) AS tr
          WHERE tr ILIKE search_pattern ESCAPE '\'
             OR COALESCE(public.normalize_farsi_search_key(tr), '') ILIKE key_pattern ESCAPE '\'
             OR (char_length(v_compact_key) >= 3 AND COALESCE(public.normalize_farsi_compact_key(tr), '') ILIKE compact_key_pattern ESCAPE '\')
        ) OR
        EXISTS (
          SELECT 1 FROM unnest(COALESCE(e.translator_latin, '{}'::text[])) AS tl
          WHERE tl ILIKE search_pattern ESCAPE '\'
        ) OR
        EXISTS (
          SELECT 1 FROM public.productions pr_s
          WHERE pr_s.farsi_edition_id = e.id
            AND (v_is_mod OR COALESCE(pr_s.is_auto_hidden, false) = false)
            AND (
              COALESCE(public.normalize_farsi_search_key(pr_s.venue), '') ILIKE key_pattern ESCAPE '\' OR
              (char_length(v_compact_key) >= 3 AND COALESCE(public.normalize_farsi_compact_key(pr_s.venue), '') ILIKE compact_key_pattern ESCAPE '\') OR
              COALESCE(public.normalize_farsi_search_key(pr_s.city), '') ILIKE key_pattern ESCAPE '\' OR
              (char_length(v_compact_key) >= 3 AND COALESCE(public.normalize_farsi_compact_key(pr_s.city), '') ILIKE compact_key_pattern ESCAPE '\') OR
              COALESCE(public.normalize_farsi_search_key(pr_s.festival), '') ILIKE key_pattern ESCAPE '\' OR
              (char_length(v_compact_key) >= 3 AND COALESCE(public.normalize_farsi_compact_key(pr_s.festival), '') ILIKE compact_key_pattern ESCAPE '\') OR
              EXISTS (
                SELECT 1 FROM unnest(pr_s.director_fa) AS d
                WHERE d ILIKE search_pattern ESCAPE '\'
                   OR COALESCE(public.normalize_farsi_search_key(d), '') ILIKE key_pattern ESCAPE '\'
                   OR (char_length(v_compact_key) >= 3 AND COALESCE(public.normalize_farsi_compact_key(d), '') ILIKE compact_key_pattern ESCAPE '\')
              ) OR
              EXISTS (
                SELECT 1 FROM unnest(COALESCE(pr_s.cast_fa, '{}'::text[])) AS actor
                WHERE actor ILIKE search_pattern ESCAPE '\'
                   OR COALESCE(public.normalize_farsi_search_key(actor), '') ILIKE key_pattern ESCAPE '\'
                   OR (char_length(v_compact_key) >= 3 AND COALESCE(public.normalize_farsi_compact_key(actor), '') ILIKE compact_key_pattern ESCAPE '\')
              ) OR
              EXISTS (
                SELECT 1 FROM jsonb_array_elements(COALESCE(pr_s.crew, '[]'::jsonb)) AS cr
                WHERE COALESCE(cr->>'name', '') ILIKE search_pattern ESCAPE '\'
                   OR COALESCE(public.normalize_farsi_search_key(cr->>'name'), '') ILIKE key_pattern ESCAPE '\'
                   OR (char_length(v_compact_key) >= 3 AND COALESCE(public.normalize_farsi_compact_key(cr->>'name'), '') ILIKE compact_key_pattern ESCAPE '\')
              )
            )
        )
      ))
    )

    AND (array_length(v_playwrights, 1) IS NULL OR w.playwright_fa && v_playwrights OR COALESCE(w.playwright_latin, '{}'::text[]) && v_playwrights OR COALESCE(w.playwright_aliases, '{}'::text[]) && v_playwrights)
    AND (array_length(v_translators, 1) IS NULL OR e.translator_fa && v_translators OR COALESCE(e.translator_latin, '{}'::text[]) && v_translators)
    AND (
      array_length(v_publishers, 1) IS NULL
      OR COALESCE(public.normalize_farsi_text(e.publisher), '') = ANY(v_publishers)
      OR COALESCE(public.normalize_farsi_text(b.publisher), '') = ANY(v_publishers)
      OR (
        array_length(v_publisher_keys, 1) IS NOT NULL
        AND (
          COALESCE(public.normalize_publisher_key(e.publisher), '') = ANY(v_publisher_keys)
          OR COALESCE(public.normalize_publisher_key(b.publisher), '') = ANY(v_publisher_keys)
        )
      )
    )
    AND (
      array_length(tags, 1) IS NULL OR
      (
        SELECT COUNT(DISTINCT et.taxonomy_id)
        FROM public.edition_tags et
        WHERE et.farsi_edition_id = e.id
        AND et.taxonomy_id = ANY(tags)
      ) = array_length(tags, 1)
    )
    AND (NOT COALESCE(has_links, false) OR EXISTS (
      SELECT 1 FROM public.external_references er
      WHERE er.farsi_edition_id = e.id
    ))
    AND (
      NOT COALESCE(multiple_editions_only, false)
      OR (
        SELECT COUNT(*) FROM public.farsi_editions fe_m
        WHERE fe_m.work_id = e.work_id
          AND (
            (NOT COALESCE(verified_only, false) AND v_is_mod)
            OR fe_m.is_verified = true
            OR (
              NOT COALESCE(verified_only, false)
              AND (fe_m.publication_status = 'staged_unpublished' OR fe_m.publication_status = 'unproduced')
              AND fe_m.submitted_by IS NOT NULL
              AND COALESCE(fe_m.is_auto_hidden, false) = false
            )
          )
      ) > 1
    )
    AND (
      NOT COALESCE(has_productions, false)
      OR EXISTS (
        SELECT 1
        FROM public.productions pr_h
        WHERE (pr_h.farsi_edition_id = e.id OR pr_h.work_id = e.work_id)
          AND (v_is_mod OR COALESCE(pr_h.is_auto_hidden, false) = false)
      )
    )
  ),

  edition_popularity AS (
    SELECT
      fe.id AS ed_id,
      (COALESCE(lib.lib_count, 0) * 3) + COALESCE(epm.view_count, 0) AS popularity_score,
      (
        (CASE WHEN fe.synopsis IS NOT NULL AND btrim(fe.synopsis) <> '' THEN 3 ELSE 0 END)
        + (CASE WHEN fe.publisher IS NOT NULL AND btrim(fe.publisher) <> '' THEN 2 ELSE 0 END)
        + (CASE WHEN COALESCE(array_length(fe.translator_fa, 1), 0) > 0 THEN 2 ELSE 0 END)
        + (CASE WHEN fe.page_count IS NOT NULL THEN 1 ELSE 0 END)
        + (CASE WHEN fe.cast_total IS NOT NULL THEN 1 ELSE 0 END)
        + (CASE WHEN fe.isbn IS NOT NULL AND btrim(fe.isbn) <> '' THEN 1 ELSE 0 END)
      ) AS completeness_score
    FROM filtered_editions fe
    LEFT JOIN public.edition_popularity_metrics epm
      ON epm.edition_id = fe.id
    LEFT JOIN (
      SELECT ule.edition_id, COUNT(*)::bigint AS lib_count
      FROM public.user_library_entries ule
      GROUP BY ule.edition_id
    ) lib
      ON lib.edition_id = fe.id
  ),

  grouped_or_flat AS (
    SELECT
      fe.*,
      COUNT(*) OVER (PARTITION BY fe.work_id) AS matched_ed_cnt,
      ROW_NUMBER() OVER (
        PARTITION BY fe.work_id
        ORDER BY
          fe.is_verified DESC,
          (CASE WHEN COALESCE(ep.popularity_score, 0) >= 5 THEN ep.popularity_score ELSE 0 END) DESC,
          COALESCE(fe.publication_year_solar, fe.premiere_year_solar) ASC NULLS LAST,
          COALESCE(ep.completeness_score, 0) DESC,
          (CASE WHEN COALESCE(fe.publication_status, 'published') NOT IN ('staged_unpublished', 'unproduced') THEN 1 ELSE 0 END) DESC,
          fe.created_at ASC,
          fe.id ASC
      ) AS work_rn
    FROM filtered_editions fe
    LEFT JOIN edition_popularity ep
      ON ep.ed_id = fe.id
  ),

  display_rows AS (
    SELECT *
    FROM grouped_or_flat
    WHERE NOT COALESCE(group_by_work, false) OR work_rn = 1
  ),

  count_query AS (
    SELECT COUNT(*) AS cnt FROM display_rows
  ),

  paginated AS (
    SELECT
      dr.*,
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
      w.written_year_calendar AS w_written_year_calendar,
      w.written_year_ce AS w_written_year_ce
    FROM display_rows dr
    INNER JOIN public.works w ON w.id = dr.work_id
    LEFT JOIN public.books b ON b.id = dr.book_id
    ORDER BY
      CASE WHEN sort_by = 'newest' THEN COALESCE(dr.publication_year_solar, dr.premiere_year_solar) END DESC NULLS LAST,
      CASE WHEN sort_by = 'oldest' THEN COALESCE(dr.publication_year_solar, dr.premiere_year_solar) END ASC NULLS LAST,
      CASE WHEN sort_by = 'written_year_desc' THEN COALESCE(dr.original_year_ce, w.written_year_ce) END DESC NULLS LAST,
      CASE WHEN sort_by = 'written_year_asc' THEN COALESCE(dr.original_year_ce, w.written_year_ce) END ASC NULLS LAST,
      CASE WHEN sort_by = 'title_asc' THEN dr.title_fa END ASC,
      CASE WHEN sort_by = 'title_desc' THEN dr.title_fa END DESC,
      CASE WHEN sort_by = 'pages_desc' THEN COALESCE(dr.page_count, b.total_page_count) END DESC NULLS LAST,
      CASE WHEN sort_by = 'pages_asc' THEN COALESCE(dr.page_count, b.total_page_count) END ASC NULLS LAST,
      CASE WHEN sort_by = 'created_desc' THEN dr.created_at END DESC NULLS LAST,
      CASE WHEN sort_by = 'created_asc' THEN dr.created_at END ASC NULLS LAST,
      dr.title_fa ASC,
      dr.id ASC
    LIMIT v_size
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
    COALESCE(p.translator_latin, '{}'::text[]) AS translator_latin,
    p.translated_from_language,
    p.is_verified,
    COALESCE(p.is_auto_hidden, false) AS is_auto_hidden,
    p.flag_count,
    p.script_sample_path,
    p.script_sample_page_count,
    p.script_sample_note,
    COALESCE(p.allow_contact_requests, true) AS allow_contact_requests,
    p.book_id,
    p.b_title_fa AS book_title_fa,
    p.b_total_page_count AS book_total_page_count,
    p.b_is_collection AS book_is_collection,
    CASE
      WHEN p.book_id IS NOT NULL THEN (
        SELECT COUNT(*) FROM public.farsi_editions fe_b
        WHERE fe_b.book_id = p.book_id
          AND (
            (NOT COALESCE(verified_only, false) AND v_is_mod)
            OR fe_b.is_verified = true
          )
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
      SELECT COUNT(*) FROM public.farsi_editions fe2
      WHERE fe2.work_id = p.w_id
        AND (
          (NOT COALESCE(verified_only, false) AND v_is_mod)
          OR fe2.is_verified = true
          OR (
            NOT COALESCE(verified_only, false)
            AND (fe2.publication_status = 'staged_unpublished' OR fe2.publication_status = 'unproduced')
            AND fe2.submitted_by IS NOT NULL
            AND COALESCE(fe2.is_auto_hidden, false) = false
          )
        )
    ) AS work_edition_count,
    p.matched_ed_cnt AS matched_edition_count,
    (
      SELECT json_agg(json_build_object(
        'taxonomy_id', et.taxonomy_id,
        'taxonomy', json_build_object('id', t.id, 'label_fa', t.label_fa)
      ))
      FROM public.edition_tags et
      INNER JOIN public.taxonomy t ON t.id = et.taxonomy_id
      WHERE et.farsi_edition_id = p.id
    ) AS edition_tags,
    (
      SELECT json_agg(json_build_object(
        'id', er.id,
        'url', er.url,
        'ref_type', er.ref_type,
        'title', er.title
      ))
      FROM public.external_references er
      WHERE er.farsi_edition_id = p.id
    ) AS external_references,
    COALESCE(
      (
        SELECT json_agg(
          json_build_object(
            'id', pr.id,
            'work_id', pr.work_id,
            'farsi_edition_id', pr.farsi_edition_id,
            'director_fa', pr.director_fa,
            'cast_fa', COALESCE(pr.cast_fa, '{}'::text[]),
            'crew', COALESCE(pr.crew, '[]'::jsonb),
            'venue', pr.venue,
            'city', pr.city,
            'year_solar', pr.year_solar,
            'year_gregorian', pr.year_gregorian,
            'theater_group', pr.theater_group,
            'festival', pr.festival,
            'source_url', pr.source_url,
            'notes', pr.notes,
            'is_premiere', pr.is_premiere,
            'is_verified', pr.is_verified,
            'created_at', pr.created_at
          )
          ORDER BY pr.is_premiere DESC, pr.year_solar ASC NULLS LAST, pr.created_at ASC
        )
        FROM public.productions pr
        WHERE pr.farsi_edition_id = p.id
          AND (v_is_mod OR COALESCE(pr.is_auto_hidden, false) = false)
      ),
      '[]'::json
    ) AS productions,
    (SELECT cnt FROM count_query) AS total_count
  FROM paginated p;
END;
$function$;

REVOKE ALL ON FUNCTION public.search_editions(
  text, text, text[], text[], text, integer, integer, text, uuid[],
  integer, integer, boolean, boolean, boolean, boolean, integer, integer,
  integer, integer, integer, integer, integer, integer, boolean, integer, integer, text[], text, boolean,
  integer, integer, text, text[], text, integer, integer, boolean, boolean, boolean, text
) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.search_editions(
  text, text, text[], text[], text, integer, integer, text, uuid[],
  integer, integer, boolean, boolean, boolean, boolean, integer, integer,
  integer, integer, integer, integer, integer, integer, boolean, integer, integer, text[], text, boolean,
  integer, integer, text, text[], text, integer, integer, boolean, boolean, boolean, text
) TO anon, authenticated, service_role;

-- ────────────────────────────────────────────────────────────────────────────
-- 7. Update search_books to use canonical written_year_ce / original_year_ce
-- ────────────────────────────────────────────────────────────────────────────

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
  sort_by text DEFAULT 'newest'::text,
  written_year_min integer DEFAULT NULL::integer,
  written_year_max integer DEFAULT NULL::integer,
  written_year_calendar text DEFAULT 'gregorian'::text,
  publishers text[] DEFAULT '{}'::text[],
  source_language text DEFAULT 'all'::text,
  page_count_min integer DEFAULT NULL::integer,
  page_count_max integer DEFAULT NULL::integer,
  relay_translation_only boolean DEFAULT false,
  translated_from_language_filter text DEFAULT 'all'::text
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
  v_term              TEXT;
  v_key               TEXT;
  v_compact_key       TEXT;
  v_pub_key           TEXT;
  v_scope             TEXT;
  v_status            TEXT;
  v_source_type       TEXT;
  v_source_language   TEXT;
  v_translated_from_language TEXT;
  v_page              INTEGER;
  v_size              INTEGER;
  offset_val          INTEGER;
  search_pattern      TEXT;
  key_pattern         TEXT;
  compact_key_pattern TEXT;
  pub_key_pattern     TEXT;
  v_playwrights       TEXT[];
  v_translators       TEXT[];
  v_publishers        TEXT[];
  v_publisher_keys    TEXT[];
  v_wy_cal            TEXT;
  v_wy_min_greg       INTEGER;
  v_wy_max_greg       INTEGER;
BEGIN
  IF COALESCE(verified_only, false) = false
     AND public.get_user_role() NOT IN ('moderator'::public.user_role_enum, 'admin'::public.user_role_enum)
  THEN
    verified_only := true;
  END IF;

  v_term := COALESCE(public.normalize_farsi_text(search_term), '');
  v_key := COALESCE(public.normalize_farsi_search_key(search_term), '');
  v_compact_key := COALESCE(public.normalize_farsi_compact_key(search_term), '');
  v_pub_key := COALESCE(public.normalize_publisher_key(search_term), '');
  v_scope := COALESCE(NULLIF(btrim(search_scope), ''), 'all');
  v_status := COALESCE(NULLIF(btrim(status), ''), 'all');
  v_source_type := COALESCE(NULLIF(btrim(source_type), ''), 'all');
  v_source_language := lower(COALESCE(NULLIF(btrim(source_language), ''), 'all'));
  v_translated_from_language := lower(COALESCE(NULLIF(btrim(translated_from_language_filter), ''), 'all'));
  v_page := GREATEST(1, LEAST(COALESCE(page_number, 1), 10000));
  v_size := GREATEST(1, LEAST(COALESCE(page_size, 20), 100));
  offset_val := (v_page - 1) * v_size;
  search_pattern := '%' || public.escape_like_pattern(v_term) || '%';
  key_pattern := '%' || public.escape_like_pattern(v_key) || '%';
  compact_key_pattern := '%' || public.escape_like_pattern(v_compact_key) || '%';
  pub_key_pattern := '%' || public.escape_like_pattern(v_pub_key) || '%';

  v_wy_cal := CASE WHEN lower(btrim(COALESCE(written_year_calendar, ''))) = 'solar' THEN 'solar' ELSE 'gregorian' END;
  v_wy_min_greg := public.to_canonical_year_ce(written_year_min, v_wy_cal, NULL);
  v_wy_max_greg := public.to_canonical_year_ce(written_year_max, v_wy_cal, NULL);

  v_playwrights := COALESCE(
    ARRAY(
      SELECT DISTINCT n
      FROM unnest(COALESCE(playwrights, '{}'::text[])) AS x,
           LATERAL (SELECT COALESCE(public.normalize_farsi_text(x), '') AS n) s
      WHERE n <> ''
    ),
    '{}'::text[]
  );

  v_translators := COALESCE(
    ARRAY(
      SELECT DISTINCT n
      FROM unnest(COALESCE(translators, '{}'::text[])) AS x,
           LATERAL (SELECT COALESCE(public.normalize_farsi_text(x), '') AS n) s
      WHERE n <> ''
    ),
    '{}'::text[]
  );

  v_publishers := COALESCE(
    ARRAY(
      SELECT DISTINCT n
      FROM unnest(COALESCE(publishers, '{}'::text[])) AS x,
           LATERAL (SELECT COALESCE(public.normalize_farsi_text(x), '') AS n) s
      WHERE n <> ''
    ),
    '{}'::text[]
  );

  v_publisher_keys := COALESCE(
    ARRAY(
      SELECT DISTINCT k
      FROM unnest(COALESCE(publishers, '{}'::text[])) AS x,
           LATERAL (SELECT COALESCE(public.normalize_publisher_key(x), '') AS k) s
      WHERE k <> ''
    ),
    '{}'::text[]
  );

  RETURN QUERY
  WITH matching_books AS (
    SELECT DISTINCT b.*
    FROM public.books b
    INNER JOIN public.farsi_editions e ON e.book_id = b.id
    INNER JOIN public.works w ON w.id = e.work_id
    WHERE (NOT COALESCE(verified_only, false) OR e.is_verified = true)
      AND (NOT COALESCE(collection_only, false) OR b.is_collection = true)
      AND (v_status = 'all' OR b.publication_status = v_status)
      AND (year_min IS NULL OR b.publication_year_solar >= year_min)
      AND (year_max IS NULL OR b.publication_year_solar <= year_max)
      AND (
        v_wy_min_greg IS NULL
        OR COALESCE(e.original_year_ce, w.written_year_ce) >= v_wy_min_greg
      )
      AND (
        v_wy_max_greg IS NULL
        OR COALESCE(e.original_year_ce, w.written_year_ce) <= v_wy_max_greg
      )
      AND (page_count_min IS NULL OR b.total_page_count >= page_count_min)
      AND (page_count_max IS NULL OR b.total_page_count <= page_count_max)
      AND (v_source_type = 'all' OR
           (v_source_type = 'fa' AND w.source_language = 'fa') OR
           (v_source_type = 'translated' AND w.source_language != 'fa'))
      AND (v_source_language = 'all' OR lower(COALESCE(w.source_language, '')) = v_source_language)
      AND (NOT COALESCE(relay_translation_only, false) OR e.translated_from_language IS NOT NULL)
      AND (v_translated_from_language = 'all' OR lower(COALESCE(e.translated_from_language, '')) = v_translated_from_language)
      AND (array_length(v_playwrights, 1) IS NULL OR w.playwright_fa && v_playwrights OR COALESCE(w.playwright_latin, '{}'::text[]) && v_playwrights OR COALESCE(w.playwright_aliases, '{}'::text[]) && v_playwrights)
      AND (array_length(v_translators, 1) IS NULL OR e.translator_fa && v_translators OR COALESCE(e.translator_latin, '{}'::text[]) && v_translators)
      AND (
        array_length(v_publishers, 1) IS NULL
        OR COALESCE(public.normalize_farsi_text(b.publisher), '') = ANY(v_publishers)
        OR COALESCE(public.normalize_farsi_text(e.publisher), '') = ANY(v_publishers)
        OR (
          array_length(v_publisher_keys, 1) IS NOT NULL
          AND (
            COALESCE(public.normalize_publisher_key(b.publisher), '') = ANY(v_publisher_keys)
            OR COALESCE(public.normalize_publisher_key(e.publisher), '') = ANY(v_publisher_keys)
          )
        )
      )
      AND (
        v_term = '' OR
        (v_scope = 'title' AND (
          b.title_fa ILIKE search_pattern ESCAPE '\' OR
          COALESCE(public.normalize_farsi_search_key(b.title_fa), '') ILIKE key_pattern ESCAPE '\' OR
          (char_length(v_compact_key) >= 3 AND COALESCE(public.normalize_farsi_compact_key(b.title_fa), '') ILIKE compact_key_pattern ESCAPE '\') OR
          e.title_fa ILIKE search_pattern ESCAPE '\' OR
          COALESCE(public.normalize_farsi_search_key(e.title_fa), '') ILIKE key_pattern ESCAPE '\' OR
          (char_length(v_compact_key) >= 3 AND COALESCE(public.normalize_farsi_compact_key(e.title_fa), '') ILIKE compact_key_pattern ESCAPE '\') OR
          w.original_title ILIKE search_pattern ESCAPE '\' OR
          COALESCE(public.normalize_farsi_search_key(w.original_title), '') ILIKE key_pattern ESCAPE '\' OR
          (char_length(v_compact_key) >= 3 AND COALESCE(public.normalize_farsi_compact_key(w.original_title), '') ILIKE compact_key_pattern ESCAPE '\') OR
          w.title_en ILIKE search_pattern ESCAPE '\'
        )) OR
        (v_scope = 'publisher' AND (
          b.publisher ILIKE search_pattern ESCAPE '\' OR
          COALESCE(public.normalize_farsi_search_key(b.publisher), '') ILIKE key_pattern ESCAPE '\' OR
          (char_length(v_compact_key) >= 3 AND COALESCE(public.normalize_farsi_compact_key(b.publisher), '') ILIKE compact_key_pattern ESCAPE '\') OR
          (v_pub_key <> '' AND COALESCE(public.normalize_publisher_key(b.publisher), '') ILIKE pub_key_pattern ESCAPE '\')
        )) OR
        (v_scope = 'author' AND (
          EXISTS (
            SELECT 1 FROM unnest(w.playwright_fa) AS pw
            WHERE pw ILIKE search_pattern ESCAPE '\'
               OR COALESCE(public.normalize_farsi_search_key(pw), '') ILIKE key_pattern ESCAPE '\'
               OR (char_length(v_compact_key) >= 3 AND COALESCE(public.normalize_farsi_compact_key(pw), '') ILIKE compact_key_pattern ESCAPE '\')
          ) OR
          EXISTS (SELECT 1 FROM unnest(COALESCE(w.playwright_latin, '{}'::text[])) AS pl WHERE pl ILIKE search_pattern ESCAPE '\') OR
          EXISTS (
            SELECT 1 FROM unnest(COALESCE(w.playwright_aliases, '{}'::text[])) AS pa
            WHERE pa ILIKE search_pattern ESCAPE '\'
               OR COALESCE(public.normalize_farsi_search_key(pa), '') ILIKE key_pattern ESCAPE '\'
               OR (char_length(v_compact_key) >= 3 AND COALESCE(public.normalize_farsi_compact_key(pa), '') ILIKE compact_key_pattern ESCAPE '\')
          )
        )) OR
        (v_scope = 'translator' AND (
          EXISTS (
            SELECT 1 FROM unnest(e.translator_fa) AS tr
            WHERE tr ILIKE search_pattern ESCAPE '\'
               OR COALESCE(public.normalize_farsi_search_key(tr), '') ILIKE key_pattern ESCAPE '\'
               OR (char_length(v_compact_key) >= 3 AND COALESCE(public.normalize_farsi_compact_key(tr), '') ILIKE compact_key_pattern ESCAPE '\')
          ) OR
          EXISTS (
            SELECT 1 FROM unnest(COALESCE(e.translator_latin, '{}'::text[])) AS tl
            WHERE tl ILIKE search_pattern ESCAPE '\'
          )
        )) OR
        (v_scope = 'synopsis' AND (
          COALESCE(public.normalize_farsi_text(e.synopsis), '') ILIKE search_pattern ESCAPE '\' OR
          COALESCE(public.normalize_farsi_search_key(e.synopsis), '') ILIKE key_pattern ESCAPE '\' OR
          (char_length(v_compact_key) >= 3 AND COALESCE(public.normalize_farsi_compact_key(e.synopsis), '') ILIKE compact_key_pattern ESCAPE '\')
        )) OR
        (v_scope = 'all' AND (
          b.title_fa ILIKE search_pattern ESCAPE '\' OR
          COALESCE(public.normalize_farsi_search_key(b.title_fa), '') ILIKE key_pattern ESCAPE '\' OR
          (char_length(v_compact_key) >= 3 AND COALESCE(public.normalize_farsi_compact_key(b.title_fa), '') ILIKE compact_key_pattern ESCAPE '\') OR
          b.publisher ILIKE search_pattern ESCAPE '\' OR
          COALESCE(public.normalize_farsi_search_key(b.publisher), '') ILIKE key_pattern ESCAPE '\' OR
          (char_length(v_compact_key) >= 3 AND COALESCE(public.normalize_farsi_compact_key(b.publisher), '') ILIKE compact_key_pattern ESCAPE '\') OR
          (v_pub_key <> '' AND COALESCE(public.normalize_publisher_key(b.publisher), '') ILIKE pub_key_pattern ESCAPE '\') OR
          b.isbn ILIKE search_pattern ESCAPE '\' OR
          e.title_fa ILIKE search_pattern ESCAPE '\' OR
          COALESCE(public.normalize_farsi_search_key(e.title_fa), '') ILIKE key_pattern ESCAPE '\' OR
          (char_length(v_compact_key) >= 3 AND COALESCE(public.normalize_farsi_compact_key(e.title_fa), '') ILIKE compact_key_pattern ESCAPE '\') OR
          w.original_title ILIKE search_pattern ESCAPE '\' OR
          COALESCE(public.normalize_farsi_search_key(w.original_title), '') ILIKE key_pattern ESCAPE '\' OR
          (char_length(v_compact_key) >= 3 AND COALESCE(public.normalize_farsi_compact_key(w.original_title), '') ILIKE compact_key_pattern ESCAPE '\') OR
          w.title_en ILIKE search_pattern ESCAPE '\' OR
          EXISTS (
            SELECT 1 FROM unnest(w.playwright_fa) AS pw
            WHERE pw ILIKE search_pattern ESCAPE '\'
               OR COALESCE(public.normalize_farsi_search_key(pw), '') ILIKE key_pattern ESCAPE '\'
               OR (char_length(v_compact_key) >= 3 AND COALESCE(public.normalize_farsi_compact_key(pw), '') ILIKE compact_key_pattern ESCAPE '\')
          ) OR
          EXISTS (SELECT 1 FROM unnest(COALESCE(w.playwright_latin, '{}'::text[])) AS pl WHERE pl ILIKE search_pattern ESCAPE '\') OR
          EXISTS (
            SELECT 1 FROM unnest(COALESCE(w.playwright_aliases, '{}'::text[])) AS pa
            WHERE pa ILIKE search_pattern ESCAPE '\'
               OR COALESCE(public.normalize_farsi_search_key(pa), '') ILIKE key_pattern ESCAPE '\'
               OR (char_length(v_compact_key) >= 3 AND COALESCE(public.normalize_farsi_compact_key(pa), '') ILIKE compact_key_pattern ESCAPE '\')
          ) OR
          EXISTS (
            SELECT 1 FROM unnest(e.translator_fa) AS tr
            WHERE tr ILIKE search_pattern ESCAPE '\'
               OR COALESCE(public.normalize_farsi_search_key(tr), '') ILIKE key_pattern ESCAPE '\'
               OR (char_length(v_compact_key) >= 3 AND COALESCE(public.normalize_farsi_compact_key(tr), '') ILIKE compact_key_pattern ESCAPE '\')
          ) OR
          EXISTS (
            SELECT 1 FROM unnest(COALESCE(e.translator_latin, '{}'::text[])) AS tl
            WHERE tl ILIKE search_pattern ESCAPE '\'
          )
        ))
      )
  ),
  book_written_years AS (
    SELECT
      fe_wy.book_id,
      MAX(COALESCE(fe_wy.original_year_ce, w_wy.written_year_ce)) AS max_written_year,
      MIN(COALESCE(fe_wy.original_year_ce, w_wy.written_year_ce)) AS min_written_year
    FROM public.farsi_editions fe_wy
    INNER JOIN public.works w_wy ON w_wy.id = fe_wy.work_id
    WHERE sort_by IN ('written_year_desc', 'written_year_asc')
      AND fe_wy.book_id IN (SELECT id FROM matching_books)
      AND (NOT COALESCE(verified_only, false) OR fe_wy.is_verified = true)
    GROUP BY fe_wy.book_id
  ),
  count_q AS (
    SELECT COUNT(*) AS cnt FROM matching_books
  ),
  paginated AS (
    SELECT mb.*
    FROM matching_books mb
    LEFT JOIN book_written_years bwy ON bwy.book_id = mb.id
    ORDER BY
      CASE WHEN sort_by = 'newest' THEN mb.publication_year_solar END DESC NULLS LAST,
      CASE WHEN sort_by = 'oldest' THEN mb.publication_year_solar END ASC NULLS LAST,
      CASE WHEN sort_by = 'written_year_desc' THEN bwy.max_written_year END DESC NULLS LAST,
      CASE WHEN sort_by = 'written_year_asc' THEN bwy.min_written_year END ASC NULLS LAST,
      CASE WHEN sort_by = 'title_asc' THEN mb.title_fa END ASC,
      CASE WHEN sort_by = 'title_desc' THEN mb.title_fa END DESC,
      CASE WHEN sort_by = 'pages_desc' THEN mb.total_page_count END DESC NULLS LAST,
      CASE WHEN sort_by = 'pages_asc' THEN mb.total_page_count END ASC NULLS LAST,
      CASE WHEN sort_by = 'created_desc' THEN mb.created_at END DESC NULLS LAST,
      CASE WHEN sort_by = 'created_asc' THEN mb.created_at END ASC NULLS LAST,
      mb.title_fa ASC,
      mb.id ASC
    LIMIT v_size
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
    (SELECT COUNT(*) FROM public.farsi_editions fe WHERE fe.book_id = p.id AND (NOT COALESCE(verified_only, false) OR fe.is_verified = true)) AS play_count,
    COALESCE(
      (
        SELECT array_agg(DISTINCT pw)
        FROM public.farsi_editions fe
        INNER JOIN public.works w ON w.id = fe.work_id
        CROSS JOIN LATERAL unnest(w.playwright_fa) AS pw
        WHERE fe.book_id = p.id AND (NOT COALESCE(verified_only, false) OR fe.is_verified = true)
      ),
      '{}'::text[]
    ) AS playwrights_fa,
    COALESCE(
      (
        SELECT array_agg(DISTINCT tr)
        FROM public.farsi_editions fe
        CROSS JOIN LATERAL unnest(fe.translator_fa) AS tr
        WHERE fe.book_id = p.id AND (NOT COALESCE(verified_only, false) OR fe.is_verified = true)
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
        WHERE fe.book_id = p.id AND (NOT COALESCE(verified_only, false) OR fe.is_verified = true)
      ),
      '[]'::json
    ) AS plays,
    (SELECT cnt FROM count_q) AS total_count
  FROM paginated p;
END;
$function$;

REVOKE ALL ON FUNCTION public.search_books(
  text, text, text[], text[], text, integer, integer, text, boolean, boolean,
  integer, integer, text, integer, integer, text, text[], text, integer, integer,
  boolean, text
) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.search_books(
  text, text, text[], text[], text, integer, integer, text, boolean, boolean,
  integer, integer, text, integer, integer, text, text[], text, integer, integer,
  boolean, text
) TO anon, authenticated, service_role;

-- ────────────────────────────────────────────────────────────────────────────
-- 8. Update search_productions to use canonical written_year_ce
-- ────────────────────────────────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION public.search_productions (
  search_term text DEFAULT ''::text,
  city_filter text DEFAULT ''::text,
  director_filter text DEFAULT ''::text,
  festival_filter text DEFAULT ''::text,
  playwrights text[] DEFAULT '{}'::text[],
  source_type text DEFAULT 'all'::text,
  year_min integer DEFAULT NULL::integer,
  year_max integer DEFAULT NULL::integer,
  cast_min integer DEFAULT NULL::integer,
  cast_max integer DEFAULT NULL::integer,
  monologue_only boolean DEFAULT false,
  duration_min integer DEFAULT NULL::integer,
  duration_max integer DEFAULT NULL::integer,
  age_groups text[] DEFAULT '{}'::text[],
  verified_only boolean DEFAULT false,
  page_number integer DEFAULT 1,
  page_size integer DEFAULT 20,
  sort_by text DEFAULT 'newest'::text,
  written_year_min integer DEFAULT NULL::integer,
  written_year_max integer DEFAULT NULL::integer,
  written_year_calendar text DEFAULT 'gregorian'::text,
  source_language_filter text DEFAULT 'all'::text,
  relay_translation_only boolean DEFAULT false,
  translated_from_language_filter text DEFAULT 'all'::text
)
RETURNS TABLE (
  edition_id uuid,
  work_id uuid,
  title_fa text,
  original_title text,
  title_en text,
  source_language text,
  playwright_fa text[],
  playwright_latin text[],
  translator_fa text[],
  translator_latin text[],
  translated_from_language text,
  publication_status text,
  original_year integer,
  original_year_calendar text,
  synopsis text,
  cast_men integer,
  cast_women integer,
  cast_nonspecific integer,
  cast_total integer,
  duration_minutes integer,
  cast_age_groups text[],
  is_verified boolean,
  is_auto_hidden boolean,
  flag_count integer,
  can_edit_play boolean,
  premiere_year_solar integer,
  production_count bigint,
  productions json,
  edition_tags json,
  total_count bigint
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_is_mod             boolean;
  v_user_id            uuid;
  v_email_confirmed    boolean;
  v_term               text;
  v_key                text;
  v_compact_key        text;
  v_city               text;
  v_city_key           text;
  v_city_compact       text;
  v_director           text;
  v_director_key       text;
  v_director_compact   text;
  v_festival           text;
  v_festival_key       text;
  v_festival_compact   text;
  v_source_type        text;
  v_source_language    text;
  v_translated_from_language text;
  v_page               integer;
  v_size               integer;
  offset_val           integer;
  search_pattern       text;
  key_pattern          text;
  compact_key_pattern  text;
  city_pattern         text;
  city_compact_pattern text;
  dir_pattern          text;
  dir_compact_pattern  text;
  fest_pattern         text;
  fest_compact_pattern text;
  v_playwrights        text[];
  v_wy_cal             text;
  v_wy_min_greg        integer;
  v_wy_max_greg        integer;
BEGIN
  v_is_mod := public.get_user_role() IN ('moderator'::public.user_role_enum, 'admin'::public.user_role_enum);
  v_user_id := auth.uid();
  v_email_confirmed := CASE WHEN v_user_id IS NOT NULL THEN public.is_email_confirmed() ELSE false END;
  v_term := COALESCE(public.normalize_farsi_text(search_term), '');
  v_key := COALESCE(public.normalize_farsi_search_key(search_term), '');
  v_compact_key := COALESCE(public.normalize_farsi_compact_key(search_term), '');
  v_city := COALESCE(public.normalize_farsi_text(city_filter), '');
  v_city_key := COALESCE(public.normalize_farsi_search_key(city_filter), '');
  v_city_compact := COALESCE(public.normalize_farsi_compact_key(city_filter), '');
  v_director := COALESCE(public.normalize_farsi_text(director_filter), '');
  v_director_key := COALESCE(public.normalize_farsi_search_key(director_filter), '');
  v_director_compact := COALESCE(public.normalize_farsi_compact_key(director_filter), '');
  v_festival := COALESCE(public.normalize_farsi_text(festival_filter), '');
  v_festival_key := COALESCE(public.normalize_farsi_search_key(festival_filter), '');
  v_festival_compact := COALESCE(public.normalize_farsi_compact_key(festival_filter), '');
  v_source_type := COALESCE(NULLIF(btrim(source_type), ''), 'all');
  v_source_language := lower(COALESCE(NULLIF(btrim(source_language_filter), ''), 'all'));
  v_translated_from_language := lower(COALESCE(NULLIF(btrim(translated_from_language_filter), ''), 'all'));
  v_page := GREATEST(1, LEAST(COALESCE(page_number, 1), 10000));
  v_size := GREATEST(1, LEAST(COALESCE(page_size, 20), 100));
  offset_val := (v_page - 1) * v_size;

  search_pattern := '%' || public.escape_like_pattern(v_term) || '%';
  key_pattern := '%' || public.escape_like_pattern(v_key) || '%';
  compact_key_pattern := '%' || public.escape_like_pattern(v_compact_key) || '%';
  city_pattern := '%' || public.escape_like_pattern(v_city_key) || '%';
  city_compact_pattern := '%' || public.escape_like_pattern(v_city_compact) || '%';
  dir_pattern := '%' || public.escape_like_pattern(v_director_key) || '%';
  dir_compact_pattern := '%' || public.escape_like_pattern(v_director_compact) || '%';
  fest_pattern := '%' || public.escape_like_pattern(v_festival_key) || '%';
  fest_compact_pattern := '%' || public.escape_like_pattern(v_festival_compact) || '%';

  v_wy_cal := CASE WHEN lower(btrim(COALESCE(written_year_calendar, ''))) = 'solar' THEN 'solar' ELSE 'gregorian' END;
  v_wy_min_greg := public.to_canonical_year_ce(written_year_min, v_wy_cal, NULL);
  v_wy_max_greg := public.to_canonical_year_ce(written_year_max, v_wy_cal, NULL);

  v_playwrights := COALESCE(
    ARRAY(
      SELECT DISTINCT n
      FROM unnest(COALESCE(playwrights, '{}'::text[])) AS x,
           LATERAL (SELECT COALESCE(public.normalize_farsi_text(x), '') AS n) s
      WHERE n <> ''
    ),
    '{}'::text[]
  );

  RETURN QUERY
  WITH matching_staged AS (
    SELECT
      e.*,
      w.original_title AS w_original_title,
      w.title_en AS w_title_en,
      w.source_language AS w_source_language,
      w.playwright_fa AS w_playwright_fa,
      COALESCE(w.playwright_latin, '{}'::text[]) AS w_playwright_latin,
      w.written_year AS w_written_year,
      w.written_year_calendar AS w_written_year_calendar,
      w.written_year_ce AS w_written_year_ce,
      (
        SELECT pr.year_solar
        FROM public.productions pr
        WHERE pr.farsi_edition_id = e.id
          AND (v_is_mod OR COALESCE(pr.is_auto_hidden, false) = false)
        ORDER BY pr.is_premiere DESC, pr.year_solar ASC NULLS LAST, pr.created_at ASC
        LIMIT 1
      ) AS prem_year_solar
    FROM public.farsi_editions e
    INNER JOIN public.works w ON w.id = e.work_id
    WHERE e.publication_status = 'staged_unpublished'
      AND (
        (NOT COALESCE(verified_only, false) AND v_is_mod)
        OR e.is_verified = true
        OR (
          NOT COALESCE(verified_only, false)
          AND e.submitted_by IS NOT NULL
          AND COALESCE(e.is_auto_hidden, false) = false
        )
      )
      AND (v_source_type = 'all'
           OR (v_source_type = 'fa' AND w.source_language = 'fa')
           OR (v_source_type = 'translated' AND w.source_language <> 'fa'))
      AND (v_source_language = 'all' OR lower(COALESCE(w.source_language, '')) = v_source_language)
      AND (NOT COALESCE(relay_translation_only, false) OR e.translated_from_language IS NOT NULL)
      AND (v_translated_from_language = 'all' OR lower(COALESCE(e.translated_from_language, '')) = v_translated_from_language)
      AND (array_length(v_playwrights, 1) IS NULL
           OR w.playwright_fa && v_playwrights
           OR COALESCE(w.playwright_latin, '{}'::text[]) && v_playwrights
           OR COALESCE(w.playwright_aliases, '{}'::text[]) && v_playwrights)
      AND (cast_min IS NULL OR e.cast_total >= cast_min)
      AND (cast_max IS NULL OR e.cast_total <= cast_max)
      AND (NOT COALESCE(monologue_only, false) OR e.cast_total = 1)
      AND (duration_min IS NULL OR e.duration_minutes >= duration_min)
      AND (duration_max IS NULL OR e.duration_minutes <= duration_max)
      AND (array_length(age_groups, 1) IS NULL OR COALESCE(e.cast_age_groups, '{}'::text[]) && age_groups)
      AND (
        year_min IS NULL OR EXISTS (
          SELECT 1 FROM public.productions pr
          WHERE pr.farsi_edition_id = e.id
            AND (v_is_mod OR COALESCE(pr.is_auto_hidden, false) = false)
            AND pr.year_solar >= year_min
        )
      )
      AND (
        year_max IS NULL OR EXISTS (
          SELECT 1 FROM public.productions pr
          WHERE pr.farsi_edition_id = e.id
            AND (v_is_mod OR COALESCE(pr.is_auto_hidden, false) = false)
            AND pr.year_solar <= year_max
        )
      )
      AND (
        v_wy_min_greg IS NULL
        OR COALESCE(e.original_year_ce, w.written_year_ce) >= v_wy_min_greg
      )
      AND (
        v_wy_max_greg IS NULL
        OR COALESCE(e.original_year_ce, w.written_year_ce) <= v_wy_max_greg
      )
      AND (
        v_city = '' OR EXISTS (
          SELECT 1 FROM public.productions pr
          WHERE pr.farsi_edition_id = e.id
            AND (v_is_mod OR COALESCE(pr.is_auto_hidden, false) = false)
            AND (
              COALESCE(public.normalize_farsi_search_key(pr.city), '') ILIKE city_pattern ESCAPE '\'
              OR (char_length(v_city_compact) >= 3 AND COALESCE(public.normalize_farsi_compact_key(pr.city), '') ILIKE city_compact_pattern ESCAPE '\')
            )
        )
      )
      AND (
        v_director = '' OR EXISTS (
          SELECT 1 FROM public.productions pr, LATERAL unnest(pr.director_fa) AS d
          WHERE pr.farsi_edition_id = e.id
            AND (v_is_mod OR COALESCE(pr.is_auto_hidden, false) = false)
            AND (
              COALESCE(public.normalize_farsi_search_key(d), '') ILIKE dir_pattern ESCAPE '\'
              OR (char_length(v_director_compact) >= 3 AND COALESCE(public.normalize_farsi_compact_key(d), '') ILIKE dir_compact_pattern ESCAPE '\')
            )
        )
      )
      AND (
        v_festival = '' OR EXISTS (
          SELECT 1 FROM public.productions pr
          WHERE pr.farsi_edition_id = e.id
            AND (v_is_mod OR COALESCE(pr.is_auto_hidden, false) = false)
            AND (
              COALESCE(public.normalize_farsi_search_key(pr.festival), '') ILIKE fest_pattern ESCAPE '\'
              OR (char_length(v_festival_compact) >= 3 AND COALESCE(public.normalize_farsi_compact_key(pr.festival), '') ILIKE fest_compact_pattern ESCAPE '\')
            )
        )
      )
      AND (
        v_term = '' OR
        e.title_fa ILIKE search_pattern ESCAPE '\' OR
        COALESCE(public.normalize_farsi_search_key(e.title_fa), '') ILIKE key_pattern ESCAPE '\' OR
        (char_length(v_compact_key) >= 3 AND COALESCE(public.normalize_farsi_compact_key(e.title_fa), '') ILIKE compact_key_pattern ESCAPE '\') OR
        w.original_title ILIKE search_pattern ESCAPE '\' OR
        COALESCE(public.normalize_farsi_search_key(w.original_title), '') ILIKE key_pattern ESCAPE '\' OR
        (char_length(v_compact_key) >= 3 AND COALESCE(public.normalize_farsi_compact_key(w.original_title), '') ILIKE compact_key_pattern ESCAPE '\') OR
        w.title_en ILIKE search_pattern ESCAPE '\' OR
        EXISTS (
          SELECT 1 FROM unnest(w.playwright_fa) AS pw
          WHERE pw ILIKE search_pattern ESCAPE '\'
             OR COALESCE(public.normalize_farsi_search_key(pw), '') ILIKE key_pattern ESCAPE '\'
             OR (char_length(v_compact_key) >= 3 AND COALESCE(public.normalize_farsi_compact_key(pw), '') ILIKE compact_key_pattern ESCAPE '\')
        ) OR
        EXISTS (
          SELECT 1 FROM unnest(COALESCE(w.playwright_latin, '{}'::text[])) AS pl
          WHERE pl ILIKE search_pattern ESCAPE '\'
        ) OR
        EXISTS (
          SELECT 1 FROM unnest(COALESCE(w.playwright_aliases, '{}'::text[])) AS pa
          WHERE pa ILIKE search_pattern ESCAPE '\'
             OR COALESCE(public.normalize_farsi_search_key(pa), '') ILIKE key_pattern ESCAPE '\'
             OR (char_length(v_compact_key) >= 3 AND COALESCE(public.normalize_farsi_compact_key(pa), '') ILIKE compact_key_pattern ESCAPE '\')
        ) OR
        EXISTS (
          SELECT 1 FROM unnest(COALESCE(e.translator_fa, '{}'::text[])) AS tr
          WHERE tr ILIKE search_pattern ESCAPE '\'
             OR COALESCE(public.normalize_farsi_search_key(tr), '') ILIKE key_pattern ESCAPE '\'
             OR (char_length(v_compact_key) >= 3 AND COALESCE(public.normalize_farsi_compact_key(tr), '') ILIKE compact_key_pattern ESCAPE '\')
        ) OR
        EXISTS (
          SELECT 1 FROM unnest(COALESCE(e.translator_latin, '{}'::text[])) AS tl
          WHERE tl ILIKE search_pattern ESCAPE '\'
        ) OR
        EXISTS (
          SELECT 1 FROM public.productions pr
          WHERE pr.farsi_edition_id = e.id
            AND (v_is_mod OR COALESCE(pr.is_auto_hidden, false) = false)
            AND (
              COALESCE(public.normalize_farsi_search_key(pr.venue), '') ILIKE key_pattern ESCAPE '\' OR
              (char_length(v_compact_key) >= 3 AND COALESCE(public.normalize_farsi_compact_key(pr.venue), '') ILIKE compact_key_pattern ESCAPE '\') OR
              COALESCE(public.normalize_farsi_search_key(pr.city), '') ILIKE key_pattern ESCAPE '\' OR
              (char_length(v_compact_key) >= 3 AND COALESCE(public.normalize_farsi_compact_key(pr.city), '') ILIKE compact_key_pattern ESCAPE '\') OR
              COALESCE(public.normalize_farsi_search_key(pr.festival), '') ILIKE key_pattern ESCAPE '\' OR
              (char_length(v_compact_key) >= 3 AND COALESCE(public.normalize_farsi_compact_key(pr.festival), '') ILIKE compact_key_pattern ESCAPE '\') OR
              COALESCE(public.normalize_farsi_search_key(pr.theater_group), '') ILIKE key_pattern ESCAPE '\' OR
              (char_length(v_compact_key) >= 3 AND COALESCE(public.normalize_farsi_compact_key(pr.theater_group), '') ILIKE compact_key_pattern ESCAPE '\') OR
              EXISTS (
                SELECT 1 FROM unnest(pr.director_fa) AS d
                WHERE d ILIKE search_pattern ESCAPE '\'
                   OR COALESCE(public.normalize_farsi_search_key(d), '') ILIKE key_pattern ESCAPE '\'
                   OR (char_length(v_compact_key) >= 3 AND COALESCE(public.normalize_farsi_compact_key(d), '') ILIKE compact_key_pattern ESCAPE '\')
              ) OR
              EXISTS (
                SELECT 1 FROM unnest(COALESCE(pr.cast_fa, '{}'::text[])) AS actor
                WHERE actor ILIKE search_pattern ESCAPE '\'
                   OR COALESCE(public.normalize_farsi_search_key(actor), '') ILIKE key_pattern ESCAPE '\'
                   OR (char_length(v_compact_key) >= 3 AND COALESCE(public.normalize_farsi_compact_key(actor), '') ILIKE compact_key_pattern ESCAPE '\')
              ) OR
              EXISTS (
                SELECT 1 FROM jsonb_array_elements(COALESCE(pr.crew, '[]'::jsonb)) AS cr
                WHERE COALESCE(cr->>'name', '') ILIKE search_pattern ESCAPE '\'
                   OR COALESCE(public.normalize_farsi_search_key(cr->>'name'), '') ILIKE key_pattern ESCAPE '\'
                   OR (char_length(v_compact_key) >= 3 AND COALESCE(public.normalize_farsi_compact_key(cr->>'name'), '') ILIKE compact_key_pattern ESCAPE '\')
                   OR COALESCE(cr->>'role', '') ILIKE search_pattern ESCAPE '\'
              )
            )
        )
      )
  ),
  count_q AS (
    SELECT COUNT(*) AS cnt FROM matching_staged
  ),
  paginated AS (
    SELECT ms.*
    FROM matching_staged ms
    ORDER BY
      CASE WHEN sort_by = 'newest' THEN ms.prem_year_solar END DESC NULLS LAST,
      CASE WHEN sort_by = 'oldest' THEN ms.prem_year_solar END ASC NULLS LAST,
      CASE WHEN sort_by = 'written_year_desc' THEN COALESCE(ms.original_year_ce, ms.w_written_year_ce) END DESC NULLS LAST,
      CASE WHEN sort_by = 'written_year_asc' THEN COALESCE(ms.original_year_ce, ms.w_written_year_ce) END ASC NULLS LAST,
      CASE WHEN sort_by = 'title_asc' THEN ms.title_fa END ASC,
      CASE WHEN sort_by = 'title_desc' THEN ms.title_fa END DESC,
      CASE WHEN sort_by = 'created_desc' THEN ms.created_at END DESC NULLS LAST,
      CASE WHEN sort_by = 'created_asc' THEN ms.created_at END ASC NULLS LAST,
      ms.created_at DESC,
      ms.id ASC
    LIMIT v_size
    OFFSET offset_val
  )
  SELECT
    p.id AS edition_id,
    p.work_id,
    p.title_fa,
    p.w_original_title AS original_title,
    p.w_title_en AS title_en,
    p.w_source_language AS source_language,
    p.w_playwright_fa AS playwright_fa,
    p.w_playwright_latin AS playwright_latin,
    p.translator_fa,
    COALESCE(p.translator_latin, '{}'::text[]) AS translator_latin,
    p.translated_from_language,
    p.publication_status,
    COALESCE(p.original_year, p.w_written_year) AS original_year,
    COALESCE(p.original_year_calendar, p.w_written_year_calendar) AS original_year_calendar,
    p.synopsis,
    p.cast_men,
    p.cast_women,
    p.cast_nonspecific,
    p.cast_total,
    p.duration_minutes,
    COALESCE(p.cast_age_groups, '{}'::text[]) AS cast_age_groups,
    p.is_verified,
    COALESCE(p.is_auto_hidden, false) AS is_auto_hidden,
    COALESCE(p.flag_count, 0) AS flag_count,
    (
      v_is_mod
      OR (
        v_user_id IS NOT NULL
        AND v_email_confirmed
        AND p.submitted_by = v_user_id
        AND p.is_verified = false
        AND COALESCE(p.is_auto_hidden, false) = false
      )
    ) AS can_edit_play,
    p.prem_year_solar AS premiere_year_solar,
    (
      SELECT COUNT(*)
      FROM public.productions pr
      WHERE pr.farsi_edition_id = p.id
        AND (v_is_mod OR COALESCE(pr.is_auto_hidden, false) = false)
    ) AS production_count,
    COALESCE(
      (
        SELECT json_agg(
          json_build_object(
            'id', pr.id,
            'work_id', pr.work_id,
            'farsi_edition_id', pr.farsi_edition_id,
            'director_fa', pr.director_fa,
            'cast_fa', COALESCE(pr.cast_fa, '{}'::text[]),
            'crew', COALESCE(pr.crew, '[]'::jsonb),
            'venue', pr.venue,
            'city', pr.city,
            'year_solar', pr.year_solar,
            'year_gregorian', pr.year_gregorian,
            'theater_group', pr.theater_group,
            'festival', pr.festival,
            'source_url', pr.source_url,
            'notes', pr.notes,
            'is_premiere', pr.is_premiere,
            'is_verified', pr.is_verified,
            'can_edit', (
              v_is_mod
              OR (
                v_user_id IS NOT NULL
                AND v_email_confirmed
                AND pr.submitted_by = v_user_id
                AND pr.is_verified = false
                AND COALESCE(pr.is_auto_hidden, false) = false
              )
            ),
            'created_at', pr.created_at
          )
          ORDER BY pr.is_premiere DESC, pr.year_solar ASC NULLS LAST, pr.created_at ASC
        )
        FROM public.productions pr
        WHERE pr.farsi_edition_id = p.id
          AND (v_is_mod OR COALESCE(pr.is_auto_hidden, false) = false)
      ),
      '[]'::json
    ) AS productions,
    COALESCE(
      (
        SELECT json_agg(json_build_object(
          'taxonomy_id', et.taxonomy_id,
          'taxonomy', json_build_object('id', t.id, 'label_fa', t.label_fa)
        ))
        FROM public.edition_tags et
        INNER JOIN public.taxonomy t ON t.id = et.taxonomy_id
        WHERE et.farsi_edition_id = p.id
      ),
      '[]'::json
    ) AS edition_tags,
    (SELECT cnt FROM count_q) AS total_count
  FROM paginated p;
END;
$function$;

REVOKE ALL ON FUNCTION public.search_productions(
  text, text, text, text, text[], text, integer, integer, integer, integer,
  boolean, integer, integer, text[], boolean, integer, integer, text,
  integer, integer, text, text, boolean, text
) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.search_productions(
  text, text, text, text, text[], text, integer, integer, integer, integer,
  boolean, integer, integer, text[], boolean, integer, integer, text,
  integer, integer, text, text, boolean, text
) TO anon, authenticated, service_role;

-- ────────────────────────────────────────────────────────────────────────────
-- 9. Update get_catalog_stats to read canonical written_year_ce
-- ────────────────────────────────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION public.get_catalog_stats()
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_is_mod boolean;
  v_result json;
BEGIN
  v_is_mod := public.get_user_role() IN ('moderator'::public.user_role_enum, 'admin'::public.user_role_enum);

  WITH visible_editions AS (
    SELECT
      e.id,
      e.work_id,
      e.book_id,
      NULLIF(btrim(e.publisher), '') AS publisher,
      CASE
        WHEN NULLIF(btrim(e.publisher), '') IS NOT NULL
        THEN public.normalize_publisher_key(e.publisher)
        ELSE NULL
      END AS pub_norm,
      e.publication_year_solar,
      e.translator_fa,
      w.source_language,
      w.playwright_fa,
      COALESCE(e.original_year, w.written_year) AS eff_written_year,
      COALESCE(e.original_year_calendar, w.written_year_calendar) AS eff_written_calendar,
      COALESCE(e.original_year_ce, w.written_year_ce) AS eff_written_year_ce
    FROM public.farsi_editions e
    INNER JOIN public.works w ON w.id = e.work_id
    WHERE v_is_mod
       OR e.is_verified = true
       OR ((e.publication_status = 'staged_unpublished' OR e.publication_status = 'unproduced') AND e.submitted_by IS NOT NULL AND COALESCE(e.is_auto_hidden, false) = false)
  ),
  visible_works_written AS (
    SELECT DISTINCT ON (ve.work_id)
      ve.work_id,
      ve.eff_written_year AS written_year,
      ve.eff_written_calendar AS written_calendar,
      ve.eff_written_year_ce AS written_year_greg
    FROM visible_editions ve
    ORDER BY ve.work_id, (ve.eff_written_year_ce IS NULL) ASC, ve.id ASC
  ),
  totals AS (
    SELECT
      COUNT(*)::bigint AS editions,
      COUNT(DISTINCT work_id)::bigint AS works,
      COUNT(DISTINCT book_id) FILTER (WHERE book_id IS NOT NULL)::bigint AS books,
      (SELECT COUNT(DISTINCT public.normalize_farsi_text(pw)) FROM visible_editions ve CROSS JOIN LATERAL unnest(ve.playwright_fa) AS pw WHERE btrim(pw) <> '')::bigint AS playwrights,
      (SELECT COUNT(DISTINCT public.normalize_farsi_text(tr)) FROM visible_editions ve CROSS JOIN LATERAL unnest(ve.translator_fa) AS tr WHERE btrim(tr) <> '')::bigint AS translators,
      COUNT(DISTINCT pub_norm) FILTER (WHERE pub_norm IS NOT NULL)::bigint AS publishers
    FROM visible_editions
  ),
  written_summary AS (
    SELECT
      COUNT(*) FILTER (WHERE written_year_greg IS NOT NULL)::bigint AS works_with_year,
      COUNT(*)::bigint AS total_works,
      MIN(written_year_greg)::integer AS earliest_year_greg,
      MAX(written_year_greg)::integer AS latest_year_greg
    FROM visible_works_written
  ),
  by_lang AS (
    SELECT source_language AS label, COUNT(*)::bigint AS count
    FROM visible_editions
    WHERE source_language IS NOT NULL AND btrim(source_language) <> ''
    GROUP BY source_language
    ORDER BY count DESC, label ASC
    LIMIT 10
  ),
  by_dec AS (
    SELECT
      (FLOOR(publication_year_solar / 10.0) * 10)::int AS dec_num,
      COUNT(*)::bigint AS count
    FROM visible_editions
    WHERE publication_year_solar BETWEEN 1300 AND 1499
    GROUP BY dec_num
    ORDER BY dec_num ASC
  ),
  by_written_period AS (
    SELECT
      period_key AS key,
      period_label AS label,
      min_year,
      max_year,
      COUNT(*)::bigint AS count,
      sort_order
    FROM (
      SELECT
        CASE
          WHEN written_year_greg <= 0 THEN 'bce'
          WHEN written_year_greg BETWEEN 1 AND 1499 THEN 'c1_15'
          WHEN written_year_greg BETWEEN 1500 AND 1699 THEN 'c16_17'
          WHEN written_year_greg BETWEEN 1700 AND 1799 THEN 'c18'
          WHEN written_year_greg BETWEEN 1800 AND 1899 THEN 'c19'
          WHEN written_year_greg BETWEEN 1900 AND 1949 THEN 'c20_1'
          WHEN written_year_greg BETWEEN 1950 AND 1999 THEN 'c20_2'
          ELSE 'c21'
        END AS period_key,
        CASE
          WHEN written_year_greg <= 0 THEN 'پیش از میلاد (دوران باستان)'
          WHEN written_year_greg BETWEEN 1 AND 1499 THEN 'سده‌های ۱ تا ۱۵ میلادی'
          WHEN written_year_greg BETWEEN 1500 AND 1699 THEN 'سده‌های ۱۶ و ۱۷ میلادی'
          WHEN written_year_greg BETWEEN 1700 AND 1799 THEN 'سدهٔ ۱۸ میلادی'
          WHEN written_year_greg BETWEEN 1800 AND 1899 THEN 'سدهٔ ۱۹ میلادی'
          WHEN written_year_greg BETWEEN 1900 AND 1949 THEN '۱۹۰۰ تا ۱۹۴۹ میلادی'
          WHEN written_year_greg BETWEEN 1950 AND 1999 THEN '۱۹۵۰ تا ۱۹۹۹ میلادی'
          ELSE '۲۰۰۰ میلادی به بعد'
        END AS period_label,
        CASE
          WHEN written_year_greg <= 0 THEN NULL::integer
          WHEN written_year_greg BETWEEN 1 AND 1499 THEN 1
          WHEN written_year_greg BETWEEN 1500 AND 1699 THEN 1500
          WHEN written_year_greg BETWEEN 1700 AND 1799 THEN 1700
          WHEN written_year_greg BETWEEN 1800 AND 1899 THEN 1800
          WHEN written_year_greg BETWEEN 1900 AND 1949 THEN 1900
          WHEN written_year_greg BETWEEN 1950 AND 1999 THEN 1950
          ELSE 2000
        END AS min_year,
        CASE
          WHEN written_year_greg <= 0 THEN 0
          WHEN written_year_greg BETWEEN 1 AND 1499 THEN 1499
          WHEN written_year_greg BETWEEN 1500 AND 1699 THEN 1699
          WHEN written_year_greg BETWEEN 1700 AND 1799 THEN 1799
          WHEN written_year_greg BETWEEN 1800 AND 1899 THEN 1899
          WHEN written_year_greg BETWEEN 1900 AND 1949 THEN 1949
          WHEN written_year_greg BETWEEN 1950 AND 1999 THEN 1999
          ELSE NULL::integer
        END AS max_year,
        CASE
          WHEN written_year_greg <= 0 THEN 1
          WHEN written_year_greg BETWEEN 1 AND 1499 THEN 2
          WHEN written_year_greg BETWEEN 1500 AND 1699 THEN 3
          WHEN written_year_greg BETWEEN 1700 AND 1799 THEN 4
          WHEN written_year_greg BETWEEN 1800 AND 1899 THEN 5
          WHEN written_year_greg BETWEEN 1900 AND 1949 THEN 6
          WHEN written_year_greg BETWEEN 1950 AND 1999 THEN 7
          ELSE 8
        END AS sort_order
      FROM visible_works_written
      WHERE written_year_greg IS NOT NULL
    ) bucketed
    GROUP BY period_key, period_label, min_year, max_year, sort_order
    ORDER BY sort_order ASC
  ),
  by_written_dec_solar AS (
    SELECT
      (FLOOR(written_year / 10.0) * 10)::int AS dec_num,
      COUNT(*)::bigint AS count
    FROM visible_works_written
    WHERE written_calendar = 'solar'
      AND written_year BETWEEN 1200 AND 1499
    GROUP BY dec_num
    ORDER BY dec_num ASC
  ),
  top_pub AS (
    SELECT
      (
        SELECT ve2.publisher
        FROM visible_editions ve2
        WHERE ve2.pub_norm = ve.pub_norm
        GROUP BY ve2.publisher
        ORDER BY COUNT(*) DESC, ve2.publisher ASC
        LIMIT 1
      ) AS label,
      COUNT(*)::bigint AS count
    FROM visible_editions ve
    WHERE ve.pub_norm IS NOT NULL
    GROUP BY ve.pub_norm
    ORDER BY count DESC, label ASC
    LIMIT 10
  ),
  top_pw AS (
    SELECT btrim(pw) AS label, COUNT(*)::bigint AS count
    FROM visible_editions ve
    CROSS JOIN LATERAL unnest(ve.playwright_fa) AS pw
    WHERE btrim(pw) <> ''
    GROUP BY btrim(pw)
    ORDER BY count DESC, label ASC
    LIMIT 10
  ),
  top_tr AS (
    SELECT btrim(tr) AS label, COUNT(*)::bigint AS count
    FROM visible_editions ve
    CROSS JOIN LATERAL unnest(ve.translator_fa) AS tr
    WHERE btrim(tr) <> ''
    GROUP BY btrim(tr)
    ORDER BY count DESC, label ASC
    LIMIT 10
  )
  SELECT json_build_object(
    'totals', (SELECT row_to_json(totals) FROM totals),
    'by_language', COALESCE((SELECT json_agg(row_to_json(by_lang)) FROM by_lang), '[]'::json),
    'by_decade', COALESCE((
      SELECT json_agg(
        json_build_object(
          'label', 'دههٔ ' || dec_num::text,
          'count', count,
          'min_year', dec_num,
          'max_year', dec_num + 9
        )
        ORDER BY dec_num ASC
      )
      FROM by_dec
    ), '[]'::json),
    'by_written_period', COALESCE((
      SELECT json_agg(
        json_build_object(
          'key', key,
          'label', label,
          'count', count,
          'min_year', min_year,
          'max_year', max_year
        )
        ORDER BY sort_order ASC
      )
      FROM by_written_period
    ), '[]'::json),
    'by_written_decade_solar', COALESCE((
      SELECT json_agg(
        json_build_object(
          'label', 'دههٔ ' || dec_num::text,
          'count', count,
          'min_year', dec_num,
          'max_year', dec_num + 9
        )
        ORDER BY dec_num ASC
      )
      FROM by_written_dec_solar
    ), '[]'::json),
    'written_year_summary', (SELECT row_to_json(written_summary) FROM written_summary),
    'top_publishers', COALESCE((SELECT json_agg(row_to_json(top_pub)) FROM top_pub), '[]'::json),
    'top_playwrights', COALESCE((SELECT json_agg(row_to_json(top_pw)) FROM top_pw), '[]'::json),
    'top_translators', COALESCE((SELECT json_agg(row_to_json(top_tr)) FROM top_tr), '[]'::json)
  ) INTO v_result;

  RETURN v_result;
END;
$function$;

REVOKE ALL ON FUNCTION public.get_catalog_stats() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_catalog_stats() TO anon, authenticated, service_role;
