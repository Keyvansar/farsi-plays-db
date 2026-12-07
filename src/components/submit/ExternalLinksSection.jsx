import { useState } from 'react';
import { useFormContext, useFieldArray } from 'react-hook-form';
import { ExternalLink, X } from 'lucide-react';
import { toast } from 'sonner';
import {
  EXTERNAL_REF_SHORT_LABELS,
  EXTERNAL_REF_TYPE_OPTIONS,
} from '../../constants/editionConstants';

const isValidHttpUrl = (value) => {
  if (!/^https?:\/\//i.test(value)) return false;
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
};

export default function ExternalLinksSection({ lockedFields = {} }) {
  const { control } = useFormContext();
  const [newLink, setNewLink] = useState({ url: '', ref_type: 'ebook' });

  const { fields, append, remove } = useFieldArray({
    control,
    name: 'external_references',
  });

  const isLocked = !!lockedFields.external_references;

  const addExternalLink = () => {
    const trimmedUrl = newLink.url.trim();
    if (!trimmedUrl) return;

    if (!isValidHttpUrl(trimmedUrl)) {
      toast.error('لینک باید با http:// یا https:// شروع شود و معتبر باشد.');
      return;
    }

    append({ url: trimmedUrl, ref_type: newLink.ref_type });
    setNewLink({ url: '', ref_type: 'ebook' });
  };

  return (
    <div className="bg-surface p-4 rounded-xl border border-border-strong">
      <h3 className="text-sm font-bold text-ink mb-1">
        لینک‌های خارجی (کتاب الکترونیک، مقاله و...)
        {isLocked && <span className="text-xs text-ink-muted ms-2 font-normal">(موجود)</span>}
      </h3>
      <p className="text-xs text-ink-muted mb-3">
        فقط لینک‌های رسمی (وب‌سایت رسمی نویسنده، ناشر یا کتابخانه) مجاز است؛ برای چاپ غیررسمی لینک فایل ثبت نکنید.
      </p>

      {/* Existing References */}
      {fields.length > 0 && (
        <div className="space-y-2 mb-3">
          {fields.map((field, index) => (
            <div key={field.id} className="flex items-center gap-2 bg-subtle p-2 rounded-lg">
              <span className="text-xs bg-accent-soft text-accent px-2 py-1 rounded">
                {EXTERNAL_REF_SHORT_LABELS[field.ref_type] || EXTERNAL_REF_SHORT_LABELS.other}
              </span>
              <span className="flex-1 text-sm text-ink truncate inline-flex items-center gap-1.5" dir="ltr">
                <ExternalLink className="w-3.5 h-3.5 text-ink-muted shrink-0" strokeWidth={1.75} aria-hidden="true" />
                <span className="truncate">{field.url}</span>
              </span>
              {!isLocked && (
                <button
                  type="button"
                  onClick={() => remove(index)}
                  className="text-danger hover:opacity-70 transition-opacity p-1 cursor-pointer"
                  aria-label="حذف لینک"
                >
                  <X className="w-4 h-4" strokeWidth={2} aria-hidden="true" />
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Add New Reference */}
      {!isLocked && (
        <div className="flex flex-wrap sm:flex-nowrap gap-2">
          <select
            value={newLink.ref_type}
            onChange={(e) => setNewLink({ ...newLink, ref_type: e.target.value })}
            className="min-h-[42px] px-3 py-2 border border-border-strong rounded-xl text-sm bg-surface text-ink focus:border-accent"
          >
            {EXTERNAL_REF_TYPE_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
          <input
            type="url"
            value={newLink.url}
            onChange={(e) => setNewLink({ ...newLink, url: e.target.value })}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                addExternalLink();
              }
            }}
            className="flex-1 min-w-[180px] min-h-[42px] px-3 py-2 border border-border-strong rounded-xl text-sm bg-surface text-ink placeholder:text-ink-muted focus:border-accent focus:ring-2 focus:ring-accent/20"
            placeholder="https://example.com"
            dir="ltr"
            pattern="https?://.*"
            title="لینک باید با http:// یا https:// شروع شود"
          />
          <button
            type="button"
            onClick={addExternalLink}
            className="min-h-[42px] px-4 py-2 bg-accent text-accent-fg rounded-xl text-sm font-semibold hover:bg-accent-hover transition-colors cursor-pointer"
          >
            افزودن
          </button>
        </div>
      )}
    </div>
  );
}
