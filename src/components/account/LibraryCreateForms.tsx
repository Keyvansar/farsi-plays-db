import React, { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Hash, X } from 'lucide-react';
import { toast } from 'sonner';
import { createPersonalTag, createReadingList } from './accountActions';
import { PERSONAL_TAG_COLORS } from './personalTagColors';
import { invalidateAccountQueries } from '../../utils/cacheInvalidation';
import { extractErrorMessage } from '../../utils/formErrorUtils';
import type { PersonalTagColor } from '../../types';

interface LibraryCreateFormsProps {
  userId: string;
  showNewListForm: boolean;
  onCloseNewListForm: () => void;
  showNewTagForm: boolean;
  onCloseNewTagForm: () => void;
}

export default function LibraryCreateForms({
  userId,
  showNewListForm,
  onCloseNewListForm,
  showNewTagForm,
  onCloseNewTagForm,
}: LibraryCreateFormsProps) {
  const queryClient = useQueryClient();

  const [newListName, setNewListName] = useState('');
  const [newListDesc, setNewListDesc] = useState('');
  const [savingList, setSavingList] = useState(false);

  const [newTagName, setNewTagName] = useState('');
  const [newTagColor, setNewTagColor] = useState<PersonalTagColor>('accent');
  const [savingTag, setSavingTag] = useState(false);

  const handleCreateList = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newListName.trim()) return;
    setSavingList(true);
    try {
      const created = await createReadingList(userId, newListName, newListDesc);
      setNewListName('');
      setNewListDesc('');
      onCloseNewListForm();
      invalidateAccountQueries(queryClient);
      toast.success(`دسته‌بندی «${created.name}» ساخته شد.`);
    } catch (err) {
      toast.error(extractErrorMessage(err, 'خطا در ساخت دسته‌بندی'));
    } finally {
      setSavingList(false);
    }
  };

  const handleCreateTag = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = newTagName.replace(/^#+/, '').trim();
    if (!cleaned) return;
    setSavingTag(true);
    try {
      const created = await createPersonalTag(cleaned, newTagColor);
      setNewTagName('');
      setNewTagColor('accent');
      onCloseNewTagForm();
      invalidateAccountQueries(queryClient);
      toast.success(`برچسب «#${created.name}» ساخته شد.`);
    } catch (err) {
      toast.error(extractErrorMessage(err, 'خطا در ساخت برچسب شخصی'));
    } finally {
      setSavingTag(false);
    }
  };

  return (
    <>
      {showNewListForm && (
        <form
          onSubmit={(e) => void handleCreateList(e)}
          className="surface-card rounded-xl p-4 space-y-3 print:hidden"
        >
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-ink">ساخت دسته‌بندی (فهرست) شخصی جدید</h3>
            <button
              type="button"
              onClick={onCloseNewListForm}
              className="inline-flex items-center justify-center min-w-[44px] min-h-[44px] sm:min-w-[32px] sm:min-h-[32px] rounded-lg text-ink-muted hover:text-ink hover:bg-subtle transition-colors cursor-pointer"
              aria-label="بستن فرم دسته‌بندی"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              type="text"
              value={newListName}
              onChange={(e) => setNewListName(e.target.value)}
              placeholder="نام دسته‌بندی (مثلاً: برای اجرا، مونولوگ‌های زن، قفسهٔ مدرن)..."
              maxLength={100}
              required
              className="min-h-[44px] sm:min-h-[40px] px-3 py-2 text-sm border border-border-strong rounded-xl bg-surface dark:bg-canvas/65 text-ink placeholder:text-ink-muted focus:border-accent focus:ring-2 focus:ring-accent/20"
            />
            <input
              type="text"
              value={newListDesc}
              onChange={(e) => setNewListDesc(e.target.value)}
              placeholder="توضیح کوتاه (اختیاری)..."
              maxLength={400}
              className="min-h-[44px] sm:min-h-[40px] px-3 py-2 text-sm border border-border-strong rounded-xl bg-surface dark:bg-canvas/65 text-ink placeholder:text-ink-muted focus:border-accent focus:ring-2 focus:ring-accent/20"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={onCloseNewListForm}
              className="min-h-[44px] sm:min-h-[38px] px-3.5 py-1.5 rounded-xl border border-border-strong bg-surface dark:bg-elevated hover:bg-subtle text-xs font-semibold text-ink-muted hover:text-ink transition-colors cursor-pointer"
            >
              انصراف
            </button>
            <button
              type="submit"
              disabled={savingList || !newListName.trim()}
              className="min-h-[44px] sm:min-h-[38px] px-4 py-1.5 rounded-xl bg-accent text-accent-fg text-xs font-bold hover:bg-accent-hover disabled:opacity-50 transition-colors cursor-pointer"
            >
              {savingList ? 'در حال ساخت...' : 'ایجاد دسته‌بندی'}
            </button>
          </div>
        </form>
      )}

      {showNewTagForm && (
        <form
          onSubmit={(e) => void handleCreateTag(e)}
          className="surface-card rounded-xl p-4 space-y-3 print:hidden"
        >
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-ink">ساخت برچسب شخصی جدید</h3>
            <button
              type="button"
              onClick={onCloseNewTagForm}
              className="inline-flex items-center justify-center min-w-[44px] min-h-[44px] sm:min-w-[32px] sm:min-h-[32px] rounded-lg text-ink-muted hover:text-ink hover:bg-subtle transition-colors cursor-pointer"
              aria-label="بستن فرم برچسب"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative flex-1 min-w-[200px]">
              <Hash
                className="w-4 h-4 text-ink-muted absolute top-1/2 -translate-y-1/2 start-3 pointer-events-none"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              <input
                type="text"
                value={newTagName}
                onChange={(e) => setNewTagName(e.target.value)}
                placeholder="نام برچسب (مثلاً: کمدی سیاه، تمرین، امانتی)..."
                maxLength={50}
                required
                className="w-full min-h-[44px] sm:min-h-[40px] ps-9 pe-3 py-2 text-sm border border-border-strong rounded-xl bg-surface dark:bg-canvas/65 text-ink placeholder:text-ink-muted focus:border-accent focus:ring-2 focus:ring-accent/20"
              />
            </div>

            <div
              className="inline-flex items-center gap-1.5 px-2.5 min-h-[44px] sm:min-h-[40px] rounded-xl border border-border bg-subtle/40 dark:bg-canvas/55"
              role="radiogroup"
              aria-label="رنگ برچسب"
            >
              <span className="text-xs text-ink-muted me-1">رنگ:</span>
              {PERSONAL_TAG_COLORS.map((c) => {
                const active = newTagColor === c.value;
                return (
                  <button
                    key={c.value}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    aria-label={`رنگ ${c.label}`}
                    title={c.label}
                    onClick={() => setNewTagColor(c.value)}
                    className={`min-w-[36px] min-h-[36px] sm:min-w-0 sm:min-h-0 sm:w-6 sm:h-6 rounded-full inline-flex items-center justify-center cursor-pointer transition-transform ${
                      active ? 'ring-2 ring-offset-1 ring-ink scale-105' : 'opacity-70 hover:opacity-100'
                    }`}
                  >
                    <span className={`w-3.5 h-3.5 rounded-full ${c.dotClass}`} />
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={onCloseNewTagForm}
              className="min-h-[44px] sm:min-h-[38px] px-3.5 py-1.5 rounded-xl border border-border-strong bg-surface dark:bg-elevated hover:bg-subtle text-xs font-semibold text-ink-muted hover:text-ink transition-colors cursor-pointer"
            >
              انصراف
            </button>
            <button
              type="submit"
              disabled={savingTag || !newTagName.replace(/^#+/, '').trim()}
              className="min-h-[44px] sm:min-h-[38px] px-4 py-1.5 rounded-xl bg-accent text-accent-fg text-xs font-bold hover:bg-accent-hover disabled:opacity-50 transition-colors cursor-pointer"
            >
              {savingTag ? 'در حال ساخت...' : 'ایجاد برچسب'}
            </button>
          </div>
        </form>
      )}
    </>
  );
}
