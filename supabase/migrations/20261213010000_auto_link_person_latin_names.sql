-- ════════════════════════════════════════════════════════════════════════════
-- Migration: Auto-link Playwright & Translator Latin Names
--
-- Features:
--   1. `farsi_editions.translator_latin text[]` + GIN index
--   2. `public.lookup_person_latin_name(p_name, p_role)` resolving known Latin
--      names from `person_profiles`, existing `works`, and `farsi_editions`
--      (using normalized Farsi & search-key matching + playwright aliases)
--   3. `public.resolve_person_latin_names(p_names, p_role)` RPC for instant
--      live auto-fill in submit forms
--   4. Automatic Latin-name linking in `trg_normalize_works()` (on `works`)
--      and `trg_auto_fill_translator_latin()` (on `farsi_editions`), plus
--      propagation when a moderator updates `person_profiles.latin_name`
--   5. One-time idempotent backfill for existing `works` and `farsi_editions`
--   6. Updated `search_productions`, `search_editions`, `get_edition_full`,
--      and `list_people_directory` to include `translator_latin` & profile
--      Latin names while preserving all security & performance invariants
-- ════════════════════════════════════════════════════════════════════════════

-- ────────────────────────────────────────────────────────────────────────────
-- 1. Add translator_latin column & index on farsi_editions
-- ────────────────────────────────────────────────────────────────────────────

ALTER TABLE public.farsi_editions
  ADD COLUMN IF NOT EXISTS translator_latin text[] NOT NULL DEFAULT '{}'::text[];

CREATE INDEX IF NOT EXISTS idx_farsi_editions_translator_latin
  ON public.farsi_editions USING gin (translator_latin);

-- ────────────────────────────────────────────────────────────────────────────
-- 2. Canonical Latin-Name Lookup Helper & Public Resolver RPC
-- ────────────────────────────────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION public.lookup_person_latin_name(
  p_name text,
  p_role text DEFAULT 'playwright'::text
)
RETURNS text
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_norm     text;
  v_key      text;
  v_role     text;
  v_result   text;
BEGIN
  v_norm := NULLIF(COALESCE(public.normalize_farsi_text(p_name), ''), '');
  IF v_norm IS NULL THEN
    RETURN NULL;
  END IF;

  v_key := NULLIF(COALESCE(public.normalize_farsi_search_key(p_name), ''), '');
  v_role := CASE WHEN p_role = 'translator' THEN 'translator' ELSE 'playwright' END;

  -- 1. Check curated person_profiles first (prefer matching role, then any role)
  SELECT NULLIF(btrim(regexp_replace(pp.latin_name, ' {2,}', ' ', 'g')), '')
  INTO v_result
  FROM public.person_profiles pp
  WHERE NULLIF(btrim(COALESCE(pp.latin_name, '')), '') IS NOT NULL
    AND (
      pp.person_name_norm = v_norm
      OR (v_key IS NOT NULL AND public.normalize_farsi_search_key(pp.person_name) = v_key)
    )
  ORDER BY
    (pp.role = v_role) DESC,
    (pp.person_name_norm = v_norm) DESC,
    pp.updated_at DESC
  LIMIT 1;

  IF v_result IS NOT NULL THEN
    RETURN v_result;
  END IF;

  -- 2. Check existing works (playwright_fa + playwright_aliases -> playwright_latin)
  SELECT cand.latin_val
  INTO v_result
  FROM (
    SELECT
      NULLIF(btrim(regexp_replace(pl.name, ' {2,}', ' ', 'g')), '') AS latin_val,
      COUNT(*) AS freq
    FROM public.works w
    CROSS JOIN LATERAL unnest(COALESCE(w.playwright_fa, '{}'::text[])) WITH ORDINALITY AS pw(name, ord)
    INNER JOIN LATERAL unnest(COALESCE(w.playwright_latin, '{}'::text[])) WITH ORDINALITY AS pl(name, ord)
      ON pl.ord = pw.ord OR array_length(w.playwright_fa, 1) = 1
    WHERE NULLIF(btrim(COALESCE(pl.name, '')), '') IS NOT NULL
      AND (
        public.normalize_farsi_text(pw.name) = v_norm
        OR (v_key IS NOT NULL AND public.normalize_farsi_search_key(pw.name) = v_key)
        OR (
          array_length(w.playwright_fa, 1) = 1
          AND EXISTS (
            SELECT 1
            FROM unnest(COALESCE(w.playwright_aliases, '{}'::text[])) AS pa
            WHERE public.normalize_farsi_text(pa) = v_norm
               OR (v_key IS NOT NULL AND public.normalize_farsi_search_key(pa) = v_key)
          )
        )
      )
    GROUP BY 1
    ORDER BY freq DESC, latin_val ASC
    LIMIT 1
  ) cand;

  IF v_result IS NOT NULL THEN
    RETURN v_result;
  END IF;

  -- 3. Check existing farsi_editions (translator_fa -> translator_latin)
  SELECT cand.latin_val
  INTO v_result
  FROM (
    SELECT
      NULLIF(btrim(regexp_replace(tl.name, ' {2,}', ' ', 'g')), '') AS latin_val,
      COUNT(*) AS freq
    FROM public.farsi_editions fe
    CROSS JOIN LATERAL unnest(COALESCE(fe.translator_fa, '{}'::text[])) WITH ORDINALITY AS tr(name, ord)
    INNER JOIN LATERAL unnest(COALESCE(fe.translator_latin, '{}'::text[])) WITH ORDINALITY AS tl(name, ord)
      ON tl.ord = tr.ord OR array_length(fe.translator_fa, 1) = 1
    WHERE NULLIF(btrim(COALESCE(tl.name, '')), '') IS NOT NULL
      AND (
        public.normalize_farsi_text(tr.name) = v_norm
        OR (v_key IS NOT NULL AND public.normalize_farsi_search_key(tr.name) = v_key)
      )
    GROUP BY 1
    ORDER BY freq DESC, latin_val ASC
    LIMIT 1
  ) cand;

  RETURN v_result;
