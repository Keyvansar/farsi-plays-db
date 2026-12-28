import React, { useState } from 'react';
import { useFormContext } from 'react-hook-form';
import { CheckCircle2, FileText, Upload, X } from 'lucide-react';
import {
  MAX_UNPRODUCED_SYNOPSIS_LENGTH,
  MIN_UNPRODUCED_SYNOPSIS_LENGTH,
  type UnproducedPlayFormData,
} from '../../schemas/unproducedPlaySchema';
import { formatPersianNumber } from '../../utils/bilingual';
import { formatFileSizeKb } from '../../utils/scriptSampleUpload';
import FieldError from '../ui/FieldError';

const INPUT_CLASS =
  'w-full min-h-[44px] sm:min-h-[42px] px-3 py-2 border border-border-strong rounded-xl text-sm bg-surface dark:bg-canvas/65 text-ink placeholder:text-ink-muted focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/25 transition-colors';

interface UnproducedScriptSampleSectionProps {
  synopsisTrimmedLength: number;
  synopsisReady: boolean;
  canUploadPdf: boolean;
  fileInputRef: React.RefObject<HTMLInputElement | null>;
  sampleFile: File | null;
  sampleFileError: string | null;
  onFileChange: (e: React.ChangeEvent<HTMLInputElement>) => Promise<void>;
  onFileDrop?: (file: File | null) => Promise<void>;
  onClearSelectedFile: () => void;
}

