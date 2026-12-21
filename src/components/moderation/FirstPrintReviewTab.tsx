import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CheckCircle2, RotateCcw } from 'lucide-react';
import { toast } from 'sonner';
import { formatPersianNumber } from '../../utils/bilingual';
import { normalizeFarsi } from '../../utils/textUtils';
import {
  downloadTextFile,
  isValidSolarYear,
  parseFirstPrintReport,
  type FirstPrintReport,
} from './firstPrintReviewUtils';
import FirstPrintWorkbenchCard, { type ChangeYearOptions } from './FirstPrintWorkbenchCard';
import FirstPrintBatchPager from './FirstPrintBatchPager';
import FirstPrintSqlComposerPanel, {
  FirstPrintSqlPreviewModal,
} from './FirstPrintSqlComposerPanel';
import { FirstPrintEmptyUpload, FirstPrintHeader } from './FirstPrintHeaderAndUpload';
import FirstPrintToolbarControls from './FirstPrintToolbarControls';
import FirstPrintSplitColumns, { type SplitPagesState } from './FirstPrintSplitColumns';
import {
  BATCH_SIZE_OPTIONS,
  DEFAULT_BATCH_SIZE,
  DEFAULT_SQL_RULES,
  SAMPLE_WORKBENCH_REPORT,
  buildWorkbenchReviewedJson,
  buildWorkbenchSql,
  clearWorkbenchDraft,
  computeReportSignature,
  deriveExportBasename,
  evaluateSqlEligibility,
  getSqlPreviewSnippet,
  hydrateWorkbenchItems,
  isWorkbenchItemModified,
  readWorkbenchDraft,
  sqlRulesEqual,
  writeWorkbenchDraft,
  type BatchSize,
  type BucketTab,
  type SqlExportRules,
  type TriageDecision,
  type ViewLayoutMode,
  type WorkbenchDraftPatch,
  type WorkbenchItem,
} from './firstPrintWorkbenchData';

export interface FirstPrintReviewTabProps {
  standalone?: boolean;
  theme?: 'light' | 'dark';
  onToggleTheme?: () => void;
}

interface UndoItemSnapshot {
  editionId: string;
  prevItem: WorkbenchItem;
  wasPinned: boolean;
}

interface UndoEntry {
  message: string;
  entries: UndoItemSnapshot[];
  prevRules?: SqlExportRules;
  prevExportBatchCounter?: number;
}

interface PendingExportPrompt {
  editionIds: string[];
  actionLabel: string;
}

const MAX_UNDO_STEPS = 25;
const DEFAULT_SPLIT_PAGES: SplitPagesState = {
  accepted: 1,
  rejected: 1,
  pending: 1,
  done: 1,
};

function sanitizeBatchSize(value: unknown): BatchSize {
  return BATCH_SIZE_OPTIONS.includes(value as BatchSize)
    ? (value as BatchSize)
    : DEFAULT_BATCH_SIZE;
}

function decisionLabelFa(decision: TriageDecision): string {
  if (decision === 'done') return 'انجام‌شده';
  if (decision === 'accepted') return 'پذیرفتنی';
  if (decision === 'rejected') return 'نپذیرفتنی';
  return 'نیازمند تصمیم';
}

