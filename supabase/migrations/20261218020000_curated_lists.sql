-- ============================================================================
-- Migration: 20261218020000_curated_lists.sql
-- Purpose: Curated Lists (فهرست‌های موضوعی و ویراستاری‌شده)
--   Supports Phase 1:
--     1. Dynamic filter-based lists (list_type = 'dynamic') powered by filter_params
--     2. Editorial hand-picked lists (list_type = 'editorial') with ordered plays
--        and optional per-play curator_note
--   Future-proofed for Phase 2 user-created shareable lists via owner_type ('editorial' | 'user').
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.curated_lists (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9][a-z0-9-]{1,98}[a-z0-9]$'),
  title text NOT NULL CHECK (char_length(trim(title)) BETWEEN 2 AND 140),
  subtitle text,
  description text,
  category text NOT NULL DEFAULT 'thematic'
    CHECK (category IN ('period', 'thematic', 'stage', 'editorial')),
  list_type text NOT NULL DEFAULT 'dynamic'
    CHECK (list_type IN ('dynamic', 'editorial')),
  owner_type text NOT NULL DEFAULT 'editorial'
    CHECK (owner_type IN ('editorial', 'user')),
  filter_params jsonb NOT NULL DEFAULT '{}'::jsonb,
  is_published boolean NOT NULL DEFAULT true,
  is_featured boolean NOT NULL DEFAULT false,
  display_order integer NOT NULL DEFAULT 100,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.curated_list_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  list_id uuid NOT NULL REFERENCES public.curated_lists(id) ON DELETE CASCADE,
  edition_id uuid NOT NULL REFERENCES public.farsi_editions(id) ON DELETE CASCADE,
  position integer NOT NULL DEFAULT 0,
  curator_note text,
  added_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT curated_list_items_list_edition_unique UNIQUE (list_id, edition_id)
);

CREATE INDEX IF NOT EXISTS idx_curated_lists_pub_order
  ON public.curated_lists (is_published, is_featured DESC, display_order ASC, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_curated_lists_category
  ON public.curated_lists (category, is_published);

CREATE INDEX IF NOT EXISTS idx_curated_list_items_list_pos
  ON public.curated_list_items (list_id, position ASC, created_at ASC);

CREATE INDEX IF NOT EXISTS idx_curated_list_items_edition
  ON public.curated_list_items (edition_id);

-- ── updated_at trigger ───────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.touch_curated_lists_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'public'
AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_curated_lists_updated_at ON public.curated_lists;
CREATE TRIGGER trg_curated_lists_updated_at
  BEFORE UPDATE ON public.curated_lists
  FOR EACH ROW
  EXECUTE FUNCTION public.touch_curated_lists_updated_at();

-- ── Least-privilege grants & Row-Level Security ──────────────────────────────
REVOKE ALL ON TABLE public.curated_lists, public.curated_list_items
  FROM PUBLIC, anon, authenticated;

GRANT SELECT ON TABLE public.curated_lists, public.curated_list_items
  TO anon, authenticated, service_role;

GRANT INSERT, UPDATE, DELETE ON TABLE public.curated_lists, public.curated_list_items
  TO authenticated, service_role;

ALTER TABLE public.curated_lists ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.curated_list_items ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "curated_lists_public_read" ON public.curated_lists;
CREATE POLICY "curated_lists_public_read"
  ON public.curated_lists
  FOR SELECT
  USING (
    is_published = true
    OR public.get_user_role() IN ('moderator'::public.user_role_enum, 'admin'::public.user_role_enum)
  );

DROP POLICY IF EXISTS "curated_lists_moderator_write" ON public.curated_lists;
CREATE POLICY "curated_lists_moderator_write"
  ON public.curated_lists
  FOR ALL
  USING (
    public.get_user_role() IN ('moderator'::public.user_role_enum, 'admin'::public.user_role_enum)
  )
  WITH CHECK (
    public.get_user_role() IN ('moderator'::public.user_role_enum, 'admin'::public.user_role_enum)
  );

DROP POLICY IF EXISTS "curated_list_items_public_read" ON public.curated_list_items;
CREATE POLICY "curated_list_items_public_read"
  ON public.curated_list_items
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1
      FROM public.curated_lists cl
      WHERE cl.id = curated_list_items.list_id
        AND (
          cl.is_published = true
          OR public.get_user_role() IN ('moderator'::public.user_role_enum, 'admin'::public.user_role_enum)
        )
    )
  );

