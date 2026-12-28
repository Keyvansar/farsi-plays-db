import React, { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Award, Pencil, Target, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import type { LibraryAnalyticsReport } from '../../utils/libraryAnalytics';
import { deleteReadingGoal, upsertReadingGoal } from './accountActions';
import { invalidateAccountQueries } from '../../utils/cacheInvalidation';
import { extractErrorMessage } from '../../utils/formErrorUtils';
import { formatPersianNumber, formatPersianYear, parseFlexibleDigits } from '../../utils/bilingual';
import type { UserReadingGoal } from '../../types';

export interface LibraryGoalCardProps {
  mode: 'owner' | 'public';
  selectedYear: number;
  goals: UserReadingGoal[];
  goalProgress: LibraryAnalyticsReport['goalProgress'];
}

export default function LibraryGoalCard({
  mode,
  selectedYear,
  goals,
  goalProgress,
}: LibraryGoalCardProps) {
  const queryClient = useQueryClient();

  const [editingGoal, setEditingGoal] = useState(false);
  const [goalPlaysInput, setGoalPlaysInput] = useState('24');
  const [goalPagesInput, setGoalPagesInput] = useState('');
  const [savingGoal, setSavingGoal] = useState(false);

  const [prevYear, setPrevYear] = useState(selectedYear);
  if (prevYear !== selectedYear) {
    setPrevYear(selectedYear);
    setEditingGoal(false);
  }

  const openGoalEditor = () => {
    const existing = goals.find((g) => g.solar_year === selectedYear);
    setGoalPlaysInput(existing ? String(existing.target_plays) : '24');
    setGoalPagesInput(existing?.target_pages ? String(existing.target_pages) : '');
    setEditingGoal(true);
  };

  const handleSaveGoal = async (e: React.FormEvent) => {
    e.preventDefault();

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

  return (
    <section className="surface-card rounded-xl p-4 sm:p-5 space-y-4 print-avoid-break" aria-labelledby="reading-goal-heading">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="reading-goal-heading" className="text-sm sm:text-base font-bold text-ink flex items-center gap-2">
          <Target className="w-4 h-4 text-accent shrink-0" strokeWidth={1.75} aria-hidden="true" />
          <span>هدف مطالعهٔ سال {formatPersianYear(selectedYear)}</span>
        </h2>

        {mode === 'owner' && !editingGoal && (
          <button
            type="button"
            onClick={openGoalEditor}
            className="min-h-[44px] sm:min-h-[36px] px-3 py-1 rounded-lg border border-border-strong bg-surface dark:bg-elevated hover:bg-subtle text-xs font-semibold text-ink inline-flex items-center gap-1.5 transition-colors cursor-pointer print:hidden"
          >
            <Pencil className="w-3.5 h-3.5 text-accent" strokeWidth={1.75} aria-hidden="true" />
            <span>{goalProgress ? 'ویرایش هدف' : 'تعیین هدف سالانه'}</span>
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
                className="w-full min-h-[44px] sm:min-h-[40px] px-3 py-2 text-sm border border-border-strong rounded-lg bg-surface dark:bg-canvas/65 text-ink tabular-nums focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/25"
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
                className="w-full min-h-[44px] sm:min-h-[40px] px-3 py-2 text-sm border border-border-strong rounded-lg bg-surface dark:bg-canvas/65 text-ink tabular-nums focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/25"
              />
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            {goalProgress ? (
              <button
                type="button"
                disabled={savingGoal}
                onClick={handleDeleteGoal}
                className="min-h-[44px] sm:min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-semibold text-danger hover:bg-danger-soft inline-flex items-center gap-1 transition-colors cursor-pointer disabled:opacity-50"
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
                className="min-h-[44px] sm:min-h-[38px] px-3.5 py-1.5 rounded-lg border border-border-strong bg-surface dark:bg-elevated hover:bg-subtle text-xs font-semibold text-ink-muted hover:text-ink transition-colors cursor-pointer"
              >
                انصراف
              </button>
              <button
                type="submit"
                disabled={savingGoal}
                className="min-h-[44px] sm:min-h-[38px] px-4 py-1.5 rounded-lg bg-accent text-accent-fg hover:bg-accent-hover text-xs font-bold transition-colors cursor-pointer disabled:opacity-50"
              >
                {savingGoal ? 'در حال ذخیره...' : 'ذخیرهٔ هدف'}
              </button>
            </div>
          </div>
        </form>
      ) : goalProgress ? (
        <div className="space-y-3">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <p className="text-sm text-ink tabular-nums">
              <strong className="text-xl font-extrabold text-ink">
                {formatPersianNumber(goalProgress.completedPlays)}
              </strong>{' '}
              <span className="text-ink-muted">
                از {formatPersianNumber(goalProgress.targetPlays)} نمایشنامه
              </span>
              <span className="ms-2 font-bold text-accent">
                ({formatPersianNumber(goalProgress.playsPercent)}٪)
              </span>
            </p>

            <span
              className={`text-xs font-semibold tabular-nums ${
                goalProgress.paceStatus === 'completed' || goalProgress.paceStatus === 'ahead'
                  ? 'text-success'
                  : goalProgress.paceStatus === 'behind'
                    ? 'text-warning'
                    : 'text-ink-muted'
              }`}
            >
              {goalProgress.paceStatus === 'completed' ? (
                <span className="inline-flex items-center gap-1">
                  <Award className="w-3.5 h-3.5 shrink-0" strokeWidth={2} aria-hidden="true" />
                  هدف سالانه تکمیل شد!
                </span>
              ) : goalProgress.paceStatus === 'ahead' ? (
                `${formatPersianNumber(Math.abs(goalProgress.deltaFromPace))} متن جلوتر از برنامه`
              ) : goalProgress.paceStatus === 'on_track' ? (
                'هم‌گام با برنامهٔ سالانه'
              ) : goalProgress.paceStatus === 'behind' ? (
                `${formatPersianNumber(Math.abs(goalProgress.deltaFromPace))} متن عقب‌تر از برنامه`
              ) : goalProgress.paceStatus === 'past_year' ? (
                `${formatPersianNumber(goalProgress.remainingPlays)} متن کمتر از هدف`
              ) : (
                `نیازمند ${formatPersianNumber(goalProgress.neededPerMonth ?? 0)} متن در ماه`
              )}
            </span>
          </div>

          {/* Single-elevation clean progress bar */}
          <div
            className="h-2.5 w-full rounded-full bg-subtle dark:bg-canvas/70 overflow-hidden"
            role="progressbar"
            aria-valuenow={goalProgress.playsPercent}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label={`پیشرفت هدف سال ${formatPersianYear(selectedYear)}`}
          >
            <div
              className={`h-full rounded-full transition-all duration-300 ${
                goalProgress.paceStatus === 'completed'
                  ? 'bg-success'
                  : goalProgress.paceStatus === 'behind'
                    ? 'bg-warning'
                    : 'bg-accent'
              }`}
              style={{
                width: `${Math.max(goalProgress.completedPlays > 0 ? 3 : 0, goalProgress.playsPercent)}%`,
              }}
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-ink-muted tabular-nums">
            {goalProgress.remainingPlays > 0 && goalProgress.neededPerMonth !== null ? (
              <span>
                باقیمانده: {formatPersianNumber(goalProgress.remainingPlays)} نمایشنامه · سرعت مورد نیاز:{' '}
                <strong className="font-semibold text-ink">
                  {formatPersianNumber(goalProgress.neededPerMonth)} متن در ماه
                </strong>
              </span>
            ) : (
              <span>
                عملکرد مورد انتظار تا این روز از سال: {formatPersianNumber(goalProgress.expectedPlaysByNow)} متن
              </span>
            )}

            {goalProgress.targetPages && goalProgress.pagesPercent !== null && (
              <span>
                صفحات: {formatPersianNumber(goalProgress.completedPages)} از{' '}
                {formatPersianNumber(goalProgress.targetPages)} ({formatPersianNumber(goalProgress.pagesPercent)}٪)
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
  );
}
