import { expect, test } from '@playwright/test';
import { enterCurrentStage } from './mapNavigation.js';
import type { Page } from '@playwright/test';

async function startWounded(page: Page, all = true) {
  await page.goto('/shell.html');
  await page.getByTestId('menu-start-app-first-death').click();
  await page.evaluate((all) => {
    const key = 'ds2.campaign.slot.1';
    const saved = JSON.parse(localStorage.getItem(key)!);
    for (const [index, sheet] of saved.resources.entries()) {
      if (all || index === 1) sheet.hp = 1;
    }
    localStorage.setItem(key, JSON.stringify(saved));
  }, all);
  await page.reload();
  await page.getByTestId('menu-load').click();
  await enterCurrentStage(page);
  await page.locator('[data-node-id="app-rest.skirmish"]').click();
}

async function finishReading(page: Page) {
  await expect(page.getByTestId('dialogue-continue')).toBeVisible();
  const stale = await page.getByTestId('dialogue-continue').elementHandle();
  for (let i = 0; i < 40 && await page.getByTestId('dialogue-continue').count(); i++) {
    await page.getByTestId('dialogue-continue').click();
  }
  return stale!;
}

async function win(page: Page) {
  for (let i = 0; i < 80 && await page.getByTestId('outcome').textContent() !== 'Victory'; i++) {
    const target = Number(await page.getByTestId('hp-enemy-1').getAttribute('value')) > 0 ? 'enemy-1' : 'enemy-2';
    await page.getByRole('button', { name: /^Test Strike/ }).click();
    await page.getByRole('button', { name: new RegExp(`^Target ${target},`) }).click();
    await page.getByRole('button', { name: 'Use Test Strike', exact: true }).click();
  }
}

test('confirmed first death precedes result, interrupted playback returns and completed playback stays consumed', async ({ page }, testInfo) => {
  await page.goto('/shell.html');
  await page.getByTestId('menu-start-app-first-death').click();
  await page.evaluate(() => {
    const key = 'ds2.campaign.slot.1';
    const saved = JSON.parse(localStorage.getItem(key)!);
    for (const sheet of saved.resources) {
      sheet.hp = 1;
      for (const use of sheet.uses) if (use.maxUses !== null) use.remaining = 0;
    }
    localStorage.setItem(key, JSON.stringify(saved));
  });
  await page.reload();
  await page.getByTestId('menu-load').click();
  await enterCurrentStage(page);
  await page.locator('[data-node-id="app-rest.skirmish"]').click();
  for (let i = 0; i < 80; i++) {
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('ds2.campaign.slot.1')!));
    if (saved.campaign.view.phase === 'defeated') break;
    expect(saved.consumedScenes).toEqual([]);
    await expect(page.getByTestId('dialogue-scene')).toHaveCount(0);
    await page.getByRole('button', { name: 'Pass turn', exact: true }).click();
  }
  await expect(page.getByTestId('dialogue-continue')).toBeVisible();
  await expect(page.getByTestId('app-result')).toHaveCount(0);
  await page.screenshot({ path: testInfo.outputPath('first-death-desktop.png') });
  await page.setViewportSize({ width: 390, height: 844 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
  await expect(page.getByTestId('dialogue-continue')).toBeInViewport();
  await page.screenshot({ path: testInfo.outputPath('first-death-narrow.png') });
  const closed = await page.evaluate(() => localStorage.getItem('ds2.campaign.slot.1'));
  const snapshot = JSON.parse(closed!);
  expect(snapshot.campaign.view.deaths).toHaveLength(4);
  expect(snapshot.consumedScenes).toEqual([]);
  await page.getByTestId('dialogue-continue').click();
  await page.reload();
  await page.getByTestId('menu-load').click();
  await expect(page.getByTestId('dialogue-continue')).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem('ds2.campaign.slot.1'))).toBe(closed);
  for (let i = 0; i < 40 && await page.getByTestId('dialogue-continue').count(); i++) {
    await page.getByTestId('dialogue-continue').click();
  }
  const finished = await page.evaluate(() => localStorage.getItem('ds2.campaign.slot.1'));
  const consumed = JSON.parse(finished!);
  expect(consumed.consumedScenes).toEqual(['global.first-death']);
  expect(consumed.campaign).toEqual(snapshot.campaign);
  expect(consumed.resources).toEqual(snapshot.resources);
  await page.reload();
  await page.getByTestId('menu-load').click();
  await expect(page.getByTestId('dialogue-continue')).toHaveCount(0);
  await enterCurrentStage(page);
  await expect(page.locator('[data-node-id="app-rest.skirmish"]')).toHaveAttribute('data-status', 'failed');
  expect(await page.evaluate(() => localStorage.getItem('ds2.campaign.slot.1'))).toBe(finished);
});

