import { test, expect, type Page } from '@playwright/test';

async function mockGuideNetwork(page: Page) {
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
        body: JSON.stringify([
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
          },
        ]),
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

test.describe('Interactive Guide (/guide) E2E', () => {
  test('direct navigation to /guide?chapter=library opens Chapter 04 with RTL tablist keyboard navigation', async ({
    page,
  }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await mockGuideNetwork(page);
    await page.goto('/guide?chapter=library');

    await expect(page.getByRole('heading', { level: 1, name: /راهنمای تعاملی استفاده از پایگاه/ })).toBeVisible();

    const libraryTab = page.getByRole('tab', { name: /کتابخانه و امانت/ });
    await expect(libraryTab).toHaveAttribute('aria-selected', 'true');
    await expect(libraryTab).toHaveAttribute('tabindex', '0');

    // RTL ArrowLeft from Chapter 04 moves focus and selection to Chapter 05
    await libraryTab.focus();
    await page.keyboard.press('ArrowLeft');

    const contributeTab = page.getByRole('tab', { name: /مشارکت و ۳ فاز/ });
    await expect(contributeTab).toHaveAttribute('aria-selected', 'true');
    await expect(contributeTab).toBeFocused();
    await expect(page).toHaveURL(/chapter=contribute/);

    // Verify no horizontal overflow and no runtime errors
    const hasOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
    );
    expect(hasOverflow).toBe(false);
    expect(pageErrors).toEqual([]);
  });

  test('step navigation and invite modal work cleanly on /guide', async ({ page }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await mockGuideNetwork(page);
    await page.goto('/guide');

    const nextStepButton = page.getByRole('button', { name: /گام بعدی/ });
    await expect(nextStepButton).toBeVisible();
    await nextStepButton.click();
    await expect(page.getByText(/گام ۲ از ۱۵/)).toBeVisible();

    // Open invite modal from /guide header and confirm guide destination is preselected
    await page.locator('header').getByRole('button', { name: 'دعوت دوستان' }).click();
    await expect(page.getByText('دعوت و اشتراک‌گذاری پایگاه')).toBeVisible();
    await expect(page.getByRole('button', { name: 'راهنمای تعاملی و صوتی' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await page.keyboard.press('Escape');

    expect(pageErrors).toEqual([]);
  });
});
