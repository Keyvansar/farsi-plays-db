import React from 'react';
import { formatPersianNumber } from '../../utils/bilingual';
import type { ChangeItem } from './editModalDiff';

interface EditModalDiffPreviewProps {
  changes: ChangeItem[];
  submitting: boolean;
  onUndoField: (fieldName: string) => void;
  onBack: () => void;
  onConfirm: () => void;
}

export default function EditModalDiffPreview({
  changes,
  submitting,
  onUndoField,
  onBack,
  onConfirm,
}: EditModalDiffPreviewProps) {
  return (
    <div className="p-6">
      <h3 className="text-lg font-bold text-ink mb-4">تأیید تغییرات</h3>
      <p className="text-sm text-ink-muted mb-4 tabular-nums">
        {formatPersianNumber(changes.length)} فیلد تغییر کرده است. لطفاً تأیید کنید:
      </p>

      <div className="space-y-3 mb-6 max-h-80 overflow-y-auto">
        {changes.map((change) => (
          <div key={change.field} className="border border-border-strong rounded-lg p-3">
            <div className="flex justify-between items-start mb-2">
              <span className="font-bold text-ink text-sm">{change.label}</span>
              <button
                type="button"
                onClick={() => onUndoField(change.field)}
                className="text-xs text-warning hover:underline cursor-pointer"
              >
                برگرداندن
              </button>
            </div>

            {change.field === 'tags' ? (
              <div className="space-y-1 text-sm">
                {change.addedTags && change.addedTags.length > 0 && (
                  <p className="text-success">اضافه‌شده: {change.addedTags.join('، ')}</p>
                )}
                {change.removedTags && change.removedTags.length > 0 && (
                  <p className="text-danger">حذف‌شده: {change.removedTags.join('، ')}</p>
                )}
              </div>
            ) : change.field === 'external_references' ? (
              <div className="space-y-1 text-sm">
                {change.addedRefs && change.addedRefs.length > 0 && (
                  <p className="text-success" dir="ltr">
                    {change.addedRefs.join('، ')}
                  </p>
                )}
                {change.removedRefs && change.removedRefs.length > 0 && (
                  <p className="text-danger" dir="ltr">
                    {change.removedRefs.join('، ')}
                  </p>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-sm">
                <div className="p-2.5 bg-danger-soft rounded-lg border border-danger/20">
                  <p className="text-xs font-semibold text-danger mb-1">قبلی:</p>
                  <p className="text-ink break-words">{change.oldValue}</p>
                </div>
                <div className="p-2.5 bg-success-soft rounded-lg border border-success/20">
                  <p className="text-xs font-semibold text-success mb-1">جدید:</p>
                  <p className="text-ink break-words">{change.newValue}</p>
                </div>
              </div>
            )}
          </div>
        ))}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-border">
        <button
          type="button"
          onClick={onBack}
          className="min-h-[42px] px-4 py-2 bg-surface hover:bg-subtle border border-border-strong text-ink-muted hover:text-ink rounded-xl text-sm font-semibold transition-colors cursor-pointer"
        >
          بازگشت به ویرایش
        </button>
        <button
          type="button"
          onClick={onConfirm}
          disabled={submitting}
          className="min-h-[42px] px-6 py-2 bg-success text-accent-fg rounded-xl text-sm font-bold hover:opacity-90 disabled:opacity-50 transition-opacity cursor-pointer disabled:cursor-not-allowed"
        >
          {submitting ? 'در حال ثبت...' : 'تأیید و اعمال تغییرات'}
        </button>
      </div>
    </div>
  );
}
