import React, { useState, useEffect } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '../../lib/supabase';

function useDebounced(value, delay = 250) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(t);
  }, [value, delay]);
  return debounced;
}

async function fetchPeopleDirectory(role, search) {
  if (!supabase) return [];
  const { data, error } = await supabase.rpc('list_people_directory', {
    p_role: role,
    p_search: search.trim(),
    p_limit: 250,
  });
  if (error) throw error;
  return data || [];
}

export default function PeopleDirectoryView() {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialTab = searchParams.get('tab') === 'translator' ? 'translator' : 'playwright';
  const [role, setRole] = useState(initialTab);
  const [searchTerm, setSearchTerm] = useState('');
  const debouncedSearch = useDebounced(searchTerm, 250);

  const handleTabChange = (nextRole) => {
    setRole(nextRole);
    setSearchParams(nextRole === 'translator' ? { tab: 'translator' } : {}, { replace: true });
  };

  const { data: people = [], isLoading, error } = useQuery({
    queryKey: ['people_directory', role, debouncedSearch],
    queryFn: () => fetchPeopleDirectory(role, debouncedSearch),
    staleTime: 60 * 1000,
  });

  const isTranslator = role === 'translator';

  return (
    <div className="space-y-6" dir="rtl">
      {/* Header & Tabs */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-5">
          <div>
            <h2 className="text-2xl font-extrabold text-gray-900">
              {isTranslator ? '🔄 فهرست مترجمان' : '✍️ فهرست نمایشنامه‌نویسان'}
            </h2>
            <p className="text-sm text-gray-500 mt-1">
              {isTranslator
                ? 'مرور و جست‌وجوی مترجمان نمایشنامه‌های فارسی و مشاهدهٔ فهرست ترجمه‌های هر مترجم'
                : 'مرور و جست‌وجوی نمایشنامه‌نویسان ایرانی و جهان و مقایسهٔ همهٔ آثار و ترجمه‌های هر نویسنده'}
            </p>
          </div>

          <div className="flex bg-gray-100 p-1 rounded-xl shrink-0">
            <button
              type="button"
              onClick={() => handleTabChange('playwright')}
              className={`px-4 py-2 rounded-lg text-sm font-bold transition-all ${
                !isTranslator
                  ? 'bg-white text-indigo-700 shadow-sm'
                  : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              ✍️ نمایشنامه‌نویسان
            </button>
            <button
              type="button"
              onClick={() => handleTabChange('translator')}
              className={`px-4 py-2 rounded-lg text-sm font-bold transition-all ${
                isTranslator
                  ? 'bg-white text-indigo-700 shadow-sm'
                  : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              🔄 مترجمان
            </button>
          </div>
        </div>

        {/* Search Input */}
        <div className="relative">
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder={isTranslator ? 'جستجوی نام مترجم...' : 'جستجوی نام نویسنده (فارسی یا لاتین)...'}
            className="w-full px-4 py-3 pr-10 border-2 border-gray-200 rounded-xl focus:border-indigo-500 focus:ring-0 text-sm"
          />
          <span className="absolute right-3 top-3.5 text-gray-400">🔍</span>
        </div>
      </div>

      {/* Results Count */}
      <p className="text-sm text-gray-500" role="status" aria-live="polite">
        {isLoading
          ? 'در حال بارگذاری فهرست...'
          : `${people.length} ${isTranslator ? 'مترجم' : 'نمایشنامه‌نویس'} یافت شد`}
      </p>

      {error && (
        <div className="p-4 bg-red-50 text-red-700 border border-red-200 rounded-xl text-sm">
          خطا در بارگذاری فهرست. لطفاً دوباره تلاش کنید.
        </div>
      )}

      {/* Grid */}
      {isLoading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {Array.from({ length: 9 }).map((_, idx) => (
            <div key={idx} className="h-24 bg-white rounded-xl border border-gray-100 animate-pulse p-4" />
          ))}
        </div>
      ) : people.length === 0 ? (
        <div className="bg-white rounded-xl border border-gray-100 p-12 text-center">
          <div className="text-4xl mb-3">🔍</div>
          <p className="text-gray-600 font-medium">موردی یافت نشد.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {people.map((person) => {
            const targetUrl = `/${isTranslator ? 'translator' : 'playwright'}/${encodeURIComponent(person.person_name)}`;
            return (
              <Link
                key={person.person_name}
                to={targetUrl}
                className="group bg-white p-4 rounded-xl border-2 border-gray-100 hover:border-indigo-300 hover:shadow-md transition-all flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <h3 className="font-bold text-gray-900 group-hover:text-indigo-600 transition-colors truncate">
                    {person.person_name}
                  </h3>
                  {!isTranslator && person.latin_names?.length > 0 && (
                    <p className="text-xs text-gray-400 truncate mt-0.5" dir="ltr">
                      {person.latin_names.join(', ')}
                    </p>
                  )}
                  <div className="flex items-center gap-2 mt-1.5 text-xs text-gray-500">
                    <span className="px-2 py-0.5 bg-indigo-50 text-indigo-700 rounded-full font-medium">
                      {person.work_count} اثر
                    </span>
                    <span className="px-2 py-0.5 bg-gray-100 text-gray-600 rounded-full font-medium">
                      {person.edition_count} نسخه
                    </span>
                  </div>
                </div>
                <span className="text-indigo-400 group-hover:text-indigo-600 text-sm shrink-0">←</span>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
