import type { Content } from '../content/types.js';
import type { ConditionCombat, ConditionResult } from './conditionCombat.js';
import type { AbilityUses } from './abilityUses.js';
import type { ContentAttackCommand } from './useContentAttack.js';
import type { AttackResolution } from './resolveAttack.js';
import { prepareAbilityUse } from './abilityUses.js';
import { combatAttack } from './conditionCombat.js';
import { applyOnHit } from './applyOnHit.js';

export interface AbilityMultiAttack {
  readonly combat: ConditionCombat;
  readonly uses: AbilityUses;
  readonly attacks: readonly AttackResolution[];
}
export function useContentMultiAttack(
  content: Content, combat: ConditionCombat, uses: AbilityUses, command: ContentAttackCommand,
): ConditionResult<AbilityMultiAttack> {
  if (!command || typeof command !== 'object' || Array.isArray(command)) {
    return reject('command', 'Expected attack command', 'invalid-command');
  }
  for (const key of Object.keys(command)) {
    if (!['abilityId', 'targetId', 'attackBonus', 'defense'].includes(key)) {
      return reject(key, 'Unknown command field', 'invalid-command');
    }
  }
  const ability = content.abilities.find((entry) => entry.id === command.abilityId);
  if (!ability) return reject('abilityId', `Unknown ability: ${String(command.abilityId)}`, 'unknown-ability');
  if (!ability.effects.length || ability.effects.some((effect) => effect.type !== 'damage')) {
    return reject('effects', 'Expected an ordered non-empty list of damage effects', 'unsupported-effects');
  }
  // Validate all amounts, including hits that may be skipped after a lethal hit.
  for (const [index, effect] of ability.effects.entries()) {
    if (!Number.isSafeInteger(effect.amount) || effect.amount <= 0 || !Number.isSafeInteger(effect.amount * 2)) {
      return reject(`effects[${index}].amount`, 'Expected positive damage with safely representable critical damage', 'invalid-attack');
    }
  }
  const prepared = prepareAbilityUse(combat, uses, ability.id);
  if (!prepared.ok) return prepared;
  // Preserve the public guard on an absent/already-consumed turn. Internal hit continuations
  // only reopen private snapshots after the previous hit succeeded, never the caller's state.
  if (!combat.turn || combat.turn.acted) return reject('turn', 'Expected an unused active turn', 'invalid-turn');
  let current = combat;
  const attacks: AttackResolution[] = [];
  for (const effect of ability.effects) {
    const result = combatAttack(current, command.targetId, {
      attackBonus: command.attackBonus, defense: command.defense, baseDamage: effect.amount,
    });
    if (!result.ok) return result;
    attacks.push(result.value.attack);
    const applied = applyOnHit(result.value.state, command.targetId, ability.onHit ?? [], result.value.attack.hit);
    if (!applied.ok) return applied;
    current = applied.value;
    const target = current.encounter.combatants.find((actor) => actor.id === command.targetId);
    if (target?.status !== 'alive') break;
    current = { ...current, turn: { actorId: combat.turn.actorId, acted: false } };
  }
  const next: ConditionCombat = { ...current, turn: { actorId: combat.turn.actorId, acted: true } };
  return { ok: true, value: { combat: next, uses: prepared.value, attacks: Object.freeze(attacks) } };
}

function reject(path: string, message: string, code: string): ConditionResult<never> {
  return { ok: false, error: { code, path, message } };
}
