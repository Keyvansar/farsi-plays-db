import React from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Check,
  ExternalLink,
  EyeOff,
  Link2,
  ListChecks,
  Pencil,
  SlidersHorizontal,
  Trash2,
} from 'lucide-react';
import { getCuratedListCategoryLabel, type CuratedList } from '../../utils/curatedLists';
import { formatPersianNumber } from '../../utils/bilingual';

interface CuratedListHeaderProps {
  list: CuratedList;
  isDynamic: boolean;
  isDynamicPending: boolean;
  displayCount: number;
  filterSummary: string[];
  catalogExploreUrl: string;
  copiedLink: boolean;
  canModerate: boolean;
  deletingList: boolean;
  onCopyLink: () => void;
  onEditList: () => void;
  onDeleteList: () => void;
}

export default function CuratedListHeader({
  list,
  isDynamic,
  isDynamicPending,
  displayCount,
  filterSummary,
  catalogExploreUrl,
  copiedLink,
  canModerate,
  deletingList,
  onCopyLink,
  onEditList,
  onDeleteList,
}: CuratedListHeaderProps) {
  return (
    <>
      <nav aria-label="مسیر صفحه" className="flex items-center gap-2 text-xs text-ink-muted">
        <Link
          to="/lists"
          className="inline-flex items-center gap-1 hover:text-accent font-medium transition-colors"
        >
          <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          <span>همهٔ فهرست‌ها</span>
        </Link>
        <span aria-hidden="true">/</span>
        <span className="text-ink-muted truncate">{list.title}</span>
      </nav>

      <header className="p-5 sm:p-6 rounded-2xl border border-border bg-surface space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
            <span className="text-accent">{getCuratedListCategoryLabel(list.category)}</span>
            <span className="text-ink-muted" aria-hidden="true">
              ·
            </span>
            <span className="inline-flex items-center gap-1 text-ink-muted">
              {isDynamic ? (
                <>
                  <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>فهرست پویا</span>
                </>
              ) : (
                <>
                  <ListChecks className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>فهرست ویراستاری‌شده</span>
                </>
              )}
            </span>
            {!list.is_published && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-warning-soft text-warning text-[11px]">
                <EyeOff className="w-3 h-3" aria-hidden="true" />
                <span>پیش‌نویس</span>
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={onCopyLink}
              className="inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 rounded-lg border border-border bg-surface hover:border-border-strong text-xs font-medium text-ink-muted hover:text-ink transition-colors cursor-pointer"
            >
              {copiedLink ? (
                <Check className="w-3.5 h-3.5 text-success" aria-hidden="true" />
              ) : (
                <Link2 className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              <span>{copiedLink ? 'کپی شد' : 'کپی لینک'}</span>
            </button>

            {canModerate && !list.is_fallback && (
              <>
                <button
                  type="button"
                  onClick={onEditList}
                  className="inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 rounded-lg border border-border bg-surface hover:border-border-strong text-xs font-medium text-ink transition-colors cursor-pointer"
                >
                  <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>ویرایش</span>
                </button>
                <button
                  type="button"
                  disabled={deletingList}
                  onClick={onDeleteList}
                  className="inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 rounded-lg border border-danger/30 bg-danger-soft/40 hover:bg-danger-soft text-xs font-medium text-danger transition-colors cursor-pointer disabled:opacity-50"
                >
                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>حذف</span>
                </button>
              </>
            )}
          </div>
        </div>

        <div className="space-y-1.5">
          <h1 className="text-xl sm:text-2xl font-extrabold text-ink leading-snug">
            {list.title}
          </h1>
          {list.subtitle && (
            <p className="text-sm font-medium text-ink-muted">{list.subtitle}</p>
          )}
          {list.description && (
            <p className="text-xs sm:text-sm text-ink-muted leading-7 pt-1">
              {list.description}
            </p>
          )}
        </div>

        {filterSummary.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 pt-1">
            {filterSummary.map((criterion) => (
              <span
                key={criterion}
                className="inline-flex items-center px-2.5 py-1 rounded-lg bg-subtle text-xs font-medium text-ink-muted"
              >
                {criterion}
              </span>
            ))}
          </div>
        )}

        <div className="pt-3 border-t border-border/70 flex flex-wrap items-center justify-between gap-3 text-xs">
          <span className="font-semibold text-ink-muted">
            {isDynamic && isDynamicPending
              ? 'در حال دریافت آثار…'
              : `${formatPersianNumber(displayCount)} اثر در این فهرست`}
          </span>

          {isDynamic && (
            <Link
              to={catalogExploreUrl}
              className="inline-flex items-center gap-1.5 font-semibold text-accent hover:underline"
            >
              <span>مشاهده و فیلتر بیشتر در کاتالوگ</span>
              <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
            </Link>
          )}
        </div>
      </header>
    </>
  );
}
