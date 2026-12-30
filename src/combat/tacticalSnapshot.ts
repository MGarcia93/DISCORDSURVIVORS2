import { createBoard, tileAt, type Cell, type TacticalBoard } from './board.js';
import {
  exportCombatSnapshot, importCombatSnapshot, type CombatSnapshot, type SnapshotResult,
} from './combatSnapshot.js';

export interface SavedMovement {
  readonly unitId: string;
  readonly allowance: number;
  readonly remaining: number;
}

export interface TacticalCombatSnapshot extends Omit<CombatSnapshot, 'schemaVersion'> {
  readonly schemaVersion: 2;
  readonly board: TacticalBoard;
  readonly movement: SavedMovement | null;
  readonly sightBlockers: readonly Cell[];
}

export interface TacticalMigration {
  readonly terrain: Omit<TacticalBoard, 'units'>;
  readonly slots: readonly {
    readonly side: 'ally' | 'enemy'; readonly position: number; readonly cell: Cell; readonly maxStep: number;
  }[];
  /** Explicit budget for an already-active legacy turn; null when no turn is active. */
  readonly movement: SavedMovement | null;
  readonly sightBlockers: readonly Cell[];
}

type ErrorCode = 'invalid-snapshot' | 'invalid-json' | 'unsupported-snapshot-version';
class TacticalSnapshotFailure extends Error {
  constructor(readonly path: string, message: string, readonly code: ErrorCode = 'invalid-snapshot') { super(message); }
}
function fail(path: string, message: string): never { throw new TacticalSnapshotFailure(path, message); }
function object(value: unknown, path: string): Record<string, unknown> {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return fail(path, 'Expected an object');
  return value as Record<string, unknown>;
}
function record(value: unknown, path: string, keys: readonly string[]): Record<string, unknown> {
  const row = object(value, path);
  for (const key of Object.keys(row)) if (!keys.includes(key)) fail(`${path}.${key}`, 'Unknown field');
  for (const key of keys) if (!Object.hasOwn(row, key)) fail(`${path}.${key}`, 'Missing field');
  return row;
}
function integer(value: unknown, path: string, min = 0, max = Number.MAX_SAFE_INTEGER): number {
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < min || value > max) {
    return fail(path, `Expected a safe integer between ${min} and ${max}`);
  }
  return value;
}
function text(value: unknown, path: string): string {
  if (typeof value !== 'string' || !value.trim()) return fail(path, 'Expected a non-empty string');
  return value;
}
function list<T>(value: unknown, path: string, parse: (value: unknown, path: string) => T): T[] {
  if (!Array.isArray(value)) return fail(path, 'Expected an array');
  return value.map((entry: unknown, index) => parse(entry, `${path}[${index}]`));
}
function cell(value: unknown, path: string): Cell {
  const row = record(value, path, ['x', 'y']);
  return { x: integer(row.x, `${path}.x`), y: integer(row.y, `${path}.y`) };
}
function attempt<T>(work: () => T): SnapshotResult<T> {
  try { return { ok: true, value: work() }; }
  catch (error) {
    if (error instanceof TacticalSnapshotFailure) return { ok: false, error: { code: error.code, path: error.path, message: error.message } };
    if (error instanceof SyntaxError) return { ok: false, error: { code: 'invalid-json', path: '$', message: 'Invalid JSON syntax' } };
    if (error instanceof TypeError) return { ok: false, error: { code: 'invalid-snapshot', path: '$', message: 'Snapshot cannot be serialized' } };
    throw error;
  }
}

