import type React from 'react';
import {
  AlertTriangle,
  CalendarCheck,
  FileEdit,
  FilePlus2,
  Flag,
  Inbox,
  Tag,
  Trash2,
  UserCheck,
} from 'lucide-react';
import { getPersonProfilePath } from '../../constants/editionConstants';
import type { PendingSubmission } from '../../types';

export interface ModerationTabItem {
  key: string;
  label: string;
  group: 'queue' | 'tools';
  icon: React.ComponentType<{
    className?: string;
    strokeWidth?: number;
    'aria-hidden'?: boolean | 'true';
  }>;
}

export const MODERATION_TABS: ModerationTabItem[] = [
  { key: 'all', label: 'همه درخواست‌ها', group: 'queue', icon: Inbox },
  { key: 'edit_suggestion', label: 'پیشنهاد ویرایش', group: 'queue', icon: FileEdit },
  { key: 'new_submission', label: 'ثبت جدید', group: 'queue', icon: FilePlus2 },
  { key: 'delete_suggestion', label: 'پیشنهاد حذف', group: 'queue', icon: Trash2 },
  { key: 'flag', label: 'گزارش خطا', group: 'queue', icon: Flag },
  { key: 'flagged_editions', label: 'اجراهای گزارش‌شده', group: 'queue', icon: AlertTriangle },
  { key: 'person_claims', label: 'اتصال پروفایل', group: 'queue', icon: UserCheck },
  { key: 'taxonomy', label: 'استانداردسازی برچسب‌ها', group: 'tools', icon: Tag },
  { key: 'first_print_review', label: 'سال چاپ اول (JSON)', group: 'tools', icon: CalendarCheck },
];

export const QUEUE_TABS = MODERATION_TABS.filter((t) => t.group === 'queue');
export const TOOL_TABS = MODERATION_TABS.filter((t) => t.group === 'tools');

export const TYPE_STYLES: Record<string, { text: string; label: string }> = {
  direct_edit: { text: 'text-success', label: 'ویرایش مستقیم' },
  edit_suggestion: { text: 'text-accent', label: 'پیشنهاد ویرایش' },
  new_submission: { text: 'text-accent', label: 'ثبت اثر جدید' },
  delete_suggestion: { text: 'text-warning', label: 'پیشنهاد حذف' },
  flag: { text: 'text-danger', label: 'گزارش خطا' },
};

export interface SubmissionRowMeta {
  rowTitle: string;
  fieldLabel: string;
  submitterName: string;
  submitterEmail: string;
  targetPageHref: string | null;
  targetPageLabel: string;
  typeTextClass: string;
  typeLabel: string;
  hasInlineDiff: boolean;
  currentValue: unknown;
  newValue: unknown;
}

export function getSubmissionRowMeta(sub: PendingSubmission): SubmissionRowMeta {
  const payload = sub.payload && typeof sub.payload === 'object' ? sub.payload : undefined;
  const bookTitle =
    payload?.book && typeof payload.book === 'object'
      ? (payload.book as { title_fa?: string }).title_fa
      : undefined;
  const stagedPlayTitle =
    payload?.play && typeof payload.play === 'object'
      ? (payload.play as { title_fa?: string }).title_fa
      : undefined;
  const bookEditTitle =
    typeof payload?.book_title === 'string' ? payload.book_title : undefined;
  const bookEditId =
    typeof payload?.book_id === 'string' ? payload.book_id : undefined;
  const isBookEditSub = payload?.submission_kind === 'book_edit';
  const isPersonEditSub = payload?.submission_kind === 'person_profile_edit';
  const personEditName =
    typeof payload?.person_name === 'string' ? payload.person_name : undefined;
  const submitterName =
    typeof payload?.submitter_name === 'string' ? payload.submitter_name.trim() : '';
  const submitterEmail =
    typeof payload?.submitter_email === 'string' ? payload.submitter_email.trim() : '';
  const fieldLabel =
    typeof payload?.field_label === 'string' ? payload.field_label.trim() : '';

  const rowTitle = String(
    personEditName ||
      payload?.title_fa ||
      stagedPlayTitle ||
      bookTitle ||
      bookEditTitle ||
      fieldLabel ||
      sub.field_name ||
      '—'
  );

  const targetPageHref =
    isPersonEditSub && personEditName
      ? getPersonProfilePath(personEditName)
      : isBookEditSub && bookEditId
        ? `/book/${bookEditId}`
        : sub.edition_id
          ? `/play/${sub.edition_id}`
          : null;
  const targetPageLabel =
    isPersonEditSub && personEditName
      ? 'صفحهٔ پدیدآورنده'
      : isBookEditSub && bookEditId
        ? 'صفحهٔ کتاب'
        : 'صفحهٔ اثر';

  const typeStyle = TYPE_STYLES[sub.action_type] || TYPE_STYLES.new_submission;
  const typeLabel = isPersonEditSub
    ? 'مشخصات پدیدآورنده'
    : isBookEditSub
      ? 'ویرایش کتاب'
      : typeStyle.label;

  return {
    rowTitle,
    fieldLabel: fieldLabel || sub.field_name || '',
    submitterName,
    submitterEmail,
    targetPageHref,
    targetPageLabel,
    typeTextClass: typeStyle.text,
    typeLabel,
    hasInlineDiff:
      (sub.action_type === 'edit_suggestion' || sub.action_type === 'direct_edit') &&
      Boolean(payload?.current_value !== undefined || payload?.new_value !== undefined),
    currentValue: payload?.current_value,
    newValue: payload?.new_value,
  };
}

export function formatCompactValue(val: unknown): string {
  if (val === null || val === undefined || val === '') return '(خالی)';
  if (Array.isArray(val)) return val.length === 0 ? '(خالی)' : val.map(String).join('، ');
  return String(val).trim() || '(خالی)';
}
