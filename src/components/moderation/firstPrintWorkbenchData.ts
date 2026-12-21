import { parseFlexibleDigits } from '../../utils/bilingual';
import {
  SOLAR_YEAR_MAX,
  SOLAR_YEAR_MIN,
  getConfidenceLabel,
  hasSuspiciousIsbn,
  isValidSolarYear,
  recalculateSummary,
  type FirstPrintItem,
  type FirstPrintReport,
} from './firstPrintReviewUtils';

export type TriageDecision = 'accepted' | 'rejected' | 'pending' | 'done';
export type ViewLayoutMode = 'unified' | 'split';
export type BucketTab = 'all' | 'accepted' | 'rejected' | 'pending' | 'done';
export type TargetScope = 'both' | 'editions_only' | 'books_only';
export type TransactionMode = 'commit' | 'rollback';
export type MinConfidenceRule = 'any' | 'title_publisher' | 'high';
export type MaxYearJumpRule = 0 | 10 | 15 | 20 | 25 | 30;

export interface SqlExportRules {
  includeFillMissing: boolean;
  includeEarlierFirstPrint: boolean;
  includeLaterOrManual: boolean;
  minConfidence: MinConfidenceRule;
  maxYearJump: MaxYearJumpRule;
  targetScope: TargetScope;
  transactionMode: TransactionMode;
  skipSuspiciousIsbn: boolean;
  skipFetchErrors: boolean;
  includeComments: boolean;
}

export interface WorkbenchItem extends FirstPrintItem {
  decision: TriageDecision;
  rejectionReason?: string;
  isManualYear?: boolean;
  exportedAt?: string;
  exportedBatchLabel?: string;
}

export interface SqlEligibility {
  included: boolean;
  reasons: string[];
}

export interface BookConflict {
  bookId: string;
  chosenYear: number;
  chosenTitle: string;
  skippedYear: number;
  skippedTitle: string;
}

export interface WorkbenchSqlResult {
  sql: string;
  editionsUpdated: number;
  booksUpdated: number;
  acceptedTotal: number;
  excludedAcceptedCount: number;
  exclusionBreakdown: Array<{ reason: string; count: number }>;
  bookConflicts: BookConflict[];
  exportedEditionIds: string[];
}

export interface WorkbenchDraftPatch {
  decision: TriageDecision;
  proposed_year_solar: number | null;
  confidence?: string;
  isManualYear?: boolean;
  rejectionReason?: string;
  exportedAt?: string;
  exportedBatchLabel?: string;
}

export type BatchSize = 10 | 20 | 30 | 50;

export const BATCH_SIZE_OPTIONS: readonly BatchSize[] = [10, 20, 30, 50];
export const DEFAULT_BATCH_SIZE: BatchSize = 20;

