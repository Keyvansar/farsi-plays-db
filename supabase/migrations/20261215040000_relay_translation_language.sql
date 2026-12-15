-- ============================================================================
-- Migration: 20261215040000_relay_translation_language.sql
-- Add relay / second-hand translation language support (ترجمه از زبان غیراصلی):
--   1. Add public.farsi_editions.translated_from_language (nullable language
--      code, non-fa) with CHECK constraint, non-PII SELECT grant, and partial index.
--   2. Extend search_editions, search_books, and search_productions with
--      optional relay_translation_only + translated_from_language_filter params
--      and return translated_from_language on edition/production rows.
--   3. Return translated_from_language from get_edition_full and
--      get_work_editions_for_comparison.
--   4. Persist translated_from_language in create_edition_direct,
--      update_edition_direct, and approve_pending_submission.
-- ============================================================================

ALTER TABLE public.farsi_editions
  ADD COLUMN IF NOT EXISTS translated_from_language text;

ALTER TABLE public.farsi_editions
  DROP CONSTRAINT IF EXISTS farsi_editions_translated_from_language_check;

ALTER TABLE public.farsi_editions
  ADD CONSTRAINT farsi_editions_translated_from_language_check
  CHECK (
    translated_from_language IS NULL
    OR (
      btrim(translated_from_language) <> ''
      AND char_length(translated_from_language) <= 20
      AND lower(translated_from_language) <> 'fa'
    )
  );

GRANT SELECT (translated_from_language) ON TABLE public.farsi_editions TO anon, authenticated;

CREATE INDEX IF NOT EXISTS idx_farsi_editions_translated_from_language
  ON public.farsi_editions (lower(translated_from_language))
  WHERE translated_from_language IS NOT NULL;

-- ────────────────────────────────────────────────────────────────────────────
-- 1. search_editions
-- ────────────────────────────────────────────────────────────────────────────

