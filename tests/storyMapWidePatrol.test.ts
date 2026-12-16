import { expect, test } from 'vitest';
import { storyBattleContent, storyBattleSetups } from '../web/app/storyBattles.js';
import { loadContent } from '../src/content/loadContent.js';
import { catalogIds } from '../web/audio/catalog.js';
import { audioCatalog } from '../web/audio/catalogData.js';
import { canTraverseStep, type Cell } from '../src/combat/board.js';
import { initializeRunResources } from '../src/integration/campaignBattle.js';
import { prepareTacticalCampaignBattle } from '../src/integration/tacticalCampaignBattle.js';
import { beginTacticalTurn, endTacticalTurn, moveTacticalUnit, confirmTacticalAbility } from '../src/combat/tacticalTurn.js';
import { createMovement, reachableMoves } from '../src/combat/movement.js';
import { createTargeting, previewTarget } from '../src/combat/targeting.js';
import { DEFAULT_SQUAD, squadBindings } from '../web/app/squad.js';

function value<T>(result: { ok: true; value: T } | { ok: false; error: unknown }): T {
  if (!result.ok) throw new Error(JSON.stringify(result.error));
  return result.value;
}
const content = value(loadContent(JSON.stringify(storyBattleContent), catalogIds(audioCatalog)));
const encounter = content.encounters.find(e => e.id === 'c1-s2-patrol')!;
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
const bindings = squadBindings(DEFAULT_SQUAD);
function prepare(deployed = content) {
  const resources = value(initializeRunResources(deployed, encounter.id, bindings));
  return value(prepareTacticalCampaignBattle(deployed, encounter.id, 2, bindings, resources, [], scene.setup)).session;
}

test('M06 preserves the original patrol and unique legal deployment without searches', () => {
  expect(encounter.combatants.map(u => [u.id, u.actorId, u.side, u.position])).toEqual([
    ['ally-1', 'papafrita', 'ally', 0], ['ally-2', 'negro', 'ally', 1],
    ['ally-3', 'papasito', 'ally', 2], ['ally-4', 'johnny', 'ally', 3],
    ['enemy-1', 'goblin-guard', 'enemy', 0], ['enemy-2', 'goblin', 'enemy', 1],
    ['enemy-3', 'goblin', 'enemy', 2], ['enemy-4', 'goblin-archer', 'enemy', 3],
  ]);
  expect(new Set(encounter.combatants.map(u => key(u.cell!))).size).toBe(8);
  for (const unit of encounter.combatants) {
    expect(tile(unit.cell!.x, unit.cell!.y)).toMatchObject({ blocked: false, elevation: unit.elevation });
    expect(scene.props!.some(p => key(p.cell) === key(unit.cell!))).toBe(false);
  }
  expect(scene.setup.searches).toBeUndefined();
  expect(prepare().snapshot.board.units).toHaveLength(8);
});

test('M06 is a broad road with a connected local shoulder and two approaches around low control obstacles', () => {
  expect([terrain.width, terrain.height]).toEqual([17, 16]);
  expect(tile(8, 7).blocked).toBe(true);
  expect(tile(8, 8).blocked).toBe(true);
  const raised = terrain.tiles.filter(t => !t.blocked && t.elevation > 0);
  expect(raised).toHaveLength(6);
  expect(raised.every(t => t.elevation === 1)).toBe(true);
  expect(encounter.combatants.find(u => u.id === 'enemy-4')!.elevation).toBe(1);
  const upper = route({ x: 6, y: 10 }, c => c.x === 8 && c.y !== 6);
  const shoulder = route({ x: 6, y: 10 }, c => c.x === 8 && c.y <= 8);
  expect(upper.some(c => c.x === 8 && c.y === 6)).toBe(true);
  expect(shoulder.some(c => c.x === 8 && c.y === 9)).toBe(true);
  for (const t of terrain.tiles.filter(t => !t.blocked)) {
    if (!encounter.combatants.some(u => u.side === 'enemy' && key(u.cell!) === key(t.cell))) {
      expect(route(t.cell).length, key(t.cell)).toBeGreaterThan(0);
    }
  }
  expect(scene.appearance!.materials!.find(m => key(m.cell) === '9,6')!.material).toBe('road');
});

