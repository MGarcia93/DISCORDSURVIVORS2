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
const encounter = content.encounters.find(e => e.id === 'c1-s2-wolves')!;
const scene = storyBattleSetups[encounter.id]!;
const terrain = scene.setup.terrain;
const key = (c: Cell) => `${c.x},${c.y}`;
const tile = (x: number, y: number) => terrain.tiles.find(t => key(t.cell) === `${x},${y}`)!;

function route(to: Cell, excluded: (cell: Cell) => boolean = () => false): Cell[] {
  const from = encounter.combatants[0]!.cell!;
  const enemies = new Set(encounter.combatants.filter(u => u.side === 'enemy').map(u => key(u.cell!)));
  const board = { ...terrain, units: [{ id: 'walker', cell: from, maxStep: 1 }] };
  const pending = [[from]], seen = new Set([key(from)]);
  for (const path of pending) {
    const cell = path.at(-1)!;
    if (key(cell) === key(to)) return path;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const next = { x: cell.x + dx!, y: cell.y + dy! };
      if (!seen.has(key(next)) && !enemies.has(key(next)) && !excluded(next) &&
          canTraverseStep(board, 'walker', cell, next)) {
        seen.add(key(next)); pending.push([...path, next]);
      }
    }
  }
  return [];
}

test('M05 preserves the wolf patrol, legal deployment and absence of searches', () => {
  expect(encounter.combatants.map(u => [u.id, u.actorId, u.side, u.position])).toEqual([
    ['ally-1', 'papafrita', 'ally', 0], ['ally-2', 'negro', 'ally', 1],
    ['ally-3', 'papasito', 'ally', 2], ['ally-4', 'johnny', 'ally', 3],
    ['enemy-1', 'goblin', 'enemy', 0], ['enemy-2', 'goblin', 'enemy', 1],
    ['enemy-3', 'wolf', 'enemy', 2], ['enemy-4', 'wolf', 'enemy', 3],
  ]);
  expect(encounter.combatants.map(u => u.cell)).toEqual([
    { x: 11, y: 7 }, { x: 11, y: 6 }, { x: 10, y: 7 }, { x: 12, y: 7 },
    { x: 5, y: 5 }, { x: 5, y: 4 }, { x: 4, y: 5 }, { x: 6, y: 5 },
  ]);
  expect(new Set(encounter.combatants.map(u => key(u.cell!))).size).toBe(8);
  for (const unit of encounter.combatants) {
    expect(tile(unit.cell!.x, unit.cell!.y)).toMatchObject({ blocked: false, elevation: unit.elevation });
    expect(scene.props!.some(p => key(p.cell) === key(unit.cell!))).toBe(false);
  }
  expect(scene.setup.searches).toBeUndefined();
  expect(scene.props!.some(p => /cave|tower|wagon/.test(p.sprite ?? ''))).toBe(false);
});

test('M05 has an open low clearing, usable side bank and two passages around rooted timber', () => {
  expect([terrain.width, terrain.height]).toEqual([16, 14]);
  expect(tile(7, 6)).toMatchObject({ blocked: false, elevation: 0 });
  const raised = terrain.tiles.filter(t => !t.blocked && t.elevation > 0);
  expect(raised).toHaveLength(5);
  expect(raised.every(t => t.elevation === 1 && t.cell.x >= 4 && t.cell.x <= 6 && t.cell.y <= 4)).toBe(true);
  for (const t of terrain.tiles.filter(t => !t.blocked)) {
    if (!encounter.combatants.some(u => u.side === 'enemy' && key(u.cell!) === key(t.cell))) {
      expect(route(t.cell).length, key(t.cell)).toBeGreaterThan(0);
    }
  }
  for (const x of [8, 9]) for (const y of [6, 7]) expect(tile(x, y).blocked).toBe(true);
  const upper = route({ x: 7, y: 6 }, c => c.x === 9 && c.y >= 6);
  const lower = route({ x: 7, y: 6 }, c => c.x === 9 && c.y <= 7);
  expect(upper.some(c => c.x === 9 && c.y === 5)).toBe(true);
  expect(lower.some(c => c.x === 9 && c.y === 8)).toBe(true);
  expect(scene.props!.filter(p => p.sprite === 'root_patch_01').length).toBeGreaterThanOrEqual(2);
});

test('real movement climbs and descends the bank to attack a wolf; solid roots reject entry immutably', () => {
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
  let session = probe({ x: 7, y: 3 });
  session = value(moveTacticalUnit(session, { x: 6, y: 3 }));
  expect(session.snapshot.board.units.find(u => u.id === 'ally-4')!.cell).toEqual({ x: 6, y: 3 });
  session = value(moveTacticalUnit(session, { x: 6, y: 4 }));
  const hp = session.snapshot.combat.encounter.combatants.find(u => u.id === 'enemy-4')!.hp;
  const attacked = value(confirmTacticalAbility(session, 'johnny-fists', encounter.combatants[7]!.cell!));
  expect(attacked.executions.some(e => e.kind === 'attack')).toBe(true);
  expect(attacked.state.snapshot.combat.turn?.acted).toBe(true);
  expect(attacked.state.snapshot.combat.encounter.combatants.find(u => u.id === 'enemy-4')!.hp).toBeLessThan(hp);
  const blocked = probe({ x: 7, y: 6 }), saved = JSON.stringify(blocked);
  expect(moveTacticalUnit(blocked, { x: 8, y: 6 }).ok).toBe(false);
  expect(JSON.stringify(blocked)).toBe(saved);
});
