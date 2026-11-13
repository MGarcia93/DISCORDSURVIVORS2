import type { EncounterState } from './createEncounter.js';

export type CombatOutcome = 'ongoing' | 'victory' | 'defeat';
export type OutcomeError = {
  readonly code: 'invalid-encounter' | 'ambiguous-outcome' | 'combat-ongoing';
  readonly path: string;
  readonly message: string;
};
type OutcomeCheck =
  | { readonly ok: true; readonly value: { readonly outcome: CombatOutcome } }
  | { readonly ok: false; readonly error: OutcomeError };
export type OutcomeResult = OutcomeCheck;
export type FinalizeResult =
  | { readonly ok: true; readonly value: {
    readonly outcome: 'victory' | 'defeat';
    readonly encounter: EncounterState;
  } }
  | { readonly ok: false; readonly error: OutcomeError };

function invalid(path: string, message: string, code: OutcomeError['code'] = 'invalid-encounter'): OutcomeCheck {
  return { ok: false, error: { code, path, message } };
}

function check(encounter: EncounterState): OutcomeCheck {
  if (
    typeof encounter !== 'object' || encounter === null || Array.isArray(encounter)
    || typeof encounter.encounterId !== 'string' || !Array.isArray(encounter.combatants)
    || encounter.combatants.length === 0
  ) {
    return invalid('encounter', 'Expected a non-empty encounter with combatants');
  }
  const living = (side: 'ally' | 'enemy') => encounter.combatants
    .some((actor) => actor.side === side && actor.status === 'alive');
  const allies = living('ally');
  const enemies = living('enemy');
  if (!allies && !enemies) {
    return invalid('combatants', 'Both sides have no living combatant; this state needs an explicit rule', 'ambiguous-outcome');
  }
  if (!enemies) return { ok: true, value: { outcome: 'victory' } };
  if (!allies) return { ok: true, value: { outcome: 'defeat' } };
  return { ok: true, value: { outcome: 'ongoing' } };
}

/** Victory needs every enemy dead; defeat needs no ally able to act. Both zero is refused, not guessed. */
export function combatOutcome(encounter: EncounterState): OutcomeResult {
  return check(encounter);
}

/** End-of-combat closure: still-downed allies die permanently. Rescue and revival are not performed. */
export function finalizeCombat(encounter: EncounterState): FinalizeResult {
  const checked = check(encounter);
  if (!checked.ok) return { ok: false, error: checked.error };
  const { outcome } = checked.value;
  if (outcome === 'ongoing') {
    return {
      ok: false,
      error: { code: 'combat-ongoing', path: 'encounter', message: 'Combat is still ongoing' },
    };
  }
  const combatants = encounter.combatants.map((actor) => ({
    ...actor,
    abilityIds: [...actor.abilityIds],
    status: actor.side === 'ally' && actor.status === 'downed' ? 'dead' as const : actor.status,
  }));
  return {
    ok: true,
    value: { outcome, encounter: { encounterId: encounter.encounterId, combatants } },
  };
}
