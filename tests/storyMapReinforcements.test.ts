import { expect, test } from 'vitest';
import { storyBattleContent, storyBattleSetups } from '../web/app/storyBattles.js';
import { loadContent } from '../src/content/loadContent.js';
import { catalogIds } from '../web/audio/catalog.js';
import { audioCatalog } from '../web/audio/catalogData.js';
import { canTraverseStep, type Cell } from '../src/combat/board.js';
import { initializeRunResources } from '../src/integration/campaignBattle.js';
import { prepareTacticalCampaignBattle } from '../src/integration/tacticalCampaignBattle.js';
import { beginTacticalTurn, moveTacticalUnit, confirmTacticalAbility } from '../src/combat/tacticalTurn.js';
import { inspectTacticalLocation } from '../src/combat/interaction.js';
import { DEFAULT_SQUAD, squadBindings } from '../web/app/squad.js';

function value<T>(result: { ok: true; value: T } | { ok: false; error: unknown }): T {
  if (!result.ok) throw new Error(JSON.stringify(result.error));
  return result.value;
}
const content = value(loadContent(JSON.stringify(storyBattleContent), catalogIds(audioCatalog)));
const encounter = content.encounters.find(e => e.id === 'c1-s1-reinforcements')!;
const scene = storyBattleSetups[encounter.id]!;
const terrain = scene.setup.terrain;
const key = (cell: Cell) => `${cell.x},${cell.y}`;
const tile = (x: number, y: number) => terrain.tiles.find(t => key(t.cell) === `${x},${y}`)!;

function route(from: Cell, to: Cell, excluded: (cell: Cell) => boolean = () => false): Cell[] {
  const units = [{ id: 'walker', cell: from, maxStep: 1 }, ...encounter.combatants
    .filter(u => key(u.cell!) !== key(from)).map(u => ({ id: u.id, cell: u.cell!, maxStep: 1 }))];
  const board = { ...terrain, units }, pending = [[from]], seen = new Set([key(from)]);
  for (const path of pending) {
    const cell = path.at(-1)!;
    if (key(cell) === key(to)) return path;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const next = { x: cell.x + dx!, y: cell.y + dy! };
      if (!seen.has(key(next)) && !excluded(next) && canTraverseStep(board, 'walker', cell, next)) {
        seen.add(key(next)); pending.push([...path, next]);
      }
    }
  }
  return [];
}

test('M03 preserves the original roster and solid crate with its existing search range', () => {
  expect(encounter.combatants.map(u => [u.id, u.actorId, u.side, u.position])).toEqual([
    ['ally-1', 'papafrita', 'ally', 0], ['ally-2', 'negro', 'ally', 1],
    ['ally-3', 'papasito', 'ally', 2], ['ally-4', 'johnny', 'ally', 3],
    ['enemy-1', 'goblin-veteran', 'enemy', 0], ['enemy-2', 'bugbear', 'enemy', 1],
  ]);
  expect(scene.setup.searches).toHaveLength(1);
  expect(scene.setup.searches![0]).toMatchObject({ cell: { x: 5, y: 6 }, range: 2, attempted: false, found: false });
  expect(tile(5, 6).blocked).toBe(true);
  expect(scene.props!.filter(p => p.sprite === 'crate_stack_01').map(p => p.cell)).toEqual([{ x: 5, y: 6 }]);
  expect(route(encounter.combatants[0]!.cell!, { x: 6, y: 6 }).length).toBeGreaterThan(0);
  expect(scene.props!.some(p => /wagon|cave/.test(p.sprite ?? ''))).toBe(false);
  expect(new Set(encounter.combatants.map(u => key(u.cell!))).size).toBe(6);
  for (const unit of encounter.combatants) expect(tile(unit.cell!.x, unit.cell!.y))
    .toMatchObject({ blocked: false, elevation: unit.elevation });
});

test('M03 climbs from its lower opening into a localized connected upper pocket', () => {
  expect([terrain.width, terrain.height]).toEqual([15, 15]);
  const raised = terrain.tiles.filter(t => !t.blocked && t.elevation > 0);
  expect(raised.length).toBeGreaterThanOrEqual(6);
  expect(raised.length).toBeLessThanOrEqual(10);
  expect(raised.every(t => t.elevation === 1)).toBe(true);
  expect(encounter.combatants[4]).toMatchObject({ cell: { x: 5, y: 5 }, elevation: 1 });
  expect(encounter.combatants.slice(0, 4).every(u => u.elevation === 0)).toBe(true);
  expect(route(encounter.combatants[0]!.cell!, { x: 6, y: 5 }).length).toBeGreaterThanOrEqual(7);
  expect(terrain.tiles.filter(t => !t.blocked).length).toBeLessThan(55);
  for (const t of raised) expect(route(encounter.combatants[0]!.cell!, t.cell).length > 0 ||
    encounter.combatants.some(u => key(u.cell!) === key(t.cell))).toBe(true);
});

