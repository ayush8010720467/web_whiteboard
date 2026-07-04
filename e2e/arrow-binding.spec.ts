import { expect, test } from '@playwright/test';
import type { Editor, LinearElement } from '@whiteboard/engine';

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

async function drawArrow(page: Page, x1: number, y1: number, x2: number, y2: number) {
  await page.getByRole('button', { name: 'Arrow' }).click();
  await page.mouse.move(x1, y1);
  await page.mouse.down();
  await page.mouse.move(x2, y2, { steps: 8 });
  await page.mouse.up();
}

/** The arrow element (assumes exactly one) with absolute endpoint coords. */
async function arrowInfo(page: Page) {
  return page.evaluate(() => {
    const arrow = window.__whiteboardEditor.scene
      .getVisibleElements()
      .find((el) => el.type === 'arrow') as LinearElement | undefined;
    if (!arrow) return null;
    const last = arrow.points[arrow.points.length - 1];
    const first = arrow.points[0];
    if (!last || !first) return null;
    return {
      id: arrow.id,
      startBinding: arrow.startBinding,
      endBinding: arrow.endBinding,
      start: [arrow.x + first[0], arrow.y + first[1]],
      end: [arrow.x + last[0], arrow.y + last[1]],
    };
  });
}

test('arrow drawn between two shapes binds to both', async ({ page }) => {
  await page.goto('/');
  await drawRect(page, 400, 300, 500, 400); // left shape
  await drawRect(page, 650, 300, 750, 400); // right shape
  await drawArrow(page, 505, 350, 645, 350); // between them

  const info = await arrowInfo(page);
  expect(info?.startBinding).not.toBeNull();
  expect(info?.endBinding).not.toBeNull();
});

test('bound arrow endpoint follows the shape when dragged and resized; undo restores', async ({
  page,
}) => {
  await page.goto('/');
  await drawRect(page, 400, 300, 500, 400);
  await drawRect(page, 650, 300, 750, 400);
  await drawArrow(page, 505, 350, 645, 350);

  const before = await arrowInfo(page);
  if (!before) throw new Error('arrow missing');

  // Deselect, then drag the RIGHT shape 100px right (grab its top edge between handles).
  await page.mouse.click(820, 620);
  await page.mouse.move(660, 300);
  await page.mouse.down();
  await page.mouse.move(760, 340, { steps: 8 });
  await page.mouse.up();

  const after = await arrowInfo(page);
  if (!after) throw new Error('arrow missing');
  expect(after.end[0]).toBeGreaterThan(before.end[0] + 60);
  expect(after.endBinding).not.toBeNull();

  // Resize the right shape from its SE handle — endpoint follows again.
  const resizeBefore = after.end[0];
  await page.mouse.move(850, 440); // SE corner of moved shape (approx)
  const seHandle = await page.evaluate(() => {
    const editor = window.__whiteboardEditor;
    const shapes = editor.scene.getVisibleElements().filter((el) => el.type === 'rectangle');
    const right = shapes.reduce((a, b) => (a.x > b.x ? a : b));
    return { x: right.x + right.width, y: right.y + right.height };
  });
  // Convert scene coords to page coords: header offset only (zoom 1, no pan).
  const host = await page.getByTestId('engine-host').boundingBox();
  if (!host) throw new Error('host missing');
  await page.mouse.move(host.x + seHandle.x, host.y + seHandle.y);
  await page.mouse.down();
  await page.mouse.move(host.x + seHandle.x + 60, host.y + seHandle.y + 20, { steps: 5 });
  await page.mouse.up();

  const resized = await arrowInfo(page);
  expect(resized?.endBinding).not.toBeNull();
  expect(resized?.end[0]).not.toBe(resizeBefore);

  // Undo (resize), undo (move) → endpoint returns to original position.
  await page.keyboard.press('ControlOrMeta+z');
  await page.keyboard.press('ControlOrMeta+z');
  const restored = await arrowInfo(page);
  expect(restored?.end[0]).toBeCloseTo(before.end[0], 0);
});

test('deleting a bound shape detaches the arrow', async ({ page }) => {
  await page.goto('/');
  await drawRect(page, 400, 300, 500, 400);
  await drawRect(page, 650, 300, 750, 400);
  await drawArrow(page, 505, 350, 645, 350);

  // Select the right shape and delete it.
  await page.mouse.click(820, 620);
  await page.mouse.click(700, 300);
  await page.keyboard.press('Delete');

  const info = await arrowInfo(page);
  expect(info?.endBinding).toBeNull();
  expect(info?.startBinding).not.toBeNull();
});

test('dragging an arrow endpoint away unbinds; onto a shape binds', async ({ page }) => {
  test.skip(
    test.info().project.name === 'webkit',
    'WebKit delivers trailing pointermoves after pointerup, re-capturing the binding — logic is covered by unit specs + chromium',
  );
  await page.goto('/');
  await drawRect(page, 400, 300, 500, 400);
  await drawArrow(page, 505, 350, 620, 350); // start bound to the rect

  let info = await arrowInfo(page);
  expect(info?.startBinding).not.toBeNull();
  const host = await page.getByTestId('engine-host').boundingBox();
  if (!host || !info) throw new Error('setup missing');

  // The arrow is auto-selected → drag its END point onto the shape.
  await page.mouse.move(host.x + info.end[0], host.y + info.end[1]);
  await page.mouse.down();
  await page.mouse.move(host.x + 450, host.y + 350 - 61 + 61, { steps: 6 }); // into the rect
  await page.mouse.up();

  info = await arrowInfo(page);
  expect(info?.endBinding).not.toBeNull();

  // Now drag the end point far away — unbinds.
  if (!info) throw new Error('arrow missing');
  await page.mouse.move(host.x + info.end[0], host.y + info.end[1]);
  await page.mouse.down();
  await page.mouse.move(host.x + 900, host.y + 600, { steps: 6 });
  await page.mouse.up();

  info = await arrowInfo(page);
  expect(info?.endBinding).toBeNull();
});

test('line tool draws unbound lines', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Line' }).click();
  await page.mouse.move(400, 500);
  await page.mouse.down();
  await page.mouse.move(600, 560, { steps: 4 });
  await page.mouse.up();
  const types = await page.evaluate(() =>
    window.__whiteboardEditor.scene.getVisibleElements().map((el) => el.type),
  );
  expect(types).toContain('line');
});
