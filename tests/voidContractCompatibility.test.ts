import { expect, test } from 'vitest';
import { createHash } from 'node:crypto';
import { loadBattleMap } from '../src/content/battleMap.js';
import { ATLAS_PACKS } from '../web/tactical/environments.js';
import { planSurface, planWalls } from '../web/tactical/tileset.js';
import { paintTerrainCell, type TerrainPaint } from '../web/tactical/boardPainter.js';

test('rejected absent-ground declarations retain exact errors and unchanged input hashes', () => {
  const digest = (value: unknown) => createHash('sha256').update(JSON.stringify(value)).digest('hex');
  for (const change of [{ blocked: false }, { blocksSight: true }, { elevation: 1 }, { prop: 'rock' }, { extra: 1 }]) {
    const source = { schemaVersion: 1, id: 'probe', tileset: 'forest', rows: ['v'],
      legend: { v: { material: 'void', elevation: 0, blocked: true, blocksSight: false, ...change } } };
    const before = digest(source);
    const path = 'extra' in change ? 'legend.v: unknown field' : 'legend.v';
    try { loadBattleMap(source); throw new Error('Expected rejection'); }
    catch (error) { expect((error as Error).message).toBe(`Invalid battle map: ${path}`); }
    expect(digest(source)).toBe(before);
  }
});

test('all six packs ignore absent ground even with an explicit frame and still paint ordinary blocked ground', () => {
  for (const pack of Object.values(ATLAS_PACKS)) {
    const normal = { cell: { x: 0, y: 0 }, material: pack.defaultMaterial, elevation: 0 };
    const absent = { cell: { x: 1, y: 0 }, material: 'void', elevation: 0,
      frame: Object.keys(pack.terrain.frames)[0]! };
    expect(planSurface(pack.terrain, absent, [normal, absent])).toBeUndefined();
    expect(planWalls(pack.terrain, absent, [normal, absent])).toEqual([]);
    expect(planSurface(pack.terrain, normal, [normal, absent])).toEqual(planSurface(pack.terrain, normal, [normal]));
    expect(planWalls(pack.terrain, normal, [normal, absent])).toEqual(planWalls(pack.terrain, normal, [normal]));
    const calls: PropertyKey[] = [];
    const ctx = new Proxy({}, { get: (_, key) => () => { calls.push(key); }, set: () => true }) as CanvasRenderingContext2D;
    const paint: TerrainPaint = { ctx, camera: { originX: 0, originY: 0, viewWidth: 800, viewHeight: 600,
      tileWidth: 128, tileHeight: 64, elevationStep: 32, zoom: 1 }, pack, image: { complete: true } as HTMLImageElement,
      cell: normal.cell, elevation: 0, plan: { surface: planSurface(pack.terrain, normal, [normal]),
        walls: planWalls(pack.terrain, normal, [normal]), absent: true },
      outline: { color: 'red', width: 2 }, blocked: { fill: 'red', stroke: 'red' } };
    paintTerrainCell(paint); expect(calls).toEqual([]);
    paintTerrainCell({ ...paint, plan: { ...paint.plan, absent: false } });
    expect(calls).toContain('drawImage'); expect(calls).toContain('fill');
  }
});
