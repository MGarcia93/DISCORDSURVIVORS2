import { describe, expect, test } from 'vitest';
import { validateNarrativeScene } from '../src/narrative/narrativeScene.js';
import type { NarrativeScene } from '../src/narrative/narrativeScene.js';
import { narrativeFixtures } from '../web/narrative/fixtures.js';

function scene(): NarrativeScene {
  return {
    schemaVersion: 1, id: 'probe.scene', title: 'Probe scene', oneShot: false,
    cast: [{ id: 'probe.guide', label: 'Guide' }, { id: 'probe.witness', label: 'Witness' }],
    steps: [
      { kind: 'line', id: 'probe.opening', speakerId: 'probe.guide', text: 'A line.' },
      { kind: 'variant', id: 'probe.reaction', variants: [
        { when: (context) => context.flags.tone === 'wary', speakerId: 'probe.witness', text: 'Wary.' },
        { speakerId: 'probe.witness', text: 'Fallback.' },
      ] },
      { kind: 'choice', id: 'probe.choice-step', choiceId: 'probe.choice', prompt: 'Which way?', options: [
        { id: 'left', label: 'Left', when: (context) => context.flags.scouted === true },
        { id: 'right', label: 'Right', flags: { route: 'right' } },
      ] },
    ],
  };
}

describe('narrative scene validation', () => {
  test('accepts both compatible development fixtures', () => {
    for (const fixture of narrativeFixtures) {
      expect(validateNarrativeScene(fixture.scene)).toMatchObject({ ok: true, runtimeReady: false });
    }
  });

  test('returns an isolated frozen copy while preserving condition callbacks', () => {
    const input = scene();
    const result = validateNarrativeScene(input);
    if (!result.ok) throw new Error(result.errors.join(', '));
    expect(Object.isFrozen(result.value)).toBe(true);
    expect(Object.isFrozen(result.value.steps)).toBe(true);
    const reaction = result.value.steps[1];
    expect(reaction?.kind).toBe('variant');
    if (reaction?.kind !== 'variant') return;
    expect(typeof reaction.variants[0]?.when).toBe('function');
    expect(input.steps).toHaveLength(3);
  });

  test('rejects duplicate identifiers, unknown speakers and invalid flags', () => {
    const source = scene();
    const first = source.steps[0]!;
    const duplicate: NarrativeScene = { ...source, steps: [first, first] };
    expect(validateNarrativeScene(duplicate)).toMatchObject({ ok: false, runtimeReady: false });
    const ghostSpeaker: NarrativeScene = { ...source,
      steps: [{ kind: 'line', id: 'probe.only', speakerId: 'probe.ghost', text: 'Boo.' }] };
    expect(validateNarrativeScene(ghostSpeaker)).toMatchObject({ ok: false, runtimeReady: false });
    const choiceStep = source.steps[2];
    if (choiceStep?.kind !== 'choice') throw new Error('Probe choice missing');
    const invalidFlag: NarrativeScene = { ...source, steps: [...source.steps.slice(0, 2), { ...choiceStep,
      options: [{ id: 'left', label: 'Left', flags: { route: { nested: true } as never } },
        { id: 'right', label: 'Right' }] }] };
    expect(validateNarrativeScene(invalidFlag)).toMatchObject({ ok: false, runtimeReady: false });
  });

  test('requires a variant fallback, a choice fallback and a terminal choice', () => {
    const source = scene();
    const noVariantFallback: NarrativeScene = { ...source, steps: [{ kind: 'variant', id: 'probe.variant', variants: [
      { when: () => true, speakerId: 'probe.guide', text: 'Conditional only.' },
    ] }] };
    expect(validateNarrativeScene(noVariantFallback)).toMatchObject({ ok: false, runtimeReady: false });
    const choiceStep = source.steps[2];
    if (choiceStep?.kind !== 'choice') throw new Error('Probe choice missing');
    const noChoiceFallback: NarrativeScene = { ...source, steps: [...source.steps.slice(0, 2), { ...choiceStep,
      options: [{ id: 'left', label: 'Left', when: () => true }, { id: 'right', label: 'Right', when: () => false }] }] };
    expect(validateNarrativeScene(noChoiceFallback)).toMatchObject({ ok: false, runtimeReady: false });
    const nonTerminal: NarrativeScene = { ...source,
      steps: [...source.steps, { kind: 'line', id: 'probe.after', speakerId: 'probe.guide', text: 'After.' }] };
    expect(validateNarrativeScene(nonTerminal)).toMatchObject({ ok: false, runtimeReady: false });
  });
});
