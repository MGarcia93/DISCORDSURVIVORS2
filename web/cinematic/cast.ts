import { drawElNegro, drawJhony, drawPapafrita, drawPapazito, drawSolago, drawWarrior } from './ds1/sprites';
import { drawMaxiBlanco } from './ds1/maxi-blanco';

/**
 * The first game's procedural cast, vendored unchanged. The prologue starts in
 * that art language, before the portal transforms everyone for the D&D world.
 */
export interface PrologueCastEntry {
  readonly id: string;
  readonly label: string;
  readonly draw: (ctx: CanvasRenderingContext2D, x: number, y: number, options: Record<string, unknown>) => void;
}

export const prologueCast: readonly PrologueCastEntry[] = [
  { id: 'negro', label: 'NEGRO', draw: drawElNegro },
  { id: 'solago', label: 'SOLAGO', draw: drawSolago },
  { id: 'papasito', label: 'PAPASITO', draw: drawPapazito },
  { id: 'warrior', label: 'WARRIOR', draw: drawWarrior },
  { id: 'jhony', label: 'JHONY', draw: drawJhony },
  { id: 'papafrita', label: 'PAPAFRITA', draw: drawPapafrita },
  { id: 'maxi', label: 'MAXI BLANCO', draw: drawMaxiBlanco },
];

export const prologueLabels = new Map(prologueCast.map((entry) => [entry.id, entry.label] as const));
export const prologueDrawers = new Map(prologueCast.map((entry) => [entry.id, entry.draw] as const));

/** Validation registry: bodies only, so every speaker carries the one neutral face. */
export const prologueCharacters = Object.fromEntries(prologueCast.map((entry) =>
  [entry.id, { name: entry.label, expressions: { neutral: true } }] as const));
