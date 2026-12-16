-- ============================================================================
-- Migration: 20261216020000_representative_edition_popularity.sql
--
-- Representative edition selection & popularity metrics:
--   1. Create public.edition_popularity_metrics (anonymous aggregate view
--      counters per edition) with public read RLS and no direct client writes.
--   2. Create public.record_edition_interaction(p_edition_id uuid) RPC
--      (SECURITY DEFINER, validates is_edition_publicly_visible) to increment
--      aggregate interaction counts safely.
--   3. Default public.user_profiles.default_group_by_work to true.
--   4. Update public.search_editions representative edition ordering inside
--      grouped_or_flat:
--        a. Verified editions first.
--        b. Popularity promotion once popularity_score >= 5
--           (popularity_score = library_saves * 3 + view_count).
--        c. Default before threshold: oldest edition (earliest publication /
--           premiere solar year ASC NULLS LAST), breaking ties by richer
--           metadata completeness score DESC.
-- ============================================================================

-- ────────────────────────────────────────────────────────────────────────────
-- 1. Aggregate Popularity Metrics Table
-- ────────────────────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS public.edition_popularity_metrics (
  edition_id uuid PRIMARY KEY REFERENCES public.farsi_editions(id) ON DELETE CASCADE,
  view_count bigint NOT NULL DEFAULT 0 CHECK (view_count >= 0),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_edition_popularity_view_count
  ON public.edition_popularity_metrics (view_count DESC);

CREATE INDEX IF NOT EXISTS idx_user_library_entries_edition_id
  ON public.user_library_entries (edition_id);

ALTER TABLE public.edition_popularity_metrics ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Anyone can view aggregate edition popularity"
  ON public.edition_popularity_metrics;

CREATE POLICY "Anyone can view aggregate edition popularity"
  ON public.edition_popularity_metrics
  FOR SELECT
  USING (true);

REVOKE ALL ON TABLE public.edition_popularity_metrics FROM PUBLIC;
GRANT SELECT ON TABLE public.edition_popularity_metrics TO anon, authenticated, service_role;
GRANT INSERT, UPDATE, DELETE ON TABLE public.edition_popularity_metrics TO service_role;

-- ────────────────────────────────────────────────────────────────────────────
-- 2. Safe Anonymous Interaction Counter RPC
-- ────────────────────────────────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION public.record_edition_interaction(
  p_edition_id uuid
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
  IF p_edition_id IS NULL THEN
    RETURN false;
  END IF;

  IF NOT public.is_edition_publicly_visible(p_edition_id) THEN
    RETURN false;
  END IF;

  INSERT INTO public.edition_popularity_metrics (edition_id, view_count, updated_at)
  VALUES (p_edition_id, 1, now())
  ON CONFLICT (edition_id)
  DO UPDATE SET
    view_count = public.edition_popularity_metrics.view_count + 1,
    updated_at = now();

  RETURN true;
END;
$function$;

REVOKE ALL ON FUNCTION public.record_edition_interaction(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.record_edition_interaction(uuid) TO anon, authenticated, service_role;

-- ────────────────────────────────────────────────────────────────────────────
-- 3. Default Group-By-Work Preference on user_profiles
-- ────────────────────────────────────────────────────────────────────────────

ALTER TABLE public.user_profiles
  ALTER COLUMN default_group_by_work SET DEFAULT true;

-- ────────────────────────────────────────────────────────────────────────────
-- 4. Update search_editions Representative Edition Selection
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
  v_wy_min_greg := CASE WHEN written_year_min IS NULL THEN NULL WHEN v_wy_cal = 'solar' THEN written_year_min + 621 ELSE written_year_min END;
  v_wy_max_greg := CASE WHEN written_year_max IS NULL THEN NULL WHEN v_wy_cal = 'solar' THEN written_year_max + 621 ELSE written_year_max END;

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
        AND e.publication_status = 'staged_unpublished'
        AND e.submitted_by IS NOT NULL
        AND COALESCE(e.is_auto_hidden, false) = false
      )
    )
    AND (NOT COALESCE(has_synopsis, false) OR (e.synopsis IS NOT NULL AND e.synopsis != ''))
    AND (NOT COALESCE(in_collection, false) OR e.is_in_collection = true)
    AND (
      v_status = 'all'
      OR (v_status = 'published_only' AND COALESCE(e.publication_status, 'published') <> 'staged_unpublished')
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
      OR (
        COALESCE(e.original_year, w.written_year) IS NOT NULL
        AND (
          CASE
            WHEN COALESCE(e.original_year_calendar, w.written_year_calendar) = 'solar'
              THEN COALESCE(e.original_year, w.written_year) + 621
            ELSE COALESCE(e.original_year, w.written_year)
          END
        ) >= v_wy_min_greg
      )
    )
    AND (
      v_wy_max_greg IS NULL
      OR (
        COALESCE(e.original_year, w.written_year) IS NOT NULL
        AND (
          CASE
            WHEN COALESCE(e.original_year_calendar, w.written_year_calendar) = 'solar'
              THEN COALESCE(e.original_year, w.written_year) + 621
            ELSE COALESCE(e.original_year, w.written_year)
          END
        ) <= v_wy_max_greg
      )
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
              AND fe_m.publication_status = 'staged_unpublished'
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
          (CASE WHEN COALESCE(fe.publication_status, 'published') <> 'staged_unpublished' THEN 1 ELSE 0 END) DESC,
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
      w.written_year_calendar AS w_written_year_calendar
    FROM display_rows dr
    INNER JOIN public.works w ON w.id = dr.work_id
    LEFT JOIN public.books b ON b.id = dr.book_id
    ORDER BY
      CASE WHEN sort_by = 'newest' THEN COALESCE(dr.publication_year_solar, dr.premiere_year_solar) END DESC NULLS LAST,
      CASE WHEN sort_by = 'oldest' THEN COALESCE(dr.publication_year_solar, dr.premiere_year_solar) END ASC NULLS LAST,
      CASE WHEN sort_by = 'written_year_desc' THEN
        CASE
          WHEN COALESCE(dr.original_year, w.written_year) IS NULL THEN NULL
          WHEN COALESCE(dr.original_year_calendar, w.written_year_calendar) = 'solar'
            THEN COALESCE(dr.original_year, w.written_year) + 621
          ELSE COALESCE(dr.original_year, w.written_year)
        END
      END DESC NULLS LAST,
      CASE WHEN sort_by = 'written_year_asc' THEN
        CASE
          WHEN COALESCE(dr.original_year, w.written_year) IS NULL THEN NULL
          WHEN COALESCE(dr.original_year_calendar, w.written_year_calendar) = 'solar'
            THEN COALESCE(dr.original_year, w.written_year) + 621
          ELSE COALESCE(dr.original_year, w.written_year)
        END
      END ASC NULLS LAST,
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
            AND fe2.publication_status = 'staged_unpublished'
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

GRANT EXECUTE ON FUNCTION public.search_editions(
  text, text, text[], text[], text, integer, integer, text, uuid[],
  integer, integer, boolean, boolean, boolean, boolean, integer, integer,
  integer, integer, integer, integer, integer, integer, boolean, integer, integer, text[], text, boolean,
  integer, integer, text, text[], text, integer, integer, boolean, boolean, boolean, text
) TO anon, authenticated, service_role;
