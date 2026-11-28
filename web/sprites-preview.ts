import { SPRITE_STATES, spriteArt } from './sprites.js';
import type { SpriteState } from './sprites.js';

const LABELS: Record<SpriteState, string> = {
  idle: 'Idle',
  selected: 'Selected',
  prepare: 'Prepare',
  attack: 'Attack',
  hurt: 'Hurt',
  dead: 'Dead',
};

const host = document.querySelector<HTMLElement>('#strip');
if (host) {
  for (const state of SPRITE_STATES) {
    const figure = document.createElement('figure');
    const image = document.createElement('img');
    image.src = spriteArt(state);
    image.alt = `${LABELS[state]} sprite`;
    const caption = document.createElement('figcaption');
    caption.textContent = LABELS[state];
    figure.append(image, caption);
    host.append(figure);
  }
}
