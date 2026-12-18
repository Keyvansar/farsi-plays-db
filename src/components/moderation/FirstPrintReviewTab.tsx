import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  ChevronDown,
  Copy,
  Download,
  ExternalLink,
  Eye,
  FileJson,
  Layers,
  Library,
  RotateCcw,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import Modal from '../ui/Modal';
import { formatPersianNumber, parseFlexibleDigits } from '../../utils/bilingual';
import { normalizeFarsi } from '../../utils/textUtils';
import {
  SOLAR_YEAR_MAX,
  SOLAR_YEAR_MIN,
  buildReviewedFirstPrintSql,
  buildReviewedReportJson,
  downloadTextFile,
  getConfidenceLabel,
  getFirstPrintStatusMeta,
  getYearDeltaLabel,
  hasSuspiciousIsbn,
  isValidSolarYear,
  parseFirstPrintReport,
  type FirstPrintItem,
  type FirstPrintReport,
} from './firstPrintReviewUtils';

type FilterMode =
  | 'all'
  | 'approved'
  | 'rejected'
  | 'earlier_first_print'
  | 'fill_missing'
  | 'needs_review'
  | 'reprint_only'
  | 'match'
  | 'not_found';

interface DraftState {
  fileName: string;
  report: FirstPrintReport;
  items: FirstPrintItem[];
  originalItems: FirstPrintItem[];
  savedAt: string;
}

const DRAFT_STORAGE_KEY = 'farsi_plays_first_print_review_draft_v1';

