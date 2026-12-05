import { expect, test } from '@playwright/test';
import { enterCurrentStage } from './mapNavigation.js';

test('menu button pauses over the run with continue, settings and quit', async ({ page }, info) => {
  await page.goto('/shell.html?fixtures=dev');
  await page.getByTestId('menu-start-app-b').click();
  await expect(page.getByTestId('campaign-map')).toBeVisible();
  const mapUrl = page.url();
  await page.getByTestId('app-menu').click();
  await expect(page.getByTestId('pause-menu')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Paused' })).toBeVisible();
  await expect(page.getByTestId('campaign-map')).toBeVisible();
  await page.screenshot({ path: info.outputPath('pause-desktop.png') });

  await page.getByTestId('pause-settings').click();
  await expect(page.getByTestId('audio-settings-screen')).toBeVisible();
  await page.getByTestId('audio-volume-music').fill('40');
  await page.getByTestId('audio-back').click();
  await expect(page.getByTestId('pause-menu')).toBeVisible();
  await expect(page.getByTestId('campaign-map')).toBeVisible();

  await page.getByTestId('pause-resume').click();
  await expect(page.getByTestId('pause-menu')).toHaveCount(0);
  await expect(page.getByTestId('campaign-map')).toBeVisible();
  expect(page.url()).toBe(mapUrl);

  await page.getByTestId('app-menu').click();
  await page.getByTestId('pause-quit').click();
  await expect(page.getByTestId('pause-menu')).toHaveCount(0);
  await expect(page.getByTestId('app-menu-screen')).toBeVisible();
});

test('escape resumes and clicking the backdrop too', async ({ page }) => {
  await page.goto('/shell.html?fixtures=dev');
  await page.getByTestId('menu-start-app-b').click();
  await expect(page.getByTestId('campaign-map')).toBeVisible();
  await page.getByTestId('app-menu').click();
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('pause-menu')).toHaveCount(0);
  await expect(page.getByTestId('campaign-map')).toBeVisible();
  await page.getByTestId('app-menu').click();
  await page.getByTestId('pause-menu').click({ position: { x: 8, y: 8 } });
  await expect(page.getByTestId('pause-menu')).toHaveCount(0);
  await expect(page.getByTestId('campaign-map')).toBeVisible();
});

async function openTacticalBattle(page: import('@playwright/test').Page): Promise<void> {
  await page.goto('/shell.html?fixtures=dev');
  await page.getByTestId('menu-start-app-tactical').click();
  await enterCurrentStage(page);
  await page.locator('[data-node-id="app-tactical.battle"]').click();
  await expect(page.locator('#turn')).toContainText('Squire', { timeout: 20_000 });
  await expect(page.locator('#battle-menu')).toBeVisible();
}

test('escape pauses the tactical battle and closes on the next escape', async ({ page }) => {
  test.setTimeout(90_000);
  await openTacticalBattle(page);

  await page.keyboard.press('Escape');
  await expect(page.getByTestId('pause-menu')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Paused' })).toBeVisible();

  await page.keyboard.press('Escape');
  await expect(page.getByTestId('pause-menu')).toHaveCount(0);
  await expect(page.locator('#battle-menu')).toBeVisible();
  await expect(page.locator('#turn')).toContainText('Squire');
});

test('escape still cancels a pending move before it pauses', async ({ page }) => {
  test.setTimeout(90_000);
  await openTacticalBattle(page);

  await page.getByRole('button', { name: /^Move/ }).click();
  await expect(page.locator('.tactical-message')).toContainText('Click a highlighted cell to move.');
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('pause-menu')).toHaveCount(0);
  await expect(page.locator('.tactical-message')).toContainText('Cancelled. Choose Move or Action.');

  await page.keyboard.press('Escape');
  await expect(page.getByTestId('pause-menu')).toBeVisible();
});
