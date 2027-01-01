import { expect, test } from '@playwright/test';
import { enterCurrentStage, leaveRunToTitle } from './mapNavigation.js';
import { passTurn } from './tacticalPlay.js';

test('three slots save at boundaries and restore across an actual reload', async ({ page }) => {
  await page.goto('/shell.html?fixtures=dev');
  await expect(page.getByTestId('save-slot')).toHaveCount(3);
  await page.getByTestId('menu-start-app-a').click();
  await enterCurrentStage(page);
  const initial = await page.evaluate(() => localStorage.getItem('ds2.campaign.slot.1'));
  expect(initial).not.toBeNull();
  await page.locator('[data-node-id="app-a.briefing"]').click();
  await page.getByTestId('dialogue-continue').click();
  expect(await page.evaluate(() => localStorage.getItem('ds2.campaign.slot.1'))).toBe(initial);
  await page.getByTestId('dialogue-continue').click();
  await page.getByRole('button', { name: 'Follow the low road' }).click();
  await expect(page.locator('[data-node-id="app-a.skirmish"]')).toHaveAttribute('data-available', 'true');
  const saved = await page.evaluate(() => localStorage.getItem('ds2.campaign.slot.1'));
  expect(saved).not.toBe(initial);
  await page.reload();
  await page.getByTestId('menu-load').click();
  await expect(page.getByTestId('campaign-map')).toHaveAttribute('data-level', 'stage');
  await expect(page.locator('[data-node-id="app-a.skirmish"]')).toHaveAttribute('data-available', 'true');
  await leaveRunToTitle(page);
  await page.getByTestId('save-slot').nth(1).click();
  await page.getByTestId('menu-start-app-b').click();
  expect(await page.evaluate(() => localStorage.getItem('ds2.campaign.slot.1'))).toBe(saved);
  await leaveRunToTitle(page);
  await page.getByTestId('save-slot').nth(0).click();
  await page.getByTestId('menu-start-app-b').click();
  await expect(page.getByTestId('save-overwrite-confirm')).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem('ds2.campaign.slot.1'))).toBe(saved);
  await page.getByTestId('save-overwrite-cancel').click();
  await page.getByTestId('menu-load').click();
  await expect(page.getByTestId('app-title')).toHaveText('Fixture route A');
  await leaveRunToTitle(page);
  await page.getByTestId('menu-start-app-b').click();
  await page.getByTestId('save-overwrite-confirm').click();
  await expect(page.getByTestId('app-title')).toHaveText('Fixture route B');
  expect(JSON.parse((await page.evaluate(() => localStorage.getItem('ds2.campaign.slot.1')))! ).fixtureId).toBe('app-b');
});

test('storage write failure remains visible after dialogue navigation', async ({ page }) => {
  await page.addInitScript(() => { Storage.prototype.setItem = () => { throw new Error('Quota exceeded'); }; });
  await page.goto('/shell.html?fixtures=dev');
  await page.getByTestId('menu-start-app-a').click();
  await enterCurrentStage(page);
  await expect(page.getByTestId('app-message')).toContainText('Autosave failed for slot 1');
  await page.locator('[data-node-id="app-a.briefing"]').click();
  await expect(page.getByTestId('app-message')).toContainText('Autosave failed');
  await page.getByTestId('dialogue-continue').click();
  await page.getByTestId('dialogue-continue').click();
  await page.getByRole('button', { name: 'Follow the low road' }).click();
  await expect(page.getByTestId('app-message')).toContainText('Quota exceeded');
});

test('corrupt and incompatible slots are identified without rewriting saved bytes', async ({ page }) => {
  await page.goto('/shell.html?fixtures=dev');
  await page.evaluate(() => {
    localStorage.setItem('ds2.campaign.slot.1', '{broken');
    localStorage.setItem('ds2.campaign.slot.2', JSON.stringify({ saveVersion: 999 }));
  });
  await page.reload();
  await expect(page.getByTestId('save-slot').nth(0)).toContainText('invalid');
  await expect(page.getByTestId('menu-load')).toBeDisabled();
  await page.getByTestId('save-slot').nth(1).click();
  await expect(page.getByTestId('save-slot').nth(1)).toContainText('incompatible');
  await expect(page.getByTestId('menu-load')).toBeDisabled();
  expect(await page.evaluate(() => localStorage.getItem('ds2.campaign.slot.1'))).toBe('{broken');
});

