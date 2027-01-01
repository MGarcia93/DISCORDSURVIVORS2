import { expect, test } from '@playwright/test';
import { enterCurrentStage } from './mapNavigation.js';
import { readTacticalUnits, winTacticalBattle } from './tacticalPlay.js';
import type { Page } from '@playwright/test';

async function finishBattle(page: Page) {
  await winTacticalBattle(page);
  await expect(page.getByTestId('app-result-title')).toHaveText('Victory');
  await page.getByTestId('app-return-map').click();
}
const readSave = (page: Page) => page.evaluate(() => localStorage.getItem('ds2.campaign.slot.1'));

test('stage-ending rest confirms full recovery once and next stage reloads recovered', async ({ page }) => {
  await page.goto('/shell.html?fixtures=dev');
  await page.getByTestId('menu-start-app-rest').click();
  await enterCurrentStage(page);
  await page.locator('[data-node-id="app-rest.skirmish"]').click();
  await finishBattle(page);
  const before = await readSave(page);
  const wounded = JSON.parse(before!);
  expect(wounded.resources.some((sheet: { hp: number; maxHp: number }) => sheet.hp < sheet.maxHp)).toBe(true);
  await page.locator('[data-node-id="app-rest.rest"]').click();
  await expect(page.getByTestId('rest-screen')).toBeVisible();
  expect(await readSave(page)).toBe(before);
  const staleConfirm = await page.getByTestId('rest-confirm').elementHandle();
  await page.getByTestId('rest-confirm').click();
  await expect(page.getByTestId('map-stage')).toContainText('Next stage');
  await expect(page.getByTestId('campaign-map')).toHaveAttribute('data-level', 'overview');
  const after = await readSave(page);
  const recovered = JSON.parse(after!);
  expect(recovered.resources.every((sheet: any) => sheet.status === 'dead' || (sheet.hp === sheet.maxHp
    && sheet.uses.every((use: any) => use.remaining === use.maxUses)))).toBe(true);
  expect(recovered.campaign.view.resolutions.filter((resolution: any) => resolution.stepId === 'app-rest.rest')).toHaveLength(1);
  await staleConfirm!.evaluate((element) => (element as HTMLElement).click());
  expect(await readSave(page)).toBe(after);
  await page.reload();
  await page.getByTestId('menu-load').click();
  await expect(page.getByTestId('campaign-map')).toHaveAttribute('data-level', 'stage');
  await expect(page.getByTestId('map-stage')).toContainText('Next stage');
  await expect(page.getByTestId('rest-screen')).toHaveCount(0);
  expect(await readSave(page)).toBe(after);
  await page.locator('[data-node-id="app-rest.next-battle"]').click();
  await expect(page.locator('canvas')).toHaveCount(1);
});

test('cancel and reload before confirmation retain wounded checkpoint and offer rest again', async ({ page }) => {
  await page.goto('/shell.html?fixtures=dev');
  await page.getByTestId('menu-start-app-rest').click();
  await enterCurrentStage(page);
  await page.locator('[data-node-id="app-rest.skirmish"]').click();
  await finishBattle(page);
  const before = await readSave(page);
  await page.locator('[data-node-id="app-rest.rest"]').click();
  const staleConfirm = await page.getByTestId('rest-confirm').elementHandle();
  await page.getByTestId('rest-cancel').click();
  await expect(page.getByTestId('app-menu-screen')).toBeVisible();
  await staleConfirm!.evaluate((element) => (element as HTMLElement).click());
  expect(await readSave(page)).toBe(before);
  await page.getByTestId('menu-load').click();
  await expect(page.getByTestId('campaign-map')).toHaveAttribute('data-level', 'stage');
  await expect(page.locator('[data-node-id="app-rest.rest"]')).toHaveAttribute('data-available', 'true');
  await page.locator('[data-node-id="app-rest.rest"]').click();
  await page.reload();
  await page.getByTestId('menu-load').click();
  await expect(page.getByTestId('campaign-map')).toHaveAttribute('data-level', 'stage');
  expect(await readSave(page)).toBe(before);
  await expect(page.locator('[data-node-id="app-rest.rest"]')).toHaveAttribute('data-available', 'true');
});

