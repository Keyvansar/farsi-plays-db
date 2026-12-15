-- ============================================================================
-- Migration: Edit & Delete Stage Productions (RPCs + can_edit flag)
-- ============================================================================
-- Adds secure server-side RPCs for editing and deleting stage productions:
--   1. public.update_production_direct(p_production_id uuid, p_production jsonb)
--      - Moderators & admins can edit any production (including premiere flag).
--      - Email-confirmed contributors can edit their own unverified,
--        non-auto-hidden productions (without altering premiere status).
--      - Validates director_fa, venue/city/year_solar, year bounds, http(s)
--        source_url, and sanitizes cast_fa & crew via sanitize_production_crew.
--      - Writes a structured audit row to public.edit_history.
--   2. public.delete_production_direct(p_production_id uuid)
--      - Moderators & admins only.
--      - Prevents deleting the sole remaining production on a staged_unpublished
--        play (use full edition delete instead).
--      - Automatically promotes the earliest remaining production to is_premiere
--        when the deleted production was the premiere.
--      - Writes a structured audit row to public.edit_history.
--   3. public.get_edition_full(p_edition_id uuid)
--      - Adds computed boolean `can_edit` per production without exposing raw
--        `submitted_by` user UUIDs.
-- ============================================================================

-- ────────────────────────────────────────────────────────────────────────────
-- 1. RPC: update_production_direct
-- ────────────────────────────────────────────────────────────────────────────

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

  -- Director list (required)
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

  -- Cast list (optional, preserves input order)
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

  -- Premiere flag: only moderators/admins may toggle premiere status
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
  WHEN OTHERS THEN
    RETURN json_build_object('success', false, 'error', 'خطا در ذخیرهٔ تغییرات اجرا. لطفاً ورودی‌ها را بررسی کنید.');
END;
$function$;

REVOKE ALL ON FUNCTION public.update_production_direct(uuid, jsonb) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.update_production_direct(uuid, jsonb) FROM anon;
GRANT EXECUTE ON FUNCTION public.update_production_direct(uuid, jsonb) TO authenticated, service_role;

-- ────────────────────────────────────────────────────────────────────────────
-- 2. RPC: delete_production_direct (moderator/admin only)
-- ────────────────────────────────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION public.delete_production_direct (
  p_production_id uuid
)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_user_id          uuid;
  v_role             public.user_role_enum;
  v_existing         RECORD;
  v_edition_status   text;
  v_remaining_count  integer;
  v_next_premiere_id uuid;
  v_old_summary      text;
BEGIN
  v_user_id := auth.uid();
  IF v_user_id IS NULL THEN
    RETURN json_build_object('success', false, 'error', 'Authentication required');
  END IF;

  v_role := public.get_user_role();
  IF v_role NOT IN ('moderator'::public.user_role_enum, 'admin'::public.user_role_enum) THEN
    RETURN json_build_object('success', false, 'error', 'فقط ویراستاران و مدیران مجاز به حذف اجرا هستند.');
  END IF;

  SELECT *
  INTO v_existing
  FROM public.productions
  WHERE id = p_production_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN json_build_object('success', false, 'error', 'اجرای مورد نظر یافت نشد.');
  END IF;

  SELECT publication_status
  INTO v_edition_status
  FROM public.farsi_editions
  WHERE id = v_existing.farsi_edition_id
  FOR UPDATE;

  SELECT COUNT(*)
  INTO v_remaining_count
  FROM public.productions
  WHERE farsi_edition_id = v_existing.farsi_edition_id
    AND id <> p_production_id;

  IF v_edition_status = 'staged_unpublished' AND v_remaining_count = 0 THEN
    RETURN json_build_object(
      'success', false,
      'error', 'نمی‌توان تنها اجرای یک نمایشنامهٔ اجراشده را حذف کرد. برای حذف کامل اثر از دکمهٔ حذف اثر استفاده کنید.'
    );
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

  DELETE FROM public.productions
  WHERE id = p_production_id;

  -- If the deleted row was the premiere, promote the earliest remaining production
  IF v_existing.is_premiere = true THEN
    SELECT id
    INTO v_next_premiere_id
    FROM public.productions
    WHERE farsi_edition_id = v_existing.farsi_edition_id
    ORDER BY year_solar ASC NULLS LAST, created_at ASC
    LIMIT 1;

    IF v_next_premiere_id IS NOT NULL THEN
      UPDATE public.productions
      SET is_premiere = true
      WHERE id = v_next_premiere_id;
    END IF;
  END IF;

  INSERT INTO public.edit_history (edition_id, field_name, old_value, new_value, changed_by)
  VALUES (
    v_existing.farsi_edition_id,
    'production_deleted',
    to_jsonb(COALESCE(NULLIF(v_old_summary, ''), '(اجرا)')),
    to_jsonb('(حذف شد)'),
    v_user_id
  );

  RETURN json_build_object(
    'success', true,
    'edition_id', v_existing.farsi_edition_id
  );
EXCEPTION
  WHEN OTHERS THEN
    RETURN json_build_object('success', false, 'error', 'خطا در حذف اجرا. لطفاً دوباره تلاش کنید.');
END;
$function$;

REVOKE ALL ON FUNCTION public.delete_production_direct(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.delete_production_direct(uuid) FROM anon;
GRANT EXECUTE ON FUNCTION public.delete_production_direct(uuid) TO authenticated, service_role;

-- ────────────────────────────────────────────────────────────────────────────
-- 3. Update get_edition_full to include computed `can_edit` per production
-- ────────────────────────────────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION public.get_edition_full (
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
