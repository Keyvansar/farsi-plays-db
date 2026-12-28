import React from 'react';
import Modal from '../ui/Modal';
import type { PublisherInfoFormState } from './publisherProfileApi';

const FIELD_CLASS =
  'w-full min-h-[44px] sm:min-h-[42px] px-3.5 py-2 border border-border-strong rounded-xl bg-surface dark:bg-canvas/70 text-ink placeholder:text-ink-muted focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/25 text-sm';

interface PublisherInfoModalProps {
  publisherName: string;
  hasInfoContent: boolean;
  infoForm: PublisherInfoFormState;
  setInfoForm: React.Dispatch<React.SetStateAction<PublisherInfoFormState>>;
  isPending: boolean;
  onClose: () => void;
  onSubmit: () => void;
}

export default function PublisherInfoModal({
  publisherName,
  hasInfoContent,
  infoForm,
  setInfoForm,
  isPending,
  onClose,
  onSubmit,
}: PublisherInfoModalProps) {
  return (
    <Modal
      onClose={onClose}
      title={hasInfoContent ? 'ویرایش اطلاعات ناشر' : 'افزودن اطلاعات ناشر'}
      subtitle={publisherName}
      maxWidth="max-w-lg"
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          onSubmit();
        }}
        className="p-4 sm:p-6 space-y-4"
      >
        <div>
          <label htmlFor="pub-desc" className="block text-sm font-semibold text-ink mb-1.5">
            معرفی کوتاه ناشر
          </label>
          <textarea
            id="pub-desc"
            rows={4}
            value={infoForm.description}
            onChange={(e) => setInfoForm((p) => ({ ...p, description: e.target.value }))}
            placeholder="دربارهٔ فعالیت این نشر در حوزهٔ نمایشنامه و ادبیات نمایشی…"
            className="w-full px-3.5 py-2.5 border border-border-strong rounded-xl bg-surface dark:bg-canvas/70 text-ink placeholder:text-ink-muted focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/25 text-sm"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="pub-city" className="block text-sm font-semibold text-ink mb-1.5">
              شهر
            </label>
            <input
              id="pub-city"
              type="text"
              value={infoForm.city}
              onChange={(e) => setInfoForm((p) => ({ ...p, city: e.target.value }))}
              placeholder="مثال: تهران"
              className={FIELD_CLASS}
            />
          </div>
          <div>
            <label htmlFor="pub-founded" className="block text-sm font-semibold text-ink mb-1.5">
              سال تأسیس
            </label>
            <input
              id="pub-founded"
              type="text"
              value={infoForm.founded_year}
              onChange={(e) => setInfoForm((p) => ({ ...p, founded_year: e.target.value }))}
              placeholder="مثال: ۱۳۶۳"
              className={`${FIELD_CLASS} tabular-nums`}
            />
          </div>
        </div>

        <div>
          <label htmlFor="pub-website" className="block text-sm font-semibold text-ink mb-1.5">
            وب‌سایت رسمی
          </label>
          <input
            id="pub-website"
            type="url"
            dir="ltr"
            value={infoForm.website_url}
            onChange={(e) => setInfoForm((p) => ({ ...p, website_url: e.target.value }))}
            placeholder="https://example.com"
            className={FIELD_CLASS}
          />
        </div>

        <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-2.5 pt-3 border-t border-border">
          <button
            type="button"
            onClick={onClose}
            className="w-full sm:w-auto inline-flex items-center justify-center min-h-[44px] sm:min-h-[42px] px-4 py-2 rounded-xl border border-border-strong bg-surface dark:bg-elevated text-ink-muted hover:text-ink hover:bg-subtle text-sm font-semibold transition-colors cursor-pointer"
          >
            انصراف
          </button>
          <button
            type="submit"
            disabled={isPending}
            aria-busy={isPending}
            className="w-full sm:w-auto inline-flex items-center justify-center min-h-[44px] sm:min-h-[42px] px-6 py-2 rounded-xl bg-accent text-accent-fg font-bold text-sm hover:bg-accent-hover disabled:opacity-50 transition-colors cursor-pointer"
          >
            {isPending ? 'در حال ذخیره…' : 'ذخیرهٔ اطلاعات'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