test('rest preserves loaded permanent death and recharges spent uses; failed save stays visible', async ({ page }) => {
  await page.goto('/shell.html?fixtures=dev');
  await page.evaluate(() => {
    localStorage.setItem('ds2.campaign.slot.2', 'slot-two');
    localStorage.setItem('ds2.campaign.slot.3', 'slot-three');
  });
  await page.getByTestId('menu-start-app-rest').click();
  await enterCurrentStage(page);
  await page.locator('[data-node-id="app-rest.skirmish"]').click();
  await finishBattle(page);
  await page.evaluate(() => {
    const key = 'ds2.campaign.slot.1';
    const saved = JSON.parse(localStorage.getItem(key)!);
    const dead = saved.resources[0];
    dead.hp = 0; dead.status = 'dead';
    if (!saved.campaign.view.deaths.some((entry: any) => entry.sheetId === dead.sheetId)) {
      saved.campaign.view.deaths.push({ sheetId: dead.sheetId, memberId: dead.memberId });
    }
    for (const sheet of saved.resources) for (const use of sheet.uses) if (use.maxUses !== null) use.remaining = 0;
    localStorage.setItem(key, JSON.stringify(saved));
  });
  await page.reload();
  await page.getByTestId('menu-load').click();
  await expect(page.getByTestId('campaign-map')).toHaveAttribute('data-level', 'stage');
  const before = await readSave(page);
  const dead = JSON.parse(before!).resources[0];
  await page.locator('[data-node-id="app-rest.rest"]').click();
  await expect(page.getByTestId('rest-screen')).toContainText('dead — no recovery');
  await page.getByTestId('rest-confirm').click();
  await expect(page.getByTestId('map-stage')).toContainText('Next stage');
  const saved = JSON.parse((await readSave(page))!);
  expect(saved.resources[0]).toEqual(dead);
  expect(saved.resources.slice(1).every((sheet: any) => sheet.status === 'dead' || (sheet.hp === sheet.maxHp
    && sheet.uses.every((use: any) => use.remaining === use.maxUses)))).toBe(true);

  // Load the same legitimate pre-rest boundary and fail only its next storage write.
  await page.evaluate((raw) => localStorage.setItem('ds2.campaign.slot.1', raw!), before);
  await page.reload();
  await page.getByTestId('menu-load').click();
  await expect(page.getByTestId('campaign-map')).toHaveAttribute('data-level', 'stage');
  await page.evaluate(() => { Storage.prototype.setItem = () => { throw new Error('Quota exceeded'); }; });
  await page.locator('[data-node-id="app-rest.rest"]').click();
  await page.getByTestId('rest-confirm').click();
  await expect(page.getByTestId('map-stage')).toContainText('Next stage');
  await expect(page.getByTestId('app-message')).toContainText('Quota exceeded');
  expect(await readSave(page)).toBe(before);
  expect(await page.evaluate(() => [2, 3].map((id) => localStorage.getItem(`ds2.campaign.slot.${id}`)))).toEqual(['slot-two', 'slot-three']);
  await enterCurrentStage(page);
  await page.locator('[data-node-id="app-rest.next-battle"]').click();
  await expect(page.locator('canvas')).toHaveCount(1);
  const units = await readTacticalUnits(page);
  for (const id of ['ally-2', 'ally-3', 'ally-4']) {
    const unit = units.find((entry) => entry.id === id)!;
    expect(unit.hp).toBe(unit.max);
  }
  await page.reload();
  await page.getByTestId('menu-load').click();
  await expect(page.getByTestId('campaign-map')).toHaveAttribute('data-level', 'stage');
  await expect(page.locator('[data-node-id="app-rest.rest"]')).toHaveAttribute('data-available', 'true');
  expect(await readSave(page)).toBe(before);
});

test('async rest controls allow one pending confirmation and stay inert after disposal', async ({ page }) => {
  await page.goto('/shell.html?fixtures=dev');
  const result = await page.evaluate(async () => {
    const modulePath = '/rest/restScreen.ts';
    const { openRestScreen } = await import(modulePath);
    const root = document.createElement('div');
    document.body.append(root);
    let resolve!: (value: { ok: boolean; message?: string }) => void;
    let calls = 0;
    let cancels = 0;
    const screen = openRestScreen(root, { resources: [], confirm: () => {
      calls++;
      return new Promise((done) => { resolve = done; });
    }, cancel() { cancels++; } });
    const confirm = root.querySelector('[data-testid="rest-confirm"]') as HTMLButtonElement;
    const cancel = root.querySelector('[data-testid="rest-cancel"]') as HTMLButtonElement;
    confirm.click();
    confirm.dispatchEvent(new MouseEvent('click'));
    cancel.dispatchEvent(new MouseEvent('click'));
    const disabled = confirm.disabled && cancel.disabled;
    screen.dispose();
    screen.dispose();
    root.textContent = 'Replacement screen';
    resolve({ ok: false, message: 'Late failure' });
    await Promise.resolve();
    await Promise.resolve();
    confirm.dispatchEvent(new MouseEvent('click'));
    cancel.dispatchEvent(new MouseEvent('click'));
    return { calls, cancels, disabled, text: root.textContent, oldDisabled: confirm.disabled };
  });
  expect(result).toEqual({ calls: 1, cancels: 0, disabled: true, text: 'Replacement screen', oldDisabled: true });
});
