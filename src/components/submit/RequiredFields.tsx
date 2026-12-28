import { useEffect, useRef, useState } from 'react';
import { useFormContext, useWatch } from 'react-hook-form';
import FieldError from '../ui/FieldError';
import { SOURCE_LANGUAGE_OPTIONS } from '../../constants/editionConstants';
import { usePersonSuggestions, useResolvedLatinNames } from '../../hooks/usePersonSuggestions';

const inputBase =
  'w-full min-h-[44px] px-3.5 py-2.5 border border-border-strong rounded-xl focus:border-accent focus:ring-2 focus:ring-accent/20 placeholder:text-ink-muted transition-colors';
const unlockedClass = 'bg-surface dark:bg-canvas/65 text-ink';
const lockedClass = 'bg-subtle dark:bg-canvas/40 text-ink-muted cursor-not-allowed';
const fieldClass = (locked: boolean) => `${inputBase} ${locked ? lockedClass : unlockedClass}`;

interface RequiredFieldsProps {
  isCheckingDuplicate?: boolean;
  lockedFields?: Partial<Record<string, boolean>>;
}

export default function RequiredFields({
  isCheckingDuplicate = false,
  lockedFields = {},
}: RequiredFieldsProps) {
  const {
    register,
    control,
    setValue,
    getValues,
    formState: { errors },
  } = useFormContext();

  const sourceLanguage = (useWatch({ control, name: 'source_language' }) as string | undefined) ?? '';
  const translatedFromLanguage =
    (useWatch({ control, name: 'translated_from_language' }) as string | undefined) ?? '';
  const playwrightFa = (useWatch({ control, name: 'playwright_fa' }) as string | undefined) ?? '';
  const translatorFa = (useWatch({ control, name: 'translator_fa' }) as string | undefined) ?? '';
  const isTranslated = Boolean(sourceLanguage) && sourceLanguage !== 'fa';
  const [relayExpanded, setRelayExpanded] = useState(Boolean(translatedFromLanguage));
  const isRelayChecked = isTranslated && (relayExpanded || Boolean(translatedFromLanguage));
  const isLocked = (name: string) => Boolean(lockedFields[name]);
  const playwrightLatinLocked = isLocked('playwright_latin');
  const translatorLatinLocked = isLocked('translator_latin');
  const translatedFromLocked = isLocked('translated_from_language');

  const playwrightSuggestions = usePersonSuggestions('playwright');
  const translatorSuggestions = usePersonSuggestions('translator');
  const playwrightLatinLookup = useResolvedLatinNames(playwrightFa, 'playwright');
  const translatorLatinLookup = useResolvedLatinNames(isTranslated ? translatorFa : '', 'translator');
  const lastAutoLatinRef = useRef('');
  const lastAutoTranslatorLatinRef = useRef('');

  useEffect(() => {
    if (playwrightLatinLocked || typeof setValue !== 'function' || typeof getValues !== 'function') {
      return;
    }
    const currentLatin = (getValues('playwright_latin') as string | undefined) || '';
    if (playwrightLatinLookup.latinJoined) {
      if (!currentLatin || currentLatin === lastAutoLatinRef.current) {
        setValue('playwright_latin', playwrightLatinLookup.latinJoined, { shouldDirty: false });
        lastAutoLatinRef.current = playwrightLatinLookup.latinJoined;
      }
    } else if (lastAutoLatinRef.current && currentLatin === lastAutoLatinRef.current) {
      setValue('playwright_latin', '', { shouldDirty: false });
      lastAutoLatinRef.current = '';
    }
  }, [getValues, playwrightLatinLocked, playwrightLatinLookup.latinJoined, setValue]);

  useEffect(() => {
    if (translatorLatinLocked || typeof setValue !== 'function' || typeof getValues !== 'function') {
      return;
    }
    const currentLatin = (getValues('translator_latin') as string | undefined) || '';
    if (isTranslated && translatorLatinLookup.latinJoined) {
      if (!currentLatin || currentLatin === lastAutoTranslatorLatinRef.current) {
        setValue('translator_latin', translatorLatinLookup.latinJoined, { shouldDirty: false });
        lastAutoTranslatorLatinRef.current = translatorLatinLookup.latinJoined;
      }
    } else if (lastAutoTranslatorLatinRef.current && currentLatin === lastAutoTranslatorLatinRef.current) {
      setValue('translator_latin', '', { shouldDirty: false });
      lastAutoTranslatorLatinRef.current = '';
    }
  }, [getValues, isTranslated, translatorLatinLocked, translatorLatinLookup.latinJoined, setValue]);

  useEffect(() => {
    if (typeof setValue !== 'function') return;
    if (!isTranslated) {
      if (translatedFromLanguage) {
        setValue('translated_from_language', '', { shouldDirty: false });
      }
    } else if (translatedFromLanguage && translatedFromLanguage === sourceLanguage) {
      setValue('translated_from_language', '', { shouldDirty: true });
    }
  }, [isTranslated, sourceLanguage, translatedFromLanguage, setValue]);

  const getErrorMessage = (field: string): string | undefined => {
    const err = errors[field];
    return typeof err?.message === 'string' ? err.message : undefined;
  };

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
          aria-invalid={Boolean(errors.title_fa)}
          aria-describedby={errors.title_fa ? 'title_fa-error' : undefined}
          className={fieldClass(isLocked('title_fa'))}
          placeholder="مثال: حکام قدیم، حکام جدید"
        />
        <FieldError id="title_fa-error" message={getErrorMessage('title_fa')} />
        {isCheckingDuplicate && (
          <p role="status" aria-live="polite" className="mt-1 text-xs text-accent">
            در حال بررسی موارد تکراری...
          </p>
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
          list="submit-playwright-suggestions"
          {...register('playwright_fa')}
          disabled={isLocked('playwright_fa')}
          aria-invalid={Boolean(errors.playwright_fa)}
          aria-describedby={errors.playwright_fa ? 'playwright_fa-error' : undefined}
          className={fieldClass(isLocked('playwright_fa'))}
          placeholder="مثال: مؤیدالممالک فکری ارشاد"
        />
        <datalist id="submit-playwright-suggestions">
          {playwrightSuggestions.map((name) => (
            <option key={name} value={name}>{name}</option>
          ))}
        </datalist>
        {playwrightLatinLookup.latinJoined && (
          <p className="mt-1 text-xs text-ink-muted">
            نام لاتین متصل‌شده:{' '}
            <span className="font-medium text-ink" dir="ltr">
              {playwrightLatinLookup.latinJoined}
            </span>
          </p>
        )}
        <FieldError id="playwright_fa-error" message={getErrorMessage('playwright_fa')} />
      </div>

      {/* ===== Source Language ===== */}
      <div>
        <label htmlFor="source_language" className="block text-sm font-semibold text-ink mb-1.5">
          زبان اصلی اثر
        </label>
        <select
          id="source_language"
          {...register('source_language', {
            onChange: (e: React.ChangeEvent<HTMLSelectElement>) => {
              if (e.target.value === 'fa') {
                setRelayExpanded(false);
              }
            },
          })}
          disabled={isLocked('source_language')}
          aria-invalid={Boolean(errors.source_language)}
          aria-describedby={errors.source_language ? 'source_language-error' : undefined}
          className={fieldClass(isLocked('source_language'))}
        >
          {SOURCE_LANGUAGE_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
        <FieldError id="source_language-error" message={getErrorMessage('source_language')} />

        {isTranslated && (
          <div className="mt-3 space-y-2.5">
            <label
              className={`min-h-[44px] sm:min-h-0 inline-flex items-center gap-2 text-sm text-ink ${
                translatedFromLocked ? 'opacity-60 cursor-not-allowed' : 'cursor-pointer'
              }`}
            >
              <input
                type="checkbox"
                checked={isRelayChecked}
                disabled={translatedFromLocked}
                onChange={(e) => {
                  const checked = e.target.checked;
                  setRelayExpanded(checked);
                  if (!checked) {
                    setValue('translated_from_language', '', { shouldDirty: true });
                  }
                }}
                className="w-4 h-4 rounded accent-accent cursor-pointer disabled:cursor-not-allowed"
              />
              <span>ترجمه از زبان غیراصلی</span>
            </label>

            {isRelayChecked && (
              <div>
                <label
                  htmlFor="translated_from_language"
                  className="block text-sm font-semibold text-ink mb-1.5"
                >
                  زبان واسط (ترجمه از)
                </label>
                <select
                  id="translated_from_language"
                  {...register('translated_from_language')}
                  disabled={translatedFromLocked}
                  aria-invalid={Boolean(errors.translated_from_language)}
                  aria-describedby={
                    errors.translated_from_language ? 'translated_from_language-error' : undefined
                  }
                  className={fieldClass(translatedFromLocked)}
                >
                  <option value="">انتخاب زبان واسط…</option>
                  {SOURCE_LANGUAGE_OPTIONS.filter(
                    (opt) => opt.value !== 'fa' && opt.value !== sourceLanguage
                  ).map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
                <FieldError
                  id="translated_from_language-error"
                  message={getErrorMessage('translated_from_language')}
                />
              </div>
            )}
          </div>
        )}
      </div>

      {/* ===== Translator ===== */}
      <div>
        <label htmlFor="translator_fa" className="block text-sm font-semibold text-ink mb-1.5">
          مترجم {isTranslated && <span className="text-danger">*</span>}
        </label>
        <input
          id="translator_fa"
          type="text"
          list="submit-translator-suggestions"
          {...register('translator_fa')}
          disabled={isLocked('translator_fa')}
          aria-invalid={Boolean(errors.translator_fa)}
          aria-describedby={errors.translator_fa ? 'translator_fa-error' : undefined}
          className={fieldClass(isLocked('translator_fa'))}
          placeholder={isTranslated ? 'نام مترجم الزامی است' : 'فقط برای آثار ترجمه‌شده'}
        />
        <datalist id="submit-translator-suggestions">
          {translatorSuggestions.map((name) => (
            <option key={name} value={name}>{name}</option>
          ))}
        </datalist>
        {translatorLatinLookup.latinJoined && (
          <p className="mt-1 text-xs text-ink-muted">
            نام لاتین متصل‌شده:{' '}
            <span className="font-medium text-ink" dir="ltr">
              {translatorLatinLookup.latinJoined}
            </span>
          </p>
        )}
        <FieldError id="translator_fa-error" message={getErrorMessage('translator_fa')} />
      </div>

      {/* ===== Translator Latin (shown for translated works) ===== */}
      {(isTranslated || Boolean(translatorFa.trim())) && (
        <div>
          <label htmlFor="translator_latin" className="block text-sm font-semibold text-ink mb-1.5">
            نام لاتین مترجم{' '}
            <span className="text-xs font-normal text-ink-muted">
              (اختیاری — تکمیل خودکار در صورت وجود)
            </span>
          </label>
          <input
            id="translator_latin"
            type="text"
            dir="ltr"
            {...register('translator_latin')}
            disabled={translatorLatinLocked}
            className={`${fieldClass(translatorLatinLocked)} text-start`}
            placeholder="e.g. Najaf Daryabandari"
          />
        </div>
      )}
    </div>
  );
}
