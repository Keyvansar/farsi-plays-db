import { useState } from 'react';
import { useFormContext, useFieldArray } from 'react-hook-form';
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
    <div className="bg-white p-4 rounded-xl border border-gray-200">
      <h3 className="text-sm font-bold text-gray-700 mb-1">
        🔗 لینک‌های خارجی (کتاب الکترونیک، مقاله و...)
        {isLocked && <span className="text-xs text-gray-400 mr-2 font-normal">(موجود)</span>}
      </h3>
      <p className="text-xs text-gray-500 mb-3">
        فقط لینک‌های رسمی (وب‌سایت رسمی نویسنده، ناشر یا کتابخانه) مجاز است؛ برای چاپ غیررسمی لینک فایل ثبت نکنید.
      </p>

      {/* Existing References */}
      {fields.length > 0 && (
        <div className="space-y-2 mb-3">
          {fields.map((field, index) => (
            <div key={field.id} className="flex items-center gap-2 bg-gray-50 p-2 rounded-lg">
              <span className="text-xs bg-indigo-100 text-indigo-700 px-2 py-1 rounded">
                {EXTERNAL_REF_SHORT_LABELS[field.ref_type] || EXTERNAL_REF_SHORT_LABELS.other}
              </span>
              <span className="flex-1 text-sm text-gray-700 truncate" dir="ltr">
                {field.url}
              </span>
              {!isLocked && (
                <button
                  type="button"
                  onClick={() => remove(index)}
                  className="text-red-500 hover:text-red-700 text-sm font-bold"
                  aria-label="حذف لینک"
                >
                  ✕
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Add New Reference */}
      {!isLocked && (
        <div className="flex gap-2">
          <select
            value={newLink.ref_type}
            onChange={(e) => setNewLink({ ...newLink, ref_type: e.target.value })}
            className="px-3 py-2 border rounded-lg text-sm bg-white"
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
            className="flex-1 px-3 py-2 border rounded-lg text-sm"
            placeholder="https://example.com"
            dir="ltr"
            pattern="https?://.*"
            title="لینک باید با http:// یا https:// شروع شود"
          />
          <button
            type="button"
            onClick={addExternalLink}
            className="px-4 py-2 bg-indigo-600 text-white rounded-lg text-sm font-medium hover:bg-indigo-700 transition-colors"
          >
            افزودن
          </button>
        </div>
      )}
    </div>
  );
}
