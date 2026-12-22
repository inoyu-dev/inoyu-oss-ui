import { test, expect } from '@playwright/test';
import { AuthHelpers } from '../helpers';

test.describe('OSS entity screens', () => {
  test.beforeEach(async ({ page }) => {
    await AuthHelpers.loginAsAdmin(page);
  });

  test('personas page can open create', async ({ page }) => {
    await AuthHelpers.safeGoto(page, '/personas');
    await page.getByRole('button', { name: /create persona/i }).click();
    await expect(page.getByRole('dialog')).toBeVisible({ timeout: 10000 });
  });

  test('user lists page can open create', async ({ page }) => {
    await AuthHelpers.safeGoto(page, '/user-lists');
    await page.getByRole('button', { name: /create user list/i }).click();
    await expect(page.getByRole('dialog')).toBeVisible({ timeout: 10000 });
  });

  test('scopes page can open create', async ({ page }) => {
    await AuthHelpers.safeGoto(page, '/scopes');
    await page.getByRole('button', { name: /create scope/i }).click();
    await expect(page.getByRole('dialog')).toBeVisible({ timeout: 10000 });
  });

  test('goals page exposes create', async ({ page }) => {
    await AuthHelpers.safeGoto(page, '/goals');
    await expect(page.getByRole('button', { name: /create goal/i })).toBeVisible({ timeout: 15000 });
  });

  test('campaigns page exposes create', async ({ page }) => {
    await AuthHelpers.safeGoto(page, '/campaigns');
    await expect(page.getByRole('button', { name: /create campaign/i })).toBeVisible({ timeout: 15000 });
  });

  test('scoring page loads', async ({ page }) => {
    await AuthHelpers.safeGoto(page, '/scoring');
    await expect(page.getByRole('heading', { name: /scoring/i }).first()).toBeVisible({ timeout: 15000 });
  });

  test('groovy actions skip cleanly when the feature is off', async ({ page }) => {
    await AuthHelpers.safeGoto(page, '/groovy-actions');
    const unavailable = page.getByText(/not available in this deployment type/i);
    const heading = page.getByRole('heading', { name: /groovy actions/i });
    await expect(heading.or(unavailable).first()).toBeVisible({ timeout: 15000 });
    if (await unavailable.isVisible().catch(() => false)) {
      test.skip(true, 'Groovy actions are disabled in this deployment');
    }
    await expect(page.getByRole('button', { name: /deploy action/i })).toBeVisible({ timeout: 10000 });
  });

  test('tenants page skips when tenant UI is off', async ({ page }) => {
    await AuthHelpers.safeGoto(page, '/tenants');
    if (page.url().includes('/login') || !(await page.getByTestId('tenants-page').isVisible({ timeout: 8000 }).catch(() => false))) {
      test.skip(true, 'Tenant admin UI is not enabled');
    }
    await expect(page.getByRole('button', { name: /create tenant/i })).toBeVisible({ timeout: 10000 });
  });
});
