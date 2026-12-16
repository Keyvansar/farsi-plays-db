-- ============================================================================
-- Migration: 20261216030000_delete_person_claim_and_paginated_people_directory.sql
--
-- 1. Allows authenticated users to delete / cancel / disconnect their own
--    person_profile_claims via RLS + SECURITY DEFINER RPC
--    `public.delete_my_person_claim(p_claim_id uuid)`.
-- 2. Removes the 200/500 display cap on `public.list_people_directory` by
--    adding `p_offset integer DEFAULT 0`, raising the safety ceiling to 5000,
--    and returning `total_count bigint` for full server-side pagination while
--    preserving backward compatibility with 3-argument callers.
-- ============================================================================

-- ────────────────────────────────────────────────────────────────────────────
-- 1. User Self-Service Deletion of Own Person Claims
-- ────────────────────────────────────────────────────────────────────────────

DROP POLICY IF EXISTS "Users delete own person claims" ON public.person_profile_claims;
CREATE POLICY "Users delete own person claims"
  ON public.person_profile_claims FOR DELETE TO authenticated
  USING (auth.uid() = user_id);

GRANT DELETE ON TABLE public.person_profile_claims TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.delete_my_person_claim(
  p_claim_id uuid
)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_user_id uuid;
  v_claim public.person_profile_claims%ROWTYPE;
BEGIN
  v_user_id := auth.uid();
  IF v_user_id IS NULL THEN
    RETURN json_build_object('success', false, 'error', 'Authentication required');
  END IF;

  IF p_claim_id IS NULL THEN
    RETURN json_build_object('success', false, 'error', 'شناسهٔ اتصال نامعتبر است.');
  END IF;

  SELECT * INTO v_claim
  FROM public.person_profile_claims
  WHERE id = p_claim_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN json_build_object('success', false, 'error', 'درخواست یا اتصال مورد نظر یافت نشد.');
  END IF;

  IF v_claim.user_id <> v_user_id THEN
    RETURN json_build_object('success', false, 'error', 'شما مجاز به حذف این اتصال نیستید.');
  END IF;

  DELETE FROM public.person_profile_claims
  WHERE id = p_claim_id;

  RETURN json_build_object(
    'success', true,
    'claim_id', p_claim_id,
    'person_name', v_claim.person_name,
    'status', v_claim.status
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.delete_my_person_claim(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.delete_my_person_claim(uuid) FROM anon;
GRANT EXECUTE ON FUNCTION public.delete_my_person_claim(uuid) TO authenticated, service_role;

-- ────────────────────────────────────────────────────────────────────────────
-- 2. Paginated Unified People Directory RPC (no 200/500 display cap)
-- ────────────────────────────────────────────────────────────────────────────

DROP FUNCTION IF EXISTS public.list_people_directory(text, text, integer);
DROP FUNCTION IF EXISTS public.list_people_directory(text, text, integer, integer);

CREATE FUNCTION public.list_people_directory (
  p_role text DEFAULT 'all'::text,
  p_search text DEFAULT ''::text,
  p_limit integer DEFAULT 60,
  p_offset integer DEFAULT 0
)
RETURNS TABLE (
  person_name text,
  latin_names text[],
  roles text[],
  work_count bigint,
  edition_count bigint,
  production_count bigint,
  total_count bigint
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
  v_limit           integer;
  v_offset          integer;
BEGIN
  v_is_mod := public.get_user_role() IN ('moderator'::public.user_role_enum, 'admin'::public.user_role_enum);
  v_role := lower(btrim(COALESCE(p_role, 'all')));
  IF v_role NOT IN ('all', 'playwright', 'translator', 'director') THEN
    v_role := 'all';
  END IF;

  v_limit := GREATEST(1, LEAST(COALESCE(p_limit, 60), 5000));
  v_offset := GREATEST(0, COALESCE(p_offset, 0));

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
    m.p_cnt AS production_count,
    COUNT(*) OVER() AS total_count
  FROM matched m
  WHERE m.match_rank > 0
  ORDER BY
    m.match_rank DESC,
    CASE WHEN m.match_rank = 1 THEN m.sim_score END DESC NULLS LAST,
    (m.e_cnt + m.p_cnt) DESC,
    m.w_cnt DESC,
    m.p_name ASC
  LIMIT v_limit
  OFFSET v_offset;
END;
$function$;

REVOKE ALL ON FUNCTION public.list_people_directory(text, text, integer, integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.list_people_directory(text, text, integer, integer) TO anon, authenticated, service_role;