test('one fallen ally becomes a permanent death at victory, then the scene returns to the original result', async ({ page }) => {
  await startWounded(page, false);
  for (let i = 0; i < 40 && Number(await page.getByTestId('hp-ally-2').getAttribute('value')) > 0; i++) {
    await page.getByRole('button', { name: 'Pass turn', exact: true }).click();
  }
  await expect(page.getByTestId('hp-ally-2')).toHaveAttribute('value', '0');
  await expect(page.getByTestId('dialogue-scene')).toHaveCount(0);
  await win(page);
  await expect(page.getByTestId('dialogue-continue')).toBeVisible();
  await expect(page.getByTestId('app-result')).toHaveCount(0);
  const before = await page.evaluate(() => JSON.parse(localStorage.getItem('ds2.campaign.slot.1')!));
  expect(before.campaign.view.deaths).toHaveLength(1);
  expect(before.campaign.view.deaths[0].sheetId).toBe('sheet-2');
  expect(before.resources[1].status).toBe('dead');
  const stale = await finishReading(page);
  await expect(page.getByTestId('app-result-title')).toHaveText('Victory');
  const after = await page.evaluate(() => localStorage.getItem('ds2.campaign.slot.1'));
  expect(JSON.parse(after!).campaign).toEqual(before.campaign);
  expect(JSON.parse(after!).resources).toEqual(before.resources);
  await stale.evaluate((element) => (element as HTMLElement).click());
  expect(await page.evaluate(() => localStorage.getItem('ds2.campaign.slot.1'))).toBe(after);
  await page.getByTestId('app-return-map').click();
  await expect(page.locator('[data-node-id="app-rest.rest"]')).toHaveAttribute('data-available', 'true');
  await page.reload();
  await page.getByTestId('menu-load').click();
  await expect(page.getByTestId('dialogue-scene')).toHaveCount(0);
});

test('a late lazy scene cannot replace or save into another run', async ({ page }) => {
  let release!: () => void;
  let requested = false;
  const blocked = new Promise<void>((resolve) => { release = resolve; });
  await page.route('**/src/story/chapters/global/global-first-death.ts*', async (route) => {
    requested = true;
    await blocked;
    await route.continue();
  });
  await startWounded(page);
  expect(requested).toBe(false);
  for (let i = 0; i < 80; i++) {
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('ds2.campaign.slot.1')!));
    if (saved.campaign.view.phase === 'defeated') break;
    await page.getByRole('button', { name: 'Pass turn', exact: true }).click();
  }
  await expect.poll(() => requested).toBe(true);
  const before = await page.evaluate(() => localStorage.getItem('ds2.campaign.slot.1'));
  await page.evaluate(() => (document.querySelector('[data-testid="app-menu"]') as HTMLElement).click());
  await page.getByTestId('save-slot').nth(1).click();
  await page.getByTestId('menu-start-app-b').click();
  const loaded = page.waitForResponse((response) => response.url().includes('/global-first-death.ts'));
  release();
  await loaded;
  await expect(page.getByTestId('app-title')).toHaveText('Fixture route B');
  await expect(page.getByTestId('dialogue-scene')).toHaveCount(0);
  expect(await page.evaluate(() => localStorage.getItem('ds2.campaign.slot.1'))).toBe(before);
  expect(JSON.parse((await page.evaluate(() => localStorage.getItem('ds2.campaign.slot.2')))! ).consumedScenes).toEqual([]);
});

test('victory without permanent deaths keeps the ordinary result and never loads the scene', async ({ page }) => {
  const loads: string[] = [];
  page.on('request', (request) => {
    if (request.url().includes('/global-first-death.ts')) loads.push(request.url());
  });
  await page.goto('/shell.html');
  await page.getByTestId('menu-start-app-first-death').click();
  await enterCurrentStage(page);
  await page.locator('[data-node-id="app-rest.skirmish"]').click();
  await win(page);
  await expect(page.getByTestId('app-result-title')).toHaveText('Victory');
  await expect(page.getByTestId('dialogue-scene')).toHaveCount(0);
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('ds2.campaign.slot.1')!));
  expect(saved.campaign.view.deaths).toEqual([]);
  expect(saved.consumedScenes).toEqual([]);
  expect(loads).toEqual([]);
});
