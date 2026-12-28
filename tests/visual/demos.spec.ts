import fs from 'fs';
import path from 'path';
import { test, expect } from '@playwright/test';
import { VISUAL_DEMOS } from './catalog';
import {
  DEMO_STILL_DIR,
  DEMO_VIDEO_DIR,
  MANIFEST_PATH,
  VISUAL_ROOT,
  ensureVisualDirs,
  runDemoSteps,
  trimDemoVideo,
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

for (const demo of VISUAL_DEMOS) {
  test(`demo: ${demo.id}`, async ({ browser }) => {
    const authFile = path.join(VISUAL_ROOT, '.auth', 'user.json');
    const needsAuth = demo.id !== 'demo-login-home';
    const context = await browser.newContext({
      viewport: { width: 1440, height: 1080 },
      storageState: needsAuth && fs.existsSync(authFile) ? authFile : undefined,
      recordVideo: {
        dir: DEMO_VIDEO_DIR,
        size: { width: 1440, height: 1080 },
      },
    });
    const page = await context.newPage();
    const recordingStartedAt = Date.now();
    let stills: string[] = [];
    let firstReadyAt: number | undefined;
    let error: string | undefined;
    let ok = true;

    try {
      const demoRun = await runDemoSteps(page, demo.steps, DEMO_STILL_DIR);
      stills = demoRun.stills;
      firstReadyAt = demoRun.firstReadyAt;
    } catch (err) {
      ok = false;
      error = err instanceof Error ? err.message : String(err);
      if (!demo.optional) {
        await context.close();
        throw err;
      }
    }

    await page.close();
    await context.close();

    const videos = fs
      .readdirSync(DEMO_VIDEO_DIR)
      .filter((file) => file.endsWith('.webm'))
      .map((file) => ({
        file,
        mtime: fs.statSync(path.join(DEMO_VIDEO_DIR, file)).mtimeMs,
      }))
      .sort((a, b) => b.mtime - a.mtime);

    let videoPath: string | undefined;
    if (videos[0]) {
      const dest = path.join(DEMO_VIDEO_DIR, `${demo.id}.webm`);
      const src = path.join(DEMO_VIDEO_DIR, videos[0].file);
      if (src !== dest) {
        fs.renameSync(src, dest);
      }
      if (firstReadyAt) {
        const leadIn = Math.max(0, (firstReadyAt - recordingStartedAt) / 1000 - 0.15);
        trimDemoVideo(dest, leadIn);
      }
      videoPath = dest;
    }

    writeManifest(
      upsert(loadExisting(), {
        id: demo.id,
        kind: 'demo',
        title: demo.title,
        caption: demo.caption,
        files: stills,
        video: videoPath,
        ok: ok && stills.length > 0,
        error,
        capturedAt: new Date().toISOString(),
      })
    );

    if (!demo.optional) {
      expect(ok, error || 'demo failed').toBeTruthy();
      expect(stills.length).toBeGreaterThan(0);
    }
  });
}
