import { expect, test } from '@playwright/test';

test('continue rejects empty slots while new game can select them', async ({ page }) => {
  await page.goto('/');
  const before = await page.evaluate(() => JSON.stringify(localStorage));
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  for (const card of await page.getByTestId('save-slot').all()) {
    await expect(card).toBeDisabled();
    await expect(card).toHaveAttribute('aria-pressed', 'false');
  }
  await expect(page.getByTestId('menu-load')).toBeDisabled();
  expect(await page.evaluate(() => JSON.stringify(localStorage))).toBe(before);
  await page.getByRole('button', { name: 'Back', exact: true }).click();
  await page.getByRole('button', { name: 'New game', exact: true }).click();
  await page.getByTestId('save-slot').nth(2).click();
  await expect(page.getByTestId('save-slot').nth(2)).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByTestId('menu-new-confirm')).toBeEnabled();
});

test('product menu loads its provisional artwork and keeps controls readable', async ({ page }, info) => {
  await page.goto('/');
  const menu = page.getByTestId('app-menu-screen');
  await expect(page.getByTestId('app-title')).toBeHidden();
  const layer = await menu.evaluate((element) => {
    const art = getComputedStyle(element, '::after');
    return { image: art.backgroundImage, size: art.backgroundSize };
  });
  expect(layer.image).toContain('fondo_5');
  expect(layer.size).toBe('contain');
  const imageUrl = layer.image.match(/url\(["']?(.*?)["']?\)/)?.[1];
  expect(imageUrl).toBeTruthy();
  expect((await page.request.get(imageUrl!)).ok()).toBe(true);
  const logo = menu.locator('.app-menu-logo');
  await expect(logo).toBeVisible();
  expect(await logo.getAttribute('src')).toContain('ds2_logo_transparente');
  expect(await logo.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0);
  const start = await page.getByRole('button', { name: 'New game', exact: true }).boundingBox();
  const logoBox = await logo.boundingBox();
  expect(start!.y).toBeGreaterThan(logoBox!.y + logoBox!.height - 2);
  expect(Math.abs(start!.x + start!.width / 2 - 720)).toBeLessThan(10);
  await page.screenshot({ path: info.outputPath('background-desktop.png') });
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.getByRole('button', { name: 'New game', exact: true })).toBeInViewport();
  await expect(logo).toBeInViewport();
  expect(await menu.evaluate((element) => getComputedStyle(element, '::after').backgroundSize))
    .toBe('100% auto');
  await page.screenshot({ path: info.outputPath('background-narrow.png') });
  await page.getByRole('button', { name: 'New game', exact: true }).click();
  await expect(page.getByTestId('save-slot').last()).toBeInViewport();
  expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)).toBe(false);
  await page.setViewportSize({ width: 2000, height: 950 });
  await page.getByRole('button', { name: 'Back', exact: true }).click();
  expect(await menu.evaluate((element) => getComputedStyle(element, '::before').backgroundSize)).toBe('cover');
  expect(await menu.evaluate((element) => getComputedStyle(element, '::after').backgroundSize)).toBe('contain');
  await page.screenshot({ path: info.outputPath('background-wide.png') });
});

