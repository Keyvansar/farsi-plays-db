-- ════════════════════════════════════════════════════════════════════════════
-- Migration: Audit Security & Contact Relay Hardening
--
-- 1. HIGH #1: Fix SECURITY DEFINER rate-limit bypass in
--    `public.enforce_submission_rate_limit()` (replace `current_user` check
--    with JWT claims / `auth.role() = 'service_role'` so anonymous guests and
--    contributors cannot bypass the 40-insert, 64 KB payload, or flag caps).
-- 2. HIGH #2: Prevent non-moderator/admin users from rewriting a shared work's
--    `written_year`, `written_year_calendar`, or `written_year_ce` via an
--    early-firing BEFORE UPDATE trigger (`aaa_guard_shared_work_year`).
-- 3. P2 Relay Reliability: Add explicit notification delivery state columns on
--    `public.person_contact_requests` (`pending`, `sending`, `sent`, `failed`)
--    plus provider ID, attempt count, and sanitized last error for idempotent
--    email delivery and safe reconciliation.
-- 4. Smaller Security: Harden user-facing publishing/owner RPCs
--    (`create_unproduced_play`, `update_unproduced_play_by_owner`,
--    `create_staged_play`, `update_staged_play_by_owner`,
--    `add_staged_production`, `report_edition_flag`) with explicit title length
--    (<= 300 chars) and tag count (<= 15 tags) limits and sanitized error
--    messages (logging raw SQLERRM server-side only).
-- ════════════════════════════════════════════════════════════════════════════

-- ────────────────────────────────────────────────────────────────────────────
-- 1. HIGH #1: Fix enforce_submission_rate_limit() SECURITY DEFINER exemption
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
  -- NOTE: Inside a SECURITY DEFINER trigger, `current_user` is always the
  -- function owner (`postgres`), so gating on `current_user` previously
  -- exempted every caller. Always check JWT context / `auth.role()` instead.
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
      -- Anonymous guest burst protection (allows multi-field merge edits up to ~18 fields)
      -- Follow-up note: because anonymous traffic shares a single bucket, adding
      -- Cloudflare Turnstile / CAPTCHA or per-IP Edge Function relay is recommended
      -- if anonymous spam attempts occur in production.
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
      SELECT COUNT(*) INTO v_recent_count
      FROM public.flags
      WHERE user_id = NEW.user_id
        AND created_at >= NOW() - INTERVAL '10 minutes';

      IF v_recent_count >= 15 THEN
        RAISE EXCEPTION 'Too many reports submitted. Please wait a few minutes before trying again.'
          USING ERRCODE = 'P0001';
      END IF;
    ELSE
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

DROP TRIGGER IF EXISTS trg_pending_submissions_rate_limit ON public.pending_submissions;
CREATE TRIGGER trg_pending_submissions_rate_limit
  BEFORE INSERT ON public.pending_submissions
  FOR EACH ROW
  EXECUTE FUNCTION public.enforce_submission_rate_limit();

DROP TRIGGER IF EXISTS trg_flags_rate_limit ON public.flags;
CREATE TRIGGER trg_flags_rate_limit
  BEFORE INSERT ON public.flags
  FOR EACH ROW
  EXECUTE FUNCTION public.enforce_submission_rate_limit();

-- ────────────────────────────────────────────────────────────────────────────
-- 2. HIGH #2: Prevent non-moderator/admin edits from rewriting shared work year
-- ────────────────────────────────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION public.guard_shared_work_year()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
  IF auth.uid() IS NOT NULL
     AND COALESCE(public.get_user_role()::text, '') NOT IN ('moderator', 'admin')
     AND (
       NEW.written_year IS DISTINCT FROM OLD.written_year
       OR NEW.written_year_calendar IS DISTINCT FROM OLD.written_year_calendar
       OR NEW.written_year_ce IS DISTINCT FROM OLD.written_year_ce
     )
     AND (SELECT COUNT(*) FROM public.farsi_editions WHERE work_id = OLD.id) > 1
  THEN
    NEW.written_year := OLD.written_year;
    NEW.written_year_calendar := OLD.written_year_calendar;
    NEW.written_year_ce := OLD.written_year_ce;
  END IF;
  RETURN NEW;
END;
$function$;

DROP TRIGGER IF EXISTS aaa_guard_shared_work_year ON public.works;
CREATE TRIGGER aaa_guard_shared_work_year
  BEFORE UPDATE ON public.works
  FOR EACH ROW
  EXECUTE FUNCTION public.guard_shared_work_year();

