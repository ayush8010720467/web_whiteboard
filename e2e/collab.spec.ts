import { type Browser, expect, type Page, test } from '@playwright/test';
import type { Editor } from '@whiteboard/engine';

declare global {
  interface Window {
    __whiteboardEditor: Editor;
  }
}

async function openPeer(browser: Browser, room: string): Promise<Page> {
  const context = await browser.newContext();
  const page = await context.newPage();
  await page.goto(`/#room=${room}`);
  await expect(page.getByRole('button', { name: 'Rectangle' })).toBeVisible();
  return page;
}

async function drawRect(page: Page, x1: number, y1: number, x2: number, y2: number) {
  await page.getByRole('button', { name: 'Rectangle' }).click();
  await page.mouse.move(x1, y1);
  await page.mouse.down();
  await page.mouse.move(x2, y2, { steps: 5 });
  await page.mouse.up();
}

const count = (page: Page) =>
  page.evaluate(() => window.__whiteboardEditor.getState().elementCount);

test('two browsers co-draw in the same room', async ({ browser }) => {
  const room = `e2e-${Date.now()}`;
  const alice = await openPeer(browser, room);
  const bob = await openPeer(browser, room);

  await drawRect(alice, 400, 300, 520, 400);
  await expect.poll(() => count(bob), { timeout: 5000 }).toBe(1);

  await drawRect(bob, 600, 300, 700, 380);
  await expect.poll(() => count(alice), { timeout: 5000 }).toBe(2);

  // Deep equality of the synced element, not just counts.
  const fromAlice = await alice.evaluate(() =>
    JSON.parse(JSON.stringify(window.__whiteboardEditor.scene.getVisibleElements())),
  );
  const fromBob = await bob.evaluate(() =>
    JSON.parse(JSON.stringify(window.__whiteboardEditor.scene.getVisibleElements())),
  );
  expect(fromAlice).toEqual(fromBob);
});

test('per-user undo: Alice undo removes her element, not Bobs', async ({ browser }) => {
  const room = `e2e-undo-${Date.now()}`;
  const alice = await openPeer(browser, room);
  const bob = await openPeer(browser, room);

  await drawRect(alice, 400, 300, 500, 380);
  await expect.poll(() => count(bob)).toBe(1);
  await drawRect(bob, 600, 300, 700, 380);
  await expect.poll(() => count(alice)).toBe(2);

  await alice.keyboard.press('ControlOrMeta+z');
  await expect.poll(() => count(alice)).toBe(1);
  await expect.poll(() => count(bob)).toBe(1);

  const remaining = await bob.evaluate(() =>
    window.__whiteboardEditor.scene.getVisibleElements().map((el) => Math.round(el.x)),
  );
  // Bob's rectangle (drawn at page x 600 → scene 600) survived.
  expect(remaining[0]).toBeGreaterThan(500);
});

test('remote cursors appear with names', async ({ browser }) => {
  const room = `e2e-cursor-${Date.now()}`;
  const alice = await openPeer(browser, room);
  const bob = await openPeer(browser, room);

  // Bob moves his pointer over the canvas → Alice sees a remote cursor.
  await bob.mouse.move(500, 400);
  await bob.mouse.move(520, 420);

  await expect
    .poll(
      () =>
        alice.evaluate(
          () =>
            (
              window.__whiteboardEditor as unknown as {
                remoteCursors?: readonly unknown[];
              }
            ).remoteCursors?.length ?? 0,
        ),
      { timeout: 5000 },
    )
    .toBeGreaterThan(0);

  // Presence chip reflects two participants.
  await expect(alice.getByTestId('share-button')).toContainText('2 here');
  void room;
});

test('late joiner receives the whole existing board', async ({ browser }) => {
  const room = `e2e-late-${Date.now()}`;
  const alice = await openPeer(browser, room);
  await drawRect(alice, 400, 300, 500, 380);
  await drawRect(alice, 550, 300, 650, 380);

  const bob = await openPeer(browser, room);
  await expect.poll(() => count(bob), { timeout: 5000 }).toBe(2);
});
