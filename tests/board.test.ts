import { describe, expect, it } from 'vitest';
import {
  createBoard, tileAt, unitAt, orthogonalNeighbors, gridDistance,
  canTraverseStep, canEndMove,
} from '../src/combat/board.js';

function fixture() {
  const result = createBoard({
    width: 3, height: 3,
    tiles: Array.from({ length: 9 }, (_, index) => ({
      cell: { x: index % 3, y: Math.floor(index / 3) },
      elevation: index === 1 ? 1 : index === 2 ? 3 : 0,
      blocked: index === 8,
    })),
    units: [
      { id: 'hero', cell: { x: 0, y: 0 }, maxStep: 1 },
      { id: 'enemy', cell: { x: 1, y: 0 }, maxStep: 2 },
    ],
  });
  if (!result.ok) throw new Error(result.error.message);
  return result.value;
}

describe('tactical board', () => {
  it('constructs independent immutable terrain and unit coordinates', () => {
    const board = fixture();
    expect(tileAt(board, { x: 1, y: 0 })?.elevation).toBe(1);
    expect(unitAt(board, { x: 1, y: 0 })?.id).toBe('enemy');
    expect(Object.isFrozen(board.tiles[0]?.cell)).toBe(true);
    expect(Object.isFrozen(board.units[0])).toBe(true);
    expect(tileAt(board, { x: -1, y: 0 })).toBeUndefined();
    expect(tileAt(board, { x: 0.5, y: 0 })).toBeUndefined();
  });

  it('returns only orthogonal in-bounds neighbors and counts diagonals as two steps', () => {
    const board = fixture();
    expect(orthogonalNeighbors(board, { x: 0, y: 0 })).toEqual([
      { x: 1, y: 0 }, { x: 0, y: 1 },
    ]);
    expect(orthogonalNeighbors(board, { x: -1, y: 0 })).toEqual([]);
    expect(gridDistance({ x: 0, y: 0 }, { x: 1, y: 1 })).toBe(2);
    expect(gridDistance({ x: 2, y: 2 }, { x: 0, y: 0 })).toBe(4);
  });

  it('checks elevation per step in either direction using the moving unit capability', () => {
    const board = fixture();
    expect(canTraverseStep(board, 'hero', { x: 0, y: 0 }, { x: 1, y: 0 })).toBe(true);
    expect(canTraverseStep(board, 'hero', { x: 1, y: 0 }, { x: 2, y: 0 })).toBe(false);
    expect(canTraverseStep(board, 'hero', { x: 2, y: 0 }, { x: 1, y: 0 })).toBe(false);
    expect(canTraverseStep(board, 'enemy', { x: 1, y: 0 }, { x: 2, y: 0 })).toBe(true);
    expect(canTraverseStep(board, 'enemy', { x: 2, y: 0 }, { x: 1, y: 0 })).toBe(true);
  });

  it('allows crossing units but not occupied destinations, obstacles, diagonals or off-board steps', () => {
    const board = fixture();
    expect(canTraverseStep(board, 'hero', { x: 0, y: 0 }, { x: 1, y: 0 })).toBe(true);
    expect(canEndMove(board, { x: 1, y: 0 })).toBe(false);
    expect(canEndMove(board, { x: 0, y: 1 })).toBe(true);
    expect(canEndMove(board, { x: 2, y: 2 })).toBe(false);
    expect(canEndMove(board, { x: 3, y: 0 })).toBe(false);
    expect(canTraverseStep(board, 'hero', { x: 1, y: 2 }, { x: 2, y: 2 })).toBe(false);
    expect(canTraverseStep(board, 'hero', { x: 2, y: 2 }, { x: 1, y: 2 })).toBe(false);
    expect(canTraverseStep(board, 'hero', { x: 0, y: 0 }, { x: 1, y: 1 })).toBe(false);
    expect(canTraverseStep(board, 'hero', { x: 0, y: 0 }, { x: -1, y: 0 })).toBe(false);
    expect(canTraverseStep(board, 'missing', { x: 0, y: 0 }, { x: 1, y: 0 })).toBe(false);
  });

  it('rejects invalid terrain or placements without mutating the input', () => {
    const valid = fixture();
    const invalid = [
      { ...valid, width: 0 },
      { ...valid, tiles: valid.tiles.slice(1) },
      { ...valid, tiles: [...valid.tiles, valid.tiles[0]!] },
      { ...valid, tiles: valid.tiles.map((tile, i) => i === 0 ? { ...tile, elevation: -1 } : tile) },
      { ...valid, units: [...valid.units, { id: 'other', cell: { x: 0, y: 0 }, maxStep: 1 }] },
      { ...valid, units: [...valid.units, { id: 'hero', cell: { x: 0, y: 1 }, maxStep: 1 }] },
      { ...valid, units: [{ id: 'hero', cell: { x: 2, y: 2 }, maxStep: 1 }] },
      { ...valid, units: [{ id: 'hero', cell: { x: 3, y: 0 }, maxStep: 1 }] },
      { ...valid, units: [{ id: 'hero', cell: { x: 0, y: 0 }, maxStep: -1 }] },
    ];
    for (const input of invalid) {
      const before = JSON.stringify(input);
      expect(createBoard(input)).toMatchObject({ ok: false, error: { code: 'invalid-board' } });
      expect(JSON.stringify(input)).toBe(before);
    }
  });
});
