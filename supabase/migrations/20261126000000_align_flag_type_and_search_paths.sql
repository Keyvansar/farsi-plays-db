-- ══════════════════════════════════════════════════════════════════
-- Align flag_type_enum with UI options and pin search_path = public
-- on all remaining public application functions.
-- ══════════════════════════════════════════════════════════════════

ALTER TYPE public.flag_type_enum ADD VALUE IF NOT EXISTS 'wrong_info';
ALTER TYPE public.flag_type_enum ADD VALUE IF NOT EXISTS 'spam';
ALTER TYPE public.flag_type_enum ADD VALUE IF NOT EXISTS 'copyright';

ALTER FUNCTION public.get_user_role() SET search_path = public;
ALTER FUNCTION public.immutable_array_to_string(text[], text) SET search_path = public;
ALTER FUNCTION public.normalize_farsi_text(text) SET search_path = public;
ALTER FUNCTION public.search_archive(text) SET search_path = public;
ALTER FUNCTION public.trg_normalize_farsi_editions() SET search_path = public;
ALTER FUNCTION public.trg_normalize_taxonomy() SET search_path = public;
ALTER FUNCTION public.trg_normalize_works() SET search_path = public;
ALTER FUNCTION public.update_updated_at() SET search_path = public;
ALTER FUNCTION public.validate_translator_requirement() SET search_path = public;
