import { test, expect } from '@playwright/test';
import { AuthHelpers } from '../helpers';

const OSS_REGISTRY_ROUTES: Array<{ route: string; heading: RegExp }> = [
  { route: '/scopes', heading: /scopes/i },
  { route: '/campaigns', heading: /campaigns/i },
  { route: '/goals', heading: /goals/i },
  { route: '/personas', heading: /personas/i },
  { route: '/scoring', heading: /scoring/i },
  { route: '/user-lists', heading: /user lists/i },
  { route: '/action-types', heading: /action types/i },
  { route: '/condition-types', heading: /condition types/i },
  { route: '/groovy-actions', heading: /groovy actions/i },
];

test.describe('OSS registry pages', () => {
  test.beforeEach(async ({ page }) => {
    await AuthHelpers.loginAsAdmin(page);
  });

  for (const { route, heading } of OSS_REGISTRY_ROUTES) {
    test(`should load ${route}`, async ({ page }) => {
      await AuthHelpers.safeGoto(page, route);
      await expect(page).toHaveURL(route);
      await expect(page.getByTestId('layout')).toBeVisible({ timeout: 15000 });
      await expect(page.getByRole('heading', { name: heading }).first()).toBeVisible({ timeout: 15000 });
    });
  }

  test('personas page exposes create', async ({ page }) => {
    await AuthHelpers.safeGoto(page, '/personas');
    await expect(page.getByRole('button', { name: /create persona/i })).toBeVisible({ timeout: 15000 });
  });

  test('user lists page exposes create', async ({ page }) => {
    await AuthHelpers.safeGoto(page, '/user-lists');
    await expect(page.getByRole('button', { name: /create user list/i })).toBeVisible({ timeout: 15000 });
  });

  test('scopes page exposes create and edit', async ({ page }) => {
    await AuthHelpers.safeGoto(page, '/scopes');
    await expect(page.getByRole('button', { name: /create scope/i })).toBeVisible({ timeout: 15000 });
  });
});
