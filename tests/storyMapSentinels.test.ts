import { expect, test } from 'vitest';
import { storyBattleContent, storyBattleSetups } from '../web/app/storyBattles.js';
import { loadContent } from '../src/content/loadContent.js';
import { catalogIds } from '../web/audio/catalog.js';
import { audioCatalog } from '../web/audio/catalogData.js';
import { canTraverseStep, type Cell } from '../src/combat/board.js';
import { initializeRunResources } from '../src/integration/campaignBattle.js';
import { prepareTacticalCampaignBattle } from '../src/integration/tacticalCampaignBattle.js';
import { beginTacticalTurn, moveTacticalUnit, confirmTacticalAbility } from '../src/combat/tacticalTurn.js';
import { DEFAULT_SQUAD, squadBindings } from '../web/app/squad.js';

function value<T>(result: { ok: true; value: T } | { ok: false; error: unknown }): T {
  if (!result.ok) throw new Error(JSON.stringify(result.error));
  return result.value;
}
const content = value(loadContent(JSON.stringify(storyBattleContent), catalogIds(audioCatalog)));
const encounter = content.encounters.find(e => e.id === 'c1-s2-sentinels')!;
const scene = storyBattleSetups[encounter.id]!;
const terrain = scene.setup.terrain;
const key = (c: Cell) => `${c.x},${c.y}`;
const tile = (x: number, y: number) => terrain.tiles.find(t => key(t.cell) === `${x},${y}`)!;

function route(to: Cell, excluded: (cell: Cell) => boolean = () => false): Cell[] {
  const from = encounter.combatants[0]!.cell!;
  const occupiedEnemies = new Set(encounter.combatants.filter(u => u.side === 'enemy').map(u => key(u.cell!)));
  const board = { ...terrain, units: [{ id: 'walker', cell: from, maxStep: 1 }] };
  const pending = [[from]], seen = new Set([key(from)]);
  for (const path of pending) {
    const cell = path.at(-1)!;
    if (key(cell) === key(to)) return path;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const next = { x: cell.x + dx!, y: cell.y + dy! };
      if (!seen.has(key(next)) && !occupiedEnemies.has(key(next)) && !excluded(next) &&
          canTraverseStep(board, 'walker', cell, next)) {
        seen.add(key(next)); pending.push([...path, next]);
      }
    }
  }
  return [];
}

test('M04 preserves its two sentinels and deploys a clear diagonal opening', () => {
  expect(encounter.combatants.map(u => [u.id, u.actorId, u.side, u.position])).toEqual([
    ['ally-1', 'papafrita', 'ally', 0], ['ally-2', 'negro', 'ally', 1],
    ['ally-3', 'papasito', 'ally', 2], ['ally-4', 'johnny', 'ally', 3],
    ['enemy-1', 'goblin', 'enemy', 0], ['enemy-2', 'goblin-archer', 'enemy', 1],
  ]);
  expect(encounter.combatants.map(u => u.cell)).toEqual([
    { x: 5, y: 10 }, { x: 5, y: 9 }, { x: 4, y: 10 }, { x: 6, y: 10 },
    { x: 8, y: 5 }, { x: 8, y: 4 },
  ]);
  expect(new Set(encounter.combatants.map(u => key(u.cell!))).size).toBe(6);
  for (const unit of encounter.combatants) {
    expect(tile(unit.cell!.x, unit.cell!.y)).toMatchObject({ blocked: false, elevation: unit.elevation });
    expect(scene.props!.some(p => key(p.cell) === key(unit.cell!))).toBe(false);
  }
  expect(scene.setup.searches).toBeUndefined();
  expect(scene.props!.some(p => /cave|wagon|tower/.test(p.sprite ?? ''))).toBe(false);
});

test('M04 has a localized traversable h1 lookout, not a raised frame', () => {
  expect([terrain.width, terrain.height]).toEqual([15, 16]);
  const raised = terrain.tiles.filter(t => !t.blocked && t.elevation > 0);
  expect(raised).toHaveLength(6);
  expect(raised.every(t => t.elevation === 1 && t.cell.x >= 7 && t.cell.x <= 9 && t.cell.y <= 4)).toBe(true);
  expect(encounter.combatants[5]).toMatchObject({ cell: { x: 8, y: 4 }, elevation: 1 });
  expect(terrain.tiles.filter(t => !t.blocked).length).toBeLessThan(60);
  for (const t of raised.filter(t => key(t.cell) !== '8,4')) expect(route(t.cell).length).toBeGreaterThan(0);
});

test('short occupied-enemy-aware flank and outer bend pass opposite sides of solid rock', () => {
  for (const x of [6, 7]) for (const y of [6, 7]) {
    expect(tile(x, y)).toMatchObject({ blocked: true, elevation: 2 });
    expect(scene.setup.sightBlockers).toContainEqual({ x, y });
  }
  const west = route({ x: 7, y: 4 }, c => c.y === 7 && c.x > 5);
  const east = route({ x: 7, y: 4 }, c => c.y === 7 && c.x < 8);
  expect(west.some(c => key(c) === '5,7')).toBe(true);
  expect(east.some(c => c.y === 7 && c.x >= 8)).toBe(true);
  // The grass margin is a shortcut; the outer road need not be equally short.
  expect(west.length).toBeLessThan(east.length);
});

test('real movement climbs the lookout and attacks its archer; rock entry is rejected immutably', () => {
  const bindings = squadBindings(DEFAULT_SQUAD);
  const resources = value(initializeRunResources(content, encounter.id, bindings));
  const probe = (cell: Cell) => {
    const deployed = { ...content, encounters: content.encounters.map(e => e.id !== encounter.id ? e : {
      ...e, combatants: e.combatants.map(u => u.id !== 'ally-4' ? u : {
        ...u, cell, elevation: tile(cell.x, cell.y).elevation,
      }),
    }) };
    return value(beginTacticalTurn(value(prepareTacticalCampaignBattle(deployed, encounter.id, 2,
      bindings, resources, [], scene.setup)).session));
  };
  let session = probe({ x: 6, y: 5 });
  const before = JSON.stringify(session);
  for (const destination of [{ x: 6, y: 4 }, { x: 7, y: 4 }]) session = value(moveTacticalUnit(session, destination));
  expect(session.snapshot.board.units.find(u => u.id === 'ally-4')!.cell).toEqual({ x: 7, y: 4 });
  const hp = session.snapshot.combat.encounter.combatants.find(u => u.id === 'enemy-2')!.hp;
  const attacked = value(confirmTacticalAbility(session, 'johnny-fists', encounter.combatants[5]!.cell!));
  expect(attacked.executions.some(e => e.kind === 'attack')).toBe(true);
  expect(attacked.state.snapshot.combat.turn?.acted).toBe(true);
  expect(attacked.state.snapshot.combat.encounter.combatants.find(u => u.id === 'enemy-2')!.hp).toBeLessThan(hp);
  expect(JSON.stringify(probe({ x: 6, y: 5 }))).toBe(before);
  const blocked = probe({ x: 5, y: 6 }), saved = JSON.stringify(blocked);
  expect(moveTacticalUnit(blocked, { x: 6, y: 6 }).ok).toBe(false);
  expect(JSON.stringify(blocked)).toBe(saved);
});
