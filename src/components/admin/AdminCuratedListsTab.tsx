import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowDown,
  ArrowUp,
  ExternalLink,
  Eye,
  EyeOff,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Star,
  Trash2,
} from 'lucide-react';
import { toast } from 'sonner';
import { formatPersianNumber } from '../../utils/bilingual';
import { extractErrorMessage } from '../../utils/formErrorUtils';
import { matchesFarsiSearch } from '../../utils/textUtils';
import {
  deleteCuratedList,
  fetchCuratedLists,
  getCuratedListCategoryLabel,
  updateCuratedList,
  type CuratedList,
} from '../../utils/curatedLists';
import CuratedListEditorModal from '../lists/CuratedListEditorModal';

interface AdminCuratedListsTabProps {
  userId: string;
}

type StatusFilter = 'all' | 'published' | 'draft' | 'featured';

const STATUS_FILTER_ITEMS: Array<{ key: StatusFilter; label: string }> = [
  { key: 'all', label: 'همه' },
  { key: 'published', label: 'منتشرشده' },
  { key: 'draft', label: 'پیش‌نویس' },
  { key: 'featured', label: 'ویژه' },
];

export default function AdminCuratedListsTab({ userId }: AdminCuratedListsTabProps) {
  const queryClient = useQueryClient();
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingList, setEditingList] = useState<CuratedList | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const listsQuery = useQuery({
    queryKey: ['admin', 'curated_lists'],
    queryFn: () => fetchCuratedLists(true),
  });

  const sortedLists = useMemo(() => {
    const items = listsQuery.data?.lists || [];
    return [...items].sort((a, b) => {
      if (a.display_order !== b.display_order) return a.display_order - b.display_order;
      return a.title.localeCompare(b.title, 'fa');
    });
  }, [listsQuery.data]);

  const filteredLists = useMemo(() => {
    const queryRaw = searchQuery.trim();
    return sortedLists.filter((item) => {
      if (statusFilter === 'published' && !item.is_published) return false;
      if (statusFilter === 'draft' && item.is_published) return false;
      if (statusFilter === 'featured' && !item.is_featured) return false;
      if (!queryRaw) return true;
      const haystack = [
        item.title,
        item.subtitle || '',
        item.slug,
        getCuratedListCategoryLabel(item.category),
      ].join(' ');
      return matchesFarsiSearch(haystack, queryRaw);
    });
  }, [searchQuery, sortedLists, statusFilter]);

  const refreshLists = () => {
    void queryClient.invalidateQueries({ queryKey: ['admin', 'curated_lists'] });
    void queryClient.invalidateQueries({ queryKey: ['curated_lists'] });
  };

  const handleTogglePublished = async (item: CuratedList) => {
    if (item.is_fallback) {
      toast.info('فهرست پیش‌فرض برای ویرایش ابتدا باید در دیتابیس ذخیره شود.');
      return;
    }
    setBusyId(item.id);
    try {
      await updateCuratedList(item.id, { is_published: !item.is_published });
      toast.success(
        !item.is_published
          ? `فهرست «${item.title}» منتشر شد.`
          : `فهرست «${item.title}» به پیش‌نویس منتقل شد.`
      );
      refreshLists();
    } catch (err) {
      toast.error(extractErrorMessage(err, 'خطا در تغییر وضعیت انتشار فهرست'));
    } finally {
      setBusyId(null);
    }
  };

  const handleToggleFeatured = async (item: CuratedList) => {
    if (item.is_fallback) {
      toast.info('فهرست پیش‌فرض برای ویرایش ابتدا باید در دیتابیس ذخیره شود.');
      return;
    }
    setBusyId(item.id);
    try {
      await updateCuratedList(item.id, { is_featured: !item.is_featured });
      toast.success(
        !item.is_featured
          ? `فهرست «${item.title}» ویژه شد.`
          : `وضعیت ویژه از «${item.title}» برداشته شد.`
      );
      refreshLists();
    } catch (err) {
      toast.error(extractErrorMessage(err, 'خطا در تغییر وضعیت ویژه'));
    } finally {
      setBusyId(null);
    }
  };

  const handleMoveOrder = async (item: CuratedList, direction: 'up' | 'down') => {
    if (item.is_fallback) return;
    const realLists = sortedLists.filter((l) => !l.is_fallback);
    const idx = realLists.findIndex((l) => l.id === item.id);
    const swapIdx = direction === 'up' ? idx - 1 : idx + 1;
    if (idx === -1 || swapIdx < 0 || swapIdx >= realLists.length) return;

    const neighbor = realLists[swapIdx];
    const orderA = item.display_order === neighbor.display_order
      ? direction === 'up'
        ? neighbor.display_order - 1
        : neighbor.display_order + 1
      : neighbor.display_order;
    const orderB = item.display_order;

    setBusyId(item.id);
    try {
      await Promise.all([
        updateCuratedList(item.id, { display_order: orderA }),
        updateCuratedList(neighbor.id, { display_order: orderB }),
      ]);
      refreshLists();
    } catch (err) {
      toast.error(extractErrorMessage(err, 'خطا در تغییر ترتیب نمایش'));
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (item: CuratedList) => {
    setBusyId(item.id);
    try {
      await deleteCuratedList(item.id);
      toast.success(`فهرست «${item.title}» حذف شد.`);
      setConfirmDeleteId(null);
      refreshLists();
    } catch (err) {
      toast.error(extractErrorMessage(err, 'خطا در حذف فهرست'));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col md:flex-row md:items-center gap-3">
        <div className="relative flex-1 min-w-0">
          <Search
            className="w-4 h-4 text-ink-muted absolute start-3 top-1/2 -translate-y-1/2 pointer-events-none"
            strokeWidth={1.75}
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="جست‌وجو در عنوان، نشانی یا دستهٔ فهرست…"
            aria-label="جست‌وجو در فهرست‌های برگزیده"
            className="w-full min-h-[40px] ps-9 pe-3 py-1.5 rounded-lg border border-border-strong bg-canvas text-sm text-ink placeholder:text-ink-muted focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/25"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0 max-w-full">
          <div
            className="flex items-center gap-1 p-1 bg-subtle rounded-lg max-w-full overflow-x-auto"
            role="group"
            aria-label="فیلتر وضعیت فهرست‌ها"
          >
            {STATUS_FILTER_ITEMS.map((item) => {
              const active = statusFilter === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setStatusFilter(item.key)}
                  className={`min-h-[40px] px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    active ? 'bg-surface text-ink font-semibold shadow-sm' : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => {
              setEditingList(null);
              setEditorOpen(true);
            }}
            className="min-h-[40px] px-4 py-1.5 rounded-lg bg-accent hover:bg-accent-hover text-accent-fg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4" strokeWidth={2} aria-hidden="true" />
            <span>فهرست جدید</span>
          </button>
        </div>
      </div>

      {listsQuery.isLoading ? (
        <div role="status" aria-live="polite" className="divide-y divide-border border border-border rounded-xl bg-surface overflow-hidden">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="p-4 space-y-2">
              <div className="h-4 w-48 rounded bg-subtle animate-pulse" />
              <div className="h-3 w-72 rounded bg-subtle animate-pulse" />
            </div>
          ))}
          <span className="sr-only">در حال بارگذاری فهرست‌های برگزیده…</span>
        </div>
      ) : listsQuery.isError ? (
        <div role="alert" className="border border-border rounded-xl p-6 text-center space-y-3">
          <p className="text-sm font-medium text-danger">خطا در دریافت فهرست‌های برگزیده.</p>
          <button
            type="button"
            onClick={() => void listsQuery.refetch()}
            className="inline-flex items-center gap-1.5 min-h-[40px] px-4 py-2 rounded-lg border border-border-strong bg-surface text-xs font-semibold text-ink hover:border-accent hover:text-accent cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>تلاش مجدد</span>
          </button>
        </div>
      ) : filteredLists.length === 0 ? (
        <div className="text-center py-10 px-4 text-sm text-ink-muted border border-dashed border-border-strong rounded-xl">
          فهرستی مطابق فیلتر فعلی وجود ندارد.
        </div>
      ) : (
        <div className="divide-y divide-border border border-border rounded-xl bg-surface overflow-hidden">
          {filteredLists.map((item) => {
            const isBusy = busyId === item.id;
            const isConfirmingDelete = confirmDeleteId === item.id;
            const realLists = sortedLists.filter((l) => !l.is_fallback);
            const realIdx = realLists.findIndex((l) => l.id === item.id);

            return (
              <article key={item.id} className="p-4 space-y-2.5 hover:bg-subtle/30 transition-colors">
                <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-2">
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                      <span
                        className={`text-xs font-semibold shrink-0 ${
                          item.is_published ? 'text-success' : 'text-warning'
                        }`}
                      >
                        {item.is_published ? 'منتشرشده' : 'پیش‌نویس'}
                      </span>
                      {item.is_featured && (
                        <>
                          <span aria-hidden="true" className="text-border-strong text-xs">·</span>
                          <span className="text-xs font-semibold text-accent shrink-0">ویژه</span>
                        </>
                      )}
                      <span aria-hidden="true" className="text-border-strong text-xs">·</span>
                      <h3 className="text-sm sm:text-[15px] font-bold text-ink break-words">
                        <bdi>{item.title}</bdi>
                      </h3>
                    </div>

                    <p className="text-xs text-ink-muted tabular-nums">
                      <span>{getCuratedListCategoryLabel(item.category)}</span>
                      <span aria-hidden="true" className="mx-1.5 text-border-strong">·</span>
                      <span>{item.list_type === 'dynamic' ? 'فهرست پویا' : 'ویراستاری دستی'}</span>
                      <span aria-hidden="true" className="mx-1.5 text-border-strong">·</span>
                      <span>{formatPersianNumber(item.item_count ?? 0)} اثر</span>
                      <span aria-hidden="true" className="mx-1.5 text-border-strong">·</span>
                      <span>ترتیب {formatPersianNumber(item.display_order)}</span>
                    </p>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      disabled={isBusy || item.is_fallback || realIdx <= 0}
                      onClick={() => handleMoveOrder(item, 'up')}
                      title="انتقال به بالا"
                      aria-label={`انتقال «${item.title}» به بالا`}
                      className="w-10 h-10 inline-flex items-center justify-center rounded-lg border border-border bg-surface text-ink-muted hover:text-ink hover:border-border-strong disabled:opacity-40 cursor-pointer"
                    >
                      <ArrowUp className="w-4 h-4" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      disabled={isBusy || item.is_fallback || realIdx === -1 || realIdx >= realLists.length - 1}
                      onClick={() => handleMoveOrder(item, 'down')}
                      title="انتقال به پایین"
                      aria-label={`انتقال «${item.title}» به پایین`}
                      className="w-10 h-10 inline-flex items-center justify-center rounded-lg border border-border bg-surface text-ink-muted hover:text-ink hover:border-border-strong disabled:opacity-40 cursor-pointer"
                    >
                      <ArrowDown className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5 text-xs">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={isBusy || item.is_fallback}
                      onClick={() => handleTogglePublished(item)}
                      className="min-h-[40px] px-3 py-1.5 rounded-lg border border-border bg-surface text-ink hover:border-accent hover:text-accent disabled:opacity-50 inline-flex items-center gap-1.5 font-medium cursor-pointer"
                    >
                      {item.is_published ? (
                        <>
                          <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>پیش‌نویس کردن</span>
                        </>
                      ) : (
                        <>
                          <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>انتشار</span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      disabled={isBusy || item.is_fallback}
                      onClick={() => handleToggleFeatured(item)}
                      className={`min-h-[40px] px-3 py-1.5 rounded-lg border disabled:opacity-50 inline-flex items-center gap-1.5 font-medium cursor-pointer ${
                        item.is_featured
                          ? 'border-accent/40 bg-accent-soft/40 text-accent'
                          : 'border-border bg-surface text-ink-muted hover:text-ink hover:border-border-strong'
                      }`}
                    >
                      <Star className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{item.is_featured ? 'حذف از ویژه' : 'ویژه کردن'}</span>
                    </button>

                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => {
                        setEditingList(item);
                        setEditorOpen(true);
                      }}
                      className="min-h-[40px] px-3 py-1.5 rounded-lg border border-border bg-surface text-ink hover:border-accent hover:text-accent inline-flex items-center gap-1.5 font-medium cursor-pointer"
                    >
                      <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>ویرایش</span>
                    </button>

                    {!item.is_fallback && (
                      isConfirmingDelete ? (
                        <span className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleDelete(item)}
                            className="min-h-[40px] px-3 py-1.5 rounded-lg bg-danger text-accent-fg font-semibold disabled:opacity-50 cursor-pointer"
                          >
                            تأیید حذف
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => setConfirmDeleteId(null)}
                            className="min-h-[40px] px-3 py-1.5 text-ink-muted hover:text-ink cursor-pointer"
                          >
                            انصراف
                          </button>
                        </span>
                      ) : (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => setConfirmDeleteId(item.id)}
                          className="min-h-[40px] px-3 py-1.5 rounded-lg text-danger hover:bg-danger-soft inline-flex items-center gap-1 font-medium cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>حذف</span>
                        </button>
                      )
                    )}
                  </div>

                  <Link
                    to={`/lists/${item.slug}`}
                    className="min-h-[40px] px-2 text-accent font-medium hover:underline inline-flex items-center gap-1 whitespace-nowrap"
                  >
                    <span>باز کردن صفحه</span>
                    <ExternalLink className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
                  </Link>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {editorOpen && (
        <CuratedListEditorModal
          existingList={editingList}
          userId={userId}
          onClose={() => {
            setEditorOpen(false);
            setEditingList(null);
          }}
          onSaved={() => {
            setEditorOpen(false);
            setEditingList(null);
            refreshLists();
          }}
        />
      )}
    </div>
  );
}
