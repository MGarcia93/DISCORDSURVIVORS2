import { expect, test } from '@playwright/test';
import { enterCurrentStage } from './mapNavigation.js';
import { winTacticalBattle } from './tacticalPlay.js';

test('plays a campaign encounter on the tactical board and closes the stage', async ({ page }) => {
  test.setTimeout(90_000);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()); });
  await page.goto('/shell.html?fixtures=dev');
  await page.getByTestId('menu-start-app-tactical').click();
  await enterCurrentStage(page);
  await page.locator('[data-node-id="app-tactical.battle"]').click();

  await expect(page.locator('#turn')).toContainText('Squire · move 4/4 · action ready');
  await expect(page.locator('#vitals')).toContainText('Raider: 6/6');

  await winTacticalBattle(page);

  await expect(page.getByTestId('app-result')).toBeVisible({ timeout: 20_000 });
  await expect(page.getByTestId('app-result-title')).toHaveText('Campaign complete');
  await expect(page.locator('#board')).toHaveCount(0);
  await page.getByTestId('app-return-map').click();
  await expect(page.getByTestId('map-phase')).toHaveText('Campaign complete');
  expect(errors).toEqual([]);
});
