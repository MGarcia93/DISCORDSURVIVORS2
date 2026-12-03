import { expect, test } from '@playwright/test';

test('every development page is its own route and reads the real data', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(String(error)));

  await page.goto('/dev/');
  await expect(page.getByRole('heading', { name: 'Dev · Hub' })).toBeVisible();
  await expect(page.locator('a.card')).toHaveCount(5);

  await page.goto('/dev/audio.html');
  await expect(page.locator('.row')).toHaveCount(30);

  await page.goto('/dev/maps.html');
  await expect(page.locator('.card.wide')).toHaveCount(3);
  await expect(page.locator('.card.wide strong').first()).toHaveText('c1.road-ambush');
  await expect(page.locator('a.button').first()).toHaveAttribute('href', '/tactical-battle.html?scene=forest');

  await page.goto('/dev/cinematics.html');
  await expect(page.getByRole('button', { name: '▶ Play' })).toBeVisible();
  await expect(page.locator('select option')).toHaveText(['Prologue']);

  await page.goto('/dev/characters.html');
  await expect(page.getByRole('button', { name: /Papafrita|Maximliano/ }).first()).toBeVisible();
  const first = page.locator('button[data-hero]').first();
  await expect(first).toHaveAttribute('aria-pressed', 'false');
  await first.click();
  await expect(first).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.detail table tr')).not.toHaveCount(0);

  await page.goto('/dev/abilities.html');
  await expect(page.locator('.row')).toHaveCount(82);
  expect(errors).toEqual([]);
});
