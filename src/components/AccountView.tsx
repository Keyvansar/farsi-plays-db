import React, { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { User } from '@supabase/supabase-js';
import { supabase } from '../lib/supabase';
import { normalizeFarsi } from '../utils/textUtils';
import { useUserRole, USER_ROLE_QUERY_KEY } from '../hooks/useUserRole';
import { ROLE_LABELS } from '../constants/editionConstants';
import { toast } from 'sonner';
import MyContributionsSection from './account/MyContributionsSection';

export interface AccountViewProps {
  user: User;
}

export default function AccountView({ user }: AccountViewProps) {
  const queryClient = useQueryClient();

  const serverDisplayName =
    typeof user?.user_metadata?.display_name === 'string' ? user.user_metadata.display_name : '';
  const [prevServerDisplayName, setPrevServerDisplayName] = useState(serverDisplayName);
  const [displayName, setDisplayName] = useState(serverDisplayName);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  if (prevServerDisplayName !== serverDisplayName) {
    setPrevServerDisplayName(serverDisplayName);
    setDisplayName(serverDisplayName);
  }

  const { role: userRole, isLoading: roleLoading } = useUserRole(user);

  const updateNameMutation = useMutation({
    mutationFn: async (normalizedName: string) => {
      if (!supabase) throw new Error('اتصال به سرور در دسترس نیست.');
      const { error } = await supabase.auth.updateUser({
        data: { display_name: normalizedName },
      });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success('نام با موفقیت به‌روزرسانی شد.');
      supabase?.auth.getSession().then(({ data: { session } }) => {
        if (session?.user) {
          queryClient.invalidateQueries({ queryKey: USER_ROLE_QUERY_KEY(user.id) });
        }
      });
    },
    onError: (err) => {
      console.error('Name update error:', err);
      toast.error('خطا در به‌روزرسانی نام. لطفاً دوباره تلاش کنید.');
    },
  });

  const updatePasswordMutation = useMutation({
    mutationFn: async (password: string) => {
      if (!supabase) throw new Error('اتصال به سرور در دسترس نیست.');
      const { error } = await supabase.auth.updateUser({
        password,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success('رمز عبور با موفقیت تغییر کرد.');
      setNewPassword('');
      setConfirmPassword('');
    },
    onError: (err) => {
      console.error('Password update error:', err);
      toast.error('خطا در تغییر رمز عبور. لطفاً دوباره تلاش کنید.');
    },
  });

  const handleUpdateName = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    const normalizedName = normalizeFarsi(displayName);
    if (normalizedName.length < 3) {
      toast.error('نام باید حداقل ۳ کاراکتر باشد.');
      return;
    }

    updateNameMutation.mutate(normalizedName);
  };

  const handleUpdatePassword = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    if (newPassword.length < 6) {
      toast.error('رمز عبور جدید باید حداقل ۶ کاراکتر باشد.');
      return;
    }

    if (newPassword !== confirmPassword) {
      toast.error('رمز عبور و تکرار آن مطابقت ندارند.');
      return;
    }

    updatePasswordMutation.mutate(newPassword);
  };

  const handleSignOut = async () => {
    try {
      await supabase?.auth.signOut();
    } finally {
      queryClient.clear();
    }
  };

  const roleLabelMap = ROLE_LABELS as Record<string, string>;

  return (
    <main className="max-w-3xl mx-auto space-y-6" dir="rtl">
      <h1 className="text-2xl font-bold text-ink">حساب کاربری</h1>

      {/* Profile Info Card */}
      <div className="surface-card rounded-xl p-6">
        <h2 className="text-lg font-bold text-ink mb-4">اطلاعات حساب</h2>

        <div className="space-y-3 text-sm">
          <div className="flex justify-between py-2 border-b border-border">
            <span className="text-ink-muted">ایمیل:</span>
            <span className="font-medium text-ink" dir="ltr">{user?.email}</span>
          </div>
          <div className="flex justify-between py-2 border-b border-border">
            <span className="text-ink-muted">نقش:</span>
            <span className="font-medium text-accent">
              {roleLoading ? 'در حال بررسی…' : (roleLabelMap[userRole] || userRole)}
            </span>
          </div>
          <div className="flex justify-between py-2">
            <span className="text-ink-muted">عضویت از:</span>
            <span className="font-medium text-ink tabular-nums">
              {user?.created_at ? new Date(user.created_at).toLocaleDateString('fa-IR') : '—'}
            </span>
          </div>
        </div>
      </div>

      {/* My Contributions */}
      <MyContributionsSection user={user} />

      {/* Display Name Update */}
      <div className="surface-card rounded-xl p-6">
        <h2 className="text-lg font-bold text-ink mb-4">تغییر نام نمایشی</h2>

        <form onSubmit={handleUpdateName} className="space-y-4">
          <div>
            <label htmlFor="account-display-name" className="block text-sm font-semibold text-ink mb-1.5">
              نام و نام خانوادگی
            </label>
            <input
              id="account-display-name"
              type="text"
              autoComplete="name"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full min-h-[44px] px-3.5 py-2.5 border border-border-strong rounded-xl bg-surface text-ink placeholder:text-ink-muted focus:border-accent focus:ring-2 focus:ring-accent/20 transition-colors"
              placeholder="مثال: بهرام بیضایی"
            />
          </div>
          <button
            type="submit"
            disabled={updateNameMutation.isPending}
            aria-busy={updateNameMutation.isPending}
            className="w-full min-h-[44px] py-2.5 bg-accent text-accent-fg rounded-xl font-bold hover:bg-accent-hover disabled:opacity-50 transition-colors cursor-pointer disabled:cursor-not-allowed"
          >
            {updateNameMutation.isPending ? 'در حال ذخیره...' : 'ذخیره نام'}
          </button>
        </form>
      </div>

      {/* Password Change */}
      <div className="surface-card rounded-xl p-6">
        <h2 className="text-lg font-bold text-ink mb-4">تغییر رمز عبور</h2>

        <form onSubmit={handleUpdatePassword} className="space-y-4">
          <div>
            <label htmlFor="account-new-password" className="block text-sm font-semibold text-ink mb-1.5">
              رمز عبور جدید
            </label>
            <input
              id="account-new-password"
              type="password"
              autoComplete="new-password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="w-full min-h-[44px] px-3.5 py-2.5 border border-border-strong rounded-xl bg-surface text-ink placeholder:text-ink-muted placeholder:text-end focus:border-accent focus:ring-2 focus:ring-accent/20 transition-colors"
              placeholder="حداقل ۶ کاراکتر"
              dir="ltr"
              required
              minLength={6}
            />
          </div>
          <div>
            <label htmlFor="account-confirm-password" className="block text-sm font-semibold text-ink mb-1.5">
              تکرار رمز عبور جدید
            </label>
            <input
              id="account-confirm-password"
              type="password"
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="w-full min-h-[44px] px-3.5 py-2.5 border border-border-strong rounded-xl bg-surface text-ink placeholder:text-ink-muted placeholder:text-end focus:border-accent focus:ring-2 focus:ring-accent/20 transition-colors"
              placeholder="رمز عبور جدید را دوباره وارد کنید"
              dir="ltr"
              required
              minLength={6}
            />
          </div>
          <button
            type="submit"
            disabled={updatePasswordMutation.isPending}
            aria-busy={updatePasswordMutation.isPending}
            className="w-full min-h-[44px] py-2.5 bg-accent text-accent-fg rounded-xl font-bold hover:bg-accent-hover disabled:opacity-50 transition-colors cursor-pointer disabled:cursor-not-allowed"
          >
            {updatePasswordMutation.isPending ? 'در حال تغییر...' : 'تغییر رمز عبور'}
          </button>
        </form>
      </div>

      {/* Sign Out */}
      <div className="surface-card rounded-xl p-6">
        <button
          type="button"
          onClick={handleSignOut}
          className="w-full min-h-[44px] py-2.5 bg-danger-soft text-danger border border-danger/25 rounded-xl font-bold hover:opacity-85 transition-opacity cursor-pointer"
        >
          خروج از حساب
        </button>
      </div>
    </main>
  );
}
