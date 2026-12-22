-- ════════════════════════════════════════════════════════════════════════════
-- Migration: Concurrency-Safe Rate Limiting via Transaction Advisory Locks
--
-- Second Audit P2 Hardening:
-- Previously, `enforce_submission_rate_limit()`, `create_unproduced_play()`,
-- and `create_staged_play()` performed unlocked `SELECT COUNT(*)` checks
-- before inserting rows. Concurrent parallel requests arriving before any
-- sibling transaction committed could all observe the same count (e.g. 29)
-- and bypass the 30/40/15/5 thresholds.
--
-- This migration serializes each rate-limit bucket using PostgreSQL
-- transaction-scoped 64-bit advisory locks (`pg_advisory_xact_lock` with
-- `hashtextextended`), matching the pattern proven in
-- `check_contact_notify_throttle()`. Locks automatically release on COMMIT
-- or ROLLBACK and acquire at most one bucket key per transaction (zero
-- lock-ordering deadlock risk).
-- ════════════════════════════════════════════════════════════════════════════

-- ────────────────────────────────────────────────────────────────────────────
-- 1. Concurrency-safe `public.enforce_submission_rate_limit()`
-- ────────────────────────────────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION public.enforce_submission_rate_limit()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_recent_count integer;
  v_dup_exists boolean;
BEGIN
  -- Exempt direct DB/migration connections (no PostgREST JWT context),
  -- service_role API calls, and authenticated moderators/admins.
  IF (COALESCE(current_setting('request.jwt.claims', true), '') = '' OR auth.role() = 'service_role')
     OR public.get_user_role() IN ('moderator'::public.user_role_enum, 'admin'::public.user_role_enum)
  THEN
    RETURN NEW;
  END IF;

  IF TG_TABLE_NAME = 'pending_submissions' THEN
    -- Cap JSONB payload size to 64 KB to prevent storage exhaustion
    IF pg_column_size(NEW.payload) > 65536 THEN
      RAISE EXCEPTION 'Submission payload exceeds maximum allowed size.'
        USING ERRCODE = 'P0001';
    END IF;

    IF NEW.submitted_by IS NOT NULL THEN
      -- Serialize concurrent submission checks for this authenticated user
      PERFORM pg_advisory_xact_lock(
        hashtextextended('rate_limit:pending_submissions:user:' || NEW.submitted_by::text, 0)
      );

      SELECT COUNT(*) INTO v_recent_count
      FROM public.pending_submissions
      WHERE submitted_by = NEW.submitted_by
        AND submitted_at >= NOW() - INTERVAL '10 minutes';

      IF v_recent_count >= 30 THEN
        RAISE EXCEPTION 'Too many submissions. Please wait a few minutes before trying again.'
          USING ERRCODE = 'P0001';
      END IF;

      SELECT EXISTS (
        SELECT 1
        FROM public.pending_submissions
        WHERE submitted_by = NEW.submitted_by
          AND action_type = NEW.action_type
          AND edition_id IS NOT DISTINCT FROM NEW.edition_id
          AND field_name IS NOT DISTINCT FROM NEW.field_name
          AND payload = NEW.payload
          AND submitted_at >= NOW() - INTERVAL '60 seconds'
      ) INTO v_dup_exists;

      IF v_dup_exists THEN
        RAISE EXCEPTION 'Duplicate submission detected. Please wait before resubmitting.'
          USING ERRCODE = 'P0001';
      END IF;
    ELSE
      -- Serialize concurrent guest submissions on the shared anonymous bucket
      PERFORM pg_advisory_xact_lock(
        hashtextextended('rate_limit:pending_submissions:guest', 0)
      );

      SELECT COUNT(*) INTO v_recent_count
      FROM public.pending_submissions
      WHERE submitted_by IS NULL
        AND submitted_at >= NOW() - INTERVAL '5 minutes';

      IF v_recent_count >= 40 THEN
        RAISE EXCEPTION 'Too many guest submissions right now. Please wait a moment or sign in.'
          USING ERRCODE = 'P0001';
      END IF;

      SELECT EXISTS (
        SELECT 1
        FROM public.pending_submissions
        WHERE submitted_by IS NULL
          AND action_type = NEW.action_type
          AND edition_id IS NOT DISTINCT FROM NEW.edition_id
          AND field_name IS NOT DISTINCT FROM NEW.field_name
          AND payload = NEW.payload
          AND submitted_at >= NOW() - INTERVAL '60 seconds'
      ) INTO v_dup_exists;

      IF v_dup_exists THEN
        RAISE EXCEPTION 'Duplicate submission detected. Please wait before resubmitting.'
          USING ERRCODE = 'P0001';
      END IF;
    END IF;

  ELSIF TG_TABLE_NAME = 'flags' THEN
    IF NEW.user_id IS NOT NULL THEN
      PERFORM pg_advisory_xact_lock(
        hashtextextended('rate_limit:flags:user:' || NEW.user_id::text, 0)
      );

      SELECT COUNT(*) INTO v_recent_count
      FROM public.flags
      WHERE user_id = NEW.user_id
        AND created_at >= NOW() - INTERVAL '10 minutes';

      IF v_recent_count >= 15 THEN
        RAISE EXCEPTION 'Too many reports submitted. Please wait a few minutes before trying again.'
          USING ERRCODE = 'P0001';
      END IF;
    ELSE
      PERFORM pg_advisory_xact_lock(
        hashtextextended('rate_limit:flags:guest', 0)
      );

      SELECT COUNT(*) INTO v_recent_count
      FROM public.flags
      WHERE user_id IS NULL
        AND created_at >= NOW() - INTERVAL '5 minutes';

      IF v_recent_count >= 20 THEN
        RAISE EXCEPTION 'Too many guest reports right now. Please wait a moment or sign in.'
          USING ERRCODE = 'P0001';
      END IF;

      SELECT EXISTS (
        SELECT 1
        FROM public.flags
        WHERE user_id IS NULL
          AND edition_id = NEW.edition_id
          AND flag_type IS NOT DISTINCT FROM NEW.flag_type
          AND description IS NOT DISTINCT FROM NEW.description
          AND created_at >= NOW() - INTERVAL '60 seconds'
      ) INTO v_dup_exists;

      IF v_dup_exists THEN
        RAISE EXCEPTION 'Duplicate report detected. Please wait before resubmitting.'
          USING ERRCODE = 'P0001';
      END IF;
    END IF;
  END IF;

  RETURN NEW;
