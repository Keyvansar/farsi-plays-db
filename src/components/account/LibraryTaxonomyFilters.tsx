import React, { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Library, Pencil, Tag, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import {
  deletePersonalTag,
  deleteReadingList,
  updatePersonalTag,
  updateReadingList,
} from './accountActions';
import { PERSONAL_TAG_COLORS, getPersonalTagColorMeta } from './personalTagColors';
import { formatPersianNumber } from '../../utils/bilingual';
import { invalidateAccountQueries } from '../../utils/cacheInvalidation';
import { extractErrorMessage } from '../../utils/formErrorUtils';
import type { PersonalTagColor, UserPersonalTag, UserReadingList } from '../../types';

interface LibraryTaxonomyFiltersProps {
  lists: UserReadingList[];
  tags: UserPersonalTag[];
  activeListId: string | null;
  onSelectListId: (id: string | null) => void;
  activeTagId: string | null;
  onSelectTagId: (id: string | null) => void;
}

export default function LibraryTaxonomyFilters({
  lists,
  tags,
  activeListId,
  onSelectListId,
  activeTagId,
  onSelectTagId,
}: LibraryTaxonomyFiltersProps) {
  const queryClient = useQueryClient();

  const [editingList, setEditingList] = useState<UserReadingList | null>(null);
  const [editListName, setEditListName] = useState('');
  const [savingList, setSavingList] = useState(false);

  const [editingTag, setEditingTag] = useState<UserPersonalTag | null>(null);
  const [editTagName, setEditTagName] = useState('');
  const [editTagColor, setEditTagColor] = useState<PersonalTagColor>('accent');
  const [savingTag, setSavingTag] = useState(false);

  const handleRenameList = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingList || !editListName.trim()) return;
    setSavingList(true);
    try {
      await updateReadingList(editingList.id, editListName, editingList.description || undefined);
      setEditingList(null);
      setEditListName('');
      invalidateAccountQueries(queryClient);
      toast.success('نام دسته‌بندی به‌روزرسانی شد.');
    } catch (err) {
      toast.error(extractErrorMessage(err, 'خطا در ویرایش دسته‌بندی'));
    } finally {
      setSavingList(false);
    }
  };

  const handleDeleteList = async (list: UserReadingList) => {
    try {
      await deleteReadingList(list.id);
      if (activeListId === list.id) onSelectListId(null);
      invalidateAccountQueries(queryClient);
      toast.success(`دسته‌بندی «${list.name}» حذف شد.`);
    } catch (err) {
      toast.error(extractErrorMessage(err, 'خطا در حذف دسته‌بندی'));
    }
  };

  const handleUpdateTag = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingTag || !editTagName.replace(/^#+/, '').trim()) return;
    setSavingTag(true);
    try {
      await updatePersonalTag(editingTag.id, editTagName, editTagColor);
      setEditingTag(null);
      setEditTagName('');
      invalidateAccountQueries(queryClient);
      toast.success('برچسب شخصی به‌روزرسانی شد.');
    } catch (err) {
      toast.error(extractErrorMessage(err, 'خطا در ویرایش برچسب شخصی'));
    } finally {
      setSavingTag(false);
    }
  };

  const handleDeleteTag = async (tag: UserPersonalTag) => {
    try {
      await deletePersonalTag(tag.id);
      if (activeTagId === tag.id) onSelectTagId(null);
      invalidateAccountQueries(queryClient);
      toast.success(`برچسب «#${tag.name}» حذف شد.`);
    } catch (err) {
      toast.error(extractErrorMessage(err, 'خطا در حذف برچسب شخصی'));
    }
  };

  return (
    <>
      {lists.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-xs font-semibold text-ink-muted inline-flex items-center gap-1 me-1">
            <Library className="w-3.5 h-3.5 text-accent" strokeWidth={1.75} aria-hidden="true" />
            <span>دسته‌بندی‌ها:</span>
          </span>
          <button
            type="button"
            onClick={() => onSelectListId(null)}
            className={`min-h-[44px] sm:min-h-[34px] px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              activeListId === null
                ? 'bg-accent text-accent-fg'
                : 'bg-subtle dark:bg-elevated text-ink-muted hover:text-ink'
            }`}
          >
            همهٔ فهرست‌ها
          </button>
          {lists.map((list) => {
            const active = activeListId === list.id;
            return (
              <div key={list.id} className="inline-flex items-center gap-0.5 max-w-full min-w-0">
                <button
                  type="button"
                  title={list.name}
                  onClick={() => onSelectListId(active ? null : list.id)}
                  className={`min-h-[44px] sm:min-h-[34px] max-w-full sm:max-w-[240px] min-w-0 px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors cursor-pointer inline-flex items-center gap-1 tabular-nums ${
                    active
                      ? 'bg-accent text-accent-fg'
                      : 'bg-subtle dark:bg-elevated text-ink hover:bg-accent-soft hover:text-accent'
                  }`}
                >
                  <span className="truncate" title={list.name}>
                    <bdi>{list.name}</bdi>
                  </span>{' '}
                  <span className="shrink-0">({formatPersianNumber(list.item_count ?? 0)})</span>
                </button>
                {active && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingList(list);
                        setEditListName(list.name);
                      }}
                      title="تغییر نام دسته‌بندی"
                      aria-label={`تغییر نام فهرست ${list.name}`}
                      className="inline-flex items-center justify-center min-w-[44px] min-h-[44px] sm:min-w-[32px] sm:min-h-[32px] rounded-lg text-ink-muted hover:text-accent hover:bg-subtle transition-colors cursor-pointer shrink-0"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDeleteList(list)}
                      title="حذف دسته‌بندی"
                      aria-label={`حذف فهرست ${list.name}`}
                      className="inline-flex items-center justify-center min-w-[44px] min-h-[44px] sm:min-w-[32px] sm:min-h-[32px] rounded-lg text-ink-muted hover:text-danger hover:bg-danger-soft/60 transition-colors cursor-pointer shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </>
                )}
              </div>
            );
          })}
        </div>
      )}

      {editingList && (
        <form
          onSubmit={(e) => void handleRenameList(e)}
          className="p-3 rounded-xl bg-subtle/60 dark:bg-canvas/55 border border-border flex flex-wrap items-center gap-2"
        >
          <span className="text-xs font-semibold text-ink-muted">تغییر نام دسته‌بندی:</span>
          <input
            type="text"
            value={editListName}
            onChange={(e) => setEditListName(e.target.value)}
            maxLength={100}
            className="flex-1 min-w-[160px] min-h-[44px] sm:min-h-[36px] px-3 py-1 text-xs border border-border-strong rounded-lg bg-surface dark:bg-canvas/70 text-ink"
          />
          <button
            type="submit"
            disabled={savingList || !editListName.trim()}
            className="min-h-[44px] sm:min-h-[36px] px-3 py-1 rounded-lg bg-accent text-accent-fg text-xs font-bold cursor-pointer disabled:opacity-50"
          >
            ذخیره
          </button>
          <button
            type="button"
            onClick={() => setEditingList(null)}
            className="min-h-[44px] sm:min-h-[36px] px-3 py-1 rounded-lg text-xs text-ink-muted hover:text-ink cursor-pointer"
          >
            انصراف
          </button>
        </form>
      )}

      {tags.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-border/60">
          <span className="text-xs font-semibold text-ink-muted inline-flex items-center gap-1 me-1">
            <Tag className="w-3.5 h-3.5 text-accent" strokeWidth={1.75} aria-hidden="true" />
            <span>برچسب‌های شخصی:</span>
          </span>
          <button
            type="button"
            onClick={() => onSelectTagId(null)}
            className={`min-h-[44px] sm:min-h-[32px] px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              activeTagId === null
                ? 'bg-accent text-accent-fg'
                : 'bg-subtle dark:bg-elevated text-ink-muted hover:text-ink'
            }`}
          >
            همهٔ برچسب‌ها
          </button>
          {tags.map((tag) => {
            const active = activeTagId === tag.id;
            const colorMeta = getPersonalTagColorMeta(tag.color);
            return (
              <div key={tag.id} className="inline-flex items-center gap-0.5 max-w-full min-w-0">
                <button
                  type="button"
                  title={`#${tag.name}`}
                  onClick={() => onSelectTagId(active ? null : tag.id)}
                  className={`min-h-[44px] sm:min-h-[32px] max-w-full sm:max-w-[240px] min-w-0 px-2.5 py-1 rounded-lg border text-xs font-semibold transition-colors cursor-pointer inline-flex items-center gap-1.5 tabular-nums ${
                    active
                      ? colorMeta.activeClass
                      : 'bg-surface dark:bg-elevated border-border text-ink hover:border-border-strong'
                  }`}
                >
                  <span
                    className={`w-2 h-2 rounded-full shrink-0 ${colorMeta.dotClass}`}
                    aria-hidden="true"
                  />
                  <span className="truncate" title={tag.name}>
                    #<bdi>{tag.name}</bdi>
                  </span>{' '}
                  <span className="opacity-70 shrink-0">
                    ({formatPersianNumber(tag.item_count ?? 0)})
                  </span>
                </button>
                {active && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingTag(tag);
                        setEditTagName(tag.name);
                        setEditTagColor(tag.color);
                      }}
                      title="ویرایش برچسب"
                      aria-label={`ویرایش برچسب ${tag.name}`}
                      className="inline-flex items-center justify-center min-w-[44px] min-h-[44px] sm:min-w-[32px] sm:min-h-[32px] rounded-lg text-ink-muted hover:text-accent hover:bg-subtle transition-colors cursor-pointer shrink-0"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDeleteTag(tag)}
                      title="حذف برچسب"
                      aria-label={`حذف برچسب ${tag.name}`}
                      className="inline-flex items-center justify-center min-w-[44px] min-h-[44px] sm:min-w-[32px] sm:min-h-[32px] rounded-lg text-ink-muted hover:text-danger hover:bg-danger-soft/60 transition-colors cursor-pointer shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </>
                )}
              </div>
            );
          })}
        </div>
      )}

      {editingTag && (
        <form
          onSubmit={(e) => void handleUpdateTag(e)}
          className="p-3 rounded-xl bg-subtle/60 dark:bg-canvas/55 border border-border flex flex-wrap items-center gap-2"
        >
          <span className="text-xs font-semibold text-ink-muted">ویرایش برچسب:</span>
          <input
            type="text"
            value={editTagName}
            onChange={(e) => setEditTagName(e.target.value)}
            maxLength={50}
            className="flex-1 min-w-[140px] min-h-[44px] sm:min-h-[36px] px-3 py-1 text-xs border border-border-strong rounded-lg bg-surface dark:bg-canvas/70 text-ink"
          />
          <div className="inline-flex items-center gap-1" role="radiogroup" aria-label="تغییر رنگ برچسب">
            {PERSONAL_TAG_COLORS.map((c) => (
              <button
                key={c.value}
                type="button"
                role="radio"
                aria-checked={editTagColor === c.value}
                aria-label={`رنگ ${c.label}`}
                onClick={() => setEditTagColor(c.value)}
                className={`min-w-[36px] min-h-[36px] sm:min-w-0 sm:min-h-0 sm:w-6 sm:h-6 rounded-full inline-flex items-center justify-center cursor-pointer ${
                  editTagColor === c.value ? 'ring-2 ring-offset-1 ring-ink' : 'opacity-70'
                }`}
              >
                <span className={`w-3.5 h-3.5 rounded-full ${c.dotClass}`} />
              </button>
            ))}
          </div>
          <button
            type="submit"
            disabled={savingTag || !editTagName.replace(/^#+/, '').trim()}
            className="min-h-[44px] sm:min-h-[36px] px-3 py-1 rounded-lg bg-accent text-accent-fg text-xs font-bold cursor-pointer disabled:opacity-50"
          >
            ذخیره
          </button>
          <button
            type="button"
            onClick={() => setEditingTag(null)}
            className="min-h-[44px] sm:min-h-[36px] px-3 py-1 rounded-lg text-xs text-ink-muted hover:text-ink cursor-pointer"
          >
            انصراف
          </button>
        </form>
      )}
    </>
  );
}
