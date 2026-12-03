import { expect, test } from '@playwright/test';

test('audio settings adjust each bus independently and survive a reload', async ({ page }) => {
  await page.goto('/');
  await page.getByTestId('menu-audio-settings').click();
  await expect(page.getByTestId('audio-settings-screen')).toBeVisible();
  await page.getByTestId('audio-volume-ambience').fill('20');
  await page.getByTestId('audio-volume-effects').fill('35');
  const stored = await page.evaluate(() => localStorage.getItem('ds2.audio.settings'));
  expect(JSON.parse(stored!)).toEqual({ master: 0.7, music: 0.5, ambience: 0.2, effects: 0.35 });
  await page.reload();
  await page.getByTestId('menu-audio-settings').click();
  await expect(page.getByTestId('audio-volume-ambience')).toHaveValue('20');
  await expect(page.getByTestId('audio-volume-effects')).toHaveValue('35');
  await expect(page.getByTestId('audio-volume-music')).toHaveValue('50');
  await page.getByTestId('audio-back').click();
  await expect(page.getByRole('button', { name: 'New game', exact: true })).toBeVisible();
});
