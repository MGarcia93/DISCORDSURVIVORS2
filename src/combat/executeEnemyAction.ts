import type { Content } from '../content/types.js';
import type { AbilityUses } from './abilityUses.js';
import type { Combatant } from './createEncounter.js';
import type { ConditionCombat, ConditionResult } from './conditionCombat.js';
import type { AttackResolution } from './resolveAttack.js';
import { chooseEnemyAction } from './chooseEnemyAction.js';
import { rejectWith } from './chooseEnemyAbility.js';
import { useContentAttack } from './useContentAttack.js';
import { useContentHeal } from './useContentHeal.js';
import { useContentMultiAttack } from './useContentMultiAttack.js';

export type EnemyActionExecution =
  | { readonly kind: 'idle'; readonly combat: ConditionCombat; readonly uses: AbilityUses }
  | {
    readonly kind: 'attack'; readonly combat: ConditionCombat; readonly uses: AbilityUses;
    readonly abilityId: string; readonly targetId: string; readonly attack: AttackResolution;
  }
  | {
    readonly kind: 'multi-attack'; readonly combat: ConditionCombat; readonly uses: AbilityUses;
    readonly abilityId: string; readonly targetId: string; readonly attacks: readonly AttackResolution[];
  }
  | {
    readonly kind: 'heal'; readonly combat: ConditionCombat; readonly uses: AbilityUses;
    readonly abilityId: string; readonly targetId: string; readonly healed: number;
  };

/** Report data gaps by actor-definition index so content authors can fix the JSON directly. */
function missingStats(actor: Combatant, content: Content, field: 'attackBonus' | 'defense'): ConditionResult<never> {
  const index = content.actors.findIndex((entry) => entry.id === actor.actorId);
  return rejectWith(`actors[${index}].${field}`, `Actor ${actor.actorId} has no base ${field} in content`,
    'missing-combat-stats');
}

/**
 * Run the selected enemy ability through the existing content executors.
 * Base stats come from data; prone and other modifiers stay applied once by combatAttack.
 */
export function executeEnemyAction(content: Content, combat: ConditionCombat, uses: AbilityUses): ConditionResult<EnemyActionExecution> {
  const planned = chooseEnemyAction(content, combat, uses);
  if (!planned.ok) return planned;
  const { abilityId, targetId, random } = planned.value;
  if (abilityId === null || targetId === null) return { ok: true, value: { kind: 'idle', combat, uses } };
  const ability = content.abilities.find((entry) => entry.id === abilityId);
  if (!ability) return rejectWith('abilityId', `Unknown ability: ${abilityId}`, 'unknown-ability');
  const state: ConditionCombat = { ...combat, random };
  const heal = ability.effects.length === 1 && ability.effects[0]?.type === 'heal';
  if (heal) {
    const healed = useContentHeal(content, state, uses, { abilityId, targetId });
    if (!healed.ok) return healed;
    return { ok: true, value: {
      kind: 'heal', combat: healed.value.combat, uses: healed.value.uses, abilityId, targetId, healed: healed.value.healed,
    } };
  }
  const owner = combat.encounter.combatants.find((actor) => actor.id === combat.turn?.actorId);
  const target = combat.encounter.combatants.find((actor) => actor.id === targetId);
  if (!owner) return rejectWith('actorId', 'Expected an active combatant', 'invalid-target');
  if (!target) return rejectWith('targetId', `Unknown combatant: ${targetId}`, 'unknown-combatant');
  const attackBonus = content.actors.find((entry) => entry.id === owner.actorId)?.attackBonus;
  if (attackBonus === undefined) return missingStats(owner, content, 'attackBonus');
  const defense = content.actors.find((entry) => entry.id === target.actorId)?.defense;
  if (defense === undefined) return missingStats(target, content, 'defense');
  const command = { abilityId, targetId, attackBonus, defense };
  if (ability.effects.length === 1) {
    const attacked = useContentAttack(content, state, uses, command);
    if (!attacked.ok) return attacked;
    return { ok: true, value: {
      kind: 'attack', combat: attacked.value.combat, uses: attacked.value.uses, abilityId, targetId, attack: attacked.value.attack,
    } };
  }
  const attacked = useContentMultiAttack(content, state, uses, command);
  if (!attacked.ok) return attacked;
  return { ok: true, value: {
    kind: 'multi-attack', combat: attacked.value.combat, uses: attacked.value.uses, abilityId, targetId,
    attacks: attacked.value.attacks,
  } };
}
