import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockRpc = vi.fn();

vi.mock('../../lib/supabase', () => ({
  supabase: {
    rpc: (...args: unknown[]) => mockRpc(...args),
  },
}));

import {
  deleteTaxonomyTag,
  fetchApprovedTaxonomyTags,
  isTaxonomyMigrationMissingError,
  mergeTaxonomyTags,
  sanitizeTaxonomyCategory,
  upsertTaxonomyTag,
} from './taxonomyActions';

describe('taxonomyActions', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('sanitizes known and unknown taxonomy categories', () => {
    expect(sanitizeTaxonomyCategory('genre')).toBe('genre');
    expect(sanitizeTaxonomyCategory('form')).toBe('form');
    expect(sanitizeTaxonomyCategory('theme')).toBe('theme');
    expect(sanitizeTaxonomyCategory('period')).toBe('period');
    expect(sanitizeTaxonomyCategory('audience')).toBe('audience');
    expect(sanitizeTaxonomyCategory('user_tag')).toBe('user_tag');
    expect(sanitizeTaxonomyCategory('invalid_cat')).toBe('user_tag');
    expect(sanitizeTaxonomyCategory(null)).toBe('user_tag');
  });

  it('detects missing taxonomy migration RPC errors', () => {
    expect(isTaxonomyMigrationMissingError({ code: 'PGRST202', message: 'not found' })).toBe(true);
    expect(
      isTaxonomyMigrationMissingError({
        message: 'Could not find the function public.list_approved_taxonomy_tags in the schema cache',
      })
    ).toBe(true);
    expect(isTaxonomyMigrationMissingError({ message: 'permission denied' })).toBe(false);
  });

  it('falls back to legacy search_tags when list_approved_taxonomy_tags is missing', async () => {
    mockRpc
      .mockResolvedValueOnce({
        data: null,
        error: { code: 'PGRST202', message: 'Could not find the function public.list_approved_taxonomy_tags' },
      })
      .mockResolvedValueOnce({
        data: [{ id: 't1', label_fa: 'تراژدی' }],
        error: null,
      });

    const tags = await fetchApprovedTaxonomyTags();
    expect(tags).toEqual([
      { id: 't1', label_fa: 'تراژدی', category: 'user_tag', edition_count: 0 },
    ]);
    expect(mockRpc).toHaveBeenNthCalledWith(1, 'list_approved_taxonomy_tags');
    expect(mockRpc).toHaveBeenNthCalledWith(2, 'search_tags', { search_term: '', limit_val: 100 });
  });

  it('normalizes Persian characters and validates length in upsertTaxonomyTag', async () => {
    const emptyRes = await upsertTaxonomyTag({ label_fa: '   ', category: 'genre' });
    expect(emptyRes.success).toBe(false);
    expect(mockRpc).not.toHaveBeenCalled();

    mockRpc.mockResolvedValueOnce({
      data: { success: true, id: 't2', label_fa: 'کمدی سیاه', category: 'genre', is_approved: true },
      error: null,
    });

    const okRes = await upsertTaxonomyTag({
      label_fa: '  كمدي سياه  ',
      category: 'genre',
      is_approved: true,
    });
    expect(okRes.success).toBe(true);
    expect(mockRpc).toHaveBeenCalledWith('upsert_taxonomy_tag', {
      p_id: null,
      p_label_fa: 'کمدی سیاه',
      p_category: 'genre',
      p_is_approved: true,
    });
  });

  it('rejects self-merge and calls merge_taxonomy_tags for distinct IDs', async () => {
    const sameRes = await mergeTaxonomyTags('id-1', 'id-1');
    expect(sameRes.success).toBe(false);
    expect(mockRpc).not.toHaveBeenCalled();

    mockRpc.mockResolvedValueOnce({
      data: { success: true, moved_editions: 4, target_id: 'id-2', target_label_fa: 'تراژدی' },
      error: null,
    });

    const res = await mergeTaxonomyTags('id-1', 'id-2');
    expect(res.success).toBe(true);
    expect(res.moved_editions).toBe(4);
    expect(mockRpc).toHaveBeenCalledWith('merge_taxonomy_tags', {
      p_source_id: 'id-1',
      p_target_id: 'id-2',
    });
  });

  it('calls delete_taxonomy_tag safely', async () => {
    mockRpc.mockResolvedValueOnce({
      data: { success: true, deleted_id: 'id-9', detached_editions: 0 },
      error: null,
    });

    const res = await deleteTaxonomyTag('id-9');
    expect(res.success).toBe(true);
    expect(mockRpc).toHaveBeenCalledWith('delete_taxonomy_tag', { p_tag_id: 'id-9' });
  });
});
