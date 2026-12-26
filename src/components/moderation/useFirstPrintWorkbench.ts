import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import { formatPersianNumber } from '../../utils/bilingual';
import {
  downloadTextFile,
  parseFirstPrintReport,
  type FirstPrintReport,
} from './firstPrintReviewUtils';
import type { ChangeYearOptions } from './FirstPrintWorkbenchCard';
import type { SplitPagesState } from './FirstPrintSplitColumns';
import {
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
  type WorkbenchItem,
} from './firstPrintWorkbenchData';
import {
  DEFAULT_SPLIT_PAGES,
  MAX_UNDO_STEPS,
  applyDraftToItems,
  buildDecisionUpdate,
  buildYearChangeUpdate,
  computeBucketCounts,
  computeWorkbenchPagination,
  matchesWorkbenchSearchAndStatus,
  planBulkDecision,
  planMarkItemsDone,
  sanitizeBatchSize,
  type PendingExportPrompt,
  type UndoEntry,
  type UndoItemSnapshot,
} from './firstPrintWorkbenchState';

export { DEFAULT_SPLIT_PAGES };
export type { PendingExportPrompt, UndoEntry, UndoItemSnapshot };

export function useFirstPrintWorkbench() {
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
    [report],
  );
  const lastUndo = undoStack.length > 0 ? undoStack[undoStack.length - 1] : null;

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
            : 1,
        );
        setExportBatchCounter(
          typeof draft.exportBatchCounter === 'number' && draft.exportBatchCounter >= 0
            ? Math.floor(draft.exportBatchCounter)
            : 0,
        );
        setDraftRestored(
          Object.keys(draft.patches).length > 0 || !sqlRulesEqual(draft.rules, DEFAULT_SQL_RULES),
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
    [],
  );

  const handleLoadSample = () => {
    loadReport(SAMPLE_WORKBENCH_REPORT, 'نمونهٔ آزمایشی (۱۰ رکورد)', 'first-print-sample.json');
    toast.success('نمونهٔ آزمایشی با ۱۰ رکورد بارگذاری شد.');
  };

  const processSelectedFile = async (file: File) => {
    try {
      const text = await file.text();
      const parsed = parseFirstPrintReport(text);
      loadReport(parsed, file.name, file.name);
      toast.success(
        `فایل «${file.name}» بارگذاری شد (${formatPersianNumber(parsed.items.length)} رکورد).`,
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

  const bucketCounts = useMemo(() => computeBucketCounts(items), [items]);

  const modifiedCount = useMemo(() => {
    let count = 0;
    for (const item of items) {
      if (isWorkbenchItemModified(originalMap.get(item.edition_id), item)) count++;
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

  const pagination = useMemo(
    () =>
      computeWorkbenchPagination({
        items,
        bucketTab,
        pinnedIds,
        searchQuery,
        statusFilter,
        batchSize,
        currentPage,
        splitPages,
      }),
    [items, bucketTab, pinnedIds, searchQuery, statusFilter, batchSize, currentPage, splitPages],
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

      const update = buildDecisionUpdate(target, nextDecision, rejectionReason, {
        layoutMode: layoutModeRef.current,
        bucketTab: bucketTabRef.current,
      });
      if (!update) return;

      const wasPinned = pinnedRef.current.has(editionId);
      pushUndo({
        message: update.message,
        entries: [{ editionId, prevItem: { ...target }, wasPinned }],
      });

      setItems((prev) =>
        prev.map((item) => (item.edition_id === editionId ? update.nextItem : item)),
      );

      if (update.shouldPin) {
        setPinnedIds((prev) => new Set(prev).add(editionId));
      }
      setDraftRestored(false);
    },
    [pushUndo],
  );

  const handleChangeYear = useCallback(
    (editionId: string, nextYear: number | null, options: ChangeYearOptions = {}) => {
      const target = itemsRef.current.find((i) => i.edition_id === editionId);
      if (!target) return;

      const update = buildYearChangeUpdate(target, nextYear, options, {
        layoutMode: layoutModeRef.current,
        bucketTab: bucketTabRef.current,
      });
      if (!update) return;

      const wasPinned = pinnedRef.current.has(editionId);
      pushUndo({
        message: update.message,
        entries: [{ editionId, prevItem: { ...target }, wasPinned }],
      });

      setItems((prev) =>
        prev.map((item) => (item.edition_id === editionId ? update.nextItem : item)),
      );

      if (update.movedFromAccepted) {
        toast.info('به‌دلیل پاک شدن سال، کارت به فهرست نیازمند تصمیم منتقل شد.');
      }

      if (update.shouldPin) {
        setPinnedIds((prev) => new Set(prev).add(editionId));
      }
      setDraftRestored(false);
    },
    [pushUndo],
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
    [originalMap, pushUndo],
  );

  const handleBulkDecision = useCallback(
    (nextDecision: 'accepted' | 'rejected', scope: 'filtered' | 'batch' = 'filtered') => {
      const sourceItems =
        scope === 'batch' && layoutModeRef.current === 'unified'
          ? pagination.unifiedBatchItems
          : layoutModeRef.current === 'unified'
            ? pagination.unifiedFiltered
            : itemsRef.current.filter((item) =>
                matchesWorkbenchSearchAndStatus(item, searchQuery, statusFilter),
              );
      const targetIds = new Set(sourceItems.map((i) => i.edition_id));
      const { affected, affectedIds, skippedInvalidYear, skippedDone } = planBulkDecision(
        itemsRef.current,
        targetIds,
        nextDecision,
        bucketTabRef.current === 'done',
        pinnedRef.current,
      );

      if (affected.length === 0) {
        if (skippedDone > 0 && skippedInvalidYear === 0) {
          toast.info(
            `${formatPersianNumber(skippedDone)} مورد انجام‌شده تغییر نکرد (برای بازگرداندن آن‌ها وارد بخش انجام‌شده شوید).`,
          );
          return;
        }
        toast.info(
          skippedInvalidYear > 0
            ? 'هیچ رکورد دارای سال معتبر برای تغییر وضعیت گروهی وجود نداشت.'
            : scope === 'batch'
              ? 'همهٔ موارد این دسته همین حالا در این وضعیت هستند.'
              : 'همهٔ موارد فیلترشده همین حالا در این وضعیت هستند.',
        );
        return;
      }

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
        }),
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
        }.`,
      );
    },
    [pagination.unifiedBatchItems, pagination.unifiedFiltered, pushUndo, searchQuery, statusFilter],
  );

  const handleMarkItemsDone = useCallback(
    (editionIds: string[]) => {
      const prevCounter = exportBatchCounterRef.current;
      const { affected, affectedIds, nextCounter, batchLabel } = planMarkItemsDone(
        itemsRef.current,
        editionIds,
        pinnedRef.current,
        prevCounter,
      );

      if (affected.length === 0) {
        setPendingExportPrompt(null);
        return;
      }

      const exportedAt = new Date().toISOString();
      pushUndo({
        message: `${formatPersianNumber(affected.length)} رکورد به «انجام‌شده» (${batchLabel}) منتقل شد و از SQL بعدی خارج می‌شود.`,
        entries: affected,
        prevExportBatchCounter: prevCounter,
      });

      setItems((prev) =>
        prev.map((item) =>
          affectedIds.has(item.edition_id)
            ? {
                ...item,
                decision: 'done',
                approved: false,
                rejectionReason: undefined,
                exportedAt,
                exportedBatchLabel: batchLabel,
              }
            : item,
        ),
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
        `${formatPersianNumber(affected.length)} رکورد با برچسب «${batchLabel}» به انجام‌شده منتقل شد.`,
      );
    },
    [pushUndo],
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
    if (reportSignature) clearWorkbenchDraft(reportSignature);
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
    if (entry.prevRules) setRules(entry.prevRules);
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

  const exportBaseName = useMemo(() => deriveExportBasename(sourceFilename), [sourceFilename]);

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
    downloadTextFile(`${exportBaseName}-reviewed.json`, content, 'application/json;charset=utf-8');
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

  const sqlSnippetLines = useMemo(() => getSqlPreviewSnippet(sqlOutput.sql, 4), [sqlOutput.sql]);
  const hasActiveFilters =
    Boolean(searchQuery.trim()) || statusFilter !== 'all' || bucketTab !== 'all';

  return {
    fileInputRef,
    listTopRef,
    report,
    fileLabel,
    isDragging,
    setIsDragging,
    layoutMode,
    setLayoutMode,
    bucketTab,
    statusFilter,
    setStatusFilter,
    searchQuery,
    setSearchQuery,
    batchSize,
    setCurrentPage,
    setSplitPages,
    expandedIds,
    pinnedIds,
    setPinnedIds,
    undoStack,
    lastUndo,
    draftRestored,
    pendingExportPrompt,
    setPendingExportPrompt,
    rules,
    setRules,
    sqlModalOpen,
    setSqlModalOpen,
    originalMap,
    bucketCounts,
    modifiedCount,
    eligibilityMap,
    sqlOutput,
    hasSqlUpdates,
    sqlSnippetLines,
    hasActiveFilters,
    ...pagination,
    hasCustomRules: !sqlRulesEqual(rules, DEFAULT_SQL_RULES),
    handleLoadSample,
    handleFileChange,
    handleDrop,
    handleChangeBatchSize,
    handleChangeUnifiedPage,
    handleSetDecision,
    handleChangeYear,
    handleResetItem,
    handleBulkDecision,
    handleMarkItemsDone,
    handleRestoreAll,
    handleUndo,
    handleSwitchBucket,
    handleClearFilters,
    handleCopySql,
    handleDownloadSql,
    handleDownloadJson,
    toggleExpand,
  };
}
