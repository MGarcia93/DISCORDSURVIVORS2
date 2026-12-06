import type { BattleMap } from '../../src/content/battleMap.js';
import { resolveAtlasProp, spritePlacement, type TilesetPack } from '../tactical/tileset.js';

/** Preserve legacy framing; architecture maps include complete anchored images on every edge. */
export function worldFraming(map: BattleMap, pack: TilesetPack) {
  const span = map.terrain.width + map.terrain.height;
  if (!map.props.some((prop) => prop.atlas === 'architecture')) {
    const width = Math.round(span * 64 + 200);
    return { width, height: Math.round(span * 32 + 280), originX: width / 2, originY: 140 };
  }
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  const include = (x: number, y: number) => {
    minX = Math.min(minX, x); minY = Math.min(minY, y);
    maxX = Math.max(maxX, x); maxY = Math.max(maxY, y);
  };
  const point = (x: number, y: number, elevation: number) => ({
    x: (x - y) * 64, y: (x + y) * 32 - elevation * pack.elevationStep,
  });
  for (const tile of map.terrain.tiles) {
    const centre = point(tile.cell.x, tile.cell.y, tile.elevation);
    include(centre.x - 64, centre.y - 32);
    include(centre.x + 64, centre.y + 32 + Math.max(2, tile.elevation) * pack.elevationStep);
  }
  for (const prop of map.props) {
    const frame = resolveAtlasProp(pack, prop.sprite, prop.atlas)?.frame;
    if (!frame) continue;
    const elevation = map.terrain.tiles.find((tile) =>
      tile.cell.x === prop.cell.x && tile.cell.y === prop.cell.y)?.elevation ?? 0;
    const rect = spritePlacement(frame, point(prop.cell.x, prop.cell.y, elevation), 1);
    include(rect.x, rect.y);
    include(rect.x + rect.w, rect.y + rect.h);
  }
  const margin = 16;
  return { width: Math.ceil(maxX - minX) + margin * 2, height: Math.ceil(maxY - minY) + margin * 2,
    originX: margin - minX, originY: margin - minY };
}
