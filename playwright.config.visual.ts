import fs from 'fs';
import path from 'path';
import { defineConfig, devices } from '@playwright/test';

const baseURL =
  process.env.VISUAL_BASE_URL ||
  process.env.PLAYWRIGHT_BASE_URL ||
  'http://localhost:3131';

const authFile = path.join(__dirname, 'visual-assets/.auth/user.json');

try {
  const envPath = path.join(__dirname, '.env');
  if (fs.existsSync(envPath)) {
    for (const line of fs.readFileSync(envPath, 'utf8').split('\n')) {
      const match = line.match(/^([A-Z0-9_]+)=(.*)$/);
      if (!match) continue;
      const key = match[1];
      const value = match[2].replace(/^['"]|['"]$/g, '');
      if ((key.startsWith('ADMIN_') || key.startsWith('VISUAL_')) && !process.env[key]) {
        process.env[key] = value;
      }
    }
  }
} catch {
  // ignore missing local env
}

export default defineConfig({
  testDir: './tests/visual',
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: 0,
  workers: 1,
  timeout: 120 * 1000,
  expect: { timeout: 20 * 1000 },
  reporter: [
    ['list'],
    ['html', { outputFolder: 'visual-assets/playwright-report', open: 'never' }],
  ],
  outputDir: 'visual-assets/test-results',
  use: {
    baseURL,
    trace: 'off',
    screenshot: 'off',
    video: 'off',
    viewport: { width: 1440, height: 1080 },
    locale: 'en-US',
    timezoneId: 'Europe/Paris',
    colorScheme: 'light',
    actionTimeout: 15 * 1000,
  },
  projects: [
    { name: 'setup', testMatch: /auth\.setup\.ts/ },
    {
      name: 'screens',
      testMatch: /screens\.spec\.ts/,
      dependencies: ['setup'],
      use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 1080 }, storageState: authFile },
    },
    {
      name: 'demos',
      testMatch: /demos\.spec\.ts/,
      dependencies: ['setup'],
      use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 1080 }, storageState: authFile },
    },
  ],
});
