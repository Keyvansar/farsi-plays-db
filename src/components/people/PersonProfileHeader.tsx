import { Link } from 'react-router-dom';
import type { User } from '@supabase/supabase-js';
import {
  Award,
  BadgeCheck,
  BarChart3,
  Calendar,
  ExternalLink,
  GitMerge,
  Globe,
  Link2,
  Mail,
  MapPin,
  Pencil,
  Plus,
  UserCheck,
} from 'lucide-react';
import { getPersonProfilePath } from '../../constants/editionConstants';
import { formatPersianNumber, formatPersianYear } from '../../utils/bilingual';
import type { computeLibraryAnalytics } from '../../utils/libraryAnalytics';
import type { PersonContactStatus, PersonProfile, PersonRole } from '../../types';

export interface PublicReadingSummary {
  userId: string;
  allTime: ReturnType<typeof computeLibraryAnalytics>;
  thisYear: ReturnType<typeof computeLibraryAnalytics>;
}

export interface PersonProfileHeaderProps {
  canonicalPersonName: string;
  resolvedFromAlias: string | null;
  activeRolesLabel: string;
  displayLatinName: string;
  personAliases: string[];
  isLoading: boolean;
  headerStats: string[];
  bioProfile: PersonProfile | null;
  lifespanText: string | null;
  safeWikiUrl: string;
  safeWebsiteUrl: string;
  safeSocialLinks: Array<{ label: string; url: string }>;
  hasBioContent: boolean;
  contactStatus: PersonContactStatus | null;
  user: User | null;
  canModerate: boolean;
  isVerifiedSelfOwner: boolean;
  canEditDirectly: boolean;
  canSuggestProfileEdit: boolean;
  primaryRoleForActions: PersonRole;
  quickSubmitUrl: string;
  advancedSearchUrl: string;
  publicReadingSummary: PublicReadingSummary | null;
  onOpenContactModal: () => void;
  onOpenProfileEdit: (mode: 'direct' | 'suggest') => void;
  onOpenLinkWorkModal: () => void;
  onOpenMergeModal: () => void;
}

