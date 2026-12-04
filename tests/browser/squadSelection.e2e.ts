import { expect, test } from '@playwright/test';

test('new game picks a squad whose order reaches the saved party', async ({ page }, info) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'New game', exact: true }).click();
  await page.getByTestId('save-slot').nth(2).click();
  await page.getByRole('button', { name: 'Start new game', exact: true }).click();

  await expect(page.getByTestId('squad-screen')).toBeVisible();
  await expect(page.getByTestId('squad-hero-papafrita')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByTestId('squad-confirm')).toBeEnabled();
  await page.screenshot({ path: info.outputPath('squad-desktop.png') });

  // Four chosen: the remaining bench cards cannot be added until a slot is freed.
  await expect(page.getByTestId('squad-hero-solago')).toHaveAttribute('aria-disabled', 'true');
  await page.getByTestId('squad-hero-papasito').click();
  await expect(page.getByTestId('squad-hero-papasito')).toHaveAttribute('aria-pressed', 'false');
  await page.getByTestId('squad-hero-solago').click();
  await expect(page.getByTestId('squad-hero-solago')).toHaveAttribute('aria-pressed', 'true');
  await page.getByTestId('squad-confirm').click();

  await expect.poll(() => page.evaluate(() => localStorage.getItem('ds2.campaign.slot.3'))).not.toBeNull();
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('ds2.campaign.slot.3')!));
  expect(saved.party.map((binding: { actorDefinitionId: string }) => binding.actorDefinitionId))
    .toEqual(['papafrita', 'negro', 'johnny', 'solago']);
  expect(saved.resources).toHaveLength(4);
  expect(saved.resources.every((sheet: { status: string }) => sheet.status === 'alive')).toBe(true);
});

test('squad screen enforces a minimum and returns to the title', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'New game', exact: true }).click();
  await page.getByTestId('save-slot').first().click();
  await page.getByRole('button', { name: 'Start new game', exact: true }).click();
  await expect(page.getByTestId('squad-screen')).toBeVisible();
  for (const hero of ['papafrita', 'negro', 'papasito', 'johnny']) {
    await page.getByTestId(`squad-hero-${hero}`).click();
  }
  await expect(page.getByTestId('squad-confirm')).toBeDisabled();
  await page.getByTestId('squad-back').click();
  await expect(page.getByTestId('app-menu-screen')).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem('ds2.campaign.slot.1'))).toBeNull();
});

test('a two-member squad saves and reloads through the party-aware context', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'New game', exact: true }).click();
  await page.getByTestId('save-slot').first().click();
  await page.getByRole('button', { name: 'Start new game', exact: true }).click();
  await page.getByTestId('squad-hero-papasito').click();
  await page.getByTestId('squad-hero-johnny').click();
  await page.getByTestId('squad-confirm').click();
  await expect.poll(() => page.evaluate(() => localStorage.getItem('ds2.campaign.slot.1'))).not.toBeNull();
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('ds2.campaign.slot.1')!));
  expect(saved.party).toHaveLength(2);
  expect(saved.resources).toHaveLength(2);
  await page.reload();
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  await expect(page.getByTestId('save-slot').first().locator('.save-card-portrait')).toHaveCount(2);
  await page.getByTestId('save-slot').first().click();
  await page.getByTestId('menu-load').click();
  await expect(page.getByTestId('app-menu-screen')).toHaveCount(0);
  await expect(page.getByTestId('app-message')).not.toContainText('Party binding does not match');
});
