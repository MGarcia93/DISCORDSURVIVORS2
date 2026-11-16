import type {
  AbilityTarget, ActorDefinition, CombatantDefinition, ConditionDefinition, Content, Effect, EnemyActionCondition,
  EnemyActionRule, EnemyTargetPolicy, Result,
} from './types.js';

class InvalidContent extends Error {
  constructor(readonly path: string, message: string) {
    super(message);
  }
}

function fail(path: string, message: string): never {
  throw new InvalidContent(path, message);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function record(value: unknown, path: string, keys: readonly string[]): Record<string, unknown> {
  if (!isRecord(value)) fail(path || '$', 'Expected an object');
  for (const key of Object.keys(value)) {
    if (!keys.includes(key)) fail(path ? `${path}.${key}` : key, 'Unknown field');
  }
  return value;
}

function text(value: unknown, path: string): string {
  if (typeof value !== 'string' || !value.trim()) fail(path, 'Expected a non-empty string');
  return value;
}

function id(value: unknown, path: string): string {
  const result = text(value, path);
  if (!/^[a-z][a-z0-9-]*$/.test(result)) fail(path, 'Expected a lowercase kebab-case ID');
  return result;
}

function integer(value: unknown, path: string, minimum = 1, maximum = Number.MAX_SAFE_INTEGER): number {
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < minimum || value > maximum) {
    fail(path, `Expected an integer between ${minimum} and ${maximum}`);
  }
  return value;
}

function list<T>(value: unknown, path: string, decode: (entry: unknown, path: string) => T): readonly T[] {
  if (!Array.isArray(value) || value.length === 0) fail(path, 'Expected a non-empty array');
  return Object.freeze(value.map((entry: unknown, index) => decode(entry, `${path}[${index}]`)));
}

function unique(values: readonly string[], path: (index: number) => string): void {
  const seen = new Set<string>();
  values.forEach((value, index) => {
    if (seen.has(value)) fail(path(index), `Duplicate value: ${value}`);
    seen.add(value);
  });
}

function effect(value: unknown, path: string): Effect {
  const row = record(value, path, ['type', 'amount']);
  if (row.type !== 'damage' && row.type !== 'heal') fail(`${path}.type`, 'Unsupported effect type');
  return Object.freeze({ type: row.type, amount: integer(row.amount, `${path}.amount`) });
}

function condition(value: unknown, path: string): ConditionDefinition {
  // Keep the content boundary strict; runtime effects share this same discriminated type.
  if (!isRecord(value)) fail(path, 'Expected an object');
  const row = record(value, path, value.type === 'poisoned' ? ['type', 'turns', 'damage'] : ['type', 'turns']);
  const turns = integer(row.turns, `${path}.turns`);
  if (row.type === 'poisoned') return Object.freeze({ type: row.type, turns, damage: integer(row.damage, `${path}.damage`) });
  if (row.type === 'stunned' || row.type === 'prone') return Object.freeze({ type: row.type, turns });
  return fail(`${path}.type`, 'Unsupported condition type');
}

function actionCondition(value: unknown, path: string): EnemyActionCondition {
  if (!isRecord(value)) fail(path, 'Expected an object');
  const row = record(value, path, value.type === 'hp' ? ['type', 'min', 'max'] : value.type === 'state' ? ['type', 'state'] : ['type']);
  if (row.type === 'always') return Object.freeze({ type: row.type });
  if (row.type === 'state' && (row.state === 'poisoned' || row.state === 'prone' || row.state === 'stunned')) {
    return Object.freeze({ type: row.type, state: row.state });
  }
  if (row.type === 'hp') {
    if (typeof row.min !== 'number' || typeof row.max !== 'number' || !Number.isFinite(row.min) || !Number.isFinite(row.max)
      || row.min < 0 || row.max > 1 || row.min > row.max) fail(path, 'Expected an inclusive HP ratio range within 0..1');
    return Object.freeze({ type: row.type, min: row.min, max: row.max });
  }
  return fail(path, 'Unsupported enemy action condition');
}

function targetPolicy(value: unknown, path: string): EnemyTargetPolicy {
  const row = record(value, path, ['type']);
  if (row.type === 'self' || row.type === 'random-opponent' || row.type === 'wounded-companion') {
    return Object.freeze({ type: row.type });
  }
  return fail(`${path}.type`, 'Expected self, random-opponent or wounded-companion');
}

function abilityTarget(value: unknown, path: string): AbilityTarget {
  if (value === 'enemy' || value === 'ally' || value === 'self' || value === 'any') return value;
  return fail(path, 'Expected enemy, ally, self or any');
}

