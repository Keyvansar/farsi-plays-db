import { useId, useState, type KeyboardEvent } from 'react';
import { useFormContext, useWatch } from 'react-hook-form';
import { X } from 'lucide-react';
import { normalizeFarsi } from '../../utils/textUtils';

interface TagsSectionProps {
  lockedFields?: Partial<Record<string, boolean>>;
}

export default function TagsSection({ lockedFields = {} }: TagsSectionProps) {
  const { control, setValue } = useFormContext();
  const [inputValue, setInputValue] = useState('');
  const inputId = useId();

  const watchedTags = useWatch({ control, name: 'tags' });
  const tags: string[] = Array.isArray(watchedTags)
    ? watchedTags.filter((t): t is string => typeof t === 'string' && t.length > 0)
    : [];

  const isLocked = Boolean(lockedFields.tags);

  const handleAdd = () => {
    const normalized = normalizeFarsi(inputValue);
    if (normalized && !tags.includes(normalized)) {
      setValue('tags', [...tags, normalized], { shouldDirty: true, shouldValidate: true });
      setInputValue('');
    }
  };

  const handleRemove = (tagToRemove: string) => {
    setValue(
      'tags',
      tags.filter((t) => t !== tagToRemove),
      { shouldDirty: true, shouldValidate: true }
    );
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleAdd();
    }
  };

  return (
    <div>
      <label htmlFor={!isLocked ? inputId : undefined} className="block text-sm font-semibold text-ink mb-1.5">
        برچسب‌ها
        {isLocked && <span className="text-xs text-ink-muted ms-2">(موجود)</span>}
      </label>

      {/* Existing Tags */}
      <div className="flex flex-wrap gap-2 mb-3">
        {tags.map((tag) => (
          <span
            key={tag}
            className={`inline-flex items-center gap-1 ps-3 pe-1.5 py-1 rounded-full text-sm font-medium ${
              isLocked ? 'bg-subtle text-ink-muted pe-3' : 'bg-accent-soft text-accent'
            }`}
          >
            <bdi>{tag}</bdi>
            {!isLocked && (
              <button
                type="button"
                onClick={() => handleRemove(tag)}
                className="w-6 h-6 inline-flex items-center justify-center rounded-full text-accent hover:bg-accent/15 transition-colors cursor-pointer"
                aria-label={`حذف برچسب ${tag}`}
              >
                <X className="w-3.5 h-3.5" strokeWidth={2.25} aria-hidden="true" />
              </button>
            )}
          </span>
        ))}
      </div>

      {/* Add New Tag Input */}
      {!isLocked && (
        <div className="flex gap-2">
          <input
            id={inputId}
            type="text"
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="برچسب جدید تایپ کنید و Enter بزنید..."
            className="flex-1 min-h-[42px] px-3 py-2 border border-border-strong rounded-xl text-sm bg-surface text-ink placeholder:text-ink-muted focus:border-accent focus:ring-2 focus:ring-accent/20"
          />
          <button
            type="button"
            onClick={handleAdd}
            className="min-h-[42px] px-4 py-2 bg-accent text-accent-fg rounded-xl text-sm font-semibold hover:bg-accent-hover transition-colors cursor-pointer"
          >
            افزودن
          </button>
        </div>
      )}
    </div>
  );
}
