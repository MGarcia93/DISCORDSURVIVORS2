import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

/** A new story run plays the prologue, its dialogue and the party panel before the map. */
async function reachMap(page: Page): Promise<void> {
  for (let attempt = 0; attempt < 400; attempt++) {
    if (await page.getByTestId('party-screen').isVisible()) { await page.getByTestId('party-close').click(); continue; }
    if (await page.getByTestId('campaign-map').isVisible()) break;
    for (const id of ['cinematic-skip', 'cinematic-continue', 'dialogue-skip', 'dialogue-continue']) {
      const control = page.getByTestId(id);
      if (await control.isVisible()) { await control.click(); break; }
    }
    await page.waitForTimeout(50);
  }
  await page.waitForTimeout(150);
  if (await page.getByTestId('party-screen').isVisible()) await page.getByTestId('party-close').click();
  await expect(page.getByTestId('campaign-map')).toBeVisible();
}

test('story map uses authored chapter and stage backgrounds; fixtures keep the SVG fallback', async ({ page }, testInfo) => {
  await page.goto('/map.html?fixture=alpha&state=ready');
  await expect(page.getByTestId('map-landscape')).toHaveJSProperty('tagName', 'svg');

  await page.goto('/shell.html?fixtures=dev');
  await page.getByTestId('menu-start-story-campaign').click();
  await reachMap(page);
  const background = page.getByTestId('map-landscape');
  await expect(background).toHaveJSProperty('tagName', 'IMG');
  await expect(background).toHaveAttribute('data-background', 'global');
  await expect(background).toHaveAttribute('src', /\/assets\/campaign-map\/global\.png$/);
  await expect.poll(() => background.evaluate((image: HTMLImageElement) => image.complete && image.naturalWidth > 0)).toBe(true);
  await page.getByTestId('map-enter-chapter').click();
  await expect(background).toHaveAttribute('data-background', 'c1');
  await expect(background).toHaveAttribute('src', /\/assets\/campaign-map\/c1\.png$/);
  await expect.poll(() => background.evaluate((image: HTMLImageElement) => image.complete && image.naturalWidth > 0)).toBe(true);
  await page.screenshot({ path: testInfo.outputPath('chapter-background.png') });
  await page.getByTestId('map-enter-stage').click();
  await expect(background).toHaveAttribute('data-background', 'c1.s1');
  await expect(background).toHaveAttribute('src', /\/assets\/campaign-map\/c1\.s1\.png$/);
  await expect.poll(() => background.evaluate((image: HTMLImageElement) => image.complete && image.naturalWidth > 0)).toBe(true);
  await page.screenshot({ path: testInfo.outputPath('stage-background.png') });
});
