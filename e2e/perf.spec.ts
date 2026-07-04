import { expect, test } from '@playwright/test';
import type { Editor } from '@whiteboard/engine';

declare global {
  interface Window {
    __whiteboardEditor: Editor;
  }
}

// CI machines are slow — the budget is a regression tripwire, not a 60fps
// assertion. Locally this runs ~5-10ms/frame.
const FRAME_BUDGET_MS = 40;

test('panning a 10k-element board stays within the frame budget', async ({ page }) => {
  test.skip(test.info().project.name !== 'chromium', 'perf guard runs on chromium only');
  await page.goto('/');

  // Generate 10,000 seeded rectangles in a 100x100 grid via the scene API.
  await page.evaluate(() => {
    const editor = window.__whiteboardEditor;
    const template = editor.scene.getVisibleElements()[0];
    if (!template) throw new Error('no template element');
    const elements = [];
    for (let i = 0; i < 10_000; i++) {
      const col = i % 100;
      const row = Math.floor(i / 100);
      elements.push({
        ...template,
        id: `perf-${i}`,
        x: col * 150,
        y: row * 120,
        width: 100,
        height: 80,
        seed: i + 1,
        index: `a${String(i).padStart(6, '0')}`,
      });
    }
    editor.scene.replaceAll(elements);
  });

  await page.evaluate(() => new Promise(requestAnimationFrame));

  // Pan 40 frames across the grid, measuring rAF-to-rAF time.
  const avgMs = await page.evaluate(async () => {
    const editor = window.__whiteboardEditor;
    const times: number[] = [];
    for (let i = 0; i < 40; i++) {
      const start = performance.now();
      editor.viewport.panBy(-40, -25);
      await new Promise(requestAnimationFrame);
      await new Promise(requestAnimationFrame); // let the static layer redraw
      times.push((performance.now() - start) / 2);
    }
    times.sort((a, b) => a - b);
    // Trim the top 10% (GC spikes, first-paint cache misses).
    const trimmed = times.slice(0, Math.floor(times.length * 0.9));
    return trimmed.reduce((a, b) => a + b, 0) / trimmed.length;
  });

  expect(avgMs).toBeLessThan(FRAME_BUDGET_MS);
});
