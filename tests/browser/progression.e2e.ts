import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { enterCurrentStage } from './mapNavigation.js';
import { winTacticalBattle } from './tacticalPlay.js';

test.setTimeout(180_000);
const saved = (page: Page) => page.evaluate(() => localStorage.getItem('ds2.campaign.slot.1'));

async function readScene(page: Page): Promise<void> {
  await expect(page.getByTestId('dialogue-continue')).toBeVisible();
  for (let n = 0; n < 180 && await page.getByTestId('dialogue-continue').count(); n++) {
    await page.getByTestId('dialogue-continue').click();
  }
}

async function reachMap(page: Page): Promise<void> {
  for (let attempt = 0; attempt < 400; attempt++) {
    if (await page.getByTestId('party-screen').isVisible()) { await page.getByTestId('party-close').click(); continue; }
    if (await page.getByTestId('campaign-map').isVisible()) break;
    for (const id of ['cinematic-skip', 'cinematic-continue', 'dialogue-skip', 'dialogue-continue']) {
      const control = page.getByTestId(id);
      if (await control.isVisible()) { await control.click(); break; }
    }
    await page.waitForTimeout(50);
  }
  await page.waitForTimeout(150);
  if (await page.getByTestId('party-screen').isVisible()) await page.getByTestId('party-close').click();
  await expect(page.getByTestId('campaign-map')).toBeVisible();
}

async function openNode(page: Page, id: string): Promise<void> {
  await page.locator(`[data-node-id="${id}"]`).click();
  await page.locator('[data-testid="dialogue-continue"], #board').first().waitFor();
  if (await page.getByTestId('dialogue-continue').count()) await readScene(page);
}

async function winFight(page: Page): Promise<void> {
  await winTacticalBattle(page);
  if (await page.getByTestId('dialogue-continue').count()) await readScene(page);
  await expect(page.getByTestId('app-result-title')).toHaveText('Victory');
}

test('battle rewards persist XP and unlock level-two abilities', async ({ page }) => {
  await page.goto('/shell.html?fixtures=dev');
  await page.getByTestId('menu-start-story-campaign').click();
  await reachMap(page);
  await enterCurrentStage(page);
  await openNode(page, 'c1.s1.step1');

  await openNode(page, 'c1.s1.step2');
  await winFight(page);
  await expect(page.getByTestId('app-progression')).toContainText('+150 XP');
  const first = JSON.parse((await saved(page))!);
  expect(first.progression.characters.every((character: any) => character.xp === 150)).toBe(true);
  expect(first.progression.characters.every((character: any) => character.level === 1)).toBe(true);

  await page.getByTestId('app-return-map').click();
  await page.locator('[data-testid="dialogue-continue"], [data-testid="campaign-map"]').first().waitFor();
  if (await page.getByTestId('dialogue-continue').count()) await readScene(page);
  await expect(page.getByTestId('campaign-map')).toHaveAttribute('data-level', 'stage');

  await openNode(page, 'c1.s1.step3');
  await winFight(page);
  await expect(page.getByTestId('app-progression')).toContainText('nivel 2');
  await expect(page.getByTestId('app-progression')).toContainText('La furia');
  const second = JSON.parse((await saved(page))!);
  expect(second.progression.characters.every((character: any) => character.level === 2)).toBe(true);
  expect(second.progression.characters.every((character: any) => character.xp === 300)).toBe(true);
  expect(second.progression.awardedSteps).toContain('c1.s1.step2');
  expect(second.progression.awardedSteps).toContain('c1.s1.step3');
});
