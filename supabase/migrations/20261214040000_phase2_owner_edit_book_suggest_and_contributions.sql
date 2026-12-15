-- ════════════════════════════════════════════════════════════════════════════
-- Migration #46: Phase 2 — Owner Staged-Play Editing, Book Edit Suggestions,
--                Manual translator_latin Persistence, & My Contributions RPC
--
-- 1. `create_edition_direct` & `update_edition_direct` & `create_staged_play`:
--    accept and persist manual `translator_latin` arrays.
-- 2. `approve_pending_submission`:
--    - Phase 1 fix: when a non-admin moderator approves `delete_suggestion` on
--      a `staged_unpublished` edition, also set `is_auto_hidden = true` and
--      `auto_hidden_at = NOW()` so it is hidden from public catalog.
--    - Support `translator_latin` on `new_submission` and `edit_suggestion`.
--    - Support book-level edit suggestions (`submission_kind = 'book_edit'`),
--      delegating to `update_book_details` and logging to `edit_history`.
-- 3. `get_edition_full` & `search_productions`:
--    return computed `can_edit_play` boolean (and `can_edit` per production
--    in `search_productions`) without exposing raw `submitted_by` UUIDs.
-- 4. `update_staged_play_by_owner(p_edition_id, p_play)`:
--    lets an email-confirmed contributor edit whitelisted metadata on their own
--    unverified, non-auto-hidden `staged_unpublished` play with full audit log.
-- 5. `get_my_contributions()`:
--    returns the signed-in user's own submissions (with review_notes) and
--    submitted staged plays/productions strictly scoped to `auth.uid()`.
-- ════════════════════════════════════════════════════════════════════════════

-- ────────────────────────────────────────────────────────────────────────────
-- 1. create_edition_direct: persist manual translator_latin
-- ────────────────────────────────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION public.create_edition_direct(
  p_payload jsonb
)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_user_id          uuid;
  v_role             user_role_enum;
  v_existing_work_id uuid;
  v_work_id          uuid;
  v_edition_id       uuid;
  v_cal_val          text;
  v_cast_men         integer;
  v_cast_women       integer;
  v_cast_nonsp       integer;
  v_cast_total       integer;
  v_translator_latin text[];
  v_tag_label        text;
  v_taxonomy_id      uuid;
  v_ref_record       record;
