/**
 * Sprite-map access for characters shipped as animation sheets with a grid descriptor.
 *
 * The sheet stays a single PNG. `map.json` declares the cell size, column count, anchor and the
 * frame indices of every animation, so drawing is `drawImage(sheet, col*width, row*height, ...)`.
 */
import type { CharacterId } from './characters.js';
import negroSheet from './assets/sprites/negro/sheet.png';
import negroMap from './assets/sprites/negro/map.json';
import negroBackSheet from './assets/sprites/negro/back-sheet.png';
import negroBackMap from './assets/sprites/negro/back-map.json';

export interface SpriteAnimation {
  readonly row: number;
  readonly frames: number;
  readonly indices: readonly number[];
}
export interface SpriteSheetMap {
  readonly frameWidth: number;
  readonly frameHeight: number;
  readonly columns: number;
  readonly rows: number;
  readonly anchorPixels: { readonly x: number; readonly y: number };
  readonly animations: Readonly<Record<string, SpriteAnimation>>;
}
export interface SheetView {
  readonly image: string;
  readonly map: SpriteSheetMap;
}
export interface CharacterSheet extends SheetView {
  /** Alternate view used when the unit walks away from the camera. */
  readonly back?: SheetView;
}
export interface SpriteRect {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}

const SHEETS: Partial<Record<CharacterId, CharacterSheet>> = {
  negro: { image: negroSheet, map: negroMap as SpriteSheetMap,
    back: { image: negroBackSheet, map: negroBackMap as SpriteSheetMap } },
};

export function characterSheet(character: CharacterId): CharacterSheet | null {
  return SHEETS[character] ?? null;
}

/** Frame rectangle from its global index: `x = (i % columns) * width`, `y = floor(i / columns) * height`. */
export function frameRect(map: SpriteSheetMap, index: number): SpriteRect {
  return {
    x: (index % map.columns) * map.frameWidth,
    y: Math.floor(index / map.columns) * map.frameHeight,
    w: map.frameWidth,
    h: map.frameHeight,
  };
}
