import type { CatalogViewMode } from '../../hooks/useSearch';
import type { SearchFilters } from '../../types';
import { normalizeStatusForBooksView } from './playCategoryFilter';

export function countActiveFiltersForView(
  filters: SearchFilters,
  viewMode: CatalogViewMode,
  editionsActiveCount: number
): number {
  if (viewMode === 'books') {
    return [
      filters.playwrights.length > 0,
      filters.translators.length > 0,
      (filters.publishers?.length ?? 0) > 0,
      filters.sourceType !== 'all',
      Boolean(filters.sourceLanguage && filters.sourceLanguage !== 'all'),
      Boolean(filters.relayTranslationOnly),
      Boolean(
        filters.relayTranslationOnly &&
          filters.translatedFromLanguage &&
          filters.translatedFromLanguage !== 'all'
      ),
      Boolean(filters.yearMin),
      Boolean(filters.yearMax),
      Boolean(filters.writtenYearMin),
      Boolean(filters.writtenYearMax),
      Boolean(filters.pageCountMin),
      Boolean(filters.pageCountMax),
      normalizeStatusForBooksView(filters.status) !== 'all',
      filters.inCollection,
      filters.verifiedOnly,
    ].filter(Boolean).length;
  }

  if (viewMode === 'productions') {
    return [
      filters.playwrights.length > 0,
      Boolean(filters.director),
      Boolean(filters.city),
      Boolean(filters.festival),
      filters.sourceType !== 'all',
      Boolean(filters.sourceLanguage && filters.sourceLanguage !== 'all'),
      Boolean(filters.relayTranslationOnly),
      Boolean(
        filters.relayTranslationOnly &&
          filters.translatedFromLanguage &&
          filters.translatedFromLanguage !== 'all'
      ),
      Boolean(filters.yearMin),
      Boolean(filters.yearMax),
      Boolean(filters.writtenYearMin),
      Boolean(filters.writtenYearMax),
      Boolean(filters.castMin),
      Boolean(filters.castMax),
      Boolean(filters.durationMin),
      Boolean(filters.durationMax),
      filters.monologueOnly,
      filters.verifiedOnly,
    ].filter(Boolean).length;
  }

  return editionsActiveCount;
}
