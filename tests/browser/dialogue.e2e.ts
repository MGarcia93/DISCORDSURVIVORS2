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

test('keeps the portrait slot inside the narrow layout', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/dialogue.html?fixture=alpha&case=full');
  const observed = await page.evaluate(async () => {
    const screenPath = '/narrative/dialogueScreen.ts';
    const screenModule = await import(screenPath);
    const root = document.getElementById('dialogue-root')!;
    const view = { sceneId: 'probe.scene', title: 'Probe', phase: 'active', oneShot: false,
      line: { id: 'probe.line', speakerId: 'probe.negro', speakerLabel: 'Negro', text: '¿Qué?' },
      choice: null, selection: null };
    screenModule.openDialogueScreen(root, view, {
      advance() { return { ok: true, view }; },
      choose() { return { ok: true, view }; },
    });
    const sheet = document.querySelector('.dialogue-portrait-sheet') as HTMLElement;
    const box = sheet.getBoundingClientRect();
    const backdrop = document.querySelector('.dialogue-backdrop') as HTMLCanvasElement | null;
    return { overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      size: Math.round(box.width), square: Math.round(box.width) === Math.round(box.height),
      backdrop: backdrop ? [backdrop.width, backdrop.height] : null,
      expression: document.querySelector('[data-testid="dialogue-portrait"]')?.getAttribute('data-expression') };
  });
  expect(observed.overflow).toBeLessThanOrEqual(0);
  expect(observed.square).toBe(true);
  expect(observed.size).toBeGreaterThan(60);
  expect(observed.size).toBeLessThanOrEqual(160);
  expect(observed.backdrop?.[0]).toBeGreaterThan(0);
  expect(observed.backdrop?.[1]).toBeGreaterThan(0);
  expect(observed.expression).toBe('neutral');
});

test('docks the same window without a stage when the presentation is stage', async ({ page }) => {
  await page.goto('/dialogue.html?fixture=alpha&case=full');
  await page.setViewportSize({ width: 390, height: 844 });
  const observed = await page.evaluate(async () => {
    const screenPath = '/narrative/dialogueScreen.ts';
    const screenModule = await import(screenPath);
    const root = document.getElementById('dialogue-root')!;
    const view = { sceneId: 'probe.scene', title: 'Probe', phase: 'active', oneShot: false,
      cast: [{ id: 'probe.negro', label: 'Negro' }],
      line: { id: 'probe.line', speakerId: 'probe.negro', speakerLabel: 'Negro', text: '¿Qué?' },
      choice: null, selection: null };
    screenModule.openDialogueScreen(root, view, {
      presentation: 'stage',
      advance() { return { ok: true, view }; },
      choose() { return { ok: true, view }; },
    });
    return {
      presentation: document.querySelector('[data-testid="dialogue-scene"]')?.getAttribute('data-presentation'),
      cast: document.querySelectorAll('.dialogue-cast-member').length,
      backdrop: document.querySelectorAll('.dialogue-backdrop').length,
      line: document.querySelector('[data-testid="dialogue-line"]')?.textContent,
      overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    };
  });
  expect(observed.presentation).toBe('stage');
  expect(observed.cast).toBe(0);
  expect(observed.backdrop).toBe(0);
  expect(observed.line).toBe('¿Qué?');
  expect(observed.overflow).toBeLessThanOrEqual(0);
});

