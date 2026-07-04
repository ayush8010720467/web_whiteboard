import { expect, test } from '@playwright/test';
import type { Editor } from '@whiteboard/engine';

declare global {
  interface Window {
    __whiteboardEditor: Editor;
  }
}

type Page = import('@playwright/test').Page;

async function drawRect(page: Page, x1: number, y1: number, x2: number, y2: number) {
  await page.getByRole('button', { name: 'Rectangle' }).click();
  await page.mouse.move(x1, y1);
  await page.mouse.down();
  await page.mouse.move(x2, y2, { steps: 5 });
  await page.mouse.up();
}

async function elementCount(page: Page) {
  return page.evaluate(() => window.__whiteboardEditor.getState().elementCount);
}

test('reload restores the board from autosave', async ({ page }) => {
  await page.goto('/');
  const initial = await elementCount(page);
  await drawRect(page, 400, 300, 520, 400);
  await drawRect(page, 600, 300, 700, 380);
  // Let the debounced autosave flush.
  await page.waitForTimeout(800);

  await page.reload();
  await expect.poll(() => elementCount(page)).toBe(initial + 2);
});

test('.whiteboard document round-trips through save and open', async ({ page }) => {
  await page.goto('/');
  await drawRect(page, 400, 300, 520, 400);
  const saved = await page.evaluate(() => JSON.stringify(window.__whiteboardEditor.toDocument()));
  const savedCount = await elementCount(page);

  // Wipe the board, then load the saved document back.
  await page.evaluate(() => {
    const editor = window.__whiteboardEditor;
    for (const el of editor.scene.getVisibleElements()) {
      editor.scene.mutate(el.id, { isDeleted: true });
    }
  });
  await expect.poll(() => elementCount(page)).toBe(0);

  await page.evaluate((json) => window.__whiteboardEditor.loadDocumentJSON(json), saved);
  await expect.poll(() => elementCount(page)).toBe(savedCount);
});

test('PNG export produces a non-empty image at 2x scale', async ({ page }) => {
  await page.goto('/');
  await drawRect(page, 400, 300, 520, 400);
  const result = await page.evaluate(async () => {
    const dataURL = await window.__whiteboardEditor.exportPNG(2);
    if (!dataURL) return null;
    const img = new Image();
    await new Promise((resolve, reject) => {
      img.onload = resolve;
      img.onerror = reject;
      img.src = dataURL;
    });
    return { length: dataURL.length, width: img.width, height: img.height };
  });
  expect(result).not.toBeNull();
  expect(result?.length).toBeGreaterThan(1000);
  // Demo rect + drawn rect bbox ≥ drawn width (120) + padding, times scale 2.
  expect(result?.width).toBeGreaterThan(240);
});

test('SVG export parses and contains paths', async ({ page }) => {
  await page.goto('/');
  await drawRect(page, 400, 300, 520, 400);
  const svg = await page.evaluate(() => window.__whiteboardEditor.exportSVG());
  expect(svg).toContain('<svg');
  expect(svg).toContain('<path');
  const parsed = await page.evaluate((s) => {
    const doc = new DOMParser().parseFromString(s ?? '', 'image/svg+xml');
    return doc.querySelector('parsererror') === null;
  }, svg);
  expect(parsed).toBe(true);
});

test('copy/paste duplicates the selection with an offset', async ({ page }) => {
  await page.goto('/');
  await drawRect(page, 400, 300, 500, 380); // auto-selected
  const before = await elementCount(page);

  await page.keyboard.press('ControlOrMeta+c');
  await page.keyboard.press('ControlOrMeta+v');

  await expect.poll(() => elementCount(page)).toBe(before + 1);
  const positions = await page.evaluate(() =>
    window.__whiteboardEditor.scene
      .getVisibleElements()
      .filter((el) => el.type === 'rectangle')
      .map((el) => el.x)
      .sort((a, b) => a - b),
  );
  // The pasted copy sits PASTE_OFFSET (16) right of the original.
  const unique = [...new Set(positions)];
  expect(unique.length).toBeGreaterThan(1);
});

test('? opens the shortcut overlay', async ({ page }) => {
  await page.goto('/');
  // Ensure React has mounted its listeners before pressing.
  await expect(page.getByRole('button', { name: 'Rectangle' })).toBeVisible();
  await page.keyboard.press('?');
  await expect(page.getByTestId('help-dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('help-dialog')).toHaveCount(0);
});

test('zoom to fit brings distant content into view', async ({ page }) => {
  await page.goto('/');
  // Pan far away and draw there.
  await page.evaluate(() => window.__whiteboardEditor.viewport.panBy(-3000, -2000));
  await drawRect(page, 400, 300, 520, 400);
  await page.keyboard.press('Shift+1');
  const zoom = await page.evaluate(() => window.__whiteboardEditor.getState().zoom);
  expect(zoom).toBeLessThanOrEqual(1.5);
  // The demo rect AND the distant rect must both be inside the visible rect.
  const allVisible = await page.evaluate(() => {
    const editor = window.__whiteboardEditor;
    const host = document.querySelector('.engine-host') as HTMLElement;
    const rect = editor.viewport.getVisibleSceneRect(host.clientWidth, host.clientHeight);
    return editor.scene
      .getVisibleElements()
      .every(
        (el) =>
          el.x >= rect.minX - 1 &&
          el.y >= rect.minY - 1 &&
          el.x + el.width <= rect.maxX + 1 &&
          el.y + el.height <= rect.maxY + 1,
      );
  });
  expect(allVisible).toBe(true);
});
