import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { enterCurrentStage, leaveRunToTitle } from './mapNavigation.js';
import { winTacticalBattle } from './tacticalPlay.js';

const saved = (page: Page) => page.evaluate(() => localStorage.getItem('ds2.campaign.slot.1'));
async function readScene(page: Page) {
  await expect(page.getByTestId('dialogue-continue')).toBeVisible();
  for (let n = 0; n < 180 && await page.getByTestId('dialogue-continue').count(); n++) {
    await page.getByTestId('dialogue-continue').click();
  }
}

/** A new story run plays the prologue, its dialogue and the party panel before the map. */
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

test('story campaign hides internal notices and offers optional Spanish combat help', async ({ page }, testInfo) => {
  await page.goto('/shell.html?fixtures=dev');
  await page.getByTestId('menu-start-story-campaign').click();
  await reachMap(page);
  await expect.soft(page.getByText(/Campaña derivada de los documentos autorados/)).toHaveCount(0, { timeout: 1000 });
  await enterCurrentStage(page);
  await page.locator('[data-node-id="c1.s1.step1"]').click();
  await readScene(page);
  await page.locator('[data-node-id="c1.s1.step2"]').click();
  await readScene(page);
  await expect(page.locator('#board')).toBeVisible();
  await expect(page.locator('#vitals')).not.toBeEmpty();
  await expect(page.locator('#menu-head')).toHaveText('Menú');
  await expect(page.getByRole('button', { name: /^Mover/ })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Acción', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Esperar', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Estado', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Acción', exact: true }).click();
  await expect(page.getByRole('button', { name: /^Objetos/ })).toBeVisible();
  await expect(page.getByRole('button', { name: /^Inspeccionar/ })).toBeVisible();
  await expect(page.getByRole('button', { name: /^Rescatar/ })).toBeVisible();
  await page.getByRole('button', { name: 'Volver', exact: true }).click();

  const help = page.getByText('Cómo jugar', { exact: true });
  const instructions = page.getByText(/Puedes moverte antes o después de actuar/);
  await expect(help).toBeVisible({ timeout: 1000 });
  await expect(instructions).toBeHidden();
  await page.screenshot({ path: testInfo.outputPath('combat-help-closed-desktop.png') });
  await help.click();
  await expect(instructions).toBeVisible();
  await help.focus();
  await help.press('Enter');
  await expect(instructions).toBeHidden();

  await page.setViewportSize({ width: 390, height: 844 });
  await help.click();
  await expect(instructions).toBeInViewport();
  await page.screenshot({ path: testInfo.outputPath('combat-help-open-narrow.png') });
});

test('real first stage preserves boundary saves, plays authored scenes and unlocks next stage only after rest', async ({ page }, testInfo) => {
  test.setTimeout(240_000);
  await page.goto('/shell.html?fixtures=dev');
  await page.getByTestId('menu-start-story-campaign').click();
  await reachMap(page);
  await expect(page.getByTestId('app-title')).toContainText('Discord Survivors 2');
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
  await expect(page.getByTestId('campaign-map')).toHaveAttribute('data-level', 'stage');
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
  await expect(page.getByTestId('campaign-map')).toHaveAttribute('data-level', 'stage');
  expect(await saved(page)).not.toBe(afterRest);
  await page.reload();
  await page.getByTestId('menu-load').click();
  await expect(page.getByTestId('campaign-map')).toHaveAttribute('data-level', 'stage');
  expect(await saved(page)).toBe(afterRest);
});

test('story loads only its own stage and never mutates a save when switching runs', async ({ page }) => {
  const requests: string[] = [];
  page.on('request', (request) => { if (request.url().includes('/src/story/chapters/')) requests.push(request.url()); });
  await page.goto('/shell.html?fixtures=dev');
  await page.getByTestId('menu-start-story-campaign').click();
  await reachMap(page);
  await enterCurrentStage(page);
  // The campaign graph is generated metadata; no step module loads until a scene is played.
  const stepRequests = () => requests.filter((url) => /\/s\d+[a-z]?-step\d+\.ts/.test(url));
  expect(stepRequests()).toEqual([]);
  await page.locator('[data-node-id="c1.s1.step1"]').click();
  await readScene(page);
  expect(stepRequests().length).toBeGreaterThan(0);
  expect(stepRequests().every((url) => /\/chapters\/c1\/s1-step\d\.ts/.test(url))).toBe(true);
  const initial = await saved(page);
  await page.reload();
  await page.getByTestId('menu-load').click();
  await expect(page.getByTestId('campaign-map')).toHaveAttribute('data-level', 'stage');
  expect(stepRequests().every((url) => /\/chapters\/c1\/s1-step\d\.ts/.test(url))).toBe(true);
  await leaveRunToTitle(page);
  await page.getByTestId('save-slot').nth(1).click();
  await page.getByTestId('menu-start-app-b').click();
  await expect(page.getByTestId('app-title')).toHaveText('Fixture route B');
  await expect(page.getByTestId('dialogue-scene')).toHaveCount(0);
  expect(await saved(page)).toBe(initial);
  await expect(page.locator('canvas')).toHaveCount(0);
});
