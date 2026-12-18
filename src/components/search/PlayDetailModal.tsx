import React, { useEffect, useState } from 'react';
import { Link, useInRouterContext } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  BookMarked,
  CheckCircle2,
  ChevronLeft,
  ExternalLink,
  Flag,
  Link2,
  Pencil,
  Trash2,
} from 'lucide-react';
import { supabase } from '../../lib/supabase';
import Modal from '../ui/Modal';
import ModalOverflowMenu, { type ModalOverflowMenuItem } from '../ui/ModalOverflowMenu';
import BookAddIcon from '../ui/BookAddIcon';
import { joinNamesFromArray } from '../../utils/textUtils';
import { formatPersianNumber, formatPersianYear } from '../../utils/bilingual';
import { toast } from 'sonner';
import { getEditionFull } from '../submit/submitActions';
import EditHistorySection from './EditHistorySection';
import OwnerStagedPlayEditModal from './OwnerStagedPlayEditModal';
import OwnerUnproducedPlayEditModal from './OwnerUnproducedPlayEditModal';
import PlayDetailBody from './PlayDetailBody';
import { formatPlayLibraryLabel } from './playDetailHelpers';
import { fetchWorkEditionsForComparison } from '../../utils/workEditions';
import { recordEditionInteraction } from '../../utils/editionPopularity';
import type { Edition, UserLibraryEntry, Work } from '../../types';

interface OtherEditionRow {
  id: string;
  title_fa: string;
  translator_fa: string[] | null;
  publisher: string | null;
  publication_year_solar: number | null;
  publication_status: string;
  is_verified: boolean;
  page_count: number | null;
}

async function fetchOtherEditions(
  workId: string | undefined,
  editionId: string | undefined,
  work?: Partial<Work> | null,
  titleHint?: string | null
): Promise<OtherEditionRow[]> {
  if (!workId || !editionId) return [];
  const all = await fetchWorkEditionsForComparison(workId, { work, titleHint });
  return all.filter((ed) => ed.id !== editionId);
}

export interface PlayDetailModalProps {
  edition: Edition | null | undefined;
  user?: { id?: string; email?: string; email_confirmed_at?: string | null } | null;
  canModerate?: boolean;
  onClose: () => void;
  onEdit?: (edition: Edition) => void | Promise<void>;
  onOwnerEdit?: (edition: Edition) => void | Promise<void>;
  onSuggest?: (edition: Edition) => void;
  onFlag?: (edition: Edition) => void;
  onDelete?: (edition: Edition) => void;
  onSwitchEdition?: (edition: Edition) => void;
  onSelectPerson?: (role: string, name: string) => void;
  onSelectBook?: (bookId: string) => void;
  onProductionAdded?: (editionId?: string) => void | Promise<void>;
  onProductionChanged?: () => void | Promise<void>;
  libraryEntry?: UserLibraryEntry | null;
  onOpenLibrary?: (edition: Edition) => void;
}

