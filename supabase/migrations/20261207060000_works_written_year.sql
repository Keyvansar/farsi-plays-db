-- ══════════════════════════════════════════════════════════════════
-- Add `written_year` (تاریخ نگارش) to `public.works` with BCE support
-- and keep `farsi_editions.original_year` synchronized automatically.
-- ══════════════════════════════════════════════════════════════════

ALTER TABLE public.works
  ADD COLUMN IF NOT EXISTS written_year integer;

ALTER TABLE public.works
  DROP CONSTRAINT IF EXISTS works_written_year_check;

ALTER TABLE public.works
  ADD CONSTRAINT works_written_year_check
  CHECK (written_year IS NULL OR (written_year BETWEEN -1000 AND 2200 AND written_year <> 0));

CREATE INDEX IF NOT EXISTS idx_works_written_year
  ON public.works (written_year)
  WHERE written_year IS NOT NULL;

-- Backfill `works.written_year` from existing `farsi_editions.original_year`
UPDATE public.works w
SET written_year = sub.yr
FROM (
  SELECT work_id, MIN(original_year) AS yr
  FROM public.farsi_editions
  WHERE original_year IS NOT NULL
    AND original_year BETWEEN -1000 AND 2200
    AND original_year <> 0
  GROUP BY work_id
) sub
WHERE w.id = sub.work_id
  AND w.written_year IS NULL;

-- Ensure all editions of a work with `written_year` also reflect it in `original_year`
UPDATE public.farsi_editions fe
SET original_year = w.written_year
FROM public.works w
WHERE fe.work_id = w.id
  AND w.written_year IS NOT NULL
  AND fe.original_year IS NULL;

-- Sync triggers:
-- 1) When `works.written_year` changes, propagate to `farsi_editions.original_year`
CREATE OR REPLACE FUNCTION public.trg_sync_work_written_year_to_editions() RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  IF NEW.written_year IS DISTINCT FROM OLD.written_year THEN
    UPDATE public.farsi_editions
    SET original_year = NEW.written_year
    WHERE work_id = NEW.id
      AND original_year IS DISTINCT FROM NEW.written_year;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS sync_work_written_year_to_editions ON public.works;
CREATE TRIGGER sync_work_written_year_to_editions
  AFTER UPDATE OF written_year ON public.works
  FOR EACH ROW
  EXECUTE FUNCTION public.trg_sync_work_written_year_to_editions();

-- 2) When an edition is inserted without `original_year`, inherit `works.written_year`;
--    when inserted/updated with `original_year`, keep `works.written_year` updated.
CREATE OR REPLACE FUNCTION public.trg_sync_edition_original_year_to_work() RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_work_year integer;
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NEW.original_year IS NULL AND NEW.work_id IS NOT NULL THEN
      SELECT written_year INTO v_work_year
      FROM public.works
      WHERE id = NEW.work_id;

      IF v_work_year IS NOT NULL THEN
        NEW.original_year := v_work_year;
      END IF;
    ELSIF NEW.original_year IS NOT NULL AND NEW.work_id IS NOT NULL THEN
      UPDATE public.works
      SET written_year = NEW.original_year
      WHERE id = NEW.work_id
        AND written_year IS NULL;
    END IF;
    RETURN NEW;
  END IF;

  IF TG_OP = 'UPDATE' AND NEW.original_year IS DISTINCT FROM OLD.original_year AND NEW.work_id IS NOT NULL THEN
    UPDATE public.works
    SET written_year = NEW.original_year
    WHERE id = NEW.work_id
      AND written_year IS DISTINCT FROM NEW.original_year;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS sync_edition_original_year_to_work ON public.farsi_editions;
CREATE TRIGGER sync_edition_original_year_to_work
  BEFORE INSERT OR UPDATE OF original_year ON public.farsi_editions
  FOR EACH ROW
  EXECUTE FUNCTION public.trg_sync_edition_original_year_to_work();
