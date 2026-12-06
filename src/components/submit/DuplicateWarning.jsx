import React from 'react';
import { AlertTriangle } from 'lucide-react';
import { joinNamesFromArray } from '../../utils/textUtils';
import { getPublicationStatusLabel } from '../../constants/editionConstants';

export default function DuplicateWarning({
  matches = [],
  selectedMatch = null,
  onSelect,
  isChecking = false,
  isCompleting = false,
  isNewEdition = false, // 
  onChange, // (mode) => void, mode: 'complete' | 'new_edition' | null
}) {
  // Loading state while checking for duplicates
  if (isChecking) {
    return (
      <div className="p-4 mb-6 bg-accent-soft border border-border rounded-xl text-sm text-accent">
        در حال بررسی موارد تکراری...
      </div>
    );
  }

  // Nothing to show if no matches
  if (!matches || matches.length === 0) return null;

  // Determine current mode for radio buttons
  const currentMode = isCompleting ? 'complete' : isNewEdition ? 'new_edition' : null;

  const handleModeChange = (mode) => {
    onChange(mode);
  };

  return (
    <div className="mb-6 bg-warning-soft border-2 border-warning rounded-xl p-5">
      {/* Header */}
      <div className="flex items-start gap-3 mb-4">
        <AlertTriangle className="w-5 h-5 text-warning shrink-0 mt-0.5" strokeWidth={1.75} aria-hidden="true" />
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
          const work = match.works || {};
          const isSelected = !!selectedMatch && selectedMatch.id === match.id;
          const tags =
            match.edition_tags
              ?.map((et) => et.taxonomy?.label_fa)
              .filter(Boolean) || [];
          const refs = match.external_references || [];

          return (
            <button
              key={match.id}
              type="button"
              onClick={() => onSelect(isSelected ? null : match)}
              className={`w-full text-start p-4 rounded-xl border transition-colors duration-150 cursor-pointer ${isSelected
                  ? 'bg-warning-soft border-warning'
                  : 'bg-surface border-border hover:border-warning'
                }`}
            >
              <div className="flex justify-between items-start gap-3">
                <div className="min-w-0">
                  <p className="font-bold text-ink">{match.title_fa}</p>

                  <p className="text-sm text-ink-muted mt-1">
                    {joinNamesFromArray(work.playwright_fa) || 'نامشخص'}
                    {match.translator_fa?.length > 0 && (
                      <span> | {joinNamesFromArray(match.translator_fa)}</span>
                    )}
                  </p>

                  <p className="text-xs text-ink-muted mt-1">
                    {match.publisher && <span>{match.publisher}</span>}
                    {match.publication_year_solar && (
                      <span> | {match.publication_year_solar}</span>
                    )}
                    {match.publication_status && (
                      <span> | {getPublicationStatusLabel(match.publication_status)}</span>
                    )}
                  </p>

                  {/* Tags */}
                  {tags.length > 0 && (
                    <div className="flex flex-wrap gap-1 mt-2">
                      {tags.map((tag, i) => (
                        <span
                          key={`${tag}-${i}`}
                          className="px-2 py-0.5 bg-accent-soft text-accent rounded-full text-xs"
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                  )}

                  {/* External links count */}
                  {refs.length > 0 && (
                    <p className="text-xs text-ink-muted mt-2">
                      {refs.length} لینک خارجی
                    </p>
                  )}
                </div>

                {/* Selection Indicator */}
                <span
                  className={`shrink-0 w-6 h-6 rounded-full border-2 flex items-center justify-center text-xs font-bold ${isSelected
                      ? 'bg-amber-500 border-warning text-white'
                      : 'border-border-strong text-transparent'
                    }`}
                >
                  
                </span>
              </div>
            </button>
          );
        })}
      </div>

      {/* 🆕 Edition Mode Selection (appears when a match is selected) */}
      {selectedMatch && (
        <div className="mt-4 p-4 bg-surface border border-warning rounded-xl space-y-3">
          <p className="text-sm font-bold text-warning mb-2">
            چه کاری می‌خواهید انجام دهید؟
          </p>

          {/* Option 1: Complete existing record */}
          <label className="flex items-start gap-3 cursor-pointer hover:bg-warning-soft p-2.5 rounded-lg transition-colors">
            <input
              type="radio"
              name="editionMode"
              checked={currentMode === 'complete'}
              onChange={() => handleModeChange('complete')}
              className="w-5 h-5 mt-0.5 text-amber-600 focus:ring-amber-500"
            />
            <span className="text-sm text-warning">
              <strong>تکمیل رکورد:</strong> فیلدهای خالی اثر موجود را تکمیل می‌کنم.
              فیلدهای پُر شده قفل می‌شوند و فقط فیلدهای خالی قابل ویرایش هستند.
            </span>
          </label>

          {/* Option 2: Register as new edition */}
          <label className="flex items-start gap-3 cursor-pointer hover:bg-warning-soft p-2.5 rounded-lg transition-colors">
            <input
              type="radio"
              name="editionMode"
              checked={currentMode === 'new_edition'}
              onChange={() => handleModeChange('new_edition')}
              className="w-5 h-5 mt-0.5 text-amber-600 focus:ring-amber-500"
            />
            <span className="text-sm text-warning">
              <strong>ثبت نسخه جدید:</strong> این ترجمه یا چاپ دیگری از همین اثر است
              و باید به‌عنوان یک نسخه جداگانه ثبت شود.
            </span>
          </label>

          {/* Helper note for complete mode */}
          {currentMode === 'complete' && (
            <p className="mt-2 text-xs text-warning bg-warning-soft p-3 rounded-lg leading-relaxed">
              فیلدهایی که قبلاً تکمیل شده‌اند قفل (خاکستری) می‌شوند و فقط فیلدهای خالی قابل
              ویرایش هستند. برچسب‌ها و لینک‌های موجود نیز به فرم اضافه می‌شوند.
            </p>
          )}

          {/* Helper note for new edition mode */}
          {currentMode === 'new_edition' && (
            <p className="mt-2 text-xs text-warning bg-warning-soft p-3 rounded-lg leading-relaxed">
              اطلاعات نویسنده و زبان اصلی از اثر موجود کپی می‌شود. شما فقط اطلاعات نسخه
              جدید (مترجم، ناشر، سال، شابک و...) را وارد می‌کنید.
            </p>
          )}
        </div>
      )}
    </div>
  );
}