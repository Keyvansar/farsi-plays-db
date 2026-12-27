import type React from 'react';
import { useMemo, useState } from 'react';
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

const INITIAL_VISIBLE_COUNT = 12;

interface SuggestTagsEditorProps {
  baseId: string;
  suggestedTags: string[];
  setSuggestedTags: React.Dispatch<React.SetStateAction<string[]>>;
  tagDraft: string;
  onTagDraftChange: (value: string) => void;
}

export default function SuggestTagsEditor({
  baseId,
  suggestedTags,
  setSuggestedTags,
  tagDraft,
  onTagDraftChange,
}: SuggestTagsEditorProps) {
  const [activeCategory, setActiveCategory] = useState<'all' | TaxonomyCategory>('all');
  const [showAllTags, setShowAllTags] = useState(false);

  const { data: catalogTags = [] } = useQuery<ApprovedTaxonomyTag[]>({
    queryKey: ['approved_taxonomy_tags'],
    queryFn: fetchApprovedTaxonomyTags,
    staleTime: 1000 * 60 * 10,
    retry: 0,
  });

  const selectedNormSet = useMemo(
    () => new Set(suggestedTags.map((t) => normalizeFarsiSearchKey(t))),
    [suggestedTags]
  );

  const addTagDraft = () => {
    const clean = standardizePersianSpelling(tagDraft);
    if (!clean) {
      onTagDraftChange('');
      return;
    }
    const norm = normalizeFarsiSearchKey(clean);
    const canonicalMatch = catalogTags.find((t) => normalizeFarsiSearchKey(t.label_fa) === norm);
    const finalLabel = canonicalMatch ? canonicalMatch.label_fa : clean;
    if (!selectedNormSet.has(normalizeFarsiSearchKey(finalLabel))) {
      setSuggestedTags((prev) => [...prev, finalLabel]);
    }
    onTagDraftChange('');
  };

  const toggleStandardTag = (label: string) => {
    const norm = normalizeFarsiSearchKey(label);
    if (selectedNormSet.has(norm)) {
      setSuggestedTags((prev) => prev.filter((t) => normalizeFarsiSearchKey(t) !== norm));
    } else {
      setSuggestedTags((prev) => [...prev, label]);
    }
  };

  const availableCategories = useMemo(() => {
    const present = new Set(catalogTags.map((t) => t.category));
    return TAXONOMY_CANONICAL_CATEGORIES.filter((cat) => present.has(cat.value));
  }, [catalogTags]);

  const filteredCatalogTags = useMemo(() => {
    const q = tagDraft.trim();
    return catalogTags.filter((tag) => {
      if (q) return matchesFarsiSearch(tag.label_fa, q);
      if (activeCategory === 'all') return true;
      return tag.category === activeCategory;
    });
  }, [catalogTags, tagDraft, activeCategory]);

  const visibleCatalogTags = useMemo(() => {
    if (showAllTags || tagDraft.trim().length > 0 || activeCategory !== 'all') {
      return filteredCatalogTags;
    }
    return filteredCatalogTags.slice(0, INITIAL_VISIBLE_COUNT);
  }, [filteredCatalogTags, showAllTags, tagDraft, activeCategory]);

  return (
    <div className="space-y-2.5">
      {suggestedTags.length > 0 && (
        <div className="flex flex-wrap gap-1.5" aria-label="برچسب‌های انتخاب‌شده">
          {suggestedTags.map((tag) => {
            const matchedMeta = catalogTags.find(
              (ct) => normalizeFarsiSearchKey(ct.label_fa) === normalizeFarsiSearchKey(tag)
            );
            return (
              <span
                key={tag}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-accent-soft border border-accent/30 text-xs font-medium text-accent"
              >
                <bdi>{tag}</bdi>
                {matchedMeta && matchedMeta.category !== 'user_tag' && (
                  <span className="text-xs text-ink-muted">
                    · {getTaxonomyCategoryLabel(matchedMeta.category)}
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => setSuggestedTags((prev) => prev.filter((t) => t !== tag))}
                  aria-label={`حذف برچسب ${tag}`}
                  className="text-accent/80 hover:text-danger transition-colors cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" strokeWidth={2} aria-hidden="true" />
                </button>
              </span>
            );
          })}
        </div>
      )}

      <div className="flex gap-2">
        <input
          id={`${baseId}-tag-draft`}
          type="text"
          value={tagDraft}
          onChange={(e) => onTagDraftChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              addTagDraft();
            }
          }}
          placeholder="جست‌وجو در برچسب‌های استاندارد یا نوشتن برچسب دلخواه…"
          className="flex-1 min-w-0 min-h-[42px] px-3 py-2 border border-border-strong rounded-xl bg-surface text-ink text-sm placeholder:text-ink-muted focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/25"
        />
        <button
          type="button"
          onClick={addTagDraft}
          disabled={!tagDraft.trim()}
          className="inline-flex items-center gap-1 min-h-[42px] px-3.5 py-2 rounded-xl bg-subtle hover:bg-accent-soft border border-border-strong text-xs font-semibold text-ink hover:text-accent disabled:opacity-50 cursor-pointer disabled:cursor-not-allowed shrink-0"
        >
          <Plus className="w-3.5 h-3.5" strokeWidth={2} aria-hidden="true" />
          <span>افزودن</span>
        </button>
      </div>

      {catalogTags.length > 0 && (
        <div className="rounded-xl border border-border bg-subtle/50 p-2.5 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-ink-muted">
              <Tag className="w-3.5 h-3.5 text-accent" strokeWidth={1.75} aria-hidden="true" />
              <span>
                {tagDraft.trim()
                  ? `نتایج منطبق در فهرست استاندارد (${formatPersianNumber(filteredCatalogTags.length)})`
                  : 'برچسب‌های استاندارد آرشیو'}
              </span>
            </div>

            {!tagDraft.trim() && availableCategories.length > 0 && (
              <div
                className="flex flex-wrap gap-1"
                role="tablist"
                aria-label="دسته‌بندی برچسب‌های استاندارد"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeCategory === 'all'}
                  onClick={() => setActiveCategory('all')}
                  className={`px-2 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                    activeCategory === 'all'
                      ? 'bg-accent text-accent-fg'
                      : 'text-ink-muted hover:text-ink hover:bg-surface'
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
                    className={`px-2 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                      activeCategory === cat.value
                        ? 'bg-accent text-accent-fg'
                        : 'text-ink-muted hover:text-ink hover:bg-surface'
                    }`}
                  >
                    {cat.label}
                  </button>
                ))}
              </div>
            )}
          </div>

          {visibleCatalogTags.length > 0 ? (
            <div className="flex flex-wrap gap-1.5 max-h-32 overflow-y-auto pe-1">
              {visibleCatalogTags.map((tag) => {
                const isSelected = selectedNormSet.has(normalizeFarsiSearchKey(tag.label_fa));
                return (
                  <button
                    key={tag.id}
                    type="button"
                    onClick={() => toggleStandardTag(tag.label_fa)}
                    aria-pressed={isSelected}
                    className={`inline-flex items-center gap-1 min-h-[32px] px-2.5 py-1 rounded-lg border text-xs transition-colors cursor-pointer ${
                      isSelected
                        ? 'border-accent bg-accent text-accent-fg font-semibold'
                        : 'border-border bg-surface text-ink hover:border-accent/50 hover:text-accent'
                    }`}
                  >
                    {isSelected && (
                      <Check className="w-3 h-3 shrink-0" strokeWidth={2.25} aria-hidden="true" />
                    )}
                    <span>{tag.label_fa}</span>
                  </button>
                );
              })}
            </div>
          ) : (
            <p className="text-xs text-ink-muted">
              برچسب استانداردی با عبارت «{tagDraft.trim()}» یافت نشد. می‌توانید با دکمهٔ «افزودن» آن را به‌عنوان برچسب جدید پیشنهاد دهید.
            </p>
          )}

          {!tagDraft.trim() &&
            activeCategory === 'all' &&
            filteredCatalogTags.length > INITIAL_VISIBLE_COUNT && (
              <div className="pt-0.5">
                <button
                  type="button"
                  onClick={() => setShowAllTags((prev) => !prev)}
                  className="inline-flex items-center gap-1 text-xs font-medium text-accent hover:underline cursor-pointer"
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

      <p className="text-xs text-ink-muted leading-relaxed">
        از برچسب‌های استاندارد (ژانر، سبک، موضوع، دوره، مخاطب) انتخاب کنید یا برچسب جدیدی بنویسید.
      </p>
    </div>
  );
}
