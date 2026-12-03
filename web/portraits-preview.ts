import { CINEMATIC_CHARACTERS, CINEMATIC_EXPRESSIONS, cinematicSheet, expressionFrame } from './cinematicPortraits.js';
import type { CinematicCharacter, CinematicExpression } from './cinematicPortraits.js';

/** Development preview only: every expression of every shipped sheet, in its dialogue slot. */
const LABELS: Readonly<Record<CinematicCharacter, string>> = {
  negro: 'Negro',
  jhony: 'Jhony',
  papafrita: 'Papafrita',
  papasito: 'Papasito',
  solago: 'Solago',
  warrior: 'Warrior',
  maxi_blanco: 'Maxi Blanco',
  tomi: 'Tomi',
};

const EXPRESSION_LABELS: Readonly<Record<CinematicExpression, string>> = {
  neutral: 'Neutral',
  talking: 'Talking',
  angry: 'Angry',
  shouting: 'Shouting',
  surprised: 'Surprised',
  laughing: 'Laughing',
  smug: 'Smug',
  thinking: 'Thinking',
  uncomfortable: 'Uncomfortable',
  confused: 'Confused',
  bored: 'Bored',
  sleeping: 'Sleeping',
};

function portrait(element: HTMLElement, character: CinematicCharacter, expression: CinematicExpression): void {
  const frame = expressionFrame(expression);
  element.style.backgroundImage = `url("${cinematicSheet(character)}")`;
  element.style.backgroundRepeat = 'no-repeat';
  element.style.backgroundSize = '400% 300%';
  element.style.backgroundPosition = `${(frame.column / 3) * 100}% ${(frame.row / 2) * 100}%`;
}

const host = document.querySelector<HTMLElement>('#sheets');
if (host) {
  for (const character of CINEMATIC_CHARACTERS) {
    const section = document.createElement('section');
    const title = document.createElement('h2');
    title.textContent = LABELS[character];
    const strip = document.createElement('div');
    strip.className = 'strip';
    for (const expression of CINEMATIC_EXPRESSIONS) {
      const figure = document.createElement('figure');
      const element = document.createElement('div');
      element.className = 'frame';
      element.setAttribute('role', 'img');
      element.setAttribute('aria-label', `${LABELS[character]} ${expression}`);
      portrait(element, character, expression);
      const caption = document.createElement('figcaption');
      caption.textContent = EXPRESSION_LABELS[expression];
      figure.append(element, caption);
      strip.append(figure);
    }
    section.append(title, strip);
    host.append(section);
  }
}
