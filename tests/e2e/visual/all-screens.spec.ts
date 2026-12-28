import { test, expect } from '@playwright/test';
import { AuthHelpers } from '../helpers';
import { VISUAL_SHOTS } from '../../visual/catalog';

test.describe('OSS screens for visual validation', () => {
  test.setTimeout(180000);

  test('public screens render', async ({ page }) => {
    for (const shot of VISUAL_SHOTS.filter((item) => item.public)) {
      await AuthHelpers.safeGoto(page, shot.path);
      if (shot.readySelector) {
        await expect(page.locator(shot.readySelector).first()).toBeVisible({ timeout: 15000 });
      }
    }
  });

  test('authenticated screens render', async ({ page }) => {
    await AuthHelpers.loginAsAdmin(page);
    for (const shot of VISUAL_SHOTS.filter((item) => !item.public && !item.optional)) {
      await AuthHelpers.safeGoto(page, shot.path);
      await expect(page).not.toHaveURL(/\/login\/?$/);
      if (shot.path !== '/tenants') {
        await expect(page).not.toHaveURL(/\/tenants\/?$/);
      }
      if (shot.readySelector) {
        await expect(page.locator(shot.readySelector).first()).toBeVisible({ timeout: 20000 });
      }
      await expect(page.locator('main, [data-testid="layout"], [data-testid="dashboard"]').first()).toBeVisible({
        timeout: 20000,
      });
    }
  });
});
