import type { Content } from '../content/types.js';
import type { ConditionCombat } from './conditionCombat.js';
import type { AbilityUses } from './abilityUses.js';
import type { Combatant } from './createEncounter.js';
import type { ActiveCondition } from './conditionCombat.js';
import { loadContent } from '../content/loadContent.js';
import { createRandomState } from './random.js';

export interface CombatSnapshot {
  readonly schemaVersion: 1;
  readonly content: Content;
  readonly combat: ConditionCombat;
  readonly uses: AbilityUses;
}
export type SnapshotResult<T> =
  | { readonly ok: true; readonly value: T }
  | { readonly ok: false; readonly error: {
    readonly code: 'invalid-snapshot' | 'invalid-json' | 'unsupported-snapshot-version';
    readonly path: string;
    readonly message: string;
  } };

type SnapshotCode = 'invalid-snapshot' | 'invalid-json' | 'unsupported-snapshot-version';
class SnapshotFailure extends Error {
  constructor(readonly path: string, message: string, readonly code: SnapshotCode = 'invalid-snapshot') {
    super(message);
  }
}
function fail(path: string, message: string): never { throw new SnapshotFailure(path, message); }
function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}
function record(value: unknown, path: string, keys: readonly string[]): Record<string, unknown> {
  if (!isRecord(value)) return fail(path, 'Expected an object');
  for (const key of Object.keys(value)) if (!keys.includes(key)) fail(`${path}.${key}`, 'Unknown field');
  for (const key of keys) if (!Object.hasOwn(value, key)) fail(`${path}.${key}`, 'Missing field');
  return value;
}
function text(value: unknown, path: string): string {
  if (typeof value !== 'string' || !value.trim()) return fail(path, 'Expected a non-empty string');
  return value;
}
function number(value: unknown, path: string, min: number, max = Number.MAX_SAFE_INTEGER): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < min || value > max) {
    return fail(path, `Expected a finite number between ${min} and ${max}`);
  }
  return value;
}
function integer(value: unknown, path: string, min = 0, max = Number.MAX_SAFE_INTEGER): number {
  const decoded = number(value, path, min, max);
  if (!Number.isSafeInteger(decoded)) return fail(path, 'Expected a safe integer');
  return decoded;
}
function boolean(value: unknown, path: string): boolean {
  if (typeof value !== 'boolean') return fail(path, 'Expected a boolean');
  return value;
}
function list<T>(value: unknown, path: string, parse: (entry: unknown, path: string) => T): T[] {
  if (!Array.isArray(value)) return fail(path, 'Expected an array');
  return value.map((entry: unknown, index) => parse(entry, `${path}[${index}]`));
}
function unique(values: readonly string[], path: string): void {
  if (new Set(values).size !== values.length) fail(path, 'Duplicate identity');
}

function combatant(value: unknown, path: string, content: Content): Combatant {
  const row = record(value, path, ['id', 'actorId', 'side', 'position', 'hp', 'maxHp', 'speed', 'abilityIds', 'status']);
  const id = text(row.id, `${path}.id`);
  const actorId = text(row.actorId, `${path}.actorId`);
  if (!content.actors.some((actor) => actor.id === actorId)) fail(`${path}.actorId`, 'Unknown actor definition');
  const side = row.side;
  if (side !== 'ally' && side !== 'enemy') return fail(`${path}.side`, 'Expected ally or enemy');
  const status = row.status;
  if (status !== 'alive' && status !== 'downed' && status !== 'dead') return fail(`${path}.status`, 'Unknown status');
  const maxHp = integer(row.maxHp, `${path}.maxHp`, 1);
  const hp = integer(row.hp, `${path}.hp`, 0, maxHp);
  if ((status === 'alive') !== (hp > 0) || (side === 'enemy' && status === 'downed')) {
    fail(`${path}.status`, 'HP, side and status disagree');
  }
  const abilityIds = list(row.abilityIds, `${path}.abilityIds`, text);
  unique(abilityIds, `${path}.abilityIds`);
  for (const abilityId of abilityIds) {
    if (!content.abilities.some((ability) => ability.id === abilityId)) fail(`${path}.abilityIds`, 'Unknown ability');
  }
  return { id, actorId, side, status, hp, maxHp, abilityIds,
    position: integer(row.position, `${path}.position`, 0, 3), speed: number(row.speed, `${path}.speed`, Number.MIN_VALUE) };
}

