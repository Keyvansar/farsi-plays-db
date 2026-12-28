-- ============================================================================
-- Migration: 20261228010000_guard_relay_translation_language.sql
-- Enforce cross-table integrity for relay / second-hand translations
-- (`public.farsi_editions.translated_from_language` vs `public.works.source_language`):
--   1. Idempotently clear any legacy rows where translated_from_language matches
--      works.source_language or where the work's source_language is 'fa'.
--   2. Add BEFORE INSERT OR UPDATE trigger on public.farsi_editions rejecting
--      translated_from_language = 'fa', translated_from_language on Persian
--      original works, or translated_from_language = works.source_language.
--   3. Add BEFORE UPDATE OF source_language trigger on public.works rejecting
--      changes that make an existing edition's translated_from_language invalid.
-- ============================================================================

UPDATE public.farsi_editions fe
SET translated_from_language = NULL
FROM public.works w
WHERE w.id = fe.work_id
  AND fe.translated_from_language IS NOT NULL
  AND (
    lower(btrim(w.source_language)) = 'fa'
    OR lower(btrim(fe.translated_from_language)) = lower(btrim(w.source_language))
    OR lower(btrim(fe.translated_from_language)) = 'fa'
  );

CREATE OR REPLACE FUNCTION public.guard_translated_from_language()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_relay text;
  v_source_lang text;
BEGIN
  IF NEW.translated_from_language IS NULL THEN
    RETURN NEW;
  END IF;

  v_relay := lower(btrim(NEW.translated_from_language));
  IF v_relay = 'fa' THEN
    RAISE EXCEPTION 'translated_from_language cannot be "fa"'
      USING ERRCODE = '23514';
  END IF;

  SELECT lower(btrim(w.source_language))
    INTO v_source_lang
  FROM public.works w
  WHERE w.id = NEW.work_id;

  IF v_source_lang = 'fa' THEN
    RAISE EXCEPTION 'translated_from_language cannot be set for Persian original works (source_language="fa")'
      USING ERRCODE = '23514';
  END IF;

  IF v_source_lang IS NOT NULL AND v_relay = v_source_lang THEN
    RAISE EXCEPTION 'translated_from_language ("%") must differ from works.source_language ("%") — leave NULL for direct translations', v_relay, v_source_lang
      USING ERRCODE = '23514';
  END IF;

  NEW.translated_from_language := v_relay;
  RETURN NEW;
END;
$function$;

DROP TRIGGER IF EXISTS trg_farsi_editions_guard_relay_language ON public.farsi_editions;
CREATE TRIGGER trg_farsi_editions_guard_relay_language
  BEFORE INSERT OR UPDATE OF translated_from_language, work_id
  ON public.farsi_editions
  FOR EACH ROW
  EXECUTE FUNCTION public.guard_translated_from_language();

CREATE OR REPLACE FUNCTION public.guard_work_source_language_against_relay()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_new_lang text;
BEGIN
  v_new_lang := lower(btrim(NEW.source_language));
  IF v_new_lang = lower(btrim(OLD.source_language)) THEN
    RETURN NEW;
  END IF;

  IF v_new_lang = 'fa' THEN
    IF EXISTS (
      SELECT 1
      FROM public.farsi_editions fe
      WHERE fe.work_id = NEW.id
        AND fe.translated_from_language IS NOT NULL
    ) THEN
      RAISE EXCEPTION 'Cannot set works.source_language to "fa" while an edition has translated_from_language set'
        USING ERRCODE = '23514';
    END IF;
  ELSIF EXISTS (
    SELECT 1
    FROM public.farsi_editions fe
    WHERE fe.work_id = NEW.id
      AND lower(btrim(fe.translated_from_language)) = v_new_lang
  ) THEN
    RAISE EXCEPTION 'Cannot set works.source_language to "%" while an edition lists translated_from_language = "%"', v_new_lang, v_new_lang
      USING ERRCODE = '23514';
  END IF;

  RETURN NEW;
END;
$function$;

DROP TRIGGER IF EXISTS trg_works_guard_source_language_relay ON public.works;
CREATE TRIGGER trg_works_guard_source_language_relay
  BEFORE UPDATE OF source_language
  ON public.works
  FOR EACH ROW
  EXECUTE FUNCTION public.guard_work_source_language_against_relay();
