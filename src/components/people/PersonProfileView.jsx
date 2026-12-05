import React, { useState, useMemo } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '../../lib/supabase';
import SearchResults from '../search/SearchResults';
import PlayDetailModal from '../search/PlayDetailModal';
import EditModal from '../search/EditModal';
import EditSuggestModal from '../search/EditSuggestModal';
import DeleteConfirmModal from '../search/DeleteConfirmModal';
import { groupEditionsByWork } from '../../utils/groupEditionsByWork';

async function fetchPersonEditions(role, personName) {
  if (!supabase || !personName) return { results: [], totalCount: 0 };

  const { data, error } = await supabase.rpc('search_editions', {
    search_term: '',
    search_scope: 'all',
    playwrights: role === 'playwright' ? [personName] : [],
    translators: role === 'translator' ? [personName] : [],
    page_number: 1,
    page_size: 200,
  });

  if (error) throw error;

  const rows = data || [];
  const results = rows.map((row) => ({
    id: row.edition_id,
    work_id: row.work_id,
    title_fa: row.title_fa,
    publisher: row.publisher,
    publication_status: row.publication_status,
    publication_year_solar: row.publication_year_solar,
    publication_year_gregorian: row.publication_year_gregorian,
    original_year: row.original_year,
    page_count: row.page_count,
    isbn: row.isbn,
    synopsis: row.synopsis,
    cast_men: row.cast_men,
    cast_women: row.cast_women,
    cast_nonspecific: row.cast_nonspecific,
    cast_total: row.cast_total,
    duration_minutes: row.duration_minutes ?? null,
    cast_age_groups: row.cast_age_groups || [],
    is_in_collection: row.is_in_collection,
    collection_title: row.collection_title,
    translator_fa: row.translator_fa || [],
    is_verified: row.is_verified,
    flag_count: row.flag_count,
    work_edition_count: row.work_edition_count,
    works: {
      id: row.work_id,
      playwright_fa: row.work_playwright_fa || [],
      playwright_latin: row.work_playwright_latin || [],
      original_title: row.work_original_title,
      title_en: row.work_title_en ?? null,
      source_language: row.work_source_language,
      alternative_titles: row.work_alternative_titles || [],
    },
    edition_tags: row.edition_tags || [],
    external_references: row.external_references || [],
  }));

  return {
    results,
    totalCount: rows[0]?.total_count || results.length,
  };
}

