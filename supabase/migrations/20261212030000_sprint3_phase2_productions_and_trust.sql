-- ════════════════════════════════════════════════════════════════════════════
-- Sprint 3 Migration: Phase 2 — Staged Unpublished Plays & Community Trust Model
--
-- Features:
--   1. `public.productions` table linked to `works` and `farsi_editions`
--   2. `farsi_editions` attribution & auto-hide columns (`submitted_by`,
--      `is_auto_hidden`, `auto_hidden_at`)
--   3. Open email-verified contributor signup via `handle_new_user()`
--   4. Public visibility of unverified Phase 2 staged plays (`is_auto_hidden = false`)
--      while preserving strict hiding of Phase 1 unverified plays
--   5. 3-distinct-verified-user auto-hide flagging (`report_edition_flag`),
--      moderation queue (`get_flagged_editions`, `moderate_flagged_edition`)
--   6. Dedicated `search_productions`, updated `search_editions`,
--      `get_edition_full`, `search_playwrights`, and `approve_pending_submission`
-- ════════════════════════════════════════════════════════════════════════════

-- ────────────────────────────────────────────────────────────────────────────
-- 1. Schema Extensions on farsi_editions & New productions Table
-- ────────────────────────────────────────────────────────────────────────────

ALTER TABLE public.farsi_editions
  ADD COLUMN IF NOT EXISTS submitted_by uuid REFERENCES auth.users(id) ON DELETE SET NULL;

ALTER TABLE public.farsi_editions
  ADD COLUMN IF NOT EXISTS is_auto_hidden boolean NOT NULL DEFAULT false;

ALTER TABLE public.farsi_editions
  ADD COLUMN IF NOT EXISTS auto_hidden_at timestamptz;

CREATE INDEX IF NOT EXISTS idx_farsi_editions_staged_visible
  ON public.farsi_editions (publication_status, is_verified, is_auto_hidden)
  WHERE publication_status = 'staged_unpublished';

CREATE INDEX IF NOT EXISTS idx_farsi_editions_submitted_by_created_at
  ON public.farsi_editions (submitted_by, created_at DESC)
  WHERE submitted_by IS NOT NULL;

CREATE TABLE IF NOT EXISTS public.productions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  work_id uuid NOT NULL REFERENCES public.works(id) ON DELETE CASCADE,
  farsi_edition_id uuid NOT NULL REFERENCES public.farsi_editions(id) ON DELETE CASCADE,
  director_fa text[] NOT NULL DEFAULT '{}'::text[],
  venue text,
  city text,
  year_solar integer CHECK (year_solar IS NULL OR (year_solar >= 1200 AND year_solar <= 1500)),
  year_gregorian integer CHECK (year_gregorian IS NULL OR (year_gregorian >= 1800 AND year_gregorian <= 2150)),
  theater_group text,
  festival text,
  source_url text CHECK (source_url IS NULL OR source_url ~ '^https?://'),
  notes text,
  is_premiere boolean NOT NULL DEFAULT false,
  submitted_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  is_verified boolean NOT NULL DEFAULT false,
  is_auto_hidden boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_productions_work_id
  ON public.productions USING btree (work_id);

CREATE INDEX IF NOT EXISTS idx_productions_edition_id
  ON public.productions USING btree (farsi_edition_id);

CREATE INDEX IF NOT EXISTS idx_productions_year_solar
  ON public.productions USING btree (year_solar DESC NULLS LAST);

CREATE INDEX IF NOT EXISTS idx_productions_submitted_by_created_at
  ON public.productions USING btree (submitted_by, created_at DESC)
  WHERE submitted_by IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_productions_city_search_key_trgm
  ON public.productions
  USING gin (public.normalize_farsi_search_key(city) public.gin_trgm_ops)
  WHERE city IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_productions_venue_search_key_trgm
  ON public.productions
  USING gin (public.normalize_farsi_search_key(venue) public.gin_trgm_ops)
  WHERE venue IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_productions_festival_search_key_trgm
  ON public.productions
  USING gin (public.normalize_farsi_search_key(festival) public.gin_trgm_ops)
  WHERE festival IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_productions_theater_group_search_key_trgm
  ON public.productions
  USING gin (public.normalize_farsi_search_key(theater_group) public.gin_trgm_ops)
  WHERE theater_group IS NOT NULL;

-- Normalize Persian characters & updated_at on productions writes
CREATE OR REPLACE FUNCTION public.normalize_production_fields()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'public'
AS $function$
BEGIN
  IF NEW.director_fa IS NOT NULL THEN
    NEW.director_fa := COALESCE(
      ARRAY(
        SELECT DISTINCT n
        FROM unnest(NEW.director_fa) AS x,
             LATERAL (SELECT COALESCE(public.normalize_farsi_text(x), '') AS n) s
        WHERE n <> ''
      ),
      '{}'::text[]
    );
  END IF;

  NEW.venue := NULLIF(COALESCE(public.normalize_farsi_text(NEW.venue), ''), '');
  NEW.city := NULLIF(COALESCE(public.normalize_farsi_text(NEW.city), ''), '');
  NEW.theater_group := NULLIF(COALESCE(public.normalize_farsi_text(NEW.theater_group), ''), '');
  NEW.festival := NULLIF(COALESCE(public.normalize_farsi_text(NEW.festival), ''), '');
  NEW.notes := NULLIF(COALESCE(public.normalize_farsi_text(NEW.notes), ''), '');
  NEW.source_url := NULLIF(btrim(COALESCE(NEW.source_url, '')), '');
  NEW.updated_at := NOW();

  RETURN NEW;
END;
$function$;

DROP TRIGGER IF EXISTS trg_normalize_production_fields ON public.productions;
CREATE TRIGGER trg_normalize_production_fields
  BEFORE INSERT OR UPDATE ON public.productions
  FOR EACH ROW
  EXECUTE FUNCTION public.normalize_production_fields();

-- ────────────────────────────────────────────────────────────────────────────
-- 2. RLS Policies for farsi_editions & productions
-- ────────────────────────────────────────────────────────────────────────────

