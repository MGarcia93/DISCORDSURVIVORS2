import type { Combatant, EncounterState } from './createEncounter.js';

export type DamageError = {
  readonly code: 'invalid-damage' | 'unknown-combatant' | 'invalid-target';
  readonly path: string;
  readonly message: string;
};

export type DamageResult =
  | { readonly ok: true; readonly value: EncounterState }
  | { readonly ok: false; readonly error: DamageError };

function invalid(path: string, message: string): DamageResult {
  return { ok: false, error: { code: 'invalid-damage', path, message } };
}

/** Zero HP downs an ally and kills an enemy; who may still act is decided by the turn layer. */
function nextStatus(target: Combatant, hp: number): Combatant['status'] {
  if (hp > 0) return 'alive';
  return target.side === 'ally' ? 'downed' : 'dead';
}

/**
 * Apply already-resolved damage to one living combatant.
 * Does not choose targets, roll dice, spend resources, apply conditions or end the encounter.
 */
export function applyDamage(encounter: EncounterState, targetId: string, amount: number): DamageResult {
  if (
    typeof encounter !== 'object' || encounter === null || Array.isArray(encounter)
    || typeof encounter.encounterId !== 'string' || !Array.isArray(encounter.combatants)
  ) {
    return invalid('encounter', 'Expected an encounter with an ID and a combatants array');
  }
  if (!Number.isSafeInteger(amount) || amount < 0) {
    return invalid('amount', 'Expected a non-negative safe integer damage amount');
  }
  const index = encounter.combatants.findIndex((entry) => entry?.id === targetId);
  const target = index === -1 ? undefined : encounter.combatants[index];
  if (!target) {
    return { ok: false, error: { code: 'unknown-combatant', path: 'targetId', message: `Unknown combatant: ${targetId}` } };
  }
  if (target.status !== 'alive') {
    return {
      ok: false,
      error: { code: 'invalid-target', path: 'targetId', message: `Cannot damage ${targetId}: status is ${target.status}` },
    };
  }
  const hp = Math.max(0, target.hp - amount);
  const combatants = encounter.combatants.map((entry, entryIndex) => (
    entryIndex === index ? { ...entry, hp, status: nextStatus(entry, hp) } : { ...entry }
  ));
  return { ok: true, value: { encounterId: encounter.encounterId, combatants } };
}
