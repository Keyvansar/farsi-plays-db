-- ============================================================================
-- Migration: 20261216060000_phase3_unproduced_scripts_and_contact_relay.sql
--
-- Phase 3 (Sprint 4): Unproduced Scripts Showcase & Privacy-Preserving Contact Relay
--   1. Add Phase 3 script-sample & contact-relay metadata columns on public.farsi_editions
--      and email_notified_at idempotency column on public.person_contact_requests.
--   2. Create 'script-samples' Supabase Storage bucket (5 MB, application/pdf only)
--      with strict owner-folder RLS policies.
--   3. Extend public visibility helpers, catalog search, full edition details,
--      work comparison, catalog stats, people directory, unified person profiles,
--      3-flag auto-hide moderation, pending submission approval, and user
--      contributions to cover publication_status = 'unproduced'.
--   4. Add SECURITY DEFINER RPCs:
--      - public.create_unproduced_play(p_play jsonb)
--      - public.update_unproduced_play_by_owner(p_edition_id uuid, p_play jsonb)
--      - public.get_edition_contact_status(p_edition_id uuid)
--   5. Extend public.submit_person_contact_request to support direct contact relay
--      for unproduced scripts (resolving edition owner when author has not yet
--      claimed a person profile, without ever exposing email addresses).
-- ============================================================================

-- ────────────────────────────────────────────────────────────────────────────
-- 1. Schema extensions & partial index
-- ────────────────────────────────────────────────────────────────────────────

ALTER TABLE public.farsi_editions
  ADD COLUMN IF NOT EXISTS script_sample_path text,
  ADD COLUMN IF NOT EXISTS script_sample_page_count integer,
  ADD COLUMN IF NOT EXISTS script_sample_note text,
  ADD COLUMN IF NOT EXISTS allow_contact_requests boolean NOT NULL DEFAULT true;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'farsi_editions_script_sample_path_check'
  ) THEN
    ALTER TABLE public.farsi_editions
      ADD CONSTRAINT farsi_editions_script_sample_path_check
      CHECK (
        script_sample_path IS NULL
        OR script_sample_path ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.pdf$'
      );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'farsi_editions_script_sample_page_count_check'
  ) THEN
    ALTER TABLE public.farsi_editions
      ADD CONSTRAINT farsi_editions_script_sample_page_count_check
      CHECK (
        script_sample_page_count IS NULL
        OR script_sample_page_count BETWEEN 1 AND 50
      );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'farsi_editions_script_sample_note_check'
  ) THEN
    ALTER TABLE public.farsi_editions
      ADD CONSTRAINT farsi_editions_script_sample_note_check
      CHECK (
        script_sample_note IS NULL
        OR char_length(script_sample_note) <= 300
      );
  END IF;
END $$;

GRANT SELECT (
  script_sample_path,
  script_sample_page_count,
  script_sample_note,
  allow_contact_requests
) ON TABLE public.farsi_editions TO anon, authenticated;

CREATE INDEX IF NOT EXISTS idx_farsi_editions_unproduced_visible
  ON public.farsi_editions (created_at DESC)
  WHERE publication_status = 'unproduced'
    AND COALESCE(is_auto_hidden, false) = false;

ALTER TABLE public.person_contact_requests
  ADD COLUMN IF NOT EXISTS email_notified_at timestamptz;

-- ────────────────────────────────────────────────────────────────────────────
-- 2. Supabase Storage bucket & owner-scoped RLS for PDF script samples
-- ────────────────────────────────────────────────────────────────────────────

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'script-samples',
  'script-samples',
  true,
  5242880,
  ARRAY['application/pdf']
)
ON CONFLICT (id) DO UPDATE
  SET public = EXCLUDED.public,
      file_size_limit = EXCLUDED.file_size_limit,
      allowed_mime_types = EXCLUDED.allowed_mime_types;

DROP POLICY IF EXISTS "Public read script samples" ON storage.objects;
CREATE POLICY "Public read script samples" ON storage.objects
  FOR SELECT
  TO PUBLIC
  USING (bucket_id = 'script-samples');

DROP POLICY IF EXISTS "Confirmed users upload own script samples" ON storage.objects;
CREATE POLICY "Confirmed users upload own script samples" ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'script-samples'
    AND auth.uid() IS NOT NULL
    AND (
      public.is_email_confirmed()
      OR public.get_user_role() IN ('moderator'::public.user_role_enum, 'admin'::public.user_role_enum)
    )
    AND (storage.foldername(name))[1] = auth.uid()::text
    AND lower(storage.extension(name)) = 'pdf'
  );

DROP POLICY IF EXISTS "Owners and moderators update script samples" ON storage.objects;
CREATE POLICY "Owners and moderators update script samples" ON storage.objects
  FOR UPDATE
  TO authenticated
  USING (
    bucket_id = 'script-samples'
    AND (
      (storage.foldername(name))[1] = auth.uid()::text
      OR public.get_user_role() IN ('moderator'::public.user_role_enum, 'admin'::public.user_role_enum)
    )
  )
  WITH CHECK (
    bucket_id = 'script-samples'
    AND lower(storage.extension(name)) = 'pdf'
    AND (
      (storage.foldername(name))[1] = auth.uid()::text
      OR public.get_user_role() IN ('moderator'::public.user_role_enum, 'admin'::public.user_role_enum)
    )
  );

DROP POLICY IF EXISTS "Owners and moderators delete script samples" ON storage.objects;
CREATE POLICY "Owners and moderators delete script samples" ON storage.objects
  FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'script-samples'
    AND (
      (storage.foldername(name))[1] = auth.uid()::text
      OR public.get_user_role() IN ('moderator'::public.user_role_enum, 'admin'::public.user_role_enum)
    )
  );

