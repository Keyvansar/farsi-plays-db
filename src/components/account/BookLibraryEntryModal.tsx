import BaseLibraryEntryModal from './BaseLibraryEntryModal';
import { upsertBookLibraryEntry } from './accountActions';
import type {
  UserBookLibraryEntry,
  UserPersonalTag,
  UserReadingList,
} from '../../types';

export interface BookLibraryEntryModalProps {
  userId: string;
  bookId: string;
  bookTitle: string;
  initialEntry?: UserBookLibraryEntry | null;
  lists: UserReadingList[];
  tags?: UserPersonalTag[];
  autoFillDates?: boolean;
  onClose: () => void;
  onSaved?: () => void;
}

export default function BookLibraryEntryModal({
  userId,
  bookId,
  bookTitle,
  initialEntry,
  lists,
  tags = [],
  autoFillDates = true,
  onClose,
  onSaved,
}: BookLibraryEntryModalProps) {
  return (
    <BaseLibraryEntryModal
      userId={userId}
      itemTitle={bookTitle}
      initialEntry={initialEntry}
      defaultIsOwned={true}
      lists={lists}
      tags={tags}
      autoFillDates={autoFillDates}
      idPrefix="book-library"
      modalTitle="کتابخانهٔ شخصی (کتاب)"
      statusHeading="وضعیت مطالعهٔ کتاب"
      ownershipLabel="این کتاب را دارم"
      ownershipHint="می‌توانید کتاب را در قفسهٔ فیزیکی یا دیجیتال خود ثبت کرده و هم‌زمان دسته‌بندی و برچسب بزنید."
      newListPlaceholder="ساخت دسته‌بندی جدید (مثلاً: قفسهٔ مدرن، امانت‌داده‌شده)..."
      notePlaceholder="یادداشت دربارهٔ چاپ کتاب، محل قفسه، امانت یا بخش‌های برگزیده..."
      saveSuccessMessage="کتاب در کتابخانهٔ شخصی ذخیره شد."
      removedSuccessMessage="کتاب از کتابخانهٔ شخصی شما حذف شد."
      saveErrorFallback="خطا در ذخیرهٔ کتاب در کتابخانه"
      removeErrorFallback="خطا در حذف کتاب از کتابخانه"
      onPersist={(payload) =>
        upsertBookLibraryEntry({
          bookId,
          ...payload,
          updateDates: true,
        })
      }
      onClose={onClose}
      onSaved={onSaved}
    />
  );
}
