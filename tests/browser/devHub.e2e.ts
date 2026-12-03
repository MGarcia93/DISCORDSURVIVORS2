import { expect, test } from '@playwright/test';

test('development panel switches between the real audio, map, cinematic, character and ability views', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(String(error)));
  await page.goto('/dev.html');
  await expect(page.getByRole('button', { name: 'Maps', exact: true })).toBeVisible();
  await expect(page.locator('.row')).toHaveCount(30);

  await page.getByRole('button', { name: 'Maps', exact: true }).click();
  await expect(page.locator('.card.wide')).toHaveCount(3);
  await expect(page.locator('.card.wide strong').first()).toHaveText('c1.road-ambush');
  await expect(page.locator('a.button').first()).toHaveAttribute('href', '/tactical-battle.html?scene=forest');

  await page.getByRole('button', { name: 'Cinematics', exact: true }).click();
  await expect(page.getByRole('button', { name: '▶ Play prologue' })).toBeVisible();

  await page.getByRole('button', { name: 'Characters', exact: true }).click();
  await expect(page.locator('.grid .card')).toHaveCount(7);

  await page.getByRole('button', { name: 'Abilities', exact: true }).click();
  await expect(page.locator('.row')).toHaveCount(82);
  expect(errors).toEqual([]);
});
