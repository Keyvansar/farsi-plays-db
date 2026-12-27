export type PlayCategoryStatus =
  | 'all'
  | 'published_only'
  | 'unpublished_only'
  | 'staged_unpublished'
  | 'unproduced';

export const PLAY_ONLY_STATUS_VALUES: ReadonlySet<string> = new Set([
  'published_only',
  'unpublished_only',
  'staged_unpublished',
  'unproduced',
]);

export const UNPUBLISHED_PLAY_STATUS_VALUES: ReadonlySet<string> = new Set([
  'unpublished_only',
  'staged_unpublished',
  'unproduced',
]);

export const FINE_GRAINED_PUBLISHED_STATUS_VALUES: ReadonlySet<string> = new Set([
  'published',
  'in_press',
  'unofficial',
  'online',
  'digital',
]);

export const UNPUBLISHED_SUBCATEGORY_OPTIONS: ReadonlyArray<{
  value: 'unpublished_only' | 'staged_unpublished' | 'unproduced';
  label: string;
}> = [
  { value: 'unpublished_only', label: 'همه' },
  { value: 'staged_unpublished', label: 'اجراشده' },
  { value: 'unproduced', label: 'اجرانشده' },
];

export function isUnpublishedPlayStatus(status: string): boolean {
  return UNPUBLISHED_PLAY_STATUS_VALUES.has(status);
}

export function isPublishedPlayStatus(status: string): boolean {
  return status === 'published_only' || FINE_GRAINED_PUBLISHED_STATUS_VALUES.has(status);
}

export function isPlayOnlyStatus(status: string): boolean {
  return PLAY_ONLY_STATUS_VALUES.has(status);
}

/**
 * Normalizes play-only catalog phases (`published_only`, `unpublished_only`,
 * `staged_unpublished`, `unproduced`) back to `'all'` when querying or rendering
 * the Books view so switching tabs from an unpublished play filter never yields
 * an empty books list.
 */
export function normalizeStatusForBooksView(status: string): string {
  if (!status || isPlayOnlyStatus(status)) return 'all';
  return status;
}
