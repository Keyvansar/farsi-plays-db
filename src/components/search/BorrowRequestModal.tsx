import React, { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Send, ShieldCheck } from 'lucide-react';
import { toast } from 'sonner';
import Modal from '../ui/Modal';
import { submitBorrowRequest } from '../account/accountActions';
import { formatPersianNumber } from '../../utils/bilingual';
import { invalidateAccountQueries } from '../../utils/cacheInvalidation';
import { extractErrorMessage } from '../../utils/formErrorUtils';
import type { EditionHolder } from '../../types';

interface BorrowRequestModalProps {
  holder: EditionHolder;
  editionTitle: string;
  defaultRequesterName?: string;
  defaultRequesterEmail?: string;
  onClose: () => void;
  onSubmitted?: () => void;
}

export default function BorrowRequestModal({
  holder,
  editionTitle,
  defaultRequesterName = '',
  defaultRequesterEmail = '',
  onClose,
  onSubmitted,
}: BorrowRequestModalProps) {
  const queryClient = useQueryClient();
  const [requesterName, setRequesterName] = useState(defaultRequesterName);
  const [requesterGroup, setRequesterGroup] = useState('');
  const [requesterContact, setRequesterContact] = useState(defaultRequesterEmail);
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const cleanName = requesterName.trim();
    const cleanMessage = message.trim();

    if (cleanName.length < 2) {
      setError('لطفاً نام خود را وارد کنید.');
      return;
    }
    if (cleanMessage.length < 10) {
      setError('متن درخواست باید دست‌کم ۱۰ کاراکتر باشد.');
      return;
    }

    setSubmitting(true);
    try {
      await submitBorrowRequest({
        holderRefId: holder.holder_ref_id,
        message: cleanMessage,
        requesterName: cleanName,
        requesterGroup: requesterGroup.trim() || undefined,
        requesterContact: requesterContact.trim() || undefined,
      });
      invalidateAccountQueries(queryClient);
      toast.success(
        'درخواست امانت ثبت شد. پاسخ دارنده در بخش «درخواست‌های تماس و امانت» حساب کاربری نمایش داده می‌شود.'
      );
      onSubmitted?.();
      onClose();
    } catch (err) {
      setError(extractErrorMessage(err, 'خطا در ارسال درخواست امانت'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      onClose={onClose}
      title={`درخواست امانت از ${holder.display_name}`}
      subtitle={`نسخهٔ «${editionTitle}»${holder.city ? ` · ${holder.city}` : ''}`}
      maxWidth="max-w-lg"
    >
      <form onSubmit={handleSubmit} className="p-6 space-y-5" dir="rtl">
        <div className="p-3.5 rounded-xl bg-subtle border border-border flex items-start gap-2.5 text-xs text-ink-muted leading-relaxed">
          <ShieldCheck className="w-4 h-4 text-accent shrink-0 mt-0.5" strokeWidth={1.75} aria-hidden="true" />
          <div className="space-y-1">
            <p className="text-ink font-medium">حفظ حریم خصوصی</p>
            <p>
              نشانی ایمیل یا شمارهٔ تماس دارندهٔ نسخه منتشر نمی‌شود. درخواست شما به صندوق امن{' '}
              <bdi className="font-semibold text-ink">{holder.display_name}</bdi> ارسال می‌شود تا در صورت موافقت، راه ارتباطی دلخواهش را با شما به اشتراک بگذارد.
            </p>
          </div>
        </div>

        {holder.lending_terms && (
          <div className="p-3.5 rounded-xl bg-accent-soft/50 border border-accent/20 text-xs text-ink space-y-1">
            <p className="font-semibold text-accent">شرایط دارندهٔ نسخه:</p>
            <p className="leading-relaxed">
              <bdi>{holder.lending_terms}</bdi>
            </p>
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="p-3 rounded-xl bg-danger-soft/70 border border-danger/25 text-xs text-danger"
          >
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div>
            <label htmlFor="borrow-requester-name" className="block text-xs font-semibold text-ink mb-1.5">
              نام و نام خانوادگی شما <span className="text-danger">*</span>
            </label>
            <input
              id="borrow-requester-name"
              type="text"
              required
              maxLength={120}
              value={requesterName}
              onChange={(e) => setRequesterName(e.target.value)}
              placeholder="مثلاً مهرداد رضایی"
              className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-border-strong bg-surface text-sm text-ink focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/25"
            />
          </div>

          <div>
            <label htmlFor="borrow-requester-group" className="block text-xs font-semibold text-ink mb-1.5">
              گروه تئاتری / دانشگاه (اختیاری)
            </label>
            <input
              id="borrow-requester-group"
              type="text"
              maxLength={120}
              value={requesterGroup}
              onChange={(e) => setRequesterGroup(e.target.value)}
              placeholder="مثلاً انجمن تئاتر دانشکده"
              className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-border-strong bg-surface text-sm text-ink focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/25"
            />
          </div>
        </div>

        <div>
          <label htmlFor="borrow-requester-contact" className="block text-xs font-semibold text-ink mb-1.5">
            راه ارتباطی پیشنهادی برای دریافت پاسخ (اختیاری)
          </label>
          <input
            id="borrow-requester-contact"
            type="text"
            dir="auto"
            maxLength={160}
            value={requesterContact}
            onChange={(e) => setRequesterContact(e.target.value)}
            placeholder="ایمیل یا شناسهٔ ارتباطی شما"
            className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-border-strong bg-surface text-sm text-ink focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/25"
          />
          <p className="text-xs text-ink-muted mt-1 leading-relaxed">
            اگر این کادر را خالی بگذارید ایمیل شما با دارنده به اشتراک گذاشته نمی‌شود؛ پاسخ در هر حال در داشبورد حساب کاربری شما ثبت می‌شود.
          </p>
        </div>

        <div>
          <label htmlFor="borrow-message" className="block text-xs font-semibold text-ink mb-1.5">
            هدف و مدت زمان پیشنهادی امانت <span className="text-danger">*</span>
          </label>
          <textarea
            id="borrow-message"
            required
            rows={4}
            maxLength={2000}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="دربارهٔ شهر، هدف استفاده (تمرین، پژوهش، مطالعه) و مدت پیشنهادی امانت توضیح کوتاهی بنویسید…"
            className="w-full px-3 py-2.5 rounded-xl border border-border-strong bg-surface text-sm text-ink focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/25 resize-y"
          />
          <div className="flex justify-between text-xs text-ink-muted mt-1 tabular-nums">
            <span>دست‌کم ۱۰ کاراکتر</span>
            <span>
              {formatPersianNumber(message.length)} / {formatPersianNumber(2000)}
            </span>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-border">
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="min-h-[40px] px-4 py-2 rounded-xl border border-border-strong bg-surface text-sm font-medium text-ink hover:bg-subtle transition-colors cursor-pointer disabled:opacity-50"
          >
            انصراف
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="min-h-[40px] px-5 py-2 rounded-xl bg-accent text-accent-fg text-sm font-semibold inline-flex items-center gap-2 hover:opacity-95 transition-opacity cursor-pointer disabled:opacity-50"
          >
            <Send className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
            <span>{submitting ? 'در حال ارسال…' : 'ارسال درخواست امانت'}</span>
          </button>
        </div>
      </form>
    </Modal>
  );
}
