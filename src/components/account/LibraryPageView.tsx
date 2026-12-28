import React from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import type { User } from '@supabase/supabase-js';
import { User as UserIcon } from 'lucide-react';
import { usePageMeta } from '../../hooks/usePageMeta';
import PersonalLibrarySection, { type LibraryViewTab } from './PersonalLibrarySection';
import type { LendingDashboardSubView } from './LibraryLendingSection';

export interface LibraryPageViewProps {
  user: User;
}

function resolveLibraryTab(raw: string | null): LibraryViewTab {
  if (raw === 'stats') return 'stats';
  if (raw === 'lending') return 'lending';
  return 'list';
}

function resolveLendingSubView(raw: string | null): LendingDashboardSubView {
  return raw === 'borrowed' ? 'borrowed' : 'lent';
}

export default function LibraryPageView({ user }: LibraryPageViewProps) {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialView = resolveLibraryTab(searchParams.get('tab'));
  const initialLendingSubView = resolveLendingSubView(searchParams.get('view'));
  const displayName =
    typeof user.user_metadata?.display_name === 'string'
      ? user.user_metadata.display_name.trim()
      : undefined;

  const handleViewChange = (nextView: LibraryViewTab) => {
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        if (nextView === 'list') {
          next.delete('tab');
        } else {
          next.set('tab', nextView);
        }
        if (nextView !== 'lending') {
          next.delete('view');
        }
        return next;
      },
      { replace: true }
    );
  };

  const handleLendingSubViewChange = (nextSubView: LendingDashboardSubView) => {
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        next.set('tab', 'lending');
        if (nextSubView === 'borrowed') {
          next.set('view', 'borrowed');
        } else {
          next.delete('view');
        }
        return next;
      },
      { replace: true }
    );
  };

  usePageMeta({
    title: 'کتابخانهٔ شخصی من',
    description:
      'مدیریت نمایشنامه‌های کتابخانهٔ شخصی، پیگیری نسخه‌های امانت‌داده‌شده و امانت‌گرفته‌شده، ثبت تاریخ‌های مطالعه، هدف سالانه و گزارش‌های آماری در بانک اطلاعات نمایشنامه‌های فارسی.',
  });

  return (
    <main className="max-w-5xl mx-auto space-y-5" dir="rtl">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-ink-muted print:hidden">
        <div className="flex items-center gap-2">
          <Link to="/" className="inline-flex items-center min-h-[44px] sm:min-h-[32px] hover:text-accent transition-colors">
            کاتالوگ
          </Link>
          <span aria-hidden="true">/</span>
          <span className="text-ink font-medium">کتابخانهٔ شخصی</span>
        </div>

        <Link
          to="/account"
          className="inline-flex items-center gap-1.5 min-h-[44px] sm:min-h-[36px] font-semibold text-accent hover:underline"
        >
          <UserIcon className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
          <span>رفتن به داشبورد حساب کاربری</span>
        </Link>
      </div>

      <PersonalLibrarySection
        userId={user.id}
        initialView={initialView}
        onViewChange={handleViewChange}
        initialLendingSubView={initialLendingSubView}
        onLendingSubViewChange={handleLendingSubViewChange}
        ownerDisplayName={displayName}
      />
    </main>
  );
}
