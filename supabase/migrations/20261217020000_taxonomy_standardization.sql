-- =============================================================================
-- Migration: Taxonomy Standardization & Moderator Curation Tools
-- Date: 2026-12-17
-- Purpose:
--   1. Normalize and safely deduplicate existing public.taxonomy rows without
--      losing any edition_tags links.
--   2. Enforce canonical taxonomy categories ('genre', 'form', 'theme',
--      'period', 'audience', 'user_tag') and unique normalized label index.
--   3. Idempotently seed curated, standard Persian theatrical/dramatic tags
--      across the 5 canonical categories (upgrading any matching existing tags).
--   4. Harden search_tags with LIKE escaping and add public catalog RPC
--      list_approved_taxonomy_tags().
--   5. Add moderator/admin curation RPCs:
--      - list_taxonomy_for_moderation
--      - upsert_taxonomy_tag
--      - merge_taxonomy_tags (atomic edition_tags reassignment + delete)
--      - delete_taxonomy_tag
-- =============================================================================

-- 1. Normalize categories & deduplicate existing taxonomy labels safely
DO $$
DECLARE
  v_group RECORD;
  v_dup   RECORD;
  v_variant RECORD;
  v_src_id uuid;
  v_dst_id uuid;
BEGIN
  -- Map unknown/legacy category values to 'user_tag'
  UPDATE public.taxonomy
  SET category = 'user_tag'
  WHERE category IS NULL
     OR category NOT IN ('genre', 'form', 'theme', 'period', 'audience', 'user_tag');

  -- Deduplicate rows whose normalized Persian label collides
  FOR v_group IN
    SELECT
      lower(public.normalize_farsi_text(label_fa)) AS norm_key,
      (ARRAY_AGG(
        id
        ORDER BY
          is_approved DESC,
          (category <> 'user_tag') DESC,
          created_at ASC NULLS LAST,
          id ASC
      ))[1] AS keeper_id
    FROM public.taxonomy
    WHERE public.normalize_farsi_text(label_fa) IS NOT NULL
    GROUP BY lower(public.normalize_farsi_text(label_fa))
    HAVING COUNT(*) > 1
  LOOP
    FOR v_dup IN
      SELECT id
      FROM public.taxonomy
      WHERE lower(public.normalize_farsi_text(label_fa)) = v_group.norm_key
        AND id <> v_group.keeper_id
    LOOP
      INSERT INTO public.edition_tags (farsi_edition_id, taxonomy_id)
      SELECT et.farsi_edition_id, v_group.keeper_id
      FROM public.edition_tags et
      WHERE et.taxonomy_id = v_dup.id
      ON CONFLICT DO NOTHING;

      UPDATE public.taxonomy
      SET parent_id = v_group.keeper_id
      WHERE parent_id = v_dup.id;

      DELETE FROM public.taxonomy WHERE id = v_dup.id;
    END LOOP;
  END LOOP;

  -- Remove any blank/empty taxonomy labels if they somehow existed
  DELETE FROM public.taxonomy
  WHERE public.normalize_farsi_text(label_fa) IS NULL;

  -- Normalize surviving labels to standard Persian orthography
  UPDATE public.taxonomy
  SET label_fa = public.normalize_farsi_text(label_fa)
  WHERE label_fa IS DISTINCT FROM public.normalize_farsi_text(label_fa);

  -- Merge pure orthographic / ZWNJ variants into canonical spellings if present
  FOR v_variant IN
    SELECT * FROM (VALUES
      ('تراژیکمدی', 'تراژدی-کمدی'),
      ('تراژدی کمدی', 'تراژدی-کمدی'),
      ('کمدی-سیاه', 'کمدی سیاه'),
      ('علمی تخیلی', 'علمی-تخیلی'),
      ('روانشناختی', 'روان‌شناختی'),
      ('سورئالیسم', 'سوررئالیسم'),
      ('ابزوردیسم', 'ابزورد'),
      ('پست مدرن', 'پست‌مدرن'),
      ('مینی مالیسم', 'مینی‌مالیسم'),
      ('تک پرده‌ای', 'تک‌پرده‌ای'),
      ('تک پرده ای', 'تک‌پرده‌ای'),
      ('چند پرده‌ای', 'چندپرده‌ای'),
      ('چند پرده ای', 'چندپرده‌ای'),
      ('نمایشنامه خوانی', 'نمایشنامه‌خوانی'),
      ('زندگی نامه ای', 'زندگی‌نامه‌ای'),
      ('زندگینامه‌ای', 'زندگی‌نامه‌ای')
    ) AS m(old_label, canonical_label)
  LOOP
    SELECT id INTO v_src_id
    FROM public.taxonomy
    WHERE lower(public.normalize_farsi_text(label_fa)) = lower(public.normalize_farsi_text(v_variant.old_label))
    LIMIT 1;

    IF v_src_id IS NOT NULL THEN
      SELECT id INTO v_dst_id
      FROM public.taxonomy
      WHERE lower(public.normalize_farsi_text(label_fa)) = lower(public.normalize_farsi_text(v_variant.canonical_label))
      LIMIT 1;

      IF v_dst_id IS NOT NULL AND v_dst_id <> v_src_id THEN
        INSERT INTO public.edition_tags (farsi_edition_id, taxonomy_id)
        SELECT et.farsi_edition_id, v_dst_id
        FROM public.edition_tags et
        WHERE et.taxonomy_id = v_src_id
        ON CONFLICT DO NOTHING;

        UPDATE public.taxonomy SET parent_id = v_dst_id WHERE parent_id = v_src_id;
        DELETE FROM public.taxonomy WHERE id = v_src_id;
      ELSIF v_dst_id IS NULL THEN
        UPDATE public.taxonomy
        SET label_fa = public.normalize_farsi_text(v_variant.canonical_label)
        WHERE id = v_src_id;
      END IF;
    END IF;
  END LOOP;
