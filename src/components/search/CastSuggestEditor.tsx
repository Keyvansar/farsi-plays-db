import { AlertTriangle } from 'lucide-react';
import {
  resolveCastBreakdown,
  updateCastBreakdownField,
  type CastBreakdownDraft,
} from './editSuggestHelpers';

const CAST_INPUT_CLASS =
  'w-full min-h-[44px] px-3 py-2 border border-border-strong rounded-xl focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/25 bg-surface text-ink placeholder:text-ink-muted tabular-nums text-start transition-colors';

interface CastSuggestEditorProps {
  baseId: string;
  draft: CastBreakdownDraft;
  onChange: (next: CastBreakdownDraft) => void;
}

export default function CastSuggestEditor({
  baseId,
  draft,
  onChange,
}: CastSuggestEditorProps) {
  const resolution = resolveCastBreakdown(draft);

  return (
    <div className="space-y-2.5">
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        <div>
          <label
            htmlFor={`${baseId}-cast-men`}
            className="block text-xs font-medium text-ink-muted mb-1"
          >
            مرد
          </label>
          <input
            id={`${baseId}-cast-men`}
            type="text"
            inputMode="numeric"
            dir="rtl"
            value={draft.men}
            onChange={(e) => onChange(updateCastBreakdownField(draft, 'men', e.target.value))}
            placeholder="مثلاً ۲"
            className={CAST_INPUT_CLASS}
          />
        </div>

        <div>
          <label
            htmlFor={`${baseId}-cast-women`}
            className="block text-xs font-medium text-ink-muted mb-1"
          >
            زن
          </label>
          <input
            id={`${baseId}-cast-women`}
            type="text"
            inputMode="numeric"
            dir="rtl"
            value={draft.women}
            onChange={(e) => onChange(updateCastBreakdownField(draft, 'women', e.target.value))}
            placeholder="مثلاً ۲"
            className={CAST_INPUT_CLASS}
          />
        </div>

        <div>
          <label
            htmlFor={`${baseId}-cast-nonspecific`}
            className="block text-xs font-medium text-ink-muted mb-1"
          >
            نامشخص
          </label>
          <input
            id={`${baseId}-cast-nonspecific`}
            type="text"
            inputMode="numeric"
            dir="rtl"
            value={draft.nonspecific}
            onChange={(e) =>
              onChange(updateCastBreakdownField(draft, 'nonspecific', e.target.value))
            }
            placeholder="مثلاً ۰"
            className={CAST_INPUT_CLASS}
          />
        </div>

        <div>
          <label
            htmlFor={`${baseId}-cast-total`}
            className="block text-xs font-medium text-ink-muted mb-1"
          >
            {draft.totalManuallyEdited ? 'مجموع' : 'مجموع (خودکار)'}
          </label>
          <input
            id={`${baseId}-cast-total`}
            type="text"
            inputMode="numeric"
            dir="rtl"
            value={draft.total}
            onChange={(e) => onChange(updateCastBreakdownField(draft, 'total', e.target.value))}
            placeholder="مثلاً ۴"
            className={`${CAST_INPUT_CLASS} ${
              !draft.totalManuallyEdited && draft.total
                ? 'bg-subtle/70 border-accent/40 font-semibold'
                : ''
            }`}
          />
        </div>
      </div>

      {resolution.warning && (
        <p
          role="alert"
          className="text-xs text-warning bg-warning-soft border border-warning/25 rounded-lg p-2.5 flex items-start gap-2 leading-relaxed"
        >
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" strokeWidth={1.75} aria-hidden="true" />
          <span>{resolution.warning}</span>
        </p>
      )}

      {!resolution.valid && resolution.hasAnyInput && resolution.error && (
        <p
          role="alert"
          className="text-xs text-danger bg-danger-soft border border-danger/25 rounded-lg p-2.5 leading-relaxed"
        >
          {resolution.error}
        </p>
      )}

      <p className="text-xs text-ink-muted leading-relaxed">
        با وارد کردن تفکیک جنسیت، مجموع به‌صورت خودکار محاسبه می‌شود. اگر تفکیک جنسیت را نمی‌دانید، کافی است فقط «مجموع» را وارد کنید.
      </p>
    </div>
  );
}
