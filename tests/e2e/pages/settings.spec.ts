import { test, expect } from '@playwright/test';
import { AuthHelpers } from '../helpers';

test.describe('Settings', () => {
  test.beforeEach(async ({ page }) => {
    await AuthHelpers.loginAsAdmin(page);
  });

  test('should load settings page', async ({ page }) => {
    await AuthHelpers.safeGoto(page, '/settings');
    await expect(page).toHaveURL('/settings');
    await expect(page.locator('[data-testid="settings-page"]')).toBeVisible({ timeout: 10000 });
  });

  test('theme change persists after reload', async ({ page }) => {
    await AuthHelpers.safeGoto(page, '/settings');
    await expect(page.getByTestId('theme-selector')).toBeVisible({ timeout: 10000 });
    await page.getByText(/use dark theme/i).click();
    await page.reload();
    await expect(page.getByTestId('settings-page')).toBeVisible({ timeout: 10000 });
    await expect(page.locator('html')).toHaveClass(/dark/);
  });
});
