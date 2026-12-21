import { test, expect } from '@playwright/test';
import { AuthHelpers } from '../helpers';

test.describe('Operator directory', () => {
  test('admin can open users and create a tenant user', async ({ page }) => {
    await AuthHelpers.safeGoto(page, '/login');
    await AuthHelpers.waitForLoginOptions(page);
    await page.getByTestId('login-email').fill(process.env.ADMIN_EMAIL || 'admin@inoyu.local');
    await page.getByTestId('login-password').fill(process.env.ADMIN_PASSWORD || 'admin');
    const adminRadio = page.getByTestId('login-type-admin');
    if (await adminRadio.count()) {
      await adminRadio.click();
    }
    await page.getByTestId('login-submit').click();
    await page.waitForURL((url) => url.pathname !== '/login', { timeout: 15000 });

    await AuthHelpers.safeGoto(page, '/users');
    await expect(page.getByTestId('users-page')).toBeVisible({ timeout: 15000 });
    await page.locator('#user-email').fill(`user-${Date.now()}@example.com`);
    await page.locator('#user-password').fill('long-enough');
    await page.locator('#user-role').selectOption('tenant_user');
    await page.locator('#user-tenant').fill('e2e-tenant');
    await page.getByTestId('users-create').click();
    await expect(page.getByText(/@example.com/)).toBeVisible({ timeout: 10000 });
  });
});
