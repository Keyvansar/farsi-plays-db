import React from 'react';
import { Link, useInRouterContext } from 'react-router-dom';
import { AlertCircle, Feather, RotateCcw, SearchX, Sparkles } from 'lucide-react';
import PlayCard from './PlayCard';
import BookCard from './BookCard';
import ProductionCard from './ProductionCard';
import SearchSkeleton from './SearchSkeleton';
import { SUGGESTION_CATEGORY_LABELS, type SearchSuggestion } from '../../hooks/useSearchSuggestions';
import type { Book, Edition, UserBookLibraryEntry, UserLibraryEntry, Work } from '../../types';

export interface SearchResultsProps {
  results: Edition[];
  books?: Book[];
  productions?: Edition[];
  loading: boolean;
  isRefreshing?: boolean;
  error?: boolean;
  onRetry?: () => void;
  onResetFilters?: () => void;
  hasActiveFilters?: boolean;
  activeStatus?: string;
  hasSearchQuery?: boolean;
  onCardClick: (edition: Edition) => void;
  onBookClick?: (book: Book) => void;
  onOpenPlayFromBook?: (editionId: string) => void | Promise<void>;
  onCompareWork?: (work: Work, currentEditionId: string) => void;
  onSelectPerson?: (role: string, name: string) => void;
  viewMode?: 'editions' | 'books' | 'productions';
  groupByWork?: boolean;
  canModerate?: boolean;
  onEditProduction?: (edition: Edition) => void;
  suggestions?: SearchSuggestion[];
  onSelectSuggestion?: (suggestion: string) => void;
  libraryEntryMap?: Map<string, UserLibraryEntry>;
  onOpenLibrary?: (edition: Edition) => void;
  bookLibraryEntryMap?: Map<string, UserBookLibraryEntry>;
  onOpenBookLibrary?: (book: Book) => void;
  transitionKey?: string;
}

