import React from 'react';
import { Link } from 'react-router-dom';
import {
  Building2,
  Calendar,
  Globe,
  MapPin,
  Pencil,
  RotateCcw,
  Search,
  X,
} from 'lucide-react';
import SortControl from '../ui/SortControl';
import { PUBLICATION_STATUS_OPTIONS } from '../../constants/editionConstants';
import { formatPersianNumber } from '../../utils/bilingual';
import type { PublisherProfile, SortOption } from '../../types';

interface PublisherProfileHeaderProps {
  publisherName: string;
  displayPublisherName: string;
  pubProfile: PublisherProfile | null | undefined;
  safeWebsiteUrl: string;
  hasInfoContent: boolean;
  canModerate: boolean;
  isLoading: boolean;
  error: unknown;
  totalCount: number;
  distinctBooksCount: number;
  filteredCount: number;
  resultsCount: number;
  advancedSearchUrl: string;
  filterText: string;
  setFilterText: (val: string) => void;
  filterStatus: string;
  setFilterStatus: (val: string) => void;
  sortBy: SortOption;
  setSortBy: (val: SortOption) => void;
  hasActiveFilters: boolean;
  onResetFilters: () => void;
  onOpenInfoModal: () => void;
  onRefetch: () => void;
}

export default function PublisherProfileHeader({
  publisherName,
  displayPublisherName,
  pubProfile,
  safeWebsiteUrl,
  hasInfoContent,
  canModerate,
  isLoading,
  error,
  totalCount,
  distinctBooksCount,
  filteredCount,
  resultsCount,
  advancedSearchUrl,
  filterText,
  setFilterText,
  filterStatus,
  setFilterStatus,
  sortBy,
  setSortBy,
  hasActiveFilters,
  onResetFilters,
  onOpenInfoModal,
  onRefetch,
}: PublisherProfileHeaderProps) {
  return (
    <>
      {/* Breadcrumb */}
      <nav aria-label="مسیر صفحه">
        <ol className="flex items-center gap-2 text-sm text-ink-muted flex-wrap">
          <li>
            <Link to="/" className="hover:text-accent transition-colors">صفحه اصلی</Link>
          </li>
          <li aria-hidden="true">/</li>
          <li>
            <Link to="/publishers" className="hover:text-accent transition-colors">ناشران</Link>
          </li>
          <li aria-hidden="true">/</li>
          <li aria-current="page" className="text-ink font-semibold">
            <bdi>{displayPublisherName}</bdi>
          </li>
        </ol>
      </nav>

      {/* Publisher Header */}
      <section className="surface-card rounded-xl p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div className="min-w-0">
            <span className="inline-flex items-center gap-1 text-xs font-bold px-2.5 py-1 rounded-full bg-accent-soft text-accent border border-accent/25 mb-2">
              <Building2 className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
              <span>ناشر</span>
            </span>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-ink">
              <bdi>{displayPublisherName}</bdi>
            </h1>
            {!isLoading && (
              <div className="flex flex-wrap items-center gap-2.5 mt-3 text-sm tabular-nums">
                <span className="px-3 py-1 bg-accent-soft text-accent rounded-lg font-semibold">
                  {formatPersianNumber(totalCount)} نمایشنامهٔ ثبت‌شده
                </span>
                {distinctBooksCount > 0 && (
                  <span className="px-3 py-1 bg-subtle text-ink rounded-lg font-semibold">
                    {formatPersianNumber(distinctBooksCount)} کتاب
                  </span>
                )}
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {canModerate && (
              <button
                type="button"
                onClick={onOpenInfoModal}
                className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-semibold bg-surface border border-border-strong text-ink hover:bg-subtle transition-colors cursor-pointer"
              >
                <Pencil className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
                <span>{hasInfoContent ? 'ویرایش اطلاعات ناشر' : 'افزودن اطلاعات ناشر'}</span>
              </button>
            )}
            <Link
              to={advancedSearchUrl}
              className="inline-flex items-center min-h-[40px] px-4 py-2 rounded-xl text-xs font-bold bg-accent-soft text-accent border border-accent/25 hover:opacity-85 transition-opacity"
            >
              جست‌وجو در آثار این ناشر
            </Link>
          </div>
        </div>

        {/* Publisher Details */}
        <div className="pt-4 border-t border-border space-y-3">
          {(pubProfile?.city || pubProfile?.founded_year || safeWebsiteUrl !== 'about:blank') && (
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-ink-muted tabular-nums">
              {pubProfile?.city && (
                <span className="inline-flex items-center gap-1.5 text-ink font-medium">
                  <MapPin className="w-3.5 h-3.5 text-accent shrink-0" strokeWidth={1.75} aria-hidden="true" />
                  <span><bdi>{pubProfile.city}</bdi></span>
                </span>
              )}
              {pubProfile?.founded_year && (
                <span className="inline-flex items-center gap-1.5 text-ink font-medium">
                  <Calendar className="w-3.5 h-3.5 text-accent shrink-0" strokeWidth={1.75} aria-hidden="true" />
                  <span>تأسیس: {pubProfile.founded_year}</span>
                </span>
              )}
              {safeWebsiteUrl !== 'about:blank' && (
                <a
                  href={safeWebsiteUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-accent hover:underline font-medium"
                >
                  <Globe className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                  <span>وب‌سایت رسمی ناشر</span>
                </a>
              )}
            </div>
          )}

          {pubProfile?.description ? (
            <p className="text-sm text-ink leading-relaxed max-w-[72ch]">
              <bdi>{pubProfile.description}</bdi>
            </p>
          ) : (
            <p className="text-xs text-ink-muted">
              توضیحات و مشخصات رسمی برای <bdi className="font-semibold text-ink">{publisherName}</bdi> هنوز ثبت نشده است.
            </p>
          )}
        </div>
      </section>

      {Boolean(error) && (
        <div role="alert" className="surface-card p-4 border-danger rounded-xl flex items-center justify-between gap-3">
          <p className="text-sm text-danger">خطا در بارگذاری آثار این ناشر. لطفاً دوباره تلاش کنید.</p>
          <button
            type="button"
            onClick={onRefetch}
            className="inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 rounded-lg bg-accent text-accent-fg text-xs font-semibold cursor-pointer shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5 icon-mirror" strokeWidth={1.75} aria-hidden="true" />
            <span>تلاش مجدد</span>
          </button>
        </div>
      )}

      {/* Filter & Sort Controls */}
      <div className="surface-card rounded-xl p-4 space-y-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative flex-1 min-w-[200px]">
            <Search
              className="w-4 h-4 text-ink-muted absolute top-1/2 -translate-y-1/2 start-3 pointer-events-none"
              strokeWidth={1.75}
              aria-hidden="true"
            />
            <input
              type="text"
              dir="rtl"
              value={filterText}
              onChange={(e) => setFilterText(e.target.value)}
              placeholder="فیلتر در عنوان، نویسنده یا مترجم…"
              aria-label="فیلتر متنی در آثار ناشر"
              className="w-full min-h-[38px] ps-9 pe-10 py-1.5 border border-border rounded-lg bg-surface text-sm text-ink placeholder:text-ink-muted focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/25"
            />
            {filterText && (
              <button
                type="button"
                onClick={() => setFilterText('')}
                aria-label="پاک کردن جست‌وجو"
                className="w-9 h-9 inline-flex items-center justify-center rounded-lg absolute top-1/2 -translate-y-1/2 end-0.5 text-ink-muted hover:text-ink hover:bg-subtle cursor-pointer transition-colors"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            )}
          </div>

          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            aria-label="فیلتر بر اساس وضعیت انتشار"
            className="min-h-[38px] px-2.5 py-1.5 border border-border rounded-lg text-xs font-medium bg-surface text-ink focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/25 cursor-pointer"
          >
            <option value="all">همهٔ وضعیت‌ها</option>
            {PUBLICATION_STATUS_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>{opt.label}</option>
            ))}
          </select>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={onResetFilters}
              className="min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-semibold text-danger bg-danger-soft hover:opacity-90 transition-opacity cursor-pointer"
            >
              پاک کردن فیلترها
            </button>
          )}
        </div>

        <div className="flex items-center justify-between gap-3 flex-wrap pt-2 border-t border-border/60">
          <p role="status" aria-live="polite" className="text-xs text-ink-muted tabular-nums">
            {isLoading
              ? 'در حال بارگذاری آثار…'
              : hasActiveFilters
                ? `نمایش ${formatPersianNumber(filteredCount)} از ${formatPersianNumber(resultsCount)} اثر`
                : `نمایش ${formatPersianNumber(resultsCount)} اثر`}
          </p>

          <SortControl value={sortBy} onChange={setSortBy} />
        </div>
      </div>
    </>
  );
}
