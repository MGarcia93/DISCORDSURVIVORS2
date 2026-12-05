import { drawElNegro, drawJhony, drawPapafrita, drawPapazito, drawSolago, drawWarrior } from './ds1/sprites';
import { drawMaxiBlanco } from './ds1/maxi-blanco';

/**
 * The first game's procedural cast and conversation portraits, vendored from
 * the last cinematic. The prologue starts in that art language, before the
 * portal transforms everyone for the D&D world.
 */
export interface PrologueCastEntry {
  readonly id: string;
  readonly label: string;
  readonly portrait: string;
  readonly draw: (ctx: CanvasRenderingContext2D, x: number, y: number, options: Record<string, unknown>) => void;
}

const portraitUrl = (file: string): string => new URL(`./portraits/${file}.svg`, import.meta.url).href;

export const prologueCast: readonly PrologueCastEntry[] = [
  { id: 'negro', label: 'NEGRO', portrait: portraitUrl('negro'), draw: drawElNegro },
  { id: 'solago', label: 'SOLAGO', portrait: portraitUrl('solago'), draw: drawSolago },
  { id: 'papasito', label: 'PAPASITO', portrait: portraitUrl('papasito'), draw: drawPapazito },
  { id: 'warrior', label: 'WARRIOR', portrait: portraitUrl('warrior'), draw: drawWarrior },
  { id: 'jhony', label: 'JHONY', portrait: portraitUrl('jhony'), draw: drawJhony },
  { id: 'papafrita', label: 'PAPAFRITA', portrait: portraitUrl('papafrita'), draw: drawPapafrita },
  { id: 'maxi', label: 'MAXI BLANCO', portrait: portraitUrl('maxi'), draw: drawMaxiBlanco },
];

export const prologueLabels = new Map(prologueCast.map((entry) => [entry.id, entry.label] as const));
export const prologueDrawers = new Map(prologueCast.map((entry) => [entry.id, entry.draw] as const));
export const prologuePortraits = new Map(prologueCast.map((entry) => [entry.id, entry.portrait] as const));

/** Validation registry: bodies only, so every speaker carries the one neutral face. */
export const prologueCharacters = Object.fromEntries(prologueCast.map((entry) =>
  [entry.id, { name: entry.label, expressions: { neutral: true } }] as const));

/** Everything the screen needs to draw one authored cast. */
export interface CinematicCast {
  readonly entries: readonly PrologueCastEntry[];
  readonly characters: Readonly<Record<string, { readonly name: string; readonly expressions: Record<string, true> }>>;
  readonly labels: ReadonlyMap<string, string>;
  readonly drawers: ReadonlyMap<string, PrologueCastEntry['draw']>;
  readonly portraits: ReadonlyMap<string, string>;
}

export const prologueCinematicCast: CinematicCast = {
  entries: prologueCast,
  characters: prologueCharacters as CinematicCast['characters'],
  labels: prologueLabels,
  drawers: prologueDrawers,
  portraits: prologuePortraits,
};
