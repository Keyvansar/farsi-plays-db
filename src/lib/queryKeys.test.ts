import { describe, it, expect } from 'vitest';
import { QueryClient } from '@tanstack/react-query';
import {
  accountKeys,
  adminKeys,
  catalogKeys,
  clearAuthDependentQueries,
  moderationKeys,
  rollbackQuerySnapshots,
} from './queryKeys';

describe('queryKeys conventions and cache lifecycle helpers', () => {
  it('produces stable key tuples for parameterized factories', () => {
    expect(catalogKeys.editionFull('ed-1')).toEqual(['edition_full', 'ed-1']);
    expect(catalogKeys.editionFull()).toEqual(['edition_full']);
    expect(catalogKeys.workEditionsPreview('w-9')).toEqual(['work_editions_preview', 'w-9']);
    expect(adminKeys.users('ali', 'moderator')).toEqual(['admin', 'users', 'ali', 'moderator']);
  });

  it('clearAuthDependentQueries removes private account, moderation, and admin queries while preserving public catalog cache', () => {
    const qc = new QueryClient();
    qc.setQueryData(catalogKeys.searchEditions, [{ id: 'public-1' }]);
    qc.setQueryData(accountKeys.library, [{ id: 'private-lib' }]);
    qc.setQueryData(moderationKeys.pendingSubmissions, [{ id: 'mod-1' }]);
    qc.setQueryData(adminKeys.dataQuality, { totals: { users: 5 } });

    clearAuthDependentQueries(qc);

    expect(qc.getQueryData(catalogKeys.searchEditions)).toEqual([{ id: 'public-1' }]);
    expect(qc.getQueryData(accountKeys.library)).toBeUndefined();
    expect(qc.getQueryData(moderationKeys.pendingSubmissions)).toBeUndefined();
    expect(qc.getQueryData(adminKeys.dataQuality)).toBeUndefined();
  });

  it('rollbackQuerySnapshots restores previous cached data cleanly', () => {
    const qc = new QueryClient();
    const key = moderationKeys.pendingSubmissions;
    const before = [{ id: 'sub-1' }, { id: 'sub-2' }];
    qc.setQueryData(key, [{ id: 'sub-2' }]);

    rollbackQuerySnapshots(qc, [[key, before]]);

    expect(qc.getQueryData(key)).toEqual(before);
  });
});
