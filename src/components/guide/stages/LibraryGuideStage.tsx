import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BookMarked,
  Calendar,
  CheckCircle2,
  Globe,
  Handshake,
  Lock,
  ShieldCheck,
} from 'lucide-react';
import { formatPersianNumber } from '../../../utils/bilingual';
import { joinNamesFromArray } from '../../../utils/textUtils';
import type { GuideStageProps } from './types';

type ShelfStatus = 'want' | 'reading' | 'read';

const SHELF_OPTIONS: Array<{ id: ShelfStatus; label: string; jalaliNote: string }> = [
  { id: 'want', label: 'در فهرست مطالعه', jalaliNote: 'وضعیت: ذخیره برای مطالعهٔ بعدی' },
  { id: 'reading', label: 'در حال خواندن', jalaliNote: 'تاریخ شروع مطالعه به تقویم شمسی ثبت می‌شود' },
  { id: 'read', label: 'خوانده‌شده', jalaliNote: 'تاریخ پایان مطالعه به تقویم شمسی ثبت می‌شود' },
];

const PERSONAL_TAGS = ['پیشنهاد اجرا', 'پژوهش', 'بازخوانی'] as const;

export default function LibraryGuideStage({
  stepIndex,
  resetCounter,
  onUserInteract,
  catalogData,
}: GuideStageProps) {
  const [shelfStatus, setShelfStatus] = useState<ShelfStatus>('read');
  const [activeTags, setActiveTags] = useState<string[]>(['پیشنهاد اجرا']);
  const [publicProfileEnabled, setPublicProfileEnabled] = useState(true);
  const [availableToLend, setAvailableToLend] = useState(true);
  const [requestApproved, setRequestApproved] = useState(false);

  const libraryPlay = catalogData.libraryPlay;
  const lendingPlay = catalogData.lendingPlay || libraryPlay;

  const toggleTag = (tag: string) => {
    onUserInteract();
    setActiveTags((prev) =>
      prev.includes(tag) ? prev.filter((item) => item !== tag) : [...prev, tag]
    );
  };

  if (stepIndex === 0) {
    const activeMeta = SHELF_OPTIONS.find((opt) => opt.id === shelfStatus) ?? SHELF_OPTIONS[2];
    const author = joinNamesFromArray(libraryPlay?.works?.playwright_fa);
    const subtitle = [author, libraryPlay?.publisher].filter(Boolean).join(' · ');

    return (
      <div key={`library-0-${resetCounter}`} className="guide-stage-enter space-y-3.5">
        <div className="surface-card rounded-xl dark:bg-elevated/90 p-4 space-y-3.5">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="text-[11px] text-ink-muted">نمونهٔ ثبت در کتابخانهٔ شخصی</div>
              <h4 className="text-base font-extrabold text-ink mt-0.5">
                {libraryPlay ? (
                  <Link to={`/play/${libraryPlay.id}`} className="hover:text-accent transition-colors">
                    {libraryPlay.title_fa}
                  </Link>
                ) : (
                  'نمایشنامهٔ انتخابی شما'
                )}
              </h4>
              {subtitle && <p className="text-xs text-ink-muted">{subtitle}</p>}
            </div>
            <BookMarked className="w-5 h-5 text-accent shrink-0" strokeWidth={1.75} aria-hidden="true" />
          </div>

          <div className="grid grid-cols-3 gap-1.5">
            {SHELF_OPTIONS.map((opt) => {
              const active = shelfStatus === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => {
                    onUserInteract();
                    setShelfStatus(opt.id);
                  }}
                  className={`min-h-[38px] px-2 py-1.5 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
                    active
                      ? 'border-accent bg-accent text-accent-fg'
                      : 'border-border bg-subtle/60 dark:bg-canvas/65 text-ink-muted hover:text-ink'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2 text-xs text-ink-muted bg-subtle/60 dark:bg-canvas/60 px-3 py-2 rounded-lg">
            <Calendar className="w-3.5 h-3.5 text-accent shrink-0" strokeWidth={1.75} aria-hidden="true" />
            <span>{activeMeta.jalaliNote}</span>
          </div>

          <div className="pt-1 flex flex-wrap items-center gap-2 text-xs">
            <span className="text-ink-muted">برچسب شخصی:</span>
            {PERSONAL_TAGS.map((tag) => {
              const active = activeTags.includes(tag);
              return (
                <button
                  key={tag}
                  type="button"
                  aria-pressed={active}
                  onClick={() => toggleTag(tag)}
                  className={`min-h-[32px] px-2.5 py-1 rounded-md border text-xs transition-colors cursor-pointer ${
                    active
                      ? 'border-accent bg-accent-soft text-accent font-semibold'
                      : 'border-border bg-surface dark:bg-canvas/65 text-ink-muted hover:text-ink'
                  }`}
                >
                  {tag}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  if (stepIndex === 1) {
    const sampleReads = catalogData.searchPool.slice(0, 3);

    return (
      <div key={`library-1-${resetCounter}`} className="guide-stage-enter space-y-3.5">
        <div className="surface-card rounded-xl dark:bg-elevated/90 p-4 space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-border/70">
            <div className="flex items-center gap-2">
              {publicProfileEnabled ? (
                <Globe className="w-4 h-4 text-success shrink-0" strokeWidth={1.8} aria-hidden="true" />
              ) : (
                <Lock className="w-4 h-4 text-ink-muted shrink-0" strokeWidth={1.8} aria-hidden="true" />
              )}
              <div>
                <div className="text-xs font-bold text-ink">نمایهٔ عمومی خواننده</div>
                <div className="text-[11px] text-ink-muted">
                  {publicProfileEnabled
                    ? 'فهرست قفسه‌های انتخابی با پیوند اختصاصی قابل مشاهده است'
                    : 'کتابخانهٔ شما کاملاً خصوصی و فقط برای خودتان است'}
                </div>
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={publicProfileEnabled}
              onClick={() => {
                onUserInteract();
                setPublicProfileEnabled((prev) => !prev);
              }}
              className={`min-h-[36px] px-3 py-1 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
                publicProfileEnabled
                  ? 'border-success bg-success-soft text-success'
                  : 'border-border bg-subtle dark:bg-canvas/65 text-ink-muted'
              }`}
            >
              {publicProfileEnabled ? 'عمومی · فعال' : 'خصوصی'}
            </button>
          </div>

          <div className="space-y-1.5">
            <div className="text-[11px] font-semibold text-ink-muted">
              آثاری که می‌توانید در کارنامهٔ مطالعه ثبت و تحلیل کنید:
            </div>
            {sampleReads.map((ed) => (
              <Link
                key={ed.id}
                to={`/play/${ed.id}`}
                className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-subtle/60 dark:bg-canvas/60 hover:bg-subtle dark:hover:bg-subtle/60 text-xs transition-colors"
              >
                <span className="font-semibold text-ink">{ed.title_fa}</span>
                <span className="text-ink-muted truncate">
                  {joinNamesFromArray(ed.works?.playwright_fa)}
                </span>
              </Link>
            ))}
          </div>

          <div className="pt-1 text-[11px] text-ink-muted tabular-nums">
            از میان {formatPersianNumber(catalogData.stats?.totals.editions ?? sampleReads.length)} نسخهٔ
            موجود در کاتالوگ می‌توانید قفسهٔ مطالعه و گزارش چاپی شخصی بسازید.
          </div>
        </div>
      </div>
    );
  }

  // Step 2: Owned Copy Lending & Privacy-Preserving Borrow Request on a real play
  const lendingTranslator = joinNamesFromArray(lendingPlay?.translator_fa);
  const lendingHeader = lendingPlay
    ? `${lendingPlay.title_fa}${lendingPlay.publisher ? ` (${lendingPlay.publisher})` : ''}`
    : 'نسخهٔ چاپی در کتابخانهٔ شما';

  return (
    <div key={`library-2-${resetCounter}`} className="guide-stage-enter space-y-3.5">
      <div className="surface-card rounded-xl dark:bg-elevated/90 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="text-sm font-bold text-ink">
              {lendingPlay ? (
                <Link to={`/play/${lendingPlay.id}`} className="hover:text-accent transition-colors">
                  {lendingHeader}
                </Link>
              ) : (
                lendingHeader
              )}
            </div>
            <div className="text-xs text-ink-muted">وضعیت نسخهٔ چاپی در کتابخانهٔ شما</div>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={availableToLend}
            onClick={() => {
              onUserInteract();
              setAvailableToLend((prev) => !prev);
            }}
            className={`inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
              availableToLend
                ? 'border-success bg-success-soft text-success'
                : 'border-border bg-subtle dark:bg-canvas/65 text-ink-muted'
            }`}
          >
            <Handshake className="w-3.5 h-3.5" strokeWidth={1.8} aria-hidden="true" />
            <span>{availableToLend ? 'موجود برای امانت' : 'امانت غیرفعال'}</span>
          </button>
        </div>

        {availableToLend && (
          <div className="guide-item-enter rounded-lg border border-border/80 bg-elevated/70 dark:bg-canvas/60 p-3 space-y-2.5">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-ink">درخواست امانت از یک عضو پایگاه</span>
              <span className="inline-flex items-center gap-1 text-[11px] text-success font-medium">
                <ShieldCheck className="w-3.5 h-3.5" strokeWidth={1.8} aria-hidden="true" />
                <span>ایمیل شما مخفی می‌ماند</span>
              </span>
            </div>
            <p className="text-xs text-ink-muted leading-6">
              {lendingPlay
                ? `«سلام، برای مطالعه دنبال نسخهٔ «${lendingPlay.title_fa}»${
                    lendingTranslator ? ` با ترجمهٔ ${lendingTranslator}` : ''
                  } هستم. امکان امانت این نسخه وجود دارد؟»`
                : '«سلام، امکان امانت گرفتن این نسخه برای مطالعه وجود دارد؟»'}
            </p>
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <span className="text-[11px] text-ink-muted">
                تنها پس از تأیید شما راه هماهنگی به درخواست‌کننده اعلام می‌شود.
              </span>
              <button
                type="button"
                onClick={() => {
                  onUserInteract();
                  setRequestApproved((prev) => !prev);
                }}
                className={`inline-flex items-center gap-1.5 min-h-[34px] px-3 py-1 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  requestApproved
                    ? 'bg-success text-accent-fg'
                    : 'bg-accent hover:bg-accent-hover text-accent-fg'
                }`}
              >
                <CheckCircle2 className="w-3.5 h-3.5" strokeWidth={1.9} aria-hidden="true" />
                <span>{requestApproved ? 'درخواست تأیید شد' : 'تأیید و هماهنگی'}</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
