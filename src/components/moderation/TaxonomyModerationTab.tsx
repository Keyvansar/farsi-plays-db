import React, { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import {
  Check,
  GitMerge,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Tag,
  Trash2,
  X,
} from 'lucide-react';
import {
  TAXONOMY_CATEGORY_OPTIONS,
  getTaxonomyCategoryLabel,
  type TaxonomyCategory,
} from '../../constants/editionConstants';
import {
  deleteTaxonomyTag,
  fetchTaxonomyForModeration,
  isTaxonomyMigrationMissingError,
  mergeTaxonomyTags,
  upsertTaxonomyTag,
  type ModerationTaxonomyTag,
} from './taxonomyActions';
import { formatPersianNumber } from '../../utils/bilingual';
import { matchesFarsiSearch } from '../../utils/textUtils';
import { invalidateCatalogQueries } from '../../utils/cacheInvalidation';

const TAXONOMY_MOD_QUERY_KEY = ['taxonomy_moderation'];

export default function TaxonomyModerationTab() {
  const queryClient = useQueryClient();

  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'all' | TaxonomyCategory>('all');
  const [approvedFilter, setApprovedFilter] = useState<'all' | 'pending' | 'approved'>('all');

  // Create new standard tag form state
  const [newLabel, setNewLabel] = useState('');
  const [newCategory, setNewCategory] = useState<TaxonomyCategory>('genre');

  // Inline edit state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editLabel, setEditLabel] = useState('');
  const [editCategory, setEditCategory] = useState<TaxonomyCategory>('genre');
  const [editApproved, setEditApproved] = useState(true);

  // Inline merge state
  const [mergingSourceId, setMergingSourceId] = useState<string | null>(null);
  const [mergeTargetId, setMergeTargetId] = useState('');
  const [mergeTargetSearch, setMergeTargetSearch] = useState('');

  // Inline delete confirm state
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const {
    data: allTags = [],
    isLoading,
    isError,
    error,
    refetch,
  } = useQuery<ModerationTaxonomyTag[]>({
    queryKey: TAXONOMY_MOD_QUERY_KEY,
    queryFn: () => fetchTaxonomyForModeration({ search: '', category: 'all', approvedFilter: 'all' }),
    retry: (count, err) => !isTaxonomyMigrationMissingError(err) && count < 1,
  });

  const invalidateTaxonomy = () => {
    queryClient.invalidateQueries({ queryKey: TAXONOMY_MOD_QUERY_KEY });
    queryClient.invalidateQueries({ queryKey: ['approved_taxonomy_tags'] });
    invalidateCatalogQueries(queryClient);
  };

  const upsertMutation = useMutation({
    mutationFn: upsertTaxonomyTag,
    onSuccess: (res, variables) => {
      if (!res.success) {
        toast.error(res.error || 'ذخیرهٔ برچسب ناموفق بود.');
        return;
      }
      if (!variables.id) {
        toast.success(`برچسب استاندارد «${res.label_fa || variables.label_fa}» افزوده شد.`);
        setNewLabel('');
      } else {
        toast.success(`برچسب «${res.label_fa || variables.label_fa}» به‌روزرسانی شد.`);
        setEditingId(null);
      }
      invalidateTaxonomy();
    },
    onError: () => {
      toast.error('خطا در ارتباط با سرور هنگام ذخیرهٔ برچسب.');
    },
  });

  const mergeMutation = useMutation({
    mutationFn: ({ sourceId, targetId }: { sourceId: string; targetId: string }) =>
      mergeTaxonomyTags(sourceId, targetId),
    onSuccess: (res) => {
      if (!res.success) {
        toast.error(res.error || 'ادغام برچسب‌ها ناموفق بود.');
        return;
      }
      toast.success(
        `برچسب با موفقیت در «${res.target_label_fa || ''}» ادغام شد (${formatPersianNumber(res.moved_editions ?? 0)} پیوند اثر منتقل شد).`
      );
      setMergingSourceId(null);
      setMergeTargetId('');
      setMergeTargetSearch('');
      invalidateTaxonomy();
    },
    onError: () => {
      toast.error('خطا در ادغام برچسب‌ها.');
    },
  });

  const deleteMutation = useMutation({
    mutationFn: deleteTaxonomyTag,
    onSuccess: (res) => {
      if (!res.success) {
        toast.error(res.error || 'حذف برچسب ناموفق بود.');
        return;
      }
      toast.success('برچسب حذف شد.');
      setConfirmDeleteId(null);
      invalidateTaxonomy();
    },
    onError: () => {
      toast.error('خطا در حذف برچسب.');
    },
  });

  const summary = useMemo(() => {
    let approved = 0;
    let pending = 0;
    let uncategorized = 0;
    for (const tag of allTags) {
      if (tag.is_approved) approved += 1;
      else pending += 1;
      if (tag.category === 'user_tag') uncategorized += 1;
    }
    return { total: allTags.length, approved, pending, uncategorized };
  }, [allTags]);

  const filteredTags = useMemo(() => {
    const queryRaw = search.trim();
    return allTags.filter((tag) => {
      if (categoryFilter !== 'all' && tag.category !== categoryFilter) return false;
      if (approvedFilter === 'approved' && !tag.is_approved) return false;
      if (approvedFilter === 'pending' && tag.is_approved) return false;
      if (queryRaw && !matchesFarsiSearch(tag.label_fa, queryRaw)) {
        return false;
      }
      return true;
    });
  }, [allTags, search, categoryFilter, approvedFilter]);

  const mergeCandidates = useMemo(() => {
    if (!mergingSourceId) return [];
    const queryRaw = mergeTargetSearch.trim();
    return allTags.filter((t) => {
      if (t.id === mergingSourceId) return false;
      if (queryRaw && !matchesFarsiSearch(t.label_fa, queryRaw)) {
        return false;
      }
      return true;
    });
  }, [allTags, mergingSourceId, mergeTargetSearch]);

  const startEditing = (tag: ModerationTaxonomyTag) => {
    setMergingSourceId(null);
    setConfirmDeleteId(null);
    setEditingId(tag.id);
    setEditLabel(tag.label_fa);
    setEditCategory(tag.category);
    setEditApproved(tag.is_approved);
  };

  const startMerging = (tag: ModerationTaxonomyTag) => {
    setEditingId(null);
    setConfirmDeleteId(null);
    setMergingSourceId(tag.id);
    setMergeTargetId('');
    setMergeTargetSearch('');
  };

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newLabel.trim()) return;
    upsertMutation.mutate({
      label_fa: newLabel,
      category: newCategory,
      is_approved: true,
    });
  };

  if (isLoading) {
    return (
      <div role="status" aria-live="polite" className="text-center py-12 text-ink-muted">
        در حال بارگذاری فهرست برچسب‌ها…
      </div>
    );
  }

  if (isError) {
    if (isTaxonomyMigrationMissingError(error)) {
      return (
        <div className="p-5 rounded-xl bg-subtle dark:bg-canvas/55 border border-border text-xs text-ink-muted text-center">
          ابزار مدیریت و استانداردسازی برچسب‌ها پس از اعمال مایگریشن جدید پایگاه داده (`20261217020000`) فعال می‌شود.
        </div>
      );
    }
    return (
      <div role="alert" className="p-6 rounded-xl border border-danger/30 dark:border-danger/45 bg-danger-soft text-center space-y-3">
        <p className="text-sm text-danger font-medium">خطا در دریافت فهرست برچسب‌ها.</p>
        <button
          type="button"
          onClick={() => refetch()}
          className="inline-flex items-center gap-2 min-h-[44px] sm:min-h-[38px] px-4 py-1.5 rounded-lg bg-accent text-accent-fg text-xs font-semibold cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
          <span>تلاش مجدد</span>
        </button>
      </div>
    );
  }

  const isBusy = upsertMutation.isPending || mergeMutation.isPending || deleteMutation.isPending;

  return (
    <section className="space-y-5" aria-label="مدیریت و استانداردسازی برچسب‌ها">
      {/* Compact archival summary strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-px bg-border rounded-xl border border-border overflow-hidden">
        <div className="bg-surface p-3.5">
          <div className="text-xs text-ink-muted">کل برچسب‌ها</div>
          <div className="mt-1 text-xl font-bold text-ink tabular-nums">
            {formatPersianNumber(summary.total)}
          </div>
        </div>
        <div className="bg-surface p-3.5">
          <div className="text-xs text-ink-muted">استاندارد و تأییدشده</div>
          <div className="mt-1 text-xl font-bold text-success tabular-nums">
            {formatPersianNumber(summary.approved)}
          </div>
        </div>
        <div className="bg-surface p-3.5">
          <div className="text-xs text-ink-muted">در انتظار تأیید</div>
          <div className="mt-1 text-xl font-bold text-warning tabular-nums">
            {formatPersianNumber(summary.pending)}
          </div>
        </div>
        <div className="bg-surface p-3.5">
          <div className="text-xs text-ink-muted">نیازمند دسته‌بندی</div>
          <div className="mt-1 text-xl font-bold text-accent tabular-nums">
            {formatPersianNumber(summary.uncategorized)}
          </div>
        </div>
      </div>

      {/* Add new standardized tag */}
      <form
        onSubmit={handleCreateSubmit}
        className="rounded-xl border border-border bg-subtle dark:bg-canvas/55 p-4 space-y-3"
      >
        <div className="flex items-center gap-2 text-sm font-bold text-ink">
          <Tag className="w-4 h-4 text-accent" strokeWidth={1.75} aria-hidden="true" />
          <span>افزودن برچسب استاندارد جدید</span>
        </div>
        <div className="flex flex-col sm:flex-row gap-2.5">
          <input
            type="text"
            value={newLabel}
            onChange={(e) => setNewLabel(e.target.value)}
            placeholder="عنوان استاندارد برچسب (مثلاً: ناتورالیسم، تئاتر مستند...)"
            aria-label="عنوان برچسب جدید"
            maxLength={80}
            className="flex-1 min-h-[44px] sm:min-h-[40px] px-3 py-2 rounded-lg border border-border-strong bg-surface dark:bg-canvas/65 text-sm text-ink placeholder:text-ink-muted focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/25"
          />
          <select
            value={newCategory}
            onChange={(e) => setNewCategory(e.target.value as TaxonomyCategory)}
            aria-label="دستهٔ برچسب جدید"
            className="min-h-[44px] sm:min-h-[40px] px-3 py-2 rounded-lg border border-border-strong bg-surface dark:bg-canvas/65 text-sm text-ink focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/25"
          >
            {TAXONOMY_CATEGORY_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
          <button
            type="submit"
            disabled={isBusy || !newLabel.trim()}
            className="min-h-[44px] sm:min-h-[40px] px-4 py-2 rounded-lg bg-accent hover:bg-accent-hover text-accent-fg text-sm font-semibold disabled:opacity-50 inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" strokeWidth={2} aria-hidden="true" />
            <span>افزودن</span>
          </button>
        </div>
      </form>

      {/* Filters bar */}
      <div className="flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between border-b border-border pb-4">
        <div className="relative flex-1 min-w-[200px]">
          <Search
            className="w-4 h-4 text-ink-muted absolute start-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="جست‌وجو در عنوان برچسب‌ها..."
            aria-label="جست‌وجو در برچسب‌ها"
            className="w-full min-h-[44px] sm:min-h-[40px] ps-9 pe-3 py-2 rounded-lg border border-border-strong bg-surface dark:bg-canvas/65 text-sm text-ink placeholder:text-ink-muted focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/25"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value as 'all' | TaxonomyCategory)}
            aria-label="فیلتر بر اساس دسته‌بندی"
            className="min-h-[44px] sm:min-h-[40px] px-3 py-2 rounded-lg border border-border-strong bg-surface dark:bg-canvas/65 text-xs font-medium text-ink focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/25"
          >
            <option value="all">همه دسته‌ها</option>
            {TAXONOMY_CATEGORY_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>

          <div className="inline-flex max-w-full overflow-x-auto rounded-lg border border-border-strong bg-subtle dark:bg-canvas/75 p-0.5">
            {(
              [
                { key: 'all', label: 'همه' },
                { key: 'pending', label: 'در انتظار تأیید' },
                { key: 'approved', label: 'تأییدشده' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.key}
                type="button"
                onClick={() => setApprovedFilter(opt.key)}
                className={`min-h-[40px] sm:min-h-[34px] px-3 py-1 rounded-md text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  approvedFilter === opt.key
                    ? 'bg-accent text-accent-fg'
                    : 'text-ink-muted hover:text-ink'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Tag rows */}
      {filteredTags.length === 0 ? (
        <div className="text-center py-10 text-sm text-ink-muted border border-dashed border-border-strong rounded-xl">
          برچسبی با فیلترهای انتخاب‌شده یافت نشد.
        </div>
      ) : (
        <div className="divide-y divide-border border border-border rounded-xl bg-surface overflow-hidden">
          {filteredTags.map((tag) => {
            const isEditing = editingId === tag.id;
            const isMerging = mergingSourceId === tag.id;
            const isConfirmingDelete = confirmDeleteId === tag.id;

            return (
              <div key={tag.id} className="p-3.5 sm:p-4 space-y-3">
                {isEditing ? (
                  <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
                    <input
                      type="text"
                      value={editLabel}
                      onChange={(e) => setEditLabel(e.target.value)}
                      aria-label="ویرایش عنوان برچسب"
                      maxLength={80}
                      className="flex-1 min-h-[44px] sm:min-h-[38px] px-3 py-1.5 rounded-lg border border-border-strong bg-subtle dark:bg-canvas/65 text-sm text-ink focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/25"
                    />
                    <select
                      value={editCategory}
                      onChange={(e) => setEditCategory(e.target.value as TaxonomyCategory)}
                      aria-label="ویرایش دستهٔ برچسب"
                      className="min-h-[44px] sm:min-h-[38px] px-2.5 py-1.5 rounded-lg border border-border-strong bg-subtle dark:bg-canvas/65 text-xs text-ink focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/25"
                    >
                      {TAXONOMY_CATEGORY_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                    <label className="inline-flex items-center gap-1.5 min-h-[44px] sm:min-h-0 text-xs text-ink cursor-pointer px-1">
                      <input
                        type="checkbox"
                        checked={editApproved}
                        onChange={(e) => setEditApproved(e.target.checked)}
                        className="accent-accent"
                      />
                      <span>تأییدشده</span>
                    </label>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={isBusy || !editLabel.trim()}
                        onClick={() =>
                          upsertMutation.mutate({
                            id: tag.id,
                            label_fa: editLabel,
                            category: editCategory,
                            is_approved: editApproved,
                          })
                        }
                        className="min-h-[44px] sm:min-h-[36px] px-3 py-1.5 rounded-lg bg-accent text-accent-fg text-xs font-semibold disabled:opacity-50 inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Check className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>ذخیره</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="min-h-[44px] sm:min-h-[36px] px-3 py-1.5 rounded-lg border border-border-strong bg-surface dark:bg-elevated text-xs text-ink-muted hover:text-ink cursor-pointer"
                      >
                        انصراف
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        <span className="text-sm font-bold text-ink min-w-0 [overflow-wrap:anywhere]">{tag.label_fa}</span>
                        <span className="text-ink-muted" aria-hidden="true">·</span>
                        <span className="text-xs text-ink-muted">
                          {getTaxonomyCategoryLabel(tag.category)}
                        </span>
                        <span className="text-ink-muted" aria-hidden="true">·</span>
                        <span
                          className={`text-xs font-semibold ${
                            tag.is_approved ? 'text-success' : 'text-warning'
                          }`}
                        >
                          {tag.is_approved ? 'تأییدشده' : 'در انتظار تأیید'}
                        </span>
                      </div>
                      <p className="text-xs text-ink-muted tabular-nums">
                        {formatPersianNumber(tag.edition_count)} اثر متصل
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      {!tag.is_approved && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() =>
                            upsertMutation.mutate({
                              id: tag.id,
                              label_fa: tag.label_fa,
                              category: tag.category,
                              is_approved: true,
                            })
                          }
                          className="min-h-[44px] sm:min-h-[34px] px-3 py-1 rounded-lg bg-success text-accent-fg text-xs font-semibold hover:opacity-90 disabled:opacity-50 inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Check className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>تأیید</span>
                        </button>
                      )}

                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => startEditing(tag)}
                        className="min-h-[44px] sm:min-h-[34px] px-2.5 py-1 rounded-lg border border-border-strong bg-subtle dark:bg-elevated text-ink text-xs font-medium hover:border-accent hover:text-accent disabled:opacity-50 inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>ویرایش</span>
                      </button>

                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => (isMerging ? setMergingSourceId(null) : startMerging(tag))}
                        className={`min-h-[44px] sm:min-h-[34px] px-2.5 py-1 rounded-lg border text-xs font-medium disabled:opacity-50 inline-flex items-center gap-1 cursor-pointer ${
                          isMerging
                            ? 'border-accent bg-accent-soft text-accent'
                            : 'border-border-strong bg-subtle dark:bg-elevated text-ink hover:border-accent hover:text-accent'
                        }`}
                      >
                        <GitMerge className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>ادغام</span>
                      </button>

                      {isConfirmingDelete ? (
                        <div className="flex flex-wrap items-center gap-1.5 ps-1">
                          <span className="text-xs text-danger font-medium tabular-nums">
                            حذف ({formatPersianNumber(tag.edition_count)} اثر جدا می‌شود)؟
                          </span>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => deleteMutation.mutate(tag.id)}
                            className="min-h-[44px] sm:min-h-[32px] px-2.5 py-1 rounded-lg bg-danger text-accent-fg text-xs font-bold cursor-pointer"
                          >
                            بله، حذف شود
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="min-h-[44px] sm:min-h-[32px] px-2.5 py-1 rounded-lg border border-border-strong bg-surface dark:bg-elevated text-xs text-ink-muted hover:text-ink cursor-pointer"
                          >
                            انصراف
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => {
                            setEditingId(null);
                            setMergingSourceId(null);
                            setConfirmDeleteId(tag.id);
                          }}
                          className="min-h-[44px] sm:min-h-[34px] px-2.5 py-1 rounded-lg border border-danger/30 dark:border-danger/45 bg-surface dark:bg-elevated text-danger text-xs font-medium hover:bg-danger-soft disabled:opacity-50 inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>حذف</span>
                        </button>
                      )}
                    </div>
                  </div>
                )}

                {/* Inline merge panel */}
                {isMerging && (
                  <div className="rounded-lg border border-accent/30 dark:border-accent/45 bg-accent-soft/40 p-3 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-bold text-accent">
                        ادغام «{tag.label_fa}» در یک برچسب استاندارد دیگر
                      </p>
                      <button
                        type="button"
                        onClick={() => setMergingSourceId(null)}
                        aria-label="بستن بخش ادغام"
                        className="min-w-[44px] min-h-[44px] sm:min-w-[32px] sm:min-h-[32px] inline-flex items-center justify-center rounded-lg text-ink-muted hover:text-ink hover:bg-surface/60 dark:hover:bg-elevated/60 cursor-pointer"
                      >
                        <X className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </div>
                    <p className="text-xs text-ink-muted leading-relaxed tabular-nums">
                      همهٔ {formatPersianNumber(tag.edition_count)} اثر متصل به «{tag.label_fa}» به برچسب مقصد منتقل و این برچسب حذف می‌شود.
                    </p>
                    <div className="flex flex-col sm:flex-row gap-2">
                      <input
                        type="text"
                        value={mergeTargetSearch}
                        onChange={(e) => {
                          setMergeTargetSearch(e.target.value);
                          setMergeTargetId('');
                        }}
                        placeholder="فیلتر برچسب مقصد..."
                        aria-label="جست‌وجوی برچسب مقصد برای ادغام"
                        className="sm:w-48 min-h-[44px] sm:min-h-[38px] px-3 py-1.5 rounded-lg border border-border-strong bg-surface dark:bg-canvas/65 text-xs text-ink placeholder:text-ink-muted focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/25"
                      />
                      <select
                        value={mergeTargetId}
                        onChange={(e) => setMergeTargetId(e.target.value)}
                        aria-label="انتخاب برچسب مقصد"
                        className="flex-1 min-h-[44px] sm:min-h-[38px] px-3 py-1.5 rounded-lg border border-border-strong bg-surface dark:bg-canvas/65 text-xs text-ink focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/25"
                      >
                        <option value="">انتخاب برچسب مقصد…</option>
                        {mergeCandidates.map((cand) => (
                          <option key={cand.id} value={cand.id}>
                            {cand.label_fa} ({getTaxonomyCategoryLabel(cand.category)} · {formatPersianNumber(cand.edition_count)} اثر)
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        disabled={isBusy || !mergeTargetId}
                        onClick={() =>
                          mergeMutation.mutate({ sourceId: tag.id, targetId: mergeTargetId })
                        }
                        className="min-h-[44px] sm:min-h-[38px] px-4 py-1.5 rounded-lg bg-accent text-accent-fg text-xs font-bold hover:bg-accent-hover disabled:opacity-50 inline-flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <GitMerge className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>تأیید ادغام</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
