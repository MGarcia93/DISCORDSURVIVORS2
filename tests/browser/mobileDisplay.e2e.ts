import { expect, test } from '@playwright/test';

test.describe('mobile display', () => {
  test.use({ viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true });

  test('starting requests fullscreen inside the gesture, then attempts landscape lock', async ({ page }) => {
    await page.addInitScript(() => {
      (window as any).displayCalls = [];
      Element.prototype.requestFullscreen = function () {
        (window as any).displayCalls.push({ type: 'fullscreen', active: navigator.userActivation.isActive,
          root: this.classList.contains('game-viewport') });
        return Promise.resolve();
      };
      Object.defineProperty(screen.orientation, 'lock', { configurable: true, value: () => {
        (window as any).displayCalls.push({ type: 'landscape' });
        return Promise.reject(new DOMException('Not supported', 'NotSupportedError'));
      } });
    });
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.goto('/');
    await page.getByTestId('menu-start-app-a').tap();
    await expect(page.getByTestId('campaign-map')).toBeVisible();
    expect(await page.evaluate(() => (window as any).displayCalls)).toEqual([
      { type: 'fullscreen', active: true, root: true }, { type: 'landscape' },
    ]);
    expect(errors).toEqual([]);
  });

  test('fullscreen rejection preserves navigation and the dynamic-height fallback', async ({ page }) => {
    await page.addInitScript(() => {
      Element.prototype.requestFullscreen = () => Promise.reject(new DOMException('Denied', 'NotAllowedError'));
    });
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.goto('/');
    await page.getByTestId('menu-start-app-a').tap();
    await expect(page.getByTestId('campaign-map')).toBeVisible();
    await expect(page.locator('.game-viewport')).toHaveAttribute('data-fullscreen', 'unavailable');
    await page.setViewportSize({ width: 844, height: 350 });
    await expect.poll(() => page.locator('.game-viewport').evaluate((node) => node.clientHeight)).toBe(350);
    expect(errors).toEqual([]);
  });
});

test('the game advertises installable standalone metadata with existing artwork', async ({ page, request }) => {
  await page.goto('/');
  const href = await page.locator('link[rel="manifest"]').getAttribute('href');
  expect(href).toBeTruthy();
  const response = await request.get(href!);
  expect(response.ok()).toBe(true);
  const manifest = await response.json();
  expect(manifest.display).toBe('standalone');
  expect(manifest.orientation).toBe('landscape');
  expect(manifest.start_url).toBe('/');
  for (const icon of manifest.icons) expect((await request.get(icon.src)).ok()).toBe(true);
  expect(manifest.icons.length).toBeGreaterThan(0);
});
