/**
 * Cinematic illustrated portraits. Each character sheet is a 1024x768 PNG holding twelve
 * expressions on a 4x3 grid of 256x256 frames, with the layout declared in `portraits.json`.
 * The portrait slot is always the same square: every character occupies it without resizing,
 * and only the artwork transparency differs. Pixel art stays on the battle figures, never here.
 */
import jhonySheet from './assets/portraits/cinematic/jhony/portraits.png';
import maxiBlancoSheet from './assets/portraits/cinematic/maxi_blanco/portraits.png';
import negroSheet from './assets/portraits/cinematic/negro/portraits.png';
import papafritaSheet from './assets/portraits/cinematic/papafrita/portraits.png';
import papasitoSheet from './assets/portraits/cinematic/papasito/portraits.png';
import solagoSheet from './assets/portraits/cinematic/solago/portraits.png';
import tomiSheet from './assets/portraits/cinematic/tomi/portraits.png';
import warriorSheet from './assets/portraits/cinematic/warrior/portraits.png';
import { DIALOGUE_EXPRESSIONS, type DialogueExpression } from '../src/narrative/dialogueExpression.js';

/** Frame names in sheet order: the same layout backs every character. */
export const CINEMATIC_EXPRESSIONS = DIALOGUE_EXPRESSIONS;

export type CinematicExpression = DialogueExpression;

/** Grid geometry read from the reference `portraits.json`. */
export const CINEMATIC_GRID = { columns: 4, rows: 3, cell: 256 } as const;

export type CinematicCharacter = 'negro' | 'jhony' | 'papafrita' | 'papasito' | 'solago' | 'warrior' | 'maxi_blanco' | 'tomi';

/** Every character that ships a cinematic sheet, in roster order. */
export const CINEMATIC_CHARACTERS: readonly CinematicCharacter[] = [
  'negro', 'jhony', 'papafrita', 'papasito', 'solago', 'warrior', 'maxi_blanco', 'tomi',
];

const SHEETS: Record<CinematicCharacter, string> = {
  negro: negroSheet,
  jhony: jhonySheet,
  papafrita: papafritaSheet,
  papasito: papasitoSheet,
  solago: solagoSheet,
  warrior: warriorSheet,
  maxi_blanco: maxiBlancoSheet,
  tomi: tomiSheet,
};

/**
 * Story speaker labels, matched as a whole. `Maxi` alone stays unmapped because Maxi the
 * programmer and Maxi Negro are different characters; only the exact `Maxi Blanco` label maps.
 */
const SPEAKER_LABELS: Readonly<Record<string, CinematicCharacter>> = {
  negro: 'negro',
  jhony: 'jhony',
  papafrita: 'papafrita',
  papasito: 'papasito',
  solago: 'solago',
  warrior: 'warrior',
  'maxi blanco': 'maxi_blanco',
  tomi: 'tomi',
  tomy: 'tomi',
};

export interface CinematicFrame {
  readonly column: number;
  readonly row: number;
}

export interface CinematicPortrait {
  readonly character: CinematicCharacter;
  readonly expression: CinematicExpression;
  readonly sheet: string;
  readonly frame: CinematicFrame;
}

function normalize(label: string): string {
  return label
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

export function cinematicSheet(character: CinematicCharacter): string {
  return SHEETS[character];
}

export function expressionFrame(expression: CinematicExpression): CinematicFrame {
  const index = CINEMATIC_EXPRESSIONS.indexOf(expression);
  if (index < 0) throw new Error(`Unknown cinematic expression: ${expression}`);
  return {
    column: index % CINEMATIC_GRID.columns,
    row: Math.floor(index / CINEMATIC_GRID.columns),
  };
}

/** Speaker label to sheet owner; labels without cinematic art resolve to null. */
export function cinematicCharacterFor(speakerLabel: string): CinematicCharacter | null {
  return SPEAKER_LABELS[normalize(speakerLabel)] ?? null;
}

/** Resolves the speaker's portrait for one line; unknown speakers keep the text-only panel. */
export function cinematicPortrait(speakerLabel: string, expression: CinematicExpression = 'neutral'): CinematicPortrait | null {
  const character = cinematicCharacterFor(speakerLabel);
  if (!character) return null;
  return { character, expression, sheet: SHEETS[character], frame: expressionFrame(expression) };
}
