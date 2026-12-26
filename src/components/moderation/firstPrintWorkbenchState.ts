import { formatPersianNumber } from '../../utils/bilingual';
import { matchesFarsiSearch } from '../../utils/textUtils';
import { isValidSolarYear } from './firstPrintReviewUtils';
import type { ChangeYearOptions } from './FirstPrintWorkbenchCard';
import type { SplitPagesState } from './FirstPrintSplitColumns';
import {
  BATCH_SIZE_OPTIONS,
  DEFAULT_BATCH_SIZE,
  type BatchSize,
  type BucketTab,
  type SqlExportRules,
  type TriageDecision,
  type ViewLayoutMode,
  type WorkbenchDraftPatch,
  type WorkbenchItem,
} from './firstPrintWorkbenchData';

export interface UndoItemSnapshot {
  editionId: string;
  prevItem: WorkbenchItem;
  wasPinned: boolean;
}

export interface UndoEntry {
  message: string;
  entries: UndoItemSnapshot[];
  prevRules?: SqlExportRules;
  prevExportBatchCounter?: number;
}

export interface PendingExportPrompt {
  editionIds: string[];
  actionLabel: string;
}

export const MAX_UNDO_STEPS = 25;

export const DEFAULT_SPLIT_PAGES: SplitPagesState = {
  accepted: 1,
  rejected: 1,
  pending: 1,
  done: 1,
};

export function sanitizeBatchSize(value: unknown): BatchSize {
  return BATCH_SIZE_OPTIONS.includes(value as BatchSize)
    ? (value as BatchSize)
    : DEFAULT_BATCH_SIZE;
}

export function decisionLabelFa(decision: TriageDecision): string {
  if (decision === 'done') return 'انجام‌شده';
  if (decision === 'accepted') return 'پذیرفتنی';
  if (decision === 'rejected') return 'نپذیرفتنی';
  return 'نیازمند تصمیم';
}

export function applyDraftToItems(
  hydrated: WorkbenchItem[],
  patches: Record<string, WorkbenchDraftPatch>,
): WorkbenchItem[] {
  return hydrated.map((item) => {
    const patch = patches[item.edition_id];
    if (!patch) return item;
    return {
      ...item,
      decision: patch.decision,
      approved: patch.decision === 'accepted',
      proposed_year_solar: patch.proposed_year_solar,
      confidence: patch.confidence ?? item.confidence,
      isManualYear: patch.isManualYear ?? item.isManualYear,
      rejectionReason: patch.rejectionReason,
      exportedAt: patch.exportedAt,
      exportedBatchLabel: patch.exportedBatchLabel,
    };
  });
}

export function computeBucketCounts(items: readonly WorkbenchItem[]) {
  let accepted = 0;
  let rejected = 0;
  let pending = 0;
  let done = 0;
  for (const item of items) {
    if (item.decision === 'done') done++;
    else if (item.decision === 'accepted') accepted++;
    else if (item.decision === 'rejected') rejected++;
    else pending++;
  }
  return { all: items.length, accepted, rejected, pending, done };
}

export function matchesWorkbenchSearchAndStatus(
  item: WorkbenchItem,
  searchQuery: string,
  statusFilter: string,
): boolean {
  if (statusFilter !== 'all' && item.status !== statusFilter) return false;
  const q = searchQuery.trim();
  if (!q) return true;
  const haystack = [
    item.title_fa,
    item.book_title_fa,
    item.publisher,
    item.isbn,
    ...(item.playwright_fa || []),
  ]
    .filter(Boolean)
    .join(' ');
  return matchesFarsiSearch(haystack, q);
}

function clampPage(page: number, totalItems: number, batchSize: number): number {
  return Math.min(Math.max(1, page), Math.max(1, Math.ceil(totalItems / batchSize)));
}

function slicePage<T>(items: readonly T[], page: number, batchSize: number): T[] {
  const start = (page - 1) * batchSize;
  return items.slice(start, start + batchSize);
}

export interface WorkbenchPaginationInput {
  items: readonly WorkbenchItem[];
  bucketTab: BucketTab;
  pinnedIds: ReadonlySet<string>;
  searchQuery: string;
  statusFilter: string;
  batchSize: BatchSize;
  currentPage: number;
  splitPages: SplitPagesState;
}

