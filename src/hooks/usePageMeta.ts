import { useEffect } from 'react';

const SITE_TITLE = 'بانک اطلاعات نمایشنامه‌های فارسی';
const DEFAULT_DESCRIPTION =
  'بانک اطلاعات جامع نمایشنامه‌های تألیفی و ترجمه‌شده به زبان فارسی با امکان جست‌وجو، فیلتر و مقایسهٔ ترجمه‌ها.';

function upsertMeta(selector: string, attrs: Record<string, string>, content: string) {
  let el = document.head.querySelector(selector) as HTMLMetaElement | null;
  if (!el) {
    el = document.createElement('meta');
    Object.entries(attrs).forEach(([k, v]) => el!.setAttribute(k, v));
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function upsertCanonical(href: string) {
  let el = document.head.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
  if (!el) {
    el = document.createElement('link');
    el.setAttribute('rel', 'canonical');
    document.head.appendChild(el);
  }
  el.setAttribute('href', href);
}

export interface PageMetaOptions {
  title?: string;
  description?: string;
}

/**
 * Sets dynamic document.title, description, Open Graph, and canonical tags per route.
 */
export function usePageMeta({ title, description }: PageMetaOptions) {
  useEffect(() => {
    const trimmedTitle = title?.trim() || '';
    const fullTitle = !trimmedTitle || trimmedTitle === SITE_TITLE
      ? SITE_TITLE
      : trimmedTitle.endsWith(SITE_TITLE)
        ? trimmedTitle
        : `${trimmedTitle} | ${SITE_TITLE}`;
    const desc = (description || DEFAULT_DESCRIPTION).slice(0, 180);
    const url = typeof window !== 'undefined' ? window.location.href : '';

    document.title = fullTitle;
    upsertMeta('meta[name="description"]', { name: 'description' }, desc);
    upsertMeta('meta[property="og:title"]', { property: 'og:title' }, fullTitle);
    upsertMeta('meta[property="og:description"]', { property: 'og:description' }, desc);
    if (url) {
      upsertMeta('meta[property="og:url"]', { property: 'og:url' }, url);
      upsertCanonical(url);
    }

    return () => {
      document.title = SITE_TITLE;
    };
  }, [title, description]);
}
