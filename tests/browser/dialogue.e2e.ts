import { expect, test } from '@playwright/test';

test('renders explicit speakers and the dead-sheet conditional variant', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/dialogue.html?fixture=alpha&case=dead-sheet');
  await expect(page.getByTestId('dialogue-fixture')).toContainText('Crossroads fixture');
  await expect(page.getByTestId('dialogue-title')).toHaveText('Crossroads witness');
  await expect(page.getByTestId('dialogue-speaker')).toHaveText('Guide');
  await expect(page.getByTestId('dialogue-line')).toHaveText('The road splits at the old milestone.');
  await page.getByTestId('dialogue-continue').click();
  await expect(page.getByTestId('dialogue-speaker')).toHaveText('Witness');
  await expect(page.getByTestId('dialogue-line')).toHaveText('My sheet is gone, but the story still needs a voice.');
  expect(errors).toEqual([]);
});

test('offers only eligible options and commits exactly one selection', async ({ page }) => {
  await page.goto('/dialogue.html?fixture=alpha&case=full');
  await page.getByTestId('dialogue-continue').click();
  await page.getByTestId('dialogue-continue').click();
  await expect(page.getByTestId('dialogue-prompt')).toHaveText('Which way?');
  await expect(page.getByTestId('dialogue-scene').getByRole('button')).toHaveCount(1);
  await page.getByRole('button', { name: 'Follow the low road' }).click();
  await expect(page.getByTestId('dialogue-status')).toHaveText('Choice committed: alpha.route=road');
  await expect(page.getByTestId('dialogue-end')).toContainText('committed option: road');
  await expect(page.getByTestId('dialogue-scene').getByRole('button')).toHaveCount(0);
  await page.goto('/dialogue.html?fixture=alpha&case=scouted');
  await page.getByTestId('dialogue-continue').click();
  await page.getByTestId('dialogue-continue').click();
  await expect(page.getByTestId('dialogue-scene').getByRole('button')).toHaveCount(2);
  await page.getByRole('button', { name: 'Take the ridge' }).click();
  await expect(page.getByTestId('dialogue-status')).toHaveText('Choice committed: alpha.route=ridge');
});

test('the same presenter serves the second fixture with only content changes', async ({ page }) => {
  await page.goto('/dialogue.html?fixture=beta&case=full');
  await expect(page.getByTestId('dialogue-title')).toHaveText('Coastal crossing');
  await expect(page.getByTestId('dialogue-speaker')).toHaveText('Herald');
  await expect(page.getByTestId('dialogue-line')).toHaveText('The tide has uncovered two ways forward.');
  await page.getByTestId('dialogue-continue').click();
  await expect(page.getByTestId('dialogue-speaker')).toHaveText('Wanderer');
  await expect(page.getByTestId('dialogue-line')).toHaveText('This crossing remembers old footprints.');
  await page.getByTestId('dialogue-continue').click();
  await expect(page.getByTestId('dialogue-prompt')).toHaveText('Which path?');
});

test('stays readable without horizontal overflow on a narrow viewport', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/dialogue.html?fixture=alpha&case=full');
  await expect(page.getByTestId('dialogue-line')).toBeVisible();
  await page.getByTestId('dialogue-continue').click();
  await page.getByTestId('dialogue-continue').click();
  await expect(page.getByRole('button', { name: 'Follow the low road' })).toBeVisible();
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);
});

test('disposal is idempotent and stale controls cannot act', async ({ page }) => {
  await page.goto('/dialogue.html?fixture=alpha&case=full');
  const result = await page.evaluate(async () => {
    const screenPath = '/narrative/dialogueScreen.ts';
    const screenModule = await import(screenPath);
    const view = { sceneId: 'probe.scene', title: 'Probe', phase: 'active', oneShot: false,
      line: { id: 'probe.line', speakerId: 'probe.speaker', speakerLabel: 'Speaker', text: 'A probe line.' },
      choice: null, selection: null };
    const host = document.createElement('div');
    document.body.append(host);
    let calls = 0;
    const screen = screenModule.openDialogueScreen(host, view, {
      advance() { calls++; return { ok: true, view }; },
      choose() { calls += 10; return { ok: true, view }; },
    });
    const first = host.querySelector('[data-action="continue"]') as HTMLButtonElement;
    first.click();
    first.click();
    const attached = host.querySelector('[data-action="continue"]') as HTMLButtonElement;
    screen.dispose();
    screen.dispose();
    attached.click();
    screen.present(view);
    return { calls, sections: host.querySelectorAll('[data-testid="dialogue-scene"]').length };
  });
  expect(result).toEqual({ calls: 1, sections: 0 });
});

test('skip fast-forwards a choice-free scene and stops at the decision', async ({ page }) => {
  await page.goto('/dialogue.html?fixture=alpha&case=full');
  await expect(page.getByTestId('dialogue-skip')).toBeVisible();
  await page.getByTestId('dialogue-skip').click();
  await expect(page.getByTestId('dialogue-prompt')).toBeVisible();
  await expect(page.getByTestId('dialogue-skip')).toHaveCount(0);
});