function activeCondition(value: unknown, path: string, actors: readonly Combatant[]): ActiveCondition {
  const common = ['actorId', 'type', 'turns', 'fresh'];
  const isPoison = value !== null && typeof value === 'object' && 'type' in value && value.type === 'poisoned';
  const row = record(value, path, isPoison ? [...common, 'damage'] : common);
  const actorId = text(row.actorId, `${path}.actorId`);
  if (!actors.some((actor) => actor.id === actorId)) fail(`${path}.actorId`, 'Unknown condition owner');
  const turns = integer(row.turns, `${path}.turns`, 1);
  const fresh = boolean(row.fresh, `${path}.fresh`);
  if (row.type === 'poisoned') return { actorId, type: row.type, turns, fresh, damage: integer(row.damage, `${path}.damage`, 1) };
  if (row.type === 'prone' || row.type === 'stunned') return { actorId, type: row.type, turns, fresh };
  return fail(`${path}.type`, 'Unknown condition');
}

const CONTENT_CACHE_LIMIT = 8;
const contentCache = new Map<string, Content>();
const validatedContents = new WeakSet<object>();

/** Content is deeply frozen; reusing a validated copy avoids re-parsing the same roster every step. */
function loadValidatedContent(source: string): ReturnType<typeof loadContent> {
  const cached = contentCache.get(source);
  if (cached) return { ok: true, value: cached };
  const loaded = loadContent(source);
  if (loaded.ok) {
    validatedContents.add(loaded.value);
    if (contentCache.size >= CONTENT_CACHE_LIMIT) {
      const oldest = contentCache.keys().next().value;
      if (oldest !== undefined) contentCache.delete(oldest);
    }
    contentCache.set(source, loaded.value);
  }
  return loaded;
}

