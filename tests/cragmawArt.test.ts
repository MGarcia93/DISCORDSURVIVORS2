import { expect, test } from 'vitest';
import { storyBattleSetups } from '../web/app/storyBattles.js';
import { validateAtlas } from '../web/tactical/tileset.js';
import { FOREST_PACK, withArchitecture } from '../web/tactical/environments.js';
import { withCragmawRock } from '../web/tactical/cragmawArt.js';
import { createHash } from 'node:crypto';
import { loadBattleMap } from '../src/content/battleMap.js';
import source from '../data/maps/c1/cave-mouth.json' with { type: 'json' };

test('M07 uses its isolated natural-rock tiles and native-size cave derivatives', () => {
  const pack = storyBattleSetups['c1-s2-guards']!.appearance!.pack;
  expect(pack.terrainImage).toContain('cragmaw-rock/cragmaw_terrain.png');
  expect(pack.architectureImage).toContain('cragmaw-rock/cragmaw_architecture.png');
  expect(pack.id).toBe('forest');
  expect(validateAtlas(pack.terrain)).toEqual([]);
  expect(validateAtlas(pack.architecture!)).toEqual([]);
  expect(Object.values(pack.terrain.frames).filter(frame => frame.type === 'ground' && frame.terrain === 'rock')).toHaveLength(6);
  expect(Object.values(pack.terrain.frames).filter(frame => frame.secondaryTerrain === 'rock')).toHaveLength(12);
  expect(Object.values(pack.architecture!.frames).every(frame => frame.frame.w === 512 && frame.frame.h === 512)).toBe(true);
});

test('the notch has blocked rock while all compact walkable cells and sight walls stay unchanged', () => {
  const map = loadBattleMap(source);
  const open = map.terrain.tiles.filter(tile => !tile.blocked).map(tile => [tile.cell.x, tile.cell.y, tile.elevation]);
  // Fingerprint of the preserved compact layout, not a read from Git history.
  expect(open).toHaveLength(40);
  expect(createHash('sha256').update(JSON.stringify(open)).digest('hex'))
    .toBe('f1909060c2705efe2d693321619551d4f7f287feb77714890963f7e4fa3c7dc2');
  expect(createHash('sha256').update(JSON.stringify(map.sightBlockers)).digest('hex'))
    .toBe('c6fc6044325c769b7791adbb542f98d14941395960ce1fba4351e218724aa6a2');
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
  expect(withCragmawRock('c1.cave-mouth', original).props).toBe(original.props);
  expect(JSON.stringify(original)).toBe(before);
  expect(storyBattleSetups['c1-s1-ambush']!.appearance!.pack).toBe(FOREST_PACK);
});