DROP POLICY IF EXISTS "Public read editions" ON public.farsi_editions;
CREATE POLICY "Public read editions" ON public.farsi_editions
  FOR SELECT
  USING (
    is_verified = true
    OR (
      publication_status = 'staged_unpublished'
      AND submitted_by IS NOT NULL
      AND COALESCE(is_auto_hidden, false) = false
    )
    OR public.get_user_role() IN ('moderator'::public.user_role_enum, 'admin'::public.user_role_enum)
  );

ALTER TABLE public.productions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public read productions" ON public.productions;
CREATE POLICY "Public read productions" ON public.productions
  FOR SELECT
  USING (
    public.get_user_role() IN ('moderator'::public.user_role_enum, 'admin'::public.user_role_enum)
    OR (
      COALESCE(is_auto_hidden, false) = false
      AND EXISTS (
        SELECT 1
        FROM public.farsi_editions fe
        WHERE fe.id = productions.farsi_edition_id
          AND (
            fe.is_verified = true
            OR (
              fe.publication_status = 'staged_unpublished'
              AND fe.submitted_by IS NOT NULL
              AND COALESCE(fe.is_auto_hidden, false) = false
            )
          )
      )
    )
  );

DROP POLICY IF EXISTS "Moderator write productions" ON public.productions;
CREATE POLICY "Moderator write productions" ON public.productions
  FOR ALL
  USING (
    public.get_user_role() IN ('moderator'::public.user_role_enum, 'admin'::public.user_role_enum)
  )
  WITH CHECK (
    public.get_user_role() IN ('moderator'::public.user_role_enum, 'admin'::public.user_role_enum)
  );

-- ────────────────────────────────────────────────────────────────────────────
-- 3. Auth Helper & Open Contributor Signup Trigger
-- ────────────────────────────────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION public.is_email_confirmed()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM auth.users
    WHERE id = auth.uid()
      AND email_confirmed_at IS NOT NULL
  );
$$;

REVOKE ALL ON FUNCTION public.is_email_confirmed() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_email_confirmed() TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
  IF NEW.invited_at IS NOT NULL THEN
    INSERT INTO public.user_roles (user_id, role)
    VALUES (NEW.id, 'moderator'::public.user_role_enum)
    ON CONFLICT (user_id) DO NOTHING;
  ELSE
    INSERT INTO public.user_roles (user_id, role)
    VALUES (NEW.id, 'contributor'::public.user_role_enum)
    ON CONFLICT (user_id) DO NOTHING;
  END IF;
  RETURN NEW;
END;
$function$;

-- ────────────────────────────────────────────────────────────────────────────
-- 4. Phase 2 Contributor Write RPCs
-- ────────────────────────────────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION public.create_staged_play (
  p_play jsonb,
  p_productions jsonb
)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_user_id          uuid;
  v_role             public.user_role_enum;
  v_is_mod           boolean;
  v_recent_count     integer;
  v_title_fa         text;
  v_playwrights      text[];
  v_playwright_latin text[];
  v_alt_titles       text[];
  v_translators      text[];
  v_source_lang      text;
  v_existing_work_id uuid;
  v_work_id          uuid;
  v_edition_id       uuid;
  v_cast_men         integer;
  v_cast_women       integer;
  v_cast_nonsp       integer;
  v_cast_total       integer;
  v_duration         integer;
  v_orig_year        integer;
  v_orig_cal         text;
  v_age_groups       text[];
  v_tag_label        text;
  v_taxonomy_id      uuid;
  v_prod             jsonb;
  v_prod_idx         integer := 0;
  v_prod_id          uuid;
  v_prod_ids         uuid[] := '{}'::uuid[];
  v_directors        text[];
  v_venue            text;
  v_city             text;
  v_year_solar       integer;
  v_year_greg        integer;
  v_theater_group    text;
  v_festival         text;
  v_source_url       text;
  v_notes            text;
  v_is_premiere      boolean;
  v_has_premiere     boolean := false;
