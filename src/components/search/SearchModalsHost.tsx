import type React from 'react';
import { Suspense, lazy } from 'react';
import { getEditionFull } from '../../utils/editionReadActions';
import { LazyBookDetailModal, LazyPlayDetailModal } from './detailModalLoaders';
import Modal from '../ui/Modal';
import type {
  Book,
  Edition,
  LibraryPreferences,
  UserBookLibraryEntry,
  UserLibraryEntry,
  UserPersonalTag,
  UserReadingList,
  Work,
} from '../../types';

const CompareEditionsModal = lazy(() => import('./CompareEditionsModal'));
const EditModal = lazy(() => import('./EditModal'));
const OwnerStagedPlayEditModal = lazy(() => import('./OwnerStagedPlayEditModal'));
const OwnerUnproducedPlayEditModal = lazy(() => import('./OwnerUnproducedPlayEditModal'));
const EditSuggestModal = lazy(() => import('./EditSuggestModal'));
const DeleteConfirmModal = lazy(() => import('./DeleteConfirmModal'));
const LibraryEntryModal = lazy(() => import('../account/LibraryEntryModal'));
const BookLibraryEntryModal = lazy(() => import('../account/BookLibraryEntryModal'));

interface SearchModalsHostProps {
  user: { id?: string; email?: string; email_confirmed_at?: string | null } | null;
  canModerate: boolean;
  selectedEdition: Edition | null;
  setSelectedEdition: (ed: Edition | null) => void;
  selectedBook: { id: string; initialBook: Book | null } | null;
  setSelectedBook: (book: { id: string; initialBook: Book | null } | null) => void;
  compareTarget: { work: Work; currentEditionId: string } | null;
  setCompareTarget: (target: { work: Work; currentEditionId: string } | null) => void;
  editModalTarget: Edition | null;
  setEditModalTarget: (ed: Edition | null) => void;
  ownerEditTarget: Edition | null;
  setOwnerEditTarget: (ed: Edition | null) => void;
  editTarget: Edition | null;
  setEditTarget: (ed: Edition | null) => void;
  editMode: 'suggest' | 'flag';
  setEditMode: (mode: 'suggest' | 'flag') => void;
  editInitialField: string;
  setEditInitialField: (field: string) => void;
  deleteTarget: Edition | null;
  setDeleteTarget: (ed: Edition | null) => void;
  libraryTarget: Edition | null;
  setLibraryTarget: (ed: Edition | null) => void;
  bookLibraryTarget: Book | null;
  setBookLibraryTarget: (book: Book | null) => void;
  libraryEntryMap: Map<string, UserLibraryEntry>;
  bookLibraryEntryMap: Map<string, UserBookLibraryEntry>;
  libraryLists: UserReadingList[];
  libraryTags: UserPersonalTag[];
  libraryPreferences: LibraryPreferences;
  onOpenEditModal: (edition: Edition) => Promise<void>;
  onSelectPerson: (role: string, name: string) => void;
  onOpenLibrary: (ed: Edition) => void;
  onOpenBookLibrary: (book: Book) => void;
  onDataMutated: () => void;
  saveSearchOpen: boolean;
  setSaveSearchOpen: (open: boolean) => void;
  saveSearchName: string;
  setSaveSearchName: (value: string) => void;
  savingSearch: boolean;
  onSaveSearchSubmit: (e: React.FormEvent) => void;
}

