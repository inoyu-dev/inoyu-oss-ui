import fs from 'fs';
import { test, expect } from '@playwright/test';
import { VISUAL_SHOTS } from './catalog';
import {
  MANIFEST_PATH,
  SCREENSHOT_DIR,
  captureShot,
  ensureVisualDirs,
  writeManifest,
  type ManifestEntry,
} from './helpers';

test.describe.configure({ mode: 'serial' });

function loadExisting(): ManifestEntry[] {
  if (!fs.existsSync(MANIFEST_PATH)) return [];
  try {
    const raw = JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf8'));
    return Array.isArray(raw.entries) ? raw.entries : [];
  } catch {
    return [];
  }
}

function upsert(entries: ManifestEntry[], next: ManifestEntry): ManifestEntry[] {
  return [...entries.filter((entry) => entry.id !== next.id), next];
}

test.beforeAll(() => {
  ensureVisualDirs();
});

test('screenshot: login (unauthenticated)', async ({ browser }) => {
  const loginShot = VISUAL_SHOTS.find((shot) => shot.id === 'login');
  if (!loginShot) return;
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  const result = await captureShot(page, loginShot, SCREENSHOT_DIR);
  writeManifest(
    upsert(loadExisting(), {
      id: loginShot.id,
      kind: 'screenshot',
      title: loginShot.title,
      caption: loginShot.caption,
      group: loginShot.group,
      path: loginShot.path,
      files: result.files,
      ok: result.ok,
      error: result.error,
      capturedAt: new Date().toISOString(),
    })
  );
  await context.close();
  expect(result.ok).toBeTruthy();
});

for (const shot of VISUAL_SHOTS.filter((item) => item.id !== 'login')) {
  test(`screen: ${shot.id}`, async ({ page }) => {
    const result = await captureShot(page, shot, SCREENSHOT_DIR);
    writeManifest(
      upsert(loadExisting(), {
        id: shot.id,
        kind: 'screenshot',
        title: shot.title,
        caption: shot.caption,
        group: shot.group,
        path: shot.path,
        files: result.files,
        ok: result.ok,
        error: result.error,
        capturedAt: new Date().toISOString(),
      })
    );
    if (!shot.optional) {
      expect(result.ok, result.error || 'capture failed').toBeTruthy();
      expect(result.files.length).toBeGreaterThan(0);
    }
  });
}
