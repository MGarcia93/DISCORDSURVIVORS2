import { characterSheet, frameRect } from '../characterSheets';
import type { SpriteSheetMap } from '../characterSheets';
import { resolveSprite } from '../tactical/spriteRegistry.js';
import maxiSheet from '../assets/sprites/maxi/sheet.png';
import maxiMap from '../assets/sprites/maxi/map.json' with { type: 'json' };
import solagoSheet from '../assets/sprites/solago/sheet.png';
import solagoMap from '../assets/sprites/solago/map.json' with { type: 'json' };
import warriorSheet from '../assets/sprites/warrior/sheet.png';
import warriorMap from '../assets/sprites/warrior/map.json' with { type: 'json' };
import tomiSheet from '../../context/referencias/spitre/tomi/tomi_frente_final.png';
import tomiMap from '../../context/referencias/spitre/tomi/tomi_frente_final.json' with { type: 'json' };

/**
 * Full D&D bodies for the prologue stage. The four original sheets come from
 * the battle registry; Maxi, Solago and Warrior already ship sheets too.
 * Tomi's supplied front sheet is used directly, without recreating his artwork.
 */
export type BodyId = 'negro' | 'jhony' | 'papasito' | 'papafrita' | 'maxi' | 'solago' | 'warrior' | 'tomy';

const EXTRA: Readonly<Record<string, { image: string; map: SpriteSheetMap }>> = {
  maxi: { image: maxiSheet, map: maxiMap as SpriteSheetMap },
  solago: { image: solagoSheet, map: solagoMap as SpriteSheetMap },
  warrior: { image: warriorSheet, map: warriorMap as SpriteSheetMap },
  tomy: { image: tomiSheet, map: tomiMap as SpriteSheetMap },
};

const images = new Map<string, HTMLImageElement>();
function imageFor(url: string): HTMLImageElement {
  let image = images.get(url);
  if (!image) {
    image = new Image();
    image.src = url;
    images.set(url, image);
  }
  return image;
}

function sheetFor(id: BodyId): { image: string; map: SpriteSheetMap } {
  const extra = EXTRA[id];
  if (extra) return extra;
  const base = characterSheet(id as 'negro' | 'jhony' | 'papasito' | 'papafrita');
  return { image: base.image, map: base.map };
}

export const BODY_IDS: readonly BodyId[] = ['negro', 'jhony', 'papasito', 'papafrita', 'maxi', 'solago', 'warrior', 'tomy'];

export function bodySheetUrl(id: BodyId): string {
  return sheetFor(id).image;
}

/** Every body sheet the cinematic scenes can paint, deduplicated. */
export function bodyAssetUrls(): readonly string[] {
  return [...new Set(BODY_IDS.map(bodySheetUrl))];
}

export function drawBody(ctx: CanvasRenderingContext2D, id: BodyId, x: number, y: number,
  options: { readonly time: number; readonly facing?: 1 | -1; readonly moving?: boolean; readonly scale?: number }): void {
  const sheet = sheetFor(id);
  const image = imageFor(sheet.image);
  if (!image.complete || image.naturalWidth === 0) return;
  const animation = sheet.map.animations[options.moving ? 'walk' : 'idle'] ?? sheet.map.animations.idle;
  if (!animation) return;
  const index = animation.indices[Math.floor(options.time * (options.moving ? 9 : 5)) % animation.indices.length] ?? 0;
  const rect = frameRect(sheet.map, index);
  const scale = options.scale ?? 0.55;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale * (options.facing ?? 1), scale);
  ctx.drawImage(image, rect.x, rect.y, rect.w, rect.h,
    -sheet.map.anchorPixels.x, -sheet.map.anchorPixels.y, rect.w, rect.h);
  ctx.restore();
}

/**
 * Draw any discovered datasheet, such as `enemies/ghoul`, with the same anchor,
 * idle/walk animation and facing rules as the party bodies. Returns false when the
 * id has no sheet, so callers keep their existing fallback.
 */
export function drawSheetBody(ctx: CanvasRenderingContext2D, id: string, x: number, y: number,
  options: { readonly time: number; readonly facing?: 1 | -1; readonly moving?: boolean; readonly scale?: number }): boolean {
  const sprite = resolveSprite(id);
  if (!sprite) return false;
  const image = imageFor(sprite.image);
  if (!image.complete || image.naturalWidth === 0) return false;
  const animation = sprite.map.animations[options.moving ? 'walk' : 'idle'] ?? sprite.map.animations.idle;
  if (!animation) return false;
  const index = animation.indices[Math.floor(options.time * (options.moving ? 9 : 5)) % animation.indices.length] ?? 0;
  const rect = frameRect(sprite.map, index);
  const scale = options.scale ?? 0.55;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale * (options.facing ?? 1), scale);
  ctx.drawImage(image, rect.x, rect.y, rect.w, rect.h,
    -sprite.map.anchorPixels.x, -sprite.map.anchorPixels.y, rect.w, rect.h);
  ctx.restore();
  return true;
}
