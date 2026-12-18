import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { BookmarkCheck, ExternalLink, RotateCcw, Search, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { useMySavedSearches } from '../../hooks/useUserAccount';
import { deleteSavedSearch, isAccountMigrationMissingError } from './accountActions';
import { invalidateAccountQueries } from '../../utils/cacheInvalidation';
import { extractErrorMessage } from '../../utils/formErrorUtils';
import type { UserSavedSearch } from '../../types';

interface SavedSearchesSectionProps {
  userId: string;
}

const VIEW_MODE_LABELS: Record<UserSavedSearch['view_mode'], string> = {
  editions: 'نمایشنامه‌ها',
  books: 'کتاب‌ها',
  productions: 'اجراها',
};

function summarizeSavedSearch(item: UserSavedSearch): string[] {
  const parts: string[] = [VIEW_MODE_LABELS[item.view_mode] || 'نمایشنامه‌ها'];
  const f = item.filters_json || {};

  if (typeof f.query === 'string' && f.query.trim()) {
    parts.push(`عبارت: «${f.query.trim()}»`);
  }
  if (Array.isArray(f.playwrights) && f.playwrights.length > 0) {
    parts.push(`نویسنده: ${f.playwrights.join('، ')}`);
  }
  if (Array.isArray(f.translators) && f.translators.length > 0) {
    parts.push(`مترجم: ${f.translators.join('، ')}`);
  }
  if (Array.isArray(f.publishers) && f.publishers.length > 0) {
    parts.push(`ناشر: ${f.publishers.join('، ')}`);
  }
  if (Array.isArray(f.tags) && f.tags.length > 0) {
    parts.push(`موضوع: ${f.tags.join('، ')}`);
  }
  if (f.monologueOnly === true) {
    parts.push('فقط مونولوگ');
  }
  if (typeof f.castMin === 'string' && f.castMin) {
    parts.push(`حداقل ${f.castMin} بازیگر`);
  }
  if (typeof f.castMax === 'string' && f.castMax) {
    parts.push(`حداکثر ${f.castMax} بازیگر`);
  }
  if (typeof f.sourceType === 'string' && f.sourceType !== 'all') {
    parts.push(f.sourceType === 'fa' ? 'تألیف فارسی' : 'ترجمه');
  }

  return parts;
}

export default function SavedSearchesSection({ userId }: SavedSearchesSectionProps) {
  const queryClient = useQueryClient();
  const { data: searches = [], isLoading, isError, error, refetch } = useMySavedSearches(userId);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const handleDelete = async (id: string) => {
    setDeletingId(id);
    try {
      await deleteSavedSearch(id);
      invalidateAccountQueries(queryClient);
      toast.success('جست‌وجوی ذخیره‌شده حذف شد.');
    } catch (err) {
      toast.error(extractErrorMessage(err, 'خطا در حذف جست‌وجو'));
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <section className="surface-card rounded-xl p-6 space-y-5" aria-labelledby="saved-searches-heading">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 id="saved-searches-heading" className="text-lg font-bold text-ink">
            جست‌وجوهای ذخیره‌شده
          </h2>
          <p className="text-xs text-ink-muted mt-0.5 leading-relaxed">
            فیلترها و جست‌وجوهای پرتکرار خود را ذخیره کنید تا با یک کلیک به همان نتایج بازگردید.
          </p>
        </div>

        <Link
          to="/works"
          className="inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 rounded-lg bg-accent-soft text-accent text-xs font-semibold hover:opacity-90 transition-opacity whitespace-nowrap shrink-0"
        >
          <Search className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
          <span>جست‌وجوی جدید</span>
        </Link>
      </div>

      {isLoading ? (
        <div className="space-y-3 animate-pulse" role="status" aria-live="polite">
          <div className="h-16 rounded-xl bg-subtle" />
          <div className="h-16 rounded-xl bg-subtle" />
        </div>
      ) : isError ? (
        isAccountMigrationMissingError(error) ? (
          <div className="p-4 rounded-xl bg-subtle border border-border text-xs text-ink-muted leading-relaxed">
            بخش جست‌وجوهای ذخیره‌شده پس از اعمال مایگریشن جدید پایگاه داده فعال می‌شود.
          </div>
        ) : (
          <div
            role="alert"
            className="p-4 rounded-xl bg-danger-soft/70 border border-danger/25 flex items-center justify-between gap-3 text-xs text-danger"
          >
            <span>{extractErrorMessage(error, 'خطا در دریافت جست‌وجوهای ذخیره‌شده')}</span>
            <button
              type="button"
              onClick={() => refetch()}
              className="inline-flex items-center gap-1 font-semibold text-accent hover:underline cursor-pointer shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
              <span>تلاش مجدد</span>
            </button>
          </div>
        )
      ) : searches.length === 0 ? (
        <div className="py-10 text-center space-y-2">
          <BookmarkCheck className="w-8 h-8 text-ink-muted/60 mx-auto" strokeWidth={1.5} aria-hidden="true" />
          <p className="text-sm font-medium text-ink">هنوز جست‌وجویی ذخیره نکرده‌اید.</p>
          <p className="text-xs text-ink-muted max-w-md mx-auto leading-relaxed">
            در صفحهٔ اصلی، پس از اعمال فیلترهای دلخواه (مثلاً تعداد بازیگران، ژانر یا ناشر)، دکمهٔ «ذخیرهٔ این جست‌وجو» را بزنید.
          </p>
        </div>
      ) : (
        <ul className="divide-y divide-border">
          {searches.map((item) => {
            const targetUrl = item.query_string ? `/works?${item.query_string}` : '/works';
            const summaryParts = summarizeSavedSearch(item);
            return (
              <li
                key={item.id}
                className="py-3.5 first:pt-1 last:pb-1 flex flex-wrap items-start justify-between gap-3"
              >
                <div className="min-w-0 space-y-1">
                  <Link
                    to={targetUrl}
                    className="text-sm font-bold text-ink hover:text-accent transition-colors inline-flex items-center gap-1.5"
                  >
                    <bdi>{item.name}</bdi>
                    <ExternalLink className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                  </Link>
                  <p className="text-xs text-ink-muted tabular-nums leading-relaxed">
                    {[
                      ...summaryParts,
                      new Date(item.created_at).toLocaleDateString('fa-IR'),
                    ].join(' · ')}
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <Link
                    to={targetUrl}
                    className="min-h-[34px] px-3 py-1 rounded-lg bg-subtle hover:bg-accent-soft text-xs font-semibold text-ink hover:text-accent inline-flex items-center gap-1 transition-colors"
                  >
                    <span>اجرا</span>
                  </Link>
                  <button
                    type="button"
                    disabled={deletingId === item.id}
                    onClick={() => handleDelete(item.id)}
                    aria-label={`حذف جست‌وجوی ${item.name}`}
                    className="min-h-[34px] min-w-[34px] inline-flex items-center justify-center rounded-lg border border-border bg-surface text-ink-muted hover:text-danger hover:border-danger transition-colors cursor-pointer disabled:opacity-50"
                  >
                    <Trash2 className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
