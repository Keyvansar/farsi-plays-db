import React from 'react';
import { joinNamesFromArray } from '../../utils/textUtils';
import { getSourceLanguageLabel } from '../../constants/editionConstants';

function formatCastChip(edition) {
  if (!edition.cast_total) return null;
  if (edition.cast_total === 1) return '🎭 مونولوگ (۱ نفر)';
  const parts = [];
  if (edition.cast_women) parts.push(`${edition.cast_women} زن`);
  if (edition.cast_men) parts.push(`${edition.cast_men} مرد`);
  if (edition.cast_nonspecific) parts.push(`${edition.cast_nonspecific} نامشخص`);
  return parts.length > 0 ? `🎭 ${edition.cast_total} نفر (${parts.join('، ')})` : `🎭 ${edition.cast_total} نفر`;
}

export default function WorkGroupCard({ group, onSelectEdition, onSelectPerson }) {
  const isTranslated = group.sourceLanguage && group.sourceLanguage !== 'fa';

  return (
    <div className="bg-white rounded-xl border-2 border-gray-100 hover:border-indigo-200 transition-colors p-5">
      {/* Work Header */}
      <div className="flex justify-between items-start gap-4 pb-3 border-b border-gray-100">
        <div className="min-w-0">
          <h3 className="text-lg font-bold text-gray-900">{group.primaryTitle}</h3>
          {(group.originalTitle || group.titleEn) && (
            <p className="text-xs text-gray-400 mt-0.5" dir="auto">
              {[group.originalTitle, group.titleEn]
                .filter((v, idx, arr) => Boolean(v) && arr.indexOf(v) === idx)
                .join(' — ')}
            </p>
          )}
          <div className="flex items-center gap-1.5 flex-wrap mt-2 text-sm text-gray-600">
            <span className="text-gray-400">✍️</span>
            {group.playwrights.length > 0 ? (
              group.playwrights.map((pw, idx) => (
                <React.Fragment key={pw}>
                  {idx > 0 && <span className="text-gray-400">،</span>}
                  {onSelectPerson ? (
                    <button
                      type="button"
                      onClick={() => onSelectPerson('playwright', pw)}
                      className="font-medium text-indigo-700 hover:text-indigo-900 hover:underline"
                    >
                      {pw}
                    </button>
                  ) : (
                    <span className="font-medium">{pw}</span>
                  )}
                </React.Fragment>
              ))
            ) : (
              <span className="text-gray-400">نامشخص</span>
            )}
            {group.playwrightsLatin?.length > 0 && (
              <span className="text-xs text-gray-400" dir="ltr">
                ({joinNamesFromArray(group.playwrightsLatin)})
              </span>
            )}
          </div>
        </div>

        <div className="flex flex-col items-end gap-1.5 shrink-0">
          <span
            className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full border ${
              isTranslated
                ? 'bg-sky-50 text-sky-700 border-sky-200'
                : 'bg-violet-50 text-violet-700 border-violet-200'
            }`}
          >
            {isTranslated ? `ترجمه (${getSourceLanguageLabel(group.sourceLanguage)})` : 'تألیفی'}
          </span>
          <span className="text-[11px] font-bold px-2.5 py-0.5 bg-purple-50 text-purple-700 rounded-full border border-purple-200">
            📚 {group.totalWorkEditions} نسخه
          </span>
        </div>
      </div>

      {/* Editions List */}
      <div className="divide-y divide-gray-100 mt-2">
        {group.editions.map((edition) => {
          const castChip = formatCastChip(edition);
          return (
            <div
              key={edition.id}
              className="py-3 first:pt-2 last:pb-0 flex items-start justify-between gap-3"
            >
              <div className="min-w-0 flex-1 space-y-1.5">
                <button
                  type="button"
                  onClick={() => onSelectEdition(edition)}
                  className="text-right font-semibold text-sm text-gray-900 hover:text-indigo-600 transition-colors block"
                >
                  📖 {edition.title_fa}
                </button>

                <div className="flex flex-wrap items-center gap-2 text-xs text-gray-600">
                  {edition.translator_fa?.length > 0 && (
                    <span className="inline-flex items-center gap-1">
                      <span>🔄</span>
                      {onSelectPerson ? (
                        edition.translator_fa.map((tr, i) => (
                          <React.Fragment key={tr}>
                            {i > 0 && <span>،</span>}
                            <button
                              type="button"
                              onClick={() => onSelectPerson('translator', tr)}
                              className="text-indigo-600 hover:underline font-medium"
                            >
                              {tr}
                            </button>
                          </React.Fragment>
                        ))
                      ) : (
                        <span>{joinNamesFromArray(edition.translator_fa)}</span>
                      )}
                    </span>
                  )}
                  {edition.publisher && (
                    <span className="px-2 py-0.5 bg-slate-100 text-slate-700 rounded">
                      {edition.publisher}
                    </span>
                  )}
                  {edition.publication_year_solar && (
                    <span className="px-2 py-0.5 bg-orange-50 text-orange-700 rounded">
                      {edition.publication_year_solar}
                    </span>
                  )}
                  {edition.duration_minutes && (
                    <span className="px-2 py-0.5 bg-teal-50 text-teal-700 rounded">
                      ⏱️ {edition.duration_minutes} دقیقه
                    </span>
                  )}
                  {castChip && (
                    <span className="px-2 py-0.5 bg-indigo-50 text-indigo-700 rounded">
                      {castChip}
                    </span>
                  )}
                </div>
              </div>

              <button
                type="button"
                onClick={() => onSelectEdition(edition)}
                className="shrink-0 px-3 py-1.5 text-xs font-medium text-indigo-600 bg-indigo-50 hover:bg-indigo-100 rounded-lg transition-colors"
              >
                جزئیات ←
              </button>
            </div>
          );
        })}
      </div>

      {group.totalWorkEditions > group.editions.length && (
        <div className="mt-3 pt-2 border-t border-gray-100 flex justify-between items-center text-xs text-gray-500">
          <span>
            {group.totalWorkEditions - group.editions.length} نسخهٔ دیگر از این اثر در پایگاه ثبت شده است.
          </span>
          <button
            type="button"
            onClick={() => onSelectEdition(group.editions[0])}
            className="text-indigo-600 hover:text-indigo-800 font-medium"
          >
            مشاهدهٔ همهٔ نسخه‌ها ←
          </button>
        </div>
      )}
    </div>
  );
}
