import { test, expect } from '@playwright/test';

test.describe('Production smoke tests', () => {
  test('production homepage renders without startup errors', async ({ page }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (error) => {
      pageErrors.push(error.message);
    });

    await page.goto('/');

    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(page.getByRole('search')).toBeVisible();
    await expect(page.locator('#boot-fallback')).toHaveCount(0);
    expect(pageErrors).toEqual([]);
  });

  test('direct catalog route /works renders without startup errors', async ({ page }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (error) => {
      pageErrors.push(error.message);
    });

    await page.goto('/works');

    await expect(page.locator('#catalog-search-input')).toBeVisible();
    await expect(page.locator('#boot-fallback')).toHaveCount(0);
    expect(pageErrors).toEqual([]);
  });

  test('direct curated lists route /lists renders without startup errors', async ({ page }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (error) => {
      pageErrors.push(error.message);
    });

    await page.goto('/lists');

    await expect(page.getByRole('heading', { name: /فهرست‌ها/ })).toBeVisible();
    await expect(page.locator('#boot-fallback')).toHaveCount(0);
    expect(pageErrors).toEqual([]);
  });
});
