import fs from 'fs';
import path from 'path';
import { spawnSync } from 'child_process';
import { expect, type Page } from '@playwright/test';
import { AuthHelpers } from '../e2e/helpers';
import type { DemoStep, VisualShot } from './catalog';

export const VISUAL_ROOT = path.resolve(__dirname, '../../visual-assets');
export const SCREENSHOT_DIR = path.join(VISUAL_ROOT, 'screenshots');
export const DEMO_STILL_DIR = path.join(VISUAL_ROOT, 'demos', 'stills');
export const DEMO_VIDEO_DIR = path.join(VISUAL_ROOT, 'demos', 'videos');
export const MANIFEST_PATH = path.join(VISUAL_ROOT, 'manifest.json');

export function ensureVisualDirs(): void {
  for (const dir of [VISUAL_ROOT, SCREENSHOT_DIR, DEMO_STILL_DIR, DEMO_VIDEO_DIR]) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

export async function parkPointer(page: Page): Promise<void> {
  await page.mouse.move(980, 28);
  await page.waitForTimeout(80);
}

export async function settlePage(page: Page, readySelector?: string): Promise<void> {
  await page.waitForLoadState('domcontentloaded');
  await page.waitForLoadState('networkidle', { timeout: 2000 }).catch(() => undefined);
  if (readySelector) {
    await page.locator(readySelector).first().waitFor({ state: 'visible', timeout: 20000 });
  }
  await waitForTenantChrome(page);
  await waitForHomeChart(page);
  await page.waitForTimeout(1200);
  await waitForRuleStats(page);
}

async function waitForTenantChrome(page: Page): Promise<void> {
  const path = new URL(page.url()).pathname.replace(/\/$/, '') || '/';
  if (path === '/login' || path === '/setup' || path === '/tenants') {
    return;
  }
  const switcher = page.getByTestId('tenant-switcher');
  if ((await switcher.count()) === 0) {
    return;
  }
  await page
    .waitForFunction(
      () => {
        const el = document.querySelector('[data-testid="tenant-switcher"]');
        if (!el) return true;
        const text = (el.textContent || '').trim();
        return text.length > 0 && !/no tenant/i.test(text);
      },
      { timeout: 10000 }
    )
    .catch(() => undefined);
}

async function waitForHomeChart(page: Page): Promise<void> {
  const path = new URL(page.url()).pathname.replace(/\/$/, '') || '/';
  if (path !== '/') {
    return;
  }
  await page.locator('.recharts-area-area').first().waitFor({ state: 'visible', timeout: 12000 }).catch(() => undefined);
  await waitForHomeMetrics(page);
}

async function waitForHomeMetrics(page: Page): Promise<void> {
  await page.waitForTimeout(2200);
  let previous = '';
  for (let i = 0; i < 8; i += 1) {
    const current = await page.evaluate(() => {
      const text = document.body.innerText;
      const sessions = text.match(/(\d+)\s+Sessions/);
      const profiles = text.match(/(\d+)\s+Profiles/);
      return `${profiles?.[1] ?? ''}:${sessions?.[1] ?? ''}`;
    });
    if (current !== ':' && current === previous) {
      return;
    }
    previous = current;
    await page.waitForTimeout(700);
  }
}

async function clientGoto(page: Page, path: string): Promise<void> {
  const current = new URL(page.url()).pathname.replace(/\/$/, '') || '/';
  if (current === '/login' || current === '/setup') {
    await AuthHelpers.safeGoto(page, path);
    return;
  }
  const pushed = await page
    .evaluate(async (href) => {
      const router = (window as unknown as { next?: { router?: { push: (url: string) => Promise<boolean> } } }).next
        ?.router;
      if (!router?.push) {
        return false;
      }
      await router.push(href);
      return true;
    }, path)
    .catch(() => false);
  if (!pushed) {
    await AuthHelpers.safeGoto(page, path);
    return;
  }
  const expected = path.split('?')[0].replace(/\/$/, '') || '/';
  await page.waitForURL((url) => (url.pathname.replace(/\/$/, '') || '/') === expected, { timeout: 15000 });
}

async function demoLogin(page: Page): Promise<void> {
  const email = process.env.ADMIN_EMAIL || 'admin@inoyu.local';
  const password = process.env.ADMIN_PASSWORD || 'admin';
  await AuthHelpers.waitForLoginOptions(page);
  await page.getByTestId('login-email').click();
  await page.getByTestId('login-email').pressSequentially(email, { delay: 45 });
  await page.waitForTimeout(400);
  await page.getByTestId('login-password').click();
  await page.getByTestId('login-password').pressSequentially(password, { delay: 45 });
  await page.waitForTimeout(500);
  const adminRadio = page.getByTestId('login-type-admin');
  if (await adminRadio.count()) {
    await adminRadio.click();
  }
  await page.getByTestId('login-submit').click();
  await page.waitForURL((url) => url.pathname === '/' || url.pathname === '/tenants', { timeout: 20000 });
  await page.waitForURL((url) => url.pathname === '/tenants', { timeout: 8000 }).catch(() => undefined);
  if (new URL(page.url()).pathname.replace(/\/$/, '') === '/tenants') {
    await page.getByRole('heading', { name: 'Tenant Management' }).waitFor({ state: 'visible', timeout: 15000 });
    await page.waitForTimeout(900);
    const loginAs = page.getByTitle('Login as this tenant').or(page.getByRole('button', { name: /login as/i }));
    await loginAs.first().click();
    await page.waitForURL((url) => url.pathname === '/', { timeout: 20000 });
  } else {
    await AuthHelpers.ensureActiveTenant(page);
  }
  await AuthHelpers.openDashboard(page);
  await page.getByText('Real-time Analytics').first().waitFor({ state: 'visible', timeout: 20000 });
  await waitForHomeChart(page);
  await waitForTenantChrome(page);
  await page.waitForTimeout(1200);
  await parkPointer(page);
}

async function waitForRuleStats(page: Page): Promise<void> {
  if (!new URL(page.url()).pathname.replace(/\/$/, '').endsWith('/rules')) {
    return;
  }
  const counts = page.getByText(/\d+ executions/);
  await counts.first().waitFor({ state: 'visible', timeout: 15000 }).catch(() => undefined);
  let last = '';
  for (let i = 0; i < 10; i += 1) {
    const text = (await counts.allTextContents()).join('|');
    if (text && text === last) {
      return;
    }
    last = text;
    await page.waitForTimeout(400);
  }
}

export async function expandAppShell(page: Page): Promise<void> {
  await page.evaluate(() => {
    const layout = document.querySelector('[data-testid="layout"]') as HTMLElement | null;
    const main = document.querySelector('[data-testid="main-content"]') as HTMLElement | null;
    const sidebar = document.querySelector('[data-testid="sidebar"]') as HTMLElement | null;
    const nav = document.querySelector('[data-testid="sidebar-nav"]') as HTMLElement | null;
    document.querySelectorAll('img').forEach((img) => {
      img.loading = 'eager';
    });
    if (layout) {
      layout.style.position = 'relative';
      layout.style.height = 'auto';
      layout.style.minHeight = '100vh';
      layout.style.overflow = 'visible';
    }
    if (main) {
      main.style.overflow = 'visible';
      main.style.height = 'auto';
    }
    document.documentElement.style.height = 'auto';
    document.body.style.height = 'auto';
    if (nav) {
      nav.style.overflow = 'visible';
    }
    if (sidebar) {
      sidebar.style.transition = 'none';
      sidebar.style.position = 'absolute';
      sidebar.style.top = '0';
      sidebar.style.left = '0';
      sidebar.style.height = 'auto';
      sidebar.style.minHeight = '100%';
      sidebar.style.overflow = 'visible';
    }
  }).catch(() => undefined);
  await page.waitForTimeout(150);
  await page.evaluate(() => {
    const layout = document.querySelector('[data-testid="layout"]') as HTMLElement | null;
    const sidebar = document.querySelector('[data-testid="sidebar"]') as HTMLElement | null;
    const height = Math.max(
      layout?.scrollHeight || 0,
      sidebar?.scrollHeight || 0,
      document.documentElement.scrollHeight,
      document.body.scrollHeight
    );
    if (sidebar) {
      sidebar.style.height = `${height}px`;
      sidebar.style.minHeight = `${height}px`;
    }
    if (layout) {
      layout.style.minHeight = `${height}px`;
    }
  }).catch(() => undefined);
  await page.locator('[data-testid="sidebar"] img').first().waitFor({ state: 'visible', timeout: 5000 }).catch(() => undefined);
}

export async function assertNoBlockingError(page: Page, path: string): Promise<void> {
  const crashed = await page.getByText(/Application error: a client-side exception/i).isVisible().catch(() => false);
  if (crashed) {
    throw new Error(`${path} crashed with a client-side exception`);
  }
  const errorBanner = page.locator('[role="alert"], [data-testid$="-error"]').filter({
    hasText: /request failed|failed to fetch|status code 4|status code 5|could not load|internal server error/i,
  });
  if (await errorBanner.first().isVisible().catch(() => false)) {
    const text = (await errorBanner.first().innerText().catch(() => 'error banner')).slice(0, 180);
    throw new Error(`${path} showed an error: ${text}`);
  }
}

export async function visualLogin(page: Page): Promise<void> {
  await AuthHelpers.loginAsAdmin(
    page,
    process.env.ADMIN_EMAIL || 'admin@inoyu.local',
    process.env.ADMIN_PASSWORD || 'admin'
  );
}

export async function assertScreenReady(page: Page, shot: VisualShot): Promise<void> {
  const urlPath = new URL(page.url()).pathname;
  if (!shot.public) {
    expect(urlPath, `${shot.path} redirected to login`).not.toMatch(/\/login\/?$/);
    if (shot.path !== '/tenants') {
      expect(urlPath, `${shot.path} redirected to tenants; select a tenant first`).not.toMatch(
        /\/tenants\/?$/
      );
    }
    const expected = shot.path.replace(/\/$/, '') || '/';
    const actual = urlPath.replace(/\/$/, '') || '/';
    expect(actual, `${shot.path} landed on ${urlPath}`).toBe(expected);
  }
  if (shot.readySelector) {
    await expect(page.locator(shot.readySelector).first()).toBeVisible({ timeout: 20000 });
  } else {
    await expect(page.locator('main, [data-testid="layout"], form').first()).toBeVisible({
      timeout: 20000,
    });
  }
}

export async function captureShot(
  page: Page,
  shot: VisualShot,
  outDir: string
): Promise<{ ok: boolean; files: string[]; error?: string }> {
  ensureVisualDirs();
  const files: string[] = [];
  try {
    await AuthHelpers.safeGoto(page, shot.path);
    await settlePage(page, shot.readySelector);
    await assertNoBlockingError(page, shot.path);
    await assertScreenReady(page, shot);

    await parkPointer(page);
    const viewportPath = path.join(outDir, `${shot.id}.png`);
    await page.screenshot({ path: viewportPath, type: 'png' });
    files.push(viewportPath);

    if (shot.fullPage) {
      await expandAppShell(page);
      await parkPointer(page);
      const fullPath = path.join(outDir, `${shot.id}-full.png`);
      await page.screenshot({ path: fullPath, type: 'png', fullPage: true });
      files.push(fullPath);
    }
    return { ok: true, files };
  } catch (err) {
    const error = err instanceof Error ? err.message : String(err);
    if (shot.optional) {
      return { ok: false, files, error };
    }
    throw err;
  }
}

export type DemoRunResult = {
  stills: string[];
  firstReadyAt?: number;
};

export function trimDemoVideo(videoPath: string, leadInSeconds: number): void {
  if (!fs.existsSync(videoPath) || leadInSeconds < 0.35) {
    return;
  }
  const tmpPath = `${videoPath}.trim.webm`;
  const result = spawnSync(
    'ffmpeg',
    ['-y', '-i', videoPath, '-ss', leadInSeconds.toFixed(2), '-c:v', 'libvpx', '-b:v', '2M', '-an', tmpPath],
    { stdio: 'ignore' }
  );
  if (result.status === 0 && fs.existsSync(tmpPath) && fs.statSync(tmpPath).size > 0) {
    fs.renameSync(tmpPath, videoPath);
    return;
  }
  fs.rmSync(tmpPath, { force: true });
}

export async function runDemoSteps(page: Page, steps: DemoStep[], stillDir: string): Promise<DemoRunResult> {
  ensureVisualDirs();
  const stills: string[] = [];
  let firstReadyAt: number | undefined;
  let navigated = false;
  for (const step of steps) {
    switch (step.action) {
      case 'goto': {
        if (navigated) {
          await clientGoto(page, step.path);
        } else {
          await AuthHelpers.safeGoto(page, step.path);
        }
        await settlePage(page, step.readySelector);
        await parkPointer(page);
        navigated = true;
        if (firstReadyAt === undefined) {
          firstReadyAt = Date.now();
        }
        break;
      }
      case 'login': {
        await demoLogin(page);
        navigated = true;
        break;
      }
      case 'wait': {
        if (step.selector) {
          await page.locator(step.selector).first().waitFor({ state: 'visible', timeout: 15000 }).catch(() => undefined);
        }
        await page.waitForTimeout(step.ms ?? 500);
        break;
      }
      case 'fill': {
        const input = step.testId
          ? page.getByTestId(step.testId)
          : page.getByLabel(step.label || /./i);
        await input.first().fill(step.value);
        break;
      }
      case 'click': {
        let locator = page.locator('body');
        if (step.testId) {
          locator = page.getByTestId(step.testId);
        } else if (step.role && step.name) {
          locator = page.getByRole(step.role as Parameters<Page['getByRole']>[0], {
            name: step.name,
          });
        } else if (step.name) {
          locator = page.getByRole('button', { name: step.name }).or(
            page.getByRole('link', { name: step.name })
          );
        } else if (step.text) {
          locator = page.getByText(step.text);
        }
        const target = locator.first();
        if (await target.isVisible({ timeout: 4000 }).catch(() => false)) {
          await target.click().catch(() => undefined);
          await page.waitForTimeout(600);
          await parkPointer(page);
        }
        break;
      }
      case 'shot': {
        await parkPointer(page);
        const file = path.join(stillDir, `${step.id}.png`);
        await page.screenshot({ path: file, type: 'png' });
        stills.push(file);
        // Keep the settled screen visible after trim, which starts at firstReadyAt.
        await page.waitForTimeout(1600);
        break;
      }
      default: {
        const exhaustive: never = step;
        void exhaustive;
      }
    }
  }
  await page.waitForTimeout(1000);
  return { stills, firstReadyAt };
}

export type ManifestEntry = {
  id: string;
  kind: 'screenshot' | 'demo';
  title: string;
  caption: string;
  group?: string;
  path?: string;
  files: string[];
  video?: string;
  ok: boolean;
  error?: string;
  capturedAt: string;
};

function toRelative(filePath: string): string {
  const abs = path.isAbsolute(filePath) ? filePath : path.join(VISUAL_ROOT, filePath);
  return path.relative(VISUAL_ROOT, abs);
}

export function writeManifest(entries: ManifestEntry[]): void {
  ensureVisualDirs();
  const relative = entries.map((entry) => ({
    ...entry,
    files: entry.files.map(toRelative),
    video: entry.video ? toRelative(entry.video) : undefined,
  }));
  fs.writeFileSync(
    MANIFEST_PATH,
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        product: 'oss',
        baseURL: process.env.VISUAL_BASE_URL || process.env.PLAYWRIGHT_BASE_URL || 'http://localhost:3131',
        entries: relative,
      },
      null,
      2
    )
  );
  writeGalleryHtml(relative);
}