test('the raised shoulder supports a real climb, attack and descent; the low obstacle rejects entry immutably', () => {
  const deployed = { ...content, encounters: content.encounters.map(e => e.id !== encounter.id ? e : {
    ...e, combatants: e.combatants.map(u => u.id !== 'ally-4' ? u : { ...u, cell: { x: 9, y: 9 }, elevation: 0 }),
  }) };
  let session = value(beginTacticalTurn(prepare(deployed)));
  session = value(moveTacticalUnit(session, { x: 8, y: 9 }));
  expect(session.snapshot.board.units.find(u => u.id === 'ally-4')!.cell).toEqual({ x: 8, y: 9 });
  const attacked = value(confirmTacticalAbility(session, 'johnny-fists', encounter.combatants[7]!.cell!));
  expect(attacked.executions.some(e => e.kind === 'attack')).toBe(true);
  expect(attacked.state.snapshot.combat.turn?.acted).toBe(true);
  session = value(moveTacticalUnit(attacked.state, { x: 9, y: 9 }));
  expect(session.snapshot.board.units.find(u => u.id === 'ally-4')!.cell).toEqual({ x: 9, y: 9 });
  session = value(moveTacticalUnit(session, { x: 9, y: 8 }));
  const before = JSON.stringify(session);
  expect(moveTacticalUnit(session, { x: 8, y: 8 }).ok).toBe(false);
  expect(JSON.stringify(session)).toBe(before);
});

test('Negro can legally engage the visible horn carrier before the unchanged three-turn alarm', () => {
  expect(scene.setup.deadline).toEqual({ afterTurns: 3, onExpire: { event: 'cragmaw-alarm' } });
  let session = value(beginTacticalTurn(prepare()));
  session = value(beginTacticalTurn(value(endTacticalTurn(session))));
  expect(session.snapshot.combat.turn?.actorId).toBe('ally-2');
  const board = session.snapshot.board, before = JSON.stringify(session);
  const movement = value(createMovement(board, 'ally-2', 5));
  const horn = encounter.combatants.find(u => u.id === 'enemy-1')!;
  const bow = content.abilities.find(a => a.id === 'bow-shot')!;
  const opening = reachableMoves(movement).find(move => {
    const moved = { ...board, units: board.units.map(u => u.id === 'ally-2' ? { ...u, cell: move.cell } : u) };
    const targeting = value(createTargeting({ board: moved, actorId: 'ally-2', rules: bow.tactical!,
      factions: Object.fromEntries(encounter.combatants.map(u => [u.id, u.side])), sightBlockers: scene.setup.sightBlockers }));
    const target = previewTarget(targeting, horn.cell!);
    return target.ok && target.value.targetIds.includes(horn.id);
  });
  expect(opening).toBeDefined();
  expect(JSON.stringify(session)).toBe(before);
  session = value(moveTacticalUnit(session, opening!.cell));
  const attack = value(confirmTacticalAbility(session, 'bow-shot', horn.cell!));
  expect(attack.executions.some(e => e.kind === 'attack')).toBe(true);
  expect(attack.state.snapshot.combat.turn?.acted).toBe(true);
  expect(attack.state.deadline).toMatchObject({ afterTurns: 3, turnsElapsed: 1, fired: false });
  // The real clock counts completed individual turns, not rounds or enemy turns.
  let waiting = prepare();
  for (let turn = 1; turn <= 3; turn++) {
    waiting = value(endTacticalTurn(value(beginTacticalTurn(waiting))));
    expect(waiting.deadline).toMatchObject({ turnsElapsed: turn, fired: turn === 3,
      effect: { kind: 'event', eventId: 'cragmaw-alarm' } });
  }
});
