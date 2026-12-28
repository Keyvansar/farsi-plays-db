import React, { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Send, ShieldCheck } from 'lucide-react';
import { toast } from 'sonner';
import Modal from '../ui/Modal';
import { CONTACT_SUBJECT_OPTIONS, getPersonRoleLabel } from '../../constants/editionConstants';
import { submitPersonContactRequest } from './accountActions';
import { invalidateAccountQueries } from '../../utils/cacheInvalidation';
import { extractErrorMessage } from '../../utils/formErrorUtils';
import { formatPersianNumber } from '../../utils/bilingual';
import type { ContactSubjectType, PersonRole } from '../../types';

interface ContactRequestModalProps {
  personName: string;
  personRole: PersonRole;
  contactGuidance?: string | null;
  editionId?: string | null;
  editionTitle?: string | null;
  defaultSubjectType?: ContactSubjectType;
  defaultRequesterName?: string;
  defaultRequesterEmail?: string;
  onClose: () => void;
  onSubmitted?: () => void;
}

export default function ContactRequestModal({
  personName,
  personRole,
  contactGuidance = null,
  editionId = null,
  editionTitle = null,
  defaultSubjectType = 'contact_info',
  defaultRequesterName = '',
  defaultRequesterEmail = '',
  onClose,
  onSubmitted,
}: ContactRequestModalProps) {
  const queryClient = useQueryClient();
  const [subjectType, setSubjectType] = useState<ContactSubjectType>(defaultSubjectType);
  const [requesterName, setRequesterName] = useState(defaultRequesterName);
  const [requesterGroup, setRequesterGroup] = useState('');
  const [requesterContact, setRequesterContact] = useState(defaultRequesterEmail);
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const roleLabel = getPersonRoleLabel(personRole);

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
      await submitPersonContactRequest({
        personName,
        personRole,
        subjectType,
        message: cleanMessage,
        requesterName: cleanName,
        requesterGroup: requesterGroup.trim() || undefined,
        requesterContact: requesterContact.trim() || undefined,
        editionId,
      });
      invalidateAccountQueries(queryClient);
      toast.success('درخواست تماس شما ثبت شد. پاسخ در بخش «درخواست‌های تماس و امانت» حساب کاربری نمایش داده می‌شود.');
      onSubmitted?.();
      onClose();
    } catch (err) {
      setError(extractErrorMessage(err, 'خطا در ارسال درخواست تماس'));
    } finally {
      setSubmitting(false);
    }
  };

  const trimmedMessageLen = message.trim().length;
  const isMessageReady = trimmedMessageLen >= 10;
  const messagePlaceholder =
    subjectType === 'read_script'
      ? 'معرفی کوتاهی از خود یا گروه تئاتری‌تان و دلیل تمایل به مطالعهٔ متن کامل نمایشنامه بنویسید…'
      : subjectType === 'stage_rights'
        ? 'دربارهٔ گروه اجرایی، شهر، زمان یا سالن پیشنهادی و جزئیات اجرای مورد نظرتان بنویسید…'
        : 'توضیح مختصری دربارهٔ خود، هدف تماس، زمان یا شهر اجرا و اطلاعاتی که لازم دارید بنویسید…';

  return (
    <Modal
      onClose={onClose}
      title={`درخواست تماس با ${personName}`}
      subtitle={
        editionTitle
          ? `${roleLabel} · در ارتباط با اثر «${editionTitle}»`
          : `${roleLabel} تأییدشده در سامانه`
      }
      maxWidth="max-w-lg"
    >
      <form onSubmit={handleSubmit} className="p-4 sm:p-6 space-y-4 sm:space-y-5">
        <div className="p-3.5 rounded-xl bg-subtle/60 dark:bg-canvas/65 border border-border flex items-start gap-2.5 text-xs text-ink-muted leading-relaxed">
          <ShieldCheck className="w-4 h-4 text-accent shrink-0 mt-0.5" strokeWidth={1.75} aria-hidden="true" />
          <div className="space-y-1">
            <p className="text-ink font-medium">
              حفظ حریم خصوصی
            </p>
            <p>
              اطلاعات تماس مستقیم به‌صورت عمومی منتشر نمی‌شود. درخواست شما به حساب تأییدشدهٔ{' '}
              <bdi className="font-semibold text-ink">{personName}</bdi> ارسال می‌شود تا در صورت تمایل به شما پاسخ دهد یا راه ارتباطی دلخواهش را ارسال کند.
            </p>
          </div>
        </div>

        {contactGuidance && (
          <div className="p-3.5 rounded-xl bg-accent-soft/55 dark:bg-accent-soft/85 border border-accent/25 dark:border-accent/45 text-xs text-ink space-y-1">
            <p className="font-semibold text-accent">یادداشت {roleLabel} برای تماس‌گیرندگان:</p>
            <p className="leading-relaxed">
              <bdi>{contactGuidance}</bdi>
            </p>
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="p-3 rounded-xl bg-danger-soft/75 dark:bg-danger-soft/90 border border-danger/30 dark:border-danger/45 text-xs text-danger leading-relaxed"
          >
            {error}
          </div>
        )}

        <div>
          <label htmlFor="contact-subject" className="block text-xs font-semibold text-ink mb-1.5">
            موضوع درخواست
          </label>
          <select
            id="contact-subject"
            value={subjectType}
            onChange={(e) => setSubjectType(e.target.value as ContactSubjectType)}
            className="w-full min-h-[44px] sm:min-h-[42px] px-3 py-2 rounded-xl border border-border-strong bg-surface dark:bg-canvas/70 text-sm text-ink focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/25"
          >
            {CONTACT_SUBJECT_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div>
            <label htmlFor="contact-requester-name" className="block text-xs font-semibold text-ink mb-1.5">
              نام و نام خانوادگی شما <span className="text-danger">*</span>
            </label>
            <input
              id="contact-requester-name"
              type="text"
              required
              maxLength={120}
              value={requesterName}
              onChange={(e) => setRequesterName(e.target.value)}
              placeholder="مثلاً سارا کریمی"
              className="w-full min-h-[44px] sm:min-h-[42px] px-3 py-2 rounded-xl border border-border-strong bg-surface dark:bg-canvas/70 text-sm text-ink focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/25"
            />
          </div>

          <div>
            <label htmlFor="contact-requester-group" className="block text-xs font-semibold text-ink mb-1.5">
              گروه تئاتری / نهاد (اختیاری)
            </label>
            <input
              id="contact-requester-group"
              type="text"
              maxLength={120}
              value={requesterGroup}
              onChange={(e) => setRequesterGroup(e.target.value)}
              placeholder="مثلاً گروه تئاتر صحنه"
              className="w-full min-h-[44px] sm:min-h-[42px] px-3 py-2 rounded-xl border border-border-strong bg-surface dark:bg-canvas/70 text-sm text-ink focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/25"
            />
          </div>
        </div>

        <div>
          <label htmlFor="contact-requester-reply" className="block text-xs font-semibold text-ink mb-1.5">
            راه ارتباطی پیشنهادی شما برای دریافت پاسخ (اختیاری)
          </label>
          <input
            id="contact-requester-reply"
            type="text"
            dir="auto"
            maxLength={160}
            value={requesterContact}
            onChange={(e) => setRequesterContact(e.target.value)}
            placeholder="ایمیل یا شناسهٔ ارتباطی شما"
            className="w-full min-h-[44px] sm:min-h-[42px] px-3 py-2 rounded-xl border border-border-strong bg-surface dark:bg-canvas/70 text-sm text-ink focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/25"
          />
          <p className="text-xs text-ink-muted mt-1 leading-relaxed">
            پاسخ علاوه بر این مسیر، در داشبورد حساب کاربری شما نیز ثبت می‌شود.
          </p>
        </div>

        <div>
          <label htmlFor="contact-message" className="block text-xs font-semibold text-ink mb-1.5">
            معرفی کوتاه و توضیح درخواست <span className="text-danger">*</span>
          </label>
          <textarea
            id="contact-message"
            required
            rows={4}
            maxLength={2000}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder={messagePlaceholder}
            className="w-full px-3 py-2.5 rounded-xl border border-border-strong bg-surface dark:bg-canvas/70 text-sm text-ink focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/25 resize-y leading-relaxed"
          />
          <div className="flex items-center justify-between gap-2 text-xs text-ink-muted mt-1 tabular-nums">
            <span className={isMessageReady ? 'text-success font-medium' : undefined}>
              {isMessageReady ? 'حداقل طول متن تکمیل شد' : 'دست‌کم ۱۰ کاراکتر'}
            </span>
            <span>
              {formatPersianNumber(message.length)} / {formatPersianNumber(2000)}
            </span>
          </div>
        </div>

        <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2.5 pt-3 border-t border-border">
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="w-full sm:w-auto inline-flex items-center justify-center min-h-[44px] sm:min-h-[40px] px-4 py-2 rounded-xl border border-border-strong bg-surface dark:bg-elevated text-sm font-medium text-ink hover:bg-subtle transition-colors cursor-pointer disabled:opacity-50"
          >
            انصراف
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 min-h-[44px] sm:min-h-[40px] px-5 py-2 rounded-xl bg-accent text-accent-fg text-sm font-semibold hover:bg-accent-hover transition-colors cursor-pointer disabled:opacity-50"
          >
            <Send className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
            <span>{submitting ? 'در حال ارسال…' : 'ارسال درخواست تماس'}</span>
          </button>
        </div>
      </form>
    </Modal>
  );
}
