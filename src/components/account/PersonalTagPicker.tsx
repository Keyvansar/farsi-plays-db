import React, { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Check, Hash, Tag } from 'lucide-react';
import { toast } from 'sonner';
import { createPersonalTag } from './accountActions';
import { invalidateAccountQueries } from '../../utils/cacheInvalidation';
import { extractErrorMessage } from '../../utils/formErrorUtils';
import { PERSONAL_TAG_COLORS, getPersonalTagColorMeta } from './personalTagColors';
import type { PersonalTagColor, UserPersonalTag } from '../../types';

interface PersonalTagPickerProps {
  availableTags: UserPersonalTag[];
  selectedTagIds: string[];
  onChangeSelected: (nextIds: string[]) => void;
  onTagCreated: (tag: UserPersonalTag) => void;
  disabled?: boolean;
}

export default function PersonalTagPicker({
  availableTags,
  selectedTagIds,
  onChangeSelected,
  onTagCreated,
  disabled = false,
}: PersonalTagPickerProps) {
  const queryClient = useQueryClient();
  const [newTagName, setNewTagName] = useState('');
  const [newTagColor, setNewTagColor] = useState<PersonalTagColor>('accent');
  const [creatingTag, setCreatingTag] = useState(false);

  const toggleTag = (tagId: string) => {
    if (selectedTagIds.includes(tagId)) {
      onChangeSelected(selectedTagIds.filter((id) => id !== tagId));
    } else {
      onChangeSelected([...selectedTagIds, tagId]);
    }
  };

  const handleCreateTag = async () => {
    const trimmed = newTagName.replace(/^#+/, '').trim();
    if (!trimmed) return;
    setCreatingTag(true);
    try {
      const created = await createPersonalTag(trimmed, newTagColor);
      onTagCreated(created);
      onChangeSelected([...selectedTagIds, created.id]);
      setNewTagName('');
      invalidateAccountQueries(queryClient);
      toast.success(`برچسب «#${created.name}» ساخته شد.`);
    } catch (err) {
      toast.error(extractErrorMessage(err, 'خطا در ساخت برچسب شخصی'));
    } finally {
      setCreatingTag(false);
    }
  };

  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm font-semibold text-ink inline-flex items-center gap-1.5">
          <Tag className="w-4 h-4 text-accent shrink-0" strokeWidth={1.75} aria-hidden="true" />
          <span>برچسب‌های شخصی</span>
        </p>
        <span className="text-xs text-ink-muted">فقط برای شما قابل مشاهده است</span>
      </div>

      {availableTags.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {availableTags.map((tag) => {
            const selected = selectedTagIds.includes(tag.id);
            const colorMeta = getPersonalTagColorMeta(tag.color);
            return (
              <button
                key={tag.id}
                type="button"
                disabled={disabled}
                onClick={() => toggleTag(tag.id)}
                aria-pressed={selected}
                className={`min-h-[44px] sm:min-h-[34px] px-2.5 py-1 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50 ${
                  selected
                    ? colorMeta.activeClass
                    : 'bg-surface dark:bg-elevated text-ink border-border hover:border-border-strong'
                }`}
              >
                {selected ? (
                  <Check className="w-3.5 h-3.5 shrink-0" strokeWidth={2.2} aria-hidden="true" />
                ) : (
                  <span
                    className={`w-2 h-2 rounded-full shrink-0 ${colorMeta.dotClass}`}
                    aria-hidden="true"
                  />
                )}
                <span className="truncate max-w-[160px]" title={tag.name}>
                  #<bdi>{tag.name}</bdi>
                </span>
              </button>
            );
          })}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-[180px]">
          <Hash
            className="w-3.5 h-3.5 text-ink-muted absolute top-1/2 -translate-y-1/2 start-3 pointer-events-none"
            strokeWidth={1.75}
            aria-hidden="true"
          />
          <input
            type="text"
            value={newTagName}
            disabled={disabled || creatingTag}
            onChange={(e) => setNewTagName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                void handleCreateTag();
              }
            }}
            placeholder="ساخت برچسب جدید (مثلاً: کمدی سیاه، تمرین)..."
            maxLength={50}
            className="w-full min-h-[44px] sm:min-h-[40px] ps-8 pe-3 py-2 text-xs sm:text-sm border border-border-strong rounded-xl bg-surface dark:bg-canvas/65 text-ink placeholder:text-ink-muted focus:border-accent focus:ring-2 focus:ring-accent/20"
          />
        </div>

        <div
          className="inline-flex items-center gap-1 px-2 min-h-[44px] sm:min-h-[40px] rounded-xl border border-border bg-subtle/40 dark:bg-canvas/55"
          role="radiogroup"
          aria-label="رنگ برچسب جدید"
        >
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
                disabled={disabled || creatingTag}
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

        <button
          type="button"
          onClick={handleCreateTag}
          disabled={disabled || creatingTag || !newTagName.replace(/^#+/, '').trim()}
          className="min-h-[44px] sm:min-h-[40px] px-3.5 py-2 rounded-xl border border-border-strong bg-subtle dark:bg-elevated hover:bg-accent-soft text-xs font-semibold text-ink hover:text-accent disabled:opacity-50 inline-flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
        >
          <span>{creatingTag ? '…' : 'افزودن برچسب'}</span>
        </button>
      </div>
    </div>
  );
}
