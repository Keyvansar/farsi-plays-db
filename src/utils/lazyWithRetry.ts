import { lazy, type ComponentType, type LazyExoticComponent } from 'react';
import { classifyError } from './errorReporting';

const RELOAD_STORAGE_PREFIX = 'fpdb:chunk-reload:';
const DEFAULT_RETRY_DELAYS_MS = [300, 900];
const DEFAULT_RELOAD_COOLDOWN_MS = 30_000;

export interface ImportWithRetryOptions {
  key: string;
  retryDelaysMs?: readonly number[];
  reloadCooldownMs?: number;
  now?: () => number;
  sleep?: (ms: number) => Promise<void>;
  storage?: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> | null;
  reload?: () => void;
}

function defaultSleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function getDefaultStorage(): Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> | null {
  try {
    return typeof window !== 'undefined' && window.sessionStorage ? window.sessionStorage : null;
  } catch {
    return null;
  }
}

export function isDynamicImportFailure(error: unknown): boolean {
  if (error instanceof Error) {
    return classifyError(error) === 'chunk';
  }
  if (error && typeof error === 'object' && 'message' in error && typeof (error as { message?: unknown }).message === 'string') {
    return classifyError(new Error((error as { message: string }).message)) === 'chunk';
  }
  return false;
}

export function tryTriggerStaleChunkReload(
  key: string,
  options: Pick<ImportWithRetryOptions, 'reloadCooldownMs' | 'now' | 'storage' | 'reload'> = {},
): boolean {
  const storage = options.storage !== undefined ? options.storage : getDefaultStorage();
  const now = options.now ?? (() => Date.now());
  const cooldownMs = options.reloadCooldownMs ?? DEFAULT_RELOAD_COOLDOWN_MS;
  const reload =
    options.reload ??
    (() => {
      if (typeof window !== 'undefined' && typeof window.location?.reload === 'function') {
        window.location.reload();
      }
    });

  if (typeof window === 'undefined' && !options.reload) {
    return false;
  }

  const storageKey = `${RELOAD_STORAGE_PREFIX}${key}`;
  const currentTime = now();

  try {
    const previousRaw = storage?.getItem(storageKey);
    const previousTime = previousRaw ? Number(previousRaw) : Number.NaN;
    if (Number.isFinite(previousTime) && currentTime - previousTime < cooldownMs) {
      return false;
    }
    storage?.setItem(storageKey, String(currentTime));
  } catch {
    // If sessionStorage is blocked, avoid an unguarded reload loop.
    return false;
  }

  try {
    reload();
    return true;
  } catch {
    return false;
  }
}

export async function importWithRetry<T>(
  importer: () => Promise<T>,
  options: ImportWithRetryOptions,
): Promise<T> {
  const retryDelaysMs = options.retryDelaysMs ?? DEFAULT_RETRY_DELAYS_MS;
  const sleep = options.sleep ?? defaultSleep;
  const storage = options.storage !== undefined ? options.storage : getDefaultStorage();
  const storageKey = `${RELOAD_STORAGE_PREFIX}${options.key}`;

  let lastError: unknown;

  for (let attempt = 0; attempt <= retryDelaysMs.length; attempt += 1) {
    try {
      const mod = await importer();
      try {
        storage?.removeItem(storageKey);
      } catch {
        // Ignore storage cleanup errors
      }
      return mod;
    } catch (err) {
      lastError = err;
      if (!isDynamicImportFailure(err)) {
        throw err;
      }
      if (attempt < retryDelaysMs.length) {
        await sleep(retryDelaysMs[attempt]);
      }
    }
  }

  const reloaded = tryTriggerStaleChunkReload(options.key, {
    reloadCooldownMs: options.reloadCooldownMs,
    now: options.now,
    storage,
    reload: options.reload,
  });

  if (reloaded) {
    // Keep Suspense pending briefly while the browser navigates to the fresh build.
    return new Promise<T>(() => {});
  }

  throw lastError;
}

export function lazyWithRetry<T extends ComponentType<any>>(
  importer: () => Promise<{ default: T }>,
  key: string,
): LazyExoticComponent<T> {
  return lazy(() => importWithRetry(importer, { key }));
}

export function installVitePreloadRecovery(): () => void {
  if (typeof window === 'undefined') {
    return () => {};
  }
  const onPreloadError = (event: Event) => {
    const reloaded = tryTriggerStaleChunkReload('vite-preload');
    if (reloaded) {
      event.preventDefault();
    }
  };
  window.addEventListener('vite:preloadError', onPreloadError);
  return () => {
    window.removeEventListener('vite:preloadError', onPreloadError);
  };
}
