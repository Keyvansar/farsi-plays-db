import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { formatPersianNumber } from '../../utils/bilingual';

export interface PaginationProps {
  page: number;
  totalPages: number;
  onPageChange: (nextPage: number) => void;
  onPrefetchPage?: (targetPage: number) => void;
  className?: string;
}

export default function Pagination({
  page,
  totalPages,
  onPageChange,
  onPrefetchPage,
  className = 'pt-6',
}: PaginationProps) {
  if (totalPages <= 1) return null;

  const safePage = Math.min(Math.max(1, page), totalPages);
  const prevPage = Math.max(1, safePage - 1);
  const nextPage = Math.min(totalPages, safePage + 1);

  const triggerPrefetch = (targetPage: number) => {
    if (!onPrefetchPage) return;
    if (targetPage < 1 || targetPage > totalPages || targetPage === page) return;
    onPrefetchPage(targetPage);
  };

  return (
    <nav aria-label="صفحه‌بندی نتایج" className={`flex flex-wrap justify-center items-center gap-1.5 sm:gap-2 ${className}`}>
      <button
        type="button"
        onClick={() => onPageChange(prevPage)}
        onMouseEnter={() => triggerPrefetch(prevPage)}
        onFocus={() => triggerPrefetch(prevPage)}
        disabled={page <= 1}
        className="inline-flex items-center gap-1 min-h-[40px] ps-2.5 pe-3 sm:ps-3 sm:pe-3.5 py-2 bg-surface border border-border rounded-lg text-xs sm:text-sm font-medium text-ink disabled:opacity-40 hover:border-border-strong transition-colors duration-150 cursor-pointer disabled:cursor-not-allowed"
      >
        <ChevronLeft className="w-4 h-4 icon-mirror" strokeWidth={1.75} aria-hidden="true" />
        <span>قبلی</span>
      </button>

      <div className="flex items-center gap-1">
        {Array.from({ length: Math.min(totalPages, 5) }, (_, i) => {
          let pageNum: number;
          if (totalPages <= 5) pageNum = i + 1;
          else if (safePage <= 3) pageNum = i + 1;
          else if (safePage >= totalPages - 2) pageNum = totalPages - 4 + i;
          else pageNum = safePage - 2 + i;

          const active = pageNum === page;

          return (
            <button
              key={pageNum}
              type="button"
              onClick={() => onPageChange(pageNum)}
              onMouseEnter={() => triggerPrefetch(pageNum)}
              onFocus={() => triggerPrefetch(pageNum)}
              aria-current={active ? 'page' : undefined}
              aria-label={`صفحه ${formatPersianNumber(pageNum, { grouping: false })}`}
              className={`min-w-[36px] sm:min-w-[40px] h-9 sm:h-10 px-2 rounded-lg text-xs sm:text-sm font-medium tabular-nums transition-colors duration-150 cursor-pointer ${
                active
                  ? 'bg-accent text-accent-fg font-bold'
                  : 'bg-surface border border-border text-ink hover:border-border-strong'
              }`}
            >
              {formatPersianNumber(pageNum, { grouping: false })}
            </button>
          );
        })}
      </div>

      <button
        type="button"
        onClick={() => onPageChange(nextPage)}
        onMouseEnter={() => triggerPrefetch(nextPage)}
        onFocus={() => triggerPrefetch(nextPage)}
        disabled={page >= totalPages}
        className="inline-flex items-center gap-1 min-h-[40px] ps-3 pe-2.5 sm:ps-3.5 sm:pe-3 py-2 bg-surface border border-border rounded-lg text-xs sm:text-sm font-medium text-ink disabled:opacity-40 hover:border-border-strong transition-colors duration-150 cursor-pointer disabled:cursor-not-allowed"
      >
        <span>بعدی</span>
        <ChevronRight className="w-4 h-4 icon-mirror" strokeWidth={1.75} aria-hidden="true" />
      </button>
    </nav>
  );
}
