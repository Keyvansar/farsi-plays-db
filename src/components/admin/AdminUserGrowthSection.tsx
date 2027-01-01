import { useId, useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowLeft, RefreshCw } from 'lucide-react';
import { formatPersianNumber, formatPersianYear } from '../../utils/bilingual';
import { formatJalaliDate, getJalaliMonthName, isoDateToJalali } from '../../utils/jalaliDate';
import {
  isUserGrowthMigrationMissingError,
  type AdminUserGrowthGranularity,
  type AdminUserGrowthPoint,
  type AdminUserGrowthRange,
  type AdminUserGrowthResponse,
} from './adminActions';

export interface AdminUserGrowthSectionProps {
  data?: AdminUserGrowthResponse;
  range: AdminUserGrowthRange;
  loading: boolean;
  isError: boolean;
  error?: unknown;
  compact?: boolean;
  onRangeChange: (nextRange: AdminUserGrowthRange) => void;
  onRefetch: () => void;
  onOpenUsersTab?: () => void;
}

const RANGE_OPTIONS: ReadonlyArray<{ key: AdminUserGrowthRange; label: string }> = [
  { key: '7d', label: '۷ روز' },
  { key: '30d', label: '۳۰ روز' },
  { key: '90d', label: '۹۰ روز' },
  { key: '1y', label: '۱ سال' },
  { key: 'all', label: 'کل دوره' },
];

const GRANULARITY_LABELS_FA: Record<AdminUserGrowthGranularity, string> = {
  day: 'نمایش روزانه',
  week: 'نمایش هفتگی',
  month: 'نمایش ماهانه',
};

const BUCKET_UNIT_FA: Record<AdminUserGrowthGranularity, string> = {
  day: 'روز',
  week: 'هفته',
  month: 'ماه',
};

interface FormattedGrowthPoint extends AdminUserGrowthPoint {
  tickLabel: string;
  tooltipLabel: string;
}

function formatBucketTick(isoDate: string, granularity: AdminUserGrowthGranularity): string {
  const j = isoDateToJalali(isoDate);
  if (!j) return isoDate;
  if (granularity === 'month') {
    return `${getJalaliMonthName(j.jm)} ${formatPersianNumber(j.jy % 100, { grouping: false }).padStart(2, '۰')}`;
  }
  return `${formatPersianNumber(j.jd, { grouping: false })} ${getJalaliMonthName(j.jm)}`;
}

function formatBucketTooltip(isoDate: string, granularity: AdminUserGrowthGranularity): string {
  const j = isoDateToJalali(isoDate);
  if (!j) return isoDate;
  if (granularity === 'month') {
    return `${getJalaliMonthName(j.jm)} ${formatPersianYear(j.jy)}`;
  }
  const full = formatJalaliDate(isoDate, 'long');
  if (granularity === 'week') {
    return `هفتهٔ ${full}`;
  }
  return full;
}

function formatGrowthDelta(current: number, previous: number | null): {
  text: string;
  toneClass: string;
} {
  if (previous === null) {
    return { text: 'از ابتدای راه‌اندازی', toneClass: 'text-ink-muted' };
  }
  if (previous === 0) {
    if (current === 0) {
      return { text: 'بدون تغییر نسبت به دورهٔ قبل', toneClass: 'text-ink-muted' };
    }
    return {
      text: `+${formatPersianNumber(current)} نفر نسبت به دورهٔ قبل`,
      toneClass: 'text-success font-medium',
    };
  }
  const diff = current - previous;
  const pct = Math.round((diff / previous) * 100);
  if (pct > 0) {
    return {
      text: `+${formatPersianNumber(pct)}٪ نسبت به دورهٔ قبل`,
      toneClass: 'text-success font-medium',
    };
  }
  if (pct < 0) {
    return {
      text: `−${formatPersianNumber(Math.abs(pct))}٪ نسبت به دورهٔ قبل`,
      toneClass: 'text-danger font-medium',
    };
  }
  return { text: 'برابر با دورهٔ قبل', toneClass: 'text-ink-muted' };
}

function formatDecimalPersian(val: number): string {
  if (!Number.isFinite(val)) return '۰';
  if (Number.isInteger(val)) return formatPersianNumber(val);
  const [intPart, decPart] = val.toFixed(1).split('.');
  return `${formatPersianNumber(Number(intPart))}٫${formatPersianNumber(Number(decPart), { grouping: false })}`;
}

interface CustomTooltipPayloadItem {
  payload?: FormattedGrowthPoint;
}

