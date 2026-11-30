import { describe, expect, it } from 'vitest';
import { createBoard, type TacticalBoard } from '../src/combat/board.js';
import { createMovement, reachableMoves, moveUnit } from '../src/combat/movement.js';

function board(heights: number[][], blocked: number[] = [], occupants: number[] = []): TacticalBoard {
  const width = heights[0]!.length;
  const result = createBoard({
    width, height: heights.length,
    tiles: heights.flatMap((row, y) => row.map((elevation, x) => ({
      cell: { x, y }, elevation, blocked: blocked.includes(y * width + x),
    }))),
    units: [
      { id: 'hero', cell: { x: 0, y: 0 }, maxStep: 1 },
      ...occupants.map((index) => ({
        id: `unit-${index}`, cell: { x: index % width, y: Math.floor(index / width) }, maxStep: 1,
      })),
    ],
  });
  if (!result.ok) throw new Error(result.error.message);
  return result.value;
}

function movement(input: TacticalBoard, allowance: number) {
  const result = createMovement(input, 'hero', allowance);
  if (!result.ok) throw new Error(result.error.message);
  return result.value;
}

describe('tactical movement', () => {
  it('finds minimum orthogonal costs and excludes the origin and cells outside the budget', () => {
    const state = movement(board([[0, 0, 0], [0, 0, 0], [0, 0, 0]]), 2);
    const moves = reachableMoves(state);
    expect(moves.map(({ cell, cost }) => ({ cell, cost }))).toEqual([
      { cell: { x: 1, y: 0 }, cost: 1 },
      { cell: { x: 0, y: 1 }, cost: 1 },
      { cell: { x: 2, y: 0 }, cost: 2 },
      { cell: { x: 1, y: 1 }, cost: 2 },
      { cell: { x: 0, y: 2 }, cost: 2 },
    ]);
    expect(moves.find(({ cell }) => cell.x === 1 && cell.y === 1)?.path).toEqual([
      { x: 0, y: 0 }, { x: 1, y: 0 }, { x: 1, y: 1 },
    ]);
    expect(reachableMoves(movement(state.board, 0))).toEqual([]);
  });

  it('finds a detour rather than crossing scenery or charging straight-line distance', () => {
    const input = board([[0, 0, 0], [0, 0, 0]], [1]);
    const moves = reachableMoves(movement(input, 4));
    expect(moves.find(({ cell }) => cell.x === 2 && cell.y === 0)).toMatchObject({
      cost: 4,
      path: [{ x: 0, y: 0 }, { x: 0, y: 1 }, { x: 1, y: 1 }, { x: 2, y: 1 }, { x: 2, y: 0 }],
    });
    expect(reachableMoves(movement(input, 3)).some(({ cell }) => cell.x === 2 && cell.y === 0)).toBe(false);
  });

  it('checks every intermediate elevation, allowing stairs but not a cliff', () => {
    expect(reachableMoves(movement(board([[0, 1, 2, 3]]), 3)).map(({ cost }) => cost)).toEqual([1, 2, 3]);
    expect(reachableMoves(movement(board([[0, 2, 0]]), 5))).toEqual([]);
    expect(reachableMoves(movement(board([[3, 2, 1, 0]]), 3)).map(({ cost }) => cost)).toEqual([1, 2, 3]);
  });

  it('crosses occupied intermediate cells but never offers them as destinations', () => {
    const state = movement(board([[0, 0, 0, 0]], [], [1, 2]), 3);
    expect(reachableMoves(state)).toEqual([{
      cell: { x: 3, y: 0 }, cost: 3,
      path: [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 2, y: 0 }, { x: 3, y: 0 }],
    }]);
  });

  it('spends only traveled steps and preserves remaining movement across separate moves', () => {
    const state = movement(board([[0, 0, 0, 0, 0]]), 3);
    const before = JSON.stringify(state);
    const first = moveUnit(state, { x: 1, y: 0 });
    expect(first.ok).toBe(true);
    if (!first.ok) throw new Error(first.error.message);
    expect(first.value.cost).toBe(1);
    expect(first.value.state.remaining).toBe(2);
    expect(first.value.state.board.units[0]?.cell).toEqual({ x: 1, y: 0 });
    const second = moveUnit(first.value.state, { x: 3, y: 0 });
    if (!second.ok) throw new Error(second.error.message);
    expect(second.value.cost).toBe(2);
    expect(second.value.state.remaining).toBe(0);
    expect(second.value.state.board.units[0]?.cell).toEqual({ x: 3, y: 0 });
    expect(reachableMoves(second.value.state)).toEqual([]);
    expect(JSON.stringify(state)).toBe(before);
    expect(Object.isFrozen(second.value.state)).toBe(true);
  });

  it('rejects illegal destinations without changing board or movement', () => {
    const state = movement(board([[0, 0, 0], [0, 0, 0]], [3], [1]), 1);
    for (const cell of [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 2, y: 0 }, { x: 0, y: 1 }, { x: -1, y: 0 }]) {
      const before = JSON.stringify(state);
      expect(moveUnit(state, cell)).toMatchObject({ ok: false, error: { code: 'unreachable-cell' } });
      expect(JSON.stringify(state)).toBe(before);
    }
  });

  it('rejects unknown units and invalid allowances without changing the board', () => {
    const input = board([[0, 0]]);
    const before = JSON.stringify(input);
    for (const allowance of [-1, 0.5, NaN, Infinity]) {
      expect(createMovement(input, 'hero', allowance)).toMatchObject({ ok: false, error: { code: 'invalid-movement' } });
    }
    expect(createMovement(input, 'missing', 1)).toMatchObject({ ok: false, error: { code: 'invalid-movement' } });
    expect(JSON.stringify(input)).toBe(before);
  });
});
