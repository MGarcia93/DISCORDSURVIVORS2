import { createHash } from 'node:crypto';
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

/** Regression probes derived from the independent verifier; scratch/history is never read. */
async function stateHash(page: Page): Promise<string> {
  const state = await page.evaluate(() => ({
    saves: { ...localStorage },
    turn: document.querySelector('#turn')?.textContent,
    units: document.querySelector('#vitals')?.innerHTML,
    log: document.querySelector('#log')?.textContent,
  }));
  return createHash('sha256').update(JSON.stringify(state)).digest('hex');
}

test.use({ viewport: { width: 932, height: 430 }, isMobile: true, hasTouch: true });

test('campaign navigation fits asymmetric safe areas and survives rotation without changing saves', async ({ page }) => {
  // Simulate rotation in windowed fallback; desktop Chromium cannot resize a fullscreen window.
  await page.addInitScript(() => {
    Element.prototype.requestFullscreen = () => Promise.reject(new DOMException('Denied', 'NotAllowedError'));
  });
  await page.goto('/');
  await page.getByTestId('menu-start-app-a').tap();
  await page.getByTestId('map-enter-stage').tap();
  await page.locator('[data-node-id="app-a.briefing"]').tap();
  await expect(page.getByTestId('dialogue-continue')).toBeInViewport();
  const before = await stateHash(page);
  await page.locator('.game-viewport').evaluate((node: HTMLElement) => {
    node.style.padding = '11px 23px 17px 31px';
  });
  await page.setViewportSize({ width: 931, height: 430 });
  await expect.poll(() => page.locator('.game-frame').evaluate((node) => node.getBoundingClientRect().bottom))
    .toBeLessThanOrEqual(413);
  const frame = await page.locator('.game-frame').boundingBox();
  expect(frame).not.toBeNull();
  expect(frame!.width / frame!.height).toBeCloseTo(16 / 9, 5);
  expect(frame!.x).toBeGreaterThanOrEqual(31);
  expect(frame!.y).toBeGreaterThanOrEqual(11);
  expect(frame!.x + frame!.width).toBeLessThanOrEqual(908);
  await page.setViewportSize({ width: 430, height: 932 });
  await expect(page.getByTestId('rotate-device')).toBeVisible();
  await page.setViewportSize({ width: 932, height: 430 });
  await expect(page.getByTestId('rotate-device')).toBeHidden();
  expect(await stateHash(page)).toBe(before);
});
