import { describe, expect, it } from 'vitest';
import {
  audioSettingsKey, clampLevel, createAudioSettings, defaultAudioLevels, effectiveGain, normalizeAudioLevels,
} from '../web/audio/settings.js';
import type { AudioStoragePort } from '../web/audio/settings.js';

function memoryStore(initial: Record<string, string> = {}): { port: AudioStoragePort; values: Map<string, string> } {
  const values = new Map(Object.entries(initial));
  return {
    values,
    port: {
      getItem: (key) => values.get(key) ?? null,
      setItem: (key, value) => { values.set(key, value); },
    },
  };
}

describe('audio settings', () => {
  it('reads defaults when nothing was stored', () => {
    expect(createAudioSettings(() => memoryStore().port).read()).toEqual(defaultAudioLevels);
  });

  it('persists and reads back the four buses', () => {
    const store = memoryStore();
    const settings = createAudioSettings(() => store.port);
    expect(settings.write({ master: 0.5, music: 0.25, ambience: 0.75, effects: 1 }) ).toEqual({ ok: true });
    expect(JSON.parse(store.values.get(audioSettingsKey)!)).toEqual({ master: 0.5, music: 0.25, ambience: 0.75, effects: 1 });
    expect(settings.read()).toEqual({ master: 0.5, music: 0.25, ambience: 0.75, effects: 1 });
  });

  it('clamps out-of-range values and keeps defaults for invalid buses', () => {
    const levels = normalizeAudioLevels({ master: 4, music: -2, ambience: 'loud' });
    expect(levels.master).toBe(1);
    expect(levels.music).toBe(0);
    expect(levels.ambience).toBe(defaultAudioLevels.ambience);
    expect(levels.effects).toBe(defaultAudioLevels.effects);
  });

  it('falls back to defaults on corrupt JSON and on storage failure', () => {
    const corrupt = memoryStore({ [audioSettingsKey]: '{not json' });
    expect(createAudioSettings(() => corrupt.port).read()).toEqual(defaultAudioLevels);
    const failing = createAudioSettings(() => { throw new Error('blocked'); });
    expect(failing.read()).toEqual(defaultAudioLevels);
    expect(failing.write(defaultAudioLevels)).toEqual({ ok: false, message: 'Audio settings storage failed: blocked' });
  });

  it('scales non-master buses by master and leaves master unscaled', () => {
    const levels = { master: 0.5, music: 0.4, ambience: 0.8, effects: 0.6 };
    expect(effectiveGain(levels, 'master')).toBe(0.5);
    expect(effectiveGain(levels, 'music')).toBeCloseTo(0.2);
    expect(effectiveGain(levels, 'ambience')).toBeCloseTo(0.4);
    expect(effectiveGain(levels, 'effects')).toBeCloseTo(0.3);
  });

  it('clamps a level to 0..1 and ignores non-finite input', () => {
    expect(clampLevel(1.5, 0.5)).toBe(1);
    expect(clampLevel(-1, 0.5)).toBe(0);
    expect(clampLevel(Number.NaN, 0.5)).toBe(0.5);
    expect(clampLevel('0.3', 0.5)).toBe(0.5);
  });
});
