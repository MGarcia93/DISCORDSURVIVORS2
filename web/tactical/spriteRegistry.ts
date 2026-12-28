/// <reference types="vite/client" />
/**
 * Datasheet registry: every sprite folder with `sheet.png` + `map.json` is discovered at build time,
 * so adding art needs no code. Actors and abilities reference a sheet id; an unknown id resolves to
 * null and the caller keeps its fallback.
 */
import type { SpriteSheetMap } from '../characterSheets.js';

const PREFIX = '../assets/sprites/';
const sheets = import.meta.glob('../assets/sprites/**/sheet.png', { eager: true, import: 'default' }) as Record<string, string>;
const maps = import.meta.glob('../assets/sprites/**/map.json', { eager: true, import: 'default' }) as Record<string, unknown>;
const backSheets = import.meta.glob('../assets/sprites/**/back-sheet.png', { eager: true, import: 'default' }) as Record<string, string>;
const backMaps = import.meta.glob('../assets/sprites/**/back-map.json', { eager: true, import: 'default' }) as Record<string, unknown>;

export interface ResolvedSprite {
  readonly id: string;
  readonly image: string;
  readonly map: SpriteSheetMap;
  /** Rear view used when the unit faces away from the camera. */
  readonly back?: { readonly image: string; readonly map: SpriteSheetMap };
}

function sheetId(path: string): string {
  return path.slice(PREFIX.length, path.lastIndexOf('/'));
}

function isSpriteMap(value: unknown): value is SpriteSheetMap {
  if (!value || typeof value !== 'object') return false;
  const row = value as Record<string, unknown>;
  return typeof row.frameWidth === 'number' && typeof row.frameHeight === 'number'
    && typeof row.columns === 'number' && typeof row.rows === 'number'
    && !!row.anchorPixels && typeof row.animations === 'object' && row.animations !== null;
}

const registry = new Map<string, ResolvedSprite>();
for (const [path, image] of Object.entries(sheets)) {
  const id = sheetId(path);
  const map = maps[`${PREFIX}${id}/map.json`];
  if (!isSpriteMap(map)) continue;
  const backImage = backSheets[`${PREFIX}${id}/back-sheet.png`];
  const backMap = backMaps[`${PREFIX}${id}/back-map.json`];
  const back = backImage && isSpriteMap(backMap)
    ? Object.freeze({ image: backImage, map: backMap })
    : undefined;
  registry.set(id, Object.freeze(back ? { id, image, map, back } : { id, image, map }));
}

/** All discovered datasheet ids, for authoring and diagnostics. */
export const spriteSheetIds: readonly string[] = Object.freeze([...registry.keys()].sort());

/** Resolve a datasheet id such as `negro` or `enemies/guerrero`; null keeps the caller fallback. */
export function resolveSprite(id: string): ResolvedSprite | null {
  return registry.get(id) ?? null;
}
