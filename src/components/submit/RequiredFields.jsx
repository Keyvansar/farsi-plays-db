import React from 'react';
import { useFormContext } from 'react-hook-form';
import FieldError from '../ui/FieldError';
import { SOURCE_LANGUAGE_OPTIONS } from '../../constants/editionConstants';

const inputBase =
  'w-full min-h-[44px] px-3.5 py-2.5 border border-border-strong rounded-xl focus:border-accent focus:ring-2 focus:ring-accent/20 placeholder:text-ink-muted transition-colors';
const unlockedClass = 'bg-surface text-ink';
const lockedClass = 'bg-subtle text-ink-muted cursor-not-allowed';
const fieldClass = (locked) => `${inputBase} ${locked ? lockedClass : unlockedClass}`;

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
          aria-describedby={errors.title_fa ? 'title_fa-error' : undefined}
          className={fieldClass(isLocked('title_fa'))}
          placeholder="مثال: حکام قدیم، حکام جدید"
        />
        <FieldError id="title_fa-error" message={errors.title_fa?.message} />
        {isCheckingDuplicate && (
          <p role="status" aria-live="polite" className="mt-1 text-xs text-accent">در حال بررسی موارد تکراری...</p>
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
          aria-describedby={errors.playwright_fa ? 'playwright_fa-error' : undefined}
          className={fieldClass(isLocked('playwright_fa'))}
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
          aria-describedby={errors.source_language ? 'source_language-error' : undefined}
          className={fieldClass(isLocked('source_language'))}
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
          aria-describedby={errors.translator_fa ? 'translator_fa-error' : undefined}
          className={fieldClass(isLocked('translator_fa'))}
          placeholder={isTranslated ? 'نام مترجم الزامی است' : 'فقط برای آثار ترجمه‌شده'}
        />
        <FieldError id="translator_fa-error" message={errors.translator_fa?.message} />
      </div>
    </div>
  );
}