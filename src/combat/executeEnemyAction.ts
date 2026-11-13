import type { Content } from '../content/types.js';
import type { AbilityUses } from './abilityUses.js';
import type { ConditionCombat, ConditionResult } from './conditionCombat.js';
import { chooseEnemyAction } from './chooseEnemyAction.js';
import { useContentAbility } from './useContentAbility.js';
import type { ContentAbilityExecution } from './useContentAbility.js';

export type EnemyActionExecution =
  | { readonly kind: 'idle'; readonly combat: ConditionCombat; readonly uses: AbilityUses }
  | ContentAbilityExecution;

/**
 * Run the selected enemy ability through the existing content executors.
 * Base stats come from data; prone and other modifiers stay applied once by combatAttack.
 */
export function executeEnemyAction(content: Content, combat: ConditionCombat, uses: AbilityUses): ConditionResult<EnemyActionExecution> {
  const planned = chooseEnemyAction(content, combat, uses);
  if (!planned.ok) return planned;
  const { abilityId, targetId, random } = planned.value;
  if (abilityId === null || targetId === null) return { ok: true, value: { kind: 'idle', combat, uses } };
  const state: ConditionCombat = { ...combat, random };
  return useContentAbility(content, state, uses, { abilityId, targetId });
}
