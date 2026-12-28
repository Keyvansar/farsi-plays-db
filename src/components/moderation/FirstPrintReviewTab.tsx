import { CheckCircle2, RotateCcw } from 'lucide-react';
import { formatPersianNumber } from '../../utils/bilingual';
import FirstPrintWorkbenchCard from './FirstPrintWorkbenchCard';
import FirstPrintBatchPager from './FirstPrintBatchPager';
import FirstPrintSqlComposerPanel, {
  FirstPrintSqlPreviewModal,
} from './FirstPrintSqlComposerPanel';
import { FirstPrintEmptyUpload, FirstPrintHeader } from './FirstPrintHeaderAndUpload';
import FirstPrintToolbarControls from './FirstPrintToolbarControls';
import FirstPrintSplitColumns from './FirstPrintSplitColumns';
import { isWorkbenchItemModified, type WorkbenchItem } from './firstPrintWorkbenchData';
import { DEFAULT_SPLIT_PAGES, useFirstPrintWorkbench } from './useFirstPrintWorkbench';

export interface FirstPrintReviewTabProps {
  standalone?: boolean;
  theme?: 'light' | 'dark';
  onToggleTheme?: () => void;
}

export default function FirstPrintReviewTab({
  standalone = false,
  theme = 'light',
  onToggleTheme,
}: FirstPrintReviewTabProps) {
  const wb = useFirstPrintWorkbench();

  const renderCard = (item: WorkbenchItem, compact = false) => (
    <FirstPrintWorkbenchCard
      key={item.edition_id}
      item={item}
      eligibility={wb.eligibilityMap.get(item.edition_id) || { included: false, reasons: [] }}
      isExpanded={wb.expandedIds.has(item.edition_id)}
      justChanged={
        wb.layoutMode === 'unified' &&
        wb.pinnedIds.has(item.edition_id) &&
        wb.bucketTab !== 'all' &&
        item.decision !== wb.bucketTab
      }
      isModified={isWorkbenchItemModified(wb.originalMap.get(item.edition_id), item)}
      compact={compact}
      onToggleExpand={() => wb.toggleExpand(item.edition_id)}
      onSetDecision={wb.handleSetDecision}
      onChangeYear={wb.handleChangeYear}
      onResetItem={wb.handleResetItem}
    />
  );

  const renderExportPromptBanner = () => {
    if (!wb.pendingExportPrompt || wb.pendingExportPrompt.editionIds.length === 0) return null;
    const { editionIds, actionLabel } = wb.pendingExportPrompt;
    return (
      <div
        role="region"
        aria-label="تأیید انتقال موارد خروجی‌گرفته‌شده به انجام‌شده"
        className="editorial-drawer-enter px-4 py-3 rounded-xl border border-accent/35 dark:border-accent/45 bg-accent-soft/60 flex flex-wrap items-center justify-between gap-3 text-xs"
      >
        <div className="flex items-start gap-2 text-ink">
          <CheckCircle2 className="w-4 h-4 text-accent shrink-0 mt-0.5" aria-hidden="true" />
          <p className="leading-relaxed">
            فایل SQL شامل{' '}
            <strong className="tabular-nums">{formatPersianNumber(editionIds.length)}</strong>{' '}
            رکورد {actionLabel}. می‌خواهید آن‌ها به فهرست <strong>«انجام‌شده»</strong> منتقل شوند
            تا در خروجی بعدی تکرار نشوند؟
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => wb.handleMarkItemsDone(editionIds)}
            className="min-h-[44px] sm:min-h-[40px] px-3.5 rounded-lg bg-accent hover:bg-accent-hover text-accent-fg font-semibold cursor-pointer transition-colors"
          >
            انتقال به انجام‌شده
          </button>
          <button
            type="button"
            onClick={() => wb.setPendingExportPrompt(null)}
            className="min-h-[44px] sm:min-h-[40px] px-3 rounded-lg border border-border-strong bg-surface dark:bg-elevated text-ink-muted hover:text-ink font-medium cursor-pointer transition-colors"
          >
            فعلاً بماند
          </button>
        </div>
      </div>
    );
  };

  const renderSqlComposer = (bare = false) => (
    <FirstPrintSqlComposerPanel
      bare={bare}
      rules={wb.rules}
      onChangeRules={wb.setRules}
      sqlOutput={wb.sqlOutput}
      sqlSnippetLines={wb.sqlSnippetLines}
      doneCount={wb.bucketCounts.done}
      hasSqlUpdates={wb.hasSqlUpdates}
      onOpenFullSqlModal={() => wb.setSqlModalOpen(true)}
      onCopySql={() => void wb.handleCopySql()}
      onDownloadSql={wb.handleDownloadSql}
      onDownloadJson={wb.handleDownloadJson}
      onMarkExportedDone={wb.handleMarkItemsDone}
    />
  );

  const workbenchContent = (
    <>
      <FirstPrintHeader
        standalone={standalone}
        theme={theme}
        onToggleTheme={onToggleTheme}
        hasReport={Boolean(wb.report)}
        fileLabel={wb.fileLabel}
        draftRestored={wb.draftRestored}
        onTriggerFilePicker={() => wb.fileInputRef.current?.click()}
      />

      {!wb.report ? (
        <FirstPrintEmptyUpload
          isDragging={wb.isDragging}
          onDragOver={(e) => {
            e.preventDefault();
            wb.setIsDragging(true);
          }}
          onDragLeave={() => wb.setIsDragging(false)}
          onDrop={(e) => void wb.handleDrop(e)}
          onTriggerFilePicker={() => wb.fileInputRef.current?.click()}
          onLoadSample={wb.handleLoadSample}
        />
      ) : (
        <>
          <FirstPrintToolbarControls
            bucketCounts={wb.bucketCounts}
            editionsUpdatedCount={wb.sqlOutput.editionsUpdated}
            layoutMode={wb.layoutMode}
            bucketTab={wb.bucketTab}
            onSelectBucket={(bucket) => {
              wb.setLayoutMode('unified');
              wb.handleSwitchBucket(bucket);
            }}
            onChangeLayoutMode={wb.setLayoutMode}
            searchQuery={wb.searchQuery}
            onSearchQueryChange={(val) => {
              wb.setSearchQuery(val);
              wb.setCurrentPage(1);
              wb.setSplitPages(DEFAULT_SPLIT_PAGES);
            }}
            statusFilter={wb.statusFilter}
            onStatusFilterChange={(val) => {
              wb.setStatusFilter(val);
              wb.setCurrentPage(1);
              wb.setSplitPages(DEFAULT_SPLIT_PAGES);
            }}
            exportPromptBanner={renderExportPromptBanner()}
            lastUndoMessage={wb.lastUndo ? wb.lastUndo.message : null}
            undoCount={wb.undoStack.length}
            pinnedOutsideBucketCount={wb.pinnedOutsideBucketCount}
            onClearPinned={() => wb.setPinnedIds(new Set())}
            onUndo={wb.handleUndo}
            unifiedTotalPages={wb.unifiedTotalPages}
            unifiedBatchCount={wb.unifiedBatchItems.length}
            onBulkDecision={wb.handleBulkDecision}
            batchSize={wb.batchSize}
            onChangeBatchSize={wb.handleChangeBatchSize}
            modifiedCount={wb.modifiedCount}
            hasCustomRules={wb.hasCustomRules}
            onRestoreAll={wb.handleRestoreAll}
          />

          {wb.layoutMode === 'unified' ? (
            <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_336px] gap-6 items-start">
              <div ref={wb.listTopRef} className="min-w-0 space-y-3 scroll-mt-20">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-ink-muted">
                  <span className="tabular-nums">
                    نمایش{' '}
                    {wb.unifiedFiltered.length === 0
                      ? formatPersianNumber(0)
                      : `${formatPersianNumber(wb.unifiedBatchStart + 1)} تا ${formatPersianNumber(
                          wb.unifiedBatchStart + wb.unifiedBatchItems.length,
                        )}`}{' '}
                    از {formatPersianNumber(wb.unifiedFiltered.length)} رکورد
                    {wb.pinnedOutsideBucketCount > 0 && (
                      <span className="text-accent font-medium ms-1.5">
                        ({formatPersianNumber(wb.pinnedOutsideBucketCount)} مورد تازه جابه‌جا شده)
                      </span>
                    )}
                  </span>
                  {wb.pinnedOutsideBucketCount > 0 && (
                    <button
                      type="button"
                      onClick={() => wb.setPinnedIds(new Set())}
                      className="inline-flex items-center gap-1 min-h-[44px] sm:min-h-[36px] text-accent hover:underline font-medium cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>مرتب‌سازی دوباره بر اساس فهرست فعلی</span>
                    </button>
                  )}
                </div>

                {wb.unifiedFiltered.length > wb.batchSize && (
                  <FirstPrintBatchPager
                    currentPage={wb.safeCurrentPage}
                    totalItems={wb.unifiedFiltered.length}
                    batchSize={wb.batchSize}
                    onChangePage={(page) => wb.handleChangeUnifiedPage(page, false)}
                    ariaLabel="ناوبری دسته‌های بالایی"
                  />
                )}

                {wb.unifiedFiltered.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-border-strong py-14 px-4 text-center space-y-3">
                    <p className="text-sm text-ink-muted">
                      رکوردی در این فهرست با فیلترهای فعلی یافت نشد.
                    </p>
                    {wb.hasActiveFilters && (
                      <button
                        type="button"
                        onClick={wb.handleClearFilters}
                        className="min-h-[44px] sm:min-h-[40px] px-4 rounded-lg border border-border-strong bg-surface dark:bg-elevated text-xs font-semibold text-accent hover:bg-accent-soft cursor-pointer transition-colors"
                      >
                        پاک کردن فیلترها
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="space-y-3">
                    {wb.unifiedBatchItems.map((item) => renderCard(item))}
                    {wb.unifiedFiltered.length > wb.batchSize && (
                      <div className="pt-2">
                        <FirstPrintBatchPager
                          currentPage={wb.safeCurrentPage}
                          totalItems={wb.unifiedFiltered.length}
                          batchSize={wb.batchSize}
                          onChangePage={(page) => wb.handleChangeUnifiedPage(page, true)}
                          ariaLabel="ناوبری دسته‌های پایینی"
                        />
                      </div>
                    )}
                  </div>
                )}
              </div>

              <aside className="lg:sticky lg:top-20 lg:max-h-[calc(100vh-6rem)] lg:overflow-y-auto lg:pe-1">
                {renderSqlComposer(false)}
              </aside>
            </div>
          ) : (
            <FirstPrintSplitColumns
              editionsUpdatedCount={wb.sqlOutput.editionsUpdated}
              booksUpdatedCount={wb.sqlOutput.booksUpdated}
              sqlComposerNode={renderSqlComposer(true)}
              batchSize={wb.batchSize}
              splitPending={wb.splitPending}
              splitPendingBatch={wb.splitPendingBatch}
              splitPendingPage={wb.splitPendingPage}
              splitAccepted={wb.splitAccepted}
              splitAcceptedBatch={wb.splitAcceptedBatch}
              splitAcceptedPage={wb.splitAcceptedPage}
              splitRejected={wb.splitRejected}
              splitRejectedBatch={wb.splitRejectedBatch}
              splitRejectedPage={wb.splitRejectedPage}
              splitDone={wb.splitDone}
              splitDoneBatch={wb.splitDoneBatch}
              splitDonePage={wb.splitDonePage}
              onChangeSplitPage={(bucket, page) =>
                wb.setSplitPages((prev) => ({ ...prev, [bucket]: page }))
              }
              renderCard={renderCard}
            />
          )}
        </>
      )}

      {wb.sqlModalOpen && (
        <FirstPrintSqlPreviewModal
          sqlOutput={wb.sqlOutput}
          hasSqlUpdates={wb.hasSqlUpdates}
          exportPromptBanner={renderExportPromptBanner()}
          onClose={() => wb.setSqlModalOpen(false)}
          onCopySql={() => void wb.handleCopySql()}
          onDownloadSql={wb.handleDownloadSql}
          onMarkExportedDoneAndClose={(editionIds) => {
            wb.handleMarkItemsDone(editionIds);
            wb.setSqlModalOpen(false);
          }}
        />
      )}
    </>
  );

  const fileInput = (
    <input
      ref={wb.fileInputRef}
      type="file"
      accept=".json,application/json"
      onChange={(e) => void wb.handleFileChange(e)}
      className="hidden"
      aria-label="انتخاب فایل JSON گزارش سال چاپ اول"
    />
  );

  if (standalone) {
    return (
      <main dir="rtl" lang="fa" className="max-w-7xl mx-auto space-y-5 pb-14">
        {fileInput}
        {workbenchContent}
      </main>
    );
  }

  return (
    <div dir="rtl" lang="fa" className="space-y-5">
      {fileInput}
      {workbenchContent}
    </div>
  );
}