BEGIN
  v_user_id := auth.uid();
  IF v_user_id IS NULL THEN
    RETURN json_build_object('success', false, 'error', 'Authentication required');
  END IF;

  v_role := public.get_user_role();
  IF v_role NOT IN ('moderator'::public.user_role_enum, 'admin'::public.user_role_enum) THEN
    RETURN json_build_object('success', false, 'error', 'Insufficient permissions');
  END IF;

  v_existing_work_id := NULLIF(p_payload->>'existing_work_id', '')::uuid;

  IF v_existing_work_id IS NOT NULL AND EXISTS (SELECT 1 FROM public.works WHERE id = v_existing_work_id) THEN
    v_work_id := v_existing_work_id;
  ELSE
    INSERT INTO public.works (
      original_title, title_en, source_language, playwright_fa, playwright_latin, alternative_titles
    ) VALUES (
      NULLIF(btrim(COALESCE(p_payload->>'original_title', '')), ''),
      NULLIF(btrim(COALESCE(p_payload->>'title_en', '')), ''),
      COALESCE(NULLIF(btrim(p_payload->>'source_language'), ''), 'fa'),
      COALESCE((SELECT array_agg(btrim(x)) FROM jsonb_array_elements_text(COALESCE(p_payload->'playwright_fa', '[]'::jsonb)) AS x WHERE btrim(x) <> ''), '{}'::text[]),
      CASE
        WHEN p_payload ? 'playwright_latin' AND jsonb_typeof(p_payload->'playwright_latin') = 'array'
        THEN COALESCE((SELECT array_agg(btrim(x)) FROM jsonb_array_elements_text(p_payload->'playwright_latin') AS x WHERE btrim(x) <> ''), '{}'::text[])
        ELSE '{}'::text[]
      END,
      CASE
        WHEN p_payload ? 'alternative_titles' AND jsonb_typeof(p_payload->'alternative_titles') = 'array'
        THEN COALESCE((SELECT array_agg(btrim(x)) FROM jsonb_array_elements_text(p_payload->'alternative_titles') AS x WHERE btrim(x) <> ''), '{}'::text[])
        ELSE '{}'::text[]
      END
    ) RETURNING id INTO v_work_id;
  END IF;

  v_cal_val := NULLIF(btrim(COALESCE(p_payload->>'original_year_calendar', '')), '');
  IF v_cal_val IS NOT NULL AND v_cal_val NOT IN ('solar', 'gregorian') THEN
    v_cal_val := NULL;
  END IF;

  v_cast_men := NULLIF(p_payload->>'cast_men', '')::integer;
  v_cast_women := NULLIF(p_payload->>'cast_women', '')::integer;
  v_cast_nonsp := NULLIF(p_payload->>'cast_nonspecific', '')::integer;
  v_cast_total := COALESCE(
    NULLIF(p_payload->>'cast_total', '')::integer,
    CASE
      WHEN v_cast_men IS NOT NULL OR v_cast_women IS NOT NULL OR v_cast_nonsp IS NOT NULL
      THEN COALESCE(v_cast_men, 0) + COALESCE(v_cast_women, 0) + COALESCE(v_cast_nonsp, 0)
      ELSE NULL
    END
  );

  IF p_payload ? 'translator_latin' AND jsonb_typeof(p_payload->'translator_latin') = 'array' THEN
    v_translator_latin := COALESCE(
      (SELECT array_agg(btrim(x)) FROM jsonb_array_elements_text(p_payload->'translator_latin') AS x WHERE btrim(x) <> ''),
      '{}'::text[]
    );
  ELSE
    v_translator_latin := '{}'::text[];
  END IF;

  INSERT INTO public.farsi_editions (
    work_id, title_fa, translator_fa, translator_latin, publication_status, publisher,
    is_in_collection, collection_title, publication_year_solar,
    publication_year_gregorian, original_year, original_year_calendar, isbn, page_count,
    cast_men, cast_women, cast_nonspecific, cast_total, duration_minutes, cast_age_groups,
    synopsis, is_verified
  ) VALUES (
    v_work_id,
    p_payload->>'title_fa',
    COALESCE((SELECT array_agg(btrim(x)) FROM jsonb_array_elements_text(COALESCE(p_payload->'translator_fa', '[]'::jsonb)) AS x WHERE btrim(x) <> ''), '{}'::text[]),
    v_translator_latin,
    COALESCE(NULLIF(btrim(p_payload->>'publication_status'), ''), 'published'),
    NULLIF(btrim(COALESCE(p_payload->>'publisher', '')), ''),
    COALESCE((p_payload->>'is_in_collection')::boolean, false),
    NULLIF(btrim(COALESCE(p_payload->>'collection_title', '')), ''),
    NULLIF(p_payload->>'publication_year_solar', '')::integer,
    NULLIF(p_payload->>'publication_year_gregorian', '')::integer,
    NULLIF(p_payload->>'original_year', '')::integer,
    v_cal_val,
    NULLIF(btrim(COALESCE(p_payload->>'isbn', '')), ''),
    NULLIF(p_payload->>'page_count', '')::integer,
    v_cast_men,
    v_cast_women,
    v_cast_nonsp,
    v_cast_total,
    NULLIF(p_payload->>'duration_minutes', '')::integer,
    CASE
      WHEN p_payload ? 'cast_age_groups' AND jsonb_typeof(p_payload->'cast_age_groups') = 'array'
      THEN COALESCE((SELECT array_agg(btrim(x)) FROM jsonb_array_elements_text(p_payload->'cast_age_groups') AS x WHERE btrim(x) <> ''), '{}'::text[])
      ELSE '{}'::text[]
    END,
    NULLIF(btrim(COALESCE(p_payload->>'synopsis', '')), ''),
    true
  ) RETURNING id INTO v_edition_id;

  IF p_payload ? 'tags' AND jsonb_typeof(p_payload->'tags') = 'array' THEN
    FOR v_tag_label IN SELECT jsonb_array_elements_text(p_payload->'tags') LOOP
      IF v_tag_label IS NOT NULL AND btrim(v_tag_label) <> '' THEN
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

  IF p_payload ? 'external_references' AND jsonb_typeof(p_payload->'external_references') = 'array' THEN
    FOR v_ref_record IN SELECT * FROM jsonb_to_recordset(p_payload->'external_references') AS x(url text, ref_type text, title text) LOOP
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

  RETURN json_build_object(
    'success', true,
    'edition_id', v_edition_id,
    'work_id', v_work_id
  );
EXCEPTION WHEN OTHERS THEN
  RETURN json_build_object('success', false, 'error', SQLERRM);
END;
$function$;

REVOKE ALL ON FUNCTION public.create_edition_direct(jsonb) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.create_edition_direct(jsonb) FROM anon;
GRANT EXECUTE ON FUNCTION public.create_edition_direct(jsonb) TO authenticated, service_role;

