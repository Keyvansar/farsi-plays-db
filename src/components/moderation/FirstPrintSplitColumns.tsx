import type React from 'react';
import { formatPersianNumber } from '../../utils/bilingual';
import FirstPrintBatchPager from './FirstPrintBatchPager';
import type { BatchSize, WorkbenchItem } from './firstPrintWorkbenchData';

export interface SplitPagesState {
  accepted: number;
  rejected: number;
  pending: number;
  done: number;
}

export interface FirstPrintSplitColumnsProps {
  editionsUpdatedCount: number;
  booksUpdatedCount: number;
  sqlComposerNode: React.ReactNode;
  batchSize: BatchSize;
  splitPending: WorkbenchItem[];
  splitPendingBatch: WorkbenchItem[];
  splitPendingPage: number;
  splitAccepted: WorkbenchItem[];
  splitAcceptedBatch: WorkbenchItem[];
  splitAcceptedPage: number;
  splitRejected: WorkbenchItem[];
  splitRejectedBatch: WorkbenchItem[];
  splitRejectedPage: number;
  splitDone: WorkbenchItem[];
  splitDoneBatch: WorkbenchItem[];
  splitDonePage: number;
  onChangeSplitPage: (bucket: keyof SplitPagesState, page: number) => void;
  renderCard: (item: WorkbenchItem, compact?: boolean) => React.ReactNode;
}

export default function FirstPrintSplitColumns({
  editionsUpdatedCount,
  booksUpdatedCount,
  sqlComposerNode,
  batchSize,
  splitPending,
  splitPendingBatch,
  splitPendingPage,
  splitAccepted,
  splitAcceptedBatch,
  splitAcceptedPage,
  splitRejected,
  splitRejectedBatch,
  splitRejectedPage,
  splitDone,
  splitDoneBatch,
  splitDonePage,
  onChangeSplitPage,
  renderCard,
}: FirstPrintSplitColumnsProps) {
  return (
    <div className="space-y-6">
      <details className="rounded-xl border border-border bg-surface">
        <summary className="min-h-[44px] px-4 py-3 text-sm font-bold text-ink cursor-pointer flex flex-wrap items-center justify-between gap-2">
          <span className="tabular-nums">
            تنظیمات و خروجی SQL ({formatPersianNumber(editionsUpdatedCount)} نسخه ·{' '}
            {formatPersianNumber(booksUpdatedCount)} کتاب)
          </span>
          <span className="text-xs font-normal text-accent">باز/بستن تنظیمات SQL</span>
        </summary>
        {sqlComposerNode}
      </details>

      {splitPending.length > 0 && (
        <section className="space-y-3" aria-label="بخش نیازمند تصمیم">
          <div className="flex items-baseline justify-between gap-2 pb-2 border-b border-border">
            <h2 className="text-base font-bold text-warning tabular-nums">
              نیازمند تصمیم ({formatPersianNumber(splitPending.length)})
            </h2>
            <span className="text-xs text-ink-muted">موارد نامطمئن یا بدون سال معتبر</span>
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 items-start">
            {splitPendingBatch.map((item) => renderCard(item, true))}
          </div>
          <FirstPrintBatchPager
            compact
            currentPage={splitPendingPage}
            totalItems={splitPending.length}
            batchSize={batchSize}
            onChangePage={(page) => onChangeSplitPage('pending', page)}
            ariaLabel="ناوبری دسته‌های نیازمند تصمیم"
          />
        </section>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
        <section className="space-y-3" aria-label="ستون پذیرفتنی‌ها">
          <div className="flex items-baseline justify-between gap-2 pb-2 border-b border-border">
            <h2 className="text-base font-bold text-success tabular-nums">
              فهرست پذیرفتنی‌ها ({formatPersianNumber(splitAccepted.length)})
            </h2>
            <span className="text-xs text-ink-muted tabular-nums">
              {formatPersianNumber(editionsUpdatedCount)} مورد وارد SQL
            </span>
          </div>
          {splitAccepted.length === 0 ? (
            <p className="py-10 text-center text-xs text-ink-muted border border-dashed border-border rounded-xl">
              هنوز موردی در فهرست پذیرفتنی‌ها نیست.
            </p>
          ) : (
            <div className="space-y-2.5">
              {splitAcceptedBatch.map((item) => renderCard(item, true))}
              <FirstPrintBatchPager
                compact
                currentPage={splitAcceptedPage}
                totalItems={splitAccepted.length}
                batchSize={batchSize}
                onChangePage={(page) => onChangeSplitPage('accepted', page)}
                ariaLabel="ناوبری دسته‌های پذیرفتنی‌ها"
              />
            </div>
          )}
        </section>

        <section className="space-y-3" aria-label="ستون نپذیرفتنی‌ها">
          <div className="flex items-baseline justify-between gap-2 pb-2 border-b border-border">
            <h2 className="text-base font-bold text-danger tabular-nums">
              فهرست نپذیرفتنی‌ها ({formatPersianNumber(splitRejected.length)})
            </h2>
            <span className="text-xs text-ink-muted">قابل بازگردانی</span>
          </div>
          {splitRejected.length === 0 ? (
            <p className="py-10 text-center text-xs text-ink-muted border border-dashed border-border rounded-xl">
              موردی رد نشده است.
            </p>
          ) : (
            <div className="space-y-2.5">
              {splitRejectedBatch.map((item) => renderCard(item, true))}
              <FirstPrintBatchPager
                compact
                currentPage={splitRejectedPage}
                totalItems={splitRejected.length}
                batchSize={batchSize}
                onChangePage={(page) => onChangeSplitPage('rejected', page)}
                ariaLabel="ناوبری دسته‌های نپذیرفتنی‌ها"
              />
            </div>
          )}
        </section>
      </div>

      {splitDone.length > 0 && (
        <details className="rounded-xl border border-border bg-surface">
          <summary className="min-h-[44px] px-4 py-3 text-sm font-bold text-accent cursor-pointer flex flex-wrap items-center justify-between gap-2 tabular-nums">
            <span>انجام‌شده ({formatPersianNumber(splitDone.length)})</span>
            <span className="text-xs font-normal text-ink-muted">
              خروجی SQL گرفته‌شده — باز/بستن
            </span>
          </summary>
          <div className="p-4 pt-3 border-t border-border space-y-3">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 items-start">
              {splitDoneBatch.map((item) => renderCard(item, true))}
            </div>
            <FirstPrintBatchPager
              compact
              currentPage={splitDonePage}
              totalItems={splitDone.length}
              batchSize={batchSize}
              onChangePage={(page) => onChangeSplitPage('done', page)}
              ariaLabel="ناوبری دسته‌های انجام‌شده"
            />
          </div>
        </details>
      )}
    </div>
  );
}
