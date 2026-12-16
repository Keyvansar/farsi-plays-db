-- ============================================================================
-- Migration: 20261216010000_unified_person_profiles.sql
--
-- Unifies multi-role people (playwright, translator, director) under a single
-- normalized identity (`normalize_farsi_text(name)`) while keeping full
-- backward compatibility with existing data and role-specific URLs:
--   1. Expands role CHECK constraints on `person_profiles`,
--      `person_profile_claims`, and `person_contact_requests` to support
--      'director' (and 'unified' on `person_profiles`).
--   2. Replaces `list_people_directory` to include directors, support
--      p_role = 'all' | 'playwright' | 'translator' | 'director', deduplicate
--      multi-role individuals by normalized name, and return `roles text[]`
--      and `production_count bigint`.
--   3. Adds `get_person_unified_profile(p_person_name text)` returning all
--      active roles, counts across roles, merged biography, directed
--      productions, and unified verification/contact status.
--   4. Adds `upsert_person_profile_unified(...)` (moderator/admin only) to
--      save one canonical biography synced across all rows for a person.
--   5. Updates `submit_person_claim`, `review_person_claim`,
--      `get_person_contact_status`, and `submit_person_contact_request` so
--      one approved identity claim covers every role held by that person.
-- ============================================================================

-- ────────────────────────────────────────────────────────────────────────────
-- 1. Expand role CHECK constraints safely
-- ────────────────────────────────────────────────────────────────────────────

DO $$
DECLARE
  v_con record;
BEGIN
  FOR v_con IN
    SELECT conname
    FROM pg_constraint
    WHERE conrelid = 'public.person_profiles'::regclass
      AND contype = 'c'
      AND pg_get_constraintdef(oid) ILIKE '%role%'
  LOOP
    EXECUTE format('ALTER TABLE public.person_profiles DROP CONSTRAINT IF EXISTS %I', v_con.conname);
  END LOOP;

  ALTER TABLE public.person_profiles
    ADD CONSTRAINT person_profiles_role_check
    CHECK (role IN ('playwright', 'translator', 'director', 'unified'));
END $$;

DO $$
DECLARE
  v_con record;
BEGIN
  FOR v_con IN
    SELECT conname
    FROM pg_constraint
    WHERE conrelid = 'public.person_profile_claims'::regclass
      AND contype = 'c'
      AND pg_get_constraintdef(oid) ILIKE '%role%'
  LOOP
    EXECUTE format('ALTER TABLE public.person_profile_claims DROP CONSTRAINT IF EXISTS %I', v_con.conname);
  END LOOP;

  ALTER TABLE public.person_profile_claims
    ADD CONSTRAINT person_profile_claims_role_check
    CHECK (role IN ('playwright', 'translator', 'director'));
END $$;

DO $$
DECLARE
  v_con record;
BEGIN
  FOR v_con IN
    SELECT conname
    FROM pg_constraint
    WHERE conrelid = 'public.person_contact_requests'::regclass
      AND contype = 'c'
      AND pg_get_constraintdef(oid) ILIKE '%person_role%'
  LOOP
    EXECUTE format('ALTER TABLE public.person_contact_requests DROP CONSTRAINT IF EXISTS %I', v_con.conname);
  END LOOP;

  ALTER TABLE public.person_contact_requests
    ADD CONSTRAINT person_contact_requests_person_role_check
    CHECK (person_role IN ('playwright', 'translator', 'director'));
END $$;

-- Helpful GIN index on productions.director_fa for fast director lookups
CREATE INDEX IF NOT EXISTS idx_productions_director_fa
  ON public.productions USING gin (director_fa);

-- ────────────────────────────────────────────────────────────────────────────
-- 2. Unified People Directory RPC (playwrights, translators, directors, all)
-- ────────────────────────────────────────────────────────────────────────────

DROP FUNCTION IF EXISTS public.list_people_directory(text, text, integer);

