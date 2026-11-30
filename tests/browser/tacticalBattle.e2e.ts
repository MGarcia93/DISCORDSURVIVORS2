import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

const VIEW = { w: 980, h: 600, halfW: 66, halfH: 33, level: 34, originX: 490, originY: 110 };
function projected(cell: { x: number; y: number }, elevation: number) {
  const baseX = VIEW.originX + (cell.x - cell.y) * VIEW.halfW;
  const baseY = VIEW.originY + (cell.x + cell.y) * VIEW.halfH - elevation * VIEW.level;
  return { x: VIEW.originX + (baseX - VIEW.originX) * 1.35, y: 300 + (baseY - 300) * 1.35 };
}
async function clickCell(page: Page, cell: { x: number; y: number }, elevation = 0) {
  const box = await page.locator('#board').boundingBox();
  if (!box) throw new Error('Missing board');
  const point = projected(cell, elevation);
  await page.mouse.click(box.x + point.x * (box.width / VIEW.w), box.y + point.y * (box.height / VIEW.h));
}
async function action(page: Page, name: RegExp) {
  await page.getByRole('button', { name }).first().click();
}

test('plays a tactical turn on the real domain: move, area attack and enemy reply', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()); });
  await page.goto('/tactical-battle.html');

  await expect(page.locator('#turn')).toHaveText('Arquera · move 5/5 · action ready');
  await expect(page.locator('#vitals')).toContainText('Maga: 24/24');
  await page.getByRole('button', { name: /^Move/ }).click();
  await clickCell(page, { x: 2, y: 5 });
  await expect(page.locator('#turn')).toHaveText('Arquera · move 4/5 · action ready');

  await page.getByRole('button', { name: 'Action', exact: true }).click();
  await action(page, /^Bow/);
  await clickCell(page, { x: 5, y: 1 });
  await expect(page.locator('#turn')).toHaveText('Arquera · move 4/5 · acted');
  await expect(page.locator('#log')).toContainText('Arquera → Escupidor');

  await page.getByRole('button', { name: 'Wait', exact: true }).click();
  await expect(page.locator('#turn')).toHaveText('Maga · move 4/4 · action ready');

  await page.getByRole('button', { name: /^Move/ }).click();
  await clickCell(page, { x: 2, y: 4 }, 1);
  await expect(page.locator('#turn')).toContainText('Maga · move 1/4');
  await page.getByRole('button', { name: 'Action', exact: true }).click();
  await action(page, /^Fireball/);
  await clickCell(page, { x: 4, y: 0 }, 1);
  await expect(page.locator('#turn')).toHaveText('Maga · move 1/4 · acted');
  await expect(page.locator('#log')).toContainText('Maga → Bruto');

  await page.getByRole('button', { name: 'Wait', exact: true }).click();
  await expect(page.locator('#log')).toContainText('Escupidor', { timeout: 15000 });
  await expect(page.locator('#log')).toContainText('used spit', { timeout: 15000 });
  await expect(page.locator('#turn')).toHaveText(/Arquera · move 5\/5 · action ready/, { timeout: 15000 });

  expect(errors).toEqual([]);
});

test('opens battle actions from the translucent side menu with nested items', async ({ page }) => {
  await page.goto('/tactical-battle.html');
  await expect(page.locator('#battle-menu')).toBeVisible();
  await expect(page.locator('#menu-head')).toHaveText('Menu');
  await expect(page.locator('#unit-card')).toContainText('Arquera');
  await expect(page.locator('#unit-card')).toContainText('20/20');
  await expect(page.getByRole('button', { name: /^Move/ })).toBeVisible();
  await page.getByRole('button', { name: 'Action', exact: true }).click();
  await expect(page.getByRole('button', { name: /^Bow/ })).toBeVisible();
  await page.getByRole('button', { name: /^Items/ }).click();
  await expect(page.getByRole('button', { name: /^Potion/ })).toBeVisible();
  await page.getByRole('button', { name: 'Back', exact: true }).click();
  await page.getByRole('button', { name: 'Back', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Wait', exact: true })).toBeVisible();
});

test('restarts a finished or in-progress battle without leaking state', async ({ page }) => {
  await page.goto('/tactical-battle.html');
  await expect(page.locator('#turn')).toHaveText('Arquera · move 5/5 · action ready');
  await page.getByRole('button', { name: /^Move/ }).click();
  await clickCell(page, { x: 2, y: 5 });
  await expect(page.locator('#turn')).toHaveText('Arquera · move 4/5 · action ready');
  await page.getByRole('button', { name: 'Restart', exact: true }).click();
  await expect(page.locator('#turn')).toHaveText('Arquera · move 5/5 · action ready');
  await expect(page.locator('#vitals')).toContainText('Bruto: 26/26');
  await expect(page.locator('#log')).not.toContainText('damage');
});
