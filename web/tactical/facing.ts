/**
 * Orientation for a unit that must look at another actor.
 *
 * The board is isometric: a smaller screen `y` is "up", away from the camera, so a unit looking at a
 * point above itself shows its back sheet. A different `x` mirrors the sprite toward that side, and
 * a shared column keeps the current mirror so the sprite never snaps without a reason.
 */
export interface BoardPoint {
  readonly x: number;
  readonly y: number;
}
export interface Facing {
  /** Horizontal mirror; `null` keeps the current one when both points share a column. */
  readonly mirror: 1 | -1 | null;
  readonly view: 'front' | 'back';
}

/** Orientation of the unit at `unit` when it turns to face the actor at `toward`. */
export function facingToward(unit: BoardPoint, toward: BoardPoint): Facing {
  return {
    mirror: toward.x < unit.x ? -1 : toward.x > unit.x ? 1 : null,
    view: toward.y < unit.y ? 'back' : 'front',
  };
}
