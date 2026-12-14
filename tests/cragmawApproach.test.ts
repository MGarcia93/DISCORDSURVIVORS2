import { expect, test } from 'vitest';
import { storyBattleContent, storyBattleSetups } from '../web/app/storyBattles.js';
import { canTraverseStep, type Cell } from '../src/combat/board.js';
import { loadContent } from '../src/content/loadContent.js';
import { catalogIds } from '../web/audio/catalog.js';
import { audioCatalog } from '../web/audio/catalogData.js';
import { initializeRunResources } from '../src/integration/campaignBattle.js';
import { prepareTacticalCampaignBattle } from '../src/integration/tacticalCampaignBattle.js';
import { beginTacticalTurn, endTacticalTurn, moveTacticalUnit, confirmTacticalAbility } from '../src/combat/tacticalTurn.js';
import { squadBindings, DEFAULT_SQUAD } from '../web/app/squad.js';

const scene = storyBattleSetups['c1-s2-guards']!;
const key = (cell: Cell): string => `${cell.x},${cell.y}`;
function value<T>(result: { ok: true; value: T } | { ok: false; error: unknown }): T {
  if (!result.ok) throw new Error(JSON.stringify(result.error));
  return result.value;
}

function route(from: Cell, to: Cell, excluded: (cell: Cell) => boolean): readonly Cell[] {
  const board = { ...scene.setup.terrain, units: [{ id: 'walker', cell: from, maxStep: 1 }] };
  const pending = [[from]], visited = new Set([key(from)]);
  for (let index = 0; index < pending.length; index++) {
    const path = pending[index]!, cell = path.at(-1)!;
    if (key(cell) === key(to)) return path;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const next = { x: cell.x + dx, y: cell.y + dy };
      if (!visited.has(key(next)) && !excluded(next) && canTraverseStep(board, 'walker', cell, next)) {
        visited.add(key(next)); pending.push([...path, next]);
      }
    }
  }
  return [];
}

test('the compact clearing brings the actual deployment close to the first engagement without changing zoom', () => {
  expect(scene.setup.terrain.width).toBeLessThanOrEqual(14);
  expect(scene.setup.terrain.height).toBeLessThanOrEqual(14);
  const content = value(loadContent(JSON.stringify(storyBattleContent), catalogIds(audioCatalog)));
  const start = content.encounters.find(e => e.id === 'c1-s2-guards')!.combatants
    .find(unit => unit.id === 'ally-4')!.cell!;
  const approach = route(start, { x: 9, y: 8 }, () => false);
  expect(approach.length).toBeGreaterThan(0);
  expect(approach.length).toBeLessThanOrEqual(6);
});

test('the same archer can be approached from the outer ascent or the cave-side connection', () => {
  const content = value(loadContent(JSON.stringify(storyBattleContent), catalogIds(audioCatalog)));
  const encounter = content.encounters.find(e => e.id === 'c1-s2-guards')!;
  const archer = encounter.combatants.find(unit => unit.id === 'enemy-3')!;
  expect(archer.cell).toEqual({ x: 5, y: 8 });
  expect(scene.setup.terrain.tiles.find(tile => key(tile.cell) === key(archer.cell!))?.elevation).toBe(2);
  expect(encounter.combatants.filter(unit => unit.side === 'enemy')).toHaveLength(3);
  expect(encounter.combatants.filter(unit => unit.side === 'ally')).toHaveLength(4);
  const start = encounter.combatants.find(unit => unit.id === 'ally-4')!.cell!;
  // Remove the central approach: the outer ascent must still reach the south attack cell.
  const outer = route(start, { x: 5, y: 9 }, cell => cell.x >= 6 && cell.y <= 9);
  // Remove the outer ascent: the cave forecourt must still reach the north attack cell.
  const inner = route(start, { x: 5, y: 7 }, cell => cell.x <= 6 && cell.y >= 9);
  expect(outer.length).toBeGreaterThan(0);
  expect(inner.length).toBeGreaterThan(0);
  expect(outer.some(cell => cell.x === 5 && cell.y === 10)).toBe(true);
  expect(inner.some(cell => cell.x === 7 && cell.y === 7)).toBe(true);
  expect(scene.setup.terrain.tiles.find(tile => key(tile.cell) === '7,8')?.blocked).toBe(true);
  expect(scene.setup.sightBlockers).toContainEqual({ x: 7, y: 8 });
});

