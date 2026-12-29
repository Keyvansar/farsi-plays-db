import { useQueryClient } from '@tanstack/react-query';
import BaseLibraryEntryModal from './BaseLibraryEntryModal';
import { updateEditionLendingStatus, upsertLibraryEntry } from './accountActions';
import { invalidateAccountQueries } from '../../utils/cacheInvalidation';
import { extractErrorMessage } from '../../utils/formErrorUtils';
import type {
  AccountOverviewResponse,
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
  const queryClient = useQueryClient();
  const cachedOverview = queryClient.getQueryData<AccountOverviewResponse | null>([
    'account_overview',
    userId,
  ]);
  const showLendingProfileHint = Boolean(
    cachedOverview &&
      (!cachedOverview.profile?.display_name?.trim() || !cachedOverview.profile?.city?.trim())
  );

  return (
    <BaseLibraryEntryModal
      userId={userId}
      itemTitle={editionTitle}
      initialEntry={initialEntry}
      defaultIsOwned={false}
      enableLending
      showLendingProfileHint={showLendingProfileHint}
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
      onPersist={async ({
        lendingStatus,
        lendingTerms,
        borrowerNote,
        lendingDueAt,
        clearLegacyNote,
        ...entryPayload
      }) => {
        const res = await upsertLibraryEntry({
          editionId,
          ...entryPayload,
          updateDates: true,
        });

        const prevStatus = initialEntry?.lending_status ?? 'private';
        const prevTerms = initialEntry?.lending_terms ?? null;
        const prevBorrowerNote = initialEntry?.borrower_note ?? null;
        const prevDueAt = initialEntry?.lending_due_at ?? null;
        const nextTerms = lendingStatus === 'private' ? null : lendingTerms;
        const nextBorrowerNote = lendingStatus === 'lent' ? borrowerNote : null;
        const nextDueAt = lendingStatus === 'lent' ? (lendingDueAt ?? null) : null;
        const termsChanged = nextTerms !== prevTerms || Boolean(clearLegacyNote);
        const borrowerNoteChanged = nextBorrowerNote !== prevBorrowerNote;
        const dueAtChanged = nextDueAt !== prevDueAt;
        const lendingChanged =
          !res.removed &&
          entryPayload.isOwned &&
          (lendingStatus !== prevStatus || termsChanged || borrowerNoteChanged || dueAtChanged);

        if (lendingChanged) {
          try {
            await updateEditionLendingStatus({
              editionId,
              lendingStatus,
              lendingTerms: nextTerms,
              borrowerNote: nextBorrowerNote,
              updateLendingTerms: lendingStatus === 'available' || termsChanged,
              updateBorrowerNote: lendingStatus === 'lent' || borrowerNoteChanged,
              ...(dueAtChanged
                ? {
                    lendingDueAt: nextDueAt,
                    updateLendingDueAt: true,
                  }
                : {}),
            });
          } catch (err) {
            // Library row was already persisted above — refresh UI state before surfacing the partial error.
            invalidateAccountQueries(queryClient);
            const reason = extractErrorMessage(err, 'خطا در به‌روزرسانی وضعیت امانت');
            throw new Error(
              `تغییرات کتابخانه ذخیره شد، اما وضعیت امانت به‌روزرسانی نشد: ${reason}`
            );
          }

          if (lendingStatus === 'available') {
            return {
              ...res,
              successMessage:
                'ذخیره شد؛ این نسخه اکنون برای امانت در صفحهٔ نمایشنامه قابل مشاهده است.',
            };
          }
          if (lendingStatus === 'lent') {
            return {
              ...res,
              successMessage: 'ذخیره شد؛ وضعیت نسخه به «امانت‌داده‌شده» تغییر کرد.',
            };
          }
          return {
            ...res,
            successMessage: 'ذخیره شد؛ اشتراک‌گذاری امانت این نسخه غیرفعال شد.',
          };
        }

        return res;
      }}
      onClose={onClose}
      onSaved={onSaved}
    />
  );
}
