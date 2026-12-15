import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Columns2, ExternalLink } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import Modal from '../ui/Modal';
import { getEditionFull } from '../submit/submitActions';
import { joinNamesFromArray } from '../../utils/textUtils';
import { formatPersianNumber, formatPersianYear } from '../../utils/bilingual';
import {
  getCastAgeGroupLabel,
  getPublicationStatusLabel,
  getSourceLanguageLabel,
} from '../../constants/editionConstants';
import { toast } from 'sonner';
import type { Edition, Work } from '../../types';

interface ComparisonEditionRow {
  id: string;
  work_id: string;
  title_fa: string;
  translator_fa: string[] | null;
  publisher: string | null;
  publication_year_solar: number | null;
  publication_status: string;
  page_count: number | null;
  page_range: string | null;
  isbn: string | null;
  is_in_collection: boolean;
  collection_title: string | null;
  cast_men: number | null;
  cast_women: number | null;
  cast_nonspecific: number | null;
  cast_total: number | null;
  duration_minutes: number | null;
  cast_age_groups: string[] | null;
  synopsis: string | null;
  is_verified: boolean;
  books?: {
    id: string;
    title_fa: string;
    total_page_count: number | null;
  } | null;
  edition_tags?: Array<{
    taxonomy?: {
      label_fa?: string | null;
    } | null;
  }> | null;
}

async function fetchEditionsForComparison(workId: string): Promise<ComparisonEditionRow[]> {
  if (!supabase) return [];
  const { data, error } = await supabase
    .from('farsi_editions')
    .select(`
      id,
      work_id,
      title_fa,
      translator_fa,
      publisher,
      publication_year_solar,
      publication_status,
      page_count,
      page_range,
      isbn,
      is_in_collection,
      collection_title,
      cast_men,
      cast_women,
      cast_nonspecific,
      cast_total,
      duration_minutes,
      cast_age_groups,
      synopsis,
      is_verified,
      books (
        id,
        title_fa,
        total_page_count
      ),
      edition_tags (
        taxonomy (
          label_fa
        )
      )
    `)
    .eq('work_id', workId)
    .order('publication_year_solar', { ascending: false, nullsFirst: false });

  if (error) throw error;
  return (data as unknown as ComparisonEditionRow[] | null) || [];
}

export interface CompareEditionsModalProps {
  work: Work | null | undefined;
  currentEditionId?: string | null;
  onClose: () => void;
  onOpenFullEdition?: (edition: Edition) => void;
}

