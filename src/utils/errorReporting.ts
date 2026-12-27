import type React from 'react';

export type ErrorCategory = 'chunk' | 'network' | 'runtime';

export interface ErrorLogReport {
  errorId: string;
  boundary: string;
  category: ErrorCategory;
  timestamp: string;
  name: string;
  message: string;
  stack?: string;
  componentStack?: string;
  url: string;
  online: boolean;
  userAgent: string;
  viewport: string;
}

const ERROR_LOG_STORAGE_KEY = 'fpdb:error_logs';
const MAX_STORED_ERROR_LOGS = 10;

const CHUNK_ERROR_PATTERNS = [
  /ChunkLoadError/i,
  /Loading chunk [\w-]+ failed/i,
  /Failed to fetch dynamically imported module/i,
  /Importing a module script failed/i,
  /error loading dynamically imported module/i,
];

const NETWORK_ERROR_PATTERNS = [
  /NetworkError/i,
  /Failed to fetch/i,
  /Load failed/i,
  /ERR_INTERNET_DISCONNECTED/i,
];

export function classifyError(error: Error | null): ErrorCategory {
  if (!error) return 'runtime';
  const haystack = `${error.name || ''} ${error.message || ''}`;
  if (CHUNK_ERROR_PATTERNS.some((pattern) => pattern.test(haystack))) {
    return 'chunk';
  }
  if (
    (typeof navigator !== 'undefined' && navigator.onLine === false) ||
    NETWORK_ERROR_PATTERNS.some((pattern) => pattern.test(haystack))
  ) {
    return 'network';
  }
  return 'runtime';
}

const SENSITIVE_AUTH_QUERY_PARAMS = new Set([
  'code',
  'token',
  'token_hash',
  'access_token',
  'refresh_token',
  'id_token',
  'provider_token',
  'provider_refresh_token',
  'type',
]);

export function sanitizeUrlForErrorReport(rawUrl: string): string {
  if (!rawUrl || typeof rawUrl !== 'string') return '';
  try {
    const parsed = new URL(rawUrl);
    const keysToDelete: string[] = [];
    parsed.searchParams.forEach((_value, key) => {
      if (SENSITIVE_AUTH_QUERY_PARAMS.has(key.toLowerCase())) {
        keysToDelete.push(key);
      }
    });
    for (const key of keysToDelete) {
      parsed.searchParams.delete(key);
    }
    const cleanSearch = parsed.searchParams.toString();
    return `${parsed.origin}${parsed.pathname}${cleanSearch ? `?${cleanSearch}` : ''}`;
  } catch {
    return '';
  }
}

export function getSanitizedCurrentUrl(): string {
  if (typeof window === 'undefined' || !window.location) return '';
  try {
    const { origin, pathname, search } = window.location;
    // Strip hash fragments and sensitive OAuth/PKCE/recovery query params.
    return sanitizeUrlForErrorReport(`${origin}${pathname}${search}`);
  } catch {
    return '';
  }
}

function generateErrorId(): string {
  const now = new Date();
  const y = now.getUTCFullYear();
  const m = String(now.getUTCMonth() + 1).padStart(2, '0');
  const d = String(now.getUTCDate()).padStart(2, '0');
  const rand = Math.random().toString(36).slice(2, 6).toUpperCase().padEnd(4, '0');
  return `ERR-${y}${m}${d}-${rand}`;
}

export function createErrorReport(
  error: Error,
  boundaryName: string,
  componentStack?: string | null,
): ErrorLogReport {
  return {
    errorId: generateErrorId(),
    boundary: boundaryName,
    category: classifyError(error),
    timestamp: new Date().toISOString(),
    name: error.name || 'Error',
    message: error.message || 'Unknown error',
    stack: error.stack,
    componentStack: componentStack?.trim() || undefined,
    url: getSanitizedCurrentUrl(),
    online: typeof navigator !== 'undefined' ? navigator.onLine : true,
    userAgent: typeof navigator !== 'undefined' ? navigator.userAgent : '',
    viewport:
      typeof window !== 'undefined'
        ? `${window.innerWidth}x${window.innerHeight}`
        : 'unknown',
  };
}

