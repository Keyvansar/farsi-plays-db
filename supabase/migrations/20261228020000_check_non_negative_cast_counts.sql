-- Prevent negative cast counts on farsi_editions.
-- Follows live data cleanup on 2026-12-28 (2 rows had negative cast_nonspecific).

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'farsi_editions_cast_counts_non_negative'
      AND conrelid = 'public.farsi_editions'::regclass
  ) THEN
    ALTER TABLE public.farsi_editions
      ADD CONSTRAINT farsi_editions_cast_counts_non_negative
      CHECK (
        (cast_men IS NULL OR cast_men >= 0)
        AND (cast_women IS NULL OR cast_women >= 0)
        AND (cast_nonspecific IS NULL OR cast_nonspecific >= 0)
        AND (cast_total IS NULL OR cast_total >= 0)
      );
  END IF;
END;
$$;
