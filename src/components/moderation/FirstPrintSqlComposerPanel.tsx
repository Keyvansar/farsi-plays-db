import type React from 'react';
import { AlertTriangle, CheckCircle2, Copy, Download, Eye } from 'lucide-react';
import Modal from '../ui/Modal';
import { formatPersianNumber } from '../../utils/bilingual';
import {
  SQL_PRESETS,
  sqlRulesEqual,
  type MaxYearJumpRule,
  type MinConfidenceRule,
  type SqlExportRules,
  type TargetScope,
  type TransactionMode,
  type WorkbenchSqlResult,
} from './firstPrintWorkbenchData';

export interface FirstPrintSqlComposerPanelProps {
  bare?: boolean;
  rules: SqlExportRules;
  onChangeRules: React.Dispatch<React.SetStateAction<SqlExportRules>>;
  sqlOutput: WorkbenchSqlResult;
  sqlSnippetLines: string;
  doneCount: number;
  hasSqlUpdates: boolean;
  onOpenFullSqlModal: () => void;
  onCopySql: () => void;
  onDownloadSql: () => void;
  onDownloadJson: () => void;
  onMarkExportedDone: (editionIds: string[]) => void;
}

export default function FirstPrintSqlComposerPanel({
  bare = false,
  rules,
  onChangeRules,
  sqlOutput,
  sqlSnippetLines,
  doneCount,
  hasSqlUpdates,
  onOpenFullSqlModal,
  onCopySql,
  onDownloadSql,
  onDownloadJson,
  onMarkExportedDone,
}: FirstPrintSqlComposerPanelProps) {
  return (
    <div
      className={
        bare
          ? 'p-4 pt-3 space-y-4 border-t border-border'
          : 'rounded-xl border border-border bg-surface p-4 space-y-4'
      }
    >
      <div className="space-y-1.5 pb-3 border-b border-border">
        <h2 className="text-sm font-bold text-ink">تنظیمات و خروجی SQL زنده</h2>
        <p className="text-xs text-ink-muted leading-relaxed tabular-nums">
          <strong className="text-ink">{formatPersianNumber(sqlOutput.editionsUpdated)}</strong> نسخه و{' '}
          <strong className="text-ink">{formatPersianNumber(sqlOutput.booksUpdated)}</strong> کتاب وارد SQL می‌شوند.
        </p>

        {doneCount > 0 && (
          <p className="text-xs text-accent font-medium tabular-nums">
            {formatPersianNumber(doneCount)} رکورد انجام‌شده به‌طور خودکار از SQL بعدی خارج است.
          </p>
        )}

        {sqlOutput.excludedAcceptedCount > 0 && (
          <div className="pt-1 space-y-1 text-xs text-warning tabular-nums">
            <p className="font-medium">
              {formatPersianNumber(sqlOutput.excludedAcceptedCount)} مورد پذیرفته‌شده کنار گذاشته شده‌اند:
            </p>
            <ul className="space-y-0.5 ps-3 list-disc">
              {sqlOutput.exclusionBreakdown.map((entry) => (
                <li key={entry.reason} className="leading-snug">
                  <strong className="font-semibold">{formatPersianNumber(entry.count)}</strong>{' '}
                  {entry.reason}
                </li>
              ))}
            </ul>
          </div>
        )}

        {sqlOutput.bookConflicts.length > 0 && (
          <div className="pt-1.5 space-y-1 text-xs text-warning tabular-nums">
            <p className="inline-flex items-center gap-1 font-semibold">
              <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>
                {formatPersianNumber(sqlOutput.bookConflicts.length)} تعارض سال در کتاب‌های مشترک
              </span>
            </p>
            <ul className="space-y-0.5 ps-3 list-disc">
              {sqlOutput.bookConflicts.slice(0, 3).map((conflict, idx) => (
                <li key={`${conflict.bookId}-${idx}`} className="leading-snug">
                  «{conflict.chosenTitle}» ({formatPersianNumber(conflict.chosenYear, { grouping: false })}) نگه داشته شد و «
                  {conflict.skippedTitle}» ({formatPersianNumber(conflict.skippedYear, { grouping: false })}) رد شد
                </li>
              ))}
              {sqlOutput.bookConflicts.length > 3 && (
                <li>
                  و {formatPersianNumber(sqlOutput.bookConflicts.length - 3)} تعارض دیگر (در کامنت‌های SQL ثبت شده)
                </li>
              )}
            </ul>
          </div>
        )}
      </div>

      <div className="space-y-1.5">
        <p className="text-xs font-medium text-ink-muted">الگوهای آماده</p>
        <div className="grid grid-cols-1 gap-1.5">
          {SQL_PRESETS.map((preset) => {
            const active = sqlRulesEqual(rules, preset.rules);
            return (
              <button
                key={preset.id}
                type="button"
                aria-pressed={active}
                onClick={() => onChangeRules({ ...preset.rules })}
                className={`min-h-[44px] text-start px-3 py-2 rounded-lg border text-xs transition-colors cursor-pointer ${
                  active
                    ? 'bg-accent-soft border-accent/40 dark:border-accent/50 text-ink font-semibold'
                    : 'bg-canvas dark:bg-canvas/60 border-border text-ink-muted hover:text-ink hover:border-border-strong'
                }`}
              >
                <span className="block">{preset.label}</span>
                <span className="block text-xs font-normal text-ink-muted mt-0.5">
                  {preset.description}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <fieldset className="space-y-0.5 pt-3 border-t border-border text-xs">
        <legend className="text-xs font-medium text-ink-muted mb-1">
          انواع تغییرات مجاز در SQL
        </legend>
        <label className="min-h-[44px] sm:min-h-[36px] flex items-center gap-2.5 cursor-pointer text-ink">
          <input
            type="checkbox"
            checked={rules.includeFillMissing}
            onChange={(e) => onChangeRules((r) => ({ ...r, includeFillMissing: e.target.checked }))}
            className="w-4 h-4 accent-accent shrink-0"
          />
          <span>تکمیل سال‌های خالی</span>
        </label>
        <label className="min-h-[44px] sm:min-h-[36px] flex items-center gap-2.5 cursor-pointer text-ink">
          <input
            type="checkbox"
            checked={rules.includeEarlierFirstPrint}
            onChange={(e) =>
              onChangeRules((r) => ({ ...r, includeEarlierFirstPrint: e.target.checked }))
            }
            className="w-4 h-4 accent-accent shrink-0"
          />
          <span>جایگزینی با سال چاپ اول زودتر</span>
        </label>
        <label className="min-h-[44px] sm:min-h-[36px] flex items-center gap-2.5 cursor-pointer text-ink">
          <input
            type="checkbox"
            checked={rules.includeLaterOrManual}
            onChange={(e) =>
              onChangeRules((r) => ({ ...r, includeLaterOrManual: e.target.checked }))
            }
            className="w-4 h-4 accent-accent shrink-0"
          />
          <span>ویرایش‌های دستی یا سال دیرتر</span>
        </label>
      </fieldset>

      <div className="space-y-3 pt-3 border-t border-border text-xs">
        <label className="block space-y-1">
          <span className="text-xs font-medium text-ink-muted">حداقل سطح اطمینان</span>
          <select
            value={rules.minConfidence}
            onChange={(e) =>
              onChangeRules((r) => ({ ...r, minConfidence: e.target.value as MinConfidenceRule }))
            }
            className="w-full min-h-[44px] sm:min-h-[38px] px-2.5 rounded-lg border border-border-strong bg-surface dark:bg-canvas/65 text-ink text-xs focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/25"
          >
            <option value="any">همهٔ سطوح اطمینان</option>
            <option value="title_publisher">حداقل عنوان + ناشر</option>
            <option value="high">فقط اطمینان بالا (شابک / عنوان+نویسنده+ناشر)</option>
          </select>
        </label>

        <label className="block space-y-1">
          <span className="text-xs font-medium text-ink-muted">حداکثر اختلاف مجاز سال</span>
          <select
            value={rules.maxYearJump}
            onChange={(e) =>
              onChangeRules((r) => ({
                ...r,
                maxYearJump: Number(e.target.value) as MaxYearJumpRule,
              }))
            }
            className="w-full min-h-[44px] sm:min-h-[38px] px-2.5 rounded-lg border border-border-strong bg-surface dark:bg-canvas/65 text-ink text-xs focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/25"
          >
            <option value={0}>بدون محدودیت</option>
            <option value={10}>حداکثر ۱۰ سال</option>
            <option value={15}>حداکثر ۱۵ سال</option>
            <option value={20}>حداکثر ۲۰ سال</option>
            <option value={25}>حداکثر ۲۵ سال</option>
            <option value={30}>حداکثر ۳۰ سال</option>
          </select>
        </label>

        <label className="block space-y-1">
          <span className="text-xs font-medium text-ink-muted">دامنهٔ جداول خروجی</span>
          <select
            value={rules.targetScope}
            onChange={(e) =>
              onChangeRules((r) => ({ ...r, targetScope: e.target.value as TargetScope }))
            }
            className="w-full min-h-[44px] sm:min-h-[38px] px-2.5 rounded-lg border border-border-strong bg-surface dark:bg-canvas/65 text-ink text-xs focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/25"
          >
            <option value="both">هر دو جدول (farsi_editions و books)</option>
            <option value="editions_only">فقط نسخه‌های نمایشنامه (farsi_editions)</option>
            <option value="books_only">فقط کتاب‌ها (books)</option>
          </select>
        </label>

        <label className="block space-y-1">
          <span className="text-xs font-medium text-ink-muted">حالت پایان تراکنش</span>
          <select
            value={rules.transactionMode}
            onChange={(e) =>
              onChangeRules((r) => ({
                ...r,
                transactionMode: e.target.value as TransactionMode,
              }))
            }
            className="w-full min-h-[44px] sm:min-h-[38px] px-2.5 rounded-lg border border-border-strong bg-surface dark:bg-canvas/65 text-ink text-xs focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/25"
          >
            <option value="commit">اعمال واقعی (COMMIT)</option>
            <option value="rollback">اجرای آزمایشی بدون ذخیره (ROLLBACK)</option>
          </select>
        </label>

        <div className="space-y-0.5 pt-1">
          <label className="min-h-[44px] sm:min-h-[36px] flex items-center gap-2.5 cursor-pointer text-ink">
            <input
              type="checkbox"
              checked={rules.skipSuspiciousIsbn}
              onChange={(e) =>
                onChangeRules((r) => ({ ...r, skipSuspiciousIsbn: e.target.checked }))
              }
              className="w-4 h-4 accent-accent shrink-0"
            />
            <span>حذف رکوردهای دارای شابک غیرمعمول</span>
          </label>
          <label className="min-h-[44px] sm:min-h-[36px] flex items-center gap-2.5 cursor-pointer text-ink">
            <input
              type="checkbox"
              checked={rules.skipFetchErrors}
              onChange={(e) =>
                onChangeRules((r) => ({ ...r, skipFetchErrors: e.target.checked }))
              }
              className="w-4 h-4 accent-accent shrink-0"
            />
            <span>حذف رکوردهای دارای خطای دریافت</span>
          </label>
          <label className="min-h-[44px] sm:min-h-[36px] flex items-center gap-2.5 cursor-pointer text-ink">
            <input
              type="checkbox"
              checked={rules.includeComments}
              onChange={(e) =>
                onChangeRules((r) => ({ ...r, includeComments: e.target.checked }))
              }
              className="w-4 h-4 accent-accent shrink-0"
            />
            <span>درج توضیح‌های متنی در SQL</span>
          </label>
        </div>
      </div>

      <div className="pt-3 border-t border-border space-y-1.5">
        <p className="text-xs font-medium text-ink-muted">پیش‌نمایش لحظه‌ای دستورهای SQL</p>
        <pre
          dir="ltr"
          className="rounded-lg border border-border bg-canvas dark:bg-canvas/75 p-2.5 text-xs font-mono text-ink overflow-x-auto whitespace-pre leading-relaxed max-h-40"
        >
          {sqlSnippetLines}
        </pre>
      </div>

      <div className="grid grid-cols-2 gap-2 pt-1">
        <button
          type="button"
          onClick={onOpenFullSqlModal}
          className="min-h-[44px] sm:min-h-[40px] px-3 rounded-lg border border-border-strong bg-surface dark:bg-elevated text-xs font-semibold text-ink hover:bg-subtle inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
        >
          <Eye className="w-3.5 h-3.5" aria-hidden="true" />
          <span>SQL کامل</span>
        </button>
        <button
          type="button"
          disabled={!hasSqlUpdates}
          title={!hasSqlUpdates ? 'هیچ تغییری برای کپی در SQL وجود ندارد' : undefined}
          onClick={onCopySql}
          className="min-h-[44px] sm:min-h-[40px] px-3 rounded-lg border border-border-strong bg-surface dark:bg-elevated text-xs font-semibold text-ink hover:bg-subtle inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed transition-colors"
        >
          <Copy className="w-3.5 h-3.5" aria-hidden="true" />
          <span>کپی SQL</span>
        </button>
        <button
          type="button"
          onClick={onDownloadJson}
          className="min-h-[44px] sm:min-h-[40px] px-3 rounded-lg border border-border-strong bg-surface dark:bg-elevated text-xs font-semibold text-ink hover:bg-subtle inline-flex items-center justify-center gap-1.5 cursor-pointer col-span-2 transition-colors"
        >
          <Download className="w-3.5 h-3.5" aria-hidden="true" />
          <span>دانلود JSON بازبینی‌شده</span>
        </button>
        <button
          type="button"
          disabled={!hasSqlUpdates}
          title={!hasSqlUpdates ? 'هیچ تغییری برای تولید فایل SQL وجود ندارد' : undefined}
          onClick={onDownloadSql}
          className="min-h-[44px] sm:min-h-[42px] px-4 rounded-lg bg-accent hover:bg-accent-hover text-accent-fg text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer col-span-2 disabled:opacity-45 disabled:cursor-not-allowed transition-colors"
        >
          <Download className="w-3.5 h-3.5" aria-hidden="true" />
          <span>دانلود فایل SQL نهایی</span>
        </button>
        {hasSqlUpdates && (
          <button
            type="button"
            onClick={() => onMarkExportedDone(sqlOutput.exportedEditionIds)}
            className="min-h-[44px] sm:min-h-[38px] px-3 rounded-lg border border-accent/30 dark:border-accent/45 bg-accent-soft/40 hover:bg-accent-soft text-accent text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer col-span-2 transition-colors tabular-nums"
          >
            <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
            <span>
              علامت‌گذاری آمادهٔ SQL به‌عنوان انجام‌شده (
              {formatPersianNumber(sqlOutput.exportedEditionIds.length)})
            </span>
          </button>
        )}
      </div>
    </div>
  );
}

export interface FirstPrintSqlPreviewModalProps {
  sqlOutput: WorkbenchSqlResult;
  hasSqlUpdates: boolean;
  exportPromptBanner: React.ReactNode;
  onClose: () => void;
  onCopySql: () => void;
  onDownloadSql: () => void;
  onMarkExportedDoneAndClose: (editionIds: string[]) => void;
}

export function FirstPrintSqlPreviewModal({
  sqlOutput,
  hasSqlUpdates,
  exportPromptBanner,
  onClose,
  onCopySql,
  onDownloadSql,
  onMarkExportedDoneAndClose,
}: FirstPrintSqlPreviewModalProps) {
  return (
    <Modal
      title="پیش‌نمایش کامل فایل SQL نهایی"
      subtitle={`${formatPersianNumber(sqlOutput.editionsUpdated)} نسخه و ${formatPersianNumber(sqlOutput.booksUpdated)} کتاب`}
      onClose={onClose}
      maxWidth="max-w-4xl"
      footer={
        <div className="flex flex-wrap items-center justify-between gap-2 w-full">
          <div>
            {hasSqlUpdates && (
              <button
                type="button"
                onClick={() => onMarkExportedDoneAndClose(sqlOutput.exportedEditionIds)}
                className="min-h-[44px] sm:min-h-[40px] px-3.5 rounded-lg border border-accent/35 dark:border-accent/45 bg-accent-soft/50 hover:bg-accent-soft text-accent text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>انتقال این موارد به انجام‌شده</span>
              </button>
            )}
          </div>
          <div className="flex flex-wrap items-center justify-end gap-2">
            <button
              type="button"
              disabled={!hasSqlUpdates}
              onClick={onCopySql}
              className="min-h-[44px] sm:min-h-[40px] px-4 rounded-lg border border-border-strong bg-surface dark:bg-elevated text-xs font-semibold text-ink hover:bg-subtle inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed transition-colors"
            >
              <Copy className="w-3.5 h-3.5" aria-hidden="true" />
              <span>کپی SQL</span>
            </button>
            <button
              type="button"
              disabled={!hasSqlUpdates}
              onClick={onDownloadSql}
              className="min-h-[44px] sm:min-h-[40px] px-4 rounded-lg bg-accent hover:bg-accent-hover text-accent-fg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed transition-colors"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              <span>دانلود فایل SQL</span>
            </button>
          </div>
        </div>
      }
    >
      <div className="p-4 sm:p-5 space-y-3">
        {exportPromptBanner}
        <pre
          dir="ltr"
          className="rounded-xl border border-border bg-canvas dark:bg-canvas/75 p-4 text-xs font-mono text-ink overflow-x-auto max-h-[60vh] whitespace-pre leading-relaxed"
        >
          {sqlOutput.sql}
        </pre>
      </div>
    </Modal>
  );
}
