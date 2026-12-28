import type React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, FileJson, Moon, Sun, Upload } from 'lucide-react';

export interface FirstPrintHeaderProps {
  standalone: boolean;
  theme: 'light' | 'dark';
  onToggleTheme?: () => void;
  hasReport: boolean;
  fileLabel: string;
  draftRestored: boolean;
  onTriggerFilePicker: () => void;
}

export function FirstPrintHeader({
  standalone,
  theme,
  onToggleTheme,
  hasReport,
  fileLabel,
  draftRestored,
  onTriggerFilePicker,
}: FirstPrintHeaderProps) {
  return (
    <header className="pb-5 border-b border-border space-y-3">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          {standalone && (
            <p className="text-xs text-ink-muted">
              <Link
                to="/moderate"
                className="inline-flex items-center gap-1 min-h-[44px] sm:min-h-0 hover:text-ink transition-colors"
              >
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                <span>بازگشت به کارتابل بررسی</span>
              </Link>
            </p>
          )}
          {standalone ? (
            <h1 className="text-2xl sm:text-3xl font-bold text-ink [text-wrap:balance]">
              میز کار بازبینی سال چاپ اول و خروجی SQL
            </h1>
          ) : (
            <h2 className="text-xl font-bold text-ink [text-wrap:balance]">
              میز کار بازبینی سال چاپ اول و خروجی SQL
            </h2>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {standalone && onToggleTheme && (
            <button
              type="button"
              onClick={onToggleTheme}
              className="min-h-[44px] sm:min-h-[40px] px-3.5 rounded-lg border border-border-strong bg-surface dark:bg-elevated text-xs font-medium text-ink hover:bg-subtle inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              {theme === 'dark' ? (
                <Sun className="w-4 h-4 text-ink-muted" aria-hidden="true" />
              ) : (
                <Moon className="w-4 h-4 text-ink-muted" aria-hidden="true" />
              )}
              <span>{theme === 'dark' ? 'روشن' : 'تیره'}</span>
            </button>
          )}
          {hasReport && (
            <button
              type="button"
              onClick={onTriggerFilePicker}
              className="min-h-[44px] sm:min-h-[40px] px-3.5 rounded-lg border border-border-strong bg-surface dark:bg-elevated text-xs font-medium text-ink hover:bg-subtle inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <Upload className="w-3.5 h-3.5" aria-hidden="true" />
              <span>آپلود JSON جدید</span>
            </button>
          )}
        </div>
      </div>

      <p className="text-xs sm:text-sm text-ink-muted leading-relaxed max-w-[76ch]">
        کلیک روی «رد شدن» کارت را حذف نمی‌کند و فقط به فهرست نپذیرفتنی‌ها منتقل می‌کند. پس از دانلود یا اجرای SQL، موارد خروجی‌گرفته‌شده را به «انجام‌شده» منتقل کنید تا در فایل‌های بعدی تکرار نشوند.
        {hasReport && (
          <>
            {' '}
            فایل فعال: <strong className="text-ink">{fileLabel}</strong>
            {draftRestored && (
              <span className="ms-2 text-accent font-medium">(پیش‌نویس ذخیره‌شده بازیابی شد)</span>
            )}
          </>
        )}
      </p>
    </header>
  );
}

export interface FirstPrintEmptyUploadProps {
  isDragging: boolean;
  onDragOver: (e: React.DragEvent<HTMLDivElement>) => void;
  onDragLeave: () => void;
  onDrop: (e: React.DragEvent<HTMLDivElement>) => void;
  onTriggerFilePicker: () => void;
  onLoadSample: () => void;
}

export function FirstPrintEmptyUpload({
  isDragging,
  onDragOver,
  onDragLeave,
  onDrop,
  onTriggerFilePicker,
  onLoadSample,
}: FirstPrintEmptyUploadProps) {
  return (
    <div
      onDragOver={onDragOver}
      onDragLeave={onDragLeave}
      onDrop={onDrop}
      className={`rounded-2xl border-2 border-dashed p-5 sm:p-12 text-center space-y-5 transition-colors ${
        isDragging ? 'border-accent bg-accent-soft/40' : 'border-border-strong bg-surface'
      }`}
    >
      <div className="mx-auto w-12 h-12 rounded-xl bg-subtle dark:bg-canvas/65 flex items-center justify-center text-accent">
        <FileJson className="w-6 h-6" strokeWidth={1.75} aria-hidden="true" />
      </div>

      <div className="space-y-1.5 max-w-lg mx-auto">
        <h3 className="text-base sm:text-lg font-bold text-ink">
          فایل JSON گزارش سال چاپ اول را انتخاب کنید
        </h3>
        <p className="text-xs sm:text-sm text-ink-muted leading-relaxed">
          فایل خروجی اسکریپت یا نسخهٔ بازبینی‌شدهٔ قبلی (شامل وضعیت‌های «انجام‌شده») را اینجا رها کنید یا از دکمهٔ زیر انتخاب نمایید.
        </p>
      </div>

      <div className="flex flex-wrap items-center justify-center gap-2.5">
        <button
          type="button"
          onClick={onTriggerFilePicker}
          className="min-h-[44px] px-5 rounded-xl bg-accent hover:bg-accent-hover text-accent-fg text-xs sm:text-sm font-bold inline-flex items-center gap-2 cursor-pointer transition-colors"
        >
          <Upload className="w-4 h-4" aria-hidden="true" />
          <span>انتخاب فایل JSON</span>
        </button>
      </div>

      <div>
        <button
          type="button"
          onClick={onLoadSample}
          className="inline-flex items-center justify-center min-h-[44px] sm:min-h-[32px] px-3 text-xs text-ink-muted hover:text-accent underline underline-offset-4 cursor-pointer transition-colors"
        >
          بارگذاری نمونهٔ آزمایشی (۱۰ رکورد)
        </button>
      </div>
    </div>
  );
}