interface BarShapeProps {
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  fill?: string;
  payload?: FormattedGrowthPoint;
  isConfirmedLayer?: boolean;
}

function RoundedTopBarShape({
  x = 0,
  y = 0,
  width = 0,
  height = 0,
  fill,
  payload,
  isConfirmedLayer = false,
}: BarShapeProps) {
  if (width <= 0 || height <= 0) return null;
  const isTopSegment = !isConfirmedLayer || (payload?.unverified ?? 0) === 0;
  const r = isTopSegment ? Math.min(4, width / 2, height) : 0;
  if (r <= 0) {
    return <rect x={x} y={y} width={width} height={height} fill={fill} />;
  }
  const d = `M ${x},${y + height} L ${x},${y + r} Q ${x},${y} ${x + r},${y} L ${x + width - r},${y} Q ${x + width},${y} ${x + width},${y + r} L ${x + width},${y + height} Z`;
  return <path d={d} fill={fill} />;
}

function GrowthChartTooltip({
  active,
  payload,
  mode,
}: {
  active?: boolean;
  payload?: CustomTooltipPayloadItem[];
  mode: 'signups' | 'cumulative';
}) {
  if (!active || !payload || payload.length === 0) return null;
  const point = payload[0]?.payload;
  if (!point) return null;

  return (
    <div
      dir="rtl"
      className="rounded-lg border border-border-strong bg-overlay px-3 py-2.5 shadow-lg text-xs text-ink space-y-1.5 min-w-[168px]"
    >
      <p className="font-semibold text-ink border-b border-border pb-1">
        {point.tooltipLabel}
      </p>
      {mode === 'signups' ? (
        <div className="space-y-1 tabular-nums">
          <div className="flex items-center justify-between gap-4">
            <span className="text-ink-muted">کل عضویت‌ها</span>
            <strong className="font-bold text-ink">
              {formatPersianNumber(point.signups)} نفر
            </strong>
          </div>
          <div className="flex items-center justify-between gap-4">
            <span className="text-accent">ایمیل تأییدشده</span>
            <span className="font-semibold text-ink">
              {formatPersianNumber(point.confirmed)}
            </span>
          </div>
          <div className="flex items-center justify-between gap-4">
            <span className="text-warning">در انتظار تأیید</span>
            <span className="font-semibold text-ink">
              {formatPersianNumber(point.unverified)}
            </span>
          </div>
        </div>
      ) : (
        <div className="space-y-1 tabular-nums">
          <div className="flex items-center justify-between gap-4">
            <span className="text-ink-muted">کل اعضای تجمعی</span>
            <strong className="font-bold text-success">
              {formatPersianNumber(point.cumulative_total)} نفر
            </strong>
          </div>
          <div className="flex items-center justify-between gap-4">
            <span className="text-ink-muted">عضویت جدید این بازه</span>
            <span className="font-semibold text-ink">
              +{formatPersianNumber(point.signups)}
            </span>
          </div>
        </div>
      )}
    </div>
  );
}

function GrowthSkeleton({ compact }: { compact: boolean }) {
  return (
    <div role="status" aria-live="polite" className="space-y-4">
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-px bg-border border border-border rounded-xl overflow-hidden">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="bg-surface p-4 space-y-2">
            <div className="h-3 w-24 rounded bg-subtle animate-pulse" />
            <div className="h-6 w-14 rounded bg-subtle animate-pulse" />
            <div className="h-3 w-28 rounded bg-subtle animate-pulse" />
          </div>
        ))}
      </div>
      <div className={`grid gap-4 ${compact ? 'grid-cols-1' : 'grid-cols-1 xl:grid-cols-2'}`}>
        <div className="h-[280px] rounded-xl border border-border bg-subtle/40 animate-pulse" />
        {!compact && (
          <div className="h-[280px] rounded-xl border border-border bg-subtle/40 animate-pulse" />
        )}
      </div>
      <span className="sr-only">در حال بارگذاری نمودار رشد کاربران…</span>
    </div>
  );
}