END $$;

-- 2. Enforce canonical categories and unique normalized label index
ALTER TABLE public.taxonomy
  DROP CONSTRAINT IF EXISTS chk_taxonomy_category;

ALTER TABLE public.taxonomy
  ADD CONSTRAINT chk_taxonomy_category
  CHECK (category IN ('genre', 'form', 'theme', 'period', 'audience', 'user_tag'));

CREATE UNIQUE INDEX IF NOT EXISTS idx_taxonomy_label_fa_norm_unique
  ON public.taxonomy (lower(public.normalize_farsi_text(label_fa)));

CREATE INDEX IF NOT EXISTS idx_taxonomy_approved_category
  ON public.taxonomy (is_approved, category, label_fa);

-- 3. Seed curated standard Persian dramatic/theatrical tags (idempotent)
DO $$
DECLARE
  v_seed RECORD;
  v_existing_id uuid;
  v_clean_label text;
BEGIN
  FOR v_seed IN
    SELECT * FROM (VALUES
      -- ژانر و گونه (genre)
      ('تراژدی', 'genre'),
      ('کمدی', 'genre'),
      ('درام', 'genre'),
      ('کمدی سیاه', 'genre'),
      ('تراژدی-کمدی', 'genre'),
      ('ملودرام', 'genre'),
      ('طنز اجتماعی', 'genre'),
      ('کمدی موقعیت', 'genre'),
      ('فانتزی', 'genre'),
      ('علمی-تخیلی', 'genre'),
      ('جنایی و معمایی', 'genre'),
      ('وحشت و تعلیق', 'genre'),
      ('موزیکال', 'genre'),
      ('مستند', 'genre'),

      -- قالب و سبک اجرایی (form)
      ('مونولوگ', 'form'),
      ('رئالیسم', 'form'),
      ('سوررئالیسم', 'form'),
      ('ابزورد', 'form'),
      ('اکسپرسیونیسم', 'form'),
      ('تئاتر حماسی', 'form'),
      ('تئاتر شاعرانه', 'form'),
      ('تئاتر تجربی', 'form'),
      ('تئاتر فیزیکال', 'form'),
      ('تئاتر محیطی', 'form'),
      ('تئاتر خیابانی', 'form'),
      ('عروسکی', 'form'),
      ('نمایشنامه‌خوانی', 'form'),
      ('تک‌پرده‌ای', 'form'),
      ('چندپرده‌ای', 'form'),
      ('تعزیه و نمایش آیینی', 'form'),
      ('نمایش تخت‌حوضی و روحوضی', 'form'),
      ('نقالی و پرده‌خوانی', 'form'),
      ('پست‌مدرن', 'form'),
      ('مینی‌مالیسم', 'form'),

      -- موضوع و درون‌مایه (theme)
      ('خانوادگی', 'theme'),
      ('اجتماعی', 'theme'),
      ('سیاسی', 'theme'),
      ('تاریخی', 'theme'),
      ('فلسفی', 'theme'),
      ('روان‌شناختی', 'theme'),
      ('عاشقانه', 'theme'),
      ('جنگ و ضدجنگ', 'theme'),
      ('مهاجرت و تبعید', 'theme'),
      ('اسطوره‌ای', 'theme'),
      ('هویت و جنسیت', 'theme'),
      ('آزادی و عدالت', 'theme'),
      ('تنهایی و ازخودبیگانگی', 'theme'),
      ('هنر و هنرمند', 'theme'),
      ('اقتباس ادبی', 'theme'),
      ('زندگی‌نامه‌ای', 'theme'),
      ('محیط زیست', 'theme'),

      -- دوره و مکتب (period)
      ('کلاسیک', 'period'),
      ('یونان باستان', 'period'),
      ('عصر الیزابت', 'period'),
      ('مدرن', 'period'),
      ('معاصر', 'period'),
      ('معاصر ایران', 'period'),
      ('مشروطه', 'period'),

      -- مخاطب (audience)
      ('کودک', 'audience'),
      ('نوجوان', 'audience'),
      ('بزرگسال', 'audience'),
      ('خانواده', 'audience')
    ) AS s(label_fa, category)
  LOOP
    v_clean_label := public.normalize_farsi_text(v_seed.label_fa);

    SELECT id INTO v_existing_id
    FROM public.taxonomy
    WHERE lower(public.normalize_farsi_text(label_fa)) = lower(v_clean_label)
    LIMIT 1;

    IF v_existing_id IS NOT NULL THEN
      UPDATE public.taxonomy
      SET
        label_fa = v_clean_label,
        category = v_seed.category,
        is_approved = true
      WHERE id = v_existing_id;
    ELSE
      INSERT INTO public.taxonomy (label_fa, category, is_approved)
      VALUES (v_clean_label, v_seed.category, true);
    END IF;
  END LOOP;
