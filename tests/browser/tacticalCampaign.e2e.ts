import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { enterCurrentStage } from './mapNavigation.js';

const VIEW = { w: 980, h: 600, halfW: 66, halfH: 33, level: 34, originX: 490, originY: 110 };
function projected(cell: { x: number; y: number }, elevation: number) {
  const baseX = VIEW.originX + (cell.x - cell.y) * VIEW.halfW;
  const baseY = VIEW.originY + (cell.x + cell.y) * VIEW.halfH - elevation * VIEW.level;
  return { x: VIEW.originX + (baseX - VIEW.originX) * 1.35, y: 300 + (baseY - 300) * 1.35 };
}
async function clickCell(page: Page, cell: { x: number; y: number }, elevation: number) {
  const box = await page.locator('#board').boundingBox();
  if (!box) throw new Error('Missing board');
  const point = projected(cell, elevation);
  await page.mouse.click(box.x + point.x * (box.width / VIEW.w), box.y + point.y * (box.height / VIEW.h));
}
interface UnitState { readonly id: string; readonly hp: number; readonly cell: { x: number; y: number }; readonly elevation: number }
async function units(page: Page): Promise<UnitState[]> {
  return page.locator('#vitals li').evaluateAll((nodes) => nodes.map((node) => {
    const [x, y] = (node.getAttribute('data-cell') ?? '0,0').split(',').map(Number);
    return { id: node.getAttribute('data-unit') ?? '', hp: Number(node.getAttribute('data-hp')),
      cell: { x: x ?? 0, y: y ?? 0 }, elevation: Number(node.getAttribute('data-elevation')) };
  }));
}
type Settled = 'done' | 'acted' | 'rejected' | 'waiting';
async function settle(page: Page): Promise<Settled> {
  for (let attempt = 0; attempt < 150; attempt++) {
    if (await page.getByTestId('app-result').isVisible()) return 'done';
    const turn = (await page.locator('#turn').textContent()) ?? '';
    if (turn.includes('acted')) return 'acted';
    const message = (await page.locator('.tactical-message').textContent()) ?? '';
    if (message.includes('out of range') || message.includes('invalid')) return 'rejected';
    await page.waitForTimeout(100);
  }
  return 'waiting';
}

test('plays a campaign encounter on the tactical board and closes the stage', async ({ page }) => {
  test.setTimeout(90_000);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()); });
  await page.goto('/shell.html');
  await page.getByTestId('menu-start-app-tactical').click();
  await enterCurrentStage(page);
  await page.locator('[data-node-id="app-tactical.battle"]').click();

  await expect(page.locator('#turn')).toContainText('Squire · move 4/4 · action ready');
  await expect(page.locator('#vitals')).toContainText('Raider: 6/6');

  for (let turn = 0; turn < 16; turn++) {
    if (await page.getByTestId('app-result').isVisible()) break;
    await expect(page.locator('#battle-menu')).toBeVisible({ timeout: 20_000 });
    const target = (await units(page)).find((unit) => unit.id.startsWith('enemy-') && unit.hp > 0);
    expect(target).toBeDefined();
    await page.getByRole('button', { name: 'Action', exact: true }).click();
    await page.getByRole('button', { name: /^Bow/ }).click();
    await clickCell(page, target!.cell, target!.elevation);
    const result = await settle(page);
    if (result === 'done') break;
    await page.getByRole('button', { name: 'Wait', exact: true }).click();
    await expect.poll(async () => (await page.getByTestId('app-result').isVisible())
      || !(await page.locator('#battle-menu').isHidden()), { timeout: 20_000 }).toBe(true);
  }

  await expect(page.getByTestId('app-result')).toBeVisible({ timeout: 20_000 });
  await expect(page.getByTestId('app-result-title')).toHaveText('Campaign complete');
  await expect(page.locator('#board')).toHaveCount(0);
  await page.getByTestId('app-return-map').click();
  await expect(page.getByTestId('map-phase')).toHaveText('Campaign complete');
  expect(errors).toEqual([]);
});
