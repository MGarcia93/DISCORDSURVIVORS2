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
const encounter = content.encounters.find(e => e.id === 'c1-s1-patrol')!;
const scene = storyBattleSetups[encounter.id]!;
const terrain = scene.setup.terrain;
const key = (cell: Cell) => `${cell.x},${cell.y}`;
const tile = (x: number, y: number) => terrain.tiles.find(t => key(t.cell) === `${x},${y}`)!;

function route(from: Cell, to: Cell, excluded: (cell: Cell) => boolean = () => false): Cell[] {
  // Retain every other combatant as an occupied cell, including both live enemies.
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

test('M02 keeps the original party, patrol kits and solid searchable crate', () => {
  expect(encounter.combatants.map(u => [u.id, u.actorId, u.side, u.position])).toEqual([
    ['ally-1', 'papafrita', 'ally', 0], ['ally-2', 'negro', 'ally', 1],
    ['ally-3', 'papasito', 'ally', 2], ['ally-4', 'johnny', 'ally', 3],
    ['enemy-1', 'goblin', 'enemy', 0], ['enemy-2', 'goblin-archer', 'enemy', 1],
  ]);
  expect(scene.setup.searches).toHaveLength(1);
  expect(scene.setup.searches![0]).toMatchObject({ cell: { x: 4, y: 5 }, range: 2, attempted: false, found: false });
  expect(scene.props!.filter(p => p.sprite === 'crate_stack_01').map(p => p.cell)).toEqual([{ x: 4, y: 5 }]);
  expect(tile(4, 5).blocked).toBe(true);
  expect(route(encounter.combatants[0]!.cell!, { x: 4, y: 6 }).length).toBeGreaterThan(0);
  expect(scene.props!.some(p => /wagon|cave/.test(p.sprite ?? ''))).toBe(false);
});

test('M02 localizes h1 to an accessible archer shelf beside a compact curved road', () => {
  expect([terrain.width, terrain.height]).toEqual([15, 14]);
  expect(Math.max(...terrain.tiles.map(t => t.elevation))).toBe(1);
  const raised = terrain.tiles.filter(t => !t.blocked && t.elevation === 1);
  expect(raised.length).toBeGreaterThanOrEqual(3);
  expect(raised.length).toBeLessThanOrEqual(6);
  const archer = encounter.combatants.find(u => u.id === 'enemy-2')!;
  expect(archer.elevation).toBe(1);
  expect(tile(archer.cell!.x, archer.cell!.y)).toMatchObject({ blocked: false, elevation: 1 });
  expect(encounter.combatants.find(u => u.id === 'enemy-1')!.elevation).toBe(0);
  expect(route(encounter.combatants[0]!.cell!, { x: 8, y: 3 }).length).toBeGreaterThan(0);
  expect(scene.appearance!.materials!.filter(m => m.material === 'road').length).toBeLessThan(45);
  expect(terrain.tiles.filter(t => !t.blocked).length).toBeLessThan(55);
});

test('both short approaches go around the real rock without entering occupied enemy cells', () => {
  expect(tile(7, 6).blocked).toBe(true);
  expect(scene.setup.sightBlockers).toContainEqual({ x: 7, y: 6 });
  expect(scene.props).toContainEqual(expect.objectContaining({ sprite: 'rock_medium_01', cell: { x: 7, y: 6 } }));
  const from = encounter.combatants[0]!.cell!, to = { x: 8, y: 4 };
  const upper = route(from, to, c => c.x === 7 && c.y >= 6);
  const lower = route(from, to, c => c.x === 7 && c.y <= 6);
  expect(upper.some(c => c.x === 7 && c.y === 5)).toBe(true);
  expect(lower.some(c => c.x === 7 && c.y === 7)).toBe(true);
  expect(Math.abs(upper.length - lower.length)).toBeLessThanOrEqual(4);
});

function probe(cell: Cell) {
  const bindings = squadBindings(DEFAULT_SQUAD);
  const resources = value(initializeRunResources(content, encounter.id, bindings));
  // Isolate the last short approach with the original kit; deployment-to-flank
  // legality is independently checked above with all occupied cells present.
  const deployed = { ...content, encounters: content.encounters.map(e => e.id !== encounter.id ? e : {
    ...e, combatants: e.combatants.map(u => u.id !== 'ally-4' ? u : { ...u, cell, elevation: tile(cell.x, cell.y).elevation }),
  }) };
  return value(beginTacticalTurn(value(prepareTacticalCampaignBattle(deployed, encounter.id, 2,
    bindings, resources, [], scene.setup)).session));
}

test('real melee movement climbs and attacks the archer from either side of the rock', () => {
  for (const approach of [
    [{ x: 8, y: 5 }, { x: 8, y: 4 }, { x: 8, y: 3 }],
    [{ x: 8, y: 6 }, { x: 8, y: 5 }, { x: 8, y: 4 }, { x: 8, y: 3 }],
  ]) {
    let session = probe(approach[0]!);
    for (const destination of approach.slice(1)) session = value(moveTacticalUnit(session, destination));
    const attack = value(confirmTacticalAbility(session, 'johnny-fists', encounter.combatants[5]!.cell!));
    expect(attack.executions.some(e => e.kind === 'attack')).toBe(true);
    expect(attack.state.snapshot.combat.turn?.acted).toBe(true);
  }
});

test('the rock rejects movement without mutating the real session', () => {
  const session = probe({ x: 6, y: 6 }), before = JSON.stringify(session);
  expect(moveTacticalUnit(session, { x: 7, y: 6 }).ok).toBe(false);
  expect(JSON.stringify(session)).toBe(before);
});
