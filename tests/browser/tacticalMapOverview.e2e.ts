import { expect, test } from '@playwright/test';

const BACKDROP = [11, 7, 18];

async function corners(page: import('@playwright/test').Page): Promise<number[][]> {
  return page.evaluate(() => {
    const canvas = document.querySelector<HTMLCanvasElement>('#board')!;
    const ctx = canvas.getContext('2d')!;
    return [[2, 2], [canvas.width - 3, 2], [2, canvas.height - 3], [canvas.width - 3, canvas.height - 3]]
      .map(([x, y]) => Array.from(ctx.getImageData(x!, y!, 1, 1).data).slice(0, 3));
  });
}

async function drag(page: import('@playwright/test').Page, dx: number, dy: number): Promise<void> {
  const box = (await page.locator('#board').boundingBox())!;
  const x = box.x + box.width / 2, y = box.y + box.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + dx, y + dy, { steps: 10 });
  await page.mouse.up();
}

function expectPainted(pixels: number[][], label: string): void {
  for (const pixel of pixels) expect(pixel, label).not.toEqual(BACKDROP);
}

test('the Map overview fills the canvas and clamps panning inside the painted map', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/dev/story-battle.html?encounter=c1-s1-patrol');
  await expect(page.locator('.tactical-screen')).toHaveAttribute('data-atlas', 'ready');
  await page.waitForTimeout(300);
  expectPainted(await corners(page), 'combat letterboxed the painted map');
  const battleCamera = await page.evaluate(() => (window as unknown as { __tacticalCamera: () => number }).__tacticalCamera());
  await page.getByRole('button', { name: 'Map', exact: true }).click();
  await page.waitForTimeout(200);
  const mapCamera = await page.evaluate(() => (window as unknown as { __tacticalCamera: () => number }).__tacticalCamera());
  expect(mapCamera).toBeGreaterThan(battleCamera);
  expectPainted(await corners(page), 'overview letterboxed the painted map');
  const before = await page.evaluate(() => (window as unknown as { __tacticalProject: (c: { x: number; y: number }) => { x: number; y: number } }).__tacticalProject({ x: 0, y: 4 }));
  await drag(page, 400, 300);
  const after = await page.evaluate(() => (window as unknown as { __tacticalProject: (c: { x: number; y: number }) => { x: number; y: number } }).__tacticalProject({ x: 0, y: 4 }));
  expect(after.x).toBeGreaterThan(before.x);
  expectPainted(await corners(page), 'panning right revealed the backdrop');
  await drag(page, 4000, 4000);
  expectPainted(await corners(page), 'over-panning right revealed the backdrop');
  await drag(page, -4000, -4000);
  expectPainted(await corners(page), 'over-panning left revealed the backdrop');
});

test('short landscape Map overview covers both edges instead of letterboxing', async ({ page }) => {
  await page.setViewportSize({ width: 844, height: 390 });
  await page.goto('/dev/story-battle.html?encounter=c1-s1-patrol');
  await expect(page.locator('.tactical-screen')).toHaveAttribute('data-atlas', 'ready');
  await page.waitForTimeout(300);
  expectPainted(await corners(page), 'landscape combat letterboxed the painted map');
  await page.getByRole('button', { name: 'Map', exact: true }).click();
  await page.waitForTimeout(200);
  expectPainted(await corners(page), 'landscape overview letterboxed the painted map');
  await drag(page, 0, -3000);
  expectPainted(await corners(page), 'over-panning down revealed the backdrop');
  await drag(page, 0, 3000);
  expectPainted(await corners(page), 'over-panning up revealed the backdrop');
});
