import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { enterCurrentStage } from './mapNavigation.js';
import { winTacticalBattle } from './tacticalPlay.js';

const saved = (page: Page) => page.evaluate(() => localStorage.getItem('ds2.campaign.slot.1'));
async function readScene(page: Page) {
  await expect(page.getByTestId('dialogue-continue')).toBeVisible();
  for (let n = 0; n < 180 && await page.getByTestId('dialogue-continue').count(); n++) {
    await page.getByTestId('dialogue-continue').click();
  }
}

test('real first stage preserves boundary saves, plays authored scenes and unlocks next stage only after rest', async ({ page }, testInfo) => {
  test.setTimeout(240_000);
  await page.goto('/shell.html');
  await page.getByTestId('menu-start-story-c1-stage1').click();
  await expect(page.getByTestId('app-title')).toContainText('prototype combat');
  await enterCurrentStage(page);
  const initial = await saved(page);
  await page.locator('[data-node-id="c1.s1.step1"]').click();
  await expect(page.getByTestId('dialogue-line')).not.toBeEmpty();
  expect(await saved(page)).toBe(initial);
  await page.screenshot({ path: testInfo.outputPath('authored-travel-desktop.png') });
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.getByTestId('dialogue-continue')).toBeInViewport();
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  await page.screenshot({ path: testInfo.outputPath('authored-travel-narrow.png') });
  await page.setViewportSize({ width: 1440, height: 1000 });
  await readScene(page);
  for (let step = 2; step <= 4; step++) {
    const before = await saved(page);
    await page.locator(`[data-node-id="c1.s1.step${step}"]`).click();
    await expect(page.locator('canvas')).toHaveCount(0);
    await readScene(page);
    await expect(page.locator('canvas')).toHaveCount(1);
    await expect(page.locator('[data-atlas="ready"]')).toHaveAttribute('data-environment', 'forest');
    await page.screenshot({ path: testInfo.outputPath(`story-map-${step}-desktop.png`) });
    await page.setViewportSize({ width: 390, height: 844 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    await page.screenshot({ path: testInfo.outputPath(`story-map-${step}-narrow.png`) });
    await page.setViewportSize({ width: 1440, height: 1000 });
    expect(await saved(page)).toBe(before);
    await winTacticalBattle(page);
    if (await page.getByTestId('dialogue-continue').count()) await readScene(page);
    await expect(page.getByTestId('app-result-title')).toHaveText('Victory');
    const closed = await saved(page);
    await page.getByTestId('app-return-map').click();
    await readScene(page);
    expect(await saved(page)).toBe(closed);
    await expect(page.getByTestId('campaign-map')).toHaveAttribute('data-level', 'stage');
  }
  await page.locator('[data-node-id="c1.s1.step5"]').click();
  await readScene(page);
  const beforeRest = await saved(page);
  await page.locator('[data-node-id="c1.s1.step6"]').click();
  await readScene(page);
  await expect(page.getByTestId('rest-confirm')).toBeVisible();
  expect(await saved(page)).toBe(beforeRest);
  await page.getByTestId('rest-cancel').click();
  expect(await saved(page)).toBe(beforeRest);
  await page.getByTestId('menu-load').click();
  await enterCurrentStage(page);
  await page.locator('[data-node-id="c1.s1.step6"]').click();
  await readScene(page);
  await page.getByTestId('rest-confirm').click();
  const afterRest = await saved(page);
  await readScene(page);
  const snapshot = JSON.parse(afterRest!);
  expect(snapshot.campaign.view.completedStageIds).toContain('c1.s1');
  expect(snapshot.campaign.view.stageId).toBe('c1.s2');
  expect(snapshot.campaign.view.phase).toBe('ready');
  expect(snapshot.resources.every((sheet: any) => sheet.status === 'dead' || sheet.hp === sheet.maxHp)).toBe(true);
  await expect(page.getByTestId('campaign-map')).toHaveAttribute('data-level', 'overview');
  await page.screenshot({ path: testInfo.outputPath('next-stage.png') });
  await enterCurrentStage(page);
  await page.locator('[data-node-id="c1.s2.step1"]').click();
  await expect(page.getByTestId('app-message')).toContainText('not integrated');
  expect(await saved(page)).toBe(afterRest);
  await page.reload();
  await page.getByTestId('menu-load').click();
  await expect(page.getByTestId('campaign-map')).toHaveAttribute('data-level', 'overview');
  expect(await saved(page)).toBe(afterRest);
});

test('story loads only on entry; failed or late loads cannot mutate a save or replace another run', async ({ page }) => {
  const requests: string[] = [];
  page.on('request', (request) => { if (/\/c1\/s1-step\d\.ts/.test(request.url())) requests.push(request.url()); });
  await page.goto('/shell.html');
  await page.getByTestId('menu-start-story-c1-stage1').click();
  await enterCurrentStage(page);
  expect(requests).toEqual([]);
  const initial = await saved(page);
  await page.route('**/src/story/chapters/c1/s1-step1.ts*', (route) => route.abort('failed'));
  await page.locator('[data-node-id="c1.s1.step1"]').click();
  await expect(page.getByTestId('app-message')).toContainText('Unable to load the story');
  expect(await saved(page)).toBe(initial);
  await page.unroute('**/src/story/chapters/c1/s1-step1.ts*');
  await page.reload();
  await page.getByTestId('menu-load').click();
  await enterCurrentStage(page);
  let release!: () => void;
  const blocked = new Promise<void>((resolve) => { release = resolve; });
  let requested = false;
  await page.route('**/src/story/chapters/c1/s1-step1.ts*', async (route) => { requested = true; await blocked; await route.continue(); });
  await page.locator('[data-node-id="c1.s1.step1"]').click();
  await expect.poll(() => requested).toBe(true);
  await page.getByTestId('app-menu').click();
  await page.getByTestId('save-slot').nth(1).click();
  await page.getByTestId('menu-start-app-b').click();
  const loaded = page.waitForResponse((response) => response.url().includes('/c1/s1-step1.ts'));
  release();
  await loaded;
  await expect(page.getByTestId('app-title')).toHaveText('Fixture route B');
  await expect(page.getByTestId('dialogue-scene')).toHaveCount(0);
  expect(await saved(page)).toBe(initial);
  await expect(page.locator('canvas')).toHaveCount(0);
});