DROP FUNCTION IF EXISTS public.search_editions(
  text, text, text[], text[], text, integer, integer, text, uuid[],
  integer, integer, boolean, boolean, boolean, boolean, integer, integer,
  integer, integer, integer, integer, integer, integer, boolean, integer, integer, text[], text,
  boolean, integer, integer, text, text[], text, integer, integer, boolean, boolean
);
DROP FUNCTION IF EXISTS public.search_editions(
  text, text, text[], text[], text, integer, integer, text, uuid[],
  integer, integer, boolean, boolean, boolean, boolean, integer, integer,
  integer, integer, integer, integer, integer, integer, boolean, integer, integer, text[], text,
  boolean, integer, integer, text, text[], text, integer, integer, boolean, boolean, boolean, text
);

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

  grouped_or_flat AS (
    SELECT
      fe.*,
      COUNT(*) OVER (PARTITION BY fe.work_id) AS matched_ed_cnt,
      ROW_NUMBER() OVER (
        PARTITION BY fe.work_id
        ORDER BY
          fe.is_verified DESC,
          (CASE WHEN COALESCE(fe.publication_status, 'published') <> 'staged_unpublished' THEN 1 ELSE 0 END) DESC,
          (CASE WHEN fe.synopsis IS NOT NULL AND btrim(fe.synopsis) <> '' THEN 1 ELSE 0 END) DESC,
          COALESCE(fe.publication_year_solar, fe.premiere_year_solar) DESC NULLS LAST,
          fe.created_at ASC,
          fe.id ASC
      ) AS work_rn
    FROM filtered_editions fe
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

-- ────────────────────────────────────────────────────────────────────────────
-- 2. search_books
-- ────────────────────────────────────────────────────────────────────────────

DROP FUNCTION IF EXISTS public.search_books(
  text, text, text[], text[], text, integer, integer, text, boolean, boolean, integer, integer, text,
  integer, integer, text, text[], text, integer, integer
);
DROP FUNCTION IF EXISTS public.search_books(
  text, text, text[], text[], text, integer, integer, text, boolean, boolean, integer, integer, text,
  integer, integer, text, text[], text, integer, integer, boolean, text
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
      MAX(
        CASE
          WHEN COALESCE(fe_wy.original_year, w_wy.written_year) IS NULL THEN NULL
          WHEN COALESCE(fe_wy.original_year_calendar, w_wy.written_year_calendar) = 'solar'
            THEN COALESCE(fe_wy.original_year, w_wy.written_year) + 621
          ELSE COALESCE(fe_wy.original_year, w_wy.written_year)
        END
      ) AS max_written_year,
      MIN(
        CASE
          WHEN COALESCE(fe_wy.original_year, w_wy.written_year) IS NULL THEN NULL
          WHEN COALESCE(fe_wy.original_year_calendar, w_wy.written_year_calendar) = 'solar'
            THEN COALESCE(fe_wy.original_year, w_wy.written_year) + 621
          ELSE COALESCE(fe_wy.original_year, w_wy.written_year)
        END
      ) AS min_written_year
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

GRANT EXECUTE ON FUNCTION public.search_books(
  text, text, text[], text[], text, integer, integer, text, boolean, boolean, integer, integer, text,
  integer, integer, text, text[], text, integer, integer, boolean, text
) TO anon, authenticated, service_role;

-- ────────────────────────────────────────────────────────────────────────────
-- 3. search_productions
-- ────────────────────────────────────────────────────────────────────────────

DROP FUNCTION IF EXISTS public.search_productions(
  text, text, text, text, text[], text, integer, integer,
  integer, integer, boolean, integer, integer, text[], boolean, integer, integer, text,
  integer, integer, text, text
);
DROP FUNCTION IF EXISTS public.search_productions(
  text, text, text, text, text[], text, integer, integer,
  integer, integer, boolean, integer, integer, text[], boolean, integer, integer, text,
  integer, integer, text, text, boolean, text
);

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

GRANT EXECUTE ON FUNCTION public.search_productions(
  text, text, text, text, text[], text, integer, integer,
  integer, integer, boolean, integer, integer, text[], boolean, integer, integer, text,
  integer, integer, text, text, boolean, text
) TO anon, authenticated, service_role;

-- ────────────────────────────────────────────────────────────────────────────
-- 4. get_edition_full
-- ────────────────────────────────────────────────────────────────────────────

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
  translator_latin text[],
  translated_from_language text,
  is_verified boolean,
  is_auto_hidden boolean,
  flag_count integer,
  can_edit_play boolean,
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
  productions json
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_is_mod  boolean;
  v_user_id uuid;
BEGIN
  v_is_mod := public.get_user_role() IN ('moderator'::public.user_role_enum, 'admin'::public.user_role_enum);
  v_user_id := auth.uid();

  IF NOT v_is_mod
     AND NOT EXISTS (
       SELECT 1 FROM public.farsi_editions fe
       WHERE fe.id = p_edition_id
         AND (
           fe.is_verified = true
           OR (
             fe.publication_status = 'staged_unpublished'
             AND fe.submitted_by IS NOT NULL
             AND COALESCE(fe.is_auto_hidden, false) = false
           )
         )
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
    COALESCE(e.translator_latin, '{}'::text[]) AS translator_latin,
    e.translated_from_language,
    e.is_verified,
    COALESCE(e.is_auto_hidden, false) AS is_auto_hidden,
    e.flag_count,
    (
      v_is_mod
      OR (
        v_user_id IS NOT NULL
        AND public.is_email_confirmed()
        AND e.publication_status = 'staged_unpublished'
        AND e.submitted_by = v_user_id
        AND e.is_verified = false
        AND COALESCE(e.is_auto_hidden, false) = false
      )
    ) AS can_edit_play,
    b.id AS book_id,
    b.title_fa AS book_title_fa,
    b.total_page_count AS book_total_page_count,
    b.is_collection AS book_is_collection,
    CASE
      WHEN b.id IS NOT NULL THEN (
        SELECT COUNT(*) FROM public.farsi_editions fe_b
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
      SELECT COUNT(*) FROM public.farsi_editions fe2
      WHERE fe2.work_id = w.id
        AND (
          v_is_mod
          OR fe2.is_verified = true
          OR (
            fe2.publication_status = 'staged_unpublished'
            AND fe2.submitted_by IS NOT NULL
            AND COALESCE(fe2.is_auto_hidden, false) = false
          )
        )
    ) AS work_edition_count,
    (
      SELECT json_agg(json_build_object(
        'taxonomy_id', et.taxonomy_id,
        'taxonomy', json_build_object('id', t.id, 'label_fa', t.label_fa)
      ))
      FROM public.edition_tags et
      INNER JOIN public.taxonomy t ON t.id = et.taxonomy_id
      WHERE et.farsi_edition_id = e.id
    ) AS edition_tags,
    (
      SELECT json_agg(json_build_object(
        'id', er.id,
        'url', er.url,
        'ref_type', er.ref_type,
        'title', er.title
      ))
      FROM public.external_references er
      WHERE er.farsi_edition_id = e.id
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
            'can_edit', (
              v_is_mod
              OR (
                v_user_id IS NOT NULL
                AND public.is_email_confirmed()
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
        WHERE pr.farsi_edition_id = e.id
          AND (v_is_mod OR COALESCE(pr.is_auto_hidden, false) = false)
      ),
      '[]'::json
    ) AS productions
  FROM public.farsi_editions e
  INNER JOIN public.works w ON w.id = e.work_id
  LEFT JOIN public.books b ON b.id = e.book_id
  WHERE e.id = p_edition_id;
END;
$function$;

GRANT EXECUTE ON FUNCTION public.get_edition_full(uuid) TO anon, authenticated, service_role;

-- ────────────────────────────────────────────────────────────────────────────
-- 5. get_work_editions_for_comparison
-- ────────────────────────────────────────────────────────────────────────────

DROP FUNCTION IF EXISTS public.get_work_editions_for_comparison(uuid);

CREATE FUNCTION public.get_work_editions_for_comparison(p_work_id uuid)
RETURNS TABLE (
  id uuid,
  work_id uuid,
  title_fa text,
  translator_fa text[],
  translator_latin text[],
  translated_from_language text,
  publisher text,
  publication_year_solar integer,
  publication_year_gregorian integer,
  publication_status text,
  page_count integer,
  page_range text,
  isbn text,
  is_in_collection boolean,
  collection_title text,
  cast_men integer,
  cast_women integer,
  cast_nonspecific integer,
  cast_total integer,
  duration_minutes integer,
  cast_age_groups text[],
  synopsis text,
  is_verified boolean,
  book_id uuid,
  book_title_fa text,
  book_total_page_count integer,
  edition_tags json
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_is_mod boolean;
BEGIN
  IF p_work_id IS NULL THEN
    RETURN;
  END IF;

  v_is_mod := public.get_user_role() IN ('moderator'::public.user_role_enum, 'admin'::public.user_role_enum);

  RETURN QUERY
  SELECT
    e.id,
    e.work_id,
    e.title_fa,
    COALESCE(e.translator_fa, '{}'::text[]) AS translator_fa,
    COALESCE(e.translator_latin, '{}'::text[]) AS translator_latin,
    e.translated_from_language,
    e.publisher,
    e.publication_year_solar,
    e.publication_year_gregorian,
    e.publication_status,
    e.page_count,
    e.page_range,
    e.isbn,
    COALESCE(e.is_in_collection, false) AS is_in_collection,
    e.collection_title,
    e.cast_men,
    e.cast_women,
    e.cast_nonspecific,
    e.cast_total,
    e.duration_minutes,
    COALESCE(e.cast_age_groups, '{}'::text[]) AS cast_age_groups,
    e.synopsis,
    e.is_verified,
    e.book_id,
    b.title_fa AS book_title_fa,
    b.total_page_count AS book_total_page_count,
    COALESCE(
      (
        SELECT json_agg(
          json_build_object(
            'taxonomy_id', et.taxonomy_id,
            'taxonomy', json_build_object('id', t.id, 'label_fa', t.label_fa)
          )
        )
        FROM public.edition_tags et
        INNER JOIN public.taxonomy t ON t.id = et.taxonomy_id
        WHERE et.farsi_edition_id = e.id
          AND (v_is_mod OR t.is_approved = true)
      ),
      '[]'::json
    ) AS edition_tags
  FROM public.farsi_editions e
  LEFT JOIN public.books b ON b.id = e.book_id
  WHERE e.work_id = p_work_id
    AND (
      v_is_mod
      OR e.is_verified = true
      OR (
        e.publication_status = 'staged_unpublished'
        AND e.submitted_by IS NOT NULL
        AND COALESCE(e.is_auto_hidden, false) = false
      )
    )
  ORDER BY e.publication_year_solar DESC NULLS LAST, e.title_fa ASC, e.id ASC;
END;
$function$;

GRANT EXECUTE ON FUNCTION public.get_work_editions_for_comparison(uuid)
  TO anon, authenticated, service_role;

-- ────────────────────────────────────────────────────────────────────────────
-- 6. create_edition_direct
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
  v_translator_latin text[];
  v_translated_from  text;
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

  IF p_payload ? 'translator_latin' AND jsonb_typeof(p_payload->'translator_latin') = 'array' THEN
    v_translator_latin := COALESCE(
      (SELECT array_agg(btrim(x)) FROM jsonb_array_elements_text(p_payload->'translator_latin') AS x WHERE btrim(x) <> ''),
      '{}'::text[]
    );
  ELSE
    v_translator_latin := '{}'::text[];
  END IF;

  v_translated_from := NULLIF(lower(btrim(COALESCE(p_payload->>'translated_from_language', ''))), '');
  IF v_translated_from = 'fa' THEN
    v_translated_from := NULL;
  END IF;

  INSERT INTO public.farsi_editions (
    work_id, title_fa, translator_fa, translator_latin, translated_from_language, publication_status, publisher,
    is_in_collection, collection_title, publication_year_solar,
    publication_year_gregorian, original_year, original_year_calendar, isbn, page_count,
    cast_men, cast_women, cast_nonspecific, cast_total, duration_minutes, cast_age_groups,
    synopsis, is_verified
  ) VALUES (
    v_work_id,
    p_payload->>'title_fa',
    COALESCE((SELECT array_agg(btrim(x)) FROM jsonb_array_elements_text(COALESCE(p_payload->'translator_fa', '[]'::jsonb)) AS x WHERE btrim(x) <> ''), '{}'::text[]),
    v_translator_latin,
    v_translated_from,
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
-- 7. update_edition_direct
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
      translator_latin = CASE
        WHEN p_edition_updates ? 'translator_latin' AND jsonb_typeof(p_edition_updates->'translator_latin') = 'array'
        THEN COALESCE((SELECT array_agg(btrim(x)) FROM jsonb_array_elements_text(p_edition_updates->'translator_latin') AS x WHERE btrim(x) <> ''), '{}'::text[])
        ELSE translator_latin
      END,
      translated_from_language = CASE
        WHEN p_edition_updates ? 'translated_from_language' THEN
          CASE
            WHEN NULLIF(lower(btrim(COALESCE(p_edition_updates->>'translated_from_language', ''))), '') = 'fa' THEN NULL
            ELSE NULLIF(lower(btrim(COALESCE(p_edition_updates->>'translated_from_language', ''))), '')
          END
        ELSE translated_from_language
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

  -- 6. Insert structured edit_history rows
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

-- ────────────────────────────────────────────────────────────────────────────
-- 8. approve_pending_submission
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
  v_book_id          UUID;
  v_field_name       TEXT;
  v_new_value_text   TEXT;
  v_old_value        TEXT;
  v_user_id          UUID;
  v_sql              TEXT;
  v_ref_record       RECORD;
  v_tag_label        TEXT;
  v_taxonomy_id      UUID;
  v_caller_role      public.user_role_enum;
  v_allowed_fields   TEXT[];
  v_allowed_book_fields TEXT[];
  v_cal_val          TEXT;
  v_old_cal          TEXT;
  v_new_cal          TEXT;
  v_orig_year        INTEGER;
  v_col_res          JSON;
  v_staged_res       JSON;
  v_book_res         JSON;
  v_old_json         JSONB;
  v_new_json         JSONB;
  v_cast_men         INTEGER;
  v_cast_women       INTEGER;
  v_cast_nonsp       INTEGER;
  v_cast_total       INTEGER;
  v_translator_latin TEXT[];
  v_translated_from  TEXT;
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
    'title_fa', 'translator_fa', 'translator_latin', 'translated_from_language', 'publication_status', 'publisher',
    'is_in_collection', 'collection_title', 'publication_year_solar',
    'publication_year_gregorian', 'original_year', 'original_year_calendar',
    'isbn', 'page_count',
    'cast_men', 'cast_women', 'cast_nonspecific', 'cast_total',
    'duration_minutes', 'cast_age_groups', 'synopsis', 'is_verified',
    'original_title', 'title_en', 'playwright_fa', 'playwright_latin',
    'source_language', 'alternative_titles'
  ];

  v_allowed_book_fields := ARRAY[
    'title_fa', 'publisher', 'publication_year_solar', 'publication_year_gregorian',
    'isbn', 'total_page_count', 'publication_status'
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

    IF COALESCE(v_payload->>'submission_kind', '') = 'staged_play' THEN
      v_staged_res := public.create_staged_play(v_payload->'play', v_payload->'productions');
      IF NOT COALESCE((v_staged_res->>'success')::boolean, false) THEN
        RETURN v_staged_res;
      END IF;
      UPDATE public.pending_submissions
      SET status = 'approved'::public.submission_status_enum, reviewed_by = v_user_id, reviewed_at = NOW()
      WHERE id = submission_id;
      RETURN v_staged_res;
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

    IF v_payload ? 'translator_latin' AND jsonb_typeof(v_payload->'translator_latin') = 'array' THEN
      v_translator_latin := COALESCE(
        (SELECT array_agg(btrim(x)) FROM jsonb_array_elements_text(v_payload->'translator_latin') AS x WHERE btrim(x) <> ''),
        '{}'::text[]
      );
    ELSE
      v_translator_latin := '{}'::text[];
    END IF;

    v_translated_from := NULLIF(lower(btrim(COALESCE(v_payload->>'translated_from_language', ''))), '');
    IF v_translated_from = 'fa' THEN
      v_translated_from := NULL;
    END IF;

    INSERT INTO public.farsi_editions (
      work_id, title_fa, translator_fa, translator_latin, translated_from_language, publication_status, publisher,
      is_in_collection, collection_title, publication_year_solar,
      publication_year_gregorian, original_year, original_year_calendar, isbn, page_count,
      cast_men, cast_women, cast_nonspecific, cast_total, duration_minutes, cast_age_groups,
      synopsis, submitter_name, submitter_email, is_verified
    ) VALUES (
      v_work_id,
      v_payload->>'title_fa',
      COALESCE((SELECT array_agg(x) FROM jsonb_array_elements_text(v_payload->'translator_fa') AS x), '{}'::text[]),
      v_translator_latin,
      v_translated_from,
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
    -- Book-level edit suggestion branch
    IF COALESCE(v_payload->>'submission_kind', '') = 'book_edit' THEN
      v_book_id := NULLIF(btrim(COALESCE(v_payload->>'book_id', '')), '')::UUID;
      IF v_book_id IS NULL THEN
        RETURN json_build_object('success', false, 'error', 'Missing book_id');
      END IF;

      IF v_field_name IS NULL OR NOT (v_field_name = ANY(v_allowed_book_fields)) THEN
        RETURN json_build_object('success', false, 'error', format('Unauthorized book field: %s', COALESCE(v_field_name, 'NULL')));
      END IF;

      IF v_field_name = 'publication_status' AND btrim(COALESCE(v_new_value_text, '')) = 'staged_unpublished' THEN
        RETURN json_build_object('success', false, 'error', 'Invalid publication_status for book');
      END IF;

      v_book_res := public.update_book_details(
        v_book_id,
        jsonb_build_object(v_field_name, v_payload->'new_value'),
        true
      );
      IF NOT COALESCE((v_book_res->>'success')::boolean, false) THEN
        RETURN v_book_res;
      END IF;

      IF v_edition_id IS NULL THEN
        SELECT id INTO v_edition_id
        FROM public.farsi_editions
        WHERE book_id = v_book_id
        ORDER BY position_in_book NULLS LAST, created_at ASC
        LIMIT 1;
      END IF;

      IF v_edition_id IS NOT NULL THEN
        INSERT INTO public.edit_history (edition_id, field_name, old_value, new_value, changed_by, submission_id)
        VALUES (
          v_edition_id,
          'book.' || v_field_name,
          v_payload->'current_value',
          COALESCE(v_payload->'new_value', to_jsonb(v_new_value_text)),
          v_user_id,
          submission_id
        );
      END IF;

      UPDATE public.pending_submissions
      SET status = 'approved'::public.submission_status_enum, reviewed_by = v_user_id, reviewed_at = NOW()
      WHERE id = submission_id;

      RETURN json_build_object('success', true, 'action_type', v_action_type, 'book_id', v_book_id, 'edition_id', v_edition_id);
    END IF;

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

        IF v_field_name = 'original_year' THEN
          v_orig_year := NULLIF(v_new_value_text, '')::INTEGER;
          v_cal_val := NULLIF(btrim(COALESCE(v_payload->>'original_year_calendar', '')), '');
          IF v_cal_val IS NOT NULL AND v_cal_val NOT IN ('solar', 'gregorian') THEN
            RETURN json_build_object('success', false, 'error', 'Invalid calendar value');
          END IF;

          SELECT original_year_calendar INTO v_old_cal
          FROM public.farsi_editions
          WHERE id = v_edition_id;

          IF v_orig_year IS NULL THEN
            UPDATE public.farsi_editions
            SET original_year = NULL, original_year_calendar = NULL
            WHERE id = v_edition_id;
          ELSIF v_orig_year < 0 THEN
            UPDATE public.farsi_editions
            SET original_year = v_orig_year, original_year_calendar = 'gregorian'
            WHERE id = v_edition_id;
          ELSIF v_cal_val IS NOT NULL THEN
            UPDATE public.farsi_editions
            SET original_year = v_orig_year, original_year_calendar = v_cal_val
            WHERE id = v_edition_id;
          ELSE
            UPDATE public.farsi_editions
            SET original_year = v_orig_year
            WHERE id = v_edition_id;
          END IF;

          SELECT original_year_calendar INTO v_new_cal
          FROM public.farsi_editions
          WHERE id = v_edition_id;

          IF v_new_cal IS DISTINCT FROM v_old_cal THEN
            INSERT INTO public.edit_history (edition_id, field_name, old_value, new_value, changed_by, submission_id)
            VALUES (v_edition_id, 'original_year_calendar', to_jsonb(v_old_cal), to_jsonb(v_new_cal), v_user_id, submission_id);
          END IF;

        ELSIF v_field_name IN ('publication_year_solar', 'publication_year_gregorian', 'page_count', 'cast_men', 'cast_women', 'cast_nonspecific', 'cast_total', 'duration_minutes') THEN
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

        ELSIF v_field_name = 'translated_from_language' THEN
          v_translated_from := NULLIF(lower(btrim(COALESCE(v_new_value_text, ''))), '');
          IF v_translated_from = 'fa' THEN
            v_translated_from := NULL;
          END IF;
          UPDATE public.farsi_editions SET translated_from_language = v_translated_from WHERE id = v_edition_id;

        ELSIF v_field_name = 'publication_status' THEN
          UPDATE public.farsi_editions SET publication_status = v_new_value_text WHERE id = v_edition_id;

        ELSIF v_field_name IN ('translator_fa', 'translator_latin', 'cast_age_groups') THEN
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
      -- Non-admin moderator soft-hides edition; for staged_unpublished plays,
      -- also set is_auto_hidden = true so it is removed from public catalog.
      UPDATE public.farsi_editions
      SET is_verified = false,
          is_auto_hidden = CASE
            WHEN publication_status = 'staged_unpublished' THEN true
            ELSE is_auto_hidden
          END,
          auto_hidden_at = CASE
            WHEN publication_status = 'staged_unpublished' THEN COALESCE(auto_hidden_at, NOW())
            ELSE auto_hidden_at
          END
      WHERE id = v_edition_id;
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
