import { describe, expect, test } from 'vitest';
import { validateNarrativeScene } from '../src/narrative/narrativeScene.js';
import { createNarrativePlayer } from '../src/narrative/narrativeSession.js';
import type { NarrativeScene } from '../src/narrative/narrativeScene.js';
import { narrativeContext, narrativeFixtures } from '../web/narrative/fixtures.js';
import type { StoryContext } from '../src/story/storyTypes.js';

const alpha = narrativeFixtures[0]!;
const ctx = (over: Partial<StoryContext> = {}): StoryContext => ({
  flags: {}, actors: {}, members: {}, inventory: {}, history: [], results: {}, consumed: [], ...over,
});
function base(): NarrativeScene {
  return {
    schemaVersion: 1, id: 'probe.scene', title: 'Probe', oneShot: false,
    cast: [{ id: 'a', label: 'A' }, { id: 'b', label: 'B' }],
    steps: [
      { kind: 'line', id: 'l1', speakerId: 'a', text: 'first', when: (c) => c.flags.skip !== true },
      { kind: 'line', id: 'l2', speakerId: 'b', text: 'second' },
      { kind: 'variant', id: 'v1', variants: [
        { when: (c) => c.flags.x === 'one', speakerId: 'b', text: 'one' },
        { speakerId: 'a', text: 'fallback' },
      ] },
      { kind: 'choice', id: 'c1', choiceId: 'ch', prompt: 'Pick', options: [
        { id: 'o1', label: 'O1', when: (c) => c.flags.open === true, flags: { chosen: 'o1', n: 1, ok: true, nil: null } },
        { id: 'o2', label: 'O2', flags: { chosen: 'o2' } },
      ] },
    ],
  };
}
function open(scene: NarrativeScene, context = ctx()) {
  const result = createNarrativePlayer().open(scene, context);
  if (!result.ok) throw new Error(`${result.code}: ${result.message}`);
  return result.value;
}