export default function PersonProfileView({ role = 'playwright', user, canModerate = false }) {
  const { name } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const personName = name ? decodeURIComponent(name) : '';
  const isTranslator = role === 'translator';

  const [viewMode, setViewMode] = useState(isTranslator ? 'editions' : 'works');
  const [selectedEdition, setSelectedEdition] = useState(null);
  const [editModalTarget, setEditModalTarget] = useState(null);
  const [editTarget, setEditTarget] = useState(null);
  const [editMode, setEditMode] = useState('edit');
  const [deleteTarget, setDeleteTarget] = useState(null);

  const { data, isLoading, error } = useQuery({
    queryKey: ['person_profile', role, personName],
    queryFn: () => fetchPersonEditions(role, personName),
    enabled: Boolean(personName),
    staleTime: 30 * 1000,
  });

  const results = useMemo(() => data?.results || [], [data]);
  const totalCount = data?.totalCount || 0;
  const distinctWorksCount = useMemo(() => groupEditionsByWork(results).length, [results]);
  const latinNames = useMemo(() => {
    if (isTranslator) return [];
    const set = new Set();
    for (const ed of results) {
      const pws = ed.works?.playwright_fa || [];
      const lats = ed.works?.playwright_latin || [];
      const idx = pws.indexOf(personName);
      if (idx !== -1 && lats[idx]) set.add(lats[idx]);
      else if (pws.length === 1 && lats[0]) set.add(lats[0]);
    }
    return [...set];
  }, [results, isTranslator, personName]);

  const refreshProfile = () => {
    queryClient.invalidateQueries({ queryKey: ['person_profile', role, personName] });
    queryClient.invalidateQueries({ queryKey: ['search_editions'] });
  };

  const handleSelectPerson = (targetRole, targetName) => {
    setSelectedEdition(null);
    navigate(`/${targetRole}/${encodeURIComponent(targetName)}`);
  };

  const advancedSearchUrl = isTranslator
    ? `/?tr=${encodeURIComponent(personName)}`
    : `/?pw=${encodeURIComponent(personName)}`;

  return (
    <div className="space-y-6" dir="rtl">
      {/* Breadcrumb */}
      <div className="flex items-center gap-2 text-sm text-gray-500">
        <Link to="/" className="hover:text-indigo-600">صفحه اصلی</Link>
        <span>/</span>
        <Link
          to={isTranslator ? '/people?tab=translator' : '/people'}
          className="hover:text-indigo-600"
        >
          {isTranslator ? 'مترجمان' : 'نمایشنامه‌نویسان'}
        </Link>
        <span>/</span>
        <span className="text-gray-900 font-semibold">{personName}</span>
      </div>

      {/* Profile Header */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <span className="inline-block text-xs font-bold px-2.5 py-1 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-100 mb-2">
              {isTranslator ? '🔄 مترجم' : '✍️ نمایشنامه‌نویس'}
            </span>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-gray-900">{personName}</h2>
            {latinNames.length > 0 && (
              <p className="text-sm text-gray-500 mt-1" dir="ltr">
                {latinNames.join(', ')}
              </p>
            )}
            {!isLoading && (
              <div className="flex flex-wrap items-center gap-3 mt-3 text-sm text-gray-600">
                <span className="px-3 py-1 bg-purple-50 text-purple-700 rounded-lg font-semibold">
                  📚 {distinctWorksCount} اثر متمایز
                </span>
                <span className="px-3 py-1 bg-gray-100 text-gray-700 rounded-lg font-semibold">
                  📖 {totalCount} نسخه / ترجمه ثبت‌شده
                </span>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <Link
              to={advancedSearchUrl}
              className="px-4 py-2.5 rounded-xl text-xs font-bold bg-indigo-50 text-indigo-700 hover:bg-indigo-100 border border-indigo-200 transition-colors"
            >
              🔍 فیلتر پیشرفته روی این آثار
            </Link>
          </div>
        </div>
      </div>

      {error && (
        <div className="p-4 bg-red-50 text-red-700 border border-red-200 rounded-xl text-sm">
          خطا در بارگذاری آثار. لطفاً دوباره تلاش کنید.
        </div>
      )}

      {/* View Mode Bar */}
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <p className="text-sm text-gray-500">
          {isLoading
            ? 'در حال بارگذاری آثار...'
            : viewMode === 'works'
              ? `نمایش ${distinctWorksCount} اثر (شامل ${results.length} نسخه)`
              : `نمایش ${results.length} نسخه`}
        </p>

        <div className="inline-flex bg-white border border-gray-200 p-1 rounded-xl">
          <button
            type="button"
            onClick={() => setViewMode('works')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
              viewMode === 'works'
                ? 'bg-indigo-600 text-white'
                : 'text-gray-600 hover:text-gray-900'
            }`}
          >
            📚 گروه‌بندی بر اساس اثر
          </button>
          <button
            type="button"
            onClick={() => setViewMode('editions')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
              viewMode === 'editions'
                ? 'bg-indigo-600 text-white'
                : 'text-gray-600 hover:text-gray-900'
            }`}
          >
            📖 فهرست نسخه‌ها
          </button>
        </div>
      </div>

      {/* Results */}
      <SearchResults
        results={results}
        loading={isLoading}
        viewMode={viewMode}
        onCardClick={setSelectedEdition}
        onSelectPerson={handleSelectPerson}
      />

      {/* Modals */}
      {selectedEdition && (
        <PlayDetailModal
          edition={selectedEdition}
          canModerate={canModerate}
          onClose={() => setSelectedEdition(null)}
          onEdit={(ed) => setEditModalTarget(ed)}
          onSuggest={(ed) => { setEditTarget(ed); setEditMode('suggest'); }}
          onFlag={(ed) => { setEditTarget(ed); setEditMode('flag'); }}
          onDelete={(ed) => setDeleteTarget(ed)}
          onSwitchEdition={(ed) => setSelectedEdition(ed)}
          onSelectPerson={handleSelectPerson}
        />
      )}

      {editModalTarget && (
        <EditModal
          edition={editModalTarget}
          user={user}
          onClose={() => setEditModalTarget(null)}
          onSubmitted={() => { setEditModalTarget(null); refreshProfile(); }}
        />
      )}

      {editTarget && (
        <EditSuggestModal
          edition={editTarget}
          user={user}
          mode={editMode}
          onClose={() => setEditTarget(null)}
          onSubmitted={() => { setEditTarget(null); refreshProfile(); }}
        />
      )}

      {deleteTarget && (
        <DeleteConfirmModal
          edition={deleteTarget}
          user={user}
          onClose={() => setDeleteTarget(null)}
          onSubmitted={() => { setDeleteTarget(null); refreshProfile(); }}
        />
      )}
    </div>
  );
}
