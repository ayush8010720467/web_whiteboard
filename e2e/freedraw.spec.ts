import { expect, test } from '@playwright/test';
import type { Editor } from '@whiteboard/engine';

declare global {
  interface Window {
    __whiteboardEditor: Editor;
  }
}

type Page = import('@playwright/test').Page;

async function elementTypes(page: Page) {
  return page.evaluate(() =>
    window.__whiteboardEditor.scene.getVisibleElements().map((el) => el.type),
  );
}

test('pen tool draws a freedraw stroke', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Draw' }).click();

  await page.mouse.move(400, 300);
  await page.mouse.down();
  // A wavy scripted stroke.
  for (let i = 1; i <= 20; i++) {
    await page.mouse.move(400 + i * 12, 300 + Math.sin(i / 2) * 40);
  }
  await page.mouse.up();

  const types = await elementTypes(page);
  expect(types).toContain('freedraw');

  const stroke = await page.evaluate(() => {
    const el = window.__whiteboardEditor.scene
      .getVisibleElements()
      .find((e) => e.type === 'freedraw');
    return el && el.type === 'freedraw' ? { points: el.points.length } : null;
  });
  expect(stroke?.points).toBeGreaterThan(10);
});

test('holding at the end of a rough circle snaps it clean (QuickShape)', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Draw' }).click();

  // Trace a circle-ish loop.
  await page.mouse.move(600 + 80, 400);
  await page.mouse.down();
  for (let i = 1; i <= 40; i++) {
    const a = (i / 40) * Math.PI * 2;
    await page.mouse.move(600 + 80 * Math.cos(a), 400 + 80 * Math.sin(a));
  }
  // Hold still past the QuickShape threshold.
  await page.waitForTimeout(900);
  await page.mouse.up();

  const types = await elementTypes(page);
  expect(types).toContain('ellipse');
  expect(types).not.toContain('freedraw');
});

test('eraser removes strokes; undo restores them in one step', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Draw' }).click();
  await page.mouse.move(400, 300);
  await page.mouse.down();
  await page.mouse.move(600, 350, { steps: 10 });
  await page.mouse.up();

  const before = await elementTypes(page);
  expect(before).toContain('freedraw');

  await page.getByRole('button', { name: 'Eraser' }).click();
  await page.mouse.move(380, 290);
  await page.mouse.down();
  await page.mouse.move(620, 360, { steps: 15 });
  await page.mouse.up();

  const after = await elementTypes(page);
  expect(after).not.toContain('freedraw');

  await page.keyboard.press('ControlOrMeta+z');
  expect(await elementTypes(page)).toContain('freedraw');
});
