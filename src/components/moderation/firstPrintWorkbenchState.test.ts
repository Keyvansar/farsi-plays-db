import { describe, it, expect } from 'vitest';
import {
  DEFAULT_SPLIT_PAGES,
  buildDecisionUpdate,
  buildYearChangeUpdate,
  computeBucketCounts,
  computeWorkbenchPagination,
  planBulkDecision,
  planMarkItemsDone,
  sanitizeBatchSize,
} from './firstPrintWorkbenchState';
import { hydrateWorkbenchItems, SAMPLE_WORKBENCH_REPORT } from './firstPrintWorkbenchData';

describe('firstPrintWorkbenchState', () => {
  const sampleItems = hydrateWorkbenchItems(SAMPLE_WORKBENCH_REPORT.items);

  it('sanitizes batch sizes and computes bucket counts accurately', () => {
    expect(sanitizeBatchSize(20)).toBe(20);
    expect(sanitizeBatchSize(999)).toBe(20);

    const counts = computeBucketCounts(sampleItems);
    expect(counts.all).toBe(sampleItems.length);
    expect(counts.accepted + counts.rejected + counts.pending + counts.done).toBe(counts.all);
  });

  it('computes unified and split pagination while keeping pinned items visible in bucket tab', () => {
    const pinned = new Set<string>([sampleItems[0].edition_id]);
    const otherBucket = sampleItems[0].decision === 'accepted' ? 'rejected' : 'accepted';

    const result = computeWorkbenchPagination({
      items: sampleItems,
      bucketTab: otherBucket,
      pinnedIds: pinned,
      searchQuery: '',
      statusFilter: 'all',
      batchSize: 10,
      currentPage: 99,
      splitPages: DEFAULT_SPLIT_PAGES,
    });

    expect(result.safeCurrentPage).toBe(result.unifiedTotalPages);
    expect(result.pinnedOutsideBucketCount).toBe(1);
    expect(result.unifiedFiltered.some((i) => i.edition_id === sampleItems[0].edition_id)).toBe(true);
  });

  it('prevents accepting an item with an invalid proposed year and pins on bucket change', () => {
    const invalidItem = { ...sampleItems[0], proposed_year_solar: null, decision: 'pending' as const };
    expect(
      buildDecisionUpdate(invalidItem, 'accepted', undefined, {
        layoutMode: 'unified',
        bucketTab: 'pending',
      }),
    ).toBeNull();

    const validItem = { ...sampleItems[0], proposed_year_solar: 1395, decision: 'pending' as const };
    const transition = buildDecisionUpdate(validItem, 'accepted', undefined, {
      layoutMode: 'unified',
      bucketTab: 'pending',
    });
    expect(transition).not.toBeNull();
    expect(transition?.shouldPin).toBe(true);
    expect(transition?.nextItem.decision).toBe('accepted');
    expect(transition?.nextItem.approved).toBe(true);
  });

  it('moves an accepted item back to pending when its year is cleared', () => {
    const acceptedItem = {
      ...sampleItems[0],
      proposed_year_solar: 1395,
      decision: 'accepted' as const,
      approved: true,
    };
    const update = buildYearChangeUpdate(
      acceptedItem,
      null,
      {},
      { layoutMode: 'unified', bucketTab: 'accepted' },
    );

    expect(update).not.toBeNull();
    expect(update?.movedFromAccepted).toBe(true);
    expect(update?.nextItem.decision).toBe('pending');
    expect(update?.nextItem.approved).toBe(false);
  });

  it('skips done and invalid-year items during bulk accept and increments export batch label on mark done', () => {
    const items = [
      { ...sampleItems[0], edition_id: 'e1', decision: 'pending' as const, proposed_year_solar: 1392 },
      { ...sampleItems[0], edition_id: 'e2', decision: 'pending' as const, proposed_year_solar: null },
      { ...sampleItems[0], edition_id: 'e3', decision: 'done' as const, proposed_year_solar: 1390 },
    ];
    const bulk = planBulkDecision(
      items,
      new Set(['e1', 'e2', 'e3']),
      'accepted',
      false,
      new Set(),
    );

    expect(bulk.affected.map((a) => a.editionId)).toEqual(['e1']);
    expect(bulk.skippedInvalidYear).toBe(1);
    expect(bulk.skippedDone).toBe(1);

    const donePlan = planMarkItemsDone(items, ['e1', 'e3'], new Set(), 2);
    expect(donePlan.affected.map((a) => a.editionId)).toEqual(['e1']);
    expect(donePlan.nextCounter).toBe(3);
    expect(donePlan.batchLabel).toContain('۳');
  });
});