BEGIN
  v_user_id := auth.uid();
  IF v_user_id IS NULL THEN
    RETURN json_build_object('success', false, 'error', 'برای ثبت مستقیم نمایشنامه اجراشده، ابتدا وارد حساب کاربری شوید.');
  END IF;

  v_role := public.get_user_role();
  v_is_mod := v_role IN ('moderator'::public.user_role_enum, 'admin'::public.user_role_enum);

  IF NOT v_is_mod AND NOT public.is_email_confirmed() THEN
    RETURN json_build_object('success', false, 'error', 'برای انتشار مستقیم، ابتدا ایمیل حساب کاربری خود را تأیید کنید.');
  END IF;

  IF NOT v_is_mod THEN
    SELECT COUNT(*) INTO v_recent_count
    FROM public.farsi_editions
    WHERE submitted_by = v_user_id
      AND created_at >= NOW() - INTERVAL '10 minutes';

    IF v_recent_count >= 15 THEN
      RETURN json_build_object('success', false, 'error', 'تعداد ثبت‌های شما در چند دقیقه اخیر زیاد است. لطفاً کمی صبر کنید.');
    END IF;
  END IF;

  IF p_play IS NULL OR jsonb_typeof(p_play) <> 'object' THEN
    RETURN json_build_object('success', false, 'error', 'اطلاعات نمایشنامه نامعتبر است.');
  END IF;

  IF p_productions IS NULL OR jsonb_typeof(p_productions) <> 'array' OR jsonb_array_length(p_productions) = 0 THEN
    RETURN json_build_object('success', false, 'error', 'ثبت دست‌کم یک اجرا (نخستین اجرا) الزامی است.');
  END IF;

  IF jsonb_array_length(p_productions) > 25 THEN
    RETURN json_build_object('success', false, 'error', 'حداکثر ۲۵ اجرا در هر درخواست مجاز است.');
  END IF;

  v_title_fa := NULLIF(COALESCE(public.normalize_farsi_text(p_play->>'title_fa'), ''), '');
  IF v_title_fa IS NULL THEN
    RETURN json_build_object('success', false, 'error', 'عنوان نمایشنامه الزامی است.');
  END IF;

  IF p_play ? 'playwright_fa' AND jsonb_typeof(p_play->'playwright_fa') = 'array' THEN
    v_playwrights := COALESCE(
      ARRAY(
        SELECT DISTINCT n
        FROM jsonb_array_elements_text(p_play->'playwright_fa') AS x,
             LATERAL (SELECT COALESCE(public.normalize_farsi_text(x), '') AS n) s
        WHERE n <> ''
      ),
      '{}'::text[]
    );
  ELSE
    v_playwrights := COALESCE(
      ARRAY(
        SELECT DISTINCT n
        FROM unnest(regexp_split_to_array(COALESCE(p_play->>'playwright_fa', ''), '[,،]')) AS x,
             LATERAL (SELECT COALESCE(public.normalize_farsi_text(x), '') AS n) s
        WHERE n <> ''
      ),
      '{}'::text[]
    );
  END IF;

  IF array_length(v_playwrights, 1) IS NULL THEN
    RETURN json_build_object('success', false, 'error', 'نام نمایشنامه‌نویس الزامی است.');
  END IF;

  IF p_play ? 'playwright_latin' AND jsonb_typeof(p_play->'playwright_latin') = 'array' THEN
    v_playwright_latin := COALESCE(
      ARRAY(SELECT btrim(x) FROM jsonb_array_elements_text(p_play->'playwright_latin') AS x WHERE btrim(x) <> ''),
      '{}'::text[]
    );
  ELSE
    v_playwright_latin := NULL;
  END IF;

  IF p_play ? 'alternative_titles' AND jsonb_typeof(p_play->'alternative_titles') = 'array' THEN
    v_alt_titles := COALESCE(
      ARRAY(SELECT btrim(x) FROM jsonb_array_elements_text(p_play->'alternative_titles') AS x WHERE btrim(x) <> ''),
      '{}'::text[]
    );
  ELSE
    v_alt_titles := '{}'::text[];
  END IF;

  IF p_play ? 'translator_fa' AND jsonb_typeof(p_play->'translator_fa') = 'array' THEN
    v_translators := COALESCE(
      ARRAY(
        SELECT DISTINCT n
        FROM jsonb_array_elements_text(p_play->'translator_fa') AS x,
             LATERAL (SELECT COALESCE(public.normalize_farsi_text(x), '') AS n) s
        WHERE n <> ''
      ),
      '{}'::text[]
    );
  ELSE
    v_translators := '{}'::text[];
  END IF;

  v_source_lang := COALESCE(NULLIF(btrim(p_play->>'source_language'), ''), 'fa');
  v_existing_work_id := NULLIF(btrim(COALESCE(p_play->>'existing_work_id', '')), '')::uuid;

  -- Validate every production entry before inserting anything
  FOR v_prod IN SELECT value FROM jsonb_array_elements(p_productions) LOOP
    IF jsonb_typeof(v_prod) <> 'object' THEN
      RETURN json_build_object('success', false, 'error', 'ساختار اطلاعات اجرا نامعتبر است.');
    END IF;

    IF v_prod ? 'director_fa' AND jsonb_typeof(v_prod->'director_fa') = 'array' THEN
      v_directors := COALESCE(
        ARRAY(
          SELECT DISTINCT n
          FROM jsonb_array_elements_text(v_prod->'director_fa') AS x,
               LATERAL (SELECT COALESCE(public.normalize_farsi_text(x), '') AS n) s
          WHERE n <> ''
        ),
        '{}'::text[]
      );
    ELSE
      v_directors := COALESCE(
        ARRAY(
          SELECT DISTINCT n
          FROM unnest(regexp_split_to_array(COALESCE(v_prod->>'director_fa', ''), '[,،]')) AS x,
               LATERAL (SELECT COALESCE(public.normalize_farsi_text(x), '') AS n) s
          WHERE n <> ''
        ),
        '{}'::text[]
      );
    END IF;

    IF array_length(v_directors, 1) IS NULL THEN
      RETURN json_build_object('success', false, 'error', 'نام کارگردان برای هر اجرا الزامی است.');
    END IF;

    v_venue := NULLIF(btrim(COALESCE(v_prod->>'venue', '')), '');
    v_city := NULLIF(btrim(COALESCE(v_prod->>'city', '')), '');
    v_year_solar := NULLIF(btrim(COALESCE(v_prod->>'year_solar', '')), '')::integer;

    IF v_venue IS NULL AND v_city IS NULL AND v_year_solar IS NULL THEN
      RETURN json_build_object('success', false, 'error', 'دست‌کم یکی از فیلدهای سالن، شهر یا سال اجرا باید وارد شود.');
    END IF;

    v_source_url := NULLIF(btrim(COALESCE(v_prod->>'source_url', '')), '');
    IF v_source_url IS NOT NULL AND v_source_url !~ '^https?://' THEN
      RETURN json_build_object('success', false, 'error', 'نشانی منبع اجرا باید با http:// یا https:// شروع شود.');
    END IF;
  END LOOP;

  IF v_existing_work_id IS NOT NULL AND EXISTS (SELECT 1 FROM public.works WHERE id = v_existing_work_id) THEN
    v_work_id := v_existing_work_id;
  ELSE
    INSERT INTO public.works (
      original_title, title_en, source_language, playwright_fa, playwright_latin, alternative_titles
    ) VALUES (
      NULLIF(btrim(COALESCE(p_play->>'original_title', '')), ''),
      NULLIF(btrim(COALESCE(p_play->>'title_en', '')), ''),
      v_source_lang,
      v_playwrights,
      v_playwright_latin,
      v_alt_titles
    )
    RETURNING id INTO v_work_id;
  END IF;

  v_cast_men := NULLIF(btrim(COALESCE(p_play->>'cast_men', '')), '')::integer;
  v_cast_women := NULLIF(btrim(COALESCE(p_play->>'cast_women', '')), '')::integer;
  v_cast_nonsp := NULLIF(btrim(COALESCE(p_play->>'cast_nonspecific', '')), '')::integer;
  v_cast_total := COALESCE(
    NULLIF(btrim(COALESCE(p_play->>'cast_total', '')), '')::integer,
    CASE
      WHEN v_cast_men IS NOT NULL OR v_cast_women IS NOT NULL OR v_cast_nonsp IS NOT NULL
      THEN COALESCE(v_cast_men, 0) + COALESCE(v_cast_women, 0) + COALESCE(v_cast_nonsp, 0)
      ELSE NULL
    END
  );
  v_duration := NULLIF(btrim(COALESCE(p_play->>'duration_minutes', '')), '')::integer;
  v_orig_year := NULLIF(btrim(COALESCE(p_play->>'original_year', '')), '')::integer;
  v_orig_cal := NULLIF(btrim(COALESCE(p_play->>'original_year_calendar', '')), '');
  IF v_orig_cal IS NOT NULL AND v_orig_cal NOT IN ('solar', 'gregorian') THEN
    v_orig_cal := NULL;
  END IF;

  IF p_play ? 'cast_age_groups' AND jsonb_typeof(p_play->'cast_age_groups') = 'array' THEN
    v_age_groups := COALESCE(
      ARRAY(SELECT btrim(x) FROM jsonb_array_elements_text(p_play->'cast_age_groups') AS x WHERE btrim(x) <> ''),
      '{}'::text[]
    );
  ELSE
    v_age_groups := '{}'::text[];
  END IF;

  INSERT INTO public.farsi_editions (
    work_id, title_fa, translator_fa, publication_status,
    original_year, original_year_calendar,
    cast_men, cast_women, cast_nonspecific, cast_total,
    duration_minutes, cast_age_groups, synopsis,
    submitter_name, submitted_by, is_verified, is_auto_hidden
  ) VALUES (
    v_work_id,
    v_title_fa,
    v_translators,
    'staged_unpublished',
    v_orig_year,
    v_orig_cal,
    v_cast_men,
    v_cast_women,
    v_cast_nonsp,
    v_cast_total,
    v_duration,
    v_age_groups,
    NULLIF(btrim(COALESCE(p_play->>'synopsis', '')), ''),
    NULLIF(btrim(COALESCE(p_play->>'submitter_name', '')), ''),
    v_user_id,
    v_is_mod,
    false
  )
  RETURNING id INTO v_edition_id;

  -- Attach tags
  IF p_play ? 'tags' AND jsonb_typeof(p_play->'tags') = 'array' THEN
    FOR v_tag_label IN SELECT jsonb_array_elements_text(p_play->'tags') LOOP
      IF v_tag_label IS NOT NULL AND btrim(v_tag_label) <> '' THEN
        SELECT id INTO v_taxonomy_id
        FROM public.taxonomy
        WHERE label_fa = btrim(v_tag_label)
        LIMIT 1;

        IF v_taxonomy_id IS NULL THEN
          INSERT INTO public.taxonomy (label_fa, category, is_approved)
          VALUES (btrim(v_tag_label), 'user_tag', v_is_mod)
          RETURNING id INTO v_taxonomy_id;
        ELSIF v_is_mod THEN
          UPDATE public.taxonomy SET is_approved = true WHERE id = v_taxonomy_id AND is_approved = false;
        END IF;

        INSERT INTO public.edition_tags (farsi_edition_id, taxonomy_id)
        VALUES (v_edition_id, v_taxonomy_id)
        ON CONFLICT DO NOTHING;
      END IF;
    END LOOP;
  END IF;

  -- Insert productions
  FOR v_prod IN SELECT value FROM jsonb_array_elements(p_productions) LOOP
    v_prod_idx := v_prod_idx + 1;

    IF v_prod ? 'director_fa' AND jsonb_typeof(v_prod->'director_fa') = 'array' THEN
      v_directors := COALESCE(
        ARRAY(
          SELECT DISTINCT n
          FROM jsonb_array_elements_text(v_prod->'director_fa') AS x,
               LATERAL (SELECT COALESCE(public.normalize_farsi_text(x), '') AS n) s
          WHERE n <> ''
        ),
        '{}'::text[]
      );
    ELSE
      v_directors := COALESCE(
        ARRAY(
          SELECT DISTINCT n
          FROM unnest(regexp_split_to_array(COALESCE(v_prod->>'director_fa', ''), '[,،]')) AS x,
               LATERAL (SELECT COALESCE(public.normalize_farsi_text(x), '') AS n) s
          WHERE n <> ''
        ),
        '{}'::text[]
      );
    END IF;

    v_venue := NULLIF(btrim(COALESCE(v_prod->>'venue', '')), '');
    v_city := NULLIF(btrim(COALESCE(v_prod->>'city', '')), '');
    v_year_solar := NULLIF(btrim(COALESCE(v_prod->>'year_solar', '')), '')::integer;
    v_year_greg := NULLIF(btrim(COALESCE(v_prod->>'year_gregorian', '')), '')::integer;
    v_theater_group := NULLIF(btrim(COALESCE(v_prod->>'theater_group', '')), '');
    v_festival := NULLIF(btrim(COALESCE(v_prod->>'festival', '')), '');
    v_source_url := NULLIF(btrim(COALESCE(v_prod->>'source_url', '')), '');
    v_notes := NULLIF(btrim(COALESCE(v_prod->>'notes', '')), '');
    v_is_premiere := CASE
      WHEN v_prod ? 'is_premiere' THEN COALESCE((v_prod->>'is_premiere')::boolean, false)
      ELSE (v_prod_idx = 1)
    END;

    IF v_is_premiere THEN
      v_has_premiere := true;
    END IF;

    INSERT INTO public.productions (
      work_id, farsi_edition_id, director_fa, venue, city,
      year_solar, year_gregorian, theater_group, festival,
      source_url, notes, is_premiere, submitted_by, is_verified, is_auto_hidden
    ) VALUES (
      v_work_id, v_edition_id, v_directors, v_venue, v_city,
      v_year_solar, v_year_greg, v_theater_group, v_festival,
      v_source_url, v_notes, v_is_premiere, v_user_id, v_is_mod, false
    )
    RETURNING id INTO v_prod_id;

    v_prod_ids := array_append(v_prod_ids, v_prod_id);
  END LOOP;

  IF NOT v_has_premiere AND array_length(v_prod_ids, 1) >= 1 THEN
    UPDATE public.productions SET is_premiere = true WHERE id = v_prod_ids[1];
  END IF;

  RETURN json_build_object(
    'success', true,
    'work_id', v_work_id,
    'edition_id', v_edition_id,
    'production_ids', v_prod_ids,
    'is_verified', v_is_mod
  );
