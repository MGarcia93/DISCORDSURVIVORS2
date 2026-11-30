/**
 * Traced battle sprites per approved character.
 *
 * Each state is a pixel-art SVG traced from the owner-supplied reference sheet (same method as the
 * Maxi set) on a shared 135x95 canvas with the feet baseline at y=88 and the body centre at x=67.
 * `idle`, `selected` and `hurt` are wired into the board; the remaining states are kept for later
 * animation work.
 */
import type { CharacterId } from './characters.js';
import negroIdle from './assets/sprites/negro/idle.svg';
import negroSelected from './assets/sprites/negro/selected.svg';
import negroHurt from './assets/sprites/negro/hurt.svg';
import jhonyIdle from './assets/sprites/jhony/idle.svg';
import jhonySelected from './assets/sprites/jhony/selected.svg';
import jhonyHurt from './assets/sprites/jhony/hurt.svg';
import papasitoIdle from './assets/sprites/papasito/idle.svg';
import papasitoSelected from './assets/sprites/papasito/selected.svg';
import papasitoHurt from './assets/sprites/papasito/hurt.svg';
import papafritaIdle from './assets/sprites/papafrita/idle.svg';
import papafritaSelected from './assets/sprites/papafrita/selected.svg';
import papafritaHurt from './assets/sprites/papafrita/hurt.svg';
import negroWalk0 from './assets/sprites/negro-front/walk0.svg';
import negroWalk1 from './assets/sprites/negro-front/walk1.svg';
import negroWalk2 from './assets/sprites/negro-front/walk2.svg';
import negroWalk3 from './assets/sprites/negro-front/walk3.svg';
import negroWalk4 from './assets/sprites/negro-front/walk4.svg';
import negroWalk5 from './assets/sprites/negro-front/walk5.svg';
import negroWalk6 from './assets/sprites/negro-front/walk6.svg';
import negroWalk7 from './assets/sprites/negro-front/walk7.svg';

export type CharacterSpriteState = 'idle' | 'selected' | 'hurt';

const SPRITES: Record<CharacterId, Record<CharacterSpriteState, string>> = {
  negro: { idle: negroIdle, selected: negroSelected, hurt: negroHurt },
  jhony: { idle: jhonyIdle, selected: jhonySelected, hurt: jhonyHurt },
  papasito: { idle: papasitoIdle, selected: papasitoSelected, hurt: papasitoHurt },
  papafrita: { idle: papafritaIdle, selected: papafritaSelected, hurt: papafritaHurt },
};

/** Traced sprite URL for one character and wired state. */
export function characterSprite(character: CharacterId, state: CharacterSpriteState): string {
  return SPRITES[character][state];
}

/** Real walk cycle traced from the owner-supplied animation sheet (front view). */
const WALK: Partial<Record<CharacterId, readonly string[]>> = {
  negro: [negroWalk0, negroWalk1, negroWalk2, negroWalk3, negroWalk4, negroWalk5, negroWalk6, negroWalk7],
};

export function characterWalk(character: CharacterId): readonly string[] | null {
  return WALK[character] ?? null;
}

export const CHARACTER_SPRITE_STATES: readonly CharacterSpriteState[] = ['idle', 'selected', 'hurt'];
