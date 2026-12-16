/** Screen-space visibility only; never changes collision, targeting or draw order. */
export interface SceneryBounds { readonly x: number; readonly y: number; readonly w: number; readonly h: number }
export interface OcclusionFigure { readonly depth: number; readonly bounds: SceneryBounds }

/** Depth can be a sorted draw index, including source-scene layers at the same grid depth. */
export function sceneryOpacity(bounds: SceneryBounds, depth: number, ground: boolean,
  figures: readonly OcclusionFigure[]): number {
  if (ground) return 1;
  return figures.some((figure) => figure.depth < depth &&
    bounds.x < figure.bounds.x + figure.bounds.w && bounds.x + bounds.w > figure.bounds.x &&
    bounds.y < figure.bounds.y + figure.bounds.h && bounds.y + bounds.h > figure.bounds.y) ? 0.25 : 1;
}
