import React from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowUpLeft,
  BadgeCheck,
  BookmarkCheck,
  FileText,
  Library,
  Mail,
  MapPin,
} from 'lucide-react';
import {
  getLendingStatusLabel,
  getPersonProfilePath,
  getPersonRoleLabel,
  getReadingStatusLabel,
  getTheaterRoleLabel,
  ROLE_LABELS,
} from '../../constants/editionConstants';
import { formatPersianNumber } from '../../utils/bilingual';
import { formatSafePersianLocaleDate } from '../../utils/jalaliDate';
import { joinNamesFromArray } from '../../utils/textUtils';
import type {
  AccountOverviewResponse,
  PersonProfileClaim,
  UserLibraryEntry,
} from '../../types';

export type AccountTabId =
  | 'overview'
  | 'library'
  | 'contacts'
  | 'searches'
  | 'contributions'
  | 'profile'
  | 'settings';

interface AccountOverviewSectionProps {
  user: {
    email?: string;
    created_at?: string;
    user_metadata?: { display_name?: string; full_name?: string };
  };
  userRole: string;
  roleLoading: boolean;
  overview: AccountOverviewResponse | null;
  recentLibraryEntries: UserLibraryEntry[];
  approvedClaims: PersonProfileClaim[];
  onNavigateTab: (tab: AccountTabId) => void;
}

