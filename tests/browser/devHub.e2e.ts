import { expect, test } from '@playwright/test';

test('every development page is its own route and reads the real data', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(String(error)));

  await page.goto('/dev/');
  await expect(page.getByRole('heading', { name: 'Dev · Hub' })).toBeVisible();
  await expect(page.locator('a.card')).toHaveCount(5);

  await page.goto('/dev/audio.html');
  await expect(page.locator('.row')).toHaveCount(31);

  await page.goto('/dev/maps.html');
  await expect(page.locator('canvas')).toBeVisible();
  await expect(page.locator('select').first().locator('option')).toHaveCount(3);
  await expect(page.locator('select').nth(1).locator('option')).toHaveCount(7);
  await page.locator('select').first().selectOption('c1.cragmaw-reinforcements');
  await page.keyboard.press('ArrowRight');
  await page.waitForTimeout(300);
  expect(page.url()).toContain('world=c1.cragmaw-reinforcements');

  await page.goto('/dev/maps.html?world=c1.goblin-patrol&actor=enemy-1');
  await expect(page.locator('select').first()).toHaveValue('c1.goblin-patrol');
  await expect(page.locator('select').nth(1)).toHaveValue('enemy-1');

  await page.goto('/dev/cinematics.html');
  await expect(page.locator('select option')).toHaveCount(4);
  await expect(page.getByRole('link', { name: '▶ Play scene' }))
    .toHaveAttribute('href', '/cinematic.html?scene=prologue.portal-exit');
  await page.locator('select').selectOption('prologue.dnd.b');
  await expect(page.getByRole('link', { name: '▶ Play scene' }))
    .toHaveAttribute('href', '/cinematic.html?scene=prologue.dnd.b');

  await page.goto('/dev/characters.html');
  await expect(page.locator('button[data-kind="hero"]')).toHaveCount(7);
  await expect(page.locator('button[data-kind="enemy"]')).toHaveCount(41);
  const hero = page.locator('button[data-kind="hero"]').first();
  await expect(hero).toHaveAttribute('aria-pressed', 'false');
  await hero.click();
  await expect(hero).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.detail table tr')).not.toHaveCount(0);
  const enemy = page.locator('button[data-kind="enemy"]').first();
  await enemy.click();
  await expect(enemy).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.detail h3')).toHaveText('Goblin');

  await page.goto('/dev/abilities.html');
  await expect(page.locator('.row')).toHaveCount(82);
  expect(errors).toEqual([]);
});
