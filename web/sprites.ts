/**
 * Tactical battle sprite assets in the approved reference style.
 *
 * Each state is a traced, crisp pixel-art SVG on a shared 135x95 canvas, so every pose keeps the
 * same feet baseline and body centre. Presentation only: no combat rules or statistics live here.
 */

import idleArt from './assets/sprites/mage/idle.svg';
import selectedArt from './assets/sprites/mage/selected.svg';
import prepareArt from './assets/sprites/mage/prepare.svg';
import attackArt from './assets/sprites/mage/attack.svg';
import hurtArt from './assets/sprites/mage/hurt.svg';
import deadArt from './assets/sprites/mage/dead.svg';

export type SpriteState = 'idle' | 'selected' | 'prepare' | 'attack' | 'hurt' | 'dead';

export const SPRITE_STATES: readonly SpriteState[] = [
  'idle', 'selected', 'prepare', 'attack', 'hurt', 'dead',
];

const ART: Record<SpriteState, string> = {
  idle: idleArt,
  selected: selectedArt,
  prepare: prepareArt,
  attack: attackArt,
  hurt: hurtArt,
  dead: deadArt,
};

/** Return the asset URL for one state; unknown values fall back to `idle`. */
export function spriteArt(state: SpriteState): string {
  return ART[state] ?? ART.idle;
}
