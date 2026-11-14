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
 * Cover fit: the authored arena fills the whole canvas at any viewport, so no letterbox band
 * is left around the background. Only the overflow margins of the scenery are cropped.
 */
export function stageTransform(width: number, height: number): StageTransform {
  if (width <= 0 || height <= 0) return { zoom: 1, offsetX: 0, offsetY: 0 };
  const zoom = Math.max(width / ARENA_WIDTH, height / ARENA_HEIGHT);
  return { zoom, offsetX: (width - ARENA_WIDTH * zoom) / 2, offsetY: (height - ARENA_HEIGHT * zoom) / 2 };
}