export default function SearchModalsHost({
  user,
  canModerate,
  selectedEdition,
  setSelectedEdition,
  selectedBook,
  setSelectedBook,
  compareTarget,
  setCompareTarget,
  editModalTarget,
  setEditModalTarget,
  ownerEditTarget,
  setOwnerEditTarget,
  editTarget,
  setEditTarget,
  editMode,
  setEditMode,
  editInitialField,
  setEditInitialField,
  deleteTarget,
  setDeleteTarget,
  libraryTarget,
  setLibraryTarget,
  bookLibraryTarget,
  setBookLibraryTarget,
  libraryEntryMap,
  bookLibraryEntryMap,
  libraryLists,
  libraryTags,
  libraryPreferences,
  onOpenEditModal,
  onSelectPerson,
  onOpenLibrary,
  onOpenBookLibrary,
  onDataMutated,
  saveSearchOpen,
  setSaveSearchOpen,
  saveSearchName,
  setSaveSearchName,
  savingSearch,
  onSaveSearchSubmit,
}: SearchModalsHostProps) {
  return (
    <>
      <Suspense fallback={null}>
        {selectedEdition && (
          <LazyPlayDetailModal
            edition={selectedEdition}
            user={user}
            canModerate={canModerate}
            onClose={() => setSelectedEdition(null)}
            onEdit={onOpenEditModal}
            onOwnerEdit={(ed: Edition) => setOwnerEditTarget(ed)}
            onSuggest={(ed: Edition, fieldKey?: string) => {
              setEditTarget(ed);
              setEditInitialField(fieldKey || '');
              setEditMode('suggest');
            }}
            onFlag={(ed: Edition) => {
              setEditTarget(ed);
              setEditInitialField('');
              setEditMode('flag');
            }}
            onDelete={(ed: Edition) => setDeleteTarget(ed)}
            onSwitchEdition={(ed: Edition) => setSelectedEdition(ed)}
            onProductionAdded={async (editionId?: string) => {
              onDataMutated();
              if (!editionId) return;
              const refreshed = await getEditionFull(editionId);
              if (refreshed) setSelectedEdition(refreshed);
            }}
            onSelectPerson={onSelectPerson}
            onSelectBook={(bookId: string) => {
              setSelectedEdition(null);
              setSelectedBook({ id: bookId, initialBook: null });
            }}
            libraryEntry={user?.id ? libraryEntryMap.get(selectedEdition.id) || null : null}
            onOpenLibrary={user?.id ? onOpenLibrary : undefined}
          />
        )}

        {selectedBook && (
          <LazyBookDetailModal
            bookId={selectedBook.id}
            initialBook={selectedBook.initialBook}
            user={user}
            canModerate={canModerate}
            onClose={() => setSelectedBook(null)}
            onOpenPlay={(fullEdition: Edition) => {
              setSelectedBook(null);
              setSelectedEdition(fullEdition);
            }}
            libraryEntry={user?.id ? bookLibraryEntryMap.get(selectedBook.id) || null : null}
            onOpenLibrary={user?.id ? onOpenBookLibrary : undefined}
          />
        )}

        {compareTarget && (
          <CompareEditionsModal
            work={compareTarget.work}
            currentEditionId={compareTarget.currentEditionId}
            onClose={() => setCompareTarget(null)}
            onOpenFullEdition={(fullEdition: Edition) => {
              setCompareTarget(null);
              setSelectedEdition(fullEdition);
            }}
          />
        )}

        {editModalTarget && (
          <EditModal
            edition={editModalTarget}
            user={user}
            canModerate={canModerate}
            onClose={() => setEditModalTarget(null)}
            onSubmitted={() => {
              setEditModalTarget(null);
              onDataMutated();
            }}
          />
        )}

        {ownerEditTarget &&
          (ownerEditTarget.publication_status === 'unproduced' ? (
            <OwnerUnproducedPlayEditModal
              edition={ownerEditTarget}
              userId={user?.id}
              onClose={() => setOwnerEditTarget(null)}
              onSaved={() => {
                setOwnerEditTarget(null);
                onDataMutated();
              }}
            />
          ) : (
            <OwnerStagedPlayEditModal
              edition={ownerEditTarget}
              onClose={() => setOwnerEditTarget(null)}
              onSaved={() => {
                setOwnerEditTarget(null);
                onDataMutated();
              }}
            />
          ))}

        {editTarget && (
          <EditSuggestModal
            edition={editTarget}
            user={user}
            mode={editMode}
            initialField={editMode === 'suggest' ? editInitialField : ''}
            onClose={() => {
              setEditTarget(null);
              setEditInitialField('');
            }}
            onSubmitted={() => {
              setEditTarget(null);
              setEditInitialField('');
              onDataMutated();
            }}
          />
        )}

        {deleteTarget && (
          <DeleteConfirmModal
            edition={deleteTarget}
            user={user}
            onClose={() => setDeleteTarget(null)}
            onSubmitted={() => {
              setDeleteTarget(null);
              onDataMutated();
            }}
          />
        )}

        {libraryTarget && user?.id && (
          <LibraryEntryModal
            userId={user.id}
            editionId={libraryTarget.id}
            editionTitle={libraryTarget.title_fa}
            initialEntry={libraryEntryMap.get(libraryTarget.id) || null}
            lists={libraryLists}
            tags={libraryTags}
            autoFillDates={libraryPreferences.auto_fill_reading_dates}
            onClose={() => setLibraryTarget(null)}
          />
        )}

        {bookLibraryTarget && user?.id && (
          <BookLibraryEntryModal
            userId={user.id}
            bookId={bookLibraryTarget.id}
            bookTitle={bookLibraryTarget.title_fa}
            initialEntry={bookLibraryEntryMap.get(bookLibraryTarget.id) || null}
            lists={libraryLists}
            tags={libraryTags}
            autoFillDates={libraryPreferences.auto_fill_reading_dates}
            onClose={() => setBookLibraryTarget(null)}
          />
        )}
      </Suspense>

      {saveSearchOpen && (
        <Modal
          onClose={() => setSaveSearchOpen(false)}
          title="ذخیرهٔ این جست‌وجو"
          subtitle="جست‌وجوی فعلی با تمام فیلترهای انتخاب‌شده در حساب کاربری شما ذخیره می‌شود."
          maxWidth="max-w-md"
        >
          <form onSubmit={onSaveSearchSubmit} className="p-6 space-y-4">
            <div>
              <label
                htmlFor="save-search-name-input"
                className="block text-xs font-semibold text-ink mb-1.5"
              >
                عنوان دلخواه برای این جست‌وجو
              </label>
              <input
                id="save-search-name-input"
                type="text"
                required
                maxLength={120}
                value={saveSearchName}
                onChange={(e) => setSaveSearchName(e.target.value)}
                placeholder="مثلاً مونولوگ‌های زن بالای ۳۰ دقیقه"
                className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-border-strong bg-surface text-sm text-ink focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/25"
              />
            </div>
            <div className="flex items-center justify-end gap-2 pt-2 border-t border-border">
              <button
                type="button"
                onClick={() => setSaveSearchOpen(false)}
                disabled={savingSearch}
                className="min-h-[38px] px-4 py-1.5 rounded-xl border border-border-strong bg-surface text-xs font-medium text-ink hover:bg-subtle cursor-pointer"
              >
                انصراف
              </button>
              <button
                type="submit"
                disabled={savingSearch}
                className="min-h-[38px] px-4 py-1.5 rounded-xl bg-accent text-accent-fg text-xs font-semibold hover:opacity-95 cursor-pointer disabled:opacity-50"
              >
                {savingSearch ? 'در حال ذخیره…' : 'ذخیرهٔ جست‌وجو'}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </>
  );
}