function applyDraftToItems(
  hydrated: WorkbenchItem[],
  patches: Record<string, WorkbenchDraftPatch>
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

export default function FirstPrintReviewTab({
  standalone = false,
  theme = 'light',
  onToggleTheme,
}: FirstPrintReviewTabProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const listTopRef = useRef<HTMLDivElement>(null);

  const [report, setReport] = useState<FirstPrintReport | null>(null);
  const [sourceFilename, setSourceFilename] = useState<string>('first-print-review.json');
  const [fileLabel, setFileLabel] = useState<string>('');
  const [items, setItems] = useState<WorkbenchItem[]>([]);
  const [originalItems, setOriginalItems] = useState<WorkbenchItem[]>([]);
  const [isDragging, setIsDragging] = useState(false);

  const [layoutMode, setLayoutMode] = useState<ViewLayoutMode>('unified');
  const [bucketTab, setBucketTab] = useState<BucketTab>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [batchSize, setBatchSize] = useState<BatchSize>(DEFAULT_BATCH_SIZE);
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [splitPages, setSplitPages] = useState<SplitPagesState>(DEFAULT_SPLIT_PAGES);
  const [expandedIds, setExpandedIds] = useState<Set<string>>(() => new Set());
  const [pinnedIds, setPinnedIds] = useState<Set<string>>(() => new Set());
  const [undoStack, setUndoStack] = useState<UndoEntry[]>([]);
  const [draftRestored, setDraftRestored] = useState<boolean>(false);
  const [exportBatchCounter, setExportBatchCounter] = useState<number>(0);
  const [pendingExportPrompt, setPendingExportPrompt] = useState<PendingExportPrompt | null>(null);

  const [rules, setRules] = useState<SqlExportRules>(DEFAULT_SQL_RULES);
  const [sqlModalOpen, setSqlModalOpen] = useState(false);

  // Refs for pure state transitions and accurate Undo snapshots without side effects inside updaters
  const itemsRef = useRef<WorkbenchItem[]>(items);
  const pinnedRef = useRef<Set<string>>(pinnedIds);
  const layoutModeRef = useRef<ViewLayoutMode>(layoutMode);
  const bucketTabRef = useRef<BucketTab>(bucketTab);
  const exportBatchCounterRef = useRef<number>(exportBatchCounter);

  useEffect(() => {
    itemsRef.current = items;
  }, [items]);
  useEffect(() => {
    pinnedRef.current = pinnedIds;
  }, [pinnedIds]);
  useEffect(() => {
    layoutModeRef.current = layoutMode;
  }, [layoutMode]);
  useEffect(() => {
    bucketTabRef.current = bucketTab;
  }, [bucketTab]);
  useEffect(() => {
    exportBatchCounterRef.current = exportBatchCounter;
  }, [exportBatchCounter]);

  const reportSignature = useMemo(
    () => (report ? computeReportSignature(report) : null),
    [report]
  );
  const lastUndo = undoStack.length > 0 ? undoStack[undoStack.length - 1] : null;

  // Persist lightweight draft patches + SQL rules + batch cursor + export batch counter
  useEffect(() => {
    if (!reportSignature) return;
    writeWorkbenchDraft(reportSignature, originalItems, items, rules, {
      batchSize,
      currentPage,
      exportBatchCounter,
    });
  }, [reportSignature, originalItems, items, rules, batchSize, currentPage, exportBatchCounter]);

  const pushUndo = useCallback((entry: UndoEntry) => {
    setUndoStack((prev) => [...prev.slice(-(MAX_UNDO_STEPS - 1)), entry]);
  }, []);

  const loadReport = useCallback(
    (nextReport: FirstPrintReport, label: string, filename: string) => {
      const hydrated = hydrateWorkbenchItems(nextReport.items);
      const sig = computeReportSignature(nextReport);
      const draft = readWorkbenchDraft(sig);

      setReport(nextReport);
      setSourceFilename(filename);
      setFileLabel(label);
      setOriginalItems(hydrated.map((x) => ({ ...x })));

      if (draft) {
        setItems(applyDraftToItems(hydrated, draft.patches));
        setRules({ ...DEFAULT_SQL_RULES, ...draft.rules });
        setBatchSize(sanitizeBatchSize(draft.batchSize));
        setCurrentPage(
          typeof draft.currentPage === 'number' && draft.currentPage >= 1
            ? Math.floor(draft.currentPage)
            : 1
        );
        setExportBatchCounter(
          typeof draft.exportBatchCounter === 'number' && draft.exportBatchCounter >= 0
            ? Math.floor(draft.exportBatchCounter)
            : 0
        );
        setDraftRestored(
          Object.keys(draft.patches).length > 0 || !sqlRulesEqual(draft.rules, DEFAULT_SQL_RULES)
        );
      } else {
        setItems(hydrated);
        setRules(DEFAULT_SQL_RULES);
        setBatchSize(DEFAULT_BATCH_SIZE);
        setCurrentPage(1);
        setExportBatchCounter(0);
        setDraftRestored(false);
      }

      setBucketTab('all');
      setStatusFilter('all');
      setSearchQuery('');
      setSplitPages(DEFAULT_SPLIT_PAGES);
      setExpandedIds(new Set());
      setPinnedIds(new Set());
      setUndoStack([]);
      setPendingExportPrompt(null);
    },
    []
  );

  const handleLoadSample = () => {
    loadReport(
      SAMPLE_WORKBENCH_REPORT,
      'نمونهٔ آزمایشی (۱۰ رکورد)',
      'first-print-sample.json'
    );
    toast.success('نمونهٔ آزمایشی با ۱۰ رکورد بارگذاری شد.');
  };

  const processSelectedFile = async (file: File) => {
    try {
      const text = await file.text();
      const parsed = parseFirstPrintReport(text);
      loadReport(parsed, file.name, file.name);
      toast.success(
        `فایل «${file.name}» بارگذاری شد (${formatPersianNumber(parsed.items.length)} رکورد).`
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'خطا در خواندن فایل JSON.');
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    await processSelectedFile(file);
  };

  const handleDrop = async (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (!file) return;
    await processSelectedFile(file);
  };

  const originalMap = useMemo(() => {
    const map = new Map<string, WorkbenchItem>();
    for (const item of originalItems) map.set(item.edition_id, item);
    return map;
  }, [originalItems]);

  const bucketCounts = useMemo(() => {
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
  }, [items]);

  const modifiedCount = useMemo(() => {
    let count = 0;
    for (const item of items) {
      if (isWorkbenchItemModified(originalMap.get(item.edition_id), item)) {
        count++;
      }
    }
    return count;
  }, [items, originalMap]);

  const eligibilityMap = useMemo(() => {
    const map = new Map<string, ReturnType<typeof evaluateSqlEligibility>>();
    for (const item of items) {
      map.set(item.edition_id, evaluateSqlEligibility(item, rules));
    }
    return map;
  }, [items, rules]);

  const sqlOutput = useMemo(() => buildWorkbenchSql(items, rules), [items, rules]);
  const hasSqlUpdates = sqlOutput.editionsUpdated > 0 || sqlOutput.booksUpdated > 0;

  const matchesSearchAndStatus = useCallback(
    (item: WorkbenchItem) => {
      if (statusFilter !== 'all' && item.status !== statusFilter) return false;
      const q = normalizeFarsi(searchQuery.trim());
      if (!q) return true;
      const haystack = normalizeFarsi(
        [
          item.title_fa,
          item.book_title_fa,
          item.publisher,
          item.isbn,
          ...(item.playwright_fa || []),
        ]
          .filter(Boolean)
          .join(' ')
      );
      return haystack.includes(q);
    },
    [searchQuery, statusFilter]
  );

  const unifiedFiltered = useMemo(() => {
    return items.filter((item) => {
      if (!matchesSearchAndStatus(item)) return false;
      if (bucketTab === 'all') return true;
      if (item.decision === bucketTab) return true;
      return pinnedIds.has(item.edition_id);
    });
  }, [items, bucketTab, pinnedIds, matchesSearchAndStatus]);

  const pinnedOutsideBucketCount = useMemo(() => {
    if (bucketTab === 'all') return 0;
    return unifiedFiltered.filter(
      (item) => item.decision !== bucketTab && pinnedIds.has(item.edition_id)
    ).length;
  }, [unifiedFiltered, bucketTab, pinnedIds]);

  const splitAccepted = useMemo(
    () => items.filter((item) => item.decision === 'accepted' && matchesSearchAndStatus(item)),
    [items, matchesSearchAndStatus]
  );
  const splitRejected = useMemo(
    () => items.filter((item) => item.decision === 'rejected' && matchesSearchAndStatus(item)),
    [items, matchesSearchAndStatus]
  );
  const splitPending = useMemo(
    () => items.filter((item) => item.decision === 'pending' && matchesSearchAndStatus(item)),
    [items, matchesSearchAndStatus]
  );
  const splitDone = useMemo(
    () => items.filter((item) => item.decision === 'done' && matchesSearchAndStatus(item)),
    [items, matchesSearchAndStatus]
  );

  const unifiedTotalPages = Math.max(1, Math.ceil(unifiedFiltered.length / batchSize));
  const safeCurrentPage = Math.min(Math.max(1, currentPage), unifiedTotalPages);
  const unifiedBatchStart = unifiedFiltered.length === 0 ? 0 : (safeCurrentPage - 1) * batchSize;
  const unifiedBatchItems = useMemo(
    () => unifiedFiltered.slice(unifiedBatchStart, unifiedBatchStart + batchSize),
    [unifiedFiltered, unifiedBatchStart, batchSize]
  );

  const splitPendingPage = Math.min(
    Math.max(1, splitPages.pending),
    Math.max(1, Math.ceil(splitPending.length / batchSize))
  );
  const splitAcceptedPage = Math.min(
    Math.max(1, splitPages.accepted),
    Math.max(1, Math.ceil(splitAccepted.length / batchSize))
  );
  const splitRejectedPage = Math.min(
    Math.max(1, splitPages.rejected),
    Math.max(1, Math.ceil(splitRejected.length / batchSize))
  );
  const splitDonePage = Math.min(
    Math.max(1, splitPages.done),
    Math.max(1, Math.ceil(splitDone.length / batchSize))
  );

  const splitPendingBatch = useMemo(
    () => splitPending.slice((splitPendingPage - 1) * batchSize, splitPendingPage * batchSize),
    [splitPending, splitPendingPage, batchSize]
  );
  const splitAcceptedBatch = useMemo(
    () => splitAccepted.slice((splitAcceptedPage - 1) * batchSize, splitAcceptedPage * batchSize),
    [splitAccepted, splitAcceptedPage, batchSize]
  );
  const splitRejectedBatch = useMemo(
    () => splitRejected.slice((splitRejectedPage - 1) * batchSize, splitRejectedPage * batchSize),
    [splitRejected, splitRejectedPage, batchSize]
  );
  const splitDoneBatch = useMemo(
    () => splitDone.slice((splitDonePage - 1) * batchSize, splitDonePage * batchSize),
    [splitDone, splitDonePage, batchSize]
  );

  const handleChangeBatchSize = (nextSize: BatchSize) => {
    setBatchSize(nextSize);
    setCurrentPage(1);
    setSplitPages(DEFAULT_SPLIT_PAGES);
  };

  const handleChangeUnifiedPage = (nextPage: number, shouldScrollTop = false) => {
    setCurrentPage(nextPage);
    if (shouldScrollTop) {
      listTopRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handleSetDecision = useCallback(
    (editionId: string, nextDecision: TriageDecision, rejectionReason?: string) => {
      const target = itemsRef.current.find((i) => i.edition_id === editionId);
      if (!target) return;

      if (nextDecision === 'accepted' && !isValidSolarYear(target.proposed_year_solar)) return;

      const normalizedNextReason = nextDecision === 'rejected' ? rejectionReason : undefined;

      // Strict no-op guard: clicking the already-active decision does nothing
      if (
        target.decision === nextDecision &&
        target.rejectionReason === normalizedNextReason
      ) {
        return;
      }

      const wasPinned = pinnedRef.current.has(editionId);
      const decisionChanged = target.decision !== nextDecision;
      const shouldPin =
        decisionChanged && layoutModeRef.current === 'unified' && bucketTabRef.current !== 'all';

      const message = !decisionChanged
        ? `دلیل رد «${target.title_fa}» به‌روزرسانی شد.`
        : layoutModeRef.current === 'split'
          ? `وضعیت «${target.title_fa}» به «${decisionLabelFa(nextDecision)}» تغییر کرد (به ستون جدید منتقل شد).`
          : shouldPin
            ? `وضعیت «${target.title_fa}» به «${decisionLabelFa(nextDecision)}» تغییر کرد (کارت در جای خود باقی ماند).`
            : `وضعیت «${target.title_fa}» به «${decisionLabelFa(nextDecision)}» تغییر کرد.`;

      pushUndo({
        message,
        entries: [{ editionId, prevItem: { ...target }, wasPinned }],
      });

      setItems((prev) =>
        prev.map((item) =>
          item.edition_id === editionId
            ? {
                ...item,
                decision: nextDecision,
                approved: nextDecision === 'accepted',
                rejectionReason: normalizedNextReason,
                exportedAt: nextDecision === 'done' ? item.exportedAt : undefined,
                exportedBatchLabel:
                  nextDecision === 'done' ? item.exportedBatchLabel : undefined,
              }
            : item
        )
      );

      if (shouldPin) {
        setPinnedIds((prev) => {
          const next = new Set(prev);
          next.add(editionId);
          return next;
        });
      }
      setDraftRestored(false);
    },
    [pushUndo]
  );

  const handleChangeYear = useCallback(
    (editionId: string, nextYear: number | null, options: ChangeYearOptions = {}) => {
      const target = itemsRef.current.find((i) => i.edition_id === editionId);
      if (!target) return;

      const { markAccepted = false, sourceConfidence, isManualYear = false } = options;

      // Clearing the year never silently rejects a pending card; accepted cards drop back to pending
      const nextDecision: TriageDecision =
        nextYear == null
          ? target.decision === 'accepted'
            ? 'pending'
            : target.decision
          : markAccepted
            ? 'accepted'
            : target.decision;

      // Preserve source confidence when picking from a source; set 'manual' only for direct edits
      const nextConfidence =
        nextYear == null
          ? target.confidence
          : markAccepted
            ? sourceConfidence ?? target.confidence ?? 'manual'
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
        return;
      }

      const wasPinned = pinnedRef.current.has(editionId);
      const decisionChanged = target.decision !== nextDecision;
      const shouldPin =
        decisionChanged && layoutModeRef.current === 'unified' && bucketTabRef.current !== 'all';

      const message =
        nextYear == null
          ? `سال پیشنهادی «${target.title_fa}» پاک شد.`
          : markAccepted
            ? `«${target.title_fa}» با سال ${formatPersianNumber(nextYear, { grouping: false })} پذیرفته شد.`
            : `سال پیشنهادی «${target.title_fa}» به ${formatPersianNumber(nextYear, { grouping: false })} تغییر کرد.`;

      pushUndo({
        message,
        entries: [{ editionId, prevItem: { ...target }, wasPinned }],
      });

      setItems((prev) =>
        prev.map((item) =>
          item.edition_id === editionId
            ? {
                ...item,
                proposed_year_solar: nextYear,
                decision: nextDecision,
                approved: nextDecision === 'accepted',
                confidence: nextConfidence,
                isManualYear: nextIsManualYear,
                rejectionReason: nextReason,
                exportedAt: clearingDone ? undefined : item.exportedAt,
                exportedBatchLabel: clearingDone ? undefined : item.exportedBatchLabel,
              }
            : item
        )
      );

      if (nextYear == null && target.decision === 'accepted') {
        toast.info('به‌دلیل پاک‌شدن سال، کارت به فهرست نیازمند تصمیم منتقل شد.');
      }

      if (shouldPin) {
        setPinnedIds((prev) => {
          const next = new Set(prev);
          next.add(editionId);
          return next;
        });
      }
      setDraftRestored(false);
    },
    [pushUndo]
  );

  const handleResetItem = useCallback(
    (editionId: string) => {
      const target = itemsRef.current.find((i) => i.edition_id === editionId);
      const orig = originalMap.get(editionId);
      if (!target || !orig) return;

      const wasPinned = pinnedRef.current.has(editionId);
      pushUndo({
        message: `تغییرات «${target.title_fa}» به وضعیت اولیه بازگردانده شد.`,
        entries: [{ editionId, prevItem: { ...target }, wasPinned }],
      });

      setItems((prev) => prev.map((i) => (i.edition_id === editionId ? { ...orig } : i)));
      setPinnedIds((prev) => {
        const next = new Set(prev);
        next.delete(editionId);
        return next;
      });
      setDraftRestored(false);
    },
    [originalMap, pushUndo]
  );

  const handleBulkDecision = useCallback(
    (nextDecision: 'accepted' | 'rejected', scope: 'filtered' | 'batch' = 'filtered') => {
      const sourceItems =
        scope === 'batch' && layoutModeRef.current === 'unified'
          ? unifiedBatchItems
          : layoutModeRef.current === 'unified'
            ? unifiedFiltered
            : itemsRef.current.filter(matchesSearchAndStatus);
      const targetIds = new Set(sourceItems.map((i) => i.edition_id));

      const affected: UndoItemSnapshot[] = [];
      let skippedInvalidYear = 0;
      let skippedDone = 0;
      const allowModifyingDone = bucketTabRef.current === 'done';

      for (const item of itemsRef.current) {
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
          wasPinned: pinnedRef.current.has(item.edition_id),
        });
      }

      if (affected.length === 0) {
        if (skippedDone > 0 && skippedInvalidYear === 0) {
          toast.info(
            `${formatPersianNumber(skippedDone)} مورد انجام‌شده تغییر نکرد (برای بازگرداندن آن‌ها وارد بخش انجام‌شده شوید).`
          );
          return;
        }
        toast.info(
          skippedInvalidYear > 0
            ? 'هیچ رکورد دارای سال معتبر برای تغییر وضعیت گروهی وجود نداشت.'
            : scope === 'batch'
              ? 'همهٔ موارد این دسته همین حالا در این وضعیت هستند.'
              : 'همهٔ موارد فیلترشده همین حالا در این وضعیت هستند.'
        );
        return;
      }

      const affectedIds = new Set(affected.map((e) => e.editionId));
      const label = nextDecision === 'accepted' ? 'پذیرفته' : 'ردشده';
      const scopeLabel = scope === 'batch' ? 'در این دسته' : 'به‌صورت گروهی';

      pushUndo({
        message: `${formatPersianNumber(affected.length)} رکورد ${scopeLabel} به «${label}» تغییر کرد.`,
        entries: affected,
      });

      setItems((prev) =>
        prev.map((item) => {
          if (!affectedIds.has(item.edition_id)) return item;
          return {
            ...item,
            decision: nextDecision,
            approved: nextDecision === 'accepted',
            rejectionReason: nextDecision === 'rejected' ? item.rejectionReason : undefined,
            exportedAt: undefined,
            exportedBatchLabel: undefined,
          };
        })
      );

      if (layoutModeRef.current === 'unified' && bucketTabRef.current !== 'all') {
        setPinnedIds((prev) => {
          const next = new Set(prev);
          affectedIds.forEach((id) => next.add(id));
          return next;
        });
      }

      setDraftRestored(false);
      const notes: string[] = [];
      if (skippedInvalidYear > 0) {
        notes.push(`${formatPersianNumber(skippedInvalidYear)} مورد بدون سال معتبر رد شد`);
      }
      if (skippedDone > 0) {
        notes.push(`${formatPersianNumber(skippedDone)} مورد انجام‌شده دست‌نخورده ماند`);
      }
      toast.success(
        `${formatPersianNumber(affected.length)} رکورد ${label} شد${
          notes.length > 0 ? ` (${notes.join(' · ')})` : ''
        }.`
      );
    },
    [matchesSearchAndStatus, pushUndo, unifiedBatchItems, unifiedFiltered]
  );

  const handleMarkItemsDone = useCallback(
    (editionIds: string[]) => {
      const targetIds = new Set(editionIds);
      const affected: UndoItemSnapshot[] = [];

      for (const item of itemsRef.current) {
        if (!targetIds.has(item.edition_id)) continue;
        if (item.decision === 'done') continue;
        affected.push({
          editionId: item.edition_id,
          prevItem: { ...item },
          wasPinned: pinnedRef.current.has(item.edition_id),
        });
      }

      if (affected.length === 0) {
        setPendingExportPrompt(null);
        return;
      }

      const prevCounter = exportBatchCounterRef.current;
      const nextCounter = prevCounter + 1;
      const batchLabel = `خروجی ${formatPersianNumber(nextCounter, { grouping: false })}`;
      const exportedAt = new Date().toISOString();
      const affectedIds = new Set(affected.map((e) => e.editionId));

      pushUndo({
        message: `${formatPersianNumber(affected.length)} رکورد به «انجام‌شده» (${batchLabel}) منتقل شد و از SQL بعدی خارج می‌شود.`,
        entries: affected,
        prevExportBatchCounter: prevCounter,
      });

      setItems((prev) =>
        prev.map((item) => {
          if (!affectedIds.has(item.edition_id)) return item;
          return {
            ...item,
            decision: 'done',
            approved: false,
            rejectionReason: undefined,
            exportedAt,
            exportedBatchLabel: batchLabel,
          };
        })
      );

      setExportBatchCounter(nextCounter);

      if (layoutModeRef.current === 'unified' && bucketTabRef.current !== 'all') {
        setPinnedIds((prev) => {
          const next = new Set(prev);
          affectedIds.forEach((id) => next.add(id));
          return next;
        });
      }

      setPendingExportPrompt(null);
      setDraftRestored(false);
      toast.success(
        `${formatPersianNumber(affected.length)} رکورد با برچسب «${batchLabel}» به انجام‌شده منتقل شد.`
      );
    },
    [pushUndo]
  );

  const handleRestoreAll = useCallback(() => {
    const affected: UndoItemSnapshot[] = [];
    for (const item of itemsRef.current) {
      const orig = originalMap.get(item.edition_id);
      if (isWorkbenchItemModified(orig, item)) {
        affected.push({
          editionId: item.edition_id,
          prevItem: { ...item },
          wasPinned: pinnedRef.current.has(item.edition_id),
        });
      }
    }

    if (
      affected.length === 0 &&
      sqlRulesEqual(rules, DEFAULT_SQL_RULES) &&
      exportBatchCounterRef.current === 0
    ) {
      return;
    }

    pushUndo({
      message: `همهٔ تغییرات (${formatPersianNumber(affected.length)} مورد) به حالت اولیه بازگردانده شد.`,
      entries: affected,
      prevRules: { ...rules },
      prevExportBatchCounter: exportBatchCounterRef.current,
    });

    setItems(originalItems.map((x) => ({ ...x })));
    setRules(DEFAULT_SQL_RULES);
    setExportBatchCounter(0);
    setPinnedIds(new Set());
    setPendingExportPrompt(null);
    setDraftRestored(false);
    if (reportSignature) {
      clearWorkbenchDraft(reportSignature);
    }
    toast.success('همهٔ تغییرات به وضعیت اولیه فایل بازگردانده شد.');
  }, [originalItems, originalMap, pushUndo, reportSignature, rules]);

  const handleUndo = useCallback(() => {
    if (undoStack.length === 0) return;
    const entry = undoStack[undoStack.length - 1];
    const restoreMap = new Map(entry.entries.map((e) => [e.editionId, e.prevItem]));

    setUndoStack((prev) => prev.slice(0, -1));
    if (entry.entries.length > 0) {
      setItems((prev) => prev.map((item) => restoreMap.get(item.edition_id) ?? item));
      setPinnedIds((prev) => {
        const next = new Set(prev);
        for (const snap of entry.entries) {
          if (snap.wasPinned) next.add(snap.editionId);
          else next.delete(snap.editionId);
        }
        return next;
      });
    }
    if (entry.prevRules) {
      setRules(entry.prevRules);
    }
    if (entry.prevExportBatchCounter !== undefined) {
      setExportBatchCounter(entry.prevExportBatchCounter);
    }
  }, [undoStack]);

  const handleSwitchBucket = (nextBucket: BucketTab) => {
    setBucketTab(nextBucket);
    setPinnedIds(new Set());
    setCurrentPage(1);
  };

  const handleClearFilters = () => {
    setSearchQuery('');
    setStatusFilter('all');
    setBucketTab('all');
    setPinnedIds(new Set());
    setCurrentPage(1);
    setSplitPages(DEFAULT_SPLIT_PAGES);
  };

  const exportBaseName = useMemo(
    () => deriveExportBasename(sourceFilename),
    [sourceFilename]
  );

  const handleCopySql = async () => {
    if (!hasSqlUpdates) return;
    try {
      await navigator.clipboard.writeText(sqlOutput.sql);
      toast.success('کد SQL نهایی کپی شد.');
    } catch {
      toast.error('کپی در کلیپ‌بورد انجام نشد.');
    }
  };

  const handleDownloadSql = () => {
    if (!hasSqlUpdates) return;
    downloadTextFile(`${exportBaseName}.sql`, sqlOutput.sql, 'application/sql;charset=utf-8');
    toast.success('فایل SQL دانلود شد.');
    if (sqlOutput.exportedEditionIds.length > 0) {
      setPendingExportPrompt({
        editionIds: [...sqlOutput.exportedEditionIds],
        actionLabel: 'دانلود شد',
      });
    }
  };

  const handleDownloadJson = () => {
    if (!report) return;
    const content = buildWorkbenchReviewedJson(report, items, rules);
    downloadTextFile(
      `${exportBaseName}-reviewed.json`,
      content,
      'application/json;charset=utf-8'
    );
    toast.success('فایل JSON بازبینی‌شده دانلود شد.');
  };

  const toggleExpand = (editionId: string) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(editionId)) next.delete(editionId);
      else next.add(editionId);
      return next;
    });
  };

  const sqlSnippetLines = useMemo(
    () => getSqlPreviewSnippet(sqlOutput.sql, 4),
    [sqlOutput.sql]
  );

  const hasActiveFilters =
    Boolean(searchQuery.trim()) || statusFilter !== 'all' || bucketTab !== 'all';

  const renderCard = (item: WorkbenchItem, compact = false) => (
    <FirstPrintWorkbenchCard
      key={item.edition_id}
      item={item}
      eligibility={eligibilityMap.get(item.edition_id) || { included: false, reasons: [] }}
      isExpanded={expandedIds.has(item.edition_id)}
      justChanged={
        layoutMode === 'unified' &&
        pinnedIds.has(item.edition_id) &&
        bucketTab !== 'all' &&
        item.decision !== bucketTab
      }
      isModified={isWorkbenchItemModified(originalMap.get(item.edition_id), item)}
      compact={compact}
      onToggleExpand={() => toggleExpand(item.edition_id)}
      onSetDecision={handleSetDecision}
      onChangeYear={handleChangeYear}
      onResetItem={handleResetItem}
    />
  );

  const renderExportPromptBanner = () => {
    if (!pendingExportPrompt || pendingExportPrompt.editionIds.length === 0) return null;
    return (
      <div
        role="region"
        aria-label="تایید انتقال موارد خروجی‌گرفته‌شده به انجام‌شده"
        className="editorial-drawer-enter px-4 py-3 rounded-xl border border-accent/35 bg-accent-soft/60 flex flex-wrap items-center justify-between gap-3 text-xs"
      >
        <div className="flex items-start gap-2 text-ink">
          <CheckCircle2 className="w-4 h-4 text-accent shrink-0 mt-0.5" aria-hidden="true" />
          <p className="leading-relaxed">
            فایل SQL شامل{' '}
            <strong className="tabular-nums">
              {formatPersianNumber(pendingExportPrompt.editionIds.length)}
            </strong>{' '}
            رکورد {pendingExportPrompt.actionLabel}. می‌خواهید آن‌ها به فهرست{' '}
            <strong>«انجام‌شده»</strong> منتقل شوند تا در خروجی بعدی تکرار نشوند؟
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => handleMarkItemsDone(pendingExportPrompt.editionIds)}
            className="min-h-[36px] px-3.5 rounded-lg bg-accent hover:bg-accent-hover text-accent-fg font-semibold cursor-pointer transition-colors"
          >
            انتقال به انجام‌شده
          </button>
          <button
            type="button"
            onClick={() => setPendingExportPrompt(null)}
            className="min-h-[36px] px-3 rounded-lg border border-border bg-surface text-ink-muted hover:text-ink font-medium cursor-pointer transition-colors"
          >
            فعلاً بماند
          </button>
        </div>
      </div>
    );
  };

  const renderSqlComposer = (bare = false) => (
    <FirstPrintSqlComposerPanel
      bare={bare}
      rules={rules}
      onChangeRules={setRules}
      sqlOutput={sqlOutput}
      sqlSnippetLines={sqlSnippetLines}
      doneCount={bucketCounts.done}
      hasSqlUpdates={hasSqlUpdates}
      onOpenFullSqlModal={() => setSqlModalOpen(true)}
      onCopySql={() => void handleCopySql()}
      onDownloadSql={handleDownloadSql}
      onDownloadJson={handleDownloadJson}
      onMarkExportedDone={handleMarkItemsDone}
    />
  );

  const workbenchContent = (
    <>
      <FirstPrintHeader
        standalone={standalone}
        theme={theme}
        onToggleTheme={onToggleTheme}
        hasReport={Boolean(report)}
        fileLabel={fileLabel}
        draftRestored={draftRestored}
        onTriggerFilePicker={() => fileInputRef.current?.click()}
      />

      {!report ? (
        <FirstPrintEmptyUpload
          isDragging={isDragging}
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={(e) => void handleDrop(e)}
          onTriggerFilePicker={() => fileInputRef.current?.click()}
          onLoadSample={handleLoadSample}
        />
      ) : (
        <>
          <FirstPrintToolbarControls
            bucketCounts={bucketCounts}
            editionsUpdatedCount={sqlOutput.editionsUpdated}
            layoutMode={layoutMode}
            bucketTab={bucketTab}
            onSelectBucket={(bucket) => {
              setLayoutMode('unified');
              handleSwitchBucket(bucket);
            }}
            onChangeLayoutMode={setLayoutMode}
            searchQuery={searchQuery}
            onSearchQueryChange={(val) => {
              setSearchQuery(val);
              setCurrentPage(1);
              setSplitPages(DEFAULT_SPLIT_PAGES);
            }}
            statusFilter={statusFilter}
            onStatusFilterChange={(val) => {
              setStatusFilter(val);
              setCurrentPage(1);
              setSplitPages(DEFAULT_SPLIT_PAGES);
            }}
            exportPromptBanner={renderExportPromptBanner()}
            lastUndoMessage={lastUndo ? lastUndo.message : null}
            undoCount={undoStack.length}
            pinnedOutsideBucketCount={pinnedOutsideBucketCount}
            onClearPinned={() => setPinnedIds(new Set())}
            onUndo={handleUndo}
            unifiedTotalPages={unifiedTotalPages}
            unifiedBatchCount={unifiedBatchItems.length}
            onBulkDecision={handleBulkDecision}
            batchSize={batchSize}
            onChangeBatchSize={handleChangeBatchSize}
            modifiedCount={modifiedCount}
            hasCustomRules={!sqlRulesEqual(rules, DEFAULT_SQL_RULES)}
            onRestoreAll={handleRestoreAll}
          />

          {layoutMode === 'unified' ? (
            <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_336px] gap-6 items-start">
              <div ref={listTopRef} className="min-w-0 space-y-3 scroll-mt-20">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-ink-muted">
                  <span className="tabular-nums">
                    نمایش{' '}
                    {unifiedFiltered.length === 0
                      ? formatPersianNumber(0)
                      : `${formatPersianNumber(unifiedBatchStart + 1)} تا ${formatPersianNumber(
                          unifiedBatchStart + unifiedBatchItems.length
                        )}`}{' '}
                    از {formatPersianNumber(unifiedFiltered.length)} رکورد
                    {pinnedOutsideBucketCount > 0 && (
                      <span className="text-accent font-medium ms-1.5">
                        ({formatPersianNumber(pinnedOutsideBucketCount)} مورد تازه جابه‌جا شده)
                      </span>
                    )}
                  </span>
                  {pinnedOutsideBucketCount > 0 && (
                    <button
                      type="button"
                      onClick={() => setPinnedIds(new Set())}
                      className="inline-flex items-center gap-1 text-accent hover:underline font-medium cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>مرتب‌سازی دوباره بر اساس فهرست فعلی</span>
                    </button>
                  )}
                </div>

                {unifiedFiltered.length > batchSize && (
                  <FirstPrintBatchPager
                    currentPage={safeCurrentPage}
                    totalItems={unifiedFiltered.length}
                    batchSize={batchSize}
                    onChangePage={(page) => handleChangeUnifiedPage(page, false)}
                    ariaLabel="ناوبری دسته‌های بالایی"
                  />
                )}

                {unifiedFiltered.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-border-strong py-14 px-4 text-center space-y-3">
                    <p className="text-sm text-ink-muted">
                      رکوردی در این فهرست با فیلترهای فعلی یافت نشد.
                    </p>
                    {hasActiveFilters && (
                      <button
                        type="button"
                        onClick={handleClearFilters}
                        className="min-h-[38px] px-4 rounded-lg border border-border bg-surface text-xs font-semibold text-accent hover:bg-accent-soft cursor-pointer"
                      >
                        پاک‌کردن فیلترها
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="space-y-3">
                    {unifiedBatchItems.map((item) => renderCard(item))}
                    {unifiedFiltered.length > batchSize && (
                      <div className="pt-2">
                        <FirstPrintBatchPager
                          currentPage={safeCurrentPage}
                          totalItems={unifiedFiltered.length}
                          batchSize={batchSize}
                          onChangePage={(page) => handleChangeUnifiedPage(page, true)}
                          ariaLabel="ناوبری دسته‌های پایینی"
                        />
                      </div>
                    )}
                  </div>
                )}
              </div>

              <aside className="lg:sticky lg:top-20 lg:max-h-[calc(100vh-6rem)] lg:overflow-y-auto lg:pe-1">
                {renderSqlComposer(false)}
              </aside>
            </div>
          ) : (
            <FirstPrintSplitColumns
              editionsUpdatedCount={sqlOutput.editionsUpdated}
              booksUpdatedCount={sqlOutput.booksUpdated}
              sqlComposerNode={renderSqlComposer(true)}
              batchSize={batchSize}
              splitPending={splitPending}
              splitPendingBatch={splitPendingBatch}
              splitPendingPage={splitPendingPage}
              splitAccepted={splitAccepted}
              splitAcceptedBatch={splitAcceptedBatch}
              splitAcceptedPage={splitAcceptedPage}
              splitRejected={splitRejected}
              splitRejectedBatch={splitRejectedBatch}
              splitRejectedPage={splitRejectedPage}
              splitDone={splitDone}
              splitDoneBatch={splitDoneBatch}
              splitDonePage={splitDonePage}
              onChangeSplitPage={(bucket, page) =>
                setSplitPages((prev) => ({ ...prev, [bucket]: page }))
              }
              renderCard={renderCard}
            />
          )}
        </>
      )}

      {sqlModalOpen && (
        <FirstPrintSqlPreviewModal
          sqlOutput={sqlOutput}
          hasSqlUpdates={hasSqlUpdates}
          exportPromptBanner={renderExportPromptBanner()}
          onClose={() => setSqlModalOpen(false)}
          onCopySql={() => void handleCopySql()}
          onDownloadSql={handleDownloadSql}
          onMarkExportedDoneAndClose={(editionIds) => {
            handleMarkItemsDone(editionIds);
            setSqlModalOpen(false);
          }}
        />
      )}
    </>
  );

  const fileInput = (
    <input
      ref={fileInputRef}
      type="file"
      accept=".json,application/json"
      onChange={(e) => void handleFileChange(e)}
      className="hidden"
      aria-label="انتخاب فایل JSON گزارش سال چاپ اول"
    />
  );

  if (standalone) {
    return (
      <main dir="rtl" lang="fa" className="max-w-7xl mx-auto space-y-5 pb-14">
        {fileInput}
        {workbenchContent}
      </main>
    );
  }

  return (
    <div dir="rtl" lang="fa" className="space-y-5">
      {fileInput}
      {workbenchContent}
    </div>
  );
}
