import { expect, test } from 'vitest';
import { storyBattleSetups } from '../web/app/storyBattles.js';
import { validateAtlas } from '../web/tactical/tileset.js';
import { FOREST_PACK, withArchitecture } from '../web/tactical/environments.js';
import { withCragmawRock } from '../web/tactical/cragmawArt.js';
import { loadBattleMap } from '../src/content/battleMap.js';
import source from '../data/maps/c1/cave-mouth.json' with { type: 'json' };

test('M07 uses the accepted modular sheet without replacing the default forest assets', () => {
  const pack = storyBattleSetups['c1-s2-guards']!.appearance!.pack;
  expect(pack.terrainImage).toContain('cragmaw-rock/cragmaw_terrain.png');
  expect(pack.architectureImage).toContain('cragmaw-rock/cragmaw_architecture.png');
  expect(pack.id).toBe('forest');
  expect(validateAtlas(pack.terrain)).toEqual([]);
  expect(validateAtlas(pack.architecture!)).toEqual([]);
  expect(validateAtlas(pack.props)).toEqual([]);
  expect(pack.propsImage).toContain('cragmaw-rock/cragmaw_props.png');
  expect(pack.terrain.meta).toMatchObject({ sourcePack: 'modular_cave_sheet' });
  expect(pack.architecture!.meta).toMatchObject({ sourcePack: 'modular_cave_sheet' });
  expect(Object.values(pack.terrain.frames).filter(frame => frame.type === 'ground' && frame.terrain === 'rock')).toHaveLength(4);
  expect(Object.values(pack.terrain.frames).filter(frame => frame.secondaryTerrain === 'rock')).toHaveLength(12);
  expect(Object.values(pack.architecture!.frames).every(frame => frame.frame.w === 512 && frame.frame.h === 512)).toBe(true);
  expect(pack.architecture!.frames.forest_cave_cave_mouth!.contentBounds).toMatchObject({ w: 310, h: 192 });
});

test('the notch remains physical rock while the approved cornice and longer opening are playable', () => {
  const map = loadBattleMap(source);
  const open = map.terrain.tiles.filter(tile => !tile.blocked).map(tile => [tile.cell.x, tile.cell.y, tile.elevation]);
  expect(open).toHaveLength(52);
  for (const cell of [[3, 7, 3], [3, 6, 4], [3, 5, 5], [4, 5, 5],
    [9, 13, 0], [10, 13, 0], [11, 13, 0], [9, 14, 0], [10, 14, 0], [11, 14, 0], [10, 15, 0], [11, 15, 0]]) {
    expect(open).toContainEqual(cell);
  }
  expect(map.sightBlockers).not.toContainEqual({ x: 4, y: 6 });
  for (const [x, y] of [[7, 5], [8, 5], [8, 4], [9, 4], [9, 5]]) {
    expect(map.materials.find(tile => tile.cell.x === x && tile.cell.y === y)?.material).toBe('rock');
    expect(map.terrain.tiles.find(tile => tile.cell.x === x && tile.cell.y === y)).toMatchObject({ blocked: true, elevation: 0 });
    expect(map.sightBlockers).not.toContainEqual({ x, y });
  }
});

test('the local appearance never replaces or mutates another map or the supplied forest pack', () => {
  const original = withArchitecture(FOREST_PACK), before = JSON.stringify(original);
  for (const id of ['c1.road-ambush', 'c1.goblin-patrol', 'c2.village-street', 'dev.climbable-building']) {
    expect(withCragmawRock(id, original)).toBe(original);
  }
  const local = withCragmawRock('c1.cave-mouth', original);
  expect(local.props).not.toBe(original.props);
  for (const [id, frame] of Object.entries(original.props.frames)) {
    expect(local.props.frames[id]).toMatchObject({ anchor: frame.anchor, footprint: frame.footprint,
      blocksMovement: frame.blocksMovement, blocksSight: frame.blocksSight });
  }
  expect(JSON.stringify(original)).toBe(before);
  expect(storyBattleSetups['c1-s1-ambush']!.appearance!.pack).toBe(FOREST_PACK);
});
