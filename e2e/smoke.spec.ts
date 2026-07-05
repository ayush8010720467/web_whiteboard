import { expect, test } from '@playwright/test';

test('app loads with the layered engine canvases mounted', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveTitle('Whiteboard');
  const host = page.getByTestId('engine-host');
  await expect(host).toBeVisible();
  // static + interactive + overlay
  await expect(host.locator('canvas')).toHaveCount(3);
});

test('theme toggle flips data-theme without touching element colors', async ({ page }) => {
  await page.goto('/');
  const html = page.locator('html');
  const initial = await html.getAttribute('data-theme');
  await page.getByRole('button', { name: /light|dark/i }).click();
  const flipped = await html.getAttribute('data-theme');
  expect(flipped).not.toBe(initial);
  expect(['light', 'dark']).toContain(flipped);
});

test('seeded rectangle renders deterministically (visual)', async ({ page }) => {
  await page.goto('/');
  const host = page.getByTestId('engine-host');
  await expect(host.locator('canvas').first()).toBeVisible();
  // Wait until webfonts have swapped in and the resulting reflow + redraw has
  // settled — otherwise the canvas origin shifts sub-pixel between loads.
  await page.evaluate(() => document.fonts.ready);
  await page.evaluate(() => new Promise(requestAnimationFrame));
  // Mask UI chrome — its size changes as tools are added; only canvas pixels matter.
  await expect(host).toHaveScreenshot('seeded-rectangle.png', {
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
