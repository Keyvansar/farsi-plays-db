import type React from 'react';
import { formatPersianNumber } from '../../utils/bilingual';
import Modal from '../ui/Modal';

interface ModerationRejectModalProps {
  rejectCount: number;
  rejectReason: string;
  onReasonChange: (value: string) => void;
  onClose: () => void;
  onSubmit: (e: React.FormEvent<HTMLFormElement>) => void;
}

export default function ModerationRejectModal({
  rejectCount,
  rejectReason,
  onReasonChange,
  onClose,
  onSubmit,
}: ModerationRejectModalProps) {
  return (
    <Modal
      onClose={onClose}
      title={
        rejectCount > 1
          ? `رد ${formatPersianNumber(rejectCount)} مورد انتخاب‌شده`
          : 'رد درخواست'
      }
      maxWidth="max-w-md"
    >
      <form onSubmit={onSubmit} className="p-6 space-y-4">
        <div>
          <label
            htmlFor="moderation-reject-reason"
            className="block text-sm font-medium text-ink mb-1.5"
          >
            دلیل رد کردن (اختیاری)
          </label>
          <textarea
            id="moderation-reject-reason"
            rows={3}
            value={rejectReason}
            onChange={(e) => onReasonChange(e.target.value)}
            placeholder="در صورت نیاز، توضیح کوتاهی بنویسید…"
            className="w-full px-3.5 py-2.5 border border-border-strong rounded-xl bg-surface text-ink focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/25 transition-colors text-sm"
          />
        </div>
        <div className="flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] px-4 py-2 rounded-lg border border-border text-sm font-medium text-ink hover:bg-subtle transition-colors cursor-pointer"
          >
            انصراف
          </button>
          <button
            type="submit"
            className="min-h-[40px] px-4 py-2 rounded-lg bg-danger text-accent-fg text-sm font-semibold hover:opacity-90 transition-opacity cursor-pointer"
          >
            تایید و رد درخواست
          </button>
        </div>
      </form>
    </Modal>
  );
}
