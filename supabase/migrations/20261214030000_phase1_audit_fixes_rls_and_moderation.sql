-- ════════════════════════════════════════════════════════════════════════════
-- Migration #45: Phase 1 QA Audit Fixes (RLS alignment, Publisher Profile RPC)
--
-- 1. Align direct SELECT RLS policies on `works`, `edition_tags`, and
--    `external_references` with `farsi_editions` & `get_edition_full` so
--    public visitors can read metadata for visible contributor-submitted
--    `staged_unpublished` plays.
-- 2. Extend `get_publisher_editions` to return `translator_latin`, `productions`,
--    and `created_at` (so newest-added sorting & translator Latin display work
--    consistently on PublisherProfileView).
-- ════════════════════════════════════════════════════════════════════════════

-- ────────────────────────────────────────────────────────────────────────────
-- 1. Align public SELECT RLS policies for visible staged_unpublished plays
-- ────────────────────────────────────────────────────────────────────────────

DROP POLICY IF EXISTS "Public read works" ON public.works;
CREATE POLICY "Public read works" ON public.works
  FOR SELECT
  TO PUBLIC
  USING (
    public.get_user_role() IN ('moderator'::public.user_role_enum, 'admin'::public.user_role_enum)
    OR EXISTS (
      SELECT 1
      FROM public.farsi_editions fe
      WHERE fe.work_id = works.id
        AND (
          fe.is_verified = true
          OR (
            fe.publication_status = 'staged_unpublished'
            AND fe.submitted_by IS NOT NULL
            AND COALESCE(fe.is_auto_hidden, false) = false
          )
        )
    )
  );

DROP POLICY IF EXISTS "Public read edition_tags" ON public.edition_tags;
CREATE POLICY "Public read edition_tags" ON public.edition_tags
  FOR SELECT
  TO PUBLIC
  USING (
    public.get_user_role() IN ('moderator'::public.user_role_enum, 'admin'::public.user_role_enum)
    OR EXISTS (
      SELECT 1
      FROM public.farsi_editions fe
      WHERE fe.id = edition_tags.farsi_edition_id
        AND (
          fe.is_verified = true
          OR (
            fe.publication_status = 'staged_unpublished'
            AND fe.submitted_by IS NOT NULL
            AND COALESCE(fe.is_auto_hidden, false) = false
          )
        )
    )
  );

DROP POLICY IF EXISTS "Public read extref" ON public.external_references;
CREATE POLICY "Public read extref" ON public.external_references
  FOR SELECT
  TO PUBLIC
  USING (
    public.get_user_role() IN ('moderator'::public.user_role_enum, 'admin'::public.user_role_enum)
    OR EXISTS (
      SELECT 1
      FROM public.farsi_editions fe
      WHERE fe.id = external_references.farsi_edition_id
        AND (
          fe.is_verified = true
          OR (
            fe.publication_status = 'staged_unpublished'
            AND fe.submitted_by IS NOT NULL
            AND COALESCE(fe.is_auto_hidden, false) = false
          )
        )
    )
  );

-- ────────────────────────────────────────────────────────────────────────────
-- 2. Extend get_publisher_editions with translator_latin, productions, created_at
-- ────────────────────────────────────────────────────────────────────────────

DROP FUNCTION IF EXISTS public.get_publisher_editions(text, integer);

CREATE FUNCTION public.get_publisher_editions (
  p_publisher text,
  p_limit integer DEFAULT 200
)
RETURNS TABLE (
  id uuid,
  work_id uuid,
  title_fa text,
  publisher text,
  publication_status text,
  publication_year_solar integer,
  publication_year_gregorian integer,
  original_year integer,
  original_year_calendar text,
  page_count integer,
  page_range text,
  position_in_book integer,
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
  is_verified boolean,
  flag_count integer,
  created_at timestamp with time zone,
  book_id uuid,
  book_title_fa text,
  book_total_page_count integer,
  book_is_collection boolean,
  book_play_count bigint,
  work_original_title text,
  work_title_en text,
  work_playwright_fa text[],
  work_playwright_latin text[],
  work_source_language text,
  work_alternative_titles text[],
  work_edition_count bigint,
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
  v_is_mod  boolean;
  v_user_id uuid;
  v_norm    text;
  v_limit   integer;
BEGIN
  v_is_mod := public.get_user_role() IN ('moderator'::public.user_role_enum, 'admin'::public.user_role_enum);
  v_user_id := auth.uid();
  v_norm := public.normalize_farsi_text(btrim(COALESCE(p_publisher, '')));
  v_limit := GREATEST(1, LEAST(COALESCE(p_limit, 200), 500));

  IF v_norm = '' THEN
    RETURN;
  END IF;

  RETURN QUERY
  WITH matched AS (
    SELECT e.*
    FROM public.farsi_editions e
    WHERE e.publisher IS NOT NULL
      AND public.normalize_farsi_text(btrim(e.publisher)) = v_norm
      AND (v_is_mod OR e.is_verified = true)
  ),
  counted AS (
    SELECT COUNT(*) AS cnt FROM matched
  ),
  limited AS (
    SELECT m.*
    FROM matched m
    ORDER BY m.publication_year_solar DESC NULLS LAST, m.title_fa ASC, m.id ASC
    LIMIT v_limit
  )
  SELECT
    e.id,
    e.work_id,
    e.title_fa,
    e.publisher,
    e.publication_status,
    e.publication_year_solar,
    e.publication_year_gregorian,
    COALESCE(e.original_year, w.written_year) AS original_year,
    COALESCE(e.original_year_calendar, w.written_year_calendar) AS original_year_calendar,
    e.page_count,
    e.page_range,
    e.position_in_book::integer,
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
    e.is_verified,
    e.flag_count,
    e.created_at,
    e.book_id,
    b.title_fa AS book_title_fa,
    b.total_page_count AS book_total_page_count,
    b.is_collection AS book_is_collection,
    CASE WHEN e.book_id IS NOT NULL THEN (
      SELECT COUNT(*) FROM public.farsi_editions fe3
      WHERE fe3.book_id = e.book_id AND (v_is_mod OR fe3.is_verified = true)
    ) ELSE 0::bigint END AS book_play_count,
    w.original_title AS work_original_title,
    w.title_en AS work_title_en,
    w.playwright_fa AS work_playwright_fa,
    COALESCE(w.playwright_latin, '{}'::text[]) AS work_playwright_latin,
    w.source_language AS work_source_language,
    w.alternative_titles AS work_alternative_titles,
    (
      SELECT COUNT(*) FROM public.farsi_editions fe2
      WHERE fe2.work_id = w.id AND (v_is_mod OR fe2.is_verified = true)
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
    ) AS productions,
    (SELECT cnt FROM counted) AS total_count
  FROM limited e
  INNER JOIN public.works w ON w.id = e.work_id
  LEFT JOIN public.books b ON b.id = e.book_id;
END;
$function$;

GRANT EXECUTE ON FUNCTION public.get_publisher_editions(text, integer)
  TO anon, authenticated, service_role;
