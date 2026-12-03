/**
 * Player-owned mixer preferences. Four buses: master multiplies music, ambience and effects.
 * DOM-free so the same module runs in vitest and in the browser bundle.
 */
export interface AudioLevels {
  readonly master: number;
  readonly music: number;
  readonly ambience: number;
  readonly effects: number;
}

export type AudioBus = keyof AudioLevels;

export const audioBuses: readonly AudioBus[] = Object.freeze(['master', 'music', 'ambience', 'effects']);

export const defaultAudioLevels: AudioLevels = Object.freeze({
  master: 0.7,
  music: 0.5,
  ambience: 0.45,
  effects: 0.65,
});

/** Separate key from campaign slots: preferences survive saves and map to no game progress. */
export const audioSettingsKey = 'ds2.audio.settings';

export interface AudioStoragePort {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export type AudioSaveResult =
  | { readonly ok: true }
  | { readonly ok: false; readonly message: string };

/** Clamp to 0..1; anything that is not a finite number keeps the provided fallback. */
export function clampLevel(value: unknown, fallback: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  return Math.min(1, Math.max(0, value));
}

/** Tolerant decode: a missing or invalid bus keeps its own default instead of failing the whole read. */
export function normalizeAudioLevels(input: unknown): AudioLevels {
  const row = typeof input === 'object' && input !== null && !Array.isArray(input)
    ? input as Record<string, unknown> : {};
  return Object.freeze({
    master: clampLevel(row.master, defaultAudioLevels.master),
    music: clampLevel(row.music, defaultAudioLevels.music),
    ambience: clampLevel(row.ambience, defaultAudioLevels.ambience),
    effects: clampLevel(row.effects, defaultAudioLevels.effects),
  });
}

/** Effective linear gain for one bus. Master is not multiplied by itself. */
export function effectiveGain(levels: AudioLevels, bus: AudioBus): number {
  return bus === 'master' ? levels.master : levels.master * levels[bus];
}

function messageOf(cause: unknown): string {
  return cause instanceof Error ? cause.message : String(cause);
}

/** Persisted preferences never throw: obtaining storage itself may fail. */
export function createAudioSettings(access: () => AudioStoragePort) {
  return {
    read(): AudioLevels {
      try {
        const raw = access().getItem(audioSettingsKey);
        return raw === null ? defaultAudioLevels : normalizeAudioLevels(JSON.parse(raw));
      } catch {
        return defaultAudioLevels;
      }
    },
    write(levels: AudioLevels): AudioSaveResult {
      const normalized = normalizeAudioLevels(levels);
      try {
        access().setItem(audioSettingsKey, JSON.stringify(normalized));
        return { ok: true };
      } catch (cause) {
        return { ok: false, message: `Audio settings storage failed: ${messageOf(cause)}` };
      }
    },
  };
}
