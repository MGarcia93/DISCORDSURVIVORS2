/**
 * Battle deadline: a battle may run out of turns, and the encounter defines what happens then.
 * An escaping enemy is one consequence; a straight time-out defeat is another.
 */
import type { EncounterState } from './createEncounter.js';
import type { ConditionResult } from './conditionCombat.js';
import { combatOutcome, finalizeCombat } from './outcome.js';

/** What the battle does when its turn limit is reached. */
export type DeadlineEffect =
  | { readonly kind: 'defeat' }
  | { readonly kind: 'escape'; readonly combatantId: string }
  | { readonly kind: 'event'; readonly eventId: string };
export interface DeadlineDefinition {
  readonly afterTurns: number;
  readonly effect: DeadlineEffect;
}
export interface DeadlineState {
  readonly afterTurns: number;
  readonly turnsElapsed: number;
  readonly blocked: boolean;
  readonly fired: boolean;
  readonly effect: DeadlineEffect;
}
export type TacticalOutcome = 'ongoing' | 'victory' | 'defeat' | 'escaped';

export function createDeadlineState(definition: DeadlineDefinition | undefined, blocked = false): DeadlineState | null {
  if (!definition) return null;
  return Object.freeze({ afterTurns: definition.afterTurns, turnsElapsed: 0, blocked, fired: false,
    effect: Object.freeze({ ...definition.effect }) });
}

/** The effect still applies: a defeat always does; an escape needs a living escapee. */
function applies(state: DeadlineState, encounter: EncounterState): boolean {
  const effect = state.effect;
  if (effect.kind === 'defeat' || effect.kind === 'event') return true;
  return encounter.combatants.find((actor) => actor.id === effect.combatantId)?.status === 'alive';
}

/** One completed turn. A blocked clock stays at its limit and never fires retroactively. */
export function advanceDeadline(state: DeadlineState | null, encounter: EncounterState): DeadlineState | null {
  if (!state || state.fired) return state;
  const turnsElapsed = Math.min(state.turnsElapsed + 1, state.afterTurns);
  const fires = !state.blocked && turnsElapsed >= state.afterTurns && applies(state, encounter);
  return Object.freeze({ ...state, turnsElapsed, fired: fires });
}

export function tacticalOutcome(deadline: DeadlineState | null, encounter: EncounterState): ConditionResult<TacticalOutcome> {
  const outcome = combatOutcome(encounter);
  if (!outcome.ok) return outcome;
  // A party wipe is a defeat even when the clock fires on the same completed turn: the campaign
  // would otherwise continue with no living combatant.
  if (outcome.value.outcome === 'defeat') return { ok: true, value: 'defeat' };
  if (deadline?.fired && deadline.effect.kind !== 'event') {
    return { ok: true, value: deadline.effect.kind === 'defeat' ? 'defeat' : 'escaped' };
  }
  return { ok: true, value: outcome.value.outcome };
}

/** Terminal closure: downed allies still die; a fleeing enemy is never killed by closure. */
export function closeTacticalEncounter(deadline: DeadlineState | null, encounter: EncounterState): ConditionResult<EncounterState> {
  if (!deadline?.fired || deadline.effect.kind === 'event') {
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
