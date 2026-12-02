import { expect, test } from 'vitest';
import { createForestDemoSession, FOREST_DEMO_APPEARANCE, FOREST_DEMO_PROPS } from '../web/tactical/forestDemo.js';
import { canTraverseStep, tileAt } from '../src/combat/board.js';
import { reachableMoves } from '../src/combat/movement.js';
import { createDemoSession } from '../src/tactical/demo.js';

test('forest acceptance uses existing rules and sprites with explicitly authored elevations', () => {
  const original = createDemoSession();
  const fixture = createForestDemoSession();
  expect(original.ok && fixture.ok).toBe(true);
  if (!original.ok || !fixture.ok) return;
  const { board } = fixture.value.snapshot;
  expect(fixture.value.snapshot.content).toEqual(original.value.snapshot.content);
  expect(board.units).toEqual(original.value.snapshot.board.units);
  expect([...new Set(board.tiles.map((tile) => tile.elevation))].sort()).toEqual([0, 1, 2]);
  expect(canTraverseStep(board, 'hero', { x: 1, y: 5 }, { x: 1, y: 4 })).toBe(true);
  expect(canTraverseStep(board, 'hero', { x: 1, y: 4 }, { x: 1, y: 3 })).toBe(true);
  expect(canTraverseStep(board, 'hero', { x: 2, y: 3 }, { x: 1, y: 3 })).toBe(false);
  const before = JSON.stringify(fixture.value);
  expect(reachableMoves({ board, unitId: 'ranger', remaining: 5 }).some((move) => move.cell.x === 2 && move.cell.y === 3)).toBe(true);
  expect(tileAt(board, { x: 4, y: 3 })?.blocked).toBe(false); // Decorative bush, metadata is not imported.
  expect(JSON.stringify(fixture.value)).toBe(before);
  expect(new Set(FOREST_DEMO_APPEARANCE.materials?.map((entry) => entry.material))).toEqual(new Set(['grass', 'dirt', 'road']));
  expect(FOREST_DEMO_PROPS.map((prop) => prop.kind)).toEqual(expect.arrayContaining(['tree', 'rock', 'bush', 'cart']));
});
