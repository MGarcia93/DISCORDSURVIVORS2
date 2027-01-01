import { expect, test } from '@playwright/test';

for (const phase of ['before', 'after']) {
  test(`Phandalin market frames the dialogue ${phase} the Redbrand reinforcements`, async ({ page }) => {
    const market = page.waitForResponse(response => response.url().endsWith('/phandalin-market.png'));
    await page.goto(`/dev/dialogues.html?scene=c2.s1.step4.${phase}`);
    const scene = page.getByTestId('dialogue-scene');
    await expect(scene).toHaveAttribute('data-location', 'phandalin-market');
    expect((await market).ok()).toBe(true);
    const backdrop = await scene.locator('.dialogue-stage').evaluate(stage => {
      const style = getComputedStyle(stage, '::before');
      return { image: style.backgroundImage, filter: style.filter };
    });
    expect(backdrop.image).toContain('phandalin-market.png');
    expect(backdrop.image).toContain('linear-gradient');
    expect(backdrop.filter).toContain('blur(0.6px)');
    if (phase === 'before') {
      await page.getByTestId('dialogue-continue').click();
      await page.getByTestId('dialogue-continue').click();
      await expect(page.getByTestId('dialogue-portrait')).toHaveAttribute('data-character', 'tomi');
      await expect(scene.locator('.dialogue-stage')).toHaveCSS('filter', 'none');
    }
  });
}

test('unrelated dialogue keeps the regular backdrop', async ({ page }) => {
  await page.goto('/dialogue.html?fixture=alpha&case=full');
  await expect(page.locator('.dialogue-backdrop')).toBeVisible();
  await expect(page.getByTestId('dialogue-scene')).not.toHaveAttribute('data-location', 'phandalin-market');
});
