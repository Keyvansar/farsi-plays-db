import React, { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ArrowDown, ArrowUp, Plus, Search, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { useDebouncedValue } from '../../hooks/useDebouncedValue';
import { defaultFilters, fetchSearchResults } from '../../hooks/useSearch';
import {
  addCuratedListItem,
  removeCuratedListItem,
  swapCuratedListItemPositions,
  updateCuratedListItemNote,
  type CuratedList,
  type CuratedListItem,
} from '../../utils/curatedLists';
import { formatPersianNumber } from '../../utils/bilingual';
import { joinNamesFromArray } from '../../utils/textUtils';
import PlayCard from '../search/PlayCard';
import type { Edition, UserLibraryEntry, Work } from '../../types';

interface CuratedListEditorialSectionProps {
  list: CuratedList;
  editorialItems: CuratedListItem[];
  canEditEditorialItems: boolean;
  userId?: string;
  libraryEntryMap: Map<string, UserLibraryEntry>;
  onOpenEdition: (edition: Edition) => void;
  onOpenEditionId: (editionId: string) => void;
  onCompareWork: (work: Work, currentEditionId: string) => void;
  onOpenLibrary?: (edition: Edition) => void;
  onDataMutated: () => void;
}

export default function CuratedListEditorialSection({
  list,
  editorialItems,
  canEditEditorialItems,
  userId,
  libraryEntryMap,
  onOpenEdition,
  onOpenEditionId,
  onCompareWork,
  onOpenLibrary,
  onDataMutated,
}: CuratedListEditorialSectionProps) {
  const [addSearchTerm, setAddSearchTerm] = useState('');
  const debouncedAddSearch = useDebouncedValue(addSearchTerm, 300);
  const [addingEditionId, setAddingEditionId] = useState<string | null>(null);
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [noteDraft, setNoteDraft] = useState('');
  const [savingNote, setSavingNote] = useState(false);

  const existingEditionIds = useMemo(
    () => new Set(editorialItems.map((it) => it.edition_id)),
    [editorialItems]
  );

  const addCandidatesQuery = useQuery({
    queryKey: ['curated_list_add_candidates', debouncedAddSearch],
    queryFn: () =>
      fetchSearchResults({
        searchTerm: debouncedAddSearch.trim(),
        searchScope: 'title',
        filters: defaultFilters,
        page: 1,
        pageSize: 8,
        sortBy: 'newest',
        groupByWork: false,
      }),
    enabled: canEditEditorialItems && debouncedAddSearch.trim().length >= 2,
    staleTime: 30 * 1000,
  });

  const handleAddEditorialItem = async (edition: Edition) => {
    if (list.is_fallback) return;
    setAddingEditionId(edition.id);
    try {
      const nextPos =
        editorialItems.length > 0
          ? Math.max(...editorialItems.map((it) => it.position)) + 1
          : 1;
      await addCuratedListItem({
        listId: list.id,
        editionId: edition.id,
        position: nextPos,
        userId,
      });
      toast.success(`«${edition.title_fa}» به فهرست اضافه شد.`);
      setAddSearchTerm('');
      onDataMutated();
    } catch {
      toast.error('افزودن اثر به فهرست با خطا مواجه شد.');
    } finally {
      setAddingEditionId(null);
    }
  };

  const handleRemoveEditorialItem = async (item: CuratedListItem) => {
    try {
      await removeCuratedListItem(item.id);
      toast.success('اثر از فهرست حذف شد.');
      onDataMutated();
    } catch {
      toast.error('حذف اثر از فهرست با خطا مواجه شد.');
    }
  };

  const handleMoveEditorialItem = async (index: number, direction: -1 | 1) => {
    const targetIdx = index + direction;
    if (targetIdx < 0 || targetIdx >= editorialItems.length) return;
    const current = editorialItems[index];
    const neighbor = editorialItems[targetIdx];
    try {
      await swapCuratedListItemPositions(
        { id: current.id, position: current.position },
        { id: neighbor.id, position: neighbor.position }
      );
      onDataMutated();
    } catch {
      toast.error('تغییر ترتیب آثار با خطا مواجه شد.');
    }
  };

  const handleSaveNote = async (itemId: string) => {
    setSavingNote(true);
    try {
      await updateCuratedListItemNote(itemId, noteDraft);
      setEditingNoteId(null);
      setNoteDraft('');
      toast.success('یادداشت ویراستار ذخیره شد.');
      onDataMutated();
    } catch {
      toast.error('ذخیرهٔ یادداشت با خطا مواجه شد.');
    } finally {
      setSavingNote(false);
    }
  };

  return (
    <>
      {canEditEditorialItems && (
        <section
          aria-label="افزودن اثر به فهرست ویراستاری‌شده"
          className="p-4 rounded-2xl border border-dashed border-accent/40 dark:border-accent/50 bg-accent-soft/25 dark:bg-accent-soft/45 space-y-3"
        >
          <div className="flex items-center gap-2 text-xs font-bold text-ink">
            <Plus className="w-4 h-4 text-accent" aria-hidden="true" />
            <span>افزودن نمایشنامه به این فهرست</span>
          </div>

          <div className="relative">
            <Search
              className="w-4 h-4 text-ink-muted absolute start-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={addSearchTerm}
              onChange={(e) => setAddSearchTerm(e.target.value)}
              placeholder="عنوان نمایشنامه را بنویسید (حداقل ۲ حرف)…"
              className="w-full min-h-[44px] sm:min-h-[40px] ps-9 pe-3 py-2 rounded-xl border border-border-strong bg-surface dark:bg-canvas/70 text-sm text-ink focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/25"
            />
          </div>

          {debouncedAddSearch.trim().length >= 2 && (
            <div className="editorial-drawer-enter rounded-xl border border-border bg-surface divide-y divide-border overflow-hidden">
              {addCandidatesQuery.isPending ? (
                <p className="p-3 text-xs text-ink-muted">در حال جست‌وجو…</p>
              ) : (addCandidatesQuery.data?.results || []).length === 0 ? (
                <p className="p-3 text-xs text-ink-muted">اثری با این عنوان یافت نشد.</p>
              ) : (
                (addCandidatesQuery.data?.results || []).map((ed) => {
                  const alreadyInList = existingEditionIds.has(ed.id);
                  const playwrightLabel = joinNamesFromArray(ed.works?.playwright_fa || []);
                  return (
                    <div
                      key={ed.id}
                      className="p-2.5 sm:px-3.5 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <p className="text-xs sm:text-sm font-semibold text-ink truncate" title={ed.title_fa}>
                          {ed.title_fa}
                        </p>
                        <p className="text-xs text-ink-muted truncate" title={[playwrightLabel, ed.publisher].filter(Boolean).join(' · ') || undefined}>
                          {[playwrightLabel, ed.publisher].filter(Boolean).join(' · ') || '—'}
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={alreadyInList || addingEditionId === ed.id}
                        onClick={() => void handleAddEditorialItem(ed)}
                        className="inline-flex items-center gap-1 min-h-[44px] sm:min-h-[34px] px-3 py-1 rounded-lg bg-accent hover:bg-accent-hover text-accent-fg text-xs font-semibold transition-colors cursor-pointer shrink-0 disabled:opacity-45 disabled:cursor-not-allowed"
                      >
                        {alreadyInList ? 'موجود در فهرست' : addingEditionId === ed.id ? '…' : 'افزودن'}
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          )}
        </section>
      )}

      {editorialItems.length === 0 ? (
        <div className="p-10 rounded-2xl border border-border bg-surface text-center space-y-2">
          <p className="text-sm font-semibold text-ink">هنوز نمایشنامه‌ای به این فهرست اضافه نشده است.</p>
          {canEditEditorialItems && (
            <p className="text-xs text-ink-muted">
              از کادر جست‌وجوی بالا برای افزودن آثار و ثبت یادداشت ویراستار استفاده کنید.
            </p>
          )}
        </div>
      ) : (
        <ol key={list.slug} className="catalog-list-stage space-y-4">
          {editorialItems.map((item, idx) => (
            <li key={item.id} className="catalog-stagger-item space-y-2">
              <div className="flex items-center justify-between gap-2 px-1">
                <span className="text-xs font-bold text-ink-muted tabular-nums">
                  {formatPersianNumber(idx + 1)}.
                </span>

                {canEditEditorialItems && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => void handleMoveEditorialItem(idx, -1)}
                      aria-label="جابه‌جایی به بالا"
                      className="inline-flex items-center justify-center min-w-[44px] min-h-[44px] sm:min-w-[34px] sm:min-h-[34px] rounded-lg border border-border bg-surface dark:bg-elevated text-ink-muted hover:text-ink disabled:opacity-35 cursor-pointer"
                    >
                      <ArrowUp className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === editorialItems.length - 1}
                      onClick={() => void handleMoveEditorialItem(idx, 1)}
                      aria-label="جابه‌جایی به پایین"
                      className="inline-flex items-center justify-center min-w-[44px] min-h-[44px] sm:min-w-[34px] sm:min-h-[34px] rounded-lg border border-border bg-surface dark:bg-elevated text-ink-muted hover:text-ink disabled:opacity-35 cursor-pointer"
                    >
                      <ArrowDown className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingNoteId(item.id);
                        setNoteDraft(item.curator_note || '');
                      }}
                      className="inline-flex items-center min-h-[44px] sm:min-h-[34px] px-3 sm:px-2.5 py-1 rounded-lg border border-border bg-surface dark:bg-elevated text-xs font-medium text-ink-muted hover:text-ink cursor-pointer"
                    >
                      {item.curator_note ? 'ویرایش یادداشت' : 'افزودن یادداشت'}
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleRemoveEditorialItem(item)}
                      aria-label="حذف از فهرست"
                      className="inline-flex items-center justify-center min-w-[44px] min-h-[44px] sm:min-w-[34px] sm:min-h-[34px] rounded-lg border border-danger/30 dark:border-danger/45 bg-surface dark:bg-elevated text-danger hover:bg-danger-soft cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                )}
              </div>

              <PlayCard
                edition={item.edition}
                groupByWork={false}
                onClick={onOpenEdition}
                onOpenEditionId={onOpenEditionId}
                onCompareWork={onCompareWork}
                libraryEntry={userId ? libraryEntryMap.get(item.edition.id) || null : null}
                onOpenLibrary={onOpenLibrary}
              />

              {editingNoteId === item.id ? (
                <div className="editorial-drawer-enter p-3 rounded-xl border border-accent/35 dark:border-accent/50 bg-surface space-y-2">
                  <textarea
                    rows={2}
                    value={noteDraft}
                    onChange={(e) => setNoteDraft(e.target.value)}
                    placeholder="یادداشت کوتاه ویراستار دربارهٔ جایگاه این اثر در فهرست…"
                    className="w-full px-3 py-2 rounded-lg border border-border-strong bg-surface dark:bg-canvas/65 text-xs sm:text-sm text-ink focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/25"
                  />
                  <div className="flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingNoteId(null);
                        setNoteDraft('');
                      }}
                      className="min-h-[44px] sm:min-h-[36px] px-3 py-1.5 rounded-lg text-xs text-ink-muted hover:text-ink cursor-pointer"
                    >
                      انصراف
                    </button>
                    <button
                      type="button"
                      disabled={savingNote}
                      onClick={() => void handleSaveNote(item.id)}
                      className="min-h-[44px] sm:min-h-[36px] px-3.5 py-1.5 rounded-lg bg-accent text-accent-fg text-xs font-semibold hover:bg-accent-hover cursor-pointer disabled:opacity-50"
                    >
                      {savingNote ? 'در حال ذخیره…' : 'ذخیرهٔ یادداشت'}
                    </button>
                  </div>
                </div>
              ) : (
                item.curator_note && (
                  <blockquote className="px-4 py-2.5 rounded-xl bg-subtle/60 dark:bg-canvas/55 border border-border text-xs sm:text-sm text-ink-muted leading-relaxed">
                    <span className="font-semibold text-ink">یادداشت ویراستار: </span>
                    {item.curator_note}
                  </blockquote>
                )
              )}
            </li>
          ))}
        </ol>
      )}
    </>
  );
}