function writeGalleryHtml(entries: Array<ManifestEntry & { files: string[]; video?: string }>): void {
  const cards = entries
    .filter((entry) => entry.ok && (entry.files.length || entry.video))
    .map((entry) => {
      const img = entry.files.find((file) => file.endsWith('.png')) || entry.files[0];
      const media = entry.video
        ? `<video controls src="${entry.video}" style="width:100%;border-radius:12px"></video>`
        : `<img src="${img}" alt="${escapeHtml(entry.title)}" style="width:100%;border-radius:12px;border:1px solid #ddd" />`;
      return `<article style="margin:0 0 2rem">
  <h2 style="margin:0 0 .25rem;font:600 1.1rem/1.3 system-ui">${escapeHtml(entry.title)}</h2>
  <p style="margin:0 0 .75rem;color:#555;font:400 .9rem/1.4 system-ui">${escapeHtml(entry.caption)}</p>
  ${media}
</article>`;
    })
    .join('\n');

  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>Inoyu OSS UI gallery</title>
  <meta name="viewport" content="width=device-width, initial-scale=1" />
</head>
<body style="margin:0;background:#f6f7f9;color:#111">
  <main style="max-width:960px;margin:0 auto;padding:2rem 1.25rem">
    <h1 style="font:700 1.75rem/1.2 system-ui">Inoyu OSS UI gallery</h1>
    <p style="color:#555;font:400 1rem/1.5 system-ui">Screenshots and usage videos for e2e and visual review. Re-run <code>npm run visual:capture</code>.</p>
    ${cards || '<p>No captures yet.</p>'}
  </main>
</body>
</html>`;
  fs.writeFileSync(path.join(VISUAL_ROOT, 'gallery.html'), html);
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
