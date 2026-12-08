import map from './phandalin/map.json' with { type: 'json' };
import atlas from './phandalin/tiles.json' with { type: 'json' };

export const PHANDALIN = map;
export const PHANDALIN_TILES = atlas.tiles as Record<string, {
  x: number; y: number; w: number; h: number; anchor: { x: number; y: number }; type: string;
}>;
export type Placement = typeof map.placements[number];
export type SceneCell = typeof map.cells[number];
const cells = new Map(map.cells.map((cell) => [cell.id, cell]));
export const sceneCell = (id: string) => cells.get(id);
export const initialPartyCells = (): readonly string[] => map.cells
  .filter((cell) => cell.walkable && cell.zone === 'Entrada' &&
    !map.placements.some((p) => p.x === cell.x && p.y === cell.y && p.layer > 4))
  .sort((a, b) => b.y - a.y || a.x - b.x).slice(0, 4).map((cell) => cell.id);

/** The supplied graph is authoritative; decoration and roof images never create movement nodes. */
export function nextCell(id: string, dx: number, dy: number): SceneCell | undefined {
  if (Math.abs(dx) + Math.abs(dy) !== 1) return undefined;
  const from = sceneCell(id), to = sceneCell(`${(from?.x ?? 0) + dx},${(from?.y ?? 0) + dy}`);
  if (from?.walkable && to?.walkable && from.neighbors.includes(to.id) && to.neighbors.includes(id)) return to;
  return undefined;
}

export const projectScene = (x: number, y: number, z: number) => ({
  x: map.canvas.originX + map.tileWidth / 2 * (x - y),
  y: map.canvas.originY + map.tileHeight / 2 * (x + y) - map.heightStep * z,
});
export function placementRect(p: Placement) {
  const tile = PHANDALIN_TILES[p.tile]!;
  const point = projectScene(p.x, p.y, p.z), scale = p.scale ?? 1;
  return { x: point.x - tile.anchor.x * scale + (p.dx || 0),
    y: point.y - tile.anchor.y * scale + (p.dy || 0), w: tile.w * scale, h: tile.h * scale };
}
export const sceneOrder = (a: { x: number; y: number; z: number; layer: number },
  b: { x: number; y: number; z: number; layer: number }) =>
  (a.x + a.y) - (b.x + b.y) || a.layer - b.layer || a.z - b.z || a.x - b.x;