function decode(value: unknown): TacticalCombatSnapshot {
  const header = object(value, '$');
  if (header.schemaVersion !== 2) {
    throw new TacticalSnapshotFailure('schemaVersion', 'Only tactical combat snapshot version 2 is supported', 'unsupported-snapshot-version');
  }
  const root = record(header, '$', ['schemaVersion', 'content', 'combat', 'uses', 'board', 'movement', 'sightBlockers']);
  // Delegate untrusted core validation before serialization, preserving NaN rejection and all v1 invariants.
  const encoded = exportCombatSnapshot(root.content as CombatSnapshot['content'], root.combat as CombatSnapshot['combat'], root.uses as CombatSnapshot['uses']);
  if (!encoded.ok) throw new TacticalSnapshotFailure(encoded.error.path, encoded.error.message, encoded.error.code);
  const restored = importCombatSnapshot(encoded.value);
  if (!restored.ok) throw new TacticalSnapshotFailure(restored.error.path, restored.error.message, restored.error.code);
  const core = restored.value;
  const row = record(root.board, 'board', ['width', 'height', 'tiles', 'units']);
  const tiles = list(row.tiles, 'board.tiles', (value, path) => {
    const tile = record(value, path, ['cell', 'elevation', 'blocked']);
    if (typeof tile.blocked !== 'boolean') return fail(`${path}.blocked`, 'Expected a boolean');
    return { cell: cell(tile.cell, `${path}.cell`), elevation: integer(tile.elevation, `${path}.elevation`), blocked: tile.blocked };
  });
  const units = list(row.units, 'board.units', (value, path) => {
    const unit = record(value, path, ['id', 'cell', 'maxStep']);
    return { id: text(unit.id, `${path}.id`), cell: cell(unit.cell, `${path}.cell`), maxStep: integer(unit.maxStep, `${path}.maxStep`) };
  });
  const checked = createBoard({ width: integer(row.width, 'board.width', 1), height: integer(row.height, 'board.height', 1), tiles, units });
  if (!checked.ok) return fail(`board.${checked.error.path}`, checked.error.message);
  const board = checked.value;
  const roster = new Set(core.combat.encounter.combatants.map((actor) => actor.id));
  if (units.length !== roster.size || units.some((unit) => !roster.has(unit.id))) {
    fail('board.units', 'Board must retain exactly the saved combatant identities');
  }
  let movement: SavedMovement | null = null;
  if (root.movement !== null) {
    const move = record(root.movement, 'movement', ['unitId', 'allowance', 'remaining']);
    const allowance = integer(move.allowance, 'movement.allowance');
    movement = Object.freeze({ unitId: text(move.unitId, 'movement.unitId'), allowance,
      remaining: integer(move.remaining, 'movement.remaining', 0, allowance) });
  }
  if ((movement === null) !== (core.combat.turn === null) || (movement && movement.unitId !== core.combat.turn?.actorId)) {
    fail('movement', 'Movement must match the saved active turn without resetting its budget');
  }
  const sightBlockers = list(root.sightBlockers, 'sightBlockers', (value, path) => {
    const point = cell(value, path);
    if (!tileAt(board, point)) return fail(path, 'Sight blocker is outside the board');
    return Object.freeze(point);
  });
  return { schemaVersion: 2, content: core.content, combat: core.combat, uses: core.uses,
    board, movement, sightBlockers: Object.freeze(sightBlockers) };
}

/** Validate a typed snapshot object directly; serialization boundaries still use export/import. */
export function validateTacticalCombatSnapshot(snapshot: unknown): SnapshotResult<TacticalCombatSnapshot> {
  return attempt(() => decode(snapshot));
}

/** Pure serialization only: never overwrite an original save or advance gameplay. */
export function exportTacticalCombatSnapshot(snapshot: TacticalCombatSnapshot): SnapshotResult<string> {
  return attempt(() => JSON.stringify(decode(snapshot)));
}

/** Restore exact state. Legacy bytes require the explicit migration API instead of guessed terrain. */
export function importTacticalCombatSnapshot(source: string): SnapshotResult<TacticalCombatSnapshot> {
  return attempt(() => decode(JSON.parse(source) as unknown));
}

/** Convert validated v1 bytes with caller-supplied terrain, slot mapping and active-turn budget. */
export function migrateCombatSnapshotV1(source: string, migration: TacticalMigration): SnapshotResult<TacticalCombatSnapshot> {
  const previous = importCombatSnapshot(source);
  if (!previous.ok) return previous;
  return attempt(() => {
    const plan = record(migration, 'migration', ['terrain', 'slots', 'movement', 'sightBlockers']);
    const terrain = record(plan.terrain, 'migration.terrain', ['width', 'height', 'tiles']);
    const slots = list(plan.slots, 'migration.slots', (value, path) => {
      const slot = record(value, path, ['side', 'position', 'cell', 'maxStep']);
      if (slot.side !== 'ally' && slot.side !== 'enemy') return fail(`${path}.side`, 'Expected ally or enemy');
      return { side: slot.side, position: integer(slot.position, `${path}.position`, 0, 3),
        cell: cell(slot.cell, `${path}.cell`), maxStep: integer(slot.maxStep, `${path}.maxStep`) };
    });
    const mapping = new Map<string, typeof slots[number]>();
    const savedSlots = new Set(previous.value.combat.encounter.combatants.map((actor) => `${actor.side}:${actor.position}`));
    for (const slot of slots) {
      const key = `${slot.side}:${slot.position}`;
      if (mapping.has(key)) fail('migration.slots', 'Duplicate side/slot mapping');
      if (!savedSlots.has(key)) fail('migration.slots', 'Mapping does not belong to a saved combatant');
      mapping.set(key, slot);
    }
    const units = previous.value.combat.encounter.combatants.map((actor) => {
      const slot = mapping.get(`${actor.side}:${actor.position}`);
      if (!slot) return fail('migration.slots', `Missing mapping for ${actor.side}:${actor.position}`);
      return { id: actor.id, cell: slot.cell, maxStep: slot.maxStep };
    });
    return decode({ ...previous.value, schemaVersion: 2, board: { ...terrain, units },
      movement: plan.movement, sightBlockers: plan.sightBlockers });
  });
}
