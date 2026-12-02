/**
 * Escape objective (T13): one enemy leaves the battle after a declared number of completed turns,
 * unless the setup blocks it or the enemy is no longer alive. The escapee is never marked dead.
 */
import type { EscapeDefinition } from '../content/types.js';
import type { EncounterState } from './createEncounter.js';
import type { ConditionResult } from './conditionCombat.js';
import { combatOutcome, finalizeCombat } from './outcome.js';

export interface EscapeState {
  readonly combatantId: string;
  readonly afterTurns: number;
  readonly turnsElapsed: number;
  readonly blocked: boolean;
  readonly fired: boolean;
}
export type TacticalOutcome = 'ongoing' | 'victory' | 'defeat' | 'escaped';

export function createEscapeState(definition: EscapeDefinition | undefined, blocked = false): EscapeState | null {
  if (!definition) return null;
  return Object.freeze({
    combatantId: definition.combatantId,
    afterTurns: definition.afterTurns,
    turnsElapsed: 0,
    blocked,
    fired: false,
  });
}

/** One completed turn. A blocked clock stays at its limit and never fires retroactively. */
export function advanceEscape(state: EscapeState | null, encounter: EncounterState): EscapeState | null {
  if (!state || state.fired) return state;
  const turnsElapsed = Math.min(state.turnsElapsed + 1, state.afterTurns);
  const escapee = encounter.combatants.find((actor) => actor.id === state.combatantId);
  const fires = !state.blocked && turnsElapsed >= state.afterTurns && escapee?.status === 'alive';
  return Object.freeze({ ...state, turnsElapsed, fired: fires });
}

export function tacticalOutcome(escape: EscapeState | null, encounter: EncounterState): ConditionResult<TacticalOutcome> {
  const outcome = combatOutcome(encounter);
  if (!outcome.ok) return outcome;
  // A party wipe is a defeat even when the clock fires on the same completed turn: the campaign
  // would otherwise continue with no living combatant.
  if (outcome.value.outcome === 'defeat') return { ok: true, value: 'defeat' };
  if (escape?.fired) return { ok: true, value: 'escaped' };
  return { ok: true, value: outcome.value.outcome };
}

/** Terminal closure: downed allies still die, but the escaped enemy is never killed by closure. */
export function closeTacticalEncounter(escape: EscapeState | null, encounter: EncounterState): ConditionResult<EncounterState> {
  if (!escape?.fired) {
    const finalized = finalizeCombat(encounter);
    return finalized.ok ? { ok: true, value: finalized.value.encounter } : finalized;
  }
  const combatants = encounter.combatants.map((actor) => ({
    ...actor,
    abilityIds: [...actor.abilityIds],
    status: actor.side === 'ally' && actor.status === 'downed' ? 'dead' as const : actor.status,
  }));
  return { ok: true, value: { encounterId: encounter.encounterId, combatants } };
}