export default function AdminUserGrowthSection({
  data,
  range,
  loading,
  isError,
  error,
  compact = false,
  onRangeChange,
  onRefetch,
  onOpenUsersTab,
}: AdminUserGrowthSectionProps) {
  const gradientId = useId().replace(/:/g, '');
  const [compactChartMode, setCompactChartMode] = useState<'signups' | 'cumulative'>('signups');

  const prefersReducedMotion =
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const granularity: AdminUserGrowthGranularity = data?.granularity || 'day';
  const summary = data?.summary;

  const rawSeries = data?.series;
  const chartData = useMemo<FormattedGrowthPoint[]>(() => {
    const raw = Array.isArray(rawSeries) ? rawSeries : [];
    return raw.map((item) => ({
      ...item,
      tickLabel: formatBucketTick(item.bucket_date, granularity),
      tooltipLabel: formatBucketTooltip(item.bucket_date, granularity),
    }));
  }, [rawSeries, granularity]);

  const migrationMissing = isUserGrowthMigrationMissingError(error);
  const delta = summary
    ? formatGrowthDelta(summary.signups_in_range, summary.signups_prev_range)
    : null;

  const peakLabel =
    summary && summary.peak_bucket_count > 0 && summary.peak_bucket_date
      ? `اوج: ${formatPersianNumber(summary.peak_bucket_count)} نفر (${formatBucketTick(summary.peak_bucket_date, granularity)})`
      : `میانگین ${formatDecimalPersian(summary?.avg_per_bucket ?? 0)} نفر در هر ${BUCKET_UNIT_FA[granularity]}`;

  const renderSignupsBarChart = () => (
    <div className="border border-border rounded-xl bg-surface p-4 space-y-3">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div className="space-y-0.5">
          <h4 className="text-sm font-bold text-ink">عضویت‌های جدید در طول زمان</h4>
          <p className="text-xs text-ink-muted tabular-nums">
            {summary && summary.signups_in_range === 0
              ? 'در این بازه عضویت جدیدی ثبت نشده است'
              : `میانگین ${formatDecimalPersian(summary?.avg_per_bucket ?? 0)} نفر در هر ${BUCKET_UNIT_FA[granularity]}`}
          </p>
        </div>
        <div className="flex items-center gap-3 text-xs text-ink-muted">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-[2px] bg-accent shrink-0" aria-hidden="true" />
            <span>تأییدشده</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-[2px] bg-warning shrink-0" aria-hidden="true" />
            <span>در انتظار تأیید</span>
          </span>
        </div>
      </div>

      {chartData.length === 0 ? (
        <div className="h-[224px] flex items-center justify-center text-xs text-ink-muted border border-dashed border-border rounded-lg">
          داده‌ای برای نمایش در این بازه ثبت نشده است.
        </div>
      ) : (
        <div dir="ltr" className="h-[224px] w-full min-w-0">
          <ResponsiveContainer
            width="100%"
            height="100%"
            minWidth={0}
            initialDimension={{ width: 520, height: 224 }}
          >
            <BarChart
              data={chartData}
              margin={{ top: 10, right: 12, left: 0, bottom: 2 }}
              barCategoryGap="24%"
            >
              <CartesianGrid stroke="var(--color-border)" strokeDasharray="3 3" vertical={false} />
              <XAxis
                dataKey="tickLabel"
                tick={{ fill: 'var(--color-ink-muted)', fontSize: 11 }}
                tickLine={false}
                tickMargin={6}
                axisLine={{ stroke: 'var(--color-border)' }}
                interval="preserveStartEnd"
                minTickGap={22}
              />
              <YAxis
                allowDecimals={false}
                tick={{ fill: 'var(--color-ink-muted)', fontSize: 11 }}
                tickLine={false}
                tickMargin={6}
                axisLine={false}
                tickFormatter={(v: number) => formatPersianNumber(v)}
                domain={[0, (max: number) => Math.max(max, 4)]}
                width={38}
              />
              <Tooltip
                cursor={{ fill: 'var(--color-subtle)', opacity: 0.6 }}
                content={<GrowthChartTooltip mode="signups" />}
              />
              <Bar
                dataKey="confirmed"
                name="تأییدشده"
                stackId="signups"
                fill="var(--color-accent)"
                shape={(props: BarShapeProps) => <RoundedTopBarShape {...props} isConfirmedLayer />}
                maxBarSize={28}
                isAnimationActive={!prefersReducedMotion}
                animationDuration={200}
              />
              <Bar
                dataKey="unverified"
                name="در انتظار تأیید"
                stackId="signups"
                fill="var(--color-warning)"
                shape={(props: BarShapeProps) => <RoundedTopBarShape {...props} />}
                maxBarSize={28}
                isAnimationActive={!prefersReducedMotion}
                animationDuration={200}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );

  const renderCumulativeAreaChart = () => (
    <div className="border border-border rounded-xl bg-surface p-4 space-y-3">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div className="space-y-0.5">
          <h4 className="text-sm font-bold text-ink">رشد تجمعی کل کاربران</h4>
          <p className="text-xs text-ink-muted tabular-nums">
            کل اعضا تا امروز: {formatPersianNumber(summary?.total_users ?? 0)} نفر
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 text-xs text-ink-muted">
          <span className="w-2.5 h-2.5 rounded-[2px] bg-success shrink-0" aria-hidden="true" />
          <span>مجموع کاربران</span>
        </span>
      </div>

      {chartData.length === 0 ? (
        <div className="h-[224px] flex items-center justify-center text-xs text-ink-muted border border-dashed border-border rounded-lg">
          داده‌ای برای نمایش در این بازه ثبت نشده است.
        </div>
      ) : (
        <div dir="ltr" className="h-[224px] w-full min-w-0">
          <ResponsiveContainer
            width="100%"
            height="100%"
            minWidth={0}
            initialDimension={{ width: 520, height: 224 }}
          >
            <AreaChart
              data={chartData}
              margin={{ top: 10, right: 12, left: 0, bottom: 2 }}
            >
              <defs>
                <linearGradient id={`cumulative-fill-${gradientId}`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="var(--color-success)" stopOpacity={0.24} />
                  <stop offset="95%" stopColor="var(--color-success)" stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid stroke="var(--color-border)" strokeDasharray="3 3" vertical={false} />
              <XAxis
                dataKey="tickLabel"
                tick={{ fill: 'var(--color-ink-muted)', fontSize: 11 }}
                tickLine={false}
                tickMargin={6}
                axisLine={{ stroke: 'var(--color-border)' }}
                interval="preserveStartEnd"
                minTickGap={22}
              />
              <YAxis
                allowDecimals={false}
                tick={{ fill: 'var(--color-ink-muted)', fontSize: 11 }}
                tickLine={false}
                tickMargin={6}
                axisLine={false}
                tickFormatter={(v: number) => formatPersianNumber(v)}
                width={44}
                domain={[
                  (min: number) => Math.max(0, Math.floor(min * 0.92)),
                  (max: number) => Math.max(max + 1, Math.ceil(max * 1.05)),
                ]}
              />
              <Tooltip content={<GrowthChartTooltip mode="cumulative" />} />
              <Area
                type="monotone"
                dataKey="cumulative_total"
                name="کل کاربران"
                stroke="var(--color-success)"
                strokeWidth={2}
                fill={`url(#cumulative-fill-${gradientId})`}
                activeDot={{ r: 4, fill: 'var(--color-success)', stroke: 'var(--color-surface)', strokeWidth: 2 }}
                isAnimationActive={!prefersReducedMotion}
                animationDuration={200}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );

  return (
    <section aria-label="روند رشد و آمار عضویت کاربران" className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-0.5">
          <h3 className="text-base font-bold text-ink">روند رشد و عضویت کاربران</h3>
          <p className="text-xs text-ink-muted">
            {GRANULARITY_LABELS_FA[granularity]} · آمار ثبت‌نام، نرخ تأیید ایمیل و رشد تجمعی اعضا
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            role="group"
            aria-label="بازهٔ زمانی نمودار رشد کاربران"
            className="inline-flex items-center gap-1 p-1 bg-subtle rounded-lg overflow-x-auto max-w-full"
          >
            {RANGE_OPTIONS.map((opt) => {
              const active = range === opt.key;
              return (
                <button
                  key={opt.key}
                  type="button"
                  aria-pressed={active}
                  onClick={() => onRangeChange(opt.key)}
                  className={`min-h-[40px] px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    active
                      ? 'bg-surface text-ink font-semibold shadow-sm'
                      : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          {onOpenUsersTab && (
            <button
              type="button"
              onClick={onOpenUsersTab}
              className="min-h-[40px] px-3.5 py-2 rounded-lg border border-border-strong bg-surface text-xs font-semibold text-ink hover:border-accent hover:text-accent inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <span>فهرست کاربران</span>
              <ArrowLeft className="w-3.5 h-3.5" strokeWidth={1.8} aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      {loading ? (
        <GrowthSkeleton compact={compact} />
      ) : migrationMissing ? (
        <div
          role="status"
          className="border border-warning/40 bg-warning-soft/30 rounded-xl p-4 space-y-2 text-xs text-ink-muted"
        >
          <p className="font-semibold text-ink">
            مهاجرت آمار رشد کاربران هنوز روی پایگاه داده اجرا نشده است
          </p>
          <p>برای فعال‌سازی نمودارهای رشد عضویت، فایل SQL زیر را با دستور supabase db push اعمال کنید:</p>
          <code
            dir="ltr"
            className="inline-block max-w-full overflow-x-auto break-all px-2.5 py-1 rounded-md bg-surface border border-border text-[11px] text-ink font-mono"
          >
            supabase/migrations/20270101020000_admin_user_growth_stats_rpc.sql
          </code>
        </div>
      ) : isError || !summary ? (
        <div role="alert" className="border border-border rounded-xl p-5 text-center space-y-2.5">
          <p className="text-xs font-medium text-danger">
            خطا در دریافت آمار و نمودارهای رشد کاربران.
          </p>
          <button
            type="button"
            onClick={onRefetch}
            className="inline-flex items-center gap-1.5 min-h-[40px] px-4 py-2 rounded-lg border border-border-strong bg-surface text-xs font-semibold text-ink hover:border-accent hover:text-accent cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>تلاش مجدد</span>
          </button>
        </div>
      ) : (
        <>
          {/* 4-column hairline-divided summary metrics strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-px bg-border border border-border rounded-xl overflow-hidden">
            <div className="bg-surface p-4 space-y-1">
              <p className="text-xs text-ink-muted">عضویت در این بازه</p>
              <p className="text-xl font-bold text-ink tabular-nums">
                {formatPersianNumber(summary.signups_in_range)}
              </p>
              {delta && (
                <p className={`text-xs tabular-nums ${delta.toneClass}`}>{delta.text}</p>
              )}
            </div>

            <div className="bg-surface p-4 space-y-1">
              <p className="text-xs text-ink-muted">عضویت ۷ و ۳۰ روز اخیر</p>
              <p className="text-xl font-bold text-ink tabular-nums">
                +{formatPersianNumber(summary.signups_7d)}
              </p>
              <p className="text-xs text-ink-muted tabular-nums">
                {formatPersianNumber(summary.signups_24h)} امروز · {formatPersianNumber(summary.signups_30d)} در ۳۰ روز
              </p>
            </div>

            <div className="bg-surface p-4 space-y-1">
              <p className="text-xs text-ink-muted">نرخ تأیید ایمیل</p>
              <p className="text-xl font-bold text-ink tabular-nums">
                {formatDecimalPersian(summary.confirmation_rate)}٪
              </p>
              <p className="text-xs text-ink-muted tabular-nums">
                {formatPersianNumber(summary.confirmed_users)} تأییدشده ·{' '}
                <span className={summary.unverified_users > 0 ? 'text-warning font-medium' : ''}>
                  {formatPersianNumber(summary.unverified_users)} تأییدنشده
                </span>
              </p>
            </div>

            <div className="bg-surface p-4 space-y-1">
              <p className="text-xs text-ink-muted">کاربران فعال (۳۰ روز)</p>
              <p className="text-xl font-bold text-ink tabular-nums">
                {formatPersianNumber(summary.active_30d)}
              </p>
              <p className="text-xs text-ink-muted tabular-nums truncate" title={peakLabel}>
                {peakLabel}
              </p>
            </div>
          </div>

          {compact ? (
            <div className="space-y-3">
              <div
                role="group"
                aria-label="انتخاب نوع نمودار رشد کاربران"
                className="inline-flex items-center gap-1 p-1 bg-subtle rounded-lg"
              >
                <button
                  type="button"
                  aria-pressed={compactChartMode === 'signups'}
                  onClick={() => setCompactChartMode('signups')}
                  className={`min-h-[40px] px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                    compactChartMode === 'signups'
                      ? 'bg-surface text-ink font-semibold shadow-sm'
                      : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  عضویت‌های جدید
                </button>
                <button
                  type="button"
                  aria-pressed={compactChartMode === 'cumulative'}
                  onClick={() => setCompactChartMode('cumulative')}
                  className={`min-h-[40px] px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                    compactChartMode === 'cumulative'
                      ? 'bg-surface text-ink font-semibold shadow-sm'
                      : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  رشد تجمعی کل کاربران
                </button>
              </div>
              {compactChartMode === 'signups'
                ? renderSignupsBarChart()
                : renderCumulativeAreaChart()}
            </div>
          ) : (
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
              {renderSignupsBarChart()}
              {renderCumulativeAreaChart()}
            </div>
          )}
        </>
      )}
    </section>
  );
}
