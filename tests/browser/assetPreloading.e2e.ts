import { expect, test } from '@playwright/test';
import { enterCurrentStage } from './mapNavigation.js';

test('the battle loading gate covers pending art and avoids unrelated sprite libraries', async ({ page }) => {
  const requested: string[] = [];
  page.on('request', (request) => {
    if (request.resourceType() === 'image') requested.push(request.url());
  });
  await page.route('**/forest_terrain_v3.png*', async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 600));
    await route.continue();
  });

  await page.goto('/shell.html?fixtures=dev');
  await expect(page.getByTestId('menu-start-app-tactical')).toBeVisible();
  await page.getByTestId('menu-start-app-tactical').click();
  await enterCurrentStage(page);
  await page.locator('[data-node-id="app-tactical.battle"]').click();

  const gate = page.getByTestId('asset-loading');
  await expect(gate).toBeVisible();
  await expect(gate).toContainText('Cargando batalla');
  await expect(page.locator('#board')).toHaveCount(1, { timeout: 20_000 });
  await expect(gate).toHaveCount(0);

  expect(requested.some((url) => url.includes('forest_terrain_v3.png'))).toBe(true);
  expect(requested.some((url) => url.includes('sprites/enemies/venomfang/'))).toBe(false);
});
