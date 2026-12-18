import React, { useId, useState } from 'react';
import { ChevronDown, FilePlus2, Pencil, Plus } from 'lucide-react';
import { formatPersianNumber } from '../../utils/bilingual';
import { getMissingPlayFields } from './missingPlayFields';
import type { Edition } from '../../types';

interface MissingFieldsPromptProps {
  edition: Edition;
  onCompleteField: (fieldKey: string) => void;
  onCorrectExisting?: () => void;
  onOpenDirectEdit?: () => void;
}

export default function MissingFieldsPrompt({
  edition,
  onCompleteField,
  onCorrectExisting,
  onOpenDirectEdit,
}: MissingFieldsPromptProps) {
  const [expanded, setExpanded] = useState(false);
  const panelId = useId();
  const missingFields = getMissingPlayFields(edition);

  if (missingFields.length === 0) {
    if (!onCorrectExisting || onOpenDirectEdit) return null;
    return (
      <section className="pt-4 border-t border-border" aria-label="اصلاح اطلاعات نمایشنامه">
        <button
          type="button"
          onClick={onCorrectExisting}
          className="inline-flex items-center gap-2 min-h-[38px] px-3 py-1.5 rounded-lg border border-border bg-subtle/45 hover:bg-subtle hover:border-border-strong text-xs font-semibold text-ink-muted hover:text-ink transition-colors duration-150 cursor-pointer"
        >
          <Pencil className="w-3.5 h-3.5 text-accent shrink-0" strokeWidth={1.75} aria-hidden="true" />
          <span>اصلاح اطلاعات این صفحه</span>
        </button>
      </section>
    );
  }

  return (
    <section className="pt-4 border-t border-border" aria-label="تکمیل یا اصلاح اطلاعات نمایشنامه">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          aria-expanded={expanded}
          aria-controls={panelId}
          className="inline-flex items-center gap-2 min-h-[38px] px-3 py-1.5 rounded-lg border border-border bg-subtle/45 hover:bg-subtle hover:border-border-strong text-xs font-semibold text-ink-muted hover:text-ink transition-colors duration-150 cursor-pointer"
        >
          <FilePlus2 className="w-3.5 h-3.5 text-accent shrink-0" strokeWidth={1.75} aria-hidden="true" />
          <span>تکمیل اطلاعات</span>
          <span className="text-[11px] font-medium text-ink-muted/85 tabular-nums">
            ({formatPersianNumber(missingFields.length)} مورد خالی)
          </span>
          <ChevronDown
            className={`w-3.5 h-3.5 text-ink-muted transition-transform duration-150 ${
              expanded ? 'rotate-180' : ''
            }`}
            strokeWidth={1.75}
            aria-hidden="true"
          />
        </button>

        {expanded && onOpenDirectEdit && (
          <button
            type="button"
            onClick={onOpenDirectEdit}
            className="inline-flex items-center gap-1.5 min-h-[34px] px-2.5 py-1 rounded-lg text-xs font-semibold text-accent hover:bg-accent-soft transition-colors cursor-pointer"
          >
            <Pencil className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
            <span>ویرایش یکجای همهٔ فیلدها</span>
          </button>
        )}
      </div>

      {expanded && (
        <div
          id={panelId}
          className="mt-3 p-3.5 rounded-xl border border-border/80 bg-subtle/35 space-y-3"
        >
          <p className="text-xs text-ink-muted leading-relaxed">
            فیلدهای زیر هنوز برای این نمایشنامه ثبت نشده‌اند. روی هر مورد بزنید تا آن را تکمیل کنید:
          </p>
          <div className="flex flex-wrap gap-1.5 sm:gap-2">
            {missingFields.map((field) => (
              <button
                key={field.key}
                type="button"
                onClick={() => onCompleteField(field.key)}
                className="inline-flex items-center gap-1 min-h-[34px] px-2.5 py-1 rounded-lg border border-border bg-surface hover:border-accent hover:text-accent text-xs font-medium text-ink transition-colors duration-150 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5 text-accent shrink-0" strokeWidth={2} aria-hidden="true" />
                <span>{field.label}</span>
              </button>
            ))}
          </div>

          {!onOpenDirectEdit && onCorrectExisting && (
            <div className="pt-2.5 border-t border-border/70 flex items-center justify-between gap-2 flex-wrap">
              <span className="text-[11px] text-ink-muted">
                موردی در اطلاعات ثبت‌شده نادرست است؟
              </span>
              <button
                type="button"
                onClick={onCorrectExisting}
                className="inline-flex items-center gap-1.5 min-h-[32px] px-2.5 py-1 rounded-lg text-xs font-semibold text-accent hover:bg-accent-soft transition-colors cursor-pointer"
              >
                <Pencil className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                <span>اصلاح اطلاعات ثبت‌شده</span>
              </button>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
