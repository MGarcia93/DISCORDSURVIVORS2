import { expect, test } from '@playwright/test';
import map from '../../web/dev/phandalin/map.json' with { type: 'json' };
import negro from '../../web/assets/sprites/negro/map.json' with { type: 'json' };
import jhony from '../../web/assets/sprites/jhony/map.json' with { type: 'json' };
import papasito from '../../web/assets/sprites/papasito/map.json' with { type: 'json' };
import papafrita from '../../web/assets/sprites/papafrita/map.json' with { type: 'json' };

test.beforeEach(async ({ page }) => {
  await page.addInitScript((anchors) => {
    localStorage.setItem('phandalin-sentinel', 'unchanged');
    const original = CanvasRenderingContext2D.prototype.drawImage;
    CanvasRenderingContext2D.prototype.drawImage = function (...args: any[]) {
      const id = args[0] instanceof HTMLImageElement ? args[0].src.match(/\/sprites\/(negro|jhony|papasito|papafrita)\/sheet\.png/)?.[1] : undefined;
      if (id) {
        const anchor = anchors[id as keyof typeof anchors];
        ((window as any).__partyFeet ??= {})[id] = { x: args[5] + anchor.x * 0.72, y: args[6] + anchor.y * 0.72 };
        (window as any).__heroDraws = ((window as any).__heroDraws ?? 0) + 1;
      }
      return (original as any).apply(this, args);
    };
  }, { negro: negro.anchorPixels, jhony: jhony.anchorPixels, papasito: papasito.anchorPixels, papafrita: papafrita.anchorPixels });
});

test('Dev links to the exact town scene and draws the four existing heroes without changing saves', async ({ page }, info) => {
  const errors: string[] = []; page.on('pageerror', (error) => errors.push(String(error)));
  await page.goto('/dev/');
  await page.locator('a.card', { hasText: 'Phandalin V7' }).click();
  await expect(page.getByTestId('phandalin-canvas')).toHaveAttribute('data-ready', 'true');
  await expect(page.getByTestId('phandalin-roster').locator('li')).toHaveCount(4);
  await expect.poll(() => page.evaluate(() => Object.keys((window as any).__partyFeet ?? {}).length)).toBe(4);
  const storage = await page.evaluate(() => JSON.stringify(localStorage));
  for (const id of ['negro', 'jhony', 'papasito', 'papafrita']) {
    const cellId = await page.locator(`[data-hero="${id}"]`).getAttribute('data-cell');
    const cell = map.cells.find((entry) => entry.id === cellId)!;
    const feet = await page.evaluate((hero) => (window as any).__partyFeet[hero], id);
    expect(feet.x).toBeCloseTo(map.canvas.originX + 64 * (cell.x - cell.y));
    expect(feet.y).toBeCloseTo(map.canvas.originY + 32 * (cell.x + cell.y) - 32 * cell.z);
  }
  await page.screenshot({ path: info.outputPath('town-with-cast.png'), fullPage: true });
  await page.getByLabel('Show characters').uncheck();
  await page.waitForTimeout(100);
  const count = await page.evaluate(() => (window as any).__heroDraws);
  const positions = await page.getByTestId('phandalin-roster').textContent();
  await page.getByTestId('phandalin-canvas').focus();
  await page.keyboard.press('ArrowUp'); await page.waitForTimeout(250);
  expect(await page.evaluate(() => (window as any).__heroDraws)).toBe(count);
  expect(await page.getByTestId('phandalin-roster').textContent()).toBe(positions);
  await page.screenshot({ path: info.outputPath('source-only.png'), fullPage: true });
  expect(await page.evaluate(() => JSON.stringify(localStorage))).toBe(storage);
  expect(errors).toEqual([]);
});

test('the selected hero climbs the authored graph, rejects a wall and retains its position when switching heroes', async ({ page }, info) => {
  await page.goto('/dev/phandalin.html');
  await expect(page.getByTestId('phandalin-canvas')).toHaveAttribute('data-ready', 'true');
  const hero = page.locator('[data-hero="papafrita"]');
  const start = (await hero.getAttribute('data-cell'))!;
  const storage = await page.evaluate(() => JSON.stringify(localStorage));
  const queue = [start], previous = new Map<string, string | null>([[start, null]]);
  let target = start;
  for (let i = 0; i < queue.length; i++) {
    const cell = map.cells.find((entry) => entry.id === queue[i])!;
    if (cell.z === 5 && cell.neighbors.length < 4) { target = cell.id; break; }
    for (const next of cell.neighbors) if (!previous.has(next)) { previous.set(next, cell.id); queue.push(next); }
  }
  expect(target).not.toBe(start);
  const route = [target]; while (previous.get(route[0]!)) route.unshift(previous.get(route[0]!)!);
  for (let index = 1; index < route.length; index++) {
    const from = map.cells.find((entry) => entry.id === route[index - 1])!;
    const to = map.cells.find((entry) => entry.id === route[index])!;
    const key = to.x > from.x ? 'd' : to.x < from.x ? 'a' : to.y > from.y ? 's' : 'w';
    await page.keyboard.press(key); await page.waitForTimeout(240);
    await expect(hero).toHaveAttribute('data-cell', to.id);
    const feet = await page.evaluate(() => (window as any).__partyFeet.papafrita);
    expect(feet.x).toBeCloseTo(map.canvas.originX + 64 * (to.x - to.y));
    expect(feet.y).toBeCloseTo(map.canvas.originY + 32 * (to.x + to.y) - 32 * to.z);
  }
  await expect(hero).toHaveAttribute('data-height', '5');
  await page.screenshot({ path: info.outputPath('upper-street.png'), fullPage: true });
  const last = map.cells.find((entry) => entry.id === target)!;
  const blocked = [[1, 0, 'd'], [-1, 0, 'a'], [0, 1, 's'], [0, -1, 'w']].find(([dx, dy]) => !last.neighbors.includes(`${last.x + Number(dx)},${last.y + Number(dy)}`))!;
  await page.keyboard.press(String(blocked[2])); await page.waitForTimeout(250);
  await expect(hero).toHaveAttribute('data-cell', target);
  await page.getByLabel('Walk with').selectOption('negro');
  await expect(hero).toHaveAttribute('data-cell', target);
  const negro = page.locator('[data-hero="negro"]');
  const negroCell = map.cells.find((cell) => cell.id === '5,16')!;
  const next = map.cells.find((cell) => cell.id === negroCell.neighbors.find((id) => id !== '6,16'))!;
  await page.keyboard.press(next.x < negroCell.x ? 'a' : next.x > negroCell.x ? 'd' : next.y < negroCell.y ? 'w' : 's');
  await page.waitForTimeout(240);
  await expect(negro).toHaveAttribute('data-cell', next.id);
  await expect(hero).toHaveAttribute('data-cell', target);
  await page.setViewportSize({ width: 1000, height: 800 });
  await page.screenshot({ path: info.outputPath('town-narrow.png'), fullPage: true });
  await page.getByRole('button', { name: 'Reset preview' }).click();
  await expect(hero).toHaveAttribute('data-cell', start);
  expect(await page.evaluate(() => JSON.stringify(localStorage))).toBe(storage);
});