END;
$function$;

-- ────────────────────────────────────────────────────────────────────────────
-- 2. Concurrency-safe `public.create_unproduced_play()`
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
  v_tags             text[];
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
  WHEN OTHERS THEN
    RAISE WARNING 'create_unproduced_play failed: % (SQLSTATE %)', SQLERRM, SQLSTATE;
    RETURN json_build_object('success', false, 'error', 'خطای داخلی در ذخیرهٔ اطلاعات رخ داد. لطفاً دوباره تلاش کنید.');
END;
$function$;

REVOKE ALL ON FUNCTION public.create_unproduced_play(jsonb) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.create_unproduced_play(jsonb) FROM anon;
GRANT EXECUTE ON FUNCTION public.create_unproduced_play(jsonb) TO authenticated, service_role;

-- ────────────────────────────────────────────────────────────────────────────
-- 3. Concurrency-safe `public.create_staged_play()`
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
  WHEN OTHERS THEN
    RAISE WARNING 'create_staged_play failed: % (SQLSTATE %)', SQLERRM, SQLSTATE;
    RETURN json_build_object('success', false, 'error', 'خطای داخلی در ذخیرهٔ اطلاعات رخ داد. لطفاً دوباره تلاش کنید.');
END;
$function$;

REVOKE ALL ON FUNCTION public.create_staged_play(jsonb, jsonb) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.create_staged_play(jsonb, jsonb) FROM anon;
GRANT EXECUTE ON FUNCTION public.create_staged_play(jsonb, jsonb) TO authenticated, service_role;
