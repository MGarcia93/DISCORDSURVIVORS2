import { describe, expect, test, vi } from 'vitest';
import terrain from '../web/assets/tilesets/forest/forest_terrain_v3.json' with { type: 'json' };
import props from '../web/assets/tilesets/forest/forest_props_v3.json' with { type: 'json' };
import { planSurface, planWalls, spritePlacement, validateAtlas, type TerrainCell } from '../web/tactical/tileset.js';

const tile = (x: number, y: number, elevation = 0, material = 'grass'): TerrainCell =>
  ({ cell: { x, y }, elevation, material });

describe('tileset presentation planning', () => {
  test('supports every supplied edge/corner orientation without consuming gameplay RNG', () => {
    const center = tile(1, 1);
    const directions = { n: [0, -1], e: [1, 0], s: [0, 1], w: [-1, 0] } as const;
    const random = vi.spyOn(Math, 'random').mockImplementation(() => { throw new Error('Visual RNG consumed'); });
    try {
      for (const [direction, [x, y]] of Object.entries(directions)) {
        expect(planSurface(terrain, center, [center, tile(1 + x, 1 + y, 0, 'dirt')]))
          .toBe(`grass_dirt_edge_${direction}`);
      }
      for (const [a, b] of [['n', 'e'], ['s', 'e'], ['s', 'w'], ['n', 'w']] as const) {
        const da = directions[a], db = directions[b];
        expect(planSurface(terrain, center, [center,
          tile(1 + da[0], 1 + da[1], 0, 'dirt'), tile(1 + db[0], 1 + db[1], 0, 'dirt')]))
          .toBe(`grass_dirt_corner_out_${a}${b}`);
        expect(planSurface(terrain, center, [center, tile(1 + da[0] + db[0], 1 + da[1] + db[1], 0, 'dirt')]))
          .toBe(`grass_dirt_corner_in_${a}${b}`);
      }
      for (const neighbors of [
        [tile(1, 0, 0, 'dirt'), tile(1, 2, 0, 'dirt')],
        [tile(1, 0, 0, 'dirt'), tile(2, 1, 0, 'road')],
        [tile(1, 0, 0, 'dirt'), tile(2, 1, 0, 'dirt'), tile(1, 2, 0, 'dirt')],
      ]) expect(planSurface(terrain, center, [center, ...neighbors])).toMatch(/^grass_\d/);
    } finally { random.mockRestore(); }
  });
  test('uses descriptor rectangles and ground anchors without changing source data', () => {
    const before = JSON.stringify({ terrain, props });
    expect(validateAtlas(terrain)).toEqual([]);
    expect(validateAtlas(props)).toEqual([]);
    expect(spritePlacement(props.frames.tree_big_01, { x: 300, y: 200 }, 2))
      .toEqual({ x: 44, y: -248, w: 512, h: 512 });
    expect(spritePlacement(terrain.frames.grass_01, { x: 100, y: 100 }, 1))
      .toEqual({ x: 36, y: 68, w: 128, h: 96 });
    expect(JSON.stringify({ terrain, props })).toBe(before);
  });

  test('rejects invalid source rectangles rather than silently drawing other pixels', () => {
    expect(validateAtlas({ frames: { bad: { frame: { x: 5, y: 0, w: 10, h: 10 } } },
      meta: { size: { w: 10, h: 10 } } })).toEqual(['bad: invalid frame bounds']);
  });

  test('selects stable base variants and does not consume random state', () => {
    const cells = [tile(0, 0), tile(1, 0), tile(0, 1)];
    const before = JSON.stringify(cells);
    const first = cells.map((cell) => planSurface(terrain, cell, cells));
    expect(first).toEqual(cells.map((cell) => planSurface(terrain, cell, cells)));
    expect(first.every((name) => name?.startsWith('grass_'))).toBe(true);
    expect(new Set(first).size).toBeGreaterThan(1);
    expect(JSON.stringify(cells)).toBe(before);
  });

  test('chooses oriented edges and corners from neighbors with base fallbacks', () => {
    const center = tile(1, 1);
    expect(planSurface(terrain, center, [center, tile(1, 0, 0, 'dirt')])).toBe('grass_dirt_edge_n');
    expect(planSurface(terrain, center, [center, tile(2, 1, 0, 'dirt')])).toBe('grass_dirt_edge_e');
    expect(planSurface(terrain, center, [center, tile(1, 0, 0, 'dirt'), tile(2, 1, 0, 'dirt')]))
      .toBe('grass_dirt_corner_out_ne');
    expect(planSurface(terrain, center, [center, tile(2, 0, 0, 'dirt')])).toBe('grass_dirt_corner_in_ne');
    expect(planSurface(terrain, center, [center, tile(1, 0, 0, 'road')])).toMatch(/^grass_\d/);
    expect(planSurface(terrain, { ...center, frame: 'grass_dirt_edge_w' }, [center])).toBe('grass_dirt_edge_w');
    expect(planSurface(terrain, { ...center, frame: 'missing' }, [center])).toMatch(/^grass_\d/);
  });

  test('draws only exposed front walls with rock below the top segment', () => {
    const high = tile(0, 0, 2);
    expect(planWalls(terrain, high, [high, tile(0, 1, 1), tile(1, 0, 2)])).toEqual([
      { frame: 'cliff_grass_left', drop: 0 },
    ]);
    expect(planWalls(terrain, high, [high, tile(0, 1), tile(1, 0, 2)])).toEqual([
      { frame: 'cliff_grass_left', drop: 0 }, { frame: 'cliff_rock_left', drop: 32 },
    ]);
    expect(planWalls(terrain, high, [high, tile(0, 1, 2), tile(1, 0, 2)])).toEqual([]);
    expect(planWalls(terrain, high, [high])).toHaveLength(4);
    expect(planWalls(terrain, tile(0, 0, 1, 'road'), [tile(0, 0, 1, 'road')]))
      .toEqual([{ frame: 'cliff_dirt_left', drop: 0 }, { frame: 'cliff_rock_left', drop: 32 },
        { frame: 'cliff_dirt_right', drop: 0 }, { frame: 'cliff_rock_right', drop: 32 }]);
  });

  test('gives the board edge an island rim so flat ground is not cut off', () => {
    const flat = tile(0, 0);
    expect(planWalls(terrain, flat, [flat])).toEqual([
      { frame: 'cliff_grass_left', drop: 0 }, { frame: 'cliff_rock_left', drop: 32 },
      { frame: 'cliff_grass_right', drop: 0 }, { frame: 'cliff_rock_right', drop: 32 },
    ]);
    // A same-height neighbor keeps its seam flat; only the open board edge gets a rim.
    expect(planWalls(terrain, flat, [flat, tile(0, 1)])).toEqual([
      { frame: 'cliff_grass_right', drop: 0 }, { frame: 'cliff_rock_right', drop: 32 },
    ]);
    expect(planWalls(terrain, flat, [flat, tile(0, 1), tile(1, 0)])).toEqual([]);
  });
});
