export const ARENA_WIDTH = 1440;
export const ARENA_HEIGHT = 650;
export const FLOOR_Y = 480;

/** Shared visual coordinates only; position never changes targeting legality. */
export function actorX(side: 'ally' | 'enemy', position: number): number {
  return side === 'ally' ? 120 + position * 165 : 1010 + position * 230;
}
