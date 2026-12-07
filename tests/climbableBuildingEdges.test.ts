import { expect, test } from 'vitest';
import { createHash } from 'node:crypto';
import { createClimbableBuildingSession } from '../web/tactical/climbableBuilding.js';
import { createBoard } from '../src/combat/board.js';
import { createMovement, moveUnit } from '../src/combat/movement.js';

const hash = (value: unknown) => createHash('sha256').update(JSON.stringify(value)).digest('hex');

test('every rooftop-scene edge respects bounds and height without mutating rejected inputs', () => {
  const result = createClimbableBuildingSession();
  if (!result.ok) throw new Error(result.error.message);
  const source = result.value.snapshot.board;
  let accepted = 0, rejected = 0;
  for (const tile of source.tiles) {
    const board = createBoard({ ...source, units: [{ ...source.units[0]!, cell: tile.cell }] });
    if (!board.ok) throw new Error(board.error.message);
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const movement = createMovement(board.value, 'ally-1', 1);
      if (!movement.ok) throw new Error(movement.error.message);
      const before = hash(movement.value);
      const to = { x: tile.cell.x + dx!, y: tile.cell.y + dy! };
      const target = source.tiles.find((entry) => entry.cell.x === to.x && entry.cell.y === to.y);
      const legal = !!target && !target.blocked && Math.abs(target.elevation - tile.elevation) <= 1;
      const moved = moveUnit(movement.value, to);
      expect(moved.ok, JSON.stringify({ from: tile.cell, to })).toBe(legal);
      expect(hash(movement.value)).toBe(before);
      if (moved.ok) {
        accepted++;
        expect(moved.value.state.board.units[0]!.cell).toEqual(to);
      } else {
        rejected++;
        expect(moved.error.code).toBe('unreachable-cell');
      }
    }
  }
  expect(accepted).toBeGreaterThan(0);
  expect(rejected).toBeGreaterThan(0);
});
