import { expect, test, vi } from 'vitest';
import { loadBattleMap } from '../src/content/battleMap.js';
import { canTraverseStep } from '../src/combat/board.js';
import { planSurface, planWalls } from '../web/tactical/tileset.js';
import { FOREST_PACK } from '../web/tactical/environments.js';
import { paintTerrainCell } from '../web/tactical/boardPainter.js';

const source = () => ({ schemaVersion: 1, id: 'test.void', tileset: 'forest', rows: ['gv'],
  legend: { g: { material: 'grass', elevation: 0, blocked: false, blocksSight: false },
    v: { material: 'void', elevation: 0, blocked: true, blocksSight: false } } });

test('explicit absent ground stays impassable without becoming a sight barrier or prop', () => {
  const input = source(), before = JSON.stringify(input), map = loadBattleMap(input);
  expect(map.terrain.tiles).toHaveLength(2);
  expect(map.terrain.tiles[1]).toEqual({ cell: { x: 1, y: 0 }, elevation: 0, blocked: true });
  expect(map.sightBlockers).toEqual([]); expect(map.props).toEqual([]);
  expect(canTraverseStep({ ...map.terrain, units: [{ id: 'probe', cell: { x: 0, y: 0 }, maxStep: 1 }] },
    'probe', { x: 0, y: 0 }, { x: 1, y: 0 })).toBe(false);
  expect(JSON.stringify(input)).toBe(before);
  const propOnVoid = { ...source(), props: [{ cell: { x: 1, y: 0 }, sprite: 'tree_big_01' }] };
  const propBytes = JSON.stringify(propOnVoid);
  expect(() => loadBattleMap(propOnVoid)).toThrow('Invalid battle map: props[0]');
  expect(JSON.stringify(propOnVoid)).toBe(propBytes);
  for (const change of [{ blocked: false }, { blocksSight: true }, { prop: 'tree_big_01' }, { elevation: 1 }]) {
    const invalid = source(); Object.assign(invalid.legend.v, change);
    const bytes = JSON.stringify(invalid);
    expect(() => loadBattleMap(invalid)).toThrow('Invalid battle map: legend.v');
    expect(JSON.stringify(invalid)).toBe(bytes);
  }
});

test('absent ground has no artwork while adjacent real ground gets its normal outside edge', () => {
  const map = loadBattleMap(source());
  const cells = map.materials.map((m, i) => ({ ...map.terrain.tiles[i]!, ...m }));
  const absent = cells[1]!, real = cells[0]!;
  expect(planSurface(FOREST_PACK.terrain, absent, cells)).toBeUndefined();
  expect(planWalls(FOREST_PACK.terrain, absent, cells)).toEqual([]);
  expect(planSurface(FOREST_PACK.terrain, real, cells)).toBe(planSurface(FOREST_PACK.terrain, real, [real]));
  expect(planWalls(FOREST_PACK.terrain, real, cells)).toEqual(planWalls(FOREST_PACK.terrain, real, [real]));
  const ctx = new Proxy({}, { get: () => vi.fn(() => { throw new Error('Unexpected drawing of absent ground'); }) }) as CanvasRenderingContext2D;
  expect(() => paintTerrainCell({ ctx, camera: { originX: 0, originY: 0, viewWidth: 100, viewHeight: 100,
    tileWidth: 128, tileHeight: 64, elevationStep: 32, zoom: 1 }, pack: FOREST_PACK,
    image: { complete: true } as HTMLImageElement, cell: absent.cell, elevation: 0,
    plan: { surface: undefined, walls: [], absent: true }, outline: { color: 'red', width: 2 },
    blocked: { fill: 'red', stroke: 'red' } })).not.toThrow();
});

test('legacy materials and blocked floor retain their full rectangular decode and drawing plans', () => {
  const input = source(); input.legend.v.material = 'grass';
  const map = loadBattleMap(input);
  expect(map.materials).toEqual([{ cell: { x: 0, y: 0 }, material: 'grass' }, { cell: { x: 1, y: 0 }, material: 'grass' }]);
  expect(map.terrain.tiles[1]!.blocked).toBe(true);
  const cell = { cell: { x: 1, y: 0 }, elevation: 0, material: 'grass' };
  expect(planSurface(FOREST_PACK.terrain, cell, [cell])).toMatch(/^grass_/);
  expect(planWalls(FOREST_PACK.terrain, cell, [cell]).length).toBeGreaterThan(0);
});
