import { describe, expect, it, vi } from 'vitest';
import { openDeathScene } from '../src/narrative/deathScene.js';
import { createNarrativePlayer } from '../src/narrative/narrativeSession.js';
import type { NarrativeScene } from '../src/narrative/narrativeScene.js';
import type { StoryContext } from '../src/story/storyTypes.js';

const scene: NarrativeScene = { schemaVersion: 1, id: 'death.notice', title: 'Notice', oneShot: true,
  cast: [{ id: 'player', label: 'Player' }], steps: [{ kind: 'line', id: 'notice', speakerId: 'player', text: 'Still here.' }] };
const context: StoryContext = { flags: {}, actors: {}, members: {}, inventory: {}, history: [], results: {}, consumed: [] };
const death = { memberId: 'member-1', sheetId: 'sheet-1', encounterId: 'encounter-1' };

describe('optional confirmed-death playback', () => {
  it('preserves ownership bytes after an invalid binding or a stale load rejection', async () => {
    const player = createNarrativePlayer();
    const bytes = () => JSON.stringify([context, death, player.consumedScenes()]);
    const before = bytes();
    const input = { player, context, deaths: [death], isCurrent: () => true };
    expect(await openDeathScene({ ...input, binding: { id: scene.id, load: async () => ({ ...scene, oneShot: false }) } }))
      .toMatchObject({ ok: false, code: 'handler-failed' });
    expect(bytes()).toBe(before);
    let current = true;
    let reject!: (error: Error) => void;
    const pending = openDeathScene({ ...input, isCurrent: () => current,
      binding: { id: scene.id, load: () => new Promise<NarrativeScene>((_, fail) => { reject = fail; }) } });
    current = false;
    reject(new Error('Late failure'));
    expect(await pending).toBeNull();
    expect(bytes()).toBe(before);
  });

  it('does not load for absent binding, no confirmed death or consumed scene', async () => {
    const load = vi.fn(async () => scene);
    const base = { player: createNarrativePlayer(), context, deaths: [death], isCurrent: () => true };
    expect(await openDeathScene(base)).toBeNull();
    expect(await openDeathScene({ ...base, deaths: [], binding: { id: scene.id, load } })).toBeNull();
    expect(await openDeathScene({ ...base, player: createNarrativePlayer({ consumed: [scene.id] }),
      binding: { id: scene.id, load } })).toBeNull();
    expect(load).not.toHaveBeenCalled();
  });

  it('uses confirmed identity without mutating context and reoffers interrupted playback', async () => {
    const before = JSON.stringify(context);
    const player = createNarrativePlayer();
    const input = { player, context, deaths: [death], binding: { id: scene.id, load: async () => scene }, isCurrent: () => true };
    const opened = await openDeathScene(input);
    expect(opened?.ok).toBe(true);
    if (!opened?.ok) return;
    opened.value.dispose();
    expect(player.consumedScenes()).toEqual([]);
    const retry = await openDeathScene(input);
    expect(retry?.ok).toBe(true);
    if (!retry?.ok) return;
    expect(retry.value.advance().ok).toBe(true);
    expect(player.consumedScenes()).toEqual([scene.id]);
    expect(await openDeathScene(input)).toBeNull();
    expect(JSON.stringify(context)).toBe(before);
  });

  it('discards late loading from a replaced run and exposes loading/binding failures without consumption', async () => {
    let resolve!: (scene: NarrativeScene) => void;
    let current = true;
    const player = createNarrativePlayer();
    const base = { player, context, deaths: [death], isCurrent: () => current };
    const pending = openDeathScene({ ...base, binding: { id: scene.id,
      load: () => new Promise<NarrativeScene>((done) => { resolve = done; }) } });
    current = false;
    resolve(scene);
    expect(await pending).toBeNull();
    current = true;
    const failed = await openDeathScene({ ...base, binding: { id: scene.id, load: async () => { throw new Error('Unavailable'); } } });
    expect(failed).toMatchObject({ ok: false, message: 'Unavailable' });
    const wrong = await openDeathScene({ ...base, binding: { id: 'wrong', load: async () => scene } });
    expect(wrong?.ok).toBe(false);
    expect(player.consumedScenes()).toEqual([]);
  });
});
