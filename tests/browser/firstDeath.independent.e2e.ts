import { test, expect } from '@playwright/test';
import { enterCurrentStage } from './mapNavigation.js';
import type { Page } from '@playwright/test';
import { createHash } from 'node:crypto';
const key = 'ds2.campaign.slot.1';
const bytes = (page: Page) => page.evaluate(key => localStorage.getItem(key)!, key);
const hash = (text: string) => createHash('sha256').update(text).digest('hex');
async function closeWithOneDeath(page: Page) {
  await page.goto('/shell.html');
  await page.getByTestId('menu-start-app-first-death').click();
  await page.evaluate(key => {
    const save = JSON.parse(localStorage.getItem(key)!);
    save.resources[1].hp = 1;
    localStorage.setItem(key, JSON.stringify(save));
  }, key);
  await page.reload(); await page.getByTestId('menu-load').click();
  await enterCurrentStage(page);
  await page.locator('[data-node-id="app-rest.skirmish"]').click();
  for (let i=0;i<40 && Number(await page.getByTestId('hp-ally-2').getAttribute('value'))>0;i++)
    await page.getByRole('button',{name:'Pass turn',exact:true}).click();
  await expect(page.getByTestId('dialogue-scene')).toHaveCount(0);
  for (let i=0;i<80 && await page.getByTestId('outcome').textContent() !== 'Victory';i++) {
    const enemy = Number(await page.getByTestId('hp-enemy-1').getAttribute('value'))>0?'enemy-1':'enemy-2';
    await page.getByRole('button',{name:/^Test Strike/}).click();
    await page.getByRole('button',{name:new RegExp(`^Target ${enemy},`)}).click();
    await page.getByRole('button',{name:'Use Test Strike',exact:true}).click();
  }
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
  await enterCurrentStage(page);
  await page.locator('[data-node-id="app-rest.rest"]').click();
  await page.getByTestId('rest-confirm').click();
  const rested = await bytes(page);
  expect(JSON.parse(rested).consumedScenes).toEqual(['global.first-death']);
  expect(JSON.parse(rested).resources[1].status).toBe('dead');
  await stale!.evaluate(element => (element as HTMLElement).click());
  expect(hash(await bytes(page))).toBe(hash(rested));
  await page.reload(); await page.getByTestId('menu-load').click();
  await expect(page.getByTestId('dialogue-scene')).toHaveCount(0);
  await enterCurrentStage(page);
  await expect(page.locator('[data-node-id="app-rest.next-battle"]')).toHaveAttribute('data-available','true');
  expect(hash(await bytes(page))).toBe(hash(rested));
});
