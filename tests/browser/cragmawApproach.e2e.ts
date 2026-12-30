import { expect, test } from '@playwright/test';
import papafrita from '../../web/assets/sprites/papafrita/map.json' with { type: 'json' };
import mouth from '../../data/maps/c1/cave-mouth.json' with { type: 'json' };
import { loadBattleMap } from '../../src/content/battleMap.js';
import { clickTacticalCell, readTacticalUnits } from './tacticalPlay.js';

test('Cragmaw extended deployment, real battle and grounded lateral climb reach the high cornice', async ({ page }, info) => {
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(String(e)));
  await page.addInitScript(({ anchor, frameWidth }) => {
    localStorage.setItem('cragmaw-sentinel', 'unchanged');
    const draw = CanvasRenderingContext2D.prototype.drawImage;
    CanvasRenderingContext2D.prototype.drawImage = function (...args: any[]) {
      if (args[0] instanceof HTMLImageElement && args[0].src.includes('/sprites/papafrita/sheet.png')) {
        const spriteScale = args[7] / frameWidth;
        (window as any).__cragmawFeet = { x: args[5] + anchor.x * spriteScale, y: args[6] + anchor.y * spriteScale };
      }
      return (draw as any).apply(this, args);
    };
  }, { anchor: papafrita.anchorPixels, frameWidth: papafrita.frameWidth });
  await page.goto('/dev/maps.html?world=c1.cave-mouth&encounter=c1-s2-guards&preview=1');
  await expect(page.getByTestId('encounter-roster').locator('li')).toHaveCount(7);
  await page.waitForTimeout(600);
  await page.screenshot({ path: info.outputPath('deployment.png'), fullPage: true });
  const storage = await page.evaluate(() => JSON.stringify(localStorage));

  await page.goto('/dev/story-battle.html?encounter=c1-s2-guards');
  await expect(page.locator('.tactical-screen')).toHaveAttribute('data-atlas', 'ready');
  const units = await readTacticalUnits(page), active = units.find(u => u.active)!;
  expect(await page.evaluate(allies => {
    const canvas = document.querySelector<HTMLCanvasElement>('#board')!;
    return allies.every(unit => {
      const point = (window as any).__tacticalProject(unit.cell);
      return point.x > 0 && point.x < canvas.width && point.y > 0 && point.y < canvas.height - 10;
    });
  }, units.filter(unit => unit.id.startsWith('ally-')))).toBe(true);
  const terrain = loadBattleMap(mouth).terrain;
  const destination = terrain.tiles.find(t => !t.blocked &&
    Math.abs(t.cell.x - active.cell.x) + Math.abs(t.cell.y - active.cell.y) === 1 &&
    Math.abs(t.elevation - active.elevation) <= 1 && !units.some(u => u.cell.x === t.cell.x && u.cell.y === t.cell.y));
  expect(destination).toBeDefined();
  await page.screenshot({ path: info.outputPath('battle.png'), fullPage: true });
  await page.getByRole('button', { name: 'Map', exact: true }).click();
  await page.screenshot({ path: info.outputPath('battle-overview.png'), fullPage: true });
  await page.getByRole('button', { name: 'Return to battle', exact: true }).click();
  await page.getByRole('button', { name: /^Mover/ }).click();
  // The fixed battle camera may put the lower approach beneath the HUD. Use
  // the existing public camera controls while choosing a move, not a test hook.
  for (let i = 0; i < 4; i++) await page.keyboard.press('ArrowDown');
  await clickTacticalCell(page, destination!.cell);
  await expect(page.locator(`#vitals [data-unit="${active.id}"]`))
    .toHaveAttribute('data-cell', `${destination!.cell.x},${destination!.cell.y}`);

  await page.goto('/dev/maps.html?world=c1.cave-mouth&actor=papafrita&preview=0');
  await expect.poll(() => page.evaluate(() => (window as any).__cragmawFeet)).toBeTruthy();
  await page.waitForTimeout(400);
  const initial = await page.evaluate(() => (window as any).__cragmawFeet);
  let x = 6, y = 8;
  // The initial status is an instruction, not a live coordinate readout. Assert
  // actual rendered foot positions along both routes instead of depending on it.
  // The 14x17 map centers the manual walker at (6,8), h0. Join the
  // forecourt via the public controls, walk both routes, then return there.
  for (const key of ['s', 's', 'd', 'd', 'w', 'w', 'w', 'a',
    'd', 'd', 's', 's', 's',
    'a', 'a', 'a', 'a', 'w', 'w', 'w', 'd', 'd',
    'a', 'a', 'a', 'a', 'w', 'w', 's', 's', 'd', 'd', 'd', 'd',
    'd', 's', 's', 's', 'a', 'a', 'w', 'w']) {
    x += key === 'd' ? 1 : key === 'a' ? -1 : 0;
    y += key === 's' ? 1 : key === 'w' ? -1 : 0;
    const elevation = terrain.tiles.find(t => t.cell.x === x && t.cell.y === y)!.elevation;
    await page.keyboard.press(key); await page.waitForTimeout(280);
    expect(await page.evaluate(() => (window as any).__cragmawFeet)).toEqual({
      x: initial.x + ((x - 6) - (y - 8)) * 64,
      y: initial.y + ((x - 6) + (y - 8)) * 32 - elevation * 32,
    });
    if (x === 9 && y === 10) await page.screenshot({ path: info.outputPath('lower-approach.png'), fullPage: true });
    if (x === 5 && y === 9) await page.screenshot({ path: info.outputPath('outer-ledge.png'), fullPage: true });
    if (x === 3 && y === 5) await page.screenshot({ path: info.outputPath('high-cornice.png'), fullPage: true });
    if (x === 7 && y === 10) {
      const beforeRock = await page.evaluate(() => (window as any).__cragmawFeet);
      await page.keyboard.press('w'); await page.waitForTimeout(280);
      expect(await page.evaluate(() => (window as any).__cragmawFeet)).toEqual(beforeRock);
    }
  }
  expect({ x, y }).toEqual({ x: 6, y: 8 });
  expect(await page.evaluate(() => (window as any).__cragmawFeet)).toEqual(initial);
  await page.screenshot({ path: info.outputPath('forecourt.png'), fullPage: true });
  await page.setViewportSize({ width: 900, height: 800 });
  await page.screenshot({ path: info.outputPath('narrow.png'), fullPage: true });
  expect(await page.evaluate(() => JSON.stringify(localStorage))).toBe(storage);
  expect(errors).toEqual([]);
});
