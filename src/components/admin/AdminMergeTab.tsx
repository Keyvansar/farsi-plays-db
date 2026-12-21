import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeftRight, Check, ExternalLink, Merge, Search } from 'lucide-react';
import { toast } from 'sonner';
import { formatPersianNumber } from '../../utils/bilingual';
import { extractErrorMessage } from '../../utils/formErrorUtils';
import { invalidateCatalogQueries } from '../../utils/cacheInvalidation';
import { getPersonProfilePath } from '../../constants/editionConstants';
import Modal from '../ui/Modal';
import {
  fetchAdminMergeRecordDetails,
  getSafeInternalHref,
  isAdminMigrationMissingError,
  mergeAdminBooks,
  mergeAdminEditions,
  mergeAdminPerson,
  mergeAdminPublishers,
  searchAdminMergeCandidates,
  type MergeCandidateItem,
  type MergeEntityKind,
  type MergeFieldChoice,
  type MergeFieldChoiceMap,
} from './adminActions';

export interface MergeInitialDraft {
  kind: MergeEntityKind;
  source?: MergeCandidateItem | null;
  target?: MergeCandidateItem | null;
}

interface AdminMergeTabProps {
  initialDraft?: MergeInitialDraft | null;
  onMerged: () => void;
}

const KIND_ITEMS: Array<{ key: MergeEntityKind; label: string; countUnit: string; searchHint: string }> = [
  {
    key: 'edition',
    label: 'نمایشنامه‌ها و نسخه‌ها',
    countUnit: 'اجرا',
    searchHint: 'جستجو با عنوان فارسی، عنوان اصلی، نویسنده، ناشر یا شابک…',
  },
  {
    key: 'book',
    label: 'کتاب‌ها',
    countUnit: 'نمایشنامه',
    searchHint: 'جستجو با عنوان کتاب، ناشر یا شابک…',
  },
  {
    key: 'publisher',
    label: 'ناشران',
    countUnit: 'رکورد',
    searchHint: 'جستجو با نام ناشر…',
  },
  {
    key: 'person',
    label: 'پدیدآورندگان',
    countUnit: 'ارجاع',
    searchHint: 'جستجو با نام نویسنده، مترجم یا کارگردان…',
  },
];

const FIELD_DEFINITIONS: Record<
  Exclude<MergeEntityKind, 'person'>,
  Array<{ key: string; label: string }>
> = {
  edition: [
    { key: 'title_fa', label: 'عنوان فارسی' },
    { key: 'original_title', label: 'عنوان اصلی' },
    { key: 'title_en', label: 'عنوان انگلیسی' },
    { key: 'playwright_fa', label: 'نویسنده (فارسی)' },
    { key: 'playwright_latin', label: 'نویسنده (لاتین)' },
    { key: 'source_language', label: 'زبان مبدأ' },
    { key: 'translator_fa', label: 'مترجم' },
    { key: 'publisher', label: 'ناشر' },
    { key: 'publication_status', label: 'وضعیت انتشار' },
    { key: 'publication_year_solar', label: 'سال انتشار (شمسی)' },
    { key: 'publication_year_gregorian', label: 'سال انتشار (میلادی)' },
    { key: 'original_year', label: 'سال نگارش اثر' },
    { key: 'isbn', label: 'شابک' },
    { key: 'page_count', label: 'تعداد صفحات' },
    { key: 'cast_total', label: 'تعداد کل بازیگران' },
    { key: 'cast_men', label: 'بازیگر مرد' },
    { key: 'cast_women', label: 'بازیگر زن' },
    { key: 'cast_nonspecific', label: 'بازیگر نامشخص' },
    { key: 'collection_title', label: 'عنوان مجموعه' },
    { key: 'synopsis', label: 'خلاصه / معرفی' },
  ],
  book: [
    { key: 'title_fa', label: 'عنوان کتاب' },
    { key: 'publisher', label: 'ناشر' },
    { key: 'isbn', label: 'شابک' },
    { key: 'publication_year_solar', label: 'سال انتشار (شمسی)' },
    { key: 'publication_year_gregorian', label: 'سال انتشار (میلادی)' },
    { key: 'total_page_count', label: 'تعداد صفحات کل کتاب' },
    { key: 'publication_status', label: 'وضعیت انتشار' },
    { key: 'format', label: 'قالب کتاب' },
    { key: 'is_collection', label: 'مجموعه نمایشنامه؟' },
  ],
  publisher: [
    { key: 'description', label: 'توضیحات / معرفی ناشر' },
    { key: 'city', label: 'شهر' },
    { key: 'founded_year', label: 'سال تأسیس' },
    { key: 'website_url', label: 'وب‌سایت' },
  ],
};

