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
    if (url.includes('/rpc/get_public_app_settings')) {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ guest_submissions_enabled: true }),
      });
      return;
    }
    if (url.includes('/rpc/get_catalog_stats')) {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          totals: {
            editions: 1704,
            works: 1120,
            books: 980,
            playwrights: 410,
            translators: 265,
            publishers: 95,
          },
          by_language: [
            { key: 'fa', label: 'fa', count: 820 },
            { key: 'en', label: 'en', count: 310 },
            { key: 'fr', label: 'fr', count: 240 },
          ],
          by_decade: [
            { label: '1390s', count: 420, min_year: 1390, max_year: 1399 },
            { label: '1380s', count: 310, min_year: 1380, max_year: 1389 },
          ],
          by_written_period: [
            { label: 'معاصر (۱۳۶۰ تا کنون)', count: 520, min_year: 1981, max_year: 2026 },
          ],
          by_written_decade_solar: [
            { label: '1350s', count: 140, min_year: 1350, max_year: 1359 },
          ],
          written_year_summary: {
            works_with_year: 840,
            total_works: 1120,
            earliest_year_greg: -429,
            latest_year_greg: 2025,
          },
          top_publishers: [
            { label: 'انتشارات روشنگران و مطالعات زنان', count: 112 },
            { label: 'نشر بیدگل', count: 84 },
          ],
          top_playwrights: [{ label: 'بهرام بیضایی', count: 18 }],
          top_translators: [{ label: 'علی‌اکبر علیزاد', count: 9 }],
        }),
      });
      return;
    }

    if (url.includes('/rpc/list_people_directory')) {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify([
          {
            person_name: 'بهرام بیضایی',
            latin_names: ['Bahram Beyzaie'],
            roles: ['playwright', 'director'],
            work_count: 18,
            edition_count: 26,
            production_count: 4,
            total_count: 2,
          },
          {
            person_name: 'علی‌اکبر علیزاد',
            latin_names: ['Aliakbar Alizad'],
            roles: ['translator', 'director'],
            work_count: 9,
            edition_count: 11,
            production_count: 2,
            total_count: 2,
          },
        ]),
      });
      return;
    }

    if (url.includes('/rpc/get_publishers_directory')) {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify([
          {
            publisher_name: 'انتشارات روشنگران و مطالعات زنان',
            edition_count: 112,
            book_count: 78,
            latest_year: 1403,
            description: 'ناشر تخصصی نمایشنامه و پژوهش‌های تئاتر و ادبیات.',
            city: 'تهران',
            founded_year: '۱۳۶۲',
            website_url: 'https://example.com',
          },
          {
            publisher_name: 'نشر بیدگل',
            edition_count: 84,
            book_count: 61,
            latest_year: 1404,
            description: null,
            city: 'تهران',
            founded_year: null,
            website_url: null,
          },
        ]),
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
  { path: '/stats', name: 'Catalog Stats', readySelector: 'h1' },
  { path: '/submit', name: 'Submit Play Form', readySelector: 'h1' },
  { path: '/about', name: 'About Page', readySelector: 'h1' },
  { path: '/people', name: 'People Directory', readySelector: 'h1' },
  { path: '/publishers', name: 'Publishers Directory', readySelector: 'h1' },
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

test.describe('Real-browser keyboard & focus-trap workflows', () => {
  test('QuickSearchModal traps Tab/Shift+Tab inside dialog and restores focus on Escape', async ({ page }) => {
    await mockCatalogEndpoints(page);
    await page.goto('/works');

    const trigger = page.getByRole('button', { name: /جست‌وجوی سریع|جستجوی سریع/i }).first();
    await expect(trigger).toBeVisible();
    await trigger.click();

    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();

    const isFocusInsideDialog = async () =>
      dialog.evaluate((el) => el.contains(document.activeElement));

    expect(await isFocusInsideDialog()).toBe(true);

    for (let i = 0; i < 6; i += 1) {
      await page.keyboard.press('Tab');
      expect(await isFocusInsideDialog(), `Tab step ${i + 1} escaped QuickSearchModal`).toBe(true);
    }

    for (let i = 0; i < 6; i += 1) {
      await page.keyboard.press('Shift+Tab');
      expect(await isFocusInsideDialog(), `Shift+Tab step ${i + 1} escaped QuickSearchModal`).toBe(true);
    }

    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(trigger).toBeFocused();
  });

  test('Mobile navigation drawer traps Tab/Shift+Tab and restores focus on Escape', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await mockCatalogEndpoints(page);
    await page.goto('/works');

    const menuTrigger = page.getByRole('button', { name: /باز کردن منو|بستن منو/i });
    await expect(menuTrigger).toBeVisible();
    await menuTrigger.click();
    await expect(menuTrigger).toHaveAttribute('aria-expanded', 'true');

    const drawer = page.locator('#mobile-nav-drawer');
    await expect(drawer).toBeVisible();

    const isFocusInsideDrawer = async () =>
      page.evaluate(() => {
        const active = document.activeElement;
        const nav = document.getElementById('mobile-nav-drawer');
        const toggleBtn = document.querySelector('button[aria-controls="mobile-nav-drawer"]');
        return Boolean(active && ((nav && nav.contains(active)) || active === toggleBtn));
      });

    for (let i = 0; i < 12; i += 1) {
      await page.keyboard.press('Tab');
      expect(await isFocusInsideDrawer(), `Tab step ${i + 1} escaped mobile drawer`).toBe(true);
    }

    for (let i = 0; i < 12; i += 1) {
      await page.keyboard.press('Shift+Tab');
      expect(await isFocusInsideDrawer(), `Shift+Tab step ${i + 1} escaped mobile drawer`).toBe(true);
    }

    await page.keyboard.press('Escape');
    await expect(menuTrigger).toHaveAttribute('aria-expanded', 'false');
    await expect(menuTrigger).toBeFocused();
  });

  test('Mobile navigation drawer traps Tab/Shift+Tab on tablet (768px) with sm:hidden footer excluded', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 768, height: 1024 });
    await mockCatalogEndpoints(page);
    await page.goto('/works');

    const menuTrigger = page.getByRole('button', { name: /باز کردن منو|بستن منو/i });
    await expect(menuTrigger).toBeVisible();
    await menuTrigger.click();
    await expect(menuTrigger).toHaveAttribute('aria-expanded', 'true');

    const drawer = page.locator('#mobile-nav-drawer');
    await expect(drawer).toBeVisible();
    await expect(drawer.locator('a[href="/login"]')).toBeHidden();

    const isFocusInsideDrawer = async () =>
      page.evaluate(() => {
        const active = document.activeElement;
        const nav = document.getElementById('mobile-nav-drawer');
        const toggleBtn = document.querySelector('button[aria-controls="mobile-nav-drawer"]');
        return Boolean(active && ((nav && nav.contains(active)) || active === toggleBtn));
      });

    for (let i = 0; i < 14; i += 1) {
      await page.keyboard.press('Tab');
      expect(await isFocusInsideDrawer(), `Tab step ${i + 1} escaped tablet mobile drawer`).toBe(true);
    }

    for (let i = 0; i < 14; i += 1) {
      await page.keyboard.press('Shift+Tab');
      expect(await isFocusInsideDrawer(), `Shift+Tab step ${i + 1} escaped tablet mobile drawer`).toBe(true);
    }

    await page.keyboard.press('Escape');
    await expect(menuTrigger).toHaveAttribute('aria-expanded', 'false');
    await expect(menuTrigger).toBeFocused();
  });
});
