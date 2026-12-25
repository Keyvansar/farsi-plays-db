-- ============================================================================
-- Migration: 20261224010000_suspension_enforcement_and_privacy_hardening.sql
-- Purpose: Close immediate suspension enforcement gaps & remove remaining
--          anonymous account-UUID column exposures:
--   1. Replace public.get_user_role() in place so suspended accounts lose
--      elevated roles immediately — even while a previously issued JWT access
--      token is still valid — across all RLS policies and RPCs.
--   2. Add BEFORE INSERT OR UPDATE OR DELETE trigger `aaa_block_suspended`
--      (public.block_suspended_writes()) across all public catalog & community
--      write tables so suspended users cannot mutate public data by any route.
--   3. Harden storage.objects write policies on `script-samples` to also block
--      suspended accounts from uploading, updating, or deleting PDF samples.
--   4. Add explicit suspension guards (and clear Persian error messages before
--      any EXCEPTION WHEN OTHERS handler) to all contributor-callable direct
--      publish & community RPCs:
--        - create_unproduced_play
--        - update_unproduced_play_by_owner
--        - create_staged_play
--        - update_staged_play_by_owner
--        - add_staged_production
--        - update_production_direct
--        - submit_borrow_request (+ contact_relay_paused & advisory lock)
--        - submit_person_claim
--        - submit_person_profile_suggestion
--   5. Replace table-wide SELECT grants with column-scoped SELECT grants to
--      hide internal account UUIDs (`updated_by`, `submitted_by`, `created_by`,
--      `added_by`) from anonymous visitors (and `app_settings.updated_by` from
--      both `anon` and direct `authenticated` table reads; admins read it via
--      `admin_get_settings()`).
-- ============================================================================

-- ────────────────────────────────────────────────────────────────────────────
-- 1. In-place suspension-aware public.get_user_role()
-- ────────────────────────────────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION public.get_user_role()
RETURNS public.user_role_enum
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
  SELECT CASE
    WHEN auth.uid() IS NULL THEN 'guest'::public.user_role_enum
    WHEN public.is_user_suspended(auth.uid()) THEN 'guest'::public.user_role_enum
    ELSE COALESCE(
      (SELECT role FROM public.user_roles WHERE user_id = auth.uid()),
      'guest'::public.user_role_enum
    )
  END;
$function$;

REVOKE ALL ON FUNCTION public.get_user_role() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_user_role() TO anon, authenticated, service_role;

-- ────────────────────────────────────────────────────────────────────────────
-- 2. Defense-in-depth BEFORE trigger blocking suspended accounts from writing
--    to any public catalog or community table by any route
-- ────────────────────────────────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION public.block_suspended_writes()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
  IF auth.uid() IS NOT NULL AND public.is_user_suspended(auth.uid()) THEN
    RAISE EXCEPTION 'حساب کاربری شما موقتاً معلق شده است.' USING ERRCODE = '42501';
  END IF;
  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;
  RETURN NEW;
END;
$function$;

DO $$
DECLARE
  v_table text;
BEGIN
  FOREACH v_table IN ARRAY ARRAY[
    'works',
    'farsi_editions',
    'books',
    'productions',
    'person_profiles',
    'publisher_profiles',
    'person_profile_claims',
    'external_references',
    'taxonomy',
    'edition_tags',
    'curated_lists',
    'curated_list_items',
    'person_contact_requests'
  ] LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS aaa_block_suspended ON public.%I', v_table);
    EXECUTE format(
      'CREATE TRIGGER aaa_block_suspended BEFORE INSERT OR UPDATE OR DELETE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.block_suspended_writes()',
      v_table
    );
  END LOOP;
END;
$$;

-- ────────────────────────────────────────────────────────────────────────────
-- 3. Tighten storage.objects policies on `script-samples` for suspended users
-- ────────────────────────────────────────────────────────────────────────────

DROP POLICY IF EXISTS "Confirmed users upload own script samples" ON storage.objects;
CREATE POLICY "Confirmed users upload own script samples" ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'script-samples'
    AND auth.uid() IS NOT NULL
    AND NOT public.is_user_suspended(auth.uid())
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
    AND NOT public.is_user_suspended(auth.uid())
    AND (
      (storage.foldername(name))[1] = auth.uid()::text
      OR public.get_user_role() IN ('moderator'::public.user_role_enum, 'admin'::public.user_role_enum)
    )
  )
  WITH CHECK (
    bucket_id = 'script-samples'
    AND NOT public.is_user_suspended(auth.uid())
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
    AND NOT public.is_user_suspended(auth.uid())
    AND (
      (storage.foldername(name))[1] = auth.uid()::text
      OR public.get_user_role() IN ('moderator'::public.user_role_enum, 'admin'::public.user_role_enum)
    )
  );

-- ────────────────────────────────────────────────────────────────────────────
-- 4. Explicit suspension guards with clear Persian errors in contributor RPCs
-- ────────────────────────────────────────────────────────────────────────────

-- 4a. create_unproduced_play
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
  v_tags             text[];
  v_tag_label        text;
  v_taxonomy_id      uuid;
BEGIN
  v_user_id := auth.uid();
  IF v_user_id IS NULL THEN
    RETURN json_build_object('success', false, 'error', 'برای ثبت نمایشنامهٔ اجرانشده ابتدا وارد حساب کاربری شوید.');
  END IF;

  IF public.is_user_suspended(v_user_id) THEN
    RETURN json_build_object('success', false, 'error', 'حساب کاربری شما موقتاً معلق شده است و امکان ثبت یا ویرایش ندارد.');
  END IF;

  v_role := public.get_user_role();
  v_is_mod := v_role IN ('moderator'::public.user_role_enum, 'admin'::public.user_role_enum);

  IF NOT v_is_mod AND NOT public.is_email_confirmed() THEN
    RETURN json_build_object('success', false, 'error', 'برای انتشار مستقیم، ابتدا ایمیل حساب کاربری خود را تأیید کنید.');
  END IF;

  IF NOT v_is_mod THEN
    PERFORM pg_advisory_xact_lock(
      hashtextextended('rate_limit:create_unproduced_play:user:' || v_user_id::text, 0)
    );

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
  IF char_length(v_title_fa) > 300 THEN
    RETURN json_build_object('success', false, 'error', 'عنوان نمایشنامه نمی‌تواند بیش از ۳۰۰ کاراکتر باشد.');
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

  IF p_play ? 'tags' AND jsonb_typeof(p_play->'tags') = 'array' THEN
    v_tags := COALESCE(
      ARRAY(
        SELECT DISTINCT btrim(x)
        FROM jsonb_array_elements_text(p_play->'tags') AS x
        WHERE btrim(x) <> ''
      ),
      '{}'::text[]
    );
    IF COALESCE(array_length(v_tags, 1), 0) > 15 THEN
      RETURN json_build_object('success', false, 'error', 'حداکثر ۱۵ برچسب برای هر نمایشنامه مجاز است.');
    END IF;
    IF EXISTS (SELECT 1 FROM unnest(v_tags) AS t WHERE char_length(t) > 80) THEN
      RETURN json_build_object('success', false, 'error', 'طول هر برچسب نمی‌تواند بیش از ۸۰ کاراکتر باشد.');
    END IF;
  ELSE
    v_tags := '{}'::text[];
  END IF;

  v_sample_path := NULLIF(btrim(COALESCE(p_play->>'script_sample_path', '')), '');
  IF v_sample_path IS NOT NULL THEN
    IF v_sample_path !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.pdf$' THEN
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

  IF COALESCE(array_length(v_tags, 1), 0) > 0 THEN
    FOREACH v_tag_label IN ARRAY v_tags LOOP
      SELECT id INTO v_taxonomy_id FROM public.taxonomy WHERE label_fa = v_tag_label LIMIT 1;
      IF v_taxonomy_id IS NULL THEN
        INSERT INTO public.taxonomy (label_fa, category, is_approved)
        VALUES (v_tag_label, 'user_tag', v_is_mod)
        RETURNING id INTO v_taxonomy_id;
      END IF;
      INSERT INTO public.edition_tags (farsi_edition_id, taxonomy_id)
      VALUES (v_edition_id, v_taxonomy_id)
      ON CONFLICT DO NOTHING;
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
  WHEN insufficient_privilege THEN
    RETURN json_build_object('success', false, 'error', SQLERRM);
  WHEN OTHERS THEN
    RAISE WARNING 'create_unproduced_play failed: % (SQLSTATE %)', SQLERRM, SQLSTATE;
    RETURN json_build_object('success', false, 'error', 'خطای داخلی در ذخیرهٔ اطلاعات رخ داد. لطفاً دوباره تلاش کنید.');
