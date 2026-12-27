import { expect, test } from '@playwright/test';
import type { Editor } from '@whiteboard/engine';

declare global {
  interface Window {
    __whiteboardEditor: Editor;
  }
}

type Page = import('@playwright/test').Page;

/** Alpha of the active paint layer's pixel under a PAGE coordinate. */
async function alphaAt(page: Page, pageX: number, pageY: number): Promise<number> {
  return page.evaluate(
    ([px, py]) => {
      const editor = window.__whiteboardEditor;
      const layerId =
        editor.getState().activePaintLayerId ??
        editor.scene.getVisibleElements().findLast((el) => el.type === 'paintlayer')?.id;
      if (!layerId) return -1;
      const element = editor.scene.get(layerId);
      if (!element || element.type !== 'paintlayer') return -1;
      const host = document.querySelector('.engine-host') as HTMLElement;
      const rect = host.getBoundingClientRect();
      const scene = editor.viewport.screenToScene([(px ?? 0) - rect.left, (py ?? 0) - rect.top]);
      const backing = editor.rasterStore.acquire(element);
      const x = Math.round(scene[0] - element.x);
      const y = Math.round(scene[1] - element.y);
      const data = backing.ctx.getImageData(x, y, 1, 1).data;
      return data[3] ?? 0;
    },
    [pageX, pageY],
  );
}

async function paintStroke(page: Page, x1: number, y1: number, x2: number, y2: number) {
  await page.mouse.move(x1, y1);
  await page.mouse.down();
  await page.mouse.move(x2, y2, { steps: 10 });
  await page.mouse.up();
}

test('activating paint auto-creates a layer; strokes land as pixels', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Paint', exact: true }).click();
  expect((await alphaAt(page, 500, 400)) === -1).toBe(true); // layer lazy until first stroke

  await paintStroke(page, 450, 350, 550, 450);
  const layers = await page.evaluate(() => window.__whiteboardEditor.getState().paintLayers);
  expect(layers).toHaveLength(1);
  expect(await alphaAt(page, 500, 400)).toBeGreaterThan(0);
});

test('live paint redraws locally and matches the committed frame', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Paint', exact: true }).click();
  await page.evaluate(async () => {
    await document.fonts.ready;
    const editor = window.__whiteboardEditor;
    editor.rasterStore.acquire(editor.addPaintLayer());
    editor.toDocument(); // Assign the layer's fileId before measuring live redraws.
  });
  await page.mouse.move(450, 400);
  await page.mouse.down();
  const canvas = page.locator('.engine-host canvas').first();
  const frame = () =>
    canvas.evaluate(async (c: HTMLCanvasElement) => {
      await new Promise(requestAnimationFrame);
      return c.toDataURL();
    });
  const initial = await frame();
  const areas = await canvas.evaluateHandle((c: HTMLCanvasElement) => {
    const ctx = c.getContext('2d');
    if (!ctx) throw new Error('missing static canvas context');
    const clear = ctx.clearRect.bind(ctx);
    const cleared: number[] = [];
    ctx.clearRect = (x, y, w, h) => {
      cleared.push((w * h) / (c.width * c.height));
      clear(x, y, w, h);
    };
    return cleared;
  });
  await page.mouse.move(560, 400, { steps: 3 });
  const live = await frame();
  const fractions = await areas.jsonValue();
  expect(fractions.length).toBeGreaterThan(0);
  expect(Math.max(...fractions)).toBeLessThan(0.1);
  expect(live).not.toBe(initial);

  await page.mouse.up();
  expect(await frame()).toBe(live);
});

test('raster undo restores the blank layer; redo repaints', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Paint', exact: true }).click();
  await paintStroke(page, 450, 400, 560, 400);
  expect(await alphaAt(page, 500, 400)).toBeGreaterThan(0);

  await page.keyboard.press('ControlOrMeta+z');
  await expect.poll(() => alphaAt(page, 500, 400)).toBe(0);

  await page.keyboard.press('ControlOrMeta+Shift+z');
  await expect.poll(() => alphaAt(page, 500, 400)).toBeGreaterThan(0);
});

test('erase mode removes paint', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Paint', exact: true }).click();
  await paintStroke(page, 450, 400, 560, 400);
  expect(await alphaAt(page, 500, 400)).toBeGreaterThan(0);

  await page.getByLabel('Erase mode').check();
  // Several passes — erase flow builds up like paint does.
  for (let i = 0; i < 4; i++) {
    await paintStroke(page, 440, 400, 570, 400);
  }
  expect(await alphaAt(page, 500, 400)).toBeLessThan(40);
});

test('vertical symmetry mirrors the stroke', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Paint', exact: true }).click();
  await page.getByRole('button', { name: 'Symmetry vertical' }).click();
  // First stroke creates the layer sized to the viewport.
  await paintStroke(page, 300, 400, 320, 420);

  expect(await alphaAt(page, 310, 410)).toBeGreaterThan(0);
  // Mirror lands at layerWidth - x; compute its page coordinate.
  const mirrorX = await page.evaluate(() => {
    const editor = window.__whiteboardEditor;
    const layerId = editor.getState().activePaintLayerId;
    const el = layerId ? editor.scene.get(layerId) : undefined;
    if (!el) return -1;
    const host = document.querySelector('.engine-host') as HTMLElement;
    const rect = host.getBoundingClientRect();
    const scene = editor.viewport.screenToScene([310 - rect.left, 410 - rect.top]);
    const localX = scene[0] - el.x;
    const mirroredScene = el.x + (el.width - localX);
    return editor.viewport.sceneToScreen([mirroredScene, scene[1]])[0] + rect.left;
  });
  expect(await alphaAt(page, mirrorX, 410)).toBeGreaterThan(0);
});

test('layers panel: add layer, set blend mode, hide', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Paint', exact: true }).click();
  await paintStroke(page, 450, 400, 500, 400);

  await page.getByRole('button', { name: 'Add paint layer' }).click();
  const layers = await page.evaluate(() => window.__whiteboardEditor.getState().paintLayers);
  expect(layers).toHaveLength(2);

  await page.getByLabel('Blend mode for Layer 2').selectOption('multiply');
  const blend = await page.evaluate(
    () => window.__whiteboardEditor.getState().paintLayers[1]?.blendMode,
  );
  expect(blend).toBe('multiply');

  await page.getByLabel('Hide Layer 1').click();
  const hidden = await page.evaluate(
    () => window.__whiteboardEditor.getState().paintLayers[0]?.hidden,
  );
  expect(hidden).toBe(true);
});

test('painted pixels survive reload (snapshot persistence)', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Paint', exact: true }).click();
  await paintStroke(page, 450, 400, 560, 400);
  expect(await alphaAt(page, 500, 400)).toBeGreaterThan(0);
  await page.waitForTimeout(800); // autosave debounce

  await page.reload();
  await expect(page.getByRole('button', { name: 'Rectangle' })).toBeVisible();
  // Restore is async (Image decode) — poll the same pixel.
  await page.getByRole('button', { name: 'Paint', exact: true }).click();
  await expect.poll(() => alphaAt(page, 500, 400), { timeout: 5000 }).toBeGreaterThan(0);
});
