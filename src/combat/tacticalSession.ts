import type { ConditionResult } from './conditionCombat.js';
import type { DeadlineState } from './deadline.js';
import { exportTacticalCombatSnapshot, importTacticalCombatSnapshot, type TacticalCombatSnapshot } from './tacticalSnapshot.js';
import { tileAt, type Cell } from './board.js';

export type PotionCure = 'stunned' | 'prone' | 'poisoned';

export interface PotionDefinition {
  readonly id: string; readonly healing: number; readonly cures?: readonly PotionCure[];
  readonly target: 'self' | 'ally';
  readonly range: number; readonly maxElevationDelta: number;
}
export interface InventoryEntry { readonly potionId: string; readonly quantity: number }
export interface SearchPoint {
  readonly id: string; readonly cell: Cell; readonly range: number; readonly maxElevationDelta: number;
  readonly statistic: string; readonly difficulty: number; readonly potionId: string;
  readonly retryOnFailure: boolean; readonly attempted: boolean; readonly found: boolean;
}
export interface InspectionCheck { readonly unitId: string; readonly statistic: string; readonly modifier: number }
/** A separate envelope preserves the strict W5 snapshot format and all interaction state. */
export interface TacticalSession {
  readonly schemaVersion: 1;
  readonly snapshot: TacticalCombatSnapshot;
  readonly allowances: Readonly<Record<string, number>>;
  readonly potions: readonly PotionDefinition[];
  readonly inventory: readonly InventoryEntry[];
  readonly searches: readonly SearchPoint[];
  readonly checks: readonly InspectionCheck[];
  /** Optional battle deadline; null when the encounter declares no turn limit. */
  readonly deadline: DeadlineState | null;
}

