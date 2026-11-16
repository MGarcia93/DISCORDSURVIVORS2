/**
 * Character sprite assets: the neutral battlefield pose and the face portrait for each of the four
 * approved allies. Attack, damage and death poses are not defined yet, so no expression state is
 * resolved here; portraits are their own artwork, not a crop of the battle figure.
 */
import negroFigure from './assets/figures/negro.png';
import jhonyFigure from './assets/figures/jhony.png';
import papasitoFigure from './assets/figures/papasito.png';
import papafritaFigure from './assets/figures/papafrita.png';
import negroNeutral from './assets/portraits/negro.png';
import jhonyNeutral from './assets/portraits/jhony.png';
import papasitoNeutral from './assets/portraits/papasito.png';
import papafritaNeutral from './assets/portraits/papafrita.png';

export type CharacterId = 'negro' | 'jhony' | 'papasito' | 'papafrita';

export const ALLY_CHARACTERS: readonly CharacterId[] = ['negro', 'jhony', 'papasito', 'papafrita'];

const FIGURES: Record<CharacterId, string> = {
  negro: negroFigure,
  jhony: jhonyFigure,
  papasito: papasitoFigure,
  papafrita: papafritaFigure,
};

const PORTRAITS: Record<CharacterId, string> = {
  negro: negroNeutral,
  jhony: jhonyNeutral,
  papasito: papasitoNeutral,
  papafrita: papafritaNeutral,
};

/** Positions cycle through the four approved allies, so the test battle shows four distinct characters. */
export function characterAt(position: number): CharacterId {
  return ALLY_CHARACTERS[Math.abs(position) % ALLY_CHARACTERS.length]!;
}

export function figureArt(character: CharacterId): string {
  return FIGURES[character];
}

/** One face per character today. State-driven expressions arrive with their own exported artwork. */
export function portraitArt(character: CharacterId): string {
  return PORTRAITS[character];
}