function actor(value: unknown, path: string): ActorDefinition {
  const row = record(value, path, ['id', 'name', 'maxHp', 'speed', 'abilityIds', 'ai', 'attackBonus', 'defense']);
  const abilityIds = list(row.abilityIds, `${path}.abilityIds`, id);
  unique(abilityIds, (index) => `${path}.abilityIds[${index}]`);
  // Stats stay optional so previously valid content keeps loading; execution rejects a missing value instead of assuming 0.
  const attackBonus = Object.hasOwn(row, 'attackBonus')
    ? integer(row.attackBonus, `${path}.attackBonus`, -999, 999) : undefined;
  const defense = Object.hasOwn(row, 'defense') ? integer(row.defense, `${path}.defense`, 0, 999) : undefined;
  const definition = {
    id: id(row.id, `${path}.id`),
    name: text(row.name, `${path}.name`),
    maxHp: integer(row.maxHp, `${path}.maxHp`),
    speed: integer(row.speed, `${path}.speed`),
    abilityIds,
    ...(attackBonus === undefined ? {} : { attackBonus }),
    ...(defense === undefined ? {} : { defense }),
  };
  const ai = Object.hasOwn(row, 'ai') ? list(row.ai, `${path}.ai`, (entry, actionPath): EnemyActionRule => {
    const action = record(entry, actionPath, ['abilityId', 'rating', 'condition', 'target']);
    const abilityId = id(action.abilityId, `${actionPath}.abilityId`);
    if (!abilityIds.includes(abilityId)) fail(`${actionPath}.abilityId`, 'AI ability must be equipped');
    const target = Object.hasOwn(action, 'target') ? targetPolicy(action.target, `${actionPath}.target`) : undefined;
    return Object.freeze({ abilityId, rating: integer(action.rating, `${actionPath}.rating`, 1, 9),
      condition: actionCondition(action.condition, `${actionPath}.condition`), ...(target ? { target } : {}) });
  }) : undefined;
  return Object.freeze({ ...definition, ...(ai ? { ai } : {}) });
}

function combatant(value: unknown, path: string): CombatantDefinition {
  const row = record(value, path, ['id', 'actorId', 'side', 'position']);
  if (row.side !== 'ally' && row.side !== 'enemy') fail(`${path}.side`, 'Expected ally or enemy');
  return Object.freeze({
    id: id(row.id, `${path}.id`),
    actorId: id(row.actorId, `${path}.actorId`),
    side: row.side,
    position: integer(row.position, `${path}.position`, 0, 3),
  });
}

function decode(value: unknown): Content {
  const root = record(value, '', ['schemaVersion', 'abilities', 'actors', 'encounters']);
  if (root.schemaVersion !== 1) fail('schemaVersion', 'Only content schema version 1 is supported');
  const abilities = list(root.abilities, 'abilities', (value, path) => {
    const row = record(value, path, ['id', 'name', 'effects', 'onHit', 'target', 'uses']);
    const abilityId = id(row.id, `${path}.id`);
    const name = text(row.name, `${path}.name`);
    const effects = list(row.effects, `${path}.effects`, effect);
    const onHit = Object.hasOwn(row, 'onHit') ? list(row.onHit, `${path}.onHit`, condition) : undefined;
    const target = Object.hasOwn(row, 'target') ? abilityTarget(row.target, `${path}.target`) : undefined;
    const uses = Object.hasOwn(row, 'uses') ? integer(row.uses, `${path}.uses`, 1, 99) : undefined;
    if (onHit && effects.some((entry) => entry.type !== 'damage')) {
      fail(`${path}.onHit`, 'On-hit conditions require only damage effects');
    }
    return Object.freeze({
      id: abilityId,
      name,
      effects,
      ...(onHit ? { onHit } : {}),
      ...(target ? { target } : {}),
      ...(uses === undefined ? {} : { uses }),
    });
  });
  unique(abilities.map((row) => row.id), (index) => `abilities[${index}].id`);
  const abilityIds = new Set(abilities.map((row) => row.id));
  const actors = list(root.actors, 'actors', actor);
  unique(actors.map((row) => row.id), (index) => `actors[${index}].id`);
  actors.forEach((row, index) => row.abilityIds.forEach((ref, refIndex) => {
    if (!abilityIds.has(ref)) fail(`actors[${index}].abilityIds[${refIndex}]`, `Unknown ability: ${ref}`);
  }));
  const actorIds = new Set(actors.map((row) => row.id));
  const encounters = list(root.encounters, 'encounters', (value, path) => {
    const row = record(value, path, ['id', 'combatants']);
    const combatants = list(row.combatants, `${path}.combatants`, combatant);
    unique(combatants.map((entry) => entry.id), (index) => `${path}.combatants[${index}].id`);
    unique(combatants.map((entry) => `${entry.side}:${entry.position}`), (index) => `${path}.combatants[${index}].position`);
    combatants.forEach((entry, index) => {
      if (!actorIds.has(entry.actorId)) fail(`${path}.combatants[${index}].actorId`, `Unknown actor: ${entry.actorId}`);
    });
    if (!combatants.some((entry) => entry.side === 'ally') || !combatants.some((entry) => entry.side === 'enemy')) {
      fail(`${path}.combatants`, 'An encounter requires both sides');
    }
    return Object.freeze({ id: id(row.id, `${path}.id`), combatants });
  });
  unique(encounters.map((row) => row.id), (index) => `encounters[${index}].id`);
  return Object.freeze({ schemaVersion: 1, abilities, actors, encounters });
}

/** Load untrusted JSON. Structural and reference errors report the first failing path. */
export function loadContent(source: string): Result<Content> {
  let input: unknown;
  try {
    input = JSON.parse(source);
  } catch (error) {
    if (!(error instanceof SyntaxError)) throw error;
    return { ok: false, error: { code: 'invalid-json', path: '$', message: 'Invalid JSON syntax' } };
  }
  try {
    return { ok: true, value: decode(input) };
  } catch (error) {
    if (!(error instanceof InvalidContent)) throw error;
    return { ok: false, error: { code: 'invalid-content', path: error.path, message: error.message } };
  }
}
