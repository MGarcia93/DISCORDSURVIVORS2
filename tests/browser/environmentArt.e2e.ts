import { expect, test } from '@playwright/test';

test('new scenery is drawn with the unchanged cast at battle-relative scale in both orientations', async ({ page }, info) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(String(error)));
  await page.addInitScript(() => {
    localStorage.setItem('expansion-art-sentinel', 'unchanged');
    const draw = CanvasRenderingContext2D.prototype.drawImage;
    CanvasRenderingContext2D.prototype.drawImage = function (...args: any[]) {
      const src = args[0] instanceof HTMLImageElement ? args[0].src : '';
      if (this.canvas instanceof HTMLCanvasElement && this.canvas.dataset.scene &&
        (src.includes('expansion_props.png') || src.includes('/sprites/'))) {
        ((window as any).__artDraws ??= []).push({ src, args: args.slice(1) });
      }
      return (draw as any).apply(this, args);
    };
  });
  await page.goto('/dev/environment-art.html');
  await expect(page.locator('canvas[data-ready="true"]')).toHaveCount(3);
  const initial = await page.evaluate(() => JSON.stringify(localStorage));
  for (const direction of ['x', 'y']) {
    await page.getByLabel('Orientation', { exact: true }).selectOption(direction);
    for (const camera of ['1.1', '1.32', '1']) {
      await page.getByLabel('Camera zoom').selectOption(camera);
      for (const canvas of await page.locator('canvas').all()) {
        const actors = JSON.parse((await canvas.getAttribute('data-actors'))!);
        const ground = JSON.parse((await canvas.getAttribute('data-ground-cells'))!);
        expect(actors.map((a: any) => a.id)).toEqual(['negro', 'jhony', 'papasito', 'papafrita']);
        for (const actor of actors) {
          expect(actor.scale).toBeCloseTo(0.52 * Number(camera));
          expect(ground).toContain(actor.cell);
        }
        const frames = JSON.parse((await canvas.getAttribute('data-frames'))!);
        for (const frame of frames) {
          expect(frame.x).toBeGreaterThanOrEqual(0); expect(frame.y).toBeGreaterThanOrEqual(0);
          expect(frame.x + frame.w).toBeLessThanOrEqual(1080); expect(frame.y + frame.h).toBeLessThanOrEqual(560);
        }
      }
    }
    await page.getByLabel('Camera zoom').selectOption('1.1');
    for (const scene of ['wheel', 'bunks', 'bridge']) {
      await page.locator(`canvas[data-scene="${scene}"]`).screenshot({ path: info.outputPath(`${scene}-${direction}.png`) });
    }
  }
  const draws = await page.evaluate(() => (window as any).__artDraws as { src: string; args: number[] }[]);
  expect(new Set(draws.filter(d => d.src.includes('expansion_props.png')).map(d => `${d.args[0]},${d.args[1]}`)).size).toBe(9);
  expect(new Set(draws.filter(d => d.src.includes('/sprites/')).map(d => d.src)).size).toBe(4);
  for (const d of draws.filter(d => d.src.includes('/sprites/'))) {
    expect([0.52, 0.572, 0.6864].some(s => Math.abs(d.args[6]! / d.args[2]! - s) < 0.00001)).toBe(true);
  }
  const bridge = page.locator('canvas[data-scene="bridge"]');
  expect(JSON.parse((await bridge.getAttribute('data-deck-cells'))!)).toHaveLength(8);
  await page.getByLabel('Show anchors and authoring footprints').check();
  await page.screenshot({ path: info.outputPath('guides.png'), fullPage: true });
  await page.setViewportSize({ width: 900, height: 800 });
  await expect(page.getByLabel('Orientation', { exact: true })).toBeVisible();
  expect(await bridge.evaluate(c => c.getBoundingClientRect().width)).toBe(1080);
  expect(await page.evaluate(() => JSON.stringify(localStorage))).toBe(initial);
  expect(errors).toEqual([]);
});
