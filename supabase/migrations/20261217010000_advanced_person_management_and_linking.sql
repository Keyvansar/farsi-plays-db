-- Advanced Creator (Person) Management & Work Linking
-- 1. Extend public.person_profiles with aliases, awards, and social_links (+ GIN index on aliases).
-- 2. Extend upsert_person_profile_unified so moderators/admins AND verified claimed owners can edit their own profile.
-- 3. Add submit_person_profile_suggestion RPC + approve_pending_submission support for member bio edit suggestions.
-- 4. Add atomic rename_or_merge_person RPC (moderator/admin only) across works, editions, productions, profiles, claims, and contact requests.
-- 5. Add link_existing_edition_to_person RPC (moderator/admin only) to attach existing plays/editions to a creator.
-- 6. Update get_person_unified_profile (alias resolution + aliases/awards/social_links + can_self_edit) and list_people_directory (alias search).

-- ────────────────────────────────────────────────────────────────────────────
-- 1. Schema extensions on public.person_profiles
-- ────────────────────────────────────────────────────────────────────────────

ALTER TABLE public.person_profiles
  ADD COLUMN IF NOT EXISTS aliases text[] NOT NULL DEFAULT '{}'::text[],
  ADD COLUMN IF NOT EXISTS awards text,
  ADD COLUMN IF NOT EXISTS social_links jsonb NOT NULL DEFAULT '[]'::jsonb;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'person_profiles_awards_len_check'
      AND conrelid = 'public.person_profiles'::regclass
  ) THEN
    ALTER TABLE public.person_profiles
      ADD CONSTRAINT person_profiles_awards_len_check
      CHECK (awards IS NULL OR char_length(awards) <= 2000);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'person_profiles_social_links_array_check'
      AND conrelid = 'public.person_profiles'::regclass
  ) THEN
    ALTER TABLE public.person_profiles
      ADD CONSTRAINT person_profiles_social_links_array_check
      CHECK (jsonb_typeof(social_links) = 'array');
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_person_profiles_aliases_gin
  ON public.person_profiles USING GIN (aliases);

-- ────────────────────────────────────────────────────────────────────────────
-- 2. Extended upsert_person_profile_unified (moderators/admins OR verified claimed owners)
-- ────────────────────────────────────────────────────────────────────────────

DROP FUNCTION IF EXISTS public.upsert_person_profile_unified(
  text, text, text, text, text, text, text, text
);

CREATE OR REPLACE FUNCTION public.upsert_person_profile_unified (
  p_person_name text,
  p_bio text DEFAULT NULL,
  p_birth_year text DEFAULT NULL,
  p_death_year text DEFAULT NULL,
  p_nationality text DEFAULT NULL,
  p_latin_name text DEFAULT NULL,
  p_wikipedia_url text DEFAULT NULL,
  p_website_url text DEFAULT NULL,
  p_aliases text[] DEFAULT NULL,
  p_awards text DEFAULT NULL,
  p_social_links jsonb DEFAULT NULL
)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_caller_id        uuid;
  v_caller_role      public.user_role_enum;
  v_is_claimed_owner boolean := false;
  v_norm             text;
  v_clean_name       text;
  v_bio              text;
  v_birth            text;
  v_death            text;
  v_nat              text;
  v_latin            text;
  v_wiki             text;
  v_web              text;
  v_awards           text;
  v_clean_aliases    text[];
  v_clean_links      jsonb;
  v_link_item        jsonb;
  v_link_label       text;
  v_link_url         text;
  v_profile_id       uuid;