export function computeWorkbenchPagination({
  items,
  bucketTab,
  pinnedIds,
  searchQuery,
  statusFilter,
  batchSize,
  currentPage,
  splitPages,
}: WorkbenchPaginationInput) {
  const matched = items.filter((item) =>
    matchesWorkbenchSearchAndStatus(item, searchQuery, statusFilter),
  );

  const unifiedFiltered = matched.filter((item) => {
    if (bucketTab === 'all') return true;
    if (item.decision === bucketTab) return true;
    return pinnedIds.has(item.edition_id);
  });

  const pinnedOutsideBucketCount =
    bucketTab === 'all'
      ? 0
      : unifiedFiltered.filter(
          (item) => item.decision !== bucketTab && pinnedIds.has(item.edition_id),
        ).length;

  const splitAccepted = matched.filter((item) => item.decision === 'accepted');
  const splitRejected = matched.filter((item) => item.decision === 'rejected');
  const splitPending = matched.filter((item) => item.decision === 'pending');
  const splitDone = matched.filter((item) => item.decision === 'done');

  const unifiedTotalPages = Math.max(1, Math.ceil(unifiedFiltered.length / batchSize));
  const safeCurrentPage = Math.min(Math.max(1, currentPage), unifiedTotalPages);
  const unifiedBatchStart = unifiedFiltered.length === 0 ? 0 : (safeCurrentPage - 1) * batchSize;
  const unifiedBatchItems = unifiedFiltered.slice(unifiedBatchStart, unifiedBatchStart + batchSize);

  const splitPendingPage = clampPage(splitPages.pending, splitPending.length, batchSize);
  const splitAcceptedPage = clampPage(splitPages.accepted, splitAccepted.length, batchSize);
  const splitRejectedPage = clampPage(splitPages.rejected, splitRejected.length, batchSize);
  const splitDonePage = clampPage(splitPages.done, splitDone.length, batchSize);

  return {
    unifiedFiltered,
    pinnedOutsideBucketCount,
    unifiedTotalPages,
    safeCurrentPage,
    unifiedBatchStart,
    unifiedBatchItems,
    splitAccepted,
    splitRejected,
    splitPending,
    splitDone,
    splitPendingPage,
    splitAcceptedPage,
    splitRejectedPage,
    splitDonePage,
    splitPendingBatch: slicePage(splitPending, splitPendingPage, batchSize),
    splitAcceptedBatch: slicePage(splitAccepted, splitAcceptedPage, batchSize),
    splitRejectedBatch: slicePage(splitRejected, splitRejectedPage, batchSize),
    splitDoneBatch: slicePage(splitDone, splitDonePage, batchSize),
  };
}

export interface DecisionTransitionContext {
  layoutMode: ViewLayoutMode;
  bucketTab: BucketTab;
}

export function buildDecisionUpdate(
  target: WorkbenchItem,
  nextDecision: TriageDecision,
  rejectionReason: string | undefined,
  ctx: DecisionTransitionContext,
): { nextItem: WorkbenchItem; message: string; shouldPin: boolean } | null {
  if (nextDecision === 'accepted' && !isValidSolarYear(target.proposed_year_solar)) return null;

  const normalizedNextReason = nextDecision === 'rejected' ? rejectionReason : undefined;
  if (target.decision === nextDecision && target.rejectionReason === normalizedNextReason) {
    return null;
  }

  const decisionChanged = target.decision !== nextDecision;
  const shouldPin = decisionChanged && ctx.layoutMode === 'unified' && ctx.bucketTab !== 'all';

  const message = !decisionChanged
    ? `دلیل رد «${target.title_fa}» به‌روزرسانی شد.`
    : ctx.layoutMode === 'split'
      ? `وضعیت «${target.title_fa}» به «${decisionLabelFa(nextDecision)}» تغییر کرد (به ستون جدید منتقل شد).`
      : shouldPin
        ? `وضعیت «${target.title_fa}» به «${decisionLabelFa(nextDecision)}» تغییر کرد (کارت در جای خود باقی ماند).`
        : `وضعیت «${target.title_fa}» به «${decisionLabelFa(nextDecision)}» تغییر کرد.`;

  return {
    message,
    shouldPin,
    nextItem: {
      ...target,
      decision: nextDecision,
      approved: nextDecision === 'accepted',
      rejectionReason: normalizedNextReason,
      exportedAt: nextDecision === 'done' ? target.exportedAt : undefined,
      exportedBatchLabel: nextDecision === 'done' ? target.exportedBatchLabel : undefined,
    },
  };
}

