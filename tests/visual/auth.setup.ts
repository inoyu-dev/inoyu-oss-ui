import fs from 'fs';
import path from 'path';
import { test as setup, expect } from '@playwright/test';
import { VISUAL_ROOT, ensureVisualDirs, visualLogin } from './helpers';

const authFile = path.join(VISUAL_ROOT, '.auth', 'user.json');

setup('authenticate for OSS visual captures', async ({ page }) => {
  ensureVisualDirs();
  fs.mkdirSync(path.dirname(authFile), { recursive: true });
  await visualLogin(page);
  await expect(page).not.toHaveURL(/\/login$/);
  await page.context().storageState({ path: authFile });
});