export function persistErrorReport(report: ErrorLogReport): void {
  if (typeof window === 'undefined') return;
  try {
    const raw = window.sessionStorage.getItem(ERROR_LOG_STORAGE_KEY);
    const parsed = raw ? (JSON.parse(raw) as unknown) : [];
    const existing = Array.isArray(parsed) ? parsed : [];
    const next = [...existing, report].slice(-MAX_STORED_ERROR_LOGS);
    window.sessionStorage.setItem(ERROR_LOG_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota or private-mode restrictions.
  }
}

export function logErrorReport(
  report: ErrorLogReport,
  error: Error,
  errorInfo: React.ErrorInfo,
): void {
  const header = `[ErrorBoundary:${report.boundary}] ${report.errorId} (${report.category}) — ${report.name}: ${report.message}`;
  const hasGroup =
    typeof console.groupCollapsed === 'function' && typeof console.groupEnd === 'function';

  if (hasGroup) {
    console.groupCollapsed(header);
  }
  console.error(header, {
    report,
    error,
    componentStack: errorInfo.componentStack,
  });
  if (hasGroup) {
    console.groupEnd();
  }
}

export function shouldExposeTechnicalDetails(override?: boolean): boolean {
  if (typeof override === 'boolean') return override;
  const env = (import.meta as ImportMeta & { env?: Record<string, unknown> }).env;
  if (!env) return false;
  if (env.VITE_SHOW_ERROR_DETAILS === 'true') return true;
  if (env.VITE_SHOW_ERROR_DETAILS === 'false') return false;
  return Boolean(env.DEV);
}

export function isAllowedTelemetryEndpoint(rawUrl: string): boolean {
  const trimmed = rawUrl.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) {
    return true;
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function sendErrorTelemetry(
  report: ErrorLogReport,
  endpointOverride?: string,
): boolean {
  const env = (import.meta as ImportMeta & { env?: Record<string, unknown> }).env;
  const rawEndpoint =
    typeof endpointOverride === 'string'
      ? endpointOverride
      : typeof env?.VITE_ERROR_TELEMETRY_URL === 'string'
        ? env.VITE_ERROR_TELEMETRY_URL
        : '';

  if (!isAllowedTelemetryEndpoint(rawEndpoint)) {
    return false;
  }

  const endpoint = rawEndpoint.trim();
  const payload = JSON.stringify({
    errorId: report.errorId,
    boundary: report.boundary,
    category: report.category,
    timestamp: report.timestamp,
    name: report.name,
    message: report.message.slice(0, 240),
    url: report.url,
    online: report.online,
    viewport: report.viewport,
  });

  try {
    if (typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
      const blob = new Blob([payload], { type: 'application/json' });
      const queued = navigator.sendBeacon(endpoint, blob);
      if (queued) return true;
    }
    if (typeof fetch === 'function') {
      void fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: payload,
        keepalive: true,
      }).catch(() => {});
      return true;
    }
  } catch {
    // Telemetry must never crash error recovery UI.
  }
  return false;
}

export function formatReportForClipboard(
  report: ErrorLogReport,
  options?: { includeTechnicalDetails?: boolean },
): string {
  const includeTechnicalDetails = shouldExposeTechnicalDetails(
    options?.includeTechnicalDetails,
  );
  const lines = [
    `Error ID: ${report.errorId}`,
    `Boundary: ${report.boundary}`,
    `Category: ${report.category}`,
    `Time: ${report.timestamp}`,
    `URL: ${report.url || 'N/A'}`,
    `Online: ${report.online ? 'yes' : 'no'}`,
    `Viewport: ${report.viewport}`,
  ];
  if (includeTechnicalDetails) {
    lines.push(`Error: ${report.name}: ${report.message}`);
    if (report.componentStack) {
      lines.push('', 'Component Stack:', report.componentStack);
    }
  }
  return lines.join('\n');
}