function probe(allyId: string, cell: Cell) {
  const content = value(loadContent(JSON.stringify(storyBattleContent), catalogIds(audioCatalog)));
  const bindings = squadBindings(DEFAULT_SQUAD);
  const resources = value(initializeRunResources(content, 'c1-s2-guards', bindings));
  // Probe-only deployment: exercise the final ascent/attack with real kits and terrain.
  // Full approaches from the unchanged actual spawn are checked above.
  const preparedContent = { ...content, encounters: content.encounters.map(encounter =>
    encounter.id !== 'c1-s2-guards' ? encounter : { ...encounter, combatants: encounter.combatants.map(unit =>
      unit.id !== allyId ? unit : { ...unit, cell,
        elevation: scene.setup.terrain.tiles.find(tile => key(tile.cell) === key(cell))!.elevation }) }) };
  let session = value(prepareTacticalCampaignBattle(preparedContent, 'c1-s2-guards', 2,
    bindings, resources, [], scene.setup)).session;
  session = value(beginTacticalTurn(session));
  if (allyId === 'ally-2') {
    session = value(endTacticalTurn(session));
    session = value(beginTacticalTurn(session));
  }
  return session;
}

test('real melee movement and attacks reach the archer from both ledge entrances', () => {
  for (const approach of [
    [{ x: 5, y: 10 }, { x: 5, y: 9 }],
    [{ x: 7, y: 7 }, { x: 6, y: 7 }, { x: 5, y: 7 }],
  ] as const) {
    let session = probe('ally-4', approach[0]);
    for (const destination of approach.slice(1)) session = value(moveTacticalUnit(session, destination));
    const attack = value(confirmTacticalAbility(session, 'johnny-fists', { x: 5, y: 8 }));
    expect(attack.executions.some(execution => execution.kind === 'attack')).toBe(true);
    expect(attack.state.snapshot.combat.turn?.acted).toBe(true);
  }
});

test('the dividing rock blocks movement and a straight shot without changing the session', () => {
  const session = probe('ally-2', { x: 8, y: 8 });
  const before = JSON.stringify(session);
  expect(moveTacticalUnit(session, { x: 7, y: 8 }).ok).toBe(false);
  expect(confirmTacticalAbility(session, 'bow-shot', { x: 5, y: 8 }).ok).toBe(false);
  expect(JSON.stringify(session)).toBe(before);
});

test('Cragmaw has a connected rear mountain and a useful ascending forecourt', () => {
  const scene = storyBattleSetups['c1-s2-guards']!;
  const terrain = scene.setup.terrain;
  const rear = terrain.tiles.filter(t => t.blocked && t.elevation >= 2);
  expect(rear.some(t => t.cell.x === 0 || t.cell.y === 0)).toBe(true);
  expect(rear.length).toBeGreaterThan(20);
  const forecourt = terrain.tiles.filter(t => !t.blocked && t.elevation >= 2);
  expect(forecourt.length).toBeGreaterThanOrEqual(9);
  const entry = terrain.tiles.find(t => !t.blocked && t.elevation === 0)!;
  const board = { ...terrain, units: [{ id: 'walker', cell: entry.cell, maxStep: 1 }] };
  const visited = new Set([`${entry.cell.x},${entry.cell.y}`]), queue = [entry.cell];
  for (let i = 0; i < queue.length; i++) {
    const from = queue[i]!;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const to = { x: from.x + dx!, y: from.y + dy! }, key = `${to.x},${to.y}`;
      if (!visited.has(key) && canTraverseStep(board, 'walker', from, to)) {
        visited.add(key); queue.push(to);
      }
    }
  }
  expect(visited.size).toBe(terrain.tiles.filter(t => !t.blocked).length);
  expect(scene.props?.some(p => p.sprite === 'forest_cave_cave_mouth')).toBe(true);
  expect(scene.props?.some(p => /forest_cave_(mountain_mass|cliff_)/.test(p.sprite ?? ''))).toBe(false);
  expect(scene.appearance?.pack.id).toBe('forest');
});
