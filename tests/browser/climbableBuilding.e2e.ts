import { expect, test } from '@playwright/test';
import papafrita from '../../web/assets/sprites/papafrita/map.json' with { type: 'json' };
import { clickTacticalCell } from './tacticalPlay.js';

test.beforeEach(async ({ page }) => {
  await page.addInitScript(({ anchor }) => {
    const original = CanvasRenderingContext2D.prototype.drawImage;
    CanvasRenderingContext2D.prototype.drawImage = function (...args: any[]) {
      if (args[0] instanceof HTMLImageElement && args[0].src.includes('/climbable-building/building_')) {
        const draws = ((window as any).__buildingDraws ??= {});
        draws[args[0].src.includes('props') ? 'props' : 'terrain'] = true;
      }
      if (args[0] instanceof HTMLImageElement && args[0].src.includes('/sprites/papafrita/sheet.png')) {
        (window as any).__walkerFeet = { x: args[5] + anchor.x * 0.72, y: args[6] + anchor.y * 0.72 };
      }
      return (original as any).apply(this, args);
    };
  }, { anchor: papafrita.anchorPixels });
});

test('the manual walker keeps its target cell after the step animation', async ({ page }) => {
  await page.goto('/dev/maps.html?world=dev.climbable-building&actor=papafrita&preview=0');
  await expect.poll(() => page.evaluate(() => (window as any).__walkerFeet ?? null)).not.toBeNull();
  const before = await page.evaluate(() => (window as any).__walkerFeet);
  await page.keyboard.press('ArrowRight');
  await page.waitForTimeout(350);
  const after = await page.evaluate(() => (window as any).__walkerFeet);
  expect(after.x).toBeCloseTo(before.x + 64);
  expect(after.y).toBeCloseTo(before.y + 32);
});

test('Dev walking climbs, crosses and descends with feet on each actual surface', async ({ page }, info) => {
  await page.goto('/dev/maps.html?world=dev.climbable-building&actor=papafrita&preview=0');
  await expect(page.getByTestId('play-climbable-building')).toHaveAttribute('href', '/tactical-battle.html?scene=climbable-building');
  await expect(page.getByTestId('world-status')).toContainText('(9, 9), height 0');
  const route = [
    ['ArrowUp', 9, 8, 1], ['ArrowUp', 9, 7, 2], ['ArrowUp', 9, 6, 3],
    ['ArrowUp', 9, 5, 4], ['ArrowUp', 9, 4, 5], ['ArrowLeft', 8, 4, 6],
    ['ArrowLeft', 7, 4, 6], ['ArrowLeft', 6, 4, 6], ['ArrowLeft', 5, 4, 6],
    ['ArrowLeft', 4, 4, 6], ['ArrowDown', 4, 5, 6], ['ArrowLeft', 3, 5, 6],
    ['ArrowDown', 3, 6, 5], ['ArrowDown', 3, 7, 4], ['ArrowDown', 3, 8, 3],
    ['ArrowDown', 3, 9, 2], ['ArrowDown', 3, 10, 1], ['ArrowLeft', 2, 10, 0],
  ] as const;
  for (const [key, x, y, height] of route) {
    await page.keyboard.press(key);
    await page.waitForTimeout(260);
    await expect(page.getByTestId('world-status')).toContainText(`(${x}, ${y}), height ${height}`);
    const actual = await page.evaluate(() => ({ feet: (window as any).__walkerFeet,
      width: document.querySelector('canvas')!.width }));
    expect(actual.feet.x).toBeCloseTo(actual.width / 2 + (x - y) * 64);
    expect(actual.feet.y).toBeCloseTo(140 + (x + y) * 32 - height * 32);
    if (x === 5 && y === 4) await page.screenshot({ path: info.outputPath('on-rooftop.png'), fullPage: true });
    if ((x === 9 && y === 6) || (x === 3 && y === 8)) {
      await expect.poll(() => page.evaluate(() => (window as any).__buildingDraws))
        .toEqual({ terrain: true, props: true });
      await page.screenshot({ path: info.outputPath(x === 9 ? 'east-stairs.png' : 'west-stairs.png'), fullPage: true });
    }
  }
  await page.screenshot({ path: info.outputPath('after-descent.png'), fullPage: true });
});

test('the linked rooftop battle is 4v2 and ordinary demo routes stay 2v2', async ({ page }, info) => {
  await page.goto('/dev/maps.html?world=dev.climbable-building');
  await expect(page.getByTestId('encounter-roster').locator('li')).toHaveCount(6);
  await page.getByTestId('play-climbable-building').click();
  await expect(page.locator('.tactical-screen')).toHaveAttribute('data-atlas', 'ready');
  await expect(page.locator('#vitals [data-unit]')).toHaveCount(6);
  await expect(page.locator('#vitals [data-unit="enemy-1"]')).toHaveAttribute('data-elevation', '6');
  await page.screenshot({ path: info.outputPath('rooftop-battle-4v2.png') });
  await expect(page.locator('#turn')).toContainText('Johnny');
  await page.getByRole('button', { name: /^Move/ }).click();
  await clickTacticalCell(page, { x: 9, y: 5 });
  await expect(page.locator('#vitals [data-unit="ally-4"]')).toHaveAttribute('data-cell', '9,5');
  await expect(page.locator('#vitals [data-unit="ally-4"]')).toHaveAttribute('data-elevation', '4');
  await page.screenshot({ path: info.outputPath('battle-on-stairs.png') });
  await page.setViewportSize({ width: 1000, height: 800 });
  await expect(page.locator('.tactical-screen')).toHaveAttribute('data-atlas', 'ready');
  await page.screenshot({ path: info.outputPath('battle-narrow.png') });
  await page.getByRole('button', { name: 'Map', exact: true }).click();
  await page.screenshot({ path: info.outputPath('battle-narrow-overview.png') });
  for (const url of ['/tactical-battle.html', '/tactical-battle.html?scene=forest']) {
    await page.goto(url);
    await expect(page.locator('#vitals [data-unit]')).toHaveCount(4);
  }
});
