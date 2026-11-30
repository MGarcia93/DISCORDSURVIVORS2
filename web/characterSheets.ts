/**
 * Sprite-map access for characters shipped as full animation sheets.
 *
 * The sheet stays a single PNG; each state is a list of frame rectangles detected by
 * `scripts/map-sprite-sheet.mjs`. Drawing uses `drawImage(source, sx, sy, sw, sh, ...)`, so the
 * original art is used as-is (no tracing, no palette loss) and frames are cheap to animate.
 */
import type { CharacterId } from './characters.js';
import negroSheet from './assets/sprites/negro/sheet.png';
import negroMap from './assets/sprites/negro/map.json';

export interface SpriteFrame {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}
export interface SpriteSheetMap {
  readonly sheet: string;
  readonly rows: Readonly<Record<string, readonly SpriteFrame[]>>;
}
export interface CharacterSheet {
  readonly image: string;
  readonly map: SpriteSheetMap;
}

const SHEETS: Partial<Record<CharacterId, CharacterSheet>> = {
  negro: { image: negroSheet, map: negroMap as SpriteSheetMap },
};

export function characterSheet(character: CharacterId): CharacterSheet | null {
  return SHEETS[character] ?? null;
}
