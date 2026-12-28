import { useId, useState } from 'react';
import { useFormContext, useFieldArray } from 'react-hook-form';
import { ExternalLink, X } from 'lucide-react';
import { toast } from 'sonner';
import { isValidHttpUrl, standardizePersianSpelling } from '../../utils/textUtils';
import {
  EXTERNAL_REF_SHORT_LABELS,
  EXTERNAL_REF_TYPE_OPTIONS,
} from '../../constants/editionConstants';

const LINK_TITLE_PRESETS = [
  'صفحه در سایت ناشر',
  'لینک فروش طاقچه',
  'لینک فروش فیدیبو',
  'صفحه در گودریدز',
  'نقد و معرفی',
];

interface ExternalLinkItem {
  title?: string;
  url: string;
  ref_type: string;
}

interface ExternalLinksSectionProps {
  lockedFields?: Partial<Record<string, boolean>>;
}

export default function ExternalLinksSection({ lockedFields = {} }: ExternalLinksSectionProps) {
  const { control } = useFormContext();
  const baseId = useId();
  const [newLink, setNewLink] = useState<ExternalLinkItem>({
    title: '',
    url: '',
    ref_type: 'ebook',
  });

  const { fields, append, remove } = useFieldArray({
    control,
    name: 'external_references',
  });

  const typedFields = fields as Array<ExternalLinkItem & { id: string }>;
  const isLocked = Boolean(lockedFields.external_references);

  const addExternalLink = () => {
    const trimmedUrl = newLink.url.trim();
    if (!trimmedUrl) return;

    if (!isValidHttpUrl(trimmedUrl)) {
      toast.error('لینک باید با http:// یا https:// شروع شود و معتبر باشد.');
      return;
    }

    append({
      title: standardizePersianSpelling(newLink.title ?? ''),
      url: trimmedUrl,
      ref_type: newLink.ref_type,
    });
    setNewLink({ title: '', url: '', ref_type: 'ebook' });
  };

  return (
    <div
      id="external_references"
      tabIndex={-1}
      className="bg-surface dark:bg-canvas/55 p-4 rounded-xl border border-border-strong focus:outline-none"
    >
      <h3 className="text-sm font-bold text-ink mb-1">
        لینک‌های خارجی (صفحهٔ ناشر، طاقچه، فیدیبو، مقاله و...)
        {isLocked && <span className="text-xs text-ink-muted ms-2 font-normal">(موجود)</span>}
      </h3>
      <p className="text-xs text-ink-muted mb-3">
        برای هر لینک می‌توانید عنوان مشخص وارد کنید (مثلاً «صفحه در سایت ناشر» یا «لینک فروش طاقچه»). فقط لینک‌های رسمی مجاز هستند.
      </p>

      {/* Existing References */}
      {typedFields.length > 0 && (
        <div className="space-y-2 mb-3">
          {typedFields.map((field, index) => (
            <div
              key={field.id}
              className="flex items-center gap-2.5 bg-subtle dark:bg-elevated p-2.5 rounded-lg border border-border"
            >
              <div className="flex-1 min-w-0">
                <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                  <span className="text-xs text-accent font-semibold shrink-0">
                    {EXTERNAL_REF_SHORT_LABELS[field.ref_type] || EXTERNAL_REF_SHORT_LABELS.other}
                  </span>
                  {field.title && (
                    <>
                      <span aria-hidden="true" className="text-border-strong text-xs">·</span>
                      <p className="text-sm font-semibold text-ink truncate" title={field.title}>
                        <bdi>{field.title}</bdi>
                      </p>
                    </>
                  )}
                </div>
                <p
                  className="text-xs text-ink-muted truncate inline-flex items-center gap-1 max-w-full mt-0.5"
                  dir="ltr"
                >
                  <ExternalLink className="w-3 h-3 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                  <span className="truncate" title={field.url}>{field.url}</span>
                </p>
              </div>
              {!isLocked && (
                <button
                  type="button"
                  onClick={() => remove(index)}
                  className="min-w-[44px] min-h-[44px] sm:min-w-[36px] sm:min-h-[36px] inline-flex items-center justify-center rounded-lg text-danger hover:bg-danger-soft transition-colors cursor-pointer shrink-0"
                  aria-label={`حذف لینک ${field.title || field.url}`}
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
        <div className="space-y-2.5">
          {/* Quick title presets */}
          <div className="flex flex-wrap items-center gap-1.5">
            {LINK_TITLE_PRESETS.map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => setNewLink((prev) => ({ ...prev, title: preset }))}
                className={`min-h-[40px] sm:min-h-[32px] px-2.5 py-1 rounded-lg text-xs border transition-colors cursor-pointer ${
                  newLink.title === preset
                    ? 'bg-accent-soft text-accent border-accent dark:border-accent/60 font-semibold'
                    : 'bg-subtle dark:bg-elevated text-ink-muted border-border hover:text-ink hover:border-border-strong'
                }`}
              >
                {preset}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <div>
              <label htmlFor={`${baseId}-title`} className="sr-only">
                عنوان لینک
              </label>
              <input
                id={`${baseId}-title`}
                type="text"
                value={newLink.title ?? ''}
                onChange={(e) => setNewLink({ ...newLink, title: e.target.value })}
                className="w-full min-h-[44px] sm:min-h-[42px] px-3 py-2 border border-border-strong rounded-xl text-sm bg-surface dark:bg-canvas/65 text-ink placeholder:text-ink-muted focus:border-accent focus:ring-2 focus:ring-accent/20"
                placeholder="عنوان لینک (مثلاً: لینک فروش طاقچه)"
              />
            </div>
            <div>
              <label htmlFor={`${baseId}-type`} className="sr-only">
                نوع لینک
              </label>
              <select
                id={`${baseId}-type`}
                aria-label="نوع لینک خارجی"
                value={newLink.ref_type}
                onChange={(e) => setNewLink({ ...newLink, ref_type: e.target.value })}
                className="w-full min-h-[44px] sm:min-h-[42px] px-3 py-2 border border-border-strong rounded-xl text-sm bg-surface dark:bg-canvas/65 text-ink focus:border-accent focus:ring-2 focus:ring-accent/20"
              >
                {EXTERNAL_REF_TYPE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-2">
            <label htmlFor={`${baseId}-url`} className="sr-only">
              نشانی اینترنتی لینک
            </label>
            <input
              id={`${baseId}-url`}
              type="url"
              aria-label="نشانی اینترنتی لینک"
              value={newLink.url}
              onChange={(e) => setNewLink({ ...newLink, url: e.target.value })}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  addExternalLink();
                }
              }}
              className="flex-1 min-w-0 min-h-[44px] sm:min-h-[42px] px-3 py-2 border border-border-strong rounded-xl text-sm bg-surface dark:bg-canvas/65 text-ink placeholder:text-ink-muted focus:border-accent focus:ring-2 focus:ring-accent/20"
              placeholder="https://example.com"
              dir="ltr"
              pattern="https?://.*"
              title="لینک باید با http:// یا https:// شروع شود"
            />
            <button
              type="button"
              onClick={addExternalLink}
              className="w-full sm:w-auto min-h-[44px] sm:min-h-[42px] px-4 py-2 bg-accent text-accent-fg rounded-xl text-sm font-semibold hover:bg-accent-hover transition-colors cursor-pointer shrink-0"
            >
              افزودن لینک
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