DROP POLICY IF EXISTS "curated_list_items_moderator_write" ON public.curated_list_items;
CREATE POLICY "curated_list_items_moderator_write"
  ON public.curated_list_items
  FOR ALL
  USING (
    public.get_user_role() IN ('moderator'::public.user_role_enum, 'admin'::public.user_role_enum)
  )
  WITH CHECK (
    public.get_user_role() IN ('moderator'::public.user_role_enum, 'admin'::public.user_role_enum)
  );

-- ── RPC: list_curated_lists ──────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.list_curated_lists(
  p_include_unpublished boolean DEFAULT false
)
RETURNS TABLE (
  id uuid,
  slug text,
  title text,
  subtitle text,
  description text,
  category text,
  list_type text,
  owner_type text,
  filter_params jsonb,
  is_published boolean,
  is_featured boolean,
  display_order integer,
  item_count bigint,
  created_at timestamptz,
  updated_at timestamptz
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_can_moderate boolean := public.get_user_role() IN (
    'moderator'::public.user_role_enum,
    'admin'::public.user_role_enum
  );
BEGIN
  RETURN QUERY
  SELECT
    cl.id,
    cl.slug,
    cl.title,
    cl.subtitle,
    cl.description,
    cl.category,
    cl.list_type,
    cl.owner_type,
    cl.filter_params,
    cl.is_published,
    cl.is_featured,
    cl.display_order,
    COALESCE(cnt.item_count, 0)::bigint AS item_count,
    cl.created_at,
    cl.updated_at
  FROM public.curated_lists cl
  LEFT JOIN LATERAL (
    SELECT COUNT(*)::bigint AS item_count
    FROM public.curated_list_items cli
    JOIN public.farsi_editions e ON e.id = cli.edition_id
    WHERE cli.list_id = cl.id
      AND COALESCE(e.is_auto_hidden, false) = false
  ) cnt ON true
  WHERE (
    cl.is_published = true
    OR (p_include_unpublished AND v_can_moderate)
  )
  ORDER BY
    cl.is_featured DESC,
    cl.display_order ASC,
    cl.created_at DESC;
END;
$$;

REVOKE ALL ON FUNCTION public.list_curated_lists(boolean) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.list_curated_lists(boolean) TO anon, authenticated, service_role;

-- ── RPC: get_curated_list_detail ─────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.get_curated_list_detail(
  p_slug text
)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_can_moderate boolean := public.get_user_role() IN (
    'moderator'::public.user_role_enum,
    'admin'::public.user_role_enum
  );
  v_list record;
  v_items jsonb := '[]'::jsonb;
BEGIN
  SELECT cl.*
  INTO v_list
  FROM public.curated_lists cl
  WHERE cl.slug = trim(p_slug)
    AND (cl.is_published = true OR v_can_moderate)
  LIMIT 1;

  IF NOT FOUND THEN
    RETURN NULL;
  END IF;

  IF v_list.list_type = 'editorial' THEN
    SELECT COALESCE(
      jsonb_agg(
        jsonb_build_object(
          'id', cli.id,
          'edition_id', cli.edition_id,
          'position', cli.position,
          'curator_note', cli.curator_note,
          'created_at', cli.created_at,
          'edition', jsonb_build_object(
            'id', e.id,
            'work_id', e.work_id,
            'title_fa', e.title_fa,
            'publisher', e.publisher,
            'publication_status', e.publication_status,
            'publication_year_solar', e.publication_year_solar,
            'publication_year_gregorian', e.publication_year_gregorian,
            'original_year', e.original_year,
            'original_year_calendar', e.original_year_calendar,
            'page_count', e.page_count,
            'page_range', e.page_range,
            'position_in_book', e.position_in_book,
            'isbn', e.isbn,
            'synopsis', e.synopsis,
            'cast_men', e.cast_men,
            'cast_women', e.cast_women,
            'cast_nonspecific', e.cast_nonspecific,
            'cast_total', e.cast_total,
            'duration_minutes', e.duration_minutes,
            'cast_age_groups', COALESCE(e.cast_age_groups, ARRAY[]::text[]),
            'is_in_collection', COALESCE(e.is_in_collection, false),
            'collection_title', e.collection_title,
            'translator_fa', COALESCE(e.translator_fa, ARRAY[]::text[]),
            'translator_latin', COALESCE(e.translator_latin, ARRAY[]::text[]),
            'translated_from_language', e.translated_from_language,
            'is_verified', COALESCE(e.is_verified, false),
            'is_auto_hidden', COALESCE(e.is_auto_hidden, false),
            'flag_count', COALESCE(e.flag_count, 0),
            'book_id', e.book_id,
            'created_at', e.created_at,
            'works', jsonb_build_object(
              'id', w.id,
              'playwright_fa', COALESCE(w.playwright_fa, ARRAY[]::text[]),
              'playwright_latin', COALESCE(w.playwright_latin, ARRAY[]::text[]),
              'original_title', w.original_title,
              'title_en', w.title_en,
              'source_language', w.source_language,
              'alternative_titles', COALESCE(w.alternative_titles, ARRAY[]::text[])
            ),
            'edition_tags', COALESCE((
              SELECT jsonb_agg(
                jsonb_build_object(
                  'taxonomy_id', et.taxonomy_id,
                  'taxonomy', jsonb_build_object(
                    'id', t.id,
                    'label_fa', t.label_fa,
                    'category', t.category
                  )
                )
              )
              FROM public.edition_tags et
              JOIN public.taxonomy t ON t.id = et.taxonomy_id
              WHERE et.farsi_edition_id = e.id
            ), '[]'::jsonb),
            'external_references', COALESCE((
              SELECT jsonb_agg(
                jsonb_build_object(
                  'id', er.id,
                  'url', er.url,
                  'title', er.title,
                  'ref_type', er.ref_type
                )
              )
              FROM public.external_references er
              WHERE er.farsi_edition_id = e.id
            ), '[]'::jsonb),
            'productions', COALESCE((
              SELECT jsonb_agg(
                jsonb_build_object(
                  'id', p.id,
                  'director_fa', p.director_fa,
                  'venue', p.venue,
                  'city', p.city,
                  'year_solar', p.year_solar,
                  'theater_group', p.theater_group,
                  'festival', p.festival,
                  'is_premiere', p.is_premiere
                )
                ORDER BY p.is_premiere DESC, p.year_solar ASC NULLS LAST
              )
              FROM public.productions p
              WHERE p.farsi_edition_id = e.id
                AND COALESCE(p.is_auto_hidden, false) = false
            ), '[]'::jsonb)
          )
        )
        ORDER BY cli.position ASC, cli.created_at ASC
      ),
      '[]'::jsonb
    )
    INTO v_items
    FROM public.curated_list_items cli
    JOIN public.farsi_editions e ON e.id = cli.edition_id
    JOIN public.works w ON w.id = e.work_id
    WHERE cli.list_id = v_list.id
      AND COALESCE(e.is_auto_hidden, false) = false;
  END IF;

  RETURN jsonb_build_object(
    'list', jsonb_build_object(
      'id', v_list.id,
      'slug', v_list.slug,
      'title', v_list.title,
      'subtitle', v_list.subtitle,
      'description', v_list.description,
      'category', v_list.category,
      'list_type', v_list.list_type,
      'owner_type', v_list.owner_type,
      'filter_params', v_list.filter_params,
      'is_published', v_list.is_published,
      'is_featured', v_list.is_featured,
      'display_order', v_list.display_order,
      'item_count', jsonb_array_length(v_items),
      'created_at', v_list.created_at,
      'updated_at', v_list.updated_at
    ),
    'items', v_items
  );
END;
$$;

REVOKE ALL ON FUNCTION public.get_curated_list_detail(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_curated_list_detail(text) TO anon, authenticated, service_role;

-- ── Seed initial dynamic filter lists (idempotent) ───────────────────────────
INSERT INTO public.curated_lists (
  slug, title, subtitle, description, category, list_type, owner_type,
  filter_params, is_published, is_featured, display_order
)
VALUES
  (
    'iranian-plays-1350s',
    'نمایشنامه‌های ایرانی دههٔ ۱۳۵۰',
    'آثار تألیفی فارسی نوشته‌شده در سال‌های ۱۳۵۰ تا ۱۳۵۹ خورشیدی',
    'فهرست پویا از نمایشنامه‌های تألیفی فارسی که تاریخ نگارش آن‌ها در دههٔ ۱۳۵۰ خورشیدی ثبت شده است. با افزودن سال نگارش به آثار فاقد تاریخ، این فهرست به‌طور خودکار کامل‌تر می‌شود.',
    'period',
    'dynamic',
    'editorial',
    '{"src":"fa","wymin":"1350","wymax":"1359","wycal":"solar","sort":"written_year_asc"}'::jsonb,
    true,
    true,
    10
  ),
  (
    'iranian-plays-1340s',
    'نمایشنامه‌های ایرانی دههٔ ۱۳۴۰',
    'آثار تألیفی فارسی نوشته‌شده در سال‌های ۱۳۴۰ تا ۱۳۴۹ خورشیدی',
    'آثار تألیفی نمایشنامه‌نویسان ایرانی در دههٔ ۱۳۴۰ خورشیدی؛ یکی از دوره‌های بنیادین شکل‌گیری نمایشنامه‌نویسی معاصر ایران.',
    'period',
    'dynamic',
    'editorial',
    '{"src":"fa","wymin":"1340","wymax":"1349","wycal":"solar","sort":"written_year_asc"}'::jsonb,
    true,
    true,
    20
  ),
  (
    'iranian-plays-1360s',
    'نمایشنامه‌های ایرانی دههٔ ۱۳۶۰',
    'آثار تألیفی فارسی نوشته‌شده در سال‌های ۱۳۶۰ تا ۱۳۶۹ خورشیدی',
    'نمایشنامه‌های تألیفی فارسی نوشته‌شده در دههٔ ۱۳۶۰ خورشیدی، مرتب‌شده بر پایهٔ سال نگارش.',
    'period',
    'dynamic',
    'editorial',
    '{"src":"fa","wymin":"1360","wymax":"1369","wycal":"solar","sort":"written_year_asc"}'::jsonb,
    true,
    false,
    30
  ),
  (
    'iranian-plays-1370s-1380s',
    'نمایشنامه‌های ایرانی دهه‌های ۱۳۷۰ و ۱۳۸۰',
    'آثار تألیفی فارسی نوشته‌شده در سال‌های ۱۳۷۰ تا ۱۳۸۹ خورشیدی',
    'مروری بر نمایشنامه‌نویسی معاصر ایران در دو دههٔ ۱۳۷۰ و ۱۳۸۰ خورشیدی.',
    'period',
    'dynamic',
    'editorial',
    '{"src":"fa","wymin":"1370","wymax":"1389","wycal":"solar","sort":"written_year_asc"}'::jsonb,
    true,
    false,
    40
  ),
  (
    'classical-ancient-drama',
    'درام باستان و کلاسیک (پیش از میلاد)',
    'تراژدی‌ها و کمدی‌های یونان و روم باستان در ترجمه‌های فارسی',
    'آثاری که تاریخ نگارش آن‌ها پیش از میلاد مسیح ثبت شده است؛ از آیسخولوس، سوفوکل و اوریپید تا آریستوفان و پلاتوس.',
    'period',
    'dynamic',
    'editorial',
    '{"wymin":"-600","wymax":"-1","wycal":"gregorian","sort":"written_year_asc"}'::jsonb,
    true,
    false,
    50
  ),
  (
    'monologues',
    'تک‌گویی‌ها و نمایشنامه‌های تک‌نفره',
    'متن‌های مناسب اجرای تک‌نفره و تمرین بازیگری',
    'فهرست پویا از نمایشنامه‌هایی که برای یک بازیگر (مونولوگ) نوشته یا ترجمه شده‌اند.',
    'stage',
    'dynamic',
    'editorial',
    '{"mono":"1","sort":"newest"}'::jsonb,
    true,
    true,
    60
  ),
  (
    'small-cast-plays',
    'نمایشنامه‌های کم‌پرسوناژ (۲ تا ۴ بازیگر)',
    'گزینه‌های کاربردی برای گروه‌های کوچک و سالن‌های بلک‌باکس',
    'آثاری با مجموع ۲ تا ۴ بازیگر؛ مناسب برای گروه‌های دانشجویی، تمرین‌های کارگاهی و تولیدهای کم‌هزینه.',
    'stage',
    'dynamic',
    'editorial',
    '{"cmin":"2","cmax":"4","sort":"newest"}'::jsonb,
    true,
    true,
    70
  ),
  (
    'short-plays',
    'نمایشنامه‌های کوتاه (تا ۶۰ دقیقه)',
    'متن‌های تک‌پرده‌ای و اجراهای زیر یک ساعت',
    'نمایشنامه‌هایی که مدت زمان تقریبی اجرای آن‌ها حداکثر ۶۰ دقیقه ثبت شده است.',
    'stage',
    'dynamic',
    'editorial',
    '{"dmax":"60","sort":"newest"}'::jsonb,
    true,
    false,
    80
  ),
  (
    'multi-edition-classics',
    'آثار دارای چند ترجمه یا چاپ',
    'مناسب پژوهشگران و مطالعهٔ تطبیقی ترجمه‌ها',
    'نمایشنامه‌هایی که بیش از یک نسخه، ترجمه یا چاپ از آن‌ها در پایگاه ثبت شده است و امکان مقایسهٔ کنار هم آن‌ها وجود دارد.',
    'thematic',
    'dynamic',
    'editorial',
    '{"multi":"1","sort":"newest"}'::jsonb,
    true,
    true,
    90
  ),
  (
    'relay-translations',
    'ترجمه‌های باواسطه',
    'آثاری که از زبانی غیر از زبان مبدأ اثر به فارسی ترجمه شده‌اند',
    'فهرست پژوهشی نمایشنامه‌هایی که از طریق زبان واسط (مانند ترجمهٔ اثر روسی یا آلمانی از روی متن انگلیسی یا فرانسوی) به فارسی برگردانده شده‌اند.',
    'thematic',
    'dynamic',
    'editorial',
    '{"relay":"1","sort":"newest"}'::jsonb,
    true,
    false,
    100
  ),
  (
    'staged-unpublished',
    'آثار اجراشدهٔ چاپ‌نشده',
    'نمایشنامه‌هایی که روی صحنه رفته‌اند اما هنوز به چاپ نرسیده‌اند',
    'بخشی از حافظهٔ تئاتر ایران که به صورت کتاب منتشر نشده اما سابقهٔ اجرای صحنه‌ای آن در پایگاه ثبت شده است.',
    'stage',
    'dynamic',
    'editorial',
    '{"view":"productions","status":"staged_unpublished","sort":"newest"}'::jsonb,
    true,
    false,
    110
  )
ON CONFLICT (slug) DO NOTHING;
