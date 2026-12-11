import { expect, test } from '@playwright/test';
import architecture from '../../web/assets/tilesets/architecture/ds2_architecture.json' with { type: 'json' };
import patrol from '../../data/maps/c1/goblin-patrol.json' with { type: 'json' };
import { loadBattleMap } from '../../src/content/battleMap.js';
import { clickTacticalCell, readTacticalUnits } from './tacticalPlay.js';

const chapter = [
  ['c1.goblin-patrol', 'c1-s1-patrol'], ['c1.cragmaw-reinforcements', 'c1-s1-reinforcements'],
  ['c1.trail-bend', 'c1-s2-sentinels'], ['c1.root-clearing', 'c1-s2-wolves'],
  ['c1.wide-path', 'c1-s2-patrol'], ['c1.cave-mouth', 'c1-s2-guards'],
  ['c1.cave-interior', 'c1-s3-interior-guards'], ['c1.sildar-chamber', 'c1-s3-sildar-guards'],
  ['c1.klarg-chamber', 'c1-s3-klarg'],
] as const;

for (const [map, encounter] of chapter) test(`${encounter} previews its real deployment on the authored landscape`, async ({ page }, info) => {
  const errors: string[] = []; page.on('pageerror', error => errors.push(String(error)));
  await page.addInitScript(() => localStorage.setItem('story-landscape-sentinel', 'unchanged'));
  await page.goto(`/dev/maps.html?world=${map}&encounter=${encounter}&preview=1`);
  await expect(page.getByTestId('world')).toHaveValue(map);
  await expect(page.getByTestId('encounter-preview')).toBeChecked();
  await expect(page.getByTestId('encounter-roster')).toContainText('Ally:');
  const storage = await page.evaluate(() => JSON.stringify(localStorage));
  await page.waitForTimeout(500);
  await page.screenshot({ path: info.outputPath(`${map}.png`), fullPage: true });
  await page.setViewportSize({ width: 1000, height: 800 });
  await page.screenshot({ path: info.outputPath(`${map}-narrow.png`), fullPage: true });
  expect(await page.evaluate(() => JSON.stringify(localStorage))).toBe(storage);
  expect(errors).toEqual([]);
});

test('the same authored encounter opens in the real battle renderer without campaign saves', async ({ page }, info) => {
  const errors: string[] = []; page.on('pageerror', error => errors.push(String(error)));
  await page.addInitScript(() => localStorage.setItem('story-battle-sentinel', 'unchanged'));
  await page.goto('/dev/story-battle.html?encounter=c1-s1-patrol');
  await expect(page.locator('body')).toHaveAttribute('data-encounter', 'c1-s1-patrol');
  await expect(page.locator('.tactical-screen')).toHaveAttribute('data-atlas', 'ready');
  await expect(page.locator('#board')).toBeVisible();
  await expect(page.getByRole('button', { name: /^Move/ })).toBeVisible();
  const storage = await page.evaluate(() => JSON.stringify(localStorage));
  const units = await readTacticalUnits(page), active = units.find(u => u.active)!;
  const map = loadBattleMap(patrol);
  const destination = map.terrain.tiles.find(t => !t.blocked &&
    Math.abs(t.cell.x - active.cell.x) + Math.abs(t.cell.y - active.cell.y) === 1 &&
    Math.abs(t.elevation - active.elevation) <= 1 && !units.some(u => u.cell.x === t.cell.x && u.cell.y === t.cell.y));
  expect(destination).toBeDefined();
  await page.getByRole('button', { name: /^Move/ }).click();
  await clickTacticalCell(page, destination!.cell);
  await expect(page.locator(`#vitals [data-unit="${active.id}"]`)).toHaveAttribute('data-cell', `${destination!.cell.x},${destination!.cell.y}`);
  await page.screenshot({ path: info.outputPath('patrol-battle-movement.png'), fullPage: true });
  expect(await page.evaluate(() => JSON.stringify(localStorage))).toBe(storage);
  expect(errors).toEqual([]);
});

test('the Cragmaw approach shows the cave entrance and enclosing rock architecture', async ({ page }, info) => {
  await page.addInitScript(() => {
    const original = CanvasRenderingContext2D.prototype.drawImage;
    const clear = CanvasRenderingContext2D.prototype.clearRect;
    const store = window as any;
    CanvasRenderingContext2D.prototype.clearRect = function (...args) {
      store.__storyArchitecture = [];
      return clear.apply(this, args);
    };
    CanvasRenderingContext2D.prototype.drawImage = function (...args: any[]) {
      if (args[0] instanceof HTMLImageElement && args[0].src.includes('ds2_architecture.png')) {
        (store.__storyArchitecture ??= []).push(args.slice(1, 5));
      }
      return (original as any).apply(this, args);
    };
  });
  await page.goto('/dev/maps.html?world=c1.cave-mouth');
  const mouth = architecture.frames.forest_cave_cave_mouth.frame;
  await expect.poll(() => page.evaluate(() => (window as any).__storyArchitecture ?? []))
    .toContainEqual([mouth.x, mouth.y, mouth.w, mouth.h]);
  await page.screenshot({ path: info.outputPath('cragmaw-cave-approach.png'), fullPage: true });
});
