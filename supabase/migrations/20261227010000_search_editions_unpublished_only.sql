-- Support filtering by all unpublished plays (`unpublished_only`: staged_unpublished + unproduced)
-- in `public.search_editions_json` (and therefore legacy `public.search_editions`, which delegates to it).
-- Preserves exact disjoint partitioning with `published_only`:
--   published_only   => COALESCE(e.publication_status, 'published') NOT IN ('staged_unpublished', 'unproduced')
--   unpublished_only => e.publication_status IN ('staged_unpublished', 'unproduced')

CREATE OR REPLACE FUNCTION public.search_editions_json(
  p_filters jsonb DEFAULT '{}'::jsonb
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
  v_f                        jsonb := COALESCE(p_filters, '{}'::jsonb);
  v_is_mod                   boolean;
  v_raw_term                 text;
  v_term                     text;
  v_key                      text;
  v_compact_key              text;
  v_pub_key                  text;
  v_scope                    text;
  v_status                   text;
  v_source_type              text;
  v_source_language          text;
  v_translated_from_language text;
  v_sort_by                  text;
  v_group_by_work            boolean;
  v_verified_only            boolean;
  v_has_synopsis             boolean;
  v_in_collection            boolean;
  v_has_links                boolean;
  v_monologue_only           boolean;
  v_multiple_editions_only   boolean;
  v_has_productions          boolean;
  v_relay_translation_only   boolean;
  v_year_min                 integer;
  v_year_max                 integer;
  v_page_count_min           integer;
  v_page_count_max           integer;
  v_cast_min                 integer;
  v_cast_max                 integer;
  v_cast_women_min           integer;
  v_cast_women_max           integer;
  v_cast_men_min             integer;
  v_cast_men_max             integer;
  v_cast_nonspecific_min     integer;
  v_cast_nonspecific_max     integer;
  v_duration_min             integer;
  v_duration_max             integer;
  v_age_groups               text[];
  v_tags                     uuid[];
  v_page                     integer;
  v_size                     integer;
  offset_val                 integer;
  search_pattern             text;
  key_pattern                text;
  compact_key_pattern        text;
  pub_key_pattern            text;
  v_playwrights              text[];
  v_translators              text[];
  v_publishers_raw           text[];
  v_publishers               text[];
  v_publisher_keys           text[];
  v_wy_cal                   text;
  v_wy_min_greg              integer;
  v_wy_max_greg              integer;
BEGIN
  v_is_mod := public.get_user_role() IN ('moderator'::public.user_role_enum, 'admin'::public.user_role_enum);

  v_raw_term := COALESCE(v_f->>'search_term', '');
  v_term := COALESCE(public.normalize_farsi_text(v_raw_term), '');
  v_key := COALESCE(public.normalize_farsi_search_key(v_raw_term), '');
  v_compact_key := COALESCE(public.normalize_farsi_compact_key(v_raw_term), '');
  v_pub_key := COALESCE(public.normalize_publisher_key(v_raw_term), '');

  v_scope := COALESCE(NULLIF(btrim(COALESCE(v_f->>'search_scope', '')), ''), 'all');
  v_status := COALESCE(NULLIF(btrim(COALESCE(v_f->>'status', '')), ''), 'all');
  v_source_type := COALESCE(NULLIF(btrim(COALESCE(v_f->>'source_type', '')), ''), 'all');
  v_source_language := lower(COALESCE(NULLIF(btrim(COALESCE(v_f->>'source_language', '')), ''), 'all'));
  v_translated_from_language := lower(COALESCE(NULLIF(btrim(COALESCE(v_f->>'translated_from_language_filter', '')), ''), 'all'));
  v_sort_by := COALESCE(NULLIF(btrim(COALESCE(v_f->>'sort_by', '')), ''), 'newest');

  v_group_by_work := COALESCE((v_f->>'group_by_work')::boolean, false);
  v_verified_only := COALESCE((v_f->>'verified_only')::boolean, false);
  v_has_synopsis := COALESCE((v_f->>'has_synopsis')::boolean, false);
  v_in_collection := COALESCE((v_f->>'in_collection')::boolean, false);
  v_has_links := COALESCE((v_f->>'has_links')::boolean, false);
  v_monologue_only := COALESCE((v_f->>'monologue_only')::boolean, false);
  v_multiple_editions_only := COALESCE((v_f->>'multiple_editions_only')::boolean, false);
  v_has_productions := COALESCE((v_f->>'has_productions')::boolean, false);
  v_relay_translation_only := COALESCE((v_f->>'relay_translation_only')::boolean, false);

  v_year_min := NULLIF(v_f->>'year_min', '')::integer;
  v_year_max := NULLIF(v_f->>'year_max', '')::integer;
  v_page_count_min := NULLIF(v_f->>'page_count_min', '')::integer;
  v_page_count_max := NULLIF(v_f->>'page_count_max', '')::integer;
  v_cast_min := NULLIF(v_f->>'cast_min', '')::integer;
  v_cast_max := NULLIF(v_f->>'cast_max', '')::integer;
  v_cast_women_min := NULLIF(v_f->>'cast_women_min', '')::integer;
  v_cast_women_max := NULLIF(v_f->>'cast_women_max', '')::integer;
  v_cast_men_min := NULLIF(v_f->>'cast_men_min', '')::integer;
  v_cast_men_max := NULLIF(v_f->>'cast_men_max', '')::integer;
  v_cast_nonspecific_min := NULLIF(v_f->>'cast_nonspecific_min', '')::integer;
  v_cast_nonspecific_max := NULLIF(v_f->>'cast_nonspecific_max', '')::integer;
  v_duration_min := NULLIF(v_f->>'duration_min', '')::integer;
  v_duration_max := NULLIF(v_f->>'duration_max', '')::integer;

  v_age_groups := public._search_jsonb_text_array(v_f, 'age_groups');
  v_tags := public._search_jsonb_uuid_array(v_f, 'tags');

  v_page := GREATEST(1, LEAST(COALESCE(NULLIF(v_f->>'page_number', '')::integer, 1), 10000));
  v_size := GREATEST(1, LEAST(COALESCE(NULLIF(v_f->>'page_size', '')::integer, 20), 100));
  offset_val := (v_page - 1) * v_size;

  search_pattern := '%' || public.escape_like_pattern(v_term) || '%';
  key_pattern := '%' || public.escape_like_pattern(v_key) || '%';
  compact_key_pattern := '%' || public.escape_like_pattern(v_compact_key) || '%';
  pub_key_pattern := '%' || public.escape_like_pattern(v_pub_key) || '%';

  v_wy_cal := CASE WHEN lower(btrim(COALESCE(v_f->>'written_year_calendar', ''))) = 'solar' THEN 'solar' ELSE 'gregorian' END;
  v_wy_min_greg := public.to_canonical_year_ce(NULLIF(v_f->>'written_year_min', '')::integer, v_wy_cal, NULL);
  v_wy_max_greg := public.to_canonical_year_ce(NULLIF(v_f->>'written_year_max', '')::integer, v_wy_cal, NULL);

  v_playwrights := public._search_normalize_text_array(public._search_jsonb_text_array(v_f, 'playwrights'));
  v_translators := public._search_normalize_text_array(public._search_jsonb_text_array(v_f, 'translators'));
  v_publishers_raw := public._search_jsonb_text_array(v_f, 'publishers');
  v_publishers := public._search_normalize_text_array(v_publishers_raw);
  v_publisher_keys := public._search_normalize_publisher_keys(v_publishers_raw);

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
      (NOT v_verified_only AND v_is_mod)
      OR e.is_verified = true
      OR (
        NOT v_verified_only
        AND (e.publication_status = 'staged_unpublished' OR e.publication_status = 'unproduced')
        AND e.submitted_by IS NOT NULL
        AND COALESCE(e.is_auto_hidden, false) = false
      )
    )
    AND public._search_matches_work_filters(
      w.source_language, w.playwright_fa, w.playwright_latin, w.playwright_aliases,
      e.translated_from_language, w.written_year_ce, e.original_year_ce,
      v_source_type, v_source_language, v_relay_translation_only,
      v_translated_from_language, v_playwrights, v_wy_min_greg, v_wy_max_greg
    )
    AND public._search_matches_publisher_filters(e.publisher, b.publisher, v_publishers, v_publisher_keys)
    AND (array_length(v_translators, 1) IS NULL OR e.translator_fa && v_translators OR COALESCE(e.translator_latin, '{}'::text[]) && v_translators)
    AND (NOT v_has_synopsis OR (e.synopsis IS NOT NULL AND e.synopsis <> ''))
    AND (NOT v_in_collection OR e.is_in_collection = true)
    AND (
      v_status = 'all'
      OR (v_status = 'published_only' AND COALESCE(e.publication_status, 'published') NOT IN ('staged_unpublished', 'unproduced'))
      OR (v_status = 'unpublished_only' AND e.publication_status IN ('staged_unpublished', 'unproduced'))
      OR e.publication_status = v_status
    )
    AND (
      v_year_min IS NULL
      OR e.publication_year_solar >= v_year_min
      OR (
        e.publication_status = 'staged_unpublished'
        AND EXISTS (
          SELECT 1 FROM public.productions pr_y
          WHERE pr_y.farsi_edition_id = e.id
            AND (v_is_mod OR COALESCE(pr_y.is_auto_hidden, false) = false)
            AND pr_y.year_solar >= v_year_min
        )
      )
    )
    AND (
      v_year_max IS NULL
      OR e.publication_year_solar <= v_year_max
      OR (
        e.publication_status = 'staged_unpublished'
        AND EXISTS (
          SELECT 1 FROM public.productions pr_y
          WHERE pr_y.farsi_edition_id = e.id
            AND (v_is_mod OR COALESCE(pr_y.is_auto_hidden, false) = false)
            AND pr_y.year_solar <= v_year_max
        )
      )
    )
    AND (
      v_page_count_min IS NULL
      OR COALESCE(e.page_count, CASE WHEN NOT COALESCE(b.is_collection, false) THEN b.total_page_count ELSE NULL END) >= v_page_count_min
    )
    AND (
      v_page_count_max IS NULL
      OR COALESCE(e.page_count, CASE WHEN NOT COALESCE(b.is_collection, false) THEN b.total_page_count ELSE NULL END) <= v_page_count_max
    )
    AND (v_cast_min IS NULL OR e.cast_total >= v_cast_min)
    AND (v_cast_max IS NULL OR e.cast_total <= v_cast_max)
    AND (v_cast_women_min IS NULL OR (COALESCE(e.cast_women, 0) >= v_cast_women_min AND (e.cast_women IS NOT NULL OR e.cast_total IS NOT NULL)))
    AND (v_cast_women_max IS NULL OR (COALESCE(e.cast_women, 0) <= v_cast_women_max AND (e.cast_women IS NOT NULL OR e.cast_total IS NOT NULL)))
    AND (v_cast_men_min IS NULL OR (COALESCE(e.cast_men, 0) >= v_cast_men_min AND (e.cast_men IS NOT NULL OR e.cast_total IS NOT NULL)))
    AND (v_cast_men_max IS NULL OR (COALESCE(e.cast_men, 0) <= v_cast_men_max AND (e.cast_men IS NOT NULL OR e.cast_total IS NOT NULL)))
    AND (v_cast_nonspecific_min IS NULL OR (COALESCE(e.cast_nonspecific, 0) >= v_cast_nonspecific_min AND (e.cast_nonspecific IS NOT NULL OR e.cast_total IS NOT NULL)))
    AND (v_cast_nonspecific_max IS NULL OR (COALESCE(e.cast_nonspecific, 0) <= v_cast_nonspecific_max AND (e.cast_nonspecific IS NOT NULL OR e.cast_total IS NOT NULL)))
    AND (NOT v_monologue_only OR (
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
    AND (v_duration_min IS NULL OR e.duration_minutes >= v_duration_min)
    AND (v_duration_max IS NULL OR e.duration_minutes <= v_duration_max)
    AND (array_length(v_age_groups, 1) IS NULL OR COALESCE(e.cast_age_groups, '{}'::text[]) && v_age_groups)
    AND (
      v_term = '' OR
      (v_scope = 'title' AND (
        public._search_matches_text(e.title_fa, search_pattern, key_pattern, v_compact_key, compact_key_pattern)
        OR public._search_matches_text(w.original_title, search_pattern, key_pattern, v_compact_key, compact_key_pattern)
        OR w.title_en ILIKE search_pattern ESCAPE '\'
        OR public._search_matches_text(b.title_fa, search_pattern, key_pattern, v_compact_key, compact_key_pattern)
        OR public._search_matches_text_array(w.alternative_titles, search_pattern, key_pattern, v_compact_key, compact_key_pattern)
      )) OR
      (v_scope = 'publisher' AND (
        public._search_matches_text(e.publisher, search_pattern, key_pattern, v_compact_key, compact_key_pattern)
        OR public._search_matches_text(b.publisher, search_pattern, key_pattern, v_compact_key, compact_key_pattern)
        OR (v_pub_key <> '' AND (
          COALESCE(public.normalize_publisher_key(e.publisher), '') ILIKE pub_key_pattern ESCAPE '\'
          OR COALESCE(public.normalize_publisher_key(b.publisher), '') ILIKE pub_key_pattern ESCAPE '\'
        ))
      )) OR
      (v_scope = 'synopsis' AND public._search_matches_text(COALESCE(public.normalize_farsi_text(e.synopsis), ''), search_pattern, key_pattern, v_compact_key, compact_key_pattern)) OR
      (v_scope = 'author' AND (
        public._search_matches_text_array(w.playwright_fa, search_pattern, key_pattern, v_compact_key, compact_key_pattern)
        OR EXISTS (SELECT 1 FROM unnest(COALESCE(w.playwright_latin, '{}'::text[])) AS pl WHERE pl ILIKE search_pattern ESCAPE '\')
        OR public._search_matches_text_array(w.playwright_aliases, search_pattern, key_pattern, v_compact_key, compact_key_pattern)
      )) OR
      (v_scope = 'translator' AND (
        public._search_matches_text_array(e.translator_fa, search_pattern, key_pattern, v_compact_key, compact_key_pattern)
        OR EXISTS (SELECT 1 FROM unnest(COALESCE(e.translator_latin, '{}'::text[])) AS tl WHERE tl ILIKE search_pattern ESCAPE '\')
      )) OR
      (v_scope = 'all' AND (
        public._search_matches_text(e.title_fa, search_pattern, key_pattern, v_compact_key, compact_key_pattern)
        OR public._search_matches_text(w.original_title, search_pattern, key_pattern, v_compact_key, compact_key_pattern)
        OR w.title_en ILIKE search_pattern ESCAPE '\'
        OR public._search_matches_text(b.title_fa, search_pattern, key_pattern, v_compact_key, compact_key_pattern)
        OR public._search_matches_text_array(w.alternative_titles, search_pattern, key_pattern, v_compact_key, compact_key_pattern)
        OR public._search_matches_text(e.publisher, search_pattern, key_pattern, v_compact_key, compact_key_pattern)
        OR (v_pub_key <> '' AND COALESCE(public.normalize_publisher_key(e.publisher), '') ILIKE pub_key_pattern ESCAPE '\')
        OR public._search_matches_text(COALESCE(public.normalize_farsi_text(e.synopsis), ''), search_pattern, key_pattern, v_compact_key, compact_key_pattern)
        OR public._search_matches_text(e.collection_title, search_pattern, key_pattern, v_compact_key, compact_key_pattern)
        OR public._search_matches_text_array(w.playwright_fa, search_pattern, key_pattern, v_compact_key, compact_key_pattern)
        OR EXISTS (SELECT 1 FROM unnest(COALESCE(w.playwright_latin, '{}'::text[])) AS pl WHERE pl ILIKE search_pattern ESCAPE '\')
        OR public._search_matches_text_array(w.playwright_aliases, search_pattern, key_pattern, v_compact_key, compact_key_pattern)
        OR public._search_matches_text_array(e.translator_fa, search_pattern, key_pattern, v_compact_key, compact_key_pattern)
        OR EXISTS (SELECT 1 FROM unnest(COALESCE(e.translator_latin, '{}'::text[])) AS tl WHERE tl ILIKE search_pattern ESCAPE '\')
        OR EXISTS (
          SELECT 1 FROM public.productions pr_s
          WHERE pr_s.farsi_edition_id = e.id
            AND (v_is_mod OR COALESCE(pr_s.is_auto_hidden, false) = false)
            AND (
              public._search_matches_text(pr_s.venue, search_pattern, key_pattern, v_compact_key, compact_key_pattern)
              OR public._search_matches_text(pr_s.city, search_pattern, key_pattern, v_compact_key, compact_key_pattern)
              OR public._search_matches_text(pr_s.festival, search_pattern, key_pattern, v_compact_key, compact_key_pattern)
              OR public._search_matches_text_array(pr_s.director_fa, search_pattern, key_pattern, v_compact_key, compact_key_pattern)
              OR public._search_matches_text_array(pr_s.cast_fa, search_pattern, key_pattern, v_compact_key, compact_key_pattern)
              OR EXISTS (
                SELECT 1 FROM jsonb_array_elements(COALESCE(pr_s.crew, '[]'::jsonb)) AS cr
                WHERE public._search_matches_text(cr->>'name', search_pattern, key_pattern, v_compact_key, compact_key_pattern)
              )
            )
        )
      ))
    )
    AND (
      array_length(v_tags, 1) IS NULL OR
      (
        SELECT COUNT(DISTINCT et.taxonomy_id)
        FROM public.edition_tags et
        WHERE et.farsi_edition_id = e.id
          AND et.taxonomy_id = ANY(v_tags)
      ) = array_length(v_tags, 1)
    )
    AND (NOT v_has_links OR EXISTS (
      SELECT 1 FROM public.external_references er WHERE er.farsi_edition_id = e.id
    ))
    AND (
      NOT v_multiple_editions_only
      OR (
        SELECT COUNT(*) FROM public.farsi_editions fe_m
        WHERE fe_m.work_id = e.work_id
          AND (
            (NOT v_verified_only AND v_is_mod)
            OR fe_m.is_verified = true
            OR (
              NOT v_verified_only
              AND (fe_m.publication_status = 'staged_unpublished' OR fe_m.publication_status = 'unproduced')
              AND fe_m.submitted_by IS NOT NULL
              AND COALESCE(fe_m.is_auto_hidden, false) = false
            )
          )
      ) > 1
    )
    AND (
      NOT v_has_productions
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
    LEFT JOIN public.edition_popularity_metrics epm ON epm.edition_id = fe.id
    LEFT JOIN (
      SELECT ule.edition_id, COUNT(*)::bigint AS lib_count
      FROM public.user_library_entries ule
      GROUP BY ule.edition_id
    ) lib ON lib.edition_id = fe.id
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
    LEFT JOIN edition_popularity ep ON ep.ed_id = fe.id
  ),

  display_rows AS (
    SELECT *
    FROM grouped_or_flat
    WHERE NOT v_group_by_work OR work_rn = 1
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
      CASE WHEN v_sort_by = 'newest' THEN COALESCE(dr.publication_year_solar, dr.premiere_year_solar) END DESC NULLS LAST,
      CASE WHEN v_sort_by = 'oldest' THEN COALESCE(dr.publication_year_solar, dr.premiere_year_solar) END ASC NULLS LAST,
      CASE WHEN v_sort_by = 'written_year_desc' THEN COALESCE(dr.original_year_ce, w.written_year_ce) END DESC NULLS LAST,
      CASE WHEN v_sort_by = 'written_year_asc' THEN COALESCE(dr.original_year_ce, w.written_year_ce) END ASC NULLS LAST,
      CASE WHEN v_sort_by = 'title_asc' THEN dr.title_fa END ASC,
      CASE WHEN v_sort_by = 'title_desc' THEN dr.title_fa END DESC,
      CASE WHEN v_sort_by = 'pages_desc' THEN COALESCE(dr.page_count, b.total_page_count) END DESC NULLS LAST,
      CASE WHEN v_sort_by = 'pages_asc' THEN COALESCE(dr.page_count, b.total_page_count) END ASC NULLS LAST,
      CASE WHEN v_sort_by = 'created_desc' THEN dr.created_at END DESC NULLS LAST,
      CASE WHEN v_sort_by = 'created_asc' THEN dr.created_at END ASC NULLS LAST,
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
          AND ((NOT v_verified_only AND v_is_mod) OR fe_b.is_verified = true)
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
          (NOT v_verified_only AND v_is_mod)
          OR fe2.is_verified = true
          OR (
            NOT v_verified_only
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

REVOKE ALL ON FUNCTION public.search_editions_json(jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.search_editions_json(jsonb) TO anon, authenticated, service_role;
