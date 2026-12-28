import React, { useMemo, useState } from 'react';
import { useFormContext, useWatch } from 'react-hook-form';
import { useQuery } from '@tanstack/react-query';
import { Check, ChevronDown, ChevronUp, Plus, Tag, X } from 'lucide-react';
import {
  TAXONOMY_CANONICAL_CATEGORIES,
  getTaxonomyCategoryLabel,
  type TaxonomyCategory,
} from '../../constants/editionConstants';
import { fetchApprovedTaxonomyTags, type ApprovedTaxonomyTag } from '../moderation/taxonomyActions';
import {
  matchesFarsiSearch,
  normalizeFarsiSearchKey,
  standardizePersianSpelling,
} from '../../utils/textUtils';
import { formatPersianNumber } from '../../utils/bilingual';

interface TagsSectionProps {
  lockedFields?: Partial<Record<string, boolean>>;
}

const INITIAL_VISIBLE_COUNT = 24;
const EMPTY_TAGS: string[] = [];

export default function TagsSection({ lockedFields = {} }: TagsSectionProps) {
  const { control, setValue } = useFormContext<{ tags?: string[] }>();
  const watchedTags = useWatch({ control, name: 'tags' });
  const tags: string[] = watchedTags ?? EMPTY_TAGS;
  const [tagInput, setTagInput] = useState('');
  const [activeCategory, setActiveCategory] = useState<'all' | TaxonomyCategory>('all');
  const [showAllTags, setShowAllTags] = useState(false);

  const isLocked = Boolean(lockedFields.tags);

  const { data: catalogTags = [] } = useQuery<ApprovedTaxonomyTag[]>({
    queryKey: ['approved_taxonomy_tags'],
    queryFn: fetchApprovedTaxonomyTags,
    staleTime: 1000 * 60 * 10,
    retry: 0,
  });

  const selectedNormSet = useMemo(
    () => new Set(tags.map((t) => normalizeFarsiSearchKey(t))),
    [tags]
  );

  const addTagValue = (rawLabel: string) => {
    if (isLocked) return;
    const normalized = standardizePersianSpelling(rawLabel);
    if (!normalized) return;
    const searchKey = normalizeFarsiSearchKey(normalized);

    // Prefer canonical casing/spelling if it matches an approved tag
    const canonicalMatch = catalogTags.find(
      (t) => normalizeFarsiSearchKey(t.label_fa) === searchKey
    );
    const finalLabel = canonicalMatch ? canonicalMatch.label_fa : normalized;

    if (!selectedNormSet.has(normalizeFarsiSearchKey(finalLabel))) {
      setValue('tags', [...tags, finalLabel], { shouldDirty: true });
    }
    setTagInput('');
  };

  const handleAddTag = () => {
    addTagValue(tagInput);
  };

  const handleRemoveTag = (tagToRemove: string) => {
    if (isLocked) return;
    setValue(
      'tags',
      tags.filter((t) => t !== tagToRemove),
      { shouldDirty: true }
    );
  };

  const handleToggleStandardTag = (label: string) => {
    if (isLocked) return;
    const norm = normalizeFarsiSearchKey(label);
    if (selectedNormSet.has(norm)) {
      setValue(
        'tags',
        tags.filter((t) => normalizeFarsiSearchKey(t) !== norm),
        { shouldDirty: true }
      );
    } else {
      setValue('tags', [...tags, label], { shouldDirty: true });
    }
  };

  const availableCategories = useMemo(() => {
    const present = new Set(catalogTags.map((t) => t.category));
    return TAXONOMY_CANONICAL_CATEGORIES.filter((cat) => present.has(cat.value));
  }, [catalogTags]);

  const filteredCatalogTags = useMemo(() => {
    const queryRaw = tagInput.trim();
    return catalogTags.filter((tag) => {
      if (queryRaw) {
        return matchesFarsiSearch(tag.label_fa, queryRaw);
      }
      if (activeCategory === 'all') return true;
      return tag.category === activeCategory;
    });
  }, [catalogTags, tagInput, activeCategory]);

  const visibleCatalogTags = useMemo(() => {
    if (showAllTags || tagInput.trim().length > 0 || activeCategory !== 'all') {
      return filteredCatalogTags;
    }
    return filteredCatalogTags.slice(0, INITIAL_VISIBLE_COUNT);
  }, [filteredCatalogTags, showAllTags, tagInput, activeCategory]);

  const hasExactSelectedOrCatalogMatch = useMemo(() => {
    const norm = normalizeFarsiSearchKey(tagInput);
    if (!norm) return true;
    return (
      selectedNormSet.has(norm) ||
      catalogTags.some((t) => normalizeFarsiSearchKey(t.label_fa) === norm)
    );
  }, [tagInput, selectedNormSet, catalogTags]);

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <label htmlFor="submit-tag-input" className="block text-sm font-medium text-ink">
          برچسب‌ها (ژانر، سبک، موضوع، دوره، مخاطب)
        </label>
        {tags.length > 0 && (
          <span className="text-xs text-ink-muted tabular-nums">
            {formatPersianNumber(tags.length)} برچسب انتخاب‌شده
          </span>
        )}
      </div>

      {/* Selected tags */}
      {tags.length > 0 && (
        <div className="flex flex-wrap gap-1.5" aria-label="برچسب‌های انتخاب‌شده">
          {tags.map((tag) => {
            const matchedMeta = catalogTags.find(
              (ct) => normalizeFarsiSearchKey(ct.label_fa) === normalizeFarsiSearchKey(tag)
            );
            return (
              <span
                key={tag}
                className="inline-flex items-center gap-1.5 ps-2.5 pe-1.5 py-1 rounded-md border border-accent/30 dark:border-accent/45 bg-accent-soft text-accent text-xs font-medium"
              >
                <span>{tag}</span>
                {matchedMeta && matchedMeta.category !== 'user_tag' && (
                  <span className="text-xs text-ink-muted">
                    · {getTaxonomyCategoryLabel(matchedMeta.category)}
                  </span>
                )}
                {!isLocked && (
                  <button
                    type="button"
                    onClick={() => handleRemoveTag(tag)}
                    aria-label={`حذف برچسب ${tag}`}
                    className="min-w-[28px] min-h-[28px] inline-flex items-center justify-center rounded hover:text-danger hover:bg-danger-soft/50 transition-colors cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" strokeWidth={2} aria-hidden="true" />
                  </button>
                )}
              </span>
            );
          })}
        </div>
      )}

      {/* Search / custom tag input */}
      <div className="flex items-stretch gap-2 min-w-0">
        <input
          id="submit-tag-input"
          type="text"
          value={tagInput}
          disabled={isLocked}
          onChange={(e) => setTagInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              handleAddTag();
            }
          }}
          placeholder="جست‌وجو در برچسب‌های استاندارد یا نوشتن برچسب دلخواه (مثلاً: تراژدی، ابزورد، تک‌پرده‌ای)..."
          className="flex-1 min-w-0 min-h-[44px] sm:min-h-[40px] px-3 py-2 border border-border-strong rounded-lg bg-surface dark:bg-canvas/65 text-ink text-sm placeholder:text-ink-muted focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/25 disabled:opacity-60"
        />
        <button
          type="button"
          disabled={isLocked || !tagInput.trim()}
          onClick={handleAddTag}
          className="min-h-[44px] sm:min-h-[40px] px-3 sm:px-4 py-2 bg-subtle dark:bg-elevated border border-border-strong text-ink rounded-lg text-sm font-medium hover:bg-border/40 disabled:opacity-50 inline-flex items-center gap-1.5 transition-colors cursor-pointer shrink-0 whitespace-nowrap"
        >
          <Plus className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
          <span>افزودن</span>
        </button>
      </div>

      {/* Standardized taxonomy browser */}
      {!isLocked && catalogTags.length > 0 && (
        <div className="rounded-lg border border-border bg-subtle/60 dark:bg-canvas/55 p-3 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-ink-muted">
              <Tag className="w-3.5 h-3.5 text-accent" strokeWidth={1.75} aria-hidden="true" />
              <span>
                {tagInput.trim()
                  ? `نتایج منطبق در فهرست استاندارد (${formatPersianNumber(filteredCatalogTags.length)})`
                  : 'برچسب‌های استاندارد آرشیو'}
              </span>
            </div>

            {!tagInput.trim() && availableCategories.length > 0 && (
              <div className="flex flex-wrap gap-1" role="tablist" aria-label="دسته‌بندی برچسب‌های استاندارد">
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeCategory === 'all'}
                  onClick={() => setActiveCategory('all')}
                  className={`min-h-[40px] sm:min-h-[30px] px-2.5 py-1 rounded text-xs font-medium transition-colors cursor-pointer ${
                    activeCategory === 'all'
                      ? 'bg-accent text-accent-fg'
                      : 'text-ink-muted hover:text-ink hover:bg-surface dark:hover:bg-elevated'
                  }`}
                >
                  همه
                </button>
                {availableCategories.map((cat) => (
                  <button
                    key={cat.value}
                    type="button"
                    role="tab"
                    aria-selected={activeCategory === cat.value}
                    onClick={() => setActiveCategory(cat.value)}
                    className={`min-h-[40px] sm:min-h-[30px] px-2.5 py-1 rounded text-xs font-medium transition-colors cursor-pointer ${
                      activeCategory === cat.value
                        ? 'bg-accent text-accent-fg'
                        : 'text-ink-muted hover:text-ink hover:bg-surface dark:hover:bg-elevated'
                    }`}
                  >
                    {cat.label}
                  </button>
                ))}
              </div>
            )}
          </div>

          {visibleCatalogTags.length > 0 ? (
            <div className="flex flex-wrap gap-1.5">
              {visibleCatalogTags.map((tag) => {
                const isSelected = selectedNormSet.has(normalizeFarsiSearchKey(tag.label_fa));
                return (
                  <button
                    key={tag.id}
                    type="button"
                    onClick={() => handleToggleStandardTag(tag.label_fa)}
                    aria-pressed={isSelected}
                    className={`min-h-[40px] sm:min-h-[32px] inline-flex items-center gap-1 px-2.5 py-1 rounded-md border text-xs transition-colors cursor-pointer ${
                      isSelected
                        ? 'border-accent bg-accent text-accent-fg font-semibold'
                        : 'border-border bg-surface dark:bg-elevated text-ink hover:border-accent/50 hover:text-accent'
                    }`}
                  >
                    {isSelected && <Check className="w-3 h-3 shrink-0" strokeWidth={2.25} aria-hidden="true" />}
                    <span>{tag.label_fa}</span>
                  </button>
                );
              })}
            </div>
          ) : (
            <p className="text-xs text-ink-muted">
              برچسب استانداردی با عبارت «{tagInput.trim()}» یافت نشد.
              {!hasExactSelectedOrCatalogMatch && (
                <>
                  {' '}
                  می‌توانید با دکمهٔ «افزودن» آن را به‌عنوان برچسب جدید پیشنهاد دهید.
                </>
              )}
            </p>
          )}

          {!tagInput.trim() &&
            activeCategory === 'all' &&
            filteredCatalogTags.length > INITIAL_VISIBLE_COUNT && (
              <div className="pt-1">
                <button
                  type="button"
                  onClick={() => setShowAllTags((prev) => !prev)}
                  className="min-h-[44px] sm:min-h-[32px] inline-flex items-center gap-1 text-xs font-medium text-accent hover:underline cursor-pointer"
                >
                  {showAllTags ? (
                    <>
                      <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>نمایش برچسب‌های کمتر</span>
                    </>
                  ) : (
                    <>
                      <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>
                        نمایش همهٔ {formatPersianNumber(filteredCatalogTags.length)} برچسب استاندارد
                      </span>
                    </>
                  )}
                </button>
              </div>
            )}
        </div>
      )}

      {!isLocked && (
        <p className="text-xs text-ink-muted">
          انتخاب از برچسب‌های استاندارد به جست‌وجوی دقیق‌تر کمک می‌کند؛ در صورت نیاز می‌توانید برچسب دلخواه نیز بنویسید.
        </p>
      )}
    </div>
  );
}