-- ────────────────────────────────────────────────────────────────────────────
-- 2. update_edition_direct: persist manual translator_latin
-- ────────────────────────────────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION public.update_edition_direct(
  p_edition_id uuid,
  p_work_updates jsonb DEFAULT '{}'::jsonb,
  p_edition_updates jsonb DEFAULT '{}'::jsonb,
  p_added_tags text[] DEFAULT '{}'::text[],
  p_removed_tags text[] DEFAULT '{}'::text[],
  p_update_refs boolean DEFAULT false,
  p_refs jsonb DEFAULT '[]'::jsonb,
  p_history jsonb DEFAULT '[]'::jsonb
)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_user_id       uuid;
  v_role          user_role_enum;
  v_work_id       uuid;
  v_tag_label     text;
  v_taxonomy_id   uuid;
  v_ref_record    record;
  v_hist_item     jsonb;
  v_cal_val       text;
BEGIN
  v_user_id := auth.uid();
  IF v_user_id IS NULL THEN
    RETURN json_build_object('success', false, 'error', 'Authentication required');
  END IF;

  v_role := public.get_user_role();
  IF v_role NOT IN ('moderator'::public.user_role_enum, 'admin'::public.user_role_enum) THEN
    RETURN json_build_object('success', false, 'error', 'Insufficient permissions');
  END IF;

  SELECT work_id INTO v_work_id
  FROM public.farsi_editions
  WHERE id = p_edition_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN json_build_object('success', false, 'error', 'Target edition not found');
  END IF;

  -- 1. Apply whitelisted works updates
  IF v_work_id IS NOT NULL AND p_work_updates IS NOT NULL AND p_work_updates <> '{}'::jsonb THEN
    UPDATE public.works
    SET
      original_title = CASE
        WHEN p_work_updates ? 'original_title' THEN NULLIF(btrim(COALESCE(p_work_updates->>'original_title', '')), '')
        ELSE original_title
      END,
      title_en = CASE
        WHEN p_work_updates ? 'title_en' THEN NULLIF(btrim(COALESCE(p_work_updates->>'title_en', '')), '')
        ELSE title_en
      END,
      source_language = CASE
        WHEN p_work_updates ? 'source_language' THEN COALESCE(NULLIF(btrim(p_work_updates->>'source_language'), ''), source_language)
        ELSE source_language
      END,
      playwright_fa = CASE
        WHEN p_work_updates ? 'playwright_fa' AND jsonb_typeof(p_work_updates->'playwright_fa') = 'array'
        THEN COALESCE((SELECT array_agg(btrim(x)) FROM jsonb_array_elements_text(p_work_updates->'playwright_fa') AS x WHERE btrim(x) <> ''), '{}'::text[])
        ELSE playwright_fa
      END,
      playwright_latin = CASE
        WHEN p_work_updates ? 'playwright_latin' AND jsonb_typeof(p_work_updates->'playwright_latin') = 'array'
        THEN COALESCE((SELECT array_agg(btrim(x)) FROM jsonb_array_elements_text(p_work_updates->'playwright_latin') AS x WHERE btrim(x) <> ''), '{}'::text[])
        ELSE playwright_latin
      END,
      alternative_titles = CASE
        WHEN p_work_updates ? 'alternative_titles' AND jsonb_typeof(p_work_updates->'alternative_titles') = 'array'
        THEN COALESCE((SELECT array_agg(btrim(x)) FROM jsonb_array_elements_text(p_work_updates->'alternative_titles') AS x WHERE btrim(x) <> ''), '{}'::text[])
        ELSE alternative_titles
      END
    WHERE id = v_work_id;
  END IF;

  -- 2. Apply whitelisted farsi_editions updates
  IF p_edition_updates IS NOT NULL AND p_edition_updates <> '{}'::jsonb THEN
    IF p_edition_updates ? 'original_year_calendar' THEN
      v_cal_val := NULLIF(btrim(COALESCE(p_edition_updates->>'original_year_calendar', '')), '');
      IF v_cal_val IS NOT NULL AND v_cal_val NOT IN ('solar', 'gregorian') THEN
        RAISE EXCEPTION 'Invalid calendar value: %', v_cal_val;
      END IF;
    END IF;

    UPDATE public.farsi_editions
    SET
      title_fa = CASE WHEN p_edition_updates ? 'title_fa' THEN COALESCE(NULLIF(btrim(p_edition_updates->>'title_fa'), ''), title_fa) ELSE title_fa END,
      translator_fa = CASE
        WHEN p_edition_updates ? 'translator_fa' AND jsonb_typeof(p_edition_updates->'translator_fa') = 'array'
        THEN COALESCE((SELECT array_agg(btrim(x)) FROM jsonb_array_elements_text(p_edition_updates->'translator_fa') AS x WHERE btrim(x) <> ''), '{}'::text[])
        ELSE translator_fa
      END,
      translator_latin = CASE
        WHEN p_edition_updates ? 'translator_latin' AND jsonb_typeof(p_edition_updates->'translator_latin') = 'array'
        THEN COALESCE((SELECT array_agg(btrim(x)) FROM jsonb_array_elements_text(p_edition_updates->'translator_latin') AS x WHERE btrim(x) <> ''), '{}'::text[])
        ELSE translator_latin
      END,
      publication_status = CASE WHEN p_edition_updates ? 'publication_status' THEN COALESCE(NULLIF(btrim(p_edition_updates->>'publication_status'), ''), publication_status) ELSE publication_status END,
      publisher = CASE WHEN p_edition_updates ? 'publisher' THEN NULLIF(btrim(COALESCE(p_edition_updates->>'publisher', '')), '') ELSE publisher END,
      is_in_collection = CASE WHEN p_edition_updates ? 'is_in_collection' THEN COALESCE((p_edition_updates->>'is_in_collection')::boolean, false) ELSE is_in_collection END,
      collection_title = CASE WHEN p_edition_updates ? 'collection_title' THEN NULLIF(btrim(COALESCE(p_edition_updates->>'collection_title', '')), '') ELSE collection_title END,
      publication_year_solar = CASE WHEN p_edition_updates ? 'publication_year_solar' THEN NULLIF(p_edition_updates->>'publication_year_solar', '')::integer ELSE publication_year_solar END,
      publication_year_gregorian = CASE WHEN p_edition_updates ? 'publication_year_gregorian' THEN NULLIF(p_edition_updates->>'publication_year_gregorian', '')::integer ELSE publication_year_gregorian END,
      original_year = CASE WHEN p_edition_updates ? 'original_year' THEN NULLIF(p_edition_updates->>'original_year', '')::integer ELSE original_year END,
      original_year_calendar = CASE WHEN p_edition_updates ? 'original_year_calendar' THEN v_cal_val ELSE original_year_calendar END,
      isbn = CASE WHEN p_edition_updates ? 'isbn' THEN NULLIF(btrim(COALESCE(p_edition_updates->>'isbn', '')), '') ELSE isbn END,
      page_count = CASE WHEN p_edition_updates ? 'page_count' THEN NULLIF(p_edition_updates->>'page_count', '')::integer ELSE page_count END,
      cast_men = CASE WHEN p_edition_updates ? 'cast_men' THEN NULLIF(p_edition_updates->>'cast_men', '')::integer ELSE cast_men END,
      cast_women = CASE WHEN p_edition_updates ? 'cast_women' THEN NULLIF(p_edition_updates->>'cast_women', '')::integer ELSE cast_women END,
      cast_nonspecific = CASE WHEN p_edition_updates ? 'cast_nonspecific' THEN NULLIF(p_edition_updates->>'cast_nonspecific', '')::integer ELSE cast_nonspecific END,
      cast_total = CASE WHEN p_edition_updates ? 'cast_total' THEN NULLIF(p_edition_updates->>'cast_total', '')::integer ELSE cast_total END,
      duration_minutes = CASE WHEN p_edition_updates ? 'duration_minutes' THEN NULLIF(p_edition_updates->>'duration_minutes', '')::integer ELSE duration_minutes END,
      cast_age_groups = CASE
        WHEN p_edition_updates ? 'cast_age_groups' AND jsonb_typeof(p_edition_updates->'cast_age_groups') = 'array'
        THEN COALESCE((SELECT array_agg(btrim(x)) FROM jsonb_array_elements_text(p_edition_updates->'cast_age_groups') AS x WHERE btrim(x) <> ''), '{}'::text[])
        ELSE cast_age_groups
      END,
      synopsis = CASE WHEN p_edition_updates ? 'synopsis' THEN NULLIF(btrim(COALESCE(p_edition_updates->>'synopsis', '')), '') ELSE synopsis END
    WHERE id = p_edition_id;
  END IF;

  -- 3. Add tags (marked is_approved = true since caller is moderator/admin)
  IF p_added_tags IS NOT NULL AND cardinality(p_added_tags) > 0 THEN
    FOREACH v_tag_label IN ARRAY p_added_tags LOOP
      IF v_tag_label IS NOT NULL AND btrim(v_tag_label) <> '' THEN
        SELECT id INTO v_taxonomy_id FROM public.taxonomy WHERE label_fa = btrim(v_tag_label) LIMIT 1;
        IF v_taxonomy_id IS NULL THEN
          INSERT INTO public.taxonomy (label_fa, category, is_approved)
          VALUES (btrim(v_tag_label), 'user_tag', true)
          RETURNING id INTO v_taxonomy_id;
        ELSE
          UPDATE public.taxonomy SET is_approved = true WHERE id = v_taxonomy_id AND is_approved = false;
        END IF;
        INSERT INTO public.edition_tags (farsi_edition_id, taxonomy_id)
        VALUES (p_edition_id, v_taxonomy_id)
        ON CONFLICT DO NOTHING;
      END IF;
    END LOOP;
  END IF;

  -- 4. Remove tags
  IF p_removed_tags IS NOT NULL AND cardinality(p_removed_tags) > 0 THEN
    DELETE FROM public.edition_tags et
    USING public.taxonomy t
    WHERE et.taxonomy_id = t.id
      AND et.farsi_edition_id = p_edition_id
      AND t.label_fa = ANY(p_removed_tags);
  END IF;

  -- 5. Atomically replace external_references (rolls back on any error)
  IF COALESCE(p_update_refs, false) THEN
    DELETE FROM public.external_references WHERE farsi_edition_id = p_edition_id;
    IF p_refs IS NOT NULL AND jsonb_typeof(p_refs) = 'array' THEN
      FOR v_ref_record IN SELECT * FROM jsonb_to_recordset(p_refs) AS x(url text, ref_type text, title text) LOOP
        IF v_ref_record.url IS NOT NULL AND btrim(v_ref_record.url) ~ '^https?://' THEN
          INSERT INTO public.external_references (farsi_edition_id, url, ref_type, title)
          VALUES (
            p_edition_id,
            btrim(v_ref_record.url),
            COALESCE(NULLIF(btrim(v_ref_record.ref_type), ''), 'other'),
            NULLIF(btrim(COALESCE(v_ref_record.title, '')), '')
          );
        END IF;
      END LOOP;
    END IF;
  END IF;

  -- 6. Insert structured edit_history rows
  IF p_history IS NOT NULL AND jsonb_typeof(p_history) = 'array' THEN
    FOR v_hist_item IN SELECT * FROM jsonb_array_elements(p_history) LOOP
      IF NULLIF(btrim(COALESCE(v_hist_item->>'field_name', '')), '') IS NOT NULL THEN
        INSERT INTO public.edit_history (edition_id, field_name, old_value, new_value, changed_by)
        VALUES (
          p_edition_id,
          v_hist_item->>'field_name',
          v_hist_item->'old_value',
          v_hist_item->'new_value',
          v_user_id
        );
      END IF;
    END LOOP;
  END IF;

  RETURN json_build_object('success', true, 'edition_id', p_edition_id);
