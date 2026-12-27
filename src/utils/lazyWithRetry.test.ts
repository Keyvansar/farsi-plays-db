import { describe, it, expect, vi } from 'vitest';
import {
  importWithRetry,
  isDynamicImportFailure,
  tryTriggerStaleChunkReload,
} from './lazyWithRetry';

function createMemoryStorage() {
  const store = new Map<string, string>();
  return {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => {
      store.set(k, v);
    },
    removeItem: (k: string) => {
      store.delete(k);
    },
  };
}

describe('lazyWithRetry', () => {
  it('classifies dynamic module fetch failures as chunk errors and ignores runtime errors', () => {
    expect(
      isDynamicImportFailure(
        new TypeError('Failed to fetch dynamically imported module: https://example.com/SearchView.tsx'),
      ),
    ).toBe(true);
    expect(isDynamicImportFailure(new Error('Cannot read properties of undefined'))).toBe(false);
  });

  it('retries transient dynamic import failures and resolves without reloading', async () => {
    const storage = createMemoryStorage();
    const reload = vi.fn();
    const sleep = vi.fn().mockResolvedValue(undefined);
    const importer = vi
      .fn<() => Promise<{ default: string }>>()
      .mockRejectedValueOnce(new TypeError('Failed to fetch dynamically imported module: /SearchView.tsx'))
      .mockResolvedValueOnce({ default: 'SearchView' });

    const mod = await importWithRetry(importer, {
      key: 'SearchView',
      retryDelaysMs: [10, 20],
      sleep,
      storage,
      reload,
    });

    expect(mod.default).toBe('SearchView');
    expect(importer).toHaveBeenCalledTimes(2);
    expect(sleep).toHaveBeenCalledTimes(1);
    expect(reload).not.toHaveBeenCalled();
  });

  it('does not retry non-chunk runtime errors', async () => {
    const reload = vi.fn();
    const sleep = vi.fn().mockResolvedValue(undefined);
    const importer = vi.fn().mockRejectedValue(new ReferenceError('broken module init'));

    await expect(
      importWithRetry(importer, {
        key: 'BrokenView',
        retryDelaysMs: [10, 20],
        sleep,
        storage: createMemoryStorage(),
        reload,
      }),
    ).rejects.toThrow('broken module init');

    expect(importer).toHaveBeenCalledTimes(1);
    expect(sleep).not.toHaveBeenCalled();
    expect(reload).not.toHaveBeenCalled();
  });

  it('reloads once on persistent chunk failure and prevents infinite reload loops within cooldown', async () => {
    const storage = createMemoryStorage();
    const reload = vi.fn();
    const sleep = vi.fn().mockResolvedValue(undefined);
    let currentTime = 1_000_000;

    // First stale-chunk attempt triggers a reload
    expect(
      tryTriggerStaleChunkReload('SearchView', {
        storage,
        reload,
        now: () => currentTime,
        reloadCooldownMs: 30_000,
      }),
    ).toBe(true);
    expect(reload).toHaveBeenCalledTimes(1);

    // Second failure 5 seconds later does NOT reload again and rethrows to ErrorBoundary
    currentTime += 5_000;
    const importer = vi
      .fn()
      .mockRejectedValue(new TypeError('Failed to fetch dynamically imported module: /SearchView.tsx'));

    await expect(
      importWithRetry(importer, {
        key: 'SearchView',
        retryDelaysMs: [1],
        sleep,
        storage,
        reload,
        now: () => currentTime,
        reloadCooldownMs: 30_000,
      }),
    ).rejects.toThrow(/Failed to fetch dynamically imported module/);

    expect(importer).toHaveBeenCalledTimes(2);
    expect(reload).toHaveBeenCalledTimes(1);
  });
});