export default function CompareEditionsModal({
  work,
  currentEditionId = null,
  onClose,
  onOpenFullEdition,
}: CompareEditionsModalProps) {
  const [openingId, setOpeningId] = useState<string | null>(null);
  const workId = work?.id;

  const { data: editions = [], isLoading, isError, refetch } = useQuery({
    queryKey: ['compare_work_editions', workId],
    queryFn: () => fetchEditionsForComparison(workId || ''),
    enabled: Boolean(workId),
  });

  if (!work || !workId) return null;

  const handleOpenFull = async (editionId: string) => {
    if (!onOpenFullEdition) return;
    setOpeningId(editionId);
    try {
      const full = await getEditionFull(editionId);
      if (full) {
        onOpenFullEdition(full);
      } else {
        toast.error('اطلاعات نسخه یافت نشد.');
      }
    } catch (err) {
      console.error('Error opening full edition from compare modal:', err);
      toast.error('خطا در بارگذاری نسخه.');
    } finally {
      setOpeningId(null);
    }
  };

  const primaryTitle = work.original_title || work.title_en || editions[0]?.title_fa || 'اثر';
  const subtitle =
    work.title_en && work.title_en !== primaryTitle
      ? work.title_en
      : undefined;

  return (
    <Modal
      onClose={onClose}
      title={`مقایسهٔ نسخه‌های «${primaryTitle}»`}
      subtitle={subtitle}
      maxWidth="max-w-5xl"
    >
      <div className="p-6 space-y-5">
        {/* Shared Work Identity */}
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-ink-muted pb-3 border-b border-border">
          <span>
            نویسنده: <strong className="text-ink"><bdi>{joinNamesFromArray(work.playwright_fa) || '—'}</bdi></strong>
          </span>
          {work.source_language && (
            <span>
              زبان اصلی: <strong className="text-ink">{getSourceLanguageLabel(work.source_language)}</strong>
            </span>
          )}
          <span className="inline-flex items-center gap-1 text-accent font-semibold tabular-nums">
            <Columns2 className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
            {formatPersianNumber(editions.length)} نسخه
          </span>
        </div>

        {isLoading ? (
          <p className="text-sm text-ink-muted text-center py-8">در حال بارگذاری نسخه‌ها برای مقایسه…</p>
        ) : isError ? (
          <div className="text-center py-8 space-y-2">
            <p className="text-sm text-danger">خطا در دریافت اطلاعات نسخه‌ها برای مقایسه.</p>
            <button
              type="button"
              onClick={() => refetch()}
              className="px-3 py-1.5 rounded-lg bg-accent-soft text-accent text-xs font-semibold hover:opacity-90 cursor-pointer"
            >
              تلاش مجدد
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 items-stretch">
            {editions.map((ed) => {
              const tags =
                ed.edition_tags
                  ?.map((et) => et.taxonomy?.label_fa)
                  .filter((label): label is string => Boolean(label)) || [];
              const isCurrent = ed.id === currentEditionId;
              const bookInfo = ed.books;
              const castParts = [
                ed.cast_women ? `${formatPersianNumber(ed.cast_women)} زن` : null,
                ed.cast_men ? `${formatPersianNumber(ed.cast_men)} مرد` : null,
                ed.cast_nonspecific ? `${formatPersianNumber(ed.cast_nonspecific)} نامشخص` : null,
              ].filter((part): part is string => Boolean(part));

              return (
                <article
                  key={ed.id}
                  className={`rounded-xl border p-4 flex flex-col justify-between gap-4 ${
                    isCurrent
                      ? 'border-accent bg-accent-soft/20'
                      : 'border-border bg-surface'
                  }`}
                >
                  <div className="space-y-3">
                    <div className="space-y-1">
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="text-base font-bold text-ink">
                          <bdi>{ed.title_fa}</bdi>
                        </h3>
                        {isCurrent && (
                          <span className="px-2 py-0.5 rounded-full bg-accent text-accent-fg text-xs font-semibold shrink-0">
                            انتخاب‌شده
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-ink-muted">
                        مترجم:{' '}
                        <strong className="text-ink">
                          <bdi>{joinNamesFromArray(ed.translator_fa || []) || '—'}</bdi>
                        </strong>
                      </p>
                    </div>

                    <dl className="space-y-1.5 text-xs tabular-nums border-t border-border/70 pt-3">
                      <div className="flex justify-between gap-2">
                        <dt className="text-ink-muted">ناشر:</dt>
                        <dd className="font-medium text-ink text-end"><bdi>{ed.publisher || '—'}</bdi></dd>
                      </div>
                      <div className="flex justify-between gap-2">
                        <dt className="text-ink-muted">سال انتشار:</dt>
                        <dd className="font-medium text-ink">
                          {ed.publication_year_solar ? formatPersianYear(ed.publication_year_solar) : '—'}
                        </dd>
                      </div>
                      <div className="flex justify-between gap-2">
                        <dt className="text-ink-muted">وضعیت:</dt>
                        <dd className="font-medium text-ink">{getPublicationStatusLabel(ed.publication_status)}</dd>
                      </div>
                      <div className="flex justify-between gap-2">
                        <dt className="text-ink-muted">صفحات نمایشنامه:</dt>
                        <dd className="font-medium text-ink">
                          {ed.page_count
                            ? `${formatPersianNumber(ed.page_count)} صفحه`
                            : ed.page_range
                              ? `ص ${ed.page_range}`
                              : '—'}
                        </dd>
                      </div>
                      <div className="flex justify-between gap-2">
                        <dt className="text-ink-muted">کل کتاب:</dt>
                        <dd className="font-medium text-ink">
                          {ed.is_in_collection && bookInfo?.total_page_count
                            ? `${formatPersianNumber(bookInfo.total_page_count)} صفحه`
                            : '—'}
                        </dd>
                      </div>
                      <div className="flex justify-between gap-2">
                        <dt className="text-ink-muted">شابک:</dt>
                        <dd className="font-medium text-ink" dir="ltr">{ed.isbn || '—'}</dd>
                      </div>
                      <div className="flex justify-between gap-2">
                        <dt className="text-ink-muted">بازیگران:</dt>
                        <dd className="font-medium text-ink text-end">
                          {ed.cast_total
                            ? `${ed.cast_total === 1 ? 'مونولوگ' : `${formatPersianNumber(ed.cast_total)} نفر`}${
                                castParts.length > 0 ? ` (${castParts.join('، ')})` : ''
                              }`
                            : 'نامشخص'}
                        </dd>
                      </div>
                      <div className="flex justify-between gap-2">
                        <dt className="text-ink-muted">زمان اجرا:</dt>
                        <dd className="font-medium text-ink">
                          {ed.duration_minutes ? `${formatPersianNumber(ed.duration_minutes)} دقیقه` : '—'}
                        </dd>
                      </div>
                    </dl>

                    {Array.isArray(ed.cast_age_groups) && ed.cast_age_groups.length > 0 && (
                      <div className="flex flex-wrap gap-1 pt-1">
                        {ed.cast_age_groups.map((g) => (
                          <span key={g} className="px-2 py-0.5 rounded-full bg-accent-soft text-accent text-xs font-medium">
                            {getCastAgeGroupLabel(g)}
                          </span>
                        ))}
                      </div>
                    )}

                    {tags.length > 0 && (
                      <div className="flex flex-wrap gap-1">
                        {tags.map((t) => (
                          <span key={t} className="px-2 py-0.5 rounded-full bg-subtle text-ink-muted text-xs">
                            <bdi>{t}</bdi>
                          </span>
                        ))}
                      </div>
                    )}

                    {ed.synopsis && (
                      <p className="text-xs text-ink-muted line-clamp-3 pt-2 border-t border-border/70">
                        <bdi>{ed.synopsis}</bdi>
                      </p>
                    )}
                  </div>

                  <button
                    type="button"
                    disabled={openingId === ed.id}
                    onClick={() => handleOpenFull(ed.id)}
                    className="w-full min-h-[38px] px-3 py-1.5 rounded-lg bg-accent hover:bg-accent-hover text-accent-fg text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors duration-150 cursor-pointer disabled:opacity-60"
                  >
                    <ExternalLink className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
                    <span>{openingId === ed.id ? 'در حال بارگذاری…' : 'دیدن کارت کامل'}</span>
                  </button>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </Modal>
  );
}
