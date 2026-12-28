import React, { useEffect, useState } from 'react';
import { Link, useInRouterContext } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  CheckCircle2,
  ChevronLeft,
  ExternalLink,
  Flag,
  Library,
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
import { getEditionFull } from '../../utils/editionReadActions';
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
  onSuggest?: (edition: Edition, initialField?: string) => void;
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
    if (editionId && user?.id) {
      recordEditionInteraction(editionId, true);
    }
  }, [editionId, user?.id]);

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

  const overflowMenuItems: ModalOverflowMenuItem[] = [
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
        {onOpenLibrary && (
          <button
            type="button"
            onClick={() => onOpenLibrary(activeEdition)}
            className={`flex-1 sm:flex-initial min-w-0 inline-flex items-center justify-center gap-1.5 min-h-[44px] sm:min-h-[40px] px-4 py-2 rounded-xl sm:rounded-lg font-semibold transition-colors duration-150 text-xs sm:text-sm cursor-pointer border ${
              libraryEntry
                ? 'bg-accent-soft text-accent border-accent/30 hover:border-accent'
                : 'bg-accent text-accent-fg border-transparent hover:bg-accent-hover'
            }`}
          >
            {libraryEntry ? (
              <Library className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
            ) : (
              <BookAddIcon className="w-4 h-4 shrink-0" />
            )}
            <span className="truncate" title={formatPlayLibraryLabel(libraryEntry)}>{formatPlayLibraryLabel(libraryEntry)}</span>
          </button>
        )}
        {canModerate && (
          <button
            type="button"
            onClick={() => {
              onClose();
              onEdit?.(activeEdition);
            }}
            className={`inline-flex items-center justify-center gap-1.5 min-h-[44px] sm:min-h-[40px] px-3.5 sm:px-4 py-2 rounded-xl sm:rounded-lg font-semibold transition-colors duration-150 text-xs sm:text-sm cursor-pointer whitespace-nowrap shrink-0 border ${
              onOpenLibrary
                ? 'bg-surface text-ink border-border hover:bg-subtle'
                : 'bg-accent text-accent-fg border-transparent hover:bg-accent-hover'
            }`}
          >
            <Pencil className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
            <span>ویرایش</span>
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
            className={`inline-flex items-center justify-center gap-1.5 min-h-[44px] sm:min-h-[40px] px-3.5 sm:px-4 py-2 rounded-xl sm:rounded-lg font-semibold transition-colors duration-150 text-xs sm:text-sm cursor-pointer whitespace-nowrap shrink-0 border ${
              onOpenLibrary
                ? 'bg-surface text-ink border-border hover:bg-subtle'
                : 'bg-accent text-accent-fg border-transparent hover:bg-accent-hover'
            }`}
          >
            <Pencil className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
            <span>
              ویرایش<span className="hidden sm:inline"> مشخصات نمایشنامه</span>
            </span>
          </button>
        )}
      </div>

      {/* Secondary & destructive actions tucked cleanly into overflow menu across all breakpoints */}
      <ModalOverflowMenu items={overflowMenuItems} className="" />
    </div>
  );

  const otherEditionsBlock =
    otherEditions.length > 0 || loadingEditions || errorEditions ? (
      <section className="pt-5 border-t border-border">
        <div className="flex items-baseline justify-between gap-2 mb-3">
          <h3 className="text-sm font-bold text-ink">نسخه‌های دیگر این اثر</h3>
          {otherEditions.length > 0 && (
            <span className="text-xs text-ink-muted">
              {formatPersianNumber(otherEditions.length)} نسخه
            </span>
          )}
        </div>

        {loadingEditions ? (
          <p className="text-xs text-ink-muted">در حال بارگذاری…</p>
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
                className="group w-full text-start px-3.5 py-3 rounded-xl border border-border bg-surface surface-card-interactive transition-colors disabled:opacity-50 cursor-pointer flex items-center justify-between gap-3"
              >
                <div className="min-w-0 flex-1">
                  <p className="editorial-title-text text-sm font-semibold text-ink flex items-start gap-1.5 leading-snug">
                    <bdi className="line-clamp-2 break-words" title={ed.title_fa}>{ed.title_fa}</bdi>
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
                  <p className="text-xs text-ink-muted mt-1 leading-relaxed">
                    {[
                      ed.translator_fa && ed.translator_fa.length > 0
                        ? `ترجمهٔ ${joinNamesFromArray(ed.translator_fa)}`
                        : null,
                      ed.publisher,
                      ed.publication_year_solar ? formatPersianYear(ed.publication_year_solar) : null,
                      ed.page_count ? `${formatPersianNumber(ed.page_count)} صفحه` : null,
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </p>
                </div>
                <span className="inline-flex items-center gap-1 text-xs font-medium text-ink-muted shrink-0">
                  {switchingId === ed.id && <span>…</span>}
                  <ChevronLeft
                    className="editorial-chevron w-4 h-4 text-ink-muted"
                    strokeWidth={1.75}
                    aria-hidden="true"
                  />
                </span>
              </button>
            ))}
          </div>
        )}
      </section>
    ) : null;

  return (
    <Modal
      onClose={onClose}
      title={activeEdition.title_fa}
      subtitle={modalSubtitle}
      maxWidth="max-w-3xl"
      footer={modalFooter}
      headerActions={
        <div className="hidden sm:flex items-center gap-1.5">
          <button
            type="button"
            onClick={handleCopyPermalink}
            title="کپی لینک مستقیم"
            aria-label="کپی لینک مستقیم نمایشنامه"
            className="w-9 h-9 inline-flex items-center justify-center rounded-lg border border-border bg-surface hover:bg-subtle text-ink-muted hover:text-ink transition-colors cursor-pointer"
          >
            <Link2 className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
          </button>
          {inRouter && activeEdition.id && (
            <Link
              to={`/play/${activeEdition.id}`}
              onClick={onClose}
              title="باز کردن صفحهٔ مستقل نمایشنامه"
              aria-label="باز کردن صفحهٔ مستقل نمایشنامه"
              className="w-9 h-9 inline-flex items-center justify-center rounded-lg border border-border bg-surface hover:bg-subtle text-ink-muted hover:text-ink transition-colors"
            >
              <ExternalLink className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
            </Link>
          )}
        </div>
      }
    >
      <div className="p-4 sm:p-6">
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
          onCompleteField={
            onSuggest
              ? (fieldKey) => {
                  onClose();
                  onSuggest(activeEdition, fieldKey);
                }
              : undefined
          }
          onCorrectExisting={
            !hasDirectEdit && onSuggest
              ? () => {
                  onClose();
                  onSuggest(activeEdition, '');
                }
              : undefined
          }
          onOpenDirectEdit={
            canModerate && onEdit
              ? () => {
                  onClose();
                  onEdit(activeEdition);
                }
              : !canModerate && activeEdition.can_edit_play
                ? () => {
                    if (onOwnerEdit) {
                      onClose();
                      onOwnerEdit(activeEdition);
                    } else {
                      setShowLocalOwnerEdit(true);
                    }
                  }
                : undefined
          }
          otherEditionsSection={otherEditionsBlock}
          editHistorySection={
            <EditHistorySection
              editionId={activeEdition.id}
              createdAt={activeEdition.created_at ?? edition.created_at}
              canModerate={canModerate}
            />
          }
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