export default function SearchResults({
  results,
  books = [],
  productions = [],
  loading,
  isRefreshing = false,
  error = false,
  onRetry,
  onResetFilters,
  hasActiveFilters = false,
  activeStatus = 'all',
  hasSearchQuery = false,
  onCardClick,
  onBookClick,
  onOpenPlayFromBook,
  onCompareWork,
  viewMode = 'editions',
  groupByWork = false,
  canModerate = false,
  onEditProduction,
  suggestions = [],
  onSelectSuggestion,
  libraryEntryMap,
  onOpenLibrary,
  bookLibraryEntryMap,
  onOpenBookLibrary,
  transitionKey,
}: SearchResultsProps) {
  const inRouter = useInRouterContext();
  if (loading) {
    return <SearchSkeleton count={5} />;
  }

  if (error) {
    return (
      <div
        role="alert"
        className="surface-card rounded-xl p-8 text-center space-y-3"
      >
        <div className="w-11 h-11 rounded-full bg-danger-soft text-danger inline-flex items-center justify-center mx-auto">
          <AlertCircle className="w-5 h-5" strokeWidth={1.75} aria-hidden="true" />
        </div>
        <h3 className="text-base font-bold text-ink">خطا در دریافت نتایج جست‌وجو</h3>
        <p className="text-sm text-ink-muted max-w-md mx-auto">
          ارتباط با پایگاه داده برقرار نشد. فیلترها و عبارت جست‌وجوی شما حفظ شده است.
        </p>
        {onRetry && (
          <button
            type="button"
            onClick={onRetry}
            className="inline-flex items-center justify-center gap-1.5 min-h-[44px] sm:min-h-[40px] px-4 py-2 rounded-lg bg-accent hover:bg-accent-hover text-accent-fg text-sm font-semibold transition-colors duration-150 cursor-pointer"
          >
            <RotateCcw className="w-4 h-4 icon-mirror" strokeWidth={1.75} aria-hidden="true" />
            <span>تلاش مجدد</span>
          </button>
        )}
      </div>
    );
  }

  const isEmpty =
    viewMode === 'books'
      ? !books || books.length === 0
      : viewMode === 'productions'
        ? !productions || productions.length === 0
        : !results || results.length === 0;
  if (isEmpty) {
    const isUnproducedEmpty = viewMode === 'editions' && activeStatus === 'unproduced';
    return (
      <div className="surface-card rounded-xl p-6 sm:p-10 text-center space-y-3">
        <div className="w-12 h-12 rounded-full bg-subtle dark:bg-canvas/75 text-ink-muted inline-flex items-center justify-center mx-auto">
          <SearchX className="w-6 h-6" strokeWidth={1.5} aria-hidden="true" />
        </div>
        <h3 className="text-base font-bold text-ink">
          {isUnproducedEmpty && !hasSearchQuery
            ? 'هنوز نمایشنامهٔ اجرانشده‌ای با این فیلترها ثبت نشده است'
            : 'نتیجه‌ای یافت نشد'}
        </h3>
        <p className="text-sm text-ink-muted max-w-md mx-auto leading-relaxed">
          {viewMode === 'books'
            ? 'با عبارت جست‌وجو یا فیلترهای فعلی کتابی پیدا نشد.'
            : viewMode === 'productions'
              ? 'با عبارت جست‌وجو یا فیلترهای فعلی نمایشنامهٔ اجراشدهٔ چاپ‌نشده‌ای پیدا نشد.'
              : isUnproducedEmpty
                ? 'با عبارت جست‌وجو یا فیلترهای فعلی اثر اجرانشده‌ای در ویترین یافت نشد. اگر نمایشنامه‌نویس هستید، می‌توانید اثر خود را در این ویترین ثبت کنید.'
                : 'با عبارت جست‌وجو یا فیلترهای فعلی نمایشنامه‌ای پیدا نشد.'}
        </p>
        {suggestions.length > 0 && onSelectSuggestion && (
          <div className="pt-2 space-y-2.5 max-w-lg mx-auto">
            <p className="text-xs font-semibold text-ink-muted inline-flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-accent" strokeWidth={1.75} aria-hidden="true" />
              <span>آیا منظورتان یکی از این موارد است؟</span>
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2">
              {suggestions.map((item) => {
                const catLabel = SUGGESTION_CATEGORY_LABELS[item.category];
                return (
                  <button
                    key={`${item.category}-${item.suggestion}`}
                    type="button"
                    onClick={() => onSelectSuggestion(item.suggestion)}
                    className="inline-flex flex-wrap items-center justify-center gap-1.5 max-w-full min-w-0 min-h-[44px] sm:min-h-[36px] px-3 py-1.5 rounded-xl border border-border-strong bg-surface dark:bg-elevated hover:border-accent hover:bg-accent-soft text-xs font-semibold text-ink hover:text-accent transition-colors duration-150 cursor-pointer text-start break-words"
                  >
                    <bdi>{item.suggestion}</bdi>
                    {catLabel && (
                      <>
                        <span aria-hidden="true" className="text-border-strong font-normal">
                          ·
                        </span>
                        <span className="text-xs font-normal text-ink-muted">{catLabel}</span>
                      </>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        )}
        <div className="pt-1 flex flex-col sm:flex-row items-center justify-center gap-2.5">
          {isUnproducedEmpty && inRouter && (
            <Link
              to="/submit?kind=unproduced"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 min-h-[44px] sm:min-h-[40px] px-4 py-2 rounded-lg bg-accent hover:bg-accent-hover text-accent-fg text-sm font-semibold transition-colors duration-150"
            >
              <Feather className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
              <span>ثبت نمایشنامهٔ اجرانشده</span>
            </Link>
          )}
          {hasActiveFilters && onResetFilters && (
            <button
              type="button"
              onClick={onResetFilters}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 min-h-[44px] sm:min-h-[40px] px-4 py-2 rounded-lg bg-accent-soft text-accent border border-accent/25 dark:border-accent/45 text-sm font-semibold hover:opacity-90 transition-opacity duration-150 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4 icon-mirror" strokeWidth={1.75} aria-hidden="true" />
              <span>پاک کردن فیلترها و نمایش همه</span>
            </button>
          )}
        </div>
      </div>
    );
  }

  const firstItemId =
    viewMode === 'books'
      ? books[0]?.id ?? 'empty'
      : viewMode === 'productions'
        ? productions[0]?.id ?? 'empty'
        : results[0]?.id ?? 'empty';
  const stageKey = `${transitionKey ?? viewMode}:${firstItemId}`;

  const listClassName = isRefreshing
    ? 'space-y-4 opacity-60 transition-opacity duration-150'
    : 'catalog-list-stage space-y-4 transition-opacity duration-150';

  if (viewMode === 'books') {
    return (
      <div
        key={stageKey}
        data-testid="search-results-list"
        className={listClassName}
        aria-busy={isRefreshing ? 'true' : undefined}
      >
        {books.map((book) => (
          <BookCard
            key={book.id}
            book={book}
            onClick={onBookClick}
            onOpenPlay={onOpenPlayFromBook}
            libraryEntry={bookLibraryEntryMap?.get(book.id) || null}
            onOpenLibrary={onOpenBookLibrary}
          />
        ))}
      </div>
    );
  }

  if (viewMode === 'productions') {
    return (
      <div
        key={stageKey}
        data-testid="search-results-list"
        className={listClassName}
        aria-busy={isRefreshing ? 'true' : undefined}
      >
        {productions.map((edition) => (
          <ProductionCard
            key={edition.id}
            edition={edition}
            onClick={onCardClick}
            canEdit={canModerate}
            onEdit={onEditProduction}
          />
        ))}
      </div>
    );
  }

  return (
    <div
      key={stageKey}
      data-testid="search-results-list"
      className={listClassName}
      aria-busy={isRefreshing ? 'true' : undefined}
    >
      {results.map((edition) => (
        <PlayCard
          key={edition.id}
          edition={edition}
          groupByWork={groupByWork}
          onClick={onCardClick}
          onOpenEditionId={onOpenPlayFromBook}
          onCompareWork={onCompareWork}
          libraryEntry={libraryEntryMap?.get(edition.id) || null}
          onOpenLibrary={onOpenLibrary}
        />
      ))}
    </div>
  );
}
