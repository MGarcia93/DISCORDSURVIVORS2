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
import warriorSheet from './assets/portraits/cinematic/warrior/portraits.png';

/** Frame names in sheet order: the same layout backs every character. */
export const CINEMATIC_EXPRESSIONS = [
  'neutral', 'talking', 'angry', 'shouting',
  'surprised', 'laughing', 'smug', 'thinking',
  'uncomfortable', 'confused', 'bored', 'sleeping',
] as const;

export type CinematicExpression = typeof CINEMATIC_EXPRESSIONS[number];

/** Grid geometry read from the reference `portraits.json`. */
export const CINEMATIC_GRID = { columns: 4, rows: 3, cell: 256 } as const;

export type CinematicCharacter = 'negro' | 'jhony' | 'papafrita' | 'papasito' | 'solago' | 'warrior' | 'maxi_blanco';

/** Every character that ships a cinematic sheet, in roster order. */
export const CINEMATIC_CHARACTERS: readonly CinematicCharacter[] = [
  'negro', 'jhony', 'papafrita', 'papasito', 'solago', 'warrior', 'maxi_blanco',
];

const SHEETS: Record<CinematicCharacter, string> = {
  negro: negroSheet,
  jhony: jhonySheet,
  papafrita: papafritaSheet,
  papasito: papasitoSheet,
  solago: solagoSheet,
  warrior: warriorSheet,
  maxi_blanco: maxiBlancoSheet,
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
export function cinematicPortrait(speakerLabel: string, text: string): CinematicPortrait | null {
  const character = cinematicCharacterFor(speakerLabel);
  if (!character) return null;
  const expression = expressionForLine(text);
  return { character, expression, sheet: SHEETS[character], frame: expressionFrame(expression) };
}

const LAUGH = /(?:j+a){2,}|(?:j+e){2,}|\b(?:lol|lmao|xd)\b/i;
const SLEEP = /\b(?:zzz|z{3,})\b/i;
const SURPRISE = /[¡¿?][!¡]|[!¡][?¿]/;
const EXCLAIM = /[!¡]/;
const QUESTION = /[?¿]/;
const ELLIPSIS = /\.\.\.|…/;

function mostlyUppercase(text: string): boolean {
  const letters = text.replace(/[^\p{L}]/gu, '');
  if (letters.length < 4) return false;
  return letters.replace(/[^\p{Lu}]/gu, '').length / letters.length >= 0.6;
}

/**
 * Deterministic expression from the written line, so every dialogue line shows a face without
 * rewriting authored content: laughter, sleeping onomatopoeia, shouting (mostly uppercase plus
 * an exclamation), surprise (mixed ?!), anger, confusion and a trailing ellipsis. The remaining
 * expressions stay available for authored cues once the story format carries them.
 */
export function expressionForLine(text: string): CinematicExpression {
  if (SLEEP.test(text)) return 'sleeping';
  if (LAUGH.test(text)) return 'laughing';
  if (mostlyUppercase(text) && EXCLAIM.test(text)) return 'shouting';
  if (SURPRISE.test(text)) return 'surprised';
  if (EXCLAIM.test(text)) return 'angry';
  if (QUESTION.test(text)) return 'confused';
  if (ELLIPSIS.test(text)) return 'thinking';
  return 'talking';
}
