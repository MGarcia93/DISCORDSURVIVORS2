import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

async function tile(page: Page, cell: { x: number; y: number }) {
  const box = await page.locator('#board').boundingBox();
  if (!box) throw new Error('Missing board');
  const point = await page.evaluate((target) => (window as any).__tacticalProject(target), cell);
  return { x: box.x + point.x, y: box.y + point.y };
}

test('mouse still executes an aimed ability with one click', async ({ page }) => {
  await page.goto('/tactical-battle.html');
  await page.getByRole('button', { name: 'Action', exact: true }).click();
  await page.getByRole('button', { name: /^Bow/ }).click();
  const point = await tile(page, { x: 5, y: 1 });
  await page.mouse.click(point.x, point.y);
  await expect(page.locator('#turn')).toHaveText('Arquera · move 5/5 · acted');
});

test.describe('touch controls', () => {
  test.use({ viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true });

  test("keeps the chosen ability's facts visible while aiming and hides them on cancel", async ({ page }) => {
    await page.goto('/tactical-battle.html');
    const summary = page.locator('#ability-summary');
    await expect(summary).toBeHidden();
    await page.getByRole('button', { name: 'Action', exact: true }).tap();
    await page.getByRole('button', { name: /^Bow/ }).tap();
    await expect(summary).toBeVisible();
    await expect(summary).toContainText('Bow');
    await expect(summary).toContainText('Damage 3 · Range 5');
    await expect(summary).toContainText('Single cell · Enemies');
    await page.getByRole('button', { name: 'Cancel', exact: true }).tap();
    await expect(summary).toBeHidden();
  });

  test('aim previews before explicit confirmation and can be cancelled', async ({ page }) => {
    await page.goto('/tactical-battle.html');
    const units = await page.locator('#vitals').textContent();
    await page.getByRole('button', { name: 'Action', exact: true }).tap();
    await page.getByRole('button', { name: /^Bow/ }).tap();
    const point = await tile(page, { x: 5, y: 1 });
    await page.touchscreen.tap(point.x, point.y);
    await expect(page.getByRole('button', { name: 'Confirm target', exact: true })).toBeVisible();
    await expect(page.locator('#turn')).toHaveText('Arquera · move 5/5 · action ready');
    expect(await page.locator('#vitals').textContent()).toBe(units);
    await page.getByRole('button', { name: 'Cancel', exact: true }).tap();
    await expect(page.getByRole('button', { name: 'Action', exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Action', exact: true }).tap();
    await page.getByRole('button', { name: /^Bow/ }).tap();
    await page.touchscreen.tap(point.x, point.y);
    await page.getByRole('button', { name: 'Confirm target', exact: true }).tap();
    await expect(page.locator('#turn')).toHaveText('Arquera · move 5/5 · acted');
    await expect(page.locator('#log')).toContainText('Arquera → Escupidor');
  });

  test('real touch drag pans, cancellation releases the gesture, and map has a touch exit', async ({ page }) => {
    await page.goto('/tactical-battle.html');
    await expect(page.locator('#turn')).toBeVisible();
    const initial = await tile(page, { x: 0, y: 0 });
    const client = await page.context().newCDPSession(page);
    await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 400, y: 275 }] });
    await client.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 450, y: 305 }] });
    await expect.poll(async () => (await tile(page, { x: 0, y: 0 })).x).toBeCloseTo(initial.x + 50, 0);
    await client.send('Input.dispatchTouchEvent', { type: 'touchCancel', touchPoints: [] });
    await page.getByRole('button', { name: 'Center', exact: true }).tap();
    await page.getByRole('button', { name: /^Move/ }).tap();
    const destination = await tile(page, { x: 2, y: 5 });
    await page.touchscreen.tap(destination.x, destination.y);
    await expect(page.locator('#turn')).toHaveText('Arquera · move 4/5 · action ready');
    await page.getByRole('button', { name: 'Map', exact: true }).tap();
    await expect(page.locator('.tactical-screen')).toHaveClass(/hud-hidden/);
    await page.getByRole('button', { name: 'Return to battle', exact: true }).tap();
    await expect(page.getByRole('button', { name: /^Move/ })).toBeVisible();
    expect(await page.evaluate(() => ({ x: scrollX, y: scrollY }))).toEqual({ x: 0, y: 0 });
  });

  test('a full party log never covers the action menu', async ({ page }) => {
    for (const size of [{ width: 844, height: 390 }, { width: 915, height: 412 }, { width: 740, height: 360 }]) {
      await page.setViewportSize(size);
      await page.goto('/tactical-battle.html');
      await expect(page.locator('#battle-menu')).toBeVisible();
      const layers = await page.evaluate(() => {
        const log = document.querySelector('#log')!;
        for (let index = 0; index < 8; index++) {
          const item = document.createElement('li');
          item.textContent = 'Escupidor → Arquera: 3 damage';
          log.append(item);
        }
        const read = (selector: string) => {
          const node = document.querySelector(selector) as HTMLElement;
          const box = node.getBoundingClientRect();
          return { top: box.top, bottom: box.bottom, left: box.left, right: box.right,
            z: Number(getComputedStyle(node).zIndex) };
        };
        const panel = read('.tactical-panel');
        const menu = read('#battle-menu');
        return { panel, menu, overlap: Math.max(0, Math.min(panel.right, menu.right) - Math.max(panel.left, menu.left))
          * Math.max(0, Math.min(panel.bottom, menu.bottom) - Math.max(panel.top, menu.top)) };
      });
      expect(layers.overlap, `panel covers the menu at ${size.width}x${size.height}`).toBe(0);
      expect(layers.menu.z, `menu stacking at ${size.width}x${size.height}`).toBeGreaterThan(layers.panel.z);
    }
  });
});
