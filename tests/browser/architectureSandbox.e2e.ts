import { expect, test } from '@playwright/test';

test('sandbox includes the complete architecture frame', async ({ page }, info) => {
  const fixture = {
    schemaVersion: 1, id: 'c1.route-probe', tileset: 'forest',
    rows: Array(7).fill('.......'),
    legend: { '.': { material: 'grass', elevation: 0, blocked: false, blocksSight: false } },
    props: [{ cell: { x: 2, y: 2 }, sprite: 'castle_gatehouse_open', atlas: 'architecture' }],
  };
  await page.route('**/data/maps/c1/road-ambush.json*', route => route.fulfill({
    contentType: 'application/javascript', body: `export default ${JSON.stringify(fixture)};`,
  }));
  await page.addInitScript(() => {
    const original = CanvasRenderingContext2D.prototype.drawImage;
    CanvasRenderingContext2D.prototype.drawImage = function (...args: any[]) {
      if (args[0] instanceof HTMLImageElement && args[0].src.includes('ds2_architecture.png')) {
        (window as any).__architectureBounds = {
          x: args[5], y: args[6], w: args[7], h: args[8],
          canvasW: this.canvas.width, canvasH: this.canvas.height,
        };
      }
      return (original as any).apply(this, args);
    };
  });
  await page.goto('/dev/maps.html?world=c1.route-probe');
  await expect.poll(() => page.evaluate(() => (window as any).__architectureBounds ?? null)).not.toBeNull();
  const bounds = await page.evaluate(() => (window as any).__architectureBounds);
  await page.screenshot({ path: info.outputPath('architecture-bounds.png') });
  expect(bounds.x).toBeGreaterThanOrEqual(0);
  expect(bounds.y).toBeGreaterThanOrEqual(0);
  expect(bounds.x + bounds.w).toBeLessThanOrEqual(bounds.canvasW);
  expect(bounds.y + bounds.h).toBeLessThanOrEqual(bounds.canvasH);
});
