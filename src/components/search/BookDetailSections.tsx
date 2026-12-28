import React from 'react';
import { Link } from 'react-router-dom';
import { Building2, ExternalLink, Library } from 'lucide-react';
import { sanitizeUrl } from '../../utils/textUtils';
import { formatPersianNumber, formatPersianYear } from '../../utils/bilingual';
import { getPublicationStatusLabel } from '../../constants/editionConstants';
import type { Book, ExternalReference } from '../../types';

interface ExternalReferencesSectionProps {
  refs: Array<Pick<ExternalReference, 'url' | 'title'> & { id?: string }>;
  title?: string;
  headingAs?: 'h2' | 'h3';
}

export function ExternalReferencesSection({
  refs,
  title = 'لینک‌های خارجی',
  headingAs = 'h2',
}: ExternalReferencesSectionProps) {
  if (!refs || refs.length === 0) return null;

  const Heading = headingAs;
  return (
    <section className="pt-4 border-t border-border">
      <Heading className="text-sm font-bold text-accent mb-3">{title}</Heading>
      <div className="space-y-2">
        {refs.map((ref, idx) => {
          const safeHref = sanitizeUrl(ref.url);
          if (safeHref === 'about:blank') return null;
          let host = '';
          try {
            host = new URL(safeHref).hostname.replace(/^www\./, '');
          } catch {
            host = ref.url;
          }
          return (
            <a
              key={ref.id || `${ref.url}-${idx}`}
              href={safeHref}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-between gap-3 min-h-[44px] px-3 py-2.5 rounded-xl bg-subtle/60 dark:bg-canvas/60 hover:bg-accent-soft/70 dark:hover:bg-accent-soft/80 border border-border hover:border-accent/40 transition-colors group"
            >
              <span className="inline-flex items-center gap-2 min-w-0">
                <ExternalLink className="w-4 h-4 text-accent shrink-0" strokeWidth={1.75} aria-hidden="true" />
                <span className="text-sm font-medium text-ink group-hover:text-accent truncate" title={ref.title || host}>
                  {ref.title ? <bdi>{ref.title}</bdi> : <bdi dir="ltr">{host}</bdi>}
                </span>
              </span>
              <span className="text-xs text-ink-muted shrink-0 truncate max-w-[160px]" dir="ltr" title={host}>
                {host}
              </span>
            </a>
          );
        })}
      </div>
    </section>
  );
}

interface BookBibliographicSectionProps {
  book: Book;
  playCount: number;
  headingAs?: 'h2' | 'h3';
  inRouter?: boolean;
  showBookType?: boolean;
  showPublisherIcon?: boolean;
  onNavigate?: () => void;
}

export function BookBibliographicSection({
  book,
  playCount,
  headingAs = 'h2',
  inRouter = true,
  showBookType = false,
  showPublisherIcon = false,
  onNavigate,
}: BookBibliographicSectionProps) {
  const Heading = headingAs;

  return (
    <section>
      <Heading className="text-sm font-bold text-accent mb-3 flex items-center gap-1.5">
        {showBookType && <Library className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />}
        <span>شناسنامهٔ کتاب</span>
      </Heading>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
        {showBookType && (
          <div>
            <span className="text-ink-muted">نوع کتاب:</span>{' '}
            <strong className="text-ink tabular-nums">
              {book.is_collection
                ? `مجموعه (${formatPersianNumber(playCount)} نمایشنامه)`
                : 'تک‌نمایشنامه'}
            </strong>
          </div>
        )}
        <div>
          <span className="text-ink-muted">ناشر:</span>{' '}
          {book.publisher && inRouter ? (
            <Link
              to={`/publishers/${encodeURIComponent(book.publisher)}`}
              onClick={onNavigate}
              className="inline-flex items-center gap-1 font-bold text-accent hover:underline"
            >
              {showPublisherIcon && (
                <Building2 className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
              )}
              <bdi>{book.publisher}</bdi>
            </Link>
          ) : (
            <strong className="text-ink">
              <bdi>{book.publisher || '—'}</bdi>
            </strong>
          )}
        </div>
        <div>
          <span className="text-ink-muted">سال چاپ اول (شمسی):</span>{' '}
          <strong className="text-ink tabular-nums">
            {book.publication_year_solar ? formatPersianYear(book.publication_year_solar) : '—'}
          </strong>
        </div>
        <div>
          <span className="text-ink-muted">تعداد کل صفحات کتاب:</span>{' '}
          <strong className="text-ink tabular-nums">
            {book.total_page_count ? `${formatPersianNumber(book.total_page_count)} صفحه` : '—'}
          </strong>
        </div>
        <div>
          <span className="text-ink-muted">شابک:</span>{' '}
          <strong className="text-ink font-mono text-xs tabular-nums" dir="ltr">
            <bdi>{book.isbn || '—'}</bdi>
          </strong>
        </div>
        <div>
          <span className="text-ink-muted">وضعیت انتشار:</span>{' '}
          <strong className="text-ink">{getPublicationStatusLabel(book.publication_status)}</strong>
        </div>
      </div>
    </section>
  );
}