END;
$function$;

REVOKE ALL ON FUNCTION public.create_unproduced_play(jsonb) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.create_unproduced_play(jsonb) FROM anon;
GRANT EXECUTE ON FUNCTION public.create_unproduced_play(jsonb) TO authenticated, service_role;

-- 4b. update_unproduced_play_by_owner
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

  IF public.is_user_suspended(v_user_id) THEN
    RETURN json_build_object('success', false, 'error', 'حساب کاربری شما موقتاً معلق شده است و امکان ثبت یا ویرایش ندارد.');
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
  IF char_length(v_title_fa) > 300 THEN
    RETURN json_build_object('success', false, 'error', 'عنوان نمایشنامه نمی‌تواند بیش از ۳۰۰ کاراکتر باشد.');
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

  IF p_play ? 'tags' AND jsonb_typeof(p_play->'tags') = 'array' THEN
    v_new_tags := COALESCE(
      ARRAY(SELECT DISTINCT btrim(x) FROM jsonb_array_elements_text(p_play->'tags') AS x WHERE btrim(x) <> '' ORDER BY btrim(x)),
      '{}'::text[]
    );
    IF COALESCE(array_length(v_new_tags, 1), 0) > 15 THEN
      RETURN json_build_object('success', false, 'error', 'حداکثر ۱۵ برچسب برای هر نمایشنامه مجاز است.');
    END IF;
    IF EXISTS (SELECT 1 FROM unnest(v_new_tags) AS t WHERE char_length(t) > 80) THEN
      RETURN json_build_object('success', false, 'error', 'طول هر برچسب نمی‌تواند بیش از ۸۰ کاراکتر باشد.');
    END IF;
  END IF;

  v_sample_path := CASE
    WHEN p_play ? 'script_sample_path' THEN NULLIF(btrim(COALESCE(p_play->>'script_sample_path', '')), '')
    ELSE v_ed.script_sample_path
  END;
  IF v_sample_path IS NOT NULL THEN
    IF v_sample_path !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.pdf$' THEN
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
  WHEN insufficient_privilege THEN
    RETURN json_build_object('success', false, 'error', SQLERRM);
  WHEN OTHERS THEN
    RAISE WARNING 'update_unproduced_play_by_owner failed: % (SQLSTATE %)', SQLERRM, SQLSTATE;
    RETURN json_build_object('success', false, 'error', 'خطای داخلی در ذخیرهٔ اطلاعات رخ داد. لطفاً دوباره تلاش کنید.');
END;
$function$;

REVOKE ALL ON FUNCTION public.update_unproduced_play_by_owner(uuid, jsonb) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.update_unproduced_play_by_owner(uuid, jsonb) FROM anon;
GRANT EXECUTE ON FUNCTION public.update_unproduced_play_by_owner(uuid, jsonb) TO authenticated, service_role;