CREATE FUNCTION public.list_people_directory (
  p_role text DEFAULT 'all'::text,
  p_search text DEFAULT ''::text,
  p_limit integer DEFAULT 200
)
RETURNS TABLE (
  person_name text,
  latin_names text[],
  roles text[],
  work_count bigint,
  edition_count bigint,
  production_count bigint
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_is_mod          boolean;
  v_role            text;
  v_term            text;
  v_key             text;
  v_compact_key     text;
  v_pattern         text;
  v_key_pattern     text;
  v_compact_pattern text;
BEGIN
  v_is_mod := public.get_user_role() IN ('moderator'::public.user_role_enum, 'admin'::public.user_role_enum);
  v_role := lower(btrim(COALESCE(p_role, 'all')));
  IF v_role NOT IN ('all', 'playwright', 'translator', 'director') THEN
    v_role := 'all';
  END IF;

  v_term := COALESCE(public.normalize_farsi_text(p_search), '');
  v_key := COALESCE(public.normalize_farsi_search_key(p_search), '');
  v_compact_key := COALESCE(public.normalize_farsi_compact_key(p_search), '');
  v_pattern := '%' || public.escape_like_pattern(v_term) || '%';
  v_key_pattern := '%' || public.escape_like_pattern(v_key) || '%';
  v_compact_pattern := '%' || public.escape_like_pattern(v_compact_key) || '%';

  RETURN QUERY
  WITH visible_editions AS (
    SELECT
      e.id,
      e.work_id,
      e.translator_fa,
      e.translator_latin,
      e.publication_status,
      e.submitted_by,
      e.is_verified,
      e.is_auto_hidden
    FROM public.farsi_editions e
    WHERE v_is_mod
      OR e.is_verified = true
      OR (
        e.publication_status = 'staged_unpublished'
        AND e.submitted_by IS NOT NULL
        AND COALESCE(e.is_auto_hidden, false) = false
      )
  ),
  pw_raw AS (
    SELECT
      public.normalize_farsi_text(pw.name) AS p_norm,
      btrim(pw.name) AS raw_name,
      NULLIF(btrim(COALESCE(pl.name, '')), '') AS lat_val,
      w.id AS work_id,
      ve.id AS edition_id,
      CASE
        WHEN array_length(w.playwright_fa, 1) = 1 THEN COALESCE(w.playwright_aliases, '{}'::text[])
        ELSE '{}'::text[]
      END AS aliases
    FROM public.works w
    INNER JOIN visible_editions ve ON ve.work_id = w.id
    CROSS JOIN LATERAL unnest(COALESCE(w.playwright_fa, '{}'::text[])) WITH ORDINALITY AS pw(name, ord)
    LEFT JOIN LATERAL unnest(COALESCE(w.playwright_latin, '{}'::text[])) WITH ORDINALITY AS pl(name, ord)
      ON pl.ord = pw.ord OR array_length(w.playwright_fa, 1) = 1
    WHERE btrim(COALESCE(pw.name, '')) <> ''
  ),
  pw_agg AS (
    SELECT
      r.p_norm,
      MIN(r.raw_name) AS display_name,
      COALESCE(array_agg(DISTINCT r.lat_val) FILTER (WHERE r.lat_val IS NOT NULL), '{}'::text[]) AS lat_arr,
      COALESCE(array_agg(DISTINCT btrim(al)) FILTER (WHERE btrim(COALESCE(al, '')) <> ''), '{}'::text[]) AS alias_arr,
      COUNT(DISTINCT r.work_id) AS w_cnt,
      COUNT(DISTINCT r.edition_id) AS e_cnt
    FROM pw_raw r
    LEFT JOIN LATERAL unnest(r.aliases) AS al ON true
    WHERE r.p_norm IS NOT NULL AND r.p_norm <> ''
    GROUP BY r.p_norm
  ),
  tr_raw AS (
    SELECT
      public.normalize_farsi_text(tr.name) AS p_norm,
      btrim(tr.name) AS raw_name,
      NULLIF(btrim(COALESCE(tl.name, '')), '') AS lat_val,
      ve.work_id,
      ve.id AS edition_id
    FROM visible_editions ve
    CROSS JOIN LATERAL unnest(COALESCE(ve.translator_fa, '{}'::text[])) WITH ORDINALITY AS tr(name, ord)
    LEFT JOIN LATERAL unnest(COALESCE(ve.translator_latin, '{}'::text[])) WITH ORDINALITY AS tl(name, ord)
      ON tl.ord = tr.ord OR array_length(ve.translator_fa, 1) = 1
    WHERE btrim(COALESCE(tr.name, '')) <> ''
  ),
  tr_agg AS (
    SELECT
      r.p_norm,
      MIN(r.raw_name) AS display_name,
      COALESCE(array_agg(DISTINCT r.lat_val) FILTER (WHERE r.lat_val IS NOT NULL), '{}'::text[]) AS lat_arr,
      COUNT(DISTINCT r.work_id) AS w_cnt,
      COUNT(DISTINCT r.edition_id) AS e_cnt
    FROM tr_raw r
    WHERE r.p_norm IS NOT NULL AND r.p_norm <> ''
    GROUP BY r.p_norm
  ),
  dir_raw AS (
    SELECT
      public.normalize_farsi_text(dr.name) AS p_norm,
      btrim(dr.name) AS raw_name,
      p.id AS production_id,
      p.work_id,
      p.farsi_edition_id AS edition_id
    FROM public.productions p
    INNER JOIN visible_editions ve ON ve.id = p.farsi_edition_id
    CROSS JOIN LATERAL unnest(COALESCE(p.director_fa, '{}'::text[])) AS dr(name)
    WHERE btrim(COALESCE(dr.name, '')) <> ''
      AND (
        v_is_mod
        OR (
          COALESCE(p.is_auto_hidden, false) = false
          AND (
            p.is_verified = true
            OR (
              ve.publication_status = 'staged_unpublished'
              AND ve.submitted_by IS NOT NULL
              AND COALESCE(ve.is_auto_hidden, false) = false
            )
          )
        )
      )
  ),
  dir_agg AS (
    SELECT
      r.p_norm,
      MIN(r.raw_name) AS display_name,
      COUNT(DISTINCT r.production_id) AS p_cnt,
      COUNT(DISTINCT r.work_id) AS w_cnt
    FROM dir_raw r
    WHERE r.p_norm IS NOT NULL AND r.p_norm <> ''
    GROUP BY r.p_norm
  ),
  all_person_works AS (
    SELECT p_norm, work_id FROM pw_raw WHERE p_norm IS NOT NULL AND p_norm <> ''
    UNION
    SELECT p_norm, work_id FROM tr_raw WHERE p_norm IS NOT NULL AND p_norm <> ''
    UNION
    SELECT p_norm, work_id FROM dir_raw WHERE p_norm IS NOT NULL AND p_norm <> ''
  ),
  all_works_agg AS (
    SELECT p_norm, COUNT(DISTINCT work_id) AS total_w_cnt
    FROM all_person_works
    GROUP BY p_norm
  ),
  all_person_editions AS (
    SELECT p_norm, edition_id FROM pw_raw WHERE p_norm IS NOT NULL AND p_norm <> ''
    UNION
    SELECT p_norm, edition_id FROM tr_raw WHERE p_norm IS NOT NULL AND p_norm <> ''
  ),
  all_editions_agg AS (
    SELECT p_norm, COUNT(DISTINCT edition_id) AS total_e_cnt
    FROM all_person_editions
    GROUP BY p_norm
  ),
  profile_lats AS (
    SELECT
      pp.person_name_norm AS p_norm,
      COALESCE(
        array_agg(DISTINCT btrim(pp.latin_name)) FILTER (WHERE NULLIF(btrim(COALESCE(pp.latin_name, '')), '') IS NOT NULL),
        '{}'::text[]
      ) AS lat_arr
    FROM public.person_profiles pp
    GROUP BY pp.person_name_norm
  ),
  all_norms AS (
    SELECT p_norm FROM pw_agg
    UNION
    SELECT p_norm FROM tr_agg
    UNION
    SELECT p_norm FROM dir_agg
  ),
  combined AS (
    SELECT
      an.p_norm,
      COALESCE(pw.display_name, tr.display_name, dr.display_name) AS p_name,
      COALESCE(
        ARRAY(
          SELECT DISTINCT x
          FROM unnest(
            COALESCE(pw.lat_arr, '{}'::text[])
            || COALESCE(tr.lat_arr, '{}'::text[])
            || COALESCE(pl.lat_arr, '{}'::text[])
          ) AS x
          WHERE NULLIF(btrim(COALESCE(x, '')), '') IS NOT NULL
          ORDER BY x
        ),
        '{}'::text[]
      ) AS lat_arr,
      COALESCE(pw.alias_arr, '{}'::text[]) AS alias_arr,
      array_remove(ARRAY[
        CASE WHEN COALESCE(pw.e_cnt, 0) > 0 THEN 'playwright'::text END,
        CASE WHEN COALESCE(tr.e_cnt, 0) > 0 THEN 'translator'::text END,
        CASE WHEN COALESCE(dr.p_cnt, 0) > 0 THEN 'director'::text END
      ], NULL) AS role_arr,
      CASE v_role
        WHEN 'playwright' THEN COALESCE(pw.w_cnt, 0)
        WHEN 'translator' THEN COALESCE(tr.w_cnt, 0)
        WHEN 'director' THEN COALESCE(dr.w_cnt, 0)
        ELSE COALESCE(awa.total_w_cnt, 0)
      END AS w_cnt,
      CASE v_role
        WHEN 'playwright' THEN COALESCE(pw.e_cnt, 0)
        WHEN 'translator' THEN COALESCE(tr.e_cnt, 0)
        WHEN 'director' THEN 0::bigint
        ELSE COALESCE(aea.total_e_cnt, 0)
      END AS e_cnt,
      COALESCE(dr.p_cnt, 0) AS p_cnt
    FROM all_norms an
    LEFT JOIN pw_agg pw ON pw.p_norm = an.p_norm
    LEFT JOIN tr_agg tr ON tr.p_norm = an.p_norm
    LEFT JOIN dir_agg dr ON dr.p_norm = an.p_norm
    LEFT JOIN all_works_agg awa ON awa.p_norm = an.p_norm
    LEFT JOIN all_editions_agg aea ON aea.p_norm = an.p_norm
    LEFT JOIN profile_lats pl ON pl.p_norm = an.p_norm
  ),
  filtered AS (
    SELECT c.*
    FROM combined c
    WHERE
      (v_role = 'all' AND cardinality(c.role_arr) > 0)
      OR (v_role <> 'all' AND v_role = ANY(c.role_arr))
  ),
  matched AS (
    SELECT
      f.*,
      CASE
        WHEN v_term = '' THEN 2
        WHEN f.p_name ILIKE v_pattern ESCAPE '\'
          OR COALESCE(public.normalize_farsi_search_key(f.p_name), '') ILIKE v_key_pattern ESCAPE '\'
          OR (char_length(v_compact_key) >= 3 AND COALESCE(public.normalize_farsi_compact_key(f.p_name), '') ILIKE v_compact_pattern ESCAPE '\')
          OR EXISTS (SELECT 1 FROM unnest(f.lat_arr) AS lv WHERE lv ILIKE v_pattern ESCAPE '\')
          OR EXISTS (
            SELECT 1 FROM unnest(f.alias_arr) AS av
            WHERE av ILIKE v_pattern ESCAPE '\'
               OR COALESCE(public.normalize_farsi_search_key(av), '') ILIKE v_key_pattern ESCAPE '\'
               OR (char_length(v_compact_key) >= 3 AND COALESCE(public.normalize_farsi_compact_key(av), '') ILIKE v_compact_pattern ESCAPE '\')
          )
        THEN 2
        WHEN char_length(v_compact_key) >= 3 AND (
          public.similarity(COALESCE(public.normalize_farsi_compact_key(f.p_name), ''), v_compact_key) >= 0.30
          OR public.similarity(COALESCE(public.normalize_farsi_search_key(f.p_name), ''), v_key) >= 0.30
        )
        THEN 1
        ELSE 0
      END AS match_rank,
      CASE
        WHEN v_term <> '' AND char_length(v_compact_key) >= 3
        THEN public.similarity(COALESCE(public.normalize_farsi_compact_key(f.p_name), ''), v_compact_key)
        ELSE 0::real
      END AS sim_score
    FROM filtered f
  )
  SELECT
    m.p_name AS person_name,
    m.lat_arr AS latin_names,
    m.role_arr AS roles,
    m.w_cnt AS work_count,
    m.e_cnt AS edition_count,
    m.p_cnt AS production_count
  FROM matched m
  WHERE m.match_rank > 0
  ORDER BY
    m.match_rank DESC,
    CASE WHEN m.match_rank = 1 THEN m.sim_score END DESC NULLS LAST,
    (m.e_cnt + m.p_cnt) DESC,
    m.w_cnt DESC,
    m.p_name ASC
  LIMIT GREATEST(1, LEAST(COALESCE(p_limit, 200), 500));
END;
$function$;

REVOKE ALL ON FUNCTION public.list_people_directory(text, text, integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.list_people_directory(text, text, integer) TO anon, authenticated, service_role;

-- ────────────────────────────────────────────────────────────────────────────
-- 3. Unified Person Profile RPC (`get_person_unified_profile`)
-- ────────────────────────────────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION public.get_person_unified_profile (
  p_person_name text
)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_is_mod               boolean;
  v_norm                 text;
  v_display_name         text;
  v_pw_works             bigint := 0;
  v_pw_editions          bigint := 0;
  v_tr_works             bigint := 0;
  v_tr_editions          bigint := 0;
  v_dir_productions      bigint := 0;
  v_roles                text[] := '{}'::text[];
  v_latin_names          text[] := '{}'::text[];
  v_bio                  json := NULL;
  v_directed_productions json := '[]'::json;
  v_contact_status       json;
  v_claim                record;
BEGIN
  v_is_mod := public.get_user_role() IN ('moderator'::public.user_role_enum, 'admin'::public.user_role_enum);
  v_norm := public.normalize_farsi_text(COALESCE(p_person_name, ''));
  v_display_name := NULLIF(btrim(COALESCE(p_person_name, '')), '');

  IF v_norm IS NULL OR v_norm = '' THEN
    RETURN json_build_object(
      'success', false,
      'error', 'نام شخص نامعتبر است.'
    );
  END IF;

  -- Playwright counts
  SELECT
    COUNT(DISTINCT w.id),
    COUNT(DISTINCT e.id)
  INTO v_pw_works, v_pw_editions
  FROM public.works w
  INNER JOIN public.farsi_editions e ON e.work_id = w.id
  WHERE EXISTS (
      SELECT 1 FROM unnest(COALESCE(w.playwright_fa, '{}'::text[])) AS pw
      WHERE public.normalize_farsi_text(pw) = v_norm
    )
    AND (
      v_is_mod
      OR e.is_verified = true
      OR (
        e.publication_status = 'staged_unpublished'
        AND e.submitted_by IS NOT NULL
        AND COALESCE(e.is_auto_hidden, false) = false
      )
    );

  -- Translator counts
  SELECT
    COUNT(DISTINCT e.work_id),
    COUNT(DISTINCT e.id)
  INTO v_tr_works, v_tr_editions
  FROM public.farsi_editions e
  WHERE EXISTS (
      SELECT 1 FROM unnest(COALESCE(e.translator_fa, '{}'::text[])) AS tr
      WHERE public.normalize_farsi_text(tr) = v_norm
    )
    AND (
      v_is_mod
      OR e.is_verified = true
      OR (
        e.publication_status = 'staged_unpublished'
        AND e.submitted_by IS NOT NULL
        AND COALESCE(e.is_auto_hidden, false) = false
      )
    );

  -- Directed productions list + count
  WITH visible_dir_prods AS (
    SELECT
      p.id,
      p.farsi_edition_id AS edition_id,
      p.work_id,
      e.title_fa,
      w.original_title,
      w.playwright_fa,
      e.translator_fa,
      e.publication_status,
      p.director_fa,
      p.cast_fa,
      p.crew,
      p.venue,
      p.city,
      p.year_solar,
      p.year_gregorian,
      p.theater_group,
      p.festival,
      p.source_url,
      p.notes,
      p.is_premiere,
      p.is_verified,
      p.created_at
    FROM public.productions p
    INNER JOIN public.farsi_editions e ON e.id = p.farsi_edition_id
    INNER JOIN public.works w ON w.id = p.work_id
    WHERE EXISTS (
        SELECT 1 FROM unnest(COALESCE(p.director_fa, '{}'::text[])) AS dr
        WHERE public.normalize_farsi_text(dr) = v_norm
      )
      AND (
        v_is_mod
        OR (
          COALESCE(p.is_auto_hidden, false) = false
          AND (
            p.is_verified = true
            OR (
              e.publication_status = 'staged_unpublished'
              AND e.submitted_by IS NOT NULL
              AND COALESCE(e.is_auto_hidden, false) = false
            )
          )
          AND (
            e.is_verified = true
            OR (
              e.publication_status = 'staged_unpublished'
              AND e.submitted_by IS NOT NULL
              AND COALESCE(e.is_auto_hidden, false) = false
            )
          )
        )
      )
    ORDER BY p.year_solar DESC NULLS LAST, p.year_gregorian DESC NULLS LAST, p.created_at DESC
    LIMIT 200
  )
  SELECT
    COUNT(*),
    COALESCE(json_agg(vdp), '[]'::json)
  INTO v_dir_productions, v_directed_productions
  FROM visible_dir_prods vdp;

  -- Active roles in canonical display order
  v_roles := array_remove(ARRAY[
    CASE WHEN v_pw_editions > 0 THEN 'playwright'::text END,
    CASE WHEN v_tr_editions > 0 THEN 'translator'::text END,
    CASE WHEN v_dir_productions > 0 THEN 'director'::text END
  ], NULL);

  -- Aggregate distinct Latin names across person_profiles, works, and farsi_editions
  SELECT COALESCE(
    ARRAY(
      SELECT DISTINCT val
      FROM (
        SELECT NULLIF(btrim(pp.latin_name), '') AS val
        FROM public.person_profiles pp
        WHERE pp.person_name_norm = v_norm
        UNION ALL
        SELECT NULLIF(btrim(pl.name), '') AS val
        FROM public.works w
        CROSS JOIN LATERAL unnest(COALESCE(w.playwright_fa, '{}'::text[])) WITH ORDINALITY AS pw(name, ord)
        LEFT JOIN LATERAL unnest(COALESCE(w.playwright_latin, '{}'::text[])) WITH ORDINALITY AS pl(name, ord)
          ON pl.ord = pw.ord OR array_length(w.playwright_fa, 1) = 1
        WHERE public.normalize_farsi_text(pw.name) = v_norm
        UNION ALL
        SELECT NULLIF(btrim(tl.name), '') AS val
        FROM public.farsi_editions e
        CROSS JOIN LATERAL unnest(COALESCE(e.translator_fa, '{}'::text[])) WITH ORDINALITY AS tr(name, ord)
        LEFT JOIN LATERAL unnest(COALESCE(e.translator_latin, '{}'::text[])) WITH ORDINALITY AS tl(name, ord)
          ON tl.ord = tr.ord OR array_length(e.translator_fa, 1) = 1
        WHERE public.normalize_farsi_text(tr.name) = v_norm
      ) sub
      WHERE val IS NOT NULL
      ORDER BY val
    ),
    '{}'::text[]
  ) INTO v_latin_names;

  -- Merge canonical biography across any existing rows for this person_name_norm
  -- Preference order: unified -> playwright -> translator -> director
  WITH ranked_bios AS (
    SELECT
      pp.*,
      CASE pp.role
        WHEN 'unified' THEN 1
        WHEN 'playwright' THEN 2
        WHEN 'translator' THEN 3
        WHEN 'director' THEN 4
        ELSE 5
      END AS prio
    FROM public.person_profiles pp
    WHERE pp.person_name_norm = v_norm
  )
  SELECT CASE
    WHEN EXISTS (SELECT 1 FROM ranked_bios) THEN
      json_build_object(
        'id', (SELECT id FROM ranked_bios ORDER BY prio ASC, updated_at DESC LIMIT 1),
        'person_name', COALESCE((SELECT person_name FROM ranked_bios ORDER BY prio ASC, updated_at DESC LIMIT 1), v_display_name),
        'person_name_norm', v_norm,
        'role', (SELECT role FROM ranked_bios ORDER BY prio ASC, updated_at DESC LIMIT 1),
        'bio', (SELECT bio FROM ranked_bios WHERE NULLIF(btrim(COALESCE(bio, '')), '') IS NOT NULL ORDER BY prio ASC, updated_at DESC LIMIT 1),
        'birth_year', (SELECT birth_year FROM ranked_bios WHERE NULLIF(btrim(COALESCE(birth_year, '')), '') IS NOT NULL ORDER BY prio ASC, updated_at DESC LIMIT 1),
        'death_year', (SELECT death_year FROM ranked_bios WHERE NULLIF(btrim(COALESCE(death_year, '')), '') IS NOT NULL ORDER BY prio ASC, updated_at DESC LIMIT 1),
        'nationality', (SELECT nationality FROM ranked_bios WHERE NULLIF(btrim(COALESCE(nationality, '')), '') IS NOT NULL ORDER BY prio ASC, updated_at DESC LIMIT 1),
        'latin_name', (SELECT latin_name FROM ranked_bios WHERE NULLIF(btrim(COALESCE(latin_name, '')), '') IS NOT NULL ORDER BY prio ASC, updated_at DESC LIMIT 1),
        'wikipedia_url', (SELECT wikipedia_url FROM ranked_bios WHERE NULLIF(btrim(COALESCE(wikipedia_url, '')), '') IS NOT NULL ORDER BY prio ASC, updated_at DESC LIMIT 1),
        'website_url', (SELECT website_url FROM ranked_bios WHERE NULLIF(btrim(COALESCE(website_url, '')), '') IS NOT NULL ORDER BY prio ASC, updated_at DESC LIMIT 1),
        'updated_at', (SELECT MAX(updated_at) FROM ranked_bios)
      )
    ELSE NULL
  END INTO v_bio;

  -- Unified verified identity & contact status across ANY role for this person
  SELECT
    pc.user_id,
    pc.role AS claimed_role,
    COALESCE(up.accept_contact_requests, false) AS accepts_contact,
    up.contact_guidance
  INTO v_claim
  FROM public.person_profile_claims pc
  LEFT JOIN public.user_profiles up ON up.user_id = pc.user_id
  WHERE pc.person_name_norm = v_norm
    AND pc.status = 'approved'
  ORDER BY pc.reviewed_at DESC NULLS LAST, pc.created_at DESC
  LIMIT 1;

  IF FOUND THEN
    v_contact_status := json_build_object(
      'is_claimed', true,
      'accepts_contact', v_claim.accepts_contact,
      'contact_guidance', CASE WHEN v_claim.accepts_contact THEN v_claim.contact_guidance ELSE NULL END,
      'is_self', (auth.uid() IS NOT NULL AND auth.uid() = v_claim.user_id),
      'claimed_role', v_claim.claimed_role
    );
  ELSE
    v_contact_status := json_build_object(
      'is_claimed', false,
      'accepts_contact', false,
      'contact_guidance', NULL,
      'is_self', false,
      'claimed_role', NULL
    );
  END IF;

  RETURN json_build_object(
    'success', true,
    'person_name', COALESCE(v_display_name, v_norm),
    'person_name_norm', v_norm,
    'roles', v_roles,
    'counts', json_build_object(
      'playwright_works', v_pw_works,
      'playwright_editions', v_pw_editions,
      'translator_works', v_tr_works,
      'translator_editions', v_tr_editions,
      'director_productions', v_dir_productions
    ),
    'latin_names', v_latin_names,
    'bio_profile', v_bio,
    'directed_productions', v_directed_productions,
    'contact_status', v_contact_status
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.get_person_unified_profile(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_person_unified_profile(text) TO anon, authenticated, service_role;

-- ────────────────────────────────────────────────────────────────────────────
-- 4. Unified Biography Save RPC (`upsert_person_profile_unified`, mod/admin)
-- ────────────────────────────────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION public.upsert_person_profile_unified (
  p_person_name text,
  p_bio text DEFAULT NULL,
  p_birth_year text DEFAULT NULL,
  p_death_year text DEFAULT NULL,
  p_nationality text DEFAULT NULL,
  p_latin_name text DEFAULT NULL,
  p_wikipedia_url text DEFAULT NULL,
  p_website_url text DEFAULT NULL
)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_caller_id   uuid;
  v_caller_role user_role_enum;
  v_clean_name  text;
  v_norm        text;
  v_bio         text;
  v_birth       text;
  v_death       text;
  v_nat         text;
  v_latin       text;
  v_wiki        text;
  v_web         text;
BEGIN
  v_caller_id := auth.uid();
  v_caller_role := public.get_user_role();
  IF v_caller_id IS NULL OR v_caller_role NOT IN ('moderator'::public.user_role_enum, 'admin'::public.user_role_enum) THEN
    RETURN json_build_object('success', false, 'error', 'Insufficient permissions');
  END IF;

  v_clean_name := NULLIF(btrim(COALESCE(public.normalize_farsi_text(p_person_name), '')), '');
  IF v_clean_name IS NULL THEN
    RETURN json_build_object('success', false, 'error', 'نام شخص الزامی است.');
  END IF;
  v_norm := public.normalize_farsi_text(v_clean_name);

  v_wiki := NULLIF(btrim(COALESCE(p_wikipedia_url, '')), '');
  IF v_wiki IS NOT NULL AND NOT (v_wiki ~ '^https?://') THEN
    RETURN json_build_object('success', false, 'error', 'لینک ویکی‌پدیا باید با http:// یا https:// شروع شود.');
  END IF;

  v_web := NULLIF(btrim(COALESCE(p_website_url, '')), '');
  IF v_web IS NOT NULL AND NOT (v_web ~ '^https?://') THEN
    RETURN json_build_object('success', false, 'error', 'لینک وب‌سایت باید با http:// یا https:// شروع شود.');
  END IF;

  v_bio := NULLIF(btrim(COALESCE(public.normalize_farsi_text(p_bio), '')), '');
  v_birth := NULLIF(btrim(COALESCE(public.normalize_farsi_text(p_birth_year), '')), '');
  v_death := NULLIF(btrim(COALESCE(public.normalize_farsi_text(p_death_year), '')), '');
  v_nat := NULLIF(btrim(COALESCE(public.normalize_farsi_text(p_nationality), '')), '');
  v_latin := NULLIF(btrim(COALESCE(p_latin_name, '')), '');

  -- Upsert canonical unified row
  INSERT INTO public.person_profiles (
    person_name, person_name_norm, role, bio, birth_year, death_year,
    nationality, latin_name, wikipedia_url, website_url, updated_at, updated_by
  )
  VALUES (
    v_clean_name, v_norm, 'unified', v_bio, v_birth, v_death,
    v_nat, v_latin, v_wiki, v_web, now(), v_caller_id
  )
  ON CONFLICT (person_name_norm, role)
  DO UPDATE SET
    person_name = EXCLUDED.person_name,
    bio = EXCLUDED.bio,
    birth_year = EXCLUDED.birth_year,
    death_year = EXCLUDED.death_year,
    nationality = EXCLUDED.nationality,
    latin_name = EXCLUDED.latin_name,
    wikipedia_url = EXCLUDED.wikipedia_url,
    website_url = EXCLUDED.website_url,
    updated_at = now(),
    updated_by = v_caller_id;

  -- Keep any pre-existing role-specific rows for this person in sync
  UPDATE public.person_profiles
  SET
    person_name = v_clean_name,
    bio = v_bio,
    birth_year = v_birth,
    death_year = v_death,
    nationality = v_nat,
    latin_name = v_latin,
    wikipedia_url = v_wiki,
    website_url = v_web,
    updated_at = now(),
    updated_by = v_caller_id
  WHERE person_name_norm = v_norm
    AND role <> 'unified';

  RETURN json_build_object('success', true, 'person_name_norm', v_norm);
END;
$function$;

REVOKE ALL ON FUNCTION public.upsert_person_profile_unified(text, text, text, text, text, text, text, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.upsert_person_profile_unified(text, text, text, text, text, text, text, text) FROM anon;
GRANT EXECUTE ON FUNCTION public.upsert_person_profile_unified(text, text, text, text, text, text, text, text) TO authenticated, service_role;

-- ────────────────────────────────────────────────────────────────────────────
-- 5. Unify Claims & Contact Requests across all roles of the same person
-- ────────────────────────────────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION public.submit_person_claim(
  p_person_name text,
  p_role text,
  p_verification_note text DEFAULT NULL,
  p_verification_url text DEFAULT NULL
)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_user_id uuid;
  v_clean_name text;
  v_norm text;
  v_role text;
  v_note text;
  v_url text;
  v_recent_count integer;
  v_claim_id uuid;
BEGIN
  v_user_id := auth.uid();
  IF v_user_id IS NULL THEN
    RETURN json_build_object('success', false, 'error', 'برای ثبت درخواست اتصال باید وارد حساب کاربری شوید.');
  END IF;

  IF NOT public.is_email_confirmed() THEN
    RETURN json_build_object('success', false, 'error', 'برای ثبت درخواست اتصال ابتدا ایمیل خود را تأیید کنید.');
  END IF;

  v_clean_name := NULLIF(btrim(COALESCE(public.normalize_farsi_text(p_person_name), '')), '');
  IF v_clean_name IS NULL OR char_length(v_clean_name) < 2 THEN
    RETURN json_build_object('success', false, 'error', 'لطفاً نام معتبر هنرمند را انتخاب کنید.');
  END IF;
  v_norm := public.normalize_farsi_text(v_clean_name);

  v_role := lower(btrim(COALESCE(p_role, '')));
  IF v_role NOT IN ('playwright', 'translator', 'director') THEN
    RETURN json_build_object('success', false, 'error', 'نقش باید نمایشنامه‌نویس، مترجم یا کارگردان باشد.');
  END IF;

  v_note := NULLIF(btrim(COALESCE(p_verification_note, '')), '');
  IF v_note IS NULL OR char_length(v_note) < 5 THEN
    RETURN json_build_object('success', false, 'error', 'لطفاً توضیح کوتاهی برای احراز هویت وارد کنید.');
  END IF;

  v_url := NULLIF(btrim(COALESCE(p_verification_url, '')), '');
  IF v_url IS NOT NULL AND NOT (v_url ~ '^https?://') THEN
    RETURN json_build_object('success', false, 'error', 'لینک مرجع باید با http:// یا https:// شروع شود.');
  END IF;

  -- Rate limit: max 5 claims per 24 hours per user
  SELECT COUNT(*) INTO v_recent_count
  FROM public.person_profile_claims
  WHERE user_id = v_user_id
    AND created_at > now() - INTERVAL '24 hours';
  IF v_recent_count >= 5 THEN
    RETURN json_build_object('success', false, 'error', 'تعداد درخواست‌های شما در ۲۴ ساعت گذشته به سقف مجاز رسیده است.');
  END IF;

  -- Unified identity check: once a person is claimed & approved under any role,
  -- all their roles on the unified page are automatically covered.
  IF EXISTS (
    SELECT 1 FROM public.person_profile_claims
    WHERE person_name_norm = v_norm AND status = 'approved'
  ) THEN
    RETURN json_build_object('success', false, 'error', 'این صفحه پیش‌تر به یک حساب کاربری تأییدشده متصل شده است (اتصال صفحه تمام نقش‌های فرد را پوشش می‌دهد).');
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.person_profile_claims
    WHERE user_id = v_user_id AND person_name_norm = v_norm AND status = 'pending'
  ) THEN
    RETURN json_build_object('success', false, 'error', 'درخواست اتصال شما برای این صفحه هم‌اکنون در انتظار بررسی است.');
  END IF;

  INSERT INTO public.person_profile_claims (
    user_id, person_name, person_name_norm, role, verification_note, verification_url
  )
  VALUES (
    v_user_id, v_clean_name, v_norm, v_role, v_note, v_url
  )
  RETURNING id INTO v_claim_id;

  RETURN json_build_object('success', true, 'claim_id', v_claim_id);
END;
$function$;

REVOKE ALL ON FUNCTION public.submit_person_claim(text, text, text, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.submit_person_claim(text, text, text, text) FROM anon;
GRANT EXECUTE ON FUNCTION public.submit_person_claim(text, text, text, text) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.review_person_claim(
  p_claim_id uuid,
  p_decision text,
  p_review_notes text DEFAULT NULL
)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_caller_id uuid;
  v_caller_role user_role_enum;
  v_claim public.person_profile_claims%ROWTYPE;
  v_decision text;
BEGIN
  v_caller_id := auth.uid();
  v_caller_role := public.get_user_role();
  IF v_caller_id IS NULL OR v_caller_role NOT IN ('moderator'::public.user_role_enum, 'admin'::public.user_role_enum) THEN
    RETURN json_build_object('success', false, 'error', 'Insufficient permissions');
  END IF;

  v_decision := lower(btrim(COALESCE(p_decision, '')));
  IF v_decision NOT IN ('approved', 'rejected') THEN
    RETURN json_build_object('success', false, 'error', 'تصمیم بررسی نامعتبر است.');
  END IF;

  SELECT * INTO v_claim
  FROM public.person_profile_claims
  WHERE id = p_claim_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN json_build_object('success', false, 'error', 'درخواست مورد نظر یافت نشد.');
  END IF;

  IF v_claim.status <> 'pending' THEN
    RETURN json_build_object('success', false, 'error', 'این درخواست قبلاً بررسی شده است.');
  END IF;

  IF v_decision = 'approved' AND EXISTS (
    SELECT 1 FROM public.person_profile_claims
    WHERE person_name_norm = v_claim.person_name_norm
      AND status = 'approved'
      AND id <> v_claim.id
  ) THEN
    RETURN json_build_object('success', false, 'error', 'این صفحه قبلاً به کاربر دیگری متصل شده است.');
  END IF;

  UPDATE public.person_profile_claims
  SET
    status = v_decision,
    review_notes = NULLIF(btrim(COALESCE(p_review_notes, '')), ''),
    reviewed_by = v_caller_id,
    reviewed_at = now(),
    updated_at = now()
  WHERE id = p_claim_id;

  IF v_decision = 'approved' THEN
    INSERT INTO public.user_profiles (user_id, accept_contact_requests)
    VALUES (v_claim.user_id, true)
    ON CONFLICT (user_id) DO NOTHING;
  END IF;

  RETURN json_build_object('success', true, 'claim_id', p_claim_id, 'status', v_decision);
END;
$function$;

REVOKE ALL ON FUNCTION public.review_person_claim(uuid, text, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.review_person_claim(uuid, text, text) FROM anon;
GRANT EXECUTE ON FUNCTION public.review_person_claim(uuid, text, text) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.get_person_contact_status(
  p_person_name text,
  p_role text DEFAULT NULL
)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_norm text;
  v_claim record;
BEGIN
  v_norm := public.normalize_farsi_text(COALESCE(p_person_name, ''));

  IF v_norm IS NULL OR v_norm = '' THEN
    RETURN json_build_object('is_claimed', false, 'accepts_contact', false, 'contact_guidance', null, 'is_self', false);
  END IF;

  -- Resolve approved claim across ANY role of this normalized person identity
  SELECT
    pc.user_id,
    pc.role AS claimed_role,
    COALESCE(up.accept_contact_requests, false) AS accepts_contact,
    up.contact_guidance
  INTO v_claim
  FROM public.person_profile_claims pc
  LEFT JOIN public.user_profiles up ON up.user_id = pc.user_id
  WHERE pc.person_name_norm = v_norm
    AND pc.status = 'approved'
  ORDER BY
    CASE WHEN pc.role = lower(btrim(COALESCE(p_role, ''))) THEN 0 ELSE 1 END,
    pc.reviewed_at DESC NULLS LAST
  LIMIT 1;

  IF NOT FOUND THEN
    RETURN json_build_object('is_claimed', false, 'accepts_contact', false, 'contact_guidance', null, 'is_self', false);
  END IF;

  RETURN json_build_object(
    'is_claimed', true,
    'accepts_contact', v_claim.accepts_contact,
    'contact_guidance', CASE WHEN v_claim.accepts_contact THEN v_claim.contact_guidance ELSE NULL END,
    'is_self', (auth.uid() IS NOT NULL AND auth.uid() = v_claim.user_id),
    'claimed_role', v_claim.claimed_role
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.get_person_contact_status(text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_person_contact_status(text, text) TO anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.submit_person_contact_request(
  p_person_name text,
  p_person_role text,
  p_subject_type text,
  p_message text,
  p_requester_name text,
  p_requester_group text DEFAULT NULL,
  p_requester_contact text DEFAULT NULL,
  p_edition_id uuid DEFAULT NULL
)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_user_id uuid;
  v_norm text;
  v_role text;
  v_subject text;
  v_msg text;
  v_req_name text;
  v_target record;
  v_recent_count integer;
  v_request_id uuid;
BEGIN
  v_user_id := auth.uid();
  IF v_user_id IS NULL THEN
    RETURN json_build_object('success', false, 'error', 'برای ارسال درخواست تماس باید وارد حساب کاربری شوید.');
  END IF;

  IF NOT public.is_email_confirmed() THEN
    RETURN json_build_object('success', false, 'error', 'برای ارسال درخواست تماس ابتدا ایمیل خود را تأیید کنید.');
  END IF;

  v_norm := public.normalize_farsi_text(COALESCE(p_person_name, ''));
  v_role := lower(btrim(COALESCE(p_person_role, '')));
  v_subject := lower(btrim(COALESCE(p_subject_type, '')));
  v_msg := btrim(COALESCE(p_message, ''));
  v_req_name := btrim(COALESCE(public.normalize_farsi_text(p_requester_name), ''));

  IF v_role NOT IN ('playwright', 'translator', 'director') THEN
    RETURN json_build_object('success', false, 'error', 'نقش مخاطب نامعتبر است.');
  END IF;

  IF v_subject NOT IN ('contact_info', 'read_script', 'stage_rights', 'collaboration') THEN
    RETURN json_build_object('success', false, 'error', 'موضوع درخواست نامعتبر است.');
  END IF;

  IF char_length(v_req_name) < 2 THEN
    RETURN json_build_object('success', false, 'error', 'لطفاً نام خود را وارد کنید.');
  END IF;

  IF char_length(v_msg) < 10 OR char_length(v_msg) > 2000 THEN
    RETURN json_build_object('success', false, 'error', 'متن پیام باید بین ۱۰ تا ۲۰۰۰ کاراکتر باشد.');
  END IF;

  -- Match approved claim by normalized person identity across ANY role
  SELECT
    pc.user_id,
    pc.person_name,
    COALESCE(up.accept_contact_requests, false) AS accepts_contact
  INTO v_target
  FROM public.person_profile_claims pc
  LEFT JOIN public.user_profiles up ON up.user_id = pc.user_id
  WHERE pc.person_name_norm = v_norm
    AND pc.status = 'approved'
  ORDER BY
    CASE WHEN pc.role = v_role THEN 0 ELSE 1 END,
    pc.reviewed_at DESC NULLS LAST
  LIMIT 1;

  IF NOT FOUND OR NOT v_target.accepts_contact THEN
    RETURN json_build_object('success', false, 'error', 'امکان ارسال درخواست تماس برای این صفحه فعال نیست.');
  END IF;

  IF v_target.user_id = v_user_id THEN
    RETURN json_build_object('success', false, 'error', 'نمی‌توانید به حساب کاربری خودتان درخواست تماس ارسال کنید.');
  END IF;

  -- Rate limit: max 5 contact requests per 24 hours per user
  SELECT COUNT(*) INTO v_recent_count
  FROM public.person_contact_requests
  WHERE requester_user_id = v_user_id
    AND created_at > now() - INTERVAL '24 hours';
  IF v_recent_count >= 5 THEN
    RETURN json_build_object('success', false, 'error', 'سقف ارسال درخواست تماس در ۲۴ ساعت گذشته تکمیل شده است.');
  END IF;

  -- Prevent duplicate pending request to the same person
  IF EXISTS (
    SELECT 1 FROM public.person_contact_requests
    WHERE requester_user_id = v_user_id
      AND target_user_id = v_target.user_id
      AND status = 'pending'
  ) THEN
    RETURN json_build_object('success', false, 'error', 'شما هم‌اکنون یک درخواست در انتظار پاسخ برای این شخص دارید.');
  END IF;

  INSERT INTO public.person_contact_requests (
    requester_user_id, target_user_id, person_name, person_name_norm, person_role,
    edition_id, subject_type, requester_name, requester_group, requester_contact, message
  )
  VALUES (
    v_user_id,
    v_target.user_id,
    v_target.person_name,
    v_norm,
    v_role,
    p_edition_id,
    v_subject,
    v_req_name,
    NULLIF(btrim(COALESCE(p_requester_group, '')), ''),
    NULLIF(btrim(COALESCE(p_requester_contact, '')), ''),
    v_msg
  )
  RETURNING id INTO v_request_id;

  RETURN json_build_object('success', true, 'request_id', v_request_id);
END;
$function$;

REVOKE ALL ON FUNCTION public.submit_person_contact_request(text, text, text, text, text, text, text, uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.submit_person_contact_request(text, text, text, text, text, text, text, uuid) FROM anon;
GRANT EXECUTE ON FUNCTION public.submit_person_contact_request(text, text, text, text, text, text, text, uuid) TO authenticated, service_role;