function loadDraft(): DraftState | null {
  try {
    const raw = localStorage.getItem(DRAFT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as DraftState;
    if (!parsed?.report || !Array.isArray(parsed.items) || parsed.items.length === 0) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function saveDraft(draft: DraftState | null): void {
  try {
    if (!draft) {
      localStorage.removeItem(DRAFT_STORAGE_KEY);
    } else {
      localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(draft));
    }
  } catch {
    // Ignore storage quota errors cleanly
  }
}

function getLookupModeLabel(mode?: string): string | null {
  switch (mode) {
    case 'book_title':
      return 'جستجو با عنوان کتاب مجموعه';
    case 'book_title_cached':
      return 'اشتراکی از جستجوی کتاب مجموعه';
    case 'book_title_fallback_edition':
      return 'جستجو با عنوان نمایشنامه (پس از کتاب)';
    default:
      return null;
  }
}

interface ReviewItemCardProps {
  item: FirstPrintItem;
  originalItem?: FirstPrintItem;
  isExpanded: boolean;
  onToggleExpand: () => void;
  onSetApproved: (editionId: string, approved: boolean) => void;
  onChangeYear: (editionId: string, nextYear: number | null, markApproved?: boolean) => void;
  onResetItem: (editionId: string) => void;
}

function ReviewItemCard({
  item,
  originalItem,
  isExpanded,
  onToggleExpand,
  onSetApproved,
  onChangeYear,
  onResetItem,
}: ReviewItemCardProps) {
  const [yearDraft, setYearDraft] = useState<string | null>(null);
  const yearInput =
    yearDraft ?? (item.proposed_year_solar != null ? String(item.proposed_year_solar) : '');

  const statusMeta = getFirstPrintStatusMeta(item.status);
  const delta = getYearDeltaLabel(item.current_year_solar, item.proposed_year_solar);
  const suspiciousIsbn = hasSuspiciousIsbn(item.isbn);
  const lookupLabel = getLookupModeLabel(item.lookup_mode);
  const sources = item.sources || [];
  const hasValidYear = isValidSolarYear(item.proposed_year_solar);
  const isModified = Boolean(
    originalItem &&
      (originalItem.approved !== item.approved ||
        originalItem.proposed_year_solar !== item.proposed_year_solar)
  );

  const handleYearBlur = () => {
    if (yearDraft === null) return;
    const clean = parseFlexibleDigits(yearDraft).trim();
    setYearDraft(null);
    if (!clean) {
      onChangeYear(item.edition_id, null);
      return;
    }
    const parsed = Number(clean);
    if (isValidSolarYear(parsed)) {
      onChangeYear(item.edition_id, parsed);
    } else {
      toast.error(
        `سال باید عددی بین ${formatPersianNumber(SOLAR_YEAR_MIN)} تا ${formatPersianNumber(SOLAR_YEAR_MAX)} باشد.`
      );
    }
  };

  return (
    <article
      className={`rounded-xl border transition-colors duration-150 bg-surface ${
        item.approved && hasValidYear
          ? 'border-success/45'
          : isModified
            ? 'border-accent/40'
            : 'border-border'
      }`}
    >
      <div className="p-4 space-y-3">
        {/* Top Row: Title & Metadata + Decision Buttons */}
        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-3">
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
              <h3 className="text-base font-bold text-ink leading-snug">
                <bdi>{item.title_fa}</bdi>
              </h3>
              <span className={`text-xs font-semibold ${statusMeta.textClass}`}>
                {statusMeta.label}
              </span>
              {item.confidence && item.confidence !== 'none' && (
                <>
                  <span aria-hidden="true" className="text-border-strong text-xs">·</span>
                  <span className="text-xs text-ink-muted">
                    {getConfidenceLabel(item.confidence)}
                  </span>
                </>
              )}
              {isModified && (
                <>
                  <span aria-hidden="true" className="text-border-strong text-xs">·</span>
                  <span className="text-xs font-medium text-accent">ویرایش‌شده</span>
                </>
              )}
            </div>

            {item.book_title_fa && item.book_title_fa !== item.title_fa && (
              <p className="inline-flex items-center gap-1.5 text-xs text-ink-muted">
                <Library className="w-3.5 h-3.5 shrink-0 text-accent" strokeWidth={1.75} aria-hidden="true" />
                <span>در مجموعه: «<bdi>{item.book_title_fa}</bdi>»</span>
              </p>
            )}

            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-ink-muted tabular-nums">
              {item.playwright_fa && item.playwright_fa.length > 0 && (
                <span className="text-ink font-medium">
                  <bdi>{item.playwright_fa.join('، ')}</bdi>
                </span>
              )}
              {item.publisher && (
                <>
                  {item.playwright_fa && item.playwright_fa.length > 0 && (
                    <span aria-hidden="true" className="text-border-strong">·</span>
                  )}
                  <span><bdi>{item.publisher}</bdi></span>
                </>
              )}
              {item.isbn && (
                <>
                  <span aria-hidden="true" className="text-border-strong">·</span>
                  <span
                    className={`font-mono text-[11px] ${suspiciousIsbn ? 'text-warning font-semibold' : ''}`}
                    dir="ltr"
                  >
                    {item.isbn}
                  </span>
                  {suspiciousIsbn && (
                    <span className="inline-flex items-center gap-1 text-warning font-medium">
                      <AlertTriangle className="w-3 h-3 shrink-0" strokeWidth={2} aria-hidden="true" />
                      <span>پیش‌شمارهٔ شابک غیرمعمول</span>
                    </span>
                  )}
                </>
              )}
              {lookupLabel && (
                <>
                  <span aria-hidden="true" className="text-border-strong">·</span>
                  <span>{lookupLabel}</span>
                </>
              )}
            </div>
          </div>

          {/* Accept / Reject Controls */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={!hasValidYear && !item.approved}
              aria-pressed={item.approved}
              onClick={() => onSetApproved(item.edition_id, true)}
              title={
                !hasValidYear
                  ? 'ابتدا یک سال چاپ اول معتبر وارد یا از منابع انتخاب کنید'
                  : 'پذیرش این تغییر برای اعمال'
              }
              className={`min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 border transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                item.approved
                  ? 'bg-success text-accent-fg border-success'
                  : 'bg-surface text-success border-success/35 hover:bg-success-soft'
              }`}
            >
              <Check className="w-3.5 h-3.5 shrink-0" strokeWidth={2.25} aria-hidden="true" />
              <span>{item.approved ? 'پذیرفته‌شده' : 'پذیرش'}</span>
            </button>

            <button
              type="button"
              aria-pressed={!item.approved}
              onClick={() => onSetApproved(item.edition_id, false)}
              className={`min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 border transition-colors cursor-pointer ${
                !item.approved
                  ? 'bg-subtle text-ink border-border-strong'
                  : 'bg-surface text-danger border-danger/35 hover:bg-danger-soft'
              }`}
            >
              <X className="w-3.5 h-3.5 shrink-0" strokeWidth={2.25} aria-hidden="true" />
              <span>{!item.approved ? 'ردشده' : 'رد'}</span>
            </button>

            {isModified && (
              <button
                type="button"
                onClick={() => onResetItem(item.edition_id)}
                title="بازگردانی به پیشنهاد اصلی اسکریپت"
                aria-label="بازگردانی به پیشنهاد اصلی"
                className="min-h-[38px] w-[38px] inline-flex items-center justify-center rounded-lg border border-border text-ink-muted hover:text-ink hover:bg-subtle transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
              </button>
            )}
          </div>
        </div>

        {/* Year Comparison Row */}
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 pt-2.5 border-t border-border text-xs tabular-nums">
          <div className="flex items-center gap-2">
            <span className="text-ink-muted">سال فعلی:</span>
            <span className="font-bold text-ink">
              {item.current_year_solar != null
                ? formatPersianNumber(item.current_year_solar)
                : 'خالی'}
            </span>
          </div>

          <span className="text-border-strong" aria-hidden="true">←</span>

          <div className="flex items-center gap-2">
            <label htmlFor={`year-${item.edition_id}`} className="text-ink-muted">
              سال پیشنهادی:
            </label>
            <input
              id={`year-${item.edition_id}`}
              type="text"
              inputMode="numeric"
              dir="ltr"
              value={yearInput}
              placeholder="مثلاً 1385"
              onChange={(e) => setYearDraft(e.target.value)}
              onBlur={handleYearBlur}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.currentTarget.blur();
                }
              }}
              className="w-24 min-h-[34px] px-2.5 py-1 rounded-lg border border-border-strong bg-canvas text-ink text-center font-semibold focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
            />
          </div>

          {delta && (
            <span className={`font-semibold ${delta.toneClass}`}>
              {delta.text}
            </span>
          )}

          <div className="ms-auto flex flex-wrap items-center gap-2">
            {item.reason && (
              <span className="text-ink-muted max-w-md truncate" title={item.reason}>
                {item.reason}
              </span>
            )}
            <button
              type="button"
              aria-expanded={isExpanded}
              onClick={onToggleExpand}
              className="inline-flex items-center gap-1 min-h-[34px] px-2.5 py-1 rounded-lg text-xs font-semibold text-accent hover:bg-accent-soft transition-colors cursor-pointer"
            >
              <span>منابع ({formatPersianNumber(sources.length)})</span>
              <ChevronDown
                className={`w-3.5 h-3.5 transition-transform duration-150 ${isExpanded ? 'rotate-180' : ''}`}
                strokeWidth={2}
                aria-hidden="true"
              />
            </button>
          </div>
        </div>
      </div>

      {/* Expandable Sources & Manual Search Drawer */}
      {isExpanded && (
        <div className="border-t border-border bg-subtle/40 p-4 space-y-3">
          {item.reason && (
            <p className="text-xs text-ink-muted leading-relaxed">
              <span className="font-semibold text-ink">توضیح اسکریپت:</span> {item.reason}
            </p>
          )}

          {sources.length > 0 ? (
            <div className="space-y-2">
              {sources.map((src, idx) => {
                const candidateYear =
                  isValidSolarYear(src.first_print_year)
                    ? src.first_print_year
                    : Array.isArray(src.later_years) && isValidSolarYear(src.later_years[0])
                      ? src.later_years[0]
                      : null;

                return (
                  <div
                    key={`${src.url || src.source}-${idx}`}
                    className="rounded-lg border border-border bg-surface p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        <span className="font-bold text-ink">
                          <bdi>{src.title || 'بدون عنوان'}</bdi>
                        </span>
                        {src.confidence && (
                          <span className="text-accent font-medium">
                            · {getConfidenceLabel(src.confidence)}
                          </span>
                        )}
                        {src.print_number != null && (
                          <span className="text-ink-muted tabular-nums">
                            · چاپ {formatPersianNumber(src.print_number)}
                          </span>
                        )}
                        {candidateYear != null && (
                          <span className="font-semibold text-ink tabular-nums">
                            · سال {formatPersianNumber(candidateYear)}
                          </span>
                        )}
                      </div>
                      <p className="text-ink-muted">
                        {src.author && (
                          <>
                            <bdi>{src.author}</bdi>
                            {' · '}
                          </>
                        )}
                        {src.publisher && <bdi>{src.publisher}</bdi>}
                      </p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {candidateYear != null && (
                        <button
                          type="button"
                          onClick={() => onChangeYear(item.edition_id, candidateYear, true)}
                          className="min-h-[34px] px-3 py-1 rounded-lg bg-accent-soft text-accent border border-accent/25 hover:bg-accent hover:text-accent-fg text-xs font-semibold transition-colors cursor-pointer"
                        >
                          استفاده از {formatPersianNumber(candidateYear)} و پذیرش
                        </button>
                      )}
                      {src.url && (
                        <a
                          href={src.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="min-h-[34px] px-2.5 py-1 rounded-lg border border-border text-ink-muted hover:text-accent hover:border-accent/40 inline-flex items-center gap-1 transition-colors"
                        >
                          <ExternalLink className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
                          <span>{src.source === 'nlai' ? 'کتابخانه ملی' : 'ketab.ir'}</span>
                        </a>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="text-xs text-ink-muted">هیچ منبعی برای این رکورد ثبت نشده است.</p>
          )}

          <div className="flex flex-wrap items-center gap-3 pt-1 text-xs">
            <a
              href={`/play/${item.edition_id}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-accent hover:underline font-medium"
            >
              <ExternalLink className="w-3 h-3" strokeWidth={1.75} aria-hidden="true" />
              <span>مشاهدهٔ صفحهٔ نمایشنامه در بانک</span>
            </a>
            {item.nlai_search_url && (
              <a
                href={item.nlai_search_url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-ink-muted hover:text-accent"
              >
                <ExternalLink className="w-3 h-3" strokeWidth={1.75} aria-hidden="true" />
                <span>جستجو در کتابخانهٔ ملی</span>
              </a>
            )}
            {item.ketab_search_url && (
              <a
                href={item.ketab_search_url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-ink-muted hover:text-accent"
              >
                <ExternalLink className="w-3 h-3" strokeWidth={1.75} aria-hidden="true" />
                <span>جستجوی پیشرفته ketab.ir</span>
              </a>
            )}
          </div>
        </div>
      )}
    </article>
  );
}

export interface FirstPrintReviewTabProps {
  standalone?: boolean;
}

export default function FirstPrintReviewTab({ standalone = false }: FirstPrintReviewTabProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [draft, setDraft] = useState<DraftState | null>(() => loadDraft());
  const [isDragging, setIsDragging] = useState(false);
  const [filterMode, setFilterMode] = useState<FilterMode>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [onlyWithProposal, setOnlyWithProposal] = useState(false);
  const [groupByBook, setGroupByBook] = useState(false);
  const [fillOnlyExport, setFillOnlyExport] = useState(false);
  const [expandedIds, setExpandedIds] = useState<Set<string>>(() => new Set());
  const [sqlPreviewOpen, setSqlPreviewOpen] = useState(false);

  useEffect(() => {
    saveDraft(draft);
  }, [draft]);

  const loadJsonFile = useCallback(async (file: File) => {
    try {
      const text = await file.text();
      const report = parseFirstPrintReport(text);
      const cloned = report.items.map((x) => ({ ...x }));
      const nextDraft: DraftState = {
        fileName: file.name,
        report,
        items: cloned,
        originalItems: report.items.map((x) => ({ ...x })),
        savedAt: new Date().toISOString(),
      };
      setDraft(nextDraft);
      setFilterMode('all');
      setSearchQuery('');
      setExpandedIds(new Set());
      toast.success(
        `فایل «${file.name}» بارگذاری شد (${formatPersianNumber(cloned.length)} رکورد).`
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'خطا در خواندن فایل JSON.');
    }
  }, []);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) void loadJsonFile(file);
    e.target.value = '';
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) void loadJsonFile(file);
  };

  const originalMap = useMemo(() => {
    const map = new Map<string, FirstPrintItem>();
    for (const orig of draft?.originalItems || []) {
      map.set(orig.edition_id, orig);
    }
    return map;
  }, [draft?.originalItems]);

  const stats = useMemo(() => {
    const items = draft?.items || [];
    const counts = {
      all: items.length,
      approved: 0,
      rejected: 0,
      earlier_first_print: 0,
      fill_missing: 0,
      needs_review: 0,
      reprint_only: 0,
      match: 0,
      not_found: 0,
    };
    for (const item of items) {
      if (item.approved && isValidSolarYear(item.proposed_year_solar)) counts.approved++;
      else counts.rejected++;
      if (item.status in counts) {
        counts[item.status as keyof typeof counts]++;
      }
    }
    return counts;
  }, [draft?.items]);

  const filteredItems = useMemo(() => {
    const items = draft?.items || [];
    const normQuery = normalizeFarsi(searchQuery.trim());
    return items.filter((item) => {
      if (filterMode === 'approved' && !(item.approved && isValidSolarYear(item.proposed_year_solar))) {
        return false;
      }
      if (filterMode === 'rejected' && item.approved && isValidSolarYear(item.proposed_year_solar)) {
        return false;
      }
      if (
        filterMode !== 'all' &&
        filterMode !== 'approved' &&
        filterMode !== 'rejected' &&
        item.status !== filterMode
      ) {
        return false;
      }
      if (onlyWithProposal && !isValidSolarYear(item.proposed_year_solar)) {
        return false;
      }
      if (normQuery) {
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
        if (!haystack.includes(normQuery)) return false;
      }
      return true;
    });
  }, [draft?.items, filterMode, onlyWithProposal, searchQuery]);

  const groupedBooks = useMemo(() => {
    if (!groupByBook) return [];
    const groups = new Map<string, { key: string; title: string; publisher: string; items: FirstPrintItem[] }>();
    for (const item of filteredItems) {
      const key = item.book_id || `edition:${item.edition_id}`;
      const existing = groups.get(key);
      if (existing) {
        existing.items.push(item);
      } else {
        groups.set(key, {
          key,
          title: item.book_title_fa || item.title_fa,
          publisher: item.publisher || '',
          items: [item],
        });
      }
    }
    return [...groups.values()];
  }, [filteredItems, groupByBook]);

  const sqlOutput = useMemo(
    () => buildReviewedFirstPrintSql(draft?.items || [], { fillOnly: fillOnlyExport }),
    [draft?.items, fillOnlyExport]
  );

  const handleSetApproved = useCallback((editionId: string, approved: boolean) => {
    setDraft((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        items: prev.items.map((item) => {
          if (item.edition_id !== editionId) return item;
          if (approved && !isValidSolarYear(item.proposed_year_solar)) return item;
          return { ...item, approved };
        }),
      };
    });
  }, []);

  const handleChangeYear = useCallback(
    (editionId: string, nextYear: number | null, markApproved?: boolean) => {
      setDraft((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          items: prev.items.map((item) => {
            if (item.edition_id !== editionId) return item;
            const approved =
              nextYear == null
                ? false
                : markApproved != null
                  ? markApproved
                  : item.approved;
            return {
              ...item,
              proposed_year_solar: nextYear,
              approved,
              confidence: markApproved ? 'manual' : item.confidence,
            };
          }),
        };
      });
    },
    []
  );

  const handleResetItem = useCallback((editionId: string) => {
    setDraft((prev) => {
      if (!prev) return prev;
      const orig = prev.originalItems.find((x) => x.edition_id === editionId);
      if (!orig) return prev;
      return {
        ...prev,
        items: prev.items.map((item) => (item.edition_id === editionId ? { ...orig } : item)),
      };
    });
  }, []);

  const handleBulkDecision = (approved: boolean) => {
    const visibleIds = new Set(filteredItems.map((x) => x.edition_id));
    let changed = 0;
    setDraft((prev) => {
      if (!prev) return prev;
      const nextItems = prev.items.map((item) => {
        if (!visibleIds.has(item.edition_id)) return item;
        if (approved && !isValidSolarYear(item.proposed_year_solar)) return item;
        if (item.approved !== approved) changed++;
        return { ...item, approved };
      });
      return { ...prev, items: nextItems };
    });
    if (changed > 0) {
      toast.success(
        approved
          ? `${formatPersianNumber(changed)} مورد پذیرفته شد.`
          : `${formatPersianNumber(changed)} مورد رد شد.`
      );
    }
  };

  const handleResetAll = () => {
    setDraft((prev) => {
      if (!prev) return prev;
      return { ...prev, items: prev.originalItems.map((x) => ({ ...x })) };
    });
    toast.success('همهٔ تصمیم‌ها به پیشنهاد اصلی فایل بازگردانده شد.');
  };

  const handleClearDraft = () => {
    setDraft(null);
    setFilterMode('all');
    setSearchQuery('');
    setExpandedIds(new Set());
  };

  const handleCopySql = async () => {
    try {
      await navigator.clipboard.writeText(sqlOutput.sql);
      toast.success('کد SQL در کلیپ‌بورد کپی شد.');
    } catch {
      toast.error('کپی در کلیپ‌بورد ناموفق بود.');
    }
  };

  const handleDownloadSql = () => {
    const baseName = draft?.fileName?.replace(/\.json$/i, '') || 'first-print';
    downloadTextFile(`${baseName}-reviewed.sql`, sqlOutput.sql, 'application/sql;charset=utf-8');
    toast.success('فایل SQL دانلود شد.');
  };

  const handleDownloadJson = () => {
    if (!draft) return;
    const baseName = draft.fileName.replace(/\.json$/i, '') || 'first-print';
    const json = buildReviewedReportJson(draft.report, draft.items);
    downloadTextFile(`${baseName}-reviewed.json`, json, 'application/json;charset=utf-8');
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

  const filterChips: Array<{ key: FilterMode; label: string; count: number; tone?: string }> = [
    { key: 'all', label: 'همه', count: stats.all },
    { key: 'approved', label: 'پذیرفته‌شده', count: stats.approved, tone: 'text-success' },
    { key: 'rejected', label: 'ردشده', count: stats.rejected },
    { key: 'earlier_first_print', label: 'چاپ اول زودتر', count: stats.earlier_first_print, tone: 'text-success' },
    { key: 'fill_missing', label: 'تکمیل سال خالی', count: stats.fill_missing, tone: 'text-accent' },
    { key: 'needs_review', label: 'نیازمند بررسی', count: stats.needs_review, tone: 'text-warning' },
    { key: 'reprint_only', label: 'فقط تجدیدچاپ', count: stats.reprint_only, tone: 'text-warning' },
    { key: 'match', label: 'تطابق فعلی', count: stats.match },
    { key: 'not_found', label: 'پیدا نشد', count: stats.not_found },
  ];

  const Wrapper = standalone ? 'main' : 'section';

  return (
    <Wrapper
      dir="rtl"
      className={standalone ? 'surface-card rounded-xl p-5 sm:p-6 space-y-6' : 'space-y-5'}
    >
      <input
        ref={fileInputRef}
        type="file"
        accept=".json,application/json"
        onChange={handleFileChange}
        className="hidden"
        aria-label="انتخاب فایل JSON گزارش سال چاپ اول"
      />

      {standalone && (
        <header className="space-y-1.5 border-b border-border pb-4">
          <h1 className="text-2xl font-bold text-ink">بازبینی سال چاپ اول (JSON)</h1>
          <p className="text-sm text-ink-muted leading-relaxed">
            فایل خروجی اسکریپت <span className="font-mono text-xs" dir="ltr">first-print-enrich.mjs</span> را بارگذاری کنید، هر تغییر را بپذیرید یا رد کنید و در پایان فایل SQL یا JSON بازبینی‌شده بگیرید.
          </p>
        </header>
      )}

      {!draft ? (
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
          className={`rounded-xl border-2 border-dashed p-10 sm:p-14 text-center space-y-4 transition-colors ${
            isDragging ? 'border-accent bg-accent-soft/40' : 'border-border-strong bg-subtle/40'
          }`}
        >
          <div className="w-12 h-12 rounded-xl bg-surface border border-border mx-auto flex items-center justify-center text-accent">
            <FileJson className="w-6 h-6" strokeWidth={1.75} aria-hidden="true" />
          </div>
          <div className="space-y-1.5 max-w-md mx-auto">
            <h2 className="text-lg font-bold text-ink">فایل JSON را اینجا رها کنید</h2>
            <p className="text-sm text-ink-muted">
              همهٔ پردازش‌ها در مرورگر شما انجام می‌شود و بدون دانلود یا اجرای SQL هیچ تغییری روی دیتابیس اعمال نمی‌شود.
            </p>
          </div>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-2 min-h-[42px] px-5 py-2.5 rounded-xl bg-accent hover:bg-accent-hover text-accent-fg text-sm font-semibold transition-colors cursor-pointer"
          >
            <Upload className="w-4 h-4" strokeWidth={2} aria-hidden="true" />
            <span>انتخاب فایل JSON</span>
          </button>
        </div>
      ) : (
        <>
          {/* Loaded File Meta & Actions */}
          <div className="rounded-xl border border-border bg-subtle/60 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <FileJson className="w-4 h-4 text-accent shrink-0" strokeWidth={1.75} aria-hidden="true" />
                <span className="font-bold text-sm text-ink truncate" dir="ltr">
                  {draft.fileName}
                </span>
              </div>
              <p className="text-xs text-ink-muted tabular-nums">
                منبع: {draft.report.source || 'نامشخص'} ·{' '}
                {formatPersianNumber(draft.items.length)} رکورد
                {draft.report.total_candidates
                  ? ` از ${formatPersianNumber(draft.report.total_candidates)}`
                  : ''}
                {draft.report.book_cache_hits
                  ? ` · ${formatPersianNumber(draft.report.book_cache_hits)} کش کتاب مجموعه`
                  : ''}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="min-h-[38px] px-3.5 py-1.5 rounded-lg bg-surface border border-border text-ink text-xs font-semibold hover:border-accent hover:text-accent inline-flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
                <span>بارگذاری فایل جدید</span>
              </button>
              <button
                type="button"
                onClick={handleClearDraft}
                className="min-h-[38px] px-3 py-1.5 rounded-lg bg-surface border border-border text-ink-muted text-xs font-medium hover:text-danger hover:border-danger/35 inline-flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
                <span>پاک‌سازی پیش‌نویس</span>
              </button>
            </div>
          </div>

          {/* Clickable Status Filter Strip */}
          <div className="flex flex-wrap gap-2" role="group" aria-label="فیلتر وضعیت رکوردها">
            {filterChips.map((chip) => {
              const active = filterMode === chip.key;
              return (
                <button
                  key={chip.key}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setFilterMode(chip.key)}
                  className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold border inline-flex items-center gap-1.5 transition-colors cursor-pointer tabular-nums ${
                    active
                      ? 'bg-accent text-accent-fg border-accent'
                      : 'bg-surface border-border text-ink-muted hover:text-ink hover:border-border-strong'
                  }`}
                >
                  <span className={active ? '' : chip.tone || ''}>{chip.label}</span>
                  <span className={active ? 'opacity-90' : 'text-ink-muted'}>
                    ({formatPersianNumber(chip.count)})
                  </span>
                </button>
              );
            })}
          </div>

          {/* Search & Bulk Actions */}
          <div className="flex flex-col lg:flex-row lg:items-center gap-3 p-3.5 rounded-xl bg-subtle/50 border border-border">
            <div className="relative flex-1 min-w-0">
              <Search
                className="w-4 h-4 text-ink-muted absolute top-1/2 -translate-y-1/2 start-3 pointer-events-none"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="جستجو بر اساس عنوان، مجموعه، نویسنده، ناشر یا شابک…"
                className="w-full min-h-[38px] ps-9 pe-3 py-1.5 rounded-lg border border-border-strong bg-surface text-sm text-ink focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
              />
            </div>

            <div className="flex flex-wrap items-center gap-3 text-xs">
              <label className="inline-flex items-center gap-1.5 cursor-pointer text-ink">
                <input
                  type="checkbox"
                  checked={onlyWithProposal}
                  onChange={(e) => setOnlyWithProposal(e.target.checked)}
                  className="accent-accent rounded"
                />
                <span>فقط دارای سال پیشنهادی</span>
              </label>

              <label className="inline-flex items-center gap-1.5 cursor-pointer text-ink">
                <input
                  type="checkbox"
                  checked={groupByBook}
                  onChange={(e) => setGroupByBook(e.target.checked)}
                  className="accent-accent rounded"
                />
                <Layers className="w-3.5 h-3.5 text-ink-muted" strokeWidth={1.75} aria-hidden="true" />
                <span>گروه‌بندی بر اساس کتاب</span>
              </label>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => handleBulkDecision(true)}
                disabled={filteredItems.length === 0}
                className="min-h-[36px] px-3 py-1.5 rounded-lg bg-success-soft text-success border border-success/25 text-xs font-semibold hover:opacity-90 disabled:opacity-45 cursor-pointer"
              >
                پذیرش فیلترشده‌ها
              </button>
              <button
                type="button"
                onClick={() => handleBulkDecision(false)}
                disabled={filteredItems.length === 0}
                className="min-h-[36px] px-3 py-1.5 rounded-lg bg-danger-soft text-danger border border-danger/25 text-xs font-semibold hover:opacity-90 disabled:opacity-45 cursor-pointer"
              >
                رد فیلترشده‌ها
              </button>
              <button
                type="button"
                onClick={handleResetAll}
                className="min-h-[36px] px-2.5 py-1.5 rounded-lg bg-surface border border-border text-ink-muted hover:text-ink text-xs font-medium inline-flex items-center gap-1 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
                <span>بازگردانی همه</span>
              </button>
            </div>
          </div>

          {/* Export Bar */}
          <div className="rounded-xl border border-accent/25 bg-accent-soft/35 p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="space-y-1">
              <p className="text-sm font-bold text-ink tabular-nums">
                آمادهٔ خروجی: {formatPersianNumber(sqlOutput.editionsUpdated)} نسخه نمایشنامه و{' '}
                {formatPersianNumber(sqlOutput.booksUpdated)} کتاب
              </p>
              <label className="inline-flex items-center gap-1.5 text-xs text-ink-muted cursor-pointer">
                <input
                  type="checkbox"
                  checked={fillOnlyExport}
                  onChange={(e) => setFillOnlyExport(e.target.checked)}
                  className="accent-accent rounded"
                />
                <span>فقط پر کردن سال‌های خالی (جایگزین نکردن سال‌های قبلی در SQL)</span>
              </label>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setSqlPreviewOpen(true)}
                className="min-h-[38px] px-3 py-1.5 rounded-lg bg-surface border border-border text-ink text-xs font-semibold hover:border-accent hover:text-accent inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Eye className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
                <span>پیش‌نمایش SQL</span>
              </button>
              <button
                type="button"
                onClick={() => void handleCopySql()}
                className="min-h-[38px] px-3 py-1.5 rounded-lg bg-surface border border-border text-ink text-xs font-semibold hover:border-accent hover:text-accent inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
                <span>کپی SQL</span>
              </button>
              <button
                type="button"
                onClick={handleDownloadJson}
                className="min-h-[38px] px-3.5 py-1.5 rounded-lg bg-surface border border-border-strong text-ink text-xs font-semibold hover:border-accent hover:text-accent inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
                <span>دانلود JSON بازبینی‌شده</span>
              </button>
              <button
                type="button"
                onClick={handleDownloadSql}
                className="min-h-[38px] px-4 py-1.5 rounded-lg bg-accent hover:bg-accent-hover text-accent-fg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" strokeWidth={2} aria-hidden="true" />
                <span>دانلود SQL</span>
              </button>
            </div>
          </div>

          {/* Items List */}
          {filteredItems.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border-strong py-12 text-center text-sm text-ink-muted">
              هیچ رکوردی با فیلترهای فعلی پیدا نشد.
            </div>
          ) : groupByBook ? (
            <div className="space-y-5">
              {groupedBooks.map((group) => (
                <div key={group.key} className="space-y-2.5">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-ink-muted px-1">
                    <Library className="w-4 h-4 text-accent shrink-0" strokeWidth={1.75} aria-hidden="true" />
                    <span className="font-bold text-sm text-ink">
                      <bdi>{group.title}</bdi>
                    </span>
                    {group.publisher && (
                      <>
                        <span aria-hidden="true" className="text-border-strong">·</span>
                        <span><bdi>{group.publisher}</bdi></span>
                      </>
                    )}
                    <span aria-hidden="true" className="text-border-strong">·</span>
                    <span className="tabular-nums">{formatPersianNumber(group.items.length)} رکورد</span>
                  </div>
                  <div className="space-y-2.5 ps-3 border-s-2 border-border">
                    {group.items.map((item) => (
                      <ReviewItemCard
                        key={item.edition_id}
                        item={item}
                        originalItem={originalMap.get(item.edition_id)}
                        isExpanded={expandedIds.has(item.edition_id)}
                        onToggleExpand={() => toggleExpand(item.edition_id)}
                        onSetApproved={handleSetApproved}
                        onChangeYear={handleChangeYear}
                        onResetItem={handleResetItem}
                      />
                    ))}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="space-y-3">
              {filteredItems.map((item) => (
                <ReviewItemCard
                  key={item.edition_id}
                  item={item}
                  originalItem={originalMap.get(item.edition_id)}
                  isExpanded={expandedIds.has(item.edition_id)}
                  onToggleExpand={() => toggleExpand(item.edition_id)}
                  onSetApproved={handleSetApproved}
                  onChangeYear={handleChangeYear}
                  onResetItem={handleResetItem}
                />
              ))}
            </div>
          )}
        </>
      )}

      {sqlPreviewOpen && (
        <Modal
          title="پیش‌نمایش فایل SQL بازبینی‌شده"
          onClose={() => setSqlPreviewOpen(false)}
          maxWidth="max-w-3xl"
        >
          <div className="p-5 space-y-4">
            <pre
              dir="ltr"
              className="rounded-xl border border-border bg-canvas p-4 text-xs font-mono text-ink overflow-x-auto max-h-[60vh] whitespace-pre leading-relaxed"
            >
              {sqlOutput.sql}
            </pre>
            <div className="flex flex-wrap items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => void handleCopySql()}
                className="min-h-[38px] px-3.5 py-1.5 rounded-lg border border-border bg-surface text-ink text-xs font-semibold hover:border-accent hover:text-accent inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
                <span>کپی SQL</span>
              </button>
              <button
                type="button"
                onClick={handleDownloadSql}
                className="min-h-[38px] px-4 py-1.5 rounded-lg bg-accent hover:bg-accent-hover text-accent-fg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" strokeWidth={2} aria-hidden="true" />
                <span>دانلود SQL</span>
              </button>
            </div>
          </div>
        </Modal>
      )}
    </Wrapper>
  );
}
