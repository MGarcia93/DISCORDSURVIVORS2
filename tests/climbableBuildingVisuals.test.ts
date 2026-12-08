import { expect, test } from 'vitest';
import { readFileSync } from 'node:fs';
import { CLIMBABLE_BUILDING_APPEARANCE, CLIMBABLE_BUILDING_MAP } from '../web/tactical/climbableBuilding.js';
import { atlasPack } from '../web/tactical/environments.js';
import { validateAtlas, planSurface } from '../web/tactical/tileset.js';

test('the corrected facade and stair artwork are private to the building fixture', () => {
  const pack = CLIMBABLE_BUILDING_APPEARANCE.pack;
  expect(pack.terrainImage).not.toBe(atlasPack('dungeon')!.terrainImage);
  expect(pack.propsImage).not.toBe(atlasPack('dungeon')!.propsImage);
  expect(validateAtlas(pack.terrain)).toEqual([]);
  expect(validateAtlas(pack.props)).toEqual([]);
  for (const kind of ['terrain', 'props'] as const) {
    const bytes = readFileSync(new URL('../web/assets/tilesets/building-kit-v4/building_tiles_v4.png', import.meta.url));
    expect({ w: bytes.readUInt32BE(16), h: bytes.readUInt32BE(20) }).toEqual(pack[kind].meta.size);
  }
  const door = pack.props.frames.wall_door_x_2!;
  expect(door.frame.w).toBe(256);
  expect(door.anchor).toEqual({ x: 64, y: 176 });
  const stair = CLIMBABLE_BUILDING_MAP.materials.filter((entry) => entry.material === 'stairs');
  expect(stair).toHaveLength(10);
  expect(stair.every((entry) => planSurface(pack.terrain, {
    ...entry, elevation: 1,
  }, []) === 'stairs_north')).toBe(true);
  expect(pack.terrain.frames.stairs_north!.anchor!.y).toBeCloseTo(144 - 32 * 2 / 3);
});

test('visual corrections preserve the complete board height and collision layout', () => {
  const rows = ['0000000000000', '0000000000000', '0000000000000', '0000RRRR00000',
    '0000RRRR65000', '0006RRRR04000', '0005RRRR03000', '0004000002000',
    '0003000001000', '0002000000000', '0001000000000', '0000000000000'];
  expect(CLIMBABLE_BUILDING_MAP.terrain.tiles).toEqual(rows.flatMap((row, y) => [...row].map((value, x) => ({
    cell: { x, y }, elevation: value === 'R' ? 6 : Number(value), blocked: false,
  }))));
});
