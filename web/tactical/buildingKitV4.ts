import type { AtlasFrame, TilesetPack } from './tileset.js';
import source from '../assets/tilesets/building-kit-v4/building_tiles_v4.json' with { type: 'json' };
import image from '../assets/tilesets/building-kit-v4/building_tiles_v4.png';

/** Fixture-only bitmap adapter, not a decoder for arbitrary V4 walkable geometry. */
const tile = (id: string): AtlasFrame['frame'] => {
  const entry = source.tiles.find((entry) => entry.id === id);
  if (!entry) throw new Error(`Missing building-kit V4 piece: ${id}`);
  return { x: entry.x, y: entry.y, w: entry.w, h: entry.h };
};

// The PNG already centers the projected face at its authored anchor (128,144).
// Do not add the half-tile height a second time when adapting bitmap frames.
const surface = (id: string, terrain: string, height = 0): AtlasFrame => ({
  frame: tile(id), anchor: { x: 128, y: 144 - height * 32 }, type: 'ground', terrain,
});
const wall = (side: 'left' | 'right', terrain: string): AtlasFrame => ({
  frame: tile(`wall_stone2_${side === 'left' ? 'x' : 'y'}_1`),
  // The source wall already rises one level; anchor its upper cell center.
  anchor: { x: 128, y: 112 }, type: 'cliff', terrain, side,
});
const frames: Record<string, AtlasFrame> = {
  cracked_01: surface('floor_cobbles', 'cracked'),
  flagstone_01: surface('floor_plaza', 'flagstone'),
  wood_01: surface('roof_roof_flat', 'wood'),
  // The middle tread of the supplied three-step profile is at z=2/3.
  stairs_north: surface('stair_plaza_yn', 'stairs', 2 / 3),
};
for (const material of ['cracked', 'flagstone', 'wood', 'rock', 'stairs']) {
  for (const side of ['left', 'right'] as const) frames[`cliff_${material}_${side}`] = wall(side, material);
}
const meta = { size: {
  w: Math.max(...source.tiles.map((entry) => entry.x + entry.w)),
  h: Math.max(...source.tiles.map((entry) => entry.y + entry.h)),
}, tileWidth: 128, tileHeight: 64, elevationStep: 32 };

export const BUILDING_KIT_V4_PACK: TilesetPack = {
  id: 'dev-building-v4',
  terrainImage: image,
  terrain: { frames, meta },
  propsImage: image,
  props: { frames: Object.fromEntries(['wall_door_x_2', 'wall_stoneWindow_x_2'].map((id) => [id, {
    frame: tile(id),
    // South facade y=6.5, drawn from the existing ground prop cells at y=7.
    // Source bottom-edge midpoint (96,160) maps to point + (32,-16).
    anchor: { x: 64, y: 176 }, type: 'prop',
  }])), meta },
  tileWidth: 128, tileHeight: 64, elevationStep: 32,
  defaultMaterial: 'cracked', propAliases: {}, theme: 'stone',
};
