import React from 'react';
import {
  AlertTriangle,
  Check,
  ChevronDown,
  Copy,
  Home,
  RefreshCw,
  RotateCcw,
} from 'lucide-react';

import {
  classifyError,
  createErrorReport,
  formatReportForClipboard,
  logErrorReport,
  persistErrorReport,
  sendErrorTelemetry,
  shouldExposeTechnicalDetails,
  type ErrorCategory,
  type ErrorLogReport,
} from '../../utils/errorReporting';

export interface ErrorBoundaryProps {
  children: React.ReactNode;
  boundaryName?: string;
  resetKeys?: ReadonlyArray<unknown>;
  onReset?: () => void;
  onError?: (report: ErrorLogReport) => void;
  /** Override whether raw error messages & component stacks are visible (defaults to DEV or VITE_SHOW_ERROR_DETAILS=true). */
  showTechnicalDetails?: boolean;
}

interface ErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
  errorInfo: React.ErrorInfo | null;
  report: ErrorLogReport | null;
  retryCount: number;
  copied: boolean;
  detailsOpen: boolean;
}

function haveResetKeysChanged(
  prevKeys?: ReadonlyArray<unknown>,
  nextKeys?: ReadonlyArray<unknown>,
): boolean {
  if (prevKeys === nextKeys) return false;
  if (!prevKeys || !nextKeys) return true;
  if (prevKeys.length !== nextKeys.length) return true;
  for (let i = 0; i < prevKeys.length; i += 1) {
    if (!Object.is(prevKeys[i], nextKeys[i])) return true;
  }
  return false;
}

const RECOVERY_COPY: Record<
  ErrorCategory,
  { title: string; description: string; hint: string }
> = {
  chunk: {
    title: 'نسخهٔ تازه‌ای منتشر شده یا فایل این صفحه بارگذاری نشد',
    description:
      'به نظر می‌رسد بخشی از کد صفحه در دسترس نبوده یا نسخهٔ جدیدی از سامانه منتشر شده است.',
    hint: 'بارگذاری مجدد کامل صفحه معمولاً این مشکل را بلافاصله برطرف می‌کند.',
  },
  network: {
    title: 'اختلال در ارتباط با شبکه یا سرور',
    description:
      'دریافت اطلاعات این بخش با خطای ارتباطی متوقف شد. لطفاً اتصال اینترنت خود را بررسی کنید.',
    hint: 'پس از اطمینان از اتصال، دوباره تلاش کنید یا صفحه را مجدداً بارگذاری نمایید.',
  },
  runtime: {
    title: 'خطایی در نمایش این بخش رخ داده است',
    description:
      'متأسفانه پردازش این صفحه با مشکل غیرمنتظره‌ای روبه‌رو شد. داده‌های ذخیره‌شدهٔ شما در امان است.',
    hint: 'می‌توانید همین بخش را دوباره بارگذاری کنید، صفحه را تازه‌سازی نمایید یا به صفحهٔ اصلی بازگردید.',
  },
};

