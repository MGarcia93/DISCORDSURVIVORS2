import { expect, test } from 'vitest';
import { loadBattleMap } from '../src/content/battleMap.js';
import { loadContent } from '../src/content/loadContent.js';
import { catalogIds } from '../web/audio/catalog.js';
import { audioCatalog } from '../web/audio/catalogData.js';
import { initializeRunResources } from '../src/integration/campaignBattle.js';
import { prepareTacticalCampaignBattle } from '../src/integration/tacticalCampaignBattle.js';
import { loadStoryStageFixture, appFixtures, resolveFixtureTactical } from '../web/app/fixtures.js';
import { campaignContent, campaignSetup } from '../web/app/tacticalContent.js';

test('decodes a map independently of actors and encounters, without mutating input', () => {
  const input = { schemaVersion: 1, id: 'map', tileset: 'forest', rows: ['.T', '..'], legend: {
    '.': { material: 'grass', elevation: 0, blocked: false, blocksSight: false },
    T: { material: 'grass', elevation: 1, blocked: true, blocksSight: true, prop: 'tree_big_01' },
  } };
  const bytes = JSON.stringify(input);
  const result = loadBattleMap(input);
  expect(result.terrain).toMatchObject({ width: 2, height: 2 });
  expect(result.terrain.tiles[1]).toEqual({ cell: { x: 1, y: 0 }, elevation: 1, blocked: true });
  expect(result.sightBlockers).toEqual([{ x: 1, y: 0 }]);
  expect(result.props).toEqual([{ cell: { x: 1, y: 0 }, sprite: 'tree_big_01' }]);
  expect(JSON.stringify(input)).toBe(bytes);
  for (const invalid of [{ ...input, schemaVersion: 2 }, { ...input, rows: ['..', '.'] },
    { ...input, rows: ['?'] }, { ...input, actors: [] },
    { ...input, legend: { '.': { material: 'grass', elevation: -1, blocked: false, blocksSight: false } } }]) {
    const before = JSON.stringify(invalid);
    expect(() => loadBattleMap(invalid)).toThrow(/Invalid battle map/);
    expect(JSON.stringify(invalid)).toBe(before);
  }
});

test('each playable story fight resolves its own JSON map, valid spawns and meaningful traversal', async () => {
  const storyStageFixture = await loadStoryStageFixture();
  const content = loadContent(JSON.stringify(storyStageFixture.content), catalogIds(audioCatalog));
  if (!content.ok) throw new Error(content.error.message);
  const bindings = storyStageFixture.party!;
  const resources = initializeRunResources(content.value, storyStageFixture.encounterId!, bindings);
  if (!resources.ok) throw new Error(resources.error.message);
  const steps = storyStageFixture.definition.chapters[0]!.stages[0]!.steps
    .filter((s): s is Extract<typeof s, { encounterId: string }> => s.type === 'combat');
  expect(new Set(steps.map((s) => s.encounterId)).size).toBe(3);
  for (const [index, step] of steps.entries()) {
    const tactical = resolveFixtureTactical(storyStageFixture, step.encounterId);
    expect(tactical).toBeDefined();
    if (!tactical) throw new Error('Missing story map');
    expect([tactical.setup.terrain.width, tactical.setup.terrain.height]).toEqual([[12, 10], [18, 12], [20, 14]][index]);
    expect(tactical.appearance?.pack.id).toBe('forest');
    const prepared = prepareTacticalCampaignBattle(content.value, step.encounterId, 2, bindings, resources.value, [], tactical.setup);
    if (!prepared.ok) throw new Error(prepared.error.message);
    const board = prepared.value.session.snapshot.board;
    const encounter = content.value.encounters.find((e) => e.id === step.encounterId)!;
    const allies = encounter.combatants.filter((c) => c.side === 'ally');
    const enemies = encounter.combatants.filter((c) => c.side === 'enemy');
    for (const ally of allies) for (const enemy of enemies) {
      expect(Math.abs(ally.cell!.x - enemy.cell!.x) + Math.abs(ally.cell!.y - enemy.cell!.y)).toBeGreaterThan(5);
    }
    // Every walkable cell is connected: no decoration silently seals a flank or traps a spawn.
    const open = new Set(board.tiles.filter((t) => !t.blocked).map((t) => `${t.cell.x},${t.cell.y}`));
    const pending = [allies[0]!.cell!];
    const visited = new Set<string>();
    for (let n = 0; n < pending.length; n++) {
      const { x, y } = pending[n]!;
      const key = `${x},${y}`;
      if (!open.has(key) || visited.has(key)) continue;
      visited.add(key);
      pending.push({ x: x + 1, y }, { x: x - 1, y }, { x, y: y + 1 }, { x, y: y - 1 });
    }
    expect(visited.size).toBe(open.size);
    expect(tactical.setup.sightBlockers!.length).toBeGreaterThan(0);
    expect(tactical.props!.length).toBeGreaterThan(0);
  }
});

test('development fixtures retain their original content and setup; unknown encounters do not fall back', async () => {
  const storyStageFixture = await loadStoryStageFixture();
  for (const fixture of appFixtures) {
    expect(fixture.content).toBe(campaignContent);
    expect(resolveFixtureTactical(fixture, 'test-4v2')?.setup).toBe(campaignSetup);
    expect(resolveFixtureTactical(fixture, 'unknown')).toBeUndefined();
  }
  expect(resolveFixtureTactical(storyStageFixture, 'unknown')).toBeUndefined();
});

test('every story battle can spend the shared healing potion', async () => {
  const storyStageFixture = await loadStoryStageFixture();
  const potions = storyStageFixture.tacticalEncounters;
  expect(potions).toBeDefined();
  for (const id of Object.keys(potions!)) {
    const setup = resolveFixtureTactical(storyStageFixture, id)!.setup;
    expect(setup.potions).toEqual([{ id: 'potion', healing: 6, target: 'self', range: 0, maxElevationDelta: 0 }]);
    expect(setup.inventory ?? []).toEqual([]);
  }
});