export interface WorkbenchDraftPayload {
  version: 1;
  signature: string;
  savedAt: string;
  patches: Record<string, WorkbenchDraftPatch>;
  rules: SqlExportRules;
  batchSize?: BatchSize;
  currentPage?: number;
  exportBatchCounter?: number;
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const WORKBENCH_DRAFT_KEY_PREFIX = 'farsi-plays-workbench-draft-v1:';

export const DEFAULT_SQL_RULES: SqlExportRules = {
  includeFillMissing: true,
  includeEarlierFirstPrint: true,
  includeLaterOrManual: true,
  minConfidence: 'any',
  maxYearJump: 0,
  targetScope: 'both',
  transactionMode: 'commit',
  skipSuspiciousIsbn: false,
  skipFetchErrors: false,
  includeComments: true,
};

export function sqlRulesEqual(a: SqlExportRules, b: SqlExportRules): boolean {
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

export const SQL_PRESETS: Array<{
  id: 'all' | 'fill_only' | 'safe';
  label: string;
  description: string;
  rules: SqlExportRules;
}> = [
  {
    id: 'all',
    label: 'همهٔ پذیرفتنی‌ها',
    description: 'تمام موارد پذیرفته‌شده با سال معتبر',
    rules: { ...DEFAULT_SQL_RULES },
  },
  {
    id: 'fill_only',
    label: 'فقط سال‌های خالی',
    description: 'بدون جایگزینی سال‌های ثبت‌شدهٔ قبلی',
    rules: {
      ...DEFAULT_SQL_RULES,
      includeFillMissing: true,
      includeEarlierFirstPrint: false,
      includeLaterOrManual: false,
    },
  },
  {
    id: 'safe',
    label: 'حالت امن',
    description: 'اطمینان بالا، اختلاف حداکثر ۲۰ سال، بدون خطا و شابک مشکوک، حالت تست',
    rules: {
      ...DEFAULT_SQL_RULES,
      includeLaterOrManual: false,
      minConfidence: 'high',
      maxYearJump: 20,
      skipSuspiciousIsbn: true,
      skipFetchErrors: true,
      transactionMode: 'rollback',
    },
  },
];

export const REJECTION_REASONS: string[] = [
  'تطابق اشتباه اثر',
  'فقط تجدیدچاپ / نامطمئن',
  'اختلاف زیاد با سال ثبت‌شده',
  'نویسنده یا ناشر متفاوت',
  'نیاز به بررسی دستی در کتابخانه ملی',
];

/** Normalizes Persian/Arabic numerals before validating ISBN-10/ISBN-13 length and prefix. */
export function isUnusualIsbn(rawIsbn?: string | null): boolean {
  if (!rawIsbn) return false;
  const cleanIsbn = parseFlexibleDigits(String(rawIsbn)).replace(/[^0-9X]/gi, '');
  if (!cleanIsbn) return false;
  const invalidLen = cleanIsbn.length !== 10 && cleanIsbn.length !== 13;
  return invalidLen || hasSuspiciousIsbn(rawIsbn);
}

export function deriveInitialDecision(item: FirstPrintItem): TriageDecision {
  if (item.decision === 'done' || item.exportedAt) return 'done';
  if (
    item.decision === 'accepted' ||
    (item.approved && isValidSolarYear(item.proposed_year_solar))
  ) {
    return 'accepted';
  }
  if (item.decision === 'rejected') return 'rejected';
  if (
    item.decision === 'pending' ||
    item.status === 'needs_review' ||
    item.status === 'reprint_only'
  ) {
    return 'pending';
  }
  return 'rejected';
}

export function hydrateWorkbenchItems(items: FirstPrintItem[]): WorkbenchItem[] {
  return items.map((item) => ({
    ...item,
    sources: Array.isArray(item.sources) ? item.sources : [],
    playwright_fa: Array.isArray(item.playwright_fa) ? item.playwright_fa : [],
    errors: Array.isArray(item.errors) ? item.errors : [],
    decision: deriveInitialDecision(item),
    isManualYear: item.confidence === 'manual',
    rejectionReason: item.rejectionReason,
    exportedAt: item.exportedAt,
    exportedBatchLabel: item.exportedBatchLabel,
  }));
}

export function isWorkbenchItemModified(orig: WorkbenchItem | undefined, item: WorkbenchItem): boolean {
  if (!orig) return false;
  return (
    orig.decision !== item.decision ||
    orig.proposed_year_solar !== item.proposed_year_solar ||
    orig.confidence !== item.confidence ||
    Boolean(orig.isManualYear) !== Boolean(item.isManualYear) ||
    orig.rejectionReason !== item.rejectionReason ||
    orig.exportedAt !== item.exportedAt ||
    orig.exportedBatchLabel !== item.exportedBatchLabel
  );
}

export function getConfidenceRank(confidence?: string): number {
  switch (confidence) {
    case 'exact_isbn':
    case 'title_author_publisher':
    case 'manual':
      return 3;
    case 'title_publisher':
    case 'title_author':
      return 2;
    default:
      return 1;
  }
}

export function evaluateSqlEligibility(
  item: WorkbenchItem,
  rules: SqlExportRules
): SqlEligibility {
  if (item.decision === 'done') {
    return { included: false, reasons: ['قبلاً خروجی گرفته و انجام شده است'] };
  }
  if (item.decision !== 'accepted') {
    return { included: false, reasons: ['در فهرست پذیرفتنی‌ها نیست'] };
  }

  const reasons: string[] = [];
  const nextYear = item.proposed_year_solar;
  const prevYear = item.current_year_solar;
  const isManual = Boolean(item.isManualYear || item.confidence === 'manual');

  if (!isValidSolarYear(nextYear)) {
    reasons.push(`سال نامعتبر (خارج از بازهٔ ${SOLAR_YEAR_MIN} تا ${SOLAR_YEAR_MAX})`);
  } else {
    if (isManual && !rules.includeLaterOrManual) {
      reasons.push('ویرایش دستی غیرفعال است');
    }

    if (prevYear == null) {
      if (!rules.includeFillMissing) {
        reasons.push('تکمیل سال‌های خالی غیرفعال است');
      }
    } else if (nextYear < prevYear) {
      if (!rules.includeEarlierFirstPrint) {
        reasons.push('جایگزینی با سال چاپ اول قدیمی‌تر غیرفعال است');
      }
      if (rules.maxYearJump > 0 && prevYear - nextYear > rules.maxYearJump) {
        reasons.push(`اختلاف سال بیش از ${rules.maxYearJump} سال است`);
      }
    } else if (nextYear > prevYear) {
      if (!isManual && !rules.includeLaterOrManual) {
        reasons.push('تغییر دستی یا سال دیرتر غیرفعال است');
      }
      if (rules.maxYearJump > 0 && nextYear - prevYear > rules.maxYearJump) {
        reasons.push(`اختلاف سال بیش از ${rules.maxYearJump} سال است`);
      }
    } else {
      reasons.push('بدون تغییر نسبت به سال فعلی');
    }
  }

  if (rules.minConfidence === 'high' && getConfidenceRank(item.confidence) < 3) {
    reasons.push('سطح اطمینان کمتر از حد مجاز است');
  } else if (rules.minConfidence === 'title_publisher' && getConfidenceRank(item.confidence) < 2) {
    reasons.push('اطمینان تطبیق کافی نیست');
  }

  if (rules.skipSuspiciousIsbn && isUnusualIsbn(item.isbn)) {
    reasons.push('شابک غیرمعمول دارد');
  }

  if (rules.skipFetchErrors && item.errors && item.errors.length > 0) {
    reasons.push('در حین دریافت خطا داشته است');
  }

  if (!UUID_RE.test(String(item.edition_id || ''))) {
    reasons.push('شناسهٔ نسخه نامعتبر است');
  }

  return {
    included: reasons.length === 0,
    reasons,
  };
}

export function buildWorkbenchSql(
  items: WorkbenchItem[],
  rules: SqlExportRules
): WorkbenchSqlResult {
  const lines: string[] = [];
  if (rules.includeComments) {
    lines.push('-- ==============================================================================');
    lines.push(`-- First-Print Review SQL (${rules.transactionMode.toUpperCase()} mode)`);
    lines.push(`-- Scope: ${rules.targetScope} | Min confidence: ${rules.minConfidence} | Max jump: ${rules.maxYearJump || 'unlimited'}`);
    lines.push('-- ==============================================================================');
    lines.push('');
  }
  lines.push('BEGIN;');
  lines.push('');

  let editionsUpdated = 0;
  let booksUpdated = 0;
  let acceptedTotal = 0;
  let excludedAcceptedCount = 0;
  const exclusionCounts = new Map<string, number>();
  const seenBooks = new Map<string, { year: number; title: string }>();
  const bookConflicts: BookConflict[] = [];
  const exportedEditionIds: string[] = [];

  for (const item of items) {
    if (item.decision !== 'accepted') continue;
    acceptedTotal++;

    const eligibility = evaluateSqlEligibility(item, rules);
    if (!eligibility.included) {
      excludedAcceptedCount++;
      const primaryReason = eligibility.reasons[0] || 'فیلتر خروجی SQL';
      exclusionCounts.set(primaryReason, (exclusionCounts.get(primaryReason) || 0) + 1);
      continue;
    }

    const nextYear = item.proposed_year_solar!;
    const prevYear = item.current_year_solar;
    const label = String(item.title_fa || '').replace(/[\r\n]+/g, ' ').slice(0, 80);
    const guard =
      prevYear == null
        ? 'publication_year_solar IS NULL'
        : `publication_year_solar = ${prevYear}`;

    let contributed = false;

    if (rules.includeComments) {
      lines.push(
        `-- [${item.status} | ${getConfidenceLabel(item.confidence)}] ${label} (${prevYear ?? 'NULL'} -> ${nextYear})`
      );
    }

    if (rules.targetScope !== 'books_only') {
      lines.push(
        `UPDATE public.farsi_editions SET publication_year_solar = ${nextYear} WHERE id = '${item.edition_id}' AND ${guard};`
      );
      editionsUpdated++;
      contributed = true;
    }

    if (rules.targetScope !== 'editions_only' && item.book_id && UUID_RE.test(String(item.book_id))) {
      const existingBook = seenBooks.get(item.book_id);
      if (!existingBook) {
        seenBooks.set(item.book_id, { year: nextYear, title: label });
        lines.push(
          `UPDATE public.books SET publication_year_solar = ${nextYear} WHERE id = '${item.book_id}' AND ${guard};`
        );
        booksUpdated++;
        contributed = true;
      } else if (existingBook.year !== nextYear) {
        bookConflicts.push({
          bookId: item.book_id,
          chosenYear: existingBook.year,
          chosenTitle: existingBook.title,
          skippedYear: nextYear,
          skippedTitle: label,
        });
        if (rules.includeComments) {
          lines.push(
            `-- WARNING: Book conflict for ${item.book_id} (kept ${existingBook.year} from "${existingBook.title}", skipped ${nextYear} from "${label}")`
          );
        }
      }
    }

    if (contributed) {
      exportedEditionIds.push(item.edition_id);
    }
  }

  lines.push('');
  if (rules.includeComments) {
    const conflictNote =
      bookConflicts.length > 0 ? `, ${bookConflicts.length} book conflict(s) skipped` : '';
    lines.push(
      `-- Summary: ${editionsUpdated} farsi_editions update(s), ${booksUpdated} books update(s), ${excludedAcceptedCount} accepted item(s) filtered out${conflictNote}.`
    );
  }
  lines.push(rules.transactionMode === 'rollback' ? 'ROLLBACK;' : 'COMMIT;');
  lines.push('');

  const exclusionBreakdown = [...exclusionCounts.entries()]
    .map(([reason, count]) => ({ reason, count }))
    .sort((a, b) => b.count - a.count);

  return {
    sql: lines.join('\n'),
    editionsUpdated,
    booksUpdated,
    acceptedTotal,
    excludedAcceptedCount,
    exclusionBreakdown,
    bookConflicts,
    exportedEditionIds,
  };
}

/** Shows BEGIN;, the first few UPDATE statements, and the closing COMMIT;/ROLLBACK;. */
export function getSqlPreviewSnippet(sql: string, maxUpdateLines = 4): string {
  const allLines = sql.split('\n');
  const updateLines = allLines.filter((line) => line.startsWith('UPDATE '));
  const closingLine =
    [...allLines].reverse().find((line) => line === 'COMMIT;' || line === 'ROLLBACK;') ||
    'COMMIT;';

  if (updateLines.length === 0) {
    return ['BEGIN;', '-- (هیچ دستور UPDATE با فیلترهای فعلی تولید نشد)', closingLine].join('\n');
  }

  const previewUpdates = updateLines.slice(0, maxUpdateLines);
  const remaining = updateLines.length - previewUpdates.length;
  const result = ['BEGIN;', ...previewUpdates];
  if (remaining > 0) {
    result.push(`-- ... و ${remaining} دستور UPDATE دیگر`);
  }
  result.push(closingLine);
  return result.join('\n');
}

export function deriveExportBasename(filename?: string | null): string {
  const cleaned = String(filename || '')
    .trim()
    .replace(/\.json$/i, '')
    .replace(/[^a-zA-Z0-9._-]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return cleaned || 'first-print-review';
}

export function buildWorkbenchReviewedJson(
  originalReport: FirstPrintReport,
  items: WorkbenchItem[],
  rules: SqlExportRules
): string {
  const normalized = items.map((item) => {
    const eligibility = evaluateSqlEligibility(item, rules);
    return {
      ...item,
      approved: eligibility.included,
    };
  });

  const acceptedCount = items.filter((i) => i.decision === 'accepted').length;
  const rejectedCount = items.filter((i) => i.decision === 'rejected').length;
  const pendingCount = items.filter((i) => i.decision === 'pending').length;
  const doneCount = items.filter((i) => i.decision === 'done').length;
  const sqlIncludedCount = normalized.filter((i) => i.approved).length;

  return JSON.stringify(
    {
      ...originalReport,
      reviewed_at: new Date().toISOString(),
      processed_count: normalized.length,
      approved_count: sqlIncludedCount,
      accepted_count: acceptedCount,
      rejected_count: rejectedCount,
      pending_count: pendingCount,
      done_count: doneCount,
      sql_included_count: sqlIncludedCount,
      summary: recalculateSummary(normalized),
      export_rules: rules,
      items: normalized,
    },
    null,
    2
  );
}

export function computeReportSignature(report: FirstPrintReport): string {
  const firstId = report.items[0]?.edition_id || '';
  const lastId = report.items[report.items.length - 1]?.edition_id || '';
  return `${report.generated_at || 'local'}::${report.items.length}::${firstId}::${lastId}`;
}

export function readWorkbenchDraft(signature: string): WorkbenchDraftPayload | null {
  try {
    const raw = window.localStorage.getItem(`${WORKBENCH_DRAFT_KEY_PREFIX}${signature}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as WorkbenchDraftPayload;
    if (
      !parsed ||
      parsed.version !== 1 ||
      parsed.signature !== signature ||
      typeof parsed.patches !== 'object' ||
      !parsed.rules
    ) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function writeWorkbenchDraft(
  signature: string,
  originalItems: WorkbenchItem[],
  currentItems: WorkbenchItem[],
  rules: SqlExportRules,
  batchState?: { batchSize: BatchSize; currentPage: number; exportBatchCounter?: number }
): void {
  try {
    const origMap = new Map(originalItems.map((item) => [item.edition_id, item]));
    const patches: Record<string, WorkbenchDraftPatch> = {};

    for (const item of currentItems) {
      const orig = origMap.get(item.edition_id);
      if (!orig) continue;
      if (isWorkbenchItemModified(orig, item)) {
        patches[item.edition_id] = {
          decision: item.decision,
          proposed_year_solar: item.proposed_year_solar,
          confidence: item.confidence,
          isManualYear: item.isManualYear,
          rejectionReason: item.rejectionReason,
          exportedAt: item.exportedAt,
          exportedBatchLabel: item.exportedBatchLabel,
        };
      }
    }

    const rulesModified = JSON.stringify(rules) !== JSON.stringify(DEFAULT_SQL_RULES);
    const batchModified =
      batchState &&
      (batchState.batchSize !== DEFAULT_BATCH_SIZE ||
        batchState.currentPage > 1 ||
        (batchState.exportBatchCounter ?? 0) > 0);
    if (Object.keys(patches).length === 0 && !rulesModified && !batchModified) {
      window.localStorage.removeItem(`${WORKBENCH_DRAFT_KEY_PREFIX}${signature}`);
      return;
    }

    const payload: WorkbenchDraftPayload = {
      version: 1,
      signature,
      savedAt: new Date().toISOString(),
      patches,
      rules,
      batchSize: batchState?.batchSize,
      currentPage: batchState?.currentPage,
      exportBatchCounter: batchState?.exportBatchCounter,
    };
    window.localStorage.setItem(`${WORKBENCH_DRAFT_KEY_PREFIX}${signature}`, JSON.stringify(payload));
  } catch {
    // Ignore storage quota or private-mode failures
  }
}

export function clearWorkbenchDraft(signature: string): void {
  try {
    window.localStorage.removeItem(`${WORKBENCH_DRAFT_KEY_PREFIX}${signature}`);
  } catch {
    // Ignore storage errors
  }
}

/** Curated real-world slice matching edge cases from first-print.json */
export const SAMPLE_WORKBENCH_REPORT: FirstPrintReport = {
  generated_at: '2026-12-19T03:13:03.572Z',
  source: 'ketab.ir (نمونهٔ فشرده از فایل واقعی)',
  total_candidates: 10,
  processed_count: 10,
  approved_count: 7,
  book_cache_hits: 3,
  items: [
    {
      edition_id: '1681ed61-917c-4d30-ab03-1f164c627a6b',
      work_id: 'd2aca610-8d4c-42fe-998e-8d6664c828ce',
      book_id: '3334d543-290e-48dd-b9fb-46c691b33565',
      title_fa: 'دست من',
      book_title_fa: 'متن اجرا ۱: چهار نمایشنامه برای تماشاگران معاصر',
      book_is_collection: true,
      lookup_mode: 'book_title_fallback_edition',
      publisher: 'نشر نوروز هنر',
      isbn: '978-964-7109-67-3',
      playwright_fa: ['تیم کراوچ'],
      status: 'earlier_first_print',
      approved: true,
      proposed_year_solar: 1399,
      current_year_solar: 1402,
      confidence: 'title_author_publisher',
      reason: 'چاپ اول معتبر از کتاب‌آی‌آر (۱۳۹۹ < ۱۴۰۲)',
      sources: [
        {
          source: 'ketab',
          url: 'https://ketab.ir/book/474cfef6-88a4-473c-87e3-9cd962d153bd',
          title: 'دست من - درخت بلوط - انگلستان - مولف',
          author: 'تیم کراوچ — ترجمه: کیوان سررشته، سپیده فلاح‌فر',
          publisher: 'موسسه فرهنگی هنری نوروز هنر',
          first_print_year: 1399,
          is_first_print: true,
          print_number: 1,
          confidence: 'title_author_publisher',
        },
      ],
      errors: [],
    },
    {
      edition_id: '20000000-0000-4000-8000-000000000002',
      work_id: '20000000-0000-4000-8000-000000000102',
      book_id: '20000000-0000-4000-8000-000000000202',
      title_fa: 'پزشک نازنین',
      book_title_fa: 'پزشک نازنین',
      book_is_collection: false,
      publisher: 'نشر نی',
      isbn: '978-964-185-044-1',
      playwright_fa: ['نیل سایمون'],
      status: 'fill_missing',
      approved: true,
      proposed_year_solar: 1387,
      current_year_solar: null,
      confidence: 'title_author_publisher',
      reason: 'تکمیل سال خالی بر اساس چاپ اول ثبت‌شده در ketab.ir',
      sources: [
        {
          source: 'ketab',
          url: 'https://ketab.ir',
          title: 'پزشک نازنین: بر اساس داستان‌های کوتاه آنتوان چخوف',
          author: 'نیل سایمون',
          publisher: 'نشر نی',
          first_print_year: 1387,
          is_first_print: true,
          print_number: 1,
          confidence: 'title_author_publisher',
        },
      ],
      errors: [],
    },
    {
      edition_id: '30000000-0000-4000-8000-000000000003',
      work_id: '30000000-0000-4000-8000-000000000103',
      book_id: '30000000-0000-4000-8000-000000000203',
      title_fa: 'مخالف، نیازی به گفتن نیست',
      book_title_fa: 'مخالف، نیازی به گفتن نیست',
      book_is_collection: false,
      publisher: 'انتشارات نیلا',
      isbn: '978-600-122-199-6',
      playwright_fa: ['میشل ویناور'],
      status: 'fill_missing',
      approved: true,
      proposed_year_solar: 1392,
      current_year_solar: null,
      confidence: 'title_publisher',
      reason: 'اطمینان متوسط (عنوان + ناشر)؛ نام نویسنده در منبع با املای متفاوت ثبت شده',
      sources: [
        {
          source: 'ketab',
          url: 'https://ketab.ir/book/730db150-db60-4af6-8e1a-717d2b24d5f9',
          title: 'مخالف، نیازی به گفتن نیست (نمایشنامه)',
          author: 'میشل ویناوه — ترجمه: داود زینلو',
          publisher: 'نیلا',
          first_print_year: 1392,
          is_first_print: true,
          print_number: 1,
          confidence: 'title_publisher',
        },
      ],
      errors: [],
    },
    {
      edition_id: '40000000-0000-4000-8000-000000000004',
      work_id: '40000000-0000-4000-8000-000000000104',
      book_id: '40000000-0000-4000-8000-000000000204',
      title_fa: 'سیاوش‌خوانی',
      book_title_fa: 'سیاوش‌خوانی',
      book_is_collection: false,
      publisher: 'انتشارات روشنگران و مطالعات زنان',
      isbn: '978-964-5512-40-6',
      playwright_fa: ['بهرام بیضایی'],
      status: 'earlier_first_print',
      approved: true,
      proposed_year_solar: 1375,
      current_year_solar: 1404,
      confidence: 'title_author_publisher',
      reason: 'اختلاف بزرگ ۲۹ ساله — تطبیق با مدخل [فیلمنامه]',
      sources: [
        {
          source: 'ketab',
          url: 'https://ketab.ir',
          title: 'سیاوش‌خوانی [فیلمنامه] و نیز برای اجرای زنده در توس‌فردوسی و ...',
          author: 'بهرام بیضایی',
          publisher: 'روشنگران و مطالعات زنان',
          first_print_year: 1375,
          is_first_print: true,
          print_number: 1,
          confidence: 'title_author_publisher',
        },
      ],
      errors: [],
    },
    {
      edition_id: '50000000-0000-4000-8000-000000000005',
      work_id: '50000000-0000-4000-8000-000000000105',
      book_id: '50000000-0000-4000-8000-000000000205',
      title_fa: 'کلبه ی عمو تم',
      book_title_fa: 'کلبه ی عمو تم',
      book_is_collection: false,
      publisher: 'نشر قطره',
      isbn: '978-964-341-512-9',
      playwright_fa: ['هریت بیچر استو'],
      status: 'earlier_first_print',
      approved: true,
      proposed_year_solar: 1385,
      current_year_solar: 1386,
      confidence: 'title_publisher',
      reason: 'اطمینان متوسط — در منبع نام بهروز غریب‌پور آمده است',
      sources: [
        {
          source: 'ketab',
          url: 'https://ketab.ir/book/de44eb33-b3bb-431c-8617-8af6f15400e5',
          title: 'کلبه‌ی عمو تم',
          author: 'نویسنده: بهروز غریب‌پور',
          publisher: 'نشر قطره',
          first_print_year: 1385,
          is_first_print: true,
          print_number: 1,
          confidence: 'title_publisher',
        },
      ],
      errors: [],
    },
    {
      edition_id: '60000000-0000-4000-8000-000000000006',
      work_id: '60000000-0000-4000-8000-000000000106',
      book_id: '60000000-0000-4000-8000-000000000206',
      title_fa: 'مردی که همسرش را با کلاه اشتباه می گرفت (نمایشنامه)',
      book_title_fa: 'مردی که همسرش را با کلاه اشتباه می گرفت',
      book_is_collection: false,
      publisher: 'نشر نی',
      isbn: '978-622-06-0812-3',
      playwright_fa: ['پیتر بروک'],
      status: 'earlier_first_print',
      approved: true,
      proposed_year_solar: 1404,
      current_year_solar: 1405,
      confidence: 'title_author_publisher',
      reason: 'دریافت موفق در تلاش دوم (یک خطای تایم‌اوت در لاگ)',
      sources: [
        {
          source: 'ketab',
          url: 'https://ketab.ir/book/51dd7b3e-f6ed-48eb-a9bd-d73ca1fe7eda',
          title: 'مردی که همسرش را با کلاه اشتباه می‌گرفت',
          author: 'پیتر بروک',
          publisher: 'نشر نی',
          first_print_year: 1404,
          is_first_print: true,
          print_number: 1,
          confidence: 'title_author_publisher',
        },
      ],
      errors: ['ketab: The operation was aborted due to timeout'],
    },
    {
      edition_id: '70000000-0000-4000-8000-000000000007',
      work_id: '70000000-0000-4000-8000-000000000107',
      book_id: '70000000-0000-4000-8000-000000000207',
      title_fa: 'درخواست کار',
      book_title_fa: 'درخواست کار',
      book_is_collection: false,
      publisher: 'نشر بیدگل',
      isbn: '978-600-7806-55-5',
      playwright_fa: ['میشل ویناور'],
      status: 'earlier_first_print',
      approved: true,
      proposed_year_solar: 1398,
      current_year_solar: 1402,
      confidence: 'title_publisher',
      reason: 'چاپ اول ۱۳۹۸ (اطمینان متوسط به‌دلیل اختلاف املای نویسنده)',
      sources: [
        {
          source: 'ketab',
          url: 'https://ketab.ir/book/d1507e66-504c-40ee-9aa1-359da545994c',
          title: 'درخواست کار',
          author: 'میشل ویناوه — ترجمه: زیبا خادم‌حقیقت',
          publisher: 'بیدگل',
          first_print_year: 1398,
          is_first_print: true,
          print_number: 1,
          confidence: 'title_publisher',
        },
      ],
      errors: [],
    },
    {
      edition_id: '80000000-0000-4000-8000-000000000008',
      work_id: '80000000-0000-4000-8000-000000000108',
      book_id: '80000000-0000-4000-8000-000000000208',
      title_fa: 'ادیپ شهریار',
      book_title_fa: 'افسانه‌های تبای',
      book_is_collection: true,
      publisher: 'انتشارات خوارزمی',
      isbn: '978-964-487-032-3',
      playwright_fa: ['سوفوکل'],
      status: 'reprint_only',
      approved: false,
      proposed_year_solar: null,
      current_year_solar: null,
      confidence: 'title_author_publisher',
      reason: 'فقط سال تجدیدچاپ پیدا شده؛ نیازمند بررسی دستی چاپ اول',
      sources: [
        {
          source: 'ketab',
          url: 'https://ketab.ir',
          title: 'افسانه‌های تبای',
          author: 'سوفوکل — ترجمه: شاهرخ مسکوب',
          publisher: 'خوارزمی',
          print_number: 4,
          later_years: [1394],
          confidence: 'title_author_publisher',
        },
      ],
      errors: [],
    },
    {
      edition_id: '90000000-0000-4000-8000-000000000009',
      work_id: '90000000-0000-4000-8000-000000000109',
      book_id: '90000000-0000-4000-8000-000000000209',
      title_fa: 'اولئانا',
      book_title_fa: 'اولئانا',
      book_is_collection: false,
      publisher: 'نشر بیدگل',
      isbn: '978-600-5193-01-05',
      playwright_fa: ['دیوید ممت'],
      status: 'match',
      approved: false,
      proposed_year_solar: 1391,
      current_year_solar: 1391,
      confidence: 'title_author_publisher',
      reason: 'سال فعلی منطبق است اما شابک ثبت‌شده ۱۴ رقمی است',
      sources: [],
      errors: [],
    },
    {
      edition_id: 'a0000000-0000-4000-8000-000000000010',
      work_id: 'a0000000-0000-4000-8000-000000000110',
      book_id: 'a0000000-0000-4000-8000-000000000210',
      title_fa: 'قبیله‌ها',
      book_title_fa: 'قبیله‌ها',
      book_is_collection: false,
      publisher: 'نشر نوروز هنر',
      isbn: '978-964-7109-68-0',
      playwright_fa: ['نینا رین'],
      status: 'match',
      approved: false,
      proposed_year_solar: 1399,
      current_year_solar: 1399,
      confidence: 'title_author_publisher',
      reason: 'سال فعلی با چاپ اول ثبت‌شده در کتاب‌آی‌آر برابر است',
      sources: [
        {
          source: 'ketab',
          url: 'https://ketab.ir/book/c357b722-54b2-45f7-a60a-6b2d35f261d6',
          title: 'قبیله‌ها',
          author: 'نینا رین — ترجمه: عاطفه احمدی',
          publisher: 'موسسه فرهنگی هنری نوروز هنر',
          first_print_year: 1399,
          is_first_print: true,
          print_number: 1,
          confidence: 'title_author_publisher',
        },
      ],
      errors: [],
    },
  ],
};
