import React, { Suspense, lazy, useState } from 'react';
import { Link, useInRouterContext } from 'react-router-dom';
import { ExternalLink, FileText, Loader2, Mail, RefreshCw, ScrollText, ShieldCheck } from 'lucide-react';
import { useEditionContactStatus } from '../../hooks/useUserAccount';
import { useSignedScriptSampleUrl } from '../../hooks/useSignedScriptSampleUrl';
import { formatPersianNumber } from '../../utils/bilingual';
import { joinNamesFromArray } from '../../utils/textUtils';
import type { ContactSubjectType, Edition, PersonRole } from '../../types';

const ContactRequestModal = lazy(() => import('../account/ContactRequestModal'));

interface PlayScriptAndContactSectionProps {
  edition: Edition;
  user?: { id?: string; email?: string; email_confirmed_at?: string | null } | null;
}

export default function PlayScriptAndContactSection({
  edition,
  user = null,
}: PlayScriptAndContactSectionProps) {
  const inRouter = useInRouterContext();
  const [contactModalSubject, setContactModalSubject] = useState<ContactSubjectType | null>(null);

  const {
    hasSample,
    signedUrl: sampleUrl,
    isLoading: isSampleLoading,
    isError: isSampleError,
    refetch: refetchSampleUrl,
  } = useSignedScriptSampleUrl(edition.id, edition.script_sample_path);
  const { data: contactStatus } = useEditionContactStatus(edition.id, Boolean(edition.id));

  const showContactBox = Boolean(contactStatus?.can_contact);
  if (!hasSample && !showContactBox) {
    return null;
  }

  const targetPersonName =
    contactStatus?.person_name ||
    joinNamesFromArray(edition.works?.playwright_fa || []) ||
    'صاحب اثر';
  const targetPersonRole: PersonRole = contactStatus?.person_role || 'playwright';
  const isEmailConfirmed = Boolean(user?.id && user?.email_confirmed_at);

  return (
    <section className="pt-4 border-t border-border space-y-4">
      {/* PDF Script Sample Card */}
      {hasSample && (
        <div className="p-4 rounded-xl border border-border bg-subtle/55 dark:bg-canvas/60 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
            <div className="min-w-0 space-y-1">
              <h3 className="text-sm font-bold text-ink flex flex-wrap items-center gap-x-2 gap-y-0.5">
                <FileText className="w-4 h-4 text-accent shrink-0" strokeWidth={1.75} aria-hidden="true" />
                <span>نمونهٔ متن نمایشنامه (PDF)</span>
                {edition.script_sample_page_count ? (
                  <span className="text-xs font-medium text-ink-muted tabular-nums">
                    · {formatPersianNumber(edition.script_sample_page_count)} صفحه
                  </span>
                ) : null}
              </h3>
              {edition.script_sample_note && (
                <p className="text-xs text-ink-muted leading-relaxed">
                  <bdi>{edition.script_sample_note}</bdi>
                </p>
              )}
            </div>

            {sampleUrl ? (
              <a
                href={sampleUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 min-h-[44px] sm:min-h-[40px] px-4 py-2 rounded-xl bg-accent text-accent-fg hover:bg-accent-hover text-xs font-bold transition-colors shrink-0"
              >
                <ExternalLink className="w-3.5 h-3.5 shrink-0" strokeWidth={2} aria-hidden="true" />
                <span>مشاهده / دریافت نمونهٔ PDF</span>
              </a>
            ) : isSampleError ? (
              <button
                type="button"
                onClick={() => {
                  void refetchSampleUrl();
                }}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 min-h-[44px] sm:min-h-[40px] px-4 py-2 rounded-xl border border-border-strong bg-surface dark:bg-elevated hover:border-accent hover:text-accent text-ink text-xs font-semibold transition-colors shrink-0 cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                <span>تلاش مجدد برای دریافت لینک PDF</span>
              </button>
            ) : (
              <span
                role="status"
                className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 min-h-[44px] sm:min-h-[40px] px-4 py-2 rounded-xl bg-surface dark:bg-elevated border border-border text-ink-muted text-xs font-semibold shrink-0"
              >
                <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" strokeWidth={2} aria-hidden="true" />
                <span>{isSampleLoading ? 'در حال آماده‌سازی لینک امن…' : 'نمونهٔ PDF'}</span>
              </span>
            )}
          </div>
        </div>
      )}

      {/* Privacy-Preserving Contact Relay Card */}
      {showContactBox && contactStatus && (
        <div className="p-4 rounded-xl border border-accent/25 dark:border-accent/45 bg-accent-soft/50 dark:bg-accent-soft/85 space-y-3">
          <div className="space-y-1.5">
            <h3 className="text-sm font-bold text-ink flex items-center gap-2">
              <Mail className="w-4 h-4 text-accent shrink-0" strokeWidth={1.75} aria-hidden="true" />
              <span>ارتباط امن با نمایشنامه‌نویس / صاحب اثر</span>
            </h3>
            <p className="text-xs text-ink-muted leading-relaxed">
              {contactStatus.is_self ? (
                <>
                  این نمایشنامه به حساب کاربری شما متصل است. درخواست‌های دریافتی در بخش پیام‌های حساب کاربری نمایش داده می‌شوند
                  {inRouter ? (
                    <>
                      {' '}
                      —{' '}
                      <Link
                        to="/account?tab=contacts"
                        className="text-accent font-semibold hover:underline underline-offset-4"
                      >
                        مشاهدهٔ پیام‌ها
                      </Link>
                    </>
                  ) : null}
                  .
                </>
              ) : (
                <>
                  برای دریافت متن کامل، گفت‌وگو دربارهٔ حقوق اجرا یا همکاری هنری می‌توانید به‌صورت مستقیم برای{' '}
                  <strong className="text-ink">
                    <bdi>{targetPersonName}</bdi>
                  </strong>{' '}
                  درخواست ارسال کنید.
                </>
              )}
            </p>
            {contactStatus.contact_guidance && !contactStatus.is_self && (
              <p className="text-xs text-ink bg-surface/90 dark:bg-canvas/65 border border-border rounded-lg px-3 py-2 leading-relaxed">
                <bdi>{contactStatus.contact_guidance}</bdi>
              </p>
            )}
          </div>

          {!contactStatus.is_self && (
            <>
              {isEmailConfirmed ? (
                <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => setContactModalSubject('read_script')}
                    className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 min-h-[44px] sm:min-h-[40px] px-4 py-2 rounded-xl bg-accent text-accent-fg hover:bg-accent-hover text-xs font-bold transition-colors cursor-pointer"
                  >
                    <ScrollText className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                    <span>درخواست مطالعهٔ متن</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setContactModalSubject('stage_rights')}
                    className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 min-h-[44px] sm:min-h-[40px] px-4 py-2 rounded-xl border border-border-strong bg-surface dark:bg-elevated hover:border-accent hover:text-accent text-ink text-xs font-semibold transition-colors cursor-pointer"
                  >
                    <Mail className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                    <span>درخواست مجوز اجرا / تماس</span>
                  </button>
                </div>
              ) : user?.id ? (
                <p className="text-xs text-warning font-medium bg-warning-soft/75 dark:bg-warning-soft/90 border border-warning/30 dark:border-warning/45 rounded-lg px-3 py-2 leading-relaxed">
                  برای ارسال درخواست مطالعهٔ متن یا مجوز اجرا، ابتدا نشانی ایمیل حساب کاربری خود را تأیید کنید.
                </p>
              ) : inRouter ? (
                <div>
                  <Link
                    to="/login"
                    className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 min-h-[44px] sm:min-h-[40px] px-4 py-2 rounded-xl bg-accent text-accent-fg hover:bg-accent-hover text-xs font-bold transition-colors"
                  >
                    <Mail className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                    <span>ورود برای درخواست مطالعهٔ متن یا مجوز اجرا</span>
                  </Link>
                </div>
              ) : null}

              <p className="text-xs text-ink-muted flex items-start sm:items-center gap-1.5 leading-relaxed">
                <ShieldCheck className="w-3.5 h-3.5 text-success shrink-0 mt-0.5 sm:mt-0" strokeWidth={1.75} aria-hidden="true" />
                <span>نشانی ایمیل نویسنده هرگز نمایش داده نمی‌شود؛ پیام از طریق سامانهٔ امن به ایشان منتقل می‌شود.</span>
              </p>
            </>
          )}
        </div>
      )}

      <Suspense fallback={null}>
        {contactModalSubject && contactStatus && (
          <ContactRequestModal
            personName={targetPersonName}
            personRole={targetPersonRole}
            contactGuidance={contactStatus.contact_guidance}
            editionId={edition.id}
            editionTitle={edition.title_fa}
            defaultSubjectType={contactModalSubject}
            defaultRequesterEmail={user?.email || ''}
            onClose={() => setContactModalSubject(null)}
          />
        )}
      </Suspense>
    </section>
  );
}
