import React from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  BadgeCheck,
  BarChart3,
  Lock,
  MapPin,
  RotateCcw,
  User as UserIcon,
} from 'lucide-react';
import { usePublicReadingProfile } from '../../hooks/useUserAccount';
import { usePageMeta } from '../../hooks/usePageMeta';
import LibraryStatsSection from './LibraryStatsSection';
import {
  getPersonProfilePath,
  getPersonRoleLabel,
  getTheaterRoleLabel,
} from '../../constants/editionConstants';
import { extractErrorMessage } from '../../utils/formErrorUtils';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default function PublicReaderProfileView() {
  const { userId } = useParams<{ userId: string }>();
  const validUserId = userId && UUID_RE.test(userId) ? userId : null;

  const { data, isLoading, isError, error, refetch } = usePublicReadingProfile(
    { userId: validUserId },
    Boolean(validUserId)
  );

  const readerName = data?.is_public && data.reader?.display_name ? data.reader.display_name : 'پروفایل مطالعهٔ عضو';

  usePageMeta({
    title: `آمار مطالعهٔ ${readerName}`,
    description: `گزارش عمومی مطالعهٔ نمایشنامه‌ها، نمودار ماهانه و سالانه و نویسندگان خوانده‌شده توسط ${readerName} در بانک اطلاعات نمایشنامه‌های فارسی.`,
  });

  if (!validUserId) {
    return (
      <main className="max-w-3xl mx-auto py-14 text-center space-y-4" dir="rtl">
        <Lock className="w-10 h-10 mx-auto text-ink-muted/60" strokeWidth={1.5} aria-hidden="true" />
        <h1 className="text-xl font-bold text-ink">نشانی پروفایل مطالعه معتبر نیست</h1>
        <p className="text-sm text-ink-muted">
          لطفاً پیوند اشتراک‌گذاری‌شده را بررسی کنید یا به صفحهٔ اصلی کاتالوگ بازگردید.
        </p>
        <Link
          to="/"
          className="inline-flex items-center justify-center min-h-[44px] sm:min-h-[40px] px-4 py-2 rounded-xl bg-accent text-accent-fg text-xs font-bold hover:bg-accent-hover transition-colors"
        >
          بازگشت به کاتالوگ
        </Link>
      </main>
    );
  }

  return (
    <main className="max-w-5xl mx-auto space-y-5" dir="rtl">
      <nav aria-label="مسیر صفحه" className="text-xs text-ink-muted print:hidden">
        <ol className="flex items-center gap-2 flex-wrap">
          <li>
            <Link to="/" className="inline-flex items-center min-h-[44px] sm:min-h-[32px] hover:text-accent transition-colors">
              کاتالوگ
            </Link>
          </li>
          <li aria-hidden="true">/</li>
          <li aria-current="page" className="text-ink font-medium">
            آمار مطالعهٔ عضو
          </li>
        </ol>
      </nav>

      {isLoading ? (
        <div className="space-y-4 animate-pulse" role="status" aria-live="polite">
          <div className="h-32 surface-card rounded-xl" />
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="h-24 surface-card rounded-xl" />
            <div className="h-24 surface-card rounded-xl" />
            <div className="h-24 surface-card rounded-xl" />
            <div className="h-24 surface-card rounded-xl" />
          </div>
          <div className="h-56 surface-card rounded-xl" />
        </div>
      ) : isError ? (
        <div
          role="alert"
          className="surface-card rounded-xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-danger/30 dark:border-danger/45 text-sm text-danger"
        >
          <span>{extractErrorMessage(error, 'خطا در بارگذاری پروفایل مطالعه.')}</span>
          <button
            type="button"
            onClick={() => refetch()}
            className="inline-flex items-center justify-center gap-1.5 min-h-[44px] sm:min-h-[36px] px-3 py-1.5 rounded-lg border border-border-strong bg-surface dark:bg-elevated hover:border-accent text-xs font-semibold text-accent transition-colors cursor-pointer shrink-0 self-start sm:self-auto"
          >
            <RotateCcw className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
            <span>تلاش مجدد</span>
          </button>
        </div>
      ) : !data?.is_public || !data.reader ? (
        <section className="surface-card rounded-xl py-10 sm:py-12 px-5 sm:px-6 text-center space-y-4">
          <Lock className="w-10 h-10 mx-auto text-ink-muted/60" strokeWidth={1.5} aria-hidden="true" />
          <div className="space-y-1.5">
            <h1 className="text-lg font-bold text-ink">این گزارش مطالعه عمومی نیست</h1>
            <p className="text-xs sm:text-sm text-ink-muted max-w-md mx-auto leading-relaxed">
              صاحب این حساب کاربری نمایش عمومی آمار مطالعهٔ خود را فعال نکرده است یا این صفحه در دسترس نیست.
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
            {data?.is_self && (
              <Link
                to="/library?tab=stats"
                className="inline-flex items-center gap-1.5 min-h-[44px] sm:min-h-[40px] px-4 py-2 rounded-xl bg-accent text-accent-fg text-xs font-bold hover:bg-accent-hover transition-colors"
              >
                <BarChart3 className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
                <span>فعال‌سازی در بخش آمار کتابخانهٔ من</span>
              </Link>
            )}
            <Link
              to="/"
              className="inline-flex items-center justify-center min-h-[44px] sm:min-h-[40px] px-4 py-2 rounded-xl border border-border-strong bg-surface dark:bg-elevated text-xs font-semibold text-ink hover:bg-subtle transition-colors"
            >
              بازگشت به کاتالوگ
            </Link>
          </div>
        </section>
      ) : (
        <>
          {/* Public Reader Editorial Header */}
          <section className="surface-card rounded-xl p-4 sm:p-6 space-y-3 print:hidden">
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
              <div className="space-y-1.5 min-w-0">
                <div className="flex flex-wrap items-center gap-2 text-xs text-accent font-semibold">
                  <UserIcon className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                  <span>کارنامهٔ عمومی مطالعهٔ عضو</span>
                </div>
                <h1 className="text-xl sm:text-2xl font-extrabold text-ink break-words [overflow-wrap:anywhere]">
                  <bdi>{data.reader.display_name}</bdi>
                </h1>

                {(data.reader.city || data.reader.theater_roles.length > 0) && (
                  <p className="text-xs text-ink-muted flex flex-wrap items-center gap-x-2 gap-y-1">
                    {data.reader.city && (
                      <span className="inline-flex items-center gap-1 text-ink font-medium">
                        <MapPin className="w-3.5 h-3.5 text-accent shrink-0" strokeWidth={1.75} aria-hidden="true" />
                        <bdi>{data.reader.city}</bdi>
                      </span>
                    )}
                    {data.reader.city && data.reader.theater_roles.length > 0 && (
                      <span aria-hidden="true">·</span>
                    )}
                    {data.reader.theater_roles.length > 0 && (
                      <span>
                        {data.reader.theater_roles.map(getTheaterRoleLabel).join(' · ')}
                      </span>
                    )}
                  </p>
                )}
              </div>

              {data.is_self && (
                <Link
                  to="/library?tab=stats"
                  className="self-start min-h-[44px] sm:min-h-[38px] px-3.5 py-1.5 rounded-xl border border-border-strong bg-surface dark:bg-elevated hover:bg-subtle text-xs font-semibold text-ink inline-flex items-center gap-1.5 transition-colors shrink-0"
                >
                  <BarChart3 className="w-3.5 h-3.5 text-accent" strokeWidth={1.75} aria-hidden="true" />
                  <span>مدیریت در کتابخانهٔ من</span>
                </Link>
              )}
            </div>

            {data.reader.bio && (
              <p className="text-xs sm:text-sm text-ink leading-relaxed max-w-[72ch] whitespace-pre-line min-w-0 [overflow-wrap:anywhere]">
                <bdi>{data.reader.bio}</bdi>
              </p>
            )}

            {data.reader.claimed_persons.length > 0 && (
              <div className="pt-2 border-t border-border flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
                <span className="inline-flex items-center gap-1 font-semibold text-success">
                  <BadgeCheck className="w-3.5 h-3.5 shrink-0" strokeWidth={2} aria-hidden="true" />
                  <span>صفحهٔ تأییدشده در کاتالوگ:</span>
                </span>
                {data.reader.claimed_persons.map((cp) => (
                  <Link
                    key={`${cp.role}-${cp.person_name}`}
                    to={getPersonProfilePath(cp.person_name)}
                    className="inline-flex items-center min-h-[44px] sm:min-h-0 font-semibold text-accent hover:underline"
                  >
                    <bdi>{cp.person_name}</bdi> ({getPersonRoleLabel(cp.role)})
                  </Link>
                ))}
              </div>
            )}
          </section>

          <LibraryStatsSection
            mode="public"
            ownerDisplayName={data.reader.display_name}
            entries={data.entries || []}
            goals={data.goals || []}
          />
        </>
      )}
    </main>
  );
}
