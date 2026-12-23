import React, { useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeftRight, Merge } from 'lucide-react';
import { toast } from 'sonner';
import { formatPersianNumber } from '../../utils/bilingual';
import { extractErrorMessage } from '../../utils/formErrorUtils';
import { invalidateCatalogQueries } from '../../utils/cacheInvalidation';
import Modal from '../ui/Modal';
import {
  fetchAdminMergeRecordDetails,
  isAdminMigrationMissingError,
  mergeAdminBooks,
  mergeAdminEditions,
  mergeAdminPerson,
  mergeAdminPublishers,
  type MergeCandidateItem,
  type MergeEntityKind,
  type MergeFieldChoice,
  type MergeFieldChoiceMap,
} from './adminActions';
import {
  isEmptyFieldValue,
  MERGE_FIELD_DEFINITIONS,
  MERGE_KIND_ITEMS,
  normalizeComparable,
  type MergeComparisonRow,
} from './adminMergeConfig';
import MergeCandidatePicker from './MergeCandidatePicker';
import MergeFieldCompareSection from './MergeFieldCompareSection';

export interface MergeInitialDraft {
  kind: MergeEntityKind;
  source?: MergeCandidateItem | null;
  target?: MergeCandidateItem | null;
}

interface AdminMergeTabProps {
  initialDraft?: MergeInitialDraft | null;
  onMerged: () => void;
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

  const kindMeta = MERGE_KIND_ITEMS.find((k) => k.key === kind) || MERGE_KIND_ITEMS[0];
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
    () => (kind === 'person' ? [] : MERGE_FIELD_DEFINITIONS[kind]),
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

  const comparisonRows = useMemo<MergeComparisonRow[]>(() => {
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
          className="grid grid-cols-2 sm:inline-flex items-center gap-1 p-1 bg-subtle rounded-lg w-full sm:w-auto max-w-full"
          role="group"
          aria-label="نوع رکورد برای ادغام"
        >
          {MERGE_KIND_ITEMS.map((item) => {
            const active = kind === item.key;
            return (
              <button
                key={item.key}
                type="button"
                aria-pressed={active}
                onClick={() => handleKindChange(item.key)}
                className={`min-h-[40px] px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap shrink-0 text-center transition-colors cursor-pointer ${
                  active ? 'bg-surface text-ink font-semibold shadow-sm' : 'text-ink-muted hover:text-ink'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] gap-4 items-start">
        <MergeCandidatePicker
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
            className="min-h-[40px] px-3.5 py-2 rounded-lg border border-border-strong bg-surface text-xs font-medium text-ink-muted hover:text-ink hover:border-accent disabled:opacity-40 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <ArrowLeftRight className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
            <span className="lg:hidden">جابه‌جایی</span>
          </button>
        </div>

        <MergeCandidatePicker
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

      {canCompare && (
        <MergeFieldCompareSection
          isLoading={detailsQuery.isLoading}
          isError={detailsQuery.isError}
          hasData={Boolean(detailsQuery.data)}
          comparisonRows={comparisonRows}
          visibleComparisonRows={visibleComparisonRows}
          diffCount={diffCount}
          onlyDiffs={onlyDiffs}
          onToggleOnlyDiffs={() => setOnlyDiffs((prev) => !prev)}
          onSetAllFields={handleSetAllFields}
          onSelectFieldChoice={(key, side) =>
            setFieldChoices((prev) => ({ ...prev, [key]: side }))
          }
        />
      )}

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
