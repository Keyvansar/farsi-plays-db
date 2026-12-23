-- ============================================================================
-- Migration: 20261223030000_persian_orthography_search_parity.sql
-- Purpose:
--   Bring PostgreSQL `public.normalize_farsi_search_key(text)` into 100% parity
--   with client-side `normalizeFarsiSearchKey` so users can search using ANY
--   Persian orthographic variant (جستجو / جست‌وجو / جست و جو, گفتگو / گفت‌وگو,
--   موسسه / مؤسسه, خانه‌ی / خانه ی / خانهٔ / خانۀ / خانه, مسئله / مساله / مسأله,
--   مسئول / مسوول / مسؤول, هیئت / هیات / هیأت, تئاتر / تاتر / تآتر, etc.)
--   and find matching catalog records regardless of the stored spelling.
--   Reindexes all dependent trigram expression indexes safely & idempotently.
-- ============================================================================

CREATE OR REPLACE FUNCTION public.normalize_farsi_search_key(input_text text)
RETURNS text
LANGUAGE plpgsql
IMMUTABLE
SET search_path TO 'public'
AS $$
DECLARE
  v text;
BEGIN
  v := public.normalize_farsi_text(input_text);
  IF v IS NULL THEN
    RETURN NULL;
  END IF;

  -- Strip Arabic/Persian diacritics (fatha, kasra, damma, shadda, sukun, hamza above/below, tatweel)
  v := regexp_replace(v, E'[\u064B-\u065F\u0670\u0640]', '', 'g');

  -- Unify orthographic variants: ۀ -> ه, آ/أ/إ/ٱ -> ا, ؤ -> و, ئ -> ی
  v := translate(v, 'ۀآأإٱؤئ', 'هااااوی');

  -- Unify trailing ezafe after silent ه: خانه‌ی / خانه ی -> خانه
  v := regexp_replace(v, 'ه' || chr(8204) || 'ی(?=$|[\s،؛.()«»:\-\/؟!])', 'ه', 'g');
  v := regexp_replace(v, 'ه ی(?=$|[\s،؛.()«»:\-\/؟!])', 'ه', 'g');

  -- Remove ZWNJ so زندگی‌نامه / زندگینامه, کتاب‌خانه / کتابخانه, گفت‌وگو / گفتوگو match seamlessly
  v := replace(v, chr(8204), '');

  -- Unify multi-character Persian spelling equivalences
  v := regexp_replace(v, 'جست\s*و\s*جو', 'جستجو', 'g');
  v := regexp_replace(v, 'گفت\s*و\s*گو', 'گفتگو', 'g');
  v := replace(v, 'مسیله', 'مساله');
  v := regexp_replace(v, 'مس[یو]ول', 'مسول', 'g');
  v := replace(v, 'هییت', 'هیات');
  v := replace(v, 'تیاتر', 'تاتر');

  -- Normalize Latin case & collapse whitespace
  v := btrim(regexp_replace(lower(v), '\s+', ' ', 'g'));

  RETURN NULLIF(v, '');
END;
$$;

GRANT EXECUTE ON FUNCTION public.normalize_farsi_search_key(text) TO anon, authenticated, service_role;

-- Reindex all expression indexes backed by normalize_farsi_search_key / normalize_farsi_compact_key
DO $$
DECLARE
  v_idx text;
  v_indexes text[] := ARRAY[
    'idx_farsi_editions_title_search_key_trgm',
    'idx_books_title_search_key_trgm',
    'idx_farsi_editions_publisher_search_key_trgm',
    'idx_books_publisher_search_key_trgm',
    'idx_farsi_editions_collection_title_search_key_trgm',
    'idx_works_original_title_search_key_trgm',
    'idx_productions_city_search_key_trgm',
    'idx_productions_venue_search_key_trgm',
    'idx_productions_festival_search_key_trgm',
    'idx_productions_theater_group_search_key_trgm',
    'idx_farsi_editions_title_compact_key_trgm',
    'idx_books_title_compact_key_trgm',
    'idx_farsi_editions_publisher_compact_key_trgm',
    'idx_works_original_title_compact_key_trgm'
  ];
BEGIN
  FOREACH v_idx IN ARRAY v_indexes LOOP
    IF to_regclass('public.' || v_idx) IS NOT NULL THEN
      EXECUTE format('REINDEX INDEX public.%I', v_idx);
    END IF;
  END LOOP;
END;
$$;
