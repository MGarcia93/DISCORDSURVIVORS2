import { test } from '@playwright/test';

test.use({ viewport: { width: 1600, height: 840 } });

test('hud overlay and map toggle', async ({ page }) => {
  await page.goto('/shell.html?fixtures=dev');
  await page.getByTestId('menu-start-app-tactical').click();
  await page.getByTestId('map-enter-stage').click();
  await page.locator('[data-node-id="app-tactical.battle"]').click();
  await page.waitForTimeout(900);
  await page.screenshot({ path: '/tmp/hud-over.png' });
  await page.getByRole('button', { name: 'Map', exact: true }).click();
  await page.waitForTimeout(400);
  await page.screenshot({ path: '/tmp/hud-map.png' });
});