EXCEPTION
  WHEN OTHERS THEN
    RETURN json_build_object('success', false, 'error', SQLERRM);
END;
$function$;

REVOKE ALL ON FUNCTION public.create_staged_play(jsonb, jsonb) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.create_staged_play(jsonb, jsonb) FROM anon;
GRANT EXECUTE ON FUNCTION public.create_staged_play(jsonb, jsonb) TO authenticated, service_role;

-- Add a revival production to an existing staged unpublished play
CREATE OR REPLACE FUNCTION public.add_staged_production (
  p_edition_id uuid,
  p_production jsonb
)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_user_id       uuid;
  v_role          public.user_role_enum;
  v_is_mod        boolean;
  v_recent_count  integer;
  v_edition       RECORD;
  v_directors     text[];
  v_venue         text;
  v_city          text;
  v_year_solar    integer;
  v_year_greg     integer;
  v_theater_group text;
  v_festival      text;
  v_source_url    text;
  v_notes         text;
  v_prod_id       uuid;
BEGIN
  v_user_id := auth.uid();
  IF v_user_id IS NULL THEN
    RETURN json_build_object('success', false, 'error', 'برای ثبت اجرای جدید، ابتدا وارد حساب کاربری شوید.');
  END IF;

  v_role := public.get_user_role();
  v_is_mod := v_role IN ('moderator'::public.user_role_enum, 'admin'::public.user_role_enum);

  IF NOT v_is_mod AND NOT public.is_email_confirmed() THEN
    RETURN json_build_object('success', false, 'error', 'برای افزودن اجرا، ابتدا ایمیل حساب کاربری خود را تأیید کنید.');
  END IF;

  IF NOT v_is_mod THEN
    SELECT COUNT(*) INTO v_recent_count
    FROM public.productions
    WHERE submitted_by = v_user_id
      AND created_at >= NOW() - INTERVAL '10 minutes';

    IF v_recent_count >= 30 THEN
      RETURN json_build_object('success', false, 'error', 'تعداد ثبت‌های شما در چند دقیقه اخیر زیاد است. لطفاً کمی صبر کنید.');
    END IF;
  END IF;

  SELECT id, work_id, publication_status, is_auto_hidden
  INTO v_edition
  FROM public.farsi_editions
  WHERE id = p_edition_id;

  IF NOT FOUND THEN
    RETURN json_build_object('success', false, 'error', 'نمایشنامه مورد نظر یافت نشد.');
  END IF;

  IF v_edition.publication_status <> 'staged_unpublished' THEN
    RETURN json_build_object('success', false, 'error', 'در این مرحله، ثبت تاریخچه اجرا فقط برای نمایشنامه‌های اجراشدهٔ چاپ‌نشده فعال است.');
  END IF;

  IF NOT v_is_mod AND COALESCE(v_edition.is_auto_hidden, false) = true THEN
    RETURN json_build_object('success', false, 'error', 'این نمایشنامه در حال بررسی توسط ویراستاران است.');
  END IF;

  IF p_production IS NULL OR jsonb_typeof(p_production) <> 'object' THEN
    RETURN json_build_object('success', false, 'error', 'اطلاعات اجرا نامعتبر است.');
  END IF;

  IF p_production ? 'director_fa' AND jsonb_typeof(p_production->'director_fa') = 'array' THEN
    v_directors := COALESCE(
      ARRAY(
        SELECT DISTINCT n
        FROM jsonb_array_elements_text(p_production->'director_fa') AS x,
             LATERAL (SELECT COALESCE(public.normalize_farsi_text(x), '') AS n) s
        WHERE n <> ''
      ),
      '{}'::text[]
    );
  ELSE
    v_directors := COALESCE(
      ARRAY(
        SELECT DISTINCT n
        FROM unnest(regexp_split_to_array(COALESCE(p_production->>'director_fa', ''), '[,،]')) AS x,
             LATERAL (SELECT COALESCE(public.normalize_farsi_text(x), '') AS n) s
        WHERE n <> ''
      ),
      '{}'::text[]
    );
  END IF;

  IF array_length(v_directors, 1) IS NULL THEN
    RETURN json_build_object('success', false, 'error', 'نام کارگردان الزامی است.');
  END IF;

  v_venue := NULLIF(btrim(COALESCE(p_production->>'venue', '')), '');
  v_city := NULLIF(btrim(COALESCE(p_production->>'city', '')), '');
  v_year_solar := NULLIF(btrim(COALESCE(p_production->>'year_solar', '')), '')::integer;
  v_year_greg := NULLIF(btrim(COALESCE(p_production->>'year_gregorian', '')), '')::integer;
  v_theater_group := NULLIF(btrim(COALESCE(p_production->>'theater_group', '')), '');
  v_festival := NULLIF(btrim(COALESCE(p_production->>'festival', '')), '');
  v_source_url := NULLIF(btrim(COALESCE(p_production->>'source_url', '')), '');
  v_notes := NULLIF(btrim(COALESCE(p_production->>'notes', '')), '');

  IF v_venue IS NULL AND v_city IS NULL AND v_year_solar IS NULL THEN
    RETURN json_build_object('success', false, 'error', 'دست‌کم یکی از فیلدهای سالن، شهر یا سال اجرا باید وارد شود.');
  END IF;

  IF v_source_url IS NOT NULL AND v_source_url !~ '^https?://' THEN
    RETURN json_build_object('success', false, 'error', 'نشانی منبع اجرا باید با http:// یا https:// شروع شود.');
  END IF;

  INSERT INTO public.productions (
    work_id, farsi_edition_id, director_fa, venue, city,
    year_solar, year_gregorian, theater_group, festival,
    source_url, notes, is_premiere, submitted_by, is_verified, is_auto_hidden
  ) VALUES (
    v_edition.work_id, p_edition_id, v_directors, v_venue, v_city,
    v_year_solar, v_year_greg, v_theater_group, v_festival,
    v_source_url, v_notes, false, v_user_id, v_is_mod, false
  )
  RETURNING id INTO v_prod_id;

  RETURN json_build_object(
    'success', true,
    'production_id', v_prod_id,
    'is_verified', v_is_mod
  );
