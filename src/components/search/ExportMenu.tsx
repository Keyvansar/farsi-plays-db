import React, { useEffect, useId, useRef, useState } from 'react';
import { ChevronDown, Download, FileJson, FileSpreadsheet, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import type { ExportFormat } from '../../utils/catalogExport';
import { formatPersianNumber } from '../../utils/bilingual';
import {
  getMenuItems,
  handleMenuPanelKeyDown,
  shouldCloseOnContainerBlur,
} from '../../utils/menuKeyboard';
import type { CatalogViewMode, SortOption } from '../../hooks/useSearch';
import type { SearchFilters, SearchScope } from '../../types';

const EXPORT_MAX_ROWS = 1000;

let catalogExportPromise: Promise<typeof import('../../utils/catalogExport')> | null = null;
function loadCatalogExport() {
  if (!catalogExportPromise) {
    catalogExportPromise = import('../../utils/catalogExport');
  }
  return catalogExportPromise;
}

interface ExportMenuProps {
  viewMode: CatalogViewMode;
  groupByWork: boolean;
  searchTerm: string;
  searchScope: SearchScope | string;
  filters: SearchFilters;
  sortBy: SortOption;
  totalCount: number;
  disabled?: boolean;
}

export default function ExportMenu({
  viewMode,
  groupByWork,
  searchTerm,
  searchScope,
  filters,
  sortBy,
  totalCount,
  disabled = false,
}: ExportMenuProps) {
  const [open, setOpen] = useState(false);
  const [exportingFormat, setExportingFormat] = useState<ExportFormat | null>(null);
  const [progress, setProgress] = useState<{ loaded: number; target: number } | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const pendingFocusRef = useRef<'first' | 'last' | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const menuId = useId();

  useEffect(() => {
    if (!open) {
      pendingFocusRef.current = null;
      return;
    }

    if (pendingFocusRef.current) {
      const targetPos = pendingFocusRef.current;
      pendingFocusRef.current = null;
      const items = getMenuItems(menuRef.current);
      if (items.length > 0) {
        (targetPos === 'last' ? items[items.length - 1] : items[0])?.focus();
      }
    }

    const handlePointerDown = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown, true);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown, true);
    };
  }, [open]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  const isExporting = exportingFormat !== null;
  const isButtonDisabled = disabled || totalCount <= 0 || isExporting;
  const cappedCount = Math.min(totalCount, EXPORT_MAX_ROWS);

  const handleExport = async (format: ExportFormat) => {
    if (isButtonDisabled) return;
    setOpen(false);
    setExportingFormat(format);
    setProgress({ loaded: 0, target: cappedCount });

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const { exportCatalogResults } = await loadCatalogExport();
      const result = await exportCatalogResults({
        viewMode,
        groupByWork,
        searchTerm,
        searchScope,
        filters,
        sortBy,
        format,
        signal: controller.signal,
        onProgress: (loaded, target) => setProgress({ loaded, target }),
      });

      if (result.truncated) {
        toast.info(
          `فایل ${format.toUpperCase()} با ${formatPersianNumber(result.exportedCount)} مورد (سقف خروجی از ${formatPersianNumber(result.totalMatching)} نتیجه) دانلود شد. برای دریافت زیرمجموعهٔ کامل، فیلترها را دقیق‌تر کنید.`
        );
      } else {
        toast.success(
          `فایل ${format.toUpperCase()} شامل ${formatPersianNumber(result.exportedCount)} مورد آماده و دانلود شد.`
        );
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
      console.error('Catalog export failed:', err);
      toast.error('خطا در تهیهٔ فایل خروجی. لطفاً دوباره تلاش کنید.');
    } finally {
      abortRef.current = null;
      setExportingFormat(null);
      setProgress(null);
    }
  };

  return (
    <div
      ref={containerRef}
      className="relative"
      onBlur={(event) => {
        if (open && shouldCloseOnContainerBlur(containerRef.current, event.relatedTarget)) {
          setOpen(false);
        }
      }}
    >
      <button
        ref={triggerRef}
        type="button"
        disabled={isButtonDisabled}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={menuId}
        onMouseEnter={() => {
          void loadCatalogExport();
        }}
        onFocus={() => {
          void loadCatalogExport();
        }}
        onClick={() => setOpen((prev) => !prev)}
        onKeyDown={(event) => {
          if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
            event.preventDefault();
            const targetPos = event.key === 'ArrowUp' ? 'last' : 'first';
            if (!open) {
              pendingFocusRef.current = targetPos;
              setOpen(true);
            } else {
              const items = getMenuItems(menuRef.current);
              if (items.length > 0) {
                (targetPos === 'last' ? items[items.length - 1] : items[0])?.focus();
              }
            }
          }
        }}
        className="inline-flex items-center gap-1.5 min-h-[40px] sm:min-h-[36px] px-3 py-1 rounded-lg border border-border bg-surface text-xs font-semibold text-ink hover:border-accent/50 hover:text-accent disabled:opacity-50 disabled:cursor-not-allowed transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer"
      >
        {isExporting ? (
          <Loader2 className="w-3.5 h-3.5 animate-spin text-accent shrink-0" strokeWidth={2} aria-hidden="true" />
        ) : (
          <Download className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
        )}
        <span className="tabular-nums">
          {isExporting && progress
            ? `در حال آماده‌سازی (${formatPersianNumber(progress.loaded)} از ${formatPersianNumber(progress.target)})`
            : 'خروجی'}
        </span>
        {!isExporting && (
          <ChevronDown
            className={`w-3.5 h-3.5 text-ink-muted transition-transform duration-150 shrink-0 ${open ? 'rotate-180' : ''}`}
            strokeWidth={2}
            aria-hidden="true"
          />
        )}
      </button>

      <div
        ref={menuRef}
        id={menuId}
        role="menu"
        tabIndex={-1}
        aria-label="قالب فایل خروجی"
        data-open={open && !isExporting ? 'true' : 'false'}
        aria-hidden={!(open && !isExporting)}
        inert={!(open && !isExporting)}
        onKeyDown={(event) => handleMenuPanelKeyDown(event, menuRef.current)}
        onMouseDown={(event) => {
          if (!(event.target instanceof HTMLElement) || !event.target.closest('button')) {
            event.preventDefault();
          }
        }}
        className="dropdown-menu-panel absolute end-0 mt-1.5 w-60 rounded-xl border border-border bg-surface shadow-lg py-1.5 z-20"
      >
        <div className="px-3 py-1.5 text-xs text-ink-muted border-b border-border tabular-nums">
          {totalCount > EXPORT_MAX_ROWS
            ? `خروجی تا سقف ${formatPersianNumber(EXPORT_MAX_ROWS)} مورد از ${formatPersianNumber(totalCount)} نتیجه`
            : `خروجی ${formatPersianNumber(totalCount)} نتیجهٔ فیلترشده`}
        </div>

        <button
          type="button"
          role="menuitem"
          onClick={() => handleExport('csv')}
          className="w-full px-3 py-2.5 text-start text-xs font-medium text-ink hover:bg-subtle hover:text-accent flex items-center gap-2.5 transition-colors cursor-pointer"
        >
          <FileSpreadsheet className="w-4 h-4 text-accent shrink-0" strokeWidth={1.75} aria-hidden="true" />
          <span className="flex flex-col">
            <span className="font-semibold">دانلود CSV (اکسل)</span>
            <span className="text-xs text-ink-muted">جدولی و سازگار با فارسی در اکسل</span>
          </span>
        </button>

        <button
          type="button"
          role="menuitem"
          onClick={() => handleExport('json')}
          className="w-full px-3 py-2.5 text-start text-xs font-medium text-ink hover:bg-subtle hover:text-accent flex items-center gap-2.5 transition-colors cursor-pointer"
        >
          <FileJson className="w-4 h-4 text-accent shrink-0" strokeWidth={1.75} aria-hidden="true" />
          <span className="flex flex-col">
            <span className="font-semibold">دانلود JSON (پژوهشی)</span>
            <span className="text-xs text-ink-muted">ساختاریافته همراه با فرادادهٔ جست‌وجو</span>
          </span>
        </button>
      </div>
    </div>
  );
}
