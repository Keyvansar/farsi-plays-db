import { Suspense, lazy } from 'react';
import type { User } from '@supabase/supabase-js';
import { getEditionFull } from '../../utils/editionReadActions';
import { LazyBookDetailModal, LazyPlayDetailModal } from '../search/detailModalLoaders';
import type {
  Book,
  Edition,
  PersonContactStatus,
  PersonProfile,
  PersonRole,
  UserLibraryEntry,
  UserPersonalTag,
  UserReadingList,
  Work,
} from '../../types';

const CompareEditionsModal = lazy(() => import('../search/CompareEditionsModal'));
const EditModal = lazy(() => import('../search/EditModal'));
const EditSuggestModal = lazy(() => import('../search/EditSuggestModal'));
const DeleteConfirmModal = lazy(() => import('../search/DeleteConfirmModal'));
const ContactRequestModal = lazy(() => import('../account/ContactRequestModal'));
const LibraryEntryModal = lazy(() => import('../account/LibraryEntryModal'));
const PersonProfileEditModal = lazy(() => import('./PersonProfileEditModal'));
const PersonMergeRenameModal = lazy(() => import('./PersonMergeRenameModal'));
const LinkWorkToPersonModal = lazy(() => import('./LinkWorkToPersonModal'));

export interface PersonProfileModalsProps {
  user: User | null;
  canModerate: boolean;
  personName: string;
  canonicalPersonName: string;
  bioProfile: PersonProfile | null;
  latinNames: string[];
  isVerifiedSelfOwner: boolean;
  primaryRoleForActions: PersonRole;
  contactStatus: PersonContactStatus | null;
  mergeCounts: {
    playwrightWorks: number;
    translatorEditions: number;
    directorProductions: number;
  };
  defaultLinkWorkRole: 'playwright' | 'translator';
  libraryEntryMap: Map<string, UserLibraryEntry>;
  libraryLists: UserReadingList[];
  libraryTags: UserPersonalTag[];
  autoFillReadingDates: boolean;
  profileEditMode: 'direct' | 'suggest' | null;
  onCloseProfileEdit: () => void;
  showMergeModal: boolean;
  onCloseMergeModal: () => void;
  onMerged: (targetName: string) => void;
  showLinkWorkModal: boolean;
  onCloseLinkWorkModal: () => void;
  selectedEdition: Edition | null;
  onSelectEdition: (edition: Edition | null) => void;
  selectedBook: { id: string; initialBook: Book | null } | null;
  onSelectBook: (book: { id: string; initialBook: Book | null } | null) => void;
  compareTarget: { work: Work; currentEditionId: string } | null;
  onCloseCompareTarget: () => void;
  editModalTarget: Edition | null;
  onSelectEditModalTarget: (edition: Edition | null) => void;
  editTarget: Edition | null;
  editMode: 'edit' | 'suggest' | 'flag';
  onOpenEditSuggest: (edition: Edition, mode: 'suggest' | 'flag') => void;
  onCloseEditTarget: () => void;
  deleteTarget: Edition | null;
  onSelectDeleteTarget: (edition: Edition | null) => void;
  showContactModal: boolean;
  onCloseContactModal: () => void;
  libraryTarget: Edition | null;
  onSelectLibraryTarget: (edition: Edition | null) => void;
  onSelectPerson: (targetRole: string, targetName: string) => void;
  onRefreshProfile: () => void;
}

