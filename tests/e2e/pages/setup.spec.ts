import { test, expect } from '@playwright/test';
import { AuthHelpers } from '../helpers';

test.describe('First-run setup', () => {
  test('setup page is reachable or already complete', async ({ page }) => {
    await AuthHelpers.safeGoto(page, '/setup');
    const form = page.getByTestId('setup-form');
    const complete = page.getByTestId('setup-complete');
    const login = page.getByTestId('login-type-admin');
    await expect(form.or(complete).or(login).or(page.getByText(/Sign in/i)).first()).toBeVisible({
      timeout: 15000,
    });
  });
});
