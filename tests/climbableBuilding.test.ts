import { expect, test } from 'vitest';
import * as slice from '../web/tactical/climbableBuilding.js';
import { createMovement, moveUnit } from '../src/combat/movement.js';
import { canTraverseStep, createBoard, tileAt } from '../src/combat/board.js';
import { createDemoSession } from '../src/tactical/demo.js';
import { atlasPack } from '../web/tactical/environments.js';
import dungeon from '../web/assets/tilesets/dungeon/dungeon_terrain.json' with { type: 'json' };

function session() {
  const created = slice.createClimbableBuildingSession();
  expect(created.ok).toBe(true);
  if (!created.ok) throw new Error(created.error.message);
  return created.value;
}

test('the building slice is four approved heroes versus two goblins on real rooftop cells', () => {
  const battle = session();
  const actors = battle.snapshot.combat.encounter.combatants;
  expect(actors.filter((actor) => actor.side === 'ally').map((actor) => actor.actorId))
    .toEqual(['papafrita', 'negro', 'papasito', 'johnny']);
  expect(actors.filter((actor) => actor.side === 'enemy').map((actor) => actor.actorId))
    .toEqual(['goblin', 'goblin-archer']);
  expect(battle.snapshot.board.units).toHaveLength(6);
  const roof = battle.snapshot.board.tiles.filter((tile) =>
    tile.cell.x >= 4 && tile.cell.x <= 7 && tile.cell.y >= 3 && tile.cell.y <= 6);
  expect(roof).toHaveLength(16);
  expect(roof.every((tile) => tile.elevation === 6 && !tile.blocked)).toBe(true);
  expect(battle.searches).toEqual([]);
});

test('existing movement climbs the east stairs, crosses the roof, then descends the west stairs', () => {
  const battle = session();
  const before = JSON.stringify(battle);
  let board = battle.snapshot.board;
  const route = [
    [9, 8], [9, 7], [9, 6], [9, 5], [9, 4], [8, 4],
    [7, 4], [6, 4], [5, 4], [4, 4], [4, 5], [3, 5],
    [3, 6], [3, 7], [3, 8], [3, 9], [3, 10], [2, 10],
  ];
  const heights: number[] = [];
  for (const [x, y] of route) {
    const to = { x: x!, y: y! };
    const from = board.units.find((unit) => unit.id === 'ally-1')!.cell;
    expect(canTraverseStep(board, 'ally-1', from, to), JSON.stringify(to)).toBe(true);
    // Probe each authored edge with one movement point, not extra movement in a live turn.
    const movement = createMovement(board, 'ally-1', 1);
    if (!movement.ok) throw new Error(movement.error.message);
    const moved = moveUnit(movement.value, to);
    expect(moved.ok, JSON.stringify(to)).toBe(true);
    if (!moved.ok) throw new Error(moved.error.message);
    expect(moved.value.state.remaining).toBe(0);
    board = moved.value.state.board;
    heights.push(tileAt(board, to)!.elevation);
  }
  expect(heights).toEqual([1, 2, 3, 4, 5, 6, 6, 6, 6, 6, 6, 6, 5, 4, 3, 2, 1, 0]);
  expect(JSON.stringify(battle)).toBe(before);
});

test('a ground-level unit cannot walk through the facade onto the roof', () => {
  const battle = session();
  const board = createBoard({ ...battle.snapshot.board,
    units: battle.snapshot.board.units.map((unit) => unit.id === 'ally-1' ? { ...unit, cell: { x: 7, y: 7 } } : unit),
  });
  if (!board.ok) throw new Error(board.error.message);
  const movement = createMovement(board.value, 'ally-1', 1);
  if (!movement.ok) throw new Error(movement.error.message);
  const before = JSON.stringify(movement.value);
  expect(moveUnit(movement.value, { x: 7, y: 6 })).toMatchObject({ ok: false, error: { code: 'unreachable-cell' } });
  expect(JSON.stringify(movement.value)).toBe(before);
});

test('masonry is fixture-local and does not mutate original terrain or demo behavior', () => {
  const original = createDemoSession();
  const before = JSON.stringify(original);
  session();
  expect(createDemoSession()).toEqual(original);
  expect(JSON.stringify(original)).toBe(before);
  const pack = slice.CLIMBABLE_BUILDING_APPEARANCE.pack;
  expect(pack).not.toBe(atlasPack('dungeon'));
  expect(atlasPack('dungeon')!.terrain).toEqual(dungeon);
  expect(pack.terrain.frames.cliff_rock_left!.frame).toEqual(pack.terrain.frames.cliff_flagstone_left!.frame);
  expect(pack.terrain.frames.cliff_rock_right!.frame).toEqual(pack.terrain.frames.cliff_flagstone_right!.frame);
});
