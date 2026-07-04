import { expect, test } from '@playwright/test';
import type { Editor } from '@whiteboard/engine';

declare global {
  interface Window {
    __whiteboardEditor: Editor;
  }
}

type Page = import('@playwright/test').Page;

async function state(page: Page) {
  return page.evaluate(() => window.__whiteboardEditor.getState());
}

/** The most recently drawn element (top of the z-order). */
async function lastElement(page: Page) {
  return page.evaluate(() => {
    const els = window.__whiteboardEditor.scene.getVisibleElements();
    return JSON.parse(JSON.stringify(els[els.length - 1]));
  });
}

async function drawRect(page: Page, x1: number, y1: number, x2: number, y2: number) {
  await page.getByRole('button', { name: 'Rectangle' }).click();
  await page.mouse.move(x1, y1);
  await page.mouse.down();
  await page.mouse.move(x2, y2, { steps: 5 });
  await page.mouse.up();
}

test('drawing auto-selects and returns to the select tool', async ({ page }) => {
  await page.goto('/');
  await drawRect(page, 400, 300, 550, 400);
  const s = await state(page);
  expect(s.activeTool).toBe('select');
  expect(s.selectedCount).toBe(1);
});

test('click selects, empty-click deselects, shift-click multi-selects', async ({ page }) => {
  await page.goto('/');
  await drawRect(page, 400, 300, 500, 380);
  await drawRect(page, 600, 300, 700, 380);

  // Click first rect's edge (border at x=400..500, y=300..380).
  await page.mouse.click(450, 300);
  expect((await state(page)).selectedCount).toBe(1);

  await page.keyboard.down('Shift');
  await page.mouse.click(650, 300);
  await page.keyboard.up('Shift');
  expect((await state(page)).selectedCount).toBe(2);

  await page.mouse.click(200, 600);
  expect((await state(page)).selectedCount).toBe(0);
});

test('rubber-band selects everything it touches', async ({ page }) => {
  await page.goto('/');
  await drawRect(page, 400, 300, 480, 360);
  await drawRect(page, 550, 300, 630, 360);
  await page.mouse.click(200, 600); // deselect

  // Start outside the filled demo rectangle (its fill would grab the drag).
  await page.mouse.move(380, 250);
  await page.mouse.down();
  await page.mouse.move(700, 450, { steps: 5 });
  await page.mouse.up();
  expect((await state(page)).selectedCount).toBe(2);
});

test('dragging a selected element moves it; undo restores in one step', async ({ page }) => {
  await page.goto('/');
  await drawRect(page, 400, 300, 500, 380);
  const before = await lastElement(page);

  // Grab the top edge BETWEEN the nw and n transform handles (it's selected,
  // so top-center would start a resize instead of a move).
  await page.mouse.move(425, 300);
  await page.mouse.down();
  await page.mouse.move(525, 400, { steps: 10 });
  await page.mouse.up();

  const moved = await lastElement(page);
  expect(moved.x).not.toBe(before.x);

  await page.keyboard.press('ControlOrMeta+z');
  const restored = await lastElement(page);
  expect(restored.x).toBeCloseTo(before.x, 5);
  expect(restored.y).toBeCloseTo(before.y, 5);
});

test('resize via SE handle changes dimensions; Escape cancels mid-drag', async ({ page }) => {
  await page.goto('/');
  await drawRect(page, 400, 300, 500, 380);
  const before = await lastElement(page);

  // SE handle sits at the element's bottom-right corner (500, 380).
  await page.mouse.move(500, 380);
  await page.mouse.down();
  await page.mouse.move(580, 440, { steps: 5 });
  await page.mouse.up();
  const resized = await lastElement(page);
  expect(resized.width).toBeGreaterThan(before.width + 60);

  // Now start another resize and cancel with Escape — size must revert.
  await page.mouse.move(580, 440);
  await page.mouse.down();
  await page.mouse.move(700, 500, { steps: 5 });
  await page.keyboard.press('Escape');
  await page.mouse.up();
  const cancelled = await lastElement(page);
  expect(cancelled.width).toBeCloseTo(resized.width, 3);
});

test('rotation handle rotates the element', async ({ page }) => {
  await page.goto('/');
  await drawRect(page, 400, 300, 500, 380);
  // Rotation handle is ~24px above top-center (450, 300) → (450, 276).
  await page.mouse.move(450, 276);
  await page.mouse.down();
  await page.mouse.move(520, 320, { steps: 8 });
  await page.mouse.up();
  const el = await lastElement(page);
  expect(Math.abs(el.angle)).toBeGreaterThan(0.2);
});

test('delete removes selection; undo brings it back', async ({ page }) => {
  await page.goto('/');
  await drawRect(page, 400, 300, 500, 380);
  const count = (await state(page)).elementCount;

  await page.keyboard.press('Delete');
  expect((await state(page)).elementCount).toBe(count - 1);

  await page.keyboard.press('ControlOrMeta+z');
  expect((await state(page)).elementCount).toBe(count);
});

test('ellipse and diamond tools draw their shapes', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Ellipse' }).click();
  await page.mouse.move(400, 300);
  await page.mouse.down();
  await page.mouse.move(500, 380, { steps: 4 });
  await page.mouse.up();

  await page.getByRole('button', { name: 'Diamond' }).click();
  await page.mouse.move(550, 300);
  await page.mouse.down();
  await page.mouse.move(650, 380, { steps: 4 });
  await page.mouse.up();

  const types = await page.evaluate(() =>
    window.__whiteboardEditor.scene.getVisibleElements().map((e) => e.type),
  );
  expect(types).toContain('ellipse');
  expect(types).toContain('diamond');
});
