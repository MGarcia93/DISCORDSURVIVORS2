import { expect, test } from '@playwright/test';
import patrol from '../../data/maps/c1/goblin-patrol.json' with { type: 'json' };
import { loadBattleMap } from '../../src/content/battleMap.js';
import { clickTacticalCell, readTacticalUnits } from './tacticalPlay.js';

test('M02 initial patrol deployment permits a real move without changing saved data', async ({ page }, info) => {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(String(error)));
  await page.addInitScript(() => localStorage.setItem('m02-sentinel', 'unchanged'));
  await page.goto('/dev/maps.html?world=c1.goblin-patrol&encounter=c1-s1-patrol&preview=1');
  await expect(page.getByTestId('encounter-roster').locator('li')).toHaveCount(6);
  await page.waitForTimeout(600);
  const storage = await page.evaluate(() => JSON.stringify(localStorage));
  await page.screenshot({ path: info.outputPath('deployment.png'), fullPage: true });

  await page.goto('/dev/story-battle.html?encounter=c1-s1-patrol');
  await expect(page.locator('.tactical-screen')).toHaveAttribute('data-atlas', 'ready');
  const units = await readTacticalUnits(page);
  expect(units).toHaveLength(6);
  await page.screenshot({ path: info.outputPath('initial-enemy-visibility.png'), fullPage: true });
  // The existing projector returns CSS offsets within the canvas, not backing
  // pixels. Scale body/head offsets separately using its actual CSS/backing ratio.
  // Feet alone can remain uncovered while the PARTY/LOG panel hides the head.
  const covered = await page.evaluate(enemies => {
    const canvas = document.querySelector<HTMLCanvasElement>('#board')!;
    const bounds = canvas.getBoundingClientRect();
    // The panel can be pointer-transparent: hit testing alone does not prove
    // visual visibility. Its painted rectangle must also miss every sample.
    const panel = document.querySelector('.tactical-panel')!.getBoundingClientRect();
    const hooks = window as unknown as {
      __tacticalProject: (cell: { x: number; y: number }) => { x: number; y: number };
      __tacticalCamera: () => number;
    };
    const scale = 0.52 * hooks.__tacticalCamera();
    return enemies.flatMap(enemy => {
      const feet = hooks.__tacticalProject(enemy.cell);
      return [40, 90, 140].flatMap(lift => [-24, 0, 24].flatMap(side => {
        const x = bounds.x + feet.x + side * scale * bounds.width / canvas.width;
        const y = bounds.y + feet.y + (4 - lift * scale) * bounds.height / canvas.height;
        const element = document.elementFromPoint(x, y);
        const inPanel = x >= panel.left && x <= panel.right && y >= panel.top && y <= panel.bottom;
        return element === canvas && !inPanel ? [] : [{ id: enemy.id, lift, side,
          covering: inPanel ? 'tactical-panel' : element?.className ?? null }];
      }));
    });
  }, units.filter(u => u.id.startsWith('enemy-')));
  expect(covered, 'Both initial enemy bodies and heads must be clear of the HUD').toEqual([]);
  expect(units.find(u => u.id === 'enemy-1')).toMatchObject({ cell: { x: 9, y: 4 }, elevation: 0 });
  expect(units.find(u => u.id === 'enemy-2')).toMatchObject({ cell: { x: 9, y: 3 }, elevation: 1 });
  expect(units.filter(u => u.id.startsWith('ally-')).map(u => u.cell)).toEqual([
    { x: 3, y: 9 }, { x: 3, y: 8 }, { x: 2, y: 9 }, { x: 4, y: 9 },
  ]);
  await page.screenshot({ path: info.outputPath('battle.png'), fullPage: true });
  await page.getByRole('button', { name: 'Map', exact: true }).click();
  await page.screenshot({ path: info.outputPath('overview.png'), fullPage: true });
  await page.getByRole('button', { name: 'Return to battle', exact: true }).click();
  const active = units.find(u => u.active)!;
  const destination = loadBattleMap(patrol).terrain.tiles.find(t => !t.blocked &&
    Math.abs(t.cell.x - active.cell.x) + Math.abs(t.cell.y - active.cell.y) === 1 &&
    Math.abs(t.elevation - active.elevation) <= 1 &&
    !units.some(u => u.cell.x === t.cell.x && u.cell.y === t.cell.y));
  expect(destination).toBeDefined();
  await page.getByRole('button', { name: /^Move/ }).click();
  await clickTacticalCell(page, destination!.cell);
  await expect(page.locator(`#vitals [data-unit="${active.id}"]`))
    .toHaveAttribute('data-cell', `${destination!.cell.x},${destination!.cell.y}`);
  await page.screenshot({ path: info.outputPath('moved.png'), fullPage: true });
  await page.setViewportSize({ width: 900, height: 800 });
  await page.getByRole('button', { name: 'Map', exact: true }).click();
  await page.screenshot({ path: info.outputPath('narrow-overview.png'), fullPage: true });
  expect(await page.evaluate(() => JSON.stringify(localStorage))).toBe(storage);
  expect(errors).toEqual([]);
});
