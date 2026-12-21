import type React from 'react';
import { useFormContext } from 'react-hook-form';
import { FileText, Upload, X } from 'lucide-react';
import {
  MAX_UNPRODUCED_SYNOPSIS_LENGTH,
  MIN_UNPRODUCED_SYNOPSIS_LENGTH,
  type UnproducedPlayFormData,
} from '../../schemas/unproducedPlaySchema';
import { formatPersianNumber } from '../../utils/bilingual';
import { formatFileSizeKb } from '../../utils/scriptSampleUpload';
import FieldError from '../ui/FieldError';

const INPUT_CLASS =
  'w-full min-h-[42px] px-3 py-2 border border-border-strong rounded-xl text-sm bg-surface text-ink placeholder:text-ink-muted focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/25 transition-colors';

interface UnproducedScriptSampleSectionProps {
  synopsisTrimmedLength: number;
  synopsisReady: boolean;
  canUploadPdf: boolean;
  fileInputRef: React.RefObject<HTMLInputElement | null>;
  sampleFile: File | null;
  sampleFileError: string | null;
  onFileChange: (e: React.ChangeEvent<HTMLInputElement>) => Promise<void>;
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
  onClearSelectedFile,
}: UnproducedScriptSampleSectionProps) {
  const {
    register,
    formState: { errors },
  } = useFormContext<UnproducedPlayFormData>();

  return (
    <section className="space-y-4">
      <h2 className="text-sm font-bold text-ink border-b border-border pb-2">
        ۲. خلاصهٔ داستان و نمونهٔ متن (ویترین خوانش)
      </h2>

      <div>
        <div className="flex items-center justify-between gap-2 mb-1.5">
          <label htmlFor="unproduced-synopsis" className="block text-sm font-semibold text-ink">
            خلاصهٔ داستان <span className="text-danger">*</span>
          </label>
          <span
            className={`text-xs tabular-nums ${
              synopsisReady ? 'text-success font-medium' : 'text-ink-muted'
            }`}
          >
            {formatPersianNumber(synopsisTrimmedLength)} /{' '}
            {formatPersianNumber(MAX_UNPRODUCED_SYNOPSIS_LENGTH)} کاراکتر (حداقل{' '}
            {formatPersianNumber(MIN_UNPRODUCED_SYNOPSIS_LENGTH)})
          </span>
        </div>
        <textarea
          id="unproduced-synopsis"
          rows={5}
          {...register('synopsis')}
          className="w-full px-3.5 py-2.5 border border-border-strong rounded-xl bg-surface text-ink text-sm placeholder:text-ink-muted focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/25 leading-relaxed"
          placeholder="شرح روشن از موقعیت دراماتیک، شخصیت‌های اصلی، فضا و مضمون نمایشنامه تا کارگردان‌ها و گروه‌های اجرایی بتوانند متن شما را بهتر بشناسند…"
        />
        <FieldError id="unproduced-synopsis-error" message={errors.synopsis?.message} />
      </div>

      <div className="p-4 rounded-xl border border-border bg-subtle/40 space-y-3">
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
              <div className="flex items-center justify-between gap-3 p-3 rounded-xl border border-accent/30 bg-surface">
                <div className="min-w-0 flex items-center gap-2.5">
                  <FileText className="w-4 h-4 text-accent shrink-0" strokeWidth={1.75} aria-hidden="true" />
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-ink truncate" dir="auto">
                      {sampleFile.name}
                    </p>
                    <p className="text-[11px] text-ink-muted tabular-nums">
                      {formatFileSizeKb(sampleFile.size)}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onClearSelectedFile}
                  className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-lg text-ink-muted hover:text-danger hover:bg-danger-soft/40 transition-colors cursor-pointer"
                  aria-label="حذف فایل انتخاب‌شده"
                >
                  <X className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
                </button>
              </div>
            ) : (
              <label
                htmlFor="unproduced-sample-file"
                className="flex items-center justify-center gap-2 min-h-[44px] px-4 py-2.5 rounded-xl border border-dashed border-border-strong bg-surface hover:border-accent hover:bg-accent-soft/20 text-xs sm:text-sm font-semibold text-ink cursor-pointer transition-colors"
              >
                <Upload className="w-4 h-4 text-accent shrink-0" strokeWidth={1.75} aria-hidden="true" />
                <span>انتخاب فایل PDF نمونهٔ متن (حداکثر ۵ مگابایت)</span>
              </label>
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
          <p className="text-xs text-ink-muted bg-surface border border-border rounded-lg px-3 py-2.5">
            بارگذاری فایل PDF نمونهٔ متن برای اعضای دارای حساب کاربری تأییدشده فعال است. پس از ورود و تأیید ایمیل می‌توانید فایل نمونه را در همین فرم یا هنگام ویرایش اثر اضافه کنید.
          </p>
        )}
      </div>
    </section>
  );
}
