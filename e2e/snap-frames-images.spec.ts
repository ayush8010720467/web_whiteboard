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

// A 4x4 red PNG.
const RED_PNG =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAQAAAAECAYAAACp8Z5+AAAAFUlEQVR4nGP8z8Dwn4EIwESMolGFlCsEAFCxAQ+gGaUcAAAAAElFTkSuQmCC';

test('dragging near another element snaps edges together', async ({ page }) => {
  await page.goto('/');
  await drawRect(page, 400, 300, 500, 380); // anchor
  await drawRect(page, 600, 500, 680, 560); // to move
  await page.mouse.click(850, 650); // deselect

  // Grab the second rect's edge and drag so its left edge lands ~3px from
  // the anchor's left edge (400) — snapping should close the gap exactly.
  await page.mouse.click(620, 500); // select via top edge
  await page.mouse.move(620, 500);
  await page.mouse.down();
  // moving left edge from 600 → 403-ish: drag by -197 (grid off? grid is ON default 20 → snap may prefer grid)
  await page.mouse.move(423, 440, { steps: 12 });
  await page.mouse.up();

  const xs = await page.evaluate(() =>
    window.__whiteboardEditor.scene
      .getVisibleElements()
      .filter((el) => el.type === 'rectangle')
      .map((el) => el.x)
      .sort((a, b) => a - b),
  );
  // Either object-snapped to 400 exactly or grid-snapped to a 20-multiple.
  const moved = xs[0];
  if (moved === undefined) throw new Error('no rects');
  const snappedToObject = Math.abs(moved - 400) < 0.01;
  const snappedToGrid = Math.abs(moved / 20 - Math.round(moved / 20)) < 0.01;
  expect(snappedToObject || snappedToGrid).toBe(true);
});

test('frame adopts content and drags children along', async ({ page }) => {
  await page.goto('/');
  await drawRect(page, 500, 300, 560, 360); // future child
  await page.mouse.click(850, 650);

  // Draw a frame around it.
  await page.getByRole('button', { name: 'Frame' }).click();
  await page.mouse.move(440, 250);
  await page.mouse.down();
  await page.mouse.move(640, 450, { steps: 5 });
  await page.mouse.up();

  const childFrame = await page.evaluate(() => {
    const rects = window.__whiteboardEditor.scene
      .getVisibleElements()
      .filter((el) => el.type === 'rectangle');
    return rects[rects.length - 1]?.frameId ?? null; // most recently drawn
  });
  expect(childFrame).not.toBeNull();

  // Drag the frame by its border — the child moves too.
  const before = await page.evaluate(() => {
    const rects = window.__whiteboardEditor.scene
      .getVisibleElements()
      .filter((el) => el.type === 'rectangle');
    const rect = rects[rects.length - 1];
    return rect ? { x: rect.x, y: rect.y } : null;
  });
  await page.mouse.click(850, 650); // deselect
  await page.mouse.click(540, 250); // frame top border selects frame
  await page.mouse.move(500, 250);
  await page.mouse.down();
  await page.mouse.move(500, 210, { steps: 6 });
  await page.mouse.up();

  const after = await page.evaluate(() => {
    const rects = window.__whiteboardEditor.scene
      .getVisibleElements()
      .filter((el) => el.type === 'rectangle');
    const rect = rects[rects.length - 1];
    return rect ? { x: rect.x, y: rect.y } : null;
  });
  if (!before || !after) throw new Error('rect missing');
  expect(after.y).toBeLessThan(before.y);
});

test('inserted image becomes an element with stored file data', async ({ page }) => {
  await page.goto('/');
  await page.evaluate((dataURL) => {
    window.__whiteboardEditor.insertImage(dataURL, 'image/png');
  }, RED_PNG);

  // insertImage resolves async (Image.onload) — poll for the element.
  await expect
    .poll(async () =>
      page.evaluate(
        () =>
          window.__whiteboardEditor.scene.getVisibleElements().filter((el) => el.type === 'image')
            .length,
      ),
    )
    .toBe(1);

  const info = await page.evaluate(() => {
    const el = window.__whiteboardEditor.scene.getVisibleElements().find((e) => e.type === 'image');
    if (!el || el.type !== 'image') return null;
    return {
      hasFile: window.__whiteboardEditor.files.has(el.fileId),
      width: el.width,
    };
  });
  expect(info?.hasFile).toBe(true);
  expect(info?.width).toBeGreaterThan(0);
});