-- ────────────────────────────────────────────────────────────────────────────
-- 3. P2 Relay Reliability: Explicit notification delivery state columns
-- ────────────────────────────────────────────────────────────────────────────

ALTER TABLE public.person_contact_requests
  ADD COLUMN IF NOT EXISTS email_notification_status text NOT NULL DEFAULT 'pending',
  ADD COLUMN IF NOT EXISTS email_notification_provider_id text,
  ADD COLUMN IF NOT EXISTS email_notification_attempts integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS email_notification_last_error text,
  ADD COLUMN IF NOT EXISTS email_notification_updated_at timestamptz;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conrelid = 'public.person_contact_requests'::regclass
      AND conname = 'person_contact_requests_email_notification_status_check'
  ) THEN
    ALTER TABLE public.person_contact_requests
      ADD CONSTRAINT person_contact_requests_email_notification_status_check
      CHECK (email_notification_status IN ('pending', 'sending', 'sent', 'failed'));
  END IF;
END $$;

UPDATE public.person_contact_requests
SET email_notification_status = 'sent',
    email_notification_updated_at = COALESCE(email_notification_updated_at, email_notified_at)
WHERE email_notified_at IS NOT NULL
  AND email_notification_status = 'pending';

CREATE INDEX IF NOT EXISTS idx_person_contact_requests_notification_reconcile
  ON public.person_contact_requests (email_notification_status, email_notification_updated_at)
  WHERE email_notification_status IN ('sending', 'failed');

-- ────────────────────────────────────────────────────────────────────────────
-- 4. Smaller Security: Hardened publishing/owner RPCs (bounds + sanitized errors)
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
    RAISE WARNING 'update_unproduced_play_by_owner failed: % (SQLSTATE %)', SQLERRM, SQLSTATE;
    RETURN json_build_object('success', false, 'error', 'خطای داخلی در ذخیرهٔ اطلاعات رخ داد. لطفاً دوباره تلاش کنید.');
END;
$function$;

REVOKE ALL ON FUNCTION public.update_unproduced_play_by_owner(uuid, jsonb) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.update_unproduced_play_by_owner(uuid, jsonb) FROM anon;
GRANT EXECUTE ON FUNCTION public.update_unproduced_play_by_owner(uuid, jsonb) TO authenticated, service_role;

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
  WHEN OTHERS THEN
    RAISE WARNING 'update_staged_play_by_owner failed: % (SQLSTATE %)', SQLERRM, SQLSTATE;
    RETURN json_build_object('success', false, 'error', 'خطای داخلی در ذخیرهٔ اطلاعات رخ داد. لطفاً دوباره تلاش کنید.');
END;
$function$;

REVOKE ALL ON FUNCTION public.update_staged_play_by_owner(uuid, jsonb) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.update_staged_play_by_owner(uuid, jsonb) FROM anon;
GRANT EXECUTE ON FUNCTION public.update_staged_play_by_owner(uuid, jsonb) TO authenticated, service_role;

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
  WHEN OTHERS THEN
    RAISE WARNING 'add_staged_production failed: % (SQLSTATE %)', SQLERRM, SQLSTATE;
    RETURN json_build_object('success', false, 'error', 'خطای داخلی در ذخیرهٔ اطلاعات رخ داد. لطفاً دوباره تلاش کنید.');
END;
$function$;

REVOKE ALL ON FUNCTION public.add_staged_production(uuid, jsonb) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.add_staged_production(uuid, jsonb) FROM anon;
GRANT EXECUTE ON FUNCTION public.add_staged_production(uuid, jsonb) TO authenticated, service_role;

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

  IF p_description IS NOT NULL AND char_length(p_description) > 2000 THEN
    RETURN json_build_object('success', false, 'error', 'توضیحات گزارش نمی‌تواند بیش از ۲۰۰۰ کاراکتر باشد.');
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
    RAISE WARNING 'report_edition_flag failed: % (SQLSTATE %)', SQLERRM, SQLSTATE;
    RETURN json_build_object('success', false, 'error', 'خطای داخلی در ثبت گزارش رخ داد. لطفاً دوباره تلاش کنید.');
END;
$function$;

REVOKE ALL ON FUNCTION public.report_edition_flag(uuid, text, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.report_edition_flag(uuid, text, text) FROM anon;
GRANT EXECUTE ON FUNCTION public.report_edition_flag(uuid, text, text) TO authenticated, service_role;
