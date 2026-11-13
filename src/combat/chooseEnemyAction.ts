import type { Content, EnemyActionRule } from '../content/types.js';
import type { AbilityUses } from './abilityUses.js';
import type { Combatant } from './createEncounter.js';
import type { ConditionCombat, ConditionResult } from './conditionCombat.js';
import type { RandomState } from './random.js';
import {
  drawTicket, enemyTurn, isRuleAvailable, rejectWith, selectRated,
} from './chooseEnemyAbility.js';

export type EnemyActionChoice =
  | { readonly abilityId: string; readonly targetId: string; readonly random: RandomState }
  | { readonly abilityId: null; readonly targetId: null; readonly random: RandomState };

function livingOpponents(owner: Combatant, combat: ConditionCombat): readonly Combatant[] {
  return combat.encounter.combatants.filter((actor) => actor.side !== owner.side && actor.status === 'alive');
}

/** Living same-side companions below maximum HP, excluding the owner; no illness or role filtering yet. */
function woundedCompanion(owner: Combatant, combat: ConditionCombat): Combatant | undefined {
  let best: Combatant | undefined;
  for (const actor of combat.encounter.combatants) {
    if (actor.side !== owner.side || actor.id === owner.id || actor.status !== 'alive' || actor.hp >= actor.maxHp) continue;
    // Cross-multiply so equal fractions resolve to the earlier combatant and never depend on float equality.
    if (!best || actor.hp * best.maxHp < best.hp * actor.maxHp) best = actor;
  }
  return best;
}

/** Availability ignores randomness so unselected rules never advance the seeded sequence. */
function hasLegalTarget(content: Content, combat: ConditionCombat, uses: AbilityUses, owner: Combatant, action: EnemyActionRule): boolean {
  if (!isRuleAvailable(content, combat, uses, owner, action)) return false;
  if (action.target?.type === 'random-opponent') return livingOpponents(owner, combat).length > 0;
  if (action.target?.type === 'wounded-companion') return woundedCompanion(owner, combat) !== undefined;
  return true;
}

/** Resolve the concrete target only for the selected rule, so extra draws never leak into other candidates. */
function resolveTarget(
  action: EnemyActionRule, owner: Combatant, combat: ConditionCombat, random: RandomState,
): ConditionResult<{ readonly targetId: string; readonly random: RandomState }> {
  if (action.target?.type === 'random-opponent') {
    const opponents = livingOpponents(owner, combat);
    if (opponents.length === 1) return { ok: true, value: { targetId: opponents[0]!.id, random } };
    const drawn = drawTicket(opponents.length, random);
    if (!drawn.ok) return drawn;
    return { ok: true, value: { targetId: opponents[drawn.value.index]!.id, random: drawn.value.random } };
  }
  if (action.target?.type === 'wounded-companion') {
    const companion = woundedCompanion(owner, combat);
    if (!companion) return rejectWith('target', 'No wounded companion is available', 'invalid-target');
    return { ok: true, value: { targetId: companion.id, random } };
  }
  return { ok: true, value: { targetId: owner.id, random } };
}

/** Select an ability and its concrete target; execution stays with the existing action APIs. */
export function chooseEnemyAction(content: Content, combat: ConditionCombat, uses: AbilityUses): ConditionResult<EnemyActionChoice> {
  const context = enemyTurn(content, combat);
  if (!context.ok) return context;
  const { owner, profile } = context.value;
  const missing = profile.findIndex((action) => action.target === undefined);
  if (missing >= 0) {
    return rejectWith(`ai[${missing}].target`, 'Enemy action rule needs an explicit target policy', 'missing-target-policy');
  }
  const available = profile.filter((action) => hasLegalTarget(content, combat, uses, owner, action));
  const selected = selectRated(available, combat.random);
  if (!selected.ok) return selected;
  if (!selected.value) return { ok: true, value: { abilityId: null, targetId: null, random: combat.random } };
  const action = selected.value.chosen;
  const target = resolveTarget(action, owner, combat, selected.value.random);
  if (!target.ok) return target;
  return { ok: true, value: { abilityId: action.abilityId, targetId: target.value.targetId, random: target.value.random } };
}