END $$;

-- 4. Harden search_tags (backward-compatible return signature: id, label_fa)
CREATE OR REPLACE FUNCTION public.search_tags (
  search_term text    DEFAULT ''::text,
  limit_val   integer DEFAULT 50
)
RETURNS TABLE (
  id       uuid,
  label_fa text
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_term text;
  v_escaped text;
BEGIN
  v_term := COALESCE(public.normalize_farsi_text(search_term), '');
  v_escaped := public.escape_like_pattern(v_term);

  RETURN QUERY
  SELECT
    t.id,
    t.label_fa
  FROM public.taxonomy t
  LEFT JOIN public.edition_tags et ON et.taxonomy_id = t.id
  WHERE t.is_approved = true
    AND (
      v_term = ''
      OR t.label_fa ILIKE '%' || v_escaped || '%' ESCAPE '\'
    )
  GROUP BY t.id, t.label_fa
  ORDER BY
    CASE WHEN v_term <> '' AND t.label_fa ILIKE v_escaped || '%' ESCAPE '\' THEN 0 ELSE 1 END,
    COUNT(et.farsi_edition_id) DESC,
    t.label_fa ASC
  LIMIT GREATEST(1, LEAST(COALESCE(limit_val, 50), 200));
END;
$function$;

GRANT EXECUTE ON FUNCTION public.search_tags(text, integer) TO anon, authenticated, service_role;

-- 5. Public catalog RPC for grouped standardized tag picker
CREATE OR REPLACE FUNCTION public.list_approved_taxonomy_tags ()
RETURNS TABLE (
  id            uuid,
  label_fa      text,
  category      text,
  edition_count bigint
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
  RETURN QUERY
  SELECT
    t.id,
    t.label_fa,
    t.category,
    COUNT(et.farsi_edition_id)::bigint AS edition_count
  FROM public.taxonomy t
  LEFT JOIN public.edition_tags et ON et.taxonomy_id = t.id
  WHERE t.is_approved = true
  GROUP BY t.id, t.label_fa, t.category
  ORDER BY
    CASE t.category
      WHEN 'genre' THEN 1
      WHEN 'form' THEN 2
      WHEN 'theme' THEN 3
      WHEN 'period' THEN 4
      WHEN 'audience' THEN 5
      ELSE 6
    END,
    COUNT(et.farsi_edition_id) DESC,
    t.label_fa ASC;
END;
$function$;

GRANT EXECUTE ON FUNCTION public.list_approved_taxonomy_tags() TO anon, authenticated, service_role;

-- 6. Moderator/Admin RPC: list_taxonomy_for_moderation
CREATE OR REPLACE FUNCTION public.list_taxonomy_for_moderation (
  p_search          text DEFAULT ''::text,
  p_category        text DEFAULT 'all'::text,
  p_approved_filter text DEFAULT 'all'::text
)
RETURNS TABLE (
  id            uuid,
  label_fa      text,
  category      text,
  is_approved   boolean,
  edition_count bigint,
  created_at    timestamptz
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_role text;
  v_term text;
  v_escaped text;
  v_cat text;
  v_appr text;
BEGIN
  v_role := public.get_user_role()::text;
  IF v_role NOT IN ('moderator', 'admin') THEN
    RAISE EXCEPTION 'فقط ویراستاران و مدیران به مدیریت برچسب‌ها دسترسی دارند.';
  END IF;

  v_term := COALESCE(public.normalize_farsi_text(p_search), '');
  v_escaped := public.escape_like_pattern(v_term);
  v_cat := COALESCE(NULLIF(btrim(p_category), ''), 'all');
  v_appr := COALESCE(NULLIF(btrim(p_approved_filter), ''), 'all');

  RETURN QUERY
  SELECT
    t.id,
    t.label_fa,
    t.category,
    COALESCE(t.is_approved, false) AS is_approved,
    COUNT(et.farsi_edition_id)::bigint AS edition_count,
    t.created_at
  FROM public.taxonomy t
  LEFT JOIN public.edition_tags et ON et.taxonomy_id = t.id
  WHERE (v_term = '' OR t.label_fa ILIKE '%' || v_escaped || '%' ESCAPE '\')
    AND (v_cat = 'all' OR t.category = v_cat)
    AND (
      v_appr = 'all'
      OR (v_appr = 'approved' AND COALESCE(t.is_approved, false) = true)
      OR (v_appr = 'pending' AND COALESCE(t.is_approved, false) = false)
    )
  GROUP BY t.id, t.label_fa, t.category, t.is_approved, t.created_at
  ORDER BY
    COALESCE(t.is_approved, false) ASC,
    CASE t.category
      WHEN 'user_tag' THEN 0
      WHEN 'genre' THEN 1
      WHEN 'form' THEN 2
      WHEN 'theme' THEN 3
      WHEN 'period' THEN 4
      WHEN 'audience' THEN 5
      ELSE 6
    END,
    COUNT(et.farsi_edition_id) DESC,
    t.label_fa ASC;
END;
$function$;

REVOKE ALL ON FUNCTION public.list_taxonomy_for_moderation(text, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.list_taxonomy_for_moderation(text, text, text) TO authenticated, service_role;

-- 7. Moderator/Admin RPC: upsert_taxonomy_tag
CREATE OR REPLACE FUNCTION public.upsert_taxonomy_tag (
  p_id          uuid    DEFAULT NULL,
  p_label_fa    text    DEFAULT NULL,
  p_category    text    DEFAULT 'user_tag'::text,
  p_is_approved boolean DEFAULT true
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_role text;
  v_label text;
  v_cat text;
  v_conflict_id uuid;
  v_existing public.taxonomy%ROWTYPE;
  v_result public.taxonomy%ROWTYPE;
BEGIN
  v_role := public.get_user_role()::text;
  IF v_role NOT IN ('moderator', 'admin') THEN
    RETURN jsonb_build_object('success', false, 'error', 'فقط ویراستاران و مدیران مجاز به مدیریت برچسب‌ها هستند.');
  END IF;

  v_label := public.normalize_farsi_text(p_label_fa);
  IF v_label IS NULL OR char_length(v_label) < 1 OR char_length(v_label) > 80 THEN
    RETURN jsonb_build_object('success', false, 'error', 'عنوان برچسب باید بین ۱ تا ۸۰ نویسه باشد.');
  END IF;

  v_cat := COALESCE(NULLIF(btrim(p_category), ''), 'user_tag');
  IF v_cat NOT IN ('genre', 'form', 'theme', 'period', 'audience', 'user_tag') THEN
    RETURN jsonb_build_object('success', false, 'error', 'دستهٔ برچسب نامعتبر است.');
  END IF;

  IF p_id IS NOT NULL THEN
    SELECT * INTO v_existing
    FROM public.taxonomy
    WHERE id = p_id
    FOR UPDATE;

    IF NOT FOUND THEN
      RETURN jsonb_build_object('success', false, 'error', 'برچسب مورد نظر یافت نشد.');
    END IF;

    SELECT id INTO v_conflict_id
    FROM public.taxonomy
    WHERE lower(public.normalize_farsi_text(label_fa)) = lower(v_label)
      AND id <> p_id
    LIMIT 1;

    IF v_conflict_id IS NOT NULL THEN
      RETURN jsonb_build_object(
        'success', false,
        'error', 'برچسبی با همین نام استاندارد از قبل وجود دارد. برای یکی کردن آن‌ها از گزینهٔ «ادغام» استفاده کنید.'
      );
    END IF;

    UPDATE public.taxonomy
    SET
      label_fa = v_label,
      category = v_cat,
      is_approved = COALESCE(p_is_approved, true)
    WHERE id = p_id
    RETURNING * INTO v_result;
  ELSE
    SELECT id INTO v_conflict_id
    FROM public.taxonomy
    WHERE lower(public.normalize_farsi_text(label_fa)) = lower(v_label)
    LIMIT 1;

    IF v_conflict_id IS NOT NULL THEN
      RETURN jsonb_build_object(
        'success', false,
        'error', 'این برچسب از قبل در فهرست وجود دارد.'
      );
    END IF;

    INSERT INTO public.taxonomy (label_fa, category, is_approved)
    VALUES (v_label, v_cat, COALESCE(p_is_approved, true))
    RETURNING * INTO v_result;
  END IF;

  RETURN jsonb_build_object(
    'success', true,
    'id', v_result.id,
    'label_fa', v_result.label_fa,
    'category', v_result.category,
    'is_approved', v_result.is_approved
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.upsert_taxonomy_tag(uuid, text, text, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.upsert_taxonomy_tag(uuid, text, text, boolean) TO authenticated, service_role;

-- 8. Moderator/Admin RPC: merge_taxonomy_tags (atomic reassignment + delete)
CREATE OR REPLACE FUNCTION public.merge_taxonomy_tags (
  p_source_id uuid,
  p_target_id uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_role text;
  v_source public.taxonomy%ROWTYPE;
  v_target public.taxonomy%ROWTYPE;
  v_moved_count integer := 0;
BEGIN
  v_role := public.get_user_role()::text;
  IF v_role NOT IN ('moderator', 'admin') THEN
    RETURN jsonb_build_object('success', false, 'error', 'فقط ویراستاران و مدیران مجاز به ادغام برچسب‌ها هستند.');
  END IF;

  IF p_source_id IS NULL OR p_target_id IS NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'برچسب مبدأ و مقصد باید مشخص باشند.');
  END IF;

  IF p_source_id = p_target_id THEN
    RETURN jsonb_build_object('success', false, 'error', 'برچسب مبدأ و مقصد نمی‌توانند یکسان باشند.');
  END IF;

  -- Lock both rows in deterministic UUID order to prevent deadlocks
  PERFORM 1
  FROM public.taxonomy
  WHERE id IN (p_source_id, p_target_id)
  ORDER BY id ASC
  FOR UPDATE;

  SELECT * INTO v_source FROM public.taxonomy WHERE id = p_source_id;
  SELECT * INTO v_target FROM public.taxonomy WHERE id = p_target_id;

  IF v_source.id IS NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'برچسب مبدأ یافت نشد.');
  END IF;

  IF v_target.id IS NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'برچسب مقصد یافت نشد.');
  END IF;

  -- Count links on source before reassignment
  SELECT COUNT(*)::integer INTO v_moved_count
  FROM public.edition_tags
  WHERE taxonomy_id = p_source_id;

  -- Move edition_tags to target without violating composite primary key
  INSERT INTO public.edition_tags (farsi_edition_id, taxonomy_id)
  SELECT et.farsi_edition_id, p_target_id
  FROM public.edition_tags et
  WHERE et.taxonomy_id = p_source_id
  ON CONFLICT DO NOTHING;

  -- Reparent any child tags
  UPDATE public.taxonomy
  SET parent_id = p_target_id
  WHERE parent_id = p_source_id
    AND id <> p_target_id;

  -- Ensure target is approved if source was approved
  IF COALESCE(v_source.is_approved, false) = true AND COALESCE(v_target.is_approved, false) = false THEN
    UPDATE public.taxonomy
    SET is_approved = true
    WHERE id = p_target_id;
  END IF;

  -- Delete source tag (cascades remaining source edition_tags rows)
  DELETE FROM public.taxonomy WHERE id = p_source_id;

  RETURN jsonb_build_object(
    'success', true,
    'moved_editions', v_moved_count,
    'source_label_fa', v_source.label_fa,
    'target_id', v_target.id,
    'target_label_fa', v_target.label_fa
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.merge_taxonomy_tags(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.merge_taxonomy_tags(uuid, uuid) TO authenticated, service_role;

-- 9. Moderator/Admin RPC: delete_taxonomy_tag
CREATE OR REPLACE FUNCTION public.delete_taxonomy_tag (
  p_tag_id uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_role text;
  v_existing public.taxonomy%ROWTYPE;
  v_detached_count integer := 0;
BEGIN
  v_role := public.get_user_role()::text;
  IF v_role NOT IN ('moderator', 'admin') THEN
    RETURN jsonb_build_object('success', false, 'error', 'فقط ویراستاران و مدیران مجاز به حذف برچسب‌ها هستند.');
  END IF;

  IF p_tag_id IS NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'شناسهٔ برچسب مشخص نشده است.');
  END IF;

  SELECT * INTO v_existing
  FROM public.taxonomy
  WHERE id = p_tag_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'برچسب مورد نظر یافت نشد.');
  END IF;

  SELECT COUNT(*)::integer INTO v_detached_count
  FROM public.edition_tags
  WHERE taxonomy_id = p_tag_id;

  UPDATE public.taxonomy
  SET parent_id = NULL
  WHERE parent_id = p_tag_id;

  DELETE FROM public.taxonomy WHERE id = p_tag_id;

  RETURN jsonb_build_object(
    'success', true,
    'deleted_id', p_tag_id,
    'deleted_label_fa', v_existing.label_fa,
    'detached_editions', v_detached_count
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.delete_taxonomy_tag(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.delete_taxonomy_tag(uuid) TO authenticated, service_role;
