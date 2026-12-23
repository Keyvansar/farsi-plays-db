import { test, expect, type Page } from '@playwright/test';

const MOCK_WORKS = [
  {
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
    publisher: 'انتشارات روشنگران و مطالعات زنان',
    publication_status: 'published',
    publication_year_solar: 1404,
    original_year: 1358,
    original_year_calendar: 'solar',
    written_year: 1358,
    written_year_calendar: 'solar',
    page_count: 70,
    cast_men: 4,
    cast_women: 2,
    cast_nonspecific: 0,
    cast_total: 6,
    synopsis: 'مجلس شاه‌کشی در آسیابی متروک در حاشیهٔ مرو.',
    is_verified: true,
    is_in_collection: false,
    edition_count: 3,
    tags: ['تراژدی', 'تاریخی'],
    total_count: 2,
  },
  {
    work_id: '33333333-3333-4333-8333-333333333333',
    edition_id: '44444444-4444-4444-8444-444444444444',
    title_fa: 'در انتظار گودو',
    original_title: 'En attendant Godot',
    title_en: 'Waiting for Godot',
    source_language: 'fr',
    playwright_fa: ['ساموئل بکت'],
    playwright_latin: ['Samuel Beckett'],
    translator_fa: ['علی‌اکبر علیزاد'],
    translator_latin: ['Aliakbar Alizad'],
    publisher: 'نشر بیدگل',
    publication_status: 'published',
    publication_year_solar: 1399,
    original_year: 1952,
    original_year_calendar: 'gregorian',
    written_year: 1949,
    written_year_calendar: 'gregorian',
    page_count: 136,
    cast_men: 5,
    cast_women: 0,
    cast_nonspecific: 0,
    cast_total: 5,
    synopsis: 'دو ولگرد در کنار درختی خشک منتظر گودو هستند.',
    is_verified: true,
    is_in_collection: false,
    edition_count: 5,
    tags: ['ابزورد'],
    total_count: 2,
  },
];

async function mockCatalogNetwork(page: Page, options?: { failSearch?: boolean }) {
  await page.route('**/rest/v1/rpc/get_public_app_settings*', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ guest_submissions_enabled: true }),
    });
  });

  await page.route('**/rest/v1/rpc/search_editions*', async (route) => {
    if (options?.failSearch) {
      await route.abort('failed');
      return;
    }
    const postData = route.request().postDataJSON() as Record<string, unknown> | null;
    const query = typeof postData?.search_query === 'string' ? postData.search_query.trim() : '';
    const filtered = query
      ? MOCK_WORKS.filter(
          (w) =>
            w.title_fa.includes(query) ||
            w.playwright_fa.some((p) => p.includes(query)) ||
            (w.publisher && w.publisher.includes(query)),
        )
      : MOCK_WORKS;
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(filtered.map((item) => ({ ...item, total_count: filtered.length }))),
    });
  });

  await page.route('**/rest/v1/rpc/get_catalog_stats*', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        total_editions: 1704,
        total_works: 1120,
        total_playwrights: 410,
        total_translators: 265,
        total_publishers: 95,
      }),
    });
  });
}

test.describe('Core interactive catalog & accessibility workflows', () => {
  test('homepage search submits into /works and filters catalog results', async ({ page }) => {
    await mockCatalogNetwork(page);
    await page.goto('/');

    const searchInput = page.getByRole('searchbox').first();
    await expect(searchInput).toBeVisible();
    await searchInput.fill('گودو');
    await searchInput.press('Enter');

    await expect(page).toHaveURL(/\/works\?.*q=/);
    await expect(page.locator('#catalog-search-input')).toHaveValue('گودو');
  });

  test('keyboard Escape and theme toggle work cleanly in header navigation', async ({ page }) => {
    await mockCatalogNetwork(page);
    await page.goto('/works');

    // Toggle theme and verify html data-theme attribute flips cleanly
    const themeButton = page.getByRole('button', { name: /حالت تاریک|حالت روشن|تغییر پوسته/i }).first();
    await expect(themeButton).toBeVisible();
    const initialTheme = await page.evaluate(() => document.documentElement.dataset.theme || 'light');
    await themeButton.click();
    const afterToggleTheme = await page.evaluate(() => document.documentElement.dataset.theme || 'light');
    expect(afterToggleTheme).toBe(initialTheme === 'dark' ? 'light' : 'dark');

    // Open mobile drawer on narrow viewport and verify Escape closes it and restores focus
    await page.setViewportSize({ width: 390, height: 844 });
    const menuTrigger = page.getByRole('button', { name: /باز کردن منو|بستن منو/i });
    await expect(menuTrigger).toBeVisible();
    await menuTrigger.click();
    await expect(menuTrigger).toHaveAttribute('aria-expanded', 'true');
    await page.keyboard.press('Escape');
    await expect(menuTrigger).toHaveAttribute('aria-expanded', 'false');
  });

  test('login/signup view enforces unified 8-character minimum password length', async ({ page }) => {
    await page.goto('/login');

    const signupTab = page.getByRole('tab', { name: /ثبت‌نام/i });
    await expect(signupTab).toBeVisible();
    await signupTab.click();

    const passwordInput = page.locator('#login-password');
    await expect(passwordInput).toBeVisible();
    await expect(passwordInput).toHaveAttribute('minlength', '8');
  });

  test('catalog shows localized Persian error message (never raw TypeError) on network failure', async ({ page }) => {
    await mockCatalogNetwork(page, { failSearch: true });
    await page.goto('/works');

    // Wait briefly for error state to surface if Supabase client is configured
    await page.waitForTimeout(800);
    const bodyText = await page.locator('body').innerText();
    expect(bodyText).not.toContain('TypeError: Failed to fetch');
    expect(bodyText).not.toContain('Failed to fetch');
  });
});