-- 4c. create_staged_play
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
  v_tags             text[];
  v_tag_label        text;
  v_taxonomy_id      uuid;
  v_prod             jsonb;
  v_prod_idx         integer := 0;
  v_prod_id          uuid;
  v_prod_ids         uuid[] := '{}'::uuid[];
  v_directors        text[];
  v_cast_fa          text[];
  v_crew             jsonb;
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

  IF public.is_user_suspended(v_user_id) THEN
    RETURN json_build_object('success', false, 'error', 'حساب کاربری شما موقتاً معلق شده است و امکان ثبت یا ویرایش ندارد.');
  END IF;

  v_role := public.get_user_role();
  v_is_mod := v_role IN ('moderator'::public.user_role_enum, 'admin'::public.user_role_enum);

  IF NOT v_is_mod AND NOT public.is_email_confirmed() THEN
    RETURN json_build_object('success', false, 'error', 'برای انتشار مستقیم، ابتدا ایمیل حساب کاربری خود را تأیید کنید.');
  END IF;

  IF NOT v_is_mod THEN
    PERFORM pg_advisory_xact_lock(
      hashtextextended('rate_limit:create_staged_play:user:' || v_user_id::text, 0)
    );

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
  IF char_length(v_title_fa) > 300 THEN
    RETURN json_build_object('success', false, 'error', 'عنوان نمایشنامه نمی‌تواند بیش از ۳۰۰ کاراکتر باشد.');
  END IF;

  IF p_play ? 'tags' AND jsonb_typeof(p_play->'tags') = 'array' THEN
    v_tags := COALESCE(
      ARRAY(
        SELECT DISTINCT btrim(x)
        FROM jsonb_array_elements_text(p_play->'tags') AS x
        WHERE btrim(x) <> ''
      ),
      '{}'::text[]
    );
    IF COALESCE(array_length(v_tags, 1), 0) > 15 THEN
      RETURN json_build_object('success', false, 'error', 'حداکثر ۱۵ برچسب برای هر نمایشنامه مجاز است.');
    END IF;
    IF EXISTS (SELECT 1 FROM unnest(v_tags) AS t WHERE char_length(t) > 80) THEN
      RETURN json_build_object('success', false, 'error', 'طول هر برچسب نمی‌تواند بیش از ۸۰ کاراکتر باشد.');
    END IF;
  ELSE
    v_tags := '{}'::text[];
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

  IF p_play ? 'translator_latin' AND jsonb_typeof(p_play->'translator_latin') = 'array' THEN
    v_translator_latin := COALESCE(
      ARRAY(SELECT btrim(x) FROM jsonb_array_elements_text(p_play->'translator_latin') AS x WHERE btrim(x) <> ''),
      '{}'::text[]
    );
  ELSE
    v_translator_latin := '{}'::text[];
  END IF;

  v_source_lang := COALESCE(NULLIF(btrim(p_play->>'source_language'), ''), 'fa');
  v_existing_work_id := NULLIF(btrim(COALESCE(p_play->>'existing_work_id', '')), '')::uuid;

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
  IF v_orig_year IS NOT NULL AND v_orig_year < 0 THEN
    v_orig_cal := 'gregorian';
  ELSIF v_orig_cal IS NOT NULL AND v_orig_cal NOT IN ('solar', 'gregorian') THEN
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
    work_id, title_fa, translator_fa, translator_latin, publication_status,
    original_year, original_year_calendar,
    cast_men, cast_women, cast_nonspecific, cast_total,
    duration_minutes, cast_age_groups, synopsis,
    submitter_name, submitted_by, is_verified, is_auto_hidden
  ) VALUES (
    v_work_id,
    v_title_fa,
    v_translators,
    v_translator_latin,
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

  IF COALESCE(array_length(v_tags, 1), 0) > 0 THEN
    FOREACH v_tag_label IN ARRAY v_tags LOOP
      SELECT id INTO v_taxonomy_id
      FROM public.taxonomy
      WHERE label_fa = v_tag_label
      LIMIT 1;

      IF v_taxonomy_id IS NULL THEN
        INSERT INTO public.taxonomy (label_fa, category, is_approved)
        VALUES (v_tag_label, 'user_tag', v_is_mod)
        RETURNING id INTO v_taxonomy_id;
      ELSIF v_is_mod THEN
        UPDATE public.taxonomy SET is_approved = true WHERE id = v_taxonomy_id AND is_approved = false;
      END IF;

      INSERT INTO public.edition_tags (farsi_edition_id, taxonomy_id)
      VALUES (v_edition_id, v_taxonomy_id)
      ON CONFLICT DO NOTHING;
    END LOOP;
  END IF;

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

    IF v_prod ? 'cast_fa' AND jsonb_typeof(v_prod->'cast_fa') = 'array' THEN
      v_cast_fa := COALESCE(
        ARRAY(
          SELECT n
          FROM jsonb_array_elements_text(v_prod->'cast_fa') AS x,
               LATERAL (SELECT COALESCE(public.normalize_farsi_text(x), '') AS n) s
          WHERE n <> ''
        ),
        '{}'::text[]
      );
    ELSE
      v_cast_fa := COALESCE(
        ARRAY(
          SELECT n
          FROM unnest(regexp_split_to_array(COALESCE(v_prod->>'cast_fa', ''), '[,،]')) AS x,
               LATERAL (SELECT COALESCE(public.normalize_farsi_text(x), '') AS n) s
          WHERE n <> ''
        ),
        '{}'::text[]
      );
    END IF;

    v_crew := public.sanitize_production_crew(v_prod->'crew');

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
      work_id, farsi_edition_id, director_fa, cast_fa, crew, venue, city,
      year_solar, year_gregorian, theater_group, festival,
      source_url, notes, is_premiere, submitted_by, is_verified, is_auto_hidden
    ) VALUES (
      v_work_id, v_edition_id, v_directors, v_cast_fa, v_crew, v_venue, v_city,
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
  WHEN insufficient_privilege THEN
    RETURN json_build_object('success', false, 'error', SQLERRM);
  WHEN OTHERS THEN
    RAISE WARNING 'create_staged_play failed: % (SQLSTATE %)', SQLERRM, SQLSTATE;
    RETURN json_build_object('success', false, 'error', 'خطای داخلی در ذخیرهٔ اطلاعات رخ داد. لطفاً دوباره تلاش کنید.');
END;
$function$;

REVOKE ALL ON FUNCTION public.create_staged_play(jsonb, jsonb) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.create_staged_play(jsonb, jsonb) FROM anon;
GRANT EXECUTE ON FUNCTION public.create_staged_play(jsonb, jsonb) TO authenticated, service_role;

-- 4d. update_staged_play_by_owner
CREATE OR REPLACE FUNCTION public.update_staged_play_by_owner (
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
  v_synopsis         text;
  v_old_tags         text[];
  v_new_tags         text[];
  v_tag_label        text;
  v_taxonomy_id      uuid;
BEGIN
  v_user_id := auth.uid();
  IF v_user_id IS NULL THEN
    RETURN json_build_object('success', false, 'error', 'برای ویرایش نمایشنامه ابتدا وارد حساب کاربری شوید.');
  END IF;

  IF public.is_user_suspended(v_user_id) THEN
    RETURN json_build_object('success', false, 'error', 'حساب کاربری شما موقتاً معلق شده است و امکان ثبت یا ویرایش ندارد.');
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

  IF v_ed.publication_status <> 'staged_unpublished' THEN
    RETURN json_build_object('success', false, 'error', 'این ویرایش فقط برای نمایشنامه‌های اجراشدهٔ منتشرنشده مجاز است.');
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
  IF char_length(v_title_fa) > 300 THEN
    RETURN json_build_object('success', false, 'error', 'عنوان نمایشنامه نمی‌تواند بیش از ۳۰۰ کاراکتر باشد.');
  END IF;

  IF p_play ? 'tags' AND jsonb_typeof(p_play->'tags') = 'array' THEN
    v_new_tags := COALESCE(
      ARRAY(SELECT DISTINCT btrim(x) FROM jsonb_array_elements_text(p_play->'tags') AS x WHERE btrim(x) <> '' ORDER BY btrim(x)),
      '{}'::text[]
    );
    IF COALESCE(array_length(v_new_tags, 1), 0) > 15 THEN
      RETURN json_build_object('success', false, 'error', 'حداکثر ۱۵ برچسب برای هر نمایشنامه مجاز است.');
    END IF;
    IF EXISTS (SELECT 1 FROM unnest(v_new_tags) AS t WHERE char_length(t) > 80) THEN
      RETURN json_build_object('success', false, 'error', 'طول هر برچسب نمی‌تواند بیش از ۸۰ کاراکتر باشد.');
    END IF;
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
  v_synopsis := CASE WHEN p_play ? 'synopsis' THEN NULLIF(btrim(COALESCE(p_play->>'synopsis', '')), '') ELSE v_ed.synopsis END;
  IF v_synopsis IS NOT NULL AND char_length(v_synopsis) > 5000 THEN
    RETURN json_build_object('success', false, 'error', 'خلاصه داستان نمی‌تواند بیش از ۵۰۰۰ کاراکتر باشد.');
  END IF;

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
    synopsis = v_synopsis
  WHERE id = p_edition_id;

  IF p_play ? 'tags' AND jsonb_typeof(p_play->'tags') = 'array' THEN
    SELECT COALESCE(array_agg(t.label_fa ORDER BY t.label_fa), '{}'::text[])
    INTO v_old_tags
    FROM public.edition_tags et
    INNER JOIN public.taxonomy t ON t.id = et.taxonomy_id
    WHERE et.farsi_edition_id = p_edition_id;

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
  IF v_playwrights IS DISTINCT FROM v_work.playwright_fa THEN
    INSERT INTO public.edit_history (edition_id, field_name, old_value, new_value, changed_by)
    VALUES (p_edition_id, 'playwright_fa', to_jsonb(v_work.playwright_fa), to_jsonb(v_playwrights), v_user_id);
  END IF;
  IF v_playwright_latin IS DISTINCT FROM COALESCE(v_work.playwright_latin, '{}'::text[]) THEN
    INSERT INTO public.edit_history (edition_id, field_name, old_value, new_value, changed_by)
    VALUES (p_edition_id, 'playwright_latin', to_jsonb(v_work.playwright_latin), to_jsonb(v_playwright_latin), v_user_id);
  END IF;
  IF v_source_lang IS DISTINCT FROM v_work.source_language THEN
    INSERT INTO public.edit_history (edition_id, field_name, old_value, new_value, changed_by)
    VALUES (p_edition_id, 'source_language', to_jsonb(v_work.source_language), to_jsonb(v_source_lang), v_user_id);
  END IF;
  IF v_orig_title IS DISTINCT FROM v_work.original_title THEN
    INSERT INTO public.edit_history (edition_id, field_name, old_value, new_value, changed_by)
    VALUES (p_edition_id, 'original_title', to_jsonb(v_work.original_title), to_jsonb(v_orig_title), v_user_id);
  END IF;
  IF v_title_en IS DISTINCT FROM v_work.title_en THEN
    INSERT INTO public.edit_history (edition_id, field_name, old_value, new_value, changed_by)
    VALUES (p_edition_id, 'title_en', to_jsonb(v_work.title_en), to_jsonb(v_title_en), v_user_id);
  END IF;
  IF v_translators IS DISTINCT FROM COALESCE(v_ed.translator_fa, '{}'::text[]) THEN
    INSERT INTO public.edit_history (edition_id, field_name, old_value, new_value, changed_by)
    VALUES (p_edition_id, 'translator_fa', to_jsonb(v_ed.translator_fa), to_jsonb(v_translators), v_user_id);
  END IF;
  IF v_translator_latin IS DISTINCT FROM COALESCE(v_ed.translator_latin, '{}'::text[]) THEN
    INSERT INTO public.edit_history (edition_id, field_name, old_value, new_value, changed_by)
    VALUES (p_edition_id, 'translator_latin', to_jsonb(v_ed.translator_latin), to_jsonb(v_translator_latin), v_user_id);
  END IF;
  IF v_orig_year IS DISTINCT FROM v_ed.original_year THEN
    INSERT INTO public.edit_history (edition_id, field_name, old_value, new_value, changed_by)
    VALUES (p_edition_id, 'original_year', to_jsonb(v_ed.original_year), to_jsonb(v_orig_year), v_user_id);
  END IF;
  IF v_cast_total IS DISTINCT FROM v_ed.cast_total THEN
    INSERT INTO public.edit_history (edition_id, field_name, old_value, new_value, changed_by)
    VALUES (p_edition_id, 'cast_total', to_jsonb(v_ed.cast_total), to_jsonb(v_cast_total), v_user_id);
  END IF;
  IF v_duration IS DISTINCT FROM v_ed.duration_minutes THEN
    INSERT INTO public.edit_history (edition_id, field_name, old_value, new_value, changed_by)
    VALUES (p_edition_id, 'duration_minutes', to_jsonb(v_ed.duration_minutes), to_jsonb(v_duration), v_user_id);
  END IF;
  IF v_synopsis IS DISTINCT FROM v_ed.synopsis THEN
    INSERT INTO public.edit_history (edition_id, field_name, old_value, new_value, changed_by)
    VALUES (p_edition_id, 'synopsis', to_jsonb(v_ed.synopsis), to_jsonb(v_synopsis), v_user_id);
  END IF;

  RETURN json_build_object('success', true, 'edition_id', p_edition_id);
EXCEPTION
  WHEN insufficient_privilege THEN
    RETURN json_build_object('success', false, 'error', SQLERRM);
  WHEN OTHERS THEN
    RAISE WARNING 'update_staged_play_by_owner failed: % (SQLSTATE %)', SQLERRM, SQLSTATE;
    RETURN json_build_object('success', false, 'error', 'خطای داخلی در ذخیرهٔ اطلاعات رخ داد. لطفاً دوباره تلاش کنید.');
END;
$function$;

REVOKE ALL ON FUNCTION public.update_staged_play_by_owner(uuid, jsonb) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.update_staged_play_by_owner(uuid, jsonb) FROM anon;
GRANT EXECUTE ON FUNCTION public.update_staged_play_by_owner(uuid, jsonb) TO authenticated, service_role;

-- 4e. add_staged_production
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
  v_cast_fa       text[];
  v_crew          jsonb;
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

  IF public.is_user_suspended(v_user_id) THEN
    RETURN json_build_object('success', false, 'error', 'حساب کاربری شما موقتاً معلق شده است و امکان ثبت یا ویرایش ندارد.');
  END IF;

  v_role := public.get_user_role();
  v_is_mod := v_role IN ('moderator'::public.user_role_enum, 'admin'::public.user_role_enum);

  IF NOT v_is_mod AND NOT public.is_email_confirmed() THEN
    RETURN json_build_object('success', false, 'error', 'برای افزودن اجرا، ابتدا ایمیل حساب کاربری خود را تأیید کنید.');
  END IF;

  IF NOT v_is_mod THEN
    PERFORM pg_advisory_xact_lock(
      hashtextextended('rate_limit:add_staged_production:user:' || v_user_id::text, 0)
    );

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

  IF p_production ? 'cast_fa' AND jsonb_typeof(p_production->'cast_fa') = 'array' THEN
    v_cast_fa := COALESCE(
      ARRAY(
        SELECT n
        FROM jsonb_array_elements_text(p_production->'cast_fa') AS x,
             LATERAL (SELECT COALESCE(public.normalize_farsi_text(x), '') AS n) s
        WHERE n <> ''
      ),
      '{}'::text[]
    );
  ELSE
    v_cast_fa := COALESCE(
      ARRAY(
        SELECT n
        FROM unnest(regexp_split_to_array(COALESCE(p_production->>'cast_fa', ''), '[,،]')) AS x,
             LATERAL (SELECT COALESCE(public.normalize_farsi_text(x), '') AS n) s
        WHERE n <> ''
      ),
      '{}'::text[]
    );
  END IF;

  v_crew := public.sanitize_production_crew(p_production->'crew');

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
    work_id, farsi_edition_id, director_fa, cast_fa, crew, venue, city,
    year_solar, year_gregorian, theater_group, festival,
    source_url, notes, is_premiere, submitted_by, is_verified, is_auto_hidden
  ) VALUES (
    v_edition.work_id, p_edition_id, v_directors, v_cast_fa, v_crew, v_venue, v_city,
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
  WHEN insufficient_privilege THEN
    RETURN json_build_object('success', false, 'error', SQLERRM);
  WHEN OTHERS THEN
    RAISE WARNING 'add_staged_production failed: % (SQLSTATE %)', SQLERRM, SQLSTATE;
    RETURN json_build_object('success', false, 'error', 'خطای داخلی در ذخیرهٔ اطلاعات رخ داد. لطفاً دوباره تلاش کنید.');
END;
$function$;

REVOKE ALL ON FUNCTION public.add_staged_production(uuid, jsonb) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.add_staged_production(uuid, jsonb) FROM anon;
GRANT EXECUTE ON FUNCTION public.add_staged_production(uuid, jsonb) TO authenticated, service_role;

-- 4f. update_production_direct
CREATE OR REPLACE FUNCTION public.update_production_direct (
  p_production_id uuid,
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
  v_existing      RECORD;
  v_directors     text[];
  v_cast_fa       text[];
  v_crew          jsonb;
  v_venue         text;
  v_city          text;
  v_year_solar    integer;
  v_year_greg     integer;
  v_theater_group text;
  v_festival      text;
  v_source_url    text;
  v_notes         text;
  v_is_premiere   boolean;
  v_old_summary   text;
  v_new_summary   text;
BEGIN
  v_user_id := auth.uid();
  IF v_user_id IS NULL THEN
    RETURN json_build_object('success', false, 'error', 'برای ویرایش اطلاعات اجرا، ابتدا وارد حساب کاربری شوید.');
  END IF;

  IF public.is_user_suspended(v_user_id) THEN
    RETURN json_build_object('success', false, 'error', 'حساب کاربری شما موقتاً معلق شده است و امکان ثبت یا ویرایش ندارد.');
  END IF;

  v_role := public.get_user_role();
  v_is_mod := v_role IN ('moderator'::public.user_role_enum, 'admin'::public.user_role_enum);

  SELECT *
  INTO v_existing
  FROM public.productions
  WHERE id = p_production_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN json_build_object('success', false, 'error', 'اجرای مورد نظر یافت نشد.');
  END IF;

  IF NOT v_is_mod THEN
    IF NOT public.is_email_confirmed() THEN
      RETURN json_build_object('success', false, 'error', 'برای ویرایش اجرا، ابتدا ایمیل حساب کاربری خود را تأیید کنید.');
    END IF;

    IF v_existing.submitted_by IS DISTINCT FROM v_user_id
       OR v_existing.is_verified = true
       OR COALESCE(v_existing.is_auto_hidden, false) = true
    THEN
      RETURN json_build_object('success', false, 'error', 'شما مجوز ویرایش مستقیم این اجرا را ندارید.');
    END IF;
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

  IF p_production ? 'cast_fa' AND jsonb_typeof(p_production->'cast_fa') = 'array' THEN
    v_cast_fa := COALESCE(
      ARRAY(
        SELECT n
        FROM jsonb_array_elements_text(p_production->'cast_fa') AS x,
             LATERAL (SELECT COALESCE(public.normalize_farsi_text(x), '') AS n) s
        WHERE n <> ''
      ),
      '{}'::text[]
    );
  ELSE
    v_cast_fa := COALESCE(
      ARRAY(
        SELECT n
        FROM unnest(regexp_split_to_array(COALESCE(p_production->>'cast_fa', ''), '[,،]')) AS x,
             LATERAL (SELECT COALESCE(public.normalize_farsi_text(x), '') AS n) s
        WHERE n <> ''
      ),
      '{}'::text[]
    );
  END IF;

  v_crew := public.sanitize_production_crew(p_production->'crew');

  v_venue := NULLIF(btrim(COALESCE(p_production->>'venue', '')), '');
  v_city := NULLIF(btrim(COALESCE(p_production->>'city', '')), '');
  IF NULLIF(btrim(COALESCE(p_production->>'year_solar', '')), '') IS NOT NULL THEN
    IF btrim(p_production->>'year_solar') !~ '^[0-9]{1,4}$' THEN
      RETURN json_build_object('success', false, 'error', 'سال اجرای شمسی نامعتبر است.');
    END IF;
    v_year_solar := btrim(p_production->>'year_solar')::integer;
  ELSE
    v_year_solar := NULL;
  END IF;

  IF NULLIF(btrim(COALESCE(p_production->>'year_gregorian', '')), '') IS NOT NULL THEN
    IF btrim(p_production->>'year_gregorian') !~ '^[0-9]{1,4}$' THEN
      RETURN json_build_object('success', false, 'error', 'سال اجرای میلادی نامعتبر است.');
    END IF;
    v_year_greg := btrim(p_production->>'year_gregorian')::integer;
  ELSE
    v_year_greg := NULL;
  END IF;

  v_theater_group := NULLIF(btrim(COALESCE(p_production->>'theater_group', '')), '');
  v_festival := NULLIF(btrim(COALESCE(p_production->>'festival', '')), '');
  v_source_url := NULLIF(btrim(COALESCE(p_production->>'source_url', '')), '');
  v_notes := NULLIF(btrim(COALESCE(p_production->>'notes', '')), '');

  IF v_venue IS NULL AND v_city IS NULL AND v_year_solar IS NULL THEN
    RETURN json_build_object('success', false, 'error', 'دست‌کم یکی از فیلدهای سالن، شهر یا سال اجرا باید وارد شود.');
  END IF;

  IF v_year_solar IS NOT NULL AND (v_year_solar < 1200 OR v_year_solar > 1500) THEN
    RETURN json_build_object('success', false, 'error', 'سال اجرای شمسی نامعتبر است.');
  END IF;

  IF v_year_greg IS NOT NULL AND (v_year_greg < 1800 OR v_year_greg > 2150) THEN
    RETURN json_build_object('success', false, 'error', 'سال اجرای میلادی نامعتبر است.');
  END IF;

  IF v_source_url IS NOT NULL AND v_source_url !~ '^https?://' THEN
    RETURN json_build_object('success', false, 'error', 'نشانی منبع اجرا باید با http:// یا https:// شروع شود.');
  END IF;

  IF v_is_mod AND (p_production ? 'is_premiere') THEN
    v_is_premiere := COALESCE((p_production->>'is_premiere')::boolean, v_existing.is_premiere);
  ELSE
    v_is_premiere := v_existing.is_premiere;
  END IF;

  IF v_is_mod AND v_is_premiere = true AND v_existing.is_premiere = false THEN
    UPDATE public.productions
    SET is_premiere = false
    WHERE farsi_edition_id = v_existing.farsi_edition_id
      AND id <> p_production_id
      AND is_premiere = true;
  END IF;

  v_old_summary := concat_ws(
    ' • ',
    NULLIF('کارگردان: ' || array_to_string(COALESCE(v_existing.director_fa, '{}'::text[]), '، '), 'کارگردان: '),
    v_existing.venue,
    v_existing.city,
    v_existing.year_solar::text,
    v_existing.theater_group,
    v_existing.festival
  );

  UPDATE public.productions
  SET
    director_fa = v_directors,
    cast_fa = v_cast_fa,
    crew = v_crew,
    venue = v_venue,
    city = v_city,
    year_solar = v_year_solar,
    year_gregorian = v_year_greg,
    theater_group = v_theater_group,
    festival = v_festival,
    source_url = v_source_url,
    notes = v_notes,
    is_premiere = v_is_premiere,
    is_verified = CASE WHEN v_is_mod THEN true ELSE is_verified END
  WHERE id = p_production_id;

  v_new_summary := concat_ws(
    ' • ',
    NULLIF('کارگردان: ' || array_to_string(v_directors, '، '), 'کارگردان: '),
    v_venue,
    v_city,
    v_year_solar::text,
    v_theater_group,
    v_festival
  );

  INSERT INTO public.edit_history (edition_id, field_name, old_value, new_value, changed_by)
  VALUES (
    v_existing.farsi_edition_id,
    'production',
    to_jsonb(COALESCE(NULLIF(v_old_summary, ''), '(خالی)')),
    to_jsonb(COALESCE(NULLIF(v_new_summary, ''), '(خالی)')),
    v_user_id
  );

  RETURN json_build_object(
    'success', true,
    'production_id', p_production_id,
    'edition_id', v_existing.farsi_edition_id
  );
EXCEPTION
  WHEN insufficient_privilege THEN
    RETURN json_build_object('success', false, 'error', SQLERRM);
  WHEN OTHERS THEN
    RETURN json_build_object('success', false, 'error', 'خطا در ذخیرهٔ تغییرات اجرا. لطفاً ورودی‌ها را بررسی کنید.');
END;
$function$;

REVOKE ALL ON FUNCTION public.update_production_direct(uuid, jsonb) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.update_production_direct(uuid, jsonb) FROM anon;
GRANT EXECUTE ON FUNCTION public.update_production_direct(uuid, jsonb) TO authenticated, service_role;

-- 4g. submit_borrow_request (suspension guard + contact_relay_paused kill switch + advisory lock)
CREATE OR REPLACE FUNCTION public.submit_borrow_request(
  p_holder_ref_id uuid,
  p_message text,
  p_requester_name text,
  p_requester_group text DEFAULT NULL,
  p_requester_contact text DEFAULT NULL
)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_user_id uuid;
  v_entry public.user_library_entries%ROWTYPE;
  v_holder_name text;
  v_holder_norm text;
  v_req_name text;
  v_msg text;
  v_recent_count integer;
  v_request_id uuid;
BEGIN
  v_user_id := auth.uid();
  IF v_user_id IS NULL THEN
    RETURN json_build_object('success', false, 'error', 'برای ارسال درخواست امانت باید وارد حساب کاربری شوید.');
  END IF;

  IF public.is_user_suspended(v_user_id) THEN
    RETURN json_build_object('success', false, 'error', 'حساب کاربری شما موقتاً معلق شده است و امکان ارسال درخواست امانت ندارد.');
  END IF;

  IF public._get_app_setting_bool('contact_relay_paused', false)
     AND public.get_user_role() <> 'admin'::public.user_role_enum THEN
    RETURN json_build_object('success', false, 'error', 'سرویس ارتباط امن و درخواست امانت موقتاً متوقف شده است. لطفاً بعداً دوباره تلاش کنید.');
  END IF;

  IF NOT public.is_email_confirmed() THEN
    RETURN json_build_object('success', false, 'error', 'برای ارسال درخواست امانت ابتدا ایمیل خود را تأیید کنید.');
  END IF;

  IF p_holder_ref_id IS NULL THEN
    RETURN json_build_object('success', false, 'error', 'دارندهٔ نسخه انتخاب نشده است.');
  END IF;

  v_req_name := btrim(COALESCE(public.normalize_farsi_text(p_requester_name), ''));
  v_msg := btrim(COALESCE(p_message, ''));

  IF char_length(v_req_name) < 2 THEN
    RETURN json_build_object('success', false, 'error', 'لطفاً نام خود را وارد کنید.');
  END IF;

  IF char_length(v_msg) < 10 OR char_length(v_msg) > 2000 THEN
    RETURN json_build_object('success', false, 'error', 'متن پیام باید بین ۱۰ تا ۲۰۰۰ کاراکتر باشد.');
  END IF;

  SELECT *
  INTO v_entry
  FROM public.user_library_entries
  WHERE id = p_holder_ref_id
  FOR SHARE;

  IF NOT FOUND
     OR COALESCE(v_entry.is_owned, false) = false
     OR v_entry.lending_status <> 'available'
     OR NOT public.is_edition_publicly_visible(v_entry.edition_id) THEN
    RETURN json_build_object('success', false, 'error', 'این نسخه در حال حاضر برای امانت در دسترس نیست.');
  END IF;

  IF v_entry.user_id = v_user_id THEN
    RETURN json_build_object('success', false, 'error', 'نمی‌توانید به حساب کاربری خودتان درخواست امانت ارسال کنید.');
  END IF;

  PERFORM pg_advisory_xact_lock(
    hashtextextended('rate_limit:contact_request:user:' || v_user_id::text, 0)
  );

  SELECT COUNT(*) INTO v_recent_count
  FROM public.person_contact_requests
  WHERE requester_user_id = v_user_id
    AND created_at > now() - INTERVAL '24 hours';

  IF v_recent_count >= 5 THEN
    RETURN json_build_object('success', false, 'error', 'سقف ارسال درخواست تماس و امانت در ۲۴ ساعت گذشته تکمیل شده است.');
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.person_contact_requests
    WHERE requester_user_id = v_user_id
      AND target_user_id = v_entry.user_id
      AND edition_id = v_entry.edition_id
      AND subject_type = 'borrow_copy'
      AND status = 'pending'
  ) THEN
    RETURN json_build_object('success', false, 'error', 'شما هم‌اکنون یک درخواست امانت در انتظار پاسخ برای این نسخه دارید.');
  END IF;

  SELECT COALESCE(NULLIF(btrim(up.display_name), ''), 'دارندهٔ نسخه')
  INTO v_holder_name
  FROM public.user_profiles up
  WHERE up.user_id = v_entry.user_id;

  IF v_holder_name IS NULL OR btrim(v_holder_name) = '' THEN
    v_holder_name := 'دارندهٔ نسخه';
  END IF;

  v_holder_norm := public.normalize_farsi_text(v_holder_name);

  INSERT INTO public.person_contact_requests (
    requester_user_id,
    target_user_id,
    person_name,
    person_name_norm,
    person_role,
    edition_id,
    subject_type,
    requester_name,
    requester_group,
    requester_contact,
    message
  )
  VALUES (
    v_user_id,
    v_entry.user_id,
    v_holder_name,
    v_holder_norm,
    'holder',
    v_entry.edition_id,
    'borrow_copy',
    v_req_name,
    NULLIF(btrim(COALESCE(p_requester_group, '')), ''),
    NULLIF(btrim(COALESCE(p_requester_contact, '')), ''),
    v_msg
  )
  RETURNING id INTO v_request_id;

  RETURN json_build_object('success', true, 'request_id', v_request_id);
END;
$function$;

REVOKE ALL ON FUNCTION public.submit_borrow_request(uuid, text, text, text, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.submit_borrow_request(uuid, text, text, text, text) FROM anon;
GRANT EXECUTE ON FUNCTION public.submit_borrow_request(uuid, text, text, text, text) TO authenticated, service_role;

-- 4h. submit_person_claim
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

  IF public.is_user_suspended(v_user_id) THEN
    RETURN json_build_object('success', false, 'error', 'حساب کاربری شما موقتاً معلق شده است و امکان ثبت درخواست اتصال ندارد.');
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

  SELECT COUNT(*) INTO v_recent_count
  FROM public.person_profile_claims
  WHERE user_id = v_user_id
    AND created_at > now() - INTERVAL '24 hours';
  IF v_recent_count >= 5 THEN
    RETURN json_build_object('success', false, 'error', 'تعداد درخواست‌های شما در ۲۴ ساعت گذشته به سقف مجاز رسیده است.');
  END IF;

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

-- 4i. submit_person_profile_suggestion
CREATE OR REPLACE FUNCTION public.submit_person_profile_suggestion (
  p_person_name text,
  p_proposed jsonb,
  p_note text DEFAULT NULL
)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_user_id       uuid;
  v_clean_name    text;
  v_norm          text;
  v_recent_count  integer;
  v_bio           text;
  v_birth         text;
  v_death         text;
  v_nat           text;
  v_latin         text;
  v_wiki          text;
  v_web           text;
  v_awards        text;
  v_note          text;
  v_aliases       text[] := '{}'::text[];
  v_links         jsonb := '[]'::jsonb;
  v_link_item     jsonb;
  v_link_label    text;
  v_link_url      text;
  v_current       jsonb;
  v_sub_id        uuid;
BEGIN
  v_user_id := auth.uid();
  IF v_user_id IS NULL THEN
    RETURN json_build_object('success', false, 'error', 'برای ثبت پیشنهاد ویرایش ابتدا وارد حساب کاربری شوید.');
  END IF;

  IF public.is_user_suspended(v_user_id) THEN
    RETURN json_build_object('success', false, 'error', 'حساب کاربری شما موقتاً معلق شده است و امکان ثبت پیشنهاد ویرایش ندارد.');
  END IF;

  IF NOT public.is_email_confirmed() THEN
    RETURN json_build_object('success', false, 'error', 'برای ثبت پیشنهاد ویرایش ابتدا ایمیل حساب کاربری را تأیید کنید.');
  END IF;

  v_clean_name := NULLIF(btrim(COALESCE(p_person_name, '')), '');
  v_norm := public.normalize_farsi_text(COALESCE(v_clean_name, ''));
  IF v_clean_name IS NULL OR v_norm IS NULL OR v_norm = '' THEN
    RETURN json_build_object('success', false, 'error', 'نام پدیدآورنده نامعتبر است.');
  END IF;

  IF p_proposed IS NULL OR jsonb_typeof(p_proposed) <> 'object' THEN
    RETURN json_build_object('success', false, 'error', 'اطلاعات پیشنهادی نامعتبر است.');
  END IF;

  SELECT COUNT(*) INTO v_recent_count
  FROM public.pending_submissions
  WHERE submitted_by = v_user_id
    AND action_type = 'edit_suggestion'::public.action_type_enum
    AND field_name = 'person_profile'
    AND submitted_at >= NOW() - INTERVAL '24 hours';

  IF v_recent_count >= 15 THEN
    RETURN json_build_object('success', false, 'error', 'سقف روزانهٔ ثبت پیشنهاد ویرایش مشخصات پدیدآورندگان تکمیل شده است.');
  END IF;

  v_bio := NULLIF(btrim(COALESCE(p_proposed->>'bio', '')), '');
  v_birth := NULLIF(btrim(COALESCE(p_proposed->>'birth_year', '')), '');
  v_death := NULLIF(btrim(COALESCE(p_proposed->>'death_year', '')), '');
  v_nat := NULLIF(btrim(COALESCE(p_proposed->>'nationality', '')), '');
  v_latin := NULLIF(btrim(COALESCE(p_proposed->>'latin_name', '')), '');
  v_wiki := NULLIF(btrim(COALESCE(p_proposed->>'wikipedia_url', '')), '');
  v_web := NULLIF(btrim(COALESCE(p_proposed->>'website_url', '')), '');
  v_awards := NULLIF(btrim(COALESCE(p_proposed->>'awards', '')), '');
  v_note := NULLIF(btrim(COALESCE(p_note, '')), '');

  IF v_bio IS NOT NULL AND char_length(v_bio) > 5000 THEN
    RETURN json_build_object('success', false, 'error', 'متن زندگینامه نباید بیش از ۵۰۰۰ کاراکتر باشد.');
  END IF;
  IF v_awards IS NOT NULL AND char_length(v_awards) > 2000 THEN
    RETURN json_build_object('success', false, 'error', 'متن جوایز و افتخارات نباید بیش از ۲۰۰۰ کاراکتر باشد.');
  END IF;
  IF v_note IS NOT NULL AND char_length(v_note) > 600 THEN
    RETURN json_build_object('success', false, 'error', 'توضیح پیشنهاد نباید بیش از ۶۰۰ کاراکتر باشد.');
  END IF;
  IF v_wiki IS NOT NULL AND v_wiki !~ '^https?://' THEN
    RETURN json_build_object('success', false, 'error', 'نشانی ویکی‌پدیا باید با http:// یا https:// شروع شود.');
  END IF;
  IF v_web IS NOT NULL AND v_web !~ '^https?://' THEN
    RETURN json_build_object('success', false, 'error', 'نشانی وب‌سایت باید با http:// یا https:// شروع شود.');
  END IF;

  IF p_proposed ? 'aliases' AND jsonb_typeof(p_proposed->'aliases') = 'array' THEN
    SELECT COALESCE(
      ARRAY(
        SELECT alias_val
        FROM (
          SELECT DISTINCT ON (public.normalize_farsi_text(btrim(a)))
            btrim(a) AS alias_val,
            ord
          FROM jsonb_array_elements_text(p_proposed->'aliases') WITH ORDINALITY AS t(a, ord)
          WHERE NULLIF(btrim(COALESCE(a, '')), '') IS NOT NULL
            AND char_length(btrim(a)) <= 120
            AND public.normalize_farsi_text(btrim(a)) <> ''
            AND public.normalize_farsi_text(btrim(a)) <> v_norm
          ORDER BY public.normalize_farsi_text(btrim(a)), ord
        ) dedup
        ORDER BY ord
        LIMIT 20
      ),
      '{}'::text[]
    ) INTO v_aliases;
  END IF;

  IF p_proposed ? 'social_links' AND jsonb_typeof(p_proposed->'social_links') = 'array' THEN
    FOR v_link_item IN
      SELECT elem FROM jsonb_array_elements(p_proposed->'social_links') WITH ORDINALITY AS t(elem, ord)
      WHERE ord <= 8
    LOOP
      IF jsonb_typeof(v_link_item) <> 'object' THEN
        CONTINUE;
      END IF;
      v_link_label := NULLIF(btrim(COALESCE(v_link_item->>'label', '')), '');
      v_link_url := NULLIF(btrim(COALESCE(v_link_item->>'url', '')), '');
      IF v_link_url IS NULL THEN
        CONTINUE;
      END IF;
      IF v_link_url !~ '^https?://' THEN
        RETURN json_build_object('success', false, 'error', 'همهٔ پیوندها باید با http:// یا https:// شروع شوند.');
      END IF;
      IF char_length(v_link_url) > 500 THEN
        RETURN json_build_object('success', false, 'error', 'نشانی یکی از پیوندها بیش از حد طولانی است.');
      END IF;
      v_links := v_links || jsonb_build_array(
        jsonb_build_object('label', left(COALESCE(v_link_label, 'پیوند'), 60), 'url', v_link_url)
      );
    END LOOP;
  END IF;

  SELECT jsonb_build_object(
    'bio', pp.bio,
    'birth_year', pp.birth_year,
    'death_year', pp.death_year,
    'nationality', pp.nationality,
    'latin_name', pp.latin_name,
    'wikipedia_url', pp.wikipedia_url,
    'website_url', pp.website_url,
    'aliases', COALESCE(to_jsonb(pp.aliases), '[]'::jsonb),
    'awards', pp.awards,
    'social_links', COALESCE(pp.social_links, '[]'::jsonb)
  )
  INTO v_current
  FROM public.person_profiles pp
  WHERE pp.person_name_norm = v_norm
  ORDER BY CASE pp.role WHEN 'unified' THEN 1 ELSE 2 END, pp.updated_at DESC
  LIMIT 1;

  INSERT INTO public.pending_submissions (
    action_type,
    edition_id,
    field_name,
    payload,
    submitted_by,
    status
  )
  VALUES (
    'edit_suggestion'::public.action_type_enum,
    NULL,
    'person_profile',
    jsonb_build_object(
      'submission_kind', 'person_profile_edit',
      'person_name', v_clean_name,
      'person_name_norm', v_norm,
      'field_label', 'مشخصات پدیدآورنده',
      'current', COALESCE(v_current, '{}'::jsonb),
      'proposed', jsonb_build_object(
        'bio', v_bio,
        'birth_year', v_birth,
        'death_year', v_death,
        'nationality', v_nat,
        'latin_name', v_latin,
        'wikipedia_url', v_wiki,
        'website_url', v_web,
        'aliases', to_jsonb(v_aliases),
        'awards', v_awards,
        'social_links', v_links
      ),
      'note', v_note
    ),
    v_user_id,
    'pending'::public.submission_status_enum
  )
  RETURNING id INTO v_sub_id;

  RETURN json_build_object(
    'success', true,
    'submission_id', v_sub_id,
    'person_name', v_clean_name
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.submit_person_profile_suggestion(text, jsonb, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.submit_person_profile_suggestion(text, jsonb, text) FROM anon;
GRANT EXECUTE ON FUNCTION public.submit_person_profile_suggestion(text, jsonb, text) TO authenticated, service_role;

-- ────────────────────────────────────────────────────────────────────────────
-- 5. Column-scoped SELECT grants to prevent anonymous account UUID disclosure
--    (app_settings.updated_by, productions.submitted_by,
--     person_profiles.updated_by, publisher_profiles.updated_by,
--     curated_lists.created_by, curated_list_items.added_by)
-- ────────────────────────────────────────────────────────────────────────────

-- 5a. app_settings: omit updated_by from direct table reads for anon & authenticated
--     (admins inspect updated_by via SECURITY DEFINER public.admin_get_settings()).
REVOKE SELECT ON TABLE public.app_settings FROM anon, authenticated;
GRANT SELECT (
  key,
  value,
  is_public,
  description,
  updated_at
) ON TABLE public.app_settings TO anon, authenticated;

-- 5b. productions: omit submitted_by from anonymous direct table reads
REVOKE SELECT ON TABLE public.productions FROM anon;
GRANT SELECT (
  id,
  work_id,
  farsi_edition_id,
  director_fa,
  cast_fa,
  crew,
  venue,
  city,
  year_solar,
  year_gregorian,
  theater_group,
  festival,
  source_url,
  notes,
  is_premiere,
  is_verified,
  is_auto_hidden,
  created_at,
  updated_at
) ON TABLE public.productions TO anon;

-- 5c. person_profiles: omit updated_by from anonymous direct table reads
REVOKE SELECT ON TABLE public.person_profiles FROM anon;
GRANT SELECT (
  id,
  person_name,
  person_name_norm,
  role,
  bio,
  birth_year,
  death_year,
  nationality,
  latin_name,
  aliases,
  awards,
  social_links,
  wikipedia_url,
  website_url,
  updated_at
) ON TABLE public.person_profiles TO anon;

-- 5d. publisher_profiles: omit updated_by from anonymous direct table reads
REVOKE SELECT ON TABLE public.publisher_profiles FROM anon;
GRANT SELECT (
  id,
  publisher_name,
  publisher_name_norm,
  description,
  city,
  founded_year,
  website_url,
  updated_at
) ON TABLE public.publisher_profiles TO anon;

-- 5e. curated_lists & curated_list_items: omit created_by & added_by from anon
REVOKE SELECT ON TABLE public.curated_lists FROM anon;
GRANT SELECT (
  id,
  slug,
  title,
  subtitle,
  description,
  category,
  list_type,
  owner_type,
  filter_params,
  is_published,
  is_featured,
  display_order,
  created_at,
  updated_at
) ON TABLE public.curated_lists TO anon;

REVOKE SELECT ON TABLE public.curated_list_items FROM anon;
GRANT SELECT (
  id,
  list_id,
  edition_id,
  position,
  curator_note,
  created_at
) ON TABLE public.curated_list_items TO anon;
