import { audioCatalog } from './catalogData.js';
import { createAudioPlayer } from './player.js';
import { createAmbienceScheduler } from './ambience.js';
import { createAudioSettings, normalizeAudioLevels } from './settings.js';
import type { AudioLevels, AudioSaveResult, AudioStoragePort } from './settings.js';

/** Global game audio: menu, HUD and shared one-shots belong here, not to a story or ability. */
export const gameAudioIds = Object.freeze({
  menuMusic: 'menu-theme',
  battleMusic: 'battle-theme',
  bossMusic: 'boss-theme',
  restMusic: 'rest-theme',
  prologueMusic: 'prologue-theme',
  ui: Object.freeze({
    confirm: 'ui-confirm',
    cancel: 'ui-cancel',
    open: 'ui-open',
    error: 'ui-error',
  }),
});

export interface GameAudio {
  readonly levels: AudioLevels;
  setLevels(levels: AudioLevels): AudioSaveResult;
  playUi(id: string | undefined): void;
  setMusic(id: string | undefined): void;
  /** Starts or replaces the sparse place ambience for the current activity. */
  startAmbience(ids: readonly string[]): void;
  stopAmbience(): void;
  playEffect(id: string | undefined): void;
  missing(): readonly string[];
  dispose(): void;
}

/** One composition per application session; preferences outlive it in storage. */
export function createGameAudio(access: () => AudioStoragePort): GameAudio {
  const settings = createAudioSettings(access);
  let levels = settings.read();
  const player = createAudioPlayer({ catalog: audioCatalog, levels });
  const ambience = createAmbienceScheduler({ play: (id) => player.playAmbience(id) });
  return {
    get levels() { return levels; },
    setLevels(next) {
      levels = normalizeAudioLevels(next);
      player.setLevels(levels);
      return settings.write(levels);
    },
    playUi(id) { player.playUi(id); },
    setMusic(id) { player.setMusic(id); },
    startAmbience(ids) { ambience.start(ids); },
    stopAmbience() { ambience.stop(); },
    playEffect(id) { player.playEffect(id); },
    missing() { return player.missing(); },
    dispose() {
      ambience.dispose();
      player.dispose();
    },
  };
}