export default function PersonProfileHeader({
  canonicalPersonName,
  resolvedFromAlias,
  activeRolesLabel,
  displayLatinName,
  personAliases,
  isLoading,
  headerStats,
  bioProfile,
  lifespanText,
  safeWikiUrl,
  safeWebsiteUrl,
  safeSocialLinks,
  hasBioContent,
  contactStatus,
  user,
  canModerate,
  isVerifiedSelfOwner,
  canEditDirectly,
  canSuggestProfileEdit,
  primaryRoleForActions,
  quickSubmitUrl,
  advancedSearchUrl,
  publicReadingSummary,
  onOpenContactModal,
  onOpenProfileEdit,
  onOpenLinkWorkModal,
  onOpenMergeModal,
}: PersonProfileHeaderProps) {
  return (
    <>
      {/* Alias Resolution Notice */}
      {resolvedFromAlias && (
        <div
          role="status"
          className="px-4 py-2.5 rounded-xl bg-subtle/60 dark:bg-canvas/70 border border-border text-xs text-ink-muted flex flex-wrap items-center justify-between gap-2"
        >
          <span>
            ارجاع‌شده از نام جایگزین «<bdi className="font-semibold text-ink">{resolvedFromAlias}</bdi>» به نام معیار «<bdi className="font-semibold text-ink">{canonicalPersonName}</bdi>».
          </span>
          <Link
            to={getPersonProfilePath(canonicalPersonName)}
            className="inline-flex items-center min-h-[36px] sm:min-h-0 text-accent font-semibold hover:underline"
          >
            نشانی معیار صفحه
          </Link>
        </div>
      )}

      {/* Unified Profile Header + Biography */}
      <section className="surface-card rounded-xl p-4 sm:p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
          <div className="min-w-0 space-y-1.5">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <span className="text-xs font-bold text-accent">
                {activeRolesLabel}
              </span>
              {contactStatus?.is_claimed && (
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-success">
                  <BadgeCheck className="w-4 h-4 shrink-0" strokeWidth={2} aria-hidden="true" />
                  <span>عضو تأییدشده در سامانه</span>
                </span>
              )}
            </div>

            <h1 className="text-2xl sm:text-3xl font-extrabold text-ink min-w-0 break-words">
              <bdi>{canonicalPersonName}</bdi>
            </h1>

            {displayLatinName && (
              <p className="text-sm text-ink-muted break-words" dir="ltr">
                <bdi>{displayLatinName}</bdi>
              </p>
            )}

            {personAliases.length > 0 && (
              <p className="text-xs text-ink-muted leading-relaxed">
                <span className="font-semibold">نام‌های دیگر:</span>{' '}
                <bdi>{personAliases.join(' · ')}</bdi>
              </p>
            )}

            {!isLoading && headerStats.length > 0 && (
              <p className="text-sm font-medium text-ink-muted pt-1 tabular-nums">
                {headerStats.join(' · ')}
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 lg:justify-end">
            {contactStatus?.accepts_contact && !contactStatus.is_self && (
              user?.id ? (
                <button
                  type="button"
                  onClick={onOpenContactModal}
                  className="inline-flex items-center justify-center gap-1.5 w-full sm:w-auto min-h-[44px] sm:min-h-[40px] px-4 py-2 rounded-xl text-xs font-bold bg-accent text-accent-fg hover:bg-accent-hover transition-colors cursor-pointer"
                >
                  <Mail className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                  <span>درخواست تماس</span>
                </button>
              ) : (
                <Link
                  to="/login"
                  className="inline-flex items-center justify-center gap-1.5 w-full sm:w-auto min-h-[44px] sm:min-h-[40px] px-4 py-2 rounded-xl text-xs font-bold bg-accent text-accent-fg hover:bg-accent-hover transition-colors"
                >
                  <Mail className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                  <span>ورود برای درخواست تماس</span>
                </Link>
              )
            )}
            {canEditDirectly && (
              <button
                type="button"
                onClick={() => onOpenProfileEdit('direct')}
                className="inline-flex items-center gap-1.5 min-h-[44px] sm:min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-semibold bg-surface dark:bg-elevated border border-border-strong text-ink hover:bg-subtle transition-colors cursor-pointer"
              >
                <Pencil className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
                <span>
                  {isVerifiedSelfOwner
                    ? 'ویرایش صفحهٔ من'
                    : hasBioContent
                      ? 'ویرایش مشخصات'
                      : 'افزودن مشخصات'}
                </span>
              </button>
            )}
            {canSuggestProfileEdit && (
              <button
                type="button"
                onClick={() => onOpenProfileEdit('suggest')}
                className="inline-flex items-center gap-1.5 min-h-[44px] sm:min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-semibold bg-surface dark:bg-elevated border border-border-strong text-ink hover:bg-subtle transition-colors cursor-pointer"
              >
                <Pencil className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
                <span>پیشنهاد تکمیل مشخصات</span>
              </button>
            )}
            <Link
              to={quickSubmitUrl}
              className="inline-flex items-center gap-1.5 min-h-[44px] sm:min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-semibold bg-surface dark:bg-elevated border border-border-strong text-ink hover:bg-subtle transition-colors"
            >
              <Plus className="w-3.5 h-3.5" strokeWidth={2} aria-hidden="true" />
              <span>ثبت اثر جدید</span>
            </Link>
            <Link
              to={advancedSearchUrl}
              className="inline-flex items-center min-h-[44px] sm:min-h-[40px] px-4 py-2 rounded-xl text-xs font-bold bg-accent-soft text-accent border border-accent/25 dark:border-accent/45 hover:opacity-85 transition-opacity"
            >
              فیلتر پیشرفته روی این آثار
            </Link>
          </div>
        </div>

        {/* Moderator Archival Curation Tools */}
        {canModerate && (
          <div className="pt-3 border-t border-border flex flex-wrap items-center gap-2 text-xs">
            <span className="font-semibold text-ink-muted me-1">ابزارهای نظارت پدیدآورنده:</span>
            <button
              type="button"
              onClick={onOpenLinkWorkModal}
              className="inline-flex items-center gap-1.5 min-h-[44px] sm:min-h-[40px] px-3 py-1.5 rounded-lg border border-border bg-subtle/60 dark:bg-elevated hover:bg-accent-soft hover:border-accent/40 text-ink font-semibold transition-colors cursor-pointer"
            >
              <Link2 className="w-3.5 h-3.5 text-accent" strokeWidth={1.75} aria-hidden="true" />
              <span>الحاق اثر موجود</span>
            </button>
            <button
              type="button"
              onClick={onOpenMergeModal}
              className="inline-flex items-center gap-1.5 min-h-[44px] sm:min-h-[40px] px-3 py-1.5 rounded-lg border border-border bg-subtle/60 dark:bg-elevated hover:bg-accent-soft hover:border-accent/40 text-ink font-semibold transition-colors cursor-pointer"
            >
              <GitMerge className="w-3.5 h-3.5 text-accent" strokeWidth={1.75} aria-hidden="true" />
              <span>تغییر نام / ادغام پدیدآورنده</span>
            </button>
          </div>
        )}

        {/* Biography & Public Info Block */}
        <div className="pt-4 border-t border-border space-y-3">
          {(lifespanText ||
            bioProfile?.nationality ||
            safeWikiUrl !== 'about:blank' ||
            safeWebsiteUrl !== 'about:blank' ||
            safeSocialLinks.length > 0) && (
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-ink-muted">
              {lifespanText && (
                <span className="inline-flex items-center gap-1.5 text-ink font-medium tabular-nums">
                  <Calendar className="w-3.5 h-3.5 text-accent shrink-0" strokeWidth={1.75} aria-hidden="true" />
                  <span>{lifespanText}</span>
                </span>
              )}
              {bioProfile?.nationality && (
                <span className="inline-flex items-center gap-1.5 text-ink font-medium">
                  <MapPin className="w-3.5 h-3.5 text-accent shrink-0" strokeWidth={1.75} aria-hidden="true" />
                  <span>
                    <bdi>{bioProfile.nationality}</bdi>
                  </span>
                </span>
              )}
              {safeWikiUrl !== 'about:blank' && (
                <a
                  href={safeWikiUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-accent hover:underline font-medium"
                >
                  <ExternalLink className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                  <span>ویکی‌پدیا / منبع</span>
                </a>
              )}
              {safeWebsiteUrl !== 'about:blank' && (
                <a
                  href={safeWebsiteUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-accent hover:underline font-medium"
                >
                  <Globe className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                  <span>وب‌سایت رسمی</span>
                </a>
              )}
              {safeSocialLinks.map((item) => (
                <a
                  key={item.url}
                  href={item.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-accent hover:underline font-medium"
                >
                  <ExternalLink className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                  <span><bdi>{item.label}</bdi></span>
                </a>
              ))}
            </div>
          )}

          {bioProfile?.bio ? (
            <p className="text-sm text-ink leading-relaxed max-w-[72ch] whitespace-pre-line min-w-0 [overflow-wrap:anywhere]">
              <bdi>{bioProfile.bio}</bdi>
            </p>
          ) : (
            <p className="text-xs text-ink-muted">
              زندگی‌نامهٔ کوتاه و مشخصات عمومی برای{' '}
              <bdi className="font-semibold text-ink">{canonicalPersonName}</bdi> هنوز تکمیل نشده است.
            </p>
          )}

          {bioProfile?.awards && (
            <div className="pt-1 text-xs text-ink-muted leading-relaxed flex items-start gap-2 max-w-[72ch]">
              <Award className="w-4 h-4 text-accent shrink-0 mt-0.5" strokeWidth={1.75} aria-hidden="true" />
              <span className="min-w-0 [overflow-wrap:anywhere] whitespace-pre-line">
                <strong className="text-ink font-semibold">جوایز و افتخارات:</strong>{' '}
                <bdi>{bioProfile.awards}</bdi>
              </span>
            </div>
          )}

          {user?.id && contactStatus && !contactStatus.is_claimed && (
            <div className="pt-1">
              <Link
                to={`/account?tab=profile&claimPerson=${encodeURIComponent(canonicalPersonName)}&claimRole=${primaryRoleForActions}`}
                className="inline-flex items-center gap-1.5 min-h-[44px] sm:min-h-[36px] text-xs font-medium text-ink-muted hover:text-accent transition-colors"
              >
                <UserCheck className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                <span>این صفحه متعلق به شماست؟ درخواست اتصال حساب کاربری</span>
              </Link>
            </div>
          )}
        </div>
      </section>

      {/* Opt-In Public Member Reading Stats Summary (only when claimed & publicly enabled) */}
      {publicReadingSummary && publicReadingSummary.allTime.totals.playsRead > 0 && (
        <section
          className="surface-card rounded-xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
          aria-label="آمار عمومی مطالعهٔ این عضو"
        >
          <div className="space-y-1 min-w-0">
            <h2 className="text-sm font-bold text-ink flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-accent shrink-0" strokeWidth={1.75} aria-hidden="true" />
              <span>کارنامهٔ مطالعهٔ عضو در سامانه</span>
            </h2>
            <p className="text-xs text-ink-muted tabular-nums">
              <strong className="font-bold text-ink">
                {formatPersianNumber(publicReadingSummary.allTime.totals.playsRead)} نمایشنامه
              </strong>{' '}
              خوانده‌شده
              {publicReadingSummary.allTime.totals.pagesRead > 0 && (
                <> · {formatPersianNumber(publicReadingSummary.allTime.totals.pagesRead)} صفحه</>
              )}
              {publicReadingSummary.thisYear.totals.playsRead > 0 && (
                <>
                  {' '}· امسال ({formatPersianYear(publicReadingSummary.allTime.currentSolarYear)}):{' '}
                  {formatPersianNumber(publicReadingSummary.thisYear.totals.playsRead)} متن
                </>
              )}
              {publicReadingSummary.allTime.topPlaywrights.length > 0 && (
                <>
                  {' '}· پربسامدترین نویسنده:{' '}
                  <bdi className="text-ink font-medium">
                    {publicReadingSummary.allTime.topPlaywrights[0].label}
                  </bdi>
                </>
              )}
            </p>
          </div>

          <Link
            to={`/reader/${publicReadingSummary.userId}`}
            className="w-full sm:w-auto self-start sm:self-center inline-flex items-center justify-center gap-1.5 min-h-[44px] sm:min-h-[40px] px-3.5 py-1.5 rounded-xl bg-accent-soft text-accent border border-accent/25 dark:border-accent/45 hover:opacity-90 text-xs font-bold whitespace-nowrap shrink-0 transition-opacity"
          >
            <span>مشاهدهٔ گزارش کامل مطالعه</span>
            <ExternalLink className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
          </Link>
        </section>
      )}
    </>
  );
}
