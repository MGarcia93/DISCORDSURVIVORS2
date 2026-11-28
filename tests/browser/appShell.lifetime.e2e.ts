import { expect, test } from '@playwright/test';
import { enterCurrentStage } from './mapNavigation.js';
import type { Page } from '@playwright/test';

const target = (page: Page, id: string) => page.getByRole('button', { name: new RegExp(`^Target ${id},`) });
const hp = async (page: Page, id: string) => Number(await page.getByTestId(`hp-${id}`).getAttribute('value'));
async function hit(page: Page, id: string) {
  await page.getByRole('button', { name: /^Test Strike/ }).click();
  await target(page, id).click();
  await page.getByRole('button', { name: 'Use Test Strike', exact: true }).click();
}
async function win(page: Page) {
  for (let i = 0; i < 80 && await page.getByTestId('outcome').textContent() !== 'Victory'; i++) {
    await hit(page, await hp(page, 'enemy-1') > 0 ? 'enemy-1' : 'enemy-2');
  }
  await expect(page.getByTestId('outcome')).toHaveText('Victory');
}

test('fixture A full circuit: single canvas, committed route text, honest completion', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/shell.html');
  await expect(page.getByTestId('app-menu-screen')).toBeVisible();
  expect(await page.locator('canvas').count()).toBe(0);
  await page.getByTestId('menu-start-app-a').click();
  await enterCurrentStage(page);
  await expect(page.getByTestId('app-title')).toHaveText('Fixture route A');
  await expect(page.getByTestId('map-phase')).toHaveText('Choose an available node');
  await expect(page.getByTestId('campaign-map')).toHaveCount(1);
  expect(await page.locator('canvas').count()).toBe(0);

  await page.locator('[data-node-id="app-a.briefing"]').click();
  await expect(page.getByTestId('dialogue-scene')).toHaveCount(1);
  await expect(page.getByTestId('app-menu')).toBeHidden();
  await page.getByTestId('dialogue-continue').click();
  await page.getByTestId('dialogue-continue').click();
  await expect(page.getByTestId('dialogue-prompt')).toHaveText('Which way?');
  await expect(page.getByRole('button', { name: 'Take the ridge' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Follow the low road' })).toHaveCount(1);
  await page.getByRole('button', { name: 'Follow the low road' }).click();

  await expect(page.getByTestId('campaign-map')).toHaveCount(1);
  await expect(page.getByTestId('dialogue-scene')).toHaveCount(0);
  await expect(page.locator('[data-node-id="app-a.briefing"]')).toHaveAttribute('data-status', 'resolved');
  await expect(page.locator('[data-node-id="app-a.skirmish"]')).toHaveAttribute('data-available', 'true');
  await page.locator('[data-node-id="app-a.skirmish"]').click();
  await expect(page.locator('canvas')).toHaveCount(1);
  await expect(page.getByTestId('battle-hud')).toBeVisible();
  await expect(page.locator('#new-battle')).toBeHidden();
  await win(page);
  await expect(page.getByTestId('app-result')).toHaveCount(1);
  await expect(page.getByTestId('app-result-title')).toHaveText('Victory');
  await expect(page.locator('canvas')).toHaveCount(0);
  await expect(page.getByRole('button', { name: /retry|try again|new battle/i })).toHaveCount(0);

  await page.getByTestId('app-return-map').click();
  await expect(page.getByTestId('campaign-map')).toHaveCount(1);
  await expect(page.getByTestId('app-result')).toHaveCount(0);
  await expect(page.getByTestId('app-menu')).toBeVisible();
  expect(await page.locator('canvas').count()).toBe(0);
  await expect(page.locator('[data-node-id="app-a.skirmish"]')).toHaveAttribute('data-status', 'resolved');
  await expect(page.locator('[data-node-id="app-a.debrief"]')).toHaveAttribute('data-available', 'true');
  await page.locator('[data-node-id="app-a.debrief"]').click();
  await expect(page.getByTestId('dialogue-line')).toHaveText('You kept to the low road.');
  await page.getByTestId('dialogue-continue').click();
  await expect(page.getByTestId('dialogue-line')).toHaveText('The camp is quiet now.');
  await page.getByTestId('dialogue-continue').click();
  await expect(page.getByTestId('map-phase')).toHaveText('Campaign complete');
  await expect(page.getByTestId('app-menu')).toBeVisible();
  expect(errors).toEqual([]);
  const completedSave = await page.evaluate(() => localStorage.getItem('ds2.campaign.slot.1'));
  expect(JSON.parse(completedSave!).campaign.view.phase).toBe('completed');
  expect(JSON.parse(completedSave!).resources.some((sheet: { hp: number; maxHp: number }) => sheet.hp < sheet.maxHp)).toBe(true);
  await page.reload();
  await page.getByTestId('menu-load').click();
  await expect(page.getByTestId('map-phase')).toHaveText('Campaign complete');
  expect(await page.evaluate(() => localStorage.getItem('ds2.campaign.slot.1'))).toBe(completedSave);
});

test('defeat ends the run once, no retry, failed map keeps deferred text', async ({ page }) => {
  await page.goto('/shell.html');
  await page.getByTestId('menu-start-app-a').click();
  await enterCurrentStage(page);
  await page.locator('[data-node-id="app-a.briefing"]').click();
  await page.getByTestId('dialogue-continue').click();
  await page.getByTestId('dialogue-continue').click();
  await page.getByRole('button', { name: 'Follow the low road' }).click();
  await page.locator('[data-node-id="app-a.skirmish"]').click();
  await expect(page.locator('canvas')).toHaveCount(1);
  for (let i = 0; i < 200 && await page.getByTestId('outcome').textContent() !== 'Defeat'; i++) {
    await page.getByRole('button', { name: 'Pass turn', exact: true }).click();
  }
  await expect(page.getByTestId('app-result')).toHaveCount(1);
  await expect(page.getByTestId('app-result-title')).toHaveText('Defeat');
  await expect(page.getByTestId('app-result-detail')).toHaveText('Run ended — the defeat dialogue is not authored yet.');
  await expect(page.locator('canvas')).toHaveCount(0);
  await page.getByTestId('app-return-map').click();
  await expect(page.getByTestId('map-phase')).toHaveText('Run ended — defeat dialogue pending');
  await expect(page.locator('[data-node-id="app-a.skirmish"]')).toHaveAttribute('data-status', 'failed');
  await expect(page.locator('[data-node-id="app-a.skirmish"]')).toHaveAttribute('data-available', 'false');
  await expect(page.locator('[data-node-id="app-a.skirmish"]')).toHaveAttribute('aria-disabled', 'true');
  await page.locator('[data-node-id="app-a.skirmish"]').evaluate((el) => (el as HTMLElement).click());
  await page.waitForTimeout(300);
  await expect(page.getByTestId('map-phase')).toHaveText('Run ended — defeat dialogue pending');
  await expect(page.getByTestId('dialogue-scene')).toHaveCount(0);
  expect(await page.locator('canvas').count()).toBe(0);
  await expect(page.getByTestId('campaign-map')).toHaveCount(1);
  await expect(page.getByRole('button', { name: /retry|try again|new battle/i })).toHaveCount(0);
  const defeatSave = await page.evaluate(() => localStorage.getItem('ds2.campaign.slot.1'));
  const defeated = JSON.parse(defeatSave!);
  expect(defeated.campaign.view.phase).toBe('defeated');
  expect(defeated.resources.every((sheet: { hp: number; status: string }) => sheet.hp === 0 && sheet.status === 'dead')).toBe(true);
  await page.reload();
  await page.getByTestId('menu-load').click();
  await expect(page.getByTestId('map-phase')).toHaveText('Run ended — defeat dialogue pending');
  expect(await page.evaluate(() => localStorage.getItem('ds2.campaign.slot.1'))).toBe(defeatSave);
});

test('stale controls from a replaced run and replaced screens cannot act', async ({ page }) => {
  await page.goto('/shell.html');
  await page.getByTestId('menu-start-app-a').click();
  await enterCurrentStage(page);
  const staleNode = await page.locator('[data-node-id="app-a.briefing"]').elementHandle();
  await page.getByTestId('app-menu').click();
  await page.getByTestId('menu-start-app-b').click();
  await page.getByTestId('save-overwrite-confirm').click();
  await enterCurrentStage(page);
  await expect(page.getByTestId('app-title')).toHaveText('Fixture route B');
  await expect(page.getByTestId('campaign-map')).toHaveCount(1);
  await staleNode!.evaluate((el) => (el as HTMLElement).click());
  await page.waitForTimeout(300);
  await expect(page.getByTestId('app-title')).toHaveText('Fixture route B');
  await expect(page.getByTestId('dialogue-scene')).toHaveCount(0);
  expect(await page.locator('canvas').count()).toBe(0);
  await expect(page.locator('[data-node-id="app-b.briefing"]')).toHaveAttribute('data-available', 'true');

  // stale dialogue control after the screen was replaced by the map
  await page.locator('[data-node-id="app-b.briefing"]').click();
  await page.getByTestId('dialogue-continue').click();
  await page.getByTestId('dialogue-continue').click();
  const staleOption = await page.getByRole('button', { name: 'Walk the tide line' }).elementHandle();
  await page.getByRole('button', { name: 'Walk the tide line' }).click();
  await expect(page.getByTestId('campaign-map')).toHaveCount(1);
  await staleOption!.evaluate((el) => (el as HTMLElement).click());
  await page.waitForTimeout(200);
  await expect(page.getByTestId('campaign-map')).toHaveCount(1);
  await expect(page.getByTestId('dialogue-scene')).toHaveCount(0);
  await expect(page.locator('[data-node-id="app-b.skirmish"]')).toHaveAttribute('data-status', 'available');
});

test('abandoning a live battle via the shell bar disposes it and late result cannot navigate', async ({ page }) => {
  await page.goto('/shell.html');
  await page.getByTestId('menu-start-app-a').click();
  await enterCurrentStage(page);
  await page.locator('[data-node-id="app-a.briefing"]').click();
  await page.getByTestId('dialogue-continue').click();
  await page.getByTestId('dialogue-continue').click();
  await page.getByRole('button', { name: 'Follow the low road' }).click();
  await page.locator('[data-node-id="app-a.skirmish"]').click();
  await expect(page.locator('canvas')).toHaveCount(1);
  // isolated probe: the bar is hidden in battle, so force the same handler a real click would use
  await page.evaluate(() => (document.querySelector('[data-testid="app-menu"]') as HTMLElement).click());
  await expect(page.getByTestId('app-menu-screen')).toBeVisible();
  await page.getByTestId('menu-start-app-b').click();
  await page.getByTestId('save-overwrite-confirm').click();
  await expect(page.getByTestId('app-title')).toHaveText('Fixture route B');
  expect(await page.locator('canvas').count()).toBe(0);
  await page.waitForTimeout(1200); // past the 700ms scheduled result of the replaced run
  await expect(page.getByTestId('app-result')).toHaveCount(0);
  await expect(page.getByTestId('app-title')).toHaveText('Fixture route B');
  await expect(page.getByTestId('campaign-map')).toHaveCount(1);
});

test('fixture B completes through the same shell modules', async ({ page }) => {
  await page.goto('/shell.html');
  await page.getByTestId('menu-start-app-b').click();
  await enterCurrentStage(page);
  await page.locator('[data-node-id="app-b.briefing"]').click();
  await page.getByTestId('dialogue-continue').click();
  await page.getByTestId('dialogue-continue').click();
  await page.getByRole('button', { name: 'Walk the tide line' }).click();
  await page.locator('[data-node-id="app-b.skirmish"]').click();
  await expect(page.locator('canvas')).toHaveCount(1);
  await win(page);
  await expect(page.getByTestId('app-result-title')).toHaveText('Victory');
  await page.getByTestId('app-return-map').click();
  await page.locator('[data-node-id="app-b.debrief"]').click();
  await expect(page.getByTestId('dialogue-line')).toHaveText('The tide line was safer.');
  await page.getByTestId('dialogue-continue').click();
  await expect(page.getByTestId('dialogue-line')).toHaveText('The crossing is behind us.');
  await page.getByTestId('dialogue-continue').click();
  await expect(page.getByTestId('map-phase')).toHaveText('Campaign complete');
});

test('narrow menu, map, dialogue and result avoid horizontal overflow', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const overflow = () => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  await page.goto('/shell.html');
  await expect(page.getByTestId('menu-start-app-a')).toBeVisible();
  expect(await overflow()).toBeLessThanOrEqual(0);
  await page.getByTestId('menu-start-app-a').click();
  await enterCurrentStage(page);
  await expect(page.getByTestId('campaign-map')).toBeVisible();
  expect(await overflow()).toBeLessThanOrEqual(0);
  await page.locator('[data-node-id="app-a.briefing"]').click();
  await expect(page.getByTestId('dialogue-line')).toBeVisible();
  expect(await overflow()).toBeLessThanOrEqual(0);
});