function decode(value: unknown): CombatSnapshot {
  const root = record(value, '$', ['schemaVersion', 'content', 'combat', 'uses']);
  if (root.schemaVersion !== 1) throw new SnapshotFailure('schemaVersion', 'Only combat snapshot version 1 is supported', 'unsupported-snapshot-version');
  let content: Content;
  if (isRecord(root.content) && validatedContents.has(root.content)) {
    content = root.content as unknown as Content;
  } else {
    const loaded = loadValidatedContent(JSON.stringify(root.content));
    if (!loaded.ok) return fail(`content.${loaded.error.path}`, loaded.error.message);
    content = loaded.value;
  }
  const row = record(root.combat, 'combat', ['encounter', 'random', 'timeline', 'conditions', 'turn', 'rescuedBy']);
  const rawEncounter = record(row.encounter, 'combat.encounter', ['encounterId', 'combatants']);
  const encounterId = text(rawEncounter.encounterId, 'combat.encounter.encounterId');
  if (!content.encounters.some((entry) => entry.id === encounterId)) fail('combat.encounter.encounterId', 'Unknown encounter');
  const combatants = list(rawEncounter.combatants, 'combat.encounter.combatants', (entry, path) => combatant(entry, path, content));
  if (!combatants.length) fail('combat.encounter.combatants', 'Expected combatants');
  unique(combatants.map((actor) => actor.id), 'combat.encounter.combatants');
  unique(combatants.map((actor) => `${actor.side}:${actor.position}`), 'combat.encounter.combatants');

  const rawRandom = record(row.random, 'combat.random', ['algorithm', 'value']);
  if (rawRandom.algorithm !== 'xorshift32-v1') fail('combat.random.algorithm', 'Unsupported random algorithm');
  const random = createRandomState(integer(rawRandom.value, 'combat.random.value', 1, 0xffffffff));
  if (!random.ok) return fail('combat.random.value', random.error.message);
  const conditions = list(row.conditions, 'combat.conditions', (entry, path) => activeCondition(entry, path, combatants));
  unique(conditions.map((entry) => JSON.stringify([entry.actorId, entry.type])), 'combat.conditions');
  let turn: ConditionCombat['turn'] = null;
  if (row.turn !== null) {
    const rawTurn = record(row.turn, 'combat.turn', ['actorId', 'acted']);
    const actorId = text(rawTurn.actorId, 'combat.turn.actorId');
    if (!combatants.some((actor) => actor.id === actorId)) fail('combat.turn.actorId', 'Unknown active actor');
    turn = { actorId, acted: boolean(rawTurn.acted, 'combat.turn.acted') };
  }
  if (conditions.some((entry) => entry.fresh && entry.actorId !== turn?.actorId)) {
    fail('combat.conditions', 'Only the active actor may have fresh conditions');
  }
  const rescuedBy = list(row.rescuedBy, 'combat.rescuedBy', text);
  unique(rescuedBy, 'combat.rescuedBy');
  if (rescuedBy.some((id) => !combatants.some((actor) => actor.id === id))) fail('combat.rescuedBy', 'Unknown rescuer');

  const rawTimeline = record(row.timeline, 'combat.timeline', ['time', 'actors']);
  const time = number(rawTimeline.time, 'combat.timeline.time', 0);
  const actors = list(rawTimeline.actors, 'combat.timeline.actors', (entry, path) => {
    const actor = record(entry, path, ['id', 'speed', 'readiness']);
    return { id: text(actor.id, `${path}.id`), speed: number(actor.speed, `${path}.speed`, Number.MIN_VALUE),
      readiness: number(actor.readiness, `${path}.readiness`, 0, 100) };
  });
  const living = combatants.filter((actor) => actor.status === 'alive');
  if (actors.length !== living.length || actors.some((actor, index) => actor.id !== living[index]?.id)) {
    fail('combat.timeline.actors', 'Timeline must contain living actors in encounter order');
  }
  actors.forEach((actor, index) => {
    const base = living[index]!;
    const speed = base.speed * (conditions.some((entry) => entry.actorId === base.id && entry.type === 'prone') ? 0.5 : 1);
    if (actor.speed !== speed) fail('combat.timeline.actors', 'Effective speed disagrees with conditions');
    if (turn?.actorId === actor.id && actor.readiness !== 0) fail('combat.timeline.actors', 'Active actor must have consumed readiness');
  });

  const uses = list(root.uses, 'uses', (entry, path) => {
    const usage = record(entry, path, ['actorId', 'abilityId', 'maxUses', 'remaining']);
    const actorId = text(usage.actorId, `${path}.actorId`);
    const abilityId = text(usage.abilityId, `${path}.abilityId`);
    if (!content.abilities.some((ability) => ability.id === abilityId)) fail(`${path}.abilityId`, 'Unknown ability');
    const owner = combatants.find((actor) => actor.id === actorId);
    if (owner && !owner.abilityIds.includes(abilityId)) fail(path, 'Ability is not equipped by ledger owner');
    const maxUses = usage.maxUses === null ? null : integer(usage.maxUses, `${path}.maxUses`, 1);
    const remaining = usage.remaining === null ? null : integer(usage.remaining, `${path}.remaining`);
    if ((maxUses === null) !== (remaining === null) || (maxUses !== null && remaining !== null && remaining > maxUses)) {
      fail(path, 'Usage limit and remaining charges disagree');
    }
    return { actorId, abilityId, maxUses, remaining };
  });
  unique(uses.map((entry) => JSON.stringify([entry.actorId, entry.abilityId])), 'uses');
  for (const actor of combatants) for (const abilityId of actor.abilityIds) {
    if (!uses.some((entry) => entry.actorId === actor.id && entry.abilityId === abilityId)) fail('uses', 'Missing equipped-ability ledger entry');
  }
  return { schemaVersion: 1, content, combat: {
    encounter: { encounterId, combatants }, random: random.value, timeline: { time, actors }, conditions, turn, rescuedBy,
  }, uses };
}

function errorResult(error: unknown): SnapshotResult<never> {
  if (error instanceof SnapshotFailure) {
    return { ok: false, error: { code: error.code, path: error.path, message: error.message } };
  }
  if (error instanceof SyntaxError) return { ok: false, error: { code: 'invalid-json', path: '$', message: 'Invalid JSON syntax' } };
  if (error instanceof TypeError) return { ok: false, error: { code: 'invalid-snapshot', path: '$', message: 'Snapshot cannot be serialized' } };
  throw error;
}

/** Validate before serializing; no file I/O or overwriting of an existing saved game. */
export function exportCombatSnapshot(content: Content, combat: ConditionCombat, uses: AbilityUses): SnapshotResult<string> {
  try { return { ok: true, value: JSON.stringify(decode({ schemaVersion: 1, content, combat, uses })) }; }
  catch (error) { return errorResult(error); }
}
/** Restore exact state, not a new combat. No advancement, ticking, resource reset or random roll. */
export function importCombatSnapshot(source: string): SnapshotResult<CombatSnapshot> {
  try { const parsed: unknown = JSON.parse(source); return { ok: true, value: decode(parsed) }; }
  catch (error) { return errorResult(error); }
}
