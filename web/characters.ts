/**
 * Character sprite assets. Portraits are their own expression artwork, not a crop of the battle
 * figure: the slot is square and the asset is authored square per expression. Only `neutral`
 * exists today; the resolver falls back to it until more expressions are supplied.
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
export type PortraitExpression = 'neutral' | 'hurt' | 'downed';

export const ALLY_CHARACTERS: readonly CharacterId[] = ['negro', 'jhony', 'papasito', 'papafrita'];

const FIGURES: Record<CharacterId, string> = {
  negro: negroFigure,
  jhony: jhonyFigure,
  papasito: papasitoFigure,
  papafrita: papafritaFigure,
};

const EXPRESSIONS: Record<CharacterId, Partial<Record<PortraitExpression, string>>> = {
  negro: { neutral: negroNeutral },
  jhony: { neutral: jhonyNeutral },
  papasito: { neutral: papasitoNeutral },
  papafrita: { neutral: papafritaNeutral },
};

/** Positions cycle through the four approved allies, so the test battle shows four distinct characters. */
export function characterAt(position: number): CharacterId {
  return ALLY_CHARACTERS[Math.abs(position) % ALLY_CHARACTERS.length]!;
}

export function figureArt(character: CharacterId): string {
  return FIGURES[character];
}

/** Missing expressions fall back to neutral instead of breaking the frame. */
export function portraitArt(character: CharacterId, expression: PortraitExpression = 'neutral'): string {
  return EXPRESSIONS[character][expression] ?? EXPRESSIONS[character].neutral!;
}

export interface ExpressionOwner {
  readonly status: string;
  readonly hp: number;
  readonly maxHp: number;
}

/** Portrait choice follows the live combat snapshot, never a hardcoded mood. */
export function expressionFor(actor: ExpressionOwner): PortraitExpression {
  if (actor.status !== 'alive') return 'downed';
  return actor.hp * 2 <= actor.maxHp ? 'hurt' : 'neutral';
}