test('conflicting replacement and detached confirmation preserve other slot bytes', async ({ page }) => {
  await page.goto('/shell.html?fixtures=dev');
  await page.getByTestId('menu-start-app-a').click();
  await leaveRunToTitle(page);
  await page.getByTestId('menu-start-app-b').click();
  const staleConfirm = await page.getByTestId('save-overwrite-confirm').elementHandle();
  await page.evaluate(() => localStorage.setItem('ds2.campaign.slot.1', 'intervening bytes'));
  await page.getByTestId('save-overwrite-confirm').click();
  await expect(page.getByTestId('app-message')).toHaveText('Save slot changed; cancel and try again');
  await page.getByTestId('save-overwrite-cancel').click();
  await page.getByTestId('save-slot').nth(2).click();
  await page.getByTestId('menu-start-app-b').click();
  await staleConfirm!.evaluate((element) => (element as HTMLElement).click());
  await expect(page.getByTestId('app-title')).toHaveText('Fixture route B');
  await enterCurrentStage(page);
  await page.locator('[data-node-id="app-b.briefing"]').click();
  await page.getByTestId('dialogue-continue').click();
  await page.getByTestId('dialogue-continue').click();
  await page.getByRole('button', { name: 'Walk the tide line' }).click();
  const slots = await page.evaluate(() => [1, 2, 3].map((id) => localStorage.getItem(`ds2.campaign.slot.${id}`)));
  expect(slots[0]).toBe('intervening bytes');
  expect(slots[1]).toBeNull();
  expect(JSON.parse(slots[2]!).campaign.activityCounter).toBe(1);
});

test('pending activity completion cannot navigate or save into a replacement run', async ({ page }) => {
  await page.goto('/shell.html?fixtures=dev');
  await page.getByTestId('menu-start-app-a').click();
  const before = await page.evaluate(() => localStorage.getItem('ds2.campaign.slot.1'));
  await enterCurrentStage(page);
  await page.evaluate(() => {
    (document.querySelector('[data-node-id="app-a.briefing"]') as HTMLElement).click();
    (document.querySelector('[data-testid="app-menu"]') as HTMLElement).click();
  });
  await page.getByTestId('pause-quit').click();
  await expect(page.getByTestId('app-menu-screen')).toBeVisible();
  await page.getByTestId('save-slot').nth(1).click();
  await page.getByTestId('menu-start-app-b').click();
  await expect(page.getByTestId('app-title')).toHaveText('Fixture route B');
  expect(await page.evaluate(() => localStorage.getItem('ds2.campaign.slot.1'))).toBe(before);
  await expect(page.locator('canvas')).toHaveCount(0);
});

test('loaded wounds and exhausted uses survive real battle closure and terminal reload', async ({ page }) => {
  await page.goto('/shell.html?fixtures=dev');
  await page.getByTestId('menu-start-app-a').click();
  await enterCurrentStage(page);
  await page.locator('[data-node-id="app-a.briefing"]').click();
  await page.getByTestId('dialogue-continue').click();
  await page.getByTestId('dialogue-continue').click();
  await page.getByRole('button', { name: 'Follow the low road' }).click();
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
  const before = await page.evaluate(() => localStorage.getItem('ds2.campaign.slot.1'));
  await expect(page.getByTestId('campaign-map')).toHaveAttribute('data-level', 'stage');
  await page.locator('[data-node-id="app-a.skirmish"]').click();
  for (let i = 0; i < 80; i++) {
    const raw = await page.evaluate(() => localStorage.getItem('ds2.campaign.slot.1'));
    if (JSON.parse(raw!).campaign.view.phase === 'defeated') break;
    expect(raw).toBe(before);
    await passTurn(page);
  }
  const raw = await page.evaluate(() => localStorage.getItem('ds2.campaign.slot.1'));
  const saved = JSON.parse(raw!);
  expect(saved.campaign.view.phase).toBe('defeated');
  expect(saved.campaign.view.deaths).toHaveLength(4);
  expect(saved.campaign.activityCounter).toBe(2);
  expect(saved.resources.every((sheet: { hp: number; status: string }) => sheet.hp === 0 && sheet.status === 'dead')).toBe(true);
  await page.reload();
  await page.getByTestId('menu-load').click();
  await expect(page.getByTestId('campaign-map')).toHaveAttribute('data-level', 'stage');
  await expect(page.locator('[data-node-id="app-a.skirmish"]')).toHaveAttribute('data-status', 'failed');
  expect(await page.evaluate(() => localStorage.getItem('ds2.campaign.slot.1'))).toBe(raw);
});
