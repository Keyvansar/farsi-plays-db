import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import {
  Award,
  BarChart3,
  BookOpen,
  Building2,
  Calendar,
  CalendarDays,
  Check,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  Feather,
  Globe,
  Languages,
  Lock,
  Pencil,
  Printer,
  Target,
  Trash2,
  TrendingUp,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  computeLibraryAnalytics,
  type AnalyzableReadingEntry,
  type LibraryStatBucket,
} from '../../utils/libraryAnalytics';
import {
  calculateReadingDays,
  formatJalaliDate,
  getCurrentSolarYear,
  getTodayIsoDate,
} from '../../utils/jalaliDate';
import { buildExportLookup, downloadPersonalLibraryCsv } from '../../utils/libraryExport';
import {
  deleteReadingGoal,
  upsertReadingGoal,
  upsertUserProfile,
} from './accountActions';
import { invalidateAccountQueries } from '../../utils/cacheInvalidation';
import { extractErrorMessage } from '../../utils/formErrorUtils';
import { formatPersianNumber, formatPersianYear, parseFlexibleDigits } from '../../utils/bilingual';
import { getSourceLanguageLabel } from '../../constants/editionConstants';
import { joinNamesFromArray } from '../../utils/textUtils';
import type {
  LibraryPreferences,
  PublicReadingEntry,
  UserLibraryEntry,
  UserPersonalTag,
  UserReadingGoal,
  UserReadingList,
} from '../../types';

type MetricMode = 'plays' | 'pages';

export interface LibraryStatsSectionProps {
  mode: 'owner' | 'public';
  userId?: string;
  ownerDisplayName?: string;
  entries: Array<UserLibraryEntry | PublicReadingEntry>;
  goals: UserReadingGoal[];
  lists?: UserReadingList[];
  tags?: UserPersonalTag[];
  preferences?: LibraryPreferences;
  onEditEntry?: (entry: UserLibraryEntry) => void;
  onJumpToUndated?: () => void;
}

