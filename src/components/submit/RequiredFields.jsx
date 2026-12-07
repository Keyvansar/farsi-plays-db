import React from 'react';
import { useFormContext } from 'react-hook-form';
import FieldError from '../ui/FieldError';
import { SOURCE_LANGUAGE_OPTIONS } from '../../constants/editionConstants';

const inputClass =
  'w-full min-h-[44px] px-3.5 py-2.5 border border-border-strong rounded-xl focus:border-accent focus:ring-2 focus:ring-accent/20 bg-surface text-ink placeholder:text-ink-muted transition-colors';
const lockedClass = 'bg-subtle text-ink-muted cursor-not-allowed';

export default function RequiredFields({ isCheckingDuplicate = false, lockedFields = {} }) {
  const {
    register,
    watch,
    formState: { errors },
  } = useFormContext();

  const sourceLanguage = watch('source_language');
  const isTranslated = !!sourceLanguage && sourceLanguage !== 'fa';
  const isLocked = (name) => !!lockedFields[name];

  return (
    <div className="space-y-5">
      {/* ===== Title ===== */}
      <div>
        <label htmlFor="title_fa" className="block text-sm font-semibold text-ink mb-1.5">
          عنوان نمایشنامه <span className="text-danger">*</span>
        </label>
        <input
          id="title_fa"
          type="text"
          {...register('title_fa')}
          disabled={isLocked('title_fa')}
          aria-invalid={!!errors.title_fa}
          aria-describedby="title_fa-error"
          className={`${inputClass} ${isLocked('title_fa') ? lockedClass : ''}`}
          placeholder="مثال: حکام قدیم، حکام جدید"
        />
        <FieldError id="title_fa-error" message={errors.title_fa?.message} />
        {isCheckingDuplicate && (
          <p className="mt-1 text-xs text-accent">در حال بررسی موارد تکراری...</p>
        )}
      </div>

      {/* ===== Playwright ===== */}
      <div>
        <label htmlFor="playwright_fa" className="block text-sm font-semibold text-ink mb-1.5">
          نویسنده / نمایشنامه‌نویس <span className="text-danger">*</span>
        </label>
        <input
          id="playwright_fa"
          type="text"
          {...register('playwright_fa')}
          disabled={isLocked('playwright_fa')}
          aria-invalid={!!errors.playwright_fa}
          aria-describedby="playwright_fa-error"
          className={`${inputClass} ${isLocked('playwright_fa') ? lockedClass : ''}`}
          placeholder="مثال: مؤیدالممالک فکری ارشاد"
        />
        <FieldError id="playwright_fa-error" message={errors.playwright_fa?.message} />
      </div>

      {/* ===== Source Language ===== */}
      <div>
        <label htmlFor="source_language" className="block text-sm font-semibold text-ink mb-1.5">
          زبان اصلی اثر
        </label>
        <select
          id="source_language"
          {...register('source_language')}
          disabled={isLocked('source_language')}
          aria-invalid={!!errors.source_language}
          aria-describedby="source_language-error"
          className={`${inputClass} ${isLocked('source_language') ? lockedClass : ''}`}
        >
          {SOURCE_LANGUAGE_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
        <FieldError id="source_language-error" message={errors.source_language?.message} />
      </div>

      {/* ===== Translator ===== */}
      <div>
        <label htmlFor="translator_fa" className="block text-sm font-semibold text-ink mb-1.5">
          مترجم {isTranslated && <span className="text-danger">*</span>}
        </label>
        <input
          id="translator_fa"
          type="text"
          {...register('translator_fa')}
          disabled={isLocked('translator_fa')}
          aria-invalid={!!errors.translator_fa}
          aria-describedby="translator_fa-error"
          className={`${inputClass} ${isLocked('translator_fa') ? lockedClass : ''}`}
          placeholder={isTranslated ? 'نام مترجم الزامی است' : 'فقط برای آثار ترجمه‌شده'}
        />
        <FieldError id="translator_fa-error" message={errors.translator_fa?.message} />
      </div>
    </div>
  );
}