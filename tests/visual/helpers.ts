import fs from 'fs';
import path from 'path';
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

export async function settlePage(page: Page, readySelector?: string): Promise<void> {
  await page.waitForLoadState('domcontentloaded');
  await page.waitForLoadState('networkidle', { timeout: 12000 }).catch(() => undefined);
  if (readySelector) {
    await page.locator(readySelector).first().waitFor({ state: 'visible', timeout: 20000 });
  }
  await page.waitForTimeout(500);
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
    const crashed = await page.getByText(/Application error: a client-side exception/i).isVisible().catch(() => false);
    if (crashed) {
      throw new Error(`${shot.path} crashed with a client-side exception`);
    }
    await assertScreenReady(page, shot);

    const viewportPath = path.join(outDir, `${shot.id}.png`);
    await page.screenshot({ path: viewportPath, type: 'png' });
    files.push(viewportPath);

    if (shot.fullPage) {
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

export async function runDemoSteps(page: Page, steps: DemoStep[], stillDir: string): Promise<string[]> {
  ensureVisualDirs();
  const stills: string[] = [];
  for (const step of steps) {
    switch (step.action) {
      case 'goto': {
        await AuthHelpers.safeGoto(page, step.path);
        await settlePage(page, step.readySelector);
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
        }
        break;
      }
      case 'shot': {
        const file = path.join(stillDir, `${step.id}.png`);
        await page.screenshot({ path: file, type: 'png' });
        stills.push(file);
        break;
      }
      default: {
        const exhaustive: never = step;
        void exhaustive;
      }
    }
  }
  return stills;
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