test('new game and continue choose a slot without changing other saves', async ({ page }, testInfo) => {
  await page.goto('/');
  await page.screenshot({ path: testInfo.outputPath('menu-before.png') });
  await page.getByRole('button', { name: 'New game', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'New game', exact: true })).toBeVisible();
  const firstCard = page.getByTestId('save-slot').first();
  await expect(firstCard).toContainText('Game 1');
  await expect(firstCard).toContainText('Empty');
  expect(await firstCard.locator('.save-card-portrait').count()).toBe(0);
  await page.getByTestId('save-slot').nth(1).click();
  await expect(page.getByTestId('save-slot').nth(1)).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: 'Start new game', exact: true }).click();
  await expect.poll(() => page.evaluate(() => localStorage.getItem('ds2.campaign.slot.2'))).not.toBeNull();
  const saved = await page.evaluate(() => localStorage.getItem('ds2.campaign.slot.2'));
  expect(await page.evaluate(() => localStorage.getItem('ds2.campaign.slot.1'))).toBeNull();
  await page.reload();
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  await expect(page.getByTestId('menu-load')).toBeDisabled();
  const savedCard = page.getByTestId('save-slot').nth(1);
  await expect(savedCard).toContainText('Capítulo 1');
  await expect(savedCard).toContainText('La emboscada del camino');
  await expect(savedCard).toContainText('In progress');
  await expect(savedCard).not.toContainText('story-campaign');
  await expect(savedCard.locator('.save-card-portrait')).toHaveCount(4);
  await savedCard.click();
  await page.screenshot({ path: testInfo.outputPath('slot-cards-desktop.png') });
  await page.getByTestId('menu-load').click();
  await expect(page.getByTestId('app-menu-screen')).toHaveCount(0);
  await expect(page.getByTestId('campaign-map')).toHaveAttribute('data-level', 'stage');
  const stepId = JSON.parse(saved!).campaign.view.availableStepId;
  await expect(page.locator('button[data-node-id][data-available="true"]')).toHaveAttribute('data-node-id', stepId);
  expect(await page.evaluate(() => localStorage.getItem('ds2.campaign.slot.2'))).toBe(saved);
  await page.reload();
  await page.getByRole('button', { name: 'New game', exact: true }).click();
  await page.getByTestId('save-slot').nth(1).click();
  await page.getByRole('button', { name: 'Start new game', exact: true }).click();
  await expect(page.getByTestId('save-overwrite-cancel')).toBeVisible();
  await page.getByTestId('save-overwrite-cancel').click();
  expect(await page.evaluate(() => localStorage.getItem('ds2.campaign.slot.2'))).toBe(saved);
  await page.screenshot({ path: testInfo.outputPath('menu-desktop.png') });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  await expect(page.getByTestId('save-slot').last()).toBeInViewport();
  expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)).toBe(false);
  await page.screenshot({ path: testInfo.outputPath('slots-narrow.png') });
});

test('development menu keeps its fixture and selected-slot controls', async ({ page }) => {
  await page.goto('/shell.html?fixtures=dev');
  await expect(page.getByTestId('menu-start-story-campaign')).toBeVisible();
  await page.getByTestId('save-slot').nth(2).click();
  await expect(page.getByTestId('save-slot').nth(2)).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByTestId('menu-load')).toBeDisabled();
});

test('keyboard navigation and rejected replacements preserve all slot bytes', async ({ page }) => {
  const bytes = () => page.evaluate(() => [1, 2, 3].map((id) => localStorage.getItem(`ds2.campaign.slot.${id}`)));
  await page.goto('/');
  await page.evaluate(() => {
    localStorage.setItem('ds2.campaign.slot.1', '{broken');
    localStorage.setItem('ds2.campaign.slot.2', '{"saveVersion":999}');
  });
  await page.reload();
  let before = await bytes();
  await page.getByRole('button', { name: 'Continue', exact: true }).focus();
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('menu-load')).toBeDisabled();
  await expect(page.getByTestId('save-slot').nth(1)).toBeDisabled();
  await page.keyboard.press('Space');
  await expect(page.getByTestId('save-slot').nth(1)).toHaveAttribute('aria-pressed', 'false');
  await expect(page.getByTestId('menu-load')).toBeDisabled();
  await expect(page.getByTestId('save-slot').nth(2)).toBeDisabled();
  await expect(page.getByTestId('menu-load')).toBeDisabled();
  await page.getByRole('button', { name: 'Back', exact: true }).click();
  expect(await bytes()).toEqual(before);
  await page.getByRole('button', { name: 'New game', exact: true }).click();
  await page.getByTestId('save-slot').first().click();
  await page.getByTestId('menu-new-confirm').click();
  await page.getByTestId('save-overwrite-cancel').click();
  expect(await bytes()).toEqual(before);
  await page.getByRole('button', { name: 'New game', exact: true }).click();
  await page.getByTestId('save-slot').first().click();
  await page.getByTestId('menu-new-confirm').click();
  await page.evaluate(() => localStorage.setItem('ds2.campaign.slot.1', 'intervening bytes'));
  before = await bytes();
  await page.getByTestId('save-overwrite-confirm').click();
  await expect(page.getByTestId('app-message')).toHaveText('Save slot changed; cancel and try again');
  expect(await bytes()).toEqual(before);
});
