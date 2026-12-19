import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  CheckCheck,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Columns2,
  Copy,
  Download,
  Eye,
  FileJson,
  List,
  Moon,
  RotateCcw,
  Search,
  Sun,
  Undo2,
  Upload,
  XCircle,
} from 'lucide-react';
import { toast } from 'sonner';
import Modal from '../ui/Modal';
import { formatPersianNumber, parseFlexibleDigits } from '../../utils/bilingual';
import { normalizeFarsi } from '../../utils/textUtils';
import {
  downloadTextFile,
  isValidSolarYear,
  parseFirstPrintReport,
  type FirstPrintReport,
} from './firstPrintReviewUtils';
import FirstPrintWorkbenchCard, { type ChangeYearOptions } from './FirstPrintWorkbenchCard';
import {
  BATCH_SIZE_OPTIONS,
  DEFAULT_BATCH_SIZE,
  DEFAULT_SQL_RULES,
  SAMPLE_WORKBENCH_REPORT,
  SQL_PRESETS,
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
  writeWorkbenchDraft,
  type BatchSize,
  type BucketTab,
  type MaxYearJumpRule,
  type MinConfidenceRule,
  type SqlExportRules,
  type TargetScope,
  type TransactionMode,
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

interface SplitPages {
  accepted: number;
  rejected: number;
  pending: number;
  done: number;
}

interface PendingExportPrompt {
  editionIds: string[];
  actionLabel: string;
}

const MAX_UNDO_STEPS = 25;
const ATTACHED_JSON_URL = '/assets/aistudio/first-print_9c9cb75a.json';
const DEFAULT_SPLIT_PAGES: SplitPages = {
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

interface BatchPagerProps {
  currentPage: number;
  totalItems: number;
  batchSize: BatchSize;
  onChangePage: (nextPage: number) => void;
  ariaLabel: string;
  compact?: boolean;
}

function BatchPager({
  currentPage,
  totalItems,
  batchSize,
  onChangePage,
  ariaLabel,
  compact = false,
}: BatchPagerProps) {
  const [jumpDraft, setJumpDraft] = useState<string | null>(null);
  const totalPages = Math.max(1, Math.ceil(totalItems / batchSize));
  const safePage = Math.min(Math.max(1, currentPage), totalPages);
  const startIndex = totalItems === 0 ? 0 : (safePage - 1) * batchSize + 1;
  const endIndex = Math.min(totalItems, safePage * batchSize);

  const commitJump = () => {
    if (jumpDraft === null) return;
    const raw = parseFlexibleDigits(jumpDraft).trim();
    setJumpDraft(null);
    if (!raw) return;
    const parsed = Number.parseInt(raw, 10);
    if (!Number.isFinite(parsed) || parsed < 1) return;
    onChangePage(Math.min(Math.max(1, parsed), totalPages));
  };

  if (totalPages <= 1) return null;

  return (
    <nav
      aria-label={ariaLabel}
      className={`flex flex-wrap items-center justify-between gap-2 text-xs tabular-nums ${
        compact ? 'pt-1' : 'rounded-xl border border-border bg-surface px-3.5 py-2.5'
      }`}
    >
      <span className="text-ink-muted">
        دستهٔ <strong className="text-ink">{formatPersianNumber(safePage)}</strong> از{' '}
        <strong className="text-ink">{formatPersianNumber(totalPages)}</strong>
        <span className="mx-1.5 text-border-strong" aria-hidden="true">·</span>
        {formatPersianNumber(startIndex)} تا {formatPersianNumber(endIndex)} از{' '}
        {formatPersianNumber(totalItems)}
      </span>

      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          disabled={safePage <= 1}
          onClick={() => onChangePage(safePage - 1)}
          className="min-h-[36px] px-2.5 rounded-lg border border-border bg-surface text-xs font-medium text-ink hover:bg-subtle inline-flex items-center gap-1 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
        >
          <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
          <span>قبلی</span>
        </button>

        {!compact && totalPages > 2 && (
          <label className="inline-flex items-center gap-1 text-[11px] text-ink-muted px-1">
            <span>برو به</span>
            <input
              type="text"
              inputMode="numeric"
              dir="ltr"
              aria-label={`شمارهٔ دسته در ${ariaLabel}`}
              value={jumpDraft ?? String(safePage)}
              onChange={(e) => setJumpDraft(e.target.value)}
              onBlur={commitJump}
              onKeyDown={(e) => {
                if (e.key === 'Enter') e.currentTarget.blur();
              }}
              className="w-12 min-h-[34px] px-1.5 rounded-lg border border-border-strong bg-canvas text-ink text-center font-semibold tabular-nums focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
            />
          </label>
        )}

        <button
          type="button"
          disabled={safePage >= totalPages}
          onClick={() => onChangePage(safePage + 1)}
          className="min-h-[36px] px-2.5 rounded-lg border border-border bg-surface text-xs font-medium text-ink hover:bg-subtle inline-flex items-center gap-1 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
        >
          <span>بعدی</span>
          <ChevronLeft className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      </div>
    </nav>
  );
}

function rulesEqual(a: SqlExportRules, b: SqlExportRules): boolean {
  return (
    a.includeFillMissing === b.includeFillMissing &&
    a.includeEarlierFirstPrint === b.includeEarlierFirstPrint &&
    a.includeLaterOrManual === b.includeLaterOrManual &&
    a.minConfidence === b.minConfidence &&
    a.maxYearJump === b.maxYearJump &&
    a.targetScope === b.targetScope &&
    a.transactionMode === b.transactionMode &&
    a.skipSuspiciousIsbn === b.skipSuspiciousIsbn &&
    a.skipFetchErrors === b.skipFetchErrors &&
    a.includeComments === b.includeComments
  );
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
  const [loadingAttached, setLoadingAttached] = useState(false);
  const [isDragging, setIsDragging] = useState(false);

  const [layoutMode, setLayoutMode] = useState<ViewLayoutMode>('unified');
  const [bucketTab, setBucketTab] = useState<BucketTab>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [batchSize, setBatchSize] = useState<BatchSize>(DEFAULT_BATCH_SIZE);
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [splitPages, setSplitPages] = useState<SplitPages>(DEFAULT_SPLIT_PAGES);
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
          Object.keys(draft.patches).length > 0 || !rulesEqual(draft.rules, DEFAULT_SQL_RULES)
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

  const handleLoadAttachedFile = async () => {
    setLoadingAttached(true);
    try {
      const response = await fetch(ATTACHED_JSON_URL);
      if (!response.ok) throw new Error('فایل پیوست در دسترس نبود.');
      const rawText = await response.text();
      const parsed = parseFirstPrintReport(rawText);
      loadReport(
        parsed,
        `first-print.json (فایل واقعی آپلودشده · ${formatPersianNumber(parsed.items.length)} رکورد)`,
        'first-print.json'
      );
      toast.success(`فایل واقعی با ${formatPersianNumber(parsed.items.length)} رکورد بارگذاری شد.`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'خطا در بارگذاری فایل پیوست.');
    } finally {
      setLoadingAttached(false);
    }
  };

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
      rulesEqual(rules, DEFAULT_SQL_RULES) &&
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

  const renderSqlComposerPanel = (bare = false) => (
    <div
      className={
        bare
          ? 'p-4 pt-3 space-y-4 border-t border-border'
          : 'rounded-xl border border-border bg-surface p-4 space-y-4'
      }
    >
      <div className="space-y-1.5 pb-3 border-b border-border">
        <h2 className="text-sm font-bold text-ink">تنظیمات و خروجی SQL زنده</h2>
        <p className="text-xs text-ink-muted leading-relaxed tabular-nums">
          <strong className="text-ink">{formatPersianNumber(sqlOutput.editionsUpdated)}</strong> نسخه و{' '}
          <strong className="text-ink">{formatPersianNumber(sqlOutput.booksUpdated)}</strong> کتاب وارد SQL می‌شوند.
        </p>

        {bucketCounts.done > 0 && (
          <p className="text-[11px] text-accent font-medium tabular-nums">
            {formatPersianNumber(bucketCounts.done)} رکورد انجام‌شده به‌طور خودکار از SQL بعدی خارج است.
          </p>
        )}

        {sqlOutput.excludedAcceptedCount > 0 && (
          <div className="pt-1 space-y-1 text-[11px] text-warning tabular-nums">
            <p className="font-medium">
              {formatPersianNumber(sqlOutput.excludedAcceptedCount)} مورد پذیرفته‌شده کنار گذاشته شده‌اند:
            </p>
            <ul className="space-y-0.5 ps-3 list-disc">
              {sqlOutput.exclusionBreakdown.map((entry) => (
                <li key={entry.reason} className="leading-snug">
                  <strong className="font-semibold">{formatPersianNumber(entry.count)}</strong>{' '}
                  {entry.reason}
                </li>
              ))}
            </ul>
          </div>
        )}

        {sqlOutput.bookConflicts.length > 0 && (
          <div className="pt-1.5 space-y-1 text-[11px] text-warning tabular-nums">
            <p className="inline-flex items-center gap-1 font-semibold">
              <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>
                {formatPersianNumber(sqlOutput.bookConflicts.length)} تعارض سال در کتاب‌های مشترک
              </span>
            </p>
            <ul className="space-y-0.5 ps-3 list-disc">
              {sqlOutput.bookConflicts.slice(0, 3).map((conflict, idx) => (
                <li key={`${conflict.bookId}-${idx}`} className="leading-snug">
                  «{conflict.chosenTitle}» ({formatPersianNumber(conflict.chosenYear, { grouping: false })}) نگه داشته شد و «
                  {conflict.skippedTitle}» ({formatPersianNumber(conflict.skippedYear, { grouping: false })}) رد شد
                </li>
              ))}
              {sqlOutput.bookConflicts.length > 3 && (
                <li>
                  و {formatPersianNumber(sqlOutput.bookConflicts.length - 3)} تعارض دیگر (در کامنت‌های SQL ثبت شده)
                </li>
              )}
            </ul>
          </div>
        )}
      </div>

      {/* Quick Presets */}
      <div className="space-y-1.5">
        <p className="text-[11px] font-medium text-ink-muted">الگوهای آماده</p>
        <div className="grid grid-cols-1 gap-1.5">
          {SQL_PRESETS.map((preset) => {
            const active = rulesEqual(rules, preset.rules);
            return (
              <button
                key={preset.id}
                type="button"
                aria-pressed={active}
                onClick={() => setRules({ ...preset.rules })}
                className={`text-start px-3 py-2 rounded-lg border text-xs transition-colors cursor-pointer ${
                  active
                    ? 'bg-accent-soft border-accent/40 text-ink font-semibold'
                    : 'bg-canvas border-border text-ink-muted hover:text-ink hover:border-border-strong'
                }`}
              >
                <span className="block">{preset.label}</span>
                <span className="block text-[11px] font-normal text-ink-muted mt-0.5">
                  {preset.description}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Granular Change Type Checkboxes */}
      <fieldset className="space-y-0.5 pt-3 border-t border-border text-xs">
        <legend className="text-[11px] font-medium text-ink-muted mb-1">
          انواع تغییرات مجاز در SQL
        </legend>
        <label className="min-h-[36px] flex items-center gap-2.5 cursor-pointer text-ink">
          <input
            type="checkbox"
            checked={rules.includeFillMissing}
            onChange={(e) => setRules((r) => ({ ...r, includeFillMissing: e.target.checked }))}
            className="w-4 h-4 accent-accent shrink-0"
          />
          <span>تکمیل سال‌های خالی</span>
        </label>
        <label className="min-h-[36px] flex items-center gap-2.5 cursor-pointer text-ink">
          <input
            type="checkbox"
            checked={rules.includeEarlierFirstPrint}
            onChange={(e) => setRules((r) => ({ ...r, includeEarlierFirstPrint: e.target.checked }))}
            className="w-4 h-4 accent-accent shrink-0"
          />
          <span>جایگزینی با سال چاپ اول زودتر</span>
        </label>
        <label className="min-h-[36px] flex items-center gap-2.5 cursor-pointer text-ink">
          <input
            type="checkbox"
            checked={rules.includeLaterOrManual}
            onChange={(e) => setRules((r) => ({ ...r, includeLaterOrManual: e.target.checked }))}
            className="w-4 h-4 accent-accent shrink-0"
          />
          <span>ویرایش‌های دستی یا سال دیرتر</span>
        </label>
      </fieldset>

      {/* Quality Filters */}
      <div className="space-y-3 pt-3 border-t border-border text-xs">
        <label className="block space-y-1">
          <span className="text-[11px] font-medium text-ink-muted">حداقل سطح اطمینان</span>
          <select
            value={rules.minConfidence}
            onChange={(e) =>
              setRules((r) => ({ ...r, minConfidence: e.target.value as MinConfidenceRule }))
            }
            className="w-full min-h-[38px] px-2.5 rounded-lg border border-border-strong bg-surface text-ink text-xs"
          >
            <option value="any">همهٔ سطوح اطمینان</option>
            <option value="title_publisher">حداقل عنوان + ناشر</option>
            <option value="high">فقط اطمینان بالا (شابک / عنوان+نویسنده+ناشر)</option>
          </select>
        </label>

        <label className="block space-y-1">
          <span className="text-[11px] font-medium text-ink-muted">حداکثر اختلاف مجاز سال</span>
          <select
            value={rules.maxYearJump}
            onChange={(e) =>
              setRules((r) => ({ ...r, maxYearJump: Number(e.target.value) as MaxYearJumpRule }))
            }
            className="w-full min-h-[38px] px-2.5 rounded-lg border border-border-strong bg-surface text-ink text-xs"
          >
            <option value={0}>بدون محدودیت</option>
            <option value={10}>حداکثر ۱۰ سال</option>
            <option value={15}>حداکثر ۱۵ سال</option>
            <option value={20}>حداکثر ۲۰ سال</option>
            <option value={25}>حداکثر ۲۵ سال</option>
            <option value={30}>حداکثر ۳۰ سال</option>
          </select>
        </label>

        <label className="block space-y-1">
          <span className="text-[11px] font-medium text-ink-muted">دامنهٔ جداول خروجی</span>
          <select
            value={rules.targetScope}
            onChange={(e) =>
              setRules((r) => ({ ...r, targetScope: e.target.value as TargetScope }))
            }
            className="w-full min-h-[38px] px-2.5 rounded-lg border border-border-strong bg-surface text-ink text-xs"
          >
            <option value="both">هر دو جدول (farsi_editions و books)</option>
            <option value="editions_only">فقط نسخه‌های نمایشنامه (farsi_editions)</option>
            <option value="books_only">فقط کتاب‌ها (books)</option>
          </select>
        </label>

        <label className="block space-y-1">
          <span className="text-[11px] font-medium text-ink-muted">حالت پایان تراکنش</span>
          <select
            value={rules.transactionMode}
            onChange={(e) =>
              setRules((r) => ({ ...r, transactionMode: e.target.value as TransactionMode }))
            }
            className="w-full min-h-[38px] px-2.5 rounded-lg border border-border-strong bg-surface text-ink text-xs"
          >
            <option value="commit">اعمال واقعی (COMMIT)</option>
            <option value="rollback">اجرای آزمایشی بدون ذخیره (ROLLBACK)</option>
          </select>
        </label>

        <div className="space-y-0.5 pt-1">
          <label className="min-h-[36px] flex items-center gap-2.5 cursor-pointer text-ink">
            <input
              type="checkbox"
              checked={rules.skipSuspiciousIsbn}
              onChange={(e) => setRules((r) => ({ ...r, skipSuspiciousIsbn: e.target.checked }))}
              className="w-4 h-4 accent-accent shrink-0"
            />
            <span>حذف رکوردهای دارای شابک غیرمعمول</span>
          </label>
          <label className="min-h-[36px] flex items-center gap-2.5 cursor-pointer text-ink">
            <input
              type="checkbox"
              checked={rules.skipFetchErrors}
              onChange={(e) => setRules((r) => ({ ...r, skipFetchErrors: e.target.checked }))}
              className="w-4 h-4 accent-accent shrink-0"
            />
            <span>حذف رکوردهای دارای خطای دریافت</span>
          </label>
          <label className="min-h-[36px] flex items-center gap-2.5 cursor-pointer text-ink">
            <input
              type="checkbox"
              checked={rules.includeComments}
              onChange={(e) => setRules((r) => ({ ...r, includeComments: e.target.checked }))}
              className="w-4 h-4 accent-accent shrink-0"
            />
            <span>درج توضیح‌های متنی در SQL</span>
          </label>
        </div>
      </div>

      {/* Live Mini SQL Preview */}
      <div className="pt-3 border-t border-border space-y-1.5">
        <p className="text-[11px] font-medium text-ink-muted">پیش‌نمایش لحظه‌ای دستورهای SQL</p>
        <pre
          dir="ltr"
          className="rounded-lg border border-border bg-canvas p-2.5 text-[10px] font-mono text-ink overflow-x-auto whitespace-pre leading-relaxed max-h-40"
        >
          {sqlSnippetLines}
        </pre>
      </div>

      {/* Export Buttons */}
      <div className="grid grid-cols-2 gap-2 pt-1">
        <button
          type="button"
          onClick={() => setSqlModalOpen(true)}
          className="min-h-[40px] px-3 rounded-lg border border-border bg-surface text-xs font-semibold text-ink hover:bg-subtle inline-flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <Eye className="w-3.5 h-3.5" aria-hidden="true" />
          <span>SQL کامل</span>
        </button>
        <button
          type="button"
          disabled={!hasSqlUpdates}
          title={!hasSqlUpdates ? 'هیچ تغییری برای کپی در SQL وجود ندارد' : undefined}
          onClick={() => void handleCopySql()}
          className="min-h-[40px] px-3 rounded-lg border border-border bg-surface text-xs font-semibold text-ink hover:bg-subtle inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
        >
          <Copy className="w-3.5 h-3.5" aria-hidden="true" />
          <span>کپی SQL</span>
        </button>
        <button
          type="button"
          onClick={handleDownloadJson}
          className="min-h-[40px] px-3 rounded-lg border border-border bg-surface text-xs font-semibold text-ink hover:bg-subtle inline-flex items-center justify-center gap-1.5 cursor-pointer col-span-2"
        >
          <Download className="w-3.5 h-3.5" aria-hidden="true" />
          <span>دانلود JSON بازبینی‌شده</span>
        </button>
        <button
          type="button"
          disabled={!hasSqlUpdates}
          title={!hasSqlUpdates ? 'هیچ تغییری برای تولید فایل SQL وجود ندارد' : undefined}
          onClick={handleDownloadSql}
          className="min-h-[42px] px-4 rounded-lg bg-accent hover:bg-accent-hover text-accent-fg text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer col-span-2 disabled:opacity-45 disabled:cursor-not-allowed"
        >
          <Download className="w-3.5 h-3.5" aria-hidden="true" />
          <span>دانلود فایل SQL نهایی</span>
        </button>
        {hasSqlUpdates && (
          <button
            type="button"
            onClick={() => handleMarkItemsDone(sqlOutput.exportedEditionIds)}
            className="min-h-[38px] px-3 rounded-lg border border-accent/30 bg-accent-soft/40 hover:bg-accent-soft text-accent text-[11px] font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer col-span-2 transition-colors"
          >
            <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
            <span>
              علامت‌گذاری آمادهٔ SQL به‌عنوان انجام‌شده (
              {formatPersianNumber(sqlOutput.exportedEditionIds.length)})
            </span>
          </button>
        )}
      </div>
    </div>
  );

  const headerContent = (
    <header className="pb-5 border-b border-border space-y-3">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          {standalone && (
            <p className="text-xs text-ink-muted">
              <Link
                to="/admin"
                className="inline-flex items-center gap-1 hover:text-ink transition-colors"
              >
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                <span>بازگشت به پنل مدیریت</span>
              </Link>
            </p>
          )}
          {standalone ? (
            <h1 className="text-2xl sm:text-3xl font-bold text-ink [text-wrap:balance]">
              میز کار بازبینی سال چاپ اول و خروجی SQL
            </h1>
          ) : (
            <h2 className="text-xl font-bold text-ink [text-wrap:balance]">
              میز کار بازبینی سال چاپ اول و خروجی SQL
            </h2>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {standalone && onToggleTheme && (
            <button
              type="button"
              onClick={onToggleTheme}
              className="min-h-[40px] px-3.5 rounded-lg border border-border bg-surface text-xs font-medium text-ink hover:bg-subtle inline-flex items-center gap-1.5 cursor-pointer"
            >
              {theme === 'dark' ? (
                <Sun className="w-4 h-4 text-ink-muted" aria-hidden="true" />
              ) : (
                <Moon className="w-4 h-4 text-ink-muted" aria-hidden="true" />
              )}
              <span>{theme === 'dark' ? 'روشن' : 'تیره'}</span>
            </button>
          )}
          {report && (
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="min-h-[40px] px-3.5 rounded-lg border border-border bg-surface text-xs font-medium text-ink hover:bg-subtle inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" aria-hidden="true" />
              <span>آپلود JSON جدید</span>
            </button>
          )}
        </div>
      </div>

      <p className="text-xs sm:text-sm text-ink-muted leading-relaxed max-w-[76ch]">
        کلیک روی «رد شدن» کارت را حذف نمی‌کند و فقط به فهرست نپذیرفتنی‌ها منتقل می‌کند. پس از دانلود یا اجرای SQL، موارد خروجی‌گرفته‌شده را به «انجام‌شده» منتقل کنید تا در فایل‌های بعدی تکرار نشوند.
        {report && (
          <>
            {' '}
            فایل فعال: <strong className="text-ink">{fileLabel}</strong>
            {draftRestored && (
              <span className="ms-2 text-accent font-medium">(پیش‌نویس ذخیره‌شده بازیابی شد)</span>
            )}
          </>
        )}
      </p>
    </header>
  );

  const emptyUploadState = (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setIsDragging(true);
      }}
      onDragLeave={() => setIsDragging(false)}
      onDrop={(e) => void handleDrop(e)}
      className={`rounded-2xl border-2 border-dashed p-8 sm:p-12 text-center space-y-5 transition-colors ${
        isDragging ? 'border-accent bg-accent-soft/40' : 'border-border-strong bg-surface'
      }`}
    >
      <div className="mx-auto w-12 h-12 rounded-xl bg-subtle flex items-center justify-center text-accent">
        <FileJson className="w-6 h-6" strokeWidth={1.75} aria-hidden="true" />
      </div>

      <div className="space-y-1.5 max-w-lg mx-auto">
        <h3 className="text-base sm:text-lg font-bold text-ink">
          فایل JSON گزارش سال چاپ اول را انتخاب کنید
        </h3>
        <p className="text-xs sm:text-sm text-ink-muted leading-relaxed">
          فایل خروجی اسکریپت یا نسخهٔ بازبینی‌شدهٔ قبلی (شامل وضعیت‌های «انجام‌شده») را اینجا رها کنید یا از دکمهٔ زیر انتخاب نمایید.
        </p>
      </div>

      <div className="flex flex-wrap items-center justify-center gap-2.5">
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className="min-h-[42px] px-5 rounded-xl bg-accent hover:bg-accent-hover text-accent-fg text-xs sm:text-sm font-bold inline-flex items-center gap-2 cursor-pointer transition-colors"
        >
          <Upload className="w-4 h-4" aria-hidden="true" />
          <span>انتخاب فایل JSON</span>
        </button>

        <button
          type="button"
          disabled={loadingAttached}
          onClick={() => void handleLoadAttachedFile()}
          className="min-h-[42px] px-4 rounded-xl border border-border bg-surface hover:bg-subtle text-xs sm:text-sm font-semibold text-ink inline-flex items-center gap-2 cursor-pointer transition-colors disabled:opacity-50"
        >
          <FileJson className="w-4 h-4 text-accent" aria-hidden="true" />
          <span>
            {loadingAttached ? 'در حال بارگذاری…' : 'بارگذاری فایل آپلودشده (۱,۷۰۴ رکورد)'}
          </span>
        </button>
      </div>

      <div>
        <button
          type="button"
          onClick={handleLoadSample}
          className="text-xs text-ink-muted hover:text-accent underline underline-offset-4 cursor-pointer transition-colors"
        >
          بارگذاری نمونهٔ آزمایشی (۱۰ رکورد)
        </button>
      </div>
    </div>
  );

  const workbenchContent = (
    <>
      {headerContent}

      {!report ? (
        emptyUploadState
      ) : (
        <>
          {/* Bucket Summary / Navigation Cards */}
          <section
            aria-label="فهرست‌های تصمیم‌گیری"
            className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3"
          >
            {(
              [
                {
                  key: 'all' as BucketTab,
                  title: 'همهٔ رکوردها',
                  count: bucketCounts.all,
                  note: 'نمای کامل برای بررسی پیوسته',
                  accent: 'text-ink',
                },
                {
                  key: 'accepted' as BucketTab,
                  title: 'فهرست پذیرفتنی‌ها',
                  count: bucketCounts.accepted,
                  note: `${formatPersianNumber(sqlOutput.editionsUpdated)} مورد وارد SQL می‌شود`,
                  accent: 'text-success',
                },
                {
                  key: 'rejected' as BucketTab,
                  title: 'فهرست نپذیرفتنی‌ها',
                  count: bucketCounts.rejected,
                  note: 'همیشه قابل بازبینی و بازگردانی',
                  accent: 'text-danger',
                },
                {
                  key: 'pending' as BucketTab,
                  title: 'نیازمند تصمیم',
                  count: bucketCounts.pending,
                  note: 'موارد نامطمئن یا فقط تجدیدچاپ',
                  accent: 'text-warning',
                },
                {
                  key: 'done' as BucketTab,
                  title: 'انجام‌شده',
                  count: bucketCounts.done,
                  note: 'خروجی SQL گرفته‌شده و قفل‌شده',
                  accent: 'text-accent',
                },
              ] as const
            ).map((bucket) => {
              const isActive = layoutMode === 'unified' && bucketTab === bucket.key;
              return (
                <button
                  key={bucket.key}
                  type="button"
                  aria-pressed={isActive}
                  onClick={() => {
                    setLayoutMode('unified');
                    handleSwitchBucket(bucket.key);
                  }}
                  className={`group text-start rounded-xl border p-4 transition-colors cursor-pointer ${
                    isActive
                      ? 'bg-surface border-border-strong ring-1 ring-ink/15 shadow-[var(--shadow-card)]'
                      : 'bg-surface border-border surface-card-interactive'
                  }`}
                >
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-xs font-semibold text-ink-muted">{bucket.title}</span>
                    <span className={`text-xl font-bold tabular-nums ${bucket.accent}`}>
                      {formatPersianNumber(bucket.count)}
                    </span>
                  </div>
                  <p className="text-[11px] text-ink-muted mt-1.5 leading-relaxed tabular-nums">
                    {bucket.note}
                  </p>
                </button>
              );
            })}
          </section>

          {/* Toolbar: Search + Status Filter + Layout Switch */}
          <section className="flex flex-col lg:flex-row lg:items-center gap-3 py-3 border-y border-border">
            <div className="relative flex-1 min-w-0">
              <Search
                className="w-4 h-4 text-ink-muted absolute top-1/2 -translate-y-1/2 start-3 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setCurrentPage(1);
                  setSplitPages(DEFAULT_SPLIT_PAGES);
                }}
                placeholder="جستجو در عنوان، مجموعه، نویسنده، ناشر یا شابک…"
                className="w-full min-h-[40px] ps-9 pe-3 rounded-lg border border-border-strong bg-surface text-sm text-ink focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
              />
            </div>

            <select
              aria-label="فیلتر بر اساس وضعیت اسکریپت"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setCurrentPage(1);
                setSplitPages(DEFAULT_SPLIT_PAGES);
              }}
              className="min-h-[40px] px-3 rounded-lg border border-border-strong bg-surface text-xs text-ink"
            >
              <option value="all">همهٔ وضعیت‌ها</option>
              <option value="earlier_first_print">چاپ اول زودتر</option>
              <option value="fill_missing">تکمیل سال خالی</option>
              <option value="needs_review">نیازمند بررسی</option>
              <option value="reprint_only">فقط تجدیدچاپ</option>
              <option value="match">تطابق فعلی</option>
              <option value="not_found">پیدا نشد</option>
            </select>

            <div className="flex flex-wrap sm:inline-flex items-center p-1 rounded-lg bg-subtle gap-1 shrink-0 w-full sm:w-auto">
              <button
                type="button"
                aria-pressed={layoutMode === 'unified'}
                onClick={() => setLayoutMode('unified')}
                className={`flex-1 sm:flex-initial min-h-[36px] px-3 rounded-md text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                  layoutMode === 'unified'
                    ? 'bg-surface text-ink shadow-[var(--shadow-card)]'
                    : 'text-ink-muted hover:text-ink'
                }`}
              >
                <List className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>نمای یکپارچه + کنترل SQL</span>
              </button>
              <button
                type="button"
                aria-pressed={layoutMode === 'split'}
                onClick={() => setLayoutMode('split')}
                className={`flex-1 sm:flex-initial min-h-[36px] px-3 rounded-md text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                  layoutMode === 'split'
                    ? 'bg-surface text-ink shadow-[var(--shadow-card)]'
                    : 'text-ink-muted hover:text-ink'
                }`}
              >
                <Columns2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>دو ستون پذیرفتنی / نپذیرفتنی</span>
              </button>
            </div>
          </section>

          {/* Post-Export Confirmation Banner */}
          {renderExportPromptBanner()}

          {/* Non-intrusive Undo Banner */}
          {lastUndo && (
            <div
              role="status"
              aria-live="polite"
              className="editorial-drawer-enter px-4 py-2.5 rounded-lg bg-subtle border border-border flex flex-wrap items-center justify-between gap-2 text-xs"
            >
              <span className="text-ink">{lastUndo.message}</span>
              <div className="flex items-center gap-3">
                {pinnedOutsideBucketCount > 0 && layoutMode === 'unified' && (
                  <button
                    type="button"
                    onClick={() => setPinnedIds(new Set())}
                    className="text-ink-muted hover:text-ink font-medium cursor-pointer"
                  >
                    تازه‌سازی فهرست
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleUndo}
                  className="inline-flex items-center gap-1 text-accent hover:text-accent-hover font-semibold cursor-pointer"
                >
                  <Undo2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>
                    واگرد{undoStack.length > 1 ? ` (${formatPersianNumber(undoStack.length)})` : ''}
                  </span>
                </button>
              </div>
            </div>
          )}

          {/* Bulk Action Strip & Batch Size Selector */}
          <div className="flex flex-wrap items-center justify-between gap-2.5 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => handleBulkDecision('accepted', 'filtered')}
                className="min-h-[36px] px-3 rounded-lg border border-border bg-surface text-ink hover:border-success/50 hover:text-success inline-flex items-center gap-1.5 font-medium cursor-pointer transition-colors"
              >
                <CheckCheck className="w-3.5 h-3.5" aria-hidden="true" />
                <span>پذیرش فیلترشده‌ها</span>
              </button>
              <button
                type="button"
                onClick={() => handleBulkDecision('rejected', 'filtered')}
                className="min-h-[36px] px-3 rounded-lg border border-border bg-surface text-ink-muted hover:border-danger/40 hover:text-danger inline-flex items-center gap-1.5 font-medium cursor-pointer transition-colors"
              >
                <XCircle className="w-3.5 h-3.5" aria-hidden="true" />
                <span>رد فیلترشده‌ها</span>
              </button>

              {layoutMode === 'unified' && unifiedTotalPages > 1 && (
                <>
                  <button
                    type="button"
                    onClick={() => handleBulkDecision('accepted', 'batch')}
                    className="min-h-[36px] px-3 rounded-lg border border-success/30 bg-surface text-success hover:bg-subtle inline-flex items-center gap-1.5 font-medium cursor-pointer transition-colors tabular-nums"
                  >
                    <span>پذیرش این دسته ({formatPersianNumber(unifiedBatchItems.length)})</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleBulkDecision('rejected', 'batch')}
                    className="min-h-[36px] px-3 rounded-lg border border-danger/25 bg-surface text-danger hover:bg-subtle inline-flex items-center gap-1.5 font-medium cursor-pointer transition-colors tabular-nums"
                  >
                    <span>رد این دسته ({formatPersianNumber(unifiedBatchItems.length)})</span>
                  </button>
                </>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <div className="inline-flex items-center gap-2">
                <span className="text-[11px] font-medium text-ink-muted">اندازهٔ دسته:</span>
                <div
                  role="group"
                  aria-label="انتخاب اندازهٔ دسته برای بازبینی"
                  className="inline-flex items-center p-0.5 rounded-lg bg-subtle gap-0.5 tabular-nums"
                >
                  {BATCH_SIZE_OPTIONS.map((size) => {
                    const active = batchSize === size;
                    return (
                      <button
                        key={size}
                        type="button"
                        aria-pressed={active}
                        onClick={() => handleChangeBatchSize(size)}
                        className={`min-h-[32px] min-w-[34px] px-2 rounded-md text-xs font-medium cursor-pointer transition-colors ${
                          active
                            ? 'bg-surface text-ink shadow-[var(--shadow-card)] font-semibold'
                            : 'text-ink-muted hover:text-ink'
                        }`}
                      >
                        {formatPersianNumber(size)}
                      </button>
                    );
                  })}
                </div>
              </div>

              {(modifiedCount > 0 || !rulesEqual(rules, DEFAULT_SQL_RULES)) && (
                <button
                  type="button"
                  onClick={handleRestoreAll}
                  className="min-h-[36px] px-3 rounded-lg border border-border text-ink-muted hover:text-ink hover:bg-subtle inline-flex items-center gap-1.5 font-medium cursor-pointer transition-colors tabular-nums"
                >
                  <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>
                    بازگردانی همه{modifiedCount > 0 ? ` (${formatPersianNumber(modifiedCount)} تغییر)` : ''}
                  </span>
                </button>
              )}
            </div>
          </div>

          {/* Main Content Area */}
          {layoutMode === 'unified' ? (
            <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_336px] gap-6 items-start">
              {/* Main Triage List */}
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
                  <BatchPager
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
                        <BatchPager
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

              {/* Sticky Scrollable SQL Composer Rail */}
              <aside className="lg:sticky lg:top-20 lg:max-h-[calc(100vh-6rem)] lg:overflow-y-auto lg:pe-1">
                {renderSqlComposerPanel(false)}
              </aside>
            </div>
          ) : (
            <div className="space-y-6">
              {/* Compact SQL Controls above split columns */}
              <details className="rounded-xl border border-border bg-surface">
                <summary className="px-4 py-3 text-sm font-bold text-ink cursor-pointer flex flex-wrap items-center justify-between gap-2">
                  <span className="tabular-nums">
                    تنظیمات و خروجی SQL ({formatPersianNumber(sqlOutput.editionsUpdated)} نسخه ·{' '}
                    {formatPersianNumber(sqlOutput.booksUpdated)} کتاب)
                  </span>
                  <span className="text-xs font-normal text-accent">باز/بستن تنظیمات SQL</span>
                </summary>
                {renderSqlComposerPanel(true)}
              </details>

              {/* Pending Items Section */}
              {splitPending.length > 0 && (
                <section className="space-y-3" aria-label="بخش نیازمند تصمیم">
                  <div className="flex items-baseline justify-between gap-2 pb-2 border-b border-border">
                    <h2 className="text-base font-bold text-warning tabular-nums">
                      نیازمند تصمیم ({formatPersianNumber(splitPending.length)})
                    </h2>
                    <span className="text-xs text-ink-muted">
                      موارد نامطمئن یا بدون سال معتبر
                    </span>
                  </div>
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 items-start">
                    {splitPendingBatch.map((item) => renderCard(item, true))}
                  </div>
                  <BatchPager
                    compact
                    currentPage={splitPendingPage}
                    totalItems={splitPending.length}
                    batchSize={batchSize}
                    onChangePage={(page) => setSplitPages((prev) => ({ ...prev, pending: page }))}
                    ariaLabel="ناوبری دسته‌های نیازمند تصمیم"
                  />
                </section>
              )}

              {/* Side-by-side Accepted vs Rejected Buckets */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
                <section className="space-y-3" aria-label="ستون پذیرفتنی‌ها">
                  <div className="flex items-baseline justify-between gap-2 pb-2 border-b border-border">
                    <h2 className="text-base font-bold text-success tabular-nums">
                      فهرست پذیرفتنی‌ها ({formatPersianNumber(splitAccepted.length)})
                    </h2>
                    <span className="text-xs text-ink-muted tabular-nums">
                      {formatPersianNumber(sqlOutput.editionsUpdated)} مورد وارد SQL
                    </span>
                  </div>
                  {splitAccepted.length === 0 ? (
                    <p className="py-10 text-center text-xs text-ink-muted border border-dashed border-border rounded-xl">
                      هنوز موردی در فهرست پذیرفتنی‌ها نیست.
                    </p>
                  ) : (
                    <div className="space-y-2.5">
                      {splitAcceptedBatch.map((item) => renderCard(item, true))}
                      <BatchPager
                        compact
                        currentPage={splitAcceptedPage}
                        totalItems={splitAccepted.length}
                        batchSize={batchSize}
                        onChangePage={(page) =>
                          setSplitPages((prev) => ({ ...prev, accepted: page }))
                        }
                        ariaLabel="ناوبری دسته‌های پذیرفتنی‌ها"
                      />
                    </div>
                  )}
                </section>

                <section className="space-y-3" aria-label="ستون نپذیرفتنی‌ها">
                  <div className="flex items-baseline justify-between gap-2 pb-2 border-b border-border">
                    <h2 className="text-base font-bold text-danger tabular-nums">
                      فهرست نپذیرفتنی‌ها ({formatPersianNumber(splitRejected.length)})
                    </h2>
                    <span className="text-xs text-ink-muted">قابل بازگردانی</span>
                  </div>
                  {splitRejected.length === 0 ? (
                    <p className="py-10 text-center text-xs text-ink-muted border border-dashed border-border rounded-xl">
                      موردی رد نشده است.
                    </p>
                  ) : (
                    <div className="space-y-2.5">
                      {splitRejectedBatch.map((item) => renderCard(item, true))}
                      <BatchPager
                        compact
                        currentPage={splitRejectedPage}
                        totalItems={splitRejected.length}
                        batchSize={batchSize}
                        onChangePage={(page) =>
                          setSplitPages((prev) => ({ ...prev, rejected: page }))
                        }
                        ariaLabel="ناوبری دسته‌های نپذیرفتنی‌ها"
                      />
                    </div>
                  )}
                </section>
              </div>

              {/* Collapsible Done / Exported Section in Split View */}
              {splitDone.length > 0 && (
                <details className="rounded-xl border border-border bg-surface">
                  <summary className="px-4 py-3 text-sm font-bold text-accent cursor-pointer flex flex-wrap items-center justify-between gap-2 tabular-nums">
                    <span>انجام‌شده ({formatPersianNumber(splitDone.length)})</span>
                    <span className="text-xs font-normal text-ink-muted">
                      خروجی SQL گرفته‌شده — باز/بستن
                    </span>
                  </summary>
                  <div className="p-4 pt-3 border-t border-border space-y-3">
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 items-start">
                      {splitDoneBatch.map((item) => renderCard(item, true))}
                    </div>
                    <BatchPager
                      compact
                      currentPage={splitDonePage}
                      totalItems={splitDone.length}
                      batchSize={batchSize}
                      onChangePage={(page) => setSplitPages((prev) => ({ ...prev, done: page }))}
                      ariaLabel="ناوبری دسته‌های انجام‌شده"
                    />
                  </div>
                </details>
              )}
            </div>
          )}
        </>
      )}

      {/* Full SQL Preview Modal with Pinned Footer */}
      {sqlModalOpen && (
        <Modal
          title="پیش‌نمایش کامل فایل SQL نهایی"
          subtitle={`${formatPersianNumber(sqlOutput.editionsUpdated)} نسخه و ${formatPersianNumber(sqlOutput.booksUpdated)} کتاب`}
          onClose={() => setSqlModalOpen(false)}
          maxWidth="max-w-4xl"
          footer={
            <div className="flex flex-wrap items-center justify-between gap-2 w-full">
              <div>
                {hasSqlUpdates && (
                  <button
                    type="button"
                    onClick={() => {
                      handleMarkItemsDone(sqlOutput.exportedEditionIds);
                      setSqlModalOpen(false);
                    }}
                    className="min-h-[40px] px-3.5 rounded-lg border border-accent/35 bg-accent-soft/50 hover:bg-accent-soft text-accent text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>انتقال این موارد به انجام‌شده</span>
                  </button>
                )}
              </div>
              <div className="flex flex-wrap items-center justify-end gap-2">
                <button
                  type="button"
                  disabled={!hasSqlUpdates}
                  onClick={() => void handleCopySql()}
                  className="min-h-[40px] px-4 rounded-lg border border-border bg-surface text-xs font-semibold text-ink hover:bg-subtle inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                >
                  <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>کپی SQL</span>
                </button>
                <button
                  type="button"
                  disabled={!hasSqlUpdates}
                  onClick={handleDownloadSql}
                  className="min-h-[40px] px-4 rounded-lg bg-accent hover:bg-accent-hover text-accent-fg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                >
                  <Download className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>دانلود فایل SQL</span>
                </button>
              </div>
            </div>
          }
        >
          <div className="p-5 space-y-3">
            {renderExportPromptBanner()}
            <pre
              dir="ltr"
              className="rounded-xl border border-border bg-canvas p-4 text-xs font-mono text-ink overflow-x-auto max-h-[60vh] whitespace-pre leading-relaxed"
            >
              {sqlOutput.sql}
            </pre>
          </div>
        </Modal>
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
