import { expect, test } from '@playwright/test';

const ZOOM_KEY = 'ds2.view.settings';

test('Settings exposes the board zoom and persists it across reloads', async ({ page }) => {
  await page.goto('/');
  await page.getByTestId('menu-audio-settings').click();
  await expect(page.getByTestId('audio-settings-screen')).toBeVisible();
  await expect(page.getByTestId('board-zoom')).toHaveValue('100');
  await expect(page.getByTestId('board-zoom-value')).toHaveText('100%');

  await page.getByTestId('board-zoom').fill('150');
  await expect(page.getByTestId('board-zoom-value')).toHaveText('150%');
  const stored = await page.evaluate((key) => localStorage.getItem(key), ZOOM_KEY);
  expect(JSON.parse(stored!)).toEqual({ boardZoom: 1.5 });

  await page.reload();
  await page.getByTestId('menu-audio-settings').click();
  await expect(page.getByTestId('board-zoom')).toHaveValue('150');
  await page.getByTestId('board-zoom').fill('80');
  await expect(page.getByTestId('board-zoom-value')).toHaveText('80%');
  const lowered = await page.evaluate((key) => localStorage.getItem(key), ZOOM_KEY);
  expect(JSON.parse(lowered!)).toEqual({ boardZoom: 0.8 });
  await page.getByTestId('audio-back').click();
  await expect(page.getByRole('button', { name: 'New game', exact: true })).toBeVisible();
});

test('the battle camera follows the zoom preference and the Ctrl+wheel control', async ({ page }) => {
  await page.goto('/dev/story-battle.html?encounter=c1-s1-patrol');
  await expect(page.locator('.tactical-screen')).toHaveAttribute('data-atlas', 'ready');
  const base = await page.evaluate(() => (window as unknown as { __tacticalCamera: () => number }).__tacticalCamera());

  await page.evaluate((key) => localStorage.setItem(key, JSON.stringify({ boardZoom: 1.5 })), ZOOM_KEY);
  await page.reload();
  await expect(page.locator('.tactical-screen')).toHaveAttribute('data-atlas', 'ready');
  const zoomed = await page.evaluate(() => (window as unknown as { __tacticalCamera: () => number }).__tacticalCamera());
  expect(zoomed).toBeGreaterThan(base * 1.4);

  await page.evaluate(() => {
    const canvas = document.querySelector<HTMLCanvasElement>('#board')!;
    canvas.dispatchEvent(new WheelEvent('wheel', { deltaY: -120, ctrlKey: true, bubbles: true, cancelable: true }));
  });
  await expect.poll(async () => page.evaluate((key) => JSON.parse(localStorage.getItem(key)!) as { boardZoom: number }, ZOOM_KEY))
    .toEqual({ boardZoom: 1.6 });
  const afterWheel = await page.evaluate(() => (window as unknown as { __tacticalCamera: () => number }).__tacticalCamera());
  expect(afterWheel).toBeGreaterThan(zoomed);

  await page.reload();
  await expect(page.locator('.tactical-screen')).toHaveAttribute('data-atlas', 'ready');
  const persisted = await page.evaluate(() => (window as unknown as { __tacticalCamera: () => number }).__tacticalCamera());
  expect(persisted).toBeCloseTo(afterWheel, 5);
});
