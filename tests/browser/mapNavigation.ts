import { expect } from '@playwright/test';
import type { Page } from '@playwright/test';

/** The menu button pauses; reaching the title menu is an explicit quit. */
export async function leaveRunToTitle(page: Page): Promise<void> {
  await page.getByTestId('app-menu').click();
  await expect(page.getByTestId('pause-menu')).toBeVisible();
  await page.getByTestId('pause-quit').click();
  await expect(page.getByTestId('app-menu-screen')).toBeVisible();
}

/** Explicit overview boundary; never hides navigation inside an activity helper. */
export async function enterCurrentStage(page: Page): Promise<void> {
  const map = page.getByTestId('campaign-map');
  if (await map.getAttribute('data-level') === 'world') {
    await page.getByTestId('map-enter-chapter').click();
    await expect(map).toHaveAttribute('data-level', 'overview');
  }
  await expect(map).toHaveAttribute('data-level', 'overview');
  await page.getByTestId('map-enter-stage').click();
  await expect(map).toHaveAttribute('data-level', 'stage');
}