EXCEPTION WHEN OTHERS THEN
  RETURN json_build_object('success', false, 'error', SQLERRM);
END;
$function$;

REVOKE ALL ON FUNCTION public.update_edition_direct(uuid, jsonb, jsonb, text[], text[], boolean, jsonb, jsonb) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.update_edition_direct(uuid, jsonb, jsonb, text[], text[], boolean, jsonb, jsonb) FROM anon;
GRANT EXECUTE ON FUNCTION public.update_edition_direct(uuid, jsonb, jsonb, text[], text[], boolean, jsonb, jsonb) TO authenticated, service_role;

-- ────────────────────────────────────────────────────────────────────────────
-- 3. create_staged_play: persist manual translator_latin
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
    RETURN json_build_object('success', false, 'error', SQLERRM);
END;
$function$;

REVOKE ALL ON FUNCTION public.create_staged_play(jsonb, jsonb) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.create_staged_play(jsonb, jsonb) FROM anon;
GRANT EXECUTE ON FUNCTION public.create_staged_play(jsonb, jsonb) TO authenticated, service_role;

-- ────────────────────────────────────────────────────────────────────────────
-- 4. approve_pending_submission:
--    - Phase 1 fix: moderator delete_suggestion hides staged_unpublished plays
--    - Phase 2: translator_latin support + book_edit suggestion delegation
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
  v_book_res         JSON;
  v_old_json         JSONB;
  v_new_json         JSONB;
  v_cast_men         INTEGER;
  v_cast_women       INTEGER;
  v_cast_nonsp       INTEGER;
  v_cast_total       INTEGER;
  v_translator_latin TEXT[];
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
    'title_fa', 'translator_fa', 'translator_latin', 'publication_status', 'publisher',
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

    INSERT INTO public.farsi_editions (
      work_id, title_fa, translator_fa, translator_latin, publication_status, publisher,
      is_in_collection, collection_title, publication_year_solar,
      publication_year_gregorian, original_year, original_year_calendar, isbn, page_count,
      cast_men, cast_women, cast_nonspecific, cast_total, duration_minutes, cast_age_groups,
      synopsis, submitter_name, submitter_email, is_verified
    ) VALUES (
      v_work_id,
      v_payload->>'title_fa',
      COALESCE((SELECT array_agg(x) FROM jsonb_array_elements_text(v_payload->'translator_fa') AS x), '{}'::text[]),
      v_translator_latin,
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
    -- Book-level edit suggestion branch
    IF COALESCE(v_payload->>'submission_kind', '') = 'book_edit' THEN
      v_book_id := NULLIF(btrim(COALESCE(v_payload->>'book_id', '')), '')::UUID;
      IF v_book_id IS NULL THEN
        RETURN json_build_object('success', false, 'error', 'Missing book_id');
      END IF;

      IF v_field_name IS NULL OR NOT (v_field_name = ANY(v_allowed_book_fields)) THEN
        RETURN json_build_object('success', false, 'error', format('Unauthorized book field: %s', COALESCE(v_field_name, 'NULL')));
      END IF;

      IF v_field_name = 'publication_status' AND btrim(COALESCE(v_new_value_text, '')) = 'staged_unpublished' THEN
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
      -- Non-admin moderator soft-hides edition; for staged_unpublished plays,
      -- also set is_auto_hidden = true so it is removed from public catalog.
      UPDATE public.farsi_editions
      SET is_verified = false,
          is_auto_hidden = CASE
            WHEN publication_status = 'staged_unpublished' THEN true
            ELSE is_auto_hidden
          END,
          auto_hidden_at = CASE
            WHEN publication_status = 'staged_unpublished' THEN COALESCE(auto_hidden_at, NOW())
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

-- ────────────────────────────────────────────────────────────────────────────
-- 5. get_edition_full: add computed `can_edit_play` boolean (no raw UUID leak)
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
  can_edit_play boolean,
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
    (
      v_is_mod
      OR (
        v_user_id IS NOT NULL
        AND public.is_email_confirmed()
        AND e.publication_status = 'staged_unpublished'
        AND e.submitted_by = v_user_id
        AND e.is_verified = false
        AND COALESCE(e.is_auto_hidden, false) = false
      )
    ) AS can_edit_play,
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

-- ────────────────────────────────────────────────────────────────────────────
-- 6. search_productions: add computed `can_edit_play` & per-production `can_edit`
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
  can_edit_play boolean,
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
  v_is_mod             boolean;
  v_user_id            uuid;
  v_email_confirmed    boolean;
  v_term               text;
  v_key                text;
  v_compact_key        text;
  v_city               text;
  v_city_key           text;
  v_city_compact       text;
  v_director           text;
  v_director_key       text;
  v_director_compact   text;
  v_festival           text;
  v_festival_key       text;
  v_festival_compact   text;
  v_source_type        text;
  v_page               integer;
  v_size               integer;
  offset_val           integer;
  search_pattern       text;
  key_pattern          text;
  compact_key_pattern  text;
  city_pattern         text;
  city_compact_pattern text;
  dir_pattern          text;
  dir_compact_pattern  text;
  fest_pattern         text;
  fest_compact_pattern text;
  v_playwrights        text[];
BEGIN
  v_is_mod := public.get_user_role() IN ('moderator'::public.user_role_enum, 'admin'::public.user_role_enum);
  v_user_id := auth.uid();
  v_email_confirmed := CASE WHEN v_user_id IS NOT NULL THEN public.is_email_confirmed() ELSE false END;

  v_term := COALESCE(public.normalize_farsi_text(search_term), '');
  v_key := COALESCE(public.normalize_farsi_search_key(search_term), '');
  v_compact_key := COALESCE(public.normalize_farsi_compact_key(search_term), '');
  v_city := COALESCE(public.normalize_farsi_text(city_filter), '');
  v_city_key := COALESCE(public.normalize_farsi_search_key(city_filter), '');
  v_city_compact := COALESCE(public.normalize_farsi_compact_key(city_filter), '');
  v_director := COALESCE(public.normalize_farsi_text(director_filter), '');
  v_director_key := COALESCE(public.normalize_farsi_search_key(director_filter), '');
  v_director_compact := COALESCE(public.normalize_farsi_compact_key(director_filter), '');
  v_festival := COALESCE(public.normalize_farsi_text(festival_filter), '');
  v_festival_key := COALESCE(public.normalize_farsi_search_key(festival_filter), '');
  v_festival_compact := COALESCE(public.normalize_farsi_compact_key(festival_filter), '');
  v_source_type := COALESCE(NULLIF(btrim(source_type), ''), 'all');
  v_page := GREATEST(1, LEAST(COALESCE(page_number, 1), 10000));
  v_size := GREATEST(1, LEAST(COALESCE(page_size, 20), 100));
  offset_val := (v_page - 1) * v_size;

  search_pattern := '%' || public.escape_like_pattern(v_term) || '%';
  key_pattern := '%' || public.escape_like_pattern(v_key) || '%';
  compact_key_pattern := '%' || public.escape_like_pattern(v_compact_key) || '%';
  city_pattern := '%' || public.escape_like_pattern(v_city_key) || '%';
  city_compact_pattern := '%' || public.escape_like_pattern(v_city_compact) || '%';
  dir_pattern := '%' || public.escape_like_pattern(v_director_key) || '%';
  dir_compact_pattern := '%' || public.escape_like_pattern(v_director_compact) || '%';
  fest_pattern := '%' || public.escape_like_pattern(v_festival_key) || '%';
  fest_compact_pattern := '%' || public.escape_like_pattern(v_festival_compact) || '%';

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
            AND (
              COALESCE(public.normalize_farsi_search_key(pr.city), '') ILIKE city_pattern ESCAPE '\'
              OR (char_length(v_city_compact) >= 3 AND COALESCE(public.normalize_farsi_compact_key(pr.city), '') ILIKE city_compact_pattern ESCAPE '\')
            )
        )
      )
      AND (
        v_director = '' OR EXISTS (
          SELECT 1 FROM public.productions pr, LATERAL unnest(pr.director_fa) AS d
          WHERE pr.farsi_edition_id = e.id
            AND (v_is_mod OR COALESCE(pr.is_auto_hidden, false) = false)
            AND (
              COALESCE(public.normalize_farsi_search_key(d), '') ILIKE dir_pattern ESCAPE '\'
              OR (char_length(v_director_compact) >= 3 AND COALESCE(public.normalize_farsi_compact_key(d), '') ILIKE dir_compact_pattern ESCAPE '\')
            )
        )
      )
      AND (
        v_festival = '' OR EXISTS (
          SELECT 1 FROM public.productions pr
          WHERE pr.farsi_edition_id = e.id
            AND (v_is_mod OR COALESCE(pr.is_auto_hidden, false) = false)
            AND (
              COALESCE(public.normalize_farsi_search_key(pr.festival), '') ILIKE fest_pattern ESCAPE '\'
              OR (char_length(v_festival_compact) >= 3 AND COALESCE(public.normalize_farsi_compact_key(pr.festival), '') ILIKE fest_compact_pattern ESCAPE '\')
            )
        )
      )
      AND (
        v_term = '' OR
        e.title_fa ILIKE search_pattern ESCAPE '\' OR
        COALESCE(public.normalize_farsi_search_key(e.title_fa), '') ILIKE key_pattern ESCAPE '\' OR
        (char_length(v_compact_key) >= 3 AND COALESCE(public.normalize_farsi_compact_key(e.title_fa), '') ILIKE compact_key_pattern ESCAPE '\') OR
        w.original_title ILIKE search_pattern ESCAPE '\' OR
        COALESCE(public.normalize_farsi_search_key(w.original_title), '') ILIKE key_pattern ESCAPE '\' OR
        (char_length(v_compact_key) >= 3 AND COALESCE(public.normalize_farsi_compact_key(w.original_title), '') ILIKE compact_key_pattern ESCAPE '\') OR
        w.title_en ILIKE search_pattern ESCAPE '\' OR
        EXISTS (
          SELECT 1 FROM unnest(w.playwright_fa) AS pw
          WHERE pw ILIKE search_pattern ESCAPE '\'
             OR COALESCE(public.normalize_farsi_search_key(pw), '') ILIKE key_pattern ESCAPE '\'
             OR (char_length(v_compact_key) >= 3 AND COALESCE(public.normalize_farsi_compact_key(pw), '') ILIKE compact_key_pattern ESCAPE '\')
        ) OR
        EXISTS (
          SELECT 1 FROM unnest(COALESCE(w.playwright_latin, '{}'::text[])) AS pl
          WHERE pl ILIKE search_pattern ESCAPE '\'
        ) OR
        EXISTS (
          SELECT 1 FROM unnest(COALESCE(w.playwright_aliases, '{}'::text[])) AS pa
          WHERE pa ILIKE search_pattern ESCAPE '\'
             OR COALESCE(public.normalize_farsi_search_key(pa), '') ILIKE key_pattern ESCAPE '\'
             OR (char_length(v_compact_key) >= 3 AND COALESCE(public.normalize_farsi_compact_key(pa), '') ILIKE compact_key_pattern ESCAPE '\')
        ) OR
        EXISTS (
          SELECT 1 FROM unnest(COALESCE(e.translator_fa, '{}'::text[])) AS tr
          WHERE tr ILIKE search_pattern ESCAPE '\'
             OR COALESCE(public.normalize_farsi_search_key(tr), '') ILIKE key_pattern ESCAPE '\'
             OR (char_length(v_compact_key) >= 3 AND COALESCE(public.normalize_farsi_compact_key(tr), '') ILIKE compact_key_pattern ESCAPE '\')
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
              (char_length(v_compact_key) >= 3 AND COALESCE(public.normalize_farsi_compact_key(pr.venue), '') ILIKE compact_key_pattern ESCAPE '\') OR
              COALESCE(public.normalize_farsi_search_key(pr.city), '') ILIKE key_pattern ESCAPE '\' OR
              (char_length(v_compact_key) >= 3 AND COALESCE(public.normalize_farsi_compact_key(pr.city), '') ILIKE compact_key_pattern ESCAPE '\') OR
              COALESCE(public.normalize_farsi_search_key(pr.festival), '') ILIKE key_pattern ESCAPE '\' OR
              (char_length(v_compact_key) >= 3 AND COALESCE(public.normalize_farsi_compact_key(pr.festival), '') ILIKE compact_key_pattern ESCAPE '\') OR
              COALESCE(public.normalize_farsi_search_key(pr.theater_group), '') ILIKE key_pattern ESCAPE '\' OR
              (char_length(v_compact_key) >= 3 AND COALESCE(public.normalize_farsi_compact_key(pr.theater_group), '') ILIKE compact_key_pattern ESCAPE '\') OR
              EXISTS (
                SELECT 1 FROM unnest(pr.director_fa) AS d
                WHERE d ILIKE search_pattern ESCAPE '\'
                   OR COALESCE(public.normalize_farsi_search_key(d), '') ILIKE key_pattern ESCAPE '\'
                   OR (char_length(v_compact_key) >= 3 AND COALESCE(public.normalize_farsi_compact_key(d), '') ILIKE compact_key_pattern ESCAPE '\')
              ) OR
              EXISTS (
                SELECT 1 FROM unnest(COALESCE(pr.cast_fa, '{}'::text[])) AS actor
                WHERE actor ILIKE search_pattern ESCAPE '\'
                   OR COALESCE(public.normalize_farsi_search_key(actor), '') ILIKE key_pattern ESCAPE '\'
                   OR (char_length(v_compact_key) >= 3 AND COALESCE(public.normalize_farsi_compact_key(actor), '') ILIKE compact_key_pattern ESCAPE '\')
              ) OR
              EXISTS (
                SELECT 1 FROM jsonb_array_elements(COALESCE(pr.crew, '[]'::jsonb)) AS cr
                WHERE COALESCE(cr->>'name', '') ILIKE search_pattern ESCAPE '\'
                   OR COALESCE(public.normalize_farsi_search_key(cr->>'name'), '') ILIKE key_pattern ESCAPE '\'
                   OR (char_length(v_compact_key) >= 3 AND COALESCE(public.normalize_farsi_compact_key(cr->>'name'), '') ILIKE compact_key_pattern ESCAPE '\')
                   OR COALESCE(cr->>'role', '') ILIKE search_pattern ESCAPE '\'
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
    (
      v_is_mod
      OR (
        v_user_id IS NOT NULL
        AND v_email_confirmed
        AND p.submitted_by = v_user_id
        AND p.is_verified = false
        AND COALESCE(p.is_auto_hidden, false) = false
      )
    ) AS can_edit_play,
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
                AND v_email_confirmed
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
-- 7. update_staged_play_by_owner: verified contributor edits own unverified play
-- ────────────────────────────────────────────────────────────────────────────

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

  -- Resolve & validate play-level fields (never allow changing is_verified, publication_status, book_id, is_auto_hidden, submitted_by)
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

  -- Update works (only if this work is exclusively attached to this edition or caller is mod)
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

  -- Update tags if provided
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

  -- Audit changed fields in edit_history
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
    RETURN json_build_object('success', false, 'error', SQLERRM);
END;
$function$;

REVOKE ALL ON FUNCTION public.update_staged_play_by_owner(uuid, jsonb) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.update_staged_play_by_owner(uuid, jsonb) FROM anon;
GRANT EXECUTE ON FUNCTION public.update_staged_play_by_owner(uuid, jsonb) TO authenticated, service_role;

-- ────────────────────────────────────────────────────────────────────────────
-- 8. get_my_contributions: strictly auth.uid()-scoped contributor dashboard
-- ────────────────────────────────────────────────────────────────────────────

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
        'can_edit_play', (
          v_is_mod
          OR (
            v_email_confirmed
            AND e.publication_status = 'staged_unpublished'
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
