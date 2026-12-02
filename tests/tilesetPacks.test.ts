import { expect, test } from 'vitest';
import { ATLAS_PACKS, atlasPack } from '../web/tactical/environments.js';
import { atlasScene, createAtlasDemoSession, packGroundMaterials, materialOfFrame } from '../web/tactical/atlasDemo.js';
import { ATLAS_BOARDS } from '../web/tactical/atlasBoards.js';
import { planSurface, planWalls, validateAtlas } from '../web/tactical/tileset.js';

const IDS = ['forest', 'cave', 'dungeon', 'mine', 'ruins', 'village'];

test('every supplied tileset resolves as a pack with the shared 128x64 geometry', () => {
  expect(Object.keys(ATLAS_PACKS).sort()).toEqual([...IDS].sort());
  for (const id of IDS) {
    const pack = atlasPack(id);
    expect(pack, id).toBeDefined();
    expect(pack!.tileWidth, id).toBe(128);
    expect(pack!.tileHeight, id).toBe(64);
    expect(pack!.elevationStep, id).toBe(32);
    expect(validateAtlas(pack!.terrain), id).toEqual([]);
    expect(validateAtlas(pack!.props), id).toEqual([]);
    expect(packGroundMaterials(pack!), id).toContain(pack!.defaultMaterial);
    for (const sprite of Object.values(pack!.propAliases)) expect(pack!.props.frames[sprite], `${id}:${sprite}`).toBeDefined();
  }
  expect(atlasPack('unknown-biome')).toBeUndefined();
  expect(atlasPack(null)).toBeUndefined();
});

test('every pack renders its own materials and resolvable props on the acceptance board', () => {
  for (const id of IDS) {
    const pack = atlasPack(id)!;
    const scene = atlasScene(pack);
    const materials = new Set(packGroundMaterials(pack));
    expect(scene.appearance.materials?.length, id).toBe(36);
    for (const entry of scene.appearance.materials ?? []) expect(materials.has(entry.material), `${id}:${entry.material}`).toBe(true);
    // Forest keeps its own authored fixture; every other pack reproduces the author's preview layout.
    if (ATLAS_BOARDS[id]) expect(scene.props.length, id).toBeGreaterThanOrEqual(8);
    for (const prop of scene.props) expect(pack.props.frames[prop.sprite!], `${id}:${prop.sprite}`).toBeDefined();
    const created = createAtlasDemoSession(pack);
    expect(created.ok, id).toBe(true);
    if (!created.ok) return;
    const board = created.value.snapshot.board;
    expect([...new Set(board.tiles.map((tile) => tile.elevation))].sort(), id).toEqual([0, 1, 2]);
    // A unit's own cell always stays walkable, so a prop placed there cannot block it.
    const occupied = new Set(board.units.map((unit) => `${unit.cell.x},${unit.cell.y}`));
    const expected = scene.blocked.filter((cell) => !occupied.has(`${cell.x},${cell.y}`)).length;
    expect(board.tiles.filter((tile) => tile.blocked).length, id).toBe(expected);
  }
});

test('pack terrain planning stays deterministic and never invents frames', () => {
  for (const id of IDS) {
    const pack = atlasPack(id)!;
    const scene = atlasScene(pack);
    const cells = (scene.appearance.materials ?? []).map((entry) => ({ cell: entry.cell, material: entry.material, elevation: 0 }));
    for (const tile of cells) {
      const surface = planSurface(pack.terrain, tile, cells);
      expect(pack.terrain.frames[surface!], `${id}:${surface}`).toBeDefined();
      const again = planSurface(pack.terrain, tile, cells);
      expect(again, `${id}:${tile.cell.x},${tile.cell.y}`).toBe(surface);
      for (const wall of planWalls(pack.terrain, tile, cells)) expect(pack.terrain.frames[wall.frame], `${id}:${wall.frame}`).toBeDefined();
    }
  }
});

test('each environment declares an explicit backdrop palette', () => {
  expect(atlasPack('cave')!.theme).toBe('stone');
  expect(atlasPack('dungeon')!.theme).toBe('stone');
  expect(atlasPack('mine')!.theme).toBe('stone');
  expect(atlasPack('forest')!.theme).toBe('forest');
  expect(atlasPack('ruins')!.theme).toBe('forest');
  expect(atlasPack('village')!.theme).toBe('forest');
});

test('authored preview frames resolve to that pack material', () => {
  for (const [id, board] of Object.entries(ATLAS_BOARDS)) {
    const pack = atlasPack(id)!;
    const materials = new Set(packGroundMaterials(pack));
    for (const row of board.frames) {
      for (const frame of row) {
        expect(pack.terrain.frames[frame], `${id}:${frame}`).toBeDefined();
        expect(materials.has(materialOfFrame(pack, frame)), `${id}:${frame}`).toBe(true);
      }
    }
    for (const [sprite] of board.props) expect(pack.props.frames[sprite], `${id}:${sprite}`).toBeDefined();
  }
});
