import type { AudioCatalog, AudioCatalogEntry } from './catalog.js';

const entries: readonly AudioCatalogEntry[] = [
  { id: 'menu-theme', file: '/assets/audio/music/menu-theme.mp3', role: 'music', loop: true, gain: 0.8 },
  { id: 'battle-theme', file: '/assets/audio/music/battle-theme.mp3', role: 'music', loop: true, gain: 0.8 },
  { id: 'chapter-1-theme', file: '/assets/audio/music/chapter-1-theme.mp3', role: 'music', loop: true, gain: 0.8 },
  { id: 'chapter-2-theme', file: '/assets/audio/music/chapter-2-theme.mp3', role: 'music', loop: true, gain: 0.8 },
  { id: 'chapter-3-theme', file: '/assets/audio/music/chapter-3-theme.mp3', role: 'music', loop: true, gain: 0.8 },
  { id: 'chapter-4-theme', file: '/assets/audio/music/chapter-4-theme.mp3', role: 'music', loop: true, gain: 0.8 },
  { id: 'boss-theme', file: '/assets/audio/music/boss-theme.mp3', role: 'music', loop: true, gain: 0.9 },
  { id: 'rest-theme', file: '/assets/audio/music/rest-theme.mp3', role: 'music', loop: true, gain: 0.75 },
  { id: 'prologue-theme', file: '/assets/audio/music/prologue-theme.mp3', role: 'music', loop: true, gain: 0.85 },
  { id: 'amb-bird-a', file: '/assets/audio/ambience/amb-bird-a.mp3', role: 'ambience', loop: false, gain: 0.9 },
  { id: 'amb-bird-b', file: '/assets/audio/ambience/amb-bird-b.mp3', role: 'ambience', loop: false, gain: 0.9 },
  { id: 'amb-bird-c', file: '/assets/audio/ambience/amb-bird-c.mp3', role: 'ambience', loop: false, gain: 0.9 },
  { id: 'amb-cricket-a', file: '/assets/audio/ambience/amb-cricket-a.mp3', role: 'ambience', loop: false, gain: 0.8 },
  { id: 'amb-cricket-b', file: '/assets/audio/ambience/amb-cricket-b.mp3', role: 'ambience', loop: false, gain: 0.8 },
  { id: 'amb-leaves-a', file: '/assets/audio/ambience/amb-leaves-a.mp3', role: 'ambience', loop: false, gain: 0.8 },
  { id: 'amb-drip-a', file: '/assets/audio/ambience/amb-drip-a.mp3', role: 'ambience', loop: false, gain: 0.9 },
  { id: 'amb-drip-b', file: '/assets/audio/ambience/amb-drip-b.mp3', role: 'ambience', loop: false, gain: 0.9 },
  { id: 'amb-drip-c', file: '/assets/audio/ambience/amb-drip-c.mp3', role: 'ambience', loop: false, gain: 0.9 },
  { id: 'sfx-swing', file: '/assets/audio/sfx/sfx-swing.wav', role: 'effect', loop: false, gain: 0.8 },
  { id: 'sfx-hit', file: '/assets/audio/sfx/sfx-hit.wav', role: 'effect', loop: false, gain: 0.85 },
  { id: 'sfx-miss', file: '/assets/audio/sfx/sfx-miss.wav', role: 'effect', loop: false, gain: 0.7 },
  { id: 'sfx-heal', file: '/assets/audio/sfx/sfx-heal.wav', role: 'effect', loop: false, gain: 0.8 },
  { id: 'sfx-bow', file: '/assets/audio/sfx/sfx-bow.wav', role: 'effect', loop: false, gain: 0.85 },
  { id: 'sfx-spell', file: '/assets/audio/sfx/sfx-spell.wav', role: 'effect', loop: false, gain: 0.8 },
  { id: 'sfx-fist', file: '/assets/audio/sfx/sfx-fist.wav', role: 'effect', loop: false, gain: 0.8 },
  { id: 'sfx-bite', file: '/assets/audio/sfx/sfx-bite.wav', role: 'effect', loop: false, gain: 0.85 },
  { id: 'sfx-claw', file: '/assets/audio/sfx/sfx-claw.wav', role: 'effect', loop: false, gain: 0.8 },
  { id: 'ui-confirm', file: '/assets/audio/sfx/ui-confirm.wav', role: 'ui', loop: false, gain: 0.4 },
  { id: 'ui-cancel', file: '/assets/audio/sfx/ui-cancel.wav', role: 'ui', loop: false, gain: 0.4 },
  { id: 'ui-open', file: '/assets/audio/sfx/ui-open.wav', role: 'ui', loop: false, gain: 0.4 },
  { id: 'ui-error', file: '/assets/audio/sfx/ui-error.wav', role: 'ui', loop: false, gain: 0.55 },
];

/**
 * Principal sound set. IDs are kebab-case so the same value is valid as authored content.
 * Music and ambience are looped MP3; effects are short WAV so they start without decoder padding.
 */
export const audioCatalog: AudioCatalog = Object.freeze({ entries: Object.freeze(entries) });