class SessionFailure extends Error {
  constructor(readonly path: string, message: string, readonly code = 'invalid-tactical-session') { super(message); }
}
function fail(path: string, message: string): never { throw new SessionFailure(path, message); }
function record(value: unknown, path: string, keys?: readonly string[]): Record<string, unknown> {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return fail(path, 'Expected an object');
  const row = value as Record<string, unknown>;
  if (keys) {
    for (const key of Object.keys(row)) if (!keys.includes(key)) fail(`${path}.${key}`, 'Unknown field');
    for (const key of keys) if (!Object.hasOwn(row, key)) fail(`${path}.${key}`, 'Missing field');
  }
  return row;
}
function integer(value: unknown, path: string, min = 0, max = Number.MAX_SAFE_INTEGER): number {
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < min || value > max) return fail(path, 'Expected a safe integer within the configured bounds');
  return value;
}
function text(value: unknown, path: string): string {
  if (typeof value !== 'string' || !value.trim()) return fail(path, 'Expected a non-empty string');
  return value;
}
function boolean(value: unknown, path: string): boolean {
  if (typeof value !== 'boolean') return fail(path, 'Expected a boolean');
  return value;
}
function list<T>(value: unknown, path: string, parse: (value: unknown, path: string) => T): readonly T[] {
  if (!Array.isArray(value)) return fail(path, 'Expected an array');
  return Object.freeze(value.map((entry: unknown, index) => parse(entry, `${path}[${index}]`)));
}
function unique(values: readonly string[], path: string): void {
  if (new Set(values).size !== values.length) fail(path, 'Duplicate identity');
}
function decode(value: unknown): TacticalSession {
  const root = record(value, '$', ['schemaVersion', 'snapshot', 'allowances', 'potions', 'inventory', 'searches', 'checks', 'deadline']);
  if (root.schemaVersion !== 1) fail('schemaVersion', 'Only tactical session version 1 is supported');
  const encoded = exportTacticalCombatSnapshot(root.snapshot as TacticalCombatSnapshot);
  if (!encoded.ok) throw new SessionFailure(`snapshot.${encoded.error.path}`, encoded.error.message, encoded.error.code);
  const loaded = importTacticalCombatSnapshot(encoded.value);
  if (!loaded.ok) throw new SessionFailure(`snapshot.${loaded.error.path}`, loaded.error.message, loaded.error.code);
  const snapshot = loaded.value;
  const ids = snapshot.combat.encounter.combatants.map((actor) => actor.id);
  const rawAllowances = record(root.allowances, 'allowances', ids);
  const allowances = Object.freeze(Object.fromEntries(ids.map((id) => [id, integer(rawAllowances[id], `allowances.${id}`)])));
  if (snapshot.movement && snapshot.movement.allowance !== allowances[snapshot.movement.unitId]) {
    fail('snapshot.movement.allowance', 'Active allowance disagrees with session configuration');
  }
  const potions = list(root.potions, 'potions', (value, path): PotionDefinition => {
    const row = record(value, path);
    const allowed = ['id', 'healing', 'cures', 'target', 'range', 'maxElevationDelta'];
    for (const key of Object.keys(row)) if (!allowed.includes(key)) fail(`${path}.${key}`, 'Unknown field');
    for (const key of allowed) if (key !== 'cures' && !Object.hasOwn(row, key)) fail(`${path}.${key}`, 'Missing field');
    if (row.target !== 'self' && row.target !== 'ally') return fail(`${path}.target`, 'Expected self or ally');
    const healing = integer(row.healing, `${path}.healing`, 0);
    let cures: readonly PotionCure[] | undefined;
    if (Object.hasOwn(row, 'cures')) {
      if (!Array.isArray(row.cures) || row.cures.length === 0) return fail(`${path}.cures`, 'Expected a non-empty condition list');
      cures = list(row.cures, `${path}.cures`, (entry, entryPath): PotionCure => {
        if (entry !== 'stunned' && entry !== 'prone' && entry !== 'poisoned') return fail(entryPath, 'Unknown condition type');
        return entry;
      });
      unique(cures, `${path}.cures`);
    }
    if (healing === 0 && !cures) return fail(`${path}.healing`, 'A potion must heal or cure a condition');
    return Object.freeze({ id: text(row.id, `${path}.id`), healing, ...(cures ? { cures } : {}), target: row.target,
      range: integer(row.range, `${path}.range`), maxElevationDelta: integer(row.maxElevationDelta, `${path}.maxElevationDelta`) });
  });
  unique(potions.map((potion) => potion.id), 'potions');
  const potionIds = new Set(potions.map((potion) => potion.id));
  const potionId = (value: unknown, path: string): string => {
    const id = text(value, path);
    if (!potionIds.has(id)) return fail(path, 'Unknown potion definition');
    return id;
  };
  const inventory = list(root.inventory, 'inventory', (value, path): InventoryEntry => {
    const row = record(value, path, ['potionId', 'quantity']);
    return Object.freeze({ potionId: potionId(row.potionId, `${path}.potionId`), quantity: integer(row.quantity, `${path}.quantity`) });
  });
  unique(inventory.map((entry) => entry.potionId), 'inventory');
  const searches = list(root.searches, 'searches', (value, path): SearchPoint => {
    const row = record(value, path, ['id', 'cell', 'range', 'maxElevationDelta', 'statistic', 'difficulty', 'potionId', 'retryOnFailure', 'attempted', 'found']);
    const point = record(row.cell, `${path}.cell`, ['x', 'y']);
    const cell = Object.freeze({ x: integer(point.x, `${path}.cell.x`), y: integer(point.y, `${path}.cell.y`) });
    if (!tileAt(snapshot.board, cell)) fail(`${path}.cell`, 'Search point is outside the board');
    const attempted = boolean(row.attempted, `${path}.attempted`);
    const found = boolean(row.found, `${path}.found`);
    if (found && !attempted) fail(path, 'A found reward requires a completed attempt');
    return Object.freeze({ id: text(row.id, `${path}.id`), cell,
      range: integer(row.range, `${path}.range`), maxElevationDelta: integer(row.maxElevationDelta, `${path}.maxElevationDelta`),
      statistic: text(row.statistic, `${path}.statistic`), difficulty: integer(row.difficulty, `${path}.difficulty`),
      potionId: potionId(row.potionId, `${path}.potionId`), retryOnFailure: boolean(row.retryOnFailure, `${path}.retryOnFailure`), attempted, found });
  });
  unique(searches.map((point) => point.id), 'searches');
  const checks = list(root.checks, 'checks', (value, path): InspectionCheck => {
    const row = record(value, path, ['unitId', 'statistic', 'modifier']);
    const unitId = text(row.unitId, `${path}.unitId`);
    if (!ids.includes(unitId)) fail(`${path}.unitId`, 'Unknown combatant');
    return Object.freeze({ unitId, statistic: text(row.statistic, `${path}.statistic`),
      modifier: integer(row.modifier, `${path}.modifier`, Number.MIN_SAFE_INTEGER + 20, Number.MAX_SAFE_INTEGER - 20) });
  });
  unique(checks.map((entry) => JSON.stringify([entry.unitId, entry.statistic])), 'checks');
  let deadline: DeadlineState | null = null;
  if (root.deadline !== null) {
    const row = record(root.deadline, 'deadline', ['afterTurns', 'turnsElapsed', 'blocked', 'fired', 'effect']);
    const afterTurns = integer(row.afterTurns, 'deadline.afterTurns', 1, 999);
    const turnsElapsed = integer(row.turnsElapsed, 'deadline.turnsElapsed', 0, afterTurns);
    const blocked = boolean(row.blocked, 'deadline.blocked');
    const fired = boolean(row.fired, 'deadline.fired');
    const kind = record(row.effect, 'deadline.effect').kind;
    let effect: DeadlineState['effect'];
    if (kind === 'defeat') {
      record(row.effect, 'deadline.effect', ['kind']);
      effect = Object.freeze({ kind: 'defeat' });
    } else if (kind === 'escape') {
      const rawEffect = record(row.effect, 'deadline.effect', ['kind', 'combatantId']);
      const combatantId = text(rawEffect.combatantId, 'deadline.effect.combatantId');
      const escapee = snapshot.combat.encounter.combatants.find((actor) => actor.id === combatantId);
      if (!escapee || escapee.side !== 'enemy') fail('deadline.effect.combatantId', 'A deadline escape requires that enemy combatant');
      effect = Object.freeze({ kind: 'escape' as const, combatantId });
      if (fired && escapee.status !== 'alive') fail('deadline.fired', 'A fired escape requires a living escapee');
    } else if (kind === 'event') {
      const rawEffect = record(row.effect, 'deadline.effect', ['kind', 'eventId']);
      const eventId = text(rawEffect.eventId, 'deadline.effect.eventId');
      effect = Object.freeze({ kind: 'event' as const, eventId });
    } else {
      fail('deadline.effect.kind', 'Unsupported deadline effect');
    }
    // The clock rests unfired at its limit only when the escapee stopped being alive: its death
    // (or capture) wins the tie. A defeat deadline always applies once the limit is reached.
    const applies = effect.kind === 'defeat' || effect.kind === 'event'
      || snapshot.combat.encounter.combatants.find((actor) => actor.id === effect.combatantId)?.status === 'alive';
    if (fired && (blocked || turnsElapsed < afterTurns || !applies)) {
      fail('deadline.fired', 'A fired deadline requires an unblocked limit with a live effect');
    }
    if (!fired && !blocked && turnsElapsed >= afterTurns && applies) {
      fail('deadline.fired', 'A reached unblocked limit must have fired');
    }
    deadline = Object.freeze({ afterTurns, turnsElapsed, blocked, fired, effect });
  }
  return Object.freeze({ schemaVersion: 1, snapshot, allowances, potions, inventory, searches, checks, deadline });
}
function attempt<T>(work: () => T): ConditionResult<T> {
  try { return { ok: true, value: work() }; }
  catch (error) {
    if (error instanceof SessionFailure) return { ok: false, error: { code: error.code, path: error.path, message: error.message } };
    if (error instanceof SyntaxError) return { ok: false, error: { code: 'invalid-json', path: '$', message: 'Invalid JSON syntax' } };
    if (error instanceof TypeError) return { ok: false, error: { code: 'invalid-tactical-session', path: '$', message: 'Session cannot be serialized' } };
    throw error;
  }
}

export function createTacticalSession(input: TacticalSession): ConditionResult<TacticalSession> {
  return attempt(() => decode(input));
}
export function exportTacticalSession(session: TacticalSession): ConditionResult<string> {
  return attempt(() => JSON.stringify(decode(session)));
}
export function importTacticalSession(source: string): ConditionResult<TacticalSession> {
  return attempt(() => decode(JSON.parse(source) as unknown));
}
