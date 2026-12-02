/**
 * Sprite-map access for characters shipped as animation sheets with a grid descriptor.
 *
 * Each character has a front and a back sheet. `map.json` declares the cell size, column count,
 * anchor and the frame indices of every animation, so drawing is
 * `drawImage(sheet, col*width, row*height, ...)`.
 */
import type { CharacterId } from './characters.js';
import negroSheet from './assets/sprites/negro/sheet.png';
import negroMap from './assets/sprites/negro/map.json' with { type: 'json' };
import negroBackSheet from './assets/sprites/negro/back-sheet.png';
import negroBackMap from './assets/sprites/negro/back-map.json' with { type: 'json' };
import jhonySheet from './assets/sprites/jhony/sheet.png';
import jhonyMap from './assets/sprites/jhony/map.json' with { type: 'json' };
import jhonyBackSheet from './assets/sprites/jhony/back-sheet.png';
import jhonyBackMap from './assets/sprites/jhony/back-map.json' with { type: 'json' };
import papasitoSheet from './assets/sprites/papasito/sheet.png';
import papasitoMap from './assets/sprites/papasito/map.json' with { type: 'json' };
import papasitoBackSheet from './assets/sprites/papasito/back-sheet.png';
import papasitoBackMap from './assets/sprites/papasito/back-map.json' with { type: 'json' };
import papafritaSheet from './assets/sprites/papafrita/sheet.png';
import papafritaMap from './assets/sprites/papafrita/map.json' with { type: 'json' };
import papafritaBackSheet from './assets/sprites/papafrita/back-sheet.png';
import papafritaBackMap from './assets/sprites/papafrita/back-map.json' with { type: 'json' };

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

const SHEETS: Record<CharacterId, CharacterSheet> = {
  negro: { image: negroSheet, map: negroMap as SpriteSheetMap,
    back: { image: negroBackSheet, map: negroBackMap as SpriteSheetMap } },
  jhony: { image: jhonySheet, map: jhonyMap as SpriteSheetMap,
    back: { image: jhonyBackSheet, map: jhonyBackMap as SpriteSheetMap } },
  papasito: { image: papasitoSheet, map: papasitoMap as SpriteSheetMap,
    back: { image: papasitoBackSheet, map: papasitoBackMap as SpriteSheetMap } },
  papafrita: { image: papafritaSheet, map: papafritaMap as SpriteSheetMap,
    back: { image: papafritaBackSheet, map: papafritaBackMap as SpriteSheetMap } },
};

export function characterSheet(character: CharacterId): CharacterSheet {
  return SHEETS[character];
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
