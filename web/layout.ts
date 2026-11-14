export const ARENA_WIDTH = 1440;
export const ARENA_HEIGHT = 650;
export const FLOOR_Y = 480;

/** Shared visual coordinates only; position never changes targeting legality. */
export function actorX(side: 'ally' | 'enemy', position: number): number {
  return side === 'ally' ? 120 + position * 165 : 1010 + position * 230;
}

export interface StageTransform {
  readonly zoom: number;
  readonly offsetX: number;
  readonly offsetY: number;
}

/**
 * Width fit with a bottom-anchored stage: the authored arena always spans the full viewport width,
 * so no combatant is ever cropped, and the floor always sits on the canvas bottom. Any extra height
 * is covered by the painted backdrop above the wall, never by an empty band.
 */
export function stageTransform(width: number, height: number): StageTransform {
  if (width <= 0 || height <= 0) return { zoom: 1, offsetX: 0, offsetY: 0 };
  const zoom = width / ARENA_WIDTH;
  return { zoom, offsetX: 0, offsetY: height - ARENA_HEIGHT * zoom };
}