END;
$function$;

REVOKE ALL ON FUNCTION public.lookup_person_latin_name(text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.lookup_person_latin_name(text, text) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.resolve_person_latin_names(
  p_names text[],
  p_role text DEFAULT 'playwright'::text
)
RETURNS TABLE (
  person_name text,
  latin_name text
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_role text;
BEGIN
  IF p_names IS NULL OR array_length(p_names, 1) IS NULL THEN
    RETURN;
  END IF;

  v_role := CASE WHEN p_role = 'translator' THEN 'translator' ELSE 'playwright' END;

  RETURN QUERY
  SELECT
    norm.clean_name AS person_name,
    public.lookup_person_latin_name(norm.clean_name, v_role) AS latin_name
  FROM (
    SELECT
      public.normalize_farsi_text(raw_name) AS clean_name,
      MIN(ord) AS first_ord
    FROM unnest(p_names) WITH ORDINALITY AS t(raw_name, ord)
    WHERE ord <= 20
      AND NULLIF(COALESCE(public.normalize_farsi_text(raw_name), ''), '') IS NOT NULL
    GROUP BY 1
    ORDER BY first_ord
  ) norm;
END;
$function$;

GRANT EXECUTE ON FUNCTION public.resolve_person_latin_names(text[], text) TO anon, authenticated, service_role;

-- ────────────────────────────────────────────────────────────────────────────
-- 3. Automatic Triggers on works, farsi_editions, and person_profiles
-- ────────────────────────────────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION public.trg_normalize_works() RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'public'
AS $function$
DECLARE
  v_pw_len   integer;
  v_lat_len  integer;
  v_resolved text[] := '{}'::text[];
  v_lat_item text;
  v_has_any  boolean := false;
  i          integer;
BEGIN
  IF NEW.original_title IS NOT NULL THEN
    NEW.original_title := NULLIF(btrim(regexp_replace(public.normalize_farsi_text(NEW.original_title), ' {2,}', ' ', 'g')), '');
  END IF;
  IF NEW.title_en IS NOT NULL THEN
    NEW.title_en := NULLIF(btrim(regexp_replace(NEW.title_en, ' {2,}', ' ', 'g')), '');
  END IF;
  IF NEW.playwright_fa IS NOT NULL THEN
    NEW.playwright_fa := COALESCE(
      (SELECT array_agg(v) FROM (
        SELECT public.normalize_farsi_text(x) AS v FROM unnest(NEW.playwright_fa) AS x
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
        SELECT public.normalize_farsi_text(x) AS v FROM unnest(NEW.playwright_aliases) AS x
      ) s WHERE v IS NOT NULL AND v <> ''),
      '{}'::text[]
    );
  END IF;
  IF NEW.alternative_titles IS NOT NULL THEN
    NEW.alternative_titles := COALESCE(
      (SELECT array_agg(v) FROM (
        SELECT public.normalize_farsi_text(x) AS v FROM unnest(NEW.alternative_titles) AS x
      ) s WHERE v IS NOT NULL AND v <> ''),
      '{}'::text[]
    );
  END IF;

  -- Auto-link missing playwright_latin from person_profiles / existing works
  v_pw_len := COALESCE(array_length(NEW.playwright_fa, 1), 0);
  v_lat_len := COALESCE(array_length(NEW.playwright_latin, 1), 0);
  IF v_pw_len > 0 AND v_lat_len < v_pw_len THEN
    FOR i IN 1..v_pw_len LOOP
      v_lat_item := CASE
        WHEN i <= v_lat_len AND NULLIF(btrim(COALESCE(NEW.playwright_latin[i], '')), '') IS NOT NULL
          THEN NEW.playwright_latin[i]
        ELSE public.lookup_person_latin_name(NEW.playwright_fa[i], 'playwright')
      END;
      IF v_lat_item IS NOT NULL AND btrim(v_lat_item) <> '' THEN
        v_resolved := array_append(v_resolved, v_lat_item);
        v_has_any := true;
      END IF;
    END LOOP;
    IF v_has_any THEN
      NEW.playwright_latin := v_resolved;
    END IF;
  END IF;

  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.trg_auto_fill_translator_latin() RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'public'
AS $function$
DECLARE
  v_tr_len   integer;
  v_lat_len  integer;
  v_resolved text[] := '{}'::text[];
  v_lat_item text;
  v_has_any  boolean := false;
  i          integer;
BEGIN
  IF NEW.translator_latin IS NOT NULL THEN
    NEW.translator_latin := COALESCE(
      (SELECT array_agg(v) FROM (
        SELECT NULLIF(btrim(regexp_replace(x, ' {2,}', ' ', 'g')), '') AS v
        FROM unnest(NEW.translator_latin) AS x
      ) s WHERE v IS NOT NULL),
      '{}'::text[]
    );
  ELSE
    NEW.translator_latin := '{}'::text[];
  END IF;

  v_tr_len := COALESCE(array_length(NEW.translator_fa, 1), 0);
  IF v_tr_len = 0 THEN
    NEW.translator_latin := '{}'::text[];
    RETURN NEW;
  END IF;

  -- If translator_fa changed and translator_latin was not explicitly changed, re-resolve
  IF TG_OP = 'UPDATE'
     AND NEW.translator_fa IS DISTINCT FROM OLD.translator_fa
     AND NEW.translator_latin IS NOT DISTINCT FROM OLD.translator_latin
  THEN
    NEW.translator_latin := '{}'::text[];
  END IF;

  v_lat_len := COALESCE(array_length(NEW.translator_latin, 1), 0);
  IF v_lat_len < v_tr_len THEN
    FOR i IN 1..v_tr_len LOOP
      v_lat_item := CASE
        WHEN i <= v_lat_len AND NULLIF(btrim(COALESCE(NEW.translator_latin[i], '')), '') IS NOT NULL
          THEN NEW.translator_latin[i]
        ELSE public.lookup_person_latin_name(NEW.translator_fa[i], 'translator')
      END;
      IF v_lat_item IS NOT NULL AND btrim(v_lat_item) <> '' THEN
        v_resolved := array_append(v_resolved, v_lat_item);
        v_has_any := true;
      END IF;
    END LOOP;
    IF v_has_any THEN
      NEW.translator_latin := v_resolved;
    END IF;
  END IF;

  RETURN NEW;
END;
$function$;

DROP TRIGGER IF EXISTS trg_z_auto_fill_translator_latin ON public.farsi_editions;
CREATE TRIGGER trg_z_auto_fill_translator_latin
  BEFORE INSERT OR UPDATE OF translator_fa, translator_latin ON public.farsi_editions
  FOR EACH ROW
  EXECUTE FUNCTION public.trg_auto_fill_translator_latin();

-- Propagate curated latin_name changes from person_profiles to existing rows missing Latin names
CREATE OR REPLACE FUNCTION public.trg_sync_person_profile_latin_name() RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_latin text;
  v_key   text;
BEGIN
  v_latin := NULLIF(btrim(regexp_replace(COALESCE(NEW.latin_name, ''), ' {2,}', ' ', 'g')), '');
  IF v_latin IS NULL THEN
    RETURN NEW;
  END IF;

  v_key := NULLIF(COALESCE(public.normalize_farsi_search_key(NEW.person_name), ''), '');

  -- Backfill single-author or incomplete works for matching playwright
  UPDATE public.works w
  SET playwright_latin = w.playwright_latin
  WHERE COALESCE(array_length(w.playwright_latin, 1), 0) < COALESCE(array_length(w.playwright_fa, 1), 0)
    AND EXISTS (
      SELECT 1
      FROM unnest(COALESCE(w.playwright_fa, '{}'::text[])) AS pw
      WHERE public.normalize_farsi_text(pw) = NEW.person_name_norm
         OR (v_key IS NOT NULL AND public.normalize_farsi_search_key(pw) = v_key)
    );

  -- Backfill editions for matching translator
  UPDATE public.farsi_editions fe
  SET translator_latin = fe.translator_latin
  WHERE COALESCE(array_length(fe.translator_latin, 1), 0) < COALESCE(array_length(fe.translator_fa, 1), 0)
    AND EXISTS (
      SELECT 1
      FROM unnest(COALESCE(fe.translator_fa, '{}'::text[])) AS tr
      WHERE public.normalize_farsi_text(tr) = NEW.person_name_norm
         OR (v_key IS NOT NULL AND public.normalize_farsi_search_key(tr) = v_key)
    );

  RETURN NEW;
END;
$function$;

DROP TRIGGER IF EXISTS trg_sync_person_profile_latin_name ON public.person_profiles;
CREATE TRIGGER trg_sync_person_profile_latin_name
  AFTER INSERT OR UPDATE OF latin_name ON public.person_profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.trg_sync_person_profile_latin_name();

-- ────────────────────────────────────────────────────────────────────────────
-- 4. One-Time Idempotent Backfill for Existing Works & Editions
-- ────────────────────────────────────────────────────────────────────────────

UPDATE public.works w
SET playwright_latin = resolved.arr
FROM (
  SELECT
    w2.id,
    ARRAY(
      SELECT lat
      FROM (
        SELECT
          ord,
          COALESCE(
            NULLIF(btrim(COALESCE(w2.playwright_latin[ord], '')), ''),
            public.lookup_person_latin_name(pw, 'playwright')
          ) AS lat
        FROM unnest(w2.playwright_fa) WITH ORDINALITY AS t(pw, ord)
      ) s
      WHERE s.lat IS NOT NULL AND btrim(s.lat) <> ''
      ORDER BY s.ord
    ) AS arr
  FROM public.works w2
  WHERE COALESCE(array_length(w2.playwright_fa, 1), 0) > 0
    AND COALESCE(array_length(w2.playwright_latin, 1), 0) < COALESCE(array_length(w2.playwright_fa, 1), 0)
) resolved
WHERE w.id = resolved.id
  AND COALESCE(array_length(resolved.arr, 1), 0) > COALESCE(array_length(w.playwright_latin, 1), 0);

UPDATE public.farsi_editions fe
SET translator_latin = resolved.arr
FROM (
  SELECT
    fe2.id,
    ARRAY(
      SELECT lat
      FROM (
        SELECT
          ord,
          COALESCE(
            NULLIF(btrim(COALESCE(fe2.translator_latin[ord], '')), ''),
            public.lookup_person_latin_name(tr, 'translator')
          ) AS lat
        FROM unnest(fe2.translator_fa) WITH ORDINALITY AS t(tr, ord)
      ) s
      WHERE s.lat IS NOT NULL AND btrim(s.lat) <> ''
      ORDER BY s.ord
    ) AS arr
  FROM public.farsi_editions fe2
  WHERE COALESCE(array_length(fe2.translator_fa, 1), 0) > 0
    AND COALESCE(array_length(fe2.translator_latin, 1), 0) < COALESCE(array_length(fe2.translator_fa, 1), 0)
) resolved
WHERE fe.id = resolved.id
  AND COALESCE(array_length(resolved.arr, 1), 0) > COALESCE(array_length(fe.translator_latin, 1), 0);

-- ────────────────────────────────────────────────────────────────────────────
-- 5. Update search_productions to return translator_latin & search Latin names
-- ────────────────────────────────────────────────────────────────────────────

DROP FUNCTION IF EXISTS public.search_productions(
  text, text, text, text, text[], text, integer, integer,
  integer, integer, boolean, integer, integer, text[], boolean, integer, integer, text
);

CREATE FUNCTION public.search_productions (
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
  sort_by text DEFAULT 'newest'::text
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
  v_is_mod        boolean;
  v_term          text;
  v_key           text;
  v_city          text;
  v_city_key      text;
  v_director      text;
  v_director_key  text;
  v_festival      text;
  v_festival_key  text;
  v_source_type   text;
  v_page          integer;
  v_size          integer;
  offset_val      integer;
  search_pattern  text;
  key_pattern     text;
  city_pattern    text;
  dir_pattern     text;
  fest_pattern    text;
  v_playwrights   text[];
BEGIN
  v_is_mod := public.get_user_role() IN ('moderator'::public.user_role_enum, 'admin'::public.user_role_enum);
  v_term := COALESCE(public.normalize_farsi_text(search_term), '');
  v_key := COALESCE(public.normalize_farsi_search_key(search_term), '');
  v_city := COALESCE(public.normalize_farsi_text(city_filter), '');
  v_city_key := COALESCE(public.normalize_farsi_search_key(city_filter), '');
  v_director := COALESCE(public.normalize_farsi_text(director_filter), '');
  v_director_key := COALESCE(public.normalize_farsi_search_key(director_filter), '');
  v_festival := COALESCE(public.normalize_farsi_text(festival_filter), '');
  v_festival_key := COALESCE(public.normalize_farsi_search_key(festival_filter), '');
  v_source_type := COALESCE(NULLIF(btrim(source_type), ''), 'all');
  v_page := GREATEST(1, LEAST(COALESCE(page_number, 1), 10000));
  v_size := GREATEST(1, LEAST(COALESCE(page_size, 20), 100));
  offset_val := (v_page - 1) * v_size;

  search_pattern := '%' || public.escape_like_pattern(v_term) || '%';
  key_pattern := '%' || public.escape_like_pattern(v_key) || '%';
  city_pattern := '%' || public.escape_like_pattern(v_city_key) || '%';
  dir_pattern := '%' || public.escape_like_pattern(v_director_key) || '%';
  fest_pattern := '%' || public.escape_like_pattern(v_festival_key) || '%';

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
        v_city = '' OR EXISTS (
          SELECT 1 FROM public.productions pr
          WHERE pr.farsi_edition_id = e.id
            AND (v_is_mod OR COALESCE(pr.is_auto_hidden, false) = false)
            AND COALESCE(public.normalize_farsi_search_key(pr.city), '') ILIKE city_pattern ESCAPE '\'
        )
      )
      AND (
        v_director = '' OR EXISTS (
          SELECT 1 FROM public.productions pr, LATERAL unnest(pr.director_fa) AS d
          WHERE pr.farsi_edition_id = e.id
            AND (v_is_mod OR COALESCE(pr.is_auto_hidden, false) = false)
            AND COALESCE(public.normalize_farsi_search_key(d), '') ILIKE dir_pattern ESCAPE '\'
        )
      )
      AND (
        v_festival = '' OR EXISTS (
          SELECT 1 FROM public.productions pr
          WHERE pr.farsi_edition_id = e.id
            AND (v_is_mod OR COALESCE(pr.is_auto_hidden, false) = false)
            AND COALESCE(public.normalize_farsi_search_key(pr.festival), '') ILIKE fest_pattern ESCAPE '\'
        )
      )
      AND (
        v_term = '' OR
        e.title_fa ILIKE search_pattern ESCAPE '\' OR
        COALESCE(public.normalize_farsi_search_key(e.title_fa), '') ILIKE key_pattern ESCAPE '\' OR
        w.original_title ILIKE search_pattern ESCAPE '\' OR
        w.title_en ILIKE search_pattern ESCAPE '\' OR
        EXISTS (
          SELECT 1 FROM unnest(w.playwright_fa) AS pw
          WHERE pw ILIKE search_pattern ESCAPE '\'
             OR COALESCE(public.normalize_farsi_search_key(pw), '') ILIKE key_pattern ESCAPE '\'
        ) OR
        EXISTS (
          SELECT 1 FROM unnest(COALESCE(w.playwright_latin, '{}'::text[])) AS pl
          WHERE pl ILIKE search_pattern ESCAPE '\'
        ) OR
        EXISTS (
          SELECT 1 FROM unnest(COALESCE(e.translator_fa, '{}'::text[])) AS tr
          WHERE tr ILIKE search_pattern ESCAPE '\'
             OR COALESCE(public.normalize_farsi_search_key(tr), '') ILIKE key_pattern ESCAPE '\'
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
              COALESCE(public.normalize_farsi_search_key(pr.city), '') ILIKE key_pattern ESCAPE '\' OR
              COALESCE(public.normalize_farsi_search_key(pr.festival), '') ILIKE key_pattern ESCAPE '\' OR
              COALESCE(public.normalize_farsi_search_key(pr.theater_group), '') ILIKE key_pattern ESCAPE '\' OR
              EXISTS (
                SELECT 1 FROM unnest(pr.director_fa) AS d
                WHERE d ILIKE search_pattern ESCAPE '\'
                   OR COALESCE(public.normalize_farsi_search_key(d), '') ILIKE key_pattern ESCAPE '\'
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
  integer, integer, boolean, integer, integer, text[], boolean, integer, integer, text
) TO anon, authenticated, service_role;

-- ────────────────────────────────────────────────────────────────────────────
-- 6. Update search_editions to return & search translator_latin
-- ────────────────────────────────────────────────────────────────────────────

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
  translator_latin text[],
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
  v_is_mod boolean;
  v_term TEXT;
  v_key TEXT;
  v_pub_key TEXT;
  v_scope TEXT;
  v_status TEXT;
  v_source_type TEXT;
  v_page INTEGER;
  v_size INTEGER;
  offset_val INTEGER;
  search_pattern TEXT;
  key_pattern TEXT;
  pub_key_pattern TEXT;
  v_playwrights TEXT[];
  v_translators TEXT[];
BEGIN
  v_is_mod := public.get_user_role() IN ('moderator'::public.user_role_enum, 'admin'::public.user_role_enum);

  v_term := COALESCE(public.normalize_farsi_text(search_term), '');
  v_key := COALESCE(public.normalize_farsi_search_key(search_term), '');
  v_pub_key := COALESCE(public.normalize_publisher_key(search_term), '');
  v_scope := COALESCE(NULLIF(btrim(search_scope), ''), 'all');
  v_status := COALESCE(NULLIF(btrim(status), ''), 'all');
  v_source_type := COALESCE(NULLIF(btrim(source_type), ''), 'all');
  v_page := GREATEST(1, LEAST(COALESCE(page_number, 1), 10000));
  v_size := GREATEST(1, LEAST(COALESCE(page_size, 20), 100));
  offset_val := (v_page - 1) * v_size;
  search_pattern := '%' || public.escape_like_pattern(v_term) || '%';
  key_pattern := '%' || public.escape_like_pattern(v_key) || '%';
  pub_key_pattern := '%' || public.escape_like_pattern(v_pub_key) || '%';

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

    AND (
      v_term = '' OR
      (v_scope = 'title' AND (
        e.title_fa ILIKE search_pattern ESCAPE '\' OR
        COALESCE(public.normalize_farsi_search_key(e.title_fa), '') ILIKE key_pattern ESCAPE '\' OR
        w.original_title ILIKE search_pattern ESCAPE '\' OR
        COALESCE(public.normalize_farsi_search_key(w.original_title), '') ILIKE key_pattern ESCAPE '\' OR
        w.title_en ILIKE search_pattern ESCAPE '\' OR
        b.title_fa ILIKE search_pattern ESCAPE '\' OR
        COALESCE(public.normalize_farsi_search_key(b.title_fa), '') ILIKE key_pattern ESCAPE '\' OR
        EXISTS (
          SELECT 1 FROM unnest(w.alternative_titles) AS alt
          WHERE alt ILIKE search_pattern ESCAPE '\'
             OR COALESCE(public.normalize_farsi_search_key(alt), '') ILIKE key_pattern ESCAPE '\'
        )
      )) OR
      (v_scope = 'publisher' AND (
        e.publisher ILIKE search_pattern ESCAPE '\' OR
        b.publisher ILIKE search_pattern ESCAPE '\' OR
        COALESCE(public.normalize_farsi_search_key(e.publisher), '') ILIKE key_pattern ESCAPE '\' OR
        (v_pub_key <> '' AND (
          COALESCE(public.normalize_publisher_key(e.publisher), '') ILIKE pub_key_pattern ESCAPE '\' OR
          COALESCE(public.normalize_publisher_key(b.publisher), '') ILIKE pub_key_pattern ESCAPE '\'
        ))
      )) OR
      (v_scope = 'synopsis' AND (
        COALESCE(public.normalize_farsi_text(e.synopsis), '') ILIKE search_pattern ESCAPE '\' OR
        COALESCE(public.normalize_farsi_search_key(e.synopsis), '') ILIKE key_pattern ESCAPE '\'
      )) OR
      (v_scope = 'author' AND (
        EXISTS (
          SELECT 1 FROM unnest(w.playwright_fa) AS pw
          WHERE pw ILIKE search_pattern ESCAPE '\'
             OR COALESCE(public.normalize_farsi_search_key(pw), '') ILIKE key_pattern ESCAPE '\'
        ) OR
        EXISTS (SELECT 1 FROM unnest(COALESCE(w.playwright_latin, '{}'::text[])) AS pl WHERE pl ILIKE search_pattern ESCAPE '\') OR
        EXISTS (
          SELECT 1 FROM unnest(COALESCE(w.playwright_aliases, '{}'::text[])) AS pa
          WHERE pa ILIKE search_pattern ESCAPE '\'
             OR COALESCE(public.normalize_farsi_search_key(pa), '') ILIKE key_pattern ESCAPE '\'
        )
      )) OR
      (v_scope = 'translator' AND (
        EXISTS (
          SELECT 1 FROM unnest(e.translator_fa) AS tr
          WHERE tr ILIKE search_pattern ESCAPE '\'
             OR COALESCE(public.normalize_farsi_search_key(tr), '') ILIKE key_pattern ESCAPE '\'
        ) OR
        EXISTS (
          SELECT 1 FROM unnest(COALESCE(e.translator_latin, '{}'::text[])) AS tl
          WHERE tl ILIKE search_pattern ESCAPE '\'
        )
      )) OR
      (v_scope = 'all' AND (
        e.title_fa ILIKE search_pattern ESCAPE '\' OR
        COALESCE(public.normalize_farsi_search_key(e.title_fa), '') ILIKE key_pattern ESCAPE '\' OR
        w.original_title ILIKE search_pattern ESCAPE '\' OR
        COALESCE(public.normalize_farsi_search_key(w.original_title), '') ILIKE key_pattern ESCAPE '\' OR
        w.title_en ILIKE search_pattern ESCAPE '\' OR
        b.title_fa ILIKE search_pattern ESCAPE '\' OR
        COALESCE(public.normalize_farsi_search_key(b.title_fa), '') ILIKE key_pattern ESCAPE '\' OR
        EXISTS (
          SELECT 1 FROM unnest(w.alternative_titles) AS alt
          WHERE alt ILIKE search_pattern ESCAPE '\'
             OR COALESCE(public.normalize_farsi_search_key(alt), '') ILIKE key_pattern ESCAPE '\'
        ) OR
        e.publisher ILIKE search_pattern ESCAPE '\' OR
        COALESCE(public.normalize_farsi_search_key(e.publisher), '') ILIKE key_pattern ESCAPE '\' OR
        (v_pub_key <> '' AND COALESCE(public.normalize_publisher_key(e.publisher), '') ILIKE pub_key_pattern ESCAPE '\') OR
        COALESCE(public.normalize_farsi_text(e.synopsis), '') ILIKE search_pattern ESCAPE '\' OR
        COALESCE(public.normalize_farsi_search_key(e.synopsis), '') ILIKE key_pattern ESCAPE '\' OR
        e.collection_title ILIKE search_pattern ESCAPE '\' OR
        COALESCE(public.normalize_farsi_search_key(e.collection_title), '') ILIKE key_pattern ESCAPE '\' OR
        EXISTS (
          SELECT 1 FROM unnest(w.playwright_fa) AS pw
          WHERE pw ILIKE search_pattern ESCAPE '\'
             OR COALESCE(public.normalize_farsi_search_key(pw), '') ILIKE key_pattern ESCAPE '\'
        ) OR
        EXISTS (SELECT 1 FROM unnest(COALESCE(w.playwright_latin, '{}'::text[])) AS pl WHERE pl ILIKE search_pattern ESCAPE '\') OR
        EXISTS (
          SELECT 1 FROM unnest(COALESCE(w.playwright_aliases, '{}'::text[])) AS pa
          WHERE pa ILIKE search_pattern ESCAPE '\'
             OR COALESCE(public.normalize_farsi_search_key(pa), '') ILIKE key_pattern ESCAPE '\'
        ) OR
        EXISTS (
          SELECT 1 FROM unnest(e.translator_fa) AS tr
          WHERE tr ILIKE search_pattern ESCAPE '\'
             OR COALESCE(public.normalize_farsi_search_key(tr), '') ILIKE key_pattern ESCAPE '\'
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
              COALESCE(public.normalize_farsi_search_key(pr_s.city), '') ILIKE key_pattern ESCAPE '\' OR
              COALESCE(public.normalize_farsi_search_key(pr_s.festival), '') ILIKE key_pattern ESCAPE '\' OR
              EXISTS (
                SELECT 1 FROM unnest(pr_s.director_fa) AS d
                WHERE d ILIKE search_pattern ESCAPE '\'
                   OR COALESCE(public.normalize_farsi_search_key(d), '') ILIKE key_pattern ESCAPE '\'
              )
            )
        )
      ))
    )

    AND (array_length(v_playwrights, 1) IS NULL OR w.playwright_fa && v_playwrights OR COALESCE(w.playwright_latin, '{}'::text[]) && v_playwrights OR COALESCE(w.playwright_aliases, '{}'::text[]) && v_playwrights)
    AND (array_length(v_translators, 1) IS NULL OR e.translator_fa && v_translators OR COALESCE(e.translator_latin, '{}'::text[]) && v_translators)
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
    INNER JOIN public.works w ON w.id = fe.work_id
    LEFT JOIN public.books b ON b.id = fe.book_id
    ORDER BY
      CASE WHEN sort_by = 'newest' THEN COALESCE(fe.publication_year_solar, fe.premiere_year_solar) END DESC NULLS LAST,
      CASE WHEN sort_by = 'oldest' THEN COALESCE(fe.publication_year_solar, fe.premiere_year_solar) END ASC NULLS LAST,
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
  integer, integer, integer, integer, integer, integer, boolean, integer, integer, text[], text
) TO anon, authenticated, service_role;

-- ────────────────────────────────────────────────────────────────────────────
-- 7. Update get_edition_full to return translator_latin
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
  edition_tags json,
  external_references json,
  productions json
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_is_mod boolean;
BEGIN
  v_is_mod := public.get_user_role() IN ('moderator'::public.user_role_enum, 'admin'::public.user_role_enum);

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
    e.is_verified,
    COALESCE(e.is_auto_hidden, false) AS is_auto_hidden,
    e.flag_count,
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
-- 8. Update list_people_directory: include translator Latin names, person_profiles
--    latin_name, and publicly visible Phase 2 staged plays
-- ────────────────────────────────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION public.list_people_directory (
  p_role text DEFAULT 'playwright'::text,
  p_search text DEFAULT ''::text,
  p_limit integer DEFAULT 200
)
RETURNS TABLE (
  person_name text,
  latin_names text[],
  work_count bigint,
  edition_count bigint
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_is_mod boolean;
  v_term text;
  v_key text;
  v_pattern text;
  v_key_pattern text;
BEGIN
  v_is_mod := public.get_user_role() IN ('moderator'::public.user_role_enum, 'admin'::public.user_role_enum);
  v_term := COALESCE(public.normalize_farsi_text(p_search), '');
  v_key := COALESCE(public.normalize_farsi_search_key(p_search), '');
  v_pattern := '%' || public.escape_like_pattern(v_term) || '%';
  v_key_pattern := '%' || public.escape_like_pattern(v_key) || '%';

  IF p_role = 'translator' THEN
    RETURN QUERY
    SELECT
      btrim(tr.name) AS person_name,
      COALESCE(
        array_agg(DISTINCT lat_val) FILTER (WHERE NULLIF(btrim(COALESCE(lat_val, '')), '') IS NOT NULL),
        '{}'::text[]
      ) AS latin_names,
      COUNT(DISTINCT e.work_id) AS work_count,
      COUNT(DISTINCT e.id) AS edition_count
    FROM public.farsi_editions e
    CROSS JOIN LATERAL unnest(COALESCE(e.translator_fa, '{}'::text[])) WITH ORDINALITY AS tr(name, ord)
    LEFT JOIN LATERAL unnest(COALESCE(e.translator_latin, '{}'::text[])) WITH ORDINALITY AS tl(name, ord)
      ON tl.ord = tr.ord OR array_length(e.translator_fa, 1) = 1
    LEFT JOIN public.person_profiles pp
      ON pp.person_name_norm = public.normalize_farsi_text(tr.name)
      AND pp.role = 'translator'
    CROSS JOIN LATERAL (SELECT COALESCE(NULLIF(btrim(tl.name), ''), NULLIF(btrim(pp.latin_name), '')) AS lat_val) l
    WHERE btrim(tr.name) <> ''
      AND (
        v_is_mod
        OR e.is_verified = true
        OR (
          e.publication_status = 'staged_unpublished'
          AND e.submitted_by IS NOT NULL
          AND COALESCE(e.is_auto_hidden, false) = false
        )
      )
      AND (
        v_term = ''
        OR btrim(tr.name) ILIKE v_pattern ESCAPE '\'
        OR COALESCE(public.normalize_farsi_search_key(tr.name), '') ILIKE v_key_pattern ESCAPE '\'
        OR COALESCE(l.lat_val, '') ILIKE v_pattern ESCAPE '\'
      )
    GROUP BY btrim(tr.name)
    ORDER BY edition_count DESC, person_name ASC
    LIMIT GREATEST(1, LEAST(COALESCE(p_limit, 200), 500));
  ELSE
    RETURN QUERY
    SELECT
      btrim(pw.name) AS person_name,
      COALESCE(
        array_agg(DISTINCT lat_val) FILTER (WHERE NULLIF(btrim(COALESCE(lat_val, '')), '') IS NOT NULL),
        '{}'::text[]
      ) AS latin_names,
      COUNT(DISTINCT w.id) AS work_count,
      COUNT(DISTINCT e.id) AS edition_count
    FROM public.works w
    INNER JOIN public.farsi_editions e ON e.work_id = w.id
    CROSS JOIN LATERAL unnest(COALESCE(w.playwright_fa, '{}'::text[])) WITH ORDINALITY AS pw(name, ord)
    LEFT JOIN LATERAL unnest(COALESCE(w.playwright_latin, '{}'::text[])) WITH ORDINALITY AS pl(name, ord)
      ON pl.ord = pw.ord OR array_length(w.playwright_fa, 1) = 1
    LEFT JOIN public.person_profiles pp
      ON pp.person_name_norm = public.normalize_farsi_text(pw.name)
      AND pp.role = 'playwright'
    CROSS JOIN LATERAL (SELECT COALESCE(NULLIF(btrim(pl.name), ''), NULLIF(btrim(pp.latin_name), '')) AS lat_val) l
    WHERE btrim(pw.name) <> ''
      AND (
        v_is_mod
        OR e.is_verified = true
        OR (
          e.publication_status = 'staged_unpublished'
          AND e.submitted_by IS NOT NULL
          AND COALESCE(e.is_auto_hidden, false) = false
        )
      )
      AND (
        v_term = ''
        OR btrim(pw.name) ILIKE v_pattern ESCAPE '\'
        OR COALESCE(public.normalize_farsi_search_key(pw.name), '') ILIKE v_key_pattern ESCAPE '\'
        OR COALESCE(l.lat_val, '') ILIKE v_pattern ESCAPE '\'
        OR EXISTS (
          SELECT 1
          FROM unnest(COALESCE(w.playwright_latin, '{}'::text[])) AS pl_s
          WHERE btrim(pl_s) ILIKE v_pattern ESCAPE '\'
        )
        OR EXISTS (
          SELECT 1
          FROM unnest(COALESCE(w.playwright_aliases, '{}'::text[])) AS pa_s
          WHERE btrim(pa_s) ILIKE v_pattern ESCAPE '\'
             OR COALESCE(public.normalize_farsi_search_key(pa_s), '') ILIKE v_key_pattern ESCAPE '\'
        )
      )
    GROUP BY btrim(pw.name)
    ORDER BY edition_count DESC, person_name ASC
    LIMIT GREATEST(1, LEAST(COALESCE(p_limit, 200), 500));
  END IF;
END;
$function$;

GRANT EXECUTE ON FUNCTION public.list_people_directory(text, text, integer) TO anon, authenticated, service_role;
