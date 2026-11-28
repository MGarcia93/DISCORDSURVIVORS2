import { expect, test } from '@playwright/test';

test('keyboard-only flow advances and commits exactly one option', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/dialogue.html?fixture=alpha&case=scouted');
  await page.keyboard.press('Tab');
  await expect(page.getByTestId('dialogue-continue')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('dialogue-speaker')).toHaveText('Witness');
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('dialogue-prompt')).toHaveText('Which way?');
  await page.keyboard.press('Tab');
  await expect(page.getByRole('button', { name: 'Take the ridge' })).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('button', { name: 'Follow the low road' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('dialogue-status')).toHaveText('Choice committed: alpha.route=road');
  await expect(page.getByTestId('dialogue-end')).toContainText('committed option: road');
  await expect(page.getByTestId('dialogue-scene').getByRole('button')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('a stale continue control from the previous render cannot advance again', async ({ page }) => {
  await page.goto('/dialogue.html?fixture=alpha&case=full');
  const stale = await page.getByTestId('dialogue-continue').elementHandle();
  await page.getByTestId('dialogue-continue').click();
  await expect(page.getByTestId('dialogue-speaker')).toHaveText('Witness');
  expect(await page.evaluate((node) => !document.contains(node as Node), stale as never)).toBe(true);
  await page.evaluate((node) => (node as HTMLButtonElement).click(), stale as never);
  await expect(page.getByTestId('dialogue-speaker')).toHaveText('Witness');
  await expect(page.getByTestId('dialogue-line')).toHaveText('I have seen this marker before.');
});

test('double-clicking the same option element commits once', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/dialogue.html?fixture=alpha&case=scouted');
  await page.getByTestId('dialogue-continue').click();
  await page.getByTestId('dialogue-continue').click();
  await page.evaluate(() => {
    const button = [...document.querySelectorAll('button[data-action]')]
      .find((node) => (node as HTMLElement).dataset.optionId === 'ridge') as HTMLButtonElement;
    button.click();
    button.click();
  });
  await expect(page.getByTestId('dialogue-status')).toHaveText('Choice committed: alpha.route=ridge');
  await expect(page.getByTestId('dialogue-end')).toContainText('committed option: ridge');
  expect(errors).toEqual([]);
});

test('narrow 390x844 keeps every control reachable without horizontal overflow', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/dialogue.html?fixture=beta&case=dead-sheet');
  await expect(page.getByTestId('dialogue-speaker')).toHaveText('Herald');
  await page.getByTestId('dialogue-continue').click();
  await expect(page.getByTestId('dialogue-line')).toHaveText('The sheet is spent, but the voice still carries.');
  await page.getByTestId('dialogue-continue').click();
  await expect(page.getByRole('button', { name: 'Walk the tide line' })).toBeVisible();
  const metrics = await page.evaluate(() => ({
    overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    optionWidth: document.querySelector('.dialogue-option')!.getBoundingClientRect().width,
  }));
  expect(metrics.overflow).toBeLessThanOrEqual(0);
  expect(metrics.optionWidth).toBeLessThanOrEqual(390);
});

test('an unknown explicit fixture fails loudly instead of substituting another scene', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/dialogue.html?fixture=gamma');
  await expect.poll(() => errors.some((message) => message.includes('Unknown fixture: gamma'))).toBe(true);
  await expect(page.getByTestId('dialogue-title')).toHaveCount(0);
});
