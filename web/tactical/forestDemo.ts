import { createDemoSession } from '../../src/tactical/demo.js';
import { createBoard } from '../../src/combat/board.js';
import { createTacticalSession } from '../../src/combat/tacticalSession.js';
import type { BoardAppearance } from './tileset.js';
import type { BoardProp } from './themes.js';
import { FOREST_PACK } from './environments.js';

/** Isolated art acceptance board. These are fixture placements, not campaign edits. */
const HEIGHTS = [
  [2, 2, 2, 1, 1, 0],
  [2, 2, 2, 0, 0, 0],
  [2, 2, 1, 0, 0, 0],
  [0, 2, 0, 0, 0, 0],
  [0, 1, 0, 0, 0, 0],
  [0, 0, 0, 0, 0, 0],
] as const;

export const FOREST_DEMO_PROPS: readonly BoardProp[] = [
  { kind: 'tree', cell: { x: 3, y: 3 } },
  { kind: 'tree', sprite: 'tree_small_02', cell: { x: 0, y: 1 } },
  { kind: 'rock', cell: { x: 2, y: 2 } },
  { kind: 'bush', cell: { x: 4, y: 3 } },
  { kind: 'cart', cell: { x: 5, y: 3 } },
  { kind: 'decoration', sprite: 'mushroom_patch_01', layer: 'ground', cell: { x: 0, y: 4 } },
];
export const FOREST_DEMO_APPEARANCE: BoardAppearance = {
  pack: FOREST_PACK,
  materials: HEIGHTS.flatMap((row, y) => row.map((_, x) => ({ cell: { x, y },
    material: x === 5 || y === 5 ? 'road' : x === 4 || y === 4 ? 'dirt' : 'grass' }))),
};

export function createForestDemoSession() {
  const original = createDemoSession();
  if (!original.ok) return original;
  const session = original.value;
  // Deliberate fixture obstacles. Atlas collision/cover suggestions are not imported.
  const blocked = [{ x: 2, y: 2 }, { x: 3, y: 3 }, { x: 0, y: 1 }, { x: 5, y: 3 }];
  const board = createBoard({ ...session.snapshot.board,
    tiles: HEIGHTS.flatMap((row, y) => row.map((elevation, x) => ({ cell: { x, y }, elevation,
      blocked: blocked.some((cell) => cell.x === x && cell.y === y) }))),
  });
  if (!board.ok) return board;
  return createTacticalSession({ ...session, snapshot: { ...session.snapshot, board: board.value, sightBlockers: blocked } });
}
