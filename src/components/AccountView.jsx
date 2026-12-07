import React, { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '../lib/supabase';
import { normalizeFarsi } from '../utils/textUtils';
import { useUserRole, USER_ROLE_QUERY_KEY } from '../hooks/useUserRole';
import { ROLE_LABELS } from '../constants/editionConstants';
import { toast } from 'sonner';

export default function AccountView({ user }) {
  const queryClient = useQueryClient();

  // Local form state
  const [displayName, setDisplayName] = useState(user?.user_metadata?.display_name || '');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const { role: userRole } = useUserRole(user);

  // 🆕 Name update mutation
  const updateNameMutation = useMutation({
    mutationFn: async (normalizedName) => {
      const { error } = await supabase.auth.updateUser({
        data: { display_name: normalizedName }
      });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success('نام با موفقیت به‌روزرسانی شد.');
      // Refresh the auth session to get updated metadata
      supabase.auth.getSession().then(({ data: { session } }) => {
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

  // 🆕 Password update mutation
  const updatePasswordMutation = useMutation({
    mutationFn: async (password) => {
      const { error } = await supabase.auth.updateUser({
        password: password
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

  const handleUpdateName = async (e) => {
    e.preventDefault();

    const normalizedName = normalizeFarsi(displayName);
    if (normalizedName.length < 3) {
      toast.error('نام باید حداقل ۳ کاراکتر باشد.');
      return;
    }

    updateNameMutation.mutate(normalizedName);
  };

  const handleUpdatePassword = async (e) => {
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

  return (
    <div className="max-w-2xl mx-auto space-y-6" dir="rtl">
      <h2 className="text-2xl font-bold text-ink">حساب کاربری</h2>

      {/* Profile Info Card */}
      <div className="bg-surface rounded-xl shadow-sm border border-border p-6">
        <h3 className="text-lg font-bold text-ink mb-4">اطلاعات حساب</h3>

        <div className="space-y-3 text-sm">
          <div className="flex justify-between py-2 border-b border-border">
            <span className="text-ink-muted">ایمیل:</span>
            <span className="font-medium" dir="ltr">{user?.email}</span>
          </div>
          <div className="flex justify-between py-2 border-b border-border">
            <span className="text-ink-muted">نقش:</span>
            <span className="font-medium text-accent">{ROLE_LABELS[userRole] || userRole}</span>
          </div>
          <div className="flex justify-between py-2">
            <span className="text-ink-muted">عضویت از:</span>
            <span className="font-medium">
              {user?.created_at ? new Date(user.created_at).toLocaleDateString('fa-IR') : '—'}
            </span>
          </div>
        </div>
      </div>

      {/* Display Name Update */}
      <div className="bg-surface rounded-xl shadow-sm border border-border p-6">
        <h3 className="text-lg font-bold text-ink mb-4">تغییر نام نمایشی</h3>

        <form onSubmit={handleUpdateName} className="space-y-4">
          <div>
            <label htmlFor="account-display-name" className="block text-sm font-semibold text-ink mb-1.5">
              نام و نام خانوادگی
            </label>
            <input
              id="account-display-name"
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full px-4 py-3 border-2 border-border-strong rounded-xl focus:border-accent focus:ring-0"
              placeholder="مثال: بهرام بیضایی"
            />
          </div>
          <button
            type="submit"
            disabled={updateNameMutation.isPending}
            className="w-full py-3 bg-accent text-accent-fg rounded-xl font-bold hover:bg-accent-hover disabled:opacity-50 transition-colors"
          >
            {updateNameMutation.isPending ? 'در حال ذخیره...' : 'ذخیره نام'}
          </button>
        </form>
      </div>

      {/* Password Change */}
      <div className="bg-surface rounded-xl shadow-sm border border-border p-6">
        <h3 className="text-lg font-bold text-ink mb-4">تغییر رمز عبور</h3>

        <form onSubmit={handleUpdatePassword} className="space-y-4">
          <div>
            <label htmlFor="account-new-password" className="block text-sm font-semibold text-ink mb-1.5">
              رمز عبور جدید
            </label>
            <input
              id="account-new-password"
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="w-full px-4 py-3 border-2 border-border-strong rounded-xl focus:border-accent focus:ring-0"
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
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="w-full px-4 py-3 border-2 border-border-strong rounded-xl focus:border-accent focus:ring-0"
              placeholder="رمز عبور جدید را دوباره وارد کنید"
              dir="ltr"
              required
              minLength={6}
            />
          </div>
          <button
            type="submit"
            disabled={updatePasswordMutation.isPending}
            className="w-full py-3 bg-accent text-accent-fg rounded-xl font-bold hover:bg-accent-hover disabled:opacity-50 transition-colors"
          >
            {updatePasswordMutation.isPending ? 'در حال تغییر...' : 'تغییر رمز عبور'}
          </button>
        </form>
      </div>

      {/* Sign Out */}
      <div className="bg-surface rounded-xl shadow-sm border border-border p-6">
        <button
          type="button"
          onClick={handleSignOut}
          className="w-full py-3 bg-danger-soft text-danger border border-border rounded-xl font-bold hover:bg-danger-soft transition-colors cursor-pointer"
        >
          خروج از حساب
        </button>
      </div>
    </div>
  );
}