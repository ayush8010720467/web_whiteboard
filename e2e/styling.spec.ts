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

async function selectedElements(page: Page) {
  return page.evaluate(() => {
    const editor = window.__whiteboardEditor;
    return JSON.parse(
      JSON.stringify(editor.scene.getVisibleElements().filter((el) => editor.selection.has(el.id))),
    );
  });
}

test('style panel shows for shape tools and applies sticky styles to new shapes', async ({
  page,
}) => {
  await page.goto('/');
  await expect(page.getByTestId('style-panel')).toHaveCount(0);

  await page.getByRole('button', { name: 'Rectangle' }).click();
  await expect(page.getByTestId('style-panel')).toBeVisible();

  // Pick red stroke, then draw — the new element inherits it.
  await page.getByRole('button', { name: 'Stroke color #e03131' }).click();
  await page.mouse.move(400, 300);
  await page.mouse.down();
  await page.mouse.move(520, 380, { steps: 4 });
  await page.mouse.up();

  const [el] = await selectedElements(page);
  expect(el.strokeColor).toBe('#e03131');
});

test('restyling a multi-selection applies to all; mixed values detected', async ({ page }) => {
  await page.goto('/');
  await drawRect(page, 400, 300, 480, 360);
  await drawRect(page, 550, 300, 630, 360);

  // Select both (shift-click edges).
  await page.mouse.click(420, 300);
  await page.keyboard.down('Shift');
  await page.mouse.click(570, 300);
  await page.keyboard.up('Shift');

  await page.getByRole('button', { name: 'Stroke color #2f9e44' }).click();
  const els = await selectedElements(page);
  expect(els).toHaveLength(2);
  for (const el of els) expect(el.strokeColor).toBe('#2f9e44');

  // Make them differ → summary reports mixed.
  await page.mouse.click(820, 620); // deselect
  await page.mouse.click(420, 300);
  await page.getByRole('button', { name: 'Stroke color #1971c2' }).click();
  await page.keyboard.down('Shift');
  await page.mouse.click(570, 300);
  await page.keyboard.up('Shift');
  const mixed = await page.evaluate(() => window.__whiteboardEditor.getState().styles.strokeColor);
  expect(mixed).toBe('mixed');
});

test('bring to front changes paint order', async ({ page }) => {
  await page.goto('/');
  // Two overlapping filled rects.
  await drawRect(page, 400, 300, 520, 400);
  await page.getByRole('button', { name: 'Background color #ffc9c9' }).click();
  await drawRect(page, 460, 340, 580, 440);
  await page.getByRole('button', { name: 'Background color #a5d8ff' }).click();

  const orderBefore = await page.evaluate(() =>
    window.__whiteboardEditor.scene.getVisibleElements().map((e) => e.id),
  );

  // Select the first (bottom) rect via its top edge and bring to front.
  await page.mouse.click(430, 300);
  await page.getByRole('button', { name: 'Bring to front' }).click();

  const orderAfter = await page.evaluate(() =>
    window.__whiteboardEditor.scene.getVisibleElements().map((e) => e.id),
  );
  expect(orderAfter[orderAfter.length - 1]).toBe(orderBefore[1]);
  expect(orderAfter).not.toEqual(orderBefore);
});

test('group moves as one and ungroups', async ({ page }) => {
  await page.goto('/');
  await drawRect(page, 400, 300, 470, 360);
  await drawRect(page, 520, 300, 590, 360);

  await page.mouse.click(420, 300);
  await page.keyboard.down('Shift');
  await page.mouse.click(540, 300);
  await page.keyboard.up('Shift');
  await page.keyboard.press('ControlOrMeta+g');

  const grouped = await page.evaluate(() =>
    window.__whiteboardEditor.scene
      .getVisibleElements()
      .filter((el) => el.groupIds.length > 0)
      .map((el) => el.id),
  );
  expect(grouped.length).toBe(2);

  // Deselect, then click ONE member — the whole group selects and moves together.
  await page.mouse.click(820, 620);
  await page.mouse.click(420, 300);
  expect(await page.evaluate(() => window.__whiteboardEditor.getState().selectedCount)).toBe(2);

  const before = await page.evaluate(() =>
    window.__whiteboardEditor.scene.getVisibleElements().map((el) => el.x),
  );
  await page.mouse.move(430, 300);
  await page.mouse.down();
  await page.mouse.move(430, 380, { steps: 5 });
  await page.mouse.up();
  const after = await page.evaluate(() =>
    window.__whiteboardEditor.scene.getVisibleElements().map((el) => el.x),
  );
  expect(after).toEqual(before); // moved vertically only — x unchanged for both

  await page.keyboard.press('ControlOrMeta+Shift+g');
  const stillGrouped = await page.evaluate(() =>
    window.__whiteboardEditor.scene.getVisibleElements().filter((el) => el.groupIds.length > 0),
  );
  expect(stillGrouped).toHaveLength(0);
});

test('align left lines up selected elements', async ({ page }) => {
  await page.goto('/');
  await drawRect(page, 400, 300, 470, 350);
  await drawRect(page, 520, 400, 610, 460);

  await page.mouse.click(420, 300);
  await page.keyboard.down('Shift');
  await page.mouse.click(540, 400);
  await page.keyboard.up('Shift');

  await page.getByRole('button', { name: 'Align left' }).click();
  const xs = await selectedElements(page).then((els) => els.map((e: { x: number }) => e.x));
  expect(xs[0]).toBeCloseTo(xs[1], 5);
});
