import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { Check, Copy, ExternalLink, Globe, Lock } from 'lucide-react';
import { toast } from 'sonner';
import { upsertUserProfile } from './accountActions';
import { invalidateAccountQueries } from '../../utils/cacheInvalidation';
import { extractErrorMessage } from '../../utils/formErrorUtils';

export interface LibraryPrivacyCardProps {
  userId: string;
  isPublicEnabled: boolean;
}

export default function LibraryPrivacyCard({
  userId,
  isPublicEnabled,
}: LibraryPrivacyCardProps) {
  const queryClient = useQueryClient();
  const [savingPrivacy, setSavingPrivacy] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  const publicProfilePath = `/reader/${userId}`;

  const handleTogglePublicStats = async () => {
    if (savingPrivacy) return;
    const nextValue = !isPublicEnabled;
    setSavingPrivacy(true);
    try {
      await upsertUserProfile({
        user_id: userId,
        show_reading_stats_publicly: nextValue,
      });
      invalidateAccountQueries(queryClient);
      toast.success(
        nextValue
          ? 'نمایش عمومی آمار مطالعه فعال شد.'
          : 'آمار مطالعهٔ شما دوباره خصوصی شد.'
      );
    } catch (err) {
      toast.error(extractErrorMessage(err, 'خطا در تغییر تنظیم حریم خصوصی'));
    } finally {
      setSavingPrivacy(false);
    }
  };

  const handleCopyPublicLink = async () => {
    const fullUrl =
      typeof window !== 'undefined'
        ? `${window.location.origin}${publicProfilePath}`
        : publicProfilePath;
    try {
      await navigator.clipboard.writeText(fullUrl);
      setCopiedLink(true);
      toast.success('پیوند صفحهٔ عمومی آمار مطالعه کپی شد.');
      setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      toast.error('امکان کپی خودکار پیوند وجود نداشت.');
    }
  };

  return (
    <section
      className="surface-card rounded-xl p-4 sm:p-5 space-y-3 print:hidden"
      aria-labelledby="reading-privacy-heading"
    >
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
        <div className="space-y-1 min-w-0">
          <h3 id="reading-privacy-heading" className="text-sm font-bold text-ink flex items-center gap-2">
            {isPublicEnabled ? (
              <Globe className="w-4 h-4 text-success shrink-0" strokeWidth={1.75} aria-hidden="true" />
            ) : (
              <Lock className="w-4 h-4 text-ink-muted shrink-0" strokeWidth={1.75} aria-hidden="true" />
            )}
            <span>نمایش عمومی آمار مطالعه در پروفایل عضو</span>
          </h3>
          <p className="text-xs text-ink-muted leading-relaxed">
            در حالت فعال، خلاصهٔ آمار مطالعه، نمودار ماهانه و فهرست عناوین خوانده‌شده در صفحهٔ پروفایل عمومی شما (و در صورت اتصال حساب به صفحهٔ پدیدآورنده، در همان صفحه) نمایش داده می‌شود.{' '}
            <strong className="font-semibold text-ink">
              یادداشت‌های شخصی، متون رهاشده، وضعیت مالکیت و فهرست‌های خصوصی هرگز عمومی نمی‌شوند.
            </strong>
          </p>
        </div>

        <button
          type="button"
          role="switch"
          aria-checked={isPublicEnabled}
          disabled={savingPrivacy}
          onClick={handleTogglePublicStats}
          className={`min-h-[44px] sm:min-h-[40px] px-4 py-2 rounded-xl border text-xs font-bold whitespace-nowrap shrink-0 transition-colors cursor-pointer disabled:opacity-50 ${
            isPublicEnabled
              ? 'bg-success-soft text-success border-success/35 dark:border-success/50'
              : 'bg-subtle dark:bg-elevated text-ink border-border-strong hover:border-accent'
          }`}
        >
          {savingPrivacy
            ? 'در حال ذخیره...'
            : isPublicEnabled
              ? 'عمومی (فعال)'
              : 'خصوصی (غیرفعال)'}
        </button>
      </div>

      {isPublicEnabled && (
        <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-border">
          <p className="text-xs text-ink-muted">
            صفحهٔ عمومی آمار مطالعهٔ شما آمادهٔ اشتراک‌گذاری است.
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleCopyPublicLink}
              className="min-h-[44px] sm:min-h-[36px] px-3 py-1.5 rounded-lg border border-border-strong bg-surface dark:bg-elevated hover:bg-subtle text-xs font-semibold text-ink inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              {copiedLink ? (
                <Check className="w-3.5 h-3.5 text-success" strokeWidth={2} aria-hidden="true" />
              ) : (
                <Copy className="w-3.5 h-3.5 text-accent" strokeWidth={1.75} aria-hidden="true" />
              )}
              <span>{copiedLink ? 'کپی شد' : 'کپی پیوند عمومی'}</span>
            </button>
            <Link
              to={publicProfilePath}
              className="min-h-[44px] sm:min-h-[36px] px-3 py-1.5 rounded-lg bg-accent-soft text-accent hover:opacity-90 text-xs font-semibold inline-flex items-center gap-1.5 transition-opacity"
            >
              <span>مشاهدهٔ نمای عمومی</span>
              <ExternalLink className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
            </Link>
          </div>
        </div>
      )}
    </section>
  );
}
