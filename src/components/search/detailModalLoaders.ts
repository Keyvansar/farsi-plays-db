import { lazy } from 'react';

let playDetailModalPromise: Promise<typeof import('./PlayDetailModal')> | null = null;
let bookDetailModalPromise: Promise<typeof import('./BookDetailModal')> | null = null;

export function loadPlayDetailModal() {
  if (!playDetailModalPromise) {
    playDetailModalPromise = import('./PlayDetailModal');
  }
  return playDetailModalPromise;
}

export function loadBookDetailModal() {
  if (!bookDetailModalPromise) {
    bookDetailModalPromise = import('./BookDetailModal');
  }
  return bookDetailModalPromise;
}

export function preloadPlayDetailModal() {
  void loadPlayDetailModal();
}

export function preloadBookDetailModal() {
  void loadBookDetailModal();
}

export const LazyPlayDetailModal = lazy(loadPlayDetailModal);
export const LazyBookDetailModal = lazy(loadBookDetailModal);
