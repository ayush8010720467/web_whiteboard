import { expect, test } from '@playwright/test';
import type { Editor } from '@whiteboard/engine';

declare global {
  interface Window {
    __whiteboardEditor: Editor;
  }
}

async function editorState(page: import('@playwright/test').Page) {
  return page.evaluate(() => window.__whiteboardEditor.getState());
}

test('drag-creates a rectangle with the rectangle tool', async ({ page }) => {
  await page.goto('/');
  const before = await editorState(page);
  expect(before.activeTool).toBe('select');

  await page.getByRole('button', { name: 'Rectangle' }).click();
  await page.mouse.move(400, 300);
  await page.mouse.down();
  await page.mouse.move(600, 420, { steps: 8 });
  await page.mouse.up();

  const after = await editorState(page);
  expect(after.elementCount).toBe(before.elementCount + 1);
});

test('a tiny click does not create an element', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Rectangle' }).click();
  const before = await editorState(page);
  await page.mouse.click(500, 400);
  const after = await editorState(page);
  expect(after.elementCount).toBe(before.elementCount);
});

test('ctrl+wheel zooms anchored at the cursor; zoom controls work', async ({ page }) => {
  await page.goto('/');
  await page.mouse.move(640, 360);
  await page.keyboard.down('Control');
  await page.mouse.wheel(0, -300);
  await page.keyboard.up('Control');
  const zoomed = await editorState(page);
  expect(zoomed.zoom).toBeGreaterThan(1);

  await page.getByTestId('zoom-value').click(); // reset
  const reset = await editorState(page);
  expect(reset.zoom).toBe(1);

  await page.getByRole('button', { name: 'Zoom in' }).click();
  expect((await editorState(page)).zoom).toBeGreaterThan(1);
  await expect(page.getByTestId('zoom-value')).not.toHaveText('100%');
});

test('space-drag pans the viewport', async ({ page }) => {
  await page.goto('/');
  const before = await page.evaluate(() => ({
    x: window.__whiteboardEditor.viewport.scrollX,
    y: window.__whiteboardEditor.viewport.scrollY,
  }));

  await page.keyboard.down(' ');
  await page.mouse.move(500, 400);
  await page.mouse.down();
  await page.mouse.move(650, 480, { steps: 5 });
  await page.mouse.up();
  await page.keyboard.up(' ');

  const after = await page.evaluate(() => ({
    x: window.__whiteboardEditor.viewport.scrollX,
    y: window.__whiteboardEditor.viewport.scrollY,
  }));
  expect(after.x).not.toBe(before.x);
  expect(after.y).not.toBe(before.y);

  // Space released → drawing works again.
  await page.getByRole('button', { name: 'Rectangle' }).click();
  const count = (await editorState(page)).elementCount;
  await page.mouse.move(300, 300);
  await page.mouse.down();
  await page.mouse.move(420, 380, { steps: 4 });
  await page.mouse.up();
  expect((await editorState(page)).elementCount).toBe(count + 1);
});

test('drawn scene renders deterministically after reseeding (visual)', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Rectangle' }).click();
  // Draw two rectangles.
  await page.mouse.move(420, 220);
  await page.mouse.down();
  await page.mouse.move(640, 360, { steps: 6 });
  await page.mouse.up();
  // Drawing auto-switches back to select — re-arm the rectangle tool.
  await page.getByRole('button', { name: 'Rectangle' }).click();
  await page.mouse.move(700, 240);
  await page.mouse.down();
  await page.mouse.move(860, 420, { steps: 6 });
  await page.mouse.up();
  // Deselect so no selection chrome ends up in the snapshot.
  await page.mouse.click(820, 620);

  // Reseed everything to fixed values so the sketchy wobble is reproducible.
  await page.evaluate(() => {
    const editor = window.__whiteboardEditor;
    const elements = editor.scene.getVisibleElements();
    elements.forEach((el, i) => {
      editor.scene.mutate(el.id, { seed: 1000 + i });
    });
  });
  await page.evaluate(() => document.fonts.ready);
  await page.evaluate(() => new Promise(requestAnimationFrame));
  await page.evaluate(() => new Promise(requestAnimationFrame));

  // Mask UI chrome — its size changes as tools are added; only canvas pixels matter.
  await expect(page.getByTestId('engine-host')).toHaveScreenshot('drawn-scene.png', {
    maxDiffPixels: 100,
    mask: [
      page.locator('.toolbar'),
      page.locator('.zoom-controls'),
      page.locator('.style-panel'),
      page.locator('.main-menu'),
      page.locator('.share-button'),
    ],
  });
});
