// Rating selection adapted from RPG Maker MV corescript (MIT).
// Copyright (c) 2017 rpgtkoolmv. See THIRD_PARTY_NOTICES.md for source revision and license.
import type { Content, EnemyActionRule } from '../content/types.js';
import type { AbilityUses } from './abilityUses.js';
import type { Combatant } from './createEncounter.js';
import type { ConditionCombat, ConditionResult } from './conditionCombat.js';
import type { RandomState } from './random.js';
import { rollD20 } from './random.js';
import { prepareAbilityUse } from './abilityUses.js';

export interface EnemyAbilityChoice {
  readonly abilityId: string | null;
  readonly random: RandomState;
}
export interface EnemyTurnContext {
  readonly owner: Combatant;
  readonly profile: readonly EnemyActionRule[];
}
export interface RatedChoice<T> {
  readonly chosen: T;
  readonly random: RandomState;
}

export function rejectWith(path: string, message: string, code: string): ConditionResult<never> {
  return { ok: false, error: { code, path, message } };
}

/** Draw an unbiased ticket using existing seeded dice; do not map a d20 with a biased remainder. */
export function drawTicket(bound: number, random: RandomState): ConditionResult<{ index: number; random: RandomState }> {
  if (!Number.isSafeInteger(bound) || bound < 1) return rejectWith('ai', 'Expected a positive ticket bound', 'invalid-ai');
  let range = 20;
  let digits = 1;
  while (range < bound) {
    if (range > Number.MAX_SAFE_INTEGER / 20) return rejectWith('ai', 'Rating sum exceeds supported sampler range', 'invalid-ai');
    range *= 20;
    digits++;
  }
  const limit = Math.floor(range / bound) * bound;
  let current = random;
  while (true) {
    let sample = 0;
    for (let i = 0; i < digits; i++) {
      const rolled = rollD20(current);
      if (!rolled.ok) return rolled;
      sample = sample * 20 + rolled.value.roll - 1;
      current = rolled.value.random;
    }
    if (sample < limit) return { ok: true, value: { index: sample % bound, random: current } };
  }
}

/** Port of selectAllActions/selectAction: retain max..max-2, then weight by rating-(max-3). */
export function selectRated<T extends { readonly rating: number }>(
  candidates: readonly T[], random: RandomState,
): ConditionResult<RatedChoice<T> | null> {
  if (!candidates.length) return { ok: true, value: null };
  const ratingMax = Math.max(...candidates.map((action) => action.rating));
  const ratingZero = ratingMax - 3;
  const eligible = candidates.filter((action) => action.rating > ratingZero);
  const sum = eligible.reduce((total, action) => total + action.rating - ratingZero, 0);
  if (!Number.isSafeInteger(sum) || sum <= 0) return rejectWith('ai', 'Invalid action rating sum', 'invalid-ai');
  const drawn = drawTicket(sum, random);
  if (!drawn.ok) return drawn;
  let remaining = drawn.value.index;
  for (const action of eligible) {
    remaining -= action.rating - ratingZero;
    if (remaining < 0) return { ok: true, value: { chosen: action, random: drawn.value.random } };
  }
  return rejectWith('ai', 'No action matched the sampled ticket', 'invalid-ai');
}

/** Shared legality boundary: an unused enemy turn, a living unstunned owner and a configured profile. */
export function enemyTurn(content: Content, combat: ConditionCombat): ConditionResult<EnemyTurnContext> {
  if (!combat.turn || combat.turn.acted) return rejectWith('turn', 'Expected an unused enemy turn', 'invalid-turn');
  const owner = combat.encounter.combatants.find((actor) => actor.id === combat.turn?.actorId);
  if (!owner || owner.side !== 'enemy' || owner.status !== 'alive') {
    return rejectWith('actorId', 'Expected a living enemy', 'invalid-target');
  }
  if (combat.conditions.some((entry) => entry.actorId === owner.id && entry.type === 'stunned')) {
    return rejectWith('actorId', 'Stunned actors cannot act', 'incapacitated');
  }
  const profile = content.actors.find((actor) => actor.id === owner.actorId)?.ai;
  if (!profile) return rejectWith('ai', 'Enemy has no configured action profile', 'missing-ai-profile');
  return { ok: true, value: { owner, profile } };
}

/** Availability only: conditions, resources and effects already supported by the executors. */
export function isRuleAvailable(
  content: Content, combat: ConditionCombat, uses: AbilityUses, owner: Combatant, action: EnemyActionRule,
): boolean {
  const condition = action.condition;
  if (condition.type === 'hp' && (owner.hp / owner.maxHp < condition.min || owner.hp / owner.maxHp > condition.max)) return false;
  if (condition.type === 'state'
    && !combat.conditions.some((entry) => entry.actorId === owner.id && entry.type === condition.state)) return false;
  if (!prepareAbilityUse(combat, uses, action.abilityId).ok) return false;
  const ability = content.abilities.find((entry) => entry.id === action.abilityId);
  return ability !== undefined && (ability.effects.every((effect) => effect.type === 'damage')
    || (ability.effects.length === 1 && ability.effects[0]?.type === 'heal'));
}

/** Select only. The caller supplies targeting and executes through the existing combat APIs. */
export function chooseEnemyAbility(content: Content, combat: ConditionCombat, uses: AbilityUses): ConditionResult<EnemyAbilityChoice> {
  const context = enemyTurn(content, combat);
  if (!context.ok) return context;
  const { owner, profile } = context.value;
  const available = profile.filter((action) => isRuleAvailable(content, combat, uses, owner, action));
  const selected = selectRated(available, combat.random);
  if (!selected.ok) return selected;
  if (!selected.value) return { ok: true, value: { abilityId: null, random: combat.random } };
  return { ok: true, value: { abilityId: selected.value.chosen.abilityId, random: selected.value.random } };
}