BEGIN
  v_caller_id := auth.uid();
  IF v_caller_id IS NULL THEN
    RETURN json_build_object('success', false, 'error', 'برای ویرایش مشخصات ابتدا وارد حساب کاربری شوید.');
  END IF;

  v_clean_name := NULLIF(btrim(COALESCE(p_person_name, '')), '');
  v_norm := public.normalize_farsi_text(COALESCE(v_clean_name, ''));
  IF v_clean_name IS NULL OR v_norm IS NULL OR v_norm = '' THEN
    RETURN json_build_object('success', false, 'error', 'نام شخص نامعتبر است.');
  END IF;

  v_caller_role := public.get_user_role();
  IF v_caller_role NOT IN ('moderator'::public.user_role_enum, 'admin'::public.user_role_enum) THEN
    SELECT EXISTS (
      SELECT 1
      FROM public.person_profile_claims pc
      WHERE pc.user_id = v_caller_id
        AND pc.person_name_norm = v_norm
        AND pc.status = 'approved'
    ) INTO v_is_claimed_owner;

    IF NOT v_is_claimed_owner THEN
      RETURN json_build_object('success', false, 'error', 'تنها ناظران یا مالک تأییدشدهٔ این صفحه می‌توانند مشخصات را مستقیماً ویرایش کنند.');
    END IF;

    IF NOT public.is_email_confirmed() THEN
      RETURN json_build_object('success', false, 'error', 'برای ویرایش صفحهٔ خود ابتدا ایمیل حساب کاربری را تأیید کنید.');
    END IF;
  END IF;

  v_bio := NULLIF(btrim(COALESCE(p_bio, '')), '');
  v_birth := NULLIF(btrim(COALESCE(p_birth_year, '')), '');
  v_death := NULLIF(btrim(COALESCE(p_death_year, '')), '');
  v_nat := NULLIF(btrim(COALESCE(p_nationality, '')), '');
  v_latin := NULLIF(btrim(COALESCE(p_latin_name, '')), '');
  v_wiki := NULLIF(btrim(COALESCE(p_wikipedia_url, '')), '');
  v_web := NULLIF(btrim(COALESCE(p_website_url, '')), '');
  v_awards := NULLIF(btrim(COALESCE(p_awards, '')), '');

  IF v_bio IS NOT NULL AND char_length(v_bio) > 5000 THEN
    RETURN json_build_object('success', false, 'error', 'متن زندگینامه نباید بیش از ۵۰۰۰ کاراکتر باشد.');
  END IF;

  IF v_awards IS NOT NULL AND char_length(v_awards) > 2000 THEN
    RETURN json_build_object('success', false, 'error', 'متن جوایز و افتخارات نباید بیش از ۲۰۰۰ کاراکتر باشد.');
  END IF;

  IF v_wiki IS NOT NULL AND v_wiki !~ '^https?://' THEN
    RETURN json_build_object('success', false, 'error', 'نشانی ویکی‌پدیا باید با http:// یا https:// شروع شود.');
  END IF;

  IF v_web IS NOT NULL AND v_web !~ '^https?://' THEN
    RETURN json_build_object('success', false, 'error', 'نشانی وب‌سایت باید با http:// یا https:// شروع شود.');
  END IF;

  -- Sanitize optional aliases (deduplicated by normalized form, excluding canonical name, max 20)
  IF p_aliases IS NOT NULL THEN
    SELECT COALESCE(
      ARRAY(
        SELECT alias_val
        FROM (
          SELECT DISTINCT ON (public.normalize_farsi_text(btrim(a)))
            btrim(a) AS alias_val,
            ord
          FROM unnest(p_aliases) WITH ORDINALITY AS t(a, ord)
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
    ) INTO v_clean_aliases;
  END IF;

  -- Sanitize optional social_links (array of {label, url}, max 8, strictly ^https?://)
  IF p_social_links IS NOT NULL THEN
    IF jsonb_typeof(p_social_links) <> 'array' THEN
      RETURN json_build_object('success', false, 'error', 'فهرست پیوندهای جانبی نامعتبر است.');
    END IF;
    v_clean_links := '[]'::jsonb;
    FOR v_link_item IN
      SELECT elem FROM jsonb_array_elements(p_social_links) WITH ORDINALITY AS t(elem, ord)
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
      v_link_label := left(COALESCE(v_link_label, 'پیوند'), 60);
      v_clean_links := v_clean_links || jsonb_build_array(
        jsonb_build_object('label', v_link_label, 'url', v_link_url)
      );
    END LOOP;
  END IF;

  INSERT INTO public.person_profiles (
    person_name,
    person_name_norm,
    role,
    bio,
    birth_year,
    death_year,
    nationality,
    latin_name,
    wikipedia_url,
    website_url,
    aliases,
    awards,
    social_links,
    updated_at,
    updated_by
  )
  VALUES (
    v_clean_name,
    v_norm,
    'unified',
    v_bio,
    v_birth,
    v_death,
    v_nat,
    v_latin,
    v_wiki,
    v_web,
    COALESCE(v_clean_aliases, '{}'::text[]),
    v_awards,
    COALESCE(v_clean_links, '[]'::jsonb),
    NOW(),
    v_caller_id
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
    aliases = CASE WHEN p_aliases IS NOT NULL THEN COALESCE(v_clean_aliases, '{}'::text[]) ELSE public.person_profiles.aliases END,
    awards = CASE WHEN p_awards IS NOT NULL THEN v_awards ELSE public.person_profiles.awards END,
    social_links = CASE WHEN p_social_links IS NOT NULL THEN COALESCE(v_clean_links, '[]'::jsonb) ELSE public.person_profiles.social_links END,
    updated_at = NOW(),
    updated_by = v_caller_id
  RETURNING id INTO v_profile_id;

  -- Keep any existing legacy role-specific rows in sync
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
    aliases = CASE WHEN p_aliases IS NOT NULL THEN COALESCE(v_clean_aliases, '{}'::text[]) ELSE aliases END,
    awards = CASE WHEN p_awards IS NOT NULL THEN v_awards ELSE awards END,
    social_links = CASE WHEN p_social_links IS NOT NULL THEN COALESCE(v_clean_links, '[]'::jsonb) ELSE social_links END,
    updated_at = NOW(),
    updated_by = v_caller_id
  WHERE person_name_norm = v_norm
    AND role <> 'unified';

  RETURN json_build_object(
    'success', true,
    'id', v_profile_id,
    'person_name', v_clean_name,
    'person_name_norm', v_norm
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.upsert_person_profile_unified(
  text, text, text, text, text, text, text, text, text[], text, jsonb
) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.upsert_person_profile_unified(
  text, text, text, text, text, text, text, text, text[], text, jsonb
) FROM anon;
GRANT EXECUTE ON FUNCTION public.upsert_person_profile_unified(
  text, text, text, text, text, text, text, text, text[], text, jsonb
) TO authenticated, service_role;

-- ────────────────────────────────────────────────────────────────────────────
-- 3. Member suggestion RPC: submit_person_profile_suggestion
-- ────────────────────────────────────────────────────────────────────────────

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
-- 4. Atomic Rename or Merge Duplicate Creator RPC (Moderator / Admin only)
-- ────────────────────────────────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION public.rename_or_merge_person (
  p_source_name text,
  p_target_name text,
  p_keep_source_as_alias boolean DEFAULT true
)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_caller_id          uuid;
  v_caller_role        public.user_role_enum;
  v_source_clean       text;
  v_target_clean       text;
  v_source_norm        text;
  v_target_norm        text;
  v_works_updated      integer := 0;
  v_editions_updated   integer := 0;
  v_prods_updated      integer := 0;
  v_audit_edition_id   uuid;
  v_work_rec           record;
  v_ed_rec             record;
  v_prod_rec           record;
  v_new_arr            text[];
  v_new_aliases        text[];
  v_merged_bio         text;
  v_merged_birth       text;
  v_merged_death       text;
  v_merged_nat         text;
  v_merged_latin       text;
  v_merged_wiki        text;
  v_merged_web         text;
  v_merged_awards      text;
  v_merged_aliases     text[] := '{}'::text[];
  v_merged_links       jsonb := '[]'::jsonb;
  v_claim_rec          record;
  v_has_target_claim   boolean;
  v_has_user_claim     boolean;
BEGIN
  v_caller_id := auth.uid();
  v_caller_role := public.get_user_role();
  IF v_caller_id IS NULL OR v_caller_role NOT IN ('moderator'::public.user_role_enum, 'admin'::public.user_role_enum) THEN
    RETURN json_build_object('success', false, 'error', 'تنها ناظران و مدیران سامانه مجاز به تغییر نام یا ادغام پدیدآورندگان هستند.');
  END IF;

  v_source_clean := NULLIF(btrim(COALESCE(p_source_name, '')), '');
  v_target_clean := NULLIF(btrim(COALESCE(p_target_name, '')), '');
  v_source_norm := public.normalize_farsi_text(COALESCE(v_source_clean, ''));
  v_target_norm := public.normalize_farsi_text(COALESCE(v_target_clean, ''));

  IF v_source_clean IS NULL OR v_source_norm IS NULL OR v_source_norm = '' THEN
    RETURN json_build_object('success', false, 'error', 'نام مبدأ نامعتبر است.');
  END IF;
  IF v_target_clean IS NULL OR v_target_norm IS NULL OR v_target_norm = '' THEN
    RETURN json_build_object('success', false, 'error', 'نام مقصد نامعتبر است.');
  END IF;
  IF char_length(v_target_clean) > 200 THEN
    RETURN json_build_object('success', false, 'error', 'نام مقصد بیش از حد طولانی است.');
  END IF;
  IF v_source_clean = v_target_clean THEN
    RETURN json_build_object('success', false, 'error', 'نام مبدأ و مقصد یکسان هستند.');
  END IF;

  -- 1. Update works.playwright_fa (+ optionally preserve source in playwright_aliases)
  FOR v_work_rec IN
    SELECT w.id, w.playwright_fa, w.playwright_aliases
    FROM public.works w
    WHERE EXISTS (
      SELECT 1 FROM unnest(COALESCE(w.playwright_fa, '{}'::text[])) AS pw
      WHERE public.normalize_farsi_text(pw) = v_source_norm
    )
    FOR UPDATE
  LOOP
    SELECT COALESCE(
      ARRAY(
        SELECT replaced_val
        FROM (
          SELECT DISTINCT ON (public.normalize_farsi_text(replaced_val))
            replaced_val,
            ord
          FROM (
            SELECT
              CASE
                WHEN public.normalize_farsi_text(pw) = v_source_norm THEN v_target_clean
                ELSE btrim(pw)
              END AS replaced_val,
              ord
            FROM unnest(COALESCE(v_work_rec.playwright_fa, '{}'::text[])) WITH ORDINALITY AS t(pw, ord)
            WHERE btrim(COALESCE(pw, '')) <> ''
          ) sub
          ORDER BY public.normalize_farsi_text(replaced_val), ord
        ) dedup
        ORDER BY ord
      ),
      '{}'::text[]
    ) INTO v_new_arr;

    v_new_aliases := COALESCE(v_work_rec.playwright_aliases, '{}'::text[]);
    IF COALESCE(p_keep_source_as_alias, true) AND v_source_norm <> v_target_norm THEN
      IF NOT EXISTS (
        SELECT 1 FROM unnest(v_new_aliases) AS a
        WHERE public.normalize_farsi_text(a) = v_source_norm
      ) THEN
        v_new_aliases := array_append(v_new_aliases, v_source_clean);
      END IF;
    END IF;

    UPDATE public.works
    SET
      playwright_fa = v_new_arr,
      playwright_aliases = v_new_aliases
    WHERE id = v_work_rec.id;

    v_works_updated := v_works_updated + 1;

    IF v_audit_edition_id IS NULL THEN
      SELECT id INTO v_audit_edition_id
      FROM public.farsi_editions
      WHERE work_id = v_work_rec.id
      LIMIT 1;
    END IF;
  END LOOP;

  -- 2. Update farsi_editions.translator_fa
  FOR v_ed_rec IN
    SELECT e.id, e.translator_fa
    FROM public.farsi_editions e
    WHERE EXISTS (
      SELECT 1 FROM unnest(COALESCE(e.translator_fa, '{}'::text[])) AS tr
      WHERE public.normalize_farsi_text(tr) = v_source_norm
    )
    FOR UPDATE
  LOOP
    SELECT COALESCE(
      ARRAY(
        SELECT replaced_val
        FROM (
          SELECT DISTINCT ON (public.normalize_farsi_text(replaced_val))
            replaced_val,
            ord
          FROM (
            SELECT
              CASE
                WHEN public.normalize_farsi_text(tr) = v_source_norm THEN v_target_clean
                ELSE btrim(tr)
              END AS replaced_val,
              ord
            FROM unnest(COALESCE(v_ed_rec.translator_fa, '{}'::text[])) WITH ORDINALITY AS t(tr, ord)
            WHERE btrim(COALESCE(tr, '')) <> ''
          ) sub
          ORDER BY public.normalize_farsi_text(replaced_val), ord
        ) dedup
        ORDER BY ord
      ),
      '{}'::text[]
    ) INTO v_new_arr;

    UPDATE public.farsi_editions
    SET translator_fa = v_new_arr
    WHERE id = v_ed_rec.id;

    v_editions_updated := v_editions_updated + 1;

    IF v_audit_edition_id IS NULL THEN
      v_audit_edition_id := v_ed_rec.id;
    END IF;
  END LOOP;

  -- 3. Update productions.director_fa
  FOR v_prod_rec IN
    SELECT p.id, p.farsi_edition_id, p.director_fa
    FROM public.productions p
    WHERE EXISTS (
      SELECT 1 FROM unnest(COALESCE(p.director_fa, '{}'::text[])) AS dr
      WHERE public.normalize_farsi_text(dr) = v_source_norm
    )
    FOR UPDATE
  LOOP
    SELECT COALESCE(
      ARRAY(
        SELECT replaced_val
        FROM (
          SELECT DISTINCT ON (public.normalize_farsi_text(replaced_val))
            replaced_val,
            ord
          FROM (
            SELECT
              CASE
                WHEN public.normalize_farsi_text(dr) = v_source_norm THEN v_target_clean
                ELSE btrim(dr)
              END AS replaced_val,
              ord
            FROM unnest(COALESCE(v_prod_rec.director_fa, '{}'::text[])) WITH ORDINALITY AS t(dr, ord)
            WHERE btrim(COALESCE(dr, '')) <> ''
          ) sub
          ORDER BY public.normalize_farsi_text(replaced_val), ord
        ) dedup
        ORDER BY ord
      ),
      '{}'::text[]
    ) INTO v_new_arr;

    UPDATE public.productions
    SET director_fa = v_new_arr
    WHERE id = v_prod_rec.id;

    v_prods_updated := v_prods_updated + 1;

    IF v_audit_edition_id IS NULL THEN
      v_audit_edition_id := v_prod_rec.farsi_edition_id;
    END IF;
  END LOOP;

  -- 4. Merge public.person_profiles rows (target values take priority, fallback to source)
  PERFORM id
  FROM public.person_profiles
  WHERE person_name_norm IN (v_source_norm, v_target_norm)
  FOR UPDATE;

  WITH ordered_profiles AS (
    SELECT
      pp.*,
      CASE WHEN pp.person_name_norm = v_target_norm THEN 1 ELSE 2 END AS norm_prio,
      CASE pp.role
        WHEN 'unified' THEN 1
        WHEN 'playwright' THEN 2
        WHEN 'translator' THEN 3
        WHEN 'director' THEN 4
        ELSE 5
      END AS role_prio
    FROM public.person_profiles pp
    WHERE pp.person_name_norm IN (v_source_norm, v_target_norm)
  )
  SELECT
    (SELECT bio FROM ordered_profiles WHERE NULLIF(btrim(COALESCE(bio, '')), '') IS NOT NULL ORDER BY norm_prio, role_prio, updated_at DESC LIMIT 1),
    (SELECT birth_year FROM ordered_profiles WHERE NULLIF(btrim(COALESCE(birth_year, '')), '') IS NOT NULL ORDER BY norm_prio, role_prio, updated_at DESC LIMIT 1),
    (SELECT death_year FROM ordered_profiles WHERE NULLIF(btrim(COALESCE(death_year, '')), '') IS NOT NULL ORDER BY norm_prio, role_prio, updated_at DESC LIMIT 1),
    (SELECT nationality FROM ordered_profiles WHERE NULLIF(btrim(COALESCE(nationality, '')), '') IS NOT NULL ORDER BY norm_prio, role_prio, updated_at DESC LIMIT 1),
    (SELECT latin_name FROM ordered_profiles WHERE NULLIF(btrim(COALESCE(latin_name, '')), '') IS NOT NULL ORDER BY norm_prio, role_prio, updated_at DESC LIMIT 1),
    (SELECT wikipedia_url FROM ordered_profiles WHERE NULLIF(btrim(COALESCE(wikipedia_url, '')), '') IS NOT NULL ORDER BY norm_prio, role_prio, updated_at DESC LIMIT 1),
    (SELECT website_url FROM ordered_profiles WHERE NULLIF(btrim(COALESCE(website_url, '')), '') IS NOT NULL ORDER BY norm_prio, role_prio, updated_at DESC LIMIT 1),
    (SELECT awards FROM ordered_profiles WHERE NULLIF(btrim(COALESCE(awards, '')), '') IS NOT NULL ORDER BY norm_prio, role_prio, updated_at DESC LIMIT 1)
  INTO
    v_merged_bio,
    v_merged_birth,
    v_merged_death,
    v_merged_nat,
    v_merged_latin,
    v_merged_wiki,
    v_merged_web,
    v_merged_awards;

  -- Union existing aliases from both profiles + optionally source name
  SELECT COALESCE(
    ARRAY(
      SELECT alias_val
      FROM (
        SELECT DISTINCT ON (public.normalize_farsi_text(btrim(a)))
          btrim(a) AS alias_val
        FROM (
          SELECT unnest(COALESCE(pp.aliases, '{}'::text[])) AS a
          FROM public.person_profiles pp
          WHERE pp.person_name_norm IN (v_source_norm, v_target_norm)
          UNION ALL
          SELECT v_source_clean AS a
          WHERE COALESCE(p_keep_source_as_alias, true) AND v_source_norm <> v_target_norm
        ) raw_aliases
        WHERE NULLIF(btrim(COALESCE(a, '')), '') IS NOT NULL
          AND public.normalize_farsi_text(btrim(a)) <> ''
          AND public.normalize_farsi_text(btrim(a)) <> v_target_norm
        ORDER BY public.normalize_farsi_text(btrim(a))
      ) dedup
      LIMIT 20
    ),
    '{}'::text[]
  ) INTO v_merged_aliases;

  -- Merge social_links deduplicated by URL
  SELECT COALESCE(
    jsonb_agg(link_obj),
    '[]'::jsonb
  )
  INTO v_merged_links
  FROM (
    SELECT DISTINCT ON (elem->>'url')
      elem AS link_obj
    FROM public.person_profiles pp
    CROSS JOIN LATERAL jsonb_array_elements(COALESCE(pp.social_links, '[]'::jsonb)) AS elem
    WHERE pp.person_name_norm IN (v_source_norm, v_target_norm)
      AND jsonb_typeof(elem) = 'object'
      AND NULLIF(btrim(COALESCE(elem->>'url', '')), '') ~ '^https?://'
    LIMIT 8
  ) dedup_links;

  -- Upsert canonical target unified profile when any profile data or alias exists
  IF v_merged_bio IS NOT NULL
     OR v_merged_birth IS NOT NULL
     OR v_merged_death IS NOT NULL
     OR v_merged_nat IS NOT NULL
     OR v_merged_latin IS NOT NULL
     OR v_merged_wiki IS NOT NULL
     OR v_merged_web IS NOT NULL
     OR v_merged_awards IS NOT NULL
     OR cardinality(v_merged_aliases) > 0
     OR jsonb_array_length(v_merged_links) > 0
     OR EXISTS (SELECT 1 FROM public.person_profiles WHERE person_name_norm IN (v_source_norm, v_target_norm))
  THEN
    INSERT INTO public.person_profiles (
      person_name,
      person_name_norm,
      role,
      bio,
      birth_year,
      death_year,
      nationality,
      latin_name,
      wikipedia_url,
      website_url,
      aliases,
      awards,
      social_links,
      updated_at,
      updated_by
    )
    VALUES (
      v_target_clean,
      v_target_norm,
      'unified',
      v_merged_bio,
      v_merged_birth,
      v_merged_death,
      v_merged_nat,
      v_merged_latin,
      v_merged_wiki,
      v_merged_web,
      v_merged_aliases,
      v_merged_awards,
      v_merged_links,
      NOW(),
      v_caller_id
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
      aliases = EXCLUDED.aliases,
      awards = EXCLUDED.awards,
      social_links = EXCLUDED.social_links,
      updated_at = NOW(),
      updated_by = v_caller_id;

    UPDATE public.person_profiles
    SET
      person_name = v_target_clean,
      bio = v_merged_bio,
      birth_year = v_merged_birth,
      death_year = v_merged_death,
      nationality = v_merged_nat,
      latin_name = v_merged_latin,
      wikipedia_url = v_merged_wiki,
      website_url = v_merged_web,
      aliases = v_merged_aliases,
      awards = v_merged_awards,
      social_links = v_merged_links,
      updated_at = NOW(),
      updated_by = v_caller_id
    WHERE person_name_norm = v_target_norm
      AND role <> 'unified';

    IF v_source_norm <> v_target_norm THEN
      DELETE FROM public.person_profiles
      WHERE person_name_norm = v_source_norm;
    END IF;
  END IF;

  -- 5. Migrate claims and contact requests if normalized name changed
  IF v_source_norm <> v_target_norm THEN
    FOR v_claim_rec IN
      SELECT *
      FROM public.person_profile_claims
      WHERE person_name_norm = v_source_norm
      FOR UPDATE
    LOOP
      SELECT EXISTS (
        SELECT 1 FROM public.person_profile_claims
        WHERE person_name_norm = v_target_norm
          AND role = v_claim_rec.role
          AND status = 'approved'
      ) INTO v_has_target_claim;

      SELECT EXISTS (
        SELECT 1 FROM public.person_profile_claims
        WHERE user_id = v_claim_rec.user_id
          AND person_name_norm = v_target_norm
          AND role = v_claim_rec.role
          AND status IN ('pending', 'approved')
      ) INTO v_has_user_claim;

      IF (v_claim_rec.status = 'approved' AND v_has_target_claim)
         OR (v_claim_rec.status IN ('pending', 'approved') AND v_has_user_claim)
      THEN
        DELETE FROM public.person_profile_claims WHERE id = v_claim_rec.id;
      ELSE
        UPDATE public.person_profile_claims
        SET person_name = v_target_clean, person_name_norm = v_target_norm, updated_at = NOW()
        WHERE id = v_claim_rec.id;
      END IF;
    END LOOP;

    UPDATE public.person_contact_requests
    SET person_name = v_target_clean, person_name_norm = v_target_norm
    WHERE person_name_norm = v_source_norm;
  ELSE
    UPDATE public.person_profile_claims
    SET person_name = v_target_clean, updated_at = NOW()
    WHERE person_name_norm = v_target_norm;

    UPDATE public.person_contact_requests
    SET person_name = v_target_clean
    WHERE person_name_norm = v_target_norm;
  END IF;

  IF v_audit_edition_id IS NOT NULL THEN
    INSERT INTO public.edit_history (edition_id, field_name, old_value, new_value, changed_by)
    VALUES (
      v_audit_edition_id,
      'person_merge_rename',
      jsonb_build_object('source_person_name', v_source_clean),
      jsonb_build_object(
        'target_person_name', v_target_clean,
        'keep_source_as_alias', COALESCE(p_keep_source_as_alias, true),
        'works_updated', v_works_updated,
        'editions_updated', v_editions_updated,
        'productions_updated', v_prods_updated
      ),
      v_caller_id
    );
  END IF;

  RETURN json_build_object(
    'success', true,
    'source_person_name', v_source_clean,
    'target_person_name', v_target_clean,
    'works_updated', v_works_updated,
    'editions_updated', v_editions_updated,
    'productions_updated', v_prods_updated
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.rename_or_merge_person(text, text, boolean) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.rename_or_merge_person(text, text, boolean) FROM anon;
GRANT EXECUTE ON FUNCTION public.rename_or_merge_person(text, text, boolean) TO authenticated, service_role;

-- ────────────────────────────────────────────────────────────────────────────
-- 5. Link Existing Edition / Work to Creator RPC (Moderator / Admin only)
-- ────────────────────────────────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION public.link_existing_edition_to_person (
  p_edition_id uuid,
  p_person_name text,
  p_role text,
  p_person_latin text DEFAULT NULL
)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_caller_id    uuid;
  v_caller_role  public.user_role_enum;
  v_clean_name   text;
  v_clean_latin  text;
  v_norm         text;
  v_role         text;
  v_ed           record;
  v_work         record;
  v_old_arr      text[];
  v_new_arr      text[];
  v_new_latin    text[];
BEGIN
  v_caller_id := auth.uid();
  v_caller_role := public.get_user_role();
  IF v_caller_id IS NULL OR v_caller_role NOT IN ('moderator'::public.user_role_enum, 'admin'::public.user_role_enum) THEN
    RETURN json_build_object('success', false, 'error', 'تنها ناظران و مدیران سامانه مجاز به الحاق اثر به پدیدآورنده هستند.');
  END IF;

  v_role := lower(btrim(COALESCE(p_role, '')));
  IF v_role NOT IN ('playwright', 'translator') THEN
    RETURN json_build_object('success', false, 'error', 'نقش انتخاب‌شده نامعتبر است.');
  END IF;

  v_clean_name := NULLIF(btrim(COALESCE(p_person_name, '')), '');
  v_clean_latin := NULLIF(btrim(COALESCE(p_person_latin, '')), '');
  v_norm := public.normalize_farsi_text(COALESCE(v_clean_name, ''));
  IF v_clean_name IS NULL OR v_norm IS NULL OR v_norm = '' THEN
    RETURN json_build_object('success', false, 'error', 'نام پدیدآورنده نامعتبر است.');
  END IF;

  SELECT id, work_id, title_fa, translator_fa, translator_latin
  INTO v_ed
  FROM public.farsi_editions
  WHERE id = p_edition_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN json_build_object('success', false, 'error', 'اثر یا نسخهٔ انتخاب‌شده یافت نشد.');
  END IF;

  IF v_role = 'playwright' THEN
    SELECT id, playwright_fa, playwright_latin
    INTO v_work
    FROM public.works
    WHERE id = v_ed.work_id
    FOR UPDATE;

    IF NOT FOUND THEN
      RETURN json_build_object('success', false, 'error', 'اثر اصلی مرتبط یافت نشد.');
    END IF;

    v_old_arr := COALESCE(v_work.playwright_fa, '{}'::text[]);
    IF EXISTS (
      SELECT 1 FROM unnest(v_old_arr) AS pw
      WHERE public.normalize_farsi_text(pw) = v_norm
    ) THEN
      RETURN json_build_object('success', false, 'error', 'این پدیدآورنده پیش‌تر به‌عنوان نمایشنامه‌نویس در این اثر ثبت شده است.');
    END IF;

    v_new_arr := array_append(v_old_arr, v_clean_name);
    v_new_latin := COALESCE(v_work.playwright_latin, '{}'::text[]);
    IF v_clean_latin IS NOT NULL AND NOT (v_clean_latin = ANY(v_new_latin)) THEN
      v_new_latin := array_append(v_new_latin, v_clean_latin);
    END IF;

    UPDATE public.works
    SET
      playwright_fa = v_new_arr,
      playwright_latin = v_new_latin
    WHERE id = v_work.id;

    INSERT INTO public.edit_history (edition_id, field_name, old_value, new_value, changed_by)
    VALUES (v_ed.id, 'playwright_fa', to_jsonb(v_old_arr), to_jsonb(v_new_arr), v_caller_id);

    RETURN json_build_object(
      'success', true,
      'edition_id', v_ed.id,
      'work_id', v_work.id,
      'role', 'playwright',
      'person_name', v_clean_name,
      'title_fa', v_ed.title_fa
    );
  ELSE
    v_old_arr := COALESCE(v_ed.translator_fa, '{}'::text[]);
    IF EXISTS (
      SELECT 1 FROM unnest(v_old_arr) AS tr
      WHERE public.normalize_farsi_text(tr) = v_norm
    ) THEN
      RETURN json_build_object('success', false, 'error', 'این پدیدآورنده پیش‌تر به‌عنوان مترجم در این نسخه ثبت شده است.');
    END IF;

    v_new_arr := array_append(v_old_arr, v_clean_name);
    v_new_latin := COALESCE(v_ed.translator_latin, '{}'::text[]);
    IF v_clean_latin IS NOT NULL AND NOT (v_clean_latin = ANY(v_new_latin)) THEN
      v_new_latin := array_append(v_new_latin, v_clean_latin);
    END IF;

    UPDATE public.farsi_editions
    SET
      translator_fa = v_new_arr,
      translator_latin = v_new_latin
    WHERE id = v_ed.id;

    INSERT INTO public.edit_history (edition_id, field_name, old_value, new_value, changed_by)
    VALUES (v_ed.id, 'translator_fa', to_jsonb(v_old_arr), to_jsonb(v_new_arr), v_caller_id);

    RETURN json_build_object(
      'success', true,
      'edition_id', v_ed.id,
      'work_id', v_ed.work_id,
      'role', 'translator',
      'person_name', v_clean_name,
      'title_fa', v_ed.title_fa
    );
  END IF;
END;
$function$;

REVOKE ALL ON FUNCTION public.link_existing_edition_to_person(uuid, text, text, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.link_existing_edition_to_person(uuid, text, text, text) FROM anon;
GRANT EXECUTE ON FUNCTION public.link_existing_edition_to_person(uuid, text, text, text) TO authenticated, service_role;

-- ────────────────────────────────────────────────────────────────────────────
-- 6. Update list_people_directory to match person_profiles.aliases as well
-- ────────────────────────────────────────────────────────────────────────────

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
  profile_meta AS (
    SELECT
      pp.person_name_norm AS p_norm,
      COALESCE(
        array_agg(DISTINCT btrim(pp.latin_name)) FILTER (WHERE NULLIF(btrim(COALESCE(pp.latin_name, '')), '') IS NOT NULL),
        '{}'::text[]
      ) AS lat_arr,
      COALESCE(
        array_agg(DISTINCT btrim(al)) FILTER (WHERE btrim(COALESCE(al, '')) <> ''),
        '{}'::text[]
      ) AS alias_arr
    FROM public.person_profiles pp
    LEFT JOIN LATERAL unnest(COALESCE(pp.aliases, '{}'::text[])) AS al ON true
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
            || COALESCE(pm.lat_arr, '{}'::text[])
          ) AS x
          WHERE NULLIF(btrim(COALESCE(x, '')), '') IS NOT NULL
          ORDER BY x
        ),
        '{}'::text[]
      ) AS lat_arr,
      COALESCE(
        ARRAY(
          SELECT DISTINCT al
          FROM unnest(
            COALESCE(pw.alias_arr, '{}'::text[])
            || COALESCE(pm.alias_arr, '{}'::text[])
          ) AS al
          WHERE NULLIF(btrim(COALESCE(al, '')), '') IS NOT NULL
        ),
        '{}'::text[]
      ) AS alias_arr,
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
    LEFT JOIN profile_meta pm ON pm.p_norm = an.p_norm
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

-- ────────────────────────────────────────────────────────────────────────────
-- 7. Update get_person_unified_profile (alias resolution + aliases/awards/social_links + can_self_edit)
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
  v_resolved_from_alias  text := NULL;
  v_alias_target         record;
  v_has_direct_records   boolean := false;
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
  v_can_self_edit        boolean := false;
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

  -- Check if this name directly owns works/editions/productions/profiles; if not, resolve via person_profiles.aliases
  SELECT (
    EXISTS (
      SELECT 1 FROM public.person_profiles pp
      WHERE pp.person_name_norm = v_norm
    )
    OR EXISTS (
      SELECT 1 FROM public.works w
      WHERE EXISTS (SELECT 1 FROM unnest(COALESCE(w.playwright_fa, '{}'::text[])) AS pw WHERE public.normalize_farsi_text(pw) = v_norm)
    )
    OR EXISTS (
      SELECT 1 FROM public.farsi_editions e
      WHERE EXISTS (SELECT 1 FROM unnest(COALESCE(e.translator_fa, '{}'::text[])) AS tr WHERE public.normalize_farsi_text(tr) = v_norm)
    )
    OR EXISTS (
      SELECT 1 FROM public.productions p
      WHERE EXISTS (SELECT 1 FROM unnest(COALESCE(p.director_fa, '{}'::text[])) AS dr WHERE public.normalize_farsi_text(dr) = v_norm)
    )
  ) INTO v_has_direct_records;

  IF NOT v_has_direct_records THEN
    SELECT pp.person_name, pp.person_name_norm
    INTO v_alias_target
    FROM public.person_profiles pp
    WHERE pp.person_name_norm <> v_norm
      AND EXISTS (
        SELECT 1 FROM unnest(COALESCE(pp.aliases, '{}'::text[])) AS al
        WHERE public.normalize_farsi_text(al) = v_norm
      )
    ORDER BY CASE pp.role WHEN 'unified' THEN 1 ELSE 2 END, pp.updated_at DESC
    LIMIT 1;

    IF FOUND THEN
      v_resolved_from_alias := v_display_name;
      v_display_name := v_alias_target.person_name;
      v_norm := v_alias_target.person_name_norm;
    END IF;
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
        'aliases', COALESCE(
          (
            SELECT ARRAY(
              SELECT DISTINCT btrim(a)
              FROM ranked_bios rb
              CROSS JOIN LATERAL unnest(COALESCE(rb.aliases, '{}'::text[])) AS a
              WHERE NULLIF(btrim(COALESCE(a, '')), '') IS NOT NULL
                AND public.normalize_farsi_text(btrim(a)) <> v_norm
              ORDER BY btrim(a)
            )
          ),
          '{}'::text[]
        ),
        'awards', (SELECT awards FROM ranked_bios WHERE NULLIF(btrim(COALESCE(awards, '')), '') IS NOT NULL ORDER BY prio ASC, updated_at DESC LIMIT 1),
        'social_links', COALESCE(
          (SELECT social_links FROM ranked_bios WHERE jsonb_array_length(COALESCE(social_links, '[]'::jsonb)) > 0 ORDER BY prio ASC, updated_at DESC LIMIT 1),
          '[]'::jsonb
        ),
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
    v_can_self_edit := (auth.uid() IS NOT NULL AND auth.uid() = v_claim.user_id AND public.is_email_confirmed());
    v_contact_status := json_build_object(
      'is_claimed', true,
      'accepts_contact', v_claim.accepts_contact,
      'contact_guidance', CASE WHEN v_claim.accepts_contact THEN v_claim.contact_guidance ELSE NULL END,
      'is_self', (auth.uid() IS NOT NULL AND auth.uid() = v_claim.user_id),
      'claimed_role', v_claim.claimed_role
    );
  ELSE
    v_can_self_edit := false;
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
    'canonical_person_name', v_display_name,
    'resolved_from_alias', v_resolved_from_alias,
    'person_name_norm', v_norm,
    'can_self_edit', v_can_self_edit,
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
-- 8. Update approve_pending_submission to support person_profile_edit suggestions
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
  v_person_res       JSON;
  v_proposed         JSONB;
  v_person_aliases   TEXT[];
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
    IF COALESCE(v_payload->>'submission_kind', '') = 'person_profile_edit' THEN
      v_proposed := COALESCE(v_payload->'proposed', '{}'::jsonb);
      IF v_proposed ? 'aliases' AND jsonb_typeof(v_proposed->'aliases') = 'array' THEN
        SELECT COALESCE(array_agg(btrim(x)), '{}'::text[])
        INTO v_person_aliases
        FROM jsonb_array_elements_text(v_proposed->'aliases') AS x
        WHERE btrim(x) <> '';
      ELSE
        v_person_aliases := NULL;
      END IF;

      v_person_res := public.upsert_person_profile_unified(
        v_payload->>'person_name',
        v_proposed->>'bio',
        v_proposed->>'birth_year',
        v_proposed->>'death_year',
        v_proposed->>'nationality',
        v_proposed->>'latin_name',
        v_proposed->>'wikipedia_url',
        v_proposed->>'website_url',
        v_person_aliases,
        v_proposed->>'awards',
        CASE
          WHEN v_proposed ? 'social_links' AND jsonb_typeof(v_proposed->'social_links') = 'array'
          THEN v_proposed->'social_links'
          ELSE NULL
        END
      );

      IF NOT COALESCE((v_person_res->>'success')::boolean, false) THEN
        RETURN v_person_res;
      END IF;

      UPDATE public.pending_submissions
      SET status = 'approved'::public.submission_status_enum, reviewed_by = v_user_id, reviewed_at = NOW()
      WHERE id = submission_id;

      RETURN json_build_object(
        'success', true,
        'action_type', v_action_type,
        'person_name', v_payload->>'person_name'
      );
    END IF;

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
