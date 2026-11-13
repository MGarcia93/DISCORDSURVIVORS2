import type { EncounterState } from './createEncounter.js';
import { applyDamage } from './applyDamage.js';
import type { AttackInput, AttackResolution } from './resolveAttack.js';
import { resolveAttack } from './resolveAttack.js';
import type { RandomState } from './random.js';

export interface AttackTargetInput extends AttackInput {
  readonly attackerId: string;
  readonly targetId: string;
}

export type AttackTargetError = {
  readonly code: 'invalid-action' | 'invalid-attack' | 'invalid-damage' | 'unknown-combatant' | 'invalid-target' | 'invalid-random-state';
  readonly path: string;
  readonly message: string;
};

export type AttackTargetResult =
  | { readonly ok: true; readonly value: {
    readonly encounter: EncounterState;
    readonly attack: AttackResolution;
  } }
  | { readonly ok: false; readonly error: AttackTargetError };

const ATTACK_FIELDS = new Set(['attackerId', 'targetId', 'attackBonus', 'defense', 'baseDamage']);

function invalid(path: string, message: string): AttackTargetResult {
  return { ok: false, error: { code: 'invalid-action', path, message } };
}

function reject(
  code: 'unknown-combatant' | 'invalid-target',
  path: string,
  message: string,
): AttackTargetResult {
  return { ok: false, error: { code, path, message } };
}

/**
 * One attack action: validate actors, roll, apply damage. The caller owns target selection and turn order.
 * Does not advance the timeline, spend resources or apply conditions.
 */
export function attackTarget(
  encounter: EncounterState,
  input: AttackTargetInput,
  random: RandomState,
): AttackTargetResult {
  if (
    typeof encounter !== 'object' || encounter === null || Array.isArray(encounter)
    || typeof encounter.encounterId !== 'string' || !Array.isArray(encounter.combatants)
  ) {
    return invalid('encounter', 'Expected an encounter with an ID and a combatants array');
  }
  if (typeof input !== 'object' || input === null || Array.isArray(input)) {
    return invalid('input', 'Expected attack action parameters');
  }
  for (const key of Object.keys(input)) {
    if (!ATTACK_FIELDS.has(key)) return invalid(key, 'Unknown attack action field');
  }
  const attacker = encounter.combatants.find((entry) => entry?.id === input.attackerId);
  if (!attacker) {
    return reject('unknown-combatant', 'attackerId', `Unknown combatant: ${String(input.attackerId)}`);
  }
  const target = encounter.combatants.find((entry) => entry?.id === input.targetId);
  if (!target) {
    return reject('unknown-combatant', 'targetId', `Unknown combatant: ${String(input.targetId)}`);
  }
  if (attacker.status !== 'alive') {
    return reject('invalid-target', 'attackerId', `Cannot act with ${attacker.id}: status is ${attacker.status}`);
  }
  if (target.status !== 'alive') {
    return reject('invalid-target', 'targetId', `Cannot damage ${target.id}: status is ${target.status}`);
  }

  const rolled = resolveAttack({ attackBonus: input.attackBonus, defense: input.defense, baseDamage: input.baseDamage }, random);
  if (!rolled.ok) return rolled;
  const damaged = applyDamage(encounter, target.id, rolled.value.damage);
  if (!damaged.ok) return damaged;
  return {
    ok: true,
    value: Object.freeze({ encounter: damaged.value, attack: rolled.value }),
  };
}
