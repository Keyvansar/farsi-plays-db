import { joinNamesFromArray } from '../../utils/textUtils';
import type { Production, ProductionCrewMember } from '../../types';

export interface ProductionFormState {
  director_fa: string;
  cast_fa: string;
  crew: ProductionCrewMember[];
  year_solar: string;
  year_gregorian: string;
  city: string;
  venue: string;
  theater_group: string;
  festival: string;
  source_url: string;
  notes: string;
  is_premiere: boolean;
}

export const EMPTY_PRODUCTION_FORM: ProductionFormState = {
  director_fa: '',
  cast_fa: '',
  crew: [],
  year_solar: '',
  year_gregorian: '',
  city: '',
  venue: '',
  theater_group: '',
  festival: '',
  source_url: '',
  notes: '',
  is_premiere: false,
};

export function productionToFormState(prod: Production): ProductionFormState {
  return {
    director_fa: joinNamesFromArray(prod.director_fa || []),
    cast_fa: joinNamesFromArray(prod.cast_fa || []),
    crew: Array.isArray(prod.crew)
      ? prod.crew.map((member) => ({
          role: member?.role || '',
          name: member?.name || '',
        }))
      : [],
    year_solar: prod.year_solar != null ? String(prod.year_solar) : '',
    year_gregorian: prod.year_gregorian != null ? String(prod.year_gregorian) : '',
    city: prod.city || '',
    venue: prod.venue || '',
    theater_group: prod.theater_group || '',
    festival: prod.festival || '',
    source_url: prod.source_url || '',
    notes: prod.notes || '',
    is_premiere: Boolean(prod.is_premiere),
  };
}

export function sortProductions(items: Production[]): Production[] {
  return [...items].sort((a, b) => {
    if (a.is_premiere !== b.is_premiere) return a.is_premiere ? -1 : 1;
    const ay = a.year_solar ?? 9999;
    const by = b.year_solar ?? 9999;
    if (ay !== by) return ay - by;
    return (a.created_at || '').localeCompare(b.created_at || '');
  });
}
