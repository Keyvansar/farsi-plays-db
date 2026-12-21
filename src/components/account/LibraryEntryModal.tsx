import BaseLibraryEntryModal from './BaseLibraryEntryModal';
import { updateEditionLendingStatus, upsertLibraryEntry } from './accountActions';
import type {
  UserLibraryEntry,
  UserPersonalTag,
  UserReadingList,
} from '../../types';

export interface LibraryEntryModalProps {
  userId: string;
  editionId: string;
  editionTitle: string;
  initialEntry?: UserLibraryEntry | null;
  lists: UserReadingList[];
  tags?: UserPersonalTag[];
  autoFillDates?: boolean;
  onClose: () => void;
  onSaved?: () => void;
}

export default function LibraryEntryModal({
  userId,
  editionId,
  editionTitle,
  initialEntry,
  lists,
  tags = [],
  autoFillDates = true,
  onClose,
  onSaved,
}: LibraryEntryModalProps) {
  return (
    <BaseLibraryEntryModal
      userId={userId}
      itemTitle={editionTitle}
      initialEntry={initialEntry}
      defaultIsOwned={false}
      enableLending
      lists={lists}
      tags={tags}
      autoFillDates={autoFillDates}
      idPrefix="library"
      modalTitle="کتابخانهٔ شخصی"
      statusHeading="وضعیت خوانش"
      ownershipLabel="این کتاب / نسخه را دارم"
      ownershipHint="می‌توانید هم‌زمان با هر وضعیت خوانش (مثلاً «دارم» و «می‌خواهم بخوانم») علامت بزنید."
      newListPlaceholder="ساخت دسته‌بندی جدید (مثلاً: برای اجرا، مونولوگ‌ها)..."
      notePlaceholder="یادداشت دربارهٔ اجرا، شخصیت‌ها، محل نگهداری کتاب یا بخش‌های مهم..."
      saveSuccessMessage="تغییرات کتابخانهٔ شخصی ذخیره شد."
      removedSuccessMessage="اثر از کتابخانهٔ شخصی شما حذف شد."
      saveErrorFallback="خطا در ذخیرهٔ اطلاعات کتابخانه"
      removeErrorFallback="خطا در حذف از کتابخانه"
      onPersist={async ({ lendingStatus, lendingNote, ...entryPayload }) => {
        const res = await upsertLibraryEntry({
          editionId,
          ...entryPayload,
          updateDates: true,
        });

        const prevStatus = initialEntry?.lending_status ?? 'private';
        const prevNote = initialEntry?.lending_note ?? null;
        const nextNote = lendingStatus === 'private' ? null : lendingNote;

        if (!res.removed && entryPayload.isOwned && (lendingStatus !== prevStatus || nextNote !== prevNote)) {
          await updateEditionLendingStatus({
            editionId,
            lendingStatus,
            lendingNote: nextNote,
          });
        }

        return res;
      }}
      onClose={onClose}
      onSaved={onSaved}
    />
  );
}
