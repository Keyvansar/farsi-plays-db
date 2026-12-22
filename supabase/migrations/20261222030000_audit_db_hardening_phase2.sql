-- ════════════════════════════════════════════════════════════════════════════
-- Migration: Third-Audit Database Security & Visibility Hardening
--
-- Addresses four verified database findings:
--   1. S3 (Books visibility): Delegate "Books are publicly viewable" RLS policy
--      to `public.is_edition_publicly_visible(fe.id)` instead of `fe.is_verified = true`,
--      so auto-hidden editions no longer keep their parent book visible.
--   2. S2 (Sybil-resistant auto-hide): In `public.report_edition_flag()`, still
--      record every email-confirmed user's open flag for moderator review, but
--      require >= 3 distinct *established* accounts (moderator/admin OR
--      email-confirmed accounts created at least 24 hours ago) to trigger
--      automatic hiding of unverified staged/unproduced plays.
--   3. S4 (Contact-request concurrency): Serialize per-requester 5/24h cap and
--      duplicate-pending checks in `public.submit_person_contact_request()` with
--      `pg_advisory_xact_lock`.
--   4. S6 (Strict UUID sample paths): Tighten `farsi_editions_script_sample_path_check`,
--      `public.create_unproduced_play()`, and `public.update_unproduced_play_by_owner()`
--      from `[0-9a-f-]{36}` to strict 8-4-4-4-12 UUID format matching the
--      Edge Function's regex.
-- ════════════════════════════════════════════════════════════════════════════

-- ────────────────────────────────────────────────────────────────────────────
-- 1. S3: Books RLS visibility aligned with `is_edition_publicly_visible()`
-- ────────────────────────────────────────────────────────────────────────────

DROP POLICY IF EXISTS "Books are publicly viewable" ON public.books;
CREATE POLICY "Books are publicly viewable"
  ON public.books
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1
      FROM public.farsi_editions fe
      WHERE fe.book_id = books.id
        AND public.is_edition_publicly_visible(fe.id)
    )
    OR public.get_user_role() IN ('moderator'::public.user_role_enum, 'admin'::public.user_role_enum)
  );

-- ────────────────────────────────────────────────────────────────────────────
-- 2. S2: Sybil-resistant trust-weighted auto-hide in `report_edition_flag()`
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
  v_trusted_cnt    integer := 0;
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

  -- Count all open flags (for moderator review queue) separately from
  -- established-account flags (moderators/admins OR email-confirmed accounts
  -- at least 24 hours old) to prevent instant throwaway-account sybil takedowns.
  SELECT
    COUNT(*) FILTER (WHERE f.status = 'open'::public.flag_status_enum),
    COUNT(DISTINCT f.user_id) FILTER (
      WHERE f.status = 'open'::public.flag_status_enum
        AND f.user_id IS NOT NULL
    ),
    COUNT(DISTINCT f.user_id) FILTER (
      WHERE f.status = 'open'::public.flag_status_enum
        AND f.user_id IS NOT NULL
        AND (
          EXISTS (
            SELECT 1
            FROM public.user_roles ur
            WHERE ur.user_id = f.user_id
              AND ur.role IN ('moderator'::public.user_role_enum, 'admin'::public.user_role_enum)
          )
          OR (
            u.email_confirmed_at IS NOT NULL
            AND u.created_at <= NOW() - INTERVAL '24 hours'
          )
        )
    )
  INTO v_total_open, v_distinct_cnt, v_trusted_cnt
  FROM public.flags f
  LEFT JOIN auth.users u ON u.id = f.user_id
  WHERE f.edition_id = p_edition_id;

  v_auto_hidden := COALESCE(v_edition.is_auto_hidden, false);

  IF v_edition.is_verified = false
     AND v_edition.publication_status IN ('staged_unpublished', 'unproduced')
     AND v_trusted_cnt >= 3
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
    'trusted_flag_count', v_trusted_cnt,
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

-- ────────────────────────────────────────────────────────────────────────────
-- 3. S4: Concurrency-safe advisory lock in `submit_person_contact_request()`
-- ────────────────────────────────────────────────────────────────────────────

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

  -- Serialize per-requester rate limit (5/24h) and duplicate-pending check
  PERFORM pg_advisory_xact_lock(
    hashtextextended('rate_limit:contact_request:user:' || v_user_id::text, 0)
  );

  SELECT COUNT(*) INTO v_recent_count
  FROM public.person_contact_requests
  WHERE requester_user_id = v_user_id
    AND created_at > now() - INTERVAL '24 hours';
  IF v_recent_count >= 5 THEN
    RETURN json_build_object('success', false, 'error', 'سقف ارسال درخواست تماس در ۲۴ ساعت گذشته تکمیل شده است.');
  END IF;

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
-- 4. S6: Strict 8-4-4-4-12 UUID regex on `script_sample_path` constraint & RPCs
-- ────────────────────────────────────────────────────────────────────────────

ALTER TABLE public.farsi_editions
  DROP CONSTRAINT IF EXISTS farsi_editions_script_sample_path_check;

ALTER TABLE public.farsi_editions
  ADD CONSTRAINT farsi_editions_script_sample_path_check
  CHECK (
    script_sample_path IS NULL
    OR script_sample_path ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.pdf$'
  );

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
  WHEN OTHERS THEN
    RAISE WARNING 'update_unproduced_play_by_owner failed: % (SQLSTATE %)', SQLERRM, SQLSTATE;
    RETURN json_build_object('success', false, 'error', 'خطای داخلی در ذخیرهٔ اطلاعات رخ داد. لطفاً دوباره تلاش کنید.');
END;
$function$;

REVOKE ALL ON FUNCTION public.update_unproduced_play_by_owner(uuid, jsonb) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.update_unproduced_play_by_owner(uuid, jsonb) FROM anon;
GRANT EXECUTE ON FUNCTION public.update_unproduced_play_by_owner(uuid, jsonb) TO authenticated, service_role;
