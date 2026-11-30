import { expect, test } from '@playwright/test';
import { clickTacticalCell } from './tacticalPlay.js';

// The walk animation only exists without reduced motion; the other flows keep it enabled.
test.use({ reducedMotion: 'no-preference' });

test('a unit walking away is painted at its interpolated cell depth', async ({ page }) => {
  await page.goto('/tactical-battle.html');
  await expect(page.locator('#board')).toHaveCount(1);
  await expect(page.locator('#turn')).toContainText('Arquera');

  await page.evaluate(() => {
    const sampled = window as unknown as { __depths?: number[] };
    sampled.__depths = [];
    const tick = (): void => {
      const order = (window as unknown as { __tacticalDrawOrder?: () => readonly { label: string; depth: number }[] })
        .__tacticalDrawOrder?.();
      const unit = order?.find((entry) => entry.label === 'unit:ranger');
      if (unit) sampled.__depths!.push(unit.depth);
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });

  // Two cells deep: the destination (1,4) is one rank closer to the camera than the origin (1,5).
  await page.getByRole('button', { name: /^Move/ }).click();
  await clickTacticalCell(page, { x: 1, y: 4 });
  await expect(page.locator('#battle-menu')).toBeVisible({ timeout: 5000 });
  await expect(page.locator('#vitals')).toContainText('Arquera');

  const depths = await page.evaluate(() => (window as unknown as { __depths?: number[] }).__depths ?? []);
  // The sprite spends the walk between both ranks; keying it at the snapshot cell would pin it to 5.
  expect(depths.some((depth) => depth > 5 && depth < 6)).toBe(true);
  expect(depths[depths.length - 1]).toBe(5);
});
