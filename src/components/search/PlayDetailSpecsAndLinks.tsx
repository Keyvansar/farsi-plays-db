import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { BookOpen, Building2, ExternalLink, Library, PenLine } from 'lucide-react';
import { joinNamesFromArray, sanitizeUrl } from '../../utils/textUtils';
import { formatPersianNumber, formatPersianYear, formatWrittenYear } from '../../utils/bilingual';
import {
  getCastAgeGroupLabel,
  getPublicationStatusLabel,
  getSourceLanguageLabel,
} from '../../constants/editionConstants';
import type { Edition, ExternalReference } from '../../types';

export interface SpecRow {
  key: string;
  label: string;
  value: React.ReactNode;
  ltr?: boolean;
}

export function QuietExternalLinks({
  refs,
  headingAs: Heading,
  compact = false,
}: {
  refs: Array<Pick<ExternalReference, 'url' | 'title'> & { id?: string }>;
  headingAs: 'h2' | 'h3';
  compact?: boolean;
}) {
  const safeRefs = (refs || [])
    .map((ref) => {
      const safeHref = sanitizeUrl(ref.url);
      if (safeHref === 'about:blank') return null;
      let host = '';
      try {
        host = new URL(safeHref).hostname.replace(/^www\./, '');
      } catch {
        host = ref.url;
      }
      return { ref, safeHref, host };
    })
    .filter(
      (
        item,
      ): item is {
        ref: Pick<ExternalReference, 'url' | 'title'> & { id?: string };
        safeHref: string;
        host: string;
      } => Boolean(item),
    );

  if (safeRefs.length === 0) return null;

  if (compact) {
    return (
      <div className="pt-3 border-t border-border">
        <Heading className="text-xs font-semibold text-ink-muted mb-2">منابع خارجی</Heading>
        <ul className="space-y-1.5">
          {safeRefs.map(({ ref, safeHref, host }, idx) => (
            <li key={ref.id || `${ref.url}-${idx}`}>
              <a
                href={safeHref}
                target="_blank"
                rel="noopener noreferrer"
                title={ref.title || host}
                className="w-full text-start text-xs font-medium text-accent hover:text-accent-hover inline-flex items-center justify-between gap-2 py-1 transition-colors"
              >
                <span className="truncate min-w-0">
                  {ref.title ? <bdi>{ref.title}</bdi> : <bdi dir="ltr">{host}</bdi>}
                </span>
                <ExternalLink className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
              </a>
            </li>
          ))}
        </ul>
      </div>
    );
  }

  return (
    <section className="pt-5 border-t border-border">
      <Heading className="text-sm font-bold text-ink mb-3">منابع خارجی</Heading>
      <ul className="divide-y divide-border/70">
        {safeRefs.map(({ ref, safeHref, host }, idx) => (
          <li key={ref.id || `${ref.url}-${idx}`} className="py-2 first:pt-0 last:pb-0">
            <a
              href={safeHref}
              target="_blank"
              rel="noopener noreferrer"
              className="group flex items-center justify-between gap-3 py-1 transition-colors"
            >
              <span className="inline-flex items-center gap-2 min-w-0 text-sm font-medium text-ink group-hover:text-accent">
                <ExternalLink
                  className="w-3.5 h-3.5 text-ink-muted group-hover:text-accent shrink-0"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
                <span className="truncate min-w-0" title={ref.title || host}>
                  {ref.title ? <bdi>{ref.title}</bdi> : <bdi dir="ltr">{host}</bdi>}
                </span>
              </span>
              <span className="text-xs text-ink-muted shrink-0 truncate max-w-[160px]" dir="ltr" title={host}>
                {host}
              </span>
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function PlayDetailSpecList({
  edition,
  isPage,
  inRouter,
  onCloseModal,
  onSelectBook,
  gridClass,
}: {
  edition: Edition;
  isPage: boolean;
  inRouter: boolean;
  onCloseModal?: () => void;
  onSelectBook?: (bookId: string) => void;
  gridClass: string;
}) {
  const work = edition.works;
  const writtenYearLabel = formatWrittenYear(
    edition.original_year,
    work?.source_language,
    edition.original_year_calendar,
  );
  const ageGroupLabels = Array.isArray(edition.cast_age_groups)
    ? edition.cast_age_groups.map((group) => getCastAgeGroupLabel(group)).filter(Boolean)
    : [];
  const castBreakdownParts = [
    edition.cast_women ? `${formatPersianNumber(edition.cast_women)} زن` : null,
    edition.cast_men ? `${formatPersianNumber(edition.cast_men)} مرد` : null,
    edition.cast_nonspecific ? `${formatPersianNumber(edition.cast_nonspecific)} نامشخص` : null,
  ].filter((part): part is string => Boolean(part));

  const specRows: SpecRow[] = [
    {
      key: 'status',
      label: 'وضعیت نشر',
      value: getPublicationStatusLabel(edition.publication_status),
    },
  ];

  if (work?.source_language) {
    specRows.push({
      key: 'language',
      label: 'زبان اصلی',
      value: getSourceLanguageLabel(work.source_language),
    });
  }

  if (edition.translated_from_language) {
    specRows.push({
      key: 'translated-from',
      label: 'ترجمه از زبان',
      value: getSourceLanguageLabel(edition.translated_from_language),
    });
  }

  if (writtenYearLabel) {
    specRows.push({
      key: 'written-year',
      label: 'تاریخ نگارش',
      value: writtenYearLabel,
    });
  }

  if (edition.publisher) {
    specRows.push({
      key: 'publisher',
      label: 'ناشر',
      value: inRouter ? (
        <Link
          to={`/publishers/${encodeURIComponent(edition.publisher)}`}
          onClick={onCloseModal}
          className="inline-flex items-center gap-1 font-semibold text-accent hover:underline underline-offset-4"
        >
          {isPage && (
            <Building2 className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
          )}
          <bdi>{edition.publisher}</bdi>
        </Link>
      ) : (
        <bdi>{edition.publisher}</bdi>
      ),
    });
  }

  if (edition.publication_year_solar || edition.publication_year_gregorian) {
    const solar = edition.publication_year_solar
      ? formatPersianYear(edition.publication_year_solar)
      : null;
    const gregorian = edition.publication_year_gregorian
      ? formatPersianYear(edition.publication_year_gregorian)
      : null;
    specRows.push({
      key: 'first-print',
      label: 'چاپ اول',
      value: solar && gregorian ? `${solar} (${gregorian})` : solar || gregorian,
    });
  }

  if (edition.is_in_collection || edition.book_is_collection) {
    if (edition.page_count || edition.page_range) {
      specRows.push({
        key: 'play-pages',
        label: 'صفحات نمایشنامه',
        value: edition.page_count
          ? `${formatPersianNumber(edition.page_count)} صفحه`
          : `ص ${edition.page_range}`,
      });
    }
    if (edition.book_total_page_count) {
      specRows.push({
        key: 'book-pages',
        label: 'صفحات کل کتاب',
        value: `${formatPersianNumber(edition.book_total_page_count)} صفحه`,
      });
    }
  } else if (edition.page_count || edition.book_total_page_count) {
    specRows.push({
      key: 'pages',
      label: 'تعداد صفحات',
      value: `${formatPersianNumber(edition.page_count || edition.book_total_page_count || 0)} صفحه`,
    });
  }

  if (edition.isbn) {
    specRows.push({
      key: 'isbn',
      label: 'شابک',
      value: edition.isbn,
      ltr: true,
    });
  }

  if (isPage && edition.book_id) {
    specRows.push({
      key: 'book-ref',
      label: 'کتاب مرجع',
      value: (
        <Link
          to={`/book/${edition.book_id}`}
          className="inline-flex items-center gap-1 font-semibold text-accent hover:underline underline-offset-4"
        >
          <BookOpen className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
          <bdi>{edition.book_title_fa || edition.collection_title || 'مشاهدهٔ کتاب'}</bdi>
        </Link>
      ),
    });
  } else if (
    !isPage &&
    (edition.book_title_fa || edition.collection_title) &&
    (edition.is_in_collection || edition.book_is_collection)
  ) {
    specRows.push({
      key: 'collection-book',
      label: 'کتاب مجموعه',
      value:
        edition.book_id && onSelectBook ? (
          <button
            type="button"
            onClick={() => onSelectBook(edition.book_id!)}
            className="inline-flex items-center gap-1 font-semibold text-accent hover:underline underline-offset-4 cursor-pointer"
          >
            <Library className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
            <bdi>{edition.book_title_fa || edition.collection_title}</bdi>
            {(edition.book_play_count ?? 0) > 1 && (
              <span className="text-xs font-normal text-ink-muted">
                ({formatPersianNumber(edition.book_play_count ?? 0)} اثر)
              </span>
            )}
          </button>
        ) : (
          <bdi>{edition.book_title_fa || edition.collection_title}</bdi>
        ),
    });
  }

  if (castBreakdownParts.length > 0) {
    specRows.push({
      key: 'cast-breakdown',
      label: 'ترکیب بازیگران',
      value: castBreakdownParts.join(' · '),
    });
  }

  if (ageGroupLabels.length > 0) {
    specRows.push({
      key: 'age-groups',
      label: 'ردهٔ سنی',
      value: ageGroupLabels.join(' · '),
    });
  }

  if (work?.playwright_latin && work.playwright_latin.length > 0) {
    specRows.push({
      key: 'playwright-latin',
      label: 'نویسنده (لاتین)',
      value: joinNamesFromArray(work.playwright_latin),
      ltr: true,
    });
  }

  if (edition.translator_latin && edition.translator_latin.length > 0) {
    specRows.push({
      key: 'translator-latin',
      label: 'مترجم (لاتین)',
      value: joinNamesFromArray(edition.translator_latin),
      ltr: true,
    });
  }

  return (
    <dl className={gridClass}>
      {specRows.map((row) => (
        <div
          key={row.key}
          className="py-2 flex items-baseline justify-between gap-3 border-b border-border/60 last:border-b-0"
        >
          <dt className="text-ink-muted shrink-0">{row.label}</dt>
          <dd
            className={`text-ink font-medium text-end min-w-0 break-words ${row.ltr ? 'tabular-nums' : ''}`}
            dir={row.ltr ? 'ltr' : undefined}
          >
            <bdi>{row.value}</bdi>
          </dd>
        </div>
      ))}
    </dl>
  );
}

export function PlayDetailSynopsisSection({
  edition,
  tags,
  isPage,
  headingAs: Heading,
  onCompleteField,
}: {
  edition: Edition;
  tags: string[];
  isPage: boolean;
  headingAs: 'h2' | 'h3';
  onCompleteField?: (fieldKey: string) => void;
}) {
  const [expandedSynopsisEditionId, setExpandedSynopsisEditionId] = useState<string | null>(null);
  const synopsisExpanded = expandedSynopsisEditionId === edition.id;

  const isLongSynopsis =
    Boolean(edition.synopsis) &&
    ((edition.synopsis?.length ?? 0) > 360 || (edition.synopsis?.split('\n').length ?? 0) > 6);
  const clampSynopsisInModal = !isPage && isLongSynopsis && !synopsisExpanded;

  if (!edition.synopsis && tags.length === 0 && !isPage) {
    return null;
  }

  return (
    <section aria-label="خلاصهٔ نمایشنامه">
      {edition.synopsis ? (
        <>
          <Heading className="text-xs font-semibold text-ink-muted mb-2">خلاصهٔ نمایشنامه</Heading>
          <p
            className={`text-sm sm:text-[15px] text-ink leading-[1.9] max-w-[70ch] whitespace-pre-line min-w-0 [overflow-wrap:anywhere] ${
              clampSynopsisInModal ? 'line-clamp-6' : ''
            }`}
          >
            <bdi>{edition.synopsis}</bdi>
          </p>
          {!isPage && isLongSynopsis && (
            <button
              type="button"
              aria-expanded={synopsisExpanded}
              onClick={() =>
                setExpandedSynopsisEditionId((prev) => (prev === edition.id ? null : edition.id))
              }
              className="mt-2 inline-flex items-center min-h-[44px] sm:min-h-[36px] text-xs font-semibold text-accent hover:underline cursor-pointer"
            >
              {synopsisExpanded ? 'نمایش کمتر' : 'نمایش کامل خلاصه'}
            </button>
          )}
        </>
      ) : isPage ? (
        <div className="rounded-xl border border-dashed border-border-strong bg-subtle/45 dark:bg-canvas/55 p-4 sm:p-5 space-y-3">
          <div className="space-y-1">
            <Heading className="text-sm font-bold text-ink">خلاصهٔ نمایشنامه</Heading>
            <p className="text-xs sm:text-sm text-ink-muted leading-7">
              {tags.length > 0
                ? 'هنوز خلاصه‌ای برای این نمایشنامه ثبت نشده است. اگر این متن را خوانده‌اید، با افزودن خلاصه‌ای کوتاه به شناخت بهتر اثر کمک کنید.'
                : 'هنوز خلاصه‌ای برای این نمایشنامه در آرشیو ثبت نشده است. اگر این متن را خوانده‌اید، می‌توانید با افزودن خلاصه یا مشخصات اجرایی به تکمیل این پرونده کمک کنید.'}
            </p>
          </div>
          {onCompleteField && (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => onCompleteField('synopsis')}
                className="inline-flex items-center justify-center gap-1.5 min-h-[44px] sm:min-h-[38px] px-3.5 py-1.5 rounded-lg bg-surface dark:bg-elevated border border-border-strong hover:border-accent hover:text-accent text-xs font-semibold text-ink transition-colors cursor-pointer"
              >
                <PenLine className="w-3.5 h-3.5 text-accent shrink-0" strokeWidth={1.75} aria-hidden="true" />
                <span>افزودن خلاصهٔ نمایشنامه</span>
              </button>
              {edition.cast_total == null && (
                <button
                  type="button"
                  onClick={() => onCompleteField('cast_total')}
                  className="inline-flex items-center justify-center gap-1.5 min-h-[44px] sm:min-h-[38px] px-3.5 py-1.5 rounded-lg border border-border bg-surface dark:bg-elevated hover:border-accent hover:text-accent text-xs font-medium text-ink-muted transition-colors cursor-pointer"
                >
                  <span>افزودن تعداد بازیگران</span>
                </button>
              )}
            </div>
          )}
        </div>
      ) : null}

      {tags.length > 0 && (
        <p className={`text-xs text-ink-muted leading-relaxed ${edition.synopsis || isPage ? 'mt-3' : ''}`}>
          <span className="font-medium text-ink">موضوع‌ها: </span>
          {tags.map((tag, idx) => (
            <React.Fragment key={tag}>
              {idx > 0 && <span aria-hidden="true"> · </span>}
              <bdi>{tag}</bdi>
            </React.Fragment>
          ))}
        </p>
      )}
    </section>
  );
}
