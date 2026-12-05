import React from 'react';
import AutocompleteSelect from '../ui/AutocompleteSelect';
import { supabase } from '../../lib/supabase';
import {
  CAST_AGE_GROUP_OPTIONS,
  PUBLICATION_STATUS_OPTIONS,
} from '../../constants/editionConstants';

export default function FilterSidebar({
  filters, setFilters,
  onClearAll, activeCount,
  canModerate = false,
}) {
  const updateFilter = (key, value) => setFilters(prev => ({ ...prev, [key]: value }));

  const toggleAgeGroup = (groupValue) => {
    setFilters(prev => {
      const current = prev.ageGroups || [];
      const next = current.includes(groupValue)
        ? current.filter(g => g !== groupValue)
        : [...current, groupValue];
      return { ...prev, ageGroups: next };
    });
  };

  return (
    <div className="bg-white rounded-xl border border-gray-200 p-5 space-y-5">
      <div className="flex justify-between items-center">
        <h3 className="font-bold text-gray-900">🔧 فیلترها</h3>
        {activeCount > 0 && (
          <button
            type="button"
            onClick={onClearAll}
            className="text-xs text-red-500 hover:text-red-700 font-medium"
          >
            پاک کردن همه ({activeCount})
          </button>
        )}
      </div>

      {/* Quick Monologue Filter */}
      <div>
        <button
          type="button"
          onClick={() => updateFilter('monologueOnly', !filters.monologueOnly)}
          aria-pressed={filters.monologueOnly}
          className={`w-full py-2.5 px-3 rounded-xl text-xs font-bold border transition-all flex items-center justify-between ${
            filters.monologueOnly
              ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm'
              : 'bg-indigo-50/60 text-indigo-700 border-indigo-200 hover:bg-indigo-50'
          }`}
        >
          <span>🎭 فقط مونولوگ‌ها (تک‌نفره)</span>
          <span className="text-[11px]">{filters.monologueOnly ? 'فعال ✓' : 'خاموش'}</span>
        </button>
      </div>

      {/* ===== Writers ===== */}
      <AutocompleteSelect
        label="نویسندگان"
        selectedValues={filters.playwrights}
        onChange={(newValues) => setFilters({ ...filters, playwrights: newValues })}
        searchFn={async (term) => {
          const { data } = await supabase.rpc('search_playwrights', {
            search_term: term,
            limit_val: 50,
          });
          return (data || []).map(({ name }) => ({ value: name, label: name }));
        }}
        placeholder="نام نویسنده..."
      />

      {/* ===== Translators ===== */}
      <AutocompleteSelect
        label="مترجمان"
        selectedValues={filters.translators}
        onChange={(newValues) => setFilters({ ...filters, translators: newValues })}
        searchFn={async (term) => {
          const { data } = await supabase.rpc('search_translators', {
            search_term: term,
            limit_val: 50,
          });
          return (data || []).map(({ name }) => ({ value: name, label: name }));
        }}
        placeholder="نام مترجم..."
      />

      {/* Source Language */}
      <div>
        <label className="block text-sm font-semibold text-gray-700 mb-1.5">نوع اثر</label>
        <div className="flex gap-2">
          {[
            { value: 'all', label: 'همه' },
            { value: 'fa', label: 'تألیفی' },
            { value: 'translated', label: 'ترجمه' },
          ].map(opt => (
            <button
              key={opt.value}
              type="button"
              onClick={() => updateFilter('sourceType', opt.value)}
              className={`flex-1 py-2 rounded-lg text-xs font-medium border transition-colors ${
                filters.sourceType === opt.value
                  ? 'bg-indigo-600 text-white border-indigo-600'
                  : 'bg-white text-gray-600 border-gray-200 hover:bg-gray-50'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Cast Size (Total + Gender Breakdown) */}
      <div className="space-y-3 pt-1 border-t border-gray-100">
        <label className="block text-sm font-semibold text-gray-700">تعداد بازیگران</label>

        {/* Total Cast */}
        <div>
          <span className="block text-xs text-gray-500 mb-1">کل بازیگران</span>
          <div className="flex items-center gap-2">
            <input
              type="number"
              min="0"
              placeholder="حداقل"
              value={filters.castMin}
              onChange={(e) => updateFilter('castMin', e.target.value)}
              className="w-full px-2.5 py-1.5 border border-gray-200 rounded-lg text-xs text-center"
            />
            <span className="text-gray-400">—</span>
            <input
              type="number"
              min="0"
              placeholder="حداکثر"
              value={filters.castMax}
              onChange={(e) => updateFilter('castMax', e.target.value)}
              className="w-full px-2.5 py-1.5 border border-gray-200 rounded-lg text-xs text-center"
            />
          </div>
        </div>

        {/* Women Cast */}
        <div>
          <span className="block text-xs text-gray-500 mb-1">شخصیت‌های زن</span>
          <div className="flex items-center gap-2">
            <input
              type="number"
              min="0"
              placeholder="حداقل"
              value={filters.castWomenMin}
              onChange={(e) => updateFilter('castWomenMin', e.target.value)}
              className="w-full px-2.5 py-1.5 border border-gray-200 rounded-lg text-xs text-center"
            />
            <span className="text-gray-400">—</span>
            <input
              type="number"
              min="0"
              placeholder="حداکثر"
              value={filters.castWomenMax}
              onChange={(e) => updateFilter('castWomenMax', e.target.value)}
              className="w-full px-2.5 py-1.5 border border-gray-200 rounded-lg text-xs text-center"
            />
          </div>
        </div>

        {/* Men Cast */}
        <div>
          <span className="block text-xs text-gray-500 mb-1">شخصیت‌های مرد</span>
          <div className="flex items-center gap-2">
            <input
              type="number"
              min="0"
              placeholder="حداقل"
              value={filters.castMenMin}
              onChange={(e) => updateFilter('castMenMin', e.target.value)}
              className="w-full px-2.5 py-1.5 border border-gray-200 rounded-lg text-xs text-center"
            />
            <span className="text-gray-400">—</span>
            <input
              type="number"
              min="0"
              placeholder="حداکثر"
              value={filters.castMenMax}
              onChange={(e) => updateFilter('castMenMax', e.target.value)}
              className="w-full px-2.5 py-1.5 border border-gray-200 rounded-lg text-xs text-center"
            />
          </div>
        </div>

        {/* Nonspecific Cast */}
        <div>
          <span className="block text-xs text-gray-500 mb-1">جنسیت نامشخص</span>
          <div className="flex items-center gap-2">
            <input
              type="number"
              min="0"
              placeholder="حداقل"
              value={filters.castNonspecificMin}
              onChange={(e) => updateFilter('castNonspecificMin', e.target.value)}
              className="w-full px-2.5 py-1.5 border border-gray-200 rounded-lg text-xs text-center"
            />
            <span className="text-gray-400">—</span>
            <input
              type="number"
              min="0"
              placeholder="حداکثر"
              value={filters.castNonspecificMax}
              onChange={(e) => updateFilter('castNonspecificMax', e.target.value)}
              className="w-full px-2.5 py-1.5 border border-gray-200 rounded-lg text-xs text-center"
            />
          </div>
        </div>
      </div>

      {/* Performance Duration */}
      <div className="pt-1 border-t border-gray-100">
        <label className="block text-sm font-semibold text-gray-700 mb-1.5">زمان تقریبی اجرا (دقیقه)</label>
        <div className="flex items-center gap-2 mb-2">
          <input
            type="number"
            min="1"
            placeholder="از"
            value={filters.durationMin}
            onChange={(e) => updateFilter('durationMin', e.target.value)}
            className="w-full px-2.5 py-1.5 border border-gray-200 rounded-lg text-xs text-center"
          />
          <span className="text-gray-400">—</span>
          <input
            type="number"
            min="1"
            placeholder="تا"
            value={filters.durationMax}
            onChange={(e) => updateFilter('durationMax', e.target.value)}
            className="w-full px-2.5 py-1.5 border border-gray-200 rounded-lg text-xs text-center"
          />
        </div>
        <div className="flex gap-1.5 flex-wrap">
          {[
            { label: 'کوتاه (≤۳۰)', min: '', max: '30' },
            { label: 'متوسط (۳۰-۹۰)', min: '30', max: '90' },
            { label: 'بلند (۹۰+)', min: '90', max: '' },
          ].map(preset => {
            const active = filters.durationMin === preset.min && filters.durationMax === preset.max;
            return (
              <button
                key={preset.label}
                type="button"
                onClick={() =>
                  setFilters(prev =>
                    active
                      ? { ...prev, durationMin: '', durationMax: '' }
                      : { ...prev, durationMin: preset.min, durationMax: preset.max }
                  )
                }
                className={`px-2 py-1 rounded-md text-[11px] font-medium border transition-colors ${
                  active
                    ? 'bg-teal-600 text-white border-teal-600'
                    : 'bg-gray-50 text-gray-600 border-gray-200 hover:bg-gray-100'
                }`}
              >
                {preset.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Cast Age Groups */}
      <div className="pt-1 border-t border-gray-100">
        <label className="block text-sm font-semibold text-gray-700 mb-1.5">ردهٔ سنی شخصیت‌ها</label>
        <div className="flex flex-wrap gap-1.5">
          {CAST_AGE_GROUP_OPTIONS.map(opt => {
            const active = (filters.ageGroups || []).includes(opt.value);
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => toggleAgeGroup(opt.value)}
                aria-pressed={active}
                className={`px-2.5 py-1 rounded-full text-xs font-medium border transition-colors ${
                  active
                    ? 'bg-teal-600 text-white border-teal-600'
                    : 'bg-white text-gray-600 border-gray-200 hover:bg-gray-50'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Year Range */}
      <div className="pt-1 border-t border-gray-100">
        <label className="block text-sm font-semibold text-gray-700 mb-1.5">سال انتشار (شمسی)</label>
        <div className="flex items-center gap-2">
          <input
            type="number"
            placeholder="از"
            value={filters.yearMin}
            onChange={(e) => updateFilter('yearMin', e.target.value)}
            className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm text-center"
          />
          <span className="text-gray-400">—</span>
          <input
            type="number"
            placeholder="تا"
            value={filters.yearMax}
            onChange={(e) => updateFilter('yearMax', e.target.value)}
            className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm text-center"
          />
        </div>
      </div>

      {/* Publication Status */}
      <div>
        <label className="block text-sm font-semibold text-gray-700 mb-1.5">وضعیت انتشار</label>
        <select
          value={filters.status}
          onChange={(e) => updateFilter('status', e.target.value)}
          className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm bg-white"
        >
          <option value="all">همه</option>
          {PUBLICATION_STATUS_OPTIONS.map(opt => (
            <option key={opt.value} value={opt.value}>{opt.label}</option>
          ))}
        </select>
      </div>

      {/* ===== Tags ===== */}
      <AutocompleteSelect
        label="برچسب‌ها"
        selectedValues={filters.tags}
        onChange={(newValues) => setFilters({ ...filters, tags: newValues })}
        searchFn={async (term) => {
          const { data } = await supabase.rpc('search_tags', {
            search_term: term,
            limit_val: 50,
          });
          return (data || []).map(({ id, label_fa }) => ({ value: id, label: label_fa }));
        }}
        placeholder="جستجوی برچسب..."
      />

      {/* Boolean Toggles */}
      <div className="space-y-2 pt-1 border-t border-gray-100">
        {[
          ...(canModerate ? [{ key: 'verifiedOnly', label: 'فقط تایید شده‌ها' }] : []),
          { key: 'hasSynopsis', label: 'دارای خلاصه' },
          { key: 'inCollection', label: 'بخشی از مجموعه' },
          { key: 'hasLinks', label: 'دارای لینک خارجی' },
        ].map(toggle => (
          <label key={toggle.key} className="flex items-center gap-2 cursor-pointer text-sm">
            <input
              type="checkbox"
              checked={filters[toggle.key]}
              onChange={(e) => updateFilter(toggle.key, e.target.checked)}
              className="rounded text-indigo-600"
            />
            <span>{toggle.label}</span>
          </label>
        ))}
      </div>
    </div>
  );
}