function isEmptyFieldValue(val: unknown): boolean {
  if (val === null || val === undefined) return true;
  if (typeof val === 'string') return val.trim() === '';
  if (Array.isArray(val)) return val.length === 0;
  return false;
}

function normalizeComparable(val: unknown): string {
  if (isEmptyFieldValue(val)) return '';
  if (Array.isArray(val)) return val.map((v) => String(v).trim()).filter(Boolean).join('|');
  if (typeof val === 'boolean') return val ? 'true' : 'false';
  return String(val).trim();
}

function formatFieldDisplay(val: unknown): string {
  if (isEmptyFieldValue(val)) return '(خالی)';
  if (typeof val === 'boolean') return val ? 'بله' : 'خیر';
  if (Array.isArray(val)) return val.map(String).join('، ');
  return String(val).trim();
}

function getCandidateHref(kind: MergeEntityKind, item: MergeCandidateItem): string | null {
  if (kind === 'person') return getPersonProfilePath(item.title);
  if (kind === 'publisher') return `/publishers/${encodeURIComponent(item.title)}`;
  return getSafeInternalHref(item.href);
}

function CandidatePicker({
  roleLabel,
  roleTone,
  kindMeta,
  kind,
  query,
  onQueryChange,
  selected,
  disabledId,
  onSelect,
  onClear,
}: {
  roleLabel: string;
  roleTone: 'danger' | 'success';
  kindMeta: (typeof KIND_ITEMS)[number];
  kind: MergeEntityKind;
  query: string;
  onQueryChange: (val: string) => void;
  selected: MergeCandidateItem | null;
  disabledId?: string;
  onSelect: (item: MergeCandidateItem) => void;
  onClear: () => void;
}) {
  const { data: candidates = [], isLoading, isError, error } = useQuery({
    queryKey: ['admin', 'merge_candidates', kind, query.trim()],
    queryFn: () => searchAdminMergeCandidates(kind, query, 15),
    retry: (count, err) => !isAdminMigrationMissingError(err) && count < 1,
  });

  const migrationMissing = isAdminMigrationMissingError(error);
  const selectedHref = selected ? getCandidateHref(kind, selected) : null;

  return (
    <div className="border border-border rounded-xl bg-surface overflow-hidden flex flex-col">
      <div className="px-4 py-3 border-b border-border bg-subtle/40 flex items-center justify-between gap-2">
        <span
          className={`text-xs font-bold ${
            roleTone === 'danger' ? 'text-danger' : 'text-success'
          }`}
        >
          {roleLabel}
        </span>
        {selected && (
          <button
            type="button"
            onClick={onClear}
            className="text-xs font-medium text-ink-muted hover:text-ink cursor-pointer"
          >
            تغییر انتخاب
          </button>
        )}
      </div>

      {selected ? (
        <div className="p-4 space-y-2">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h4 className="text-base font-bold text-ink break-words">
              <bdi>{selected.title}</bdi>
            </h4>
            {selectedHref && (
              <Link
                to={selectedHref}
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs font-medium text-accent hover:underline inline-flex items-center gap-1 whitespace-nowrap shrink-0"
              >
                <span>مشاهده</span>
                <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
              </Link>
            )}
          </div>
          {selected.subtitle && (
            <p className="text-xs text-ink-muted break-words">{selected.subtitle}</p>
          )}
          <p className="text-xs text-ink-muted tabular-nums">
            {selected.meta && (
              <>
                <bdi dir="ltr">{selected.meta}</bdi>
                <span aria-hidden="true" className="mx-1.5 text-border-strong">·</span>
              </>
            )}
            <span>
              {formatPersianNumber(selected.related_count)} {kindMeta.countUnit}
            </span>
          </p>
        </div>
      ) : (
        <div className="p-3 space-y-3">
          <div className="relative">
            <Search
              className="w-4 h-4 text-ink-muted absolute start-3 top-1/2 -translate-y-1/2 pointer-events-none"
              strokeWidth={1.75}
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => onQueryChange(e.target.value)}
              placeholder={kindMeta.searchHint}
              aria-label={`جستجو برای ${roleLabel}`}
              className="w-full min-h-[38px] ps-9 pe-3 py-1.5 rounded-lg border border-border-strong bg-canvas text-xs sm:text-sm text-ink placeholder:text-ink-muted focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/25"
            />
          </div>

          {migrationMissing ? (
            <p className="text-xs text-warning px-1 py-4 text-center">
              برای فعال‌شدن ابزار ادغام، فایل مهاجرت{' '}
              <code dir="ltr" className="font-mono text-[11px]">
                20261218050000_admin_merge_fields_and_publishers.sql
              </code>{' '}
              را اجرا کنید.
            </p>
          ) : isLoading ? (
            <div className="space-y-2 py-1">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-11 rounded-lg bg-subtle animate-pulse" />
              ))}
            </div>
          ) : isError ? (
            <p className="text-xs text-danger py-4 text-center">
              خطا در جستجوی رکوردها.
            </p>
          ) : candidates.length === 0 ? (
            <p className="text-xs text-ink-muted py-4 text-center">
              موردی یافت نشد.
            </p>
          ) : (
            <ul className="divide-y divide-border max-h-64 overflow-y-auto -mx-3 border-t border-border">
              {candidates.map((item) => {
                const isDisabled = Boolean(disabledId && item.id === disabledId);
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      disabled={isDisabled}
                      onClick={() => onSelect(item)}
                      className={`w-full text-start px-4 py-2.5 transition-colors flex items-baseline justify-between gap-2 ${
                        isDisabled
                          ? 'opacity-45 cursor-not-allowed'
                          : 'hover:bg-subtle/60 cursor-pointer'
                      }`}
                    >
                      <span className="min-w-0 space-y-0.5">
                        <span className="block text-sm font-semibold text-ink break-words">
                          <bdi>{item.title}</bdi>
                        </span>
                        {(item.subtitle || item.meta) && (
                          <span className="block text-xs text-ink-muted break-words tabular-nums">
                            {item.subtitle}
                            {item.subtitle && item.meta && ' · '}
                            {item.meta && <bdi dir="ltr">{item.meta}</bdi>}
                          </span>
                        )}
                      </span>
                      <span className="text-[11px] text-ink-muted tabular-nums shrink-0 whitespace-nowrap">
                        {formatPersianNumber(item.related_count)} {kindMeta.countUnit}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}

export default function AdminMergeTab({ initialDraft, onMerged }: AdminMergeTabProps) {
  const queryClient = useQueryClient();

  const [kind, setKind] = useState<MergeEntityKind>(initialDraft?.kind ?? 'edition');
  const [sourceQuery, setSourceQuery] = useState('');
  const [targetQuery, setTargetQuery] = useState('');
  const [sourceItem, setSourceItem] = useState<MergeCandidateItem | null>(
    initialDraft?.source ?? null
  );
  const [targetItem, setTargetItem] = useState<MergeCandidateItem | null>(
    initialDraft?.target ?? null
  );
  const [fieldChoices, setFieldChoices] = useState<MergeFieldChoiceMap>({});
  const [onlyDiffs, setOnlyDiffs] = useState(false);
  const [keepAlias, setKeepAlias] = useState(true);
  const [reason, setReason] = useState('');
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [merging, setMerging] = useState(false);

  const kindMeta = KIND_ITEMS.find((k) => k.key === kind) || KIND_ITEMS[0];
  const supportsFieldCompare = kind !== 'person';
  const canCompare = Boolean(
    supportsFieldCompare && sourceItem && targetItem && sourceItem.id !== targetItem.id
  );

  const detailsQuery = useQuery({
    queryKey: ['admin', 'merge_details', kind, sourceItem?.id, targetItem?.id],
    enabled: canCompare,
    queryFn: async () => {
      const compareKind = kind as Exclude<MergeEntityKind, 'person'>;
      const [source, target] = await Promise.all([
        fetchAdminMergeRecordDetails(compareKind, sourceItem!.id),
        fetchAdminMergeRecordDetails(compareKind, targetItem!.id),
      ]);
      return { source: source.fields || {}, target: target.fields || {} };
    },
    retry: (count, err) => !isAdminMigrationMissingError(err) && count < 1,
  });

  const fieldDefs = useMemo(
    () => (kind === 'person' ? [] : FIELD_DEFINITIONS[kind]),
    [kind]
  );

  const resolvedChoices = useMemo<MergeFieldChoiceMap>(() => {
    const out: MergeFieldChoiceMap = {};
    const srcFields = detailsQuery.data?.source || {};
    const tgtFields = detailsQuery.data?.target || {};
    for (const def of fieldDefs) {
      if (fieldChoices[def.key]) {
        out[def.key] = fieldChoices[def.key];
      } else if (isEmptyFieldValue(tgtFields[def.key]) && !isEmptyFieldValue(srcFields[def.key])) {
        out[def.key] = 'source';
      } else {
        out[def.key] = 'target';
      }
    }
    return out;
  }, [detailsQuery.data?.source, detailsQuery.data?.target, fieldChoices, fieldDefs]);

  const comparisonRows = useMemo(() => {
    if (!detailsQuery.data) return [];
    return fieldDefs
      .map((def) => {
        const sourceValue = detailsQuery.data.source[def.key];
        const targetValue = detailsQuery.data.target[def.key];
        const sourceEmpty = isEmptyFieldValue(sourceValue);
        const targetEmpty = isEmptyFieldValue(targetValue);
        const isDifferent =
          normalizeComparable(sourceValue) !== normalizeComparable(targetValue);
        return {
          ...def,
          sourceValue,
          targetValue,
          sourceEmpty,
          targetEmpty,
          isDifferent,
          bothEmpty: sourceEmpty && targetEmpty,
          choice: resolvedChoices[def.key] || 'target',
        };
      })
      .filter((row) => !row.bothEmpty);
  }, [detailsQuery.data, fieldDefs, resolvedChoices]);

  const diffCount = useMemo(
    () => comparisonRows.filter((r) => r.isDifferent).length,
    [comparisonRows]
  );

  const visibleComparisonRows = onlyDiffs
    ? comparisonRows.filter((r) => r.isDifferent)
    : comparisonRows;

  const handleKindChange = (nextKind: MergeEntityKind) => {
    if (nextKind === kind) return;
    setKind(nextKind);
    setSourceItem(null);
    setTargetItem(null);
    setSourceQuery('');
    setTargetQuery('');
    setFieldChoices({});
    setOnlyDiffs(false);
    setReason('');
    setConfirmOpen(false);
  };

  const handleSwap = () => {
    setSourceItem(targetItem);
    setTargetItem(sourceItem);
    setFieldChoices((prev) => {
      const flipped: MergeFieldChoiceMap = {};
      for (const [k, v] of Object.entries(prev)) {
        flipped[k] = v === 'source' ? 'target' : 'source';
      }
      return flipped;
    });
  };

  const handleSetAllFields = (side: MergeFieldChoice) => {
    const next: MergeFieldChoiceMap = {};
    for (const row of comparisonRows) {
      const hasValue = side === 'source' ? !row.sourceEmpty : !row.targetEmpty;
      if (hasValue) {
        next[row.key] = side;
      } else {
        next[row.key] = side === 'source' ? 'target' : 'source';
      }
    }
    setFieldChoices(next);
  };

  const canMerge = Boolean(
    sourceItem && targetItem && sourceItem.id !== targetItem.id
  );

  const handleConfirmMerge = async () => {
    if (!sourceItem || !targetItem || sourceItem.id === targetItem.id) return;

    const payloadChoices: MergeFieldChoiceMap = {};
    if (detailsQuery.data) {
      for (const row of comparisonRows) {
        if (row.isDifferent) {
          payloadChoices[row.key] = row.choice;
        }
      }
    }

    setMerging(true);
    try {
      if (kind === 'edition') {
        const res = await mergeAdminEditions({
          sourceEditionId: sourceItem.id,
          targetEditionId: targetItem.id,
          reason,
          fieldChoices: payloadChoices,
        });
        toast.success(
          `«${sourceItem.title}» در «${targetItem.title}» ادغام شد${
            res.productions_moved ? ` (${formatPersianNumber(res.productions_moved)} اجرا منتقل شد)` : ''
          }.`
        );
      } else if (kind === 'book') {
        const res = await mergeAdminBooks({
          sourceBookId: sourceItem.id,
          targetBookId: targetItem.id,
          reason,
          fieldChoices: payloadChoices,
        });
        toast.success(
          `کتاب «${sourceItem.title}» در «${targetItem.title}» ادغام شد${
            res.editions_moved ? ` (${formatPersianNumber(res.editions_moved)} نمایشنامه منتقل شد)` : ''
          }.`
        );
      } else if (kind === 'publisher') {
        const res = await mergeAdminPublishers({
          sourceName: sourceItem.title,
          targetName: targetItem.title,
          fieldChoices: payloadChoices,
          reason,
        });
        toast.success(
          `ناشر «${sourceItem.title}» با «${targetItem.title}» ادغام شد (${formatPersianNumber(
            (res.editions_updated ?? 0) + (res.books_updated ?? 0)
          )} رکورد به‌روز شد).`
        );
      } else {
        const res = await mergeAdminPerson({
          sourceName: sourceItem.title,
          targetName: targetItem.title,
          keepSourceAsAlias: keepAlias,
          reason,
        });
        toast.success(
          `«${sourceItem.title}» با «${targetItem.title}» ادغام شد (${formatPersianNumber(
            (res.works_updated ?? 0) + (res.editions_updated ?? 0) + (res.productions_updated ?? 0)
          )} رکورد به‌روز شد).`
        );
      }

      setConfirmOpen(false);
      setSourceItem(null);
      setTargetItem(null);
      setFieldChoices({});
      setReason('');
      invalidateCatalogQueries(queryClient);
      void queryClient.invalidateQueries({ queryKey: ['admin'] });
      onMerged();
    } catch (err) {
      toast.error(extractErrorMessage(err, 'خطا در انجام عملیات ادغام'));
    } finally {
      setMerging(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="space-y-3">
        <p className="text-sm text-ink-muted leading-relaxed">
          رکورد تکراری (مبدأ) را به رکورد اصلی (مقصد) منتقل کنید. در صورت وجود اختلاف بین فیلدها، می‌توانید برای هر فیلد مشخص کنید مقدار کدام رکورد باقی بماند.
        </p>

        <div
          className="flex items-center gap-1 p-1 bg-subtle rounded-lg w-fit max-w-full overflow-x-auto"
          role="group"
          aria-label="نوع رکورد برای ادغام"
        >
          {KIND_ITEMS.map((item) => {
            const active = kind === item.key;
            return (
              <button
                key={item.key}
                type="button"
                aria-pressed={active}
                onClick={() => handleKindChange(item.key)}
                className={`px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                  active ? 'bg-surface text-ink font-semibold shadow-sm' : 'text-ink-muted hover:text-ink'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Dual side-by-side picker */}
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] gap-4 items-start">
        <CandidatePicker
          roleLabel="مبدأ (تکراری — حذف می‌شود)"
          roleTone="danger"
          kind={kind}
          kindMeta={kindMeta}
          query={sourceQuery}
          onQueryChange={setSourceQuery}
          selected={sourceItem}
          disabledId={targetItem?.id}
          onSelect={(item) => {
            setSourceItem(item);
            setFieldChoices({});
          }}
          onClear={() => {
            setSourceItem(null);
            setFieldChoices({});
          }}
        />

        <div className="flex lg:flex-col items-center justify-center lg:pt-12">
          <button
            type="button"
            onClick={handleSwap}
            disabled={!sourceItem && !targetItem}
            title="جابه‌جایی مبدأ و مقصد"
            aria-label="جابه‌جایی مبدأ و مقصد"
            className="min-h-[38px] px-3 py-1.5 rounded-lg border border-border-strong bg-surface text-xs font-medium text-ink-muted hover:text-ink hover:border-accent disabled:opacity-40 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <ArrowLeftRight className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
            <span className="lg:hidden">جابه‌جایی</span>
          </button>
        </div>

        <CandidatePicker
          roleLabel="مقصد (اصلی — حفظ می‌شود)"
          roleTone="success"
          kind={kind}
          kindMeta={kindMeta}
          query={targetQuery}
          onQueryChange={setTargetQuery}
          selected={targetItem}
          disabledId={sourceItem?.id}
          onSelect={(item) => {
            setTargetItem(item);
            setFieldChoices({});
          }}
          onClear={() => {
            setTargetItem(null);
            setFieldChoices({});
          }}
        />
      </div>

      {/* Field-by-field comparison and selection */}
      {canCompare && (
        <section
          aria-labelledby="merge-field-compare-heading"
          className="border border-border rounded-xl bg-surface overflow-hidden"
        >
          <div className="px-4 py-3 border-b border-border bg-subtle/40 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
              <h3 id="merge-field-compare-heading" className="text-sm font-bold text-ink">
                انتخاب مقدار صحیح برای هر فیلد
              </h3>
              {detailsQuery.data && (
                <span className="text-xs text-ink-muted tabular-nums">
                  {formatPersianNumber(diffCount)} فیلد دارای اختلاف
                </span>
              )}
            </div>

            {comparisonRows.length > 0 && (
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => handleSetAllFields('target')}
                  className="px-2.5 py-1 rounded-md border border-border bg-surface text-ink-muted hover:text-ink hover:border-border-strong cursor-pointer"
                >
                  همه از مقصد
                </button>
                <button
                  type="button"
                  onClick={() => handleSetAllFields('source')}
                  className="px-2.5 py-1 rounded-md border border-border bg-surface text-ink-muted hover:text-ink hover:border-border-strong cursor-pointer"
                >
                  همه از مبدأ
                </button>
                {diffCount > 0 && (
                  <button
                    type="button"
                    aria-pressed={onlyDiffs}
                    onClick={() => setOnlyDiffs((prev) => !prev)}
                    className={`px-2.5 py-1 rounded-md border cursor-pointer ${
                      onlyDiffs
                        ? 'border-accent bg-accent-soft text-accent font-semibold'
                        : 'border-border bg-surface text-ink-muted hover:text-ink'
                    }`}
                  >
                    فقط موارد دارای اختلاف
                  </button>
                )}
              </div>
            )}
          </div>

          {detailsQuery.isLoading ? (
            <div className="p-4 space-y-2.5" role="status" aria-live="polite">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="h-10 rounded-lg bg-subtle animate-pulse" />
              ))}
              <span className="sr-only">در حال دریافت مقایسهٔ فیلدها…</span>
            </div>
          ) : detailsQuery.isError ? (
            <p className="p-4 text-xs text-warning text-center">
              جزئیات فیلدهای دو رکورد دریافت نشد. می‌توانید پس از اجرای مهاجرت جدید، مقدار هر فیلد را جداگانه انتخاب کنید.
            </p>
          ) : visibleComparisonRows.length === 0 ? (
            <p className="p-4 text-xs text-ink-muted text-center">
              {onlyDiffs
                ? 'اختلافی بین فیلدهای دو رکورد وجود ندارد.'
                : 'اطلاعات قابل مقایسه‌ای در این دو رکورد ثبت نشده است.'}
            </p>
          ) : (
            <div className="divide-y divide-border">
              <div className="hidden sm:grid sm:grid-cols-[170px_minmax(0,1fr)_minmax(0,1fr)] gap-3 px-4 py-2 text-[11px] font-semibold text-ink-muted bg-subtle/20">
                <span>فیلد</span>
                <span className="text-danger">مبدأ (تکراری)</span>
                <span className="text-success">مقصد (اصلی)</span>
              </div>
              {visibleComparisonRows.map((row) => (
                <div
                  key={row.key}
                  role="radiogroup"
                  aria-label={`انتخاب مقدار برای ${row.label}`}
                  className={`px-4 py-3 grid grid-cols-1 sm:grid-cols-[170px_minmax(0,1fr)_minmax(0,1fr)] gap-2 sm:gap-3 items-stretch ${
                    row.isDifferent ? 'bg-warning-soft/15' : ''
                  }`}
                >
                  <div className="flex sm:flex-col sm:justify-center gap-1.5 min-w-0">
                    <span className="text-xs font-semibold text-ink">{row.label}</span>
                    {row.isDifferent && (
                      <span className="text-[11px] text-warning font-medium">دارای اختلاف</span>
                    )}
                  </div>

                  {/* Source option */}
                  <button
                    type="button"
                    role="radio"
                    aria-checked={row.choice === 'source'}
                    onClick={() =>
                      setFieldChoices((prev) => ({ ...prev, [row.key]: 'source' }))
                    }
                    className={`w-full text-start px-3 py-2 rounded-lg border text-xs transition-colors flex items-start justify-between gap-2 cursor-pointer ${
                      row.choice === 'source'
                        ? 'border-accent bg-accent-soft/25 text-ink font-semibold'
                        : 'border-border bg-canvas text-ink-muted hover:border-border-strong'
                    }`}
                  >
                    <span className="min-w-0 break-words leading-relaxed tabular-nums">
                      <span className="sm:hidden text-danger font-semibold me-1">مبدأ:</span>
                      <bdi>{formatFieldDisplay(row.sourceValue)}</bdi>
                    </span>
                    {row.choice === 'source' && (
                      <Check className="w-3.5 h-3.5 text-accent shrink-0 mt-0.5" strokeWidth={2.5} aria-hidden="true" />
                    )}
                  </button>

                  {/* Target option */}
                  <button
                    type="button"
                    role="radio"
                    aria-checked={row.choice === 'target'}
                    onClick={() =>
                      setFieldChoices((prev) => ({ ...prev, [row.key]: 'target' }))
                    }
                    className={`w-full text-start px-3 py-2 rounded-lg border text-xs transition-colors flex items-start justify-between gap-2 cursor-pointer ${
                      row.choice === 'target'
                        ? 'border-accent bg-accent-soft/25 text-ink font-semibold'
                        : 'border-border bg-canvas text-ink-muted hover:border-border-strong'
                    }`}
                  >
                    <span className="min-w-0 break-words leading-relaxed tabular-nums">
                      <span className="sm:hidden text-success font-semibold me-1">مقصد:</span>
                      <bdi>{formatFieldDisplay(row.targetValue)}</bdi>
                    </span>
                    {row.choice === 'target' && (
                      <Check className="w-3.5 h-3.5 text-accent shrink-0 mt-0.5" strokeWidth={2.5} aria-hidden="true" />
                    )}
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Merge options & primary action */}
      <div className="border border-border rounded-xl bg-surface p-4 space-y-4">
        {kind === 'person' && (
          <label className="inline-flex items-center gap-2 text-sm text-ink cursor-pointer">
            <input
              type="checkbox"
              checked={keepAlias}
              onChange={(e) => setKeepAlias(e.target.checked)}
              className="w-4 h-4 rounded accent-accent"
            />
            <span>نام مبدأ به‌عنوان نام مستعار (Alias) در پروفایل مقصد حفظ شود</span>
          </label>
        )}

        <div>
          <label htmlFor="admin-merge-reason" className="block text-sm font-medium text-ink mb-1.5">
            دلیل ادغام (اختیاری، ثبت در تاریخچه)
          </label>
          <input
            id="admin-merge-reason"
            type="text"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="مثلاً: ثبت تکراری با فاصله/نگارش متفاوت…"
            className="w-full min-h-[40px] px-3 py-1.5 border border-border-strong rounded-lg bg-canvas text-ink text-sm focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/25"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <p className="text-xs text-ink-muted">
            {canMerge
              ? `آمادهٔ ادغام «${sourceItem!.title}» در «${targetItem!.title}»`
              : 'برای شروع، یک رکورد مبدأ و یک رکورد مقصد متفاوت انتخاب کنید.'}
          </p>

          <button
            type="button"
            disabled={!canMerge}
            onClick={() => setConfirmOpen(true)}
            className="min-h-[42px] px-5 py-2 rounded-lg bg-accent hover:bg-accent-hover text-accent-fg text-sm font-semibold disabled:opacity-45 inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
          >
            <Merge className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
            <span>بررسی و ادغام</span>
          </button>
        </div>
      </div>

      {/* Confirmation modal */}
      {confirmOpen && sourceItem && targetItem && (
        <Modal
          onClose={() => !merging && setConfirmOpen(false)}
          title="تأیید نهایی ادغام"
          maxWidth="max-w-md"
        >
          <div className="p-6 space-y-4">
            <p className="text-sm text-ink leading-relaxed">
              آیا مطمئن هستید که می‌خواهید{' '}
              <strong className="text-danger"><bdi>{sourceItem.title}</bdi></strong>{' '}
              را به{' '}
              <strong className="text-success"><bdi>{targetItem.title}</bdi></strong>{' '}
              منتقل و ادغام کنید؟
            </p>
            {diffCount > 0 && canCompare && (
              <p className="text-xs text-ink-muted tabular-nums">
                مقادیر انتخاب‌شده برای {formatPersianNumber(diffCount)} فیلد دارای اختلاف روی رکورد مقصد اعمال خواهد شد.
              </p>
            )}
            <p className="text-xs text-ink-muted leading-relaxed">
              همهٔ وابستگی‌ها بدون از دست رفتن داده به مقصد منتقل می‌شوند و رکورد تکراری مبدأ حذف خواهد شد. این عملیات قابل بازگشت خودکار نیست.
            </p>

            {kind === 'person' && (
              <p className="text-xs text-ink-muted">
                نام مستعار: {keepAlias ? 'نام مبدأ در پروفایل مقصد حفظ می‌شود.' : 'نام مبدأ حذف می‌شود.'}
              </p>
            )}

            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                onClick={handleConfirmMerge}
                disabled={merging}
                className="flex-1 min-h-[42px] px-4 py-2 bg-danger text-accent-fg rounded-lg text-sm font-semibold hover:opacity-90 disabled:opacity-50 cursor-pointer"
              >
                {merging ? 'در حال ادغام…' : 'تأیید و ادغام'}
              </button>
              <button
                type="button"
                onClick={() => setConfirmOpen(false)}
                disabled={merging}
                className="min-h-[42px] px-4 py-2 bg-subtle text-ink rounded-lg text-sm font-medium hover:opacity-90 disabled:opacity-50 cursor-pointer"
              >
                انصراف
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
