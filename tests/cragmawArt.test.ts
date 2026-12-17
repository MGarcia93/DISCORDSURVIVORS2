import { expect, test } from 'vitest';
import { storyBattleSetups } from '../web/app/storyBattles.js';
import { validateAtlas } from '../web/tactical/tileset.js';
import { FOREST_PACK, withArchitecture } from '../web/tactical/environments.js';
import { withCragmawRock } from '../web/tactical/cragmawArt.js';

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