describe('T7 independent: scene validation', () => {
  test('rejects wrong version, unknown fields/speakers, duplicate IDs and non-terminal choices', () => {
    expect(validateNarrativeScene({ ...base(), schemaVersion: 2 })).toMatchObject({ ok: false });
    expect(validateNarrativeScene({ ...base(), extra: 1 })).toMatchObject({ ok: false });
    expect(validateNarrativeScene({ ...base(), cast: [{ id: 'a', label: 'A' }, { id: 'a', label: 'B' }] })).toMatchObject({ ok: false });
    expect(validateNarrativeScene({ ...base(), steps: [{ kind: 'line', id: 'x', speakerId: 'ghost', text: 't' }] })).toMatchObject({ ok: false });
    const s = base();
    expect(validateNarrativeScene({ ...s, steps: [s.steps[0]!, s.steps[0]!, s.steps[2]!, s.steps[3]!] })).toMatchObject({ ok: false });
    expect(validateNarrativeScene({ ...s, steps: [s.steps[3]!, s.steps[0]!] })).toMatchObject({ ok: false });
  });
  test('rejects conditional fallbacks and unguarded non-fallback entries', () => {
    expect(validateNarrativeScene({ ...base(), steps: [{ kind: 'variant', id: 'v', variants: [
      { when: () => true, speakerId: 'a', text: 'only' }] }] })).toMatchObject({ ok: false });
    expect(validateNarrativeScene({ ...base(), steps: [{ kind: 'variant', id: 'v', variants: [
      { speakerId: 'a', text: 'unguarded' }, { speakerId: 'a', text: 'fallback' }] }] })).toMatchObject({ ok: false });
    const s = base();
    const choice = s.steps[3]!;
    expect(validateNarrativeScene({ ...s, steps: [{ ...choice, options: [
      { id: 'a1', label: 'A', when: () => true }, { id: 'a2', label: 'B', when: () => false }] } as never] })).toMatchObject({ ok: false });
    expect(validateNarrativeScene({ ...s, steps: [{ ...choice, options: [
      { id: 'only', label: 'Only' }] } as never] })).toMatchObject({ ok: false });
  });
  test('accepts only scalar flags and never executes conditions', () => {
    const s = base();
    const choice = s.steps[3]! as Extract<NarrativeScene['steps'][number], { kind: 'choice' }>;
    for (const bad of [{ n: { nested: true } }, { n: [1] }, { n: Number.NaN }, { n: undefined }]) {
      expect(validateNarrativeScene({ ...s, steps: [{ ...choice,
        options: [{ ...choice.options[0]!, flags: bad as never }, choice.options[1]!] }] })).toMatchObject({ ok: false });
    }
    let calls = 0;
    const spied: NarrativeScene = { ...s, steps: [
      { kind: 'line', id: 'l1', speakerId: 'a', text: 'first', when: () => { calls++; return true; } },
      ...s.steps.slice(1)] };
    expect(validateNarrativeScene(spied).ok).toBe(true);
    expect(calls).toBe(0);
  });
  test('validation returns an isolated copy and leaves the caller object untouched', () => {
    const input = base();
    const result = validateNarrativeScene(input);
    if (!result.ok) throw new Error(result.errors.join('; '));
    expect(result.value).not.toBe(input);
    expect(Object.isFrozen(input)).toBe(false);
    expect(Object.isFrozen(result.value)).toBe(true);
  });
});
describe('T7 independent: playback', () => {
  test('skipped lines, first-matching variant order and fixture context variants', () => {
    expect(open(base(), ctx({ flags: { skip: true } })).view().line).toMatchObject({ id: 'l2', speakerId: 'b' });
    const s = open(base());
    s.advance(); s.advance();
    expect(s.view().line).toMatchObject({ id: 'v1', speakerId: 'a', text: 'fallback' });
    const one = open(base(), ctx({ flags: { x: 'one' } }));
    one.advance(); one.advance();
    expect(one.view().line).toMatchObject({ speakerId: 'b', text: 'one' });
    const dead = open(alpha.scene, narrativeContext(alpha, 'dead-sheet'));
    dead.advance();
    expect(dead.view().line).toMatchObject({ speakerId: 'alpha.witness',
      text: 'My sheet is gone, but the story still needs a voice.' });
  });
  test('offers eligible options only and keeps the context byte-identical', () => {
    const context = narrativeContext(alpha, 'scouted');
    const before = JSON.stringify(context);
    const s = open(alpha.scene, context);
    s.advance(); s.advance();
    expect(s.view().choice?.options.map((option) => option.id)).toEqual(['ridge', 'road']);
    const prepared = s.prepareChoice('ridge');
    if (!prepared.ok) throw new Error(prepared.message);
    expect(prepared.value.proposal).toEqual({ choiceId: 'alpha.route', optionId: 'ridge', flags: { route: 'ridge' } });
    prepared.value.commit();
    expect(s.view()).toMatchObject({ phase: 'finished', selection: { choiceId: 'alpha.route', optionId: 'ridge' } });
    expect(JSON.stringify(context)).toBe(before);
  });
  test('superseded prepare is rejected atomically and commit is single-use', () => {
    const s = open(base(), ctx({ flags: { open: true } }));
    s.advance(); s.advance(); s.advance();
    const first = s.prepareChoice('o1');
    const second = s.prepareChoice('o2');
    if (!first.ok || !second.ok) throw new Error('prepare failed');
    expect(() => first.value.commit()).toThrow(/stale/i);
    expect(s.view()).toMatchObject({ phase: 'awaiting-choice', selection: null });
    second.value.commit();
    expect(() => second.value.commit()).toThrow(/stale/i);
    expect(s.view().selection).toEqual({ choiceId: 'ch', optionId: 'o2' });
    expect(s.prepareChoice('o2')).toMatchObject({ ok: false, code: 'ineligible' });
  });
  test('throwing or nonboolean predicates reject handler-failed without advancing or consuming', () => {
    const player = createNarrativePlayer();
    const scene: NarrativeScene = { ...base(), id: 'probe.throw', oneShot: true, steps: [
      { kind: 'line', id: 'ok', speakerId: 'a', text: 'visible' },
      { kind: 'line', id: 'boom', speakerId: 'a', text: 'never', when: () => { throw new Error('boom'); } },
    ] };
    const s = player.open(scene, ctx());
    if (!s.ok) throw new Error(s.message);
    const before = s.value.view();
    expect(s.value.advance()).toMatchObject({ ok: false, code: 'handler-failed' });
    expect(s.value.view()).toEqual(before);
    expect(player.consumedScenes()).toEqual([]);
    const nonboolean: NarrativeScene = { ...base(), steps: [
      { kind: 'line', id: 'x', speakerId: 'a', text: 'x', when: (() => 0) as never },
      { kind: 'line', id: 'y', speakerId: 'a', text: 'y' }] };
    expect(player.open(nonboolean, ctx())).toMatchObject({ ok: false, code: 'handler-failed' });
  });
  test('one-shot consumption is per player lifetime and unfinished opens stay open', () => {
    const once: NarrativeScene = { ...base(), id: 'probe.once', oneShot: true };
    const player = createNarrativePlayer();
    const unfinished = player.open(once, ctx());
    if (!unfinished.ok) throw new Error(unfinished.message);
    unfinished.value.dispose();
    expect(player.open(once, ctx())).toMatchObject({ ok: true });
    const done = player.open(once, ctx());
    if (!done.ok) throw new Error(done.message);
    done.value.advance(); done.value.advance(); done.value.advance();
    const choice = done.value.prepareChoice('o2');
    if (!choice.ok) throw new Error(choice.message);
    choice.value.commit();
    expect(player.consumedScenes()).toEqual(['probe.once']);
    expect(player.open(once, ctx())).toMatchObject({ ok: false, code: 'ineligible' });
    expect(createNarrativePlayer().open(once, ctx())).toMatchObject({ ok: true });
    expect(createNarrativePlayer({ consumed: ['probe.once'] }).open(once, ctx())).toMatchObject({ ok: false, code: 'ineligible' });
  });
  test('dispose is idempotent, later actions reject and a prepared commit throws', () => {
    const s = open(base(), ctx({ flags: { open: true } }));
    s.advance(); s.advance(); s.advance();
    const pending = s.prepareChoice('o2');
    if (!pending.ok) throw new Error(pending.message);
    s.dispose(); s.dispose();
    expect(s.advance()).toMatchObject({ ok: false, code: 'disposed' });
    expect(s.prepareChoice('o2')).toMatchObject({ ok: false, code: 'disposed' });
    expect(() => pending.value.commit()).toThrow(/disposed/i);
  });
});