export function buildYearChangeUpdate(
  target: WorkbenchItem,
  nextYear: number | null,
  options: ChangeYearOptions,
  ctx: DecisionTransitionContext,
): {
  nextItem: WorkbenchItem;
  message: string;
  shouldPin: boolean;
  movedFromAccepted: boolean;
} | null {
  const { markAccepted = false, sourceConfidence, isManualYear = false } = options;

  const nextDecision: TriageDecision =
    nextYear == null
      ? target.decision === 'accepted'
        ? 'pending'
        : target.decision
      : markAccepted
        ? 'accepted'
        : target.decision;

  const nextConfidence =
    nextYear == null
      ? target.confidence
      : markAccepted
        ? (sourceConfidence ?? target.confidence ?? 'manual')
        : isManualYear
          ? 'manual'
          : target.confidence;

  const nextIsManualYear =
    nextYear == null ? false : markAccepted ? false : isManualYear || Boolean(target.isManualYear);

  const nextReason = nextDecision === 'rejected' ? target.rejectionReason : undefined;
  const clearingDone = nextDecision !== 'done';

  if (
    target.proposed_year_solar === nextYear &&
    target.decision === nextDecision &&
    target.confidence === nextConfidence &&
    Boolean(target.isManualYear) === nextIsManualYear &&
    target.rejectionReason === nextReason &&
    (!clearingDone || (!target.exportedAt && !target.exportedBatchLabel))
  ) {
    return null;
  }

  const decisionChanged = target.decision !== nextDecision;
  const shouldPin = decisionChanged && ctx.layoutMode === 'unified' && ctx.bucketTab !== 'all';

  const message =
    nextYear == null
      ? `سال پیشنهادی «${target.title_fa}» پاک شد.`
      : markAccepted
        ? `«${target.title_fa}» با سال ${formatPersianNumber(nextYear, { grouping: false })} پذیرفته شد.`
        : `سال پیشنهادی «${target.title_fa}» به ${formatPersianNumber(nextYear, { grouping: false })} تغییر کرد.`;

  return {
    message,
    shouldPin,
    movedFromAccepted: nextYear == null && target.decision === 'accepted',
    nextItem: {
      ...target,
      proposed_year_solar: nextYear,
      decision: nextDecision,
      approved: nextDecision === 'accepted',
      confidence: nextConfidence,
      isManualYear: nextIsManualYear,
      rejectionReason: nextReason,
      exportedAt: clearingDone ? undefined : target.exportedAt,
      exportedBatchLabel: clearingDone ? undefined : target.exportedBatchLabel,
    },
  };
}

export function planBulkDecision(
  items: readonly WorkbenchItem[],
  targetIds: ReadonlySet<string>,
  nextDecision: 'accepted' | 'rejected',
  allowModifyingDone: boolean,
  pinnedIds: ReadonlySet<string>,
) {
  const affected: UndoItemSnapshot[] = [];
  let skippedInvalidYear = 0;
  let skippedDone = 0;

  for (const item of items) {
    if (!targetIds.has(item.edition_id)) continue;
    if (item.decision === 'done' && !allowModifyingDone) {
      skippedDone++;
      continue;
    }
    if (nextDecision === 'accepted' && !isValidSolarYear(item.proposed_year_solar)) {
      skippedInvalidYear++;
      continue;
    }
    if (item.decision === nextDecision) continue;
    affected.push({
      editionId: item.edition_id,
      prevItem: { ...item },
      wasPinned: pinnedIds.has(item.edition_id),
    });
  }

  return {
    affected,
    affectedIds: new Set(affected.map((e) => e.editionId)),
    skippedInvalidYear,
    skippedDone,
  };
}

export function planMarkItemsDone(
  items: readonly WorkbenchItem[],
  editionIds: readonly string[],
  pinnedIds: ReadonlySet<string>,
  prevCounter: number,
) {
  const targetIds = new Set(editionIds);
  const affected: UndoItemSnapshot[] = [];

  for (const item of items) {
    if (!targetIds.has(item.edition_id)) continue;
    if (item.decision === 'done') continue;
    affected.push({
      editionId: item.edition_id,
      prevItem: { ...item },
      wasPinned: pinnedIds.has(item.edition_id),
    });
  }

  const nextCounter = prevCounter + 1;
  const batchLabel = `خروجی ${formatPersianNumber(nextCounter, { grouping: false })}`;

  return {
    affected,
    affectedIds: new Set(affected.map((e) => e.editionId)),
    nextCounter,
    batchLabel,
  };
}
