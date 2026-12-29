import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

test.describe('portable frame', () => {
  test.use({ viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true });

  test('shares a uniform logical frame across existing screens', async ({ page }, info) => {
    for (const route of ['/', '/map.html', '/dialogue.html']) {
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
    }
  });
});
