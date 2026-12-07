import { useEffect } from 'react';
import { useWatch, Control, UseFormSetValue } from 'react-hook-form';
import { EditionFormData } from '../schemas/editionSchema';
import { parseFlexibleDigits } from '../utils/bilingual';

/**
 * Auto-calculates cast_total from men + women + nonspecific.
 * Skips calculation when cast_unknown is checked, OR when all breakdown
 * fields are empty (preserves existing standalone cast_total in EditModal).
 */
export function useCastTotal(
  control: Control<EditionFormData>,
  setValue: UseFormSetValue<EditionFormData>
): void {
  const castUnknown = useWatch({ control, name: 'cast_unknown' });
  const castMen = useWatch({ control, name: 'cast_men' });
  const castWomen = useWatch({ control, name: 'cast_women' });
  const castNonspecific = useWatch({ control, name: 'cast_nonspecific' });

  useEffect(() => {
    if (castUnknown) return;

    const rawMen = String(castMen ?? '').trim();
    const rawWomen = String(castWomen ?? '').trim();
    const rawNonspecific = String(castNonspecific ?? '').trim();

    if (rawMen === '' && rawWomen === '' && rawNonspecific === '') {
      return;
    }

    const men = parseInt(parseFlexibleDigits(rawMen), 10) || 0;
    const women = parseInt(parseFlexibleDigits(rawWomen), 10) || 0;
    const nonspecific = parseInt(parseFlexibleDigits(rawNonspecific), 10) || 0;
    const total = men + women + nonspecific;

    setValue('cast_total', total > 0 ? total.toString() : '', { shouldDirty: false });
  }, [castMen, castWomen, castNonspecific, castUnknown, setValue]);
}
