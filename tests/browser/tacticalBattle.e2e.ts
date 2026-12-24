import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

async function clickCell(page: Page, cell: { x: number; y: number }, _elevation = 0) {
  const box = await page.locator('#board').boundingBox();
  if (!box) throw new Error('Missing board');
  const point = await page.evaluate((target) => (window as any).__tacticalProject(target), cell);
  await page.mouse.click(box.x + point.x, box.y + point.y);
}
async function action(page: Page, name: RegExp) {
  await page.getByRole('button', { name }).first().click();
}

test('projects the board at the forest tileset dimensions', async ({ page }) => {
  await page.goto('/tactical-battle.html');
  await expect(page.locator('#turn')).toBeVisible();
  const geometry = await page.evaluate(() => {
    const canvas = document.querySelector<HTMLCanvasElement>('#board')!;
    const bounds = canvas.getBoundingClientRect();
    const project = (window as any).__tacticalProject;
    const origin = project({ x: -1, y: -1 });
    const next = project({ x: 0, y: -1 });
    const elevated = [...document.querySelectorAll<HTMLElement>('#vitals li')]
      .find((node) => Number(node.dataset.elevation) > 0)!;
    const [x, y] = elevated.dataset.cell!.split(',').map(Number);
    const point = project({ x, y });
    const zoom = (window as any).__tacticalCamera() as number;
    return {
      halfWidth: (next.x - origin.x) * canvas.width / bounds.width / zoom,
      halfHeight: (next.y - origin.y) * canvas.height / bounds.height / zoom,
      elevationStep: (((x! + y! + 2) * 32) -
        (point.y - origin.y) * canvas.height / bounds.height / zoom) / Number(elevated.dataset.elevation),
    };
  });
  expect(geometry.halfWidth).toBeCloseTo(64);
  expect(geometry.halfHeight).toBeCloseTo(32);
  expect(geometry.elevationStep).toBeCloseTo(32);
});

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

test('previews an action on hover with its authored facts and its reach', async ({ page }) => {
  await page.goto('/tactical-battle.html');
  await page.getByRole('button', { name: 'Action', exact: true }).click();
  const info = page.locator('#ability-info');
  await expect(info).toBeHidden();

  const bow = page.getByRole('button', { name: /^Bow/ });
  await bow.hover();
  await expect(info).toBeVisible();
  await expect(info).toContainText('Bow');
  await expect(info).toContainText('Damage 3 · Range 5');
  await expect(info).toContainText('Single cell · Enemies');
  await expect(info).toContainText('Unlimited uses');
  await expect(info).toHaveAttribute('data-cells', /^[1-9]\d*$/);

  await page.getByRole('button', { name: /^Heal/ }).hover();
  await expect(info).toContainText('Heal 5 · Range 3');
  await expect(info).toContainText('2 uses left');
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
  await expect(page.getByRole('button', { name: /^Healing potion/ })).toBeVisible();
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
