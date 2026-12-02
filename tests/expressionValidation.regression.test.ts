import { expect, it } from 'vitest';
import { createHash } from 'node:crypto';
import { validateNarrativeScene } from '../src/narrative/narrativeScene.js';
import { createNarrativePlayer } from '../src/narrative/narrativeSession.js';
import { DIALOGUE_EXPRESSIONS } from '../src/narrative/dialogueExpression.js';
import { cinematicPortrait } from '../web/cinematicPortraits.js';

const context = {
  flags: {}, actors: {}, members: {}, inventory: {}, history: [], results: {}, consumed: [],
};
const hash = (value: unknown) => createHash('sha256').update(JSON.stringify(value)).digest('hex');
const scene = (expression: unknown) => ({
  schemaVersion: 1, id: 'probe', title: 'Probe', oneShot: false,
  cast: [{ id: 'a', label: 'Negro' }],
  steps: [{ kind: 'line', id: 'l', speakerId: 'a', text: 'JAJAJA!!! ¿zzz?', expression }],
});

it('rejects malformed expressions atomically through both entry forms', () => {
  for (const expression of ['', 'Angry', 'angry ', 'invented', null, false, 0, [], {}, undefined]) {
    for (const variant of [false, true]) {
      const input = scene(expression);
      if (variant) Object.assign(input, {
        steps: [{ kind: 'variant', id: 'v', variants: [{ speakerId: 'a', text: '!', expression }] }],
      });
      const before = hash([input, context]);
      const path = variant ? '$.steps[0].variants[0].expression' : '$.steps[0].expression';
      const message = `${path}: Unknown dialogue expression`;
      expect(validateNarrativeScene(input)).toEqual({ ok: false, errors: [message], runtimeReady: false });
      expect(createNarrativePlayer().open(input as never, context))
        .toEqual({ ok: false, code: 'invalid-command', message });
      expect(hash([input, context])).toBe(before);
    }
  }
});

it('preserves every authored frame despite conflicting text', () => {
  for (const expression of DIALOGUE_EXPRESSIONS) {
    const input = scene(expression);
    Object.assign(input, {
      steps: [...input.steps, { kind: 'variant', id: 'v', variants: [
        { speakerId: 'a', text: 'zzz', expression, when: () => true },
        { speakerId: 'a', text: 'fallback', expression: 'neutral' },
      ] }],
    });
    const opened = createNarrativePlayer().open(input as never, context);
    if (!opened.ok) throw new Error(opened.message);
    expect(opened.value.view().line?.expression).toBe(expression);
    opened.value.advance();
    expect(opened.value.view().line?.expression).toBe(expression);
    expect(cinematicPortrait('Negro', expression)?.expression).toBe(expression);
    for (const name of ['Tomy', 'Tomi', 'Bugbear', 'Espectador']) {
      expect(cinematicPortrait(name, expression)).toBeNull();
    }
  }
  const legacy = scene('neutral');
  delete (legacy.steps[0] as { expression?: unknown }).expression;
  expect(validateNarrativeScene(legacy).ok).toBe(true);
  const opened = createNarrativePlayer().open(legacy as never, context);
  if (!opened.ok) throw new Error(opened.message);
  expect(cinematicPortrait('Negro', opened.value.view().line?.expression)?.expression).toBe('neutral');
});