export default function UnproducedScriptSampleSection({
  synopsisTrimmedLength,
  synopsisReady,
  canUploadPdf,
  fileInputRef,
  sampleFile,
  sampleFileError,
  onFileChange,
  onFileDrop,
  onClearSelectedFile,
}: UnproducedScriptSampleSectionProps) {
  const {
    register,
    formState: { errors },
  } = useFormContext<UnproducedPlayFormData>();

  const [isDragging, setIsDragging] = useState(false);

  const synopsisProgressPct = Math.min(
    100,
    Math.round((synopsisTrimmedLength / MIN_UNPRODUCED_SYNOPSIS_LENGTH) * 100)
  );

  const handleDragOver = (e: React.DragEvent<HTMLButtonElement>) => {
    if (!onFileDrop) return;
    e.preventDefault();
    e.stopPropagation();
    if (!isDragging) setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent<HTMLButtonElement>) => {
    if (!onFileDrop) return;
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent<HTMLButtonElement>) => {
    if (!onFileDrop) return;
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    const droppedFile = e.dataTransfer.files?.[0] || null;
    void onFileDrop(droppedFile);
  };

  return (
    <section className="space-y-4">
      <h2 className="text-sm font-bold text-ink border-b border-border pb-2">
        ۲. خلاصهٔ داستان و نمونهٔ متن (ویترین خوانش)
      </h2>

      <div>
        <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 mb-1.5">
          <label htmlFor="unproduced-synopsis" className="block text-sm font-semibold text-ink">
            خلاصهٔ داستان <span className="text-danger">*</span>
          </label>
          <span
            className={`text-xs tabular-nums inline-flex items-center gap-1 ${
              synopsisReady ? 'text-success font-medium' : 'text-ink-muted'
            }`}
          >
            {synopsisReady && (
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" strokeWidth={2} aria-hidden="true" />
            )}
            <span>
              {formatPersianNumber(synopsisTrimmedLength)} /{' '}
              {formatPersianNumber(MAX_UNPRODUCED_SYNOPSIS_LENGTH)} کاراکتر (حداقل{' '}
              {formatPersianNumber(MIN_UNPRODUCED_SYNOPSIS_LENGTH)})
            </span>
          </span>
        </div>

        <div
          className="h-1 w-full rounded-full bg-subtle dark:bg-canvas/70 overflow-hidden mb-2"
          aria-hidden="true"
        >
          <div
            className={`h-full rounded-full transition-all duration-200 ${
              synopsisReady ? 'bg-success' : 'bg-accent/70'
            }`}
            style={{ width: `${synopsisProgressPct}%` }}
          />
        </div>

        <textarea
          id="unproduced-synopsis"
          rows={5}
          {...register('synopsis')}
          className="w-full px-3.5 py-2.5 border border-border-strong rounded-xl bg-surface dark:bg-canvas/65 text-ink text-sm placeholder:text-ink-muted focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/25 leading-relaxed"
          placeholder="شرح روشن از موقعیت دراماتیک، شخصیت‌های اصلی، فضا و مضمون نمایشنامه تا کارگردان‌ها و گروه‌های اجرایی بتوانند متن شما را بهتر بشناسند…"
        />
        <FieldError id="unproduced-synopsis-error" message={errors.synopsis?.message} />
      </div>

      <div className="p-4 rounded-xl border border-border bg-subtle/50 dark:bg-canvas/60 space-y-3">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-ink flex items-center gap-2">
              <FileText className="w-4 h-4 text-accent shrink-0" strokeWidth={1.75} aria-hidden="true" />
              <span>فایل نمونهٔ متن (PDF — اختیاری)</span>
            </h3>
            <p className="text-xs text-ink-muted mt-1 leading-relaxed">
              می‌توانید چند صفحهٔ منتخب (مثلاً ۵ تا ۱۵ صفحهٔ ابتدایی) را با فرمت PDF (حداکثر ۵ مگابایت) برای خوانش عمومی بارگذاری کنید. متن کامل را می‌توانید فقط در صورت تمایل پس از دریافت درخواست ارسال کنید.
            </p>
          </div>
        </div>

        {canUploadPdf ? (
          <div className="space-y-3">
            <input
              ref={fileInputRef}
              id="unproduced-sample-file"
              type="file"
              accept=".pdf,application/pdf"
              onChange={(e) => {
                void onFileChange(e);
              }}
              className="sr-only"
            />

            {sampleFile ? (
              <div className="flex items-center justify-between gap-3 p-3 rounded-xl border border-accent/35 dark:border-accent/45 bg-surface dark:bg-elevated">
                <div className="min-w-0 flex items-center gap-2.5">
                  <FileText className="w-4 h-4 text-accent shrink-0" strokeWidth={1.75} aria-hidden="true" />
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-ink truncate" dir="auto" title={sampleFile.name}>
                      {sampleFile.name}
                    </p>
                    <p className="text-xs text-ink-muted tabular-nums">
                      {formatFileSizeKb(sampleFile.size)} · آمادهٔ بارگذاری همراه با ثبت اثر
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onClearSelectedFile}
                  className="min-h-[44px] min-w-[44px] sm:min-h-[38px] sm:min-w-[38px] inline-flex items-center justify-center rounded-lg text-ink-muted hover:text-danger hover:bg-danger-soft/55 dark:hover:bg-danger-soft/85 transition-colors cursor-pointer shrink-0"
                  aria-label="حذف فایل انتخاب‌شده"
                >
                  <X className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                onDrop={handleDrop}
                className={`w-full flex flex-col sm:flex-row items-center justify-center gap-2 min-h-[64px] px-4 py-3.5 rounded-xl border border-dashed text-center cursor-pointer transition-colors ${
                  isDragging
                    ? 'border-accent bg-accent-soft/50 dark:bg-accent-soft text-accent'
                    : 'border-border-strong bg-surface dark:bg-elevated/70 hover:border-accent hover:bg-accent-soft/30 dark:hover:bg-accent-soft/80 text-ink'
                }`}
              >
                <Upload className="w-4 h-4 text-accent shrink-0" strokeWidth={1.75} aria-hidden="true" />
                <span className="text-xs sm:text-sm font-semibold">
                  {isDragging ? (
                    'فایل PDF را اینجا رها کنید'
                  ) : (
                    <>
                      <span className="sm:hidden">انتخاب فایل PDF نمونهٔ متن (حداکثر ۵ مگابایت)</span>
                      <span className="hidden sm:inline">
                        انتخاب یا کشیدن فایل PDF نمونهٔ متن (حداکثر ۵ مگابایت)
                      </span>
                    </>
                  )}
                </span>
              </button>
            )}

            {sampleFileError && (
              <p role="alert" className="text-xs text-danger font-medium">
                {sampleFileError}
              </p>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label
                  htmlFor="unproduced-sample-pages"
                  className="block text-xs font-semibold text-ink mb-1"
                >
                  تعداد صفحات نمونه (اختیاری)
                </label>
                <input
                  id="unproduced-sample-pages"
                  type="text"
                  inputMode="numeric"
                  dir="ltr"
                  {...register('script_sample_page_count')}
                  className={`${INPUT_CLASS} tabular-nums text-center`}
                  placeholder="مثلاً ۱۰"
                />
                <FieldError
                  id="unproduced-sample-pages-error"
                  message={errors.script_sample_page_count?.message}
                />
              </div>
              <div className="sm:col-span-2">
                <label
                  htmlFor="unproduced-sample-note"
                  className="block text-xs font-semibold text-ink mb-1"
                >
                  توضیح کوتاه دربارهٔ نمونهٔ متن (اختیاری)
                </label>
                <input
                  id="unproduced-sample-note"
                  type="text"
                  {...register('script_sample_note')}
                  className={INPUT_CLASS}
                  placeholder="مثلاً پردهٔ اول (صحنه‌های ۱ و ۲) — نسخهٔ بازنگری ۱۴۰۴"
                />
                <FieldError
                  id="unproduced-sample-note-error"
                  message={errors.script_sample_note?.message}
                />
              </div>
            </div>
          </div>
        ) : (
          <p className="text-xs text-ink-muted bg-surface dark:bg-elevated border border-border rounded-lg px-3 py-2.5 leading-relaxed">
            بارگذاری فایل PDF نمونهٔ متن برای اعضای دارای حساب کاربری تأییدشده فعال است. پس از ورود و تأیید ایمیل می‌توانید فایل نمونه را در همین فرم یا هنگام ویرایش اثر اضافه کنید.
          </p>
        )}
      </div>
    </section>
  );
}
