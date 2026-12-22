import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BookCheck,
  CheckCircle2,
  FileText,
  MailCheck,
  Send,
  Shield,
  Theater,
} from 'lucide-react';
import { formatPersianNumber, formatPersianYear } from '../../../utils/bilingual';
import { joinNamesFromArray } from '../../../utils/textUtils';
import type { GuideStageProps } from './types';

type PhaseTab = 0 | 1 | 2;

const PHASE_TABS: Array<{ id: PhaseTab; code: string; label: string }> = [
  { id: 0, code: 'فاز ۱', label: 'چاپی و کتاب' },
  { id: 1, code: 'فاز ۲', label: 'اجراشدهٔ چاپ‌نشده' },
  { id: 2, code: 'فاز ۳', label: 'اجرا‌نشده و PDF' },
];

export default function ContributeGuideStage({
  stepIndex,
  resetCounter,
  onUserInteract,
  catalogData,
}: GuideStageProps) {
  const [activePhase, setActivePhase] = useState<PhaseTab>(
    Math.min(2, Math.max(0, stepIndex)) as PhaseTab
  );
  const [relaySent, setRelaySent] = useState(false);
  const [suggestionSent, setSuggestionSent] = useState(false);

  const phase1Play = catalogData.phase1Play;
  const phase2Play = catalogData.phase2Play;
  const phase3Play = catalogData.phase3Play;

  const phase1Author = joinNamesFromArray(phase1Play?.works?.playwright_fa);
  const phase1Translator = joinNamesFromArray(phase1Play?.translator_fa);
  const phase1PubLine = [
    phase1Translator ? `ترجمهٔ ${phase1Translator}` : null,
    phase1Play?.publisher || null,
    phase1Play?.publication_year_solar ? formatPersianYear(phase1Play.publication_year_solar) : null,
  ]
    .filter(Boolean)
    .join(' · ');

  const phase2Prod = phase2Play?.productions?.[0] ?? null;
  const phase2Directors = joinNamesFromArray(phase2Prod?.director_fa);
  const phase2Author = joinNamesFromArray(phase2Play?.works?.playwright_fa);

  const phase3Author = joinNamesFromArray(phase3Play?.works?.playwright_fa);

  return (
    <div key={`contribute-${activePhase}-${resetCounter}`} className="guide-stage-enter space-y-3.5">
      {/* Interactive 3-Phase Selector */}
      <div className="grid grid-cols-3 gap-1.5">
        {PHASE_TABS.map((phase) => {
          const active = activePhase === phase.id;
          return (
            <button
              key={phase.code}
              type="button"
              aria-pressed={active}
              onClick={() => {
                onUserInteract();
                setActivePhase(phase.id);
              }}
              className={`min-h-[42px] px-2.5 py-2 rounded-xl border text-xs transition-colors cursor-pointer text-center ${
                active
                  ? 'border-accent bg-accent text-accent-fg font-bold'
                  : 'border-border bg-surface dark:bg-elevated/85 text-ink-muted hover:border-border-strong hover:text-ink'
              }`}
            >
              <span className="block text-[11px] opacity-85">{phase.code}</span>
              <span className="block mt-0.5 leading-4">{phase.label}</span>
            </button>
          );
        })}
      </div>

      {/* Phase 1: Real Published Play Record + Edit Suggestion */}
      {activePhase === 0 && (
        <div className="guide-item-enter surface-card rounded-xl dark:bg-elevated/90 p-4 space-y-3">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2">
              <BookCheck className="w-4 h-4 text-accent shrink-0" strokeWidth={1.8} aria-hidden="true" />
              <span className="text-xs font-bold text-ink">ثبت نسخهٔ چاپی یا پیشنهاد اصلاح رکورد</span>
            </div>
            <span className="text-[11px] text-ink-muted">بازبینی توسط ویراستاران</span>
          </div>

          {phase1Play && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
              <div className="p-2.5 rounded-lg bg-subtle/60 dark:bg-canvas/60 border border-border/70">
                <div className="text-[11px] text-ink-muted">عنوان و نویسنده</div>
                <div className="font-semibold text-ink mt-0.5">
                  <Link to={`/play/${phase1Play.id}`} className="hover:text-accent transition-colors">
                    {phase1Play.title_fa}
                  </Link>
                  {phase1Author ? ` · ${phase1Author}` : ''}
                </div>
              </div>
              <div className="p-2.5 rounded-lg bg-subtle/60 dark:bg-canvas/60 border border-border/70 tabular-nums">
                <div className="text-[11px] text-ink-muted">مشخصات نشر</div>
                <div className="font-semibold text-ink mt-0.5">{phase1PubLine || 'ثبت‌شده در پایگاه'}</div>
              </div>
            </div>
          )}

          <div className="pt-2 border-t border-border/70 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="text-ink-muted">
              {suggestionSent
                ? 'پیشنهاد شما در صف بازبینی ویراستاران ثبت می‌شود.'
                : 'تکمیل شابک، تعداد بازیگران یا اصلاح سال چاپ در صفحهٔ هر اثر ممکن است.'}
            </span>
            <button
              type="button"
              onClick={() => {
                onUserInteract();
                setSuggestionSent((prev) => !prev);
              }}
              className={`inline-flex items-center gap-1.5 min-h-[34px] px-3 py-1 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                suggestionSent
                  ? 'bg-success-soft text-success border border-success/40'
                  : 'bg-accent hover:bg-accent-hover text-accent-fg'
              }`}
            >
              <CheckCircle2 className="w-3.5 h-3.5" strokeWidth={1.8} aria-hidden="true" />
              <span>{suggestionSent ? 'آمادهٔ بازبینی' : 'شبیه‌سازی پیشنهاد اصلاح'}</span>
            </button>
          </div>
        </div>
      )}

      {/* Phase 2: Real Staged Unpublished Play or Real Play with Production History */}
      {activePhase === 1 && (
        <div className="guide-item-enter surface-card rounded-xl dark:bg-elevated/90 p-4 space-y-3">
          {phase2Play ? (
            <>
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Theater className="w-4 h-4 text-accent shrink-0" strokeWidth={1.8} aria-hidden="true" />
                  <div>
                    <div className="text-sm font-bold text-ink">
                      <Link
                        to={`/play/${phase2Play.id}`}
                        className="hover:text-accent transition-colors"
                      >
                        {phase2Play.title_fa}
                      </Link>
                    </div>
                    <div className="text-xs text-ink-muted">
                      {phase2Author ? `${phase2Author} · ` : ''}
                      {catalogData.phase2IsStagedUnpublished
                        ? 'نمایشنامهٔ اجراشدهٔ چاپ‌نشده'
                        : 'دارای سابقهٔ اجرای صحنه‌ای در پایگاه'}
                    </div>
                  </div>
                </div>
                <span className="text-xs font-semibold text-success shrink-0">
                  انتشار مستقیم در فهرست
                </span>
              </div>

              {phase2Prod && (
                <div className="rounded-lg border border-border/80 bg-elevated/70 dark:bg-canvas/60 p-3 space-y-1.5 text-xs tabular-nums">
                  <div className="text-[11px] font-semibold text-ink-muted">
                    سابقهٔ اجرای صحنه‌ای ثبت‌شده
                  </div>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-ink">
                    {phase2Directors && (
                      <span>
                        کارگردان: <strong className="font-semibold">{phase2Directors}</strong>
                      </span>
                    )}
                    {(phase2Prod.venue || phase2Prod.city) && (
                      <span>
                        محل اجرا:{' '}
                        <strong className="font-semibold">
                          {[phase2Prod.venue, phase2Prod.city].filter(Boolean).join('، ')}
                        </strong>
                      </span>
                    )}
                    {phase2Prod.year_solar && (
                      <span>
                        سال اجرا:{' '}
                        <strong className="font-semibold">
                          {formatPersianYear(phase2Prod.year_solar)}
                        </strong>
                      </span>
                    )}
                  </div>
                </div>
              )}
            </>
          ) : (
            <div className="space-y-2">
              <div className="flex items-center gap-2 text-sm font-bold text-ink">
                <Theater className="w-4 h-4 text-accent shrink-0" strokeWidth={1.8} aria-hidden="true" />
                <span>ثبت مستقیم نمایشنامه‌های اجراشدهٔ چاپ‌نشده</span>
              </div>
              <p className="text-xs text-ink-muted leading-6">
                اعضای دارای حساب تأییدشده می‌توانند نمایشنامه‌هایی را که روی صحنه رفته‌اند اما چاپ
                نشده‌اند، همراه با نام کارگردان، سالن، شهر و سال اجرا مستقیماً در کاتالوگ ثبت کنند.
              </p>
            </div>
          )}

          <p className="text-xs text-ink-muted leading-6">
            حتی اگر متن هرگز به صورت کتاب چاپ نشده باشد، هویت اجرایی و مشخصات دراماتیک آن در آرشیو
            مستند می‌شود.
          </p>
        </div>
      )}

      {/* Phase 3: Real Unproduced Script (or honest zero-fake-data guide if none exist yet) */}
      {activePhase === 2 && (
        <div className="guide-item-enter surface-card rounded-xl dark:bg-elevated/90 p-4 space-y-3">
          {phase3Play ? (
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <div className="text-sm font-bold text-ink">
                  <Link
                    to={`/play/${phase3Play.id}`}
                    className="hover:text-accent transition-colors"
                  >
                    {phase3Play.title_fa}
                  </Link>
                </div>
                <div className="text-xs text-ink-muted">
                  {phase3Author ? `نویسنده: ${phase3Author} · ` : ''}
                  نمایشنامهٔ اجرا‌نشده در کاتالوگ
                </div>
              </div>
              {phase3Play.script_sample_path && (
                <span className="inline-flex items-center gap-1 text-xs font-medium text-accent tabular-nums">
                  <FileText className="w-3.5 h-3.5" strokeWidth={1.8} aria-hidden="true" />
                  <span>
                    نمونهٔ PDF
                    {phase3Play.script_sample_page_count
                      ? ` · ${formatPersianNumber(phase3Play.script_sample_page_count)} صفحه`
                      : ''}
                  </span>
                </span>
              )}
            </div>
          ) : (
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <div className="text-sm font-bold text-ink">ویترین متون اجرا‌نشده (فاز ۳)</div>
                <div className="text-xs text-ink-muted">
                  هنوز اثر اجرا‌نشده‌ای ثبت نشده است — نویسندگان می‌توانند نخستین اثر را ثبت کنند.
                </div>
              </div>
              <span className="inline-flex items-center gap-1 text-xs font-medium text-accent">
                <FileText className="w-3.5 h-3.5" strokeWidth={1.8} aria-hidden="true" />
                <span>بارگذاری اختیاری نمونهٔ PDF</span>
              </span>
            </div>
          )}

          {/* Privacy-preserving Contact Relay Preview */}
          <div className="rounded-lg border border-border/80 bg-elevated/70 dark:bg-canvas/60 p-3 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-ink">درخواست خوانش کامل یا مجوز اجرا</span>
              <span className="inline-flex items-center gap-1 text-[11px] text-success font-medium">
                <Shield className="w-3.5 h-3.5" strokeWidth={1.8} aria-hidden="true" />
                <span>بدون افشای ایمیل نویسنده</span>
              </span>
            </div>
            <p className="text-xs text-ink-muted leading-6">
              کارگردان یا گروه اجرایی پیام خود را از طریق فرم امن پایگاه می‌فرستد؛ پیام به دست
              نویسنده می‌رسد و تنها در صورت تمایل او پاسخ داده می‌شود.
            </p>
            <div className="flex items-center justify-end">
              <button
                type="button"
                onClick={() => {
                  onUserInteract();
                  setRelaySent((prev) => !prev);
                }}
                className={`inline-flex items-center gap-1.5 min-h-[36px] px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  relaySent
                    ? 'bg-success-soft text-success border border-success/40'
                    : 'bg-accent hover:bg-accent-hover text-accent-fg'
                }`}
              >
                {relaySent ? (
                  <MailCheck className="w-3.5 h-3.5" strokeWidth={1.9} aria-hidden="true" />
                ) : (
                  <Send className="w-3.5 h-3.5" strokeWidth={1.8} aria-hidden="true" />
                )}
                <span>
                  {relaySent ? 'پیام امن به نویسنده ارسال می‌شود' : 'آزمایش جریان ارسال پیام امن'}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
