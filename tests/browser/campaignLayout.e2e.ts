import { expect, test } from '@playwright/test';
import { enterCurrentStage } from './mapNavigation.js';
import type { Page } from '@playwright/test';

async function fillsGameArea(page: Page, selector: string) {
  const area = await page.getByTestId('app-content').boundingBox();
  const frame = await page.locator(selector).boundingBox();
  expect(area).not.toBeNull();
  expect(frame).not.toBeNull();
  expect(Math.abs(frame!.x - area!.x)).toBeLessThanOrEqual(1);
  expect(Math.abs(frame!.y - area!.y)).toBeLessThanOrEqual(1);
  expect(Math.abs(frame!.width - area!.width)).toBeLessThanOrEqual(1);
  expect(Math.abs(frame!.height - area!.height)).toBeLessThanOrEqual(1);
  expect(area!.y + area!.height).toBeCloseTo(page.viewportSize()!.height, 0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
}

test('menu, map and dialogue keep the same full-height frame on desktop and narrow screens', async ({ page }, testInfo) => {
  for (const viewport of [{ width: 1440, height: 1000 }, { width: 390, height: 844 }]) {
    await page.setViewportSize(viewport);
    await page.goto('/shell.html');
    await fillsGameArea(page, '.app-menu');
    const frameTop = (await page.getByTestId('app-content').boundingBox())!.y;
    await page.getByTestId('menu-start-app-a').click();
    if (await page.getByTestId('save-overwrite-confirm').isVisible()) await page.getByTestId('save-overwrite-confirm').click();
    await enterCurrentStage(page);
    await fillsGameArea(page, '.campaign-map');
    expect((await page.getByTestId('app-content').boundingBox())!.y).toBe(frameTop);
    const positions = await page.getByTestId('map-nodes').getByRole('button').evaluateAll((nodes) =>
      nodes.map((node) => ({ x: node.getBoundingClientRect().x, y: node.getBoundingClientRect().y })));
    expect(positions[0]!.x).toBeLessThan(positions[1]!.x);
    expect(positions[1]!.x).toBeLessThan(positions[2]!.x);
    const scroll = page.getByTestId('map-scroll');
    expect(await scroll.evaluate((node) => node.scrollHeight - node.clientHeight)).toBeLessThanOrEqual(1);
    if (viewport.width < 720) {
      expect(await scroll.evaluate((node) => node.scrollWidth)).toBeGreaterThan(await scroll.evaluate((node) => node.clientWidth));
    }
    await page.screenshot({ path: testInfo.outputPath(`route-map-${viewport.width}.png`) });
    await page.locator('[data-node-id="app-a.briefing"]').click();
    await fillsGameArea(page, '.dialogue-panel');
    expect((await page.getByTestId('app-content').boundingBox())!.y).toBe(frameTop);
    await expect(page.getByTestId('dialogue-continue')).toBeInViewport();
    await page.screenshot({ path: testInfo.outputPath(`dialogue-${viewport.width}.png`) });
  }
});

test('the atlas draws the authored fork and keeps future landmarks non-interactive', async ({ page }, testInfo) => {
  await page.goto('/map.html?fixture=alpha&state=ready');
  const paths = page.getByTestId('map-paths');
  await expect(paths.locator('path[data-from="alpha.stage.trail"]')).toHaveCount(2);
  const fork = await page.locator('[data-stage-id="alpha.stage.ridge"], [data-stage-id="alpha.stage.road"]').evaluateAll((nodes) =>
    nodes.map((node) => ({ x: node.getBoundingClientRect().x, y: node.getBoundingClientRect().y, tag: node.tagName })));
  expect(fork).toHaveLength(2);
  expect(Math.abs(fork[0]!.x - fork[1]!.x)).toBeLessThan(1);
  expect(Math.abs(fork[0]!.y - fork[1]!.y)).toBeGreaterThan(60);
  await expect(page.locator('button[data-stage-id][data-enterable="true"]')).toHaveCount(1);
  await expect(page.locator('button[data-stage-id][data-enterable="false"]')).toHaveCount(5);
  await page.screenshot({ path: testInfo.outputPath('authored-route-fork.png') });
});

test('battle result and confirmed-rest screen use the same full-height frame', async ({ page }, testInfo) => {
  await page.goto('/shell.html');
  await page.getByTestId('menu-start-app-rest').click();
  await enterCurrentStage(page);
  await page.locator('[data-node-id="app-rest.skirmish"]').click();
  for (let i = 0; i < 80 && await page.getByTestId('outcome').textContent() !== 'Victory'; i++) {
    const target = Number(await page.getByTestId('hp-enemy-1').getAttribute('value')) > 0 ? 'enemy-1' : 'enemy-2';
    await page.getByRole('button', { name: /^Test Strike/ }).click();
    await page.getByRole('button', { name: new RegExp(`^Target ${target},`) }).click();
    await page.getByRole('button', { name: 'Use Test Strike', exact: true }).click();
  }
  await expect(page.getByTestId('app-result')).toBeVisible();
  await fillsGameArea(page, '.app-result');
  await page.screenshot({ path: testInfo.outputPath('result-frame.png') });
  await page.getByTestId('app-return-map').click();
  await page.locator('[data-node-id="app-rest.rest"]').click();
  await expect(page.getByTestId('rest-confirm')).toBeVisible();
  await fillsGameArea(page, '.app-result');
  await page.screenshot({ path: testInfo.outputPath('rest-frame.png') });
});
