import { expect, test } from '@playwright/test';
import { readdirSync } from 'node:fs';
import { join } from 'node:path';

const authoredMaps = readdirSync('data/maps', { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .flatMap((entry) => readdirSync(join('data/maps', entry.name))
    .filter((file) => file.endsWith('.json')));

test('every development page is its own route and reads the real data', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(String(error)));

  await page.goto('/dev/');
  await expect(page.getByRole('heading', { name: 'Dev · Hub' })).toBeVisible();
  await expect(page.locator('a.card')).toHaveCount(11);
  await expect(page.getByRole('link', { name: 'Dialogues', exact: true })).toBeVisible();
  await expect(page.locator('a.card', { hasText: 'Cast portraits' })).toBeVisible();

  for (const href of ['/portraits-preview.html', '/sprites-preview.html', '/audio-preview.html']) {
    await page.goto(href);
    await expect(page.locator('body')).toBeVisible();
  }
  expect(errors).toEqual([]);

  await page.goto('/dev/audio.html');
  await expect(page.locator('.row')).toHaveCount(31);

  await page.goto('/dev/maps.html');
  await expect(page.locator('canvas')).toBeVisible();
  await expect(page.locator('select[data-testid="world"] option')).toHaveCount(authoredMaps.length);
  await expect(page.locator('select[data-testid="actor"] option')).toHaveCount(7);
  await page.locator('select[data-testid="world"]').selectOption('c4.mine-forge');
  await page.keyboard.press('ArrowRight');
  await page.waitForTimeout(300);
  expect(page.url()).toContain('world=c4.mine-forge');

  const worldIds = await page.locator('select[data-testid="world"] option').evaluateAll((options) =>
    options.map((option) => (option as HTMLOptionElement).value));
  for (const worldId of worldIds) {
    await page.locator('select[data-testid="world"]').selectOption(worldId);
    await page.waitForTimeout(40);
  }
  expect(errors).toEqual([]);

  await page.goto('/dev/maps.html?world=c2.tresendar-hall&actor=enemy-1');
  await expect(page.locator('select[data-testid="world"]')).toHaveValue('c2.tresendar-hall');
  await expect(page.locator('select[data-testid="actor"]')).toHaveValue('enemy-1');

  await page.goto('/dev/cinematics.html');
  await expect(page.locator('select[data-testid="scene"] option')).toHaveCount(4);
  await expect(page.getByRole('link', { name: '▶ Play scene' }))
    .toHaveAttribute('href', '/cinematic.html?scene=prologue.portal-exit');
  await page.locator('select[data-testid="scene"]').selectOption('prologue.dnd.b');
  await expect(page.getByRole('link', { name: '▶ Play scene' }))
    .toHaveAttribute('href', '/cinematic.html?scene=prologue.dnd.b');

  const storySelect = page.locator('select[data-testid="story-scene"]');
  await expect(storySelect).toBeVisible();
  await expect.poll(async () => storySelect.locator('option').count()).toBeGreaterThan(100);
  await storySelect.selectOption('c1.s1.step1.event');
  await expect(page.getByRole('link', { name: '▶ Play dialogue' }))
    .toHaveAttribute('href', '/dev/dialogues.html?scene=c1.s1.step1.event');

  await page.goto('/dev/dialogues.html?scene=c1.s1.step1.event');
  await expect(page.locator('[data-testid="dialogue-scene"]')).toBeVisible();
  await expect(page.locator('[data-testid="dialogue-line"]')).not.toHaveCount(0);
  await page.locator('[data-testid="dialogue-continue"]').click();
  await expect(page.locator('[data-testid="dialogue-scene"]')).toBeVisible();
  await expect(page.locator('select[data-testid="story-scene"]')).toHaveValue('c1.s1.step1.event');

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

test('an authored story choice opens its follow-up scene', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(String(error)));

  await page.goto('/dev/dialogues.html?scene=c1.s2.step4.event');
  await expect(page.locator('[data-testid="dialogue-scene"]')).toBeVisible();

  const option = page.locator('.dialogue-option').first();
  for (let step = 0; step < 30 && await option.count() === 0; step++) {
    const next = page.locator('[data-testid="dialogue-continue"]');
    if (await next.count() === 0) break;
    await next.click();
    await page.waitForTimeout(20);
  }
  await expect(option).toBeVisible();
  const optionId = await option.getAttribute('data-option-id');
  expect(optionId).toBeTruthy();
  await option.click();

  await expect(page.locator('[data-testid="dialogue-status"]')).toContainText(`· ${optionId!}`);
  await expect(page.locator('[data-testid="dialogue-line"]')).not.toHaveCount(0);
  expect(errors).toEqual([]);
});

test('the battle bark browser lists and plays authored trigger lines', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(String(error)));

  await page.goto('/dev/barks.html');
  await expect(page.getByRole('heading', { name: 'Dev · Battle barks' })).toBeVisible();
  await expect(page.locator('.bark-card').first()).toBeVisible({ timeout: 15000 });

  const search = page.locator('input[type="search"]');
  await search.fill('solago-miss');
  await expect(page.locator('.bark-card')).toHaveCount(1);
  await expect(page.locator('.bark-card')).toContainText('¿Por qué no le pegué?');

  await page.locator('.bark-card button').click();
  await expect(page.locator('[data-testid="battle-comments"]')).toBeVisible();
  await expect(page.locator('[data-testid="battle-comment-portrait"]')).toBeVisible();
  await expect(page.locator('[data-testid="battle-comment-portrait"]')).toHaveCSS('background-image', /url\(/);
  await expect(page.locator('[data-testid="battle-comment-speaker"]')).toHaveText('Solago');
  await expect(page.locator('[data-testid="battle-comment-text"]')).toHaveText('¿Por qué no le pegué?');
  await page.locator('[data-testid="battle-comments-next"]').click();
  await expect(page.locator('[data-testid="battle-comment-speaker"]')).toHaveText('Negro');
  await expect(page.locator('[data-testid="battle-comment-text"]')).toContainText('murganeo');
  expect(errors).toEqual([]);
});
