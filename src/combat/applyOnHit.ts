import type { ConditionDefinition } from '../content/types.js';
import type { ConditionCombat, ConditionResult } from './conditionCombat.js';
import { inflictCondition } from './conditionCombat.js';

/** Pure post-hit transaction: never apply attached effects to missed or fallen targets. */
export function applyOnHit(
  state: ConditionCombat, targetId: string, effects: readonly ConditionDefinition[], hit: boolean,
): ConditionResult<ConditionCombat> {
  if (!hit || !effects.length) return { ok: true, value: state };
  const target = state.encounter.combatants.find((actor) => actor.id === targetId);
  if (target?.status !== 'alive') return { ok: true, value: state };
  let current = state;
  for (const effect of effects) {
    const applied = inflictCondition(current, targetId, effect);
    if (!applied.ok) return applied;
    current = applied.value;
  }
  return { ok: true, value: current };
}
