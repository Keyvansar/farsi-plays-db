import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import ErrorBoundary from './ErrorBoundary';
import {
  classifyError,
  createErrorReport,
  getSanitizedCurrentUrl,
  isAllowedTelemetryEndpoint,
  sendErrorTelemetry,
  type ErrorLogReport,
} from '../../utils/errorReporting';

function Boom({ error }: { error?: Error }): React.ReactElement {
  throw error ?? new Error('Unexpected render failure');
}

describe('ErrorBoundary', () => {
  beforeEach(() => {
    window.sessionStorage.clear();
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.spyOn(console, 'groupCollapsed').mockImplementation(() => {});
    vi.spyOn(console, 'groupEnd').mockImplementation(() => {});
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('renders children normally when no error occurs', () => {
    render(
      <ErrorBoundary boundaryName="TestSection">
        <div>محتوای عادی صفحه</div>
      </ErrorBoundary>,
    );

    expect(screen.getByText('محتوای عادی صفحه')).toBeInTheDocument();
  });

  it('logs structured diagnostics, stores error report in sessionStorage, and allows retry recovery', async () => {
    const user = userEvent.setup();
    const onReset = vi.fn();
    const onError = vi.fn<(report: ErrorLogReport) => void>();
    let shouldThrow = true;

    function ToggleCrash() {
      if (shouldThrow) {
        throw new Error('Play metadata missing');
      }
      return <div>بازیابی با موفقیت انجام شد</div>;
    }

    render(
      <ErrorBoundary boundaryName="PlayPageView" onReset={onReset} onError={onError}>
        <ToggleCrash />
      </ErrorBoundary>,
    );

    expect(screen.getByRole('alert')).toBeInTheDocument();
    expect(screen.getByText('خطایی در نمایش این بخش رخ داده است')).toBeInTheDocument();

    expect(onError).toHaveBeenCalledTimes(1);
    const report = onError.mock.calls[0][0];
    expect(report.boundary).toBe('PlayPageView');
    expect(report.category).toBe('runtime');
    expect(report.message).toBe('Play metadata missing');
    expect(report.errorId).toMatch(/^ERR-\d{8}-[A-Z0-9]{4}$/);
    expect(report.componentStack).toContain('ToggleCrash');

    expect(console.error).toHaveBeenCalledWith(
      expect.stringContaining(`[ErrorBoundary:PlayPageView] ${report.errorId}`),
      expect.objectContaining({ report }),
    );

    const stored = JSON.parse(window.sessionStorage.getItem('fpdb:error_logs') || '[]');
    expect(stored).toHaveLength(1);
    expect(stored[0].errorId).toBe(report.errorId);

    // Reference ID and technical details are rendered
    expect(screen.getByText(report.errorId)).toBeInTheDocument();
    expect(screen.getByText(/Play metadata missing/)).toBeInTheDocument();

    // Retry resets the boundary and invokes onReset
    shouldThrow = false;
    await user.click(screen.getByRole('button', { name: 'تلاش دوباره' }));

    expect(onReset).toHaveBeenCalledTimes(1);
    expect(screen.getByText('بازیابی با موفقیت انجام شد')).toBeInTheDocument();
  });

  it('tailors recovery messaging and actions for dynamic chunk load errors', () => {
    const chunkError = new Error(
      'Failed to fetch dynamically imported module: /assets/AdminView.js',
    );

    render(
      <ErrorBoundary boundaryName="AdminView">
        <Boom error={chunkError} />
      </ErrorBoundary>,
    );

    expect(
      screen.getByText('نسخهٔ تازه‌ای منتشر شده یا فایل این صفحه بارگذاری نشد'),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'بارگذاری مجدد صفحه' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'بازگشت به صفحهٔ اصلی' })).toBeInTheDocument();
  });

  it('automatically resets when resetKeys change', () => {
    const { rerender } = render(
      <ErrorBoundary boundaryName="RouteTest" resetKeys={['/broken']}>
        <Boom />
      </ErrorBoundary>,
    );

    expect(screen.getByRole('alert')).toBeInTheDocument();

    rerender(
      <ErrorBoundary boundaryName="RouteTest" resetKeys={['/works']}>
        <div>صفحهٔ جدید بدون خطا</div>
      </ErrorBoundary>,
    );

    expect(screen.getByText('صفحهٔ جدید بدون خطا')).toBeInTheDocument();
  });

  it('copies formatted diagnostic details to clipboard when requested', async () => {
    const user = userEvent.setup();
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText },
      configurable: true,
    });

    render(
      <ErrorBoundary boundaryName="GlobalApp">
        <Boom error={new TypeError('Cannot read properties of undefined')} />
      </ErrorBoundary>,
    );

    await user.click(screen.getByRole('button', { name: 'کپی جزئیات خطا' }));

    expect(writeText).toHaveBeenCalledTimes(1);
    const copiedText = writeText.mock.calls[0][0] as string;
    expect(copiedText).toContain('Boundary: GlobalApp');
    expect(copiedText).toContain('TypeError: Cannot read properties of undefined');
    expect(screen.getByText('کپی شد')).toBeInTheDocument();
  });

  it('classifies errors accurately and strips URL hash fragments when capturing diagnostics', () => {
    expect(classifyError(new Error('ChunkLoadError: Loading chunk 4 failed'))).toBe('chunk');
    expect(classifyError(new TypeError('Failed to fetch'))).toBe('network');
    expect(classifyError(new RangeError('Maximum call stack size exceeded'))).toBe('runtime');

    window.history.pushState({}, '', '/reset-password?mode=recover#access_token=secret123');
    const sanitized = getSanitizedCurrentUrl();
    expect(sanitized).toContain('/reset-password?mode=recover');
    expect(sanitized).not.toContain('access_token');
    expect(sanitized).not.toContain('secret123');
  });

  it('hides raw error messages and component stack in production mode (DOM and clipboard)', async () => {
    const user = userEvent.setup();
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText },
      configurable: true,
    });

    const onError = vi.fn<(report: ErrorLogReport) => void>();

    render(
      <ErrorBoundary
        boundaryName="ProductionSection"
        showTechnicalDetails={false}
        onError={onError}
      >
        <Boom error={new Error('Internal postgres constraint detail xyz')} />
      </ErrorBoundary>,
    );

    const report = onError.mock.calls[0][0];
    // Reference ID and friendly Persian UI remain visible
    expect(screen.getByText(report.errorId)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'تلاش دوباره' })).toBeInTheDocument();

    // Technical details accordion and raw error message must NOT be rendered in DOM
    expect(screen.queryByText('مشاهدهٔ جزئیات فنی')).not.toBeInTheDocument();
    expect(screen.queryByText(/Internal postgres constraint detail xyz/)).not.toBeInTheDocument();

    // Clipboard copy includes reference metadata but omits raw error message and component stack
    await user.click(screen.getByRole('button', { name: 'کپی جزئیات خطا' }));
    expect(writeText).toHaveBeenCalledTimes(1);
    const copiedText = writeText.mock.calls[0][0] as string;
    expect(copiedText).toContain(`Error ID: ${report.errorId}`);
    expect(copiedText).toContain('Boundary: ProductionSection');
    expect(copiedText).not.toContain('Internal postgres constraint detail xyz');
    expect(copiedText).not.toContain('Component Stack:');
  });

  it('validates telemetry endpoints and sends sanitized payloads without throwing', () => {
    expect(isAllowedTelemetryEndpoint('https://telemetry.farsiplays.ir/ingest')).toBe(true);
    expect(isAllowedTelemetryEndpoint('/api/errors')).toBe(true);
    expect(isAllowedTelemetryEndpoint('http://insecure.example.com/ingest')).toBe(false);
    expect(isAllowedTelemetryEndpoint('javascript:alert(1)')).toBe(false);
    expect(isAllowedTelemetryEndpoint('//protocol-relative.example.com')).toBe(false);
    expect(isAllowedTelemetryEndpoint('')).toBe(false);

    const sendBeacon = vi.fn().mockReturnValue(true);
    Object.defineProperty(navigator, 'sendBeacon', {
      value: sendBeacon,
      configurable: true,
    });

    const report = createErrorReport(new Error('Client render failure'), 'CatalogView', 'at CatalogView');
    expect(sendErrorTelemetry(report, '')).toBe(false);
    expect(sendErrorTelemetry(report, 'http://evil.example/log')).toBe(false);
    expect(sendBeacon).not.toHaveBeenCalled();

    expect(sendErrorTelemetry(report, 'https://telemetry.farsiplays.ir/v1/errors')).toBe(true);
    expect(sendBeacon).toHaveBeenCalledTimes(1);
    expect(sendBeacon.mock.calls[0][0]).toBe('https://telemetry.farsiplays.ir/v1/errors');
  });
});
