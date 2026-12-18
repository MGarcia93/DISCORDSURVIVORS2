import { expect, test, type Page } from '@playwright/test';
import papafrita from '../../web/assets/sprites/papafrita/map.json' with { type: 'json' };

test.beforeEach(async ({ page }) => {
  await page.addInitScript(({ anchor, frameWidth }) => {
    const draw = CanvasRenderingContext2D.prototype.drawImage;
    CanvasRenderingContext2D.prototype.drawImage = function (...args: any[]) {
      if (args[0] instanceof HTMLImageElement && args[0].src.includes('/sprites/papafrita/sheet.png')) {
        const spriteScale = args[7] / frameWidth;
        (window as any).__manualFeet = { x: args[5] + anchor.x * spriteScale, y: args[6] + anchor.y * spriteScale };
      }
      return (draw as any).apply(this, args);
    };
    localStorage.setItem('manual-walk-sentinel', 'unchanged');
  }, { anchor: papafrita.anchorPixels, frameWidth: papafrita.frameWidth });
});

const feet = (page: Page) => page.evaluate(() => (window as any).__manualFeet);
async function step(page: Page, key: string) {
  await page.keyboard.press(key);
  await page.waitForTimeout(280);
}
async function selectWorld(page: Page, id: string) {
  await page.evaluate((world) => {
    const select = document.querySelector<HTMLSelectElement>('[data-testid="world"]')!;
    select.value = world;
    select.dispatchEvent(new Event('change'));
  }, id);
}

test('existing road preview, WASD, arrows, obstacles and bounds preserve saves', async ({ page }) => {
  await page.goto('/dev/maps.html?world=c1.road-ambush&actor=papafrita');
  await expect(page.getByTestId('encounter-roster').locator('li')).toHaveCount(6);
  const roster = () => page.evaluate(() => document.querySelector('[data-testid="encounter-roster"]')!.textContent);
  const originalRoster = await roster();
  const storage = await page.evaluate(() => JSON.stringify(localStorage));
  for (const key of ['ArrowUp', 'd', 's', 'a']) await step(page, key);
  expect(await roster()).toBe(originalRoster);
  await page.getByTestId('encounter-preview').click();
  await page.waitForTimeout(280);
  await expect.poll(() => feet(page)).toBeTruthy();
  const initial = await feet(page);
  let x = 6, y = 5;
  for (const [key, dx, dy] of [
    ['d', 1, 0], ['w', 0, -1], ['d', 1, 0], ['ArrowRight', 1, 0], ['w', 0, -1],
    ['ArrowRight', 1, 0], ['d', 0, 0], ['d', 0, 0], ['d', 0, 0], ['s', 0, 1], ['a', -1, 0],
  ] as const) {
    await step(page, key); x += dx; y += dy;
    expect(await feet(page), key).toEqual({ x: initial.x + ((x - 6) - (y - 5)) * 64,
      y: initial.y + ((x - 6) + (y - 5)) * 32 });
  }
  expect(await page.evaluate(() => JSON.stringify(localStorage))).toBe(storage);
});

test('rejected wall steps and map changes discard neither placements nor saves', async ({ page }) => {
  await page.goto('/dev/maps.html?world=c1.road-ambush&actor=papafrita&preview=0');
  await expect.poll(() => feet(page)).toBeTruthy();
  const original = await feet(page);
  await page.keyboard.press('d');
  await selectWorld(page, 'dev.climbable-building');
  await page.waitForTimeout(300);
  await expect(page.getByTestId('world-status')).toContainText('(9, 9), height 0');
  const storage = await page.evaluate(() => JSON.stringify(localStorage));
  for (let index = 0; index < 5; index++) await step(page, 'w');
  const onStair = await feet(page);
  for (const key of ['w', 'd']) {
    await step(page, key);
    expect(await feet(page)).toEqual(onStair);
    await expect(page.getByTestId('world-status')).toContainText('(9, 4), height 5');
    expect(await page.evaluate(() => JSON.stringify(localStorage))).toBe(storage);
  }
  await page.keyboard.press('a');
  await selectWorld(page, 'c1.road-ambush');
  await page.waitForTimeout(300);
  expect(await feet(page)).toEqual(original);
});

test('drawing interpolates while the logical movement target stays intact', async ({ page }) => {
  await page.addInitScript(() => {
    let clock = 1000;
    let callbacks: FrameRequestCallback[] = [];
    performance.now = () => clock;
    window.requestAnimationFrame = (callback) => { callbacks.push(callback); return callbacks.length; };
    (window as any).__tickManual = (now: number) => {
      clock = now;
      const current = callbacks; callbacks = [];
      current.forEach((callback) => callback(now));
    };
  });
  await page.goto('/dev/maps.html?world=dev.climbable-building&actor=papafrita&preview=0');
  await page.evaluate(() => (window as any).__tickManual(1000));
  await expect.poll(() => page.evaluate(() => [...document.images].every((image) => image.complete))).toBe(true);
  await page.waitForTimeout(150);
  await page.evaluate(() => (window as any).__tickManual(1000));
  const initial = await feet(page);
  expect(initial).toBeTruthy();
  await page.keyboard.press('w');
  await page.evaluate(() => (window as any).__tickManual(1110));
  expect(await feet(page)).toEqual({ x: initial.x + 32, y: initial.y - 32 });
  await page.keyboard.press('d');
  await page.evaluate(() => (window as any).__tickManual(1220));
  expect(await feet(page)).toEqual({ x: initial.x + 64, y: initial.y - 64 });
  await page.evaluate(() => (window as any).__tickManual(2000));
  expect(await feet(page)).toEqual({ x: initial.x + 64, y: initial.y - 64 });
  await expect(page.getByTestId('world-status')).toContainText('(9, 8), height 1');
});