function RankingBarCard({
  title,
  icon: Icon,
  items,
  formatLabel,
  getLink,
  summary,
  emptyMessage = 'داده‌ای برای این بازه ثبت نشده است.',
}: {
  title: string;
  icon: React.ComponentType<{ className?: string; strokeWidth?: number; 'aria-hidden'?: boolean }>;
  items: LibraryStatBucket[];
  formatLabel?: (label: string) => string;
  getLink?: (item: LibraryStatBucket) => string | null;
  summary?: React.ReactNode;
  emptyMessage?: string;
}) {
  const max = items.reduce((m, item) => Math.max(m, item.count), 1);

  return (
    <section className="surface-card rounded-xl p-5 space-y-4 print-avoid-break">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-sm sm:text-base font-bold text-ink flex items-center gap-2">
          <Icon className="w-4 h-4 text-accent shrink-0" strokeWidth={1.75} aria-hidden={true} />
          <span>{title}</span>
        </h3>
      </div>

      {summary}

      {items.length === 0 ? (
        <p className="text-xs text-ink-muted py-4 text-center">{emptyMessage}</p>
      ) : (
        <ul className="space-y-2.5">
          {items.map((item) => {
            const pct = Math.max(6, Math.round((item.count / max) * 100));
            const displayLabel = formatLabel ? formatLabel(item.label) : item.label;
            const href = getLink ? getLink(item) : null;

            return (
              <li key={item.key} className="space-y-1">
                <div className="flex items-center justify-between gap-2 text-xs">
                  {href ? (
                    <Link
                      to={href}
                      className="font-semibold text-ink hover:text-accent hover:underline truncate"
                    >
                      <bdi>{displayLabel}</bdi>
                    </Link>
                  ) : (
                    <span className="font-semibold text-ink truncate">
                      <bdi>{displayLabel}</bdi>
                    </span>
                  )}
                  <span className="text-ink-muted font-semibold tabular-nums shrink-0">
                    {formatPersianNumber(item.count)} متن
                    {item.pages > 0 ? ` · ${formatPersianNumber(item.pages)} ص` : ''}
                  </span>
                </div>
                <div className="h-2 w-full rounded-full bg-subtle overflow-hidden">
                  <div
                    className="h-full rounded-full bg-accent transition-all duration-300"
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

export default function LibraryStatsSection({
  mode,
  userId,
  ownerDisplayName,
  entries,
  goals,
  lists = [],
  tags = [],
  preferences,
  onEditEntry,
  onJumpToUndated,
}: LibraryStatsSectionProps) {
  const queryClient = useQueryClient();
  const currentSolarYear = useMemo(() => getCurrentSolarYear(), []);

  const [selectedYear, setSelectedYear] = useState<number | 'all'>(() => currentSolarYear);
  const [metric, setMetric] = useState<MetricMode>('plays');
  const [highlightedMonthKey, setHighlightedMonthKey] = useState<string | null>(null);

  // Goal inline editor state (owner mode)
  const [editingGoal, setEditingGoal] = useState(false);
  const [goalPlaysInput, setGoalPlaysInput] = useState('24');
  const [goalPagesInput, setGoalPagesInput] = useState('');
  const [savingGoal, setSavingGoal] = useState(false);

  // Privacy toggle state (owner mode)
  const [savingPrivacy, setSavingPrivacy] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  const report = useMemo(
    () => computeLibraryAnalytics(entries, goals, selectedYear),
    [entries, goals, selectedYear]
  );

  const isPublicEnabled = Boolean(preferences?.show_reading_stats_publicly);
  const publicProfilePath = userId ? `/reader/${userId}` : '';

  const scopeLabel =
    selectedYear === 'all'
      ? 'همهٔ سال‌ها'
      : `سال ${formatPersianYear(selectedYear)}`;

  const openGoalEditor = () => {
    const existing = typeof selectedYear === 'number'
      ? goals.find((g) => g.solar_year === selectedYear)
      : undefined;
    setGoalPlaysInput(existing ? String(existing.target_plays) : '24');
    setGoalPagesInput(existing?.target_pages ? String(existing.target_pages) : '');
    setEditingGoal(true);
  };

  const handleSaveGoal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (typeof selectedYear !== 'number') return;

    const playsNum = Number(parseFlexibleDigits(goalPlaysInput));
    const pagesRaw = parseFlexibleDigits(goalPagesInput).trim();
    const pagesNum = pagesRaw ? Number(pagesRaw) : null;

    if (!Number.isInteger(playsNum) || playsNum < 1 || playsNum > 1000) {
      toast.error('لطفاً عدد صحیحی بین ۱ تا ۱۰۰۰ برای تعداد نمایشنامه وارد کنید.');
      return;
    }
    if (pagesNum !== null && (!Number.isInteger(pagesNum) || pagesNum < 1 || pagesNum > 500000)) {
      toast.error('تعداد صفحات هدف نامعتبر است.');
      return;
    }

    setSavingGoal(true);
    try {
      await upsertReadingGoal({
        solarYear: selectedYear,
        targetPlays: playsNum,
        targetPages: pagesNum,
      });
      invalidateAccountQueries(queryClient);
      setEditingGoal(false);
      toast.success(`هدف مطالعهٔ سال ${formatPersianYear(selectedYear)} ذخیره شد.`);
    } catch (err) {
      toast.error(extractErrorMessage(err, 'خطا در ذخیرهٔ هدف مطالعه'));
    } finally {
      setSavingGoal(false);
    }
  };

  const handleDeleteGoal = async () => {
    if (typeof selectedYear !== 'number') return;
    setSavingGoal(true);
    try {
      await deleteReadingGoal(selectedYear);
      invalidateAccountQueries(queryClient);
      setEditingGoal(false);
      toast.success(`هدف سال ${formatPersianYear(selectedYear)} حذف شد.`);
    } catch (err) {
      toast.error(extractErrorMessage(err, 'خطا در حذف هدف مطالعه'));
    } finally {
      setSavingGoal(false);
    }
  };

  const handleTogglePublicStats = async () => {
    if (!userId || savingPrivacy) return;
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
    if (!publicProfilePath) return;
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

  const handleExportCsv = () => {
    if (mode !== 'owner') return;
    const ownerEntries = entries as UserLibraryEntry[];
    const scopedEditionIds = new Set(report.scopedReadEntries.map((e) => e.edition_id));
    const toExport =
      selectedYear === 'all'
        ? ownerEntries
        : ownerEntries.filter((e) => scopedEditionIds.has(e.edition_id));

    if (toExport.length === 0) {
      toast.error('رکوردی برای خروجی CSV در این بازه وجود ندارد.');
      return;
    }

    const tag = selectedYear === 'all' ? 'all' : String(selectedYear);
    downloadPersonalLibraryCsv(toExport, tag, true, buildExportLookup(lists, tags));
    toast.success(`فایل گزارش (${formatPersianNumber(toExport.length)} ردیف) دانلود شد.`);
  };

  const handlePrint = () => {
    if (typeof window !== 'undefined' && typeof window.print === 'function') {
      window.print();
    }
  };

  const handleMonthClick = (monthNum: number) => {
    if (typeof selectedYear !== 'number') return;
    const key = `${selectedYear}-${String(monthNum).padStart(2, '0')}`;
    setHighlightedMonthKey(key);
    const el = document.getElementById(`reading-journal-${key}`);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const maxMonthlyValue = useMemo(() => {
    const m = report.monthly.reduce(
      (acc, pt) => Math.max(acc, metric === 'plays' ? pt.plays : pt.pages),
      0
    );
    return Math.max(1, m);
  }, [report.monthly, metric]);

  const maxYearlyValue = useMemo(() => {
    const m = report.yearly.reduce(
      (acc, pt) => Math.max(acc, metric === 'plays' ? pt.plays : pt.pages),
      0
    );
    return Math.max(1, m);
  }, [report.yearly, metric]);

  const ownerEntryById = useMemo(() => {
    if (mode !== 'owner') return new Map<string, UserLibraryEntry>();
    const map = new Map<string, UserLibraryEntry>();
    for (const e of entries as UserLibraryEntry[]) {
      map.set(e.edition_id, e);
    }
    return map;
  }, [entries, mode]);

  const hasAnyReadHistory =
    report.totals.playsRead > 0 ||
    report.yearly.length > 0 ||
    report.totals.undatedReadCount > 0;

  const originTotal =
    report.originBreakdown.farsiOriginal + report.originBreakdown.translated;
  const farsiPct =
    originTotal > 0
      ? Math.round((report.originBreakdown.farsiOriginal / originTotal) * 100)
      : null;

  return (
    <div className="space-y-5 library-report-printable" dir="rtl">
      {/* Print-only editorial header */}
      <div className="hidden print:block border-b border-border pb-4 mb-4">
        <h1 className="text-xl font-bold text-ink">
          گزارش مطالعهٔ نمایشنامه‌ها — {scopeLabel}
        </h1>
        <p className="text-xs text-ink-muted mt-1 tabular-nums">
          {ownerDisplayName ? `${ownerDisplayName} · ` : ''}
          تهیه‌شده در تاریخ {formatJalaliDate(getTodayIsoDate(), 'long')} · بانک اطلاعات نمایشنامه‌های فارسی
        </p>
      </div>

      {/* Top Controls Bar: Year Scope + Export/Print */}
      <div className="surface-card rounded-xl p-4 flex flex-wrap items-center justify-between gap-3 print:hidden">
        <div className="flex flex-wrap items-center gap-2">
          <label htmlFor="library-stats-year" className="text-xs font-semibold text-ink-muted inline-flex items-center gap-1.5">
            <CalendarDays className="w-4 h-4 text-accent shrink-0" strokeWidth={1.75} aria-hidden="true" />
            <span>بازهٔ گزارش:</span>
          </label>
          <select
            id="library-stats-year"
            aria-label="انتخاب سال گزارش مطالعه"
            value={selectedYear === 'all' ? 'all' : String(selectedYear)}
            onChange={(e) => {
              const v = e.target.value;
              setSelectedYear(v === 'all' ? 'all' : Number(v));
              setEditingGoal(false);
              setHighlightedMonthKey(null);
            }}
            className="min-h-[40px] px-3 py-1.5 rounded-lg border border-border-strong bg-surface text-xs sm:text-sm font-semibold text-ink tabular-nums focus:border-accent"
          >
            {report.availableYears.map((y) => (
              <option key={y} value={String(y)}>
                سال {formatPersianYear(y)}
                {y === currentSolarYear ? ' (امسال)' : ''}
              </option>
            ))}
            <option value="all">همهٔ سال‌ها</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {mode === 'owner' && (
            <button
              type="button"
              onClick={handleExportCsv}
              className="min-h-[40px] px-3.5 py-1.5 rounded-lg border border-border-strong bg-surface hover:bg-subtle text-xs font-semibold text-ink inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <Download className="w-3.5 h-3.5 text-accent" strokeWidth={1.75} aria-hidden="true" />
              <span>خروجی CSV</span>
            </button>
          )}
          <button
            type="button"
            onClick={handlePrint}
            className="min-h-[40px] px-3.5 py-1.5 rounded-lg border border-border-strong bg-surface hover:bg-subtle text-xs font-semibold text-ink inline-flex items-center gap-1.5 cursor-pointer transition-colors"
          >
            <Printer className="w-3.5 h-3.5 text-accent" strokeWidth={1.75} aria-hidden="true" />
            <span>چاپ / PDF</span>
          </button>
        </div>
      </div>

      {/* Gentle Reminder for Undated "Read" Plays in Year View */}
      {mode === 'owner' &&
        typeof selectedYear === 'number' &&
        report.totals.undatedReadCount > 0 && (
          <div className="surface-card rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-2 bg-subtle/50 text-xs print:hidden">
            <p className="text-ink-muted">
              <strong className="font-bold text-ink tabular-nums">
                {formatPersianNumber(report.totals.undatedReadCount)} نمایشنامهٔ خوانده‌شده
              </strong>{' '}
              هنوز تاریخ مطالعه ندارند و فقط در نمای «همهٔ سال‌ها» شمارش می‌شوند.
            </p>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setSelectedYear('all')}
                className="font-semibold text-accent hover:underline cursor-pointer"
              >
                مشاهدهٔ همهٔ سال‌ها
              </button>
              {onJumpToUndated && (
                <button
                  type="button"
                  onClick={onJumpToUndated}
                  className="font-semibold text-ink hover:text-accent hover:underline cursor-pointer"
                >
                  تکمیل تاریخ‌ها
                </button>
              )}
            </div>
          </div>
        )}

      {/* Annual Reading Goal Card (shown in specific year scope) */}
      {typeof selectedYear === 'number' && (mode === 'owner' || report.goalProgress) && (
        <section className="surface-card rounded-xl p-5 space-y-4 print-avoid-break" aria-labelledby="reading-goal-heading">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 id="reading-goal-heading" className="text-sm sm:text-base font-bold text-ink flex items-center gap-2">
              <Target className="w-4 h-4 text-accent shrink-0" strokeWidth={1.75} aria-hidden="true" />
              <span>هدف مطالعهٔ سال {formatPersianYear(selectedYear)}</span>
            </h2>

            {mode === 'owner' && !editingGoal && (
              <button
                type="button"
                onClick={openGoalEditor}
                className="min-h-[36px] px-3 py-1 rounded-lg border border-border-strong bg-surface hover:bg-subtle text-xs font-semibold text-ink inline-flex items-center gap-1.5 cursor-pointer print:hidden"
              >
                <Pencil className="w-3.5 h-3.5 text-accent" strokeWidth={1.75} aria-hidden="true" />
                <span>{report.goalProgress ? 'ویرایش هدف' : 'تعیین هدف سالانه'}</span>
              </button>
            )}
          </div>

          {editingGoal && mode === 'owner' ? (
            <form onSubmit={handleSaveGoal} className="space-y-3 pt-1 print:hidden">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="goal-plays-input" className="block text-xs font-semibold text-ink mb-1">
                    تعداد نمایشنامهٔ هدف در سال {formatPersianYear(selectedYear)}
                  </label>
                  <input
                    id="goal-plays-input"
                    type="text"
                    inputMode="numeric"
                    value={goalPlaysInput}
                    onChange={(e) => setGoalPlaysInput(e.target.value)}
                    placeholder="مثلاً ۲۴"
                    required
                    className="w-full min-h-[40px] px-3 py-2 text-sm border border-border-strong rounded-lg bg-surface text-ink tabular-nums focus:border-accent"
                  />
                </div>
                <div>
                  <label htmlFor="goal-pages-input" className="block text-xs font-semibold text-ink mb-1">
                    هدف تعداد صفحات (اختیاری)
                  </label>
                  <input
                    id="goal-pages-input"
                    type="text"
                    inputMode="numeric"
                    value={goalPagesInput}
                    onChange={(e) => setGoalPagesInput(e.target.value)}
                    placeholder="مثلاً ۲۵۰۰"
                    className="w-full min-h-[40px] px-3 py-2 text-sm border border-border-strong rounded-lg bg-surface text-ink tabular-nums focus:border-accent"
                  />
                </div>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                {report.goalProgress ? (
                  <button
                    type="button"
                    disabled={savingGoal}
                    onClick={handleDeleteGoal}
                    className="min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-semibold text-danger hover:bg-danger-soft inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                  >
                    <Trash2 className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
                    <span>حذف هدف</span>
                  </button>
                ) : (
                  <span />
                )}
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setEditingGoal(false)}
                    className="min-h-[38px] px-3.5 py-1.5 rounded-lg border border-border text-xs font-semibold text-ink-muted hover:text-ink cursor-pointer"
                  >
                    انصراف
                  </button>
                  <button
                    type="submit"
                    disabled={savingGoal}
                    className="min-h-[38px] px-4 py-1.5 rounded-lg bg-accent text-accent-fg hover:bg-accent-hover text-xs font-bold cursor-pointer disabled:opacity-50"
                  >
                    {savingGoal ? 'در حال ذخیره...' : 'ذخیرهٔ هدف'}
                  </button>
                </div>
              </div>
            </form>
          ) : report.goalProgress ? (
            <div className="space-y-3">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <p className="text-sm text-ink tabular-nums">
                  <strong className="text-xl font-extrabold text-ink">
                    {formatPersianNumber(report.goalProgress.completedPlays)}
                  </strong>{' '}
                  <span className="text-ink-muted">
                    از {formatPersianNumber(report.goalProgress.targetPlays)} نمایشنامه
                  </span>
                  <span className="ms-2 font-bold text-accent">
                    ({formatPersianNumber(report.goalProgress.playsPercent)}٪)
                  </span>
                </p>

                <span
                  className={`text-xs font-semibold tabular-nums ${
                    report.goalProgress.paceStatus === 'completed' ||
                    report.goalProgress.paceStatus === 'ahead'
                      ? 'text-success'
                      : report.goalProgress.paceStatus === 'behind'
                        ? 'text-warning'
                        : 'text-ink-muted'
                  }`}
                >
                  {report.goalProgress.paceStatus === 'completed' ? (
                    <span className="inline-flex items-center gap-1">
                      <Award className="w-3.5 h-3.5 shrink-0" strokeWidth={2} aria-hidden="true" />
                      هدف سالانه تکمیل شد!
                    </span>
                  ) : report.goalProgress.paceStatus === 'ahead' ? (
                    `${formatPersianNumber(Math.abs(report.goalProgress.deltaFromPace))} متن جلوتر از برنامه`
                  ) : report.goalProgress.paceStatus === 'on_track' ? (
                    'هم‌گام با برنامهٔ سالانه'
                  ) : report.goalProgress.paceStatus === 'behind' ? (
                    `${formatPersianNumber(Math.abs(report.goalProgress.deltaFromPace))} متن عقب‌تر از برنامه`
                  ) : report.goalProgress.paceStatus === 'past_year' ? (
                    `${formatPersianNumber(report.goalProgress.remainingPlays)} متن کمتر از هدف`
                  ) : (
                    `نیازمند ${formatPersianNumber(report.goalProgress.neededPerMonth ?? 0)} متن در ماه`
                  )}
                </span>
              </div>

              {/* Single-elevation clean progress bar */}
              <div
                className="h-2.5 w-full rounded-full bg-subtle overflow-hidden"
                role="progressbar"
                aria-valuenow={report.goalProgress.playsPercent}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label={`پیشرفت هدف سال ${formatPersianYear(selectedYear)}`}
              >
                <div
                  className={`h-full rounded-full transition-all duration-300 ${
                    report.goalProgress.paceStatus === 'completed'
                      ? 'bg-success'
                      : report.goalProgress.paceStatus === 'behind'
                        ? 'bg-warning'
                        : 'bg-accent'
                  }`}
                  style={{ width: `${Math.max(report.goalProgress.completedPlays > 0 ? 3 : 0, report.goalProgress.playsPercent)}%` }}
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-ink-muted tabular-nums">
                {report.goalProgress.remainingPlays > 0 && report.goalProgress.neededPerMonth !== null ? (
                  <span>
                    باقیمانده: {formatPersianNumber(report.goalProgress.remainingPlays)} نمایشنامه · سرعت مورد نیاز:{' '}
                    <strong className="font-semibold text-ink">
                      {formatPersianNumber(report.goalProgress.neededPerMonth)} متن در ماه
                    </strong>
                  </span>
                ) : (
                  <span>
                    عملکرد مورد انتظار تا این روز از سال: {formatPersianNumber(report.goalProgress.expectedPlaysByNow)} متن
                  </span>
                )}

                {report.goalProgress.targetPages && report.goalProgress.pagesPercent !== null && (
                  <span>
                    صفحات: {formatPersianNumber(report.goalProgress.completedPages)} از{' '}
                    {formatPersianNumber(report.goalProgress.targetPages)} ({formatPersianNumber(report.goalProgress.pagesPercent)}٪)
                  </span>
                )}
              </div>
            </div>
          ) : (
            <p className="text-xs text-ink-muted leading-relaxed">
              برای سال {formatPersianYear(selectedYear)} هنوز هدف مطالعه تعیین نکرده‌اید. با تعریف یک عدد هدف، سرعت مطالعهٔ فعلی شما به‌صورت خودکار با برنامهٔ سالانه مقایسه می‌شود.
            </p>
          )}
        </section>
      )}

      {/* Empty State if zero read entries */}
      {!hasAnyReadHistory ? (
        <div className="surface-card rounded-xl py-12 px-5 text-center space-y-3">
          <BarChart3 className="w-9 h-9 mx-auto text-ink-muted/60" strokeWidth={1.5} aria-hidden="true" />
          <div className="space-y-1">
            <p className="text-sm font-bold text-ink">
              هنوز نمایشنامه‌ای با وضعیت «خوانده‌ام» ثبت نشده است
            </p>
            <p className="text-xs text-ink-muted max-w-md mx-auto leading-relaxed">
              وقتی وضعیت نمایشنامه‌های کتابخانه را به «خوانده‌ام» تغییر دهید و تاریخ مطالعه را وارد کنید، نمودار ماهانه، آمار نویسندگان و دفترچهٔ مطالعهٔ شما اینجا ساخته می‌شود.
            </p>
          </div>
        </div>
      ) : (
        <>
          {/* 4-Card KPI Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 print-avoid-break">
            <div className="surface-card rounded-xl p-4 flex flex-col justify-between gap-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-ink-muted">نمایشنامه‌های خوانده‌شده</span>
                <CheckCircle2 className="w-4 h-4 text-accent shrink-0" strokeWidth={1.75} aria-hidden="true" />
              </div>
              <p className="text-2xl font-extrabold text-ink tabular-nums">
                {formatPersianNumber(report.totals.playsRead)}
              </p>
              <p className="text-[11px] text-ink-muted tabular-nums">
                {report.totals.currentlyReading > 0
                  ? `در حال خواندن: ${formatPersianNumber(report.totals.currentlyReading)} متن`
                  : scopeLabel}
              </p>
            </div>

            <div className="surface-card rounded-xl p-4 flex flex-col justify-between gap-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-ink-muted">صفحات خوانده‌شده</span>
                <BookOpen className="w-4 h-4 text-accent shrink-0" strokeWidth={1.75} aria-hidden="true" />
              </div>
              <p className="text-2xl font-extrabold text-ink tabular-nums">
                {formatPersianNumber(report.totals.pagesRead)}
              </p>
              <p className="text-[11px] text-ink-muted tabular-nums">
                {report.totals.avgPagesPerPlay !== null
                  ? `میانگین ${formatPersianNumber(report.totals.avgPagesPerPlay)} صفحه در هر متن`
                  : 'بر اساس نسخه‌های دارای تعداد صفحه'}
              </p>
            </div>

            <div className="surface-card rounded-xl p-4 flex flex-col justify-between gap-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-ink-muted">میانگین مطالعهٔ ماهانه</span>
                <TrendingUp className="w-4 h-4 text-accent shrink-0" strokeWidth={1.75} aria-hidden="true" />
              </div>
              <p className="text-2xl font-extrabold text-ink tabular-nums">
                {report.totals.playsPerMonthAvg !== null
                  ? formatPersianNumber(report.totals.playsPerMonthAvg)
                  : '۰'}
              </p>
              <p className="text-[11px] text-ink-muted tabular-nums truncate">
                {report.totals.busiestMonth
                  ? `پرمطالعه‌ترین ماه: ${report.totals.busiestMonth.label} (${formatPersianNumber(report.totals.busiestMonth.plays)})`
                  : report.totals.avgDaysPerPlay !== null
                    ? `میانگین مدت: ${formatPersianNumber(report.totals.avgDaysPerPlay)} روز`
                    : 'متن در ماه'}
              </p>
            </div>

            <div className="surface-card rounded-xl p-4 flex flex-col justify-between gap-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-ink-muted">تنوع مطالعاتی</span>
                <Feather className="w-4 h-4 text-accent shrink-0" strokeWidth={1.75} aria-hidden="true" />
              </div>
              <p className="text-2xl font-extrabold text-ink tabular-nums">
                {formatPersianNumber(report.totals.uniquePlaywrights)}
              </p>
              <p className="text-[11px] text-ink-muted tabular-nums">
                نویسندهٔ یکتا · {formatPersianNumber(report.totals.uniqueLanguages)} زبان
              </p>
            </div>
          </div>

          {/* Monthly & Yearly Charts */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 print-avoid-break">
            {/* Monthly 12-Month Solar Chart */}
            <section
              className={`surface-card rounded-xl p-5 space-y-4 ${
                report.yearly.length >= 2 ? 'lg:col-span-2' : 'lg:col-span-3'
              }`}
              aria-labelledby="monthly-chart-heading"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 id="monthly-chart-heading" className="text-sm sm:text-base font-bold text-ink flex items-center gap-2">
                    <BarChart3 className="w-4 h-4 text-accent shrink-0" strokeWidth={1.75} aria-hidden="true" />
                    <span>
                      {selectedYear === 'all'
                        ? 'توزیع ماهانهٔ مطالعه (مجموع همهٔ سال‌ها)'
                        : `نمودار ماهانهٔ مطالعه در سال ${formatPersianYear(selectedYear)}`}
                    </span>
                  </h3>
                  {typeof selectedYear === 'number' && (
                    <p className="text-[11px] text-ink-muted mt-0.5 print:hidden">
                      برای مشاهدهٔ فهرست متون هر ماه در دفترچهٔ زمانی، روی ستون آن کلیک کنید.
                    </p>
                  )}
                </div>

                <div
                  role="group"
                  aria-label="واحد نمودار"
                  className="inline-flex items-center rounded-lg bg-subtle p-0.5 text-[11px] font-semibold print:hidden"
                >
                  <button
                    type="button"
                    aria-pressed={metric === 'plays'}
                    onClick={() => setMetric('plays')}
                    className={`px-2.5 py-1 rounded-md transition-colors cursor-pointer ${
                      metric === 'plays'
                        ? 'bg-surface text-ink shadow-xs'
                        : 'text-ink-muted hover:text-ink'
                    }`}
                  >
                    تعداد متن
                  </button>
                  <button
                    type="button"
                    aria-pressed={metric === 'pages'}
                    onClick={() => setMetric('pages')}
                    className={`px-2.5 py-1 rounded-md transition-colors cursor-pointer ${
                      metric === 'pages'
                        ? 'bg-surface text-ink shadow-xs'
                        : 'text-ink-muted hover:text-ink'
                    }`}
                  >
                    تعداد صفحه
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-6 sm:grid-cols-12 gap-2 pt-2 items-end">
                {report.monthly.map((pt) => {
                  const val = metric === 'plays' ? pt.plays : pt.pages;
                  const heightPct = val > 0 ? Math.max(10, Math.round((val / maxMonthlyValue) * 100)) : 0;
                  const clickable = typeof selectedYear === 'number' && pt.plays > 0;
                  const monthKey =
                    typeof selectedYear === 'number'
                      ? `${selectedYear}-${String(pt.month).padStart(2, '0')}`
                      : '';
                  const isHighlighted = Boolean(monthKey && highlightedMonthKey === monthKey);

                  return (
                    <button
                      key={pt.month}
                      type="button"
                      disabled={!clickable}
                      onClick={() => clickable && handleMonthClick(pt.month)}
                      title={`${pt.label}: ${formatPersianNumber(pt.plays)} متن (${formatPersianNumber(pt.pages)} صفحه)`}
                      aria-label={`${pt.label}: ${formatPersianNumber(pt.plays)} نمایشنامه و ${formatPersianNumber(pt.pages)} صفحه`}
                      className={`group flex flex-col items-center gap-1.5 rounded-lg p-1 transition-colors ${
                        clickable
                          ? 'cursor-pointer hover:bg-subtle/70'
                          : 'cursor-default'
                      } ${isHighlighted ? 'bg-accent-soft/60' : ''}`}
                    >
                      <span className="text-[11px] font-bold text-ink tabular-nums min-h-[16px]">
                        {val > 0 ? formatPersianNumber(val) : ''}
                      </span>
                      <div className="w-full max-w-[26px] h-28 rounded-t-md bg-subtle/80 flex items-end overflow-hidden">
                        <div
                          className={`w-full rounded-t-md transition-all duration-300 ${
                            val > 0 ? 'bg-accent group-hover:bg-accent-hover' : 'bg-transparent'
                          }`}
                          style={{ height: `${heightPct}%` }}
                        />
                      </div>
                      <span className="text-[11px] font-medium text-ink-muted truncate max-w-full">
                        {pt.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Yearly Comparison Chart (when >= 2 Solar years exist) */}
            {report.yearly.length >= 2 && (
              <section className="surface-card rounded-xl p-5 space-y-4" aria-labelledby="yearly-chart-heading">
                <h3 id="yearly-chart-heading" className="text-sm sm:text-base font-bold text-ink flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-accent shrink-0" strokeWidth={1.75} aria-hidden="true" />
                  <span>مقایسهٔ سالانه</span>
                </h3>
                <ul className="space-y-3">
                  {[...report.yearly].reverse().map((yr) => {
                    const val = metric === 'plays' ? yr.plays : yr.pages;
                    const pct = Math.max(8, Math.round((val / maxYearlyValue) * 100));
                    const isActiveYear = selectedYear === yr.solarYear;

                    return (
                      <li key={yr.solarYear}>
                        <button
                          type="button"
                          onClick={() => setSelectedYear(yr.solarYear)}
                          className={`w-full text-start space-y-1 p-1.5 -m-1.5 rounded-lg transition-colors cursor-pointer ${
                            isActiveYear ? 'bg-accent-soft/60' : 'hover:bg-subtle/60'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2 text-xs tabular-nums">
                            <span className="font-bold text-ink">
                              سال {formatPersianYear(yr.solarYear)}
                            </span>
                            <span className="text-ink-muted font-semibold">
                              {formatPersianNumber(yr.plays)} متن
                              {yr.pages > 0 ? ` · ${formatPersianNumber(yr.pages)} ص` : ''}
                            </span>
                          </div>
                          <div className="h-2 w-full rounded-full bg-subtle overflow-hidden">
                            <div
                              className="h-full rounded-full bg-accent transition-all duration-300"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </section>
            )}
          </div>

          {/* 2x2 Rankings Grid (matching StatsView BarListCard visual pattern) */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <RankingBarCard
              title="پرتکرارترین نمایشنامه‌نویسان خوانده‌شده"
              icon={Feather}
              items={report.topPlaywrights}
              getLink={(item) => `/person/${encodeURIComponent(item.label)}`}
            />

            <RankingBarCard
              title="پرتکرارترین مترجمان خوانده‌شده"
              icon={Languages}
              items={report.topTranslators}
              getLink={(item) => `/person/${encodeURIComponent(item.label)}`}
              emptyMessage="متن ترجمه‌شده‌ای در این بازه ثبت نشده است."
            />

            <RankingBarCard
              title="پرتکرارترین ناشران"
              icon={Building2}
              items={report.topPublishers}
              getLink={(item) => `/publishers/${encodeURIComponent(item.label)}`}
            />

            <RankingBarCard
              title="زبان‌های مبدأ خوانده‌شده"
              icon={Globe}
              items={report.byLanguage}
              formatLabel={(code) => getSourceLanguageLabel(code)}
              getLink={(item) => `/?lang=${encodeURIComponent(item.label)}`}
              summary={
                farsiPct !== null ? (
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-ink-muted bg-subtle/60 rounded-lg px-3 py-2 tabular-nums">
                    <span>
                      تألیفی فارسی:{' '}
                      <strong className="font-bold text-ink">
                        {formatPersianNumber(report.originBreakdown.farsiOriginal)}
                      </strong>{' '}
                      ({formatPersianNumber(farsiPct)}٪)
                    </span>
                    <span>
                      ترجمه:{' '}
                      <strong className="font-bold text-ink">
                        {formatPersianNumber(report.originBreakdown.translated)}
                      </strong>{' '}
                      ({formatPersianNumber(100 - farsiPct)}٪)
                    </span>
                  </div>
                ) : null
              }
            />
          </div>

          {/* Month-by-Month Reading Journal / Timeline */}
          <section className="surface-card rounded-xl p-5 space-y-4" aria-labelledby="reading-timeline-heading">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 id="reading-timeline-heading" className="text-sm sm:text-base font-bold text-ink flex items-center gap-2">
                <CalendarDays className="w-4 h-4 text-accent shrink-0" strokeWidth={1.75} aria-hidden="true" />
                <span>دفترچهٔ زمانی مطالعه ({scopeLabel})</span>
              </h3>
              <span className="text-xs text-ink-muted tabular-nums">
                {formatPersianNumber(report.totals.playsRead)} نمایشنامه
                {report.totals.pagesRead > 0
                  ? ` · ${formatPersianNumber(report.totals.pagesRead)} صفحه`
                  : ''}
              </span>
            </div>

            {report.timelineGroups.length === 0 &&
            (selectedYear !== 'all' || report.undatedReadEntries.length === 0) ? (
              <p className="text-xs text-ink-muted py-6 text-center">
                در {scopeLabel} نمایشنامه‌ای با تاریخ مطالعه ثبت نشده است.
              </p>
            ) : (
              <div className="space-y-5">
                {report.timelineGroups.map((group) => {
                  const isHighlighted = highlightedMonthKey === group.key;
                  return (
                    <div
                      key={group.key}
                      id={`reading-journal-${group.key}`}
                      className={`space-y-2.5 rounded-xl transition-colors print-avoid-break ${
                        isHighlighted ? 'ring-2 ring-accent/40 bg-accent-soft/20 p-3 -mx-3' : ''
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 pb-1.5 border-b border-border">
                        <h4 className="text-xs sm:text-sm font-bold text-ink tabular-nums">
                          {group.monthLabel} {formatPersianYear(group.solarYear)}
                        </h4>
                        <span className="text-xs text-ink-muted tabular-nums">
                          {formatPersianNumber(group.playsCount)} متن
                          {group.pagesCount > 0
                            ? ` · ${formatPersianNumber(group.pagesCount)} صفحه`
                            : ''}
                        </span>
                      </div>

                      <ul className="divide-y divide-border/70">
                        {group.entries.map((item) => {
                          const meta = [
                            item.playwright_fa?.length ? joinNamesFromArray(item.playwright_fa) : null,
                            item.translator_fa?.length
                              ? `ترجمه: ${joinNamesFromArray(item.translator_fa)}`
                              : null,
                            item.publisher || null,
                            item.page_count ? `${formatPersianNumber(item.page_count)} صفحه` : null,
                          ].filter(Boolean);

                          const days = calculateReadingDays(item.started_at, item.finished_at);
                          const dateTextParts = [
                            item.started_at ? `شروع: ${formatJalaliDate(item.started_at, 'long')}` : null,
                            item.finished_at ? `پایان: ${formatJalaliDate(item.finished_at, 'long')}` : null,
                            days !== null ? `در ${formatPersianNumber(days)} روز` : null,
                          ].filter(Boolean);

                          const ownerEntry = ownerEntryById.get(item.edition_id);

                          return (
                            <li
                              key={item.edition_id}
                              className="py-2.5 first:pt-1 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                            >
                              <div className="min-w-0 space-y-0.5">
                                <Link
                                  to={`/play/${item.edition_id}`}
                                  className="text-sm font-bold text-ink hover:text-accent transition-colors"
                                >
                                  <bdi>{item.title_fa}</bdi>
                                </Link>
                                {meta.length > 0 && (
                                  <p className="text-xs text-ink-muted tabular-nums">
                                    {meta.join(' · ')}
                                  </p>
                                )}
                                {dateTextParts.length > 0 && (
                                  <p className="text-[11px] text-accent font-medium tabular-nums">
                                    {dateTextParts.join(' · ')}
                                  </p>
                                )}
                              </div>

                              {mode === 'owner' && ownerEntry && onEditEntry && (
                                <button
                                  type="button"
                                  onClick={() => onEditEntry(ownerEntry)}
                                  className="self-start sm:self-center min-h-[34px] px-2.5 py-1 rounded-lg border border-border bg-surface hover:border-accent hover:text-accent text-[11px] font-semibold text-ink-muted inline-flex items-center gap-1 cursor-pointer shrink-0 print:hidden"
                                >
                                  <Pencil className="w-3 h-3" strokeWidth={1.75} aria-hidden="true" />
                                  <span>ویرایش تاریخ</span>
                                </button>
                              )}
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                  );
                })}

                {/* Undated read entries shown in All-Time view */}
                {selectedYear === 'all' && report.undatedReadEntries.length > 0 && (
                  <div className="space-y-2.5 pt-2 print-avoid-break">
                    <div className="flex flex-wrap items-center justify-between gap-2 pb-1.5 border-b border-border">
                      <h4 className="text-xs sm:text-sm font-bold text-ink-muted">
                        متون خوانده‌شدهٔ بدون تاریخ ثبت‌شده
                      </h4>
                      <span className="text-xs text-ink-muted tabular-nums">
                        {formatPersianNumber(report.undatedReadEntries.length)} متن
                      </span>
                    </div>
                    <ul className="divide-y divide-border/70">
                      {report.undatedReadEntries.map((item: AnalyzableReadingEntry) => {
                        const ownerEntry = ownerEntryById.get(item.edition_id);
                        return (
                          <li
                            key={item.edition_id}
                            className="py-2 flex flex-wrap items-center justify-between gap-2"
                          >
                            <div className="min-w-0">
                              <Link
                                to={`/play/${item.edition_id}`}
                                className="text-sm font-semibold text-ink hover:text-accent transition-colors"
                              >
                                <bdi>{item.title_fa}</bdi>
                              </Link>
                              {item.playwright_fa?.length ? (
                                <span className="text-xs text-ink-muted ms-2">
                                  · {joinNamesFromArray(item.playwright_fa)}
                                </span>
                              ) : null}
                            </div>
                            {mode === 'owner' && ownerEntry && onEditEntry && (
                              <button
                                type="button"
                                onClick={() => onEditEntry(ownerEntry)}
                                className="min-h-[34px] px-2.5 py-1 rounded-lg border border-border bg-surface hover:border-accent hover:text-accent text-[11px] font-semibold text-accent inline-flex items-center gap-1 cursor-pointer shrink-0 print:hidden"
                              >
                                <Calendar className="w-3 h-3" strokeWidth={1.75} aria-hidden="true" />
                                <span>ثبت تاریخ</span>
                              </button>
                            )}
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                )}
              </div>
            )}
          </section>
        </>
      )}

      {/* Privacy & Public Profile Sharing Control (Owner Only) */}
      {mode === 'owner' && userId && (
        <section
          className="surface-card rounded-xl p-5 space-y-3 print:hidden"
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
              className={`min-h-[40px] px-4 py-2 rounded-xl border text-xs font-bold whitespace-nowrap shrink-0 transition-colors cursor-pointer disabled:opacity-50 ${
                isPublicEnabled
                  ? 'bg-success-soft text-success border-success/35'
                  : 'bg-subtle text-ink border-border-strong hover:border-accent'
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
                  className="min-h-[36px] px-3 py-1.5 rounded-lg border border-border-strong bg-surface hover:bg-subtle text-xs font-semibold text-ink inline-flex items-center gap-1.5 cursor-pointer"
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
                  className="min-h-[36px] px-3 py-1.5 rounded-lg bg-accent-soft text-accent hover:opacity-90 text-xs font-semibold inline-flex items-center gap-1.5 transition-opacity"
                >
                  <span>مشاهدهٔ نمای عمومی</span>
                  <ExternalLink className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
                </Link>
              </div>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
