import { test, expect } from '@playwright/test';
import { passTurn, readTacticalUnits, winTacticalBattle } from './tacticalPlay.js';
import type { Page } from '@playwright/test';
import { createHash } from 'node:crypto';
const key = 'ds2.campaign.slot.1';
const bytes = (page: Page) => page.evaluate(key => localStorage.getItem(key)!, key);
const hash = (text: string) => createHash('sha256').update(text).digest('hex');
async function closeWithOneDeath(page: Page) {
  await page.goto('/shell.html?fixtures=dev');
  await page.getByTestId('menu-start-app-first-death').click();
  await page.evaluate(key => {
    const save = JSON.parse(localStorage.getItem(key)!);
    save.resources[1].hp = 1;
    localStorage.setItem(key, JSON.stringify(save));
  }, key);
  await page.reload(); await page.getByTestId('menu-load').click();
  await expect(page.getByTestId('campaign-map')).toHaveAttribute('data-level', 'stage');
  await page.locator('[data-node-id="app-rest.skirmish"]').click();
  for (let i=0;i<60;i++) {
    const units = await readTacticalUnits(page);
    if ((units.find(unit => unit.id === 'ally-2')?.hp ?? 1) === 0) break;
    await passTurn(page);
  }
  await expect(page.getByTestId('dialogue-scene')).toHaveCount(0);
  await winTacticalBattle(page);
}
test('S2/S3: failed lazy load preserves checkpoint, retry consumes then unrelated rest never replays', async ({page}) => {
  await page.route('**/src/story/chapters/global/global-first-death.ts*', route => route.abort('failed'));
  await closeWithOneDeath(page);
  const closed = await bytes(page);
  await expect(page.getByText('Unable to load the death scene. Return to the menu to retry from the saved boundary.')).toBeVisible();
  expect(hash(await bytes(page))).toBe(hash(closed));
  expect(JSON.parse(closed).campaign.view.deaths).toHaveLength(1);
  await page.unroute('**/src/story/chapters/global/global-first-death.ts*');
  await page.reload(); await page.getByTestId('menu-load').click();
  await expect(page.getByTestId('dialogue-continue')).toBeVisible();
  expect(hash(await bytes(page))).toBe(hash(closed));
  const stale = await page.getByTestId('dialogue-continue').elementHandle();
  for (let i=0;i<40 && await page.getByTestId('dialogue-continue').count();i++) await page.getByTestId('dialogue-continue').click();
  await expect(page.getByTestId('app-result')).toHaveCount(0);
  const consumed = JSON.parse(await bytes(page));
  expect(consumed.consumedScenes).toEqual(['global.first-death']);
  expect(consumed.campaign).toEqual(JSON.parse(closed).campaign);
  expect(consumed.resources).toEqual(JSON.parse(closed).resources);
  await expect(page.getByTestId('campaign-map')).toHaveAttribute('data-level', 'stage');
  await page.locator('[data-node-id="app-rest.rest"]').click();
  await page.getByTestId('rest-confirm').click();
  const rested = await bytes(page);
  expect(JSON.parse(rested).consumedScenes).toEqual(['global.first-death']);
  expect(JSON.parse(rested).resources[1].status).toBe('dead');
  await stale!.evaluate(element => (element as HTMLElement).click());
  expect(hash(await bytes(page))).toBe(hash(rested));
  await page.reload(); await page.getByTestId('menu-load').click();
  await expect(page.getByTestId('dialogue-scene')).toHaveCount(0);
  await expect(page.getByTestId('campaign-map')).toHaveAttribute('data-level', 'stage');
  await expect(page.locator('[data-node-id="app-rest.next-battle"]')).toHaveAttribute('data-available','true');
  expect(hash(await bytes(page))).toBe(hash(rested));
});
