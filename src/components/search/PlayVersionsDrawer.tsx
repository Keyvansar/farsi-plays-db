import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { ChevronLeft, Columns2 } from 'lucide-react';
import { joinNamesFromArray } from '../../utils/textUtils';
import { formatPersianNumber, formatPersianYear } from '../../utils/bilingual';
import { getSourceLanguageLabel } from '../../constants/editionConstants';
import { fetchWorkEditionsForComparison } from '../../utils/workEditions';
import { catalogKeys } from '../../lib/queryKeys';
import type { Edition, Work } from '../../types';

export interface PlayVersionsDrawerProps {
  edition: Edition;
  work: Partial<Work>;
  onClick: (edition: Edition) => void;
  onOpenEditionId?: (editionId: string) => void | Promise<void>;
  onCompareWork?: (work: Work, currentEditionId: string) => void;
}

export default function PlayVersionsDrawer({
  edition,
  work,
  onClick,
  onOpenEditionId,
  onCompareWork,
}: PlayVersionsDrawerProps) {
  const workId = edition?.work_id || edition?.works?.id;
  const {
    data: workEditions = [],
    isLoading: loadingVersions,
    isError: errorVersions,
    refetch: refetchVersions,
  } = useQuery({
    queryKey: catalogKeys.workEditionsPreview(workId),
    queryFn: () =>
      fetchWorkEditionsForComparison(workId, {
        work,
        titleHint: edition.title_fa,
      }),
    enabled: Boolean(workId),
  });

  const resolvedWorkForCompare: Work | null = workId
    ? ({
        id: workId,
        original_title: work.original_title ?? null,
        title_en: work.title_en ?? null,
        playwright_fa: work.playwright_fa || [],
        playwright_latin: work.playwright_latin || [],
        source_language: work.source_language || 'fa',
        alternative_titles: work.alternative_titles || [],
      } as Work)
    : null;

  return (
    <div
      role="presentation"
      className="editorial-drawer-enter relative z-10 mt-3 pt-3 border-t border-border space-y-2.5"
      onClick={(e) => e.stopPropagation()}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-bold text-accent">
          نسخه‌های این اثر ({formatPersianNumber(edition.work_edition_count ?? workEditions.length)})
        </span>
        {onCompareWork && resolvedWorkForCompare && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onCompareWork(resolvedWorkForCompare, edition.id);
            }}
            className="inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1 rounded-lg bg-accent hover:bg-accent-hover text-accent-fg text-xs font-semibold transition-colors duration-150 cursor-pointer"
          >
            <Columns2 className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
            <span>مقایسهٔ کنار هم</span>
          </button>
        )}
      </div>

      {loadingVersions ? (
        <p className="text-xs text-ink-muted py-2">در حال بارگذاری نسخه‌ها…</p>
      ) : errorVersions ? (
        <div className="flex items-center justify-between gap-2 text-xs text-danger py-1.5">
          <span>خطا در دریافت نسخه‌های اثر.</span>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              refetchVersions();
            }}
            className="text-accent font-semibold hover:underline cursor-pointer"
          >
            تلاش مجدد
          </button>
        </div>
      ) : (
        <div className="space-y-1.5">
          {workEditions.map((ed) => {
            const isCurrent = ed.id === edition.id;
            return (
              <button
                key={ed.id}
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  if (isCurrent) {
                    onClick(edition);
                  } else if (onOpenEditionId) {
                    onOpenEditionId(ed.id);
                  }
                }}
                className={`w-full text-start px-3 py-2 rounded-lg border text-xs flex items-center justify-between gap-2 transition-colors duration-150 cursor-pointer ${
                  isCurrent
                    ? 'border-accent/40 bg-accent-soft/40 text-ink'
                    : 'border-border bg-subtle/50 hover:bg-subtle text-ink'
                }`}
              >
                <div className="min-w-0 flex flex-wrap items-center gap-x-2 gap-y-0.5 tabular-nums">
                  <span className="font-bold"><bdi>{ed.title_fa}</bdi></span>
                  {ed.translator_fa && ed.translator_fa.length > 0 && (
                    <span className="text-ink-muted">
                      ترجمه: <bdi>{joinNamesFromArray(ed.translator_fa)}</bdi>
                    </span>
                  )}
                  {ed.translated_from_language && (
                    <span className="text-accent font-medium">
                      • از {getSourceLanguageLabel(ed.translated_from_language)}
                    </span>
                  )}
                  {ed.publisher && (
                    <span className="text-ink-muted">• <bdi>{ed.publisher}</bdi></span>
                  )}
                  {ed.publication_year_solar && (
                    <span className="text-ink-muted">• {formatPersianYear(ed.publication_year_solar)}</span>
                  )}
                  {ed.page_count && (
                    <span className="text-ink-muted">• {formatPersianNumber(ed.page_count)} ص</span>
                  )}
                </div>
                {isCurrent ? (
                  <span className="text-xs font-bold text-accent shrink-0">
                    نسخهٔ فعلی
                  </span>
                ) : (
                  <ChevronLeft className="w-3.5 h-3.5 text-ink-muted shrink-0" strokeWidth={1.75} aria-hidden="true" />
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
