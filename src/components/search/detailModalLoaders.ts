import { lazy } from 'react';

export interface RecoverableLoader<T> {
  load: () => Promise<T>;
  preload: () => Promise<void>;
  reset: () => void;
}

/**
 * Wraps a dynamic import factory with single-flight promise caching that
 * automatically clears on rejection so transient chunk load failures recover
 * on the next hover, focus, or click.
 */
export function createRecoverableLoader<T>(importer: () => Promise<T>): RecoverableLoader<T> {
  let cachedPromise: Promise<T> | null = null;

  const load = (): Promise<T> => {
    if (!cachedPromise) {
      cachedPromise = importer().catch((err) => {
        cachedPromise = null;
        throw err;
      });
    }
    return cachedPromise;
  };

  const preload = (): Promise<void> => load().then(() => undefined, () => undefined);

  const reset = () => {
    cachedPromise = null;
  };

  return { load, preload, reset };
}

const playDetailLoader = createRecoverableLoader(() => import('./PlayDetailModal'));
const bookDetailLoader = createRecoverableLoader(() => import('./BookDetailModal'));

export function loadPlayDetailModal() {
  return playDetailLoader.load();
}

export function loadBookDetailModal() {
  return bookDetailLoader.load();
}

export function preloadPlayDetailModal() {
  void playDetailLoader.preload();
}

export function preloadBookDetailModal() {
  void bookDetailLoader.preload();
}

export const LazyPlayDetailModal = lazy(loadPlayDetailModal);
export const LazyBookDetailModal = lazy(loadBookDetailModal);
