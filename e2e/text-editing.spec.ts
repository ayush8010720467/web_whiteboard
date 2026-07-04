import { expect, test } from '@playwright/test';
import type { Editor, TextElement } from '@whiteboard/engine';

declare global {
  interface Window {
    __whiteboardEditor: Editor;
  }
}

type Page = import('@playwright/test').Page;

async function textElements(page: Page): Promise<TextElement[]> {
  return page.evaluate(() =>
    JSON.parse(
      JSON.stringify(
        window.__whiteboardEditor.scene.getVisibleElements().filter((el) => el.type === 'text'),
      ),
    ),
  );
}

test('text tool: click, type, blur commits a text element', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Text', exact: true }).click();
  await page.mouse.click(500, 300);

  const editorBox = page.getByTestId('text-editor');
  await expect(editorBox).toBeVisible();
  await editorBox.fill('hello whiteboard');
  await page.mouse.click(850, 620); // blur commits

  const texts = await textElements(page);
  expect(texts).toHaveLength(1);
  expect(texts[0]?.text).toBe('hello whiteboard');
  expect(texts[0]?.width).toBeGreaterThan(0);
});

test('empty text is not committed', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Text', exact: true }).click();
  await page.mouse.click(500, 300);
  const editorBox = page.getByTestId('text-editor');
  await expect(editorBox).toBeVisible();
  await expect(editorBox).toBeFocused(); // focus is deferred one frame
  await page.keyboard.press('Escape');
  expect(await textElements(page)).toHaveLength(0);
});

test('double-click existing text re-opens the editor with content', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Text', exact: true }).click();
  await page.mouse.click(500, 300);
  await page.getByTestId('text-editor').fill('edit me');
  await page.keyboard.press('Escape');

  await page.mouse.dblclick(505, 300);
  const editorBox = page.getByTestId('text-editor');
  await expect(editorBox).toBeVisible();
  await expect(editorBox).toHaveValue('edit me');
  await editorBox.fill('edited!');
  await page.keyboard.press('Escape');

  const texts = await textElements(page);
  expect(texts[0]?.text).toBe('edited!');
});

test('double-click inside a shape creates centered container text', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Rectangle' }).click();
  await page.mouse.move(500, 300);
  await page.mouse.down();
  await page.mouse.move(700, 420, { steps: 4 });
  await page.mouse.up();
  await page.mouse.click(850, 620); // deselect

  await page.mouse.dblclick(600, 360); // inside the rect
  const editorBox = page.getByTestId('text-editor');
  await expect(editorBox).toBeVisible();
  await editorBox.fill('inside');
  await page.keyboard.press('Escape');

  const texts = await textElements(page);
  expect(texts).toHaveLength(1);
  const text = texts[0];
  if (!text) throw new Error('no text');
  expect(text.containerId).not.toBeNull();
  // Centered within the rect (scene x 500..700 → center 600).
  expect(text.x + text.width / 2).toBeGreaterThan(560);
  expect(text.x + text.width / 2).toBeLessThan(640);
});

test('container text re-wraps when the shape is resized', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Rectangle' }).click();
  await page.mouse.move(400, 300);
  await page.mouse.down();
  await page.mouse.move(760, 420, { steps: 4 });
  await page.mouse.up();
  await page.mouse.click(850, 620);

  await page.mouse.dblclick(580, 360);
  await page.getByTestId('text-editor').fill('several words that will need wrapping');
  await page.keyboard.press('Escape');

  const before = (await textElements(page))[0];
  if (!before) throw new Error('no text');
  const linesBefore = before.text.split('\n').length;

  // Select the rect and drag its E (right-middle) handle far left to shrink.
  await page.mouse.click(580, 300); // top edge selects rect
  await page.mouse.move(760, 360); // E handle at right-middle
  await page.mouse.down();
  await page.mouse.move(560, 360, { steps: 6 });
  await page.mouse.up();

  const after = (await textElements(page))[0];
  if (!after) throw new Error('no text');
  expect(after.text.split('\n').length).toBeGreaterThan(linesBefore);
});

test('undo removes committed text as one step', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Text', exact: true }).click();
  await page.mouse.click(500, 300);
  await page.getByTestId('text-editor').fill('undo me');
  await page.keyboard.press('Escape');
  expect(await textElements(page)).toHaveLength(1);

  await page.keyboard.press('ControlOrMeta+z');
  expect(await textElements(page)).toHaveLength(0);
});
