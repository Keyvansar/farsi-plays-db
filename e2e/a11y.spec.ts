import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const MOCK_EDITION = {
  work_id: '11111111-1111-4111-8111-111111111111',
  edition_id: '22222222-2222-4222-8222-222222222222',
  title_fa: 'مرگ یزدگرد',
  original_title: 'Death of Yazdgerd',
  title_en: 'Death of Yazdgerd',
  source_language: 'fa',
  playwright_fa: ['بهرام بیضایی'],
  playwright_latin: ['Bahram Beyzaie'],
  translator_fa: [],
  translator_latin: [],
  publisher: 'انتشارات روشنگران',
  publication_status: 'published',
  publication_year_solar: 1398,
  original_year: 1358,
  original_year_calendar: 'solar',
  page_count: 72,
  cast_men: 4,
  cast_women: 2,
  cast_nonspecific: 0,
  cast_total: 6,
  synopsis: 'مجلس شاه‌کشی در آسیابی متروک در حاشیهٔ مرو.',
  is_verified: true,
  is_in_collection: false,
  edition_count: 3,
  tags: ['تراژدی'],
  total_count: 1,
};

async function mockCatalogEndpoints(page: Page) {
  await page.route('**/rest/v1/**', async (route) => {
    const url = route.request().url();
    if (url.includes('/rpc/get_catalog_stats')) {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          totals: { editions: 1704, works: 1120, playwrights: 410, translators: 265, publishers: 95 },
          top_playwrights: [{ label: 'بهرام بیضایی', count: 18 }],
          top_translators: [{ label: 'علی‌اکبر علیزاد', count: 9 }],
        }),
      });
      return;
    }

    if (url.includes('/rpc/search_editions')) {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify([MOCK_EDITION]),
      });
      return;
    }

    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify([]),
    });
  });
}

async function applyTheme(page: Page, theme: 'light' | 'dark') {
  await page.addInitScript((mode: 'light' | 'dark') => {
    window.localStorage.setItem('farsi-plays-theme', mode);
    document.documentElement.setAttribute('data-theme', mode);
  }, theme);
}

const ROUTES: Array<{ path: string; name: string; readySelector: string }> = [
  { path: '/', name: 'Homepage', readySelector: 'main' },
  { path: '/works', name: 'Catalog Workspace', readySelector: 'main' },
  { path: '/lists', name: 'Curated Lists', readySelector: 'main' },
  { path: '/guide', name: 'Interactive Guide', readySelector: 'h1' },
  { path: '/login', name: 'Login', readySelector: 'form' },
];

test.describe('Automated WCAG 2.2 AA Accessibility Audits (axe-core)', () => {
  for (const theme of ['light', 'dark'] as const) {
    for (const route of ROUTES) {
      test(`${route.name} (${route.path}) passes WCAG AA in ${theme} theme`, async ({ page }) => {
        await page.emulateMedia({ reducedMotion: 'reduce' });
        await applyTheme(page, theme);
        await mockCatalogEndpoints(page);
        await page.goto(route.path);
        await page.locator(route.readySelector).first().waitFor({ state: 'visible' });
        await expect(page.locator('[aria-busy="true"]')).toHaveCount(0);

        // Wait for any finite entrance animations to settle so contrast is measured at final opacity
        await page.evaluate(async () => {
          const finiteAnims = document
            .getAnimations()
            .filter((anim) => anim.effect?.getComputedTiming().iterations !== Infinity);
          await Promise.all(finiteAnims.map((anim) => anim.finished.catch(() => {})));
        });

        // Confirm requested theme is actually active before scanning contrast
        const activeTheme = await page.evaluate(() => document.documentElement.getAttribute('data-theme'));
        expect(activeTheme).toBe(theme);

        const results = await new AxeBuilder({ page })
          .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
          .analyze();

        const summary = results.violations.map((v) => ({
          id: v.id,
          impact: v.impact,
          help: v.help,
          nodes: v.nodes.slice(0, 3).map((n) => ({
            html: n.html.slice(0, 140),
            failureSummary: n.failureSummary,
          })),
        }));

        expect(summary, `WCAG AA violations on ${route.path} (${theme}): ${JSON.stringify(summary, null, 2)}`).toEqual(
          [],
        );
      });
    }
  }
});
