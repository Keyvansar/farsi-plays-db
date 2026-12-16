import React from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import type { User } from '@supabase/supabase-js';
import { User as UserIcon } from 'lucide-react';
import { usePageMeta } from '../../hooks/usePageMeta';
import PersonalLibrarySection from './PersonalLibrarySection';

export interface LibraryPageViewProps {
  user: User;
}

export default function LibraryPageView({ user }: LibraryPageViewProps) {
  const [searchParams] = useSearchParams();
  const initialView = searchParams.get('tab') === 'stats' ? 'stats' : 'list';
  const displayName =
    typeof user.user_metadata?.display_name === 'string'
      ? user.user_metadata.display_name.trim()
      : undefined;

  usePageMeta({
    title: 'کتابخانهٔ شخصی من',
    description:
      'مدیریت نمایشنامه‌های کتابخانهٔ شخصی، ثبت تاریخ‌های مطالعه، هدف سالانه و گزارش‌های آماری در بانک اطلاعات نمایشنامه‌های فارسی.',
  });

  return (
    <main className="max-w-5xl mx-auto space-y-5" dir="rtl">
      <div className="flex items-center justify-between gap-3 text-xs text-ink-muted print:hidden">
        <div className="flex items-center gap-2">
          <Link to="/" className="hover:text-accent transition-colors">
            کاتالوگ
          </Link>
          <span aria-hidden="true">/</span>
          <span className="text-ink font-medium">کتابخانهٔ شخصی</span>
        </div>

        <Link
          to="/account"
          className="inline-flex items-center gap-1.5 font-semibold text-accent hover:underline"
        >
          <UserIcon className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
          <span>رفتن به داشبورد حساب کاربری</span>
        </Link>
      </div>

      <PersonalLibrarySection
        userId={user.id}
        initialView={initialView}
        ownerDisplayName={displayName}
      />
    </main>
  );
}
