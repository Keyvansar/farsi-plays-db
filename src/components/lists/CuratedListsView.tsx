import React, { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import type { User as SupabaseUser } from '@supabase/supabase-js';
import {
  ChevronLeft,
  EyeOff,
  ListChecks,
  Plus,
  SlidersHorizontal,
} from 'lucide-react';
import { usePageMeta } from '../../hooks/usePageMeta';
import CuratedListsIcon from '../ui/CuratedListsIcon';
import {
  CURATED_LIST_CATEGORY_OPTIONS,
  fetchCuratedLists,
  getCuratedListCategoryLabel,
  summarizeListFilterParams,
  type CuratedList,
  type CuratedListCategory,
} from '../../utils/curatedLists';
import { formatPersianNumber } from '../../utils/bilingual';
import CuratedListEditorModal from './CuratedListEditorModal';

interface CuratedListsViewProps {
  user: SupabaseUser | null;
  canModerate: boolean;
}

type CategoryFilter = 'all' | CuratedListCategory;

export default function CuratedListsView({ user, canModerate }: CuratedListsViewProps) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [selectedCategory, setSelectedCategory] = useState<CategoryFilter>('all');
  const [editorOpen, setEditorOpen] = useState(false);

  usePageMeta({
    title: 'فهرست‌های موضوعی و ویراستاری‌شده',
    description:
      'فهرست‌های پویا بر پایهٔ دوره، تعداد بازیگران و ویژگی‌های پژوهشی در کنار فهرست‌های منتخب ویراستاران پایگاه نمایشنامه‌های فارسی.',
  });

  const { data, isPending, isError, refetch } = useQuery({
    queryKey: ['curated_lists', canModerate],
    queryFn: () => fetchCuratedLists(canModerate),
    staleTime: 60 * 1000,
  });

  const lists = useMemo(() => data?.lists ?? [], [data?.lists]);
  const isFallback = Boolean(data?.isFallback);

  const categoryCounts = useMemo(() => {
    const counts: Record<CategoryFilter, number> = {
      all: lists.length,
      period: 0,
      stage: 0,
      thematic: 0,
      editorial: 0,
    };
    lists.forEach((item) => {
      counts[item.category] = (counts[item.category] || 0) + 1;
    });
    return counts;
  }, [lists]);

  const filteredLists = useMemo(() => {
    if (selectedCategory === 'all') return lists;
    return lists.filter((item) => item.category === selectedCategory);
  }, [lists, selectedCategory]);

  const handleListCreated = (saved: CuratedList) => {
    setEditorOpen(false);
    void queryClient.invalidateQueries({ queryKey: ['curated_lists'] });
    navigate(`/lists/${saved.slug}`);
  };

  return (
    <main className="max-w-5xl mx-auto space-y-6 pb-10" dir="rtl">
      {/* Header */}
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-border">
        <div className="space-y-1.5 min-w-0">
          <div className="inline-flex items-center gap-2 text-xs font-semibold text-accent">
            <CuratedListsIcon className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
            <span>راهنمای پژوهشی و موضوعی کاتالوگ</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-ink tracking-tight">
            فهرست‌ها
          </h1>
          <p className="text-sm text-ink-muted leading-relaxed max-w-2xl">
            دسته‌بندی‌های آماده بر پایهٔ دورهٔ نگارش، شرایط اجرایی و معیارهای پژوهشی، همراه با فهرست‌های منتخب ویراستاران.
          </p>
        </div>

        {canModerate && (
          <button
            type="button"
            onClick={() => setEditorOpen(true)}
            disabled={isFallback}
            title={isFallback ? 'ابتدا مایگریشن فهرست‌ها را روی پایگاه داده اجرا کنید' : 'ساخت فهرست جدید'}
            className="inline-flex items-center justify-center gap-1.5 min-h-[42px] px-4 py-2 rounded-xl bg-accent hover:bg-accent-hover text-accent-fg text-sm font-semibold transition-colors cursor-pointer shrink-0 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Plus className="w-4 h-4 shrink-0" strokeWidth={2} aria-hidden="true" />
            <span>ساخت فهرست جدید</span>
          </button>
        )}
      </header>

      {canModerate && isFallback && (
        <div
          role="note"
          className="p-3.5 rounded-xl border border-warning/30 bg-warning-soft text-xs text-ink leading-relaxed"
        >
          در حال نمایش فهرست‌های پیش‌فرض پویا. برای فعال‌سازی ساخت و ویرایش فهرست‌های ویراستاری‌شده، مایگریشن{' '}
          <code className="font-mono text-[11px]" dir="ltr">
            20261218020000_curated_lists.sql
          </code>{' '}
          را روی پایگاه داده اجرا کنید.
        </div>
      )}

      {/* Category Filter Bar */}
      <nav aria-label="فیلتر دسته‌بندی فهرست‌ها" className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setSelectedCategory('all')}
          aria-pressed={selectedCategory === 'all'}
          className={`inline-flex items-center gap-1.5 min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs sm:text-sm font-semibold border transition-colors cursor-pointer ${
            selectedCategory === 'all'
              ? 'bg-accent text-accent-fg border-accent'
              : 'bg-surface text-ink-muted border-border hover:border-border-strong hover:text-ink'
          }`}
        >
          <span>همه</span>
          <span
            className={`text-[11px] tabular-nums ${
              selectedCategory === 'all' ? 'text-accent-fg/85' : 'text-ink-muted'
            }`}
          >
            {formatPersianNumber(categoryCounts.all)}
          </span>
        </button>

        {CURATED_LIST_CATEGORY_OPTIONS.map((cat) => {
          const count = categoryCounts[cat.value] || 0;
          if (count === 0 && !canModerate) return null;
          const active = selectedCategory === cat.value;
          return (
            <button
              key={cat.value}
              type="button"
              onClick={() => setSelectedCategory(cat.value)}
              aria-pressed={active}
              className={`inline-flex items-center gap-1.5 min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs sm:text-sm font-semibold border transition-colors cursor-pointer ${
                active
                  ? 'bg-accent text-accent-fg border-accent'
                  : 'bg-surface text-ink-muted border-border hover:border-border-strong hover:text-ink'
              }`}
            >
              <span>{cat.label}</span>
              <span
                className={`text-[11px] tabular-nums ${
                  active ? 'text-accent-fg/85' : 'text-ink-muted'
                }`}
              >
                {formatPersianNumber(count)}
              </span>
            </button>
          );
        })}
      </nav>

      {/* Content */}
      {isPending ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4" aria-busy="true">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div
              key={idx}
              className="h-40 rounded-2xl border border-border bg-surface p-5 animate-pulse space-y-3"
            >
              <div className="h-3.5 w-28 bg-subtle rounded" />
              <div className="h-5 w-2/3 bg-subtle rounded" />
              <div className="h-3.5 w-5/6 bg-subtle rounded" />
            </div>
          ))}
        </div>
      ) : isError ? (
        <div className="p-8 rounded-2xl border border-border bg-surface text-center space-y-3">
          <p className="text-sm text-ink-muted">دریافت فهرست‌ها با خطا مواجه شد.</p>
          <button
            type="button"
            onClick={() => void refetch()}
            className="min-h-[40px] px-4 py-2 rounded-xl bg-accent text-accent-fg text-xs font-semibold hover:bg-accent-hover transition-colors cursor-pointer"
          >
            تلاش مجدد
          </button>
        </div>
      ) : filteredLists.length === 0 ? (
        <div className="p-10 rounded-2xl border border-border bg-surface text-center space-y-2">
          <p className="text-sm font-semibold text-ink">در این دسته هنوز فهرستی ثبت نشده است.</p>
          <p className="text-xs text-ink-muted">
            {canModerate
              ? 'می‌توانید با دکمهٔ «ساخت فهرست جدید» اولین فهرست این بخش را اضافه کنید.'
              : 'به‌زودی فهرست‌های تازه‌ای در این بخش منتشر خواهد شد.'}
          </p>
        </div>
      ) : (
        <section
          key={selectedCategory}
          aria-label="فهرست‌های موجود"
          className="catalog-list-stage grid grid-cols-1 md:grid-cols-2 gap-4"
        >
          {filteredLists.map((item) => {
            const isDynamic = item.list_type === 'dynamic';
            const filterCriteria = isDynamic ? summarizeListFilterParams(item.filter_params) : [];

            return (
              <Link
                key={item.slug}
                to={`/lists/${item.slug}`}
                className="catalog-card-item catalog-stagger-item group flex flex-col justify-between p-5 rounded-2xl surface-card surface-card-interactive"
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-2 text-[11px] font-semibold">
                      <span className="text-accent">
                        {getCuratedListCategoryLabel(item.category)}
                      </span>
                      <span className="text-ink-muted" aria-hidden="true">
                        ·
                      </span>
                      <span className="inline-flex items-center gap-1 text-ink-muted">
                        {isDynamic ? (
                          <>
                            <SlidersHorizontal className="w-3 h-3" strokeWidth={1.75} aria-hidden="true" />
                            <span>فهرست پویا</span>
                          </>
                        ) : (
                          <>
                            <ListChecks className="w-3 h-3" strokeWidth={1.75} aria-hidden="true" />
                            <span>
                              ویراستاری‌شده
                              {item.item_count > 0
                                ? ` · ${formatPersianNumber(item.item_count)} اثر`
                                : ''}
                            </span>
                          </>
                        )}
                      </span>
                    </div>

                    {!item.is_published && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-warning-soft text-warning text-[11px] font-semibold">
                        <EyeOff className="w-3 h-3" aria-hidden="true" />
                        <span>پیش‌نویس</span>
                      </span>
                    )}
                  </div>

                  <h2 className="text-base sm:text-lg font-bold text-ink transition-colors leading-snug min-w-0 [overflow-wrap:anywhere]">
                    <span className="editorial-title-text">{item.title}</span>
                  </h2>

                  {item.subtitle && (
                    <p className="text-xs sm:text-sm text-ink-muted leading-relaxed line-clamp-2 min-w-0 [overflow-wrap:anywhere]">
                      {item.subtitle}
                    </p>
                  )}
                </div>

                <div className="mt-4 pt-3 border-t border-border/70 flex items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                    {filterCriteria.slice(0, 3).map((criterion) => (
                      <span
                        key={criterion}
                        className="inline-flex items-center px-2 py-0.5 rounded-md bg-subtle text-[11px] text-ink-muted max-w-full truncate"
                        title={criterion}
                      >
                        {criterion}
                      </span>
                    ))}
                    {filterCriteria.length > 3 && (
                      <span
                        className="inline-flex items-center px-2 py-0.5 rounded-md bg-subtle text-[11px] font-medium text-ink-muted tabular-nums shrink-0"
                        title={filterCriteria.slice(3).join(' · ')}
                      >
                        +{formatPersianNumber(filterCriteria.length - 3)}
                      </span>
                    )}
                    {!isDynamic && item.item_count === 0 && (
                      <span className="text-[11px] text-ink-muted">در انتظار افزودن آثار</span>
                    )}
                  </div>

                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-accent shrink-0">
                    <span>مشاهده</span>
                    <ChevronLeft
                      className="editorial-chevron w-3.5 h-3.5"
                      strokeWidth={2}
                      aria-hidden="true"
                    />
                  </span>
                </div>
              </Link>
            );
          })}
        </section>
      )}

      {editorOpen && (
        <CuratedListEditorModal
          userId={user?.id}
          onClose={() => setEditorOpen(false)}
          onSaved={handleListCreated}
        />
      )}
    </main>
  );
}