test('keeps every cast member in the same slot and mirrors the right half', async ({ page }) => {
  await page.goto('/dialogue.html?fixture=alpha&case=full');
  const observed = await page.evaluate(async () => {
    const screenPath = '/narrative/dialogueScreen.ts';
    const screenModule = await import(screenPath);
    const root = document.getElementById('dialogue-root')!;
    const cast = [{ id: 'a', label: 'Negro' }, { id: 'b', label: 'Jhony' },
      { id: 'c', label: 'Papafrita' }, { id: 'd', label: 'Papasito' }];
    const view = { sceneId: 'probe', title: 'Probe', phase: 'active', oneShot: false, cast,
      line: { id: 'l1', speakerId: 'a', speakerLabel: 'Negro', text: 'Bueno, arrancamos.' },
      choice: null, selection: null };
    const screen = screenModule.openDialogueScreen(root, view, {
      advance() { return { ok: true, view }; }, choose() { return { ok: true, view }; },
    });
    const read = () => [...root.querySelectorAll('.dialogue-cast-member')].map((node: Element) => ({
      label: (node as HTMLElement).dataset.label, facing: (node as HTMLElement).dataset.facing,
      speaking: (node as HTMLElement).dataset.speaking,
    }));
    const first = read();
    screen.present({ ...view, line: { ...view.line, speakerId: 'd', speakerLabel: 'Papasito', text: 'JAJAJA, qué grande.', expression: 'laughing' } });
    const last = read();
    const mirroredExpression = root.querySelector('[data-speaking="true"]')?.getAttribute('data-expression') ?? null;
    screen.dispose();
    return { first, last, mirroredExpression };
  });
  expect(observed.first.map((entry) => entry.label)).toEqual(['Negro', 'Jhony', 'Papafrita', 'Papasito']);
  expect(observed.last.map((entry) => entry.label)).toEqual(['Negro', 'Jhony', 'Papafrita', 'Papasito']);
  expect(observed.first.map((entry) => entry.facing)).toEqual(['right', 'right', 'left', 'left']);
  expect(observed.last.map((entry) => entry.facing)).toEqual(['right', 'right', 'left', 'right']);
  expect(observed.first.map((entry) => entry.speaking)).toEqual(['true', 'false', 'false', 'false']);
  expect(observed.last.map((entry) => entry.speaking)).toEqual(['false', 'false', 'false', 'true']);
  // Preserve the authored laughter without reversing the baked lettering.
  expect(observed.mirroredExpression).toBe('laughing');
});

test('crops the cinematic portrait frame for the expression the line carries', async ({ page }) => {
  await page.goto('/dialogue.html?fixture=alpha&case=full');
  const observed = await page.evaluate(async () => {
    const screenPath = '/narrative/dialogueScreen.ts';
    const screenModule = await import(screenPath);
    const view = { sceneId: 'probe.scene', title: 'Probe', phase: 'active', oneShot: false,
      line: { id: 'probe.line', speakerId: 'probe.negro', speakerLabel: 'Negro', text: 'JAJAJA, bueno, arrancá.', expression: 'thinking' },
      choice: null, selection: null };
    const host = document.createElement('div');
    document.body.append(host);
    const screen = screenModule.openDialogueScreen(host, view, {
      advance() { return { ok: true, view }; },
      choose() { return { ok: true, view }; },
    });
    const figure = host.querySelector('[data-testid="dialogue-portrait"]') as HTMLElement | null;
    const sheet = host.querySelector('.dialogue-portrait-sheet') as HTMLElement | null;
    const style = sheet ? getComputedStyle(sheet) : null;
    const box = sheet?.getBoundingClientRect();
    const result = {
      character: figure?.dataset.character ?? null,
      expression: figure?.dataset.expression ?? null,
      image: style?.backgroundImage ?? '',
      position: style?.backgroundPosition ?? '',
      square: box ? Math.round(box.width) === Math.round(box.height) : false,
      size: box ? Math.round(box.width) : 0,
    };
    screen.present({ ...view, line: { ...view.line, speakerLabel: 'Goblin', text: 'Hola.' } });
    const withoutSheet = host.querySelectorAll('[data-testid="dialogue-portrait"]').length;
    screen.dispose();
    return { ...result, withoutSheet };
  });
  expect(observed.character).toBe('negro');
  expect(observed.expression).toBe('thinking');
  expect(observed.image).toContain('cinematic/negro');
  expect(observed.square).toBe(true);
  expect(observed.position).toBe(`-${3 * observed.size}px -${observed.size}px`);
  expect(observed.withoutSheet).toBe(0);
});