export default class ErrorBoundary extends React.Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  private copyResetTimer: ReturnType<typeof setTimeout> | null = null;

  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = {
      hasError: false,
      error: null,
      errorInfo: null,
      report: null,
      retryCount: 0,
      copied: false,
      detailsOpen: false,
    };
  }

  static getDerivedStateFromError(error: Error): Partial<ErrorBoundaryState> {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo): void {
    const boundaryName = this.props.boundaryName || 'Global';
    const report = createErrorReport(error, boundaryName, errorInfo.componentStack);

    this.setState({ errorInfo, report });

    logErrorReport(report, error, errorInfo);
    persistErrorReport(report);
    sendErrorTelemetry(report);
    this.props.onError?.(report);
  }

  componentDidUpdate(prevProps: ErrorBoundaryProps): void {
    if (
      this.state.hasError &&
      haveResetKeysChanged(prevProps.resetKeys, this.props.resetKeys)
    ) {
      this.resetBoundary(false);
    }
  }

  componentWillUnmount(): void {
    if (this.copyResetTimer) {
      clearTimeout(this.copyResetTimer);
      this.copyResetTimer = null;
    }
  }

  private resetBoundary(incrementRetry: boolean): void {
    if (this.copyResetTimer) {
      clearTimeout(this.copyResetTimer);
      this.copyResetTimer = null;
    }
    this.props.onReset?.();
    this.setState((prev) => ({
      hasError: false,
      error: null,
      errorInfo: null,
      report: null,
      retryCount: incrementRetry ? prev.retryCount + 1 : 0,
      copied: false,
      detailsOpen: false,
    }));
  }

  handleRetry = (): void => {
    this.resetBoundary(true);
  };

  handleReload = (): void => {
    window.location.reload();
  };

  handleGoHome = (): void => {
    window.location.assign('/');
  };

  handleCopyDetails = async (): Promise<void> => {
    const { report, error, errorInfo } = this.state;
    const effectiveReport =
      report ??
      (error
        ? createErrorReport(error, this.props.boundaryName || 'Global', errorInfo?.componentStack)
        : null);
    if (!effectiveReport) return;

    const includeTechnicalDetails = shouldExposeTechnicalDetails(
      this.props.showTechnicalDetails,
    );
    const payload = formatReportForClipboard(effectiveReport, {
      includeTechnicalDetails,
    });
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(payload);
        this.setState({ copied: true });
        if (this.copyResetTimer) clearTimeout(this.copyResetTimer);
        this.copyResetTimer = setTimeout(() => {
          this.setState({ copied: false });
          this.copyResetTimer = null;
        }, 2500);
      }
    } catch {
      // Clipboard access denied; user can still read details from the expandable panel.
    }
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    const { error, report, retryCount, copied, detailsOpen } = this.state;
    const category = report?.category ?? classifyError(error);
    const copy = RECOVERY_COPY[category];
    const isChunkError = category === 'chunk';
    const isRepeatedFailure = retryCount > 0;
    const errorId = report?.errorId;
    const showTechnicalDetails = shouldExposeTechnicalDetails(
      this.props.showTechnicalDetails,
    );

    return (
      <div
        role="alert"
        aria-live="assertive"
        className="min-h-[420px] flex items-center justify-center p-6 sm:p-8"
        dir="rtl"
      >
        <div className="w-full max-w-lg rounded-2xl bg-surface border border-border shadow-sm p-6 sm:p-8 text-center">
          <div className="w-12 h-12 rounded-full bg-warning-soft text-warning inline-flex items-center justify-center mb-4">
            <AlertTriangle className="w-6 h-6" strokeWidth={1.75} aria-hidden="true" />
          </div>

          <h2 className="text-lg sm:text-xl font-bold text-ink mb-2">{copy.title}</h2>
          <p className="text-sm text-ink-muted leading-relaxed mb-2">{copy.description}</p>
          <p className="text-xs text-ink-muted/90 leading-relaxed mb-5">
            {isRepeatedFailure
              ? 'تلاش مجدد این بخش دوباره با خطا مواجه شد. پیشنهاد می‌شود صفحه را به‌طور کامل بارگذاری مجدد کنید یا به صفحهٔ اصلی برگردید.'
              : copy.hint}
          </p>

          <div className="flex flex-wrap items-center justify-center gap-2.5 mb-5">
            {isChunkError || isRepeatedFailure ? (
              <>
                <button
                  type="button"
                  onClick={this.handleReload}
                  className="inline-flex items-center justify-center gap-2 min-h-[42px] px-4 py-2 bg-accent text-accent-fg rounded-lg text-sm font-semibold hover:bg-accent-hover transition-colors cursor-pointer"
                >
                  <RefreshCw className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
                  <span>بارگذاری مجدد صفحه</span>
                </button>
                <button
                  type="button"
                  onClick={this.handleGoHome}
                  className="inline-flex items-center justify-center gap-2 min-h-[42px] px-4 py-2 bg-surface border border-border-strong text-ink rounded-lg text-sm font-medium hover:bg-subtle transition-colors cursor-pointer"
                >
                  <Home className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
                  <span>بازگشت به صفحهٔ اصلی</span>
                </button>
                {!isChunkError && (
                  <button
                    type="button"
                    onClick={this.handleRetry}
                    className="inline-flex items-center justify-center gap-2 min-h-[42px] px-3.5 py-2 text-ink-muted hover:text-ink rounded-lg text-sm font-medium hover:bg-subtle transition-colors cursor-pointer"
                  >
                    <RotateCcw className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
                    <span>تلاش دوباره</span>
                  </button>
                )}
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={this.handleRetry}
                  className="inline-flex items-center justify-center gap-2 min-h-[42px] px-4 py-2 bg-accent text-accent-fg rounded-lg text-sm font-semibold hover:bg-accent-hover transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
                  <span>تلاش دوباره</span>
                </button>
                <button
                  type="button"
                  onClick={this.handleReload}
                  className="inline-flex items-center justify-center gap-2 min-h-[42px] px-4 py-2 bg-surface border border-border-strong text-ink rounded-lg text-sm font-medium hover:bg-subtle transition-colors cursor-pointer"
                >
                  <RefreshCw className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
                  <span>بارگذاری مجدد صفحه</span>
                </button>
                <button
                  type="button"
                  onClick={this.handleGoHome}
                  className="inline-flex items-center justify-center gap-2 min-h-[42px] px-3.5 py-2 text-ink-muted hover:text-ink rounded-lg text-sm font-medium hover:bg-subtle transition-colors cursor-pointer"
                >
                  <Home className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
                  <span>صفحهٔ اصلی</span>
                </button>
              </>
            )}
          </div>

          <div className="pt-4 border-t border-border text-start">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-ink-muted">
              {errorId ? (
                <span>
                  شناسهٔ خطا:{' '}
                  <code className="font-mono text-ink bg-subtle px-1.5 py-0.5 rounded" dir="ltr">
                    {errorId}
                  </code>
                </span>
              ) : (
                <span>اطلاعات عیب‌یابی</span>
              )}

              <button
                type="button"
                onClick={this.handleCopyDetails}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium text-ink-muted hover:text-ink hover:bg-subtle transition-colors cursor-pointer"
              >
                {copied ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-success" strokeWidth={2} aria-hidden="true" />
                    <span className="text-success">کپی شد</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
                    <span>کپی جزئیات خطا</span>
                  </>
                )}
              </button>
            </div>

            {showTechnicalDetails && (
              <details
                open={detailsOpen}
                onToggle={(event) =>
                  this.setState({ detailsOpen: event.currentTarget.open })
                }
                className="mt-3"
              >
                <summary className="inline-flex items-center gap-1 text-xs font-medium text-ink-muted hover:text-ink cursor-pointer select-none list-none">
                  <ChevronDown
                    className={`w-3.5 h-3.5 transition-transform ${detailsOpen ? 'rotate-180' : ''}`}
                    strokeWidth={2}
                    aria-hidden="true"
                  />
                  <span>مشاهدهٔ جزئیات فنی</span>
                </summary>
                <div
                  dir="ltr"
                  className="mt-2 p-3 rounded-lg bg-subtle border border-border text-left text-xs font-mono text-ink-muted space-y-1.5 max-h-48 overflow-auto"
                >
                  <div className="text-ink font-semibold break-words">
                    {error?.name || 'Error'}: {error?.message || 'Unknown error'}
                  </div>
                  {report && (
                    <div className="opacity-80 [overflow-wrap:anywhere]">
                      Boundary: {report.boundary} | Category: {report.category} | Time:{' '}
                      {report.timestamp}
                    </div>
                  )}
                  {report?.url && (
                    <div className="opacity-80 [overflow-wrap:anywhere]">URL: {report.url}</div>
                  )}
                  {report?.componentStack && (
                    <pre className="whitespace-pre-wrap break-words opacity-75 pt-1 border-t border-border/60">
                      {report.componentStack}
                    </pre>
                  )}
                </div>
              </details>
            )}
          </div>
        </div>
      </div>
    );
  }
}
