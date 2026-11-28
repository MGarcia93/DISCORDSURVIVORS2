import { describe, expect, test } from 'vitest';
import { createNarrativePlayer } from '../src/narrative/narrativeSession.js';
import type { NarrativeSession } from '../src/narrative/narrativeSession.js';
import type { NarrativeScene } from '../src/narrative/narrativeScene.js';
import { narrativeContext, narrativeFixtures } from '../web/narrative/fixtures.js';

function fixture(id: string) {
  const found = narrativeFixtures.find((entry) => entry.id === id);
  if (!found) throw new Error(`Missing fixture ${id}`);
  return found;
}
const alpha = fixture('alpha');
const beta = fixture('beta');

function open(scene: NarrativeScene, context = narrativeContext(alpha, 'full')): NarrativeSession {
  const result = createNarrativePlayer().open(scene, context);
  if (!result.ok) throw new Error(result.message);
  return result.value;
}

describe('narrative playback session', () => {
  test('walks lines with explicit speaker labels and a conditional fallback', () => {
    const session = open(alpha.scene);
    expect(session.view()).toMatchObject({ sceneId: alpha.scene.id, phase: 'active',
      line: { speakerId: 'alpha.guide', speakerLabel: 'Guide', text: 'The road splits at the old milestone.' } });
    const next = session.advance();
    if (!next.ok) throw new Error(next.message);
    expect(next.value.line).toMatchObject({ speakerId: 'alpha.witness', speakerLabel: 'Witness',
      text: 'I have seen this marker before.' });
    const choice = session.advance();
    if (!choice.ok) throw new Error(choice.message);
    expect(choice.value).toMatchObject({ phase: 'awaiting-choice', line: null,
      choice: { choiceId: 'alpha.route', prompt: 'Which way?', options: [{ id: 'road', label: 'Follow the low road' }] } });
  });

  test('selects a dead-sheet line without reviving or mutating the read-only context', () => {
    const context = narrativeContext(alpha, 'dead-sheet');
    const before = JSON.stringify(context);
    const session = open(alpha.scene, context);
    session.advance();
    expect(session.view().line).toMatchObject({ speakerId: 'alpha.witness', speakerLabel: 'Witness',
      text: 'My sheet is gone, but the story still needs a voice.' });
    expect(JSON.stringify(context)).toBe(before);
  });

  test('honours absent-member and wary conditions before the unconditional fallback', () => {
    const absent = open(alpha.scene, narrativeContext(alpha, 'absent'));
    absent.advance();
    expect(absent.view().line).toMatchObject({ speakerId: 'alpha.guide',
      text: 'Only one set of footprints continues.' });
    const wary = open(alpha.scene, narrativeContext(alpha, 'wary'));
    wary.advance();
    expect(wary.view().line).toMatchObject({ speakerId: 'alpha.witness', text: 'We should not linger here.' });
  });

  test('offers only eligible options and commits exactly one choice proposal', () => {
    const scouted = narrativeContext(alpha, 'scouted');
    const session = open(alpha.scene, scouted);
    session.advance(); session.advance();
    const view = session.view();
    expect(view.choice?.options.map((option) => option.id)).toEqual(['ridge', 'road']);
    const prepared = session.prepareChoice('ridge');
    if (!prepared.ok) throw new Error(prepared.message);
    expect(prepared.value.proposal).toEqual({ choiceId: 'alpha.route', optionId: 'ridge', flags: { route: 'ridge' } });
    expect(session.view().phase).toBe('awaiting-choice');
    prepared.value.commit();
    expect(session.view()).toMatchObject({ phase: 'finished', choice: null,
      selection: { choiceId: 'alpha.route', optionId: 'ridge' } });
    expect(() => prepared.value.commit()).toThrow(/stale/i);
    expect(session.prepareChoice('road')).toMatchObject({ ok: false, code: 'ineligible' });
    expect(session.prepareChoice('missing')).toMatchObject({ ok: false, code: 'ineligible' });
  });

  test('rejects an option whose condition is not satisfied', () => {
    const session = open(alpha.scene, narrativeContext(alpha, 'full'));
    session.advance(); session.advance();
    expect(session.prepareChoice('ridge')).toMatchObject({ ok: false, code: 'ineligible' });
  });

  test('enforces one-shot scenes and keeps other scenes reopenable', () => {
    const player = createNarrativePlayer();
    const once = player.open(alpha.scene, narrativeContext(alpha, 'full'));
    if (!once.ok) throw new Error(once.message);
    once.value.advance(); once.value.advance();
    const prepared = once.value.prepareChoice('road');
    if (!prepared.ok) throw new Error(prepared.message);
    prepared.value.commit();
    expect(player.open(alpha.scene, narrativeContext(alpha, 'full'))).toMatchObject({ ok: true });
    const oneShot = { ...alpha.scene, id: 'alpha.one-shot', oneShot: true } satisfies NarrativeScene;
    const first = player.open(oneShot, narrativeContext(alpha, 'full'));
    if (!first.ok) throw new Error(first.message);
    first.value.advance(); first.value.advance();
    const choice = first.value.prepareChoice('road');
    if (!choice.ok) throw new Error(choice.message);
    choice.value.commit();
    expect(player.consumedScenes()).toContain('alpha.one-shot');
    expect(player.open(oneShot, narrativeContext(alpha, 'full'))).toMatchObject({ ok: false, code: 'ineligible' });
  });

  test('rejects a throwing condition without advancing or consuming the scene', () => {
    const player = createNarrativePlayer();
    const throwing: NarrativeScene = { schemaVersion: 1, id: 'probe.throwing', title: 'Throwing', oneShot: true,
      cast: [{ id: 'probe.speaker', label: 'Speaker' }],
      steps: [{ kind: 'line', id: 'probe.line', speakerId: 'probe.speaker', text: 'Never shown.',
        when: () => { throw new Error('boom'); } }] };
    expect(player.open(throwing, narrativeContext(alpha, 'full'))).toMatchObject({ ok: false, code: 'handler-failed' });
    expect(player.consumedScenes()).toEqual([]);
  });

  test('disposal is idempotent and closes playback actions', () => {
    const session = open(alpha.scene);
    session.dispose(); session.dispose();
    expect(session.advance()).toMatchObject({ ok: false, code: 'disposed' });
    expect(session.prepareChoice('road')).toMatchObject({ ok: false, code: 'disposed' });
  });

  test('the same session source serves the second compatible fixture with only content changes', () => {
    const first = open(alpha.scene);
    const second = open(beta.scene, narrativeContext(beta, 'full'));
    expect(first.view().title).toBe(alpha.scene.title);
    expect(second.view().title).toBe(beta.scene.title);
    expect(second.view().title).not.toBe(first.view().title);
    expect(second.view().line?.speakerLabel).toBe('Herald');
    first.advance(); second.advance();
    expect(second.view().line?.speakerLabel).toBe('Wanderer');
    expect(second.view().line?.text).not.toBe(first.view().line?.text);
  });
});