EXCEPTION
  WHEN OTHERS THEN
    RETURN json_build_object('success', false, 'error', SQLERRM);
END;
$function$;

REVOKE ALL ON FUNCTION public.add_staged_production(uuid, jsonb) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.add_staged_production(uuid, jsonb) FROM anon;
GRANT EXECUTE ON FUNCTION public.add_staged_production(uuid, jsonb) TO authenticated, service_role;

-- ────────────────────────────────────────────────────────────────────────────
-- 5. Community Trust: 3-Distinct-User Auto-Hide Flagging & Moderation RPCs
-- ────────────────────────────────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION public.report_edition_flag (
  p_edition_id uuid,
  p_flag_type text DEFAULT 'other'::text,
  p_description text DEFAULT NULL::text
)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_user_id        uuid;
  v_is_mod         boolean;
  v_edition        RECORD;
  v_flag_enum      public.flag_type_enum;
  v_existing_id    uuid;
  v_already        boolean := false;
  v_distinct_cnt   integer := 0;
  v_total_open     integer := 0;
  v_auto_hidden    boolean := false;
BEGIN
  v_user_id := auth.uid();
  IF v_user_id IS NULL THEN
    RETURN json_build_object('success', false, 'error', 'برای ثبت گزارش مستقیم، ابتدا وارد حساب کاربری شوید.');
  END IF;

  v_is_mod := public.get_user_role() IN ('moderator'::public.user_role_enum, 'admin'::public.user_role_enum);
  IF NOT v_is_mod AND NOT public.is_email_confirmed() THEN
    RETURN json_build_object('success', false, 'error', 'برای ثبت گزارش مستقیم، ابتدا ایمیل خود را تأیید کنید.');
  END IF;

  SELECT id, is_verified, publication_status, is_auto_hidden
  INTO v_edition
  FROM public.farsi_editions
  WHERE id = p_edition_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN json_build_object('success', false, 'error', 'نمایشنامه مورد نظر یافت نشد.');
  END IF;

  BEGIN
    v_flag_enum := COALESCE(NULLIF(btrim(p_flag_type), ''), 'other')::public.flag_type_enum;
  EXCEPTION WHEN invalid_text_representation THEN
    v_flag_enum := 'other'::public.flag_type_enum;
  END;

  -- Deduplicate per (edition_id, user_id) while flag is open so one user cannot trigger 3-flag hide
  SELECT id INTO v_existing_id
  FROM public.flags
  WHERE edition_id = p_edition_id
    AND user_id = v_user_id
    AND status = 'open'::public.flag_status_enum
  LIMIT 1;

  IF v_existing_id IS NOT NULL THEN
    v_already := true;
    UPDATE public.flags
    SET flag_type = v_flag_enum,
        description = COALESCE(NULLIF(btrim(COALESCE(p_description, '')), ''), description)
    WHERE id = v_existing_id;
  ELSE
    INSERT INTO public.flags (edition_id, user_id, flag_type, description, status)
    VALUES (
      p_edition_id,
      v_user_id,
      v_flag_enum,
      NULLIF(btrim(COALESCE(p_description, '')), ''),
      'open'::public.flag_status_enum
    );
  END IF;

  SELECT
    COUNT(*) FILTER (WHERE status = 'open'::public.flag_status_enum),
    COUNT(DISTINCT user_id) FILTER (WHERE status = 'open'::public.flag_status_enum AND user_id IS NOT NULL)
  INTO v_total_open, v_distinct_cnt
  FROM public.flags
  WHERE edition_id = p_edition_id;

  v_auto_hidden := COALESCE(v_edition.is_auto_hidden, false);

  IF v_edition.is_verified = false
     AND v_edition.publication_status = 'staged_unpublished'
     AND v_distinct_cnt >= 3
     AND NOT v_auto_hidden
  THEN
    UPDATE public.farsi_editions
    SET is_auto_hidden = true,
        auto_hidden_at = NOW(),
        flag_count = v_total_open
    WHERE id = p_edition_id;
    v_auto_hidden := true;
  ELSE
    UPDATE public.farsi_editions
    SET flag_count = v_total_open
    WHERE id = p_edition_id;
  END IF;

  RETURN json_build_object(
    'success', true,
    'already_flagged', v_already,
    'distinct_flag_count', v_distinct_cnt,
    'auto_hidden', v_auto_hidden
  );
