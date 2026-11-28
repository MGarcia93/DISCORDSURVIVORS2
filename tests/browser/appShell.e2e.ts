import { expect, test } from '@playwright/test';
import { enterCurrentStage } from './mapNavigation.js';
import type { Page } from '@playwright/test';

const target = (page: Page, id: string) => page.getByRole('button', { name: new RegExp(`^Target ${id},`) });
const hp = async (page: Page, id: string) => Number(await page.getByTestId(`hp-${id}`).getAttribute('value'));
async function attack(page: Page, id: string) {
  await page.getByRole('button', { name: /^Test Strike/ }).click();
  await target(page, id).click();
  await page.getByRole('button', { name: 'Use Test Strike', exact: true }).click();
}

test('runs the full fixture circuit: dialogue choice, combat, result and completion', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/shell.html');
  await expect(page.getByTestId('app-menu-screen')).toBeVisible();
  await page.getByTestId('menu-start-app-a').click();
  await enterCurrentStage(page);
  await expect(page.getByTestId('app-title')).toHaveText('Fixture route A');
  await expect(page.getByTestId('map-stage')).toContainText('Proving ground');
  await page.locator('[data-node-id="app-a.briefing"]').click();
  await expect(page.getByTestId('dialogue-speaker')).toHaveText('Guide');
  await page.getByTestId('dialogue-continue').click();
  await page.getByTestId('dialogue-continue').click();
  await page.getByRole('button', { name: 'Follow the low road' }).click();
  await expect(page.locator('[data-node-id="app-a.skirmish"]')).toHaveAttribute('data-available', 'true');
  await page.locator('[data-node-id="app-a.skirmish"]').click();
  await expect(page.locator('canvas')).toHaveCount(1);
  for (let index = 0; index < 60 && await page.getByTestId('outcome').textContent() !== 'Victory'; index++) {
    await attack(page, await hp(page, 'enemy-1') > 0 ? 'enemy-1' : 'enemy-2');
  }
  await expect(page.getByTestId('outcome')).toHaveText('Victory');
  await expect(page.getByTestId('app-result')).toBeVisible();
  await expect(page.getByTestId('app-result-title')).toHaveText('Victory');
  await expect(page.locator('canvas')).toHaveCount(0);
  await page.getByTestId('app-return-map').click();
  await expect(page.locator('[data-node-id="app-a.debrief"]')).toHaveAttribute('data-available', 'true');
  await page.locator('[data-node-id="app-a.debrief"]').click();
  await expect(page.getByTestId('dialogue-line')).toHaveText('You kept to the low road.');
  await page.getByTestId('dialogue-continue').click();
  await expect(page.getByTestId('dialogue-line')).toHaveText('The camp is quiet now.');
  await page.getByTestId('dialogue-continue').click();
  await expect(page.getByTestId('map-phase')).toHaveText('Campaign complete');
  expect(errors).toEqual([]);
});

test('serves a second compatible fixture through the same shell and modules', async ({ page }) => {
  await page.goto('/shell.html');
  await page.getByTestId('menu-start-app-b').click();
  await enterCurrentStage(page);
  await expect(page.getByTestId('app-title')).toHaveText('Fixture route B');
  await expect(page.getByTestId('map-stage')).toContainText('Proving ground');
  await page.locator('[data-node-id="app-b.briefing"]').click();
  await expect(page.getByTestId('dialogue-title')).toHaveText('Coastal crossing');
  await page.getByTestId('dialogue-continue').click();
  await expect(page.getByTestId('dialogue-speaker')).toHaveText('Wanderer');
  await page.getByTestId('dialogue-continue').click();
  await expect(page.getByTestId('dialogue-prompt')).toHaveText('Which path?');
  await page.getByRole('button', { name: 'Walk the tide line' }).click();
  await expect(page.locator('[data-node-id="app-b.skirmish"]')).toHaveAttribute('data-available', 'true');
});

test('menu navigation replaces the run without duplicating screens', async ({ page }) => {
  await page.goto('/shell.html');
  await page.getByTestId('menu-start-app-a').click();
  await expect(page.getByTestId('app-menu')).toBeVisible();
  await page.getByTestId('app-menu').click();
  await expect(page.getByTestId('app-menu-screen')).toBeVisible();
  await page.getByTestId('save-slot').nth(1).click();
  await page.getByTestId('menu-start-app-b').click();
  await enterCurrentStage(page);
  await page.locator('[data-node-id="app-b.briefing"]').click();
  await expect(page.getByTestId('dialogue-scene')).toHaveCount(1);
  await page.getByTestId('dialogue-continue').click();
  await expect(page.getByTestId('dialogue-scene')).toHaveCount(1);
  await expect(page.getByTestId('dialogue-speaker')).toHaveText('Wanderer');
});

test('reports defeat and returns to the failed map without inventing dialogue', async ({ page }) => {
  await page.goto('/shell.html');
  await page.getByTestId('menu-start-app-a').click();
  await enterCurrentStage(page);
  await page.locator('[data-node-id="app-a.briefing"]').click();
  await page.getByTestId('dialogue-continue').click();
  await page.getByTestId('dialogue-continue').click();
  await page.getByRole('button', { name: 'Follow the low road' }).click();
  await page.locator('[data-node-id="app-a.skirmish"]').click();
  await expect(page.locator('canvas')).toHaveCount(1);
  for (let index = 0; index < 200 && await page.getByTestId('outcome').textContent() !== 'Defeat'; index++) {
    await page.getByRole('button', { name: 'Pass turn', exact: true }).click();
  }
  await expect(page.getByTestId('outcome')).toHaveText('Defeat');
  await expect(page.getByTestId('app-result-title')).toHaveText('Defeat');
  await expect(page.getByTestId('app-result-detail')).toContainText('defeat dialogue is not authored yet');
  await page.getByTestId('app-return-map').click();
  await expect(page.getByTestId('map-phase')).toHaveText('Run ended — defeat dialogue pending');
  await expect(page.locator('[data-node-id="app-a.skirmish"]')).toHaveAttribute('data-status', 'failed');
});

test('stays usable at a narrow viewport without horizontal overflow', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/shell.html');
  await expect(page.getByTestId('menu-start-app-a')).toBeVisible();
  await page.getByTestId('menu-start-app-a').click();
  await enterCurrentStage(page);
  await expect(page.getByTestId('map-stage')).toBeVisible();
  await page.locator('[data-node-id="app-a.briefing"]').click();
  await expect(page.getByTestId('dialogue-line')).toBeVisible();
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);
});
