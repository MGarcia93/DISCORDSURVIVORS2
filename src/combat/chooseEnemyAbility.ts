// Rating selection adapted from RPG Maker MV corescript (MIT).
// Copyright (c) 2017 rpgtkoolmv. See THIRD_PARTY_NOTICES.md for source revision and license.
import type { Content, EnemyActionRule } from '../content/types.js';
import type { AbilityUses } from './abilityUses.js';
import type { ConditionCombat, ConditionResult } from './conditionCombat.js';
import type { RandomState } from './random.js';
import { rollD20 } from './random.js';
import { prepareAbilityUse } from './abilityUses.js';

export interface EnemyAbilityChoice {
  readonly abilityId: string | null;
  readonly random: RandomState;
}
function reject(path: string, message: string, code: string): ConditionResult<never> {
  return { ok: false, error: { code, path, message } };
}

/** Draw an unbiased ticket using existing seeded dice; do not map a d20 with a biased remainder. */
function ticket(bound: number, random: RandomState): ConditionResult<{ index: number; random: RandomState }> {
  let range = 20;
  let digits = 1;
  while (range < bound) {
    if (range > Number.MAX_SAFE_INTEGER / 20) return reject('ai', 'Rating sum exceeds supported sampler range', 'invalid-ai');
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
function selectAction(actions: readonly EnemyActionRule[], random: RandomState): ConditionResult<EnemyAbilityChoice> {
  if (!actions.length) return { ok: true, value: { abilityId: null, random } };
  const ratingMax = Math.max(...actions.map((action) => action.rating));
  const ratingZero = ratingMax - 3;
  const candidates = actions.filter((action) => action.rating > ratingZero);
  const sum = candidates.reduce((total, action) => total + action.rating - ratingZero, 0);
  if (!Number.isSafeInteger(sum) || sum <= 0) return reject('ai', 'Invalid action rating sum', 'invalid-ai');
  const drawn = ticket(sum, random);
  if (!drawn.ok) return drawn;
  let remaining = drawn.value.index;
  for (const action of candidates) {
    remaining -= action.rating - ratingZero;
    if (remaining < 0) return { ok: true, value: { abilityId: action.abilityId, random: drawn.value.random } };
  }
  return reject('ai', 'No action matched the sampled ticket', 'invalid-ai');
}

/** Select only. The caller supplies targeting and executes through the existing combat APIs. */
export function chooseEnemyAbility(content: Content, combat: ConditionCombat, uses: AbilityUses): ConditionResult<EnemyAbilityChoice> {
  if (!combat.turn || combat.turn.acted) return reject('turn', 'Expected an unused enemy turn', 'invalid-turn');
  const owner = combat.encounter.combatants.find((actor) => actor.id === combat.turn?.actorId);
  if (!owner || owner.side !== 'enemy' || owner.status !== 'alive') return reject('actorId', 'Expected a living enemy', 'invalid-target');
  if (combat.conditions.some((entry) => entry.actorId === owner.id && entry.type === 'stunned')) {
    return reject('actorId', 'Stunned actors cannot act', 'incapacitated');
  }
  const profile = content.actors.find((actor) => actor.id === owner.actorId)?.ai;
  if (!profile) return reject('ai', 'Enemy has no configured action profile', 'missing-ai-profile');
  const available = profile.filter((action) => {
    const condition = action.condition;
    if (condition.type === 'hp' && (owner.hp / owner.maxHp < condition.min || owner.hp / owner.maxHp > condition.max)) return false;
    if (condition.type === 'state' && !combat.conditions.some((entry) => entry.actorId === owner.id && entry.type === condition.state)) return false;
    if (!prepareAbilityUse(combat, uses, action.abilityId).ok) return false;
    const ability = content.abilities.find((entry) => entry.id === action.abilityId);
    return ability !== undefined && (ability.effects.every((effect) => effect.type === 'damage')
      || (ability.effects.length === 1 && ability.effects[0]?.type === 'heal'));
  });
  return selectAction(available, combat.random);
}