test('two occupied-enemy-aware approaches flank the rock without a second highway', () => {
  expect(tile(7, 7)).toMatchObject({ blocked: true, elevation: 2 });
  expect(scene.setup.sightBlockers).toContainEqual({ x: 7, y: 7 });
  expect(scene.props).toContainEqual(expect.objectContaining({ sprite: 'rock_medium_01', cell: { x: 7, y: 7 } }));
  const from = encounter.combatants[0]!.cell!, to = { x: 6, y: 5 };
  const left = route(from, to, c => c.y === 7 && c.x >= 7);
  const right = route(from, to, c => c.y === 7 && c.x <= 7);
  expect(left.some(c => c.x === 6 && c.y === 7)).toBe(true);
  expect(right.some(c => c.x === 8 && c.y === 7)).toBe(true);
  expect(Math.abs(left.length - right.length)).toBeLessThanOrEqual(4);
});

function probe(cell: Cell) {
  const bindings = squadBindings(DEFAULT_SQUAD);
  const resources = value(initializeRunResources(content, encounter.id, bindings));
  // Isolate the final approach; the complete routes above retain all occupied enemies.
  const deployed = { ...content, encounters: content.encounters.map(e => e.id !== encounter.id ? e : {
    ...e, combatants: e.combatants.map(u => u.id !== 'ally-4' ? u : { ...u, cell, elevation: tile(cell.x, cell.y).elevation }),
  }) };
  return value(beginTacticalTurn(value(prepareTacticalCampaignBattle(deployed, encounter.id, 2,
    bindings, resources, [], scene.setup)).session));
}

test('real melee movement climbs the pocket and attacks its deployed veteran', () => {
  for (const approach of [
    [{ x: 6, y: 7 }, { x: 6, y: 6 }, { x: 6, y: 5 }],
    [{ x: 8, y: 7 }, { x: 8, y: 6 }, { x: 7, y: 6 }, { x: 6, y: 6 }, { x: 6, y: 5 }],
  ]) {
    let session = probe(approach[0]!);
    const original = JSON.stringify(session);
    for (const destination of approach.slice(1)) session = value(moveTacticalUnit(session, destination));
    expect(session.snapshot.board.units.find(u => u.id === 'ally-4')!.cell).toEqual({ x: 6, y: 5 });
    const hp = session.snapshot.combat.encounter.combatants.find(u => u.id === 'enemy-1')!.hp;
    const attack = value(confirmTacticalAbility(session, 'johnny-fists', encounter.combatants[4]!.cell!));
    expect(attack.executions.some(e => e.kind === 'attack')).toBe(true);
    expect(attack.state.snapshot.combat.turn?.acted).toBe(true);
    expect(attack.state.snapshot.combat.encounter.combatants.find(u => u.id === 'enemy-1')!.hp).toBeLessThan(hp);
    expect(JSON.stringify(probe(approach[0]!))).toBe(original);
  }
});

test('the real crate remains inspectable nearby and rejects distant searches without mutation', () => {
  const near = probe({ x: 6, y: 6 }), before = JSON.stringify(near);
  const result = value(inspectTacticalLocation(near, near.searches[0]!.id));
  expect(result.state.searches[0]).toMatchObject({ attempted: true, found: result.success });
  expect(result.state.inventory[0]!.quantity).toBe(near.inventory[0]!.quantity + (result.success ? 1 : 0));
  expect(result.state.snapshot.combat.turn?.acted).toBe(true);
  expect(JSON.stringify(near)).toBe(before);
  const far = probe({ x: 8, y: 8 }), saved = JSON.stringify(far);
  expect(inspectTacticalLocation(far, far.searches[0]!.id)).toEqual({ ok: false, error: {
    code: 'invalid-tactical-turn', path: 'locationId', message: 'Search point is out of reach',
  } });
  expect(JSON.stringify(far)).toBe(saved);
  const blocked = probe({ x: 7, y: 8 }), snapshot = JSON.stringify(blocked);
  expect(moveTacticalUnit(blocked, { x: 7, y: 7 }).ok).toBe(false);
  expect(JSON.stringify(blocked)).toBe(snapshot);
});
