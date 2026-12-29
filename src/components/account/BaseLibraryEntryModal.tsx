import React, { useRef, useState } from 'react';
import { Link, useInRouterContext } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import {
  Bookmark,
  BookOpen,
  CalendarClock,
  Check,
  CheckCircle2,
  FolderPlus,
  Handshake,
  Library,
  Lock,
  Plus,
  Trash2,
  XCircle,
} from 'lucide-react';
import { toast } from 'sonner';
import Modal from '../ui/Modal';
import JalaliDateInput from '../ui/JalaliDateInput';
import PersonalTagPicker from './PersonalTagPicker';
import { LENDING_STATUS_OPTIONS, READING_STATUS_OPTIONS } from '../../constants/editionConstants';
import { createReadingList } from './accountActions';
import { invalidateAccountQueries } from '../../utils/cacheInvalidation';
import { extractErrorMessage } from '../../utils/formErrorUtils';
import {
  calculateReadingDays,
  getTodayIsoDate,
  isFinishBeforeStart,
} from '../../utils/jalaliDate';
import { formatPersianNumber, mirrorHorizontalInRTL } from '../../utils/bilingual';
import type {
  LendingStatus,
  ReadingStatus,
  UserPersonalTag,
  UserReadingList,
} from '../../types';

export interface LibraryEntryFormState {
  readingStatus: ReadingStatus | null;
  isOwned: boolean;
  lendingStatus: LendingStatus;
  lendingTerms: string | null;
  borrowerNote: string | null;
  lendingDueAt?: string | null;
  clearLegacyNote?: boolean;
  personalNote: string | null;
  listIds: string[];
  tagIds: string[];
  startedAt: string | null;
  finishedAt: string | null;
}

export interface LibraryEntryInitialData {
  reading_status?: ReadingStatus | null;
  is_owned?: boolean;
  lending_status?: LendingStatus;
  lending_terms?: string | null;
  borrower_note?: string | null;
  lending_due_at?: string | null;
  legacy_lending_note?: string | null;
  started_at?: string | null;
  finished_at?: string | null;
  personal_note?: string | null;
  list_ids?: string[];
  tag_ids?: string[];
}

export interface BaseLibraryEntryModalProps {
  userId: string;
  itemTitle: string;
  initialEntry?: LibraryEntryInitialData | null;
  defaultIsOwned: boolean;
  enableLending?: boolean;
  showLendingProfileHint?: boolean;
  lists: UserReadingList[];
  tags?: UserPersonalTag[];
  autoFillDates?: boolean;
  idPrefix: string;
  modalTitle: string;
  statusHeading: string;
  ownershipLabel: string;
  ownershipHint: string;
  newListPlaceholder: string;
  notePlaceholder: string;
  saveSuccessMessage: string;
  removedSuccessMessage: string;
  saveErrorFallback: string;
  removeErrorFallback: string;
  onPersist: (payload: LibraryEntryFormState) => Promise<{ removed: boolean; successMessage?: string }>;
  onClose: () => void;
  onSaved?: () => void;
}

const STATUS_ICONS: Record<ReadingStatus, React.FC<{ className?: string; strokeWidth?: number }>> = {
  want_to_read: Bookmark,
  reading: BookOpen,
  read: CheckCircle2,
  dropped: XCircle,
};

