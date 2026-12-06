import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { loadBattleMap } from '../src/content/battleMap.js';
import { ATLAS_PACKS, withArchitecture } from '../web/tactical/environments.js';
import * as tilesets from '../web/tactical/tileset.js';
import { drawAtlasFrame } from '../web/tactical/boardPainter.js';

const source = () => ({
  schemaVersion: 1, id: 'architecture-test', tileset: 'village', rows: ['..', '..'],
  legend: { '.': { material: 'grass', elevation: 0, blocked: false, blocksSight: false } },
});

test('explicit architecture props preserve independent anchors and leave collision to terrain', () => {
  const input = { ...source(), props: [{ cell: { x: 1, y: 1 }, sprite: 'village_house_front',
    atlas: 'architecture', footprint: [{ x: -1, y: 0 }, { x: 0, y: 0 }] }] };
  const bytes = JSON.stringify(input);
  const map = loadBattleMap(input);
  expect(map.props).toEqual(input.props);
  expect(map.terrain.tiles.every((tile) => !tile.blocked)).toBe(true);
  expect(map.sightBlockers).toEqual([]);
  expect(JSON.stringify(input)).toBe(bytes);
  input.props[0]!.cell.x = 0;
  input.props[0]!.footprint[0]!.x = 0;
  expect(map.props[0]!.cell).toEqual({ x: 1, y: 1 });
  expect(map.props[0]!.footprint?.[0]).toEqual({ x: -1, y: 0 });
});

test('legacy legend props keep their exact shape and precede explicit props', () => {
  const input = { ...source(), legend: { '.': { material: 'grass', elevation: 0,
    blocked: false, blocksSight: false, prop: 'barrel_01' } } };
  const before = loadBattleMap(input);
  expect(before.props[0]).toEqual({ cell: { x: 0, y: 0 }, sprite: 'barrel_01' });
  const extra = { cell: { x: 0, y: 0 }, sprite: 'bucket_01', layer: 'ground' };
  expect(loadBattleMap({ ...input, props: [extra] }).props).toEqual([...before.props, extra]);
  expect(loadBattleMap({ ...input, props: [] })).toEqual(before);
});

test('invalid explicit props reject without mutating any map input', () => {
  const valid = { cell: { x: 1, y: 1 }, sprite: 'village_house_front', atlas: 'architecture' };
  const invalid = [null, {}, { ...valid, cell: { x: 2, y: 1 } },
    { ...valid, cell: { x: -1, y: 1 } }, { ...valid, cell: { x: 0.5, y: 1 } },
    { ...valid, cell: { x: 1, y: 1, z: 0 } }, { ...valid, sprite: '' },
    { ...valid, atlas: 'unknown' }, { ...valid, layer: 'sky' }, { ...valid, blocksMovement: true },
    { ...valid, footprint: [] }, { ...valid, footprint: [{ x: 1, y: 0 }] },
    { ...valid, footprint: [{ x: 0.1, y: 0 }] },
    { ...valid, footprint: [{ x: 0, y: 0 }, { x: 0, y: 0 }] }];
  for (const prop of invalid) {
    const input = { ...source(), props: [prop] };
    const bytes = JSON.stringify(input);
    expect(() => loadBattleMap(input), JSON.stringify(prop)).toThrow(/Invalid battle map: props/);
    expect(JSON.stringify(input)).toBe(bytes);
  }
  expect(() => loadBattleMap({ ...source(), props: {} })).toThrow(/Invalid battle map: props/);
});

test('every environment can resolve architecture without changing its original props atlas', () => {
  for (const original of Object.values(ATLAS_PACKS)) {
    const bytes = JSON.stringify(original);
    const pack = withArchitecture(original);
    expect(original.architecture).toBeUndefined();
    expect(JSON.stringify(original)).toBe(bytes);
    expect(pack.props).toBe(original.props);
    expect(pack.architecture, pack.id).toBeDefined();
    expect(Object.keys(pack.architecture!.frames)).toHaveLength(36);
    expect(tilesets.validateAtlas(pack.architecture!)).toEqual([]);
    const resolved = tilesets.resolveAtlasProp(pack, 'castle_gatehouse_open', 'architecture');
    expect(resolved).toEqual({ image: pack.architectureImage, frame: pack.architecture!.frames.castle_gatehouse_open });
    const sprite = Object.values(pack.propAliases)[0]!;
    expect(tilesets.resolveAtlasProp(pack, sprite)).toEqual({ image: pack.propsImage, frame: pack.props.frames[sprite] });
    expect(tilesets.resolveAtlasProp(pack, 'castle_gatehouse_open')).toBeUndefined();
    expect(tilesets.resolveAtlasProp(pack, sprite, 'architecture')).toBeUndefined();
  }
});

test('architecture uses the supplied bytes and the existing anchored nearest-neighbor painter', () => {
  for (const extension of ['png', 'json']) {
    expect(readFileSync(`web/assets/tilesets/architecture/ds2_architecture.${extension}`))
      .toEqual(readFileSync(`context/referencias/spitre/tileset/ds2_architecture.${extension}`));
  }
  const calls: unknown[][] = [];
  const ctx = { save() {}, restore() {}, imageSmoothingEnabled: true,
    drawImage(...args: unknown[]) { calls.push(args); } } as unknown as CanvasRenderingContext2D;
  const image = { complete: true } as HTMLImageElement;
  const frame = withArchitecture(ATLAS_PACKS.forest!).architecture!.frames.castle_gatehouse_open!;
  drawAtlasFrame(ctx, image, frame, { x: 300, y: 500 }, 1);
  expect(calls).toEqual([[image, 2048, 0, 512, 512, 44, 36, 512, 512]]);
  expect(ctx.imageSmoothingEnabled).toBe(false);
});
