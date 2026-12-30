import { expect, test } from '@playwright/test';

test('a mixed scene keeps the dialogue look until its authored stage line', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/dialogue.html?fixture=alpha&case=full');
  const observed = await page.evaluate(async () => {
    const screenPath = '/narrative/dialogueScreen.ts';
    const screenModule = await import(/* @vite-ignore */ screenPath);
    const plan = {
      map: {
        id: 'probe.mixed', background: 'void', size: [1440, 748],
        points: { mark: [720, 500], away: [1200, 500] },
        actors: { maxi: { character: 'maxi', at: 'mark', variant: 'hidden', facing: 1 } },
        props: {},
      },
      startsAtLineId: 'probe.line2',
      cues: { 'probe.line2': [{ type: 'wait', duration: 0.5 }] },
    };
    const view = (id: string) => ({
      sceneId: 'probe', title: 'Probe', phase: 'active', oneShot: false,
      cast: [{ id: 'maxi', label: 'Maxi Blanco' }, { id: 'narrator.tomi', label: 'Tomy' }],
      line: { id, speakerId: 'narrator.tomi', speakerLabel: 'Tomy', text: id },
      choice: null, selection: null,
    });
    const initial = view('probe.line1');
    const host = document.createElement('div');
    document.body.append(host);
    const screen = screenModule.openDialogueScreen(host, initial, {
      theme: 'stone', stagePlan: plan,
      advance() { return { ok: true, view: initial }; },
      choose() { return { ok: false, message: 'No choices here' }; },
    });
    const snapshot = () => ({
      body: Boolean(host.querySelector('.dialogue-body-canvas')),
      backdrop: Boolean(host.querySelector('.dialogue-backdrop')),
      portraits: host.querySelectorAll('.dialogue-cast-member').length,
      stage: host.querySelector('.dialogue-scene')?.getAttribute('data-stage-map'),
    });
    const before = snapshot();
    screen.present(view('probe.line2'));
    const after = snapshot();
    screen.dispose();
    return { before, after };
  });
  expect(observed.before).toEqual({ body: false, backdrop: true, portraits: 2, stage: 'probe.mixed' });
  expect(observed.after.body).toBe(true);
  expect(observed.after.backdrop).toBe(true);
  expect(observed.after.portraits).toBe(1);
  expect(errors).toEqual([]);
});

test('dev cinematics page lists every staged campaign scene with its direct start line', async ({ page }) => {
  await page.goto('/dev/cinematics.html');
  const select = page.locator('select[data-testid="stage-scene"]');
  await expect(select.locator('option')).toHaveCount(2);
  const open = page.getByRole('link', { name: '▶ Play cinematic' });
  await expect(select.locator('option').nth(0)).toContainText('c4.s1.step5.before');
  await expect(open).toHaveAttribute('href', '/dev/dialogues.html?scene=c4.s1.step5.before&line=c4.s1.step5.b0246');
  await select.selectOption('c4.s2.step5.before');
  await expect(open).toHaveAttribute('href', '/dev/dialogues.html?scene=c4.s2.step5.before&line=c4.s2.step5.b0344');
});

test('dev dialogue page jumps from a staged scene to its first cinematic line', async ({ page }) => {
  await page.goto('/dev/dialogues.html?scene=c4.s2.step5.before');
  await expect(page.getByTestId('jump-cinematic')).toBeVisible();
  await page.getByTestId('jump-cinematic').click();
  await expect(page.getByTestId('dialogue-line')).toContainText('La cámara se aleja de la Forja');
});
