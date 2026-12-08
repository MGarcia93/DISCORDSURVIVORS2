import { expect, test } from 'vitest';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import source from '../web/assets/tilesets/building-kit-v4/building_tiles_v4.json' with { type: 'json' };
import { BUILDING_KIT_V4_PACK } from '../web/tactical/buildingKitV4.js';
import { CLIMBABLE_BUILDING_APPEARANCE } from '../web/tactical/climbableBuilding.js';
import { validateAtlas } from '../web/tactical/tileset.js';

test('the prototype uses supplied V4 pieces with board-center and facade anchors', () => {
  const pack = BUILDING_KIT_V4_PACK;
  expect(CLIMBABLE_BUILDING_APPEARANCE.pack === pack).toBe(true);
  expect(pack.terrainImage).toContain('building-kit-v4');
  expect(pack.propsImage).toBe(pack.terrainImage);
  expect([pack.tileWidth, pack.tileHeight, pack.elevationStep]).toEqual([128, 64, 32]);
  expect(validateAtlas(pack.terrain)).toEqual([]);
  expect(validateAtlas(pack.props)).toEqual([]);
  for (const [alias, id] of [
    ['cracked_01', 'floor_cobbles'], ['wood_01', 'roof_roof_flat'],
    ['stairs_north', 'stair_plaza_yn'], ['cliff_rock_left', 'wall_stone2_x_1'],
    ['cliff_rock_right', 'wall_stone2_y_1'],
  ]) {
    const tile = source.tiles.find((entry) => entry.id === id)!;
    expect(pack.terrain.frames[alias!]!.frame).toEqual({ x: tile.x, y: tile.y, w: 256, h: 256 });
  }
  expect(pack.terrain.frames.wood_01!.anchor).toEqual({ x: 128, y: 144 });
  expect(pack.terrain.frames.cliff_rock_left!.anchor).toEqual({ x: 128, y: 112 });
  expect(pack.terrain.frames.stairs_north!.anchor!.y).toBeCloseTo(144 - 32 * 2 / 3);
  expect(pack.props.frames.wall_door_x_2!.anchor).toEqual({ x: 64, y: 176 });
});

test('the supplied kit is copied without changing its source bytes', () => {
  const hashes = {
    'building_tiles_v4.json': '9657335217aae528c6755cab397776535be49736e450ceed4b5fe1df0931c869',
    'building_tiles_v4.png': 'c7d94e135d1ffc6e723f72cac112214e90aa60ceb24e57d0b6d931df9a3e27ea',
    'materials.png': '7e572d286f52177ae17d5e0a66cfbb24ece882476537c3e7cf847e5c0752d683',
  };
  for (const [name, hash] of Object.entries(hashes)) {
    const data = readFileSync(new URL(`../web/assets/tilesets/building-kit-v4/${name}`, import.meta.url));
    expect(createHash('sha256').update(data).digest('hex')).toBe(hash);
  }
  expect(source.tiles).toHaveLength(114);
});
