import type { Content } from '../content/types.js';
import type { EncounterState } from './createEncounter.js';
import type { ConditionCombat, ConditionResult } from './conditionCombat.js';
import type { AttackInput, AttackResolution } from './resolveAttack.js';
import { combatAttack } from './conditionCombat.js';

export interface AbilityLimit {
  readonly abilityId: string;
  readonly maxUses: number;
}
export interface AbilityUse {
  readonly actorId: string;
  readonly abilityId: string;
  readonly maxUses: number | null;
  readonly remaining: number | null;
}
export type AbilityUses = readonly AbilityUse[];
export interface AbilityAttack {
  readonly combat: ConditionCombat;
  readonly uses: AbilityUses;
  readonly attack: AttackResolution;
}

function reject(path: string, message: string, code = 'invalid-ability-uses'): ConditionResult<never> {
  return { ok: false, error: { code, path, message } };
}

function snapshot(uses: AbilityUses): AbilityUses {
  return Object.freeze(uses.map((entry) => Object.freeze({ ...entry })));
}

/** Initialize once for a roster. Keep this ledger across encounters; omitted limits mean unlimited. */
export function createAbilityUses(encounter: EncounterState, limits: readonly AbilityLimit[] = []): ConditionResult<AbilityUses> {
  if (!Array.isArray(limits)) return reject('limits', 'Expected an array of ability limits');
  const ids = new Set<string>();
  const abilities = new Set<string>();
  for (const actor of encounter.combatants) {
    if (ids.has(actor.id)) return reject('actorId', 'Duplicate combatant instance ID');
    ids.add(actor.id);
    if (new Set(actor.abilityIds).size !== actor.abilityIds.length) return reject('abilityIds', 'Duplicate equipped ability');
    for (const id of actor.abilityIds) abilities.add(id);
  }
  const maximums = new Map<string, number>();
  for (const limit of limits) {
    if (!limit || typeof limit !== 'object' || Array.isArray(limit)) return reject('limits', 'Expected an ability limit');
    for (const key of Object.keys(limit)) {
      if (key !== 'abilityId' && key !== 'maxUses') return reject(key, 'Unknown ability-limit field');
    }
    if (!abilities.has(limit.abilityId) || maximums.has(limit.abilityId)) {
      return reject('abilityId', 'Expected a unique equipped ability ID');
    }
    if (!Number.isSafeInteger(limit.maxUses) || limit.maxUses <= 0) return reject('maxUses', 'Expected a positive safe integer');
    maximums.set(limit.abilityId, limit.maxUses);
  }
  return { ok: true, value: snapshot(encounter.combatants.flatMap((actor) => actor.abilityIds.map((abilityId) => {
    const maxUses = maximums.get(abilityId) ?? null;
    return { actorId: actor.id, abilityId, maxUses, remaining: maxUses };
  }))) };
}

/** Content-declared charges: abilities with `uses` are spells, the rest are cantrips. */
export function contentAbilityLimits(content: Content): readonly AbilityLimit[] {
  return content.abilities.flatMap((ability) => ability.uses === undefined
    ? [] : [{ abilityId: ability.id, maxUses: ability.uses }]);
}

/** Prepare an independent ledger; callers publish it only when their action succeeds. */
export function prepareAbilityUse(combat: ConditionCombat, uses: AbilityUses, abilityId: string): ConditionResult<AbilityUses> {
  const actor = combat.encounter.combatants.find((entry) => entry.id === combat.turn?.actorId);
  if (!actor || !actor.abilityIds.includes(abilityId)) return reject('abilityId', 'No active actor with this ability', 'unavailable-ability');
  const entry = uses.find((item) => item.actorId === actor.id && item.abilityId === abilityId);
  if (!entry) return reject('abilityId', 'Ability missing from the initialized ledger', 'unavailable-ability');
  if (entry.remaining === 0) return reject('abilityId', 'Ability uses exhausted until recovery', 'uses-exhausted');
  const next = snapshot(uses.map((item) => item === entry && item.remaining !== null
    ? { ...item, remaining: item.remaining - 1 } : item));
  return { ok: true, value: next };
}

/** Commit the charge and combat result together, only after the existing action API succeeds. */
export function useAttackAbility(combat: ConditionCombat, uses: AbilityUses, abilityId: string, targetId: string, input: AttackInput): ConditionResult<AbilityAttack> {
  const prepared = prepareAbilityUse(combat, uses, abilityId);
  if (!prepared.ok) return prepared;
  const result = combatAttack(combat, targetId, input);
  if (!result.ok) return result;
  return { ok: true, value: { combat: result.value.state, uses: prepared.value, attack: result.value.attack } };
}

/** Explicit story-rest resource hook, not a rest scheduler or a healing/revival operation. */
export function restoreAbilityUses(uses: AbilityUses, encounter: EncounterState): AbilityUses {
  const survivors = new Set(encounter.combatants
    .filter((actor) => actor.side === 'ally' && actor.status === 'alive').map((actor) => actor.id));
  return snapshot(uses.map((entry) => survivors.has(entry.actorId) ? { ...entry, remaining: entry.maxUses } : entry));
}
