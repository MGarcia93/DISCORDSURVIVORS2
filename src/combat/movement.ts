import {
  createBoard, orthogonalNeighbors, canTraverseStep, canEndMove,
  type Cell, type TacticalBoard,
} from './board.js';

/** One unit's movement resource; action consumption and turn scheduling belong to W6. */
export interface MovementState {
  readonly board: TacticalBoard;
  readonly unitId: string;
  readonly remaining: number;
}

export interface ReachableMove {
  readonly cell: Cell;
  readonly cost: number;
  /** Includes the origin and destination; presentation need not draw this route. */
  readonly path: readonly Cell[];
}

export interface MovementOutcome extends ReachableMove {
  readonly state: MovementState;
}

export type MovementResult<T> =
  | { readonly ok: true; readonly value: T }
  | { readonly ok: false; readonly error: {
    readonly code: 'invalid-movement' | 'unreachable-cell';
    readonly path: string;
    readonly message: string;
  } };

/** Initialize once per turn with that unit's allowance; never call this to refill after acting. */
export function createMovement(board: TacticalBoard, unitId: string, allowance: number): MovementResult<MovementState> {
  if (!Number.isSafeInteger(allowance) || allowance < 0) {
    return { ok: false, error: { code: 'invalid-movement', path: 'allowance', message: 'Expected a non-negative safe integer' } };
  }
  const checked = createBoard(board);
  if (!checked.ok) return { ok: false, error: { ...checked.error, code: 'invalid-movement' } };
  if (!checked.value.units.some((unit) => unit.id === unitId)) {
    return { ok: false, error: { code: 'invalid-movement', path: 'unitId', message: 'Unknown board unit' } };
  }
  return { ok: true, value: Object.freeze({ board: checked.value, unitId, remaining: allowance }) };
}

function cellKey(cell: Cell): string {
  return `${cell.x},${cell.y}`;
}

/** BFS charges one per orthogonal edge; occupancy filters endpoints, never intermediate steps. */
export function reachableMoves(state: MovementState): readonly ReachableMove[] {
  const unit = state.board.units.find((entry) => entry.id === state.unitId);
  if (!unit || state.remaining === 0) return [];
  const origin: ReachableMove = { cell: unit.cell, cost: 0, path: [unit.cell] };
  const queue = [origin];
  const visited = new Set([cellKey(unit.cell)]);
  const destinations: ReachableMove[] = [];
  for (let index = 0; index < queue.length; index++) {
    const current = queue[index]!;
    if (current.cost >= state.remaining) continue;
    for (const neighbor of orthogonalNeighbors(state.board, current.cell)) {
      const key = cellKey(neighbor);
      if (visited.has(key) || !canTraverseStep(state.board, state.unitId, current.cell, neighbor)) continue;
      visited.add(key);
      const cell = Object.freeze(neighbor);
      const next = Object.freeze({ cell, cost: current.cost + 1, path: Object.freeze([...current.path, cell]) });
      queue.push(next);
      if (canEndMove(state.board, cell)) destinations.push(next);
    }
  }
  return Object.freeze(destinations);
}

/** Choose an authoritative shortest route, apply it atomically, and preserve unused movement. */
export function moveUnit(state: MovementState, destination: Cell): MovementResult<MovementOutcome> {
  const move = reachableMoves(state).find(({ cell }) => cell.x === destination.x && cell.y === destination.y);
  if (!move) {
    return { ok: false, error: { code: 'unreachable-cell', path: 'destination', message: 'Destination is not reachable with remaining movement' } };
  }
  const changed = createBoard({
    ...state.board,
    units: state.board.units.map((unit) => unit.id === state.unitId ? { ...unit, cell: move.cell } : unit),
  });
  if (!changed.ok) return { ok: false, error: { ...changed.error, code: 'invalid-movement' } };
  const next = Object.freeze({ board: changed.value, unitId: state.unitId, remaining: state.remaining - move.cost });
  return { ok: true, value: Object.freeze({ ...move, state: next }) };
}
