import React from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  Award,
  Calendar,
  ExternalLink,
  MapPin,
  Pencil,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import ProductionFieldsGrid from './ProductionFieldsGrid';
import { joinNamesFromArray, sanitizeUrl } from '../../utils/textUtils';
import { formatPersianYear } from '../../utils/bilingual';
import type { Production } from '../../types';
import type { ProductionFormState } from './productionFormHelpers';

interface ProductionTimelineItemProps {
  prod: Production;
  baseId: string;
  inRouter: boolean;
  isEditing: boolean;
  canEditThis: boolean;
  canDeleteThis: boolean;
  isConfirmingDelete: boolean;
  deleting: boolean;
  savingEdit: boolean;
  showPremiereToggle: boolean;
  editFormState: ProductionFormState;
  editFieldErrors: Record<string, string>;
  onStartEdit: (prod: Production) => void;
  onCancelEdit: () => void;
  onEditFieldChange: <K extends keyof ProductionFormState>(
    field: K,
    value: ProductionFormState[K]
  ) => void;
  onSaveEdit: (e: React.FormEvent<HTMLFormElement>, prodId: string) => void;
  onRequestDelete: (prodId: string) => void;
  onCancelDelete: () => void;
  onConfirmDelete: (prodId: string) => void;
}

export default function ProductionTimelineItem({
  prod,
  baseId,
  inRouter,
  isEditing,
  canEditThis,
  canDeleteThis,
  isConfirmingDelete,
  deleting,
  savingEdit,
  showPremiereToggle,
  editFormState,
  editFieldErrors,
  onStartEdit,
  onCancelEdit,
  onEditFieldChange,
  onSaveEdit,
  onRequestDelete,
  onCancelDelete,
  onConfirmDelete,
}: ProductionTimelineItemProps) {
  if (isEditing) {
    return (
      <li className="p-4 rounded-xl bg-subtle border-2 border-accent/40 space-y-3">
        <form onSubmit={(e) => onSaveEdit(e, prod.id)} className="space-y-3" noValidate>
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-bold text-accent inline-flex items-center gap-1.5">
              <Pencil className="w-3.5 h-3.5" strokeWidth={2} aria-hidden="true" />
              <span>ویرایش اطلاعات اجرا</span>
            </p>
            <button
              type="button"
              onClick={onCancelEdit}
              aria-label="بستن فرم ویرایش اجرا"
              className="w-7 h-7 inline-flex items-center justify-center rounded-lg text-ink-muted hover:text-ink hover:bg-surface transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" strokeWidth={2} aria-hidden="true" />
            </button>
          </div>

          <ProductionFieldsGrid
            idPrefix={`${baseId}-edit-${prod.id}`}
            state={editFormState}
            errors={editFieldErrors}
            showPremiereToggle={showPremiereToggle}
            onChange={onEditFieldChange}
          />

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onCancelEdit}
              disabled={savingEdit}
              className="min-h-[38px] px-3.5 py-1.5 rounded-lg border border-border bg-surface text-xs font-medium text-ink hover:bg-subtle disabled:opacity-50 transition-colors cursor-pointer"
            >
              انصراف
            </button>
            <button
              type="submit"
              disabled={savingEdit}
              className="min-h-[38px] px-4 py-1.5 rounded-lg bg-accent hover:bg-accent-hover text-accent-fg text-xs font-bold disabled:opacity-50 transition-colors cursor-pointer"
            >
              {savingEdit ? 'در حال ذخیره...' : 'ذخیرهٔ تغییرات اجرا'}
            </button>
          </div>
        </form>
      </li>
    );
  }

  const safeSource = prod.source_url ? sanitizeUrl(prod.source_url) : 'about:blank';
  const locationText = [prod.venue, prod.city].filter(Boolean).join('، ');
  let sourceHost = '';
  if (safeSource !== 'about:blank') {
    try {
      sourceHost = new URL(safeSource).hostname.replace(/^www\./, '');
    } catch {
      sourceHost = prod.source_url || '';
    }
  }

  return (
    <li className="p-3.5 rounded-xl bg-subtle border border-border space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          {prod.is_premiere && (
            <span className="px-2 py-0.5 rounded-md bg-accent-soft text-accent text-xs font-bold">
              نخستین اجرا
            </span>
          )}
          {!prod.is_verified && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-warning-soft border border-warning/30 text-warning text-xs font-semibold">
              <AlertTriangle className="w-3 h-3" strokeWidth={2} aria-hidden="true" />
              <span>تأییدنشده</span>
            </span>
          )}
          <span className="text-sm font-bold text-ink">
            کارگردان:{' '}
            {Array.isArray(prod.director_fa) && prod.director_fa.length > 0 ? (
              prod.director_fa.map((dir, idx) => (
                <React.Fragment key={`${dir}-${idx}`}>
                  {idx > 0 && <span className="text-ink-muted font-normal">، </span>}
                  {inRouter ? (
                    <Link
                      to={`/person/${encodeURIComponent(dir)}`}
                      className="text-accent hover:underline"
                    >
                      <bdi>{dir}</bdi>
                    </Link>
                  ) : (
                    <bdi>{dir}</bdi>
                  )}
                </React.Fragment>
              ))
            ) : (
              <bdi>نامشخص</bdi>
            )}
          </span>
        </div>

        <div className="flex items-center gap-2">
          {(prod.year_solar || prod.year_gregorian) && (
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-ink-muted tabular-nums">
              <Calendar className="w-3.5 h-3.5 text-accent" strokeWidth={1.75} aria-hidden="true" />
              {prod.year_solar ? formatPersianYear(prod.year_solar) : ''}
              {prod.year_solar && prod.year_gregorian ? ' / ' : ''}
              {prod.year_gregorian ? (
                <bdi dir="ltr">{formatPersianYear(prod.year_gregorian)}</bdi>
              ) : null}
            </span>
          )}

          {canEditThis && (
            <button
              type="button"
              onClick={() => onStartEdit(prod)}
              aria-label={`ویرایش اجرای ${joinNamesFromArray(prod.director_fa) || 'این اثر'}`}
              className="inline-flex items-center gap-1 min-h-[30px] px-2.5 py-1 rounded-lg border border-border bg-surface hover:border-accent hover:text-accent text-xs font-semibold text-ink-muted transition-colors cursor-pointer"
            >
              <Pencil className="w-3 h-3" strokeWidth={1.75} aria-hidden="true" />
              <span>ویرایش</span>
            </button>
          )}

          {canDeleteThis && !isConfirmingDelete && (
            <button
              type="button"
              onClick={() => onRequestDelete(prod.id)}
              aria-label={`حذف اجرای ${joinNamesFromArray(prod.director_fa) || 'این اثر'}`}
              className="inline-flex items-center gap-1 min-h-[30px] px-2 py-1 rounded-lg border border-transparent hover:border-danger/30 hover:bg-danger-soft text-xs font-semibold text-danger transition-colors cursor-pointer"
            >
              <Trash2 className="w-3 h-3" strokeWidth={1.75} aria-hidden="true" />
              <span className="sr-only sm:not-sr-only">حذف</span>
            </button>
          )}
        </div>
      </div>

      {isConfirmingDelete && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-lg bg-danger-soft border border-danger/30 text-xs"
        >
          <span className="font-semibold text-danger">آیا از حذف این اجرا مطمئن هستید؟</span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onCancelDelete}
              disabled={deleting}
              className="min-h-[30px] px-2.5 py-1 rounded-lg bg-surface border border-border text-ink font-medium hover:bg-subtle transition-colors cursor-pointer"
            >
              انصراف
            </button>
            <button
              type="button"
              onClick={() => onConfirmDelete(prod.id)}
              disabled={deleting}
              className="min-h-[30px] px-3 py-1 rounded-lg bg-danger text-accent-fg font-bold hover:opacity-90 disabled:opacity-50 transition-opacity cursor-pointer"
            >
              {deleting ? 'در حال حذف...' : 'تأیید حذف'}
            </button>
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-ink-muted">
        {locationText && (
          <span className="inline-flex items-center gap-1">
            <MapPin className="w-3.5 h-3.5 shrink-0 text-accent" strokeWidth={1.75} aria-hidden="true" />
            <bdi>{locationText}</bdi>
          </span>
        )}
        {prod.theater_group && (
          <span className="inline-flex items-center gap-1">
            <Users className="w-3.5 h-3.5 shrink-0 text-accent" strokeWidth={1.75} aria-hidden="true" />
            <span>
              گروه <bdi>{prod.theater_group}</bdi>
            </span>
          </span>
        )}
        {prod.festival && (
          <span className="inline-flex items-center gap-1">
            <Award className="w-3.5 h-3.5 shrink-0 text-accent" strokeWidth={1.75} aria-hidden="true" />
            <bdi>{prod.festival}</bdi>
          </span>
        )}
      </div>

      {Array.isArray(prod.cast_fa) && prod.cast_fa.length > 0 && (
        <p className="text-xs text-ink leading-relaxed">
          <span className="text-ink-muted font-medium">بازیگران:</span>{' '}
          <bdi>{joinNamesFromArray(prod.cast_fa)}</bdi>
        </p>
      )}

      {Array.isArray(prod.crew) && prod.crew.length > 0 && (
        <div className="text-xs text-ink leading-relaxed flex flex-wrap items-center gap-x-2.5 gap-y-1">
          <span className="text-ink-muted font-medium">عوامل:</span>
          {prod.crew.map((member, idx) => (
            <React.Fragment key={`${member.role}-${member.name}-${idx}`}>
              {idx > 0 && (
                <span aria-hidden="true" className="text-border-strong">
                  •
                </span>
              )}
              <span>
                {member.role ? (
                  <>
                    <span className="text-ink-muted">{member.role}:</span>{' '}
                    <bdi className="font-medium">{member.name}</bdi>
                  </>
                ) : (
                  <bdi className="font-medium">{member.name}</bdi>
                )}
              </span>
            </React.Fragment>
          ))}
        </div>
      )}

      {prod.notes && (
        <p className="text-xs text-ink leading-relaxed">
          <bdi>{prod.notes}</bdi>
        </p>
      )}

      {safeSource !== 'about:blank' && (
        <a
          href={safeSource}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 text-xs font-medium text-accent hover:underline"
        >
          <ExternalLink className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
          <span>منبع اجرا</span>
          {sourceHost && (
            <span className="text-ink-muted" dir="ltr">
              ({sourceHost})
            </span>
          )}
        </a>
      )}
    </li>
  );
}