export default function AccountOverviewSection({
  user,
  userRole,
  roleLoading,
  overview,
  recentLibraryEntries,
  approvedClaims,
  onNavigateTab,
}: AccountOverviewSectionProps) {
  const profile = overview?.profile;
  const metaDisplayName =
    typeof user.user_metadata?.display_name === 'string'
      ? user.user_metadata.display_name.trim()
      : '';
  const metaFullName =
    typeof user.user_metadata?.full_name === 'string'
      ? user.user_metadata.full_name.trim()
      : '';
  const displayName =
    profile?.display_name?.trim() ||
    metaDisplayName ||
    metaFullName ||
    user.email?.split('@')[0] ||
    'کاربر';

  const roleLabelMap = ROLE_LABELS as Record<string, string>;
  const theaterRoles = (profile?.theater_roles || [])
    .map((r) => getTheaterRoleLabel(r))
    .filter(Boolean);

  const libStats = overview?.library || {
    total: 0,
    owned: 0,
    want_to_read: 0,
    reading: 0,
    read: 0,
    dropped: 0,
    lists_count: 0,
  };
  const contribStats = overview?.contributions || {
    submissions_total: 0,
    submissions_approved: 0,
    submissions_pending: 0,
    submissions_rejected: 0,
    staged_plays: 0,
    direct_edits: 0,
  };
  const contactStats = overview?.contacts || {
    pending_incoming: 0,
    outgoing_total: 0,
  };

  return (
    <div className="space-y-6">
      {/* Identity Header Card */}
      <section className="surface-card rounded-xl p-6 space-y-4" aria-labelledby="overview-identity-heading">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1.5 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 id="overview-identity-heading" className="text-xl font-bold text-ink">
                <bdi>{displayName}</bdi>
              </h2>
              {approvedClaims.length > 0 && (
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-accent">
                  <BadgeCheck className="w-4 h-4 shrink-0" strokeWidth={2} aria-hidden="true" />
                  <span>عضو تأییدشده</span>
                </span>
              )}
            </div>

            <div className="text-xs text-ink-muted tabular-nums flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-x-2 gap-y-1 min-w-0">
              {user.email && (
                <span dir="ltr" className="break-all text-start">
                  <bdi>{user.email}</bdi>
                </span>
              )}
              {user.email && <span aria-hidden="true" className="hidden sm:inline text-border-strong">·</span>}
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <span className="text-accent font-medium">
                  {roleLoading ? 'در حال بررسی…' : roleLabelMap[userRole] || userRole}
                </span>
                {user.created_at && (
                  <>
                    <span aria-hidden="true" className="text-border-strong">·</span>
                    <span>عضویت از {formatSafePersianLocaleDate(user.created_at)}</span>
                  </>
                )}
                {profile?.city && (
                  <>
                    <span aria-hidden="true" className="text-border-strong">·</span>
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="w-3 h-3" strokeWidth={1.75} aria-hidden="true" />
                      <span>{profile.city}</span>
                    </span>
                  </>
                )}
              </div>
            </div>

            {theaterRoles.length > 0 && (
              <p className="text-xs text-ink pt-0.5">
                <span className="text-ink-muted me-1.5">نقش تئاتری:</span>
                <span>{theaterRoles.join(' · ')}</span>
              </p>
            )}

            {profile?.bio && (
              <p className="text-sm text-ink-muted leading-relaxed pt-1 max-w-2xl whitespace-pre-line min-w-0 [overflow-wrap:anywhere]">
                {profile.bio}
              </p>
            )}
          </div>

          <button
            type="button"
            onClick={() => onNavigateTab('profile')}
            className="min-h-[36px] px-3.5 py-1.5 rounded-lg border border-border-strong bg-surface hover:border-accent hover:text-accent text-xs font-semibold text-ink transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            ویرایش پروفایل
          </button>
        </div>

        {approvedClaims.length > 0 && (
          <div className="pt-3 border-t border-border flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs">
            <span className="text-ink-muted font-medium">صفحه‌های متصل‌شده به حساب شما:</span>
            {approvedClaims.map((claim) => (
              <Link
                key={claim.id}
                to={getPersonProfilePath(claim.person_name)}
                className="font-semibold text-accent hover:underline inline-flex items-center gap-1"
              >
                <bdi>{claim.person_name}</bdi>
                <span className="text-ink-muted font-normal">
                  ({getPersonRoleLabel(claim.role)})
                </span>
              </Link>
            ))}
          </div>
        )}
      </section>

      {/* 4-Column KPI Strip */}
      <section aria-label="خلاصهٔ آمار حساب کاربری" className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <button
          type="button"
          onClick={() => onNavigateTab('library')}
          className="surface-card rounded-xl p-4 text-start hover:border-accent transition-colors cursor-pointer group"
        >
          <div className="flex items-center justify-between text-ink-muted mb-2">
            <Library className="w-4 h-4 text-accent" strokeWidth={1.75} aria-hidden="true" />
            <ArrowUpLeft className="w-3.5 h-3.5 opacity-0 group-hover:opacity-100 transition-opacity text-accent" strokeWidth={1.75} aria-hidden="true" />
          </div>
          <p className="text-xl sm:text-2xl font-bold text-ink tabular-nums min-w-0 break-words">
            {formatPersianNumber(libStats.total)}
          </p>
          <p className="text-xs font-semibold text-ink mt-0.5">کتابخانهٔ من</p>
          <p className="text-xs text-ink-muted mt-1 tabular-nums">
            {formatPersianNumber(libStats.owned)} دارم · {formatPersianNumber(libStats.read)} خوانده‌ام
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigateTab('contacts')}
          className="surface-card rounded-xl p-4 text-start hover:border-accent transition-colors cursor-pointer group"
        >
          <div className="flex items-center justify-between text-ink-muted mb-2">
            <Mail className="w-4 h-4 text-accent" strokeWidth={1.75} aria-hidden="true" />
            <ArrowUpLeft className="w-3.5 h-3.5 opacity-0 group-hover:opacity-100 transition-opacity text-accent" strokeWidth={1.75} aria-hidden="true" />
          </div>
          <p className="text-xl sm:text-2xl font-bold text-ink tabular-nums min-w-0 break-words">
            {formatPersianNumber(contactStats.pending_incoming + contactStats.outgoing_total)}
          </p>
          <p className="text-xs font-semibold text-ink mt-0.5">درخواست‌های تماس و امانت</p>
          <p className="text-xs text-ink-muted mt-1 tabular-nums">
            {contactStats.pending_incoming > 0
              ? `${formatPersianNumber(contactStats.pending_incoming)} دریافتی جدید`
              : `${formatPersianNumber(contactStats.outgoing_total)} ارسالی`}
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigateTab('searches')}
          className="surface-card rounded-xl p-4 text-start hover:border-accent transition-colors cursor-pointer group"
        >
          <div className="flex items-center justify-between text-ink-muted mb-2">
            <BookmarkCheck className="w-4 h-4 text-accent" strokeWidth={1.75} aria-hidden="true" />
            <ArrowUpLeft className="w-3.5 h-3.5 opacity-0 group-hover:opacity-100 transition-opacity text-accent" strokeWidth={1.75} aria-hidden="true" />
          </div>
          <p className="text-xl sm:text-2xl font-bold text-ink tabular-nums min-w-0 break-words">
            {formatPersianNumber(overview?.saved_searches_count || 0)}
          </p>
          <p className="text-xs font-semibold text-ink mt-0.5">جست‌وجوهای ذخیره‌شده</p>
          <p className="text-xs text-ink-muted mt-1">دسترسی سریع با یک کلیک</p>
        </button>

        <button
          type="button"
          onClick={() => onNavigateTab('contributions')}
          className="surface-card rounded-xl p-4 text-start hover:border-accent transition-colors cursor-pointer group"
        >
          <div className="flex items-center justify-between text-ink-muted mb-2">
            <FileText className="w-4 h-4 text-accent" strokeWidth={1.75} aria-hidden="true" />
            <ArrowUpLeft className="w-3.5 h-3.5 opacity-0 group-hover:opacity-100 transition-opacity text-accent" strokeWidth={1.75} aria-hidden="true" />
          </div>
          <p className="text-xl sm:text-2xl font-bold text-ink tabular-nums min-w-0 break-words">
            {formatPersianNumber(contribStats.submissions_total + contribStats.direct_edits)}
          </p>
          <p className="text-xs font-semibold text-ink mt-0.5">مشارکت‌ها و ویرایش‌ها</p>
          <p className="text-xs text-ink-muted mt-1 tabular-nums">
            {formatPersianNumber(contribStats.submissions_approved)} تأییدشده ·{' '}
            {formatPersianNumber(contribStats.submissions_pending)} در انتظار
          </p>
        </button>
      </section>

      {/* Recent Library Activity */}
      <section className="surface-card rounded-xl p-6 space-y-4" aria-labelledby="recent-library-heading">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h3 id="recent-library-heading" className="text-base font-bold text-ink">
              آخرین نمایشنامه‌های کتابخانهٔ شما
            </h3>
            <p className="text-xs text-ink-muted mt-0.5">
              مرور سریع آخرین آثاری که نشان‌گذاری یا به‌روزرسانی کرده‌اید.
            </p>
          </div>
          <Link
            to="/library"
            className="text-xs font-semibold text-accent hover:underline whitespace-nowrap shrink-0"
          >
            ورود به فضای کتابخانه
          </Link>
        </div>

        {recentLibraryEntries.length === 0 ? (
          <div className="py-6 text-center space-y-2">
            <p className="text-sm text-ink-muted">کتابخانهٔ شخصی شما هنوز خالی است.</p>
            <Link
              to="/"
              className="inline-block text-xs font-semibold text-accent hover:underline"
            >
              جست‌وجو در پایگاه و افزودن نخستین اثر
            </Link>
          </div>
        ) : (
          <ul className="divide-y divide-border">
            {recentLibraryEntries.slice(0, 5).map((entry) => {
              const statusLabel = entry.reading_status
                ? getReadingStatusLabel(entry.reading_status)
                : null;
              const lendingLabel =
                entry.is_owned && entry.lending_status && entry.lending_status !== 'private'
                  ? getLendingStatusLabel(entry.lending_status)
                  : null;
              return (
                <li
                  key={entry.edition_id}
                  className="py-3 first:pt-1 last:pb-1 flex flex-wrap items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <Link
                      to={`/play/${entry.edition_id}`}
                      className="text-sm font-bold text-ink hover:text-accent transition-colors"
                    >
                      <bdi>{entry.title_fa}</bdi>
                    </Link>
                    <p className="text-xs text-ink-muted mt-0.5">
                      {[
                        entry.playwright_fa?.length ? joinNamesFromArray(entry.playwright_fa) : null,
                        entry.publisher || null,
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </p>
                  </div>

                  <p className="text-xs font-medium text-ink-muted tabular-nums shrink-0">
                    {[entry.is_owned ? 'دارم' : null, lendingLabel, statusLabel]
                      .filter(Boolean)
                      .join(' · ')}
                  </p>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
