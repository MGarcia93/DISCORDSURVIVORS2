/** Logical coordinates; isometric projection belongs to presentation. */
export interface Cell {
  readonly x: number;
  readonly y: number;
}

export interface BoardTile {
  readonly cell: Cell;
  readonly elevation: number;
  readonly blocked: boolean;
}

/** Spatial identity is the existing combatant instance ID, not an actor definition ID. */
export interface BoardUnit {
  readonly id: string;
  readonly cell: Cell;
  readonly maxStep: number;
}

/** Separate from legacy encounter slots until content and snapshot migration. */
export interface TacticalBoard {
  readonly width: number;
  readonly height: number;
  readonly tiles: readonly BoardTile[];
  readonly units: readonly BoardUnit[];
}

export type BoardResult =
  | { readonly ok: true; readonly value: TacticalBoard }
  | { readonly ok: false; readonly error: {
    readonly code: 'invalid-board'; readonly path: string; readonly message: string;
  } };

function natural(value: number): boolean {
  return Number.isSafeInteger(value) && value >= 0;
}

function inside(board: TacticalBoard, cell: Cell): boolean {
  return natural(cell.x) && natural(cell.y) && cell.x < board.width && cell.y < board.height;
}

function sameCell(a: Cell, b: Cell): boolean {
  return a.x === b.x && a.y === b.y;
}

function reject(path: string, message: string): BoardResult {
  return { ok: false, error: { code: 'invalid-board', path, message } };
}

/** Validate typed domain input and copy it; saved JSON must use a versioned decoder. */
export function createBoard(input: TacticalBoard): BoardResult {
  if (!natural(input.width) || input.width === 0) return reject('width', 'Expected a positive safe integer');
  if (!natural(input.height) || input.height === 0) return reject('height', 'Expected a positive safe integer');
  const count = input.width * input.height;
  if (!Number.isSafeInteger(count) || input.tiles.length !== count) {
    return reject('tiles', 'Expected exactly one tile per board cell');
  }
  const cells = new Set<string>();
  for (const [index, tile] of input.tiles.entries()) {
    const path = `tiles[${index}]`;
    if (!inside(input, tile.cell)) return reject(`${path}.cell`, 'Cell is outside the board');
    const key = `${tile.cell.x},${tile.cell.y}`;
    if (cells.has(key)) return reject(`${path}.cell`, 'Duplicate tile');
    cells.add(key);
    if (!natural(tile.elevation)) return reject(`${path}.elevation`, 'Expected a non-negative safe integer');
    if (typeof tile.blocked !== 'boolean') return reject(`${path}.blocked`, 'Expected a boolean');
  }
  const ids = new Set<string>();
  const occupied = new Set<string>();
  for (const [index, unit] of input.units.entries()) {
    const path = `units[${index}]`;
    if (!unit.id.trim() || ids.has(unit.id)) return reject(`${path}.id`, 'Expected a unique non-empty unit ID');
    ids.add(unit.id);
    const tile = tileAt(input, unit.cell);
    if (!tile || tile.blocked) return reject(`${path}.cell`, 'Expected an unblocked board cell');
    const key = `${unit.cell.x},${unit.cell.y}`;
    if (occupied.has(key)) return reject(`${path}.cell`, 'Cell is already occupied');
    occupied.add(key);
    if (!natural(unit.maxStep)) return reject(`${path}.maxStep`, 'Expected a non-negative safe integer');
  }
  return { ok: true, value: Object.freeze({
    width: input.width,
    height: input.height,
    tiles: Object.freeze(input.tiles.map((tile) => Object.freeze({
      cell: Object.freeze({ ...tile.cell }), elevation: tile.elevation, blocked: tile.blocked,
    }))),
    units: Object.freeze(input.units.map((unit) => Object.freeze({
      id: unit.id, cell: Object.freeze({ ...unit.cell }), maxStep: unit.maxStep,
    }))),
  }) };
}

export function tileAt(board: TacticalBoard, cell: Cell): BoardTile | undefined {
  return inside(board, cell) ? board.tiles.find((tile) => sameCell(tile.cell, cell)) : undefined;
}

export function unitAt(board: TacticalBoard, cell: Cell): BoardUnit | undefined {
  return inside(board, cell) ? board.units.find((unit) => sameCell(unit.cell, cell)) : undefined;
}

/** Stable order: north, east, south, west. Obstacles remain neighbors geometrically. */
export function orthogonalNeighbors(board: TacticalBoard, cell: Cell): readonly Cell[] {
  if (!inside(board, cell)) return [];
  return [
    { x: cell.x, y: cell.y - 1 }, { x: cell.x + 1, y: cell.y },
    { x: cell.x, y: cell.y + 1 }, { x: cell.x - 1, y: cell.y },
  ].filter((neighbor) => inside(board, neighbor));
}

/** Orthogonal movement distance only; not a decision about ranged targeting. */
export function gridDistance(from: Cell, to: Cell): number {
  return Math.abs(from.x - to.x) + Math.abs(from.y - to.y);
}

/** Test a single path edge, including intermediate cells beyond the unit's current cell. */
export function canTraverseStep(board: TacticalBoard, unitId: string, from: Cell, to: Cell): boolean {
  const unit = board.units.find((entry) => entry.id === unitId);
  const source = tileAt(board, from);
  const destination = tileAt(board, to);
  return !!unit && !!source && !!destination && !source.blocked && !destination.blocked
    && gridDistance(from, to) === 1
    && Math.abs(source.elevation - destination.elevation) <= unit.maxStep;
}

/** Destination eligibility only; reachability and movement budgets belong to movement. */
export function canEndMove(board: TacticalBoard, cell: Cell): boolean {
  const tile = tileAt(board, cell);
  return !!tile && !tile.blocked && !unitAt(board, cell);
}
