import { describe, expect, it } from 'vitest';
import {
  UNPUBLISHED_SUBCATEGORY_OPTIONS,
  isPlayOnlyStatus,
  isPublishedPlayStatus,
  isUnpublishedPlayStatus,
  normalizeStatusForBooksView,
} from './playCategoryFilter';

describe('playCategoryFilter', () => {
  it('identifies parent and both unpublished subcategories', () => {
    expect(isUnpublishedPlayStatus('unpublished_only')).toBe(true);
    expect(isUnpublishedPlayStatus('staged_unpublished')).toBe(true);
    expect(isUnpublishedPlayStatus('unproduced')).toBe(true);
    expect(isUnpublishedPlayStatus('all')).toBe(false);
    expect(isUnpublishedPlayStatus('published_only')).toBe(false);
    expect(isUnpublishedPlayStatus('published')).toBe(false);
  });

  it('matches published_only and fine-grained published statuses', () => {
    expect(isPublishedPlayStatus('published_only')).toBe(true);
    expect(isPublishedPlayStatus('published')).toBe(true);
    expect(isPublishedPlayStatus('in_press')).toBe(true);
    expect(isPublishedPlayStatus('online')).toBe(true);
    expect(isPublishedPlayStatus('digital')).toBe(true);
    expect(isPublishedPlayStatus('all')).toBe(false);
    expect(isPublishedPlayStatus('unpublished_only')).toBe(false);
    expect(isPublishedPlayStatus('staged_unpublished')).toBe(false);
  });

  it('clears play-only phases while keeping book statuses for books view', () => {
    expect(normalizeStatusForBooksView('unpublished_only')).toBe('all');
    expect(normalizeStatusForBooksView('published_only')).toBe('all');
    expect(normalizeStatusForBooksView('staged_unpublished')).toBe('all');
    expect(normalizeStatusForBooksView('unproduced')).toBe('all');
    expect(normalizeStatusForBooksView('')).toBe('all');
    expect(normalizeStatusForBooksView('published')).toBe('published');
    expect(normalizeStatusForBooksView('in_press')).toBe('in_press');
    expect(normalizeStatusForBooksView('unofficial')).toBe('unofficial');
  });

  it('matches only play-tab phase values in isPlayOnlyStatus', () => {
    expect(isPlayOnlyStatus('unpublished_only')).toBe(true);
    expect(isPlayOnlyStatus('staged_unpublished')).toBe(true);
    expect(isPlayOnlyStatus('unproduced')).toBe(true);
    expect(isPlayOnlyStatus('published_only')).toBe(true);
    expect(isPlayOnlyStatus('all')).toBe(false);
    expect(isPlayOnlyStatus('published')).toBe(false);
  });

  it('exposes all, staged, and unproduced unpublished subcategories in order', () => {
    expect(UNPUBLISHED_SUBCATEGORY_OPTIONS.map((o) => o.value)).toEqual([
      'unpublished_only',
      'staged_unpublished',
      'unproduced',
    ]);
    expect(UNPUBLISHED_SUBCATEGORY_OPTIONS.map((o) => o.label)).toEqual([
      'همه',
      'اجراشده',
      'اجرانشده',
    ]);
  });
});
