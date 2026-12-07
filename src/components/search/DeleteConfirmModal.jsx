import React, { useState } from 'react';
import { supabase } from '../../lib/supabase';
import Modal from '../ui/Modal';
import { toast } from 'sonner';

const DELETE_REASONS = [
  { key: 'duplicate', label: 'تکراری' },
  { key: 'spam', label: 'اسپم' },
  { key: 'fake', label: 'جعلی' },
  { key: 'other', label: 'دلایل دیگر' },
];

export default function DeleteConfirmModal({ edition, user, onClose, onSubmitted }) {
  const [reasons, setReasons] = useState([]);
  const [otherReason, setOtherReason] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const toggleReason = (key) => {
    setReasons(prev =>
      prev.includes(key) ? prev.filter(r => r !== key) : [...prev, key]
    );
  };

  const needsOtherText = reasons.includes('other');
  const hasSelectedReason = reasons.length > 0;
  const hasValidOtherReason = !needsOtherText || otherReason.trim().length >= 3;
  const canSubmit = hasSelectedReason && hasValidOtherReason;

  const handleSubmit = async () => {
    setSubmitting(true);

    try {
      const { error } = await supabase.from('pending_submissions').insert({
        action_type: 'delete_suggestion',
        edition_id: edition.id,
        field_name: 'delete',
        submitted_by: user?.id || null,
        payload: {
          title_fa: edition.title_fa,
          delete_reasons: reasons,
          other_reason: otherReason.trim() || null,
        },
      });

      if (error) throw error;

      toast.success('پیشنهاد حذف برای بررسی ثبت شد.');
      setTimeout(() => {
        onSubmitted?.();
        onClose();
      }, 1200);

    } catch (err) {
      console.error('Delete suggestion error:', err);
      toast.error(`خطا در ثبت پیشنهاد: ${err.message}`);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      onClose={onClose}
      title="پیشنهاد حذف اثر"
      subtitle={edition?.title_fa}
      maxWidth="max-w-md"
    >
      <div className="p-6 space-y-4">
        <p className="text-sm text-ink-muted">
          این اثر برای حذف پیشنهاد خواهد شد و پس از بررسی توسط ویراستاران، تصمیم نهایی گرفته می‌شود.
        </p>

        {/* Removed inline message block in favor of Sonner toasts */}

        {/* Reason Checkboxes */}
        <div>
          <label className="block text-sm font-semibold text-ink mb-2">
            دلیل پیشنهاد حذف <span className="text-danger">*</span>
          </label>
          <div className="space-y-2">
            {DELETE_REASONS.map(r => (
              <label
                key={r.key}
                className={`flex items-center gap-3 p-3 rounded-xl border cursor-pointer transition-colors ${reasons.includes(r.key)
                    ? 'bg-danger-soft border-danger/40 text-danger'
                    : 'bg-subtle border-border hover:border-border-strong text-ink'
                  }`}
              >
                <input
                  type="checkbox"
                  checked={reasons.includes(r.key)}
                  onChange={() => toggleReason(r.key)}
                  className="w-4 h-4 rounded accent-danger"
                />
                <span className="text-sm font-medium">
                  {r.label}
                </span>
              </label>
            ))}
          </div>
        </div>

        {/* Other Reason Text */}
        {needsOtherText && (
          <div>
            <label htmlFor="delete-other-reason" className="block text-sm font-semibold text-ink mb-1.5">
              توضیح دلیل <span className="text-danger">*</span>
            </label>
            <textarea
              id="delete-other-reason"
              value={otherReason}
              onChange={(e) => setOtherReason(e.target.value)}
              rows={3}
              className="w-full px-3.5 py-2.5 border border-border-strong rounded-xl focus:border-danger focus:ring-2 focus:ring-danger/20 bg-surface text-ink placeholder:text-ink-muted transition-colors"
              placeholder="لطفاً دلیل حذف را شرح دهید..."
            />
          </div>
        )}

        {/* Actions */}
        <div className="flex gap-3 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 min-h-[44px] py-2.5 bg-subtle hover:bg-border/50 text-ink rounded-xl font-medium transition-colors cursor-pointer"
          >
            انصراف
          </button>
          <button
            type="button"
            onClick={handleSubmit}
            disabled={!canSubmit || submitting}
            className="flex-1 min-h-[44px] py-2.5 bg-danger text-accent-fg rounded-xl font-bold hover:opacity-90 disabled:opacity-50 transition-opacity cursor-pointer disabled:cursor-not-allowed"
          >
            {submitting ? 'در حال ثبت...' : 'ثبت پیشنهاد حذف'}
          </button>
        </div>
      </div>
    </Modal>
  );
}