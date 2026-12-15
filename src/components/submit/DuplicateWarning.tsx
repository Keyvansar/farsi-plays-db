import { AlertTriangle, Check } from 'lucide-react';
import { joinNamesFromArray } from '../../utils/textUtils';
import { formatPersianNumber, formatPersianYear } from '../../utils/bilingual';
import { getPublicationStatusLabel } from '../../constants/editionConstants';
import type { DuplicateMatch } from '../../types';

export type DuplicateActionMode = 'complete' | 'new_edition' | null;
export type { DuplicateMatch };

interface DuplicateWarningProps {
  matches?: DuplicateMatch[];
  selectedMatch?: DuplicateMatch | null;
  onSelect: (match: DuplicateMatch | null) => void;
  isChecking?: boolean;
  isCompleting?: boolean;
  isNewEdition?: boolean;
  onChange: (mode: DuplicateActionMode) => void;
}

export default function DuplicateWarning({
  matches = [],
  selectedMatch = null,
  onSelect,
  isChecking = false,
  isCompleting = false,
  isNewEdition = false,
  onChange,
}: DuplicateWarningProps) {
  if (isChecking) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="p-4 mb-6 bg-accent-soft border border-border rounded-xl text-sm text-accent"
      >
        در حال بررسی موارد تکراری...
      </div>
    );
  }

  if (!matches || matches.length === 0) return null;

  const currentMode: DuplicateActionMode = isCompleting
    ? 'complete'
    : isNewEdition
      ? 'new_edition'
      : null;

  const handleModeChange = (mode: DuplicateActionMode) => {
    onChange(mode);
  };

  return (
    <div className="mb-6 bg-warning-soft border border-warning rounded-xl p-5">
      {/* Header */}
      <div className="flex items-start gap-3 mb-4">
        <AlertTriangle
          className="w-5 h-5 text-warning shrink-0 mt-0.5"
          strokeWidth={1.75}
          aria-hidden="true"
        />
        <div>
          <h3 className="font-bold text-warning">اثر مشابهی یافت شد!</h3>
          <p className="text-sm text-warning mt-1 leading-relaxed">
            به نظر می‌رسد این اثر قبلاً در سامانه ثبت شده است. یکی از موارد زیر را انتخاب کنید؛
            اگر اثر شما متفاوت است، نیازی به انتخاب نیست و می‌توانید ثبت مستقل انجام دهید.
          </p>
        </div>
      </div>

      {/* Match Cards */}
      <div className="space-y-3">
        {matches.map((match) => {
          const work = match.works;
          const isSelected = Boolean(selectedMatch && selectedMatch.id === match.id);
          const tags = (match.edition_tags ?? [])
            .map((et) => et.taxonomy?.label_fa)
            .filter((label): label is string => Boolean(label));
          const refs = match.external_references ?? [];

          return (
            <button
              key={match.id}
              type="button"
              aria-pressed={isSelected}
              onClick={() => onSelect(isSelected ? null : match)}
              className={`w-full text-start p-4 rounded-xl border transition-colors duration-150 cursor-pointer ${
                isSelected
                  ? 'bg-warning-soft border-warning'
                  : 'bg-surface border-border hover:border-warning'
              }`}
            >
              <div className="flex justify-between items-start gap-3">
                <div className="min-w-0">
                  <p className="font-bold text-ink">
                    <bdi>{match.title_fa}</bdi>
                  </p>

                  <p className="text-sm text-ink-muted mt-1">
                    <bdi>{joinNamesFromArray(work?.playwright_fa) || 'نامشخص'}</bdi>
                    {match.translator_fa && match.translator_fa.length > 0 && (
                      <span>
                        {' '}
                        • <bdi>{joinNamesFromArray(match.translator_fa)}</bdi>
                      </span>
                    )}
                  </p>

                  <p className="text-xs text-ink-muted mt-1 tabular-nums">
                    {match.publisher && (
                      <span>
                        <bdi>{match.publisher}</bdi>
                      </span>
                    )}
                    {match.publication_year_solar && (
                      <span>
                        {match.publisher ? ' • ' : ''}
                        {formatPersianYear(match.publication_year_solar)}
                      </span>
                    )}
                    {match.publication_status && (
                      <span>
                        {match.publisher || match.publication_year_solar ? ' • ' : ''}
                        {getPublicationStatusLabel(match.publication_status)}
                      </span>
                    )}
                  </p>

                  {tags.length > 0 && (
                    <div className="flex flex-wrap gap-1 mt-2">
                      {tags.map((tag, i) => (
                        <span
                          key={`${tag}-${i}`}
                          className="px-2 py-0.5 bg-accent-soft text-accent rounded-full text-xs"
                        >
                          <bdi>{tag}</bdi>
                        </span>
                      ))}
                    </div>
                  )}

                  {refs.length > 0 && (
                    <p className="text-xs text-ink-muted mt-2 tabular-nums">
                      {formatPersianNumber(refs.length)} لینک خارجی
                    </p>
                  )}
                </div>

                {/* Selection Indicator */}
                <span
                  className={`shrink-0 w-6 h-6 rounded-full border flex items-center justify-center text-xs font-bold ${
                    isSelected
                      ? 'bg-warning border-warning text-accent-fg'
                      : 'border-border-strong text-transparent'
                  }`}
                >
                  {isSelected && <Check className="w-3.5 h-3.5" strokeWidth={2.5} aria-hidden="true" />}
                </span>
              </div>
            </button>
          );
        })}
      </div>

      {/* Edition Mode Selection */}
      {selectedMatch && (
        <fieldset className="mt-4 p-4 bg-surface border border-warning/40 rounded-xl space-y-3">
          <legend className="text-sm font-bold text-warning px-1">
            چه کاری می‌خواهید انجام دهید؟
          </legend>

          <label className="flex items-start gap-3 cursor-pointer hover:bg-warning-soft p-2.5 rounded-lg transition-colors">
            <input
              type="radio"
              name="editionMode"
              checked={currentMode === 'complete'}
              onChange={() => handleModeChange('complete')}
              className="w-4 h-4 mt-1 accent-warning"
            />
            <span className="text-sm text-ink">
              <strong className="text-warning">تکمیل رکورد:</strong> فیلدهای خالی اثر موجود را تکمیل می‌کنم.
              فیلدهای پُر شده قفل می‌شوند و فقط فیلدهای خالی قابل ویرایش هستند.
            </span>
          </label>

          <label className="flex items-start gap-3 cursor-pointer hover:bg-warning-soft p-2.5 rounded-lg transition-colors">
            <input
              type="radio"
              name="editionMode"
              checked={currentMode === 'new_edition'}
              onChange={() => handleModeChange('new_edition')}
              className="w-4 h-4 mt-1 accent-warning"
            />
            <span className="text-sm text-ink">
              <strong className="text-warning">ثبت نسخه جدید:</strong> این ترجمه یا چاپ دیگری از همین اثر است
              و باید به‌عنوان یک نسخه جداگانه ثبت شود.
            </span>
          </label>

          {currentMode === 'complete' && (
            <p className="mt-2 text-xs text-warning bg-warning-soft p-3 rounded-lg leading-relaxed">
              فیلدهایی که قبلاً تکمیل شده‌اند قفل (خاکستری) می‌شوند و فقط فیلدهای خالی قابل
              ویرایش هستند. برچسب‌ها و لینک‌های موجود نیز به فرم اضافه می‌شوند.
            </p>
          )}

          {currentMode === 'new_edition' && (
            <p className="mt-2 text-xs text-warning bg-warning-soft p-3 rounded-lg leading-relaxed">
              اطلاعات نویسنده و زبان اصلی از اثر موجود کپی می‌شود. شما فقط اطلاعات نسخه
              جدید (مترجم، ناشر، سال، شابک و...) را وارد می‌کنید.
            </p>
          )}
        </fieldset>
      )}
    </div>
  );
}
