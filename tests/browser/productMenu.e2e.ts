import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

/** A brand-new campaign opens the prologue first; slot selection is what these tests cover. */
async function reachMap(page: Page): Promise<void> {
  const first = page.getByTestId('campaign-map').or(page.getByTestId('cinematic-screen'));
  await expect(first).toBeVisible();
  if (await page.getByTestId('cinematic-skip').count()) await page.getByTestId('cinematic-skip').click();
  await expect(page.getByTestId('campaign-map')).toBeVisible();
}

test('product menu loads its provisional artwork and keeps controls readable', async ({ page }, info) => {
  await page.goto('/');
  const menu = page.getByTestId('app-menu-screen');
  const background = await menu.evaluate((element) => getComputedStyle(element).backgroundImage);
  expect(background).toContain('fondo_actulizado');
  await expect(menu).toHaveCSS('background-repeat', 'no-repeat');
  const veil = await menu.evaluate((element) => {
    const style = getComputedStyle(element, '::before');
    return { color: style.backgroundColor, events: style.pointerEvents };
  });
  expect(veil.events).toBe('none');
  expect(veil.color).not.toBe('rgba(0, 0, 0, 0)');
  const imageUrl = background.match(/url\(["']?(.*?)["']?\)/)?.[1];
  expect(imageUrl).toBeTruthy();
  expect((await page.request.get(imageUrl!)).ok()).toBe(true);
  const start = await page.getByRole('button', { name: 'New game', exact: true }).boundingBox();
  expect(Math.abs(start!.x + start!.width / 2 - 720)).toBeLessThan(10);
  await page.screenshot({ path: info.outputPath('background-desktop.png') });
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.getByRole('button', { name: 'New game', exact: true })).toBeInViewport();
  await page.screenshot({ path: info.outputPath('background-narrow.png') });
  await page.getByRole('button', { name: 'New game', exact: true }).click();
  await expect(page.getByTestId('save-slot').last()).toBeInViewport();
  expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)).toBe(false);
});

test('new game and continue choose a slot without changing other saves', async ({ page }, testInfo) => {
  await page.goto('/');
  await page.screenshot({ path: testInfo.outputPath('menu-before.png') });
  await page.getByRole('button', { name: 'New game', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'New game — choose a save slot' })).toBeVisible();
  await page.getByTestId('save-slot').nth(1).click();
  await expect(page.getByTestId('save-slot').nth(1)).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: 'Start new game', exact: true }).click();
  await reachMap(page);
  const saved = await page.evaluate(() => localStorage.getItem('ds2.campaign.slot.2'));
  expect(saved).not.toBeNull();
  expect(await page.evaluate(() => localStorage.getItem('ds2.campaign.slot.1'))).toBeNull();
  await page.reload();
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  await expect(page.getByTestId('menu-load')).toBeDisabled();
  await page.getByTestId('save-slot').nth(1).click();
  await page.getByTestId('menu-load').click();
  await expect(page.getByTestId('campaign-map')).toBeVisible();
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
  await expect(page.getByTestId('menu-start-story-c1-stage1')).toBeVisible();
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
  await page.getByTestId('save-slot').nth(1).focus();
  await page.keyboard.press('Space');
  await expect(page.getByTestId('save-slot').nth(1)).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByTestId('menu-load')).toBeDisabled();
  await page.getByTestId('save-slot').nth(2).click();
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
