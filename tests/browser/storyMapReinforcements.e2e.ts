import { expect, test } from '@playwright/test';
import trail from '../../data/maps/c1/cragmaw-reinforcements.json' with { type: 'json' };
import forest from '../../web/assets/tilesets/forest/forest_props_v3.json' with { type: 'json' };
import { loadBattleMap } from '../../src/content/battleMap.js';
import { clickTacticalCell, readTacticalUnits } from './tacticalPlay.js';

test('M03 initial enemies remain visible and the uphill trail permits a real move without save changes', async ({ page }, info) => {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(String(error)));
  await page.addInitScript(() => localStorage.setItem('m03-sentinel', 'unchanged'));
  await page.goto('/dev/maps.html?world=c1.cragmaw-reinforcements&encounter=c1-s1-reinforcements&preview=1');
  await expect(page.getByTestId('encounter-roster').locator('li')).toHaveCount(6);
  await page.waitForTimeout(600);
  const storage = await page.evaluate(() => JSON.stringify(localStorage));
  await page.screenshot({ path: info.outputPath('deployment.png'), fullPage: true });
  await page.goto('/dev/story-battle.html?encounter=c1-s1-reinforcements');
  await expect(page.locator('.tactical-screen')).toHaveAttribute('data-atlas', 'ready');
  const units = await readTacticalUnits(page);
  expect(units).toHaveLength(6);
  await page.screenshot({ path: info.outputPath('initial-enemy-visibility.png'), fullPage: true });
  const trees = trail.props.filter(p => p.sprite.startsWith('tree')).map(p => ({ ...p,
    frame: forest.frames[p.sprite as keyof typeof forest.frames],
  }));
  const covered = await page.evaluate(({ enemies, trees }) => {
    const canvas = document.querySelector<HTMLCanvasElement>('#board')!;
    const bounds = canvas.getBoundingClientRect();
    const panel = document.querySelector('.tactical-panel')!.getBoundingClientRect();
    const hooks = window as unknown as {
      __tacticalProject: (cell: { x: number; y: number }) => { x: number; y: number };
      __tacticalCamera: () => number;
    };
    const camera = hooks.__tacticalCamera(), scale = 0.52 * camera;
    const sx = bounds.width / canvas.width, sy = bounds.height / canvas.height;
    return enemies.flatMap(enemy => {
      const feet = hooks.__tacticalProject(enemy.cell);
      return [40, 90, 140].flatMap(lift => [-24, 0, 24].flatMap(side => {
        const x = bounds.x + feet.x + side * scale * sx;
        const y = bounds.y + feet.y + (4 - lift * scale) * sy;
        const inPanel = x >= panel.left && x <= panel.right && y >= panel.top && y <= panel.bottom;
        const canopy = trees.some(tree => {
          const base = hooks.__tacticalProject(tree.cell), f = tree.frame;
          const left = bounds.x + base.x + (f.contentBounds.x - f.anchor.x) * camera * sx;
          const top = bounds.y + base.y + (f.contentBounds.y - f.anchor.y) * camera * sy;
          return x >= left && x <= left + f.contentBounds.w * camera * sx &&
            y >= top && y <= top + f.contentBounds.h * camera * sy;
        });
        return document.elementFromPoint(x, y) === canvas && !inPanel && !canopy ? [] : [{ id: enemy.id, lift, side, inPanel, canopy }];
      }));
    });
  }, { enemies: units.filter(u => u.id.startsWith('enemy-')), trees });
  expect(covered, 'Initial enemy heads and bodies must clear HUD rectangles and tree canopies').toEqual([]);
  expect(units.find(u => u.id === 'enemy-1')).toMatchObject({ cell: { x: 5, y: 5 }, elevation: 1 });
  await page.screenshot({ path: info.outputPath('battle.png'), fullPage: true });
  await page.getByRole('button', { name: 'Map', exact: true }).click();
  await page.screenshot({ path: info.outputPath('overview.png'), fullPage: true });
  await page.getByRole('button', { name: 'Return to battle', exact: true }).click();
  const active = units.find(u => u.active)!;
  const destination = loadBattleMap(trail).terrain.tiles.find(t => !t.blocked &&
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