-- ────────────────────────────────────────────────────────────────────────────
-- 3. Public visibility helpers (Phase 2 staged_unpublished + Phase 3 unproduced)
-- ────────────────────────────────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION public.is_edition_publicly_visible(p_edition_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
  SELECT EXISTS (
    SELECT 1
    FROM public.farsi_editions fe
    WHERE fe.id = p_edition_id
      AND (
        fe.is_verified = true
        OR (
          (fe.publication_status = 'staged_unpublished' OR fe.publication_status = 'unproduced')
          AND fe.submitted_by IS NOT NULL
          AND COALESCE(fe.is_auto_hidden, false) = false
        )
      )
  );
$function$;

CREATE OR REPLACE FUNCTION public.is_work_publicly_visible(p_work_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
  SELECT EXISTS (
    SELECT 1
    FROM public.farsi_editions fe
    WHERE fe.work_id = p_work_id
      AND (
        fe.is_verified = true
        OR (
          (fe.publication_status = 'staged_unpublished' OR fe.publication_status = 'unproduced')
          AND fe.submitted_by IS NOT NULL
          AND COALESCE(fe.is_auto_hidden, false) = false
        )
      )
  );
$function$;

GRANT EXECUTE ON FUNCTION public.is_edition_publicly_visible(uuid)
  TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.is_work_publicly_visible(uuid)
  TO anon, authenticated, service_role;

-- ────────────────────────────────────────────────────────────────────────────
-- 4. Phase 3 RPC: create_unproduced_play
-- ────────────────────────────────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION public.create_unproduced_play (
  p_play jsonb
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
  v_translator_latin text[];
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
  v_synopsis         text;
  v_sample_path      text;
  v_sample_pages     integer;
  v_sample_note      text;
  v_allow_contact    boolean;
  v_tag_label        text;
  v_taxonomy_id      uuid;
BEGIN
  v_user_id := auth.uid();
  IF v_user_id IS NULL THEN
    RETURN json_build_object('success', false, 'error', 'برای ثبت نمایشنامهٔ اجرانشده ابتدا وارد حساب کاربری شوید.');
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
      AND publication_status = 'unproduced'
      AND created_at >= NOW() - INTERVAL '10 minutes';

    IF v_recent_count >= 5 THEN
      RETURN json_build_object('success', false, 'error', 'تعداد ثبت‌های شما در چند دقیقه اخیر زیاد است. لطفاً کمی صبر کنید.');
    END IF;
  END IF;

  IF p_play IS NULL OR jsonb_typeof(p_play) <> 'object' THEN
    RETURN json_build_object('success', false, 'error', 'اطلاعات نمایشنامه نامعتبر است.');
  END IF;

  v_title_fa := NULLIF(COALESCE(public.normalize_farsi_text(p_play->>'title_fa'), ''), '');
  IF v_title_fa IS NULL OR char_length(v_title_fa) < 2 THEN
    RETURN json_build_object('success', false, 'error', 'عنوان نمایشنامه باید حداقل ۲ حرف باشد.');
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

  v_synopsis := NULLIF(btrim(COALESCE(public.normalize_farsi_text(p_play->>'synopsis'), '')), '');
  IF v_synopsis IS NULL OR char_length(v_synopsis) < 40 THEN
    RETURN json_build_object('success', false, 'error', 'ثبت خلاصهٔ روشن داستان (دست‌کم ۴۰ کاراکتر) برای نمایشنامه‌های اجرانشده الزامی است.');
  END IF;
  IF char_length(v_synopsis) > 5000 THEN
    RETURN json_build_object('success', false, 'error', 'خلاصه داستان نمی‌تواند بیش از ۵۰۰۰ کاراکتر باشد.');
  END IF;

  v_sample_path := NULLIF(btrim(COALESCE(p_play->>'script_sample_path', '')), '');
  IF v_sample_path IS NOT NULL THEN
    IF v_sample_path !~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.pdf$' THEN
      RETURN json_build_object('success', false, 'error', 'مسیر فایل نمونهٔ متن نامعتبر است.');
    END IF;
    IF NOT v_is_mod AND left(v_sample_path, 37) <> (v_user_id::text || '/') THEN
      RETURN json_build_object('success', false, 'error', 'فایل نمونهٔ متن باید توسط حساب کاربری خودتان بارگذاری شده باشد.');
    END IF;
  END IF;

  v_sample_pages := NULLIF(btrim(COALESCE(p_play->>'script_sample_page_count', '')), '')::integer;
  IF v_sample_pages IS NOT NULL AND (v_sample_pages < 1 OR v_sample_pages > 50) THEN
    RETURN json_build_object('success', false, 'error', 'تعداد صفحات نمونهٔ متن باید بین ۱ تا ۵۰ صفحه باشد.');
  END IF;

  v_sample_note := NULLIF(btrim(COALESCE(public.normalize_farsi_text(p_play->>'script_sample_note'), '')), '');
  IF v_sample_note IS NOT NULL AND char_length(v_sample_note) > 300 THEN
    RETURN json_build_object('success', false, 'error', 'توضیح نمونهٔ متن نباید بیش از ۳۰۰ کاراکتر باشد.');
  END IF;

  v_allow_contact := COALESCE((p_play->>'allow_contact_requests')::boolean, true);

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

  v_source_lang := COALESCE(NULLIF(btrim(p_play->>'source_language'), ''), 'fa');

  IF v_source_lang <> 'fa' AND p_play ? 'translator_fa' AND jsonb_typeof(p_play->'translator_fa') = 'array' THEN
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

  IF v_source_lang <> 'fa' AND p_play ? 'translator_latin' AND jsonb_typeof(p_play->'translator_latin') = 'array' THEN
    v_translator_latin := COALESCE(
      ARRAY(SELECT btrim(x) FROM jsonb_array_elements_text(p_play->'translator_latin') AS x WHERE btrim(x) <> ''),
      '{}'::text[]
    );
  ELSE
    v_translator_latin := '{}'::text[];
  END IF;

  v_existing_work_id := NULLIF(btrim(COALESCE(p_play->>'existing_work_id', '')), '')::uuid;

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
  IF v_orig_year IS NULL THEN
    v_orig_cal := NULL;
  ELSIF v_orig_year < 0 THEN
    v_orig_cal := 'gregorian';
  ELSIF v_orig_cal IS NOT NULL AND v_orig_cal NOT IN ('solar', 'gregorian') THEN
    v_orig_cal := NULL;
  END IF;

  IF p_play ? 'cast_age_groups' AND jsonb_typeof(p_play->'cast_age_groups') = 'array' THEN
    v_age_groups := COALESCE(
      ARRAY(
        SELECT DISTINCT btrim(x)
        FROM jsonb_array_elements_text(p_play->'cast_age_groups') AS x
        WHERE btrim(x) IN ('child', 'teen', 'young_adult', 'middle_aged', 'elderly')
      ),
      '{}'::text[]
    );
  ELSE
    v_age_groups := '{}'::text[];
  END IF;

  INSERT INTO public.farsi_editions (
    work_id,
    title_fa,
    translator_fa,
    translator_latin,
    publication_status,
    publisher,
    is_in_collection,
    original_year,
    original_year_calendar,
    cast_men,
    cast_women,
    cast_nonspecific,
    cast_total,
    duration_minutes,
    cast_age_groups,
    synopsis,
    script_sample_path,
    script_sample_page_count,
    script_sample_note,
    allow_contact_requests,
    submitter_name,
    submitted_by,
    is_verified,
    is_auto_hidden
  ) VALUES (
    v_work_id,
    v_title_fa,
    v_translators,
    v_translator_latin,
    'unproduced',
    NULL,
    false,
    v_orig_year,
    v_orig_cal,
    v_cast_men,
    v_cast_women,
    v_cast_nonsp,
    v_cast_total,
    v_duration,
    v_age_groups,
    v_synopsis,
    v_sample_path,
    CASE WHEN v_sample_path IS NOT NULL THEN v_sample_pages ELSE NULL END,
    CASE WHEN v_sample_path IS NOT NULL THEN v_sample_note ELSE NULL END,
    v_allow_contact,
    NULLIF(btrim(COALESCE(public.normalize_farsi_text(p_play->>'submitter_name'), '')), ''),
    v_user_id,
    v_is_mod,
    false
  )
  RETURNING id INTO v_edition_id;

  IF p_play ? 'tags' AND jsonb_typeof(p_play->'tags') = 'array' THEN
    FOR v_tag_label IN SELECT jsonb_array_elements_text(p_play->'tags') LOOP
      IF v_tag_label IS NOT NULL AND btrim(v_tag_label) <> '' THEN
        SELECT id INTO v_taxonomy_id FROM public.taxonomy WHERE label_fa = btrim(v_tag_label) LIMIT 1;
        IF v_taxonomy_id IS NULL THEN
          INSERT INTO public.taxonomy (label_fa, category, is_approved)
          VALUES (btrim(v_tag_label), 'user_tag', v_is_mod)
          RETURNING id INTO v_taxonomy_id;
        END IF;
        INSERT INTO public.edition_tags (farsi_edition_id, taxonomy_id)
        VALUES (v_edition_id, v_taxonomy_id)
        ON CONFLICT DO NOTHING;
      END IF;
    END LOOP;
  END IF;

  INSERT INTO public.edit_history (edition_id, field_name, old_value, new_value, changed_by)
  VALUES (
    v_edition_id,
    'unproduced_play_created',
    NULL,
    jsonb_build_object(
      'title_fa', v_title_fa,
      'has_script_sample', (v_sample_path IS NOT NULL),
      'allow_contact_requests', v_allow_contact
    ),
    v_user_id
  );

  RETURN json_build_object(
    'success', true,
    'edition_id', v_edition_id,
    'work_id', v_work_id,
    'is_verified', v_is_mod
  );
EXCEPTION
  WHEN OTHERS THEN
    RETURN json_build_object('success', false, 'error', SQLERRM);
END;
$function$;

REVOKE ALL ON FUNCTION public.create_unproduced_play(jsonb) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.create_unproduced_play(jsonb) FROM anon;
GRANT EXECUTE ON FUNCTION public.create_unproduced_play(jsonb) TO authenticated, service_role;

-- ────────────────────────────────────────────────────────────────────────────
-- 5. Phase 3 RPC: update_unproduced_play_by_owner
-- ────────────────────────────────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION public.update_unproduced_play_by_owner (
  p_edition_id uuid,
  p_play jsonb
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
  v_ed               RECORD;
  v_work             RECORD;
  v_title_fa         text;
  v_playwrights      text[];
  v_playwright_latin text[];
  v_alt_titles       text[];
  v_translators      text[];
  v_translator_latin text[];
  v_source_lang      text;
  v_orig_title       text;
  v_title_en         text;
  v_orig_year        integer;
  v_orig_cal         text;
  v_cast_men         integer;
  v_cast_women       integer;
  v_cast_nonsp       integer;
  v_cast_total       integer;
  v_duration         integer;
  v_age_groups       text[];
  v_synopsis         text;
  v_sample_path      text;
  v_sample_pages     integer;
  v_sample_note      text;
  v_allow_contact    boolean;
  v_old_tags         text[];
  v_new_tags         text[];
  v_tag_label        text;
  v_taxonomy_id      uuid;
BEGIN
  v_user_id := auth.uid();
  IF v_user_id IS NULL THEN
    RETURN json_build_object('success', false, 'error', 'برای ویرایش نمایشنامه ابتدا وارد حساب کاربری شوید.');
  END IF;

  v_role := public.get_user_role();
  v_is_mod := v_role IN ('moderator'::public.user_role_enum, 'admin'::public.user_role_enum);

  IF NOT v_is_mod AND NOT public.is_email_confirmed() THEN
    RETURN json_build_object('success', false, 'error', 'برای ویرایش، ابتدا ایمیل حساب کاربری خود را تأیید کنید.');
  END IF;

  IF p_play IS NULL OR jsonb_typeof(p_play) <> 'object' THEN
    RETURN json_build_object('success', false, 'error', 'اطلاعات ویرایش نامعتبر است.');
  END IF;

  SELECT * INTO v_ed
  FROM public.farsi_editions
  WHERE id = p_edition_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN json_build_object('success', false, 'error', 'نمایشنامه یافت نشد.');
  END IF;

  IF v_ed.publication_status <> 'unproduced' THEN
    RETURN json_build_object('success', false, 'error', 'این ویرایش فقط برای نمایشنامه‌های اجرانشده مجاز است.');
  END IF;

  IF NOT v_is_mod THEN
    IF v_ed.submitted_by IS DISTINCT FROM v_user_id THEN
      RETURN json_build_object('success', false, 'error', 'شما فقط می‌توانید نمایشنامه‌هایی را ویرایش کنید که خودتان ثبت کرده‌اید.');
    END IF;
    IF v_ed.is_verified = true THEN
      RETURN json_build_object('success', false, 'error', 'این نمایشنامه تأیید شده است. لطفاً از بخش «پیشنهاد ویرایش» استفاده کنید.');
    END IF;
    IF COALESCE(v_ed.is_auto_hidden, false) = true THEN
      RETURN json_build_object('success', false, 'error', 'این نمایشنامه در حال بررسی توسط تیم ویراستاری است و امکان ویرایش مستقیم آن وجود ندارد.');
    END IF;
  END IF;

  SELECT * INTO v_work
  FROM public.works
  WHERE id = v_ed.work_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN json_build_object('success', false, 'error', 'اثر مرجع یافت نشد.');
  END IF;

  v_title_fa := CASE
    WHEN p_play ? 'title_fa' THEN NULLIF(COALESCE(public.normalize_farsi_text(p_play->>'title_fa'), ''), '')
    ELSE v_ed.title_fa
  END;
  IF v_title_fa IS NULL OR char_length(v_title_fa) < 2 THEN
    RETURN json_build_object('success', false, 'error', 'عنوان نمایشنامه باید حداقل ۲ حرف باشد.');
  END IF;

  IF p_play ? 'playwright_fa' THEN
    IF jsonb_typeof(p_play->'playwright_fa') = 'array' THEN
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
  ELSE
    v_playwrights := v_work.playwright_fa;
  END IF;

  v_synopsis := CASE
    WHEN p_play ? 'synopsis' THEN NULLIF(btrim(COALESCE(public.normalize_farsi_text(p_play->>'synopsis'), '')), '')
    ELSE v_ed.synopsis
  END;
  IF v_synopsis IS NULL OR char_length(v_synopsis) < 40 THEN
    RETURN json_build_object('success', false, 'error', 'ثبت خلاصهٔ روشن داستان (دست‌کم ۴۰ کاراکتر) برای نمایشنامه‌های اجرانشده الزامی است.');
  END IF;
  IF char_length(v_synopsis) > 5000 THEN
    RETURN json_build_object('success', false, 'error', 'خلاصه داستان نمی‌تواند بیش از ۵۰۰۰ کاراکتر باشد.');
  END IF;

  v_sample_path := CASE
    WHEN p_play ? 'script_sample_path' THEN NULLIF(btrim(COALESCE(p_play->>'script_sample_path', '')), '')
    ELSE v_ed.script_sample_path
  END;
  IF v_sample_path IS NOT NULL THEN
    IF v_sample_path !~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.pdf$' THEN
      RETURN json_build_object('success', false, 'error', 'مسیر فایل نمونهٔ متن نامعتبر است.');
    END IF;
    IF NOT v_is_mod AND v_sample_path IS DISTINCT FROM v_ed.script_sample_path AND left(v_sample_path, 37) <> (v_user_id::text || '/') THEN
      RETURN json_build_object('success', false, 'error', 'فایل نمونهٔ متن باید توسط حساب کاربری خودتان بارگذاری شده باشد.');
    END IF;
  END IF;

  v_sample_pages := CASE
    WHEN v_sample_path IS NULL THEN NULL
    WHEN p_play ? 'script_sample_page_count' THEN NULLIF(btrim(COALESCE(p_play->>'script_sample_page_count', '')), '')::integer
    ELSE v_ed.script_sample_page_count
  END;
  IF v_sample_pages IS NOT NULL AND (v_sample_pages < 1 OR v_sample_pages > 50) THEN
    RETURN json_build_object('success', false, 'error', 'تعداد صفحات نمونهٔ متن باید بین ۱ تا ۵۰ صفحه باشد.');
  END IF;

  v_sample_note := CASE
    WHEN v_sample_path IS NULL THEN NULL
    WHEN p_play ? 'script_sample_note' THEN NULLIF(btrim(COALESCE(public.normalize_farsi_text(p_play->>'script_sample_note'), '')), '')
    ELSE v_ed.script_sample_note
  END;
  IF v_sample_note IS NOT NULL AND char_length(v_sample_note) > 300 THEN
    RETURN json_build_object('success', false, 'error', 'توضیح نمونهٔ متن نباید بیش از ۳۰۰ کاراکتر باشد.');
  END IF;

  v_allow_contact := CASE
    WHEN p_play ? 'allow_contact_requests' THEN COALESCE((p_play->>'allow_contact_requests')::boolean, true)
    ELSE COALESCE(v_ed.allow_contact_requests, true)
  END;

  v_playwright_latin := CASE
    WHEN p_play ? 'playwright_latin' AND jsonb_typeof(p_play->'playwright_latin') = 'array'
    THEN COALESCE(ARRAY(SELECT btrim(x) FROM jsonb_array_elements_text(p_play->'playwright_latin') AS x WHERE btrim(x) <> ''), '{}'::text[])
    ELSE COALESCE(v_work.playwright_latin, '{}'::text[])
  END;

  v_alt_titles := CASE
    WHEN p_play ? 'alternative_titles' AND jsonb_typeof(p_play->'alternative_titles') = 'array'
    THEN COALESCE(ARRAY(SELECT btrim(x) FROM jsonb_array_elements_text(p_play->'alternative_titles') AS x WHERE btrim(x) <> ''), '{}'::text[])
    ELSE COALESCE(v_work.alternative_titles, '{}'::text[])
  END;

  v_source_lang := CASE
    WHEN p_play ? 'source_language' THEN COALESCE(NULLIF(btrim(p_play->>'source_language'), ''), v_work.source_language)
    ELSE v_work.source_language
  END;

  v_orig_title := CASE
    WHEN p_play ? 'original_title' THEN NULLIF(btrim(COALESCE(p_play->>'original_title', '')), '')
    ELSE v_work.original_title
  END;

  v_title_en := CASE
    WHEN p_play ? 'title_en' THEN NULLIF(btrim(COALESCE(p_play->>'title_en', '')), '')
    ELSE v_work.title_en
  END;

  v_translators := CASE
    WHEN v_source_lang = 'fa' THEN '{}'::text[]
    WHEN p_play ? 'translator_fa' AND jsonb_typeof(p_play->'translator_fa') = 'array'
    THEN COALESCE(
      ARRAY(
        SELECT DISTINCT n
        FROM jsonb_array_elements_text(p_play->'translator_fa') AS x,
             LATERAL (SELECT COALESCE(public.normalize_farsi_text(x), '') AS n) s
        WHERE n <> ''
      ),
      '{}'::text[]
    )
    ELSE COALESCE(v_ed.translator_fa, '{}'::text[])
  END;

  v_translator_latin := CASE
    WHEN v_source_lang = 'fa' THEN '{}'::text[]
    WHEN p_play ? 'translator_latin' AND jsonb_typeof(p_play->'translator_latin') = 'array'
    THEN COALESCE(ARRAY(SELECT btrim(x) FROM jsonb_array_elements_text(p_play->'translator_latin') AS x WHERE btrim(x) <> ''), '{}'::text[])
    ELSE COALESCE(v_ed.translator_latin, '{}'::text[])
  END;

  v_orig_year := CASE
    WHEN p_play ? 'original_year' THEN NULLIF(btrim(COALESCE(p_play->>'original_year', '')), '')::integer
    ELSE v_ed.original_year
  END;
  v_orig_cal := CASE
    WHEN p_play ? 'original_year_calendar' THEN NULLIF(btrim(COALESCE(p_play->>'original_year_calendar', '')), '')
    ELSE v_ed.original_year_calendar
  END;
  IF v_orig_year IS NULL THEN
    v_orig_cal := NULL;
  ELSIF v_orig_year < 0 THEN
    v_orig_cal := 'gregorian';
  ELSIF v_orig_cal IS NOT NULL AND v_orig_cal NOT IN ('solar', 'gregorian') THEN
    v_orig_cal := NULL;
  END IF;

  v_cast_men := CASE WHEN p_play ? 'cast_men' THEN NULLIF(btrim(COALESCE(p_play->>'cast_men', '')), '')::integer ELSE v_ed.cast_men END;
  v_cast_women := CASE WHEN p_play ? 'cast_women' THEN NULLIF(btrim(COALESCE(p_play->>'cast_women', '')), '')::integer ELSE v_ed.cast_women END;
  v_cast_nonsp := CASE WHEN p_play ? 'cast_nonspecific' THEN NULLIF(btrim(COALESCE(p_play->>'cast_nonspecific', '')), '')::integer ELSE v_ed.cast_nonspecific END;
  v_cast_total := CASE
    WHEN p_play ? 'cast_total' THEN COALESCE(
      NULLIF(btrim(COALESCE(p_play->>'cast_total', '')), '')::integer,
      CASE
        WHEN v_cast_men IS NOT NULL OR v_cast_women IS NOT NULL OR v_cast_nonsp IS NOT NULL
        THEN COALESCE(v_cast_men, 0) + COALESCE(v_cast_women, 0) + COALESCE(v_cast_nonsp, 0)
        ELSE NULL
      END
    )
    ELSE v_ed.cast_total
  END;

  v_duration := CASE WHEN p_play ? 'duration_minutes' THEN NULLIF(btrim(COALESCE(p_play->>'duration_minutes', '')), '')::integer ELSE v_ed.duration_minutes END;

  v_age_groups := CASE
    WHEN p_play ? 'cast_age_groups' AND jsonb_typeof(p_play->'cast_age_groups') = 'array'
    THEN COALESCE(
      ARRAY(
        SELECT DISTINCT btrim(x)
        FROM jsonb_array_elements_text(p_play->'cast_age_groups') AS x
        WHERE btrim(x) IN ('child', 'teen', 'young_adult', 'middle_aged', 'elderly')
      ),
      '{}'::text[]
    )
    ELSE COALESCE(v_ed.cast_age_groups, '{}'::text[])
  END;

  IF v_is_mod OR NOT EXISTS (SELECT 1 FROM public.farsi_editions fe2 WHERE fe2.work_id = v_work.id AND fe2.id <> p_edition_id) THEN
    UPDATE public.works
    SET
      playwright_fa = v_playwrights,
      playwright_latin = v_playwright_latin,
      source_language = v_source_lang,
      original_title = v_orig_title,
      title_en = v_title_en,
      alternative_titles = v_alt_titles
    WHERE id = v_work.id;
  END IF;

  UPDATE public.farsi_editions
  SET
    title_fa = v_title_fa,
    translator_fa = v_translators,
    translator_latin = v_translator_latin,
    original_year = v_orig_year,
    original_year_calendar = v_orig_cal,
    cast_men = v_cast_men,
    cast_women = v_cast_women,
    cast_nonspecific = v_cast_nonsp,
    cast_total = v_cast_total,
    duration_minutes = v_duration,
    cast_age_groups = v_age_groups,
    synopsis = v_synopsis,
    script_sample_path = v_sample_path,
    script_sample_page_count = v_sample_pages,
    script_sample_note = v_sample_note,
    allow_contact_requests = v_allow_contact
  WHERE id = p_edition_id;

  IF p_play ? 'tags' AND jsonb_typeof(p_play->'tags') = 'array' THEN
    SELECT COALESCE(array_agg(t.label_fa ORDER BY t.label_fa), '{}'::text[])
    INTO v_old_tags
    FROM public.edition_tags et
    INNER JOIN public.taxonomy t ON t.id = et.taxonomy_id
    WHERE et.farsi_edition_id = p_edition_id;

    v_new_tags := COALESCE(
      ARRAY(SELECT DISTINCT btrim(x) FROM jsonb_array_elements_text(p_play->'tags') AS x WHERE btrim(x) <> '' ORDER BY btrim(x)),
      '{}'::text[]
    );

    IF v_new_tags IS DISTINCT FROM v_old_tags THEN
      DELETE FROM public.edition_tags WHERE farsi_edition_id = p_edition_id;
      FOREACH v_tag_label IN ARRAY v_new_tags LOOP
        SELECT id INTO v_taxonomy_id FROM public.taxonomy WHERE label_fa = v_tag_label LIMIT 1;
        IF v_taxonomy_id IS NULL THEN
          INSERT INTO public.taxonomy (label_fa, category, is_approved)
          VALUES (v_tag_label, 'user_tag', v_is_mod)
          RETURNING id INTO v_taxonomy_id;
        END IF;
        INSERT INTO public.edition_tags (farsi_edition_id, taxonomy_id)
        VALUES (p_edition_id, v_taxonomy_id)
        ON CONFLICT DO NOTHING;
      END LOOP;

      INSERT INTO public.edit_history (edition_id, field_name, old_value, new_value, changed_by)
      VALUES (p_edition_id, 'tags', to_jsonb(v_old_tags), to_jsonb(v_new_tags), v_user_id);
    END IF;
  END IF;

  IF v_title_fa IS DISTINCT FROM v_ed.title_fa THEN
    INSERT INTO public.edit_history (edition_id, field_name, old_value, new_value, changed_by)
    VALUES (p_edition_id, 'title_fa', to_jsonb(v_ed.title_fa), to_jsonb(v_title_fa), v_user_id);
  END IF;
  IF v_synopsis IS DISTINCT FROM v_ed.synopsis THEN
    INSERT INTO public.edit_history (edition_id, field_name, old_value, new_value, changed_by)
    VALUES (p_edition_id, 'synopsis', to_jsonb(v_ed.synopsis), to_jsonb(v_synopsis), v_user_id);
  END IF;
  IF v_sample_path IS DISTINCT FROM v_ed.script_sample_path THEN
    INSERT INTO public.edit_history (edition_id, field_name, old_value, new_value, changed_by)
    VALUES (p_edition_id, 'script_sample_path', to_jsonb(v_ed.script_sample_path), to_jsonb(v_sample_path), v_user_id);
  END IF;
  IF v_allow_contact IS DISTINCT FROM v_ed.allow_contact_requests THEN
    INSERT INTO public.edit_history (edition_id, field_name, old_value, new_value, changed_by)
    VALUES (p_edition_id, 'allow_contact_requests', to_jsonb(v_ed.allow_contact_requests), to_jsonb(v_allow_contact), v_user_id);
  END IF;

  RETURN json_build_object('success', true, 'edition_id', p_edition_id);
EXCEPTION
  WHEN OTHERS THEN
    RETURN json_build_object('success', false, 'error', SQLERRM);
END;
$function$;

REVOKE ALL ON FUNCTION public.update_unproduced_play_by_owner(uuid, jsonb) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.update_unproduced_play_by_owner(uuid, jsonb) FROM anon;
GRANT EXECUTE ON FUNCTION public.update_unproduced_play_by_owner(uuid, jsonb) TO authenticated, service_role;

-- ────────────────────────────────────────────────────────────────────────────
-- 6. Phase 3 Contact Relay RPCs: get_edition_contact_status & submit_person_contact_request
-- ────────────────────────────────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION public.get_edition_contact_status (
  p_edition_id uuid
)
RETURNS json
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_is_mod boolean;
  v_ed     RECORD;
  v_claim  RECORD;
  v_owner  RECORD;
BEGIN
  IF p_edition_id IS NULL THEN
    RETURN json_build_object('can_contact', false, 'source', null, 'person_name', null, 'person_role', null, 'contact_guidance', null, 'is_self', false);
  END IF;

  v_is_mod := public.get_user_role() IN ('moderator'::public.user_role_enum, 'admin'::public.user_role_enum);

  IF NOT v_is_mod AND NOT public.is_edition_publicly_visible(p_edition_id) THEN
    RETURN json_build_object('can_contact', false, 'source', null, 'person_name', null, 'person_role', null, 'contact_guidance', null, 'is_self', false);
  END IF;

  SELECT
    e.id,
    e.publication_status,
    e.submitted_by,
    COALESCE(e.allow_contact_requests, true) AS allow_contact_requests,
    w.playwright_fa
  INTO v_ed
  FROM public.farsi_editions e
  INNER JOIN public.works w ON w.id = e.work_id
  WHERE e.id = p_edition_id;

  IF NOT FOUND THEN
    RETURN json_build_object('can_contact', false, 'source', null, 'person_name', null, 'person_role', null, 'contact_guidance', null, 'is_self', false);
  END IF;

  -- Priority 1: Approved claimed profile for any playwright of this work
  SELECT
    pc.user_id,
    pc.person_name,
    pc.role AS claimed_role,
    COALESCE(up.accept_contact_requests, false) AS accepts_contact,
    up.contact_guidance
  INTO v_claim
  FROM unnest(COALESCE(v_ed.playwright_fa, '{}'::text[])) WITH ORDINALITY AS pw(name, ord)
  INNER JOIN public.person_profile_claims pc
    ON pc.person_name_norm = public.normalize_farsi_text(pw.name)
   AND pc.status = 'approved'
  LEFT JOIN public.user_profiles up ON up.user_id = pc.user_id
  WHERE COALESCE(up.accept_contact_requests, false) = true
  ORDER BY
    CASE WHEN pc.role = 'playwright' THEN 0 ELSE 1 END,
    pw.ord ASC,
    pc.reviewed_at DESC NULLS LAST
  LIMIT 1;

  IF FOUND THEN
    RETURN json_build_object(
      'can_contact', true,
      'source', 'claimed_person',
      'person_name', v_claim.person_name,
      'person_role', 'playwright',
      'contact_guidance', v_claim.contact_guidance,
      'is_self', (auth.uid() IS NOT NULL AND auth.uid() = v_claim.user_id)
    );
  END IF;

  -- Priority 2: Direct owner of an unproduced showcase play (opt-in)
  IF v_ed.publication_status = 'unproduced'
     AND v_ed.submitted_by IS NOT NULL
     AND v_ed.allow_contact_requests = true
  THEN
    SELECT
      up.display_name,
      COALESCE(up.accept_contact_requests, true) AS accepts_contact,
      up.contact_guidance
    INTO v_owner
    FROM public.user_profiles up
    WHERE up.user_id = v_ed.submitted_by;

    IF NOT FOUND OR v_owner.accepts_contact = true THEN
      RETURN json_build_object(
        'can_contact', true,
        'source', 'unproduced_owner',
        'person_name', COALESCE(v_ed.playwright_fa[1], NULLIF(btrim(COALESCE(v_owner.display_name, '')), ''), 'نمایشنامه‌نویس'),
        'person_role', 'playwright',
        'contact_guidance', v_owner.contact_guidance,
        'is_self', (auth.uid() IS NOT NULL AND auth.uid() = v_ed.submitted_by)
      );
    END IF;
  END IF;

  RETURN json_build_object(
    'can_contact', false,
    'source', null,
    'person_name', v_ed.playwright_fa[1],
    'person_role', 'playwright',
    'contact_guidance', null,
    'is_self', false
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.get_edition_contact_status(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_edition_contact_status(uuid) TO anon, authenticated, service_role;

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
  v_user_id       uuid;
  v_norm          text;
  v_role          text;
  v_subject       text;
  v_msg           text;
  v_req_name      text;
  v_target        record;
  v_target_uid    uuid;
  v_target_name   text;
  v_recent_count  integer;
  v_request_id    uuid;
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

  -- Priority 1: Match approved claim by normalized person identity across ANY role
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

  IF FOUND AND v_target.accepts_contact THEN
    v_target_uid := v_target.user_id;
    v_target_name := v_target.person_name;
  ELSIF p_edition_id IS NOT NULL THEN
    -- Priority 2: Fallback to owner of a publicly visible unproduced play accepting contact requests
    SELECT
      e.submitted_by AS user_id,
      COALESCE(w.playwright_fa[1], NULLIF(btrim(COALESCE(p_person_name, '')), ''), 'نمایشنامه‌نویس') AS person_name,
      (COALESCE(e.allow_contact_requests, true) AND COALESCE(up.accept_contact_requests, true)) AS accepts_contact
    INTO v_target
    FROM public.farsi_editions e
    INNER JOIN public.works w ON w.id = e.work_id
    LEFT JOIN public.user_profiles up ON up.user_id = e.submitted_by
    WHERE e.id = p_edition_id
      AND e.publication_status = 'unproduced'
      AND e.submitted_by IS NOT NULL
      AND public.is_edition_publicly_visible(e.id);

    IF FOUND AND v_target.accepts_contact THEN
      v_target_uid := v_target.user_id;
      v_target_name := v_target.person_name;
      v_norm := COALESCE(NULLIF(public.normalize_farsi_text(v_target_name), ''), v_norm);
    END IF;
  END IF;

  IF v_target_uid IS NULL THEN
    RETURN json_build_object('success', false, 'error', 'امکان ارسال درخواست تماس برای این صفحه فعال نیست.');
  END IF;

  IF v_target_uid = v_user_id THEN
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

  -- Prevent duplicate pending request to the same person (or same edition)
  IF EXISTS (
    SELECT 1 FROM public.person_contact_requests
    WHERE requester_user_id = v_user_id
      AND target_user_id = v_target_uid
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
    v_target_uid,
    v_target_name,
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

-- ────────────────────────────────────────────────────────────────────────────
-- 7. Update search_editions to expose Phase 3 unproduced scripts & sample metadata
-- ────────────────────────────────────────────────────────────────────────────

DROP FUNCTION IF EXISTS public.search_editions(
  text, text, text[], text[], text, integer, integer, text, uuid[],
  integer, integer, boolean, boolean, boolean, boolean, integer, integer,
  integer, integer, integer, integer, integer, integer, boolean, integer, integer, text[], text, boolean,
  integer, integer, text, text[], text, integer, integer, boolean, boolean, boolean, text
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

GRANT EXECUTE ON FUNCTION public.search_editions(
  text, text, text[], text[], text, integer, integer, text, uuid[],
  integer, integer, boolean, boolean, boolean, boolean, integer, integer,
  integer, integer, integer, integer, integer, integer, boolean, integer, integer, text[], text, boolean,
  integer, integer, text, text[], text, integer, integer, boolean, boolean, boolean, text
) TO anon, authenticated, service_role;

-- ────────────────────────────────────────────────────────────────────────────
-- 8. Update get_edition_full & get_work_editions_for_comparison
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
             (fe.publication_status = 'staged_unpublished' OR fe.publication_status = 'unproduced')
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
        AND e.publication_status IN ('staged_unpublished', 'unproduced')
        AND e.submitted_by = v_user_id
        AND e.is_verified = false
        AND COALESCE(e.is_auto_hidden, false) = false
      )
    ) AS can_edit_play,
    e.script_sample_path,
    e.script_sample_page_count,
    e.script_sample_note,
    COALESCE(e.allow_contact_requests, true) AS allow_contact_requests,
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
            (fe2.publication_status = 'staged_unpublished' OR fe2.publication_status = 'unproduced')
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
        (e.publication_status = 'staged_unpublished' OR e.publication_status = 'unproduced')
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
-- 9. Trust & Moderation RPCs: report_edition_flag, get_flagged_editions,
--    approve_pending_submission, get_my_contributions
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
     AND v_edition.publication_status IN ('staged_unpublished', 'unproduced')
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
     OR (e.publication_status IN ('staged_unpublished', 'unproduced') AND e.is_verified = false)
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
  v_unprod_res       JSON;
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

    IF COALESCE(v_payload->>'submission_kind', '') = 'unproduced_play' THEN
      v_unprod_res := public.create_unproduced_play(v_payload->'play');
      IF NOT COALESCE((v_unprod_res->>'success')::boolean, false) THEN
        RETURN v_unprod_res;
      END IF;
      UPDATE public.pending_submissions
      SET status = 'approved'::public.submission_status_enum, reviewed_by = v_user_id, reviewed_at = NOW()
      WHERE id = submission_id;
      RETURN v_unprod_res;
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
    IF COALESCE(v_payload->>'submission_kind', '') = 'book_edit' THEN
      v_book_id := NULLIF(btrim(COALESCE(v_payload->>'book_id', '')), '')::UUID;
      IF v_book_id IS NULL THEN
        RETURN json_build_object('success', false, 'error', 'Missing book_id');
      END IF;

      IF v_field_name IS NULL OR NOT (v_field_name = ANY(v_allowed_book_fields)) THEN
        RETURN json_build_object('success', false, 'error', format('Unauthorized book field: %s', COALESCE(v_field_name, 'NULL')));
      END IF;

      IF v_field_name = 'publication_status' AND btrim(COALESCE(v_new_value_text, '')) IN ('staged_unpublished', 'unproduced') THEN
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
      UPDATE public.farsi_editions
      SET is_verified = false,
          is_auto_hidden = CASE
            WHEN publication_status IN ('staged_unpublished', 'unproduced') THEN true
            ELSE is_auto_hidden
          END,
          auto_hidden_at = CASE
            WHEN publication_status IN ('staged_unpublished', 'unproduced') THEN COALESCE(auto_hidden_at, NOW())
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

CREATE OR REPLACE FUNCTION public.get_my_contributions ()
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_user_id         uuid;
  v_is_mod          boolean;
  v_email_confirmed boolean;
  v_submissions     json;
  v_staged_editions json;
BEGIN
  v_user_id := auth.uid();
  IF v_user_id IS NULL THEN
    RETURN json_build_object('success', false, 'error', 'Authentication required');
  END IF;

  v_is_mod := public.get_user_role() IN ('moderator'::public.user_role_enum, 'admin'::public.user_role_enum);
  v_email_confirmed := public.is_email_confirmed();

  SELECT COALESCE(
    json_agg(
      json_build_object(
        'id', ps.id,
        'action_type', ps.action_type::text,
        'status', ps.status::text,
        'field_name', ps.field_name,
        'edition_id', ps.edition_id,
        'edition_title_fa', fe.title_fa,
        'payload', ps.payload,
        'submitted_at', ps.submitted_at,
        'reviewed_at', ps.reviewed_at,
        'review_notes', ps.review_notes
      )
      ORDER BY ps.submitted_at DESC
    ),
    '[]'::json
  )
  INTO v_submissions
  FROM (
    SELECT *
    FROM public.pending_submissions
    WHERE submitted_by = v_user_id
    ORDER BY submitted_at DESC
    LIMIT 100
  ) ps
  LEFT JOIN public.farsi_editions fe ON fe.id = ps.edition_id;

  SELECT COALESCE(
    json_agg(
      json_build_object(
        'edition_id', e.id,
        'work_id', e.work_id,
        'title_fa', e.title_fa,
        'playwright_fa', w.playwright_fa,
        'publication_status', e.publication_status,
        'is_verified', e.is_verified,
        'is_auto_hidden', COALESCE(e.is_auto_hidden, false),
        'flag_count', COALESCE(e.flag_count, 0),
        'script_sample_path', e.script_sample_path,
        'can_edit_play', (
          v_is_mod
          OR (
            v_email_confirmed
            AND e.publication_status IN ('staged_unpublished', 'unproduced')
            AND e.submitted_by = v_user_id
            AND e.is_verified = false
            AND COALESCE(e.is_auto_hidden, false) = false
          )
        ),
        'created_at', e.created_at,
        'productions', COALESCE(
          (
            SELECT json_agg(
              json_build_object(
                'id', pr.id,
                'director_fa', pr.director_fa,
                'venue', pr.venue,
                'city', pr.city,
                'year_solar', pr.year_solar,
                'is_premiere', pr.is_premiere,
                'is_verified', pr.is_verified,
                'can_edit', (
                  v_is_mod
                  OR (
                    v_email_confirmed
                    AND pr.submitted_by = v_user_id
                    AND pr.is_verified = false
                    AND COALESCE(pr.is_auto_hidden, false) = false
                  )
                )
              )
              ORDER BY pr.is_premiere DESC, pr.year_solar ASC NULLS LAST, pr.created_at ASC
            )
            FROM public.productions pr
            WHERE pr.farsi_edition_id = e.id
          ),
          '[]'::json
        )
      )
      ORDER BY e.created_at DESC
    ),
    '[]'::json
  )
  INTO v_staged_editions
  FROM (
    SELECT DISTINCT fe.id
    FROM public.farsi_editions fe
    WHERE fe.submitted_by = v_user_id
       OR EXISTS (
         SELECT 1 FROM public.productions pr2
         WHERE pr2.farsi_edition_id = fe.id
           AND pr2.submitted_by = v_user_id
       )
  ) owned
  INNER JOIN public.farsi_editions e ON e.id = owned.id
  INNER JOIN public.works w ON w.id = e.work_id;

  RETURN json_build_object(
    'success', true,
    'submissions', v_submissions,
    'staged_editions', v_staged_editions
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.get_my_contributions() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.get_my_contributions() FROM anon;
GRANT EXECUTE ON FUNCTION public.get_my_contributions() TO authenticated, service_role;

-- ────────────────────────────────────────────────────────────────────────────
-- 10. Catalog Stats, People Directory & Unified Person Profiles visibility alignment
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
      COALESCE(
        e.original_year_calendar,
        w.written_year_calendar,
        CASE
          WHEN COALESCE(e.original_year, w.written_year) < 0 THEN 'gregorian'
          WHEN w.source_language = 'fa' AND COALESCE(e.original_year, w.written_year) BETWEEN 1000 AND 1550 THEN 'solar'
          ELSE 'gregorian'
        END
      ) AS eff_written_calendar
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
      CASE
        WHEN ve.eff_written_year IS NULL THEN NULL
        WHEN ve.eff_written_calendar = 'solar' THEN ve.eff_written_year + 621
        ELSE ve.eff_written_year
      END AS written_year_greg
    FROM visible_editions ve
    ORDER BY ve.work_id, (ve.eff_written_year IS NULL) ASC, ve.id ASC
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

GRANT EXECUTE ON FUNCTION public.get_catalog_stats() TO anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.list_people_directory (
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
        (e.publication_status = 'staged_unpublished' OR e.publication_status = 'unproduced')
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
        (e.publication_status = 'staged_unpublished' OR e.publication_status = 'unproduced')
        AND e.submitted_by IS NOT NULL
        AND COALESCE(e.is_auto_hidden, false) = false
      )
    );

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
        (e.publication_status = 'staged_unpublished' OR e.publication_status = 'unproduced')
        AND e.submitted_by IS NOT NULL
        AND COALESCE(e.is_auto_hidden, false) = false
      )
    );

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
              (e.publication_status = 'staged_unpublished' OR e.publication_status = 'unproduced')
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

  v_roles := array_remove(ARRAY[
    CASE WHEN v_pw_editions > 0 THEN 'playwright'::text END,
    CASE WHEN v_tr_editions > 0 THEN 'translator'::text END,
    CASE WHEN v_dir_productions > 0 THEN 'director'::text END
  ], NULL);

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
      'contact_guidance', null,
      'is_self', false,
      'claimed_role', null
    );
  END IF;

  RETURN json_build_object(
    'success', true,
    'person_name', v_display_name,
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