export default function PlayDetailModal({
  edition,
  user = null,
  canModerate = false,
  onClose,
  onEdit,
  onOwnerEdit,
  onSuggest,
  onFlag,
  onDelete,
  onSwitchEdition,
  onSelectPerson,
  onSelectBook,
  onProductionAdded,
  onProductionChanged,
  libraryEntry = null,
  onOpenLibrary,
}: PlayDetailModalProps) {
  const inRouter = useInRouterContext();
  const [switchingId, setSwitchingId] = useState<string | null>(null);
  const [showLocalOwnerEdit, setShowLocalOwnerEdit] = useState(false);

  const workId = edition?.work_id || edition?.works?.id;
  const editionId = edition?.id;

  useEffect(() => {
    if (editionId) {
      recordEditionInteraction(editionId);
    }
  }, [editionId]);

  const { data: fullEdition, refetch: refetchFullEdition } = useQuery({
    queryKey: ['edition_full', editionId],
    queryFn: () => getEditionFull(editionId || ''),
    enabled: Boolean(editionId && typeof supabase?.rpc === 'function'),
    staleTime: 30 * 1000,
  });

  const {
    data: otherEditions = [],
    isLoading: loadingEditions,
    isError: errorEditions,
    refetch: refetchEditions,
  } = useQuery({
    queryKey: ['other_editions', workId, editionId],
    queryFn: () => fetchOtherEditions(workId, editionId, edition?.works, edition?.title_fa),
    enabled: Boolean(workId && editionId),
  });

  if (!edition) return null;

  const activeEdition: Edition = fullEdition || edition;
  const work = activeEdition.works;
  const hasDirectEdit = Boolean(canModerate || activeEdition.can_edit_play);

  const handleSwitchEdition = async (targetEdition: OtherEditionRow) => {
    setSwitchingId(targetEdition.id);
    try {
      const full = await getEditionFull(targetEdition.id);
      if (full && onSwitchEdition) {
        onSwitchEdition(full);
      }
    } catch (err) {
      console.error('Error fetching full edition:', err);
      toast.error('خطا در بارگذاری نسخه.');
    } finally {
      setSwitchingId(null);
    }
  };

  const modalSubtitle =
    [work?.original_title, work?.title_en]
      .filter((v, idx, arr): v is string => Boolean(v) && arr.indexOf(v) === idx)
      .join(' — ') || undefined;

  const handleCopyPermalink = async () => {
    try {
      const url = `${window.location.origin}/play/${edition.id}`;
      await navigator.clipboard.writeText(url);
      toast.success('لینک مستقیم نمایشنامه کپی شد.');
    } catch {
      toast.error('کپی لینک ممکن نشد.');
    }
  };

  const mobileMenuItems: ModalOverflowMenuItem[] = [
    ...(hasDirectEdit
      ? [
          {
            key: 'suggest',
            label: 'پیشنهاد ویرایش',
            icon: <Pencil className="w-4 h-4 text-ink-muted" strokeWidth={1.75} aria-hidden="true" />,
            onClick: () => {
              onClose();
              onSuggest?.(activeEdition);
            },
          },
        ]
      : []),
    {
      key: 'copy-link',
      label: 'کپی لینک مستقیم',
      icon: <Link2 className="w-4 h-4 text-ink-muted" strokeWidth={1.75} aria-hidden="true" />,
      onClick: handleCopyPermalink,
    },
    ...(inRouter && activeEdition.id
      ? [
          {
            key: 'open-page',
            label: 'باز کردن صفحهٔ مستقل',
            icon: <ExternalLink className="w-4 h-4 text-ink-muted" strokeWidth={1.75} aria-hidden="true" />,
            to: `/play/${activeEdition.id}`,
            onClick: onClose,
          },
        ]
      : []),
    {
      key: 'flag',
      label: 'گزارش خطا',
      icon: <Flag className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />,
      tone: 'warning',
      dividerBefore: true,
      onClick: () => {
        onClose();
        onFlag?.(activeEdition);
      },
    },
    {
      key: 'delete',
      label: 'حذف',
      icon: <Trash2 className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />,
      tone: 'danger',
      onClick: () => {
        onClose();
        onDelete?.(activeEdition);
      },
    },
  ];

  const modalFooter = (
    <div className="flex items-center justify-between gap-2">
      <div className="flex items-center gap-2 min-w-0 flex-1 sm:flex-initial">
        {canModerate && (
          <button
            type="button"
            onClick={() => {
              onClose();
              onEdit?.(activeEdition);
            }}
            className="min-h-[44px] sm:min-h-[40px] px-3.5 sm:px-4 py-2 bg-accent text-accent-fg rounded-xl sm:rounded-lg font-semibold hover:bg-accent-hover transition-colors duration-150 text-xs sm:text-sm cursor-pointer whitespace-nowrap shrink-0"
          >
            ویرایش
          </button>
        )}
        {!canModerate && activeEdition.can_edit_play && (
          <button
            type="button"
            onClick={() => {
              if (onOwnerEdit) {
                onClose();
                onOwnerEdit(activeEdition);
              } else {
                setShowLocalOwnerEdit(true);
              }
            }}
            className="min-h-[44px] sm:min-h-[40px] px-3.5 sm:px-4 py-2 bg-accent text-accent-fg rounded-xl sm:rounded-lg font-semibold hover:bg-accent-hover transition-colors duration-150 text-xs sm:text-sm cursor-pointer whitespace-nowrap shrink-0"
          >
            <span>
              ویرایش<span className="hidden sm:inline"> مشخصات نمایشنامه</span>
            </span>
          </button>
        )}
        {onOpenLibrary && (
          <button
            type="button"
            onClick={() => onOpenLibrary(activeEdition)}
            className={`flex-1 sm:flex-initial min-w-0 inline-flex items-center justify-center gap-1.5 min-h-[44px] sm:min-h-[40px] px-3 sm:px-3.5 py-2 rounded-xl sm:rounded-lg font-semibold transition-colors duration-150 text-xs sm:text-sm cursor-pointer border ${
              libraryEntry
                ? 'bg-accent-soft text-accent border-accent/30 hover:border-accent'
                : 'bg-surface text-ink border-border-strong hover:border-accent hover:text-accent'
            }`}
          >
            {libraryEntry ? (
              <BookMarked className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
            ) : (
              <BookAddIcon className="w-4 h-4 shrink-0" />
            )}
            <span className="truncate">{formatPlayLibraryLabel(libraryEntry)}</span>
          </button>
        )}
        <button
          type="button"
          onClick={() => {
            onClose();
            onSuggest?.(activeEdition);
          }}
          className={`${
            hasDirectEdit
              ? 'hidden sm:inline-flex'
              : onOpenLibrary
                ? 'inline-flex shrink-0'
                : 'inline-flex flex-1 sm:flex-initial'
          } items-center justify-center min-h-[44px] sm:min-h-[40px] px-3.5 sm:px-4 py-2 rounded-xl sm:rounded-lg font-semibold transition-colors duration-150 text-xs sm:text-sm cursor-pointer whitespace-nowrap ${
            hasDirectEdit
              ? 'bg-subtle text-ink border border-border hover:bg-border/50'
              : 'bg-accent text-accent-fg hover:bg-accent-hover'
          }`}
        >
          پیشنهاد
        </button>
      </div>

      <div className="hidden sm:flex items-center gap-1.5 shrink-0">
        <button
          type="button"
          onClick={() => {
            onClose();
            onFlag?.(activeEdition);
          }}
          className="min-h-[38px] px-3 py-1.5 text-warning hover:bg-warning-soft rounded-lg font-semibold transition-colors duration-150 text-sm cursor-pointer whitespace-nowrap"
        >
          گزارش
        </button>
        <button
          type="button"
          onClick={() => {
            onClose();
            onDelete?.(activeEdition);
          }}
          className="min-h-[38px] px-3 py-1.5 text-danger hover:bg-danger-soft rounded-lg font-semibold transition-colors duration-150 text-sm cursor-pointer whitespace-nowrap"
        >
          حذف
        </button>
      </div>

      <ModalOverflowMenu items={mobileMenuItems} />
    </div>
  );

  return (
    <Modal
      onClose={onClose}
      title={activeEdition.title_fa}
      subtitle={modalSubtitle}
      maxWidth="max-w-2xl"
      footer={modalFooter}
      headerActions={
        <div className="hidden sm:flex items-center gap-1.5">
          <button
            type="button"
            onClick={handleCopyPermalink}
            title="کپی لینک مستقیم"
            aria-label="کپی لینک مستقیم نمایشنامه"
            className="w-9 h-9 inline-flex items-center justify-center rounded-lg border border-border bg-surface hover:bg-subtle text-ink-muted hover:text-accent transition-colors cursor-pointer"
          >
            <Link2 className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
          </button>
          {inRouter && activeEdition.id && (
            <Link
              to={`/play/${activeEdition.id}`}
              onClick={onClose}
              title="باز کردن صفحهٔ مستقل نمایشنامه"
              aria-label="باز کردن صفحهٔ مستقل نمایشنامه"
              className="w-9 h-9 inline-flex items-center justify-center rounded-lg border border-border bg-surface hover:bg-subtle text-ink-muted hover:text-accent transition-colors"
            >
              <ExternalLink className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
            </Link>
          )}
        </div>
      }
    >
      <div className="p-4 sm:p-6 space-y-5 sm:space-y-6">
        <PlayDetailBody
          edition={activeEdition}
          user={user}
          canModerate={canModerate}
          variant="modal"
          inRouter={inRouter}
          onCloseModal={onClose}
          onSelectPerson={onSelectPerson}
          onSelectBook={onSelectBook}
          onProductionAdded={onProductionAdded}
          onProductionChanged={onProductionChanged}
        />

        {/* Other Editions Section */}
        {(otherEditions.length > 0 || loadingEditions || errorEditions) && (
          <section className="pt-4 border-t border-border">
            <h3 className="text-sm font-bold text-accent mb-3">
              نسخه‌های دیگر این اثر
              {otherEditions.length > 0 && (
                <span className="ms-2 text-xs font-normal text-ink-muted tabular-nums">
                  ({formatPersianNumber(otherEditions.length)} نسخه)
                </span>
              )}
            </h3>

            {loadingEditions ? (
              <p className="text-sm text-ink-muted">در حال بارگذاری...</p>
            ) : errorEditions ? (
              <div className="flex items-center justify-between gap-2 p-3 rounded-lg bg-danger-soft text-danger text-xs">
                <span>خطا در دریافت نسخه‌های دیگر این اثر.</span>
                <button
                  type="button"
                  onClick={() => refetchEditions()}
                  className="text-accent font-semibold hover:underline cursor-pointer"
                >
                  تلاش مجدد
                </button>
              </div>
            ) : (
              <div className="space-y-2">
                {otherEditions.map((ed) => (
                  <button
                    key={ed.id}
                    type="button"
                    onClick={() => handleSwitchEdition(ed)}
                    disabled={switchingId === ed.id}
                    className="w-full text-start p-3 rounded-lg border border-border hover:border-accent hover:bg-subtle transition-colors duration-150 group disabled:opacity-50 cursor-pointer"
                  >
                    <div className="flex justify-between items-start gap-3">
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-ink group-hover:text-accent transition-colors flex items-start gap-1.5 leading-snug">
                          <bdi className="line-clamp-2 break-words">{ed.title_fa}</bdi>
                          {ed.is_verified && (
                            <span
                              title="تأییدشده"
                              aria-label="تأییدشده"
                              className="inline-flex items-center justify-center shrink-0 text-success mt-0.5"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" strokeWidth={2} aria-hidden="true" />
                              <span className="sr-only">تأییدشده</span>
                            </span>
                          )}
                        </p>
                        <p className="text-xs text-ink-muted mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 tabular-nums">
                          {ed.translator_fa && ed.translator_fa.length > 0 && (
                            <span><bdi>{joinNamesFromArray(ed.translator_fa)}</bdi></span>
                          )}
                          {ed.publisher && (
                            <>
                              {ed.translator_fa && ed.translator_fa.length > 0 && <span aria-hidden="true">•</span>}
                              <span><bdi>{ed.publisher}</bdi></span>
                            </>
                          )}
                          {ed.publication_year_solar && (
                            <>
                              {((ed.translator_fa && ed.translator_fa.length > 0) || ed.publisher) && (
                                <span aria-hidden="true">•</span>
                              )}
                              <span>{formatPersianYear(ed.publication_year_solar)}</span>
                            </>
                          )}
                        </p>
                      </div>
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-accent shrink-0 pt-0.5">
                        <span>{switchingId === ed.id ? '…' : 'مشاهده'}</span>
                        <ChevronLeft className="w-3.5 h-3.5" strokeWidth={2} aria-hidden="true" />
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </section>
        )}

        {/* Edit History & Registration Date */}
        <EditHistorySection
          editionId={activeEdition.id}
          createdAt={activeEdition.created_at ?? edition.created_at}
          canModerate={canModerate}
        />
      </div>

      {showLocalOwnerEdit &&
        (activeEdition.publication_status === 'unproduced' ? (
          <OwnerUnproducedPlayEditModal
            edition={activeEdition}
            userId={user?.id}
            onClose={() => setShowLocalOwnerEdit(false)}
            onSaved={() => {
              setShowLocalOwnerEdit(false);
              refetchFullEdition();
              onProductionAdded?.(activeEdition.id);
            }}
          />
        ) : (
          <OwnerStagedPlayEditModal
            edition={activeEdition}
            onClose={() => setShowLocalOwnerEdit(false)}
            onSaved={() => {
              setShowLocalOwnerEdit(false);
              refetchFullEdition();
              onProductionAdded?.(activeEdition.id);
            }}
          />
        ))}
    </Modal>
  );
}
