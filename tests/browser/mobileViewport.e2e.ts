import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

async function canvasScale(page: Page) {
  return page.locator('#board').evaluate((canvas: HTMLCanvasElement) => {
    const box = canvas.getBoundingClientRect();
    return { x: box.width / canvas.width, y: box.height / canvas.height };
  });
}

test('desktop canvas keeps its aspect after resize without resetting the turn', async ({ page }, info) => {
  await page.goto('/tactical-battle.html');
  await expect(page.locator('#turn')).toHaveText('Arquera · move 5/5 · action ready');
  await page.getByRole('button', { name: /^Move/ }).click();
  await page.setViewportSize({ width: 1100, height: 650 });
  await page.screenshot({ path: info.outputPath('desktop-resize.png') });
  await expect.poll(async () => {
    const scale = await canvasScale(page);
    return Math.abs(scale.x / scale.y - 1);
  }).toBeLessThan(0.003);
  await expect(page.locator('.tactical-message')).toContainText('Movement can continue after acting.');
  await expect(page.locator('#turn')).toHaveText('Arquera · move 5/5 · action ready');
});

test.describe('portable frame', () => {
  test.use({ viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true });

  test('shares a uniform logical frame across existing screens', async ({ page }, info) => {
    for (const route of ['/', '/map.html', '/dialogue.html', '/tactical-battle.html']) {
      await page.goto(route);
      await page.screenshot({ path: info.outputPath(`landscape-${route.replace(/\W/g, '') || 'menu'}.png`) });
      const frame = page.locator('.game-frame');
      await expect(frame).toHaveAttribute('data-portable', 'true');
      const geometry = await frame.evaluate((node: HTMLElement) => {
        const box = node.getBoundingClientRect();
        return { width: node.clientWidth, height: node.clientHeight,
          ratio: box.width / box.height, x: box.x, y: box.y, right: box.right, bottom: box.bottom,
          scrollX: document.documentElement.scrollWidth - innerWidth,
          scrollY: document.documentElement.scrollHeight - innerHeight };
      });
      expect(geometry.width).toBe(1280);
      expect(geometry.height).toBe(720);
      expect(geometry.ratio).toBeCloseTo(16 / 9, 2);
      expect(geometry.x).toBeGreaterThanOrEqual(0);
      expect(geometry.y).toBeGreaterThanOrEqual(0);
      expect(geometry.right).toBeLessThanOrEqual(845);
      expect(geometry.bottom).toBeLessThanOrEqual(391);
      expect(geometry.scrollX).toBeLessThanOrEqual(0);
      expect(geometry.scrollY).toBeLessThanOrEqual(0);
      if (route === '/') await expect(page.getByTestId('menu-start-app-a')).toBeInViewport();
      if (route === '/dialogue.html') await expect(page.getByTestId('dialogue-continue')).toBeInViewport();
      if (route === '/tactical-battle.html') {
        const scale = await canvasScale(page);
        expect(scale.x / scale.y).toBeCloseTo(1, 2);
        await expect(page.getByRole('button', { name: /^Move/ })).toBeInViewport();
      }
    }
  });

  test('rotation preserves the board and touch selection matches a visible tile', async ({ page }) => {
    await page.goto('/tactical-battle.html');
    await expect(page.locator('#turn')).toHaveText('Arquera · move 5/5 · action ready');
    const before = await page.locator('#vitals').textContent();
    await page.locator('#board').evaluate((node) => { node.setAttribute('data-mount-marker', 'same-board'); });
    await page.getByRole('button', { name: /^Move/ }).tap();
    await page.setViewportSize({ width: 390, height: 844 });
    await expect(page.getByTestId('rotate-device')).toBeVisible();
    await expect(page.locator('.game-frame')).toHaveAttribute('inert', '');
    await page.setViewportSize({ width: 844, height: 390 });
    await expect(page.getByTestId('rotate-device')).toBeHidden();
    await expect(page.locator('#board')).toHaveAttribute('data-mount-marker', 'same-board');
    expect(await page.locator('#vitals').textContent()).toBe(before);
    const box = await page.locator('#board').boundingBox();
    if (!box) throw new Error('Missing tactical board');
    // Measure off-board diamond steps, then calculate the destination independently of hit testing.
    // This also keeps the viewport regression independent of unrelated tile-art dimensions.
    const geometry = await page.evaluate(() => {
      const project = (window as any).__tacticalProject;
      return { origin: project({ x: -1, y: -1 }), next: project({ x: 0, y: -1 }) };
    });
    const target = { x: geometry.origin.x + (2 - 5) * (geometry.next.x - geometry.origin.x),
      y: geometry.origin.y + (2 + 5 + 2) * (geometry.next.y - geometry.origin.y) };
    await page.touchscreen.tap(box.x + target.x, box.y + target.y);
    await expect(page.locator('#turn')).toHaveText('Arquera · move 4/5 · action ready');
    await expect(page.locator('#vitals li').filter({ hasText: 'Arquera' })).toHaveAttribute('data-cell', '2,5');
  });
});

test.describe('portrait fallback', () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

  test('the notice offers rotated play, and touch still selects the visible tile', async ({ page }) => {
    await page.goto('/tactical-battle.html');
    const notice = page.getByTestId('rotate-device');
    await expect(notice).toBeVisible();
    await expect(page.locator('.game-frame')).toHaveAttribute('inert', '');
    await expect(notice).toContainText('Rotate your device');
    await page.getByTestId('rotate-play').tap();
    await expect(notice).toBeHidden();
    await expect(page.locator('.game-frame')).toHaveAttribute('data-rotated', 'true');
    const geometry = await page.locator('.game-frame').evaluate((node) => {
      const box = node.getBoundingClientRect();
      return { width: box.width, height: box.height, x: box.x, y: box.y,
        scrollX: document.documentElement.scrollWidth - innerWidth,
        scrollY: document.documentElement.scrollHeight - innerHeight };
    });
    // The landscape frame (1280×720) turns to fill a 390-wide portrait screen.
    expect(geometry.width).toBeCloseTo(390, 0);
    expect(geometry.height).toBeCloseTo(390 * (1280 / 720), 0);
    expect(geometry.x).toBeCloseTo(0, 0);
    expect(geometry.y).toBeGreaterThan(50);
    expect(geometry.scrollX).toBeLessThanOrEqual(0);
    expect(geometry.scrollY).toBeLessThanOrEqual(0);
    await page.getByRole('button', { name: /^Move/ }).tap();
    const point = await page.evaluate(() => (window as any).__tacticalClientPoint({ x: 2, y: 5 }));
    await page.touchscreen.tap(point.x, point.y);
    await expect(page.locator('#turn')).toHaveText('Arquera · move 4/5 · action ready');
    await page.setViewportSize({ width: 844, height: 390 });
    await expect(page.locator('.game-frame')).toHaveAttribute('data-rotated', 'false');
    await expect(notice).toBeHidden();
  });
});
