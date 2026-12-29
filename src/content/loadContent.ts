import type {
  SpriteReference,
  AbilityAudio, AbilityTarget, ActorDefinition, CombatantDefinition, ConditionDefinition, Content, Effect, EnemyActionCondition,
  EnemyActionRule, EnemyTargetPolicy, EscapeDefinition, Result, TacticalAbilityDefinition, TacticalCell,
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

function tacticalCell(value: unknown, path: string, offset = false): TacticalCell {
  const row = record(value, path, ['x', 'y']);
  const minimum = offset ? Number.MIN_SAFE_INTEGER : 0;
  return Object.freeze({ x: integer(row.x, `${path}.x`, minimum), y: integer(row.y, `${path}.y`, minimum) });
}

function spriteReference(value: unknown, path: string): SpriteReference {
  const row = record(value, path, ['sheet', 'states']);
  const states = Object.hasOwn(row, 'states')
    ? list(row.states, `${path}.states`, (entry, statePath) => text(entry, statePath))
    : undefined;
  if (states) unique(states, (index) => `${path}.states[${index}]`);
  return Object.freeze({ sheet: text(row.sheet, `${path}.sheet`), ...(states ? { states } : {}) });
}

/** Audio slots resolve against the catalog; an unknown reference names its exact JSON path. */
function abilityAudio(value: unknown, path: string, audioIds?: ReadonlySet<string>): AbilityAudio {
  const row = record(value, path, ['cast', 'hit', 'miss']);
  const read = (key: 'cast' | 'hit' | 'miss'): string | undefined => {
    if (!Object.hasOwn(row, key)) return undefined;
    const reference = id(row[key], `${path}.${key}`);
    if (audioIds && !audioIds.has(reference)) fail(`${path}.${key}`, `Unknown audio: ${reference}`);
    return reference;
  };
  const cast = read('cast');
  const hit = read('hit');
  const miss = read('miss');
  if (cast === undefined && hit === undefined && miss === undefined) fail(path, 'Expected at least one audio reference');
  return Object.freeze({ ...(cast === undefined ? {} : { cast }), ...(hit === undefined ? {} : { hit }),
    ...(miss === undefined ? {} : { miss }) });
}

function tacticalAbility(value: unknown, path: string): TacticalAbilityDefinition {
  const row = record(value, path, ['range', 'maxElevationDelta', 'area', 'targetFactions']);
  const area = list(row.area, `${path}.area`, (cell, cellPath) => tacticalCell(cell, cellPath, true));
  unique(area.map((cell) => `${cell.x},${cell.y}`), (index) => `${path}.area[${index}]`);
  const targetFactions = list(row.targetFactions, `${path}.targetFactions`, (value, factionPath): 'ally' | 'enemy' => {
    if (value !== 'ally' && value !== 'enemy') return fail(factionPath, 'Expected ally or enemy');
    return value;
  });
  unique(targetFactions, (index) => `${path}.targetFactions[${index}]`);
  return Object.freeze({ range: integer(row.range, `${path}.range`, 0),
    maxElevationDelta: integer(row.maxElevationDelta, `${path}.maxElevationDelta`, 0), area, targetFactions });
}

function actor(value: unknown, path: string, version: 1 | 2): ActorDefinition {
  const row = record(value, path, ['id', 'name', 'maxHp', 'speed', 'abilityIds', 'ai', 'attackBonus', 'defense', 'sprite',
    ...(version === 2 ? ['movement'] : [])]);
  const abilityIds = list(row.abilityIds, `${path}.abilityIds`, id);
  unique(abilityIds, (index) => `${path}.abilityIds[${index}]`);
  // Stats stay optional so previously valid content keeps loading; execution rejects a missing value instead of assuming 0.
  const attackBonus = Object.hasOwn(row, 'attackBonus')
    ? integer(row.attackBonus, `${path}.attackBonus`, -999, 999) : undefined;
  const defense = Object.hasOwn(row, 'defense') ? integer(row.defense, `${path}.defense`, 0, 999) : undefined;
  const movementRow = Object.hasOwn(row, 'movement') ? record(row.movement, `${path}.movement`, ['allowance', 'maxStep']) : undefined;
  const movement = movementRow ? Object.freeze({
    allowance: integer(movementRow.allowance, `${path}.movement.allowance`, 0),
    maxStep: integer(movementRow.maxStep, `${path}.movement.maxStep`, 0),
  }) : undefined;
  const definition = {
    id: id(row.id, `${path}.id`),
    name: text(row.name, `${path}.name`),
    maxHp: integer(row.maxHp, `${path}.maxHp`),
    speed: integer(row.speed, `${path}.speed`),
    abilityIds,
    ...(attackBonus === undefined ? {} : { attackBonus }),
    ...(defense === undefined ? {} : { defense }),
    ...(movement === undefined ? {} : { movement }),
    ...(Object.hasOwn(row, 'sprite') ? { sprite: spriteReference(row.sprite, `${path}.sprite`) } : {}),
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

function combatant(value: unknown, path: string, version: 1 | 2): CombatantDefinition {
  const row = record(value, path, ['id', 'actorId', 'side', 'position', ...(version === 2 ? ['cell', 'elevation'] : [])]);
  if (row.side !== 'ally' && row.side !== 'enemy') fail(`${path}.side`, 'Expected ally or enemy');
  const spatial = Object.hasOwn(row, 'cell') || Object.hasOwn(row, 'elevation');
  const cell = spatial ? tacticalCell(row.cell, `${path}.cell`) : undefined;
  const elevation = spatial ? integer(row.elevation, `${path}.elevation`, 0) : undefined;
  return Object.freeze({
    id: id(row.id, `${path}.id`),
    actorId: id(row.actorId, `${path}.actorId`),
    side: row.side,
    position: integer(row.position, `${path}.position`, 0, 3),
    ...(cell === undefined ? {} : { cell, elevation: elevation! }),
  });
}

function escapeRule(value: unknown, path: string, combatants: readonly CombatantDefinition[], combatantsPath: string): EscapeDefinition {
  const row = record(value, path, ['combatantId', 'afterTurns']);
  const combatantId = id(row.combatantId, `${path}.combatantId`);
  if (!combatants.some((entry) => entry.id === combatantId && entry.side === 'enemy')) {
    fail(`${path}.combatantId`, `${combatantsPath} must contain that enemy combatant`);
  }
  return Object.freeze({ combatantId, afterTurns: integer(row.afterTurns, `${path}.afterTurns`, 1, 999) });
}

function decode(value: unknown, audioIds?: ReadonlySet<string>): Content {
  const root = record(value, '', ['schemaVersion', 'abilities', 'actors', 'encounters']);
  if (root.schemaVersion !== 1 && root.schemaVersion !== 2) fail('schemaVersion', 'Only content schema versions 1 and 2 are supported');
  const version = root.schemaVersion;
  const abilities = list(root.abilities, 'abilities', (value, path) => {
    const row = record(value, path, ['id', 'name', 'description', 'effects', 'onHit', 'target', 'uses', 'sprite', 'audio',
      'strikeAnimation', ...(version === 2 ? ['tactical'] : [])]);
    const abilityId = id(row.id, `${path}.id`);
    const name = text(row.name, `${path}.name`);
    const effects = list(row.effects, `${path}.effects`, effect);
    const onHit = Object.hasOwn(row, 'onHit') ? list(row.onHit, `${path}.onHit`, condition) : undefined;
    const target = Object.hasOwn(row, 'target') ? abilityTarget(row.target, `${path}.target`) : undefined;
    const uses = Object.hasOwn(row, 'uses') ? integer(row.uses, `${path}.uses`, 1, 99) : undefined;
    const tactical = Object.hasOwn(row, 'tactical') ? tacticalAbility(row.tactical, `${path}.tactical`) : undefined;
    const audio = Object.hasOwn(row, 'audio') ? abilityAudio(row.audio, `${path}.audio`, audioIds) : undefined;
    const description = Object.hasOwn(row, 'description') ? text(row.description, `${path}.description`) : undefined;
    const strikeAnimation = Object.hasOwn(row, 'strikeAnimation')
      ? (['ranged', 'cast'].includes(String(row.strikeAnimation))
        ? row.strikeAnimation as 'ranged' | 'cast'
        : fail(`${path}.strikeAnimation`, 'Expected ranged or cast'))
      : undefined;
    if (onHit && effects.some((entry) => entry.type !== 'damage')) {
      fail(`${path}.onHit`, 'On-hit conditions require only damage effects');
    }
    return Object.freeze({
      id: abilityId,
      name,
      ...(description === undefined ? {} : { description }),
      effects,
      ...(onHit ? { onHit } : {}),
      ...(target ? { target } : {}),
      ...(uses === undefined ? {} : { uses }),
      ...(tactical === undefined ? {} : { tactical }),
      ...(audio === undefined ? {} : { audio }),
      ...(strikeAnimation === undefined ? {} : { strikeAnimation }),
      ...(Object.hasOwn(row, 'sprite') ? { sprite: spriteReference(row.sprite, `${path}.sprite`) } : {}),
    });
  });
  unique(abilities.map((row) => row.id), (index) => `abilities[${index}].id`);
  const abilityIds = new Set(abilities.map((row) => row.id));
  const actors = list(root.actors, 'actors', (value, path) => actor(value, path, version));
  unique(actors.map((row) => row.id), (index) => `actors[${index}].id`);
  actors.forEach((row, index) => row.abilityIds.forEach((ref, refIndex) => {
    if (!abilityIds.has(ref)) fail(`actors[${index}].abilityIds[${refIndex}]`, `Unknown ability: ${ref}`);
  }));
  const actorIds = new Set(actors.map((row) => row.id));
  const encounters = list(root.encounters, 'encounters', (value, path) => {
    const row = record(value, path, ['id', 'combatants', ...(version === 2 ? ['escape'] : [])]);
    const combatants = list(row.combatants, `${path}.combatants`, (value, unitPath) => combatant(value, unitPath, version));
    unique(combatants.map((entry) => entry.id), (index) => `${path}.combatants[${index}].id`);
    unique(combatants.map((entry) => `${entry.side}:${entry.position}`), (index) => `${path}.combatants[${index}].position`);
    const occupied = new Set<string>();
    combatants.forEach((entry, index) => {
      if (!actorIds.has(entry.actorId)) fail(`${path}.combatants[${index}].actorId`, `Unknown actor: ${entry.actorId}`);
      if (entry.cell) {
        const key = `${entry.cell.x},${entry.cell.y}`;
        if (occupied.has(key)) fail(`${path}.combatants[${index}].cell`, 'Duplicate tactical cell');
        occupied.add(key);
      }
    });
    if (!combatants.some((entry) => entry.side === 'ally') || !combatants.some((entry) => entry.side === 'enemy')) {
      fail(`${path}.combatants`, 'An encounter requires both sides');
    }
    const escape = Object.hasOwn(row, 'escape') ? escapeRule(row.escape, `${path}.escape`, combatants, `${path}.combatants`) : undefined;
    return Object.freeze({ id: id(row.id, `${path}.id`), combatants, ...(escape ? { escape } : {}) });
  });
  unique(encounters.map((row) => row.id), (index) => `encounters[${index}].id`);
  return Object.freeze({ schemaVersion: version, abilities, actors, encounters });
}

/** Load untrusted JSON. Structural and reference errors report the first failing path. */
export function loadContent(source: string, audioIds?: ReadonlySet<string>): Result<Content> {
  let input: unknown;
  try {
    input = JSON.parse(source);
  } catch (error) {
    if (!(error instanceof SyntaxError)) throw error;
    return { ok: false, error: { code: 'invalid-json', path: '$', message: 'Invalid JSON syntax' } };
  }
  try {
    return { ok: true, value: decode(input, audioIds) };
  } catch (error) {
    if (!(error instanceof InvalidContent)) throw error;
    return { ok: false, error: { code: 'invalid-content', path: error.path, message: error.message } };
  }
}