export default function BaseLibraryEntryModal({
  userId,
  itemTitle,
  initialEntry,
  defaultIsOwned,
  enableLending = false,
  showLendingProfileHint = false,
  lists,
  tags = [],
  autoFillDates = true,
  idPrefix,
  modalTitle,
  statusHeading,
  ownershipLabel,
  ownershipHint,
  newListPlaceholder,
  notePlaceholder,
  saveSuccessMessage,
  removedSuccessMessage,
  saveErrorFallback,
  removeErrorFallback,
  onPersist,
  onClose,
  onSaved,
}: BaseLibraryEntryModalProps) {
  const queryClient = useQueryClient();
  const inRouter = useInRouterContext();
  const [readingStatus, setReadingStatus] = useState<ReadingStatus | null>(
    initialEntry?.reading_status ?? null
  );
  const [isOwned, setIsOwned] = useState<boolean>(
    initialEntry ? Boolean(initialEntry.is_owned) : defaultIsOwned
  );
  const [lendingStatus, setLendingStatus] = useState<LendingStatus>(
    initialEntry?.is_owned && initialEntry.lending_status ? initialEntry.lending_status : 'private'
  );
  const [lendingTerms, setLendingTerms] = useState<string>(initialEntry?.lending_terms || '');
  const [borrowerNote, setBorrowerNote] = useState<string>(initialEntry?.borrower_note || '');
  const [lendingDueAt, setLendingDueAt] = useState<string | null>(
    initialEntry?.lending_due_at ?? null
  );
  const [legacyNoteDismissed, setLegacyNoteDismissed] = useState<boolean>(false);
  const quarantinedLegacyNote =
    !legacyNoteDismissed && initialEntry?.legacy_lending_note?.trim()
      ? initialEntry.legacy_lending_note.trim()
      : null;
  const [startedAt, setStartedAt] = useState<string | null>(initialEntry?.started_at ?? null);
  const [finishedAt, setFinishedAt] = useState<string | null>(initialEntry?.finished_at ?? null);
  const [autoFillEnabled, setAutoFillEnabled] = useState<boolean>(autoFillDates);
  const [personalNote, setPersonalNote] = useState<string>(initialEntry?.personal_note || '');
  const [selectedListIds, setSelectedListIds] = useState<string[]>(
    initialEntry?.list_ids ? [...initialEntry.list_ids] : []
  );
  const [selectedTagIds, setSelectedTagIds] = useState<string[]>(
    initialEntry?.tag_ids ? [...initialEntry.tag_ids] : []
  );
  const [availableLists, setAvailableLists] = useState<UserReadingList[]>(lists);
  const [availableTags, setAvailableTags] = useState<UserPersonalTag[]>(tags);

  const [newListName, setNewListName] = useState('');
  const [creatingList, setCreatingList] = useState(false);
  const [saving, setSaving] = useState(false);
  const lendingRadioRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const handleLendingRadioKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>, idx: number) => {
    const dir = mirrorHorizontalInRTL(e.key, e.currentTarget);
    if (!dir) return;
    e.preventDefault();
    const len = LENDING_STATUS_OPTIONS.length;
    const nextIdx = dir === 'next' ? (idx + 1) % len : (idx - 1 + len) % len;
    setLendingStatus(LENDING_STATUS_OPTIONS[nextIdx].value);
    lendingRadioRefs.current[nextIdx]?.focus();
  };

  const showReadingDates = readingStatus === 'reading' || readingStatus === 'read';
  const showFinishDate = readingStatus === 'read';
  const effectiveStartedAt = showReadingDates ? startedAt : null;
  const effectiveFinishedAt = showFinishDate ? finishedAt : null;
  const dateOrderInvalid =
    showFinishDate && isFinishBeforeStart(effectiveStartedAt, effectiveFinishedAt);
  const readingDays = showFinishDate
    ? calculateReadingDays(effectiveStartedAt, effectiveFinishedAt)
    : null;

  const handleStatusSelect = (nextStatus: ReadingStatus | null) => {
    setReadingStatus(nextStatus);
    if (!autoFillEnabled || !nextStatus) return;

    const today = getTodayIsoDate();
    if (nextStatus === 'reading' && !startedAt) {
      setStartedAt(today);
    } else if (nextStatus === 'read' && !finishedAt) {
      setFinishedAt(today);
    }
  };

  const toggleList = (listId: string) => {
    setSelectedListIds((prev) =>
      prev.includes(listId) ? prev.filter((id) => id !== listId) : [...prev, listId]
    );
  };

  const handleCreateList = async () => {
    const trimmed = newListName.trim();
    if (!trimmed) return;
    setCreatingList(true);
    try {
      const created = await createReadingList(userId, trimmed);
      setAvailableLists((prev) => [...prev, created]);
      setSelectedListIds((prev) => [...prev, created.id]);
      setNewListName('');
      invalidateAccountQueries(queryClient);
      toast.success(`دسته‌بندی «${created.name}» ساخته شد.`);
    } catch (err) {
      toast.error(extractErrorMessage(err, 'خطا در ساخت دسته‌بندی جدید'));
    } finally {
      setCreatingList(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (dateOrderInvalid) {
      toast.error('تاریخ پایان مطالعه نمی‌تواند پیش از تاریخ شروع باشد.');
      return;
    }

    setSaving(true);
    try {
      const effectiveLendingStatus: LendingStatus =
        enableLending && isOwned ? lendingStatus : 'private';
      const res = await onPersist({
        readingStatus,
        isOwned,
        lendingStatus: effectiveLendingStatus,
        lendingTerms: effectiveLendingStatus === 'private' ? null : lendingTerms.trim() || null,
        borrowerNote: effectiveLendingStatus === 'lent' ? borrowerNote.trim() || null : null,
        lendingDueAt: effectiveLendingStatus === 'lent' ? lendingDueAt : null,
        clearLegacyNote: legacyNoteDismissed && Boolean(initialEntry?.legacy_lending_note),
        personalNote: personalNote.trim() || null,
        listIds: selectedListIds,
        tagIds: selectedTagIds,
        startedAt: effectiveStartedAt,
        finishedAt: effectiveFinishedAt,
      });
      invalidateAccountQueries(queryClient);
      toast.success(
        res.removed ? removedSuccessMessage : res.successMessage || saveSuccessMessage
      );
      onSaved?.();
      onClose();
    } catch (err) {
      toast.error(extractErrorMessage(err, saveErrorFallback));
    } finally {
      setSaving(false);
    }
  };

  const handleRemove = async () => {
    setSaving(true);
    try {
      await onPersist({
        readingStatus: null,
        isOwned: false,
        lendingStatus: 'private',
        lendingTerms: null,
        borrowerNote: null,
        lendingDueAt: null,
        personalNote: null,
        listIds: [],
        tagIds: [],
        startedAt: null,
        finishedAt: null,
      });
      invalidateAccountQueries(queryClient);
      toast.success(removedSuccessMessage);
      onSaved?.();
      onClose();
    } catch (err) {
      toast.error(extractErrorMessage(err, removeErrorFallback));
    } finally {
      setSaving(false);
    }
  };

  const isInLibrary = Boolean(initialEntry);

  return (
    <Modal
      onClose={onClose}
      title={modalTitle}
      subtitle={itemTitle}
      maxWidth="max-w-lg"
    >
      <form onSubmit={handleSave} className="p-4 sm:p-6 space-y-5" dir="rtl">
        {/* Reading Status Selection */}
        <div>
          <p className="text-sm font-semibold text-ink mb-2">{statusHeading}</p>
          <div className="grid grid-cols-2 gap-2">
            {READING_STATUS_OPTIONS.map((opt) => {
              const Icon = STATUS_ICONS[opt.value];
              const active = readingStatus === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => handleStatusSelect(active ? null : opt.value)}
                  aria-pressed={active}
                  className={`min-h-[44px] sm:min-h-[42px] px-3 py-2 rounded-xl border text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                    active
                      ? 'bg-accent-soft text-accent border-accent/40 dark:border-accent/55'
                      : 'bg-surface dark:bg-elevated text-ink border-border hover:bg-subtle'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" strokeWidth={1.75} />
                  <span className="whitespace-nowrap">{opt.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Solar Reading Dates (Start only for 'reading'; Start & Finish for 'read') */}
        {showReadingDates && (
          <div className="rounded-xl border border-border bg-subtle/35 dark:bg-canvas/55 p-3.5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm font-semibold text-ink inline-flex items-center gap-1.5">
                <CalendarClock className="w-4 h-4 text-accent shrink-0" strokeWidth={1.75} aria-hidden="true" />
                <span>
                  {showFinishDate
                    ? 'تاریخ مطالعه (شمسی، اختیاری)'
                    : 'تاریخ شروع مطالعه (شمسی، اختیاری)'}
                </span>
              </p>
              <label className="inline-flex items-center gap-1.5 min-h-[44px] sm:min-h-0 text-xs text-ink-muted cursor-pointer">
                <input
                  type="checkbox"
                  checked={autoFillEnabled}
                  onChange={(e) => setAutoFillEnabled(e.target.checked)}
                  className="w-4 h-4 sm:w-3.5 sm:h-3.5 rounded accent-accent"
                />
                <span>ثبت خودکار تاریخ امروز</span>
              </label>
            </div>

            <div className={showFinishDate ? 'grid grid-cols-1 sm:grid-cols-2 gap-3' : 'grid grid-cols-1 gap-3'}>
              <JalaliDateInput
                id={`${idPrefix}-started-at`}
                label="تاریخ شروع"
                value={startedAt}
                onChange={setStartedAt}
                hasError={dateOrderInvalid}
                disabled={saving}
              />
              {showFinishDate && (
                <JalaliDateInput
                  id={`${idPrefix}-finished-at`}
                  label="تاریخ پایان"
                  value={finishedAt}
                  onChange={setFinishedAt}
                  hasError={dateOrderInvalid}
                  disabled={saving}
                />
              )}
            </div>

            {dateOrderInvalid ? (
              <p role="alert" className="text-xs font-medium text-danger">
                تاریخ پایان مطالعه نمی‌تواند پیش از تاریخ شروع باشد.
              </p>
            ) : readingDays !== null ? (
              <p className="text-xs text-ink-muted tabular-nums">
                مدت مطالعه:{' '}
                <strong className="font-semibold text-ink">
                  {formatPersianNumber(readingDays)} روز
                </strong>
              </p>
            ) : null}
          </div>
        )}

        {/* Independent Ownership Mark ("دارم") */}
        <div className="space-y-2.5">
          <label
            htmlFor={`${idPrefix}-is-owned`}
            aria-label={ownershipLabel}
            className="flex items-start gap-3 p-3.5 rounded-xl border border-border bg-subtle/40 dark:bg-canvas/55 hover:bg-subtle/70 dark:hover:bg-canvas/75 transition-colors cursor-pointer"
          >
            <input
              id={`${idPrefix}-is-owned`}
              type="checkbox"
              checked={isOwned}
              onChange={(e) => setIsOwned(e.target.checked)}
              className="mt-0.5 w-4 h-4 rounded accent-accent"
            />
            <div className="min-w-0">
              <span className="text-sm font-semibold text-ink inline-flex items-center gap-1.5">
                <Library className="w-4 h-4 text-accent shrink-0" strokeWidth={1.75} aria-hidden="true" />
                <span>{ownershipLabel}</span>
              </span>
              <p className="text-xs text-ink-muted mt-0.5">{ownershipHint}</p>
            </div>
          </label>

          {enableLending && isOwned && (
            <div className="rounded-xl border border-border bg-subtle/35 dark:bg-canvas/55 p-3.5 space-y-3">
              <div className="space-y-0.5">
                <p
                  id={`${idPrefix}-lending-heading`}
                  className="text-sm font-semibold text-ink inline-flex items-center gap-1.5"
                >
                  <Handshake className="w-4 h-4 text-accent shrink-0" strokeWidth={1.75} aria-hidden="true" />
                  <span>اشتراک‌گذاری و امانت نسخه</span>
                </p>
                <p className="text-xs text-ink-muted leading-relaxed">
                  به‌صورت پیش‌فرض خصوصی است؛ در وضعیت‌های «موجود برای امانت» و «امانت‌داده‌شده»، نام نمایشی و شهر شما فقط به اعضای واردشده نمایش داده می‌شود.
                </p>
              </div>

              <div
                role="radiogroup"
                aria-labelledby={`${idPrefix}-lending-heading`}
                className="grid grid-cols-1 sm:grid-cols-3 gap-2"
              >
                {LENDING_STATUS_OPTIONS.map((opt, idx) => {
                  const active = lendingStatus === opt.value;
                  return (
                    <button
                      key={opt.value}
                      ref={(el) => {
                        lendingRadioRefs.current[idx] = el;
                      }}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      tabIndex={active ? 0 : -1}
                      onClick={() => setLendingStatus(opt.value)}
                      onKeyDown={(e) => handleLendingRadioKeyDown(e, idx)}
                      className={`min-h-[44px] sm:min-h-[38px] px-2.5 py-1.5 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
                        active
                          ? 'bg-accent-soft text-accent border-accent/40 dark:border-accent/55'
                          : 'bg-surface dark:bg-elevated text-ink border-border hover:bg-subtle'
                      }`}
                    >
                      {opt.shortLabel}
                    </button>
                  );
                })}
              </div>

              <p className="text-xs text-ink-muted leading-relaxed">
                {LENDING_STATUS_OPTIONS.find((opt) => opt.value === lendingStatus)?.description}
              </p>

              {lendingStatus !== 'private' && (
                <div className="space-y-3">
                  {quarantinedLegacyNote && (
                    <div
                      role="region"
                      aria-label="یادداشت قدیمی امانت"
                      className="rounded-lg border border-warning/30 dark:border-warning/45 bg-warning-soft p-3 space-y-2"
                    >
                      <p className="flex items-center gap-1.5 text-xs font-semibold text-warning">
                        <Lock className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                        <span>یادداشت قدیمی امانت (محرمانه تا بررسی شما)</span>
                      </p>
                      <p className="text-xs text-ink leading-relaxed">
                        برای حفظ حریم خصوصی، این یادداشت قدیمی موقتاً از دید دیگران پنهان شده است. اگر شامل نام امانت‌گیرنده نیست می‌توانید آن را به «شرایط امانت» منتقل کنید یا حذفش کنید:
                      </p>
                      <p className="text-xs text-ink bg-surface/80 dark:bg-canvas/70 border border-border rounded-md px-2.5 py-1.5 break-words">
                        <bdi>{quarantinedLegacyNote}</bdi>
                      </p>
                      <div className="flex flex-wrap gap-2 pt-0.5">
                        <button
                          type="button"
                          onClick={() => {
                            setLendingStatus('available');
                            setLendingTerms(quarantinedLegacyNote);
                            setLegacyNoteDismissed(true);
                          }}
                          className="min-h-[44px] sm:min-h-[36px] px-3 py-1.5 rounded-lg bg-accent text-accent-fg text-xs font-semibold hover:opacity-90 transition-opacity cursor-pointer"
                        >
                          انتقال به شرایط امانت
                        </button>
                        <button
                          type="button"
                          onClick={() => setLegacyNoteDismissed(true)}
                          className="min-h-[44px] sm:min-h-[36px] px-3 py-1.5 rounded-lg border border-border-strong bg-surface dark:bg-elevated text-ink text-xs font-medium hover:bg-subtle transition-colors cursor-pointer"
                        >
                          حذف یادداشت قدیمی
                        </button>
                      </div>
                    </div>
                  )}

                  {lendingStatus === 'available' && (
                    <div>
                      <label
                        htmlFor={`${idPrefix}-lending-terms`}
                        className="block text-xs font-semibold text-ink mb-1"
                      >
                        شرایط امانت (قابل مشاهده برای اعضای واردشده، اختیاری)
                      </label>
                      <input
                        id={`${idPrefix}-lending-terms`}
                        type="text"
                        maxLength={300}
                        value={lendingTerms}
                        onChange={(e) => setLendingTerms(e.target.value)}
                        placeholder="مثلاً: فقط در محدودهٔ تهران، یا امانت دو هفته‌ای به گروه‌های دانشجویی"
                        className="w-full min-h-[44px] sm:min-h-[38px] px-3 py-1.5 text-xs border border-border-strong rounded-lg bg-surface dark:bg-canvas/70 text-ink placeholder:text-ink-muted focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/25"
                      />
                      <div className="flex justify-end text-xs text-ink-muted mt-1 tabular-nums">
                        <span>
                          {formatPersianNumber(lendingTerms.length)} / {formatPersianNumber(300)}
                        </span>
                      </div>
                    </div>
                  )}

                  {lendingStatus === 'lent' && (
                    <div className="space-y-3">
                      <div>
                        <label
                          htmlFor={`${idPrefix}-borrower-note`}
                          className="flex items-center gap-1.5 text-xs font-semibold text-ink mb-1"
                        >
                          <Lock className="w-3.5 h-3.5 text-warning shrink-0" strokeWidth={1.75} aria-hidden="true" />
                          <span>یادداشت خصوصی امانت‌گیرنده (فقط برای شما، اختیاری)</span>
                        </label>
                        <input
                          id={`${idPrefix}-borrower-note`}
                          type="text"
                          maxLength={200}
                          value={borrowerNote}
                          onChange={(e) => setBorrowerNote(e.target.value)}
                          placeholder="مثلاً: امانت نزد سارا (گروه تئاتر)، بازگشت تا ۲۵ بهمن"
                          className="w-full min-h-[44px] sm:min-h-[38px] px-3 py-1.5 text-xs border border-border-strong rounded-lg bg-surface dark:bg-canvas/70 text-ink placeholder:text-ink-muted focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/25"
                        />
                        <div className="flex items-center justify-between gap-2 text-xs text-ink-muted mt-1">
                          <span>این یادداشت هرگز به دیگران نمایش داده نمی‌شود و با ثبت بازگشت پاک می‌شود.</span>
                          <span className="tabular-nums shrink-0">
                            {formatPersianNumber(borrowerNote.length)} / {formatPersianNumber(200)}
                          </span>
                        </div>
                      </div>

                      <div className="pt-2 border-t border-border/70 space-y-1.5">
                        <JalaliDateInput
                          id={`${idPrefix}-lending-due-at`}
                          label="موعد بازگشت امانت (شمسی، اختیاری)"
                          value={lendingDueAt}
                          onChange={setLendingDueAt}
                          disabled={saving}
                        />
                        <p className="text-xs text-ink-muted leading-relaxed">
                          با ثبت تاریخ بازگشت، در روزهای پایانی و در صورت تأخیر، یادآور امانت در اعلان‌های شما ثبت می‌شود.
                        </p>
                      </div>
                    </div>
                  )}

                  {showLendingProfileHint && (
                    <p className="text-xs text-ink-muted bg-surface/80 dark:bg-canvas/65 border border-border rounded-lg px-3 py-2 leading-relaxed">
                      برای اینکه متقاضیان امانت نام و شهر شما را ببینند،{' '}
                      {inRouter ? (
                        <Link
                          to="/account?tab=profile"
                          onClick={onClose}
                          className="font-semibold text-accent hover:underline"
                        >
                          پروفایل کاربری خود را تکمیل کنید
                        </Link>
                      ) : (
                        <span className="font-semibold text-ink">پروفایل کاربری خود را تکمیل کنید</span>
                      )}
                      .
                    </p>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Personal Categories / Reading Lists */}
        <div className="space-y-2.5">
          <p className="text-sm font-semibold text-ink">دسته‌بندی‌ها و فهرست‌های شخصی</p>

          {availableLists.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {availableLists.map((list) => {
                const selected = selectedListIds.includes(list.id);
                return (
                  <button
                    key={list.id}
                    type="button"
                    onClick={() => toggleList(list.id)}
                    aria-pressed={selected}
                    className={`min-h-[44px] sm:min-h-[36px] px-3 py-1.5 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                      selected
                        ? 'bg-accent text-accent-fg border-accent'
                        : 'bg-surface dark:bg-elevated text-ink border-border hover:border-accent/50'
                    }`}
                  >
                    {selected ? (
                      <Check className="w-3.5 h-3.5 shrink-0" strokeWidth={2} aria-hidden="true" />
                    ) : (
                      <Library className="w-3.5 h-3.5 shrink-0 opacity-70" strokeWidth={1.75} aria-hidden="true" />
                    )}
                    <span className="truncate max-w-[180px]" title={list.name}><bdi>{list.name}</bdi></span>
                  </button>
                );
              })}
            </div>
          )}

          <div className="flex gap-2">
            <input
              type="text"
              value={newListName}
              onChange={(e) => setNewListName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  void handleCreateList();
                }
              }}
              placeholder={newListPlaceholder}
              maxLength={100}
              className="flex-1 min-h-[44px] sm:min-h-[40px] px-3 py-2 text-xs sm:text-sm border border-border-strong rounded-xl bg-surface dark:bg-canvas/65 text-ink placeholder:text-ink-muted focus:border-accent focus:ring-2 focus:ring-accent/20"
            />
            <button
              type="button"
              onClick={handleCreateList}
              disabled={creatingList || !newListName.trim()}
              className="min-h-[44px] sm:min-h-[40px] px-3.5 py-2 rounded-xl border border-border-strong bg-subtle dark:bg-elevated hover:bg-accent-soft text-xs font-semibold text-ink hover:text-accent disabled:opacity-50 inline-flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
            >
              {creatingList ? (
                <span>…</span>
              ) : (
                <>
                  <FolderPlus className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
                  <span>ساخت</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Personal Tags */}
        <PersonalTagPicker
          availableTags={availableTags}
          selectedTagIds={selectedTagIds}
          onChangeSelected={setSelectedTagIds}
          onTagCreated={(tag) => setAvailableTags((prev) => [...prev, tag])}
          disabled={saving}
        />

        {/* Personal Note */}
        <div>
          <label htmlFor={`${idPrefix}-personal-note`} className="block text-sm font-semibold text-ink mb-1.5">
            یادداشت شخصی (فقط برای شما قابل مشاهده است)
          </label>
          <textarea
            id={`${idPrefix}-personal-note`}
            value={personalNote}
            onChange={(e) => setPersonalNote(e.target.value)}
            rows={3}
            maxLength={1000}
            placeholder={notePlaceholder}
            className="w-full px-3.5 py-2.5 text-sm border border-border-strong rounded-xl bg-surface dark:bg-canvas/65 text-ink placeholder:text-ink-muted focus:border-accent focus:ring-2 focus:ring-accent/20 transition-colors"
          />
        </div>

        {/* Actions */}
        <div className="flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-2.5 pt-3 border-t border-border">
          {isInLibrary ? (
            <button
              type="button"
              onClick={handleRemove}
              disabled={saving}
              className="w-full sm:w-auto min-h-[44px] sm:min-h-[40px] px-3 py-2 rounded-xl text-xs font-semibold text-danger bg-danger-soft/70 hover:bg-danger-soft border border-danger/20 dark:border-danger/45 inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <Trash2 className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
              <span>حذف از کتابخانه</span>
            </button>
          ) : (
            <span className="hidden sm:inline" />
          )}

          <div className="flex flex-wrap items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 sm:flex-initial min-h-[44px] sm:min-h-[42px] px-4 py-2 rounded-xl border border-border-strong bg-surface dark:bg-elevated text-sm font-semibold text-ink-muted hover:text-ink hover:bg-subtle transition-colors cursor-pointer"
            >
              انصراف
            </button>
            <button
              type="submit"
              disabled={saving || dateOrderInvalid}
              className="flex-1 sm:flex-initial min-h-[44px] sm:min-h-[42px] px-5 py-2 rounded-xl bg-accent text-accent-fg text-sm font-bold hover:bg-accent-hover disabled:opacity-50 inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" strokeWidth={2} aria-hidden="true" />
              <span>{saving ? 'در حال ذخیره...' : 'ذخیره در کتابخانه'}</span>
            </button>
          </div>
        </div>
      </form>
    </Modal>
  );
}
