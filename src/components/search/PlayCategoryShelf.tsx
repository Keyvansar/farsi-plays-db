import { useState, type KeyboardEvent } from 'react';
import { ChevronDown } from 'lucide-react';
import {
  UNPUBLISHED_SUBCATEGORY_OPTIONS,
  isPublishedPlayStatus,
  isUnpublishedPlayStatus,
} from './playCategoryFilter';

interface PlayCategoryShelfProps {
  status: string;
  onChangeStatus: (nextStatus: string) => void;
}

export default function PlayCategoryShelf({
  status,
  onChangeStatus,
}: PlayCategoryShelfProps) {
  const allActive = !status || status === 'all';
  const publishedActive = isPublishedPlayStatus(status);
  const unpublishedActive = isUnpublishedPlayStatus(status);
  const [collapsedWhenUnpublished, setCollapsedWhenUnpublished] = useState(false);

  if (!unpublishedActive && collapsedWhenUnpublished) {
    setCollapsedWhenUnpublished(false);
  }

  const isUnpublishedOpen = unpublishedActive && !collapsedWhenUnpublished;
  const activeSubcategory = UNPUBLISHED_SUBCATEGORY_OPTIONS.find(
    (sub) => sub.value === status && sub.value !== 'unpublished_only',
  );

  const handleUnpublishedToggle = () => {
    if (!unpublishedActive) {
      setCollapsedWhenUnpublished(false);
      onChangeStatus('unpublished_only');
      return;
    }
    setCollapsedWhenUnpublished((prev) => !prev);
  };

  const handleEscapeClose = (e: KeyboardEvent<HTMLButtonElement>) => {
    if (e.key === 'Escape' && isUnpublishedOpen) {
      setCollapsedWhenUnpublished(true);
    }
  };

  return (
    <div
      className="pt-1.5 flex items-center gap-1.5 flex-wrap"
      role="group"
      aria-label="دسته‌بندی نمایشنامه‌ها"
      data-testid="play-category-shelf"
    >
      {/* Subtle connector visually anchoring the shelf beneath the selected "نمایشنامه‌ها" tab */}
      <span
        aria-hidden="true"
        className="hidden sm:inline-block w-2.5 h-3.5 ms-3 border-s border-b border-border-strong/70 rounded-es-sm -mt-2 shrink-0"
      />

      <div className="inline-flex items-center bg-subtle dark:bg-canvas/75 border border-border rounded-lg p-0.5 gap-0.5 max-w-full flex-wrap">
        <button
          type="button"
          aria-pressed={allActive}
          onClick={() => {
            setCollapsedWhenUnpublished(false);
            onChangeStatus('all');
          }}
          className={`inline-flex items-center justify-center min-h-[44px] sm:min-h-[36px] px-3 py-1.5 sm:py-1 rounded-md text-xs font-semibold transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer ${
            allActive
              ? 'bg-surface dark:bg-elevated text-ink dark:text-accent shadow-xs border border-border/80'
              : 'text-ink-muted hover:text-ink border border-transparent'
          }`}
        >
          همه
        </button>

        <button
          type="button"
          aria-pressed={publishedActive}
          onClick={() => {
            setCollapsedWhenUnpublished(false);
            onChangeStatus('published_only');
          }}
          className={`inline-flex items-center justify-center min-h-[44px] sm:min-h-[36px] px-3 py-1.5 sm:py-1 rounded-md text-xs font-semibold transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer ${
            publishedActive
              ? 'bg-surface dark:bg-elevated text-ink dark:text-accent shadow-xs border border-border/80'
              : 'text-ink-muted hover:text-ink border border-transparent'
          }`}
        >
          منتشرشده
        </button>

        <button
          type="button"
          aria-pressed={unpublishedActive}
          aria-expanded={isUnpublishedOpen}
          aria-controls={isUnpublishedOpen ? 'play-category-unpublished-subcategories' : undefined}
          onClick={handleUnpublishedToggle}
          onKeyDown={handleEscapeClose}
          className={`inline-flex items-center justify-center gap-1 min-h-[44px] sm:min-h-[36px] px-3 py-1.5 sm:py-1 rounded-md text-xs font-semibold transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer ${
            unpublishedActive
              ? 'bg-accent-soft text-accent border border-accent/35 dark:border-accent/45'
              : 'text-ink-muted hover:text-ink border border-transparent'
          }`}
        >
          <span>
            منتشرنشده
            {!isUnpublishedOpen && activeSubcategory ? ` · ${activeSubcategory.label}` : ''}
          </span>
          <ChevronDown
            className={`w-3.5 h-3.5 transition-transform duration-150 ${
              isUnpublishedOpen ? 'rotate-180' : ''
            }`}
            aria-hidden="true"
          />
        </button>
      </div>

      {isUnpublishedOpen && (
        <div
          id="play-category-unpublished-subcategories"
          className="inline-flex items-center gap-1.5 sm:ps-2.5 sm:border-s sm:border-border flex-wrap"
          role="group"
          aria-label="زیردسته‌های منتشرنشده"
          data-testid="play-category-unpublished-subcategories"
        >
          {UNPUBLISHED_SUBCATEGORY_OPTIONS.map((sub) => {
            const active = status === sub.value;
            return (
              <button
                key={sub.value}
                type="button"
                aria-pressed={active}
                onClick={() => onChangeStatus(sub.value)}
                onKeyDown={handleEscapeClose}
                className={`inline-flex items-center justify-center min-h-[44px] sm:min-h-[36px] px-3 py-1.5 sm:py-1 rounded-md text-xs transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-accent text-accent-fg font-semibold'
                    : 'bg-surface dark:bg-elevated border border-border text-ink-muted font-medium hover:text-ink hover:border-border-strong'
                }`}
              >
                {sub.label}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