export default function PersonProfileModals({
  user,
  canModerate,
  personName,
  canonicalPersonName,
  bioProfile,
  latinNames,
  isVerifiedSelfOwner,
  primaryRoleForActions,
  contactStatus,
  mergeCounts,
  defaultLinkWorkRole,
  libraryEntryMap,
  libraryLists,
  libraryTags,
  autoFillReadingDates,
  profileEditMode,
  onCloseProfileEdit,
  showMergeModal,
  onCloseMergeModal,
  onMerged,
  showLinkWorkModal,
  onCloseLinkWorkModal,
  selectedEdition,
  onSelectEdition,
  selectedBook,
  onSelectBook,
  compareTarget,
  onCloseCompareTarget,
  editModalTarget,
  onSelectEditModalTarget,
  editTarget,
  editMode,
  onOpenEditSuggest,
  onCloseEditTarget,
  deleteTarget,
  onSelectDeleteTarget,
  showContactModal,
  onCloseContactModal,
  libraryTarget,
  onSelectLibraryTarget,
  onSelectPerson,
  onRefreshProfile,
}: PersonProfileModalsProps) {
  const refreshSelectedEdition = async () => {
    onRefreshProfile();
    if (selectedEdition?.id) {
      const refreshed = await getEditionFull(selectedEdition.id);
      if (refreshed) onSelectEdition(refreshed);
    }
  };

  return (
    <>
      {/* Biography Editor & Curation Modals */}
      <Suspense fallback={null}>
        {profileEditMode && (
          <PersonProfileEditModal
            personName={canonicalPersonName}
            initialProfile={bioProfile}
            fallbackLatinName={latinNames.join(', ')}
            mode={profileEditMode}
            isVerifiedOwner={isVerifiedSelfOwner}
            onClose={onCloseProfileEdit}
            onSaved={onRefreshProfile}
          />
        )}

        {showMergeModal && canModerate && (
          <PersonMergeRenameModal
            sourceName={canonicalPersonName}
            counts={mergeCounts}
            onClose={onCloseMergeModal}
            onMerged={onMerged}
          />
        )}

        {showLinkWorkModal && canModerate && (
          <LinkWorkToPersonModal
            personName={canonicalPersonName}
            personLatin={bioProfile?.latin_name || latinNames[0] || null}
            defaultRole={defaultLinkWorkRole}
            onClose={onCloseLinkWorkModal}
            onLinked={onRefreshProfile}
          />
        )}
      </Suspense>

      {/* Play & Book Detail Modals */}
      <Suspense fallback={null}>
        {selectedEdition && (
          <LazyPlayDetailModal
            edition={selectedEdition}
            user={user}
            canModerate={canModerate}
            onClose={() => onSelectEdition(null)}
            onEdit={async (ed) => {
              try {
                const full = await getEditionFull(ed.id);
                onSelectEditModalTarget(full || ed);
              } catch {
                onSelectEditModalTarget(ed);
              }
            }}
            onSuggest={(ed) => onOpenEditSuggest(ed, 'suggest')}
            onFlag={(ed) => onOpenEditSuggest(ed, 'flag')}
            onDelete={(ed) => onSelectDeleteTarget(ed)}
            onSwitchEdition={(ed) => onSelectEdition(ed)}
            onSelectPerson={onSelectPerson}
            onSelectBook={(bookId) => {
              onSelectEdition(null);
              onSelectBook({ id: bookId, initialBook: null });
            }}
            onProductionAdded={refreshSelectedEdition}
            onProductionChanged={refreshSelectedEdition}
            libraryEntry={user?.id ? libraryEntryMap.get(selectedEdition.id) || null : null}
            onOpenLibrary={user?.id ? (ed) => onSelectLibraryTarget(ed) : undefined}
          />
        )}

        {selectedBook && (
          <LazyBookDetailModal
            bookId={selectedBook.id}
            initialBook={selectedBook.initialBook}
            user={user}
            canModerate={canModerate}
            onClose={() => onSelectBook(null)}
            onOpenPlay={(fullEdition) => {
              onSelectBook(null);
              onSelectEdition(fullEdition);
            }}
          />
        )}
      </Suspense>

      {/* Lazy Action Modals */}
      <Suspense fallback={null}>
        {compareTarget && (
          <CompareEditionsModal
            work={compareTarget.work}
            currentEditionId={compareTarget.currentEditionId}
            onClose={onCloseCompareTarget}
            onOpenFullEdition={(fullEdition) => {
              onCloseCompareTarget();
              onSelectEdition(fullEdition);
            }}
          />
        )}

        {editModalTarget && (
          <EditModal
            edition={editModalTarget}
            user={user}
            canModerate={canModerate}
            onClose={() => onSelectEditModalTarget(null)}
            onSubmitted={() => {
              onSelectEditModalTarget(null);
              onRefreshProfile();
            }}
          />
        )}

        {editTarget && (
          <EditSuggestModal
            edition={editTarget}
            user={user}
            mode={editMode}
            onClose={onCloseEditTarget}
            onSubmitted={() => {
              onCloseEditTarget();
              onRefreshProfile();
            }}
          />
        )}

        {deleteTarget && (
          <DeleteConfirmModal
            edition={deleteTarget}
            user={user}
            onClose={() => onSelectDeleteTarget(null)}
            onSubmitted={() => {
              onSelectDeleteTarget(null);
              onRefreshProfile();
            }}
          />
        )}

        {showContactModal && user?.id && (
          <ContactRequestModal
            personName={personName}
            personRole={primaryRoleForActions}
            contactGuidance={contactStatus?.contact_guidance || null}
            defaultRequesterName={
              typeof user.user_metadata?.display_name === 'string'
                ? user.user_metadata.display_name
                : ''
            }
            defaultRequesterEmail={user.email || ''}
            onClose={onCloseContactModal}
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
            autoFillDates={autoFillReadingDates}
            onClose={() => onSelectLibraryTarget(null)}
          />
        )}
      </Suspense>
    </>
  );
}