EXCEPTION
  WHEN OTHERS THEN
    RETURN json_build_object('success', false, 'error', SQLERRM);
END;
$function$;

REVOKE ALL ON FUNCTION public.report_edition_flag(uuid, text, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.report_edition_flag(uuid, text, text) FROM anon;
GRANT EXECUTE ON FUNCTION public.report_edition_flag(uuid, text, text) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.get_flagged_editions ()
RETURNS TABLE (
  edition_id uuid,
  work_id uuid,
  title_fa text,
  playwright_fa text[],
  publication_status text,
  is_verified boolean,
  is_auto_hidden boolean,
  auto_hidden_at timestamptz,
  flag_count integer,
  distinct_flagger_count bigint,
  submitted_by uuid,
  created_at timestamptz,
  premiere json,
  open_flags json
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
  IF public.get_user_role() NOT IN ('moderator'::public.user_role_enum, 'admin'::public.user_role_enum) THEN
    RAISE EXCEPTION 'Insufficient permissions' USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
  SELECT
    e.id AS edition_id,
    e.work_id,
    e.title_fa,
    w.playwright_fa,
    e.publication_status,
    e.is_verified,
    COALESCE(e.is_auto_hidden, false) AS is_auto_hidden,
    e.auto_hidden_at,
    COALESCE(e.flag_count, 0) AS flag_count,
    (
      SELECT COUNT(DISTINCT f.user_id)
      FROM public.flags f
      WHERE f.edition_id = e.id
        AND f.status = 'open'::public.flag_status_enum
        AND f.user_id IS NOT NULL
    ) AS distinct_flagger_count,
    e.submitted_by,
    e.created_at,
    (
      SELECT json_build_object(
        'director_fa', pr.director_fa,
        'venue', pr.venue,
        'city', pr.city,
        'year_solar', pr.year_solar,
        'festival', pr.festival
      )
      FROM public.productions pr
      WHERE pr.farsi_edition_id = e.id
      ORDER BY pr.is_premiere DESC, pr.year_solar ASC NULLS LAST, pr.created_at ASC
      LIMIT 1
    ) AS premiere,
    COALESCE(
      (
        SELECT json_agg(
          json_build_object(
            'id', f.id,
            'flag_type', f.flag_type::text,
            'description', f.description,
            'created_at', f.created_at
          )
          ORDER BY f.created_at DESC
        )
        FROM public.flags f
        WHERE f.edition_id = e.id
          AND f.status = 'open'::public.flag_status_enum
      ),
      '[]'::json
    ) AS open_flags
  FROM public.farsi_editions e
  INNER JOIN public.works w ON w.id = e.work_id
  WHERE COALESCE(e.is_auto_hidden, false) = true
     OR (e.publication_status = 'staged_unpublished' AND e.is_verified = false)
     OR EXISTS (
       SELECT 1 FROM public.flags f
       WHERE f.edition_id = e.id AND f.status = 'open'::public.flag_status_enum
     )
  ORDER BY
    COALESCE(e.is_auto_hidden, false) DESC,
    e.auto_hidden_at DESC NULLS LAST,
    COALESCE(e.flag_count, 0) DESC,
    e.created_at DESC
  LIMIT 200;
END;
$function$;

REVOKE ALL ON FUNCTION public.get_flagged_editions() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.get_flagged_editions() FROM anon;
GRANT EXECUTE ON FUNCTION public.get_flagged_editions() TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.moderate_flagged_edition (
  p_edition_id uuid,
  p_action text
)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_user_id     uuid;
  v_caller_role public.user_role_enum;
  v_edition     RECORD;
  v_action      text;
BEGIN
  v_user_id := auth.uid();
  IF v_user_id IS NULL THEN
    RETURN json_build_object('success', false, 'error', 'Authentication required');
  END IF;

  v_caller_role := public.get_user_role();
  IF v_caller_role NOT IN ('moderator'::public.user_role_enum, 'admin'::public.user_role_enum) THEN
    RETURN json_build_object('success', false, 'error', 'Insufficient permissions');
  END IF;

  SELECT id, work_id, is_verified, is_auto_hidden
  INTO v_edition
  FROM public.farsi_editions
  WHERE id = p_edition_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN json_build_object('success', false, 'error', 'Edition not found');
  END IF;

  v_action := COALESCE(NULLIF(btrim(p_action), ''), '');

  IF v_action = 'verify_restore' THEN
    UPDATE public.farsi_editions
    SET is_verified = true,
        is_auto_hidden = false,
        auto_hidden_at = NULL,
        flag_count = 0
    WHERE id = p_edition_id;

    UPDATE public.productions
    SET is_verified = true,
        is_auto_hidden = false
    WHERE farsi_edition_id = p_edition_id;

    UPDATE public.flags
    SET status = 'dismissed'::public.flag_status_enum,
        resolved_by = v_user_id,
        resolved_at = NOW()
    WHERE edition_id = p_edition_id
      AND status = 'open'::public.flag_status_enum;

    INSERT INTO public.edit_history (edition_id, field_name, old_value, new_value, changed_by)
    VALUES (
      p_edition_id,
      'is_verified',
      to_jsonb(v_edition.is_verified),
      to_jsonb(true),
      v_user_id
    );

    RETURN json_build_object('success', true, 'action', 'verify_restore', 'edition_id', p_edition_id);

  ELSIF v_action = 'keep_hidden' THEN
    UPDATE public.farsi_editions
    SET is_verified = false,
        is_auto_hidden = true,
        auto_hidden_at = COALESCE(auto_hidden_at, NOW())
    WHERE id = p_edition_id;

    UPDATE public.productions
    SET is_auto_hidden = true
    WHERE farsi_edition_id = p_edition_id;

    UPDATE public.flags
    SET status = 'resolved'::public.flag_status_enum,
        resolved_by = v_user_id,
        resolved_at = NOW()
    WHERE edition_id = p_edition_id
      AND status = 'open'::public.flag_status_enum;

    RETURN json_build_object('success', true, 'action', 'keep_hidden', 'edition_id', p_edition_id);

  ELSIF v_action = 'delete' THEN
    IF v_caller_role = 'admin'::public.user_role_enum THEN
      DELETE FROM public.farsi_editions WHERE id = p_edition_id;
      DELETE FROM public.works WHERE id NOT IN (SELECT DISTINCT work_id FROM public.farsi_editions);
      RETURN json_build_object('success', true, 'action', 'deleted', 'edition_id', p_edition_id);
    ELSE
      UPDATE public.farsi_editions
      SET is_verified = false,
          is_auto_hidden = true,
          auto_hidden_at = COALESCE(auto_hidden_at, NOW())
      WHERE id = p_edition_id;

      UPDATE public.flags
      SET status = 'resolved'::public.flag_status_enum,
          resolved_by = v_user_id,
          resolved_at = NOW()
      WHERE edition_id = p_edition_id
        AND status = 'open'::public.flag_status_enum;

      RETURN json_build_object('success', true, 'action', 'keep_hidden', 'edition_id', p_edition_id);
    END IF;

  ELSE
    RETURN json_build_object('success', false, 'error', 'Invalid moderation action');
  END IF;
EXCEPTION
  WHEN OTHERS THEN
    RETURN json_build_object('success', false, 'error', SQLERRM);
END;
$function$;

REVOKE ALL ON FUNCTION public.moderate_flagged_edition(uuid, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.moderate_flagged_edition(uuid, text) FROM anon;
GRANT EXECUTE ON FUNCTION public.moderate_flagged_edition(uuid, text) TO authenticated, service_role;

-- ────────────────────────────────────────────────────────────────────────────
-- 6. Dedicated search_productions RPC (اجراها Tab — Staged Unpublished Only)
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
-- 7. Update search_editions: include staged unpublished plays & phase filters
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
      (v_scope = 'translator' AND EXISTS (
        SELECT 1 FROM unnest(e.translator_fa) AS tr
        WHERE tr ILIKE search_pattern ESCAPE '\'
           OR COALESCE(public.normalize_farsi_search_key(tr), '') ILIKE key_pattern ESCAPE '\'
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
    AND (array_length(v_translators, 1) IS NULL OR e.translator_fa && v_translators)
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
-- 8. Update get_edition_full: allow visible staged plays & include productions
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
-- 9. Update search_playwrights so visible staged plays appear in autocomplete
-- ────────────────────────────────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION public.search_playwrights(
  search_term text DEFAULT ''::text,
  limit_val integer DEFAULT 50
)
RETURNS TABLE(name text)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
  WITH q AS (
    SELECT
      COALESCE(public.normalize_farsi_text(search_term), '') AS term,
      '%' || public.escape_like_pattern(COALESCE(public.normalize_farsi_text(search_term), '')) || '%' AS pattern
  )
  SELECT DISTINCT pw AS name
  FROM public.works w
  CROSS JOIN LATERAL unnest(w.playwright_fa) AS pw
  CROSS JOIN q
  WHERE pw IS NOT NULL AND pw <> ''
    AND (
      public.get_user_role() IN ('moderator'::public.user_role_enum, 'admin'::public.user_role_enum)
      OR EXISTS (
        SELECT 1 FROM public.farsi_editions fe
        WHERE fe.work_id = w.id
          AND (
            fe.is_verified = true
            OR (
              fe.publication_status = 'staged_unpublished'
              AND fe.submitted_by IS NOT NULL
              AND COALESCE(fe.is_auto_hidden, false) = false
            )
          )
      )
    )
    AND (
      q.term = ''
      OR pw ILIKE q.pattern ESCAPE '\'
      OR EXISTS (
        SELECT 1 FROM unnest(COALESCE(w.playwright_latin, '{}'::text[])) AS pl
        WHERE pl ILIKE q.pattern ESCAPE '\'
      )
      OR EXISTS (
        SELECT 1 FROM unnest(COALESCE(w.playwright_aliases, '{}'::text[])) AS pa
        WHERE pa ILIKE q.pattern ESCAPE '\'
      )
    )
  ORDER BY pw
  LIMIT GREATEST(1, LEAST(COALESCE(limit_val, 50), 200));
$$;

GRANT EXECUTE ON FUNCTION public.search_playwrights(text, integer) TO anon, authenticated, service_role;

-- ────────────────────────────────────────────────────────────────────────────
-- 10. Update approve_pending_submission: handle guest staged_play submissions
--     Preserves every Pillar 1, 2, & 5 invariant verbatim.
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
  v_field_name       TEXT;
  v_new_value_text   TEXT;
  v_old_value        TEXT;
  v_user_id          UUID;
  v_sql              TEXT;
  v_ref_record       RECORD;
  v_tag_label        TEXT;
  v_taxonomy_id      UUID;
  v_caller_role      user_role_enum;
  v_allowed_fields   TEXT[];
  v_cal_val          TEXT;
  v_old_cal          TEXT;
  v_new_cal          TEXT;
  v_orig_year        INTEGER;
  v_col_res          JSON;
  v_staged_res       JSON;
  v_old_json         JSONB;
  v_new_json         JSONB;
  v_cast_men         INTEGER;
  v_cast_women       INTEGER;
  v_cast_nonsp       INTEGER;
  v_cast_total       INTEGER;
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
    'title_fa', 'translator_fa', 'publication_status', 'publisher',
    'is_in_collection', 'collection_title', 'publication_year_solar',
    'publication_year_gregorian', 'original_year', 'original_year_calendar',
    'isbn', 'page_count',
    'cast_men', 'cast_women', 'cast_nonspecific', 'cast_total',
    'duration_minutes', 'cast_age_groups', 'synopsis', 'is_verified',
    'original_title', 'title_en', 'playwright_fa', 'playwright_latin',
    'source_language', 'alternative_titles'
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

    INSERT INTO public.farsi_editions (
      work_id, title_fa, translator_fa, publication_status, publisher,
      is_in_collection, collection_title, publication_year_solar,
      publication_year_gregorian, original_year, original_year_calendar, isbn, page_count,
      cast_men, cast_women, cast_nonspecific, cast_total, duration_minutes, cast_age_groups,
      synopsis, submitter_name, submitter_email, is_verified
    ) VALUES (
      v_work_id,
      v_payload->>'title_fa',
      COALESCE((SELECT array_agg(x) FROM jsonb_array_elements_text(v_payload->'translator_fa') AS x), '{}'::text[]),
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

        ELSIF v_field_name = 'publication_status' THEN
          UPDATE public.farsi_editions SET publication_status = v_new_value_text WHERE id = v_edition_id;

        ELSIF v_field_name IN ('translator_fa', 'cast_age_groups') THEN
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
      UPDATE public.farsi_editions SET is_verified = false WHERE id = v_edition_id;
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
