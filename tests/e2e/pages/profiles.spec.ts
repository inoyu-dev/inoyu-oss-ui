import { test, expect } from '@playwright/test';
import { AuthHelpers, DataHelpers } from '../helpers';

test.describe('Profiles', () => {
  test.beforeEach(async ({ page }) => {
    await AuthHelpers.loginAsAdmin(page);
  });

  test('should load profiles list page', async ({ page }) => {
    await Promise.all([
      page
        .waitForResponse(
          (r) => r.url().includes('/api/cxs/profiles/search') && r.request().method() === 'POST',
          { timeout: 20000 }
        )
        .catch(() => null),
      AuthHelpers.safeGoto(page, '/profiles'),
    ]);
    await expect(page).toHaveURL('/profiles');

    await expect(page.getByText('Loading profiles...')).toHaveCount(0, { timeout: 20000 });
    await expect(page.getByTestId('profiles-list')).toBeVisible({ timeout: 10000 });
  });

  test('should display profile list', async ({ page }) => {
    const liveProfileId = await DataHelpers.ensureLiveProfile(page);
    await Promise.all([
      page
        .waitForResponse(
          (r) => r.url().includes('/api/cxs/profiles/search') && r.request().method() === 'POST',
          { timeout: 20000 }
        )
        .catch(() => null),
      AuthHelpers.safeGoto(page, '/profiles'),
    ]);

    await expect(page.getByText('Loading profiles...')).toHaveCount(0, { timeout: 20000 });
    await expect(page.getByTestId('profiles-table')).toBeVisible({ timeout: 15000 });
    await expect(page.getByTestId(`profile-item-${liveProfileId}`)).toBeVisible({ timeout: 15000 });
  });

  test('should search profiles on the server', async ({ page }) => {
    const liveProfileId = await DataHelpers.ensureLiveProfile(page);
    await AuthHelpers.safeGoto(page, '/profiles');
    await expect(page.getByText('Loading profiles...')).toHaveCount(0, { timeout: 20000 });

    await page.getByTestId('search-profiles-button').click();
    await page.getByRole('combobox').filter({ hasText: /select field/i }).click();
    await page.getByText('itemId', { exact: true }).click();
    await page.getByPlaceholder(/value/i).fill(liveProfileId);
    const searchResponse = page.waitForResponse(
      (r) => r.url().includes('/api/cxs/profiles/search') && r.request().method() === 'POST',
      { timeout: 20000 }
    );
    await page.getByTestId('apply-profile-search').click();
    await searchResponse;
    await expect(page.getByTestId('profiles-list')).toBeVisible({ timeout: 10000 });
    await expect(page.getByTestId(`profile-item-${liveProfileId}`)).toBeVisible({ timeout: 15000 });
  });

  test('should show pagination controls', async ({ page }) => {
    await AuthHelpers.safeGoto(page, '/profiles');
    await expect(page.getByText('Loading profiles...')).toHaveCount(0, { timeout: 20000 });
    await expect(page.getByTestId('profiles-page-next')).toBeVisible({ timeout: 10000 });
    await expect(page.getByTestId('profiles-page-prev')).toBeVisible();
  });

  test('should navigate to profile detail page', async ({ page }) => {
    const liveProfileId = await DataHelpers.ensureLiveProfile(page);
    await AuthHelpers.safeGoto(page, '/profiles');
    await expect(page.getByText('Loading profiles...')).toHaveCount(0, { timeout: 20000 });

    const viewButton = page.getByTestId(`view-profile-${liveProfileId}`);
    await expect(viewButton).toBeVisible({ timeout: 15000 });
    await viewButton.click();
    await page.waitForURL(new RegExp(`/profiles/${liveProfileId}`), { timeout: 10000 });
    expect(page.url()).toContain(`/profiles/${liveProfileId}`);
  });

  test('should display profile detail page', async ({ page }) => {
    const liveProfileId = await DataHelpers.ensureLiveProfile(page);
    await AuthHelpers.safeGoto(page, `/profiles/${liveProfileId}`);
    await expect(page.locator('[data-testid="profile-detail"]')).toBeVisible({ timeout: 20000 });
  });
});
